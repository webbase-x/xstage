import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = path => fs.readFileSync(new URL('../'+path,import.meta.url),'utf8');
const app = read('app.js');
const host = read('stage-controls.js');
const remote = read('remote.js');
const main = read('android-tv/app/src/main/java/com/webbasex/xstage/MainActivity.java');
const auth = read('android-tv/app/src/main/java/com/webbasex/xstage/GoogleDeviceAuth.java');
assert.ok(main.includes('public String memorySnapshot()')&&
  main.includes('manager.getMemoryInfo(info)')&&
  main.includes('data.put("available", info.availMem)')&&
  main.includes('data.put("lowMemory", info.lowMemory)'),
  'Android bridge must safely report real RAM availability for prefetch pressure');

const updater = read('android-tv/app/src/main/java/com/webbasex/xstage/XStageUpdateManager.java');

function segment(src,begin,end){
  const start=src.indexOf(begin);
  const finish=src.indexOf(end,start+begin.length);
  assert.ok(start>=0&&finish>start,'missing executable segment: '+begin);
  return src.slice(start,finish);
}

const updateCallback=segment(app,'window.XStageAndroidUpdateAvailable=(version,build)=>{',
  'window.XStageAndroidUpdateStatus=');
function updateScenario({playing=true,dismissedBuild=0,manual=false}={}){
  const nodes=new Map(),events=[],installs=[];
  const panel={hidden:true,classes:new Map(),attributes:new Map(),
    classList:{toggle(k,v){panel.classes.set(k,v);}},
    setAttribute(k,v){panel.attributes.set(k,v);}};
  const $=id=>{
    if(!nodes.has(id))nodes.set(id,{textContent:'',disabled:false,
      focus(){},click(){installs.push(id);}});
    return nodes.get(id);
  };
  const window={XStageAndroid:{getAppBuild:()=>1087,getAppVersion:()=> '1.0.87',
    installAvailableUpdate(){installs.push('native');}},
    dispatchEvent(event){events.push(event);}};
  const state={nativeUpdateAvailable:null,nativeUpdateStatus:''};
  const make=new Function('window','state','androidTvNativeBridgeReady',
    'androidTvUpdatePanel','playbackBusyForUpdate','$','setTimeout','CustomEvent',
    'XSTAGE_RELEASE','nativeUpdateDismissedBuild','nativeUpdateManualCheck',
    'nativeUpdateInstalling',
    updateCallback+'\nreturn window.XStageAndroidUpdateAvailable;');
  const callback=make(window,state,()=>true,()=>panel,()=>playing,$,()=>{},
    class{constructor(type,options){this.type=type;this.detail=options?.detail;}},
    {build:1087},dismissedBuild,manual,false);
  return {callback,state,panel,nodes,events,installs};
}
{
  const t=updateScenario();
  t.callback('1.0.88',1088);
  assert.equal(t.panel.hidden,false,'a newer APK must notify while singing');
  assert.equal(t.panel.classes.get('during-playback'),true,'live song must stay visible');
  assert.match(t.nodes.get('android-tv-update-version').textContent,/1088/);
  assert.equal(t.events.length,1,'notify the remote on the new build');
  assert.deepEqual(t.installs,[],'notification MUST NOT silently install an APK');
  t.panel.hidden=true;
  t.callback('1.0.88',1088);
  assert.equal(t.panel.hidden,true,'same build must not reopen a dismissed dialog');
  assert.equal(t.events.length,1,'same build must not spam Owner remote');
  t.callback('1.0.89',1089);
  assert.equal(t.panel.hidden,false,'a genuinely newer build must notify again');
  assert.equal(t.events.length,2);
  t.callback('1.0.80',1080);
  assert.equal(t.events.length,2,'older builds must not be offered');
}
{
  const t=updateScenario({dismissedBuild:1088});
  t.callback('1.0.88',1088);
  assert.equal(t.panel.hidden,true,'Later suppresses this exact build');
  t.callback('1.0.89',1089);
  assert.equal(t.panel.hidden,false,'Later cannot suppress a different build');
}
{
  const t=updateScenario({dismissedBuild:1088,manual:true,playing:false});
  t.callback('1.0.88',1088);
  assert.equal(t.panel.hidden,false,'manual Update command can reopen the same build');
  assert.equal(t.panel.classes.get('during-playback'),false);
}

const guardSrc=segment(app,'function guardAndroidTvSession(){',
  'setInterval(guardAndroidTvSession,30_000)');
function guardScenario({hasSession=true,ready=true,token='old-token',expiresSoon=true,loginBusy=false}={}){
  const state={token,tokenExpiresAt:Date.now()+(expiresSoon?5000:3600000),
    current:{title:'กำลังร้อง'},queue:[{title:'เพลงถัดไป'}]};
  const calls=[];
  const make=new Function('androidTvNativeBridgeReady','androidTvBootAuthStarted',
    'androidTvLoginCancelled','androidTvLoginInProgress','androidTvRefreshingSession',
    'androidTvVerifiedConnectionSub','setAndroidTvStageAccess',
    'state','androidTvHasStoredGoogleSession','restoreAndroidTvGoogleSession',
    'startAndroidTvDeviceLogin','androidTvAuthPanel','$','setStatus',
    guardSrc+'\nreturn guardAndroidTvSession;');
  const guard=make(()=>true,ready,false,loginBusy,false,
    token?'verified-google-sub':'',()=>calls.push('lock'),state,()=>hasSession,
    ()=>calls.push('restore'),()=>calls.push('login'),()=>({hidden:true}),
    ()=>({textContent:'',hidden:true}),()=>{});
  guard();
  return {state,calls};
}
{
  const t=guardScenario();
  assert.deepEqual(t.calls,['restore'],'expiring token must refresh silently');
  assert.equal(t.state.token,'old-token','refresh cannot discard the current token before replacement');
  assert.equal(t.state.current.title,'กำลังร้อง','refresh must preserve song');
  assert.equal(t.state.queue.length,1,'refresh must preserve upcoming queue');
}
assert.deepEqual(guardScenario({expiresSoon:false}).calls,[],'valid token skips refresh');
assert.deepEqual(guardScenario({loginBusy:true}).calls,[],'no duplicate login while another is pending');
assert.deepEqual(guardScenario({hasSession:false,token:''}).calls,['login'],
  'missing native refresh token must request a new QR');

