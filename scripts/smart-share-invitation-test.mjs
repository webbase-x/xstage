import fs from 'node:fs';
import assert from 'node:assert/strict';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const start=app.indexOf('function smartShareRootFromUrl');
const end=app.indexOf('function validShareEmail',start);
const {smartShareRootFromUrl,smartShareInvitation,smartShareSafeProfile,smartShareReadInvitation}=new Function('isRetiredDriveRoot',app.slice(start,end)+';return {smartShareRootFromUrl,smartShareInvitation,smartShareSafeProfile,smartShareReadInvitation};')(id=>id==='retired123');
assert.equal(smartShareRootFromUrl(smartShareInvitation('root123')), 'root123');
assert.equal(smartShareRootFromUrl('https://example.com/?sharedLibrary=../bad'),'');
assert.equal(smartShareRootFromUrl('https://example.com/?sharedLibrary=retired123'),'');
assert.throws(()=>smartShareInvitation('retired123'));
assert.match(app,/if\(invitedRootId&&!selectedRoot\)throw Object\.assign\(Error\([^\n]+\),\{code:'SHARED_LIBRARY_ACCESS_REQUIRED'\}\);/);
assert.ok(app.includes('await verifyExistingWebLibrary(rootId,token)'));
assert.ok(app.includes("role:'reader',emailAddress:recipient"));
console.log('PASS: invitation URL and fail-closed source contracts');
const store=new Map();
const storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
const profile={volume:65,speed:1.1,repeat:true,visualScale:1.2,fontId:'builtin:TimGM6mb',token:'SECRET',email:'private@example.com'};
const safe=smartShareSafeProfile(profile);
assert.deepEqual(safe,{volume:65,speed:1.1,repeat:true,visualScale:1.2,fontId:'builtin:TimGM6mb'});
assert.deepEqual(smartShareSafeProfile({volume:101,speed:3,visualScale:9,fontId:'../bad',repeat:'true'}),{});
const link=smartShareInvitation('root123',profile);
assert.ok(!link.includes('SECRET')&&!link.includes('private'));

const rootOnly='https://example.com/?sharedLibrary=root123';
assert.equal(smartShareReadInvitation(rootOnly,storage,1000).profile,null);
assert.equal(smartShareReadInvitation('https://example.com/',storage,1001).profile,null);
for(const invalid of ['{}','[]','null','broken','{"token":"secret"}',' '.repeat(2050)]){
  const url=new URL(rootOnly);url.searchParams.set('profile',invalid);
  assert.equal(smartShareReadInvitation(url.href,storage,1000).profile,null);
}
assert.deepEqual(smartShareReadInvitation(link,storage,1000).profile,safe);
assert.equal(smartShareReadInvitation('https://example.com/',storage,2000).root,'root123');
assert.equal(smartShareReadInvitation('https://example.com/',storage,1801001),null);
assert.equal(smartShareReadInvitation('https://example.com/?sharedLibrary=../bad',storage,2000),null);
const midi=fs.readFileSync(new URL('../browser-midi.js',import.meta.url),'utf8');
assert.ok(midi.includes('choices.some(option=>option.value===auth.sharedFontId)'));
console.log('PASS: shared profile allowlist, invite lifetime and SoundFont scope contracts');

const file={id:'profile123',parents:['root123'],mimeType:'application/json',size:'100'};
let files=[],metadata={id:file.id,ownedByMe:true,parents:['root123'],appProperties:{xstageSmartShare:'v1'}},calls=[],live=true;
const {smartShareReadProfile,smartShareWriteProfile}=new Function(
  'isRetiredDriveRoot','driveList','privateFile','googleFetch','requestHeaders','driveError','crypto',
  app.slice(start,end)+';return {smartShareReadProfile,smartShareWriteProfile};'
)(()=>false,async()=>files,async()=>({text:async()=>JSON.stringify({schema:'xstage-smart-share-v1',root:'root123',profile})}),
  async(url,opts)=>{calls.push({url,opts});return {ok:true,json:async()=>opts.method?{id:file.id}:metadata};},
  token=>({Authorization:'Bearer '+token}),status=>Error(String(status)),{randomUUID:()=> '12345678-1234-1234-1234-123456789abc'});
