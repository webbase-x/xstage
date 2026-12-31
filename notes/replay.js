/* บันทึกและเล่นย้อนหลัง (Replay): อัดเสียงพร้อมจดเหตุการณ์ในเอกสารตามเวลา
   เก็บแยกในฐานข้อมูล xstage-replay ไม่แก้เอกสารต้นฉบับ */
(() => {
"use strict";
const css = `
#xr{position:absolute;left:50%;bottom:calc(70px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:7;background:#1d2130f2;color:#fff;border-radius:16px;box-shadow:0 10px 30px #0006;padding:8px;max-width:calc(100% - 16px);box-sizing:border-box;font-size:14px}
#xr[hidden]{display:none}
#xr button,#xr select{background:#ffffff14;color:#fff;border:0;border-radius:10px;padding:8px 11px;font:inherit;min-height:38px;cursor:pointer}
#xr button.on{background:#3b82f6}#xr button.rec{background:#e5484d;font-weight:700}#xr select option{color:#111}
#xr .xrrow{display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:center}
#xr.panel{width:420px}#xr .xrhead{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px}
#xr ul{list-style:none;margin:6px 0 0;padding:0;max-height:38vh;overflow:auto;display:flex;flex-direction:column;gap:6px}
#xr li{background:#ffffff0f;border-radius:12px;padding:8px;display:flex;flex-direction:column;gap:6px}#xr li small{color:#aab2c8}
#xr li .xrrow{justify-content:flex-start}
#xr.player{width:600px;padding:8px 10px 10px}#xr .xrline{display:flex;align-items:center;gap:10px;margin-bottom:6px}
#xr.player button,#xr.player select{min-width:0;min-height:34px;padding:4px 2px;font-size:13px;line-height:1.15;text-align:center;text-align-last:center}
#xr.player .xrline button{flex:none;width:34px;border-radius:50%;padding:0}
#xr .xrkeys,#xr .xrmodes{display:grid;gap:5px}#xr .xrkeys{grid-template-columns:repeat(8,minmax(0,1fr))}#xr .xrmodes{grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);margin-top:5px}
#xr.player input[type=range]{-webkit-appearance:none;appearance:none;background:transparent}
#xr.player input[type=range]::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:linear-gradient(90deg,#3b82f6 var(--p,0%),#ffffff3d var(--p,0%))}
#xr.player input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:14px;margin-top:-5px;border-radius:50%;background:#fff;border:0;box-shadow:0 1px 4px #0008}
#xr.player input[type=range]::-moz-range-track{height:4px;border-radius:2px;background:#ffffff3d}#xr.player input[type=range]::-moz-range-progress{height:4px;background:#3b82f6}#xr.player input[type=range]::-moz-range-thumb{width:14px;height:14px;border:0;border-radius:50%;background:#fff}
#xr .xrtrack{position:relative;flex:1;min-width:0;display:flex;align-items:center}#xr input[type=range]{width:100%;margin:0;height:28px}
#xr .xrpin{position:absolute;top:3px;width:4px;height:10px;margin-left:-2px;background:#facc15;border-radius:2px;pointer-events:none}
#xr time{font-variant-numeric:tabular-nums;white-space:nowrap}
#xr .dot{width:12px;height:12px;border-radius:50%;background:#ff4d55;animation:xrblink 1.2s infinite}#xr .dot.paused{animation:none;background:#facc15}
@keyframes xrblink{50%{opacity:.25}}
body.xrlock #tools,body.xrlock #opts,body.xrlock #wbar,body.xrlock #selbar{pointer-events:none;opacity:.35}
body.xrplay #zoombar{display:none}body.xrplay #xr{bottom:calc(8px + env(safe-area-inset-bottom,0px))}
body.xrlock #page{caret-color:transparent}
#xr.player,body.xrplay #xr.player{left:0;right:0;bottom:0;transform:none;width:100%;max-width:100%;border-radius:12px 12px 0 0;padding:2px 10px calc(2px + env(safe-area-inset-bottom,0px))}
#xr.player .xrline{gap:8px;margin:0}#xr.player .xrline button{width:30px;min-height:30px;background:transparent}#xr.player .xrline button.on{background:#3b82f6}#xr.player .xrnow{font-size:12px}
#xr.player input[type=range]::-webkit-slider-runnable-track{height:2px}#xr.player input[type=range]::-webkit-slider-thumb{width:12px;height:12px;margin-top:-5px}#xr.player input[type=range]::-moz-range-track{height:2px}#xr.player input[type=range]::-moz-range-progress{height:2px}#xr.player input[type=range]::-moz-range-thumb{width:12px;height:12px}
#xr.player .xrpin{top:8px;height:8px}#xr.player:not(.open) .xrkeys,#xr.player:not(.open) .xrmodes{display:none}#xr.player.open{padding-bottom:calc(6px + env(safe-area-inset-bottom,0px))}#xr.player.open .xrkeys{margin-top:4px}
@media(max-width:600px){#xr.panel{width:calc(100% - 16px)}#xr button{padding:7px 9px}#xr .xrkeys{grid-template-columns:repeat(4,minmax(0,1fr))}}`;
document.head.append(el("style", { textContent: css }));

/* ---------- ที่เก็บ ---------- */
let dbp;
const db = () => dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open("xstage-replay", 1); r.onupgradeneeded = () => { r.result.createObjectStore("rec", { keyPath: "id" }); r.result.createObjectStore("chunk", { keyPath: ["id", "n"] }) }; r.onsuccess = () => ok(r.result); r.onerror = () => { dbp = null; no(r.error) } }));
const store = async (name, mode, run) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction(name, mode), q = run(t.objectStore(name)); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error) }) };
const recPut = r => store("rec", "readwrite", s => s.put(r)), recGet = id => store("rec", "readonly", s => s.get(id)), recAll = () => store("rec", "readonly", s => s.getAll());
const chunkRange = id => IDBKeyRange.bound([id, 0], [id, 1e9]);
const chunks = id => store("chunk", "readonly", s => s.getAll(chunkRange(id)));
const recDel = async id => { await store("rec", "readwrite", s => s.delete(id)); await store("chunk", "readwrite", s => s.delete(chunkRange(id))) };

