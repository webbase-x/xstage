// Mock cloud ACLs and the mounted/native boundaries; use the production
// invitation, root authorization, revision, browser SQLite and PC readers.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import initSqlJs from 'sql.js';

const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const app=read('app.js');
function segment(a,b){
  const start=app.indexOf(a),end=app.indexOf(b,start+a.length);
  assert.ok(start>=0&&end>start,a);
  return app.slice(start,end);
}
const rootId='matrixRoot123',dbId='matrixDB123',fileId='matrixFile123';
const owner='owner-token',reader='reader-token',email='reader@example.test';
const source=fileURLToPath(new URL('../windows-pc/source/',import.meta.url));
const python=process.env.PYTHON||(process.platform==='win32'?'python':'python3');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'xstage-share-matrix-'));
const mount=path.join(temp,'My Drive'),root=path.join(mount,'Library');
const marker=path.join(root,'xstage-smart-share-profile-v1.json'),snapshot=path.join(root,'DB','songs.sqlite3');
const digest=b=>createHash('md5').update(b).digest('hex');
function pc(code,...args){
  const result=spawnSync(python,['-c',code,...args],{encoding:'utf8',env:{...process.env,PYTHONPATH:source,PYTHONUTF8:'1'}});
  assert.equal(result.status,0,result.stderr||result.stdout||String(result.error));
  return result.stdout.trim();
}
try{
  fs.mkdirSync(path.join(root,'DB'),{recursive:true});fs.mkdirSync(path.join(root,'SONGS'),{recursive:true});
  const SQL=await initSqlJs();
  const scope={initSqlJs:async()=>SQL,Uint8Array,ArrayBuffer,Blob,TextEncoder,console};
  scope.window=scope;
  vm.runInNewContext(read('drive-sqlite.js'),scope);
  const codec=scope.XStageDriveSQLite;
  const midi=Buffer.from([0x4d,0x54,0x68,0x64,0,0,0,6,0,0,0,1,0,96,0x4d,0x54,0x72,0x6b,0,0,0,4,0,0xff,0x2f,0]);
  fs.writeFileSync(path.join(root,'SONGS','10001.mid'),midi);
  const song={webSongId:'matrix-song',code:'10001',title:'ทดสอบหนึ่ง',artist:'ศิลปิน',sourceFormat:'MIDI',
    midi:{fileId:'midi123',path:'SONGS/10001.mid',size:midi.length,md5Checksum:digest(midi)}};
  const versions=await Promise.all(['first','second'].map((generation,i)=>
    codec.create('snapshot',[{...song,title:i?'ทดสอบแก้ไข':song.title}],[],generation)));
  let revision=0,grant=null,posts=0,downloads=0,profile={};
  const response=(body,status=200)=>({ok:status>=200&&status<300,status,json:async()=>body});
  const access=token=>token===owner||(token===reader&&grant?.role==='reader');
  const bytes=()=>versions[revision];
  const meta=()=>({id:fileId,name:'songs.sqlite3',md5Checksum:digest(bytes()),size:bytes().length});
  const state={token:owner,accountSub:'owner-sub',libraryRootId:rootId,libraryRootOwnedByMe:true,libraryRootCanShare:true,
    visualScale:1,authId:1,catalogCache:new Map()};
  const driveError=(status)=>Object.assign(Error('Drive HTTP '+status),{driveStatus:status});
  const requestHeaders=token=>({Authorization:'Bearer '+token});
  async function googleFetch(raw,options){
    const url=new URL(raw),token=options.headers.Authorization.slice(7);
    assert.equal(url.origin,'https://www.googleapis.com');
    const base='/drive/v3/files/'+rootId;
    if(url.pathname===base+'/permissions'){
      assert.equal(token,owner);
      if(options.method==='POST'){
        assert.equal(grant,null,'A second grant must not be created');
        const body=JSON.parse(options.body);
        assert.deepEqual(body,{type:'user',role:'reader',emailAddress:email});
        posts++;grant={...body,id:'permission123'};return response(grant);
      }
      assert.equal(options.method,undefined);
      return response({permissions:grant?[grant]:[]});
    }
    assert.equal(url.pathname,base,'Never inspect another Drive root');
    if(!access(token))return response({},403);
    return response({id:rootId,mimeType:'application/vnd.google-apps.folder',ownedByMe:token===owner,
      capabilities:{canShare:token===owner}});
  }
  async function driveList(query,token){
    if(query.includes('sharedWithMe = true'))return access(token)&&token===reader?[{id:rootId,ownedByMe:false}]:[];
    if(!access(token))throw driveError(403);
    if(query.includes("'"+rootId+"' in parents")&&query.includes("name='DB'"))return [{id:dbId}];
    if(query.includes("'"+dbId+"' in parents")&&query.includes("name='songs.sqlite3'"))return [meta()];
    throw Error('Unexpected Drive query: '+query);
  }
  const window={XStageDriveSQLite:codec};
  const ctx={window,state,URL,URLSearchParams,Uint8Array,TextEncoder,Response,DOMException,console,
    setTimeout,clearTimeout,crypto:{randomUUID},isRetiredDriveRoot:()=>false,googleFetch,requestHeaders,driveError,driveList,
    ui:{volume:{value:'65'},speed:{value:'1'},repeat:{checked:false}},
    validShareEmail:value=>value===email,
    smartShareWriteProfile:async(id,token,value,same)=>{
      assert.equal(id,rootId);assert.equal(token,owner);assert.ok(same());profile=value;
      fs.writeFileSync(marker,JSON.stringify({schema:'xstage-smart-share-v1',root:id,profile}));
    },
    privateFile:async(id,token)=>{assert.equal(id,fileId);if(!access(token))throw driveError(403);downloads++;return new Response(bytes());},
    loadCatalogPiece:async()=>null,saveCatalogPiece:async()=>{}};
  // Use the same MD5 implementation used by the Web download gate.
  vm.runInNewContext(read('cloud-import-core.js'),{window,Blob,TextDecoder,TextEncoder,console});
  vm.createContext(ctx);
  const api=vm.runInContext(
    segment('async function selectedDriveRootById(','async function privateFile(')+
    segment('function smartShareRootFromUrl(','const SMART_SHARE_PROFILE_NAME=')+
    segment('async function smartShareDiscoverUnmarkedRoots(','async function smartShareProfileFile(')+
    segment('async function verifyExistingWebLibrary(','async function openSharedLibraryPicker(')+
    segment('async function smartShareExistingPermission(','// Explicit, operation-local Gmail')+
    segment('async function readCatalogBytes(','// The canonical database stays')+
    segment('const nativeCatalogRequests=new Map();','function resetNativeCatalogClient(')+
    segment('function directCatalogPointer(','async function pollPublishedCatalog(')+
    ';({smartShareRootFromUrl,smartShareReadInvitation,smartShareDiscoverUnmarkedRoots,shareLibraryWithEmail,smartShareRootAccess,activeDriveCatalog,catalogRevisionStillPublished,readPublishedCatalog,stageNativeCatalog})',ctx);
  const nativeSource=read('android-tv/app/src/main/java/com/webbasex/xstage/MainActivity.java');
  assert.match(nativeSource,/public void openInvitationBrowser\(String rootId\)[\s\S]*?appendQueryParameter\("sharedLibrary", rootId\)/);
  let nativeCached='',nativeTransfers=0;
  window.XStageAndroid={catalogActivate:()=>true,catalogSearch:()=>'',catalogLookup:()=>'',catalogRandom:()=>'',
    catalogOpen(id,sub,selected,db,file){
      assert.deepEqual([sub,selected,db,file],['reader-sub',rootId,dbId,fileId]);
      if(!access(reader)){window.XStageNativeCatalogEvent(id,'error',JSON.stringify({error:'revoked'}));return;}
      const current=digest(bytes())+'-'+bytes().length;
      if(current!==nativeCached){nativeCached=current;nativeTransfers++;}
      codec.read(bytes()).then(data=>window.XStageNativeCatalogEvent(id,'ready',
        JSON.stringify({capability:'mock-verified-native',revision:current,count:data.songs.length})));
    }};
  const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  const pcLink=()=>pc('from karaoke.shared_drive_layout import sharing_browser_url; import sys; print(sharing_browser_url(sys.argv[1]))',rootId);
  const pcRead=()=>JSON.parse(pc(
    'import json,sys; from pathlib import Path; from unittest.mock import patch; from karaoke.library_setup import discover_shared_drive_libraries,validate_discovered_drive_library; from karaoke.drive_online_catalog import search; root=validate_discovered_drive_library(sys.argv[1],sys.argv[2]); mock=patch("karaoke.library_setup.drive_roots",return_value=[root.parent]); mock.start(); assert dict(discover_shared_drive_libraries())=={str(root):sys.argv[2]}; mock.stop(); print(json.dumps(search(root),ensure_ascii=False))',root,rootId));
  for(const sender of ['PC','WEB','APK'])for(const recipient of ['PC','WEB','APK']){
    revision=0;grant=null;posts=0;downloads=0;nativeCached='';nativeTransfers=0;state.catalogCache.clear();
    fs.writeFileSync(snapshot,bytes());
    // PC delegates Gmail authorization to the Web route; APK shares through
    // the hosted JS and opens the identical root in the system browser.
    // Actual Gmail consent/send has its own smart-share regression suite.
    if(sender==='PC')assert.equal(api.smartShareRootFromUrl(pcLink()),rootId);
    if(sender==='APK')assert.equal(api.smartShareRootFromUrl('https://webbase-x.github.io/xstage/karaoke.html?sharedLibrary='+rootId),rootId);
    const first=await api.shareLibraryWithEmail(email);
    assert.equal(first.alreadyShared,false);assert.equal(posts,1);
    const invitation=api.smartShareReadInvitation(first.invitation,storage);
    assert.equal(invitation.root,rootId);assert.equal(invitation.profile.volume,65);
    assert.equal((await api.shareLibraryWithEmail(email)).alreadyShared,true);assert.equal(posts,1);
    assert.deepEqual(JSON.parse(JSON.stringify(profile)),{volume:65,speed:1,repeat:false,visualScale:1});
    assert.equal(await api.smartShareRootAccess(rootId,reader),true);
    assert.deepEqual(Array.from(await api.smartShareDiscoverUnmarkedRoots(reader,[],()=>true),x=>x.id),[rootId]);
    const pointer=(await api.activeDriveCatalog(dbId,reader)).pointer;
    const get=async p=>{
      if(recipient==='PC'){assert.ok(access(reader));return pcRead()[0];}
      if(recipient==='WEB')return (await api.readPublishedCatalog(p,reader,{sub:'reader-sub'})).songs[0];
      const native=await api.stageNativeCatalog(p,'reader-sub',rootId,dbId);
      assert.equal(native.count,1);assert.equal(native.revision,p.contentMD5+'-'+p.contentBytes);
      return (await codec.read(bytes())).songs[0];
    };
    assert.equal((await get(pointer)).code,'10001');
    assert.equal((await get(pointer)).title,'ทดสอบหนึ่ง');
    if(recipient==='WEB')assert.equal(downloads,1);
    if(recipient==='APK')assert.equal(nativeTransfers,1);
    revision=1;fs.writeFileSync(snapshot,bytes());
    assert.equal(await api.catalogRevisionStillPublished(rootId,dbId,pointer,reader),false);
    const updated=(await api.activeDriveCatalog(dbId,reader)).pointer;
    assert.notEqual(updated.generation,pointer.generation);
    const result=await get(updated);
    assert.equal(result.title,'ทดสอบแก้ไข');assert.equal(result.webSongId||result.web_song_id,'matrix-song');
    if(recipient==='WEB')assert.equal(downloads,2);
    if(recipient==='APK')assert.equal(nativeTransfers,2);
    // Mock Drive Desktop removes the *mount*, not user files; no physical
    // PC/TV or real Google account is claimed by this simulation.
    grant=null;assert.equal(await api.smartShareRootAccess(rootId,reader),false);
    assert.equal((await api.smartShareDiscoverUnmarkedRoots(reader,[],()=>true)).length,0);
    if(recipient==='PC'){
      const detached=path.join(temp,'detached');
      fs.renameSync(root,detached);
      try{pc('import sys; from karaoke.library_setup import validate_discovered_drive_library;\ntry: validate_discovered_drive_library(sys.argv[1],sys.argv[2])\nexcept ValueError: pass\nelse: raise AssertionError("revoked mount accepted")',root,rootId);}
      finally{fs.renameSync(detached,root);}
    }else if(recipient==='APK')await assert.rejects(api.stageNativeCatalog(updated,'reader-sub',rootId,dbId),/revoked/);
    assert.equal(posts,1);
    assert.deepEqual(fs.readdirSync(path.join(root,'DB')),['songs.sqlite3']);
    assert.equal(digest(fs.readFileSync(snapshot)),updated.contentMD5);
    console.log('PASS-SIMULATION: '+sender+' → '+recipient+' • one retained ACL, same SQLite ID, revision, cache, revoked root');
  }
}finally{fs.rmSync(temp,{recursive:true,force:true});}
