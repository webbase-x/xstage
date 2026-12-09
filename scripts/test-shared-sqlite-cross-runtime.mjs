/* Real cross-runtime acceptance: SQL.js publishes the DB, Python/Karaoke PC
 * reads that exact file without changing it or creating SQLite sidecars. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {spawnSync} from 'node:child_process';
import initSqlJs from 'sql.js';

const rootDir=fs.mkdtempSync(path.join(os.tmpdir(),'xstage-shared-db-'));
try{
  const libraryRoot=path.join(rootDir,'XStageKaraoke');
  for(const dir of ['DB','SONGS/MIDI/XMID/1','SONGS/AUDIO/MP3/SONG/2','SOUNDFONT','FX'])
    fs.mkdirSync(path.join(libraryRoot,dir),{recursive:true});
  fs.writeFileSync(path.join(libraryRoot,'SONGS/MIDI/XMID/1/10001.xmid'),Buffer.from('XMID-placeholder'));
  fs.writeFileSync(path.join(libraryRoot,'SONGS/AUDIO/MP3/SONG/2/20001.mp3'),Buffer.from('MP3-placeholder'));
  const SQL=await initSqlJs();
  const scope={initSqlJs:()=>Promise.resolve(SQL),Uint8Array,ArrayBuffer,Blob,TextEncoder,
    Promise,Error,Object,Set,Array,JSON,String,Number,console};
  scope.window=scope;
  const js=fs.readFileSync(new URL('../drive-sqlite.js',import.meta.url),'utf8');
  vm.runInNewContext(js,scope,{filename:'drive-sqlite.js'});
  const songs=[
    {webSongId:'browser/xmid/abc01',code:'10001',title:'เพลงตัวอย่าง',artist:'นักร้อง ก',
      firstLyric:'เนื้อร้องตัวอย่าง',rhythm:'ลูกทุ่ง',keySignature:'G',bpm:100,
      sourceFormat:'XMID',originalRelativePath:'MIDI/XMID/1/10001.xmid',
      originalFilename:'10001.xmid',midiHash:'a'.repeat(32),midiSize:218,
      xmid:{fileId:'drive-file-xmid-1',path:'SONGS/MIDI/XMID/1/10001.xmid'}},
    {webSongId:'browser/audio/def02',code:'20001',title:'เสียงตัวอย่าง',artist:'นักร้อง ข',
      sourceFormat:'MP3',originalRelativePath:'AUDIO/MP3/SONG/2/20001.mp3',
      originalFilename:'20001.mp3',
      audio:{fileId:'drive-file-mp3-1',path:'SONGS/AUDIO/MP3/SONG/2/20001.mp3'}}
  ];
  const bytes=await scope.XStageDriveSQLite.create('snapshot',songs,[],'pc-online-test');
  fs.writeFileSync(path.join(libraryRoot,'DB/songs.sqlite3'),Buffer.from(bytes));
  const database=new SQL.Database(bytes);
  const records=database.exec('SELECT id,web_song_id,path,code FROM songs ORDER BY code')[0].values;
  assert.equal(records.length,2);
  const ids=records.map(([id])=>id);
  assert.equal(new Set(ids).size,2);
  assert.ok(ids.every(id=>Number.isSafeInteger(id)&&id>0));
  assert.deepEqual(database.exec("SELECT first_lyric,rhythm,key_signature,bpm FROM songs WHERE code='10001'")[0].values[0],['เนื้อร้องตัวอย่าง','ลูกทุ่ง','G','100']);
  database.close();
  const python=`
import hashlib, json, os, sys
sys.path.insert(0, sys.argv[1])
from karaoke.shared_song_library import SharedSongLibrary
root=sys.argv[2]; expected=json.loads(sys.argv[3])
database=os.path.join(root,'DB','songs.sqlite3')
before=hashlib.sha256(open(database,'rb').read()).hexdigest()
lib=SharedSongLibrary(root,{})
assert lib.count()==2
rows=lib.search('',limit=20)
assert sorted(x['id'] for x in rows)==sorted(expected)
assert {r['code'] for r in rows}=={'10001','20001'}
assert {r['kind'] for r in rows}=={'MIDI','AUDIO'}
metadata=next(r for r in rows if r['code']=='10001')
assert metadata['first_lyric']=='เนื้อร้องตัวอย่าง'
assert metadata['rhythm']=='ลูกทุ่ง'
assert metadata['key_signature']=='G'
assert float(metadata['bpm'])==100
for row in rows:
    found=lib.get(row['id'])
    assert found is not None and os.path.isfile(found['path'])
    assert found['code']==row['code']
reader=lib.open_reader()
try:
    assert reader.warm_up()==2
finally:
    reader.close()
after=hashlib.sha256(open(database,'rb').read()).hexdigest()
assert before==after,'Karaoke PC must not rewrite Online database'
assert not os.path.exists(database+'-wal')
assert not os.path.exists(database+'-shm')
assert len(os.listdir(os.path.dirname(database)))==1
print('PASS: PC sees exactly the same 2 songs/IDs/paths as Online with no DB writes')
`;
  const pythonExe=process.env.PYTHON|| (process.platform==='win32'?'python':'python3');
  const result=spawnSync(pythonExe,['-c',python,
    new URL('../windows-pc/source/',import.meta.url).pathname,
    libraryRoot,JSON.stringify(ids)],{encoding:'utf8'});
  if(result.status!==0)
    throw Error('Python PC reader failed: '+(result.stderr||result.stdout||result.error?.message));
  process.stdout.write(result.stdout);
  const read=await scope.XStageDriveSQLite.read(bytes);
  assert.equal(read.songs.length,2);
  assert.equal(read.songs[0].firstLyric,'เนื้อร้องตัวอย่าง');
  assert.equal(read.songs[0].keySignature,'G');
  console.log('PASS: shared SQL.js/Python SQLite, stable song IDs, identical metadata and no extra PC database');

  // Mock one authoritative Drive permission across all three client routes.
  // PC sends via its browser handoff; APK and WEB use the same JS sharing
  // implementation. APK receives via the JS catalog codec here, not a real
  // Android native database bridge. PC receives via a simulated Desktop mount.
  const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
  const slice=(a,b)=>{const i=app.indexOf(a),j=app.indexOf(b,i);assert.ok(i>=0&&j>i);return app.slice(i,j);};
  const rootId='sharedRoot123',email='recipient@example.test';
  const root={id:rootId,ownedByMe:true,capabilities:{canShare:true}};
  const profilePath=path.join(libraryRoot,'xstage-smart-share-profile-v1.json');
  const dbPath=path.join(libraryRoot,'DB','songs.sqlite3');
  const before=fs.readFileSync(dbPath);
  const pcSource=new URL('../windows-pc/source/',import.meta.url).pathname;
  const pcRun=(code,...args)=>{
    const run=spawnSync(pythonExe,['-c',code,pcSource,libraryRoot,...args],{encoding:'utf8'});
    assert.equal(run.status,0,run.stderr||run.stdout||String(run.error));
    return run.stdout.trim();
  };
  const pcUrl=pcRun([
    'import sys',
    'sys.path.insert(0,sys.argv[1])',
    'from karaoke.shared_drive_layout import sharing_browser_url',
    'print(sharing_browser_url(sys.argv[3]))'
  ].join('\n'),rootId);
  const invitationFns=new Function('isRetiredDriveRoot',slice('function smartShareRootFromUrl','function validShareEmail')+
    ';return {smartShareReadInvitation,smartShareInvitation,smartShareSafeProfile};')(()=>false);
  const currentProfile={volume:65,speed:1.1,repeat:false,visualScale:1.2};
  const platforms=['PC','WEB','APK'];
  for(const sender of platforms){
    let permission=null,grants=0,storedProfile=null;
    const state={token:'owner-token',libraryRootId:rootId,accountSub:'owner-sub',libraryRootOwnedByMe:true,libraryRootCanShare:true,visualScale:1.2};
    const getRoot=async(id,token)=>{
      assert.equal(id,rootId);
      if(token==='owner-token')return root;
      if(token==='reader-token'&&permission)return {...root,ownedByMe:false,capabilities:{canShare:false}};
      throw Object.assign(Error('Drive access denied'),{driveStatus:403});
    };
    const permissionFetch=async(url,opts)=>{
      assert.match(url,new RegExp('/files/'+rootId+'/permissions'));
      assert.equal(opts.headers.Authorization,'Bearer owner-token');
      if(opts.method==='POST'){
        assert.equal(permission,null,'one grant per recipient');
        assert.equal(new URL(url).searchParams.get('sendNotificationEmail'),'false');
        assert.equal(new URL(url).searchParams.has('emailMessage'),false);
        const body=JSON.parse(opts.body);
        assert.deepEqual(body,{type:'user',role:'reader',emailAddress:email});
        permission={id:'reader1',...body};grants++;
        return {ok:true};
      }
      return {ok:true,json:async()=>({permissions:permission?[permission]:[]})};
    };
    const share=new Function('state','ui','window','validShareEmail','smartShareSafeProfile','selectedDriveRootById',
      'verifyExistingWebLibrary','smartShareWriteProfile','smartShareInvitation','googleFetch','requestHeaders','driveError',
      slice('async function smartShareExistingPermission(','async function manageSmartShareReaders(')+';return shareLibraryWithEmail;')(
      state,{volume:{value:'65'},speed:{value:'1.1'},repeat:{checked:false}},{},v=>v===email,
      invitationFns.smartShareSafeProfile,getRoot,
      async(id,t)=>{await getRoot(id,t);assert.deepEqual(fs.readFileSync(dbPath),before);},
      async(id,t,p,same)=>{await getRoot(id,t);assert.ok(same());storedProfile=p;fs.writeFileSync(profilePath,JSON.stringify({schema:'xstage-smart-share-v1',root:id,profile:p}));},
      invitationFns.smartShareInvitation,permissionFetch,t=>({Authorization:'Bearer '+t}),status=>Error(String(status)));
    if(sender==='PC'){
      assert.equal(invitationFns.smartShareReadInvitation(pcUrl,null).root,rootId);
      assert.equal(invitationFns.smartShareReadInvitation(pcUrl,null).profile,null);
    }
    assert.deepEqual(await share(email),{alreadyShared:false,profilePersisted:true,invitation:invitationFns.smartShareInvitation(rootId,currentProfile)});
    assert.deepEqual(await share(email),{alreadyShared:true,profilePersisted:true,invitation:invitationFns.smartShareInvitation(rootId,currentProfile)});
    assert.equal(grants,1);
    assert.deepEqual(storedProfile,currentProfile);
    const readerAccess=new Function('selectedDriveRootById',slice('async function smartShareRootAccess(','async function pollPublishedCatalog(')+';return smartShareRootAccess;')(getRoot);
    for(const receiver of platforms){
      assert.equal(await readerAccess(rootId,'reader-token'),true);
      if(receiver==='PC'){
        const mounted=pcRun([
          'import sys,json',
          'from pathlib import Path',
          'from unittest.mock import patch',
          'sys.path.insert(0,sys.argv[1])',
          'from karaoke.library_setup import discover_shared_drive_libraries',
          'from karaoke.shared_drive_layout import shared_profile_folder_id',
          'from karaoke.drive_online_catalog import search',
          'root=Path(sys.argv[2]).resolve()',
          'with patch("karaoke.library_setup.drive_roots",return_value=[root.parent]):',
          '    assert dict(discover_shared_drive_libraries())=={str(root):sys.argv[3]}',
          'assert shared_profile_folder_id(root)==sys.argv[3]',
          'print(json.dumps(sorted(row["web_song_id"] for row in search(root))))'
        ].join('\n'),rootId);
        assert.deepEqual(JSON.parse(mounted),songs.map(x=>x.webSongId).sort());
      }else{
        const invite=invitationFns.smartShareInvitation(rootId,storedProfile);
        assert.equal(invitationFns.smartShareReadInvitation(invite,null).root,rootId);
        const catalog=await scope.XStageDriveSQLite.read(new Uint8Array(fs.readFileSync(dbPath)));
        assert.deepEqual(Array.from(catalog.songs,x=>x.webSongId).sort(),songs.map(x=>x.webSongId).sort());
      }
      assert.deepEqual(fs.readFileSync(dbPath),before);
      assert.equal(grants,1);
      console.log('PASS-SIMULATION: '+sender+' -> '+receiver+' shared root / one grant / same SQLite (PC browser handoff, APK JS codec)');
    }
    // Mock provider revocation. The real PC offline cache is NOT deleted or
    // represented as remotely revoked; Desktop access remains provider-owned.
    permission=null;
    assert.equal(await readerAccess(rootId,'reader-token'),false);
    assert.deepEqual(fs.readFileSync(dbPath),before);
  }

}finally{
  fs.rmSync(rootDir,{recursive:true,force:true});
}
