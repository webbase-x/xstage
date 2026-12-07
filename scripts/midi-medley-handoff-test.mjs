/* Hot handoff between two MIDI songs uses one real SoundFont instance. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('../midi-pro-engine.js',import.meta.url),'utf8')
  .replace("import('./'+MODULE)","Promise.resolve(contextModule)");
let bankLoads=0,synths=0,destroyed=0,sequenceLoads=0,drums=0;
const budgetCalls=[];
class Param{constructor(){this.value=0;}}
class Node{
  constructor(){
    for(const key of ['gain','threshold','knee','ratio','attack','release'])
      this[key]=new Param();
  }
  connect(){}disconnect(){}
}
class AudioContext{
  constructor(){
    AudioContext.latest=this;this.state='running';this.currentTime=0;this.destination=new Node();
    this.audioWorklet={addModule:async()=>{}};
  }
  createGain(){const n=new Node();AudioContext.gains.push(n);return n;}
  createDynamicsCompressor(){return new Node();}
  resume(){this.resumeCalls=(this.resumeCalls||0)+1;this.state='running';return Promise.resolve();}
  close(){return Promise.resolve();}
}
AudioContext.gains=[];
class Synth{
  constructor(){
    synths++;Synth.latest=this;
    this.systemParameters={voiceCap:350,interpolationType:2};this.voiceCount=0;
    this.isReady=Promise.resolve();
    this.soundBankManager={addSoundBank:async()=>{bankLoads++;}};
    this.midiChannels=Array.from({length:16},()=>({setSystemParameter(){}}));
  }
  connect(){}stopAll(){}destroy(){destroyed++;}
  noteOn(channel){if(channel===9)drums++;}
  noteOff(){}controllerChange(){}programChange(){}
  setSystemParameter(key,value){budgetCalls.push([key,value]);this.systemParameters[key]=value;}
}
class Sequencer{
  constructor(){
    this.handlers=new Map();
    this.eventHandler={
      addEvent:(type,id,callback)=>this.handlers.set(type+':'+id,callback),
      removeEvent:(type,id)=>this.handlers.delete(type+':'+id)
    };
    this.currentTime=0;this.playbackRate=1;this.loopCount=0;this.paused=true;
    Sequencer.latest=this;
  }
  loadNewSongList(files){
    sequenceLoads++;this.files=files;this.isFinished=false;
    queueMicrotask(()=>{
      for(const [name,callback] of this.handlers)
        if(name.startsWith('songChange:'))callback({midiData:{duration:20}});
    });
  }
  play(){this.playCalls=(this.playCalls||0)+1;this.paused=false;}
  pause(){this.paused=true;}
}
const scope={
  AudioContext,AudioWorkletNode:class{},
  document:{hidden:false,addEventListener(){},removeEventListener(){}},
  addEventListener(){},removeEventListener(){},
  XStageBrowserMidi:{parseMidi:()=>({duration:20,tempoMap:[],
    notes:[{start:0,end:18,channel:0,key:60,bank:0,program:0,velocity:100}]})}
};
let fakeNow=null,clockTick=null;
const clockDate={now:()=>fakeNow===null?Date.now():fakeNow};
const clockInterval=(fn,ms)=>fakeNow===null?setInterval(fn,ms):(clockTick=fn,123);
const clearClockInterval=id=>{if(id===123)clockTick=null;else clearInterval(id);};
vm.runInNewContext(source,{
  window:scope,contextModule:{WorkletSynthesizer:Synth,Sequencer},
  fetch:async()=>({ok:true,headers:{get:()=>null},
    arrayBuffer:async()=>new Uint8Array(1024).buffer}),
  setTimeout,clearTimeout,setInterval:clockInterval,clearInterval:clearClockInterval,Date:clockDate,
  queueMicrotask,Uint8Array,ArrayBuffer,DOMException,Promise,console,Number,Math
},{filename:'midi-pro-engine.js'});
const midi=n=>Uint8Array.from([77,84,104,100,n,0,0,0]);
const bank=Uint8Array.of(1,2,3);
const ready=await scope.XStageProMidi.prepare(midi(1),bank);
const listeners=new Map();
const player={
  paused:false,ended:false,loop:false,currentTime:0,volume:1,muted:false,playbackRate:1,
  addEventListener(name,fn){listeners.set(name,fn);},
  removeEventListener(name){listeners.delete(name);}
};
const first=ready.attach(player,{});
assert.equal(first.scheduler,'audio-worklet');
const master=AudioContext.gains[0];
assert.ok(master.gain.value>0);
player.volume=.25;listeners.get('volumechange')();assert.equal(master.gain.value,.25*.92);
player.muted=true;listeners.get('volumechange')();assert.equal(master.gain.value,0);
player.muted=false;player.volume=.75;listeners.get('volumechange')();assert.equal(master.gain.value,.75*.92);
const fill=first.beginTransitionFill();
assert.equal(typeof fill.prepareNextMidi,'function');
assert.ok(drums>0,'Actual GM drum notes bridge the end of the first song');
const sameEngine=await fill.prepareNextMidi(midi(2),bank);
assert.equal(sameEngine,ready,'Same prepared Worklet is handed to next song');
assert.equal(Sequencer.latest.handlers.has('songChange:xstage-midi-handoff-song-ready'),false,
  'Handoff listener must be released after song has loaded');
const second=sameEngine.attach(player,{});
fill.stop();
assert.equal(destroyed,0,'Stopping the old bridge must NOT destroy the new song synth');
assert.equal(bankLoads,1,'SoundFont must not be uploaded again');
assert.equal(synths,1,'A second huge AudioWorklet synth must not be allocated');
assert.equal(sequenceLoads,2,'Both MIDI songs must load into the same Sequencer');
assert.equal(second.scheduler,'audio-worklet');
second.dispose();
assert.equal(destroyed,1,'Shared engine closes after the new song is done');
assert.equal(listeners.size,0,'No listener leaks after handoff');
const another=await scope.XStageProMidi.prepare(midi(3),bank);
const third=another.attach(player,{});
const changedFont=third.beginTransitionFill();
assert.equal(await changedFont.prepareNextMidi(midi(4),Uint8Array.of(4,5)),null,
  'Changing banks must never reuse the wrong SoundFont');
changedFont.stop();
assert.equal(destroyed,2,'Untransferred old synth must be released normally');
console.log('PASS: MIDI medley reuses one SoundFont and Sequencer; bridge never destroys next track; switched bank is rejected');

// TV mode reuses the loaded bank without generating extra drum notes or rhythmic timers.
const tvReady=await scope.XStageProMidi.prepare(midi(5),bank);
const tvFirst=tvReady.attach(player,{});
const drumBefore=drums,synthBefore=synths,bankBefore=bankLoads;
const tvFill=tvFirst.beginTransitionFill({rhythm:false});
assert.equal(drums,drumBefore,'Silent TV handoff must not generate transition notes');
const tvNext=await tvFill.prepareNextMidi(midi(6),bank);
assert.equal(tvNext,tvReady);
const tvSecond=tvNext.attach(player,{});tvFill.stop();
assert.equal(synths,synthBefore);assert.equal(bankLoads,bankBefore);
tvSecond.dispose();assert.equal(listeners.size,0);
console.log('PASS: TV silent medley handoff reuses the same synthesizer and bank');

// TV count-in uses the same bank, bounded delay and no synth allocation.
const aligned=await scope.XStageProMidi.prepare(midi(7),bank);
const alignedFirst=aligned.attach(player,{}),previousDrums=drums,previousSynths=synths;
const alignedFill=alignedFirst.beginTransitionFill({rhythm:true,alignNextBeat:true});
assert.ok(drums>previousDrums);
const bridgeGain=AudioContext.gains.at(-1);
alignedFill.setVolume(.4,false);assert.equal(bridgeGain.gain.value,.4*.92);
alignedFill.setVolume(.4,true);assert.equal(bridgeGain.gain.value,0);
alignedFill.setVolume(.7,false);assert.equal(bridgeGain.gain.value,.7*.92);
const alignedNext=await alignedFill.prepareNextMidi(midi(8),bank);
assert.equal(alignedNext,aligned);assert.equal(synths,previousSynths);
const alignedSecond=alignedNext.attach(player,{});alignedFill.stop();alignedSecond.dispose();
assert.equal(listeners.size,0);
console.log('PASS: bounded TV count-in and live MIDI master gain');

// Reproduce an Android TV overnight clock stall with no real-time waiting.
assert.deepEqual(budgetCalls,[],'Web synthesis settings remain untouched');
scope.XStageNativeAudioBypass=()=>true;
fakeNow=100000;
const overnight=await scope.XStageProMidi.prepare(midi(9),bank);
assert.deepEqual(budgetCalls,[],'Native TV must start at unmodified full quality');
const overnightPlayback=overnight.attach(player,{});
const seq=Sequencer.latest,ctx=AudioContext.latest;
seq.currentTime=4;clockTick();
const beforeRecovery=seq.playCalls;
ctx.state='suspended';
fakeNow+=5100;clockTick();
for(let i=0;i<12;i++)await Promise.resolve();
assert.equal(ctx.state,'running','A suspended TV context must resume');
assert.equal(seq.playCalls,beforeRecovery+1,'Stalled sequencer is retried once');
assert.equal(seq.currentTime,4,'Recovery keeps the last audio position');
fakeNow+=5100;clockTick();
assert.equal(seq.playCalls,beforeRecovery+1,'A persistent stall cannot trigger a recovery loop');
const unhealthyFill=overnightPlayback.beginTransitionFill({rhythm:false});
assert.equal(await unhealthyFill.prepareNextMidi(midi(10),bank),null,
  'A persistently stalled synth cannot be recycled into the next song');
unhealthyFill.stop();
assert.equal(listeners.size,0);
fakeNow=null;
console.log('PASS: Android TV stalled audio clock, bounded recovery, unhealthy handoff rejection');

// Actual TV adapter ticks must reduce only after sustained audio-clock lag,
// and restore the original cap after 30 healthy seconds.
fakeNow=200000;
const adaptive=await scope.XStageProMidi.prepare(midi(11),bank);
const adaptiveSynth=Synth.latest,adaptiveCtx=AudioContext.latest;
adaptiveSynth.voiceCount=300;
const adaptivePlayback=adaptive.attach(player,{});
const adaptiveSeq=Sequencer.latest;
assert.equal(adaptivePlayback.audioBudget().cap,350);
for(let i=0;i<3;i++){
  fakeNow+=1000;adaptiveCtx.currentTime+=.7;adaptiveSeq.currentTime+=.7;clockTick();
}
assert.equal(adaptivePlayback.audioBudget().cap,256);
assert.equal(adaptivePlayback.audioBudget().limited,true);
assert.deepEqual(budgetCalls,[['voiceCap',256]],'Only the voice cap changes, not interpolation or gain');
for(let i=0;i<30;i++){
  fakeNow+=1000;adaptiveCtx.currentTime+=1;adaptiveSeq.currentTime+=1;clockTick();
}
assert.equal(adaptivePlayback.audioBudget().cap,350);
assert.equal(adaptivePlayback.audioBudget().limited,false);
assert.deepEqual(budgetCalls,[['voiceCap',256],['voiceCap',350]]);
assert.equal(adaptiveSynth.systemParameters.interpolationType,2);
adaptivePlayback.dispose();fakeNow=null;
console.log('PASS: TV adaptive voice cap decreases on sustained lag and restores original quality');


// Adaptive budget must ignore transients, sparse MIDI, suspended clocks and
// uncertain long main-thread gaps; recovery is staged, never permanent.
{
  const start=source.indexOf('function createTvVoiceBudget(');
  const end=source.indexOf('async function prepare(',start);
  assert.ok(start>=0&&end>start);
  const create=new Function(source.slice(start,end)+'return createTvVoiceBudget;')();
  const calls=[],device={systemParameters:{voiceCap:350,interpolationType:2},setSystemParameter:(...args)=>calls.push(args)};
  const budget=create(device,true);
  let wall=0,audio=0;
  const tick=(seconds,voices=300,eligible=true,pressure=false,elapsed=1000)=>{
    wall+=elapsed;audio+=seconds;budget.observe(wall,audio,voices,eligible,pressure);
  };
  tick(0);tick(.7);tick(1);tick(.7);assert.equal(budget.status().cap,350);
  for(let i=0;i<10;i++)tick(.7,50);
  assert.equal(budget.status().cap,350,'Sparse MIDI must retain full quality');
  tick(.1,300,false);tick(0);tick(.2,300,true,false,5000);
  assert.equal(budget.status().cap,350,'Suspension or delayed UI is not proven overload');
  for(let i=0;i<3;i++)tick(.7);assert.equal(budget.status().cap,256);
  for(let i=0;i<3;i++)tick(.7,230);assert.equal(budget.status().cap,192);
  for(let i=0;i<3;i++)tick(.7,180);assert.equal(budget.status().cap,160);
  for(let i=0;i<10;i++)tick(.7,160);assert.equal(budget.status().cap,160);
  for(let i=0;i<40;i++)tick(1,100,true,true);
  assert.equal(budget.status().cap,160,'Do not increase while memory is under pressure');
  for(const cap of [192,256,350]){
    for(let i=0;i<30;i++)tick(1,100);
    assert.equal(budget.status().cap,cap);
  }
  assert.deepEqual(calls,[256,192,160,192,256,350].map(cap=>['voiceCap',cap]));
  assert.equal(create(device,false),null);
}


// Simulate two hours of continuous TV playback with 360 short MIDI tracks.
// Fake clock advances deterministically; no hardware or real RAM measurement.
{
  fakeNow=1000000;
  let statusReads=0;
  scope.XStageTvPerformance={status(){statusReads++;return {memoryPressure:false};}};
  const beforeSynths=synths,beforeBanks=bankLoads,beforeDestroyed=destroyed;
  const prepared=await scope.XStageProMidi.prepare(midi(12),bank);
  let playback=prepared.attach(player,{});
  const ctx=AudioContext.latest,seq=Sequencer.latest;
  const initialReads=statusReads;
  for(let i=0;i<10;i++){
    fakeNow+=90;ctx.currentTime+=.09;seq.currentTime+=.09;clockTick();
  }
  assert.equal(statusReads,initialReads,'90 ms rhythm ticks must not repeatedly query resource status');
  for(let song=0;song<360;song++){
    for(let second=0;second<20;second++){
      fakeNow+=1000;ctx.currentTime+=1;seq.currentTime=second;clockTick();
    }
    assert.equal(playback.audioBudget().cap,350,'Healthy TV playback retains full voices');
    if(song===359)break;
    const old=playback;
    const bridge=old.beginTransitionFill({rhythm:false});
    assert.equal(await bridge.prepareNextMidi(midi(13),bank),prepared);
    // The old caller may dispose before or after the replacement attaches.
    if(song%2===0)old.dispose();
    playback=prepared.attach(player,{});
    if(song%2!==0)old.dispose();
    bridge.stop();
    assert.equal(destroyed,beforeDestroyed,'Old track must not destroy the transferred synth');
    assert.equal(Sequencer.latest.handlers.size,1,'Only the current song-ended handler remains');
    assert.equal(listeners.size,7,'Only current transport listeners remain');
    assert.equal(typeof clockTick,'function','Current timer survives stale disposal');
  }
  assert.equal(synths,beforeSynths+1);
  assert.equal(bankLoads,beforeBanks+1);
  playback.dispose();
  assert.equal(destroyed,beforeDestroyed+1);
  assert.equal(listeners.size,0);
  assert.equal(Sequencer.latest.handlers.size,0);
  assert.equal(clockTick,null,'Final disposal removes the playback timer');
  delete scope.XStageTvPerformance;
  fakeNow=null;
  console.log('PASS-SIMULATION: two-hour MIDI handoff lifecycle, full-quality voices and bounded resource sampling');
}
