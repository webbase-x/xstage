import fs from 'node:fs';
import assert from 'node:assert/strict';
const read=name=>fs.readFileSync(new URL('../'+name,import.meta.url),'utf8');
const mobile=read('remote.js'),markup=read('remote.html'),host=read('stage-controls.js');

assert.ok(markup.includes('id="owner-logout-mobile"'),'mobile Owner logout must have a visible action');
assert.ok(markup.includes('กลับเป็น Guest'),'logout must clearly distinguish mobile Owner from TV Google logout');
assert.ok(markup.includes('data-admin="logout"'),'existing explicit TV Google logout must remain separate');
assert.ok(mobile.includes('const OWNER_PREF_KEY=')&&mobile.includes('const OWNER_PAIR_KEY='),
  'Owner intent and ephemeral stage pairing are remembered separately');
assert.ok(mobile.includes('if(!validPair(hostId,secret))')&&mobile.includes('rememberRead(GUEST_PAIR_KEY)'),
  'Guest and Owner can restore a remembered TV pairing without rescanning');
{
 const a=mobile.indexOf("if(data.type==='ready'){"),b=mobile.indexOf("if(data.type==='role'){",a);
 assert.ok(a>=0&&b>a);
 const ready=mobile.slice(a,b);
 assert.ok(ready.includes('rememberWrite(GUEST_PAIR_KEY,{hostId,secret})'));
 assert.ok(ready.includes('if(approved)return'));
 assert.ok(!ready.includes('restoreOwnerLogin()')&&!ready.includes('ownerLogin('),'ordinary QR connection must not launch OAuth');
 // Test real pairing restoration branch with a saved Guest and no Owner.
 const start=mobile.indexOf('  if(!validPair(hostId,secret)){'),end=mobile.indexOf('  let peer=',start);
 assert.ok(start>=0&&end>start);
 const pair={hostId:'tv1',secret:'a'.repeat(48)};
 const restore=new Function('hostId','secret','rememberedOwner','rememberRead','GUEST_PAIR_KEY','OWNER_PAIR_KEY','validPair','window','location',mobile.slice(start,end)+'return {hostId,secret};');
 const valid=(p,k)=>typeof p==='string'&&/^[a-z0-9_-]+$/i.test(p)&&/^[a-f0-9]{48}$/i.test(k||'');
 const run=(saved,p=null,k=null)=>restore(p,k,null,key=>key==='guest'?saved:null,'guest','owner',valid,{history:{replaceState(){}}},{pathname:'/remote.html',search:''});
 assert.deepEqual(run(pair),pair);
 assert.deepEqual(run(pair,'tv2','b'.repeat(48)),{hostId:'tv2',secret:'b'.repeat(48)});
 assert.deepEqual(run({hostId:'tv1',secret:'bad'}),{hostId:null,secret:null});
}
assert.ok(mobile.includes('client.requestAccessToken({prompt:automatic?'),
  'remembered Owner must attempt Google consent again, not grant itself privileges');
assert.ok(mobile.includes('rememberWrite(OWNER_PREF_KEY,{email:String(data.email||\'\')})'),
  'remember Owner only after receiving a TV-verified Owner role');
assert.ok(mobile.includes("send({type:'owner-signout'})")&&
  mobile.includes('clearRememberedOwner()'),
  'mobile logout removes saved state and instructs TV to revoke Owner');
assert.ok(mobile.includes('function discardOwnerToken()')&&
  mobile.includes("ownerAccessToken='';"),
  'mobile must not persist Google OAuth tokens');
assert.ok(!mobile.includes('localStorage.setItem(OWNER_PREF_KEY,ownerAccessToken)'),
  'Google OAuth tokens must never be saved in localStorage');

