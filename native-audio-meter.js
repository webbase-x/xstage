/* X-Stage Android APK — direct speaker playback plus visual-only meter.
 * Do NOT connect HTMLMediaElement through createMediaElementSource(): that
 * redirects all sound into Web Audio and risks EQ, silence and added latency.
 * captureStream() leaves the original player as the only audible source.
 * The captured stream is connected exclusively to a 0-gain output, so no
 * second audible audio path is created. No microphone permission is used.
 */
'use strict';
(()=>{
  const player=document.getElementById('player');
  const stage=document.getElementById('stage');
  const canvas=document.getElementById('stage-viz-left');
  const rightCanvas=document.getElementById('stage-viz-right');
  const bridge=window.XStageAndroid;
  let native=!!(bridge&&typeof bridge.getAppVersion==='function');
  if(!native)try{native=['android-tv','android-tablet'].includes(new URLSearchParams(location.search).get('source'));}catch{}
  if(!native||!player||!stage||!canvas)return;
  document.body.classList.add('xstage-native-audio-direct');

  // TV is a dedicated lyric display, not a visualizer. Do not allocate
  // canvas contexts or a second audio graph even if an old preference says auto.
  const tv=bridge?.isMobileEdition?.()!==true&&!/source=android-tablet/.test(location.search||'');
  const surface=tv?null:canvas.getContext('2d');
  const rightSurface=tv?null:rightCanvas?.getContext('2d');
  if(!tv&&!surface)return;
  // Android's silent capture feeds both EQ-style side meters, exactly like
  // the Web stage. The second canvas does not create a second audio source.
  const views=surface?[{canvas,ctx:surface,mirror:false}]:[];
  if(rightSurface)views.push({canvas:rightCanvas,ctx:rightSurface,mirror:true});
  const label=document.createElement('div');
  label.className='xstage-native-meter-label';
  label.setAttribute('role','status');
  label.setAttribute('aria-live','polite');
  if(!tv)stage.querySelector('.stage-hero')?.append(label);
  const LEVELS=28,SMOOTH=Array(LEVELS).fill(0);
  let stageLiveSpectrum={bands:[0,0,0],active:false,updatedAt:0};
  window.XStageStageLiveSpectrum=()=>stageLiveSpectrum;
  let stream=null,context=null,source=null,analyser=null,silent=null,sampleData=null;
  let frame=0,lastFrame=0,retryTimer=0,tries=0,epoch=0;
  let status='',buffering=false;
  // Adaptive TV visual budget. Buffering events are diagnostics, not a
  // measurement of hardware audio underruns. Never alter audible gain.
  let performanceMode=tv?'audio':'auto',played=false,seeking=false,stallAt=0,stallCount=0,stallMs=0,recentStalls=[],quietUntil=0;
  if(tv)try{const saved=localStorage.getItem('xstage-tv-performance');if(['auto','audio'].includes(saved))performanceMode=saved;}catch{}
  let memoryPressure=false;
  function audioPriority(now=Date.now()){
    return tv&&(performanceMode==='audio'||memoryPressure||now<quietUntil);
  }
  function setMemoryPressure(value){
    if(!tv)return false;
    const next=value===true;
    if(memoryPressure===next)return true;
    memoryPressure=next;
    if(audioPriority()){dispose();statusText('priority');}
    else start();
    return true;
  }
  function performanceStatus(){
    return {mode:performanceMode,audioPriority:audioPriority(),visualsDisabled:tv,memoryPressure,bufferEvents:stallCount,
      bufferMs:Math.round(stallMs+(stallAt?Math.max(0,Date.now()-stallAt):0))};
  }
  function closeStall(){
    if(stallAt){stallMs+=Math.max(0,Date.now()-stallAt);stallAt=0;}
  }
  function recordStall(){
    if(!tv||!played||seeking||player.paused||player.ended||stallAt)return;
    const now=Date.now();
    stallAt=now;stallCount++;
    recentStalls=recentStalls.filter(t=>now-t<30000);
    recentStalls.push(now);
    if(recentStalls.length>=2)quietUntil=now+45000;
  }
  function applyPerformanceMode(mode){
    if(!tv||!['auto','audio'].includes(mode))return false;
    performanceMode=mode;
    try{localStorage.setItem('xstage-tv-performance',mode);}catch{}
    if(audioPriority()){dispose();statusText('priority');}
    else start();
    return true;
  }
  if(tv)window.XStageTvPerformance={status:performanceStatus,setMode:applyPerformanceMode,setMemoryPressure,
    audioPriority};
  function statusText(next){
    if(status===next)return;
    status=next;stage.dataset.nativeMeter=next;
    const texts={
      idle:'เสียงตรง · มิเตอร์รอเพลง',
      waiting:'เสียงตรง · กำลังเตรียมมิเตอร์',
      active:'AUDIO DIRECT · LEVEL MONITOR',
      paused:'เสียงตรง · พักเพลง',
      buffering:'เสียงตรง · พักมิเตอร์ระหว่างรอข้อมูลเสียง',
      priority:'เสียงตรง · เน้นความลื่นไหล · พักกราฟิก',
      unsupported:'เสียงตรง · อุปกรณ์นี้ไม่รองรับมิเตอร์สด',
      unavailable:'เสียงตรง · ไม่สามารถอ่านระดับเสียงได้',
      blocked:'เสียงตรง · แตะหรือกด OK เพื่อเริ่มมิเตอร์'
    };
    label.textContent=texts[next]||texts.idle;
  }
  function dispose(){
    epoch++;
    if(retryTimer){clearTimeout(retryTimer);retryTimer=0;}
    if(frame){cancelAnimationFrame(frame);frame=0;}
    try{source?.disconnect();}catch{}
    try{analyser?.disconnect();}catch{}
    try{silent?.disconnect();}catch{}
    for(const track of stream?.getTracks?.()||[])try{track.stop();}catch{}
    try{context?.close?.().catch(()=>{});}catch{}
    stream=null;context=null;source=null;analyser=null;silent=null;sampleData=null;
    tries=0;lastFrame=0;SMOOTH.fill(0);
    stage.style.setProperty('--xstage-viz-energy','0');
    stage.style.setProperty('--xstage-viz-bass','0');
    stageLiveSpectrum={bands:[0,0,0],active:false,updatedAt:Date.now()};
    for(const view of views){
      const size=view.canvas.getBoundingClientRect();
      view.ctx.clearRect(0,0,Math.max(view.canvas.width,size.width),Math.max(view.canvas.height,size.height));
    }
  }
  function retry(){
    if(retryTimer||buffering||document.hidden||!player.src||player.paused||player.ended)return;
    if(tries>=8){statusText('unavailable');return;}
    tries++;
    const current=epoch;
    retryTimer=setTimeout(()=>{
      retryTimer=0;
      if(current===epoch)start();
    },Math.min(1500,tries*280));
  }
  function sizeCanvas(target){
    const rect=target.getBoundingClientRect();
    const scale=Math.min(window.devicePixelRatio||1,1.25);
    const w=Math.max(1,Math.round(rect.width*scale)),h=Math.max(1,Math.round(rect.height*scale));
    if(target.width!==w||target.height!==h){target.width=w;target.height=h;}
    return [w,h];
  }
  function render(timestamp){
    if(!analyser||!context||buffering||document.hidden||player.paused||player.ended){frame=0;return;}
    frame=requestAnimationFrame(render);
    if(lastFrame&&timestamp-lastFrame<67)return; // Limit visual work to ~15 fps; prioritize audio.
    lastFrame=timestamp;
    const data=sampleData;
    const playing=!player.paused&&!player.ended&&!player.muted&&player.volume>0;
    if(playing&&context.state==='running')analyser.getByteFrequencyData(data);
    else data.fill(0); // Muted/suspended capture must not display a stale spectrum.
    const nyquist=(context.sampleRate||48000)/2;
    const upper=Math.min(15500,nyquist*.92),lower=40;
    let energy=0,bass=0;
    for(let i=0;i<LEVELS;i++){
      const f0=lower*Math.pow(upper/lower,i/LEVELS),f1=lower*Math.pow(upper/lower,(i+1)/LEVELS);
      const from=Math.max(0,Math.floor(f0/nyquist*data.length));
      const to=Math.min(data.length,Math.max(from+1,Math.ceil(f1/nyquist*data.length)));
      let peak=0,energySquared=0,count=0;
      for(let n=from;n<to;n++){
        const value=(data[n]||0)/255;peak=Math.max(peak,value);
        energySquared+=value*value;count++;
      }
      const value=Math.min(1,(Math.sqrt(energySquared/Math.max(1,count))*.83+peak*.31)*Math.sqrt(player.volume));
      const old=SMOOTH[i];
      SMOOTH[i]=value>old?old*.2+value*.8:old*.77+value*.23;
      const level=SMOOTH[i];energy+=level;if(i<7)bass+=level;
    }
    // Same live spectrum in Web and TV: bars on both sides of the stationary
    // banner. Mirror their order so the spectrum balances visually.
    for(const view of views){
      const [w,h]=sizeCanvas(view.canvas),ctx=view.ctx;
      // Fit the frequency bars within narrow iPhone banner side canvases.
      const count=Math.max(1,Math.min(LEVELS,Math.floor(w/4.5)));
      const gap=Math.min(2,Math.max(.5,w/(count*8)));
      const barWidth=Math.max(.5,(w-(count-1)*gap)/count);
      ctx.clearRect(0,0,w,h);
      for(let i=0;i<count;i++){
        const index=Math.min(LEVELS-1,Math.floor(i*LEVELS/count));
        const level=SMOOTH[view.mirror?LEVELS-1-index:index];
        const barHeight=Math.max(2,level*h*.92);
        const x=i*(barWidth+gap),y=h-barHeight;
        const gradient=ctx.createLinearGradient(0,y,0,h);
        gradient.addColorStop(0,'#c8ffff');
        gradient.addColorStop(.48,'#42d8ff');
        gradient.addColorStop(1,'#825dff');
        ctx.globalAlpha=.28+.72*level;
        ctx.fillStyle=gradient;
        ctx.fillRect(x,y,barWidth,barHeight);
      }
      ctx.globalAlpha=1;
    }
    stage.style.setProperty('--xstage-viz-energy',(energy/LEVELS).toFixed(3));
    stage.style.setProperty('--xstage-viz-bass',(bass/7).toFixed(3));
    const average=(start,end)=>SMOOTH.slice(start,end).reduce((a,b)=>a+b,0)/Math.max(1,end-start);
    stageLiveSpectrum={
      bands:[average(0,7),average(7,19),average(19,LEVELS)],
      active:playing&&context.state==='running',
      updatedAt:Date.now()
    };
    if(context.state!=='running'&&playing)statusText('blocked');
    else if(playing)statusText('active');
    else statusText('paused');
  }
  function start(){
    if(buffering||document.hidden||!player.src||player.paused||player.ended)return;
    if(tv||audioPriority()){if(analyser||frame)dispose();statusText('priority');return;}
    if(analyser){
      if(context?.state==='suspended')try{void context.resume().catch(()=>{});}catch{}
      if(!frame&&!player.paused&&!player.ended)frame=requestAnimationFrame(render);
      return;
    }
    if(!player.src||player.paused||player.ended)return;
    if(typeof player.captureStream!=='function'){
      statusText('unsupported');return;
    }
    const C=window.AudioContext||window.webkitAudioContext;
    if(!C){statusText('unsupported');return;}
    statusText('waiting');
    let captured=null,ctx=null,src=null,fft=null,mute=null;
    try{
      captured=player.captureStream();
      if(!captured?.getAudioTracks?.().length){
        for(const track of captured?.getTracks?.()||[])try{track.stop();}catch{}
        retry();return;
      }
      ctx=new C({latencyHint:'playback'});
      src=ctx.createMediaStreamSource(captured);
      fft=ctx.createAnalyser();fft.fftSize=1024;fft.smoothingTimeConstant=.7;
      mute=ctx.createGain();mute.gain.value=0;
      // Visual analysis is the ONLY Web Audio path for Android APK.
      src.connect(fft);
      fft.connect(mute);
      mute.connect(ctx.destination);
      stream=captured;context=ctx;source=src;analyser=fft;silent=mute;
      sampleData=new Uint8Array(fft.frequencyBinCount);
      if(retryTimer){clearTimeout(retryTimer);retryTimer=0;}
      try{void ctx.resume().catch(()=>{});}catch{}
      if(!frame)frame=requestAnimationFrame(render);
    }catch(error){
      try{src?.disconnect();}catch{}
      try{fft?.disconnect();}catch{}
      try{mute?.disconnect();}catch{}
      try{ctx?.close?.().catch(()=>{});}catch{}
      for(const track of captured?.getTracks?.()||[])try{track.stop();}catch{}
      retry();
    }
  }
  player.addEventListener('loadstart',()=>{closeStall();played=false;seeking=false;buffering=false;dispose();statusText('waiting');});
  for(const name of ['play','loadeddata','canplay'])player.addEventListener(name,start);
  player.addEventListener('playing',()=>{closeStall();played=true;seeking=false;buffering=false;start();});
  player.addEventListener('timeupdate',()=>{if(!tv&&status==='priority'&&!audioPriority())start();});
  // Capture is optional. Release it (including its independent audio graph)
  // when the native player is starved, paused or seeking. Resume only when
  // the actual media is playing again.
  const suspendForBuffer=()=>{buffering=true;dispose();statusText('buffering');};
  for(const name of ['waiting','stalled'])player.addEventListener(name,()=>{recordStall();suspendForBuffer();});
  player.addEventListener('seeking',()=>{closeStall();seeking=true;suspendForBuffer();});
  player.addEventListener('seeked',()=>{
    seeking=false;
    if(!player.paused&&Number(player.readyState)>=3){buffering=false;start();}
  });
  player.addEventListener('pause',()=>{closeStall();buffering=false;dispose();statusText('paused');});
  player.addEventListener('ended',()=>{closeStall();played=false;buffering=false;dispose();statusText('idle');});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){dispose();statusText('paused');}
    else start();
  });
  for(const name of ['pointerdown','keydown']){
    document.addEventListener(name,()=>{
      if(!player.paused&&context?.state==='suspended')try{void context.resume().catch(()=>{});}catch{}
    },{passive:true});
  }
  window.addEventListener('pagehide',dispose);
  window.addEventListener('pageshow',start);
  window.XStageNativeMeterStatus=()=>({
    audioOutput:'direct',
    active:!!analyser&&context?.state==='running',
    captureSupported:typeof player.captureStream==='function',
    silentGain:silent?.gain.value===0,
    status
  });
  statusText('idle');
})();
