import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import initSqlJs from 'sql.js';

const temp=fs.mkdtempSync(path.join(os.tmpdir(),'xstage-pc-db-writer-'));
try{
  const root=path.join(temp,'XStageKaraoke');
  for(const dir of ['SONGS/MIDI/XMID/1','DB','SOUNDFONT','FX'])
    fs.mkdirSync(path.join(root,dir),{recursive:true});
  const packText=x=>{const b=Buffer.from(x,'utf8'),n=Buffer.alloc(4);
    n.writeUInt32LE(b.length);return Buffer.concat([n,b]);};
  function makeXmid(code,title,artist,midi){
    const meta=Buffer.concat([...['studio-id',code,'v1',title,artist,'timed'].map(packText),
      Buffer.alloc(4)]);
    const header=Buffer.alloc(92);
    header.write('XSTGPLS1',0,'ascii');
    header.writeUInt32LE(1,8);
    header.writeBigUInt64LE(BigInt(meta.length),12);
    header.writeBigUInt64LE(BigInt(midi.length),20);
    createHash('sha256').update(midi).digest().copy(header,28);
    createHash('sha256').update(meta).digest().copy(header,60);
    return Buffer.concat([header,meta,midi]);
  }
  const midi1=Buffer.from([0x4d,0x54,0x68,0x64,0,0,0,6,0,0,0,1,0,96,
    0x4d,0x54,0x72,0x6b,0,0,0,4,0,0xff,0x2f,0]);
  const midi2=Buffer.from(midi1);midi2[13]=97;
  const directory=path.join(root,'SONGS/MIDI/XMID/1');
  fs.writeFileSync(path.join(directory,'10001.xmid'),makeXmid('10001','เพลงทดสอบหนึ่ง','ศิลปิน ก',midi1));
  fs.writeFileSync(path.join(directory,'10002.xmid'),makeXmid('10002','เพลงทดสอบสอง','ศิลปิน ข',midi2));
  fs.writeFileSync(path.join(directory,'10003.xmid'),makeXmid('10003','ไฟล์เพลงซ้ำ','ศิลปิน ค',midi1));
  const python=process.env.PYTHON||(process.platform==='win32'?'python':'python3');
  const source=fileURLToPath(new URL('../windows-pc/source/',import.meta.url));
  const pc=[
    "import json,sys,os",
    "from karaoke.shared_catalog_builder import build",
    "from karaoke.shared_song_library import SharedSongLibrary",
    "root=sys.argv[1]",
    "preview=build(root,publish=False)",
    "assert preview['accepted']==2 and preview['duplicates']==1,preview",
    "assert not os.path.exists(os.path.join(root,'DB','songs.sqlite3'))",
    "output=build(root,publish=True)",
    "assert output['accepted']==2 and output['duplicates']==1,output",
    "pc=SharedSongLibrary(root,{})",
    "assert pc.count()==2",
    "assert {song['title'] for song in pc.search('เพลง')}=={'เพลงทดสอบหนึ่ง','เพลงทดสอบสอง'}",
    "assert all(pc.get(song['id'])['path'] for song in pc.search(''))",
    "print(json.dumps(output,ensure_ascii=False))"
  ].join('\n');
  const py=spawnSync(python,['-c',pc,root],{
    encoding:'utf8',env:{...process.env,PYTHONPATH:source}});
  assert.equal(py.status,0,py.stderr||py.stdout||String(py.error));
  const output=JSON.parse(py.stdout.trim().split(/\r?\n/).at(-1));
  assert.equal(output.accepted,2);
  assert.equal(output.pending_drive_ids,2,'PC cannot invent Drive File IDs');
  const dbBytes=fs.readFileSync(path.join(root,'DB/songs.sqlite3'));
  const SQL=await initSqlJs();
  const scope={initSqlJs:()=>Promise.resolve(SQL),Uint8Array,ArrayBuffer,Blob,TextEncoder,
    Promise,Error,Object,Set,Array,JSON,String,Number,console};
  scope.window=scope;
  vm.runInNewContext(fs.readFileSync(new URL('../drive-sqlite.js',import.meta.url),'utf8'),
    scope,{filename:'drive-sqlite.js'});
  const catalog=await scope.XStageDriveSQLite.read(new Uint8Array(dbBytes));
  assert.equal(catalog.kind,'snapshot');
  assert.equal(catalog.songs.length,2);
  assert.equal(catalog.songs.map(song=>song.code).join(','),'10001,10002');
  assert.ok(catalog.songs.every(song=>
    song.pendingDriveLink===true&&song.xmid?.path.startsWith('SONGS/')&&
    /^[0-9a-f]{32}$/.test(song.xmid.md5Checksum)));
  const regenerated=await scope.XStageDriveSQLite.create('snapshot',catalog.songs,[], 'from-online');
  assert.equal((await scope.XStageDriveSQLite.read(regenerated)).songs.length,2);
  // Exercise the installed PC UI producer, including a nested Drive selection.
  // The final App/DB file must be readable by the real browser SQLite codec,
  // without a converter or a second build.
  const installed=path.join(temp,'Installed Karaoke');
  fs.mkdirSync(installed);
  const localBuild=spawnSync(python,['-c',[
    "import sys,sqlite3",
    "from pathlib import Path",
    "from contextlib import closing",
    "from karaoke.shared_catalog_builder import build_pc,pc_song_root",
    "from karaoke.local_master import activate",
    "from karaoke.shared_song_library import SharedSongLibrary",
    "home, picked = (Path(p).resolve(strict=True) for p in sys.argv[1:3])",
    "source=pc_song_root(picked)",
    "assert source==picked.resolve(strict=True).parents[2], source",
    "result=build_pc(home,picked)",
    "assert result['accepted']==3,result",
    "settings={'pending_online_master':{'root':str(home),'generation':result['generation'],'source_songs':str(source),'local_only':True}}",
    "master=activate(home,home/'data',settings,installed=True)",
    "assert master==home/'DB/songs.sqlite3'",
    "pc=SharedSongLibrary(home,settings,database=master)",
    "assert pc.count()==3",
    "assert len(pc.search('เพลง'))==3",
    "assert all(Path(pc.get(song['id'])['path']).is_file() for song in pc.search(''))",
    "with closing(sqlite3.connect(master)) as db:",
    "    assert db.execute('SELECT COUNT(*) FROM songs WHERE path LIKE ?',('SONGS/MIDI/XMID/1/%',)).fetchone()[0]==3"
  ].join('\n'),installed,directory],{encoding:'utf8',env:{...process.env,PYTHONPATH:source}});
  assert.equal(localBuild.status,0,localBuild.stderr||localBuild.stdout||String(localBuild.error));
  const localBytes=fs.readFileSync(path.join(installed,'DB/songs.sqlite3'));
  const localCatalog=await scope.XStageDriveSQLite.read(new Uint8Array(localBytes));
  assert.equal(localCatalog.songs.length,3);
  assert.equal(localCatalog.songs.find(song=>song.code==='10001').title,'เพลงทดสอบหนึ่ง');
  assert.ok(localCatalog.songs.every(song=>song.xmid.path.startsWith('SONGS/MIDI/XMID/1/')));
  const roundTrip=await scope.XStageDriveSQLite.create('snapshot',localCatalog.songs,[],'pc-installed-roundtrip');
  const newHome=path.join(temp,'Second Installed PC');
  fs.mkdirSync(path.join(newHome,'DB'),{recursive:true});
  fs.writeFileSync(path.join(newHome,'DB/songs.sqlite3'),roundTrip);
  const returned=spawnSync(python,['-c',[
    "import sys",
    "from pathlib import Path",
    "from karaoke.local_master import activate",
    "from karaoke.shared_song_library import SharedSongLibrary",
    "home,source=(Path(p).resolve(strict=True) for p in sys.argv[1:3])",
    "settings={'library_mode':'pc','catalog_source':str(source)}",
    "before=(home/'DB/songs.sqlite3').read_bytes()",
    "master=activate(home,home/'data',settings,installed=True)",
    "assert settings['shared_local_master']",
    "pc=SharedSongLibrary(home,settings,database=master)",
    "assert pc.count()==3",
    "assert len(pc.search('เพลง'))==3",
    "assert all(Path(pc.get(song['id'])['path']).is_file() for song in pc.search(''))",
    "assert master.read_bytes()==before"
  ].join('\n'),newHome,path.join(root,'SONGS')],{encoding:'utf8',env:{...process.env,PYTHONPATH:source}});
  assert.equal(returned.status,0,returned.stderr||returned.stdout||String(returned.error));
  console.log('PASS: installed PC producer / exact SONGS path / real SQLite Web round-trip / direct PC activation');

  // Build genuine PCM WAV+timed JSON in an isolated library, read and
  // regenerate in SQL.js; the Web and PC IDs/kind must be identical.
  const audioRoot=path.join(temp,'Audio portable library');
  fs.mkdirSync(path.join(audioRoot,'SONGS'),{recursive:true});
  fs.mkdirSync(path.join(audioRoot,'SOUNDFONT'),{recursive:true});
  const wave=Buffer.alloc(44+1600);
  wave.write('RIFF');wave.writeUInt32LE(wave.length-8,4);wave.write('WAVEfmt ',8);
  wave.writeUInt32LE(16,16);wave.writeUInt16LE(1,20);wave.writeUInt16LE(1,22);
  wave.writeUInt32LE(8000,24);wave.writeUInt32LE(16000,28);wave.writeUInt16LE(2,32);
  wave.writeUInt16LE(16,34);wave.write('data',36);wave.writeUInt32LE(1600,40);
  fs.writeFileSync(path.join(audioRoot,'SONGS','wave.wav'),wave);
  fs.writeFileSync(path.join(audioRoot,'SONGS','wave.json'),JSON.stringify({
    schemaVersion:1,songCode:'WAVE01',title:'เพลงเสียง',artist:'ศิลปิน',
    lines:[{startTime:0,text:'ทดสอบ'}]}));
  const audioBuild=spawnSync(python,['-c',
    'import sys; from karaoke.shared_catalog_builder import build; assert build(sys.argv[1])["accepted"]==1',
    audioRoot],{encoding:'utf8',env:{...process.env,PYTHONPATH:source}});
  assert.equal(audioBuild.status,0,audioBuild.stderr||audioBuild.stdout);
  const audioCatalog=await scope.XStageDriveSQLite.read(new Uint8Array(fs.readFileSync(path.join(audioRoot,'DB/songs.sqlite3'))));
  const audioSong=audioCatalog.songs[0];
  assert.equal(audioSong.webSongId,'browser/'+createHash('md5').update(wave).digest('hex'));
  assert.equal(audioSong.audio.path,'SONGS/wave.wav');
  assert.equal(audioSong.lyrics.path,'SONGS/wave.json');
  const audioRegenerated=await scope.XStageDriveSQLite.create('snapshot',audioCatalog.songs,[],'audio-online');
  const audioDb=new SQL.Database(audioRegenerated);
  assert.equal(audioDb.exec('SELECT kind FROM songs')[0].values[0][0],'AUDIO');
  audioDb.close();
  console.log('PASS: synthetic PCM WAV + original timed JSON round-trip PC/Online');
  // Move only the portable library: no absolute path or optional SoundFont
  // directory may be required, including after Online re-exports the DB.
  const moved=path.join(temp,'คลังเพลง ย้ายเครื่อง');
  fs.mkdirSync(path.join(moved,'DB'),{recursive:true});
  const movedSongs=path.join(moved,'SONGS','MIDI','XMID','1');
  fs.mkdirSync(movedSongs,{recursive:true});
  for(const file of fs.readdirSync(directory))
    fs.copyFileSync(path.join(directory,file),path.join(movedSongs,file));
  assert.ok(fs.statSync(path.join(moved,'SONGS')).isDirectory());
  assert.ok(fs.statSync(path.join(moved,'DB')).isDirectory());
  const movedDb=path.join(moved,'DB/songs.sqlite3');
  const verifyMoved=[
    "import sys",
    "from pathlib import Path",
    "from karaoke.shared_song_library import SharedSongLibrary",
    "root=Path(sys.argv[1]).resolve(strict=True)",
    "assert (root/\'SONGS\').is_dir() and (root/\'DB\').is_dir(), (str(root), list(root.iterdir()))",
    "pc=SharedSongLibrary(root,{})",
    "assert pc.count()==2",
    "rows=pc.search('เพลง')",
    "assert len(rows)==2",
    "assert all(Path(pc.get(row['id'])['path']).is_relative_to(root/'SONGS') for row in rows)",
    "assert all(Path(pc.get(row['id'])['path']).is_file() for row in rows)"
  ].join('\n');
  for(const bytes of [dbBytes,regenerated]){
    fs.writeFileSync(movedDb,bytes);
    const movedResult=spawnSync(python,['-c',verifyMoved,moved],{
      encoding:'utf8',env:{...process.env,PYTHONPATH:source}});
    assert.equal(movedResult.status,0,movedResult.stderr||movedResult.stdout||String(movedResult.error));
  }
  // Raw KAR uses the same browser/midi/MD5 identity and schema as Online.
  const karRoot=path.join(temp,'Original KAR library');
  for(const dir of ['SONGS/MIDI/KAR','DB','SOUNDFONT'])
    fs.mkdirSync(path.join(karRoot,dir),{recursive:true});
  const meta=text=>{const b=Buffer.from(text,'ascii');return Buffer.concat([Buffer.from([0,255,1,b.length]),b]);};
  const karEvents=Buffer.concat([meta('@KMIDI KARAOKE FILE'),meta('@TKAR title'),
    meta('@TKAR artist'),meta('/Hello'),Buffer.from([0,144,60,64,96,128,60,0,0,255,47,0])]);
  const karTrack=Buffer.alloc(8);karTrack.write('MTrk');karTrack.writeUInt32BE(karEvents.length,4);
  const karBytes=Buffer.concat([midi1.subarray(0,14),karTrack,karEvents]);
  fs.writeFileSync(path.join(karRoot,'SONGS/MIDI/KAR/20001.kar'),karBytes);
  const karBuild=spawnSync(python,['-c',[
    'import sys',
    'from karaoke.shared_catalog_builder import build',
    'assert build(sys.argv[1],deduplicate=False)["accepted"]==1'
  ].join('\n'),karRoot],{encoding:'utf8',env:{...process.env,PYTHONPATH:source}});
  assert.equal(karBuild.status,0,karBuild.stderr||karBuild.stdout||String(karBuild.error));
  const karCatalog=await scope.XStageDriveSQLite.read(new Uint8Array(fs.readFileSync(path.join(karRoot,'DB/songs.sqlite3'))));
  const karSong=karCatalog.songs[0],karHash=createHash('md5').update(karBytes).digest('hex');
  assert.equal(karSong.webSongId,'browser/midi/'+karHash);
  assert.equal(karSong.sourceFormat,'KAR');
  assert.equal(karSong.midi.md5Checksum,karHash);
  assert.equal(karSong.midi.path,'SONGS/MIDI/KAR/20001.kar');
  const karRoundtrip=await scope.XStageDriveSQLite.create('snapshot',karCatalog.songs,[],'kar-roundtrip');
  assert.equal((await scope.XStageDriveSQLite.read(karRoundtrip)).songs[0].webSongId,karSong.webSongId);
  // MIDI+JSON is an independent physical pair with portable SMF identity.
  const pairRoot=path.join(temp,'Original MIDI pair');
  for(const dir of ['SONGS/MIDI/MID','DB','SOUNDFONT'])
    fs.mkdirSync(path.join(pairRoot,dir),{recursive:true});
  const pairMidi=path.join(pairRoot,'SONGS/MIDI/MID/30001.mid');
  fs.writeFileSync(pairMidi,karBytes);
  const pairDoc=JSON.stringify({schemaVersion:1,songCode:'30001',
    title:'MIDI pair',artist:'Artist',lines:[{startTime:0,endTime:1,text:'Hello'}]});
  fs.writeFileSync(pairMidi.replace(/\.mid$/,'.json'),pairDoc);
  const pairBuild=spawnSync(python,['-c',[
    'import sys',
    'from karaoke.shared_catalog_builder import build',
    'assert build(sys.argv[1],deduplicate=False)["accepted"]==1'
  ].join('\n'),pairRoot],{encoding:'utf8',env:{...process.env,PYTHONPATH:source}});
  assert.equal(pairBuild.status,0,pairBuild.stderr||pairBuild.stdout||String(pairBuild.error));
  const pairCatalog=await scope.XStageDriveSQLite.read(new Uint8Array(fs.readFileSync(path.join(pairRoot,'DB/songs.sqlite3'))));
  const pairSong=pairCatalog.songs[0];
  assert.equal(pairSong.webSongId,'browser/midi/'+karHash);
  assert.equal(pairSong.sourceFormat,'SMF');
  assert.equal(pairSong.lyrics.md5Checksum,createHash('md5').update(pairDoc).digest('hex'));
  assert.equal(pairSong.lyrics.path,'SONGS/MIDI/MID/30001.json');
  const pairRoundtrip=await scope.XStageDriveSQLite.create('snapshot',pairCatalog.songs,[],'pair-roundtrip');
  assert.equal((await scope.XStageDriveSQLite.read(pairRoundtrip)).songs[0].webSongId,pairSong.webSongId);
  // Raw NCN trio and bare MIDI use the portable snapshot without generated files.
  const ncnRoot=path.join(temp,'Original NCN library');
  for(const dir of ['SONGS/MIDI/NCN/SONG/4','SONGS/MIDI/NCN/LYR/4','SONGS/MIDI/NCN/CUR/4','DB','SOUNDFONT'])
    fs.mkdirSync(path.join(ncnRoot,dir),{recursive:true});
  fs.writeFileSync(path.join(ncnRoot,'SONGS/MIDI/NCN/SONG/4/40001.mid'),karBytes);
  const rawLyr=Buffer.from('Title\nArtist\nC\n.\nHI\n','ascii');
  const rawCur=Buffer.from([0,0,0,0,24,0]);
  fs.writeFileSync(path.join(ncnRoot,'SONGS/MIDI/NCN/LYR/4/40001.lyr'),rawLyr);
  fs.writeFileSync(path.join(ncnRoot,'SONGS/MIDI/NCN/CUR/4/40001.cur'),rawCur);
  const ncnBuild=spawnSync(python,['-c',[
    'import sys',
    'from karaoke.shared_catalog_builder import build',
    'assert build(sys.argv[1],deduplicate=False)["accepted"]==1'
  ].join('\n'),ncnRoot],{encoding:'utf8',env:{...process.env,PYTHONPATH:source}});
  assert.equal(ncnBuild.status,0,ncnBuild.stderr||ncnBuild.stdout||String(ncnBuild.error));
  const ncnCatalog=await scope.XStageDriveSQLite.read(new Uint8Array(fs.readFileSync(path.join(ncnRoot,'DB/songs.sqlite3'))));
  const nativeSong=ncnCatalog.songs[0];
  assert.equal(nativeSong.webSongId,'browser/midi/'+karHash);
  assert.equal(nativeSong.sourceFormat,'NCN');
  assert.equal(nativeSong.ncnSource.lyr.md5Checksum,createHash('md5').update(rawLyr).digest('hex'));
  assert.equal(nativeSong.ncnSource.cur.path,'SONGS/MIDI/NCN/CUR/4/40001.cur');
  const ncnRoundtrip=await scope.XStageDriveSQLite.create('snapshot',ncnCatalog.songs,[],'native-ncn-roundtrip');
  assert.equal((await scope.XStageDriveSQLite.read(ncnRoundtrip)).songs[0].webSongId,nativeSong.webSongId);
  // Full nested path must survive Web serialization without truncation.
  const longRelative=Array(12).fill('ก'.repeat(90)).join('/')+'/10001.xmid';
  const original=catalog.songs[0];
  const longSong={...original,originalRelativePath:longRelative,
    xmid:{...original.xmid,path:'SONGS/'+longRelative}};
  const longDb=await scope.XStageDriveSQLite.create('snapshot',[longSong]);
  assert.equal((await scope.XStageDriveSQLite.read(longDb)).songs[0].originalRelativePath,longRelative);
  // Matching but unsafe payload/path pairs must not pass the shared reader.
  for(const bad of ['../outside.xmid','nested//song.xmid','C:/song.xmid','nested/./song.xmid','nested/']){
    const badSong={...original,originalRelativePath:bad,xmid:{...original.xmid,path:'SONGS/'+bad}};
    await assert.rejects(scope.XStageDriveSQLite.create('snapshot',[badSong]));
    const altered=new SQL.Database(regenerated);
    altered.run('UPDATE songs SET path=?,original_relative_path=?,payload=? WHERE web_song_id=?',
      ['SONGS/'+bad,bad,JSON.stringify(badSong),original.webSongId]);
    const alteredBytes=altered.export();altered.close();
    await assert.rejects(scope.XStageDriveSQLite.read(alteredBytes));
  }
  const wrongBase=new SQL.Database(regenerated);
  wrongBase.run("UPDATE catalog_meta SET value='OTHER' WHERE key='pathBase'");
  const wrongBytes=wrongBase.export();wrongBase.close();
  await assert.rejects(scope.XStageDriveSQLite.read(wrongBytes));
  // Separate PC and Drive roots: copy by the DB's exact relative path,
  // never flatten or deduplicate across different destination paths.
  const syncRoot=path.join(temp,'Separate Drive Library');
  fs.mkdirSync(path.join(syncRoot,'SONGS/other'),{recursive:true});
  fs.mkdirSync(path.join(syncRoot,'DB'),{recursive:true});
  fs.copyFileSync(path.join(directory,'10001.xmid'),path.join(syncRoot,'SONGS/other/same.xmid'));
  const syncScript=[
    "import sys, threading",
    "from pathlib import Path",
    "from karaoke.portable_catalog_sync import sync_catalog",
    "from karaoke.local_master import export_portable",
    "home, drive = map(Path, sys.argv[1:3])",
    "source=home/'SONGS'",
    "relative=Path('MIDI/XMID/1/10001.xmid')",
    "target=drive/'SONGS'/relative",
    "plan=sync_catalog(home,source,drive)",
    "assert plan['missing']==2 and not target.exists() and not plan['cloud_verified'],plan",
    "target.parent.mkdir(parents=True)",
    "target.write_bytes(b'conflicting user file')",
    "blocked=sync_catalog(home,source,drive,copy=True)",
    "assert blocked['conflict']==1 and blocked['copied']==0,blocked",
    "assert target.read_bytes()==b'conflicting user file'",
    "assert not (target.parent/'10002.xmid').exists()",
    "target.unlink()",
    "cancel=threading.Event(); cancel.set()",
    "try: sync_catalog(home,source,drive,copy=True,cancel=cancel)",
    "except InterruptedError: pass",
    "else: raise AssertionError('cancel ignored')",
    "assert not target.exists()",
    "result=sync_catalog(home,source,drive,copy=True)",
    "assert result['copied']==2 and not result['cloud_verified'],result",
    "assert target.read_bytes()==(source/relative).read_bytes()",
    "assert (drive/'SONGS/other/same.xmid').is_file()",
    "repeat=sync_catalog(home,source,drive,copy=True)",
    "assert repeat['identical']==2 and repeat['copied']==0,repeat",
    "assert not (drive/'DB/songs.sqlite3').exists()",
    "exported=export_portable(home,drive)",
    "assert exported==drive/'DB/songs.sqlite3'",
    "assert (home/'DB/songs.sqlite3').is_file()",
    "from karaoke.portable_catalog_sync import stage_import",
    "from karaoke.local_master import activate",
    "from karaoke.shared_song_library import SharedSongLibrary",
    "pc2=home.parent/'Independent PC App'",
    "pc2.mkdir()",
    "local_songs=home.parent/'Independent Music'",
    "import shutil",
    "shutil.copytree(source,local_songs)",
    "bad=local_songs/relative",
    "original=bad.read_bytes(); bad.write_bytes(b'wrong music')",
    "try: stage_import(pc2,local_songs,drive)",
    "except ValueError: pass",
    "else: raise AssertionError('mismatched local music accepted')",
    "assert not (pc2/'DB/.online-pending.sqlite3').exists()",
    "bad.write_bytes(original)",
    "pending=stage_import(pc2,local_songs,drive)",
    "assert not (pc2/'DB/songs.sqlite3').exists()",
    "settings={'pending_online_master':pending}",
    "activate(pc2,pc2/'data',settings,installed=True)",
    "assert Path(settings['shared_source_songs']).resolve(strict=True)==local_songs.resolve(strict=True), (settings, str(local_songs))",
    "assert not settings.get('shared_drive_root')",
    "pc=SharedSongLibrary(pc2,settings,database=pc2/'DB/songs.sqlite3')",
    "assert pc.count()==2",
    "assert all(Path(pc.get(row['id'])['path']).resolve(strict=True).is_relative_to(local_songs.resolve(strict=True)) for row in pc.search('เพลง'))",
    "assert stage_import(pc2,local_songs,drive)['generation']==pending['generation']",
    "print('PASS: separate PC/Drive sync, exact paths, conflicts, cancel, repeat, safe export and import')"
  ].join('\n');
  const syncResult=spawnSync(python,['-c',syncScript,root,syncRoot],{
    encoding:'utf8',env:{...process.env,PYTHONPATH:source}});
  assert.equal(syncResult.status,0,syncResult.stderr||syncResult.stdout||String(syncResult.error));
  assert.equal((await scope.XStageDriveSQLite.read(new Uint8Array(
    fs.readFileSync(path.join(syncRoot,'DB/songs.sqlite3'))))).songs.length,2);
  console.log(syncResult.stdout.trim());
  // Online-created rows may reference separate MIDI/audio, lyrics and video.
  // Verify every physical asset and reject conflicts before copying anything.
  const multiHome=path.join(temp,'Multi asset PC');
  const multiDrive=path.join(temp,'Multi asset Drive');
  for(const base of [multiHome,multiDrive])
    for(const dir of ['SONGS','DB','SOUNDFONT','FX'])
      fs.mkdirSync(path.join(base,dir),{recursive:true});
  const makeMedia=(relative,bytes,id)=>{
    const file=path.join(multiHome,'SONGS',relative);
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,bytes);
    return {path:'SONGS/'+relative,fileId:id,size:String(bytes.length),
      md5Checksum:createHash('md5').update(bytes).digest('hex')};
  };
  const midi=makeMedia('legacy/song.mid',midi1,'midi_file_123');
  const lyrics=makeMedia('legacy/song.json',Buffer.from('{"lyrics":[]}'),'lyrics_file_123');
  const audio=makeMedia('audio/song.mp3',Buffer.from('synthetic audio'),'audio_file_123');
  const video=makeMedia('video/song.mp4',Buffer.from('synthetic video'),'video_file_123');
  const nativeLyr=makeMedia('legacy/song.lyr',Buffer.from('synthetic NCN lyrics'),'native_lyr_123');
  const nativeCur=makeMedia('legacy/song.cur',Buffer.from('synthetic NCN cursor'),'native_cur_123');
  const multiSongs=[
    {webSongId:'multi-midi',sourceFormat:'NCN',title:'MIDI',midi,lyrics,
     ncnSource:{midi:{...midi},lyr:nativeLyr,cur:nativeCur}},
    {webSongId:'multi-audio',sourceFormat:'MP3',title:'Audio',audio,lyrics,video}
  ];
  const multiDB=path.join(multiHome,'DB/songs.sqlite3');
  const multiBytes=await scope.XStageDriveSQLite.create('snapshot',multiSongs,[],'multi-assets');
  fs.writeFileSync(multiDB,multiBytes);
  const multiTest=[
    "import sys",
    "from pathlib import Path",
    "from karaoke.portable_catalog_sync import sync_catalog",
    "home,drive=map(Path,sys.argv[1:3])",
    "source=home/'SONGS'",
    "target=drive/'SONGS'",
    "plan=sync_catalog(home,source,drive)",
    "assert plan['total']==6 and plan['missing']==6,plan",
    "conflict=target/'legacy/song.cur'",
    "conflict.parent.mkdir(parents=True)",
    "conflict.write_bytes(b'user sidecar')",
    "blocked=sync_catalog(home,source,drive,copy=True)",
    "assert blocked['conflict']==1 and blocked['copied']==0,blocked",
    "assert not (target/'legacy/song.mid').exists()",
    "assert conflict.read_bytes()==b'user sidecar'",
    "conflict.unlink()",
    "result=sync_catalog(home,source,drive,copy=True)",
    "assert result['copied']==6 and not result['cloud_verified'],result",
    "assert all((target/f.relative_to(source)).read_bytes()==f.read_bytes() for f in source.rglob('*') if f.is_file())",
    "assert sync_catalog(home,source,drive,copy=True)['identical']==6",
    "from karaoke.local_master import export_portable",
    "assert export_portable(home,drive)==drive/'DB/songs.sqlite3'",
    "print('PASS: multi-file Online catalog sync verifies all assets and preserves conflicts')"
  ].join('\n');
  const multiResult=spawnSync(python,['-c',multiTest,multiHome,multiDrive],{
    encoding:'utf8',env:{...process.env,PYTHONPATH:source}});
  assert.equal(multiResult.status,0,multiResult.stderr||multiResult.stdout||String(multiResult.error));
  console.log(multiResult.stdout.trim());
  // Reverse sync uses the same verified snapshot, and a completed file
  // remains a safe checkpoint after an interrupted transfer.
  const exportedMulti=await scope.XStageDriveSQLite.read(new Uint8Array(fs.readFileSync(path.join(multiDrive,'DB/songs.sqlite3'))));
  assert.ok(exportedMulti.songs.every(song=>song.pendingDriveLink===true));
  for(const song of exportedMulti.songs)
    for(const key of ['midi','audio','lyrics','video'])
      if(song[key])assert.equal(song[key].fileId,'','must never export stale cloud IDs');
  const nativeExport=exportedMulti.songs.find(song=>song.webSongId==='multi-midi').ncnSource;
  for(const key of ['midi','lyr','cur'])assert.equal(nativeExport[key].fileId,'','must clear native NCN IDs');
  const brokenNative={...exportedMulti.songs[0],ncnSource:{midi:nativeExport.midi,lyr:nativeExport.lyr}};
  await assert.rejects(scope.XStageDriveSQLite.create('snapshot',[brokenNative],[],'bad-native'),/NCN/);
  const republished=await scope.XStageDriveSQLite.create('snapshot',exportedMulti.songs,[],'pending-multi');
  assert.equal((await scope.XStageDriveSQLite.read(republished)).songs.length,2);
  const pullHome=path.join(temp,'Reverse PC App');
  const pullSongs=path.join(temp,'Reverse PC Songs');
  fs.mkdirSync(pullHome);fs.mkdirSync(pullSongs);
  const pullScript=[
    "import sys,threading",
    "from pathlib import Path",
    "from karaoke.portable_catalog_sync import stage_import",
    "home,source,drive=map(Path,sys.argv[1:4])",
    "pending=home/'DB/.online-pending.sqlite3'",
    "conflict=source/'legacy/song.json'",
    "conflict.parent.mkdir(parents=True)",
    "conflict.write_bytes(b'user conflict')",
    "try: stage_import(home,source,drive,pull_missing=True)",
    "except ValueError: pass",
    "else: raise AssertionError('reverse conflict ignored')",
    "assert not pending.exists() and not (source/'legacy/song.mid').exists()",
    "assert conflict.read_bytes()==b'user conflict'",
    "conflict.unlink()",
    "stop=threading.Event()",
    "def interrupt(info):",
    "    if info['copied']==1: stop.set()",
    "try: stage_import(home,source,drive,pull_missing=True,cancel=stop,progress=interrupt)",
    "except InterruptedError: pass",
    "else: raise AssertionError('reverse cancellation ignored')",
    "assert not pending.exists()",
    "assert len([f for f in source.rglob('*') if f.is_file()])==1",
    "updates=[]",
    "result=stage_import(home,source,drive,pull_missing=True,progress=updates.append)",
    "assert pending.is_file() and result['generation']",
    "assert updates[-1]['identical']==1 and updates[-1]['copied']==5,updates",
    "assert all((source/f.relative_to(drive/'SONGS')).read_bytes()==f.read_bytes() for f in (drive/'SONGS').rglob('*') if f.is_file())",
    "assert not (home/'DB/songs.sqlite3').exists()",
    "print('PASS: reverse transfer, conflict protection, interruption and incremental resume')"
  ].join('\n');
  const pullResult=spawnSync(python,['-c',pullScript,pullHome,pullSongs,multiDrive],{
    encoding:'utf8',env:{...process.env,PYTHONPATH:source}});
  assert.equal(pullResult.status,0,pullResult.stderr||pullResult.stdout||String(pullResult.error));
  console.log(pullResult.stdout.trim());
  // Malformed sidecar metadata must not be silently ignored.
  const invalid=new SQL.Database(multiBytes);
  invalid.run('UPDATE songs SET payload=? WHERE web_song_id=?',[
    JSON.stringify({...multiSongs[0],ncnSource:{...multiSongs[0].ncnSource,cur:{...nativeCur,path:'SONGS/../outside.cur'}}}),'multi-midi']);
  fs.writeFileSync(multiDB,invalid.export());invalid.close();
  const reject=spawnSync(python,['-c',[
    "import sys",
    "from pathlib import Path",
    "from karaoke.portable_catalog_sync import sync_catalog",
    "home,drive=map(Path,sys.argv[1:3])",
    "try: sync_catalog(home,home/'SONGS',drive,copy=True)",
    "except ValueError: pass",
    "else: raise AssertionError('unsafe sidecar accepted')"
  ].join('\n'),multiHome,multiDrive],{encoding:'utf8',env:{...process.env,PYTHONPATH:source}});
  assert.equal(reject.status,0,reject.stderr||reject.stdout||String(reject.error));
  const sqlite=new SQL.Database(dbBytes);
  assert.equal(sqlite.exec('PRAGMA quick_check(1)')[0].values[0][0],'ok');
  sqlite.close();
  assert.equal(fs.readdirSync(path.join(root,'DB')).length,1);
  console.log('PASS: Karaoke PC creates real shared SQLite, Online reads and republishes it, 2 songs match, duplicate MIDI is rejected');
}finally{
  fs.rmSync(temp,{recursive:true,force:true});
}