await smartShareWriteProfile('root123','owner-token',profile,()=>live);
assert.equal(calls[0].opts.method,'POST');
assert.ok(calls[0].opts.body.includes('xstageSmartShare'));
assert.ok(!calls[0].opts.body.includes('SECRET'));
files=[file];calls=[];
assert.deepEqual(await smartShareReadProfile('root123','reader-token'),safe);
await smartShareWriteProfile('root123','owner-token',profile,()=>live);
assert.equal(calls[1].opts.method,'PATCH');
assert.ok(!calls[1].opts.body.includes('SECRET'));
metadata={...metadata,appProperties:{}};calls=[];
await assert.rejects(()=>smartShareWriteProfile('root123','owner-token',profile,()=>live),/ไม่เขียนทับ/);
assert.equal(calls.length,1);
live=false;calls=[];
await assert.rejects(()=>smartShareWriteProfile('root123','owner-token',profile,()=>live),/บัญชีหรือคลังเปลี่ยน/);
assert.equal(calls.length,0);
files=[file,file];await assert.rejects(()=>smartShareReadProfile('root123','reader-token'),/ซ้ำ/);
assert.ok(app.includes("current.role!=='reader'")&&app.includes("method:'DELETE'"));
console.log('PASS: mocked Drive profile create, read, update, collision and session isolation');


const permissionStart=app.indexOf('async function smartShareExistingPermission(');
const permissionEnd=app.indexOf('async function manageSmartShareReaders(',permissionStart);
const rootState={token:'owner-token',libraryRootId:'root123',accountSub:'owner-sub',libraryRootOwnedByMe:true,libraryRootCanShare:true};
let permissionPages=[],permissionCalls=[],profileWrites=0,failProfile=false,swapProfile=false,profileStatus=0,grantStatus=0,grantMessage='grant denied',grantReason='';
const {smartShareExistingPermission,shareLibraryWithEmail}=new Function(
  'state','ui','window','validShareEmail','smartShareSafeProfile','selectedDriveRootById','verifyExistingWebLibrary','smartShareWriteProfile','smartShareInvitation','googleFetch','requestHeaders','driveError',
  app.slice(permissionStart,permissionEnd)+';return {smartShareExistingPermission,shareLibraryWithEmail};'
)(rootState,{volume:{value:'65'},speed:{value:'1'},repeat:{checked:false}},{},()=>true,x=>x,
  async()=>({ownedByMe:true,capabilities:{canShare:true}}),async()=>{},
  async()=>{profileWrites++;if(failProfile)throw Error('profile failed');if(swapProfile)rootState.accountSub='other-sub';if(profileStatus)throw Object.assign(Error('profile denied'),{driveStatus:profileStatus});},
  ()=>'https://example.test/?sharedLibrary=root123',
  async(url,opts,label,retries)=>{permissionCalls.push({url,opts,retries});if(opts.method==='POST')return grantStatus?{ok:false,status:grantStatus,json:async()=>({error:{message:grantMessage,errors:[{reason:grantReason}]}})}:{ok:true};const p=permissionPages.shift();if(!p)throw Error('Unexpected permission request');return p;},
  token=>({Authorization:'Bearer '+token}),status=>Error(String(status)));
