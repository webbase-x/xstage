import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import initSqlJs from 'sql.js';

const read=path=>fs.readFileSync(new URL('../'+path,import.meta.url),'utf8');
const source=read('drive-sqlite.js');
const app=read('app.js'),importer=read('cloud-import.js'),page=read('karaoke.html');
const version=JSON.parse(read('version.json'));
assert.ok(version.build>=1144,'revision must not regress');
assert.ok(page.indexOf('drive-sqlite.js?v=')>0&&
  page.indexOf('drive-sqlite.js?v=')<page.indexOf('cloud-import.js?v='),
  'Shared SQLite codec must load before importer');
assert.match(app,/bytes=await readCatalogBytes\(new Response\(saved\.file\)\)/,
  'Persisted OPFS bytes must use the same bounded reader as downloaded bytes');
const readerStart=app.indexOf('async function readCatalogBytes(');
const readerEnd=app.indexOf('\n}',readerStart)+2;
assert.ok(readerStart>=0&&readerEnd>readerStart);
const readBytes=vm.runInNewContext('('+app.slice(readerStart,readerEnd)+')',
  {Uint8Array,Promise,Error,Number,setTimeout,clearTimeout});
const raw=Uint8Array.of(1,2,3,4);
const fallback={headers:{get:()=>null},arrayBuffer:async()=>raw.buffer};
assert.deepEqual(await readBytes(fallback,4,100),raw);
await assert.rejects(readBytes(fallback,3,100),/ใหญ่เกินกำหนด/);
let cancelled=0,released=0;
function streaming(chunks){
  let i=0;
  return {headers:{get:()=>null},body:{getReader:()=>({
    read:async()=>i<chunks.length?{done:false,value:chunks[i++]}:{done:true},
    cancel:async()=>{cancelled++;},releaseLock:()=>{released++;}
  })}};
}
assert.deepEqual(await readBytes(streaming([raw.slice(0,2),raw.slice(2)]),4,100),raw);
assert.equal(cancelled,0);
await assert.rejects(readBytes(streaming([raw]),3,100),/ใหญ่เกินกำหนด/);
assert.equal(cancelled,1);
assert.equal(released,2);
const stalled={body:{getReader:()=>({
  read:()=>new Promise(()=>{}),cancel:async()=>{cancelled++;},releaseLock:()=>{released++;}
})}};
await assert.rejects(readBytes(stalled,4,10),/หยุดตอบสนอง/);
assert.equal(cancelled,2);
assert.equal(released,3);
assert.ok(importer.includes("application/vnd.sqlite3"));
assert.ok(!importer.includes("catalog-delta-'+generation+'.sqlite3"));
assert.ok(importer.includes("'songs.sqlite3'"));
assert.ok(importer.includes("publishSingleCatalog"));
assert.ok(importer.includes("const canonical=dbChildren.filter(x=>x.name==='songs.sqlite3'"));
assert.ok(!importer.includes('async consolidate()'));
assert.ok(!importer.includes('pointerFile'));
assert.ok(!importer.includes("const pointers=dbChildren.filter(x=>x.name==='current.json'"));
assert.ok(!importer.includes("drive.upload(dbRoot,marker,'current.json'"));
assert.ok(!app.includes("name='current.json' and trashed=false"));
assert.ok(!app.includes('xstageCloudImporter.consolidate()'));
assert.ok(app.includes("name='songs.sqlite3' and trashed=false"));
assert.ok(app.includes("function directCatalogPointer(file)"));
assert.ok(importer.includes('acquireCatalogLease(drive,cacheRoot,check,status)'),
  'Multi-computer imports must coordinate a Drive writer lease');
assert.ok(importer.includes("const {hashes:byMidi,duplicates:olderDuplicates,backfilled:olderHashes}"),
  'All existing MID/XSK/XMID sources must be indexed globally');