assert.ok(auth.includes('cancelActiveJob()')&&auth.includes('job.cancel(true)'),
  'Cancel/Retry interrupts an old OAuth polling worker');
assert.ok(auth.includes('if (!isCurrent(run)) return;')&&auth.includes('status(int run'),
  'old OAuth callbacks cannot reappear after cancellation');
assert.ok(app.includes('await openDrive(token,authId,expiresAt,existingSub)'),
  'token renewal must verify immutable Google account identity');
assert.ok(app.includes('state.accountSub===account.sub')&&app.includes('xstage:auth-refreshed'),
  'verified same-account refresh must keep the catalog and song');
assert.ok(updater.includes('checkInFlight.compareAndSet(false, true)'),
  'native update polling must coalesce simultaneous network checks');
assert.ok(updater.includes('activeDownloadId = -1L')&&updater.includes('verifyAndInstall'),
  'APK download must be hash checked before installation');
assert.ok(main.includes('settings.setMediaPlaybackRequiresUserGesture(false)'),
  'Android TV must permit automatic player playback for accepted requests');
assert.ok(main.includes('KEYCODE_DPAD_CENTER')&&main.includes('KEYCODE_MENU')&&main.includes('KEYCODE_BACK'),
  'remote D-pad, MENU and BACK must be wired to TV UI');
assert.ok(host.includes("type:'request-received'")&&host.includes('if(playImmediately)playNext()'),
  'phone request must start immediately only in the permitted empty-queue case');
assert.ok(remote.includes("data.type==='playback-status'"),
  'phone must receive actual stage playback success or error');

// TV remote actions must reuse the hosted Karaoke Online controls and queue.
assert.ok(app.includes('function xstageTvRefreshQuickMenu(panel){'),
  'TV quick menu must display fresh Online playback state');
for(const id of ['xstage-tv-quick-play','xstage-tv-quick-previous',
  'xstage-tv-quick-next','xstage-tv-quick-restart',
  'xstage-tv-quick-key-down','xstage-tv-quick-key-up',
  'xstage-tv-quick-queue-list']){
  assert.ok(app.includes(id),'missing TV transport or queue action: '+id);
}
assert.ok(app.includes('xstageTvRefreshQuickMenu(panel);')&&
  app.includes("panel.querySelector('button:not([hidden]):not([disabled])')"),
  'TV menu must refresh and focus an enabled visible button');
assert.ok(app.includes("'.android-tv-update-panel:not([hidden]):not(.during-playback)'"),
  'nonblocking APK notification cannot steal D-pad menu focus');
assert.ok(main.includes('if (event.getRepeatCount() == 0) activateWebFocus();')&&
  main.includes('if (event != null && event.getRepeatCount() > 0)'),
  'holding OK or media remote keys must not repeat actions');
const refreshCode=segment(app,'function xstageTvRefreshQuickMenu(panel){','function xstageTvQuickMenu(){');
{
  const controls=new Map();
  for(const id of ['play-pause','next','previous','restart-current',
    'midi-key-down','midi-key-up','midi-transpose-control'])
    controls.set(id,{disabled:id==='previous',hidden:false});
  const nodes=new Map(),list={items:[],replaceChildren(){this.items=[];},
    append(item){this.items.push(item);}};
  for(const id of ['xstage-tv-quick-now','xstage-tv-quick-key',
    'xstage-tv-quick-queue-count','xstage-tv-quick-login',
    'xstage-tv-quick-play','xstage-tv-quick-previous',
    'xstage-tv-quick-next','xstage-tv-quick-restart',
    'xstage-tv-quick-key-down','xstage-tv-quick-key-up'])
    nodes.set(id,{textContent:'',hidden:false,disabled:false});
  nodes.set('xstage-tv-quick-queue-list',list);
  const panel={querySelector(s){return nodes.get(s.slice(1));}};
  const document={getElementById(id){return controls.get(id)||null;},
    createElement(){return {textContent:''};}};
  const state={current:{title:'เพลงที่กำลังร้อง',artist:'นักร้อง'},
    queue:[{title:'คิว ๑',artist:'ศิลปิน'},{title:'คิว ๒'}],
    liveMidiSource:{},token:'logged-in'};
  const ui={songKey:{textContent:'คีย์ C'}};
  const refresh=new Function('state','document','ui',
    refreshCode+'\nreturn xstageTvRefreshQuickMenu;')(state,document,ui);
  refresh(panel);
  assert.equal(nodes.get('xstage-tv-quick-now').textContent,'เพลงที่กำลังร้อง · นักร้อง');
  assert.equal(nodes.get('xstage-tv-quick-key').textContent,'คีย์ C');
  assert.equal(nodes.get('xstage-tv-quick-queue-count').textContent,'คิวถัดไป 2 เพลง');
  assert.deepEqual(list.items.map(x=>x.textContent),['คิว ๑ · ศิลปิน','คิว ๒']);
  assert.equal(nodes.get('xstage-tv-quick-login').hidden,true);
  assert.equal(nodes.get('xstage-tv-quick-previous').disabled,true);
  assert.equal(nodes.get('xstage-tv-quick-key-up').disabled,false);
  state.liveMidiSource=null;state.queue=[];state.token='';
  refresh(panel);
  assert.equal(nodes.get('xstage-tv-quick-login').hidden,false);
  assert.equal(nodes.get('xstage-tv-quick-key-up').disabled,true);
  assert.equal(list.items[0].textContent,'ยังไม่มีเพลงรอในคิว');
}


