/* X-Stage Karaoke Online — optional professional GM SoundFont engine.
 * SpessaSynth 4.4.8 (Apache-2.0) is bundled locally by GitHub Actions.
 * Falls back to the existing renderer when assets or worklets are unavailable.
 * No Google Drive tokens or song files are sent to a third-party server.
 */
(function(scope){
'use strict';
const MODULE='vendor/spessasynth/engine.mjs';
const WORKLET='vendor/spessasynth/spessasynth_processor.min.js';
let modulePromise=null,preloadPromise=null;
const MAX_WORKLET_BYTES=8*1024*1024;
const registeredWorklets=new WeakMap();
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
function available(){
  return !!(scope.AudioContext||scope.webkitAudioContext)&&
    !!(scope.AudioWorkletNode||scope.AudioContext?.prototype?.audioWorklet);
}
async function load(){
  if(!modulePromise)modulePromise=import('./'+MODULE).catch(error=>{
    modulePromise=null;throw error;
  });
  return modulePromise;
}

// Warm the locally hosted, public synthesizer assets before MIDI playback.
// Browser HTTP cache handles persistence; never cache Google Drive media or
// authorization headers. This does not install native DLLs on the user's PC.
async function preload({onStatus=()=>{}}={}){
  if(!available())throw Error('AudioWorklet ไม่พร้อมใช้งานบนเบราว์เซอร์นี้');
  if(preloadPromise)return preloadPromise;
  preloadPromise=(async()=>{
    onStatus('กำลังเตรียมเครื่องเสียง MIDI คุณภาพสูง (ดาวน์โหลดครั้งแรกและใช้แคชเบราว์เซอร์)…');
    const [engine,response]=await Promise.all([
      load(),
      fetch(WORKLET,{cache:'force-cache',credentials:'same-origin'})
    ]);
    if(typeof engine.WorkletSynthesizer!=='function')
      throw Error('ชุดไฟล์เครื่องเสียง SpessaSynth ไม่ครบ');
    if(!response.ok)throw Error('ดาวน์โหลด AudioWorklet ไม่สำเร็จ (HTTP '+response.status+')');
    const hintedSize=Number(response.headers.get('Content-Length')||0);
    if(hintedSize>MAX_WORKLET_BYTES)throw Error('เครื่องเสียง MIDI มีขนาดผิดปกติ');
    const data=await response.arrayBuffer();
    if(!data.byteLength||data.byteLength>MAX_WORKLET_BYTES)
      throw Error('ข้อมูล AudioWorklet ไม่ครบหรือขนาดผิดปกติ');
    onStatus('เครื่องเสียง MIDI คุณภาพสูงพร้อมใช้');
    return true;
  })().catch(error=>{preloadPromise=null;throw error;});
  return preloadPromise;
}
// Android WebView can suspend the output context during long sessions.
async function ensureNativeAudioRunning(ctx){
  if(ctx.state==='running')return true;
  if(ctx.state==='closed')return false;
  let timer;
  try{
    return await Promise.race([
      Promise.resolve(ctx.resume()).then(()=>ctx.state==='running',()=>false),
      new Promise(resolve=>{timer=setTimeout(()=>resolve(false),1800);})
    ]);
  }catch{return false;}
  finally{clearTimeout(timer);}
}
// Full-quality audio is the default. A bounded controller reacts only to
// sustained audio-clock lag while the synth is actually busy. Clock lag is
// an overload proxy, not a direct measurement of PCM underruns.
function createTvVoiceBudget(synth,nativeTv){
  if(!nativeTv||typeof synth.setSystemParameter!=='function')return null;
  const full=Number(synth.systemParameters?.voiceCap);
  if(!Number.isInteger(full)||full<160)return null;
  const levels=[full,...[256,192,160].filter(cap=>cap<full)];
  let tier=0,last=null,bad=0,goodMs=0;
  function reset(){last=null;bad=0;goodMs=0;}
  function setTier(next){
    synth.setSystemParameter('voiceCap',levels[next]);
    tier=next;bad=0;goodMs=0;
  }
  function observe(now,audioTime,voices,eligible,memoryPressure=false){
    if(!eligible||![now,audioTime,voices].every(Number.isFinite)||voices<0){reset();return;}
    if(!last){last={now,audioTime};return;}
    const elapsed=now-last.now,rendered=(audioTime-last.audioTime)*1000;
    if(elapsed<0||elapsed>2500||rendered<0){reset();last={now,audioTime};return;}
    if(elapsed<1000)return;
    last={now,audioTime};
    const lag=elapsed-rendered>Math.max(120,elapsed*.12);
    // Low voice counts and isolated UI stalls do not justify cutting notes.
    const busy=tier+1<levels.length&&voices>=Math.ceil(levels[tier+1]*.75);
    if(lag&&busy){
      goodMs=0;
      if(++bad>=3)setTier(tier+1);
    }else{
      bad=0;
      if(lag||memoryPressure){goodMs=0;return;}
      if(tier>0&&(goodMs+=elapsed)>=30000)setTier(tier-1);
    }
  }
  return {observe,reset,status:()=>({cap:levels[tier],full,limited:tier>0})};
}
async function prepare(source,fontBytes,{signal=null,onStatus=()=>{},parsedMidi=null}={}){
  if(!available())throw Error('เบราว์เซอร์ไม่รองรับ AudioWorklet');
  if(!fontBytes?.byteLength)throw Error('ต้องเลือก SoundFont ก่อนใช้งานตัวเล่นคุณภาพสูง');
  if(signal?.aborted)throw new DOMException('ยกเลิก','AbortError');
  onStatus('กำลังเตรียม SpessaSynth AudioWorklet…');
  // The professional engine must be completely fetched before its worklet
  // is registered. Earlier asynchronous prewarming overlaps the Drive load.
  await preload({onStatus});
  if(signal?.aborted)throw new DOMException('ยกเลิก','AbortError');
  let [{WorkletSynthesizer,Sequencer},parsed]=await Promise.all([
    load(),Promise.resolve(parsedMidi||scope.XStageBrowserMidi.parseMidi(source))
  ]);
  if(typeof WorkletSynthesizer!=='function')throw Error('ไฟล์ SpessaSynth ไม่สมบูรณ์');
  const Ctor=scope.AudioContext||scope.webkitAudioContext;
  const unlocked=scope.XStageBrowserMidi?.liveAudioContext?.();
  const ownsContext=!unlocked;
  const ctx=unlocked||new Ctor({latencyHint:'playback'});
  const nativeTv=!!scope.XStageNativeAudioBypass?.();
  let synth=null,sequencer=null,master=null,tone=null,limiter=null,mediaOutput=null,disposed=false,tvVoiceBudget=null;
  const dispose=()=>{
    if(disposed)return;disposed=true;
    try{sequencer?.pause();}catch{}
    try{synth?.stopAll(true);}catch{}
    try{synth?.destroy();}catch{}
    try{mediaOutput?.dispose();}catch{}
    try{master?.disconnect();tone?.disconnect();limiter?.disconnect();}catch{}
    if(ownsContext)void ctx.close().catch(()=>{});
  };
  // SpessaSynth loads sequencer files in its AudioWorklet asynchronously.
  // Wait for the exact songChange acknowledgement both on first playback and
  // when reusing a warm synth for the next MIDI. Never reload the SoundFont.
  async function loadSequencerSong(binary,loadSignal=signal,
    id='xstage-midi-initial-song-ready'){
    if(typeof sequencer?.eventHandler?.addEvent!=='function')
      throw Error('SpessaSynth ยังไม่รองรับสัญญาณพร้อมของ Sequencer');
    await new Promise((resolve,reject)=>{
      let settled=false,timeout=null;
      const cleanup=()=>{
        clearTimeout(timeout);
        sequencer?.eventHandler?.removeEvent?.('songChange',id);
        loadSignal?.removeEventListener?.('abort',abort);
      };
      const done=error=>{
        if(settled)return;
        settled=true;cleanup();
        if(error)reject(error);else resolve();
      };
      const abort=()=>done(new DOMException('ยกเลิก','AbortError'));
      sequencer.eventHandler.addEvent('songChange',id,()=>done());
      loadSignal?.addEventListener?.('abort',abort,{once:true});
      timeout=setTimeout(()=>done(Error('เครื่องเสียง MIDI ยังเตรียมเพลงใหม่ไม่เสร็จ')),15000);
      if(loadSignal?.aborted){abort();return;}
      try{sequencer.loadNewSongList([{binary,fileName:'X-Stage.mid'}]);}
      catch(error){done(error);}
    });
  }
  try{
    if(nativeTv&&!await ensureNativeAudioRunning(ctx))throw Error('Android TV ยังเปิดระบบเสียงไม่ได้');
    if(signal?.aborted)throw new DOMException('ยกเลิก','AbortError');
    let loaded=registeredWorklets.get(ctx);
    if(!loaded){
      loaded=ctx.audioWorklet.addModule(WORKLET);
      registeredWorklets.set(ctx,loaded);
    }
    try{await loaded;}
    catch(error){registeredWorklets.delete(ctx);throw error;}
    if(signal?.aborted)throw new DOMException('ยกเลิก','AbortError');
    synth=new WorkletSynthesizer(ctx);
    // The older .52 master followed by -12 dB / 9:1 compression lost
    // several dB of level and flattened kick/snare attacks. Keep sensible
    // headroom but avoid squeezing every transient.
    const OUTPUT_GAIN=.92;
    master=ctx.createGain();
    master.gain.value=OUTPUT_GAIN;
    if(typeof ctx.createBiquadFilter==='function'){
      tone=ctx.createBiquadFilter();
      tone.type='lowshelf';tone.frequency.value=145;tone.gain.value=1.5;
    }
    limiter=ctx.createDynamicsCompressor();
    limiter.threshold.value=-6;limiter.knee.value=5;
    limiter.ratio.value=5;limiter.attack.value=.004;limiter.release.value=.13;
    synth.connect(master);
    if(tone){master.connect(tone);tone.connect(limiter);}
    else master.connect(limiter);
    mediaOutput=scope.XStageIOSMidiAudio?.attach(ctx,limiter,{onStatus})||null;
    if(!mediaOutput)limiter.connect(ctx.destination);
    const bank=fontBytes.buffer.slice(fontBytes.byteOffset,
      fontBytes.byteOffset+fontBytes.byteLength);
    await synth.soundBankManager.addSoundBank(bank,'X-Stage GM');
    await synth.isReady;
    tvVoiceBudget=createTvVoiceBudget(synth,nativeTv);
    if(signal?.aborted)throw new DOMException('ยกเลิก','AbortError');
    // SpessaSynth's native sequencer runs MIDI events in the synthesis
    // thread: hidden-tab setInterval throttling cannot starve note delivery.
    if(typeof Sequencer==='function'&&source?.byteLength){
      try{
        const bytes=source instanceof Uint8Array?source:new Uint8Array(source);
        if(String.fromCharCode(...bytes.subarray(0,4))==='MThd'){
          sequencer=new Sequencer(synth);
          const binary=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
          // SpessaSynth loadNewSongList() is asynchronous. It sets
          // isLoading=true and later signals songChange *after* the worklet
          // parses MIDI and preloads its instruments. Starting playback
          // before songChange can lose the first GM patches or notes.
          await loadSequencerSong(binary,signal);
          if(signal?.aborted)throw new DOMException('ยกเลิก','AbortError');
          sequencer.loopCount=0;
        }
      }catch(error){
        if(error?.name==='AbortError')throw error;
        console.warn('AudioWorklet MIDI sequencer unavailable:',error);
        try{sequencer?.pause();}catch{}
        sequencer=null;
      }
    }
    onStatus(sequencer
      ?'SpessaSynth Sequencer · เล่น MIDI ต่อได้ขณะสลับแท็บ'
      :'SpessaSynth · ใช้โหมด MIDI สำรอง');
  }catch(error){dispose();throw error;}
  const preparedEngine={
    attach(player,{getTranspose=()=>0,getProgram=()=>null,onEnded=()=>{}}={}){
      // The PC keyboard previews notes on an independent voice. In the Web
      // synth, reserve an unused MIDI channel so touching piano keys cannot
      // change an instrument or suppress notes of the playing song.
      const usedChannels=new Set(parsed.notes.map(note=>note.channel));
      const previewChannel=Array.from({length:16},(_,i)=>15-i)
        .find(ch=>ch!==9&&!usedChannels.has(ch));
      const previewHeld=new Set();
      let previewProgram=null;
      const previewNote=(pitch,on,programOverride=null)=>{
        if(disposed||previewChannel===undefined||
           !Number.isInteger(pitch)||pitch<0||pitch>127||
           typeof synth.noteOn!=='function'||typeof synth.noteOff!=='function')
          return false;
        try{
          if(on){
            const program=programOverride===''||programOverride===null
              ?0:clamp(Number(programOverride)||0,0,127);
            if(previewProgram!==program){
              for(const key of previewHeld)synth.noteOff(previewChannel,key);
              previewHeld.clear();
              synth.controllerChange(previewChannel,0,0);
              synth.controllerChange(previewChannel,7,100);
              synth.controllerChange(previewChannel,11,127);
              synth.controllerChange(previewChannel,10,64);
              synth.programChange(previewChannel,program);
              previewProgram=program;
            }
            void ctx.resume().catch(()=>{});
            if(!previewHeld.has(pitch)){
              synth.noteOn(previewChannel,pitch,100);previewHeld.add(pitch);
            }
          }else if(previewHeld.delete(pitch))synth.noteOff(previewChannel,pitch);
          return true;
        }catch(error){console.warn('MIDI keyboard preview:',error);return false;}
      };
      const releasePreview=()=>{
        for(const key of previewHeld){
          try{synth.noteOff(previewChannel,key);}catch{}
        }
        previewHeld.clear();
      };
      // Prefer audio-thread sequencing. No UI-thread note scheduler runs in
      // this mode. A clock event loop in the app is for lyrics only.
      if(sequencer){
        let stopped=false,started=false,completionPending=false,completionDelivered=false;
        let shiftApplied=null,programApplied=null;
        const finishListenerId='xstage-midi-natural-finish';
        // Soft, bounded percussion played through the SAME GM/GS SoundFont
        // (not an oscillator) during genuine silent MIDI edges or handoffs.
        // This keeps the outgoing synth alive only until the new track begins,
        // preventing repeated SF2 downloads or an endless waiting loop.
        const tempoMap=parsed.tempoMap||[];
        // Hundreds of thousands of notes must not overflow function arguments.
        const silenceBounds=parsed.notes.reduce((bounds,note)=>{
          bounds.first=Math.min(bounds.first,note.start);
          bounds.last=Math.max(bounds.last,note.end);
          return bounds;
        },{first:Infinity,last:0});
        const firstNote=silenceBounds.first,finalNote=silenceBounds.last;
        const beatAt=time=>{
          let tempo=500000;
          for(const point of tempoMap){
            if(point.seconds>time)break;
            if(point.tempo>=10000&&point.tempo<=10000000)tempo=point.tempo;
          }
          return clamp(tempo/1000000,.28,1.15);
        };
        const introBeat=beatAt(0),bridgeBeat=beatAt(parsed.duration);
        const noteOffTimers=new Set();
        let gapTimer=null,lastGapBeat=-1,bridgeTimer=null,bridgeDeadline=null;
        const drum=(note,velocity)=>{
          if(disposed||typeof synth.noteOn!=='function')return;
          try{
            synth.noteOn(9,note,velocity);
            const timer=setTimeout(()=>{
              noteOffTimers.delete(timer);
              if(!disposed)try{synth.noteOff(9,note);}catch{}
            },95);
            noteOffTimers.add(timer);
          }catch(error){console.warn('SF2 transition rhythm:',error);}
        };
        const beat=(index,quiet=false)=>{
          if(player.muted)return;
          // Minimal rhythm that does not invent pitched notes or overwrite
          // song channels. The GM bank itself supplies the acoustic samples.
          drum(42,quiet?30:42);
          if(index%4===0)drum(36,quiet?29:38);
          else if(index%4===2)drum(38,quiet?25:34);
        };
        const stopGapFill=()=>{
          if(gapTimer!==null){clearInterval(gapTimer);gapTimer=null;}
          lastGapBeat=-1;
        };
        let lastClock=null,lastProgress=0,clockRetry=false,clockRecovery=false,nativeClockUnhealthy=false,clockGeneration=0;
        let nextBudgetSample=0;
        const resetClock=()=>{clockGeneration++;lastClock=null;lastProgress=Date.now();clockRetry=false;nextBudgetSample=0;tvVoiceBudget?.reset();};
        const monitorNativeClock=t=>{
          if(!nativeTv||scope.document?.hidden||player.ended||sequencer.isFinished)return;
          const now=Date.now();
          if(lastClock===null||Math.abs(t-lastClock)>.05){
            lastClock=t;lastProgress=now;clockRetry=false;nativeClockUnhealthy=false;return;
          }
          if(now-lastProgress<5000||clockRecovery)return;
          if(clockRetry){
            if(!nativeClockUnhealthy){nativeClockUnhealthy=true;onStatus('ระบบเสียง TV หยุดตอบสนอง · กดเล่นเพลงอีกครั้ง');}
            return;
          }
          clockRetry=true;clockRecovery=true;lastProgress=now;
          const generation=clockGeneration;
          void ensureNativeAudioRunning(ctx).then(ready=>{
            if(generation!==clockGeneration||stopped||disposed||player.paused||player.ended||sequencer.isFinished)return;
            if(Math.abs(Number(sequencer.currentTime)-t)>.05)return;
            if(!ready){nativeClockUnhealthy=true;onStatus('ระบบเสียง TV ถูกพัก · กดเล่นอีกครั้ง');return;}
            // Restore at the last acknowledged audio position, not wall time.
            updateVolume();sequencer.currentTime=t;sequencer.play();
          }).catch(()=>{if(generation===clockGeneration&&!stopped&&!disposed)nativeClockUnhealthy=true;}).finally(()=>{clockRecovery=false;});
        };
        const gapTick=()=>{
          if(stopped||disposed||player.paused)return;
          const t=Number(sequencer.currentTime)||0;
          monitorNativeClock(t);
          if(tvVoiceBudget){
            const eligible=started&&ctx.state==='running'&&!scope.document?.hidden&&
              !player.ended&&!sequencer.isFinished&&!sequencer.isLoading&&!clockRecovery;
            const now=scope.performance?.now?.()??Date.now();
            if(!eligible){tvVoiceBudget.reset();nextBudgetSample=0;}
            else if(now>=nextBudgetSample){
              nextBudgetSample=now+1000;
              tvVoiceBudget.observe(now,Number(ctx.currentTime),Number(synth.voiceCount),true,
                scope.XStageTvPerformance?.status?.()?.memoryPressure===true);
            }
          }
          // Never layer the beat under the actual MIDI arrangement.
          // Many SMFs deliberately start one beat after time zero or leave
          // an automatic 1s padding at the tail. Fill those short silent
          // spaces too, but never overlap the recorded MIDI notes.
          const leading=firstNote>.48&&t<firstNote-.10;
          const trailing=parsed.duration-finalNote>.38&&
            t>finalNote+.07&&t<parsed.duration-.04;
          if(!leading&&!trailing){lastGapBeat=-1;return;}
          const seconds=leading?introBeat:bridgeBeat;
          const beatIndex=Math.floor(t/seconds);
          if(beatIndex===lastGapBeat)return;
          lastGapBeat=beatIndex;
          beat(beatIndex,true);
        };
        const stopBridgeTimer=()=>{
          if(bridgeTimer!==null){clearInterval(bridgeTimer);bridgeTimer=null;}
          if(bridgeDeadline!==null){clearTimeout(bridgeDeadline);bridgeDeadline=null;}
        };
        const clearDrums=()=>{
          stopGapFill();stopBridgeTimer();
          for(const timer of noteOffTimers)clearTimeout(timer);
          noteOffTimers.clear();
          if(!disposed)for(const n of [36,38,42]){
            try{synth.noteOff(9,n);}catch{}
          }
        };
        const naturalEnd=()=>{
          if(stopped||!started||player.paused||completionPending||completionDelivered)return;
          completionPending=true;completionDelivered=true;
          // Avoid destroying an AudioWorklet inside its own event dispatch.
          void Promise.resolve().then(()=>{
            completionPending=false;
            if(stopped||!started||player.paused)return;
            if(player.loop){
              completionDelivered=false;
              sequencer.currentTime=0;
              player.currentTime=0;
              sequencer.play();
              return;
            }
            onEnded();
          });
        };
        try{sequencer.eventHandler?.addEvent?.('songEnded',finishListenerId,naturalEnd);}
        catch(error){console.warn('MIDI end-of-song callback unavailable:',error);}

        const setOutputVolume=(volume,muted)=>{
          const gain=(muted?0:clamp(Number(volume)||0,0,1))*.92;
          if(typeof master.gain.setTargetAtTime==='function'&&Number.isFinite(ctx.currentTime)){
            master.gain.cancelScheduledValues?.(ctx.currentTime);
            master.gain.setTargetAtTime(gain,ctx.currentTime,.012);
          }else master.gain.value=gain;
        };
        const updateVolume=()=>setOutputVolume(player.volume,player.muted);
        const applyKey=()=>{
          const shift=clamp(Math.trunc(Number(getTranspose())||0),-12,12);
          if(shift===shiftApplied)return;
          for(let ch=0;ch<16;ch++){
            if(ch===9||ch===previewChannel)continue; // Percussion and separate preview.
            try{synth.midiChannels?.[ch]?.setSystemParameter?.('keyShift',shift);}
            catch(error){onStatus('การปรับคีย์ไม่รองรับในเครื่องเสียงนี้');}
          }
          shiftApplied=shift;
        };
        const applyProgram=()=>{
          const program=getProgram();
          if(program===programApplied)return;
          for(let ch=0;ch<16;ch++){
            if(ch===9||ch===previewChannel)continue;
            const channel=synth.midiChannels?.[ch];
            try{
              if(program===null||program===undefined||program===''){
                channel?.setSystemParameter?.('presetLock',false);
              }else{
                channel?.setSystemParameter?.('presetLock',false);
                synth.programChange(ch,clamp(Number(program),0,127));
                channel?.setSystemParameter?.('presetLock',true);
              }
            }catch(error){onStatus('เปลี่ยนเครื่องดนตรีไม่สำเร็จ');}
          }
          programApplied=program;
        };
        const play=()=>{
          if(stopped||started)return;
          started=true;completionDelivered=false;resetClock();
          updateVolume();applyKey();applyProgram();
          sequencer.playbackRate=clamp(Number(player.playbackRate)||1,.25,2);
          sequencer.currentTime=clamp(Number(player.currentTime)||0,0,parsed.duration);
          scope.XStageIOSMidiAudio?.activate();
          void ctx.resume().catch(()=>onStatus('ต้องอนุญาตเล่นเสียงเบื้องหลัง'));
          void mediaOutput?.start().catch(()=>{});
          sequencer.play();
          if(gapTimer===null)gapTimer=setInterval(gapTick,90);
          gapTick();
        };
        const pause=()=>{
          started=false;resetClock();stopGapFill();sequencer.pause();mediaOutput?.pause();
        };
        const seek=()=>{
          if(stopped)return;
          resetClock();sequencer.currentTime=clamp(Number(player.currentTime)||0,0,parsed.duration);
        };
        const rate=()=>{tvVoiceBudget?.reset();nextBudgetSample=0;sequencer.playbackRate=clamp(Number(player.playbackRate)||1,.25,2);};
        const change=()=>{applyKey();applyProgram();};
        const visibility=()=>{
          tvVoiceBudget?.reset();nextBudgetSample=0;
          if(stopped||scope.document?.hidden||player.paused)return;
          scope.XStageIOSMidiAudio?.activate();
          if(ctx.state==='suspended'||ctx.state==='interrupted'){
            // Resume only after the tab is visible and the user did not pause.
            void ctx.resume().catch(()=>onStatus(
              'iPhone พักเสียงขณะสลับแท็บ · แตะ ▶ เพื่อเล่นต่อ'));
          }
          mediaOutput?.resume();
          // Reconcile the lyric/player clock with the actual audio thread
          // when a backgrounded tab is shown again.
          const actual=Number(sequencer.currentTime);
          if(Number.isFinite(actual)&&actual>=0&&
             Math.abs(actual-Number(player.currentTime))>.45){
            player.currentTime=Math.min(actual,parsed.duration);
          }
          updateVolume();
        };
        const listeners=[['play',play],['pause',pause],['ended',pause],
          ['seeking',seek],['ratechange',rate],['volumechange',updateVolume],['xstage-midi-transpose',change]];
        for(const [name,fn] of listeners)player.addEventListener(name,fn);
        scope.document?.addEventListener?.('visibilitychange',visibility);
        scope.addEventListener?.('focus',visibility);
        scope.addEventListener?.('pageshow',visibility);
        if(!player.paused)play();
        let fullyReleased=false;
        const detachPlayback=()=>{
          try{sequencer.eventHandler?.removeEvent?.('songEnded',finishListenerId);}catch{}
          for(const [name,fn] of listeners)player.removeEventListener(name,fn);
          scope.document?.removeEventListener?.('visibilitychange',visibility);
          scope.removeEventListener?.('focus',visibility);
          scope.removeEventListener?.('pageshow',visibility);
        };
        const releaseEngine=()=>{
          if(fullyReleased)return;
          fullyReleased=true;stopped=true;
          clearDrums();stopGapFill();releasePreview();
          try{sequencer.pause();}catch{}
          detachPlayback();dispose();
        };
        const beginTransitionFill=({rhythm=true,alignNextBeat=false}={})=>{
          if(disposed||stopped||fullyReleased)return null;
          let transferred=false;
          stopped=true;started=false;
          stopGapFill();
          detachPlayback();
          releasePreview();
          try{sequencer.pause();}catch{}
          try{
            scope.XStageIOSMidiAudio?.activate?.();
            void ctx.resume().catch(()=>{});
            void mediaOutput?.resume?.();
          }catch{}
          let last=-1;
          let bridgeMuted=!!player.muted;
          const bridgeVolume=(volume,muted)=>{bridgeMuted=!!muted;setOutputVolume(volume,muted);};
          let period=bridgeBeat/Math.max(.25,Number(player.playbackRate)||1);
          let start=Date.now();
          const tick=()=>{
            if(fullyReleased||disposed)return;
            const elapsed=(Date.now()-start)/1000;
            const index=Math.floor(elapsed/period);
            if(index!==last){
              last=index;
              if(!bridgeMuted)beat(index);
            }
          };
          // A failed/no-network next song must never leave SoundFont
          // playback or an AudioContext running indefinitely.
          if(rhythm)bridgeTimer=setInterval(tick,75);
          // When Google Drive is temporarily slow, keep the outgoing
          // SoundFont beat alive while the next track prepares. Still bound
          // the worklet lifetime to avoid an endless unattended drum loop.
          bridgeDeadline=setTimeout(releaseEngine,rhythm?60000:15000);
          if(rhythm)tick();
          const prepareNextMidi=async(nextSource,bank,{signal:nextSignal=null,parsedMidi=null}={})=>{
            if(fullyReleased||disposed||transferred)
              throw Error('ตัวสังเคราะห์เสียงสำหรับส่งต่อเพลงไม่พร้อม');
            if(!nextSource?.byteLength||!bank?.byteLength)
              return null;
            // Only reuse exactly the same SoundFont bytes. A changed SF bank
            // requires a fresh engine; playing the wrong instruments is worse
            // than a bounded, audible bridge.
            const sameBank=bank===fontBytes||
              bank.buffer===fontBytes.buffer&&
              bank.byteOffset===fontBytes.byteOffset&&
              bank.byteLength===fontBytes.byteLength;
            if(!sameBank||nativeClockUnhealthy||clockRecovery)return null;
            if(nativeTv&&!await ensureNativeAudioRunning(ctx))return null;
            if(nextSignal?.aborted)throw new DOMException('ยกเลิก','AbortError');
            if(fullyReleased||disposed)return null;
            const midi=nextSource instanceof Uint8Array?nextSource:
              new Uint8Array(nextSource);
            if(String.fromCharCode(...midi.subarray(0,4))!=='MThd')return null;
            const newParsed=parsedMidi||scope.XStageBrowserMidi.parseMidi(midi);
            const binary=midi.buffer.slice(midi.byteOffset,
              midi.byteOffset+midi.byteLength);
            // Transition drums use the already-running synth while the
            // sequencer parses the next song in the audio thread.
            await loadSequencerSong(binary,nextSignal,'xstage-midi-handoff-song-ready');
            if(nextSignal?.aborted)throw new DOMException('ยกเลิก','AbortError');
            if(fullyReleased||disposed)throw Error('ยกเลิกการส่งต่อ SoundFont แล้ว');
            if(rhythm&&alignNextBeat){
              // Enter the next song on a count-in beat at its own initial tempo.
              // One bounded beat only; no new synth or extra audio buffer.
              let initialTempo=500000;
              for(const point of newParsed.tempoMap||[]){
                if(Number(point.seconds)>0)break;
                if(Number(point.tempo)>=10000&&Number(point.tempo)<=10000000)initialTempo=Number(point.tempo);
              }
              const incomingPeriod=Math.min(1.15,clamp(initialTempo/1000000,.28,1.15)/Math.max(.25,Number(player.playbackRate)||1));
              const middlePeriod=(Math.min(period,1.15)+incomingPeriod)/2;
              if(bridgeTimer!==null){clearInterval(bridgeTimer);bridgeTimer=null;}
              const waitBeat=seconds=>new Promise((resolve,reject)=>{
                let timer;
                const cleanup=()=>{clearTimeout(timer);nextSignal?.removeEventListener?.('abort',abort);};
                const abort=()=>{cleanup();reject(new DOMException('Aborted','AbortError'));};
                if(nextSignal?.aborted){abort();return;}
                nextSignal?.addEventListener?.('abort',abort,{once:true});
                timer=setTimeout(()=>{cleanup();resolve();},Math.round(seconds*1000));
              });
              const waitRemaining=Math.min(Math.max(0,period-(Date.now()-start)/1000+Math.floor((Date.now()-start)/1000/period)*period),1.15);
              if(waitRemaining>0.02)await waitBeat(waitRemaining);
              if(nextSignal?.aborted||fullyReleased||disposed)throw new DOMException('Aborted','AbortError');
              if(!bridgeMuted)beat(2);
              await waitBeat(middlePeriod);
              if(nextSignal?.aborted||fullyReleased||disposed)throw new DOMException('Aborted','AbortError');
              if(!bridgeMuted)beat(0);
              await waitBeat(incomingPeriod);
              if(nextSignal?.aborted||fullyReleased||disposed)throw new DOMException('Aborted','AbortError');
              stopBridgeTimer();
              for(const timer of noteOffTimers)clearTimeout(timer);
              noteOffTimers.clear();
              for(const note of [36,38,42])try{synth.noteOff(9,note);}catch{}
            }
            // End the outgoing timers and release only its synthetic drums
            // before handing ownership to the incoming playback. A stale
            // dispose or deadline from the old track must not kill this synth.
            clearDrums();
            parsed=newParsed;
            sequencer.loopCount=0;
            transferred=true;
            fullyReleased=true;
            return preparedEngine;
          };
          return {
            prepareNextMidi,
            setVolume:bridgeVolume,
            stop(){
              if(!transferred){releaseEngine();return;}
              // Transferred synth now belongs to the new song. Stop only
              // the outgoing transition rhythm, never destroy the bank.
              stopBridgeTimer();
              for(const timer of noteOffTimers)clearTimeout(timer);
              noteOffTimers.clear();
            }
          };
        };
        return {
          engine:'SpessaSynth',scheduler:'audio-worklet',duration:parsed.duration,
          beginTransitionFill,
          audioBudget:()=>tvVoiceBudget?.status()||null,
          currentTime:()=>Number(sequencer.currentTime),
          finished:()=>!!sequencer.isFinished,previewNote,
          // iOS may suspend the AudioContext/MediaStream relay without pausing
          // the virtual MIDI transport. Restore the existing output graph
          // without restarting or seeking the actual sequencer.
          async resumeAudio(){
            if(stopped||fullyReleased||disposed||player.paused)return false;
            scope.XStageIOSMidiAudio?.activate?.();
            let contextReady=ctx.state==='running';
            if(!contextReady){
              try{await ctx.resume();contextReady=ctx.state==='running';}
              catch{contextReady=false;}
            }
            const mediaReady=await mediaOutput?.resume?.();
            if(!contextReady||mediaReady===false){
              onStatus('iPhone พักเสียง MIDI · แตะ ▶ เพื่อเปิดเสียงต่อ');
              return false;
            }
            updateVolume();
            return true;
          },
          dispose(){releaseEngine();}
        };
      }
      // Compatibility mode for browsers/SMFs that cannot initialize Sequencer.
      const events=parsed.notes.flatMap(note=>[
        {time:note.start,on:true,note},{time:note.end,on:false,note}
      ]).sort((a,b)=>a.time-b.time||Number(a.on)-Number(b.on));
      let cursor=0,timer=null,generation=0,playing=false;
      const applied=new Array(16).fill(null);
      const controls=Array.from({length:16},()=>({volume:-1,expression:-1,pan:-1}));
      const reset=()=>{
        generation++;
        synth.stopAll(true);
        const now=Number(player.currentTime)||0;
        let left=0,right=events.length;
        while(left<right){
          const mid=(left+right)>>1;
          if(events[mid].time<now-.015)left=mid+1;else right=mid;
        }
        cursor=left;applied.fill(null);
        for(const state of controls){state.volume=-1;state.expression=-1;state.pan=-1;}
      };
      const step=()=>{
        if(disposed||signal?.aborted||player.paused||player.ended)return;
        const now=Number(player.currentTime)||0;
        const speed=clamp(Number(player.playbackRate)||1,.25,2);
        master.gain.value=(player.muted?0:clamp(Number(player.volume)||0,0,1))*.92;
        const horizon=now+.025*speed;
        while(cursor<events.length&&events[cursor].time<=horizon){
          const event=events[cursor++],note=event.note,ch=note.channel;
          const shift=ch===9?0:clamp(Math.trunc(Number(getTranspose())||0),-12,12);
          const pitch=clamp(note.key+shift,0,127);
          if(event.on){
            const override=getProgram();
            const program=ch!==9&&Number.isInteger(override)&&override>=0&&override<=127
              ?override:note.program;
            const state=ch+':'+note.bank+':'+program;
            if(applied[ch]!==state){
              // Match the PC's restrained reverb/chorus; channel 10 must
              // remain percussion, not be reassigned to a melodic bank.
              synth.controllerChange(ch,91,40);
              synth.controllerChange(ch,93,12);
              if(ch!==9){
                synth.controllerChange(ch,0,clamp(note.bank,0,127));
                synth.programChange(ch,program);
              }
              applied[ch]=state;
            }
            // BASSMIDI on PC consumes the MIDI velocity and CC7/CC11 as
            // separate messages. Reconstruct them rather than folding CCs
            // into velocity, which thins the sound and changes timbre.
            const volume=clamp(Math.round(note.channelVolume??100),0,127);
            const expression=clamp(Math.round(note.channelExpression??127),0,127);
            const pan=clamp(Math.round(note.pan??64),0,127);
            const stateCC=controls[ch];
            if(stateCC.volume!==volume){
              synth.controllerChange(ch,7,volume);stateCC.volume=volume;
            }
            if(stateCC.expression!==expression){
              synth.controllerChange(ch,11,expression);stateCC.expression=expression;
            }
            if(stateCC.pan!==pan){
              synth.controllerChange(ch,10,pan);stateCC.pan=pan;
            }
            synth.noteOn(ch,pitch,clamp(Math.round(note.velocity),1,127));
          }else synth.noteOff(ch,pitch);
        }
      };
      const play=()=>{
        if(playing||disposed)return;
        playing=true;
        scope.XStageIOSMidiAudio?.activate();
        void mediaOutput?.start().catch(()=>{});
        void ctx.resume().catch(()=>onStatus('กด ▶ อีกครั้งเพื่ออนุญาตเสียง'));
        reset();step();timer=setInterval(step,15);
      };
      const pause=()=>{
        if(timer!==null){clearInterval(timer);timer=null;}
        playing=false;reset();mediaOutput?.pause();
      };
      const seek=()=>{pause();if(!player.paused)play();};
      const listeners=[['play',play],['pause',pause],['ended',pause],
        ['seeking',seek],['ratechange',seek],['xstage-midi-transpose',seek]];
      for(const [name,fn] of listeners)player.addEventListener(name,fn);
      if(!player.paused)play();
      return {
        dispose(){
          if(disposed)return;
          pause();
          for(const [name,fn] of listeners)player.removeEventListener(name,fn);
          releasePreview();dispose();
        },
        duration:parsed.duration,engine:'SpessaSynth',previewNote,
        async resumeAudio(){
          if(disposed||player.paused)return false;
          scope.XStageIOSMidiAudio?.activate?.();
          let ready=ctx.state==='running';
          if(!ready){try{await ctx.resume();ready=ctx.state==='running';}catch{ready=false;}}
          const relayReady=await mediaOutput?.resume?.();
          return ready&&relayReady!==false;
        }
      };
    },
    dispose
  };
  return preparedEngine;
}
scope.XStageProMidi={available,preload,prepare};
})(typeof window!=='undefined'?window:globalThis);
