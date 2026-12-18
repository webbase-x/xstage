import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash,webcrypto} from 'node:crypto';

const files=new Map();
let fetches=0;
const context={URL,TextEncoder,Uint8Array,ArrayBuffer,Response,TransformStream,DOMException,
  crypto:webcrypto,location:{href:'https://example.test/xstage/karaoke.html'},
  navigator:{storage:{estimate:async()=>({quota:10*1024**3,usage:0})}},
  caches:{open:async name=>{
    if(!files.has(name))files.set(name,new Map());
    const map=files.get(name);
    return {keys:async()=>[...map.keys()].map(url=>({url})),
      match:async key=>map.get(typeof key==='string'?key:key.url)?.clone(),
      delete:async key=>map.delete(typeof key==='string'?key:key.url),
      put:async(key,response)=>{
        // Model atomic CacheStorage commit after the full stream succeeds.
        const bytes=await response.arrayBuffer();
        map.set(key,new Response(bytes,{headers:response.headers}));
      }};
  }}};
context.window=context;
for(const p of ['cloud-import-core.js','private-media-cache.js'])
  vm.runInNewContext(fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),context);
const api=context.XStagePrivateMediaCache;
const bytes=new TextEncoder().encode('MIDI test payload');
const md5=createHash('md5').update(bytes).digest('hex');
const media={fileId:'file0001',size:bytes.length,md5Checksum:md5};
const fetcher=async()=>{fetches++;return new Response(bytes);};
const request=(owner='owner:root:a',extra={})=>api.getOrFetch({owner,media,fetcher,...extra});
assert.equal(await (await request()).text(),'MIDI test payload');
assert.equal(await (await request()).text(),'MIDI test payload');
assert.equal(fetches,1,'identical verified file must be reused');
assert.equal(await (await request('owner:root:b')).text(),'MIDI test payload');
assert.equal(fetches,2,'other library must not reuse private media');
await assert.rejects(request('owner:root:c',{fetcher:async()=>new Response(new Uint8Array(bytes.length))}),/MD5\/size mismatch/);
assert.equal([...files.values()].reduce((n,map)=>n+map.size,0),2,'bad file must not be committed');
assert.equal(await request('owner:root:c',{cacheOnly:true,media:{...media,md5Checksum:''}}),null,'do not preload unverifiable files');
const abort=new AbortController();abort.abort();
await assert.rejects(request('owner:root:a',{signal:abort.signal}),{name:'AbortError'});
console.log('PASS: persistent private song cache reuses MD5/size, scopes accounts/roots, rejects corrupt and cancelled transfers');

// OPFS simulation models a retained prefix across a short response and
// reopens a new writable handle with its previously committed contents.
const disk=new Map();
function folder(path){
  return {getDirectoryHandle:async name=>folder(path+'/'+name),
    removeEntry:async name=>{disk.delete(path+'/'+name);},
    getFileHandle:async name=>{
      const key=path+'/'+name;
      if(!disk.has(key))disk.set(key,new Uint8Array());
      return {getFile:async()=>new Blob([disk.get(key)]),
        createWritable:async({keepExistingData})=>{
          let buffer=keepExistingData?disk.get(key).slice():new Uint8Array(),pos=0;
          return {seek:async offset=>{pos=offset;},
            write:async data=>{
              const result=new Uint8Array(Math.max(buffer.length,pos+data.length));
              result.set(buffer);result.set(data,pos);pos+=data.length;buffer=result;
            },
            close:async()=>disk.set(key,buffer),abort:async()=>{}};
        }};
    }};
}
context.navigator.storage.getDirectory=async()=>folder('');
context.navigator.locks={request:async(_key,fn)=>fn()};
const offsets=[];
const rangeFetcher=async offset=>{
  offsets.push(offset);
  if(!offset)return new Response(bytes.slice(0,6));
  return new Response(bytes.slice(offset),{status:206,headers:{
    'Content-Range':'bytes '+offset+'-'+(bytes.length-1)+'/'+bytes.length}});
};
await assert.rejects(request('owner:resume',{rangeFetcher}),/interrupted/);
assert.equal(await (await request('owner:resume',{rangeFetcher})).text(),'MIDI test payload');
assert.deepEqual(offsets,[0,6]);
assert.equal(disk.size,0,'partial removed only after full verified cache commit');
console.log('PASS: media prefix survives interrupted download, HTTP 206 resumes and verifies');

