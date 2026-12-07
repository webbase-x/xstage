import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
function between(start,end){
  const a=app.indexOf(start);
  const b=app.indexOf(end,a+start.length);
  assert.ok(a>=0&&b>a,'OAuth source anchor must exist: '+start);
  return app.slice(a,b);
}
// Exercise the real source functions, not a rewritten version of the logic.
const authSource=between('function googleAuthErrorMessage(error){','function resetPrivate(');
const returnSource=between('let oauthReturnRecoveryTimer=0;','setTimeout(bootAndroidTvAuthentication,0);');
const updateSource=between('function autoApplyWebUpdate(remote){','async function checkAppVersion(){');
assert.doesNotMatch(returnSource,/state\.authId\+\+/,'refocus may not invalidate a pending OAuth callback');
assert.doesNotMatch(returnSource,/ยังไม่ได้ส่งสิทธิ์กลับมา/,'focus alone must not report Google authorization failure');
assert.match(authSource,/flow\.phase='verifying'/,'Google token callback must be protected during Drive verification');

function simulator(){
  let now=1_000_000,nextTimer=0,driveCalls=0,recoverCalls=0,reloadCalls=0;
  const timers=new Map(),events=new Map(),statuses=[],clients=[],store=new Map();
  let pending=null,openDriveOverride=null;
  const state={authId:0,authRecovering:false,token:'',accountSub:'',tokenExpiresAt:0};
  const ui={login:{disabled:false},gateLogin:{disabled:false},gate:{hidden:false}};
  const on=(name,fn)=>{const arr=events.get(name)||[];arr.push(fn);events.set(name,arr);};
  const browser={
    navigator:{onLine:true},
    cfg:{googleClientId:'unit-test.apps.googleusercontent.com'},
    ui,state,
    AUTH_EXPIRY_MARGIN_MS:90_000,
    Date:class extends Date {static now(){return now;}},
    console,
    setTimeout(fn,delay){const id=++nextTimer;timers.set(id,{at:now+Number(delay||0),fn});return id;},
    clearTimeout(id){timers.delete(id);},
    window:{addEventListener:on},
    document:{hidden:false,addEventListener:on},
    google:{accounts:{oauth2:{initTokenClient(config){
      clients.push({config,requested:0});
      const current=clients.at(-1);
      return {requestAccessToken(){current.requested++;}};
    }}}},
    rememberedGoogleAccount:()=>null,
    rememberedFullDriveRead:()=>false,
    smartShareReadInvitation:()=>null,
    smartShareSessionStore:()=>null,
    location:{href:'https://webbase-x.github.io/xstage/karaoke.html'},
    DRIVE_READ_SCOPE:'https://www.googleapis.com/auth/drive.readonly',
    DRIVE_FILE_SCOPE:'https://www.googleapis.com/auth/drive.file',
    grantedDriveReadAndWrite:()=>false,
    popupPreflightForTv:()=>true,
    androidTvNativeBridgeReady:()=>false,
    isLikelyAndroidTvBrowser:()=>false,
    playbackBusyForUpdate:()=>false,
    setStatus:(message,kind)=>statuses.push({message,kind}),
    savePendingAuth(token,expiresAt){pending={token,expiresAt};},
    readPendingAuth:()=>pending,
    clearPendingAuth(){pending=null;},
    clearActiveAuth(){},
    resetPrivate(){state.token='';},
    hideCatalogLoading(){},
    recoverPendingGoogleAuth:async()=>{recoverCalls++;return false;},
    openDrive:async(token,id,expiresAt)=>{
      driveCalls++;
      if(openDriveOverride)return openDriveOverride(token,id,expiresAt);
      if(id===state.authId){state.token=token;state.accountSub='test-sub';state.tokenExpiresAt=expiresAt;}
    },
    sessionStorage:{
      getItem:key=>store.get(key)??null,
      setItem:(key,val)=>store.set(key,val),
      removeItem:key=>store.delete(key)
    },
    performAppUpdateReload:async()=>{reloadCalls++;},
    showTvPopupHelp(){},
  };
  vm.createContext(browser);
  vm.runInContext(`let webGoogleAuthFlow=null;let webUpdateReloading=false;
    const WEB_AUTO_UPDATE_GUARD='xstage-web-auto-update-target-v1';
    ${updateSource}
    ${authSource}
    ${returnSource}
    globalThis.oauthTest={login,scheduleOAuthReturnRecovery,autoApplyWebUpdate,
       phase:()=>webGoogleAuthFlow?.phase||null};`,browser,{filename:'app-oauth-functions.js'});
  function advance(ms){
    now+=ms;
    let limit=500;
    while(limit-->0){
      const due=[...timers].filter(([,timer])=>timer.at<=now).sort((a,b)=>a[1].at-b[1].at);
      if(!due.length)return;
      const [id,timer]=due[0];timers.delete(id);timer.fn();
    }
    throw Error('Fake timer event loop did not settle');
  }
  return {api:browser.oauthTest,state,ui,clients,statuses,
    fire:(name)=>{for(const fn of events.get(name)||[])fn();},
    advance,now:()=>now,
    setOpenDrive:fn=>{openDriveOverride=fn;},
    setPending:token=>{pending={token,expiresAt:now+3600_000};},
    get driveCalls(){return driveCalls;},
    get recoverCalls(){return recoverCalls;},
    get reloadCalls(){return reloadCalls;}
  };
}
const token=n=>'google-access-token-'+String(n).repeat(48);
async function testLateSuccess(){
  const x=simulator();
  x.api.login();
  assert.equal(x.clients.length,1);
  const originalId=x.state.authId;
  x.fire('focus');
  x.advance(2500);
  assert.equal(x.state.authId,originalId,'Safari refocus must preserve the auth request');
  assert.equal(x.api.phase(),'waiting');
  assert.equal(x.ui.login.disabled,true,'keep original request active while Google is pending');
  assert.equal(x.api.autoApplyWebUpdate({build:1101,version:'1.0.101'}),false,
    'scheduled web reload must not interrupt a Google popup');
  x.advance(10500);
  assert.equal(x.ui.login.disabled,false,'after a delay offer manual retry without discarding first callback');
  await x.clients[0].config.callback({access_token:token(1),expires_in:3600});
  assert.equal(x.state.token,token(1));
  assert.equal(x.driveCalls,1);
  assert.equal(x.api.phase(),null);
  assert.equal(x.ui.login.disabled,false);
  assert.equal(x.statuses.some(x=>x.message.includes('ยังไม่ได้ส่งสิทธิ์กลับมา')),false);
  assert.equal(x.api.autoApplyWebUpdate({build:1101,version:'1.0.101'}),true,
    'automatic update can continue after authorization finishes');
  assert.equal(x.reloadCalls,1);
}
async function testSlowDriveAndDuplicatePopupError(){
  const x=simulator();
  let resolveDrive;
  x.setOpenDrive((accessToken,id,expiresAt)=>new Promise(resolve=>{
    resolveDrive=()=>{x.state.token=accessToken;x.state.accountSub='sub';x.state.tokenExpiresAt=expiresAt;resolve();};
  }));
  x.api.login();
  const originalId=x.state.authId;
  const work=x.clients[0].config.callback({access_token:token(2),expires_in:3600});
  assert.equal(x.api.phase(),'verifying');
  x.fire('pageshow');
  x.advance(2500);
  assert.equal(x.state.authId,originalId);
  assert.equal(x.driveCalls,1,'do not launch a second Drive verification while callback is in progress');
  x.clients[0].config.error_callback({type:'popup_closed'});
  assert.equal(x.api.phase(),'verifying','a late popup-closed event must not cancel a received token');
  resolveDrive();await work;
  assert.equal(x.state.token,token(2));
  assert.equal(x.api.phase(),null);
}
async function testExplicitRetryAndTimeout(){
  const x=simulator();
  x.api.login();
  const stale=x.clients[0].config;
  x.advance(12000);
  assert.equal(x.ui.login.disabled,false);
  x.api.login();
  assert.equal(x.clients.length,2);
  await stale.callback({access_token:token(3),expires_in:3600});
  assert.equal(x.driveCalls,0,'an older callback must not supersede user-requested retry');
  await x.clients[1].config.callback({access_token:token(4),expires_in:3600});
  assert.equal(x.state.token,token(4));
  const timeout=simulator();timeout.api.login();
  const id=timeout.state.authId;
  timeout.advance(90_000);
  assert.equal(timeout.state.authId,id+1,'only the full timeout may invalidate an unanswered flow');
  assert.equal(timeout.ui.login.disabled,false);
  await timeout.clients[0].config.callback({access_token:token(5),expires_in:3600});
  assert.equal(timeout.driveCalls,0,'expired request cannot start a stale Drive authorization');
}
async function testPendingOnRefocusAndPopupClosed(){
  const x=simulator();
  x.setPending(token(6));
  x.fire('focus');x.advance(2500);
  await Promise.resolve();
  assert.equal(x.recoverCalls,1,'recover a stored Google token when no OAuth popup is in progress');
  const y=simulator();
  y.api.login();
  y.clients[0].config.error_callback({type:'popup_closed'});
  assert.equal(y.ui.login.disabled,false,'real GIS popup cancellation must restore controls');
  assert.equal(y.api.phase(),null);
}
await testLateSuccess();
await testSlowDriveAndDuplicatePopupError();
await testExplicitRetryAndTimeout();
await testPendingOnRefocusAndPopupClosed();
console.log('PASS: Safari OAuth refocus, slow callback, delayed Drive verification, retry, timeout, popup error and update guard');


