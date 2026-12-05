import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const font=readFileSync(new URL('../browser-midi.js',import.meta.url),'utf8');
const bank=font.slice(font.indexOf('async function saveDiskFont('),font.indexOf('function fontStatus('));
assert.match(bank,/store\.clear\(\);\s*return store\.put\(bytes,key\)/,'only one persisted bank; clear and put in same transaction');
const switcher=font.slice(font.indexOf('const generation=++switchGeneration;'),font.indexOf('const generation=++switchGeneration;')+1400);
assert.doesNotMatch(switcher,/store\.clear\(/,'do not delete existing bank before new download');
assert.match(font,/if\(removeLocal\)try\{await fontDisk/,'automatic recovery preserves bank');
assert.match(app,/code:'CATALOG_TOO_LARGE'/);
assert.match(app,/if\(androidTvCatalogRetryPending && state\.token && state\.accountSub\)/);
const retryPolicy=app.match(/if \(androidTvCatalogRetryPending\|\|state\.nativeCatalogSetupRequired\) reuseExistingSession=false;/);
assert.ok(retryPolicy,'catalog retry must bypass stale reuse for both native retry and setup required');
const reusePolicy=new Function('androidTvCatalogRetryPending','state','reuseExistingSession',retryPolicy[0]+'return reuseExistingSession;');
for(const [retry,setup,reuse,expected] of [[true,false,true,false],[false,true,true,false],[true,true,true,false],[false,false,true,true],[false,false,false,false]]){
  assert.equal(reusePolicy(retry,{nativeCatalogSetupRequired:setup},reuse),expected);
}
console.log('One-bank persistence and catalog retry source contracts passed');

assert.match(app,/function savePersistentQueue\(\)/);
assert.match(app,/function restorePersistentQueue\(\)/);
assert.match(app,/next===state\.queuePreload\.song/);
assert.match(app,/state\.queuePreloadSkipped\.clear\(\);\s*state\.diskQueueFailed\.clear\(\);\s*state\.medleyPreloadRetryAt=0/);

// Native warm startup is optional on older APKs. Execute the real startup
// branch with a mocked native bridge instead of depending on whitespace.
const from=app.indexOf('    if(nativeCatalogBridgeAvailable()){',app.indexOf('const pointer=directCatalogPointer(canonical[0]);'));
const to=app.indexOf('    if(!instant)showCatalogLoading',from);
assert.ok(from>=0&&to>from);
const source=app.slice(from,to);
const warmStart=new Function('ctx','return async function(){with(ctx){'+source+'}}') ;
for(const scenario of ['same','changed','missing','denied','legacy','switched','empty']){
  const events=[];
  const pointer={generation:'cloud-new',contentMD5:'abc',contentBytes:123,catalogFileId:'file'};
  const cached={capability:'old',count:scenario==='empty'?0:10,revision:scenario==='same'?'abc-123':'old-100',fromDisk:true};
  const fresh={capability:'new',count:20,revision:'abc-123',fromDisk:false};
  const ctx={pointer,account:{sub:'owner'},root:{id:'root'},dbId:'db',authId:1,
    state:{authId:1,libraryRootId:'root'},
    window:{XStageAndroid:scenario==='legacy'?{}:{catalogOpenCached(){}}},
    nativeCatalogBridgeAvailable:()=>true,
    stageNativeCatalog:async(p,sub,root,db,progress,cachedOnly)=>{
      assert.equal(sub,'owner');assert.equal(root,'root');assert.equal(db,'db');
      events.push(cachedOnly?'warm':'download');
      if(cachedOnly){
        if(scenario==='switched')ctx.state.authId++;
        if(scenario==='denied')throw Error('access denied');
        if(scenario==='missing')throw Error('no cache');
        return cached;
      }
      if(scenario==='denied')throw Error('access denied');
      return fresh;
    },
    activateNativeCatalog:(data,p)=>events.push('activate:'+data.capability+':'+p.generation),
    restorePersistentQueue(){},renderSongs(){},renderQueue(){},
    ui:{libraryState:{},search:{focus(){}}},libraryLabel:()=> 'root',
    hideCatalogLoading:()=>events.push('hide'),showCatalogLoading:()=>events.push('loading'),
    setAndroidTvStageAccess:()=>events.push('access'),setStatus(){},num:String,
    restorePlaybackAfterReload:async()=>{},readPlaybackResumeState:()=>null,
    setTimeout:fn=>fn(),pollPublishedCatalog:()=>events.push('poll'),
    console:{info(){}}
  };
  if(scenario==='denied'){
    await assert.rejects(warmStart(ctx)(),/access denied/);
    assert.ok(!events.some(e=>e.startsWith('activate:')||e==='access'));
    continue;
  }
  await warmStart(ctx)();
  if(scenario==='switched'){assert.deepEqual(events,['warm']);continue;}
  if(scenario==='same'||scenario==='changed'){
    assert.ok(events.includes('activate:old:'+(scenario==='same'?'cloud-new':'local:old-100')));
    assert.ok(!events.includes('download'));
    assert.equal(events.includes('poll'),scenario==='changed');
    if(scenario==='changed')assert.ok(events.indexOf('access')<events.indexOf('poll'));
  }else{
    assert.ok(events.includes('download'));
    assert.ok(events.includes('activate:new:cloud-new'));
    assert.ok(!events.some(e=>e.startsWith('activate:old')));
  }
}
console.log('Native startup: cached, changed, missing, denied, legacy, account switch and empty-cache scenarios passed');
assert.match(app,/state\.nativeCatalog&&songs===state\.songs\)return nativeCatalogPager/);
assert.match(app,/nativeCatalogQuery\('catalogSearch',term,offset\)/);
assert.match(app,/state\.nativeCatalog\?null:new Map/);
const nativeStore=readFileSync(new URL('../android-tv/app/src/main/java/com/webbasex/xstage/NativeCatalogStore.java',import.meta.url),'utf8');
assert.match(nativeStore,/setRequestProperty\("Range", "bytes=" \+ existing \+ "-"\)/);
assert.match(nativeStore,/status == 206/);
assert.match(nativeStore,/getHeaderField\("Content-Range"\)/);
assert.match(nativeStore,/new FileOutputStream\(target, existing > 0\)/);

assert.match(nativeStore,/verifySource\(token, sub, root, dbId, fileId\);\s*SQLiteDatabase db = openVerified\(chosen, false\)/,'warm cache still verifies live account and file access');
assert.match(nativeStore,/require\(count > 0, "Catalog contains no playable songs"\)/);
assert.match(nativeStore,/if \(warmCache\) return;/,'retain newer partial transfer');
assert.match(nativeStore,/Os\.rename\(temp\.getAbsolutePath\(\), target\.getAbsolutePath\(\)\)/);
