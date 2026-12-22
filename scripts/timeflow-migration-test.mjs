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
assert.match(sw, /prefix\+'1\.1\.3'/, 'service worker cache version must be bumped');
assert.match(app, /showNotification\('X-Stage TimeFlow'/);
assert.match(app, /ติดตั้ง X-Stage TimeFlow/);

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
