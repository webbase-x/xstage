import fs from 'node:fs';
import assert from 'node:assert/strict';

// Extract the production transport + queue handoff functions unchanged.
// Verify that natural MIDI ended (without tapping Cancel) advances a queue
// entry, revokes the old player, and does not double consume songs.
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const transportBegin=app.indexOf('const nativePlayer=ui.player;');
const transportEnd=app.indexOf('const karaokeVideo =',transportBegin);
const queueBegin=app.indexOf('function stopSoundFontFill(){');
const queueEnd=app.indexOf('// Release the finished media and lyrics, not merely the transport label.',queueBegin);
assert.ok(transportBegin>0&&transportEnd>transportBegin);
assert.ok(queueBegin>0&&queueEnd>queueBegin);
const songA={id:'song-A',title:'เพลงที่จบ',midi:{fileId:'old'}};
const songB={id:'song-B',title:'เพลงรอคิว',midi:{fileId:'next'}};
const remaining=Array.from({length:99},(_,i)=>({id:'waiting-'+i,title:'Waiting '+i}));
let decoderResets=0,oldDisposed=0,queueLoads=[],clearedUrls=[],relayHandoffs=[],clockJob=null;
const state={
  current:songA,queue:[songB,...remaining],queuePreparedCache:new Map(),
  queuePreload:null,queuePreloadSkipped:new Set(),queuePrepared:null,
  medley:false,medleyCache:null,medleyUpcoming:null,medleyRecent:[],
  objectUrl:'',activeBlobBytes:42,activeVideoBytes:0,
  liveMidiSource:new Uint8Array([1]),
  liveMidiPlayback:{scheduler:'audio-worklet',currentTime:()=>1,
    finished:()=>false,dispose(){oldDisposed++;}},
  userStopped:false,loading:false
};
const listeners=new Map();
const native={
  src:'',paused:true,volume:1,playbackRate:1,loop:false,
  pause(){this.paused=true;this.dispatchEvent(new Event('pause'));},
  removeAttribute(name){if(name==='src')this.src='';},
  load(){assert.equal(this.src,'','Clear media source before resetting decoder');decoderResets++;},
  addEventListener(name,handler){
    const current=listeners.get(name)||[];current.push(handler);
    listeners.set(name,current);
  },
  removeEventListener(name,handler){
    listeners.set(name,(listeners.get(name)||[]).filter(fn=>fn!==handler));
  },
  dispatchEvent(event){
    for(const handler of listeners.get(event.type)||[])handler(event);
    return true;
  }
};
const run=new Function(
 'ui','state','performance','setInterval','clearInterval','Event','URL',
 'resetSongVideo','trimQueueCache','scheduleQueuePreload','getFileId','window',
 'renderQueue','nextMedleyCandidate','MEDLEY_RECENT_LIMIT','playSong','clearIdleStage',
 app.slice(transportBegin,transportEnd)+app.slice(queueBegin,queueEnd)+
 '\nreturn {player,midiTransport,playNext};'
);
const {player,midiTransport,playNext}=run(
 {player:native},state,{now:()=>1000},handler=>{clockJob=handler;return 1;},
 ()=>{clockJob=null;},Event,{revokeObjectURL:url=>clearedUrls.push(url)},
 ()=>{},()=>{},()=>{},input=>input?.fileId||'',
 {XStageIOSMidiAudio:{keepPlayingBetweenSongs(value){relayHandoffs.push(value);}}},
 ()=>{},()=>null,12,
 song=>queueLoads.push(song),
 message=>{throw Error('Unexpected idle stage: '+message);}
);
player.addEventListener('ended',()=>{
  if(state.queue.length) {
    // Same action as the application's registered ended listener.
    // playNext is an intentional closure in the extracted production code.
    playNext();
  }
});

midiTransport.begin(60);
await player.play();
state.liveMidiPlayback.finished=()=>true;
clockJob();
assert.deepEqual(queueLoads,[songB],
  'Natural end must immediately hand the next song to playSong');
assert.deepEqual(state.queue,remaining,'Only the first of 100 queued songs is consumed');
assert.equal(decoderResets,1,'Finished media decoder must be reset once');
assert.equal(oldDisposed,1,'The old synth must be disposed before next track');
assert.equal(midiTransport.active,false,'The old virtual MIDI source must be cleared');
assert.equal(state.liveMidiSource,null);
assert.deepEqual(relayHandoffs,[true],
  'iPhone media audio focus must stay active between queued MIDI songs');
