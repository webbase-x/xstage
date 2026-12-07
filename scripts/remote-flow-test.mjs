import fs from 'node:fs';
import assert from 'node:assert/strict';

// Behavioral regression of the host/mobile song-request contract.
// No browser, PeerJS service, Google token or private Drive access is needed.
const source=fs.readFileSync(new URL('../stage-controls.js',import.meta.url),'utf8');
const first=source.indexOf('  function acceptRequest(conn,msg,limits){');
const last=source.indexOf('\n  function handleControl(',first);
assert.ok(first>=0&&last>first,'host request handler must exist');
const implementation=source.slice(first,last);

function harness({active=false,token=true,queueSize=0,playableSong=true,native=false,paused=false,missingSource=false,loading=false,preparing=false,ended=false,stopped=false}={}){
  const messages=[],activity=[],limits=[];
  const state={
    token:token?'test-token':null,
    songs:[{code:'001',title:'ทดสอบคำขอเพลง',artist:'ทดสอบ'}],
    queue:Array.from({length:queueSize},()=>({title:'queued'})),
    nativeCatalog:native?{capability:'native-active'}:null,
    loading,preparingSong:preparing?{}:null,userStopped:stopped,
    current:active?{title:'currently playing'}:null
  };
  const ui={player:{src:active&&!missingSource?'blob:active':'',ended,paused:!active||paused,currentTime:0}};
  let playCount=0,queueAdds=0;
  const accept=new Function('state','ui','send','playable','addToQueue','playNext','activity','redrawActivity','broadcastStatus','catalogSongById',
    'let sequence=0;'+implementation+';return acceptRequest')(
      state,ui,(_conn,message)=>messages.push(message),
      ()=>playableSong,
      song=>{state.queue.push(song);queueAdds++;},
      ()=>{state.queue.shift();playCount++;},
      activity,()=>{},()=>{},id=>id==='stable-42'?{webSongId:id,title:'Native song'}:null
    );
  return {
    request:(message={},conn={})=>accept(conn, {requestId:42,index:0,singer:'Guest',...message},limits),
    get messages(){return messages;},
    get queueAdds(){return queueAdds;},
    get playCount(){return playCount;},
    get activity(){return activity;}
  };
}

{
  const test=harness();
  test.request();
  assert.equal(test.playCount,1,'empty queue starts playback');
  assert.equal(test.messages[0].type,'request-received');
  assert.equal(test.messages[0].result,'starting','request is not acknowledged as playing before media starts');
  assert.equal(test.messages[0].requestId,42,'receipt must match the phone request');
}
{
  const test=harness({active:true});
  test.request();
  assert.equal(test.playCount,0,'active track must not be interrupted');
  assert.equal(test.messages[0].result,'queued');
}
{
  const test=harness();
  test.request({index:200,requestId:43});
  assert.equal(test.messages[0].type,'request-error');
  assert.equal(test.messages[0].requestId,43,'invalid song must receive an error ACK');
}
{
  const test=harness({token:false});
  test.request();
  assert.equal(test.messages[0].type,'request-error','not-ready library must answer');
  assert.equal(test.playCount,0);
}
{
  const test=harness({queueSize:150});
  test.request();
  assert.equal(test.messages[0].type,'request-error','queue capacity guard');
}
{
  const test=harness({playableSong:false});
  test.request();
  assert.equal(test.messages[0].type,'request-error','missing audio guard');
}
{
  const test=harness({active:true});
  for(let n=0;n<9;n++)test.request({requestId:n});
  assert.equal(test.messages[8].type,'request-error','ninth request in one minute must be rate-limited');
  assert.equal(test.messages[8].requestId,8,'rate limit must identify the request');
}