// Android TV song search is a bounded view of the hosted Online catalog.
const tvSearchSource=segment(app,'function xstageTvRenderSearch(panel){','function xstageTvSearchPanel(){');
{
  const song={code:'A01',title:'เพลงทดสอบ',artist:'นักร้อง'};
  const called=[],selected=[],closed=[];
  const makeNode=()=>{
    const handlers={};
    return {value:'',textContent:'',children:[],
      replaceChildren(){this.children=[];},
      append(...items){this.children.push(...items);},
      addEventListener(type,fn){handlers[type]=fn;},
      click(){handlers.click?.();}};
  };
  const input=makeNode(),status=makeNode(),results=makeNode();
  const panel={querySelector(id){return ({
    '#xstage-tv-search-input':input,
    '#xstage-tv-search-results':results,
    '#xstage-tv-search-status':status
  })[id];}};
  const state={token:'private-user',songs:[song]};
  const render=new Function('state','document','normalizeSearchText',
    'createSearchPager','num','playable','chooseSearchSong','xstageTvCloseSearch',
    tvSearchSource+'\nreturn xstageTvRenderSearch;')(
    state,{createElement:makeNode},s=>s.trim().toLowerCase(),
    (songs,term)=>{
      called.push({songs,term});
      let loaded=0;
      return {total:1,get loaded(){return loaded;},get hasMore(){return loaded<1;},next(){loaded++;return [song];}};
    },String,()=>true,s=>selected.push(s),v=>closed.push(v));
  render(panel);
  assert.equal(results.children.length,0,'no blank-search catalog exposure');
  assert.equal(called.length,0);
  input.value='เพลง';
  render(panel);
  assert.equal(called[0].songs,state.songs,'uses exactly Online catalog');
  assert.equal(results.children.length,1,'bounded first TV page');
  assert.equal(results.children[0].children[0].textContent,song.title);
  results.children[0].click();
  assert.deepEqual(selected,[song],'TV songs invoke Online playback/queue');
  assert.deepEqual(closed,[false],'chosen song returns to the stage');
  state.token='';
  render(panel);
  assert.equal(results.children.length,0,'sign-out removes all results');
  assert.equal(called.length,1,'sign-out blocks catalog search');
}

// TV queue actions mutate only the hosted Karaoke Online queue.
const tvQueueSource=segment(app,'function xstageTvRenderQueue(panel){','function xstageTvQueuePanel(){');
{
  const song={code:'Q1',title:'เพลงคิว',artist:'ศิลปิน'};
  const queue=[song],plays=[],closes=[];
  const makeNode=()=>{
    const listeners={};
    return {textContent:'',disabled:false,children:[],
      replaceChildren(){this.children=[];},
      append(...items){this.children.push(...items);},
      addEventListener(type,fn){listeners[type]=fn;},
      click(){listeners.click?.();}};
  };
  const list=makeNode(),status=makeNode();
  const panel={querySelector(id){return ({
    '#xstage-tv-queue-items':list,
    '#xstage-tv-queue-status':status
  })[id]||null;}};
  const state={queue,token:'private-user'};
  let onlineRenders=0;
  const render=new Function('state','document','num','renderQueue','moveQueue',
    'xstageTvCloseQueue','playSong',
    tvQueueSource+'\nreturn xstageTvRenderQueue;')(
    state,{createElement:makeNode},String,()=>{onlineRenders++;},
    ()=>{},v=>closes.push(v),song=>plays.push(song));
  render(panel);
  assert.equal(list.children.length,1,'TV queue reads Online queue');
  assert.equal(list.children[0].children[1].children.length,4,'TV queue offers play, up, down, remove');
  list.children[0].children[1].children[0].click();
  assert.equal(queue.length,0,'playing queued song removes it from Online queue');
  assert.deepEqual(plays,[song],'TV queue uses Online playSong');
  assert.equal(onlineRenders,1,'TV queue re-renders Online controls');
  assert.deepEqual(closes,[false],'TV returns directly to stage');
}
assert.ok(app.includes('xstage-tv-quick-queue')&&
  app.includes('xstageTvCloseSearch(false);xstageTvCloseQueue(false);')&&
  app.includes("const queue=document.getElementById('xstage-tv-queue-panel');"),
  'TV queue must support Back and clear on Google sign-out');
assert.ok(read('xstage-ux.css').includes('.xstage-tv-queue-panel[hidden]')&&
  read('xstage-ux.css').includes('.xstage-tv-queue-actions button'),
  'TV queue controls need visible D-pad focus');

assert.ok(app.includes('xstage-tv-quick-search')&&
  app.includes("const search=document.getElementById('xstage-tv-search-panel');")&&
  app.includes('xstageTvCloseSearch(true);return true;'),
  'TV search command and Back should work');
assert.ok(app.includes("event.target?.matches?.('input,textarea,[contenteditable=\"true\"]')"),
  'TV remote arrows should not steal the search caret');
const tvSearchCss=read('xstage-ux.css');
assert.ok(tvSearchCss.includes('.xstage-tv-search-panel[hidden]')&&
  tvSearchCss.includes('.xstage-tv-search-song')&&
  tvSearchCss.includes('max-height:94dvh'),
  'TV search must stay readable and keyboard-focusable at 720p/1080p');

console.log('Android TV integration: update detection, nonintrusive toast, login refresh, remote & native safety passed');