/* ---------- เอกสารที่เปิดอยู่ ---------- */
const docId = () => !$("#web").hidden ? null : curFile ? fileId(curFile) : viewer.hidden && trail[ti] && trail[ti].doc || null;
const isText = () => !$("#typing").hidden && !!textDoc();
const clock = s => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ":" + String(m).padStart(2, "0") : String(m).padStart(2, "0")) + ":" + String(s % 60).padStart(2, "0") };
const r1 = v => Math.round(v * 10) / 10;

const imgData = new WeakMap();
function ser(k, data) {
  const o = { ...k };
  /* รูปเก็บครั้งเดียว เหตุการณ์อ้างด้วยลำดับที่ */
  if (k.img) { let d = imgData.get(k.img); if (!d) imgData.set(k.img, d = k.img.toDataURL()); let n = data.imgs.indexOf(d); if (n < 0) n = data.imgs.push(d) - 1; o.img = n }
  o.pts = k.pts.map(p => [r1(p[0]), r1(p[1])]);
  return o;
}
/* ลายเซ็นของสิ่งบนหน้า ใช้จับคู่ลายมือบนเอกสารกับเวลาในเสียง (ไม่ขึ้นกับขนาดจอ) */
function sig(k, b) {
  const q = p => b ? [Math.round((p[0] - b[0]) / b[2] * 300), Math.round((p[1] - b[1]) / b[2] * 300)] : [Math.round(p[0] / 3), Math.round(p[1] / 3)];
  return k.t + "|" + (k.c || "") + "|" + (k.text || "") + "|" + k.pts.length + "|" + q(k.pts[0]) + "|" + q(k.pts[k.pts.length - 1]);
}

