import fs from 'node:fs';
import assert from 'node:assert/strict';

const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const app=read('app.js'),imp=read('cloud-import.js'),html=read('karaoke.html');
const version=JSON.parse(read('version.json'));
assert.ok(version.build>=1144,'revision must not regress');
assert.match(version.version,/^\d+\.\d+\.\d+$/);
assert.match(html,/app\.js\?v=/,'Karaoke app must cache bust JS');
assert.match(html,/cloud-import\.js\?v=/,'Karaoke importer must cache bust JS');
assert.ok(app.includes('createdTime,modifiedTime,md5Checksum,size,sharedWithMeTime'));
assert.ok(html.includes('id="library-drive-link"'));
assert.ok(app.includes("ui.libraryDriveLink.href='https://drive.google.com/drive/folders/'"));
assert.ok(app.includes('ui.libraryDriveLink.hidden=true'));
assert.ok(app.includes("return (root?.name||driveLayout.root)+' · '+base"));
assert.ok(app.includes('พบ XStageKaraoke ชื่อซ้ำ'));
assert.ok(!app.includes("name='XStageSong'"));
assert.ok(!imp.includes("name='XStageSong'"));

const match=imp.match(/^function chooseImportRoot\(roots,activeRootId\)\{[\s\S]*?^\}/m);
assert.ok(match,'Importer must expose root selection logic for test');
const choose=new Function('fail','isRetiredDriveRoot',match[0]+';return chooseImportRoot;')(
  message=>{throw Error(message);},id=>id==='1RYekUHCC3qs661cUrbxkNauUz_SuqZvy');
const older={id:'existing-empty-root',name:'XStageKaraoke',ownedByMe:true,
 createdTime:'2026-11-21T14:02:52Z'};
const newer={id:'newer-imported-root',name:'XStageKaraoke',ownedByMe:true,
 createdTime:'2026-11-21T14:21:11Z'};
assert.equal(choose([],''),'');
assert.equal(choose([older],''),older.id);
assert.equal(choose([older,newer],newer.id),newer.id);
assert.equal(choose([newer,older],older.id),older.id);
assert.throws(()=>choose([older,newer],''),/ชื่อซ้ำ/);
assert.throws(()=>choose([older,newer],'unrelated-root'),/ชื่อซ้ำ/);
assert.throws(()=>choose([{...older,ownedByMe:false}],older.id),/ไม่ได้เป็นเจ้าของ/);
assert.equal(choose([older],older.id),older.id);

const labelMatch=app.match(/^function libraryLabel\(root\)\{[\s\S]*?^\}/m);
assert.ok(labelMatch,'Duplicate-aware labels must exist');
const label=new Function('state','driveLayout',labelMatch[0]+';return libraryLabel;')(
 {availableLibraries:[older,newer]},{root:'XStageKaraoke'});
const oldLabel=label(older),newLabel=label(newer);
assert.notEqual(oldLabel,newLabel,'Two same-name folders must have distinct labels');
assert.ok(oldLabel.includes('XStageKaraoke')&&newLabel.includes('XStageKaraoke'));
assert.ok(oldLabel.includes('…'+older.id.slice(-5)));
assert.ok(newLabel.includes('…'+newer.id.slice(-5)));
assert.ok(app.includes('String(saved.rootId||\'\')!==String(state.libraryRootId)'),
 'Resume must never cross to a song with an identical code in a different Drive folder');
assert.ok(app.includes('rootId:String(state.libraryRootId||\'\')'),
 'Session resume records must preserve their root identity');
assert.ok(app.includes("saved?.layoutVersion!==6")&&
  app.includes("saved?.format!=='xstage-sqlite3-v1'"),
  'Legacy JSON catalog caches cannot masquerade as new SQLite snapshots');
assert.ok(imp.includes("const activeRootId=String(auth.rootId||'')"),
  'Browser import must honor the selected root, not first search hit');
assert.ok(app.includes('error.driveStatus=status;error.driveSubject=subject;'),
  'Google Drive errors must retain the HTTP status and resource kind');
assert.ok(app.includes("if([403,404].includes(error?.driveStatus)&&error?.driveSubject==='ไฟล์เพลงส่วนตัว')"),
  'An inaccessible app-scoped SQLite file must not be misdiagnosed as expired Google login');
assert.ok(imp.includes('publishSingleCatalog')&&imp.includes('songs.sqlite3')&&
  !imp.includes("pushSqlite('catalog-delta-"),
  'Browser must publish one app-authorized SQLite catalog without legacy delta files');
console.log('PASS: distinct duplicate folders, verified import target, no legacy cache/resume, same-code playback isolation');

const startup=app.slice(app.indexOf('async function openDrive('),app.indexOf('const XSTAGE_TV_POPUP_HELP_ID'));
assert.ok(startup.includes('selectedDriveRootById(preferredRootId,token)')&&startup.includes('loadLatestCachedCatalog(account.sub,preferredRootId)')&&startup.includes('if(selectedRoot&&rootCached){'));
assert.ok(startup.indexOf('applyInstantCatalog(instant)')<startup.indexOf('await rootsTask'));
assert.ok(startup.indexOf('applyInstantCatalog(instant)')<startup.indexOf('discoverDefaults()'));
// Both platforms must open DB without waiting for optional folders.
assert.ok(startup.includes('warmStartBusy()'));
assert.ok(startup.includes('discoverDefaults({readOnly:true})'));
assert.ok(!startup.includes('await layoutTask'));
assert.ok(app.includes('else tx.oncomplete=()=>resolve(request.result)'));
assert.ok(!startup.includes('if(!applyInstantCatalog(instant))'));
console.log('PASS: verified warm start before listing, transactional cache and playback-safe refresh');


// Exact shared WEB database selection: no write or folder creation.
{
 const a=app.indexOf('async function verifyExistingWebLibrary('),b=app.indexOf('async function openSharedLibraryPicker(',a);
 const calls=[];
 const pointer={catalogFileId:'file1',contentMD5:'a'.repeat(32),contentBytes:1024};
 const make=(dirs,published,key=true)=>new Function('driveList','activeDriveCatalog','catalogContentKey',
   app.slice(a,b)+'return verifyExistingWebLibrary;')(
     async(q,t)=>{calls.push([q,t]);return dirs;},
     async(id,t)=>{calls.push([id,t]);return published;},()=>key?'verified':'');
 assert.deepEqual(await make([{id:'db1'}],{pointer})('root1','token'),{dbId:'db1',pointer});
 assert.match(calls[0][0],/^'root1' in parents/);
 assert.deepEqual(calls[1],['db1','token']);
 await assert.rejects(make([],null)('root1','token'),/ไม่พบ DB/);
 await assert.rejects(make([{id:'db1'},{id:'db2'}],null)('root1','token'),/DB ซ้ำ/);
 await assert.rejects(make([{id:'db1'}],null)('root1','token'),/songs.sqlite3/);
 await assert.rejects(make([{id:'db1'}],{pointer},false)('root1','token'),/MD5/);
 assert.ok(app.includes('await verifyExistingWebLibrary(actual.id,state.token)'));
 assert.ok(app.includes('if(create){'));
 assert.ok(read('cloud-drive-folders.js').includes('allowCreate:!readOnly&&!!options.hasFullRead?.()'));
 console.log('PASS: read-only canonical WEB library selection');
}
