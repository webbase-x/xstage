/* X-Stage private media: verified raw files in browser-managed persistent storage.
 * Never store an access token in CacheStorage, or return bytes across account/root scopes.
 * Prepared MIDI/audio remains subject to the separate RAM budget.
 */
(function(scope){
'use strict';
const MiB=1048576,MAX_CACHE=512*MiB,RESERVE=32*MiB;
const pending=new Map();
// Serialize only the quota check, not the network transfers. Outstanding
// writers reserve their bytes so concurrent media parts cannot overcommit
// the same cache or evict each other's incomplete entries.
const reservations=new Map(),reservationTails=new Map();
function revision(media){
  const modified=String(media?.modifiedTime||'');
  if(media?.cacheMode==='path-size-v1'){
    // A verified Drive binding is required; do not trust song titles alone.
    if(!String(media.path||'').startsWith('SONGS/')||!Number.isFinite(Date.parse(modified)))return '';
    return 'revision:'+modified;
  }
  const hash=String(media?.md5Checksum||'').toLowerCase();
  if(/^[a-f0-9]{32}$/.test(hash))return 'md5:'+hash;
  return Number.isFinite(Date.parse(modified))?'revision:'+modified:'';
}
function cacheable(media){
  return /^[A-Za-z0-9_-]{5,256}$/.test(String(media?.fileId||''))&&!!revision(media)&&
    Number.isSafeInteger(Number(media?.size))&&Number(media.size)>0&&Number(media.size)<=MAX_CACHE;
}
function available(){
  return !!(scope.caches&&scope.crypto?.subtle&&
    typeof scope.TransformStream==='function'&&typeof scope.Response==='function');
}
function check(signal,current){
  if(signal?.aborted||!current())throw new DOMException('Private media scope changed','AbortError');
}
async function cacheName(owner){
  const digest=await scope.crypto.subtle.digest('SHA-256',new TextEncoder().encode(owner));
  const hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
  return 'xstage-private-media-v1-'+hash;
}
function mediaKey(media){
  const url=new URL('./__xstage_private_media__/'+encodeURIComponent(media.fileId),scope.location.href);
  const rev=revision(media);
  if(rev.startsWith('md5:'))url.searchParams.set('md5',rev.slice(4));
  else{
    url.searchParams.set('revision',rev.slice(9));
    url.searchParams.set('path',String(media.path||''));
    url.searchParams.set('song',String(media.cacheSongCode||''));
  }
  url.searchParams.set('bytes',String(media.size));
  return url.href;
}
function cachedBytes(key){
  try{return Math.max(0,Number(new URL(key.url||key).searchParams.get('bytes'))||0);}catch{return 0;}
}
async function reserve(cache,bytes,protectedKeys,active,signal,current){
  let quota=MAX_CACHE,free=Infinity;
  try{
    const info=await scope.navigator?.storage?.estimate?.();
    if(Number(info?.quota)>0){
      quota=Math.min(MAX_CACHE,Math.floor(info.quota*.10));
      free=Math.max(0,info.quota-(Number(info.usage)||0)-RESERVE);
    }
  }catch{}
  if(bytes>quota)return false;
  const keys=await cache.keys();
  const listed=new Set(keys.map(key=>key.url||String(key)));
  const inFlight=[...active].filter(([key])=>!listed.has(key))
    .reduce((sum,[,size])=>sum+size,0);
  if(bytes+inFlight>quota)return false;
  let total=keys.reduce((sum,key)=>sum+cachedBytes(key),0);
  for(const key of keys){
    check(signal,current);
    if(total+bytes+inFlight<=quota&&bytes+inFlight<=free)break;
    const href=key.url||String(key);
    if(protectedKeys.has(href)||active.has(href))continue;
    if(await cache.delete(key)){
      const n=cachedBytes(key);total-=n;free+=n;
    }
  }
  return total+bytes+inFlight<=quota&&bytes+inFlight<=free;
}
async function claim(name,cache,key,bytes,protectedKeys,signal,current){
  const previous=reservationTails.get(name)||Promise.resolve();
  const task=previous.catch(()=>{}).then(async()=>{
    check(signal,current);
    const active=reservations.get(name)||new Map();
    try{
      if(!await reserve(cache,bytes,protectedKeys,active,signal,current))return false;
    }catch(error){
      // Storage can become unavailable between open() and keys()/delete().
      // Keep playback usable via the uncached network path.
      check(signal,current);return false;
    }
    check(signal,current);
    active.set(key,bytes);reservations.set(name,active);
    return true;
  });
  reservationTails.set(name,task);
  try{return await task;}
  finally{if(reservationTails.get(name)===task)reservationTails.delete(name);}
}
function release(name,key){
  const active=reservations.get(name);
  if(!active)return;
  active.delete(key);
  if(!active.size)reservations.delete(name);
}
// Preserve a partial raw file on OPFS when a verified range transport is available.
// Cross-tab lock scopes the writer to the account/root and content revision.
// No token, URL or unverified bytes enter the playable CacheStorage entry.
async function resumeRaw(owner,media,rangeFetcher,signal,current){
  if(!rangeFetcher||!scope.navigator?.storage?.getDirectory||!scope.navigator?.locks?.request)return null;
  const name=await cacheName(owner),size=Number(media.size),expected=String(media.md5Checksum).toLowerCase();
  const root=await scope.navigator.storage.getDirectory();
  const partials=await root.getDirectoryHandle('xstage-media-partials-v1',{create:true});
  const dir=await partials.getDirectoryHandle(name,{create:true});
  const filename=expected+'-'+size+'.part';
  return scope.navigator.locks.request(name+':'+filename,async()=>{
    check(signal,current);
    const handle=await dir.getFileHandle(filename,{create:true});
    let file=await handle.getFile();
    let received=file.size<=size?file.size:0;
    let digest=new scope.XStageImportCore.MD5();
    if(received){
      const prefix=file.stream().getReader();
      try{
        while(true){
          check(signal,current);
          const {done,value}=await prefix.read();
          if(done)break;
          digest.append(value);
        }
      }finally{try{prefix.releaseLock();}catch{}}
    }
    let response=null,out=null,reader=null;
    try{
      if(received<size){
        response=await rangeFetcher(received);
        check(signal,current);
        if(received&&response.status===200){received=0;digest=new scope.XStageImportCore.MD5();}
        else if(received&&(
          response.status!==206||response.headers.get('Content-Range')!=='bytes '+received+'-'+(size-1)+'/'+size))
          throw Error('Private media resume range mismatch');
        else if(!received&&response.status!==200)throw Error('Private media download status mismatch');
        const advertised=Number(response.headers.get('Content-Length')||0);
        if(advertised&&advertised!==size-received)throw Error('Private media resume size mismatch');
        if(!response.body?.getReader)return null;
        out=await handle.createWritable({keepExistingData:received>0});
        if(received)await out.seek(received);
        reader=response.body.getReader();
        while(true){
          check(signal,current);
          const {done,value}=await reader.read();
          if(done)break;
          if(received+value.byteLength>size)throw Error('Private media size mismatch');
          await out.write(value);
          digest.append(value);received+=value.byteLength;
        }
        await out.close();out=null;
      }
      check(signal,current);
      if(received!==size)throw Error('Private media download interrupted');
      if(digest.end()!==expected){
        await dir.removeEntry(filename);
        throw Error('Private media MD5/size mismatch');
      }
      file=await handle.getFile();
      if(file.size!==size)throw Error('Private media stored size mismatch');
      return {response:new scope.Response(file.stream(),{status:200,headers:{
        'Content-Type':response?.headers?.get('Content-Type')||'application/octet-stream',
        'Content-Length':String(size)}}),remove:()=>dir.removeEntry(filename)};
    }catch(error){
      // Commit only the bounded partial prefix on interruption. It is never
      // exposed as a playable file until full MD5/size validation succeeds.
      if(out){try{await out.close();}catch{try{await out.abort();}catch{}}}
      throw error;
    }finally{
      if(reader){try{void reader.cancel().catch(()=>{});}catch{}try{reader.releaseLock();}catch{}}
    }
  });
}
async function fill(cache,key,media,fetcher,signal,current,protectedKeys,owner,rangeFetcher,name){
  const size=Number(media.size),rev=revision(media),expected=rev.startsWith('md5:')?rev.slice(4):'';
  if(expected&&!scope.XStageImportCore?.MD5)return false;
  if(!await claim(name,cache,key,size,protectedKeys,signal,current))return false;
  try{
    return await fillReserved(cache,key,media,fetcher,signal,current,owner,rangeFetcher,size,rev,expected);
  }finally{release(name,key);}
}
async function fillReserved(cache,key,media,fetcher,signal,current,owner,rangeFetcher,size,rev,expected){
  check(signal,current);
  // Only legacy hash-verified files may resume a partial transfer. The
  // revision path streams a fresh complete file without calculating MD5.
  const partial=expected?await resumeRaw(owner,media,rangeFetcher,signal,current):null;
  const response=partial?.response||await fetcher();
  if(!response?.body?.pipeThrough||!response.ok||response.status!==200){try{await response?.body?.cancel?.();}catch{}return false;}
  const advertised=Number(response.headers?.get?.('Content-Length')||0);
  if(advertised&&advertised!==size){try{await response.body.cancel();}catch{}throw Error('Private media size mismatch');}
  let streamError=null,received=0;
  const hash=expected?new scope.XStageImportCore.MD5():null;
  const verified=response.body.pipeThrough(new scope.TransformStream({
    transform(chunk,controller){
      try{
        check(signal,current);
        received+=chunk.byteLength;
        if(received>size)throw Error('Private media size mismatch');
        hash?.append(chunk);
        controller.enqueue(chunk);
      }catch(error){streamError=error;throw error;}
    },
    flush(){
      try{
        check(signal,current);
        if(received!==size||(hash&&hash.end()!==expected))throw Error(expected?'Private media MD5/size mismatch':'Private media size mismatch');
      }catch(error){streamError=error;throw error;}
    }
  }));
  const headers={'Content-Type':response.headers?.get?.('Content-Type')||'application/octet-stream',
    'Content-Length':String(size),'X-XStage-Media-Revision':rev};
  if(expected)headers['X-XStage-Verified-MD5']=expected;
  try{
    await cache.put(key,new scope.Response(verified,{status:200,headers}));
    check(signal,current);
    if(partial)try{await partial.remove();}catch{}
    return true;
  }catch(error){
    if(streamError)throw streamError;
    check(signal,current);
    // Cache quota or a storage implementation failure: never mark a partial hit.
    return false;
  }
}
async function getOrFetch({owner,media,fetcher,rangeFetcher,signal,current=()=>true,pinned=[],cacheOnly=false}){
  check(signal,current);
  const fallback=async()=>{
    if(cacheOnly)return null;
    check(signal,current);
    const response=await fetcher();
    try{check(signal,current);}
    catch(error){
      try{void response?.body?.cancel?.().catch(()=>{});}catch{}
      throw error;
    }
    return response;
  };
  // Keep the key and expected revision immutable while the asynchronous fill runs.
  media={...media};
  if(!owner||!available()||!cacheable(media))return fallback();
  let name,cache,key;
  try{
    name=await cacheName(owner);cache=await scope.caches.open(name);key=mediaKey(media);
    const hit=await cache.match(key);
    check(signal,current);
    const rev=revision(media);
    if(hit&&(hit.headers.get('X-XStage-Media-Revision')===rev||
      (rev.startsWith('md5:')&&hit.headers.get('X-XStage-Verified-MD5')===rev.slice(4)))&&
      Number(hit.headers.get('Content-Length'))===Number(media.size))return hit;
    if(hit)await cache.delete(key);
  }catch(error){
    check(signal,current);
    return fallback();
  }
  const protect=new Set(pinned.filter(cacheable).map(mediaKey));protect.add(key);
  const workKey=name+':'+key;
  let job=pending.get(workKey);
  if(!job){
    job=fill(cache,key,media,fetcher,signal,current,protect,owner,rangeFetcher,name);
    pending.set(workKey,job);
  }
  try{
    const saved=await job;
    check(signal,current);
    if(saved){
      const hit=await cache.match(key);
      check(signal,current);
      if(hit)return hit;
    }
    return fallback();
  }catch(error){
    check(signal,current);
    if(error?.name==='AbortError')return fallback();
    throw error;
  }finally{
    if(pending.get(workKey)===job)pending.delete(workKey);
  }
}
scope.XStagePrivateMediaCache=Object.freeze({available,cacheable,getOrFetch});
})(window);
