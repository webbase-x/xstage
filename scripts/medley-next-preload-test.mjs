/* Medley preloads exactly ONE upcoming song, including live MIDI/XSK, and
 * gives explicit queue requests precedence over random shuffles.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const begin=app.indexOf('function prefetchMedleyNext(){');
const end=app.indexOf('let lastQueueUiSignature=',begin);
assert.ok(begin>0&&end>begin,'Locate production medley prefetch and queue logic');
const current={code:'A',title:'เพลงกำลังเล่น'};
const next={code:'B',title:'MIDI ถัดไป',midi:{fileId:'m1',size:1024}};
const requested={code:'C',title:'เพลงที่ขอ'};
const lyrics={schemaVersion:1,lines:[{startTime:0,text:'♪'}]};
const prepared={song:next,token:'t',blob:null,
  liveMidi:Uint8Array.of(77,84,104,100),lyrics,bytes:4};
let downloads=0,memoryUpdates=0,queueRepaints=0,latestMessage='';
let resolvePending=null;
const state={
  medley:true,token:'t',queue:[],current,loading:false,
  userStopped:false,userPaused:false,medleyCache:null,
  medleyPrefetch:null,medleyUpcoming:next
};
const player={paused:false};
const sandbox={
  state,player,AbortController,Promise,console,
  nextMedleyCandidate:()=>next,
  prepareQueuedSong:async()=>{
    downloads++;
    return prepared;
  },
  updateMemoryIndicators:()=>{memoryUpdates++;},
  playable:()=>true,renderQueue:()=>{queueRepaints++;},
  scheduleQueuePreload:()=>{},
  setPlayStatus:msg=>{latestMessage=msg;}
};
const guardStart=app.indexOf('function deferNativeBackgroundPreparation(){');
const guardEnd=app.indexOf('function scheduleDiskQueuePreload(){',guardStart);
assert.ok(guardStart>=0&&guardEnd>guardStart);
sandbox.window={XStageNativeAudioBypass:()=>false};
vm.runInNewContext(app.slice(guardStart,guardEnd)+app.slice(begin,end),sandbox,{filename:'medley-prefetch.js'});
sandbox.prefetchMedleyNext();
sandbox.prefetchMedleyNext();
assert.equal(downloads,1,'Only one next song should be fetched, never two');
await Promise.resolve();await Promise.resolve();
assert.equal(state.medleyCache?.song,next,'The next live MIDI must be ready in RAM');
assert.equal(state.medleyCache.liveMidi?.byteLength,4);
assert.equal(state.medleyCache.token,'t','A ready cache must be tied to the account');
assert.ok(memoryUpdates>0,'RAM indicator should report prepared medley media');
sandbox.medleyTick();await Promise.resolve();
assert.equal(downloads,1,'Time updates must not re-fetch a prepared song');
sandbox.addToQueue(requested);
assert.equal(state.queue[0],requested,'Manually requested queue takes priority');
assert.equal(state.medleyCache,null,'A requested song frees random medley RAM');
assert.equal(state.medleyPrefetch,null,'Stale randomized work is aborted');
assert.ok(queueRepaints>0&&latestMessage.includes('เพิ่มเข้าคิว'));
state.queue=[];state.medleyUpcoming=next;
let inFlight=null;
sandbox.prepareQueuedSong=()=>{
  downloads++;
  return new Promise(resolve=>{inFlight=resolve;});
};
sandbox.prefetchMedleyNext();
assert.ok(state.medleyPrefetch?.controller,
  'The next song can preload after queue is drained');
sandbox.addToQueue(requested);
assert.equal(state.medleyPrefetch,null,'A new request aborts an in-flight medley load');
inFlight(prepared);
await Promise.resolve();await Promise.resolve();
assert.equal(state.medleyCache,null,'An aborted request must not resurrect stale audio');
assert.equal(downloads,2,'Never exceed one speculative song at a time');
// A failed speculative request cannot be retried on every lyric/time tick.
state.queue=[];state.medleyUpcoming=next;state.medleyCache=null;
sandbox.prepareQueuedSong=async()=>{downloads++;return null;};
sandbox.prefetchMedleyNext();
await Promise.resolve();await Promise.resolve();
assert.ok(state.medleyPreloadRetryAt>Date.now(),
  'A failed/oversized medley track must have a bounded retry backoff');
const failedDownloads=downloads;
for(let i=0;i<50;i++)sandbox.medleyTick();
assert.equal(downloads,failedDownloads,
  'Playback ticks must not hammer Drive after a failed preload');
assert.ok(app.includes('pending:pendingQueued||pendingMedley'),
  'An in-flight medley download is promoted when its song is selected');
assert.ok(app.includes('handoff.prepareNextMidi('),
  'Next MIDI hands off through the already-loaded GM synthesizer');
state.medleyPreloadRetryAt=0;state.medleyPreloadFailedSong=null;
sandbox.window.XStageNativeAudioBypass=()=>true;
assert.equal(sandbox.deferNativeBackgroundPreparation(),true);
sandbox.prefetchMedleyNext();assert.equal(downloads,failedDownloads,'TV does not pre-render during active playback');
player.paused=true;assert.equal(sandbox.deferNativeBackgroundPreparation(),false);
state.loading=true;assert.equal(sandbox.deferNativeBackgroundPreparation(),true);
state.loading=false;player.paused=false;player.ended=true;assert.equal(sandbox.deferNativeBackgroundPreparation(),false);
player.ended=false;state.queue=[requested];
sandbox.memoryResources=()=>({});
sandbox.window.XStageMemory={plan:()=>({heapPressure:false,nativePressure:false})};
assert.equal(sandbox.deferNativeBackgroundPreparation(),false,'Prepare explicit next song while TV is playing if RAM permits');
state.queue=[];state.medley=true;state.medleyUpcoming=next;state.medleyCache=null;state.medleyPrefetch=null;
sandbox.prepareQueuedSong=async()=>{downloads++;return prepared;};
const beforeTv=downloads;sandbox.prefetchMedleyNext();sandbox.prefetchMedleyNext();
await Promise.resolve();await Promise.resolve();
assert.equal(downloads,beforeTv+1,'TV with memory available must load exactly one medley successor');
assert.equal(state.medleyCache?.song,next);
state.queue=[requested];
sandbox.window.XStageMemory.plan=()=>({heapPressure:false,nativePressure:true});
assert.equal(sandbox.deferNativeBackgroundPreparation(),true,'Physical low RAM prevents speculative allocation');
sandbox.window.XStageMemory.plan=()=>({heapPressure:true,nativePressure:false});
assert.equal(sandbox.deferNativeBackgroundPreparation(),true,'Heap pressure protects active song');

console.log('PASS: early one-song medley MIDI prefetch, cache promotion, abort, queue priority and SoundFont reuse');


// Bound repeated Thai text shaping and TV periodic medley work.
{
  const start=app.indexOf('function fitLyricText(');
  const end=app.indexOf('document.fonts?.addEventListener',start);
  assert.ok(start>=0&&end>start);
  let measurements=0,native=true;
  const pen={font:'',measureText(text){
    measurements++;return {width:text.length*parseInt(this.font.split(' ')[1])/2};
  }};
  const env={pen,isNativeAndroidTvMode:()=>native,document:{fonts:{status:'loaded'}}};
  vm.runInNewContext(app.slice(start,end),env);
  const text='ปู่ไข่ไก่หลง',first=env.fitLyricText(text,300,52),cold=measurements;
  for(let i=0;i<250;i++){
    const fit=env.fitLyricText(text,300,52);
    assert.equal(fit.width,first.width);assert.equal(fit.font,first.font);
  }
  assert.equal(measurements,cold,'250 TV frames need no repeated font measurement');
  env.fitLyricText(text,180,52);assert.ok(measurements>cold);
  for(let i=0;i<12;i++)env.fitLyricText(text+i,300,52);
  assert.ok(env.fitLyricText.cache.size<=4);
  env.document.fonts.status='loading';const before=measurements;
  env.fitLyricText(text+'11',300,52);assert.ok(measurements>before);
  native=false;env.document.fonts.status='loaded';
  const webBefore=measurements;env.fitLyricText(text+'11',300,52);
  assert.ok(measurements>webBefore);
}
{
  const start=app.indexOf('function medleyTick(){');
  const end=app.indexOf('function addToQueue(',start);
  let now=10000,calls=0;
  const env={state:{medley:true,loading:false,queue:[]},player:{paused:false},
    window:{XStageNativeAudioBypass:()=>true},Date:{now:()=>now},
    prefetchMedleyNext:()=>{calls++;}};
  vm.runInNewContext(app.slice(start,end),env);
  for(let i=0;i<100;i++){env.medleyTick();now+=100;}
  assert.equal(calls,10,'100 TV transport ticks must perform only 10 periodic checks');
  env.player.paused=true;env.medleyTick();assert.equal(calls,10);
}
console.log('PASS: bounded TV lyric fitting cache and 10x lower medley polling');
