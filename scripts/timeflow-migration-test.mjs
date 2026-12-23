import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const appRoot = path.join(root, 'timeflow');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const exists = (file) => fs.existsSync(path.join(root, file));

const publicFiles = [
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
assert.equal(publicFiles.length, 24, 'migration manifest must describe 24 public app files');
for (const file of publicFiles) assert.ok(exists(path.join('timeflow', file)), 'missing TimeFlow file: ' + file);
assert.ok(fs.statSync(appRoot).isDirectory(), 'timeflow must be a directory');

const html = read('timeflow/index.html');
const manifest = JSON.parse(read('timeflow/app.webmanifest'));
const sw = read('timeflow/sw.js');
const app = read('timeflow/app.js');
const api = read('timeflow/api.js');
const home = read('index.html');
const storefront = read('storefront.js');
const deviceGuide = read('storefront-device.js');
const gallery = read('storefront-gallery.js');
const views = read('timeflow/views.js');
const day = read('timeflow/day.js');
const settings = read('timeflow/settings.js');

assert.match(html, /<title>X-Stage TimeFlow/);
assert.match(html, /<html lang="th">/);
assert.match(html, /id="login"/);
assert.equal(manifest.name, 'X-Stage TimeFlow');
assert.equal(manifest.short_name, 'TimeFlow');
assert.equal(manifest.id, '/xstage/timeflow/');
assert.equal(manifest.start_url, '/xstage/timeflow/');
assert.equal(manifest.scope, '/xstage/timeflow/');
for (const icon of manifest.icons || []) {
  assert.ok(icon.src && !icon.src.startsWith('/'), 'manifest icon path must be relative');
  assert.ok(exists(path.join('timeflow', icon.src)), 'manifest icon is missing: ' + icon.src);
}
assert.ok(sw.includes("const cacheKey = prefix+'1.11.0';"), 'service worker cache version must be bumped');
assert.match(views, /const flagged=d\.scans\.filter\(x=>x\.result!=='ok'\)/, 'device page must surface scans flagged for review');
assert.match(views, /ไม่ใช่การยืนยันว่าทุกรายการในเครื่องถูกบันทึกลงทะเบียนเวลาแล้ว/, 'device page must distinguish receipt from ledger persistence');
assert.match(app, /showNotification\('X-Stage TimeFlow'/);
assert.match(app, /token=pref\('session'\)/, 'session token must persist across app launches');
assert.match(views, /กำหนดชื่อและระดับสิทธิ์/);
assert.match(views, /rolePerson/);
assert.match(views, /roleLevel/);
assert.match(app, /ติดตั้ง X-Stage TimeFlow/);
assert.doesNotMatch(views, /leave:\['leave','การลา'\]|data-page="leave"|function leaves\(/,
  'leave must not create a separate bottom-navigation page');
assert.match(views, /function leavePanel\(/, 'leave management must be embedded in the main pages');
assert.match(views, /leavePanel\(d,s\)/, 'overview must show leave management');
const myTime = views.slice(views.indexOf('function history(d,s,rows){'), views.indexOf('function people(d,s){'));
assert.doesNotMatch(myTime, /leavePanel|บันทึกการลา|ระบุวันลา/, 'My Time must not include self leave entry');
assert.match(views.slice(views.indexOf('function overview(d,s,rows) {'), views.indexOf('function personal(d,s,rows)')), /leavePanel\(d,s\)/, 'Overview must retain leave management');
assert.match(app, /function editLeave\(|rpc\('leave'/, 'leave creation and editing must remain available');
assert.match(day, /ประเภทลา|base\.type/, 'daily management must retain leave classification');
assert.match(settings, /section\('leaves'|case 'leaves'|leave_types/, 'leave type settings must remain available');
assert.match(html, /class="version">v1\.11\.0/, 'visible app version must be present');
assert.match(app, /window\.addEventListener\('beforeunload'/, 'warn before navigation while a save is in flight');
assert.match(app, /saving=true;[\s\S]*?saving=false;/, 'track in-flight saves');


// Check every local HTML reference resolves under /xstage/timeflow/, never at the site root.
const checkRelative = (baseDir, reference, context) => {
  if (!reference || /^(?:[a-z]+:|#|\/\/)/i.test(reference)) return;
  const clean = reference.split(/[?#]/, 1)[0];
  if (!clean) return;
  assert.ok(!path.posix.isAbsolute(clean), context + ' must not use a site-root path: ' + reference);
  const target = path.resolve(baseDir, clean);
  assert.ok(target === baseDir || target.startsWith(baseDir + path.sep), context + ' escapes the app folder');
  assert.ok(fs.existsSync(target), context + ' target missing: ' + reference);
};
const htmlDir = path.resolve(root, 'timeflow');
for (const match of html.matchAll(/\b(?:src|href)=["']([^"']+)["']/g)) {
  checkRelative(htmlDir, match[1], 'HTML ' + match[1]);
}
for (const file of ['timeflow/style.css', 'timeflow/reports.css']) {
  const css = read(file);
  const baseDir = path.dirname(path.resolve(root, file));
  for (const match of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
    checkRelative(baseDir, match[1].trim(), 'CSS ' + file);
  }
}
for (const file of ['timeflow/app.js', 'timeflow/api.js', 'timeflow/buddhist.js',
  'timeflow/day.js', 'timeflow/icons.js', 'timeflow/logic.js',
  'timeflow/reports.js', 'timeflow/settings.js', 'timeflow/views.js']) {
  const source = read(file);
  const baseDir = path.dirname(path.resolve(root, file));
  for (const match of source.matchAll(/(?:from\s*|import\s*)["'](\.\/[^"']+)["']/g)) {
    checkRelative(baseDir, match[1], 'JS import ' + file);
  }
}

assert.match(api, /tdcmbskmlrwhbjrjyjkk\.supabase\.co/,
  'TimeFlow must keep the original Supabase project');
assert.doesNotMatch(api + app + html, /SUPABASE_SERVICE_ROLE_KEY|service_role/i,
  'public client files must not contain a service-role credential');
assert.doesNotMatch(api + app + html, /BEGIN (?:RSA |EC )?PRIVATE KEY/i,
  'public client files must not contain private keys');
assert.doesNotMatch(api + app + html, /github_pat_[A-Za-z0-9_]{20,}/,
  'public client files must not contain GitHub personal access tokens');

assert.match(home, /data-app="timeflow"/);
assert.match(storefront, /"timeflow":\{[^}]*type:"web",url:"\.\/timeflow\/"/, 'TimeFlow gallery must lead to a working web app');
assert.match(home, /href="\.\/timeflow\//);
assert.match(home, /\.\/timeflow\/assets\/icon-192\.png/);
assert.match(home, /ระบบบริหารจัดการบุคลากร/);
assert.match(home, /ระบบตรวจสอบการลงเวลา การลา และรายงานการปฏิบัติงานแบบเรียลไทม์/);
assert.match(deviceGuide, /["']timeflow["']\s*:/);
assert.match(deviceGuide, /id==="timeflow"/);
assert.match(gallery, /["']timeflow["']\s*:/);
assert.equal((home.match(/data-app="/g) || []).length, 15,
  'X-Stage catalogue must contain 15 apps including TimeFlow');

for (const privatePath of ['timeflow/README.md', 'timeflow/backend.sql', 'timeflow/tests']) {
  assert.ok(!exists(privatePath), 'private source material must not be published: ' + privatePath);
}

// Public UI and browser code must not leak the old product label or old deployment URL.
const publicTextFiles = publicFiles.filter(file => /\.(?:html|js|css|webmanifest|svg|txt)$/.test(file));
for (const file of publicTextFiles) {
  const source = read(path.join('timeflow', file));
  assert.doesNotMatch(source, /TAS-SPB|tas-spb\.vercel\.app|\/TAS-SPB\/timeflow/i,
    'legacy product/deployment label remains visible in ' + file);
}
console.log('PASS: TimeFlow migration files, base paths, PWA scope/cache, Supabase identity, public-secret scan, private-file exclusion and X-Stage catalogue contracts.');

// No production API calls or records. Exercise all three attendance outputs with the same fixtures.
const {content,exportRows,scanHistory}=await import('../timeflow/views.js');
const {defaults}=await import('../timeflow/reports.js');
const date='2025-02-03';
const people=Array.from({length:8},(_,i)=>({pid:String(99001+i),name:'คนทดสอบ '+i,type:'ครู'}));
const record=(index,fields)=>({pid:people[index].pid,date,...fields});
const scan=(time,i=0,kind='scan')=>({pid:people[i].pid,at:date+'T'+time,kind,id:time});
const fixture={
  me:{...people[0],level:1},people,today:date,from:date,to:date,cfg:{Late:'8:30'},seen:[],
  times:[record(0,{in:'08:30:00',out:'11:48:21'}),record(1,{in:'08:30:01'}),
    record(2,{out:'16:03:00'}),record(6,{in:'08:45:00',out:'17:10:00'})],
  leaves:[record(3,{type:'ลาป่วย',status:'approved'}),record(4,{type:'ยกเว้น',status:'approved'}),
    record(7,{type:'ลากิจ',status:'pending'})],
  notes:[record(1,{note:'ทดสอบ <ข้อความ>'})],
  feed:[scan('08:30:00'),scan('10:37:40'),scan('11:48:21'),scan('15:01:02',1,'review'),
    scan('18:00:00',0,'time'),scan('19:00:00',0,'leave'),{...scan('20:00:00'),at:'2025-02-02T20:00:00'}]
};
const state={page:'home',q:'',filter:'',day:date,month:date.slice(0,7),sync:new Date()};
assert.match(content(fixture,state).replace(/<[^>]*>/g,''),/สแกนล่าสุด 15:01:02 น\. · คนทดสอบ 1 · รอตรวจสอบ/);
assert.doesNotMatch(scanHistory(fixture,state),/18:00:00|19:00:00|20:00:00/);
assert.doesNotMatch(scanHistory(fixture,{...state,q:'99001'}),/15:01:02/);
for(const level of [0,1,2,3]){
  const d={...fixture,me:{...fixture.me,level}};
  for(const page of ['home','history']){
    if(level===1&&page==='home')continue;
    const history=scanHistory(d,{...state,page});
    assert.match(history,/11:48:21.*เวลาออก.*10:37:40.*รับแล้ว.*08:30:00.*เวลาเข้า/);
    assert.doesNotMatch(history,/คนทดสอบ 1|15:01:02/);
  }
}
const daily={...state,page:'report',ready:true,report:defaults(date)};
const report=content(fixture,daily);
const csv=exportRows(fixture,daily);
assert.equal(csv.length,people.length+1);
const expected=['','มาสาย · ไม่ลงเวลากลับ','ไม่ลงเวลามา','ลาป่วย','ยกเว้น','ไม่ลงเวลามา/กลับ','มาสาย','ลากิจ (รออนุมัติ) · ไม่ลงเวลามา/กลับ'];
assert.deepEqual(csv.slice(1).map(x=>x[csv[0].indexOf('หมายเหตุ')]),expected);
assert.equal(csv[2].at(-1),'ทดสอบ <ข้อความ>');
assert.deepEqual(csv[1].slice(3,5),['08:30:00','11:48:21']);
assert.match(report,/มาสาย · ไม่ลงเวลากลับ · ทดสอบ &lt;ข้อความ&gt;/);
assert.doesNotMatch(report,/ลาป่วย · ไม่ลงเวลา|ยกเว้น · ไม่ลงเวลา|สแกนล่าสุด|<ข้อความ>/);
for(const remark of expected.slice(2))assert.ok(report.includes('class="rpt-note">'+remark+'</td>'));
console.log('PASS: filtered and personal scan visibility, daily times, leave, lateness, missing scans, escaped notes and CSV.');

assert.ok(sw.includes("addEventListener('push'"));
assert.ok(sw.includes("self.registration.showNotification("));
assert.ok(app.includes("pushManager.subscribe("));
assert.ok(api.includes("post('tf_device'"));

const {canOpen:scannerPageAllowed}=await import('../timeflow/views.js');
for(const level of [0,1,2,3,null,undefined,'1']){
  assert.equal(scannerPageAllowed({me:{level}},'device'),level===1);
}
assert.doesNotMatch(api+app,/admin_code|biohub_sync/);
assert.match(app,/rpc\('scanner'/);
assert.match(app,/parseMapping\(p.mapping\)/);
assert.match(app,/queueScan\('logs'/);
console.log('PASS: scanner access, session API, PIN mapping and replay controls.');