assert.ok(app.includes("function setAndroidTvStageAccess(granted,accountSub='')"),'native stage access gate must exist');
assert.ok(app.includes("if((androidTvVerifiedConnectionSub||state.nativeVerifiedAccountSub)&&(!state.token||"),'native stage must relock when token expires');
assert.ok(app.includes("if(androidTvNativeBridgeReady()&&!androidTvVerifiedConnectionSub)throw error;"),'offline cache cannot unlock a first-time TV login');
assert.ok(main.includes('onLoginScreenReady')&&main.includes('startupBanner.setVisibility(View.GONE)'),'native login-ready bridge must dismiss splash');

assert.ok(main.includes('startupHandler.postDelayed(startupTimeout, 15000L)')&&main.includes('request.isForMainFrame()')&&main.includes('showStartupRecovery'),'native startup has bounded recovery for timeout and main-frame failure');
assert.ok(main.includes('WebSettings.LOAD_NO_CACHE')&&main.includes('if (isStartupRecoveryVisible()) return super.dispatchKeyEvent(event)'),'recovery supports fresh retry and native TV D-pad');
assert.ok(main.includes('updateManager.installLatestUpdate()')&&main.includes('startupHandler.removeCallbacksAndMessages(null)'),'native recovery can update without hosted JS and cancels timers on destroy');
assert.ok(read('karaoke.html').includes('xstage-native-startup-recovery'),'older APKs have independent hosted startup recovery');
const ux = read('xstage-ux.css');
const restored=ux.slice(ux.lastIndexOf('/* Build 1231: restore the dedicated APK display-only stage'));
assert.ok(restored.includes('top:clamp(16px,2.2vh,26px)!important')&&restored.includes('left:clamp(18px,2vw,30px)!important'),'APK brand stays top-left');
assert.ok(restored.includes('.stage.tv-display-only')&&restored.includes('.stage-search-slot')&&restored.includes('.transport-main'),'APK hides web chrome');
assert.ok(restored.includes('#remote-pair-panel:not([hidden])')&&restored.includes('#stage-clock'),'TV shows permanent QR and clock');
assert.ok(restored.includes('.stage.tv-display-only.playing .stage-hero')&&restored.includes('transform:none!important'),'TV logo stays fixed during playback');
assert.ok(restored.includes('#stage-viz-left')&&restored.includes('#stage-viz-right')&&restored.includes('grid-row:2!important'),'both native meters remain in compact brand area');
assert.ok(restored.includes('.stage.tv-display-only #lyrics{z-index:110!important;pointer-events:none!important}'),'TV lyrics remain above visuals');
assert.ok(restored.includes('.transport-song-info')&&restored.includes('grid-template-areas:"title key" "artist key" "timeline timeline"'),'TV song strip retains title artist key and progress');
assert.ok(app.includes("document.body.classList.add('xstage-native-tv')"));
const nativeMeter=read('native-audio-meter.js');
{
  const detect=segment(app,'function isNativeAndroidTvMode(){','function setupNativeAndroidTvUi(){');
  const mode=new Function('androidTvNativeBridgeReady','window','location',detect+'return isNativeAndroidTvMode();');
  assert.equal(mode(()=>true,{XStageAndroid:{isAndroidTvApp:()=>false}},{search:'?source=android-tablet'}),true,'legacy APK uses TV display');
  assert.equal(mode(()=>true,{XStageAndroid:{isMobileEdition:()=>true}},{search:'?source=android-tv'}),false,'Mobile edition overrides device/source hints');
  assert.equal(mode(()=>true,{XStageAndroid:{isMobileEdition:()=>false}},{search:'?source=android-tablet'}),true,'TV edition overrides device/source hints');
  assert.equal(mode(()=>true,{XStageAndroid:{isAndroidTvApp:()=>true}},{search:'?source=android-tv'}),true);
  assert.equal(mode(()=>false,{}, {search:''}),false,'normal web is unchanged');
}
{
  const source=segment(app,'function activateNativeCatalog(','function nativeCatalogQuery(');
  let activated=0;
  const state={catalogCache:new Map()};
  const ui={songTotal:{}};
  const activate=new Function('window','state','ui','playable','num','setSearchAvailability',source+'return activateNativeCatalog;')(
    {XStageAndroid:{catalogActivate:()=>{activated++;return true;}}},state,ui,x=>x.valid,String,()=>{});
  const p={generation:'g'};
  assert.throws(()=>activate({count:0,capability:'a'},p,'sub','root','db'),/SQLite/);
  assert.throws(()=>activate({count:1,capability:'a',sample:{valid:false}},p,'sub','root','db'),/SQLite/);
  assert.equal(activated,0);
  activate({count:100,capability:'a',revision:'r',sample:{valid:true}},p,'sub','root','db');
  assert.equal(activated,1);assert.equal(state.nativeCatalog.count,100);
  assert.equal(state.songs.length,0,'native catalog is not materialized into JS RAM');
}
assert.ok(nativeMeter.includes("document.getElementById('stage-viz-right')")&&
  nativeMeter.includes('view.mirror?LEVELS-1-index:index'),
  'TV must paint both visual meters from live media-capture FFT levels');

 // Execute first-login catalog progress and post-account error recovery.
{
  const ids=new Map();
  const el=id=>{if(!ids.has(id))ids.set(id,{hidden:false,textContent:''});return ids.get(id);};
  const ui={catalogLoadingTitle:{},catalogLoadingDetail:{},catalogProgress:{},catalogProgressValue:{},catalogLoading:{}};
  let pending=true;
  const render=new Function('ui','$','document',
    segment(app,'function showCatalogLoading(','function hideCatalogLoading(')+'\nreturn showCatalogLoading;')(
      ui,el,{documentElement:{classList:{contains:()=>pending}}});
  render('ดาวน์โหลดฐานเพลง','10 / 20',50);
  assert.equal(el('android-tv-auth-status').textContent,'ดาวน์โหลดฐานเพลง · 10 / 20 · 50%');
  pending=false;render('background','refresh',99);
  assert.equal(el('android-tv-auth-status').textContent,'ดาวน์โหลดฐานเพลง · 10 / 20 · 50%');
}
{
  const source=segment(app,'window.XStageReceiveAndroidToken=async','window.XStageRetryNativeCatalog=');
  const make=new Function('state','ui','$','window','openDrive','document',`
    let androidTvLoginCancelled=false,androidTvLoginInProgress=false,androidTvRefreshingSession=false,
        androidTvVerifiedConnectionSub='',androidTvCatalogRetryPending=false,androidTvQrRenderSequence=0;
    const clearAndroidTvLoginWatchdog=()=>{},androidTvAuthPanel=()=>$('android-tv-auth-panel'),
      setStatus=()=>{},savePendingAuth=()=>{},clearPendingAuth=()=>{},
      hideAndroidTvAuthPanel=()=>{$('android-tv-auth-panel').hidden=true;},
      hideCatalogLoading=()=>{},setSearchAvailability=()=>{},showNativeCatalogSetup=message=>{$('native-catalog-setup-status').textContent=message;},
      setAndroidTvStageAccess=()=>{},clearActiveAuth=()=>{throw Error('must not clear verified account');},
      resetPrivate=()=>{throw Error('must not reset verified account');};
    ${source}
    return {receive:window.XStageReceiveAndroidToken,pending:()=>androidTvCatalogRetryPending,busy:()=>androidTvLoginInProgress};
  `);
  for(const status of [503,401,404]){
    const ids=new Map(),el=id=>{if(!ids.has(id))ids.set(id,{});return ids.get(id);};
    const state={authId:0,token:'',accountSub:'',libraryRootId:'',tokenExpiresAt:0};
    const ui={login:{},gateLogin:{},songTotal:{},resultCount:{},libraryState:{}};
    const win={XStageAndroidAuthError:()=>{throw Error('catalog error must not become login error');}};
    let attempt=0;
    const f=make(state,ui,el,win,async(token)=>{
      state.token=token;state.accountSub='verified';state.nativeVerifiedAccountSub='verified';state.tokenExpiresAt=Date.now()+600000;
      if(++attempt===1)throw Object.assign(Error('Drive listing unavailable'),{driveStatus:status,needsDriveConsent:status===404});
    },{documentElement:{classList:{contains:()=>false}}});
    await f.receive('access-token');
    assert.equal(state.accountSub,'verified');assert.equal(f.pending(),true);assert.equal(f.busy(),false);
    assert.equal(el('android-tv-auth-panel').hidden,true);
    assert.equal(state.nativeCatalogSetupRequired,true);
    assert.match(el('native-catalog-setup-status').textContent,/Drive listing unavailable/);
    if(status===401)assert.equal(state.tokenExpiresAt,0);
    if(status===404){
      assert.equal(el('android-tv-auth-panel').hidden,true,'missing catalog must not generate a second QR');
      assert.ok(state.androidTvConsentRetryUntil>Date.now());
    }
    await f.receive('access-token');
    assert.equal(f.pending(),false);assert.equal(f.busy(),false);
    assert.equal(el('android-tv-auth-panel').hidden,true);
    assert.equal(state.androidTvConsentRetryAt,0);
    assert.equal(state.nativeCatalogSetupRequired,false);
  }
}
console.log('PASS: native login shows SQLite progress, retains verified account on catalog/listing failure and retries');

 // Exercise the actual QR countdown with a fake clock and DOM.
{
  const nodes=new Map(), el=id=>{if(!nodes.has(id))nodes.set(id,{});return nodes.get(id);};
  let now=100000, tick=null;
  const code=segment(app,'let androidTvAuthClock=0;','function clearAndroidTvLoginWatchdog(){');
  const clock=new Function('$','Date','setInterval','clearInterval','window',`
    let androidTvQrRenderSequence=0;
    ${code}
    return {start:startAndroidTvAuthClock,stop:stopAndroidTvAuthClock};
  `)(el,{now:()=>now},fn=>{tick=fn;return 1;},()=>{tick=null;},{});
  clock.start(3);
  assert.match(el('android-tv-auth-clock').textContent,/0:03/);
  now+=2000;tick();
  assert.match(el('android-tv-auth-clock').textContent,/0:02.*0:01/);
  now+=1000;tick();
  assert.equal(el('android-tv-auth-code').textContent,'หมดอายุ');
  assert.equal(el('android-tv-auth-qr').hidden,true);
  assert.equal(el('android-tv-auth-retry').hidden,false);
  assert.equal(tick,null);
  clock.start(120);clock.stop();
  assert.equal(el('android-tv-auth-clock').hidden,true);
  assert.equal(tick,null);
}
assert.match(auth,/SystemClock\.elapsedRealtime\(\)/,'monotonic device-code expiration');
assert.match(auth,/if \("expired_token"\.equals\(code\)\) \{ renewExpiredCode\(run\); return; \}/);
assert.match(auth,/catch \(IOException transientError\)/,'network recovery keeps device authorization alive');
assert.match(auth,/interval \+= 5L/,'honor Google slow_down');
assert.match(auth,/synchronized \(this\) \{ if \(!isCurrent\(run\)\) return; if \(!refreshToken\.isEmpty\(\)\) tokenStore\.write\(refreshToken\); \}/,'cancelled worker cannot store credentials');
console.log('PASS: QR countdown, expiry, cleanup and native recovery contracts');