{
  const test=harness({queueSize:1,active:false});
  test.request();
  assert.equal(test.playCount,0,'a second request only joins the existing queue, even when stage is idle');
  assert.equal(test.messages[0].result,'queued','queued requests are not claimed to be playing');
}
{
  const test=harness({queueSize:1,active:true});
  test.request();
  assert.equal(test.playCount,0,'incoming request must never interrupt a playing song');
  assert.equal(test.queueAdds,1);
}
for(const options of [{active:true,paused:true},{active:true,missingSource:true},{loading:true},{preparing:true}]){
  const t=harness(options);t.request();t.request({requestId:43});
  assert.equal(t.playCount,0,'remote request must not preempt paused/buffering/preparing song');
  assert.equal(t.queueAdds,2);
  assert.ok(t.messages.every(m=>m.result==='queued'));
}
for(const options of [{active:true,ended:true},{active:true,stopped:true}]){
  const t=harness(options);t.request();
  assert.equal(t.playCount,1,'finished or explicitly stopped stage may start a song');
}
const player=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const remote=fs.readFileSync(new URL('../remote.js',import.meta.url),'utf8');
{
  const start=remote.indexOf('  function updatePlaybackReceipt(data){');
  const end=remote.indexOf('  function discardOwnerToken()',start);
  assert.ok(start>=0&&end>start);
  const rows=[1,2].map(id=>({dataset:{receiptId:String(id)},textContent:'เพลงเดียวกัน · กำลังเตรียมเพลง'}));
  for(const row of rows)row.remove=()=>rows.splice(rows.indexOf(row),1);
  const update=new Function('history',"let lastActiveRequests='';"+remote.slice(start,end)+'return updatePlaybackReceipt;')({children:rows});
  update({receiptId:1,title:'เพลงเดียวกัน',state:'playing'});
  assert.equal(rows[0].textContent,'เพลงเดียวกัน · กำลังเล่น');
  assert.equal(rows[1].textContent,'เพลงเดียวกัน · กำลังเตรียมเพลง');
  update({receiptId:1,title:'เพลงเดียวกัน',state:'completed'});
  update({receiptId:1,title:'เพลงเดียวกัน',state:'loading'});
  assert.equal(rows.length,1,'Finished request disappears immediately');
  assert.equal(rows[0].dataset.receiptId,'2');
  update({receiptId:2,title:'เพลงเดียวกัน',state:'skipped'});
  assert.equal(rows.length,0,'Skipped request disappears immediately');
  assert.ok(player.includes("publishPlaybackStatus('completed'"));
}

assert.ok(player.includes('publishPlaybackStatus(\'loading\'')&&player.includes('publishPlaybackStatus(\'playing\'')&&player.includes('publishPlaybackStatus(\'error\''),
  'host playback must report loading, actual playing, and Drive/media failures');
assert.ok(source.includes("type:'playback-status'")&&remote.includes("data.type==='playback-status'"),
  'mobile remote must receive actual TV playback feedback');

 // Host reconnect: never create a second retry timer, preserve session, and stop on replacement.
 const start=source.indexOf('  function scheduleHostReconnect(active){');
 const end=source.indexOf("  window.addEventListener('online'",start);
 assert.ok(start>=0&&end>start);
 const timers=[],messages=[],net={onLine:true};
 let reconnects=0;
 const active={peer:{disconnected:true,destroyed:false,reconnect(){reconnects++;}},reconnectAttempts:0,reconnectTimer:0};
 const hostRetry=new Function('session','navigator','status','setTimeout',
   source.slice(start,end)+';return {scheduleHostReconnect,replace:()=>{session=null;}}')(
   active,net,message=>messages.push(message),(fn,delay)=>{timers.push({fn,delay});return timers.length;});
 hostRetry.scheduleHostReconnect(active);hostRetry.scheduleHostReconnect(active);
 assert.equal(timers.length,1,'duplicate disconnect events must share one timer');
 assert.equal(timers[0].delay,1000);
 timers[0].fn();assert.equal(reconnects,1);
 net.onLine=false;hostRetry.scheduleHostReconnect(active);
 assert.equal(timers.length,1,'offline state must not start a peer reconnect');
 net.onLine=true;hostRetry.scheduleHostReconnect(active);
 assert.equal(timers[1].delay,2000);
 hostRetry.replace();timers[1].fn();assert.equal(reconnects,1,'old session timer must not reconnect after replacement');
 assert.ok(source.includes('if(generation!==sessionGeneration)return;'),'stale QR initialization must stop');
 assert.ok(remote.includes('if(connecting&&!force)return;')&&remote.includes('peer=null;conn=null;'),
   'mobile remote must suppress overlapping connect attempts and ignore retired peer callbacks');

console.log('X-Stage mobile remote request and reconnect contract passed');

{
  const t=harness({native:true,active:true});
  t.request({index:123},{xstageNativeResults:{capability:'native-active',items:new Map([[123,'stable-42']])}});
  assert.equal(t.messages[0].type,'request-received');
  assert.equal(t.messages[0].title,'Native song');
  t.request({index:123},{xstageNativeResults:{capability:'stale',items:new Map([[123,'stable-42']])}});
  assert.equal(t.messages[1].type,'request-error');
  t.request({index:999},{xstageNativeResults:{capability:'native-active',items:new Map([[123,'stable-42']])}});
  assert.equal(t.messages[2].type,'request-error');
}