const first=host.indexOf('  async function verifyOwner(entry,accessToken){');
const last=host.indexOf('\n  function approveEntry(entry){',first);
assert.ok(first>=0&&last>first,'owner verifier must exist');
const impl=host.slice(first,last);
function harness({account='google-user-1',token='test',responseOk=true,remoteSub='google-user-1',emailVerified=true,pause=false}={}){
  const messages=[],stages=[],stageSession={};
  const entry={approved:true,conn:{open:true},role:'guest',ownerAuthGeneration:0};
  let resolveFetch;
  const fetch=()=>pause
    ? new Promise(resolve=>{resolveFetch=resolve;})
    : Promise.resolve({ok:responseOk,json:async()=>({sub:remoteSub,email:'owner@example.com',email_verified:emailVerified})});
  const verify=new Function('state','ui','send','snapshot','status','fetch','session','issueOwnerResume',
    impl+'\nreturn verifyOwner;')(
      {accountSub:account},{account:{textContent:'owner@example.com'}},
      (conn,message)=>messages.push(message),()=>({type:'status',role:entry.role}),
      text=>stages.push(text),fetch,stageSession,()=> 'a'.repeat(96));
  return {verify:()=>verify(entry,token),entry,messages,stages,
    signOut:()=>{entry.ownerAuthGeneration++;entry.role='guest';},
    resolve:()=>resolveFetch?.({ok:true,json:async()=>({sub:remoteSub,email:'owner@example.com',email_verified:emailVerified})})};
}
{
  const x=harness();
  await x.verify();
  assert.equal(x.entry.role,'owner','only matching Google sub gets Owner permissions');
  assert.equal(x.messages[0].role,'owner');
}
{
  const x=harness({remoteSub:'different-user'});
  await x.verify();
  assert.equal(x.entry.role,'guest','wrong Google account must remain Guest');
  assert.equal(x.messages[0].role,'guest');
}
{
  const x=harness({emailVerified:false});
  await x.verify();
  assert.equal(x.entry.role,'guest','unverified Google email must remain Guest');
}
{
  const x=harness({responseOk:false});
  await x.verify();
  assert.equal(x.entry.role,'guest','rejected/expired OAuth token must remain Guest');
}
{
  const x=harness({pause:true});
  const pending=x.verify();
  x.signOut();
  x.resolve();
  await pending;
  assert.equal(x.entry.role,'guest','pending Google response cannot re-enable Owner after logout');
  assert.equal(x.messages.length,0,'cancelled verification cannot emit a late Owner message');
}
const logoutStart=host.indexOf("if(msg.type==='owner-signout'){");
const logoutEnd=host.indexOf("if(msg.type==='search'){",logoutStart);
assert.ok(logoutStart>=0&&logoutEnd>logoutStart,'TV must handle separate mobile-only logout');
const logout=host.slice(logoutStart,logoutEnd);
const entry={role:'owner',ownerAuthGeneration:4};
const messages=[],channel={open:true};
const demote=new Function('msg','entry','send','conn','snapshot','revokeOwnerResume',logout+'\nreturn entry.role;');
const role=demote({type:'owner-signout'},entry,(_conn,m)=>messages.push(m),channel,()=>({type:'status',role:entry.role}),()=>{});
assert.equal(role,undefined,'Owner sign-out must finish handling without invoking later commands');
assert.equal(entry.role,'guest','TV must demote to Guest immediately');
assert.equal(entry.ownerAuthGeneration,5,'TV must invalidate any in-flight Owner verification');
assert.equal(messages[0].signedOut,true,'TV must acknowledge mobile sign-out');
assert.equal(messages[1].role,'guest','TV must advertise reduced permissions');
console.log('Mobile Owner remember/logout: verified role, wrong account, rejected token, logout race and host revocation passed');

// A separate, account-bound capability restores Owner without persisting Google credentials.
{
 const a=host.indexOf('  function restoreOwnerResume(entry,key){'),b=host.indexOf('  function revokeOwnerResume',a);
 assert.ok(a>=0&&b>a);
 const key='a'.repeat(96),session={owners:new Map([[key,{sub:'owner',expires:Date.now()+10000}]])};
 const state={token:'tv',tokenExpiresAt:Date.now()+10000,accountSub:'owner'},sent=[];
 const restore=new Function('session','state','resumeTTL','persistTvPair','send','ui','snapshot',host.slice(a,b)+'return restoreOwnerResume;')(session,state,86400000,()=>{},(_,m)=>sent.push(m),{},()=>({type:'status'}));
 assert.equal(restore({conn:{}},'b'.repeat(96)),false);
 const entry={conn:{}};assert.equal(restore(entry,key),true);assert.equal(entry.role,'owner');
 state.accountSub='other';assert.equal(restore({conn:{}},key),false);
 state.accountSub='owner';session.owners.clear();assert.equal(restore({conn:{}},key),false);
}

// Explicit native sign-out revokes the host QR, including remembered Owner grants.
{
 const app=read('app.js');const a=app.indexOf('window.XStageAndroidSignedOut=()=>{'),b=app.indexOf('function androidTvUpdatePanel()',a);
 assert.ok(a>=0&&b>a);assert.ok(app.slice(a,b).includes("window.dispatchEvent(new Event('xstage:auth-cleared'))"));
 const start=host.indexOf('  function revokeOwnerResume(entry){'),end=host.indexOf('  function songSummary',start);
 assert.ok(start>=0&&end>start);const key='a'.repeat(96),a1={resumeKey:key,role:'owner'},a2={resumeKey:key,role:'owner',ownerAuthGeneration:3},a3={resumeKey:'b'.repeat(96),role:'owner'};
 const session={owners:new Map([[key,{}],[a3.resumeKey,{}]]),connections:new Map([[1,a1],[2,a2],[3,a3]])};const messages=[];
 const revoke=new Function('session','send','persistTvPair',host.slice(start,end)+'return revokeOwnerResume;')(session,(_,m)=>messages.push(m),()=>{});
 revoke(a1);assert.equal(session.owners.has(key),false);assert.equal(a2.role,'guest');assert.equal(a2.ownerAuthGeneration,4);assert.equal(a3.role,'owner');assert.equal(messages[0].signedOut,true);
}
