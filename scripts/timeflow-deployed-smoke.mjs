import assert from 'node:assert/strict';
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
  for (let attempt = 0; attempt < 36; attempt++) {
    try {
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
} finally {
  await browser.close();
}
