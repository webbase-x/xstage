import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {webcrypto,createHash} from 'node:crypto';
import vm from 'node:vm';
const core=readFileSync(new URL('../cloud-import-core.js',import.meta.url),'utf8');
const src=readFileSync(new URL('../web-catalog-disk.js',import.meta.url),'utf8');
const folders=new Map(),files=new Map();
let afterClose=()=>{},wrapFile=file=>file;
function dir(path){
  return {
    async getDirectoryHandle(name){const key=path+'/'+name;if(!folders.has(key))folders.set(key,dir(key));return folders.get(key);},
    async getFileHandle(name,opts={}){
      const key=path+'/'+name;
      if(!files.has(key)&&!opts.create)throw new DOMException('Missing','NotFoundError');
      if(!files.has(key))files.set(key,new Blob());
      return {getFile:async()=>wrapFile(files.get(key)),async createWritable(){
        const parts=[];
        return {write:async v=>parts.push(v.slice()),close:async()=>{files.set(key,new Blob(parts));afterClose();},abort:async()=>{}};
      }};
    }
  };
}
const env={Blob,Response,TextEncoder,TextDecoder,DOMException,setTimeout,clearTimeout,console,crypto:webcrypto,
  navigator:{storage:{getDirectory:async()=>dir(''),estimate:async()=>({quota:1e9,usage:0}),persist:async()=>true},
    locks:{request:async(_name,run)=>run()}}};
env.window=env;vm.runInNewContext(core,env);vm.runInNewContext(src,env);
const api=env.XStageWebCatalogDisk;
const bytes=new Uint8Array(200).fill(11);
const md5=value=>createHash('md5').update(value).digest('hex');
const pointer={contentMD5:md5(bytes),contentBytes:bytes.length,catalogFileId:'drive-A'};
let requests=0;
const fetcher=async()=>{requests++;return new Response(bytes);};
let got=await api.getOrFetch({owner:'account:root',pointer,fetcher});
assert.equal(got.fromDisk,false);assert.equal(requests,1);
got=await api.getOrFetch({owner:'account:root',pointer:{...pointer,catalogFileId:'drive-B'},fetcher});
assert.equal(got.fromDisk,true);assert.equal(requests,1,'identical bytes with a different Drive ID must not download again');
const changed=new Uint8Array(200).fill(22),changedPointer={...pointer,contentMD5:md5(changed)};
await assert.rejects(api.getOrFetch({owner:'account:root',pointer:changedPointer,fetcher}),/MD5/);
got=await api.getOrFetch({owner:'account:root',pointer,fetcher});
assert.equal(got.fromDisk,true,'failed replacement preserves previous verified revision');
got=await api.getOrFetch({owner:'account:root',pointer:changedPointer,fetcher:async()=>new Response(changed)});
assert.equal(got.fromDisk,false);
got=await api.getOrFetch({owner:'another-account:root',pointer,fetcher});
assert.equal(got.fromDisk,false,'never expose other account bytes');
console.log('PASS: simulated OPFS streaming persistence, revision reuse, checksum and account scope');

// Owner changes at asynchronous boundaries must not return obsolete bytes.
let currentOwner=true;
afterClose=()=>{currentOwner=false;};
await assert.rejects(api.getOrFetch({owner:'race:root',pointer,fetcher,current:()=>currentOwner}),{name:'AbortError'});
afterClose=()=>{};
currentOwner=true;
let beforeRace=requests;
got=await api.getOrFetch({owner:'race:root',pointer,fetcher,current:()=>currentOwner});
assert.equal(got.fromDisk,true);
assert.equal(requests,beforeRace,'verified bytes may be reused only by the current owner');
wrapFile=file=>({size:file.size,stream(){
  const reader=file.stream().getReader();
  return {getReader:()=>({
    async read(){const part=await reader.read();if(part.done)currentOwner=false;return part;},
    cancel:()=>reader.cancel(),releaseLock:()=>reader.releaseLock()
  })};
}});
await assert.rejects(api.getOrFetch({owner:'race:root',pointer,fetcher,current:()=>currentOwner}),{name:'AbortError'});
wrapFile=file=>file;
assert.equal(requests,beforeRace,'owner change while verifying disk must not trigger network fetch');