// Redirect OAuth is capability/health gated and never sends Google tokens in QR.
{
 const callback=read('tv-oauth-callback.html'),backend=read('supabase/functions/xstage-tv-oauth/index.ts');
 assert.ok(callback.includes("query.get('state')!==record.state"));
 assert.ok(callback.includes("history.replaceState(null,'',location.pathname)"));
 assert.ok(remote.includes("code_challenge_method:'S256'"));
 assert.ok(host.includes("msg.claim!==entry.loginClaim")&&host.includes("state.nativeVerifiedAccountSub===state.accountSub"));
 assert.ok(auth.includes("exchangeWebCode")&&auth.includes("tokenStore.write(session)"));
 assert.ok(backend.includes("AES-GCM")&&backend.includes("code_verifier:verifier"));
 assert.ok(app.includes("info.clientId!==window.XSTAGE_CONFIG?.googleClientId"));
 assert.ok(read('remote.html').includes('content="strict-origin-when-cross-origin"'));
 const check=segment(host,'function redirectAccountReady(){','function promoteRedirectOwner(');
 const factory=new Function('state',check+'return redirectAccountReady;');
 const valid={token:'mock',accountSub:'verified',nativeVerifiedAccountSub:'verified',tokenExpiresAt:Date.now()+60000};
 assert.equal(factory(valid)(),true);assert.equal(factory({...valid,nativeVerifiedAccountSub:'different'})(),false);
 assert.equal(factory({...valid,tokenExpiresAt:0})(),false);
}
// First-login QR fallback must use the original mobile setup page; never transmit a user code in its URL.
{
  const source=segment(app,'window.XStageAndroidDeviceCode=','window.XStageAndroidAuthStatus=');
  const nodes=new Map(), el=id=>{if(!nodes.has(id))nodes.set(id,{});return nodes.get(id);};
  let url='';const win={};
  new Function('window','$','androidTvAuthPanel','androidTvLoginCancelled','clearAndroidTvLoginWatchdog','startAndroidTvAuthClock','renderAndroidTvLoginQr',source)(win,el,()=>el('panel'),false,()=>{},()=>{},value=>{url=value;});
  win.XStageAndroidDeviceCode({user_code:'TEST-CODE',verification_url:'https://www.google.com/device'});
  assert.equal(url,'https://webbase-x.github.io/xstage/tv-drive-consent.html#setup');
  assert.equal(el('android-tv-auth-code').textContent,'TEST-CODE');
  assert.ok(!url.includes('TEST-CODE'));
  const page=read('tv-drive-consent.html');
  assert.ok(page.includes('href="https://www.google.com/device" target="_blank" rel="noopener noreferrer"'));
  assert.ok(page.includes("location.hash!=='#setup'"));
}

