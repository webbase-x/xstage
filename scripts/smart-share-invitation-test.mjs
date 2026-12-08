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
assert.ok(app.includes('if(invitedRootId&&!selectedRoot)throw Error'));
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