// An unresponsive response-header request must abort the uncommitted write.
const originalSetTimeout=env.setTimeout;
env.setTimeout=(callback,_delay)=>originalSetTimeout(callback,0);
try{
  await assert.rejects(api.getOrFetch({owner:'timeout:root',pointer,fetcher:()=>new Promise(()=>{})}),/หยุดตอบสนอง/);
}finally{env.setTimeout=originalSetTimeout;}
got=await api.getOrFetch({owner:'timeout:root',pointer,fetcher});
assert.equal(got.fromDisk,false,'timeout must not publish an incomplete catalog');
console.log('PASS: SQLite owner race, response timeout and safe retry');


// Exercise the actual app fallback when OPFS is not available (e.g. private
// browsing or a legacy browser). A new File ID with the same verified bytes
// must reuse the persistent parsed snapshot; a changed hash must not.
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const start=app.indexOf('function catalogContentKey(');
const end=app.indexOf('// Native APK catalog transport:',start);
assert.ok(start>=0&&end>start);
const pieces=new Map();
const fallback={
  state:{authId:1,catalogCache:new Map()},DOMException,console,
  window:{XStageImportCore:env.XStageImportCore,
    XStageDriveSQLite:{read:async()=>({schemaVersion:1,kind:'snapshot',generation:'g',songs:[]})}},
  loadCatalogPiece:async(owner,key)=>pieces.get(JSON.stringify([owner,key])),
  saveCatalogPiece:async(owner,key,data)=>pieces.set(JSON.stringify([owner,key]),data),
  readCatalogBytes:async response=>new Uint8Array(await response.arrayBuffer()),
  privateFile:async()=>{requests++;return new Response(bytes);}
};
vm.runInNewContext(app.slice(start,end),fallback);
const full={...pointer,schemaVersion:1,layoutVersion:6,directFile:true,format:'xstage-sqlite3-v1',generation:'first'};
const initial=requests;
await fallback.readPublishedCatalog(full,'token',{sub:'account:root'});
assert.equal(requests,initial+1);
fallback.state.catalogCache.clear();
await fallback.readPublishedCatalog({...full,catalogFileId:'drive-B',generation:'second'},'token',{sub:'account:root'});
assert.equal(requests,initial+1,'fallback persistent cache must reuse identical verified bytes');
await assert.rejects(fallback.readPublishedCatalog({...full,contentMD5:md5(changed)},'token',{sub:'account:root'}),/MD5/);
assert.equal(requests,initial+2);
await fallback.readPublishedCatalog(full,'token',{sub:'different-root'});
assert.equal(requests,initial+3,'fallback cache must isolate library scope');