// Bounded background catalog retries must not produce another login or overlap.
{
  const now=Date.now(),state={token:'mock',accountSub:'verified',tokenExpiresAt:now+600000,
    androidTvConsentRetryAt:now-1,androidTvConsentRetryUntil:now+10000};
  let calls=0;
  const guard=new Function('state','window','androidTvNativeBridgeReady','androidTvBootAuthStarted',
    'androidTvLoginCancelled','androidTvLoginInProgress','androidTvRefreshingSession',
    'androidTvVerifiedConnectionSub','androidTvCatalogRetryPending',guardSrc+'return guardAndroidTvSession;')(
      state,{XStageReceiveAndroidToken:()=>{calls++;}},()=>true,true,false,false,false,'',true);
  guard();guard();assert.equal(calls,1);
  state.androidTvConsentRetryAt=now-1;state.androidTvConsentRetryUntil=now-1;
  guard();assert.equal(calls,1,'no background retry after the deadline');
}

// A fresh native APK must reject stale hosted authentication code before requesting a token.
{
  const code=segment(app,'function bootAndroidTvAuthentication(){','// Re-check the native Drive session');
  for(const accepted of [false,true]){
    let calls=0,handshakes=0;
    const win={XSTAGE_RELEASE:{build:1236},XStageAndroid:{acceptHostedAuthContract:(build,contract)=>{handshakes++;assert.equal(build,1236);assert.equal(contract,'single-scan-drive-v1');return accepted;}}};
    const boot=new Function('window','state','androidTvNativeBridgeReady','androidTvHasStoredGoogleSession','startAndroidTvDeviceLogin','let androidTvBootAuthStarted=false;\n'+code+'\nreturn bootAndroidTvAuthentication;')(win,{token:''},()=>true,()=>false,()=>{calls++;});
    boot();assert.equal(handshakes,1);assert.equal(calls,accepted?1:0);
  }
  assert.ok(main.includes('settings.setCacheMode(WebSettings.LOAD_NO_CACHE)'));
  assert.ok(main.includes('"&startup_nonce=" + System.currentTimeMillis()'));
  assert.ok(main.includes('hostedBuild >= BuildConfig.VERSION_CODE'));
  assert.ok(main.includes('hostedAuthContractReady = false;'));
  assert.ok(main.includes('if (!hostedAuthContractReady)'));
}

{
  const source=segment(app,'function openNativeAuthenticatedStage(sub){','function showNativeCatalogSetup(');
  const state={token:'mock',accountSub:'verified'};const calls=[];
  const open=new Function('state','androidTvNativeBridgeReady','setAndroidTvStageAccess','hideAndroidTvAuthPanel',source+'return openNativeAuthenticatedStage;')(state,()=>true,(...args)=>calls.push(args),()=>calls.push('hide'));
  assert.equal(open('different'),false);assert.equal(calls.length,0);
  assert.equal(open('verified'),true);assert.deepEqual(calls,[[true],'hide']);assert.equal(state.nativeVerifiedAccountSub,'verified');
}

// TV login and owner remote setup are separate; no catalog modal on authenticated stage.
{
 const source=segment(app,'function showNativeCatalogSetup(','function notifyAndroidTvLoginReady(');
 const notice={},detail={};
 const show=new Function('$','isNativeAndroidTvMode',source+'\nreturn showNativeCatalogSetup;')(id=>id==='native-catalog-setup'?notice:detail,()=>true);
 show('missing SQLite');assert.equal(notice.hidden,true);assert.equal(detail.textContent,'missing SQLite');
 const page=read('tv-drive-consent.html');assert.ok(page.includes("$('file-consent').hidden=loginOnly"));
 assert.ok(host.includes("if(nativeTvMode&&open&&(!state.token||!state.accountSub))return;"));
 assert.ok(host.includes("if(action==='select-library')"));
 assert.ok(read('remote.html').includes('id="owner-select-library"'));
}