assert.equal(midiTransport.finish(),false,'Old MIDI must not emit an extra ended');
assert.deepEqual(queueLoads,[songB],'A double ended event must not skip another song');

console.log('PASS: natural MIDI song end hands queued song to playSong and clears audio');

// Execute the production remote snapshot against a live MIDI transport whose
// underlying HTML audio element is intentionally paused.
{
 const source=fs.readFileSync(new URL('../stage-controls.js',import.meta.url),'utf8');
 const a=source.indexOf('  function remotePlaybackState(state,transport){');
 const b=source.indexOf('  // Reap abandoned channels',a);
 assert.ok(a>=0&&b>a);
 const current={title:'Live MIDI'},next={title:'Next'};
 const model={current,queue:[next,...remaining],userPaused:false,userStopped:false,loading:false};
 const backing={src:'',paused:true,currentTime:0,duration:NaN,muted:false};
 const transport={src:'midi:active',paused:false,ended:false,currentTime:42,duration:120};
 const snapshot=new Function('state','player','ui','remoteCatalogStatus','byId','activity','songSummary','nativeTvMode','window','document','stage','keyboard','fullscreenPending','pairingPaused','entryPermissions',
 source.slice(a,b)+'return snapshot;')(model,transport,{player:backing,volume:{value:80}},()=>({ready:true}),()=>null,[],song=>song?{title:song.title}:null,true,{}, {},{}, {},false,false,()=>({}));
 const read=()=>snapshot({role:'guest'});
 assert.equal(read().playing,true,'Live MIDI must not appear paused because backing audio is paused');
 assert.equal(read().playbackMode,'playing');
 assert.equal(read().currentTime,42);
 assert.equal(read().duration,120);
 assert.equal(read().activeRequests[0].state,'playing');
 assert.equal(read().queueCount,100);
 assert.equal(read().activeRequests.filter(x=>x.state==='queued').length,100);
 transport.paused=true;model.userPaused=true;
 assert.equal(read().playing,false);
 assert.equal(read().activeRequests[0].state,'paused');
 assert.equal(read().playbackMode,'paused');
 model.userPaused=false;
 assert.equal(read().activeRequests[0].state,'buffering');
 assert.equal(read().playbackMode,'buffering');
 model.loading=true;model.preparingSong=next;
 assert.equal(read().activeRequests[0].state,'loading');
 assert.equal(read().playbackMode,'loading');
 model.loading=false;model.preparingSong=null;transport.ended=true;
 assert.ok(read().activeRequests.every(x=>x.state==='queued'),'Ended tracks must leave the active requests');
 console.log('PASS: live MIDI remote snapshot, pause, buffer, loading, end and 100 queued requests');
}

