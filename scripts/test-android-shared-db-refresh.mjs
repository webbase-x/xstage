import assert from 'node:assert/strict';
import fs from 'node:fs';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const start=app.indexOf('async function catalogRevisionStillPublished(');
const end=app.indexOf('\nsetInterval(pollPublishedCatalog,45000);',start);
assert.ok(start>=0&&end>start);
const source=app.slice(start,end);
const make=new Function('state','isRetiredDriveRoot','driveList','activeDriveCatalog',
  'catalogContentKey','libraryCacheOwner','readPublishedCatalog','playable','saveCachedCatalog','ui','num',
  'renderSongs','renderQueue','setStatus','console','selectedDriveRootById','clearActiveAuth','resetPrivate',source+'\nreturn pollPublishedCatalog;');
function fixture(){
  const state={authId:1,token:'token',accountSub:'account',libraryRootId:'root1',
    catalogDbDirId:'',catalogGeneration:'',songs:[],queue:[{code:'Q'}],current:{code:'NOW'}};
  const ui={songTotal:{},libraryState:{}};
  const f={state,ui,folders:[],pointer:null,readCount:0,renderCount:0,warnings:[],saved:[],
    beforeRead:null,queries:[],rootError:null,rootChecks:0,cleared:0,resets:0};
  f.poll=make(state,id=>id==='retired',async(q,t)=>{
    f.queries.push(q);assert.equal(t,'token');
    assert.match(q,/^'root1' in parents and name='DB'/);return f.folders;
  },async(id,t)=>{assert.equal(id,'db1');assert.equal(t,'token');return f.pointer?{pointer:f.pointer}:null;},
  pointer=>/^[a-f0-9]{32}$/.test(pointer?.contentMD5||'')&&pointer.contentBytes>=100?pointer.contentMD5+':'+pointer.contentBytes:'',
  (sub,root)=>sub+':'+root,async(pointer,t,{sub})=>{
    assert.equal(sub,'account:root1');f.readCount++;f.beforeRead?.();
    return {songs:[{code:pointer.generation,title:'เพลงทดสอบ'}]};
  },()=>true,(owner,pointer,catalog)=>f.saved.push([owner,pointer.generation,catalog]),
  ui,String,()=>f.renderCount++,()=>{},()=>{},{warn:msg=>f.warnings.push(msg)},
  async(id,t)=>{assert.equal(id,'root1');assert.equal(t,'token');f.rootChecks++;if(f.rootError)throw f.rootError;return {id};},
  ()=>f.cleared++,opts=>{assert.equal(opts.revoke,false);f.resets++;state.libraryRootId='';state.songs=[];state.queue=[];});
  return f;
}
{
  const f=fixture();
  await f.poll();assert.equal(f.readCount,0);
  f.folders=[{id:'db1'}];f.pointer={generation:'pc-v1',contentMD5:'a'.repeat(32),contentBytes:4096};
  await f.poll();
  assert.equal(f.readCount,0,'queued tracks take priority over legacy full-catalog download');
  f.state.queue=[];
  await f.poll();
  assert.equal(f.state.catalogDbDirId,'db1');
  assert.equal(f.state.songs[0].code,'pc-v1');
  assert.equal(f.state.catalogGeneration,'pc-v1');
  assert.equal(f.ui.songTotal.textContent,'1 เพลง');
  assert.equal(f.saved[0][0],'account:root1');
  await f.poll();assert.equal(f.readCount,1);
  f.state.queue=[{code:'Q'}];
  f.pointer={generation:'web-v2',contentMD5:'b'.repeat(32),contentBytes:8192};await f.poll();
  assert.equal(f.state.songs[0].code,'pc-v1');
  assert.deepEqual(f.state.queue,[{code:'Q'}]);
  f.state.queue=[];await f.poll();
  assert.equal(f.state.songs[0].code,'web-v2');
  assert.deepEqual(f.state.current,{code:'NOW'});
  f.folders=[];await f.poll();assert.equal(f.state.songs[0].code,'web-v2');
}
{
  const f=fixture();f.folders=[{id:'db1'},{id:'db2'}];await f.poll();
  assert.equal(f.readCount,0);assert.equal(f.warnings.length,1);
}
{
  const f=fixture();f.folders=[{id:'db1'}];f.pointer={generation:'pc-v1',contentMD5:'a'.repeat(32),contentBytes:4096};f.state.queue=[];
  f.beforeRead=()=>{f.state.libraryRootId='root2';};
  await f.poll();assert.equal(f.state.songs.length,0);assert.equal(f.saved.length,0);
  assert.equal(f.state.catalogPolling,false);
}
{
  const f=fixture();f.state.libraryRootId='retired';await f.poll();
  assert.equal(f.queries.length,0);
}
{
  const f=fixture();f.folders=[{id:'db1'}];
  f.pointer={generation:'pc-v1',contentMD5:'a'.repeat(32),contentBytes:4096};
  f.state.queue=[];await f.poll();assert.equal(f.state.songs.length,1);
  const reads=f.readCount;
  f.rootError=Object.assign(Error('offline'),{driveStatus:503});
  await f.poll();assert.equal(f.resets,0);assert.equal(f.state.songs.length,1);
  f.rootError=Object.assign(Error('revoked'),{driveStatus:403});
  await f.poll();assert.equal(f.cleared,1);assert.equal(f.resets,1);
  assert.equal(f.state.songs.length,0);assert.equal(f.readCount,reads);
  assert.ok(f.rootChecks>=3);
}
console.log('PASS: Android/Web discovers PC-created SQLite, refreshes revisions and preserves playback; duplicate/retired/switch/revoke guards');