// Revision cache supports verified PC path/size rows without MD5, with exact byte length and account isolation.
const portable={fileId:'portable001',path:'SONGS/P/P001.xmid',cacheSongCode:'P001',cacheMode:'path-size-v1',size:bytes.length,modifiedTime:'2026-12-06T12:00:00Z'};
const before=fetches;
assert.equal(api.cacheable(portable),true);
assert.equal(api.cacheable({...portable,modifiedTime:''}),false);
assert.equal(await (await request('owner:portable',{media:portable,cacheOnly:true})).text(),'MIDI test payload');
assert.equal(await (await request('owner:portable',{media:portable})).text(),'MIDI test payload');
assert.equal(fetches,before+1);
assert.equal(await (await request('owner:portable',{media:{...portable,modifiedTime:'2026-12-06T12:01:00Z'}})).text(),'MIDI test payload');
assert.equal(fetches,before+2,'same size but new revision must fetch again');
await assert.rejects(request('owner:portable-bad',{media:portable,fetcher:async()=>new Response(bytes.slice(0,2))}),/size mismatch/);
assert.equal(await request('owner:portable-unknown',{media:{...portable,modifiedTime:''},cacheOnly:true}),null);
console.log('PASS: path/revision cache, no MD5, reuse, revision invalidation and truncated response rejection');

// Reserve in-flight media bytes before downloading a different part. The
// simulated free storage permits just one part, including the 32 MiB reserve.
const MiB=1024**2;
context.navigator.storage.estimate=async()=>({quota:40*MiB,usage:8*MiB-bytes.length-1});
let startFirst,finishFirst;
const startedFirst=new Promise(resolve=>{startFirst=resolve;});
const firstGate=new Promise(resolve=>{finishFirst=resolve;});
let firstDownloads=0,secondDownloads=0;
const owner='owner:concurrent-quota';
const pendingFirst=request(owner,{cacheOnly:true,fetcher:async()=>{
  firstDownloads++;startFirst();await firstGate;return new Response(bytes);
}});
await startedFirst;
const samePart=request(owner,{cacheOnly:true,fetcher:async()=>{
  firstDownloads++;return new Response(bytes);
}});
const otherPart=await request(owner,{cacheOnly:true,media:{...media,fileId:'file0002'},
  fetcher:async()=>{secondDownloads++;return new Response(bytes);}});
assert.equal(otherPart,null,'speculative second part must not overcommit in-flight reservation');
assert.equal(secondDownloads,0,'quota refusal must happen before network download');
finishFirst();
const results=await Promise.all([pendingFirst,samePart]);
assert.deepEqual(await Promise.all(results.map(r=>r.text())),['MIDI test payload','MIDI test payload']);
assert.equal(firstDownloads,1,'same-file concurrent requests must share one transfer');
context.navigator.storage.estimate=async()=>({quota:10*1024**3,usage:0});
assert.equal(await (await request(owner,{cacheOnly:true,media:{...media,fileId:'file0002'}})).text(),'MIDI test payload',
  'reservation must release after transfer so future parts can download');
console.log('PASS: concurrent media quota reservation, same-part deduplication and capacity recovery');

// Fetch without a cache key, then change the selected account/root while
// the network response is pending. No stale response may reach playback.
let current=true,completeResponse;
const waiting=new Promise(resolve=>{completeResponse=resolve;});
const uncached=request('owner:stale',{media:{...media,md5Checksum:''},
  current:()=>current,fetcher:()=>waiting});
current=false;
completeResponse(new Response(bytes));
await assert.rejects(uncached,{name:'AbortError'});
console.log('PASS: stale uncached media response rejected after account/root switch');

// CacheStorage may disappear after opening (for example during storage
// pressure). Speculative requests stop; interactive playback uses Drive.
const originalOpen=context.caches.open;
context.caches.open=async name=>({...await originalOpen(name),keys:async()=>{throw Error('storage temporarily unavailable');}});
const fallbackBefore=fetches;
assert.equal(await request('owner:storage-fault',{cacheOnly:true}),null);
assert.equal(fetches,fallbackBefore);
assert.equal(await (await request('owner:storage-fault')).text(),'MIDI test payload');
assert.equal(fetches,fallbackBefore+1);
context.caches.open=originalOpen;
console.log('PASS: cache quota/list failure safely falls back to direct playback');
