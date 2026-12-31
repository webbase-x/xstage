/* X-Stage Notes: เปิดใช้งานแบบออฟไลน์ (เฉพาะเว็บ)
   ใช้เครือข่ายก่อนเสมอเพื่อไม่ให้ติดรุ่นเก่า ถ้าไม่มีอินเทอร์เน็ตจึงใช้สำเนาที่เก็บไว้
   จัดการเฉพาะแคชของตัวเอง ไม่ยุ่งกับแคชโมเดล "xstage-models" */
const CACHE = "xstage-notes-app-v1";
const ROOT = new URL("./", self.location).href, PAGE = ROOT + "index.html";
const EXTRA = ["manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png", "separate.worker.mjs",
  ...[400, 600, 700].flatMap(n => ["vendor/fonts/inter-latin-" + n + "-normal.woff2", "vendor/fonts/ibm-plex-sans-thai-thai-" + n + "-normal.woff2"]),
  ...["pdf", "pdf.worker", "exceljs", "jszip", "docx-preview", "lamejs"].map(n => "vendor/" + n + ".min.js")];

const keep = async (cache, key, res) => { await cache.delete(key, { ignoreSearch: true }); await cache.put(key, res) };

self.addEventListener("install", e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE), page = await fetch(PAGE, { cache: "no-cache" });
  if (!page.ok) throw new Error("index.html " + page.status);
  const scripts = [...(await page.clone().text()).matchAll(/<script src="([\w./?=-]+)"/g)].map(m => m[1]);
  /* โหลดสคริปต์ให้ครบก่อนค่อยเขียน ถ้าขาดแม้ไฟล์เดียวให้ติดตั้งไม่สำเร็จ (ลองใหม่ครั้งหน้า)
     สำเนาเดิมจึงไม่กลายเป็นแอปครึ่งรุ่น */
  const load = async path => { const url = new URL(path, ROOT).href;
    for (let n = 0; ; n++) {
      try { const res = await fetch(url, { cache: "no-cache" }); if (res.ok) return [url, res]; throw new Error(path + " " + res.status) }
      catch (err) { if (n) throw err } } };
  const need = await Promise.all(scripts.map(load));
  for (const [url, res] of need) await keep(cache, url, res);
  await keep(cache, PAGE, page);
  await Promise.allSettled(EXTRA.map(async path => keep(cache, ...await load(path))));
  await self.skipWaiting() })()));

self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("xstage-notes-app-") && k !== CACHE) await caches.delete(k);
  await self.clients.claim() })()));

self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  /* ไม่แตะคำขอไปเว็บอื่น (Google, YouTube) ไฟล์โมเดล การเช็กรุ่น และหน้าเข้าสู่ระบบ */
  if (req.method !== "GET" || req.headers.has("range") || !url.href.startsWith(ROOT) || url.searchParams.has("check") || /\.onnx$|\/auth\.html$/.test(url.pathname)) return;
  const nav = req.mode === "navigate", isPage = url.pathname === new URL(PAGE).pathname || url.pathname === new URL(ROOT).pathname;
  if (nav && !isPage) return;
  const key = isPage ? PAGE : req;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = async () => (await cache.match(key)) || cache.match(key, { ignoreSearch: true });
    const net = fetch(req).then(async res => {
      if (res.status === 200 && res.type === "basic") { const copy = res.clone(); e.waitUntil(keep(cache, key, copy).catch(() => {})) }
      return res });
    const old = await saved();
    if (!old) return net;
    /* เน็ตช้าเกิน 5 วินาที ใช้สำเนาไปก่อน */
    return Promise.race([net.then(r => r.ok ? r : old), new Promise(ok => setTimeout(ok, 5000, old.clone()))]).catch(() => old) })())
});
