import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const root=process.cwd(),port=18765,base='http://127.0.0.1:'+port;
const server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});
let browser;
const shots={};
const dir='assets/app-previews';
try{
 for(let i=0;i<60;i++){try{if((await fetch(base)).ok)break;}catch{} await new Promise(r=>setTimeout(r,250));}
 browser=await chromium.launch({headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1,locale:'th-TH'});
 // Use only the checked-out public app. No account, camera, mic, external APIs or telemetry.
 await context.route('**/*',route=>{const u=new URL(route.request().url());return u.origin===base||u.protocol==='data:'||u.protocol==='blob:'?route.continue():route.abort();});
 const page=await context.newPage();
 await page.goto(base+'/',{waitUntil:'domcontentloaded'});
 await page.locator('.card-preview-gallery').first().waitFor();
 assert.equal(await page.locator('.app-card[data-app]').count(),15);
 assert.equal(await page.locator('.card-preview-gallery').count(),15);
 await page.locator('.app-card[data-app="timeflow"] a[href="./timeflow/"]').first().waitFor();
 await page.locator('.app-card[data-app="timeasset"] .preview-thumb').click();
 await page.locator('.app-preview-dialog[open]').waitFor();
 await page.locator('.preview-close').click();
 await page.locator('.app-card[data-app="timeasset"] .app-detail-link').click();
 await page.locator('#detail-gallery .preview-tile').first().waitFor();
 assert.ok(await page.locator('#detail-gallery .preview-tile').count()>=2);
 assert.equal(await page.locator('#detail-actions a.primary').count(),0,'do not bypass owner download gate');
 await page.setViewportSize({width:390,height:844});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true,'mobile horizontal overflow');
 await page.goto(base+'/',{waitUntil:'domcontentloaded'});
 await page.locator('.card-preview-gallery').first().waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true,'mobile catalog overflow');
 await page.locator('#app-search').fill('ลงเวลา');
 const timeFlow=page.locator('.app-card[data-app="timeflow"]');
 await timeFlow.locator('.preview-more').click();
 await page.locator('#app-detail').waitFor();
 assert.equal(await page.locator('#detail-title').innerText(),'X-Stage TimeFlow');
 assert.equal(await page.locator('#detail-actions a.primary').getAttribute('href'),'./timeflow/');
 await page.locator('#detail-actions a.primary').click();
 await page.waitForURL(base+'/timeflow/');
 await page.locator('#login:not([inert])').waitFor();
 await page.locator('[data-act="help"]').click();
 await page.locator('#modal[open]').waitFor();
 await page.close();
 await fs.mkdir(dir,{recursive:true});
 const specs=[
  ['apps-portal','/','หน้ารวมแอปจากเว็บไซต์ (มุมมองมือถือ)',390,844,'#catalog','portal-catalog'],
  ['timeflow','/timeflow/','หน้าจอเข้าสู่ระบบ X-Stage TimeFlow',1440,900,'#welcome','timeflow-login'],
  ['karaoke-web','/karaoke.html','หน้าจอเริ่มต้น Karaoke Online',1440,900,null,'karaoke-web-start'],
  ['ag06-studio','/ag06/','หน้าจอมิกเซอร์บนเว็บ Audio Studio',1440,900,null,'audio-studio'],
  ['studio-pro','/songstudio-plus/web/','หน้าเว็บตัวอย่าง Song Studio Pro (ไม่ใช่ EXE)',1440,900,null,'studio-web'],
  ['cctv-cloud','/cctv-cloud/','หน้าเว็บทดลอง CCTV Cloud',1440,900,null,'cctv-web'],
  ['file-share','/file-share/','หน้าเว็บ File Share (ไม่ใช่ APK)',1440,900,null,'file-share-web']
 ];
 for(const [id,url,title,width,height,selector,name] of specs){
  const p=await context.newPage();
  const localErrors=[],pageErrors=[];
  p.on('response',response=>{if(response.url().startsWith(base)&&response.status()>=400)localErrors.push(response.status()+' '+response.url());});
  p.on('pageerror',error=>pageErrors.push(String(error)));
  try{
   await p.setViewportSize({width,height});
   const res=await p.goto(base+url,{waitUntil:'domcontentloaded',timeout:30000});
   if(!res?.ok())throw Error('HTTP '+res?.status());
   await p.locator('body').waitFor({state:'visible'});
   await p.evaluate(async()=>{if(document.fonts)await document.fonts.ready;});
   await p.waitForTimeout(900);
   if((await p.locator('body').innerText()).trim().length<30)throw Error('screen empty');
   if(id==='timeflow'){
    assert.match(await p.title(),/^X-Stage TimeFlow/);
    await p.locator('#login').waitFor();
    const manifest=await p.evaluate(async()=>await(await fetch('app.webmanifest')).json());
    assert.equal(manifest.name,'X-Stage TimeFlow');
    assert.equal(manifest.scope,'/xstage/timeflow/');
    const workerScope=await p.evaluate(()=>Promise.race([
     navigator.serviceWorker.ready.then(reg=>reg.scope),new Promise(resolve=>setTimeout(()=>resolve(''),15000))
    ]));
    assert.ok(workerScope.endsWith('/timeflow/'),'service worker scope must stay within TimeFlow');
    await p.setViewportSize({width:390,height:844});
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true,'TimeFlow mobile horizontal overflow');
    await p.setViewportSize({width,height});
   }
   if(localErrors.length)throw Error('local static assets failed: '+localErrors.join('; '));
   if(pageErrors.length)throw Error('browser JavaScript errors: '+pageErrors.join('; '));
   const path=dir+'/'+name+'.png';
   if(selector){await p.locator(selector).scrollIntoViewIfNeeded();await p.evaluate(()=>window.scrollBy(0,-70));}
   await p.screenshot({path,animations:'disabled',fullPage:false});
   shots[id]=[{title,path}];
   console.log('Captured',id,path);
  }catch(e){console.warn('No real screenshot for',id,String(e));}
  finally{await p.close();}
 }
 assert.ok(shots['apps-portal']&&shots['timeflow']&&shots['ag06-studio']&&shots['cctv-cloud'],'expected actual web previews missing');
 await fs.writeFile(dir+'/screenshots.json',JSON.stringify(shots,null,2)+'\n');
 console.log('PASS: responsive preview gallery and guest download gate');
}finally{if(browser)await browser.close();server.kill();}