{
  const start=remote.indexOf('  function autoStatus(){');
  const end=remote.indexOf('\n  }',start);
  assert.ok(start>=0&&end>start);
  const events=[],doc={hidden:false},net={onLine:true};
  const run=new Function('document','navigator','send','disconnected','scheduleReconnect',
    'connecting','approved','conn','reconnectTimer','lastStatusAt',
    remote.slice(start,end+4)+'\nreturn autoStatus;');
  const tick=(options={})=>run(doc,net,msg=>events.push(msg.type),
    ()=>events.push('stale'),()=>events.push('reconnect'),
    !!options.connecting,options.approved!==false,{open:options.open!==false},
    options.timer||0,Date.now()-(options.age||0))();
  tick();assert.deepEqual(events,['refresh']);
  doc.hidden=true;tick();doc.hidden=false;
  net.onLine=false;tick();net.onLine=true;
  tick({connecting:true});assert.equal(events.length,1);
  tick({age:16000});assert.equal(events.pop(),'refresh');
  tick({age:46000});assert.equal(events.pop(),'stale');
  tick({approved:false});assert.equal(events.pop(),'reconnect');
  tick({approved:false,timer:1});assert.equal(events.length,1);
}
{
  const begin=source.indexOf('  async function handleAdmin(entry,msg){');
  const finish=source.indexOf('\n  async function verifyOwner',begin);
  assert.ok(begin>=0&&finish>begin);
  const actions=[],results=[];
  const admin=new Function('clickHost','adminResult','broadcastStatus',
    source.slice(begin,finish)+'\nreturn handleAdmin;')(
      action=>{actions.push(action);return action==='midi-key-up';},
      (_entry,_action,ok)=>results.push(ok),()=>{});
  await admin({role:'guest'},{action:'midi-key-up'});
  assert.deepEqual(actions,[]);assert.equal(results.pop(),false);
  await admin({role:'owner'},{action:'midi-key-up'});
  assert.deepEqual(actions,['midi-key-up']);assert.equal(results.pop(),true);
  await admin({role:'owner'},{action:'midi-key-down'});
  assert.equal(results.pop(),false);
}

{
  const begin=source.indexOf('  function remoteCatalogReady(){');
  const end=source.indexOf('  function snapshot(entry){',begin);
  assert.ok(begin>=0&&end>begin);
  const state={token:'test',songs:[],catalogGeneration:'',nativeCatalog:null};
  const model=new Function('state',source.slice(begin,end)+'return {remoteCatalogReady,remoteCatalogStatus};')(state);
  assert.equal(model.remoteCatalogReady(),false,'Google authorization alone is not catalog readiness');
  const initial=model.remoteCatalogStatus();
  state.nativeCatalog={count:0,capability:'invalid'};
  assert.equal(model.remoteCatalogReady(),false,'zero-song native catalog cannot report ready');
  state.nativeCatalog={count:50500,capability:'test'};
  const loaded=model.remoteCatalogStatus();
  assert.equal(loaded.ready,true);
  assert.equal(loaded.catalogCount,50500);
  assert.notEqual(loaded.catalogEpoch,initial.catalogEpoch);
  assert.equal(model.remoteCatalogStatus().catalogEpoch,loaded.catalogEpoch);
  const a=source.indexOf("        if(msg.type==='search'){");
  const b=source.indexOf("        }else if(msg.type==='request')",a);
  assert.ok(a>=0&&b>a);
  const messages=[],conn={},entry={lastSearch:0};
  const handle=new Function('msg','entry','conn','state','entryPermissions','send','remoteCatalogReady',
    'nativeCatalogPager','playable','songIdentity','console','createSearchPager',source.slice(a,b)+'}');
  const invoke=(pager,seq,page=0,webPager=pager)=>{
    entry.lastSearch=0;
    handle({type:'search',query:'รัก',querySequence:seq,page},entry,conn,state,()=>({search:true}),
      (_,msg)=>messages.push(msg),model.remoteCatalogReady,pager,()=>true,x=>x.webSongId,{warn(){}},webPager);
  };
  invoke(()=>{let more=true;return {get hasMore(){return more;},next(){more=false;
    return [{webSongId:'browser/xmid/test',code:'001',title:'รักเธอ',artist:'ทดสอบ'}];}};},1);
  assert.equal(messages.at(-1).items[0].title,'รักเธอ');
  assert.equal(conn.xstageNativeResults.items.get(messages.at(-1).items[0].index),'browser/xmid/test');
  // Rapid input receives a retry hint rather than an unanswered request.
  entry.lastSearch=Date.now();
  handle({type:'search',query:'น้ำตา',querySequence:8},entry,conn,state,()=>({search:true}),
    (_,msg)=>messages.push(msg),model.remoteCatalogReady,()=>{throw Error('throttled query must not read DB');},()=>true,x=>x.webSongId,{warn(){}});
  assert.equal(messages.at(-1).retryAfter,250);
  assert.equal(messages.at(-1).querySequence,8);
  invoke(()=>{throw Error('SQLite unavailable');},2);
  assert.ok(messages.at(-1).searchError);
  assert.equal(messages.at(-1).querySequence,2);
  assert.equal(conn.xstageNativeResults,null);
  // More than the old 30-result limit, including retries of the same page.
  const songs=Array.from({length:67},(_,i)=>({webSongId:'song/'+i,code:String(i),title:'รัก '+i,artist:'ศิลปิน'}));
  let created=0;
  const pager=()=>{created++;let offset=0;return {get hasMore(){return offset<songs.length;},next(){const rows=songs.slice(offset,offset+17);offset+=rows.length;return rows;}};};
  const seen=[];
  for(let page=0;page<14;page++){
    invoke(pager,10,page);
    const response=messages.at(-1);
    assert.equal(response.page,page);
    assert.ok(response.items.length<=5);
    seen.push(...response.items.map(x=>x.code));
    if(page===2){invoke(pager,10,page);assert.deepEqual(messages.at(-1).items,response.items);}
    assert.equal(response.hasMore,page<13);
  }
  assert.equal(created,1);assert.deepEqual(seen,songs.map(x=>x.code));
  assert.equal(conn.xstageNativeResults.items.size,67);
  state.nativeCatalog={count:67,capability:'replacement'};
  invoke(pager,10,2);assert.equal(messages.at(-1).reset,true);
  state.nativeCatalog=null;
  state.songs=songs;
  created=0;const webSeen=[];
  for(let page=0;page<14;page++){invoke(()=>{throw Error('native not expected');},11,page,pager);webSeen.push(...messages.at(-1).items.map(x=>x.index));}
  assert.deepEqual(webSeen,songs.map((_,i)=>i));assert.equal(created,1);
  state.songs=[];
  invoke(()=>{throw Error('must not read');},3);
  assert.equal(messages.at(-1).notReady,true);
  assert.ok(remote.includes("ready&&(!wasReady||catalogChanged||resumeSearch)")&&remote.includes('data.querySequence!==querySequence'),
    'mobile must retry a pending term on catalog activation and ignore stale results');
}