// Reordering or clearing the queue must stop stale downloads even under
// memory pressure; a legacy 'all' preference may not pin the whole queue.
{
 const a=app.indexOf('function scheduleQueuePreload(){'),b=app.indexOf('function resetDiskQueuePreload(){',a);
 assert.ok(a>=0&&b>a);
 let stoppedRam=0,stoppedDisk=0,pressure=false;
 const first={id:'first'},second={id:'second'};
 const model={token:'t',queue:[second,...remaining],queuePreloadVersion:0,
   queuePreload:{song:first,token:'t',controller:{abort(){stoppedRam++;}}},
   diskQueueTask:{song:first,token:'t',controller:{abort(){stoppedDisk++;}}},
   queuePreparedCache:new Map(),queuePreloadSkipped:new Set(),loading:true};
 const timers=[];
 const schedule=new Function('state','clearTimeout','setTimeout','deferNativeBackgroundPreparation','trimQueueCache','scheduleDiskQueuePreload','window','memoryResources','releaseQueuePreload',
 app.slice(a,b)+'return scheduleQueuePreload;')(model,()=>{},fn=>{timers.push(fn);return timers.length;},()=>false,()=>{},()=>{},
 {XStageMemory:{plan:()=>({heapPressure:pressure,nativePressure:false,queueLimit:1})}},()=>({}),()=>{});
 schedule();
 assert.equal(stoppedRam,1);assert.equal(stoppedDisk,1);
 assert.equal(model.queuePreload,null);assert.equal(model.diskQueueTask,null);
 assert.equal(model.queuePreloadVersion,1);
 model.loading=false;pressure=true;
 model.queuePreload={song:second,token:'t',controller:{abort(){stoppedRam++;}}};
 schedule();
 assert.equal(stoppedRam,2,'Current speculative task must stop under heap pressure');
 assert.equal(model.queuePreload,null);
 model.queue.length=0;
 model.diskQueueTask={song:second,token:'t',controller:{abort(){stoppedDisk++;}}};
 schedule();
 assert.equal(stoppedDisk,2,'Clearing the queue cancels the outstanding disk task');
 const c=app.indexOf('function diskPreloadCount(){'),d=app.indexOf('function privateMediaFile(',c);
 assert.ok(c>=0&&d>c);
 for(const [stored,wanted] of [[null,1],['0',0],['1',1],['3',1],['5',1],['all',1]]){
   const count=new Function('localStorage',app.slice(c,d)+'return diskPreloadCount;')({getItem:()=>stored});
   assert.equal(count(),wanted);
 }
 console.log('PASS: stale queue downloads cancelled, memory pressure abort, legacy preload preferences limited to one song');
}

// A compact status is opt-in; periodic full packets repair missing updates.
{
 const host=fs.readFileSync(new URL('../stage-controls.js',import.meta.url),'utf8');
 const a=host.indexOf('  function compactPeriodicStatus('),b=host.indexOf('  function broadcastStatus(){',a);
 assert.ok(a>=0&&b>a);
 const compact=new Function(host.slice(a,b)+'return compactPeriodicStatus;')();
 const packet={role:'owner',queueCount:1,queue:[{title:'A'}],activeRequests:[{title:'A',state:'queued'}],requestStatuses:[],currentTime:1};
 assert.equal(compact({},packet,100),packet);
 const entry={compactStatus:true};assert.equal(compact(entry,packet,100),packet);
 const next=compact(entry,{...packet,currentTime:2},200);assert.equal(next.queue,undefined);assert.equal(next.currentTime,2);
 const changed={...packet,queue:[{title:'B'}]};assert.equal(compact(entry,changed,300),changed);
 assert.equal(compact(entry,changed,10400),changed);
}

// MIDI Proxy must emit the same real volume event as a native media element.
{
 const events=[];native.addEventListener('volumechange',()=>events.push({volume:player.volume,muted:player.muted}));
 midiTransport.begin(20);player.volume=.3;player.muted=true;player.muted=false;player.volume=.8;
 assert.deepEqual(events,[{volume:.3,muted:undefined},{volume:.3,muted:true},{volume:.3,muted:false},{volume:.8,muted:false}]);
 midiTransport.clear();
}


// TV-only: adaptive audio pressure suspends speculative work, not the queue.
{
 const a=app.indexOf('function deferNativeBackgroundPreparation(){'),b=app.indexOf('function scheduleDiskQueuePreload(){',a);
 assert.ok(a>=0&&b>a);
 let limited=false,native=true;
 const model={loading:false,current:{id:'playing'},queue:[{id:'next'}],medley:false,liveMidiPlayback:{audioBudget:()=>({limited})}};
 const player={paused:false,ended:false};
 const defer=new Function('state','player','window','memoryResources',app.slice(a,b)+'return deferNativeBackgroundPreparation;')(model,player,{XStageNativeAudioBypass:()=>native,XStageMemory:{plan:()=>({heapPressure:false,nativePressure:false})}},()=>({}));
 assert.equal(defer(),false);
 limited=true;assert.equal(defer(),true);
 assert.equal(model.queue.length,1,'The waiting song remains queued');
 native=false;assert.equal(defer(),false);
 native=true;limited=false;assert.equal(defer(),false,'Resume preparation once full quality returns');
 assert.ok(app.includes('if(defer&&state.medleyPrefetch)'));
 assert.ok(app.includes('if(native&&state.liveMidiPlayback?.audioBudget?.()?.limited===true)return;'));
 console.log('PASS: native TV audio pressure defers optional next-song preparation only');
}