async function testUserInfoFallback(){
  const source=between('async function googleAccountResponse(', 'function driveError(');
  const endpoints=['https://openidconnect.googleapis.com/v1/userinfo','https://www.googleapis.com/oauth2/v3/userinfo'];
  const calls=[];
  let replies=[];
  const context=vm.createContext({DOMException,requestHeaders:token=>({Authorization:'Bearer '+token}),
    googleFetch:async(url,opts,label,retries)=>{
      calls.push(url);assert.equal(opts.headers.Authorization,'Bearer fake');assert.equal(opts.cache,'no-store');assert.equal(retries,0);
      const reply=replies.shift();if(reply instanceof Error)throw reply;return reply;
    }});
  const request=vm.runInContext(source+'\ngoogleAccountResponse',context);
  for(const first of [new Error('timeout'),{status:503},{status:429}]){
    calls.length=0;replies=[first,{status:200,ok:true}];
    assert.equal((await request('fake')).status,200);assert.deepEqual(calls,endpoints);
  }
  for(const status of [200,401,403]){
    calls.length=0;replies=[{status}];assert.equal((await request('fake')).status,status);assert.deepEqual(calls,[endpoints[0]]);
  }
  calls.length=0;replies=[new Error('timeout'),new Error('timeout fallback')];
  await assert.rejects(request('fake'),/timeout fallback/);assert.deepEqual(calls,endpoints);
  const controller=new AbortController();controller.abort();calls.length=0;
  await assert.rejects(request('fake',controller.signal),{name:'AbortError'});assert.equal(calls.length,0);
}
await testUserInfoFallback();
console.log('PASS: Google UserInfo alternate endpoint, transient retry, authoritative denial and abort');