{
  const a=source.indexOf('  const remoteMenuTargets=Object.freeze({');
  const b=source.indexOf('  function snapshot(entry){',a);
  assert.ok(a>=0&&b>a);
  const events=[],clicks=[];
  const element=(value,extra={})=>({value,disabled:false,hidden:false,dispatchEvent:e=>events.push(e.type),...extra});
  const font=element('builtin:TimGM6mb',{onchange(){},options:[
    {value:'builtin:TimGM6mb',text:'GM'},{value:'approved-font',text:'Approved'},{value:'disabled-font',disabled:true}]});
  const controls={'xstage-soundfont-select':font,'cloud-import-open':{hidden:false,disabled:false,click:()=>clicks.push('library')},
    'video-lyrics-toggle':{hidden:true,disabled:false,click:()=>clicks.push('video')}};
  const ui={seek:element('0'),volume:element('80')};
  const model=new Function('byId','ui','Event',source.slice(a,b)+'return {ownerSettingsState,applyOwnerSetting};')(
    id=>controls[id],ui,class{constructor(type){this.type=type;}});
  const settings=model.ownerSettingsState();
  assert.equal(settings.soundfont.options.length,2);
  assert.equal(settings.menu['open-library'],true);
  assert.equal(settings.menu['video-lyrics'],false);
  assert.match(model.applyOwnerSetting('soundfont-select','approved-font'),/SoundFont/);
  assert.equal(font.value,'approved-font');
  assert.throws(()=>model.applyOwnerSetting('soundfont-select','arbitrary-id'));
  assert.throws(()=>model.applyOwnerSetting('soundfont-select','disabled-font'));
  model.applyOwnerSetting('seek-position',450);assert.equal(ui.seek.value,'450');
  model.applyOwnerSetting('volume-set',75);assert.equal(ui.volume.value,'75');
  assert.throws(()=>model.applyOwnerSetting('volume-set',101));
  assert.throws(()=>model.applyOwnerSetting('seek-position','450'));
  model.applyOwnerSetting('open-library');assert.deepEqual(clicks,['library']);
  assert.throws(()=>model.applyOwnerSetting('video-lyrics'));
  assert.equal(model.applyOwnerSetting('arbitrary-dom-id'),null);
  assert.deepEqual(events,['change','input','input']);
  const start=source.indexOf('  async function handleAdmin(entry,msg){');
  const end=source.indexOf('\n  async function verifyOwner',start);
  const results=[];
  const dispatch=new Function('applyOwnerSetting','adminResult','broadcastStatus',
    source.slice(start,end)+'return handleAdmin;')(model.applyOwnerSetting,
      (_entry,_action,ok)=>results.push(ok),()=>{});
  await dispatch({role:'guest'},{action:'volume-set',value:12});
  assert.equal(results.pop(),false);assert.equal(ui.volume.value,'75');
  await dispatch({role:'owner'},{action:'volume-set',value:12});
  assert.equal(results.pop(),true);assert.equal(ui.volume.value,'12');
}