const page=(permissions,nextPageToken='')=>({ok:true,json:async()=>({permissions,nextPageToken})});
const receiver={id:'p1',type:'user',role:'reader',emailAddress:'Reader@example.test'};
permissionPages=[page([],'next'),page([receiver])];
assert.deepEqual(await shareLibraryWithEmail('reader@example.test'),{alreadyShared:true,profilePersisted:true,invitation:'https://example.test/?sharedLibrary=root123'});
assert.equal(permissionCalls.length,2);
assert.ok(permissionCalls[1].url.includes('pageToken=next'));
assert.equal(profileWrites,1);
permissionCalls=[];permissionPages=[page([{...receiver,role:'writer'}])];
assert.deepEqual(await shareLibraryWithEmail('reader@example.test'),{alreadyShared:true,profilePersisted:true,invitation:'https://example.test/?sharedLibrary=root123'});
assert.ok(permissionCalls.every(c=>!c.opts.method));
permissionCalls=[];permissionPages=[page([{...receiver,deleted:true}]),page([receiver])];
assert.deepEqual(await shareLibraryWithEmail('reader@example.test'),{alreadyShared:false,profilePersisted:true,invitation:'https://example.test/?sharedLibrary=root123'});
assert.equal(permissionCalls.filter(c=>c.opts.method==='POST').length,1);
assert.equal(JSON.parse(permissionCalls.find(c=>c.opts.method==='POST').opts.body).role,'reader');
permissionCalls=[];permissionPages=[page([],'repeat'),page([],'repeat')];
await assert.rejects(()=>shareLibraryWithEmail('reader@example.test'),/ซ้ำ/);
assert.ok(permissionCalls.every(c=>!c.opts.method));
permissionCalls=[];permissionPages=[{ok:false,status:403}];
await assert.rejects(()=>shareLibraryWithEmail('reader@example.test'),/403/);
assert.ok(permissionCalls.every(c=>!c.opts.method));
permissionCalls=[];permissionPages=[page([])];swapProfile=true;
await assert.rejects(()=>shareLibraryWithEmail('reader@example.test'),/บัญชีหรือคลังเปลี่ยน/);
assert.ok(permissionCalls.every(c=>!c.opts.method));
rootState.accountSub='owner-sub';swapProfile=false;
permissionCalls=[];permissionPages=[page([])];failProfile=true;
await assert.rejects(()=>shareLibraryWithEmail('reader@example.test'),/profile failed/);
assert.ok(permissionCalls.every(c=>!c.opts.method));
console.log('PASS: shared permission reuse, no writer downgrade, pagination, fail-closed account and profile checks');

// Real screenshot regression: optional profile denial is not a failed grant.
failProfile=false;
for(const status of [403,404]){
  profileStatus=status;permissionCalls=[];permissionPages=[page([]),page([receiver])];
  assert.deepEqual(await shareLibraryWithEmail('reader@example.test'),{alreadyShared:false,profilePersisted:false,invitation:'https://example.test/?sharedLibrary=root123'});
  assert.equal(permissionCalls.filter(c=>c.opts.method==='POST').length,1);
  assert.equal(permissionCalls.find(c=>c.opts.method==='POST').retries,0);
  const params=new URL(permissionCalls.find(c=>c.opts.method==='POST').url).searchParams;
  assert.equal(params.get('sendNotificationEmail'),'false');
  assert.equal(params.has('emailMessage'),false);
  permissionCalls=[];permissionPages=[page([receiver])];
  assert.equal((await shareLibraryWithEmail('reader@example.test')).alreadyShared,true);
  assert.ok(permissionCalls.every(c=>!c.opts.method));
}
profileStatus=403;grantStatus=403;permissionCalls=[];permissionPages=[page([])];
await assert.rejects(()=>shareLibraryWithEmail('reader@example.test'),/Google ไม่อนุญาต/);
assert.equal(permissionCalls.filter(c=>c.opts.method==='POST').length,1);
grantMessage='The user has not granted the app write access to the child file, which would be affected by the operation on the parent.';
grantReason='appNotAuthorizedToFile';permissionCalls=[];permissionPages=[page([])];
await assert.rejects(()=>shareLibraryWithEmail('reader@example.test'),e=>e.shareDriveUrl==='https://drive.google.com/drive/folders/root123'&&/ไฟล์ย่อย/.test(e.message));
assert.equal(permissionCalls.filter(c=>c.opts.method==='POST').length,1);
assert.ok(permissionCalls.every(c=>c.url.includes('/files/root123/permissions')));
grantStatus=0;profileStatus=0;permissionCalls=[];permissionPages=[page([]),page([])];
await assert.rejects(()=>shareLibraryWithEmail('reader@example.test'),/ยังยืนยันสิทธิ์/);
assert.equal(permissionCalls.filter(c=>c.opts.method==='POST').length,1);
permissionCalls=[];permissionPages=[page([receiver])];
assert.deepEqual(await shareLibraryWithEmail('reader@example.test'),{alreadyShared:true,profilePersisted:true,invitation:'https://example.test/?sharedLibrary=root123'});
assert.ok(permissionCalls.every(c=>!c.opts.method));
profileStatus=401;permissionCalls=[];permissionPages=[page([])];
await assert.rejects(()=>shareLibraryWithEmail('reader@example.test'),/profile denied/);
assert.ok(permissionCalls.every(c=>!c.opts.method));
assert.ok(app.includes('(invitedRootId===root.id&&invitation?invitation.profile:null)||storedSharedProfile'));
console.log('PASS: optional profile 403/404, fresh invitation, no duplicate grant, real permission denial and expired auth');