// Run the exact TV OAuth callback script with synthetic, non-secret values.
{
  const callback=fs.readFileSync(new URL('../tv-oauth-callback.html',import.meta.url),'utf8').split('<script>')[1].split('</script>')[0];
  const at=1000000;
  const valid={p:'tv-test',k:'a'.repeat(48),state:'b'.repeat(64),verifier:'c'.repeat(64),claim:'d'.repeat(64),at};
  const good='?code=test-authorization-code&state='+valid.state;
  function run(record,search=good,blocked=false){
    let stored=record===null?null:JSON.stringify(record),destination='',cleaned=false;
    const status={textContent:''};
    const env={URLSearchParams,Date:{now:()=>at},
      sessionStorage:{getItem(){if(blocked)throw Error('blocked');return stored;},setItem(k,v){stored=v;},removeItem(){if(blocked)throw Error('blocked');stored=null;}},
      document:{getElementById:()=>status},
      history:{replaceState(a,b,path){assert.equal(path,'/xstage/tv-oauth-callback.html');cleaned=true;}},
      location:{search,pathname:'/xstage/tv-oauth-callback.html',replace(v){destination=v;}}};
    vm.runInNewContext(callback,env);
    assert.ok(cleaned,'Callback must scrub Google code from URL');
    return {stored,destination,message:status.textContent};
  }
  const success=run(valid);
  assert.ok(success.destination.startsWith('./remote.html#'));
  assert.ok(!success.destination.includes('test-authorization-code'));
  assert.equal(JSON.parse(success.stored).code,'test-authorization-code');
  assert.equal(JSON.parse(success.stored).state,undefined);
  for(const [result,reason] of [
    [run(null),'ไม่พบเซสชัน'],
    [run({...valid,at:at-300000}),'หมดเวลา'],
    [run({...valid,at:'invalid'}),'หมดเวลา'],
    [run({...valid,at:at+60001}),'หมดเวลา'],
    [run(valid,'?code=test-code&state=wrong'),'ไม่ตรงกัน'],
    [run({...valid,verifier:'invalid'}),'ไม่ตรงกัน'],
    [run(valid,'?error=access_denied'),'ไม่ได้รับอนุญาต'],
    [run(valid,'?state='+valid.state),'ไม่ได้ส่งรหัส'],
    [run(valid,good,true),'ไม่สามารถอ่านเซสชัน']
  ]){
    assert.ok(result.message.includes(reason),result.message);
    assert.equal(result.destination,'','Invalid callback must never reopen remote');
    assert.ok(!result.message.includes('test-code'));
  }
  assert.equal(run(valid,'?error=access_denied').stored,null);
  console.log('PASS: TV callback success, denial, expiry, missing storage, state and PKCE rejection');
}