// Search response loss: retry only the active sequence, bound retries, and
// preserve the query across a reconnect. Simulate the actual input handler.
{
 const start=remote.indexOf("  search.addEventListener('input',()=>{");
 const end=remote.indexOf("  search.addEventListener('keydown'",start);
 assert.ok(start>=0&&end>start);
 const search={value:'น้ำตา',addEventListener(name,fn){this[name]=fn;}},results={textContent:'',replaceChildren(){}};
 const sent=[],timers=new Map();let timerId=0,disconnects=0;
 const run=new Function('search','results','setTimeout','clearTimeout','send','document','disconnected',
  'let searchTimer=0,searchReplyTimer=0,querySequence=0,ready=true,approved=true,searchPage=0,searchPending=false,submitSearchPage=null;const moreSongs={},recentSearchCache=new Map();function resetSearchPaging(){searchPage=0;searchPending=false;}function report(){}\n'+remote.slice(start,end));
 run(search,results,(fn,delay)=>{timers.set(++timerId,{fn,delay});return timerId;},id=>timers.delete(id),msg=>{sent.push(msg);return true;},{hidden:false},()=>disconnects++);
 const fire=delay=>{const found=[...timers].find(([,v])=>v.delay===delay);assert.ok(found);timers.delete(found[0]);found[1].fn();};
 search.input();fire(180);fire(6000);fire(6000);fire(6000);
 assert.equal(sent.length,3);assert.ok(sent.every(x=>x.query==='น้ำตา'&&x.querySequence===1));
 assert.equal(disconnects,0);assert.ok(results.textContent.includes('ค้นหาอีกครั้ง'));
 search.value='รัก';search.input();fire(180);
 assert.equal(sent.at(-1).query,'รัก');assert.equal(sent.at(-1).querySequence,2);
}
console.log('PASS: bounded active-query retry and explicit throttling response');

// Owner visibility commands are explicit and idempotent; Guest cannot open the stage keyboard.
{
 const start=source.indexOf('  async function handleAdmin(entry,msg){'),end=source.indexOf('\n  async function verifyOwner',start);
 const keyboard={hidden:true},messages=[];let opens=0,closes=0;
 const admin=new Function('keyboard','showKeyboard','hideKeyboard','adminResult','broadcastStatus',source.slice(start,end)+'return handleAdmin;')(keyboard,()=>{keyboard.hidden=false;opens++;},()=>{keyboard.hidden=true;closes++;},(_e,_a,ok)=>messages.push(ok),()=>{});
 await admin({role:'guest'},{action:'keyboard',value:true});assert.equal(messages.at(-1),false);assert.equal(keyboard.hidden,true);
 await admin({role:'owner'},{action:'keyboard',value:true});await admin({role:'owner'},{action:'keyboard',value:true});assert.equal(opens,1);assert.equal(keyboard.hidden,false);
 await admin({role:'owner'},{action:'keyboard',value:false});assert.equal(closes,1);assert.equal(keyboard.hidden,true);
}

// Delayed acknowledgement belongs to the query that originally sent the request.
{
 const start=remote.indexOf("    }else if(data.type==='request-received'){"),end=remote.indexOf("    }else if(data.type==='playback-status'){",start);
 assert.ok(start>=0&&end>start);
 const code=remote.slice(start,end).replace("    }else if(data.type==='request-received'){","    if(data.type==='request-received'){")+'\n}';
 const search={value:'เพลงใหม่'},results={replaceChildren(){search.cleared=true;}},pendingRequests=new Map([[7,{querySequence:1}]]);
 const run=new Function('data','pendingRequests','releaseRequest','resetButtons','search','results','querySequence','searchTimer','searchReplyTimer','clearTimeout','receipt','send','resetSearchPaging',"const hasActiveSnapshot=false;"+code);
 run({type:'request-received',requestId:7},pendingRequests,id=>pendingRequests.delete(id),()=>{},search,results,2,0,0,()=>{},()=>{},()=>{},()=>{});
 assert.equal(search.value,'เพลงใหม่');assert.ok(!search.cleared);
 pendingRequests.set(8,{querySequence:2});
 run({type:'request-received',requestId:8},pendingRequests,id=>pendingRequests.delete(id),()=>{},search,results,2,0,0,()=>{},()=>{},()=>{},()=>{});
 assert.equal(search.value,'');assert.equal(search.cleared,true);
}