// Explicit elevated consent is operation-local, never a player/session token.
const elevatedScope='https://www.googleapis.com/auth/drive';
const consentState={...rootState,authId:1,libraryRootOwnerEmail:'owner@example.test'};
let native=false,activeConsent=true,identity={sub:'owner-sub',email_verified:true};
let oauthReply={access_token:'elevated-token',scope:'openid email '+elevatedScope,expires_in:3600};
let oauthCalls=0,shareCalls=0,tokenConfig,consentContext;
let listings=[],listCalls=[];
const folder=(id,parent,limited=false)=>({id,parents:[parent],mimeType:'application/vnd.google-apps.folder',inheritedPermissionsDisabled:limited});
const {smartShareWithAdditionalConsent,smartShareAuditInheritance}=new Function(
 'state','isRetiredDriveRoot','validShareEmail','androidTvNativeBridgeReady','google','cfg','googleAccountResponse','shareLibraryWithEmail','googleFetch','requestHeaders',
 app.slice(app.indexOf('async function smartShareWithAdditionalConsent('),permissionStart)+';return {smartShareWithAdditionalConsent,smartShareAuditInheritance};'
)(consentState,()=>false,()=>true,()=>native,{accounts:{oauth2:{initTokenClient:cfg=>{
 tokenConfig=cfg;return {requestAccessToken:opts=>{oauthCalls++;assert.equal(opts.prompt,'consent');cfg.callback(oauthReply);}};
}}}},{googleClientId:'mock-client'},async t=>{assert.equal(t,'elevated-token');return {ok:true,json:async()=>identity};},
 async(email,extra)=>{shareCalls++;assert.equal(email,'reader@example.test');assert.equal(extra.accessToken,'elevated-token');assert.ok(extra.active());assert.equal(consentState.token,'owner-token');return true;},
 async(url,opts)=>{listCalls.push({url,opts});const next=listings.shift();if(!next)throw Error('unexpected list request');return {ok:true,json:async()=>next};},
 token=>({Authorization:'Bearer '+token}));