// Inline mobile Drive grant stays in the paired remote; file ID is only a
// hint. The TV must independently verify the canonical file and parents.
{
 const source=segment(remote,'  // Keep Drive setup inside this paired remote.','  let ownerFontSignature=');
 const calls=[],nodes=new Map(),el=id=>{if(!nodes.has(id))nodes.set(id,{addEventListener(){},replaceChildren(){},append(){}});return nodes.get(id);};
 let timerId=0;const timers=new Map();
 const create=new Function('$','admin','send','setTimeout','clearTimeout',
  "let role='owner',approved=true,conn={open:true};\n"+source+"\nreturn {openCatalogGrant,openDirectCatalog,showCatalogChoices};");
 const flow=create(el,(...v)=>calls.push(v),()=>{},fn=>{timers.set(++timerId,fn);return timerId;},id=>timers.delete(id));
 flow.openCatalogGrant();assert.equal(calls[0][0],'browse-catalog');
 const req=calls[0][1].request;
 flow.showCatalogChoices({ok:false,data:{request:req+1},message:'stale'});assert.equal(el('owner-grant-db').disabled,true);
 flow.showCatalogChoices({ok:false,data:{request:req},message:'denied'});assert.equal(el('owner-grant-db').disabled,false);
 flow.openCatalogGrant();for(const fn of [...timers.values()])fn();assert.equal(el('owner-grant-db').disabled,false);
 el('owner-db-file-id').value='https://drive.google.com/file/d/file123/view';flow.openDirectCatalog();assert.deepEqual(calls.at(-1),['retry-catalog','file123']);const count=calls.length;
 el('owner-db-file-id').value='https://example.com/file/d/file123';flow.openDirectCatalog();assert.equal(calls.length,count);
 assert.ok(!remote.includes('PickerBuilder')&&!remote.includes('setDeveloperKey'));
 const browse=segment(app,'window.XStageBrowseNativeCatalog=','// Owner-only transport');
 const stateBrowse={token:'tv',accountSub:'owner',nativeVerifiedAccountSub:'owner',tokenExpiresAt:Date.now()+100000,authId:1,libraryRootId:'root123'};
 const db={id:'folder123',name:'DB',mimeType:'application/vnd.google-apps.folder'},file={id:'file123',name:'songs.sqlite3',size:'100',parents:['folder123']};
 const runBrowse=(files,folders=[db])=>new Function('window','state','androidTvNativeBridgeReady','readPreferredLibraryRoot','isRetiredDriveRoot','selectedDriveRootById','driveList',browse+'return window.XStageBrowseNativeCatalog;')({},stateBrowse,()=>true,()=>'',()=>false,async()=>({id:'root123'}),async q=>q.includes("name='DB'")?folders:files)('owner');
 assert.deepEqual((await runBrowse([file])).items,[{id:'file123',name:'songs.sqlite3',size:'100'}]);
 assert.deepEqual((await runBrowse([{...file,parents:['wrong']}])).items,[]);
 await assert.rejects(runBrowse([file,file]),/ซ้ำ/);
 await assert.rejects(runBrowse([file],[db,db]),/ซ้ำ/);
 assert.ok(host.includes('window.XStageBrowseNativeCatalog(account)'));
 assert.ok(remote.includes('https://www.googleapis.com/auth/drive.readonly'));
 const native=segment(app,'    const grant=state.nativeCatalogGrant;','    if(authId!==state.authId)return;');
 // Use the production declaration, not a mutable parameter that conceals a const reassignment.
 const dbDeclaration=app.match(/^    (?:let|const) dbId=dbDirs\[0\]\?\.id\|\|'';$/m)?.[0];
 assert.ok(dbDeclaration,'production DB declaration is required');
 const verify=new Function('state','account','root','initialDbId','canonical','nativeCatalogBridgeAvailable','googleFetch','requestHeaders','driveError','token',
   'return (async()=>{\nconst dbDirs=initialDbId?[{id:initialDbId}]:[];\n'+dbDeclaration+'\n'+native+'\nreturn {canonical,dbId};})()');
 const state={nativeCatalogGrant:{id:'file123',sub:'owner',root:'root123',db:'folder123'}};
 const valid={id:'file123',name:'songs.sqlite3',parents:['folder123'],size:'100'};
 const args=[state,{sub:'owner'},{id:'root123'},'folder123',[],()=>true];
 const run=(file,ok=true)=>verify(...args,async()=>({ok,status:404,json:async()=>file}),()=>({}),()=>Error('TV HTTP 404'),'tv-token');
 assert.deepEqual(await run(valid),{canonical:[valid],dbId:'folder123'});await assert.rejects(run({...valid,parents:['wrongfolder']}));await assert.rejects(run(valid,false),/TV HTTP 404/);
 const missingFolderState={nativeCatalogGrant:{id:'file123',sub:'owner',root:'root123',db:''}};
 const folder={id:'folder123',name:'DB',mimeType:'application/vnd.google-apps.folder',parents:['root123']};
 const runMissing=folderMeta=>verify(missingFolderState,{sub:'owner'},{id:'root123'},'',[],()=>true,async url=>({ok:true,json:async()=>url.includes('/folder123?')?folderMeta:valid}),()=>({}),()=>Error('TV HTTP 404'),'tv-token');
 assert.deepEqual(await runMissing(folder),{canonical:[valid],dbId:'folder123'});await assert.rejects(runMissing({...folder,parents:['wrongroot']}));
 assert.ok(read('remote.html').includes('id="owner-db-direct"'));
 assert.ok(read('remote.html').includes('id="owner-grant-db"'));
 assert.ok(host.includes('window.XStageRetryNativeCatalog?.(fileId)'));
}
console.log('PASS: owner REST catalog browser, exact file ID, TV permission and parent validation');