// Accelerated multi-hour reconnect soak: abandoned channels are reaped and
// healthy channels survive while setup OAuth receives its full five minutes.
{
 const a=source.indexOf('  function pruneRemoteConnections(active,now=Date.now()){'),b=source.indexOf('  function broadcastStatus(){',a);
 assert.ok(a>=0&&b>a);
 const prune=new Function(source.slice(a,b)+'return pruneRemoteConnections;')();
 const active={connections:new Map()};let closed=0;
 const add=(time,extra={})=>{const conn={close(){closed++;}};active.connections.set(conn,{lastSeenAt:time,approved:true,...extra});return active.connections.get(conn);};
 const live=add(0);
 for(let now=0;now<8*3600000;now+=5000){live.lastSeenAt=now;if(now%30000===0)add(now);prune(active,now);assert.ok(active.connections.size<=6);assert.ok([...active.connections.values()].includes(live));}
 assert.ok(closed>900);
 const pending=add(0,{approved:false,setupHello:true});prune(active,299000);assert.ok([...active.connections.values()].includes(pending));prune(active,301000);assert.ok(![...active.connections.values()].includes(pending));
}
{
 const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8'),java=fs.readFileSync(new URL('../android-tv/app/src/main/java/com/webbasex/xstage/MainActivity.java',import.meta.url),'utf8');
 assert.ok(java.includes('KEYCODE_MEDIA_PLAY:')&&java.includes('KEYCODE_MEDIA_PAUSE:')&&java.includes('KEYCODE_MEDIA_STOP:'));
 assert.ok(java.includes("xstage:native-resume"));
 const a=app.indexOf('window.XStageHardwareTransport=action=>{'),b=app.indexOf('function togglePlayback(){',a);
 const state={token:'test',loading:false},player={src:'song',paused:false,pause(){this.paused=true;}};let resumed=0,stopped=0;const win={};
 new Function('window','state','player','resumePlaybackFromSystem','stopSong','let wakeNeedsGesture=false,screenSleepIntent=null;'+app.slice(a,b))(win,state,player,()=>{resumed++;player.paused=false;},()=>stopped++);
 win.XStageHardwareTransport('play');assert.equal(resumed,0);win.XStageHardwareTransport('pause');win.XStageHardwareTransport('pause');assert.ok(player.paused);win.XStageHardwareTransport('play');assert.equal(resumed,1);win.XStageHardwareTransport('stop');assert.equal(stopped,1);
 state.token='';assert.equal(win.XStageHardwareTransport('play'),false);
}
console.log('PASS: accelerated 8-hour remote channel soak and idempotent Android media actions');

 // The asynchronous APK path returns control immediately; an obsolete query
 // cannot replace the results or song mapping of a newer request.
{
 const a=source.indexOf("        if(msg.type==='search'){"),b=source.indexOf("        }else if(msg.type==='request')",a);
 const state={nativeCatalog:{capability:'cap'},catalogGeneration:'r1'},entry={lastSearch:0},conn={open:true},messages=[],pending=[];
 const handle=new Function('msg','entry','conn','state','entryPermissions','send','remoteCatalogReady','window','normalizeSearchText','nativeRemoteSearchPage','playable','songIdentity','console',source.slice(a,b)+'}');
 const invoke=(query,seq,page=0)=>{
   entry.lastSearch=0;
   handle({type:'search',query,querySequence:seq,page},entry,conn,state,()=>({search:true}),(_,msg)=>messages.push(msg),()=>true,
     {XStageAndroid:{catalogSearchAsync(){}}},s=>s.normalize('NFKC'),(term,offset)=>new Promise(resolve=>pending.push({term,offset,resolve})),()=>true,s=>s.webSongId,{warn(){}});
 };
 invoke('น้ำตา',1);assert.equal(messages.length,0);assert.equal(pending.length,1);
 invoke('รัก',2);assert.equal(pending.length,1,'New search does not flood the native worker');
 pending[0].resolve({total:1,songs:[{webSongId:'old',title:'old'}]});
 for(let i=0;i<8;i++)await Promise.resolve();
 assert.equal(messages.length,0);assert.equal(pending.length,2);
 pending[1].resolve({total:6,songs:Array.from({length:5},(_,i)=>({webSongId:'new'+i,code:String(i)}))});
 await Promise.resolve();await Promise.resolve();assert.equal(messages.at(-1).items.length,5);assert.equal(messages.at(-1).hasMore,true);
 invoke('รัก',2,1);for(let i=0;i<8;i++)await Promise.resolve();assert.equal(pending.at(-1).offset,5);
 pending.at(-1).resolve({total:6,songs:[{webSongId:'last',code:'5'}]});
 await Promise.resolve();await Promise.resolve();assert.equal(messages.at(-1).items[0].code,'5');assert.equal(messages.at(-1).hasMore,false);
}

// Resume must verify a response rather than fabricate a recent heartbeat.
{
 const a=remote.indexOf('  function resumeRemote(){'),b=remote.indexOf("  window.addEventListener('online',resumeRemote);",a);
 assert.ok(a>=0&&b>a);
 let timers=[],sent=[],disconnects=0;
 const build=new Function('document','navigator','search','setTimeout','send','disconnected','connect',
 'let approved=true,conn={open:true},connecting=false,reconnectAttempts=3,resumeWatchdog=0,refreshSearchAfterResume=false;'+remote.slice(a,b)+'return resumeRemote;');
 const resume=build({hidden:false},{onLine:true},{value:'รัก'},(fn,delay)=>{timers.push({fn,delay});return 1;},msg=>{sent.push(msg);return true;},()=>disconnects++,()=>{});
 resume();resume();assert.equal(sent.length,1);assert.equal(timers[0].delay,4500);timers[0].fn();assert.equal(disconnects,1);
 assert.ok(!remote.slice(a,b).includes('lastStatusAt=Date.now()'),'Do not invent a status response');
}