consentContext={rootId:'root123',account:'owner-sub',token:'owner-token',authId:1,active:()=>activeConsent};
assert.equal(await smartShareWithAdditionalConsent('reader@example.test',consentContext),true);
assert.equal(tokenConfig.include_granted_scopes,false);
assert.equal(tokenConfig.scope,'openid email '+elevatedScope);
assert.equal(consentState.token,'owner-token');assert.equal(shareCalls,1);
oauthReply={error:'access_denied'};
await assert.rejects(()=>smartShareWithAdditionalConsent('reader@example.test',consentContext),/ไม่อนุญาต/);
oauthReply={access_token:'elevated-token',scope:'openid email',expires_in:3600};
await assert.rejects(()=>smartShareWithAdditionalConsent('reader@example.test',consentContext),/ยังไม่ได้ให้สิทธิ์/);
oauthReply={access_token:'elevated-token',scope:'openid email '+elevatedScope,expires_in:3600};
identity={sub:'wrong-account',email_verified:true};
await assert.rejects(()=>smartShareWithAdditionalConsent('reader@example.test',consentContext),/ไม่ตรง/);
identity={sub:'owner-sub',email_verified:true};activeConsent=false;
await assert.rejects(()=>smartShareWithAdditionalConsent('reader@example.test',consentContext),/เปลี่ยน/);
activeConsent=true;native=true;
await assert.rejects(()=>smartShareWithAdditionalConsent('reader@example.test',consentContext),/เบราว์เซอร์/);
native=false;assert.equal(shareCalls,1);assert.equal(oauthCalls,4);
listings=[{files:[folder('child123','root123')],nextPageToken:'next'},{files:[]},{files:[folder('deep123','child123')]},{files:[]}];
await smartShareAuditInheritance('root123','elevated-token',()=>true);
assert.equal(listCalls.length,4);assert.equal(new URL(listCalls[1].url).searchParams.get('pageToken'),'next');
assert.ok(listCalls.every(c=>c.opts.headers.Authorization==='Bearer elevated-token'&&!c.opts.method));
listings=[{files:[folder('limited123','root123',true)]}];
await assert.rejects(()=>smartShareAuditInheritance('root123','elevated-token',()=>true),/จำกัดการเข้าถึง/);
listings=[{files:[],incompleteSearch:true}];
await assert.rejects(()=>smartShareAuditInheritance('root123','elevated-token',()=>true),/ไม่ครบ/);
listings=[{files:[folder('child123','outside123')]}];
await assert.rejects(()=>smartShareAuditInheritance('root123','elevated-token',()=>true),/ไม่ถูกต้อง/);
await assert.rejects(()=>smartShareAuditInheritance('root123','elevated-token',()=>false),/เปลี่ยน/);
// Actual root mutation path uses the temporary token, re-reads permissions,
// and never grants children directly or writes when the audit fails.
profileStatus=0;grantStatus=0;permissionCalls=[];permissionPages=[page([]),page([receiver])];
let audited=0;
assert.deepEqual(await shareLibraryWithEmail('reader@example.test',{accessToken:'elevated-token',active:()=>true,audit:async(id,t,same)=>{assert.equal(id,'root123');assert.equal(t,'elevated-token');assert.ok(same());audited++;}}),{alreadyShared:false,profilePersisted:true,invitation:'https://example.test/?sharedLibrary=root123'});
assert.equal(audited,1);assert.equal(rootState.token,'owner-token');
assert.ok(permissionCalls.every(c=>c.url.includes('/files/root123/permissions')&&c.opts.headers.Authorization==='Bearer elevated-token'));
assert.equal(permissionCalls.filter(c=>c.opts.method==='POST').length,1);
permissionCalls=[];
await assert.rejects(()=>shareLibraryWithEmail('reader@example.test',{accessToken:'elevated-token',active:()=>true,audit:async()=>{throw Error('limited folder');}}),/limited folder/);
assert.equal(permissionCalls.length,0);
await assert.rejects(()=>shareLibraryWithEmail('reader@example.test',null,()=>false),/เปลี่ยน/);
assert.equal(permissionCalls.length,0);
console.log('PASS: explicit consent, scope/identity/session validation, inherited folder audit and root-only grant');