assert.ok(app.includes("activeDriveCatalog(dbId,token)")&&app.includes("state.catalogDbDirId=dbId"),"Refresh resolves the selected root DB before reading it");
assert.ok(importer.includes("moveToFolder"));
assert.ok(!importer.includes("catalog-base-'+generation+'.json"));
assert.ok(app.includes("pointer?.layoutVersion!==6"));
assert.ok(importer.includes("layoutVersion:6,format:'xstage-sqlite3-v1'"),
  'SQLite writer must publish canonical v6 direct-file pointers');
assert.ok(app.includes("pointer?.directFile!==true"));

const SQL=await initSqlJs();
const scope={initSqlJs:()=>Promise.resolve(SQL),Uint8Array,ArrayBuffer,Blob,TextEncoder,
  Promise,Error,Object,Set,Array,JSON,String,Number,console};
scope.window=scope;
vm.runInNewContext(source,scope,{filename:'drive-sqlite.js'});
const codec=scope.XStageDriveSQLite;
assert.equal(codec.format,'xstage-sqlite3-v1');
const songA={webSongId:'drive/X100',code:'00001-aaaaaaaa',sourceCode:'00001',
 title:'ทดสอบเสียง',artist:'ศิลปิน ก',sourceFormat:'XMID',
 originalFilename:'00001.XMID',originalRelativePath:'batch-A/00001.XMID',
 originalFileSize:32768,midiSize:11294,midiHash:'a'.repeat(32),
 xmid:{fileId:'file_01',path:'SONGS/batch-A/00001.XMID'}};
const songB={webSongId:'drive/X200',code:'X200',title:'ความรัก',artist:'ศิลปิน ข',
 sourceFormat:'MP3',originalRelativePath:'AUDIO/MP3/SONG/X/X200.mp3',
 audio:{fileId:'file_02',path:'SONGS/AUDIO/MP3/SONG/X/X200.mp3'}};
const bytes=await codec.create('snapshot',[songA,songB],[],'releaseA');
assert.equal(Buffer.from(bytes).subarray(0,16).toString('latin1'),'SQLite format 3\0');
assert.ok(bytes.length>=4096);
const db=new SQL.Database(bytes);
assert.deepEqual(db.exec("PRAGMA integrity_check")[0].values,[['ok']]);
const sharedMetadata=Object.fromEntries(db.exec('SELECT key,value FROM catalog_meta')[0].values);
assert.equal(sharedMetadata.pcSchema,'shared-v1');
assert.equal(sharedMetadata.pathBase,'SONGS');
const pcFields=new Set(db.exec('PRAGMA table_info(songs)')[0].values.map(row=>row[1]));
for(const name of ['id','path','kind','search','favorite','duplicate_state','key_signature']){
  assert.ok(pcFields.has(name),'missing Karaoke PC column: '+name);
}
const sharedRows=db.exec('SELECT id,web_song_id,path,kind FROM songs ORDER BY web_song_id')[0].values;
assert.equal(new Set(sharedRows.map(r=>r[0])).size,2,'PC IDs must be unique');
assert.ok(sharedRows.every(r=>Number.isSafeInteger(r[0])&&r[0]>0&&r[2].startsWith('SONGS/')));
assert.equal(sharedRows.find(r=>r[1]==='drive/X100')[3],'MIDI');
assert.equal(sharedRows.find(r=>r[1]==='drive/X200')[3],'AUDIO');

assert.equal(db.exec('SELECT count(*) FROM songs')[0].values[0][0],2);
const ordered=db.exec('SELECT ordinal,web_song_id FROM songs ORDER BY ordinal')[0].values;
assert.deepEqual(ordered,[[0,'drive/X100'],[1,'drive/X200']],
  'Portable snapshot records caller order separately from stable hashed PC song IDs');