// Active queue view reflects the actual host snapshot, not historical ACKs.
{
 const a=remote.indexOf('  function drawActiveRequests(items){'),b=remote.indexOf('  function updatePlaybackReceipt(data){',a);
 const history={children:[],replaceChildren(){this.children=[];},append(item){this.children.push(item);}};
 const draw=new Function('history','document',"let hasActiveSnapshot=false,lastActiveRequests='';"+remote.slice(a,b)+'return drawActiveRequests;')(history,{createElement:()=>({dataset:{}})});
 draw([{title:'A',receiptId:1,state:'playing'},{title:'B',receiptId:2,state:'queued',preparation:'loading'},{title:'C',state:'queued',preparation:'waiting'}]);
 assert.deepEqual(history.children.map(x=>x.textContent),['A · กำลังเล่น','B · กำลังโหลด','C · รอโหลดถัดไป']);
 draw([{title:'B',receiptId:2,state:'queued',preparation:'ready'},{title:'C',state:'queued',preparation:'disk-ready'}]);
 assert.deepEqual(history.children.map(x=>x.textContent),['B · โหลดเสร็จ · พร้อมเล่น','C · โหลดไฟล์แล้ว · รอเตรียมเล่น']);
 draw([]);assert.equal(history.children.length,0);
 assert.ok(source.includes("target.toDataURL('image/png')")&&source.includes('qrCanvas.replaceWith(image)'));
 assert.ok(source.includes("window.addEventListener('xstage:native-resume',recoverTvQr)"));
}

 // Exercise the actual focus controller with a shrinking iOS visual viewport.
{
 const a=remote.indexOf("  const searchDone=$('remote-search-done')"),b=remote.indexOf("  function resetSearchPaging(){",a);
 assert.ok(a>=0&&b>a);
 const classes=new Set(),styles={},listeners={},frames=[];
 const search={addEventListener(n,f){listeners[n]=f;},blur(){document.activeElement=null;}};
 const done={hidden:true,addEventListener(n,f){listeners['done-'+n]=f;}};
 const document={activeElement:search,documentElement:{classList:{add:v=>classes.add(v),remove:v=>classes.delete(v)},style:{setProperty:(k,v)=>styles[k]=v}}};
 const vv={width:393,height:720,offsetTop:0,offsetLeft:0,addEventListener(n,f){listeners['vv-'+n]=f;}};
 const window={innerWidth:393,innerHeight:720,scrollY:250,visualViewport:vv,addEventListener(){},scrollTo(x,y){this.scrollY=y;}};
 const run=new Function('$','document','window','search','matchMedia','requestAnimationFrame','cancelAnimationFrame',remote.slice(a,b)+'return {enterSearchFocus,leaveSearchFocus,syncSearchViewport};');
 const layout=run(()=>done,document,window,search,()=>({matches:true}),f=>{frames.push(f);return frames.length;},()=>{});
 layout.enterSearchFocus();
 assert.ok(classes.has('remote-search-focus'));assert.equal(done.hidden,false);
 vv.height=310;vv.offsetTop=35;layout.syncSearchViewport();
 assert.equal(styles['--remote-vv-height'],'310px');assert.equal(styles['--remote-vv-top'],'35px');
 assert.equal(styles['--remote-vv-width'],'393px');assert.equal(document.activeElement,search);
 vv.height=720;vv.offsetTop=0;layout.syncSearchViewport();
 assert.equal(classes.has('remote-search-focus'),false);assert.equal(done.hidden,true);assert.equal(document.activeElement,null);
 document.activeElement=search;layout.enterSearchFocus();listeners['done-click']();
 assert.equal(classes.has('remote-search-focus'),false);
}

