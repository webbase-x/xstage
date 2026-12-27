import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const base = 'https://webbase-x.github.io/xstage/timeflow/';
const files = [
  'index.html', 'api.js', 'app.js', 'app.webmanifest',
  'buddhist.js', 'day.js', 'icons.js', 'logic.js',
  'reports.css', 'reports.js', 'settings.js', 'style.css',
  'sw.js', 'views.js',
  'assets/GPL-2.txt', 'assets/OFL.txt',
  'assets/NotoSansThai-Bold.ttf', 'assets/NotoSansThai-Regular.ttf',
  'assets/thsarabunnew-bold.ttf', 'assets/thsarabunnew.ttf',
  'assets/icon-192.png', 'assets/icon-512.png',
  'assets/mark.svg', 'assets/songkhla.svg'
];

const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'th-TH'
  });
  const page = await context.newPage();
  const failures = [];
  const pageErrors = [];
  page.on('response', response => {
    if (response.url().startsWith(base) && response.status() >= 400) {
      failures.push(response.status() + ' ' + response.url());
    }
  });
  page.on('pageerror', error => pageErrors.push(String(error)));

  let main = null;
  let ready = false;
  let lastNavigationError = null;
  const expectedWorker = readFileSync('timeflow/sw.js','utf8').trim();
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      const deployed = await context.request.get(base+'sw.js', {headers:{'Cache-Control':'no-cache'},timeout:10000});
      if (!deployed.ok() || (await deployed.text()).trim() !== expectedWorker)
        throw new Error('Waiting for the current TimeFlow version on Pages');
      main = await page.goto(base, { waitUntil: 'networkidle', timeout: 30000 });
      ready = main?.status() === 200 && /^X-Stage TimeFlow/.test(await page.title());
      if (ready) break;
    } catch (error) {
      lastNavigationError = String(error);
    }
    await page.waitForTimeout(5000);
  }
  assert.ok(ready, 'TimeFlow site must become HTTP 200 after Pages publish; last error: ' + (lastNavigationError || main?.status()));
  assert.match(await page.title(), /^X-Stage TimeFlow/);
  await page.locator('#login').waitFor({ state: 'visible' });
  await page.evaluate(async () => { if (document.fonts) await document.fonts.ready; });

  const staticResults = await page.evaluate(async paths => {
    const results = [];
    for (const path of paths) {
      try {
        const response = await fetch(path, { cache: 'no-store' });
        results.push({ path, status: response.status, ok: response.ok });
      } catch (error) {
        results.push({ path, status: 0, ok: false, error: String(error) });
      }
    }
    return results;
  }, files);
  const missing = staticResults.filter(item => !item.ok);
  assert.deepEqual(missing, [], 'all 24 migrated public files must be accessible');

  const manifest = await page.evaluate(async () => {
    const response = await fetch('app.webmanifest', { cache: 'no-store' });
    if (!response.ok) throw new Error('Manifest HTTP ' + response.status);
    return response.json();
  });
  assert.equal(manifest.name, 'X-Stage TimeFlow');
  assert.equal(manifest.id, '/xstage/timeflow/');
  assert.equal(manifest.start_url, '/xstage/timeflow/');
  assert.equal(manifest.scope, '/xstage/timeflow/');
  assert.equal(manifest.display, 'standalone');

  const worker = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return null;
    const registration = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise(resolve => setTimeout(() => resolve(null), 15000))
    ]);
    return registration ? {
      scope: registration.scope,
      state: registration.active?.state || null
    } : null;
  });
  assert.ok(worker, 'Service Worker must activate on the deployed origin');
  assert.equal(worker.scope, base, 'Service Worker scope must stay inside TimeFlow');
  assert.equal(worker.state, 'activated');

  const apiText = await page.evaluate(async () => {
    const response = await fetch('api.js', { cache: 'no-store' });
    return response.text();
  });
  const endpoint = apiText.match(/const endpoint\s*=\s*'([^']+)'/)?.[1];
  const anon = apiText.match(/const anon\s*=\s*'([^']+)'/)?.[1];
  assert.ok(endpoint && anon, 'public Supabase endpoint and anon key must be configured');

  // This anonymous invalid-session probe is deliberately read/write-free.
  // It verifies the GitHub Pages origin can pass Supabase CORS and call the
  // existing RPC without using any employee account or retrieving any data.
  const rpcProbe = await page.evaluate(async ({ endpoint, anon }) => {
    const response = await fetch(endpoint + 'timeflow', {
      method: 'POST',
      mode: 'cors',
      credentials: 'omit',
      headers: {
        'Content-Type': 'application/json',
        apikey: anon,
        Authorization: 'Bearer ' + anon
      },
      body: JSON.stringify({ op: '__xstage_migration_probe__', p: {}, token: null })
    });
    return { status: response.status, body: await response.json() };
  }, { endpoint, anon });
  assert.equal(rpcProbe.status, 200, 'Supabase RPC must accept browser CORS from GitHub Pages');
  assert.equal(rpcProbe.body?.error, 'expired',
    'anonymous no-session probe must fail closed without reading or changing user data');

  for (const viewport of [
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1440, height: 900 }
  ]) {
    await page.setViewportSize(viewport);
    const width = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth
    }));
    assert.ok(width.document <= width.viewport + 2,
      'horizontal overflow at ' + viewport.width + 'px: ' + JSON.stringify(width));
  }

  assert.ok(!pageErrors.length, 'no uncaught JavaScript errors: ' + pageErrors.join('; '));
  assert.ok(!failures.length, 'no same-origin 4xx/5xx static responses: ' + failures.join('; '));
  console.log('PASS: deployed TimeFlow HTTP 200, 24/24 files, manifest, active scoped Service Worker, Supabase RPC CORS fail-closed probe, desktop/tablet/mobile layout, no uncaught JS errors.');

  // Separate browser with a synthetic ledger. Only static assets may reach the network.
  const isolated = await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}});
  await isolated.route('**/*', route => route.request().method()==='GET' && route.request().url().startsWith(base)
    ? route.continue() : route.abort());
  const test = await isolated.newPage();
  test.on('pageerror',error=>pageErrors.push(String(error)));
  await test.addInitScript(()=>{
    localStorage.setItem('xstage.timeflow.session','fixture');
    localStorage.setItem('xstage.timeflow.pushChoice.99001','off');
    const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Bangkok'}).format(new Date());
    const me={pid:'99001',name:'บุคลากรทดสอบ',level:1,type:'ครู'};
    const pid=me.pid;
    window.punches=['08:31:02','10:40:19','11:32:41'];
    window.fetch=async(url,init)=>{
      const {op,p}=JSON.parse(init.body);
      if(op==='scanner'){
        const device={label:'Test',serial:'TEST123',enabled:true,since:date,revision:1,mapping:{},jobs:[],recent:0,online:true,info:{VOLUME:"23",WorkCode:"0",optionTimes:{VOLUME:new Date().toISOString(),WorkCode:new Date().toISOString()},optionsAt:new Date().toISOString()}};
        if(p.action==='plan')return Response.json({rev:0});
        if(p.action==='saveplan')return Response.json({rev:p.rev+1,plan:p.plan});
        if(p.action==='users')return Response.json({complete:true,snapshot:123,synced:new Date().toISOString(),users:[{pin:'123',name:'Tester',role:0,hascard:false,fingers:[3,4,5,6]},{pin:'456',name:'Admin',role:14,selfAdmin:false},{pin:'789',name:'Owner',role:14,selfAdmin:true,hascard:false}]});
        if(p.action==='records')return Response.json({rows:[]});
        window.lastScanner=p;
        return Response.json(p.action==='list'?{devices:[device]}:device);
      }
      if(op!=='board'||(p.view==='history'&&p.scope!=='self'))throw Error('Expected board refresh');
      const feed=window.punches.map(time=>({pid,kind:'scan',name:me.name,at:date+'T'+time,id:time}));
      return Response.json({today:date,from:p.from,to:p.to,me,scans:[],people:[me],feed,seen:[],leaves:[],notes:[],
        cfg:{Late:'08:30'},times:[{pid,date,in:window.punches[0],out:window.punches.at(-1)}]});
    };
  });
  await test.goto(base);
  await test.locator('.recent-scan').filter({hasText:'11:32:41'}).click();
  assert.equal(await test.locator('.scan-entry').count(),3);
  await test.locator('#modal [data-act="close"]').click();
  await test.locator('#nav [data-page="history"]').click();
  await test.locator('#content h1').filter({hasText:'เวลาของฉัน'}).waitFor();
  await test.evaluate(()=>{
    window.punches.push('16:45:22');
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await test.locator('.recent-scan').filter({hasText:'16:45:22'}).waitFor();
  assert.equal(await test.locator('td[data-label="ออก"]').innerText(),'16:45');
  assert.ok(await test.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  await test.locator('#nav [data-page="device"]').click();
  await test.locator('#content [data-act="hub"]').click();
  await test.locator('#scanner-page [data-act="mbHome"]').click();
  const tiles=test.locator('.mb-grid [data-act="mbPage"]');
  await tiles.first().waitFor();
  assert.equal(await tiles.count(),14);
  assert.deepEqual((await tiles.allTextContents()).map(x=>x.trim()),["การจัดการผู้ใช้","การกำหนดสิทธิ์","ตั้งค่าการสื่อสาร","ตั้งค่าระบบ","ตั้งค่าส่วนตัว","การจัดการข้อมูล","จัดการแผนก","ตั้งกะ","รายงาน","ควบคุมการเข้า-ออก","การจัดการ USB","ค้นหาบันทึกตารางเวลา","ทดสอบอัตโนมัติ","ข้อมูลระบบ"]);
  assert.equal(await tiles.first().evaluate(x=>getComputedStyle(x.parentElement).gridTemplateColumns.split(' ').length),3);
  assert.ok(await test.locator('#scanner-page').evaluate(m=>m.scrollWidth<=m.clientWidth+2));
  assert.equal(await test.locator('dialog[open]').count(),0);
  await tiles.first().click();
  await test.locator('#scanner-page [data-act="mbHome"]').first().waitFor();
  await test.goBack();
  await tiles.first().waitFor();
  await test.locator('[data-act="reconcile"]').first().click();
  await test.locator('#audit-filter').selectOption({label:'ไม่มีรายการ'});
  assert.equal(await test.locator('#audit-results .mb-row').count(),3);
  await test.locator('[data-act="recoverDate"]').click();
  await test.locator('#recover-one').waitFor();
  assert.equal(await test.locator('dialog[open]').count(),0);
  await test.goBack();
  await test.locator('#audit-filter').waitFor();
  await test.goBack();
  await tiles.first().waitFor();
  console.log('PASS: per-PIN audit, recovery review and back navigation.');
  for(let i=0;i<14;i++){
    await tiles.nth(i).click();
    await test.locator('#scanner-page [data-act="mbHome"]').first().waitFor();
    assert.equal(await test.locator('dialog[open]').count(),0);
    assert.ok(await test.locator('#scanner-page').evaluate(m=>m.scrollWidth<=m.clientWidth+2));
    assert.equal(await test.locator('.mb-guide').count(),1);
    if(i===7){
      const add=test.locator('#mb-plan details').filter({hasText:'เพิ่มกะ'}).first();
      await add.locator('summary').click();
      await add.locator('[name=name]').fill('Morning');
      await add.locator('[name=a1]').fill('08:00');
      await add.locator('[name=b1]').fill('16:00');
      await add.locator('button[type=submit]').click();
      await test.locator('#mb-plan summary').filter({hasText:'Morning'}).waitFor();
      const dates=test.locator('#mb-plan details').filter({hasText:'จัดกะหรือวันหยุดรายวัน'}).first();
      await dates.locator('summary').click();
      await dates.locator('[name=id]').selectOption('123');
      await dates.locator('[name=shift]').selectOption('off');
      await dates.locator('input[type=checkbox]').check();
      await dates.locator('button[type=submit]').click();
      await test.locator('#mb-plan summary').filter({hasText:'จัดกะหรือวันหยุดรายวัน · 1'}).waitFor();
    }
    if(i===0){
      await test.locator('[data-act="displayStyle"]').click();
      await test.locator('[name=roster-layout][value=compact]').check();
      await test.locator('[data-act="allDeviceUsers"]').click();
      await test.locator('#directory-list.mb-compact').waitFor();
      const openPerson=async()=>test.locator('#directory-list details').filter({hasText:'Tester'}).locator('summary').click();
      const own=test.locator('#directory-list details').filter({hasText:'Owner'});
      const other=test.locator('#directory-list details').filter({hasText:'Admin'});
      assert.equal(await other.locator('button').count(),0);
      assert.equal(await own.locator('[data-act="removePerson"]').count(),0);
      await own.locator('summary').click();
      await own.locator('[data-act="renameScannerUser"]').click();
      await test.locator('#rename-device-user').waitFor();
      assert.equal(await test.locator('#rename-device-user [name=pin]').inputValue(),'789');
      assert.ok((await test.locator('#rename-device-user').innerText()).includes('ผู้ดูแลสูงสุด'));
      await test.goBack();
      for(const kind of ['enrollfp','enrollface','enrollcard']){
        await own.locator('summary').click();
        await own.locator('[data-kind="'+kind+'"]').click();
        await test.locator('#device-tool').waitFor();
        assert.equal(await test.locator('#device-tool [name=pin]').inputValue(),'789');
        const digits=test.locator('#device-tool input[name=fid]');
        assert.equal(await digits.count(),kind==='enrollfp'?10:0);
        if(kind==='enrollfp'){
          assert.equal(await test.locator('#device-tool input[name=fid]:checked').count(),0);
          assert.ok(await test.locator('#scanner-page').evaluate(el=>el.scrollWidth<=el.clientWidth+2));
          for(let i=0;i<10;i++){
            await digits.nth(i).click();
            assert.equal(await test.locator('#device-tool').evaluate(el=>new FormData(el).get('fid')),String(i));
            assert.equal(await test.locator('#device-tool input[name=fid]:checked').count(),1);
            assert.ok((await test.locator('#fp-choice').innerText()).includes(String(i)));
          }
          await digits.nth(3).click();
          await test.locator('#device-tool input[type=checkbox]').check();
          // v1.14.2: ลงทะเบียนใบหน้า/ลายนิ้วมือใช้เครื่องที่เลือกไว้ ไม่มีช่องพิมพ์ SN
          assert.equal(await test.locator('#device-tool [name=confirm]').count(),0);
          await test.locator('#device-tool button[type=submit]').click();
          assert.match(await test.locator('#device-tool .scan-confirm').innerText(),/นิ้วชี้ซ้าย.*3/);
          await digits.nth(6).click();
          assert.equal(await test.locator('#device-tool .scan-confirm').count(),0);
          assert.match(await test.locator('#fp-choice').innerText(),/นิ้วชี้ขวา.*6/);
          console.log('PASS: all ten finger positions, selected slot and confirmation reset.');
        }
        await test.goBack();
      }
      console.log('PASS: own super admin controls, protected peer and no administrator removal.');
      await openPerson();
      assert.equal(await test.locator('[data-act="renameScannerUser"]').count(),2);
      const remove=test.locator('[data-act="removePerson"]');
      assert.equal(await remove.count(),1);
      await remove.click();
      await test.locator('#remove-one').waitFor();
      assert.equal(await test.locator('#remove-one input[required]').count(),4);
      assert.equal(await test.locator('dialog[open]').count(),0);
      await test.goBack();
      await test.locator('#directory-filter').waitFor();
      for(const kind of ['enrollfp','enrollface','enrollcard']){
        await openPerson();
        const pick=test.locator('#directory-list details').filter({hasText:'Tester'}).locator('[data-kind="'+kind+'"]');
        assert.equal(await pick.count(),1);
        await pick.click();
        await test.locator('#device-tool').waitFor();
        assert.equal(await test.locator('#device-tool [name=pin]').inputValue(),'123');
        if(kind==='enrollfp'){
          assert.deepEqual(await test.locator('.fp-used input:disabled').evaluateAll(xs=>xs.map(x=>Number(x.value))),[3,4,5,6]);
          assert.equal(await test.locator('.fp-slot-3 span').evaluate(x=>getComputedStyle(x).backgroundColor),'rgb(23, 128, 58)');
          await test.locator('.fp-slot-0 input').click();
          assert.equal(await test.locator('.fp-slot-0 span').evaluate(x=>getComputedStyle(x).backgroundColor),'rgb(21, 91, 196)');
          assert.equal(await test.locator('#device-tool').evaluate(el=>new FormData(el).get('fid')),'0');
          assert.equal(await test.locator('.fp-used input:disabled').count(),4);
          console.log('PASS: enrolled slots green and locked, selected slot blue.');
        }
        await test.locator('#scanner-page .title [data-act="scannerBack"]').click();
        await test.locator('#directory-filter').waitFor();
      }
      await test.locator('#directory-filter').fill('123');
      assert.equal(await test.locator('#directory-list .mb-row').count(),1);
      await openPerson();
      await test.locator('[data-act="renameScannerUser"]').click();
      await test.locator('#rename-device-user').waitFor();
      assert.equal(await test.locator('#rename-device-user [name="pin"]').inputValue(),'123');
      await test.locator('#scanner-page .title [data-act="scannerBack"]').click();
      await test.locator('#directory-filter').waitFor();
      await test.locator('[data-act="newScannerUser"]').click();
      await test.locator('#add-device-user').waitFor();
      await test.locator('#scanner-page .title [data-act="scannerBack"]').click();
      await test.locator('#directory-filter').waitFor();
      await test.goBack();
      await test.locator('[name=roster-layout][value=compact]:checked').waitFor();
      await test.goBack();
      await test.locator('[data-act="displayStyle"]').waitFor();
      console.log('PASS: remote directory, search, protected admin and two user forms.');
    }
    if(i===3){
      assert.equal(await test.locator('[data-key="WorkCode"]').count(),1);
      for(const kind of ['sendnew','auditday','resync','reloadoptions']){
        await test.locator('[data-kind="'+kind+'"]').click();
        await test.locator('#device-tool').waitFor();
        assert.equal(await test.locator('dialog[open]').count(),0);
        await test.locator('#scanner-page .title [data-act="scannerBack"]').click();
        await test.locator('#scanner-page [data-act="mbHome"]').first().waitFor();
      }
      console.log('PASS: remote clock, attendance checks and enrollment forms.');
    }
    if(i===9||i===12){
      await test.locator('#mb-local summary').click();
      assert.equal(await test.locator('#mb-local select').count(),i===9?4:6);
      await test.locator('#mb-local select').first().selectOption({label:'ผ่าน'});
      assert.ok(await test.locator('#scanner-page').evaluate(m=>m.scrollWidth<=m.clientWidth+2));
    }
    if(i===4){
      await test.locator('[data-key="VOLUME"]').click();
      await test.locator('#mb-write').waitFor();
      assert.equal(await test.locator('#mb-write input[name=value]').inputValue(),'23');
      await test.locator('#scanner-page .title [data-act="scannerBack"]').click();
      await test.locator('#scanner-page [data-act="mbHome"]').first().waitFor();
      assert.equal(await test.locator('dialog[open]').count(),0);
    }
    await test.locator('#scanner-page [data-act="mbHome"]').first().click();
  }
  await tiles.first().waitFor();
  await test.locator('#scanner-page [data-act="hub"]').click();
  await test.locator('#scanner-page [data-act="configure"]').click();
  console.log('PASS: inline navigation, browser back, all 14 MB10-VL sections and read-before-write on mobile with a synthetic device.');
  await test.locator('#hub-save').waitFor();
  assert.equal(await test.locator('#hub-save input[type=password]').count(),0);
  assert.ok(await test.locator('#scanner-page').evaluate(m=>m.scrollWidth<=m.clientWidth+2));
  await test.locator('#hub-save input[required][type=checkbox]').check();
  await test.locator('#hub-save button[type=submit]').click();
  await test.locator('.scan-confirm input').check();
  await test.locator('#hub-save button[type=submit]').click();
  await test.waitForFunction(()=>window.lastScanner.action==='save');
  assert.equal(await test.evaluate(()=>window.lastScanner.serial),'TEST123');
  await test.locator('#scanner-page').waitFor({state:'detached'});
  await test.locator('#content [data-act="hub"]').click();
  await test.locator('#scanner-page [data-act="inspect"]').click();
  await test.locator('#scan-logs').waitFor();
  await test.locator('#scanner-page .title [data-act="scannerBack"]').first().click();
  console.log('PASS: level 1 offline scanner settings and replay form.');
  await test.locator('#nav [data-page="home"]').click();
  await test.locator('[data-act="daily-print"]').click();
  await test.locator('.rpt-note').filter({hasText:'มาสาย'}).waitFor();
  assert.equal(await test.locator('.daily-table tbody tr').count(),1);
  assert.equal(await test.locator('.daily-table tbody td').nth(3).innerText(),'16:45');
  assert.deepEqual(pageErrors,[]);
  await isolated.close();
  console.log('PASS: deployed mobile scan history, personal refresh after a new scan, and daily report with lateness (synthetic data only).');
} finally {
  await browser.close();
}