const discoverStart=app.indexOf('async function smartShareDiscoverUnmarkedRoots(');
const discoverEnd=app.indexOf('async function smartShareProfileFile(',discoverStart);
let visibleFolders=[],verified=[],activeSession=true,changeDuringVerify=false;
const discover=new Function('driveList','isRetiredDriveRoot','selectedDriveRootById','verifyExistingWebLibrary',
 app.slice(discoverStart,discoverEnd)+';return smartShareDiscoverUnmarkedRoots;')(
 async(q,t)=>{assert.match(q,/sharedWithMe = true/);assert.equal(t,'reader-token');return visibleFolders;},
 id=>id==='retired123',async id=>({id,ownedByMe:false}),
 async id=>{verified.push(id);if(changeDuringVerify)activeSession=false;if(id==='notMusic')throw Error('missing canonical DB');}
);
visibleFolders=[{id:'customRoot'},{id:'customRoot'},{id:'notMusic'},{id:'knownRoot'},{id:'retired123'},{id:'ownerRoot',ownedByMe:true},{id:'../unsafe'}];
assert.deepEqual(await discover('reader-token',[{id:'knownRoot'}],()=>activeSession),[{id:'customRoot',ownedByMe:false}]);
assert.deepEqual(verified,['customRoot','notMusic']);
activeSession=false;verified=[];
assert.deepEqual(await discover('reader-token',[],()=>activeSession),[]);
assert.equal(verified.length,0);
activeSession=true;changeDuringVerify=true;
assert.deepEqual(await discover('reader-token',[],()=>activeSession),[]);
activeSession=true;changeDuringVerify=false;verified=[];
visibleFolders=Array.from({length:51},(_,i)=>({id:'folder'+i}));
assert.deepEqual(await discover('reader-token',[],()=>activeSession),[]);
assert.equal(verified.length,0);
console.log('PASS: shared custom-root recovery without profile, canonical database verification, account isolation and bounded discovery');


const accessStart=app.indexOf('async function smartShareRootAccess(');
const accessEnd=app.indexOf('async function pollPublishedCatalog(',accessStart);
let rootError=null;
const access=new Function('selectedDriveRootById',app.slice(accessStart,accessEnd)+';return smartShareRootAccess;')(
 async(id,token)=>{assert.equal(id,'root123');assert.equal(token,'reader-token');if(rootError)throw rootError;return {id};}
);
assert.equal(await access('root123','reader-token'),true);
for(const status of [403,404]){
  rootError=Object.assign(Error('denied'),{driveStatus:status});
  assert.equal(await access('root123','reader-token'),false);
}
rootError=Object.assign(Error('trashed'),{code:'INVALID_DRIVE_ROOT'});
assert.equal(await access('root123','reader-token'),false);
for(const status of [401,429,500,503]){
  rootError=Object.assign(Error('temporary failure'),{driveStatus:status});
  await assert.rejects(()=>access('root123','reader-token'),/temporary failure/);
}
rootError=Error('offline');
await assert.rejects(()=>access('root123','reader-token'),/offline/);
const poll=app.slice(accessEnd,app.indexOf('setInterval(pollPublishedCatalog',accessEnd));
assert.match(poll,/if\(!sameLibrary\(\)\)return;\s*if\(!allowed\)/);
assert.match(poll,/resetPrivate\(\{revoke:false\}\)/);
console.log('PASS: shared Drive root denial closes active session; transient errors do not simulate revocation');