// Cloud binding must verify every sidecar before modifying ANY Drive ID.
const bindStart=app.indexOf('function getFileId(');
const bindEnd=app.indexOf('function requestHeaders(',bindStart);
assert.ok(bindStart>=0&&bindEnd>bindStart);
const folderMime='application/vnd.google-apps.folder';
const entries={
  ROOT:[{id:'SONGS_123',name:'SONGS',mimeType:folderMime,parents:['ROOT']}],
  SONGS_123:[
    {id:'MIDI_123',name:'song.mid',mimeType:'audio/midi',size:'200',md5Checksum:md5(bytes),parents:['SONGS_123']},
    {id:'LYRIC_123',name:'song.json',mimeType:'application/json',size:'200',md5Checksum:md5(bytes),parents:['SONGS_123']}
  ]
};
const binding={state:{token:'token',libraryRootId:'ROOT'},DOMException,
  isRetiredDriveRoot:()=>false,
  driveList:async q=>entries[q.match(/^'([^']+)'/)[1]].filter(x=>q.includes("name='"+x.name+"'"))};
vm.runInNewContext(app.slice(bindStart,bindEnd),binding);
const song={sourceFormat:'MIDI',pendingDriveLink:true,
  midi:{path:'SONGS/song.mid',size:200,md5Checksum:md5(bytes),fileId:''},
  lyrics:{path:'SONGS/song.json',size:200,md5Checksum:md5(changed),fileId:''}};
assert.equal(binding.playable(song),true);
await assert.rejects(binding.resolvePcDriveLink(song,'token'),/MD5/);
assert.equal(song.midi.fileId,'');assert.equal(song.lyrics.fileId,'');assert.equal(song.pendingDriveLink,true);
song.lyrics.md5Checksum=md5(bytes);
await binding.resolvePcDriveLink(song,'token');
assert.equal(song.midi.fileId,'MIDI_123');assert.equal(song.lyrics.fileId,'LYRIC_123');assert.equal(song.pendingDriveLink,false);
console.log('PASS: fallback cache content identity and atomic Cloud media binding');


// Publication uses fresh folder listings and validates pending rows as a
// group; an incomplete Google Drive desktop sync cannot publish stale IDs.
const importer=readFileSync(new URL('../cloud-import.js',import.meta.url),'utf8');
const cloudStart=importer.indexOf('async function bindPendingCatalogRows(');
const cloudEnd=importer.indexOf('async function loadCatalog(',cloudStart);
assert.ok(cloudStart>=0&&cloudEnd>cloudStart);
const cloud={MIME_FOLDER:folderMime,isRetiredDriveRoot:()=>false,
  driveId:id=>id,fail:message=>{throw Error(message);}};
vm.runInNewContext(importer.slice(cloudStart,cloudEnd),cloud);
let lists=0;
const drive={list:async q=>{lists++;return entries[q.match(/^'([^']+)'/)[1]];}};
const pending={...song,pendingDriveLink:true,midi:{...song.midi,fileId:''},
  lyrics:{...song.lyrics,fileId:'',md5Checksum:md5(changed)}};
const rows=new Map([['song',pending]]);
await assert.rejects(cloud.bindPendingCatalogRows(drive,'ROOT',rows),/MD5/);
assert.equal(rows.get('song').midi.fileId,'');
pending.lyrics.md5Checksum=md5(bytes);lists=0;
assert.equal(await cloud.bindPendingCatalogRows(drive,'ROOT',rows),1);
assert.equal(lists,2,'each shared folder must be listed once per verification');
assert.equal(rows.get('song').lyrics.fileId,'LYRIC_123');
assert.equal(rows.get('song').pendingDriveLink,false);
console.log('PASS: Cloud publication binds only complete verified portable media groups');


// Simulate both runtime paths using the production polling implementation.
// A changed Cloud generation during download must not activate stale data.
const pollStart=app.indexOf('function directCatalogPointer(');
const pollEnd=app.indexOf('setInterval(pollPublishedCatalog,45000);',pollStart);
assert.ok(pollStart>=0&&pollEnd>pollStart);
for(const native of [false,true]){
  const oldFile={id:'db-file-A',name:'songs.sqlite3',md5Checksum:md5(bytes),size:bytes.length};
  const newFile={...oldFile,md5Checksum:md5(changed)};
  const st={token:'token',libraryRootId:'ROOT',accountSub:'account',authId:1,
    catalogStartupAuthId:null,catalogPolling:false,catalogGeneration:'old',
    queue:[],loading:false,current:null,songs:[{webSongId:'old'}],nativeCatalogDeferred:null};
  let file=oldFile,folders=[{id:'DB_123'}],transfers=0,activations=0,failListing=false;
  let duplicateOnRecheck=false,folderReads=0;
  let afterTransfer=()=>{},accessError=null,rootChecks=0,resets=0,authClears=0;
  const candidate={schemaVersion:1,kind:'snapshot',generation:'new',songs:[{webSongId:'new'}]};
  const ctx={state:st,console:{warn(){}},isRetiredDriveRoot:()=>false,
    catalogContentKey:fallback.catalogContentKey,
    selectedDriveRootById:async(id,token)=>{assert.equal(id,'ROOT');assert.equal(token,'token');rootChecks++;if(accessError)throw accessError;return {id};},
    clearActiveAuth:()=>{authClears++;},resetPrivate:opts=>{assert.equal(opts.revoke,false);resets++;st.libraryRootId='';st.songs=[];},
    driveList:async q=>{
      if(failListing)throw Error('simulated network interruption');
      if(q.includes("name='DB'")){
        folderReads++;
        return duplicateOnRecheck&&folderReads===2?[...folders,{id:'duplicate'}]:folders;
      }
      return file?[file]:[];
    },
    nativeCatalogBridgeAvailable:()=>native,
    stageNativeCatalog:async()=>{transfers++;afterTransfer();return {count:1,capability:'fixture'};},
    activateNativeCatalog:(_data,p)=>{activations++;st.catalogGeneration=p.generation;},
    readPublishedCatalog:async()=>{transfers++;afterTransfer();return candidate;},
    playbackHasActiveIntent:()=>false,libraryCacheOwner:(sub,root)=>sub+':'+root,
    restorePersistentQueue(){},renderSongs(){},renderQueue(){},saveCachedCatalog:async()=>{},
    playable:()=>true,num:String,setStatus(){},ui:{libraryState:{},songTotal:{}}};
  vm.runInNewContext(app.slice(pollStart,pollEnd),ctx);
  st.catalogGeneration=ctx.directCatalogPointer(oldFile).generation;
  await ctx.pollPublishedCatalog();
  assert.equal(transfers,0,'same revision: metadata only');
  st.catalogGeneration='old';
  afterTransfer=()=>{file=newFile;};
  await ctx.pollPublishedCatalog();
  assert.equal(st.catalogGeneration,'old','newer cloud revision must retain the old active catalog');
  assert.equal(activations,0);
  assert.equal(st.nativeCatalogDeferred,null);
  afterTransfer=()=>{failListing=true;};
  await ctx.pollPublishedCatalog();
  assert.equal(st.catalogGeneration,'old','network error during revalidation must retain the old catalog');
  failListing=false;
  afterTransfer=()=>{};
  folderReads=0;duplicateOnRecheck=true;
  await ctx.pollPublishedCatalog();
  assert.equal(st.catalogGeneration,'old','ambiguous DB at revalidation must not activate');
  duplicateOnRecheck=false;
  await ctx.pollPublishedCatalog();
  assert.equal(st.catalogGeneration,ctx.directCatalogPointer(newFile).generation);
  if(native)assert.equal(activations,1);
  else assert.equal(st.songs[0].webSongId,'new');
  const before=transfers;
  await ctx.pollPublishedCatalog();
  assert.equal(transfers,before,'unchanged revision after recovery: no download');
  file={...newFile,md5Checksum:'',modifiedTime:'later'};
  await ctx.pollPublishedCatalog();
  assert.equal(transfers,before,'weak revision without checksum must not replace verified catalog');
  assert.ok(rootChecks>0,'shared reader checks root access before polling');
  accessError=Object.assign(Error('temporary outage'),{driveStatus:503});
  await ctx.pollPublishedCatalog();
  assert.equal(resets,0);assert.equal(st.libraryRootId,'ROOT');
  accessError=Object.assign(Error('revoked'),{driveStatus:403});
  await ctx.pollPublishedCatalog();
  assert.equal(resets,1);assert.equal(authClears,1);assert.equal(st.libraryRootId,'');assert.equal(st.songs.length,0);
  assert.equal(transfers,before,'revoked reader must not download a new catalog');
}
console.log('PASS: simulated Web and APK Cloud revision race, offline recovery and unchanged refresh');