const details=db.exec("SELECT original_filename,original_relative_path,original_file_size,source_code,midi_size,midi_md5 FROM songs WHERE web_song_id='drive/X100'")[0].values[0];
assert.deepEqual(details,['00001.XMID','batch-A/00001.XMID',32768,
  '00001',11294,'a'.repeat(32)],'Filename, source code and raw MIDI content identity must persist in SQLite');
assert.equal(db.exec("SELECT count(*) FROM sqlite_master WHERE type='index' AND name='songs_midi_md5_uq'")[0].values[0][0],1);
assert.equal(db.exec("SELECT count(*) FROM sqlite_master WHERE type='index' AND name='songs_midi_size_idx'")[0].values[0][0],1);
assert.equal(db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='songs'")[0].values[0][0],'songs');
db.close();
// Test the actual catalog loader with a real SQLite codec and simulated Drive.
function extractFunction(name){
  const start=app.indexOf('function '+name+'(');
  const end=app.indexOf('\n}',start)+2;
  assert.ok(start>=0&&end>start,'missing '+name);
  return app.slice(start,end);
}
const fingerprint=createHash('md5').update(bytes).digest('hex');
const pointer={schemaVersion:1,layoutVersion:6,directFile:true,
  format:'xstage-sqlite3-v1',catalogFileId:'test-catalog',
  deltaFileIds:[],generation:'test-revision',contentMD5:fingerprint,
  contentBytes:bytes.byteLength};
function loaderFixture({switchAt='',badBytes=false,useDisk=false}={}){
  const state={authId:1,catalogCache:new Map()};
  const counts={fetch:0,read:0,hash:0,save:0};
  class MD5 {
    constructor(){this.hash=createHash('md5');}
    append(value){counts.hash++;this.hash.update(value);}
    end(){return this.hash.digest('hex');}
  }
  const window={XStageImportCore:{MD5},XStageDriveSQLite:{read:async value=>{
    counts.read++;
    const result=await codec.read(value);
    if(switchAt==='decode')state.authId++;
    return result;
  }}};
  if(useDisk)window.XStageWebCatalogDisk={available:()=>true,
    getOrFetch:async()=>{
      if(switchAt==='disk-failure'){state.authId++;throw Error('disk unavailable');}
      return {file:new Blob([bytes])};
    }};
  const context={state,window,DOMException,Response,Error,Number,String,JSON,Set,
    Uint8Array,console:{warn(){}},loadCatalogPiece:async()=>null,
    saveCatalogPiece:async()=>{counts.save++;},
    privateFile:async()=>{
      counts.fetch++;
      if(switchAt==='response')state.authId++;
      const value=bytes.slice();
      if(badBytes)value[value.length-1]^=1;
      return new Response(value);
    },
    readCatalogBytes:async response=>{
      const value=await readBytes(response,192*1048576,1000);
      if(switchAt==='bytes')state.authId++;
      return value;
    }};
  context.catalogContentKey=vm.runInNewContext('('+extractFunction('catalogContentKey')+')',context);
  const loader=vm.runInNewContext('(async '+extractFunction('readPublishedCatalog')+')',context);
  return {state,counts,load:()=>loader(pointer,'test-token',{sub:'test-account'})};
}
{
  const fixture=loaderFixture();
  assert.equal((await fixture.load()).songs.length,2);
  assert.deepEqual(fixture.counts,{fetch:1,read:1,hash:1,save:1});
  await fixture.load();
  assert.deepEqual(fixture.counts,{fetch:1,read:1,hash:1,save:1},
    'An identical verified revision must not download or parse again');
}
{
  const fixture=loaderFixture({badBytes:true});
  await assert.rejects(fixture.load(),/MD5/);
  assert.equal(fixture.counts.read,0,'Corrupt bytes must not reach SQLite');
  assert.equal(fixture.counts.save,0);
  assert.equal(fixture.state.catalogCache.size,0);
}
for(const switchAt of ['response','bytes','decode','disk-failure']){
  const fixture=loaderFixture({switchAt,useDisk:switchAt==='disk-failure'});
  await assert.rejects(fixture.load(),{name:'AbortError'});
  assert.equal(fixture.counts.read,switchAt==='decode'?1:0);
  assert.equal(fixture.counts.save,0);
  assert.equal(fixture.state.catalogCache.size,0);
  if(switchAt==='disk-failure')assert.equal(fixture.counts.fetch,0,
    'A stale disk failure must not trigger a download using the old account');
  if(switchAt==='bytes')assert.equal(fixture.counts.hash,0,
    'Do not hash bytes belonging to an abandoned account');
}
{
  const fixture=loaderFixture({useDisk:true});
  assert.equal((await fixture.load()).songs.length,2);
  assert.deepEqual(fixture.counts,{fetch:0,read:1,hash:0,save:1});
}
console.log('PASS: catalog loader revision reuse, corruption and stale session guards (simulated Drive, real SQLite)');

// Exact PC/Online media kind agreement for every newly supported container.
{
  const formats=['MP3','M4A','WAV','AAC','FLAC','OGG','OGA','MP4'];
  const records=formats.map((format,index)=>{
    const path='SONGS/media/'+index+'.'+format.toLowerCase();
    const audio={fileId:'file_'+index,path};
    return {webSongId:'media/'+index,code:'M'+index,title:'Media '+index,
      artist:'Fixture',sourceFormat:format,audio,
      ...(format==='MP4'?{video:{...audio}}:{})};
  });
  const mediaBytes=await codec.create('snapshot',records,[],'media-kinds');
  const mediaDb=new SQL.Database(mediaBytes);
  assert.deepEqual(mediaDb.exec('SELECT source_format,kind FROM songs ORDER BY ordinal')[0].values,
    formats.map(format=>[format,format==='MP4'?'VIDEO':'AUDIO']));
  mediaDb.close();
}
const parsed=await codec.read(bytes);
assert.equal(parsed.kind,'snapshot');
assert.equal(parsed.generation,'releaseA');
assert.deepEqual(JSON.parse(JSON.stringify(parsed.songs)),[songA,songB],
  'SQLite round-trip must return the caller song order despite hashed PC primary keys');
const deltaBytes=await codec.create('delta',[{...songA,title:'เพลงแก้ไข'}],['drive/X200'],'releaseB');
const delta=await codec.read(deltaBytes);
assert.equal(delta.kind,'delta');
assert.equal(delta.upserts.length,1);
assert.deepEqual(Array.from(delta.removes),['drive/X200']);
assert.equal(delta.upserts[0].title,'เพลงแก้ไข');
await assert.rejects(codec.create('snapshot',[songA,songA]),/รหัสเพลงว่างหรือซ้ำ/);
await assert.rejects(codec.create('snapshot',[songA,{
  ...songA,webSongId:'drive/DIFFERENT',code:'00001-bbbbbbbb',
  originalFilename:'00001.XMID',midiSize:11294
}]),/MIDI ซ้ำในฐาน SQLite/,
  'Repeated XMID filename with identical MIDI MD5 must be rejected at the database layer');
const sameSizeDifferentMidi=await codec.create('snapshot',[songA,{
  ...songA,webSongId:'drive/DIFFERENT',code:'00001-bbbbbbbb',
  originalFilename:'00001.XMID',originalRelativePath:'batch-B/00001.XMID',
  xmid:{fileId:'file_03',path:'SONGS/batch-B/00001.XMID'},
  midiHash:'b'.repeat(32),midiSize:11294
}],[],'otherBatch');
assert.equal((await codec.read(sameSizeDifferentMidi)).songs.length,2,
  'Different MIDI recordings sharing a byte size and filename must remain separate');
const legacyDb=new SQL.Database();
legacyDb.run("CREATE TABLE catalog_meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);");
legacyDb.run("CREATE TABLE songs(web_song_id TEXT PRIMARY KEY,code TEXT NOT NULL,title TEXT NOT NULL,artist TEXT NOT NULL,source_format TEXT NOT NULL,payload TEXT NOT NULL);");
legacyDb.run("CREATE TABLE removed_songs(web_song_id TEXT PRIMARY KEY);");
legacyDb.run("INSERT INTO catalog_meta VALUES ('format','xstage-sqlite3-v1'),('schemaVersion','1'),('kind','snapshot'),('generation','legacy');");
const legacyStmt=legacyDb.prepare('INSERT INTO songs VALUES (?,?,?,?,?,?)');
legacyStmt.run(['legacy/one','L001','เพลงเก่า','ศิลปินเก่า','SMF',
  JSON.stringify({webSongId:'legacy/one',code:'L001',title:'เพลงเก่า',artist:'ศิลปินเก่า',sourceFormat:'SMF'})]);
legacyStmt.free();
const legacyBytes=legacyDb.export();legacyDb.close();
assert.equal((await codec.read(legacyBytes)).songs.length,1,
  'Legacy SQLite catalogs with no MIDI fingerprint columns must remain readable');

const pcPending={...songA,webSongId:'browser/xmid/local-pc-builder',
  midiHash:'c'.repeat(32),midiSize:11294,
  originalRelativePath:'MIDI/XMID/1/local-pc-builder.xmid',
  originalFilename:'local-pc-builder.xmid',pendingDriveLink:true,
  xmid:{fileId:'',path:'SONGS/MIDI/XMID/1/local-pc-builder.xmid',
        md5Checksum:'d'.repeat(32),size:1024}};
const pendingBytes=await codec.create('snapshot',[pcPending],[],'created-on-pc');
const pending=await codec.read(pendingBytes);
assert.equal(pending.songs[0].pendingDriveLink,true);
assert.equal(pending.songs[0].xmid.path,pcPending.xmid.path);
await assert.rejects(codec.create('snapshot',[{...pcPending,pendingDriveLink:false}],[],'bad'),
  /ไม่มี Drive File ID/,'Unverified arbitrary links must not be imported as published songs');
// All pending PC assets must have a verified canonical path, MD5 and size.
for(const changes of [{md5Checksum:'invalid'},{size:0},{size:-1},
  {size:1.5},{path:'SONGS/../outside.xmid'},{path:'outside.xmid'}]){
  await assert.rejects(codec.create('snapshot',[{...pcPending,
    xmid:{...pcPending.xmid,...changes}}],[],'bad'),
    /ไม่มีพาธ\/MD5\/ขนาดที่ตรวจสอบได้/,
    'Reject invalid pending package fingerprint: '+JSON.stringify(changes));
}
await assert.rejects(codec.create('snapshot',[{...pcPending,ncnSource:{
  midi:pcPending.xmid,lyr:pcPending.xmid
}}],[],'bad'),/NCN ไม่ครบ MID\/LYR\/CUR/,
  'Reject an incomplete native NCN trio before publication');


const quickRecord={...pcPending,identityMode:'path-size-v1',midiHash:null,
  xmid:{fileId:'',path:pcPending.xmid.path,size:1024}};
const quickBytes=await codec.create('snapshot',[quickRecord],[],'path-size');
const quickCatalog=await codec.read(quickBytes);
assert.equal(quickCatalog.songs[0].identityMode,'path-size-v1');
assert.equal(quickCatalog.songs[0].xmid.md5Checksum,undefined);
await assert.rejects(codec.create('snapshot',[{...quickRecord,xmid:{...quickRecord.xmid,size:0}}]),/ขนาด/);
await assert.rejects(codec.create('snapshot',[{...quickRecord,identityMode:undefined}]),/MD5/);

await assert.rejects(codec.read(new Uint8Array(400)),/ไม่ใช่ฐานข้อมูล SQLite3/);
console.log('PASS: real SQLite3 binary (SQLite format 3), schema, single canonical snapshot, legacy delta reader, Thai titles, integrity and corruption guard');