// Minimal remote keeps all authenticated actions, but collapses secondary settings.
{
 const html=fs.readFileSync(new URL('../remote.html',import.meta.url),'utf8');
 assert.ok(html.includes('id="owner-library-details"'));
 assert.ok(html.includes('owner-essentials'));
 assert.ok(html.includes('.remote-internal,#remote-role-note{display:none!important}'));
 for(const id of ['remote-search','remote-playpause','remote-mute','owner-midi-keyboard','owner-update','owner-volume','owner-logout-mobile'])assert.ok(html.includes('id="'+id+'"'));
}


 // Status strip only reports confirmed host modes; no stale or optimistic state.
{
 const a=source.indexOf('function remotePlaybackState('),b=source.indexOf('function snapshot(',a);
 const classify=new Function(source.slice(a,b)+'return remotePlaybackState;')();
 const playing={src:'midi',paused:false,ended:false},state={current:{title:'Test'}};
 assert.equal(classify(state,playing),'playing');
 assert.equal(classify({...state,loading:true},playing),'loading');
 assert.equal(classify({...state,userPaused:true},{...playing,paused:true}),'paused');
 assert.equal(classify(state,{...playing,paused:true}),'buffering');
 assert.equal(classify({...state,userStopped:true},playing),'idle');
 assert.equal(classify(state,{...playing,ended:true}),'idle');
 assert.equal(classify({},playing),'idle');
 const start=remote.indexOf('function remoteModeSummary('),end=remote.indexOf('function timeLabel(',start);
 const nodes=Object.fromEntries(['remote-mode-strip','remote-playback-mode','remote-active-modes'].map(id=>[id,{textContent:'',dataset:{},hidden:true}]));
 const {remoteModeSummary:summary,drawRemoteModes:draw}=new Function('$',remote.slice(start,end)+'return {remoteModeSummary,drawRemoteModes};')(id=>nodes[id]);
 const base={playbackMode:'playing',role:'owner',medley:false,repeat:false,volume:80,speed:1};
 assert.deepEqual(summary(base),{playback:'กำลังเล่น',modes:'ตามคิว',warning:false});
 assert.deepEqual(summary({...base,muted:true,medley:true,repeat:false,midiKeyboardVisible:true,tvPerformance:{audioPriority:true},speed:1.1}),{playback:'กำลังเล่น',modes:'ปิดเสียง · เมดเลย์ · MIDI Keyboard · เน้นเสียง · ความเร็ว 1.1×',warning:true});
 assert.equal(summary({...base,volume:0}).warning,true);
 assert.equal(summary({...base,audioVoiceBudget:{limited:true,cap:256,full:350}}).modes,'ตามคิว · ปรับภาระเสียงอัตโนมัติ');
 assert.equal(summary({...base,audioVoiceBudget:{limited:false,cap:350,full:350}}).modes,'ตามคิว');
 assert.equal(summary({...base,role:'guest',audioVoiceBudget:{limited:true}}).modes,'ตามคิว');
 assert.equal(summary({...base,role:'guest',midiKeyboardVisible:true,tvPerformance:{audioPriority:true}}).modes,'ตามคิว');
 assert.equal(summary({}).playback,'รอสถานะจากทีวี');
 assert.equal(summary({}).modes,'');
 assert.equal(summary({playing:true}).playback,'กำลังเล่น');
 draw({...base,muted:true});assert.equal(nodes['remote-mode-strip'].dataset.warning,'true');
 draw(base);assert.equal(nodes['remote-mode-strip'].dataset.warning,'false');
 assert.equal(nodes['remote-active-modes'].textContent,'ตามคิว');
 draw({});assert.equal(nodes['remote-active-modes'].hidden,true);
 assert.ok(remote.includes("if(modeStrip)modeStrip.hidden=true;"));
 assert.ok(remote.includes('drawRemoteModes(data);'));
 console.log('PASS: live remote playback, active modes, mute/zero warnings, role and reconnect state');
}


// Android TV native system volume: actual stream state, no accidental app gain.
{
 const a=source.indexOf('  function readTvVolume(){'),b=source.indexOf('  function snapshot(entry){',a);
 const make=(nativeTvMode,bridge)=>new Function('nativeTvMode','window',source.slice(a,b)+'return {readTvVolume,remoteVolumeState,routeTvVolume};')(nativeTvMode,{XStageAndroid:bridge});
 let current=6,muted=false,calls=[];
 const bridge={getTvVolumeState:()=>JSON.stringify({supported:true,current,max:15,muted}),
   adjustTvVolume:action=>{calls.push(action);if(action==='volume-up')current=Math.min(15,current+1);if(action==='volume-down')current=Math.max(0,current-1);if(action==='mute')muted=!muted;return true;}};
 const tv=make(true,bridge);
 assert.deepEqual(tv.remoteVolumeState(80,false),{volume:40,muted:false,volumeTarget:'tv',appVolume:80,appMuted:false,volumeStep:6,volumeMax:15});
 assert.equal(tv.routeTvVolume('volume-up'),true);
 assert.equal(tv.remoteVolumeState(80,false).volume,47);
 assert.equal(tv.routeTvVolume('volume-down'),true);
 assert.equal(tv.remoteVolumeState(80,false).volume,40);
 assert.equal(tv.routeTvVolume('mute'),true);
 assert.equal(tv.remoteVolumeState(80,false).muted,true);
 current=12;muted=false; // Physical TV remote changed the Android stream.
 assert.equal(tv.remoteVolumeState(80,false).volume,80);
 assert.equal(tv.routeTvVolume('playpause'),null);
 assert.deepEqual(calls,['volume-up','volume-down','mute']);
 for(const model of [make(false,bridge),make(true,undefined),make(true,{...bridge,getTvVolumeState:()=>JSON.stringify({supported:false})})]){
   assert.equal(model.remoteVolumeState(75,false).volumeTarget,'karaoke');
   assert.equal(model.routeTvVolume('volume-up'),null);
 }
 assert.equal(make(true,{...bridge,adjustTvVolume:()=>false}).routeTvVolume('volume-down'),false);
 console.log('PASS: TV system volume readback, physical remote sync and safe legacy fallback');
}