/* ---------- บันทึก ---------- */
let job = null;
const unsaved = new Set();
/* ช่วงเสียงที่ยังเขียนไม่ได้คงอยู่ใน j.pending และลองใหม่ในรอบถัดไป */
async function writeChunks(j) {
  for (const [n, blob] of [...j.pending]) {
    const buf = await blob.arrayBuffer();
    if (!await XSave.attempt(() => store("chunk", "readwrite", s => s.put({ id: j.data.id, n, buf })))) return false;
    j.pending.delete(n);
  }
  return true;
}
function chunkState(j, ok) {
  if (!ok) { j.warned = true; XSave.show("fail", "บันทึกเสียงลงเครื่องไม่สำเร็จ กำลังเก็บไว้ในหน่วยความจำ อย่าปิดแอป", false) }
  else if (j.warned) { j.warned = false; XSave.show("ok", "บันทึกแล้ว") }
}
let arming = false;
async function start() {
  if (job || arming) return;
  arming = true;
  try { await begin() } finally { arming = false }
}
async function begin() {
  const doc = docId();
  if (!doc) return walert("เปิดสมุดบันทึกหรือเอกสารก่อน แล้วจึงเริ่มบันทึก (หน้าเว็บบันทึกย้อนหลังไม่ได้)");
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder !== "function") return walert("เบราว์เซอร์นี้บันทึกเสียงไม่ได้");
  stopPlay();
  let stream;
  try { micMode(true); stream = await XMic.open() }
  catch (e) { micMode(false); return walert(e?.name === "NotAllowedError" ? "ยังไม่ได้อนุญาตให้ใช้ไมโครโฟน อนุญาตในการตั้งค่าของเบราว์เซอร์แล้วลองใหม่" : "เปิดไมโครโฟนไม่ได้ ลองปิดแอปอื่นที่ใช้ไมค์แล้วลองใหม่") }
  if (docId() !== doc) { stream.getTracks().forEach(t => t.stop()); micMode(false); return }
  let rec, n;
  try {
    rec = new MediaRecorder(stream, { audioBitsPerSecond: 48000 });
    n = (await recAll()).filter(r => r.doc === doc).length + 1;
  } catch (e) { console.warn(e); stream.getTracks().forEach(t => t.stop()); micMode(false); return walert("เริ่มบันทึกเสียงไม่ได้ ลองอีกครั้ง") }
  const j = job = { rec, stream, doc, text: isText(), n: 0, writes: Promise.resolve(), pending: new Map(), warned: false, base: 0, from: performance.now(), paused: false, keys: new Map(), keyN: 0, state: new Map(), ids: new WeakMap(), idN: 0, begun: new WeakMap(), shown: null, html: null, saved: 0,
    data: { id: "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), doc, name: "บันทึกครั้งที่ " + n, t: Date.now(), mt: Date.now(), dur: 0, type: "", events: [], imgs: [], marks: [], live: true } };
  rec.ondataavailable = e => { if (!e.data.size) return; if (e.data.type) j.data.type = e.data.type; j.pending.set(j.n++, e.data); j.writes = j.writes.then(() => writeChunks(j)).then(ok => chunkState(j, ok)).catch(console.warn) };
  rec.onerror = () => job === j && stop("การบันทึกเสียงหยุดลง บันทึกส่วนที่อัดได้ไว้แล้ว");
  /* เครื่องอัดเริ่มไม่ได้หลังเปิดไมค์แล้ว: ปิดไมค์และคืนสถานะ เพื่อให้กดเริ่มใหม่ได้ */
  try {
    const unwatch = XMic.watch(stream, () => job === j && stop("ไมโครโฟนถูกตัด บันทึกส่วนที่อัดได้ไว้แล้ว")), wake = XMic.awake();
    j.end = () => { unwatch(); wake() };
    rec.start(2000);
    j.data.type = rec.mimeType || "audio/webm";
    capture(true);
    j.tick = setInterval(() => capture(), 120);
    if (stream.fallback) toast("ไม่พบไมค์ที่เลือก ใช้ไมค์หลักแทน");
    drawRec();
  } catch (e) {
    console.warn(e);
    job = null; clearInterval(j.tick); j.end?.(); rec.ondataavailable = rec.onerror = null;
    try { if (rec.state !== "inactive") rec.stop() } catch (x) {}
    stream.getTracks().forEach(t => t.stop()); micMode(false);
    return walert("เริ่มบันทึกเสียงไม่ได้ ลองอีกครั้ง");
  }
  await recPut(j.data).catch(() => chunkState(j, false));
}
const now = j => (j.base + (j.paused ? 0 : performance.now() - j.from)) / 1000;
const keyOf = (j, pg, i) => { if (pages.order && pages.order.length === pages.length) return pages.order[i]; let k = j.keys.get(pg); if (k === undefined) j.keys.set(pg, k = j.keys.size ? Math.max(...j.keys.values()) + 1 : 0); return k };
function capture(first) {
  const j = job;
  if (!j || j.paused && !first) return;
  if (docId() !== j.doc) return stop("เปลี่ยนเอกสาร จึงหยุดและบันทึกให้แล้ว");
  const t = first ? 0 : r1(now(j)), ev = j.data.events;
  if (j.text) {
    const h = wpage().innerHTML;
    if (h !== j.html && (first || t - (j.htmlAt || 0) >= .7)) { j.html = h; j.htmlAt = t; if (h.length < 3e6) ev.push({ t, html: h }) }
  } else if (!(live && live.t === "drag")) {
    if (live && live.pts && !j.begun.has(live.pts)) j.begun.set(live.pts, t);
    if (live && tool === "laser") { const p = live.pts[live.pts.length - 1]; ev.push({ t, laser: [r1(p[0]), r1(p[1])], pg: keyOf(j, page(), pi) }) }
    pages.forEach((pg, i) => {
      const prev = j.state.get(pg), list = pg.s;
      if (prev && prev.list === list) return;
      const key = keyOf(j, pg, i), boxed = pg.box ? pg.box.map(r1) : null;
      /* ย่อขยายจอ: ลายเส้นถูกสร้างใหม่ตามขนาด ให้นับเป็นชิ้นเดิม */
      if (prev && boxed && prev.box && boxed.join() !== prev.box.join() && prev.list.length === list.length) {
        list.forEach((k, n) => j.ids.set(k, j.ids.get(prev.list[n])));
        j.state.set(pg, { list, box: boxed, o: prev.o }); return;
      }
      const add = [], o = list.map(k => {
        let id = j.ids.get(k);
        if (id === undefined) { j.ids.set(k, id = ++j.idN); const t0 = first ? 0 : j.begun.get(k.pts) ?? t; add.push([id, t0, ser(k, j.data)]) }
        return id;
      });
      j.state.set(pg, { list, box: boxed, o });
      if (add.length || (prev ? prev.o.join() !== o.join() : o.length)) ev.push({ t, pg: key, box: boxed, add, o });
    });
  }
  const shown = keyOf(j, page(), pi);
  if (shown !== j.shown) { j.shown = shown; ev.push({ t, show: shown }) }
  j.data.dur = t;
  if (t - j.saved >= 8) { j.saved = t; recPut(j.data).catch(console.warn) }
  const out = $("#xr time.xrnow");
  if (out) out.textContent = clock(t);
}
function pause() {
  const j = job; if (!j) return;
  if (!j.paused) { capture(); j.base += performance.now() - j.from; j.paused = true; j.rec.pause?.() }
  else { j.from = performance.now(); j.paused = false; j.rec.resume?.() }
  drawRec();
}
async function stop(note) {
  const j = job; if (!j) return;
  clearInterval(j.tick); j.end?.();
  /* หยุดขณะพัก: ตั้งจุดเริ่มใหม่ก่อน ไม่ให้เวลาที่พักถูกนับรวม */
  if (j.paused) { j.from = performance.now(); j.paused = false }
  const t = r1(now(j));
  if (docId() === j.doc) capture();
  j.data.dur = t;
  job = null;
  const done = new Promise(ok => { j.rec.onstop = ok; setTimeout(ok, 3000) });
  try { j.rec.state !== "inactive" ? j.rec.stop() : j.rec.onstop() } catch (e) { console.warn(e) }
  await done;
  j.stream.getTracks().forEach(t => t.stop()); micMode(false);
  await j.writes;
  j.data.live = false; j.data.mt = Date.now(); j.data.count = j.n;
  unsaved.add(j.data.id);
  const ok = await XSave.run("replay:" + j.data.id, async () => {
    if (!await writeChunks(j)) throw new Error("chunk");
    await recPut(j.data);
    unsaved.delete(j.data.id); changed();
  });
  if (!ok) return walert("ยังบันทึกเสียงลงเครื่องไม่ครบ ตรวจพื้นที่ว่างแล้วกด “ลองใหม่” อย่าเพิ่งปิดแอป");
  toast(typeof note === "string" ? note : "บันทึกแล้ว " + clock(j.data.dur));
  openPanel();
}
function mark() {
  if (job) { job.data.marks.push(r1(now(job))); return toast("★ ปักหมุด " + clock(now(job))) }
  if (play) { const t = r1(play.audio.currentTime); play.data.marks.push(t); play.data.mt = Date.now(); recPut(play.data).then(changed); drawPins(); toast("★ ปักหมุด " + clock(t)) }
}
/* ปิดแอปกลางคัน: เก็บส่วนที่บันทึกอัตโนมัติไว้แล้ว */
const recover = async () => {
  for (const r of await recAll()) if (r.live && r.id !== job?.data.id && !unsaved.has(r.id)) {
    const parts = await chunks(r.id), whole = parts.length >= (r.count || 1) && parts.every((c, i) => c.n === i);
    r.live = false; r.mt = Date.now(); r.name += whole ? " (กู้คืน)" : " (กู้คืนบางส่วน)"; await recPut(r);
  }
};
const flush = () => { if (job) { capture(); recPut(job.data); try { job.rec.requestData() } catch (e) {} } };
addEventListener("visibilitychange", () => document.hidden && flush());
addEventListener("pagehide", flush);
addEventListener("visibilitychange", () => document.hidden && play && link(play));
addEventListener("pagehide", () => play && link(play));

/* ---------- แผง ---------- */
const bar = el("div", { id: "xr", hidden: true, role: "region" });
bar.setAttribute("aria-label", "บันทึกและเล่นย้อนหลัง");
$("#center").append(bar);
const B = (text, label, go, cls) => { const b = el("button", { type: "button", textContent: text, title: label, className: cls || "" }); b.setAttribute("aria-label", label); b.onclick = go; return b };
const row = (...c) => el("div", { className: "xrrow" }, ...c);
const show = (cls, ...c) => { bar.className = cls; bar.hidden = false; bar.replaceChildren(...c) };
const close = () => { stopPlay(); if (!job) bar.hidden = true };
function drawRec() {
  const j = job; if (!j) return;
  show("recording", row(el("span", { className: "dot" + (j.paused ? " paused" : "") }), el("time", { className: "xrnow", textContent: clock(now(j)) }),
    B(j.paused ? "▶ ต่อ" : "❚❚ พัก", j.paused ? "บันทึกต่อ" : "พักการบันทึก", pause), B("★", "ปักหมุดช่วงสำคัญ", mark), B("■ หยุด", "หยุดและบันทึก", () => stop(), "rec")));
}
async function openPanel() {
  if (job) return drawRec();
  await stopPlay();
  const doc = docId();
  await recover().catch(console.warn);
  const list = doc ? (await recAll()).filter(r => r.doc === doc).sort((a, b) => b.t - a.t) : [];
  const items = list.map(r => el("li", {},
    el("div", {}, el("strong", { textContent: r.name }), el("br"), el("small", { textContent: new Date(r.t).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" }) + " · " + clock(r.dur) })),
    row(B("▶ เล่นย้อนหลัง", "เล่นย้อนหลัง " + r.name, () => openPlay(r.id, "replay")), B("🎧 ฟังและจด", "ฟังและจดเพิ่ม " + r.name, () => openPlay(r.id, "note")),
      B("✎", "เปลี่ยนชื่อ " + r.name, () => wform("เปลี่ยนชื่อการบันทึก", [["n", "ชื่อ", r.name]], [["ยกเลิก", null], ["ตกลง", async v => { if (!v.n.trim()) return; r.name = v.n.trim().slice(0, 80); r.mt = Date.now(); await recPut(r); changed(); openPanel() }, true]])),
      B("⤓ เสียง", "ส่งออกเสียง " + r.name, () => exportAudio(r)),
      B("🗑", "ลบ " + r.name, () => wconfirm("ลบ “" + r.name + "” ทั้งเสียงและเหตุการณ์? เอกสารไม่ถูกลบ", async () => { await recDel(r.id); changed(); openPanel() })))));
  show("panel", el("div", { className: "xrhead" }, el("strong", { textContent: "บันทึกและเล่นย้อนหลัง" }), B("✕", "ปิด", close)),
    row(B("● เริ่มบันทึก", "เริ่มบันทึก", start, "rec")),
    items.length ? el("ul", {}, ...items) : el("small", { textContent: doc ? "ยังไม่มีการบันทึกของเอกสารนี้" : "เปิดสมุดบันทึกหรือเอกสารก่อน" }));
}
/* ดูชนิดเสียงจากเนื้อไฟล์: Safari บางครั้งยังไม่บอกชนิดตอนเริ่มอัด ทำให้ไฟล์ MP4 ถูกติดป้ายเป็น WebM แล้วเล่นไม่ออก */
async function audioBlob(r) {
  const raw = new Blob(r.audio ? [r.audio] : (await chunks(r.id)).map(c => c.buf));
  const h = new Uint8Array(await raw.slice(0, 12).arrayBuffer()), tag = (at, text) => [...text].every((c, i) => h[at + i] === c.charCodeAt(0));
  const type = tag(4, "ftyp") ? "audio/mp4" : h[0] === 0x1a && h[1] === 0x45 && h[2] === 0xdf && h[3] === 0xa3 ? "audio/webm" : tag(0, "OggS") ? "audio/ogg" : r.type;
  return new Blob([raw], { type });
}
/* สำรองเมื่อตัวเล่นของเบราว์เซอร์เปิดไฟล์ไม่ได้: ถอดเสียงทั้งไฟล์แล้วทำเป็น WAV */
async function toWav(blob) {
  const Ctx = window.AudioContext || window.webkitAudioContext, ctx = new Ctx();
  try {
    const bytes = await blob.arrayBuffer(), buf = await new Promise((ok, no) => { const p = ctx.decodeAudioData(bytes, ok, no); p?.catch(no) });
    const src = buf.getChannelData(0), step = Math.max(1, Math.round(buf.sampleRate / 16000)), rate = Math.round(buf.sampleRate / step), n = Math.floor(src.length / step), v = new DataView(new ArrayBuffer(44 + n * 2));
    const text = (at, s) => { for (let i = 0; i < s.length; i++) v.setUint8(at + i, s.charCodeAt(i)) };
    text(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); text(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); text(36, "data"); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) { let sum = 0; for (let k = 0; k < step; k++) sum += src[i * step + k]; v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sum / step)) * 32767, true) }
    return new Blob([v.buffer], { type: "audio/wav" });
  } finally { ctx.close?.() }
}
/* กดเล่นแล้วเวลาไม่เดิน หรือเปิดไฟล์ไม่ได้: สลับไปเล่นจาก WAV ครั้งเดียว */
function guard(p, blob) {
  let done = false;
  const rescue = async () => {
    if (done || play !== p) return;
    done = true; clearTimeout(wait);
    try {
      const wav = await toWav(blob); if (play !== p) return;
      const at = p.audio.currentTime, speed = p.audio.playbackRate;
      URL.revokeObjectURL(p.url); p.audio.src = p.url = URL.createObjectURL(wav); p.audio.playbackRate = speed; if (at) p.audio.currentTime = at;
      p.audio.play().catch(() => drawPlayButton());
    } catch (e) { console.warn(e); if (play === p) { p.audio.pause(); drawPlayButton(); toast("เล่นเสียงนี้ไม่ได้ ลองกด ⤓ เสียง เพื่อส่งออกไฟล์") } }
  };
  p.audio.addEventListener("error", rescue);
  const wait = setTimeout(() => { if (!p.audio.paused && !p.audio.currentTime) rescue() }, 2000);
}
async function exportAudio(r) {
  const blob = await audioBlob(r), ext = blob.type.includes("mp4") ? "m4a" : blob.type.includes("ogg") ? "ogg" : "webm";
  const file = new File([blob], r.name.replace(/[\\/:*?"<>|]/g, "") + "." + ext, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) try { return await navigator.share({ files: [file] }) } catch (e) { if (e.name === "AbortError") return }
  const url = URL.createObjectURL(file), a = el("a", { href: url, download: file.name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/* ---------- เล่นย้อนหลัง ---------- */
let play = null;
async function loadImages(events, imgs = []) {
  const made = new Map();
  for (const e of events) for (const a of e.add || []) {
    const k = a[2];
    if (k.img === undefined) continue;
    const src = String(imgs[k.img] || "");
    if (!src.startsWith("data:image/")) { delete k.img; k.t = "none"; continue }
    let c = made.get(src);
    if (!c) { const im = new Image(); im.src = src; await im.decode(); c = el("canvas", { width: im.naturalWidth, height: im.naturalHeight }); c.getContext("2d").drawImage(im, 0, 0); made.set(src, c) }
    k.img = c;
  }
}
async function openPlay(id, mode) {
  await stopPlay();
  const data = await recGet(id);
  if (!data || data.doc !== docId()) return;
  const blob = await audioBlob(data);
  const events = data.events.map(e => e.add ? { ...e, add: e.add.map(([i, t0, k]) => [i, t0, { ...k }]) } : e);
  await loadImages(events, data.imgs);
  const items = new Map(), when = new Map();
  for (const e of events) for (const [i, t0, k] of e.add || []) { items.set(i, { k, t0, t1: e.t, box: e.box }); const s = sig(k, e.box); if (e.t > 0 && !when.has(s)) when.set(s, t0) }
  const url = URL.createObjectURL(blob), audio = new Audio(url);
  const p = play = { data, events, items, when, audio, url, mode, doc: data.doc, auto: true, later: false, tap: true, a: null, b: null, last: "", cache: new Map(), html: null,
    ink: !isText(), seen: new Map(), meta: new WeakMap(), begun: new WeakMap(), ver: 0 };
  if (p.ink) pages.forEach((pg, i) => { pg.s.forEach(k => p.meta.set(k, {})); p.seen.set(pg, { list: pg.s, box: pg.box ? pg.box.map(r1) : null, key: keyAt(i), removed: new Set() }) });
  if (mode === "replay") { unpick(); document.body.classList.add("xrplay"); if (!p.ink) { document.body.classList.add("xrlock"); p.html = wpage().innerHTML; p.editable = wpage().contentEditable; wpage().contentEditable = "false" } }
  audio.onplay = audio.onpause = () => drawPlayButton();
  drawPlayer();
  p.timer = setInterval(frame, 60);
  frame();
  guard(p, blob);
  audio.play().catch(() => drawPlayButton());
}
function stopPlay() {
  const p = play; if (!p) return Promise.resolve();
  const saved = link(p);
  play = null; clearInterval(p.timer); p.audio.pause(); URL.revokeObjectURL(p.url);
  document.body.classList.remove("xrplay", "xrlock");
  if (p.html !== null && docId() === p.doc) { wpage().innerHTML = p.html; wpage().contentEditable = p.editable }
  redraw();
  return saved;
}
/* ---------- เขียนตามเสียง: ติดตามสิ่งที่เขียนหรือลบระหว่างฟัง โดยไม่ยุ่งกับเอกสาร ---------- */
function track(p) {
  if (!p.ink || docId() !== p.doc) return;
  const T = r1(p.audio.currentTime);
  if (live && live.pts && !p.begun.has(live.pts)) p.begun.set(live.pts, T);
  pages.forEach((pg, i) => {
    const list = pg.s, box = pg.box ? pg.box.map(r1) : null;
    let st = p.seen.get(pg);
    if (st) st.key = keyAt(i);
    if (st && st.list === list) return;
    if (!st) {
      p.seen.set(pg, st = { list: [], box, key: keyAt(i), removed: new Set() });
      /* หน้าที่โหลดมาพร้อมหลายเส้น ไม่ใช่สิ่งที่เพิ่งเขียน */
      if (list.length > 1) { list.forEach(k => p.meta.set(k, {})); st.list = list; return }
    }
    const prev = st.list;
    /* ย่อขยายจอหรือแก้ทั้งหน้า: ลายเส้นถูกสร้างใหม่ ให้นับเป็นชิ้นเดิม */
    if (prev.length && prev.length === list.length && (String(st.box) !== String(box) || list.length > 1 && list.every(k => !p.meta.has(k))))
      list.forEach((k, n) => { const m = p.meta.get(prev[n]); if (m) p.meta.set(k, m) });
    else {
      const has = new Set(list);
      for (const k of prev) if (!has.has(k)) { st.removed.add(k); const m = p.meta.get(k); if (m) m.gone = T }
      for (const k of list) { st.removed.delete(k); const m = p.meta.get(k); if (!m) p.meta.set(k, { t0: p.begun.get(k.pts) ?? T, t1: T }); else { delete m.gone; m.dropped = false } }
    }
    st.list = list; st.box = box; p.ver++;
  });
}
const fresh = (p, k) => p.meta.get(k)?.t1 !== undefined;
/* ผูกสิ่งที่เขียนเพิ่มหรือลบเข้ากับเวลาในบันทึก เล่นรอบต่อไปจะขึ้นตรงจังหวะที่เขียน (เรียกซ้ำได้) */
function link(p) {
  track(p);
  if (!p.ink) return Promise.resolve();
  const data = p.data, events = data.events, d = data.dur || 0;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const after = t => { const n = events.findIndex(e => e.t > t); return n < 0 ? events.length : n };
  const snapshot = (key, t) => { for (let n = after(t) - 1; n >= 0; n--) if (events[n].pg === key && events[n].o) return events[n] };
  let top = 0, dirty = false;
  for (const e of events) for (const a of e.add || []) top = Math.max(top, a[0]);
  for (const [, st] of p.seen) {
    const key = st.key, box = st.box;
    if (key === undefined || key < 0) continue;
    for (const k of st.removed) {
      const m = p.meta.get(k);
      if (!m || m.gone === undefined || m.dropped || m.t1 !== undefined && !m.linked) continue;
      m.dropped = true; m.linked = false;
      const name = sig(k, box), ids = new Set();
      for (const e of events) if (e.pg === key) for (const a of e.add || []) if (sig(a[2], e.box) === name) ids.add(a[0]);
      const at = clamp(m.gone, .1, d), base = ids.size && snapshot(key, at);
      if (base && base.o.some(i => ids.has(i))) events.splice(after(at), 0, { t: at, pg: key, box, add: [], o: base.o.filter(i => !ids.has(i)) });
      if (ids.size) for (const e of events) if (e.pg === key && e.o && e.t >= at) e.o = e.o.filter(i => !ids.has(i));
      if (ids.size) dirty = true;
    }
    for (const k of st.list) {
      const m = p.meta.get(k);
      if (!m || m.t1 === undefined || m.linked) continue;
      const t1 = clamp(m.t1, .1, Math.max(.1, d)), t0 = clamp(m.t0, 0, t1), prev = snapshot(key, t1), id = ++top, n = after(t1);
      events.splice(n, 0, { t: t1, pg: key, box, add: [[id, t0, ser(k, data)]], o: [...(prev ? prev.o : []), id] });
      for (let later = n + 1; later < events.length; later++) if (events[later].pg === key && events[later].o) events[later].o = [...events[later].o, id];
      m.linked = true; p.when.set(sig(k, box), t0); dirty = true;
    }
  }
  if (!dirty) return Promise.resolve();
  data.mt = Date.now();
  return recPut(data).then(changed).catch(e => { console.warn(e); toast("บันทึกเส้นตามเสียงไม่สำเร็จ ลายมือยังอยู่ในเอกสาร") });
}
const seek = t => { const p = play; if (!p) return; p.audio.currentTime = Math.max(0, Math.min(p.data.dur, t)); frame() };
const place = (k, from, to) => {
  if (!from || !to || from.every((v, i) => Math.abs(v - to[i]) < .5)) return k;
  const s = to[2] / from[2];
  return { ...k, w: k.w * s, pts: k.pts.map(q => [to[0] + (q[0] - from[0]) * s, to[1] + (q[1] - from[1]) * s]) };
};
const pageIndex = key => pages.order && pages.order.length === pages.length ? pages.order.indexOf(key) : key;
const keyAt = i => pages.order && pages.order.length === pages.length ? pages.order[i] : i;
/* สิ่งที่ต้องแสดงบนหน้าที่กำลังดู ณ เวลา T */
function stateAt(T, key) {
  const p = play; let last = null; const coming = [];
  for (const e of p.events) {
    if (e.pg !== key || !e.add) continue;
    if (e.t <= T) last = e; else for (const a of e.add) if (a[1] <= T && a[1] < e.t && e.t > 0) coming.push([a, e]);
  }
  return { last, coming };
}
function partial(k, f) {
  if (k.t === "img" || k.t === "text" || k.t === "stamp") return null;
  if (k.pts.length === 2) { const [a, b] = k.pts; return { ...k, pts: [a, [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]] } }
  return { ...k, pts: k.pts.slice(0, Math.max(2, Math.ceil(k.pts.length * f))) };
}
function view() {
  const p = play; if (!p || p.mode !== "replay" || p.html !== null) return null;
  track(p);
  const T = p.audio.currentTime, key = keyAt(pi), { last, coming } = stateAt(T, key), box = page().box;
  const sign = [key, last && p.events.indexOf(last), coming.map(([a]) => a[0] + ":" + Math.floor((T - a[1]) * 16)).join(), p.later, p.ver, page().s.length, box && box.join()].join("/");
  if (p.cache.sign === sign) return p.cache.list;
  const list = [], gone = new Set([...p.seen.get(page())?.removed || []].filter(k => !fresh(p, k)).map(k => sig(k, box)));
  if (last) for (const id of last.o) { const it = p.items.get(id); if (it && !gone.has(sig(it.k, it.box))) { const k = place(it.k, it.box || last.box, box); if (k.t !== "none") list.push(k) } }
  for (const [[, t0, k], e] of coming) { if (gone.has(sig(k, e.box))) continue; const part = partial(k, (T - t0) / (e.t - t0)); if (part) list.push(place(part, e.box, box)) }
  if (p.later) { const had = new Set(); for (const it of p.items.values()) had.add(sig(it.k, it.box)); for (const k of page().s) if (!fresh(p, k) && !had.has(sig(k, box))) list.push(k) }
  for (const k of page().s) if (fresh(p, k)) list.push(k);
  p.cache = { sign, list };
  return list;
}
window.xrView = view;
window.xrOverlay = c => {
  const p = play; if (!p || p.mode !== "replay") return;
  const T = p.audio.currentTime, key = keyAt(pi);
  let dot = null;
  for (const e of p.events) if (e.laser && e.pg === key && e.t <= T && T - e.t < .35) dot = e.laser;
  if (dot) { c.save(); c.fillStyle = "#ff1744"; c.shadowColor = "#ff1744"; c.shadowBlur = 14; c.beginPath(); c.arc(dot[0], dot[1], 7 / Z, 0, 7); c.fill(); c.restore() }
};
function frame() {
  const p = play; if (!p) return;
  if (docId() !== p.doc) return void (close(), bar.hidden = true);
  track(p);
  const T = p.audio.currentTime, d = p.data.dur;
  if (p.b !== null && T >= p.b) p.audio.currentTime = p.a || 0;
  if (p.mode === "replay") {
    let shown = null, html = null;
    for (const e of p.events) { if (e.t > T) break; if (e.show !== undefined) shown = e.show; if (e.html !== undefined) html = e.html }
    if (p.auto && !live && shown !== null && shown !== p.shown) { p.shown = shown; const i = pageIndex(shown); if (i >= 0 && i !== pi) goPage(i) }
    if (p.html !== null) { if (html !== null && html !== p.lastHtml) { p.lastHtml = html; wpage().innerHTML = wclean(html) } }
    else redraw();
  }
  const range = $("#xr input[type=range]"), out = $("#xr time.xrnow");
  if (range && !p.dragging) range.value = T;
  if (range) range.style.setProperty("--p", (d ? Math.min(100, range.value / d * 100) : 0) + "%");
  if (out) out.textContent = clock(T) + " / " + clock(d);
}
function goPage(i) {
  if (deck) return goSlide(i);
  while (pages.length <= i) pages.push({ s: [], r: [] });
  pi = i; redraw();
}
function turn(by) { const i = pi + by; if (i >= 0 && i < (deck ? deck.count : pages.length)) goPage(i) }
function drawPlayButton() { const b = $("#xr .xrtoggle"); if (b && play) { const on = !play.audio.paused; b.textContent = on ? "❚❚" : "▶\uFE0E"; b.setAttribute("aria-label", on ? "หยุดชั่วคราว" : "เล่น"); b.title = on ? "หยุดชั่วคราว" : "เล่น" } }
function drawPins() {
  const track = $("#xr .xrtrack"), p = play; if (!track) return;
  track.querySelectorAll(".xrpin").forEach(n => n.remove());
  for (const t of p.data.marks) track.append(el("i", { className: "xrpin", style: `left:${Math.min(100, t / (p.data.dur || 1) * 100)}%` }));
}
function drawPlayer() {
  const p = play, range = el("input", { type: "range", min: 0, max: p.data.dur, step: .1, value: 0 });
  range.setAttribute("aria-label", "ตำแหน่งเวลา");
  range.oninput = () => { p.dragging = true; seek(+range.value) };
  range.onchange = () => p.dragging = false;
  const speed = el("select", {}, ...[.5, .75, 1, 1.25, 1.5, 2].map(v => el("option", { value: v, textContent: v + "×", selected: v === 1 })));
  speed.setAttribute("aria-label", "ความเร็ว"); speed.onchange = () => p.audio.playbackRate = +speed.value;
  const flag = (text, label, k) => { const b = B(text, label, () => { p[k] = !p[k]; b.classList.toggle("on", p[k]); b.setAttribute("aria-pressed", p[k]); p.shown = null; frame() }, p[k] ? "on" : ""); b.setAttribute("aria-pressed", p[k]); return b };
  const keysOpen = () => { try { return localStorage.getItem("xstage-player-open") === "1" } catch (e) { return false } };
  const keysButton = () => { const b = B("☰", "แสดง/ซ่อนปุ่ม", () => { const on = bar.classList.toggle("open"); b.setAttribute("aria-expanded", on); b.classList.toggle("on", on); try { localStorage.setItem("xstage-player-open", on ? "1" : "0") } catch (e) {} }, "xrmore" + (keysOpen() ? " on" : "")); b.setAttribute("aria-expanded", keysOpen()); return b };
  const ab = B("A-B", "เล่นซ้ำช่วง: แตะกำหนดจุดเริ่ม แตะอีกครั้งกำหนดจุดจบ", () => {
    const t = p.audio.currentTime;
    if (p.a === null) { p.a = t; ab.textContent = "A…B" }
    else if (p.b === null && t > p.a + 1) { p.b = t; ab.classList.add("on"); ab.textContent = "A-B " + clock(p.a) + "–" + clock(p.b) }
    else { p.a = p.b = null; ab.classList.remove("on"); ab.textContent = "A-B" }
  });
  const pins = B("★▸", "ไปหมุดถัดไป", () => { const t = p.data.marks.slice().sort((a, b) => a - b).find(m => m > p.audio.currentTime + .5) ?? Math.min(...p.data.marks); if (Number.isFinite(t)) seek(t); else toast("ยังไม่มีหมุด") });
  show("player",
    el("div", { className: "xrline" }, B("▶", "เล่น", () => p.audio.paused ? p.audio.play() : p.audio.pause(), "xrtoggle"), el("div", { className: "xrtrack" }, range), el("time", { className: "xrnow", textContent: "00:00 / " + clock(p.data.dur) }), keysButton(), B("✕", "ปิดการเล่น", () => openPanel())),
    el("div", { className: "xrkeys" }, B("−10", "ย้อน 10 วินาที", () => seek(p.audio.currentTime - 10)), B("+10", "เดินหน้า 10 วินาที", () => seek(p.audio.currentTime + 10)), speed, ab,
      B("‹", "หน้าก่อน", () => turn(-1)), B("›", "หน้าถัดไป", () => turn(1)), B("★", "ปักหมุดช่วงสำคัญ", mark), pins),
    el("div", { className: "xrmodes" },
      ...(p.mode === "replay" ? [flag("ตามหน้า", "เปลี่ยนหน้าอัตโนมัติ", "auto"), flag("ที่แก้ทีหลัง", "แสดงสิ่งที่เขียนเพิ่มภายหลัง", "later")] : []),
      flag("แตะฟัง", "แตะลายมือเพื่อย้อนฟัง", "tap"),
      B(p.mode === "replay" ? "🎧 จดเพิ่ม" : "▶ เล่นย้อนหลัง", "สลับโหมด", async () => { const t = p.audio.currentTime; await openPlay(p.data.id, p.mode === "replay" ? "note" : "replay"); seek(t) })));
  bar.classList.toggle("open", keysOpen()); drawPins(); drawPlayButton();
}
/* แตะลายมือเพื่อย้อนฟัง ใช้กับเครื่องมือ “เลื่อน/กด” (หรือแตะด้วยนิ้วเมื่อปิดเขียนด้วยนิ้ว) จึงไม่ชนกับการเขียน
   เอกสารข้อความตอนเล่นย้อนหลังแก้ไม่ได้ แตะได้เลย */
let tapAt = null;
const onPaper = e => e.target === cv || !!e.target.closest?.("#viewer,#stage") && !e.target.closest("#typing,button,input,select,a,video,audio");
const locked = () => play && play.html !== null;
addEventListener("pointerdown", e => {
  if (!play || !onPaper(e) && !(locked() && e.target.closest?.("#typing"))) return;
  tapAt = [e.clientX, e.clientY];
  if (locked()) { e.stopImmediatePropagation(); e.preventDefault() }
}, true);
addEventListener("pointerup", e => {
  const a = tapAt; tapAt = null;
  const p = play;
  if (!p || !a) return;
  if (locked()) e.stopImmediatePropagation();
  const reading = tool === "move" || e.pointerType === "touch" && !fingerDraws();
  if (!p.tap || !p.ink || !reading || Math.hypot(e.clientX - a[0], e.clientY - a[1]) > 8) return;
  const at = pos(e), list = p.mode === "replay" ? view() || [] : page().s, box2 = page().box;
  const hit = [...list].reverse().find(k => { if (k.t === "erase") return false; const b = box(k); return at[0] >= b[0] - 8 && at[0] <= b[2] + 8 && at[1] >= b[1] - 8 && at[1] <= b[3] + 8 });
  if (!hit) return;
  const t = fresh(p, hit) ? p.meta.get(hit).t0 : p.when.get(sig(hit, box2));
  if (t === undefined) return toast("สิ่งนี้ไม่ได้เขียนขณะบันทึกครั้งนี้");
  seek(t - 3); p.audio.play();
}, true);
addEventListener("keydown", e => {
  if (!play || e.target.closest("input,select,textarea,[contenteditable=true]")) return;
  if (e.key === " ") { e.preventDefault(); play.audio.paused ? play.audio.play() : play.audio.pause() }
  else if (e.key === "ArrowLeft") { e.preventDefault(); e.stopImmediatePropagation(); seek(play.audio.currentTime - 10) }
  else if (e.key === "ArrowRight") { e.preventDefault(); e.stopImmediatePropagation(); seek(play.audio.currentTime + 10) }
  else if (play.html !== null && (e.ctrlKey || e.metaKey || e.key === "Delete" || e.key === "Backspace")) { e.preventDefault(); e.stopImmediatePropagation() }
}, true);

/* ---------- ปุ่มเปิด ---------- */
const icon = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="3" width="7" height="11" rx="3.5"/><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21M9 21h6"/></svg>';
const openButton = () => { const b = el("button", { type: "button", className: "xrbtn", title: "บันทึกและเล่นย้อนหลัง" }); b.setAttribute("aria-label", "บันทึกและเล่นย้อนหลัง"); b.innerHTML = icon; b.onclick = () => bar.hidden || bar.className === "recording" ? openPanel() : close(); return b };
const tb = openButton(); tb.id = "treplay"; $("#paper").before(tb);
const wt = $("#wbar .wtabs"); if (wt) { const b = openButton(); b.id = "wreplay"; wt.append(b) }

/* ---------- ซิงก์ Google Drive ---------- */
const b64 = buf => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(",") + 1)); r.onerror = () => no(r.error); r.readAsDataURL(new Blob([buf])) });
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
async function sync({ remote, each, set, sent, got, owners }) {
  const local = new Map((await recAll()).filter(r => !r.live).map(r => [r.id, r]));
  const keys = new Set([...local.keys()].map(id => "rep:" + id));
  for (const k of [...remote.keys(), ...Object.keys(SY.base)]) if (k.startsWith("rep:")) keys.add(k);
  for (const key of keys) await each(key, async () => {
    const id = key.slice(4), l = local.get(id), r = remote.get(key), Rh = r ? r.h : null, B = SY.base[key] ?? null, L = l ? String(l.mt) + "." + l.marks.length : null;
    if (L === Rh) return set(key, L);
    const push = async () => {
      const audio = await b64(await (await audioBlob(l)).arrayBuffer()), { audio: _, ...meta } = l;
      await drivePut(key, r, JSON.stringify({ ...meta, b64: audio }), L); set(key, L); sent();
    };
    if (L === null) {
      if (B !== null) { if (r && Rh !== null) { await drivePut(key, r, "", null); sent() } return set(key, null) }
      if (Rh === null) return;
    } else if (Rh === null) {
      if (B !== null && r && B === L) { await recDel(id); set(key, null); got(); return }
      return push();
    } else if (Rh === B || Number(L.split(".")[0]) > Number(Rh.split(".")[0])) return push();
    const v = await (await driveGet(r)).json();
    if (v.id !== id || typeof v.doc !== "string" || !Array.isArray(v.events) || typeof v.b64 !== "string") throw new Error("ข้อมูลบันทึกจากคลาวด์ไม่ถูกต้อง");
    const { b64: data, ...meta } = v;
    await recPut({ ...meta, marks: Array.isArray(meta.marks) ? meta.marks : [], name: String(meta.name).slice(0, 80), type: String(meta.type), audio: unb64(data), live: false });
    set(key, Rh); got();
  });
}
/* สมุดถูกลบถาวร: เสียงและเหตุการณ์ของสมุดนั้นลบตาม (ซิงก์จะลบบนคลาวด์ด้วย) */
async function forget(docs) {
  const gone = new Set(docs);
  for (const r of await recAll()) if (gone.has(r.doc)) await recDel(r.id);
}
window.XReplay = { sync, forget, open: openPanel, start, stop, pause, mark, state: () => ({ rec: job && job.data, play: play && { mode: play.mode, t: play.audio.currentTime, dur: play.data.dur, paused: play.audio.paused } }), seek };
})();
