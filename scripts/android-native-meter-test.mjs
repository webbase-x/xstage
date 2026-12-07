import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../'+path,import.meta.url),'utf8');
const meter = read('native-audio-meter.js');
const main = read('pc-extensions.js');
const remote = read('remote.js');
const host = read('stage-controls.js');
const page = read('karaoke.html');
const css = read('xstage-ux.css');

assert.ok(page.includes('native-audio-meter.js?v='),'native Android meter must be loaded from live Web UI');
assert.ok(main.includes('if(nativeAndroidTvAudioMode())return false;'),'native APK must block EQ graph creation');
assert.ok(main.includes("['android-tv','android-tablet']"),'both TV and tablet APK must bypass EQ');
assert.ok(!/\b(?:context|ctx)\.createMediaElementSource\s*\(/.test(meter),
  'meter must never redirect the HTMLMediaElement into Web Audio');
assert.ok(meter.includes('player.captureStream()'),'only media capture may feed the visual meter');
assert.ok(meter.includes('mute.gain.value=0'),'the meter output must always be silent');
assert.ok(host.includes('nativeAudioDirect:!!window.XStageNativeAudioBypass'),'remote must receive native audio bypass state');
assert.ok(host.includes('เสียงลำโพงไม่ผ่าน EQ · ระบบแสดงระดับเสียงเท่านั้น'),'Owner EQ writes must be rejected in monitor-only mode');
assert.ok(remote.includes("eqSelect.disabled=direct||!data.eqActive"),'Owner EQ controls must stay disabled for both native and Web monitor-only output');
assert.ok(css.includes('html body.xstage-native-tv.xstage-native-audio-direct.xstage-ui-v2 .stage .stage-hero #stage-viz-right'),
  'native TV must restore the right EQ meter beside the single banner');
assert.ok(meter.includes('const rightCanvas=document.getElementById(\'stage-viz-right\')'),
  'native meter must render on both physical EQ side canvases');
assert.ok(meter.includes('const count=Math.max(1,Math.min(LEVELS,Math.floor(w/4.5)))'),
  'native EQ meter must adapt bar count to the actual canvas width');
assert.ok(meter.includes('window.XStageStageLiveSpectrum=()=>stageLiveSpectrum'),
  'native meter must publish the actual measured three-band spectrum');
assert.ok(meter.includes('view.mirror?LEVELS-1-index:index'),
  'right meter must mirror real measured FFT bins, not play a fake animation');

function fakeEnvironment({native=true,captureSupported=true,savedMode='auto',tv=false}={}){
  const listeners=new Map(),events=new Map(),edges=[],frames=[],changes=[];
  let stopCount=0,contexts=0,mediaElementGraph=0,closed=0,canvasContexts=0;
  const player={
    src:'blob:example',paused:false,ended:false,muted:false,volume:1,
    addEventListener:(event,fn)=>listeners.set(event,fn),
  };
  if(captureSupported)player.captureStream=()=>({
    getAudioTracks:()=>[{}],
    getTracks:()=>[{stop:()=>{stopCount++;}}]
  });
  const scene={append(node){changes.push(node)}};
  const stage={
    dataset:{},
    style:{setProperty(name,value){events.set(name,value);}},
    querySelector:()=>scene
  };
  const drawing=side=>({
    globalAlpha:1,
    clearRect(){},createLinearGradient(){return {addColorStop(){}};},
    fillRect(){events.set(side+'-bars',(events.get(side+'-bars')||0)+1);}
  });
  const canvas={width:320,height:80,getContext:()=>{canvasContexts++;return drawing('left');},
    getBoundingClientRect:()=>({width:320,height:80})};
  const rightCanvas={width:320,height:80,getContext:()=>{canvasContexts++;return drawing('right');},
    getBoundingClientRect:()=>({width:320,height:80})};
  const document={
    body:{classList:{add(name){events.set('class',name);}}},
    getElementById:id=>({player,stage,'stage-viz-left':canvas,'stage-viz-right':rightCanvas}[id]||null),
    createElement:()=>({className:'',textContent:'',setAttribute(){}}),
    addEventListener:(type,fn)=>{}
  };
  class GraphNode{
    constructor(kind){this.kind=kind;}
    connect(other){edges.push([this.kind,other.kind||'destination']);return other;}
    disconnect(){}
  }
  class FakeAudioContext{
    constructor(options){assert.equal(options.latencyHint,'playback');contexts++;this.state='suspended';this.sampleRate=48000;this.destination=new GraphNode('destination');}
    createMediaElementSource(){mediaElementGraph++;throw Error('native media redirection is forbidden');}
    createMediaStreamSource(){return new GraphNode('capture-stream');}
    createAnalyser(){
      const n=new GraphNode('fft');
      n.frequencyBinCount=1024;n.fftSize=2048;
      n.getByteFrequencyData=d=>d.fill(110);
      return n;
    }
    createGain(){const n=new GraphNode('silent-gain');n.gain={value:1};return n;}
    resume(){this.state='running';return Promise.resolve();}
    close(){closed++;this.state='closed';return Promise.resolve();}
  }
  const window={AudioContext:FakeAudioContext,devicePixelRatio:1,
    addEventListener(){},
    XStageAndroid:native?{getAppVersion:()=> '1.0.79',isMobileEdition:()=>!tv}:undefined};
  const run=new Function('window','document','location','requestAnimationFrame',
    'cancelAnimationFrame','setTimeout','clearTimeout','localStorage',meter);
  run(window,document,{search:''},fn=>{frames.push(fn);return frames.length},()=>{},()=>0,()=>{},{getItem:()=>savedMode,setItem(){}});
  return {window,player,stage,edges,events,frames,
    emit:event=>listeners.get(event)?.(),
    canvasContexts:()=>canvasContexts,contexts:()=>contexts,mediaElementGraph:()=>mediaElementGraph,stops:()=>stopCount,closed:()=>closed};
}

{
  const t=fakeEnvironment();
  t.emit('playing');
  assert.equal(t.contexts(),1,'meter makes one independent AudioContext for visualization');
  assert.equal(t.mediaElementGraph(),0,'native audio stays on player direct path');
  assert.deepEqual(t.edges,[['capture-stream','fft'],['fft','silent-gain'],['silent-gain','destination']]);
  assert.equal(t.window.XStageNativeMeterStatus().silentGain,true,'speaker-connected meter is exactly zero gain');
  t.frames.shift()(50);
  assert.equal(t.events.get('left-bars'),28,'left side renders 28 real FFT bands');
  assert.equal(t.events.get('right-bars'),28,'right side mirrors the same live 28 FFT bands');
  assert.equal(t.stage.dataset.nativeMeter,'active');
  t.emit('loadstart');
  assert.equal(t.stops(),1,'capture tracks are discarded when the song changes');
  assert.equal(t.window.XStageNativeMeterStatus().active,false);
}
{
  const t=fakeEnvironment({captureSupported:false});
  t.emit('playing');
  assert.equal(t.contexts(),0,'unsupported WebView must NOT fallback to media-element redirection');
  assert.equal(t.stage.dataset.nativeMeter,'unsupported','unsupported meter must give clear status');
  assert.equal(t.mediaElementGraph(),0);
}
{
  const t=fakeEnvironment({native:false});
  t.emit('playing');
  assert.equal(t.contexts(),0,'ordinary Web app must not open a separate meter context');
  assert.equal(t.window.XStageNativeMeterStatus,undefined);
}
{
  const t=fakeEnvironment({tv:true});
  t.emit('playing');
  assert.equal(t.canvasContexts(),0,'TV never allocates spectrum canvas contexts');
  assert.equal(t.contexts(),0,'TV never creates optional capture AudioContext');
  assert.equal(t.window.XStageTvPerformance.status().visualsDisabled,true);
  assert.equal(t.window.XStageTvPerformance.setMode('audio'),true);
  assert.equal(t.window.XStageTvPerformance.status().audioPriority,true);
  assert.equal(t.window.XStageTvPerformance.setMode('auto'),true);
  assert.equal(t.contexts(),0,'Previous or new auto preference must not restart TV graphics');
  assert.equal(t.window.XStageTvPerformance.setMode('invalid'),false);
  assert.equal(t.window.XStageTvPerformance.setMemoryPressure(true),true);
  assert.equal(t.window.XStageTvPerformance.status().memoryPressure,true);
  t.window.XStageTvPerformance.setMemoryPressure(false);
  t.emit('waiting');t.emit('playing');
  assert.equal(t.contexts(),0);
  assert.equal(t.window.XStageTvPerformance.status().bufferEvents,1);
  assert.equal(t.frames.length,0);
}
{
  const t=fakeEnvironment();
  t.emit('playing');assert.equal(t.contexts(),1);
  t.emit('waiting');assert.equal(t.closed(),1);assert.equal(t.stops(),1);
  assert.equal(t.window.XStageNativeMeterStatus().active,false);
  t.emit('canplay');assert.equal(t.contexts(),1,'do not reopen capture while buffering');
  t.emit('playing');assert.equal(t.contexts(),2);
  t.player.paused=true;t.emit('pause');assert.equal(t.closed(),2);
  t.player.paused=false;t.emit('playing');assert.equal(t.contexts(),3);
  t.emit('seeking');assert.equal(t.closed(),3);
  t.emit('playing');assert.equal(t.contexts(),4);
  t.emit('ended');assert.equal(t.closed(),4);
  assert.equal(t.mediaElementGraph(),0);
}
// Validate the actual shared MIDI context factory with simulated Android/Web.
{
  const midi=read('browser-midi.js');
  const a=midi.indexOf('function createLiveContext(Ctor){'),b=midi.indexOf('function unlockAudio(){',a);
  assert.ok(a>=0&&b>a);
  class FakeCtor{constructor(options){this.options=options;}}
  const factory=scope=>new Function('scope','URLSearchParams',midi.slice(a,b)+'return createLiveContext;')(scope,URLSearchParams);
  assert.equal(factory({location:{search:'?source=android-tv'}})(FakeCtor).options.latencyHint,'playback');
  assert.equal(factory({XStageNativeAudioBypass:()=>true})(FakeCtor).options.latencyHint,'playback');
  assert.equal(factory({location:{search:''}})(FakeCtor).options,undefined);
  assert.ok(midi.includes('sharedLiveContext=createLiveContext(Ctor)'));
}
console.log('Android direct audio / Web-identical dual-sided spectrum: 3 behavioral cases and mirrored 28-band FFT without rerouting speaker audio passed');

{
 const t=fakeEnvironment({savedMode:null,tv:true});
 t.emit('playing');assert.equal(t.contexts(),0,'TV starts without optional capture by default');
 assert.equal(t.window.XStageTvPerformance.status().mode,'audio');
 assert.equal(t.window.XStageTvPerformance.setMode('auto'),true);
 assert.equal(t.contexts(),0,'Owner auto mode does not re-enable removed decorative visuals');
}


// Native focus loss must not masquerade as permission to play after a
// suspended TV session; a retained request must still be abandoned on stop.
const activity=read('android-tv/app/src/main/java/com/webbasex/xstage/MainActivity.java');
const transientFocus=activity.split('change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT ||')[1]?.split('dispatchPlaybackFocusState("loss-transient")')[0]||'';
assert.ok(transientFocus.includes('playbackAudioFocusHeld = false;'),
  'Transient focus loss must invalidate cached granted focus');
assert.ok(activity.includes('if (playbackAudioFocusHeld) playbackAudioFocusRequested = true;'));
assert.ok(activity.includes('if (audioManager == null || !playbackAudioFocusRequested) return;'),
  'Stop must abandon the retained focus request even when focus is lost');


// OTA runtime validates the actual APK, not only its manifest and hash.
const otaSource=read('android-tv/app/src/main/java/com/webbasex/xstage/XStageUpdateManager.java');
assert.ok(otaSource.includes('verifyInstalledUpdateIdentity(file, update.build);'));
assert.ok(otaSource.includes('candidateBuild != expectedBuild || candidateBuild <= installedBuild'));
assert.ok(otaSource.includes('getApkContentsSigners()')&&otaSource.includes('PackageManager.GET_SIGNATURES'));
assert.ok(otaSource.includes('.equals(new HashSet<>(Arrays.asList(newSigners)))'));
const permissionResume=otaSource.slice(otaSource.indexOf('void onResume()'),otaSource.indexOf('void startMonitoring()'));
assert.ok(permissionResume.includes('waitingInstallPermission = false;')&&permissionResume.includes('ยังไม่ได้อนุญาตติดตั้ง APK'));
console.log('PASS: native OTA package/version/signer and denied permission source contracts');

// PackageManager compatibility must distinguish unavailable certificates
// from genuine signer disagreement. Never retry a mismatch as legacy.
{
 const identity=otaSource.slice(otaSource.indexOf('private void verifyInstalledUpdateIdentity'),otaSource.indexOf('private void launchInstaller'));
 assert.ok(identity.includes('if (!hasSigners(oldSigners) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P)'));
 assert.ok(identity.includes('if (!hasSigners(newSigners) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P)'));
 assert.ok(identity.includes('pm.getPackageArchiveInfo(file.getAbsolutePath(), PackageManager.GET_SIGNATURES)'));
 assert.ok(identity.includes('legacy.getLongVersionCode() == expectedBuild'));
 assert.ok(identity.indexOf('if (!hasSigners(oldSigners) || !hasSigners(newSigners))')<identity.indexOf('if (!new HashSet<>(Arrays.asList(oldSigners))'));
 assert.ok(identity.includes('Android อ่านลายเซ็น '));
 assert.ok(identity.includes('ลายเซ็น APK ไม่ตรงกับรุ่นที่ติดตั้งจริง'));
 assert.ok(identity.includes('if (signature == null) return false;'));
 console.log('PASS: native OTA missing-signer fallback and mismatch fail-closed contracts');
}

{
 const resume=otaSource.slice(otaSource.indexOf('void onResume()'),otaSource.indexOf('void startMonitoring()'));
 const launch=otaSource.slice(otaSource.indexOf('private void launchInstaller'),otaSource.indexOf('private void failDownload'));
 assert.ok(resume.includes('if (installerLaunched && installerLeftActivity)'));
 assert.ok(resume.includes('installerLaunched = false;')&&resume.includes('listener.onUpdateError('));
 assert.ok(launch.includes('installerLaunched = true;')&&launch.includes('installerLeftActivity = false;'));
 assert.ok(activity.includes('updateManager.onActivityPaused();'));
 const ui=read('app.js');
 assert.ok(ui.includes('if(nativeUpdateErrorBuild!==next.build)state.nativeUpdateStatus='));
 assert.ok(ui.includes('nativeUpdateErrorBuild=Number(state.nativeUpdateAvailable?.build)||0;'));
 assert.ok(ui.includes('android-tv-update-recovery'));
 assert.ok(ui.includes('หาก Android ปฏิเสธ ให้หยุดและเก็บแอปเดิมไว้'));
 assert.ok(ui.includes('!!window.XStageAndroid?.usesGooglePlayUpdates?.()||!/ลายเซ็น|เปิดตัวติดตั้ง/'));
 console.log('PASS: OTA retry lifecycle and safe recovery UI contracts');
}