// Existing permissions must not be downgraded or re-created to send an invitation.
assert.ok(!app.includes('คัดลอกลิงก์เชิญ'));
const mailStart=app.indexOf('async function smartShareSendExistingInvitation(');
const mailEnd=app.indexOf('async function manageSmartShareReaders(',mailStart);
let mailCalls=[],mailActive=true,mailIdentity={sub:'owner-sub',email_verified:true},mailPermission=receiver;
const mailScope='https://www.googleapis.com/auth/gmail.send';
let mailReply={access_token:'mail-token',scope:'openid email '+mailScope},mailFailure=null;
const sendMail=new Function('state','androidTvNativeBridgeReady','google','cfg','smartShareRootFromUrl','googleAccountResponse','smartShareExistingPermission','fetch',
 app.slice(mailStart,mailEnd)+';return smartShareSendExistingInvitation;')(
 {},()=>false,{accounts:{oauth2:{initTokenClient:options=>{
   assert.equal(options.scope,'openid email '+mailScope);
   assert.equal(options.include_granted_scopes,false);
   return {requestAccessToken:()=>options.callback(mailReply)};
 }}}},{googleClientId:'mock-client'},href=>new URL(href).searchParams.get('sharedLibrary'),
 async()=>({ok:true,json:async()=>mailIdentity}),
 async(root,token,recipient)=>{assert.equal(root,'root123');assert.equal(token,'owner-token');assert.equal(recipient,'reader@example.test');return mailPermission;},
 async(url,opts)=>{mailCalls.push({url,opts});return mailFailure||{ok:true,json:async()=>({id:'sent123'})};}
);
const mailContext={rootId:'root123',account:'owner-sub',token:'owner-token',active:()=>mailActive};
const mailLink=smartShareInvitation('root123',profile);
assert.equal(await sendMail('reader@example.test',mailLink,mailContext),'sent123');
assert.equal(mailCalls.length,1);
assert.equal(mailCalls[0].url,'https://gmail.googleapis.com/gmail/v1/users/me/messages/send');
assert.equal(mailCalls[0].opts.headers.Authorization,'Bearer mail-token');
const mime=Buffer.from(JSON.parse(mailCalls[0].opts.body).raw,'base64url').toString('utf8');
assert.match(mime,/To: reader@example.test/);
assert.match(mime,/multipart\/alternative/);
const parts=[...mime.matchAll(/Content-Transfer-Encoding: base64\r\n\r\n([^\r\n]+)/g)].map(m=>Buffer.from(m[1],'base64').toString('utf8'));
assert.equal(parts.length,2);
assert.ok(parts[0].includes(mailLink));
assert.ok(parts[1].includes('<a href="'+mailLink.replace(/&/g,'&amp;')+'">'));
assert.ok(parts.every(p=>!p.includes('drive.google.com')));
mailIdentity={sub:'wrong',email_verified:true};
await assert.rejects(()=>sendMail('reader@example.test',mailLink,mailContext),/ไม่ตรง/);
mailIdentity={sub:'owner-sub',email_verified:true};mailPermission=null;
await assert.rejects(()=>sendMail('reader@example.test',mailLink,mailContext),/ไม่พบสิทธิ์/);
mailPermission=receiver;mailReply={error:'access_denied'};
await assert.rejects(()=>sendMail('reader@example.test',mailLink,mailContext),/ไม่อนุญาต/);
await assert.rejects(()=>sendMail('reader@example.test','https://example.test/?sharedLibrary=root123',mailContext),/ไม่ถูกต้อง/);
assert.equal(mailCalls.length,1);
console.log('PASS: existing recipient Gmail invitation, safe MIME, verified owner and retained Drive permission');

mailReply={access_token:'mail-token',scope:'openid email '+mailScope};
for(const [reason,expected] of [['SERVICE_DISABLED',/เปิด Gmail API/],['accessNotConfigured',/เปิด Gmail API/],['ACCESS_TOKEN_SCOPE_INSUFFICIENT',/อนุญาตสิทธิ์ส่ง Gmail ใหม่/],['domainPolicy',/นโยบายบัญชี Google/],['rateLimitExceeded',/จำกัดการส่ง/]]){
  mailFailure={ok:false,status:403,json:async()=>({error:{details:[{reason}]}})};
  const before=mailCalls.length;
  await assert.rejects(()=>sendMail('reader@example.test',mailLink,mailContext),expected);
  assert.equal(mailCalls.length,before+1);
}
console.log('PASS: Gmail 403 diagnostic distinctions; no automatic retry');