// Build 1242: new native APK never downgrades when health/pairing fails;
// each explicit retry starts a new Web OAuth pairing, not a device grant.
{
  const source=segment(app,'let androidTvRedirectAttempt=0;','function bootAndroidTvAuthentication(){');
  const url='https://webbase-x.github.io/xstage/tv-oauth-callback.html';
  const events=[],nodes=new Map(),timers=new Map();
  let info={ready:false},pairUrl='',nextTimer=0;
  const win={XSTAGE_CONFIG:{googleClientId:'test'},XStageAndroid:{
    exchangeWebOAuthCode(){},requestGoogleLogin(){events.push('legacy');}
  },XStageRemoteQr:{cancelRedirectLogin(){},prepareRedirectLogin(cb){events.push('pair');cb(pairUrl);}},
    XStageAndroidAuthError(message){events.push('error:'+message);}};
  const el=id=>{if(!nodes.has(id))nodes.set(id,{});return nodes.get(id);};
  const make=new Function('window','state','ui','$','androidTvNativeBridgeReady','showAndroidTvAuthPanel','setStatus','fetch','AbortController','setTimeout','clearTimeout','startAndroidTvAuthClock','renderAndroidTvLoginQr','armAndroidTvLoginWatchdog',
    'let androidTvLoginCancelled=false,androidTvLoginInProgress=false;\n'+source+'\nreturn startAndroidTvDeviceLogin;');
  const start=make(win,{token:''},{login:{},gateLogin:{}},el,()=>true,()=>{},()=>{},
    async()=>({ok:true,json:async()=>info}),AbortController,
    cb=>{const n=++nextTimer;timers.set(n,cb);return n;},n=>timers.delete(n),()=>{},v=>events.push(v),()=>{});
  const flush=()=>new Promise(resolve=>setImmediate(resolve));
  start();await flush();
  assert.ok(events.some(e=>e.startsWith('error:')));assert.ok(!events.includes('legacy'));
  info={ready:true,clientId:'test',redirectUri:url};
  start();await flush();
  assert.ok(events.includes('pair'));assert.ok(!events.includes('legacy'));
  pairUrl='https://webbase-x.github.io/xstage/remote.html#setup=web';
  start();await flush();
  assert.ok(events.includes(pairUrl));assert.ok(!events.includes('legacy'));
  assert.equal(el('android-tv-auth-retry').textContent,'สร้าง QR ใหม่');
  assert.ok(auth.includes('return refreshToken != null && refreshToken.startsWith(WEB_PREFIX);'),
    'only encrypted full-read Web OAuth sessions may be restored by current Android builds');
  assert.ok(auth.includes('if (!refreshToken.startsWith(WEB_PREFIX))'));
}
console.log('PASS: modern APK retries single-scan OAuth without limited device-token fallback');

// Execute the production D-pad scope and activation against a live-song update toast.
{
 const doc={activeElement:null,body:{classList:{contains:k=>k==='xstage-native-tv'}},getElementById:id=>id==='android-tv-update-panel'?panel:id==='xstage-tv-quick-menu'?menu:null,querySelectorAll:()=>[]};
 let installs=0,dismissals=0,menus=0;
 const button=(id,x,click)=>({id,hidden:false,disabled:false,focus(){doc.activeElement=this;},click, getBoundingClientRect:()=>({width:100,height:36,left:x,top:0}),matches:()=>false});
 const now=button('android-tv-update-now',0,()=>installs++),later=button('android-tv-update-later',120,()=>dismissals++);
 const panel={id:'android-tv-update-panel',hidden:false,classList:{contains:k=>k==='during-playback'},getBoundingClientRect:()=>({width:240,height:80}),querySelectorAll:()=>[now,later].filter(b=>!b.disabled),querySelector:sel=>sel.includes('update-now')&&!now.disabled?now:sel.includes('update-later')&&!later.disabled?later:null};
 const menu={hidden:true,getBoundingClientRect:()=>({width:100,height:100})};
 const win={XStageTvOpenMenu:()=>{menus++;return true;}};
 const scope=segment(app,'function xstageTvVisible(element){','// Android TV shares the Karaoke Online engine');
 const actions=segment(app,'window.XStageTvMoveFocus=direction=>{',"document.addEventListener('keydown',event=>{");
 const api=new Function('document','window','getComputedStyle',scope+actions+'return {scope:xstageTvActiveScope,activate:window.XStageTvActivateFocused,move:window.XStageTvMoveFocus};')(doc,win,()=>({display:'block',visibility:'visible',opacity:'1',zIndex:'100'}));
 assert.equal(api.scope(),panel,'visible update toast must be reachable while singing');
 assert.equal(api.activate(),true);assert.equal(doc.activeElement,now);assert.equal(installs,0,'first OK must not install');
 assert.equal(api.activate(),true);assert.equal(installs,1,'second deliberate OK installs');
 api.move('right');assert.equal(doc.activeElement,later);api.activate();assert.equal(dismissals,1);
 menu.hidden=false;assert.equal(api.scope(),menu,'open menu keeps priority');menu.hidden=true;
 now.disabled=true;doc.activeElement=null;api.activate();assert.equal(doc.activeElement,later);assert.equal(installs,1);
 panel.hidden=true;assert.equal(api.scope(),doc);api.activate();assert.equal(menus,1);
 console.log('PASS: live update toast D-pad focus, explicit OK confirmation, Later, disabled and menu priority');
}
