/* X-Stage Notes · บันทึกข้อมูลให้ปลอดภัย
   XSave  : ลองซ้ำเมื่อบันทึกพลาด บอกสถานะ กำลังบันทึก / บันทึกแล้ว / ไม่สำเร็จ และเก็บงานที่ยังบันทึกไม่ได้ไว้ลองใหม่
   XJournal: เก็บเสียงที่กำลังอัดเป็นช่วง ๆ ลงเครื่องทันที ปิดแอปกลางคันกู้คืนได้ ตรวจว่าครบทุกช่วง */
(() => {
"use strict";
const tr = s => window.T ? window.T(s) : s;
const sleep = ms => new Promise(ok => setTimeout(ok, ms));

/* ---------- ลองซ้ำ ---------- */
const WAITS = [0, 500, 2000];
async function attempt(write) {
  let error;
  for (const wait of WAITS) {
    if (wait) await sleep(wait);
    try { await write(); return true } catch (e) { error = e; console.warn(e) }
  }
  attempt.last = error;
  return false;
}

/* ---------- ป้ายสถานะ ---------- */
let pill = null, hide = 0;
function show(state, text, retry = true) {
  if (!pill) {
    const style = document.createElement("style");
    style.textContent = `#xsave{position:fixed;left:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));z-index:60;display:flex;align-items:center;gap:8px;max-width:min(460px,calc(100% - 16px));padding:5px 12px;border-radius:999px;font-size:13px;line-height:1.4;background:#1d2130ee;color:#fff;box-shadow:0 4px 14px #0004;pointer-events:none}
#xsave[hidden]{display:none}#xsave[data-state=fail]{background:#b4232a;border-radius:14px;pointer-events:auto}#xsave[data-state=ok]{background:#0b6b3a}
#xsave button{flex:none;min-height:30px;padding:0 10px;border:1px solid #fff;border-radius:999px;background:transparent;color:#fff;font:inherit;cursor:pointer}#xsave button[hidden]{display:none}`;
    document.head.append(style);
    pill = document.createElement("div"); pill.id = "xsave"; pill.setAttribute("role", "status"); pill.hidden = true;
    const label = document.createElement("span"), again = document.createElement("button");
    again.type = "button"; again.textContent = "ลองใหม่"; again.onclick = () => retryAll();
    pill.append(label, again);
  }
  /* หน้าต่าง dialog ที่เปิดอยู่บังทุกอย่าง จึงย้ายป้ายเข้าไปด้วย */
  const home = [...document.querySelectorAll("dialog[open]")].pop() || document.body;
  if (pill.parentNode !== home) home.append(pill);
  clearTimeout(hide);
  pill.hidden = !state; if (!state) return;
  pill.dataset.state = state;
  pill.firstChild.textContent = tr(text);
  pill.lastChild.hidden = state !== "fail" || !retry;
  if (state === "ok") hide = setTimeout(() => { pill.hidden = true }, 1400);
}

/* ---------- งานบันทึกที่ติดตามผล ---------- */
const latest = new Map(), queue = new Map(), failed = new Map();
let busy = 0, again = 0;
const FAIL = "บันทึกไม่สำเร็จ ข้อมูลยังอยู่ในหน้านี้ อย่าเพิ่งปิดแอป (ตรวจพื้นที่ว่างในเครื่อง)";
/* write ต้องเขียนข้อมูลล่าสุดของ key เดิมซ้ำได้ งานใหม่ของ key เดียวกันแทนงานเก่า */
async function run(key, write, { announce = false } = {}) {
  latest.set(key, write);
  /* null = มีงานใหม่กว่าของ key เดียวกันมาแทน ให้รอผลของงานนั้น */
  const job = (queue.get(key) || Promise.resolve()).then(async () => {
    if (latest.has(key) && latest.get(key) !== write) return null;
    const ok = await attempt(write);
    if (latest.has(key) && latest.get(key) !== write) return null;
    if (ok) { failed.delete(key); latest.delete(key) } else failed.set(key, write);
    return ok;
  });
  queue.set(key, job.catch(() => false));
  busy++;
  const slow = setTimeout(() => show("saving", "กำลังบันทึก…"), 500);
  const before = failed.size;
  let ok = await job;
  while (ok === null) ok = await queue.get(key);
  clearTimeout(slow); busy--;
  if (failed.size) { show("fail", FAIL); if (!again) again = setInterval(retryAll, 15000) }
  else if (!busy) {
    clearInterval(again); again = 0;
    if (announce || before || pill && !pill.hidden) show("ok", "บันทึกแล้ว");
  }
  return ok;
}
function retryAll() { for (const [key, write] of [...failed]) run(key, write, { announce: true }) }
addEventListener("beforeunload", e => { if (failed.size) { e.preventDefault(); e.returnValue = "" } });
window.XSave = { attempt, run, retryAll, show, wait: key => queue.get(key) || Promise.resolve(), get failed() { return failed.size } };

/* ---------- สมุดรายวันเสียงอัด ---------- */
let dbp = null;
const db = () => dbp || (dbp = new Promise((ok, no) => {
  const q = indexedDB.open("xstage-journal", 1);
  q.onupgradeneeded = () => { q.result.createObjectStore("job", { keyPath: "id" }); q.result.createObjectStore("chunk", { keyPath: ["id", "n"] }) };
  q.onsuccess = () => ok(q.result); q.onerror = () => { dbp = null; no(q.error) };
}));
async function tx(mode, run) {
  const d = await db();
  return new Promise((ok, no) => {
    const t = d.transaction(["job", "chunk"], mode), q = run(t.objectStore("job"), t.objectStore("chunk"));
    t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error);
  });
}
const range = id => IDBKeyRange.bound([id, 0], [id, 1e9]);
const active = new Set();
const forget = id => tx("readwrite", (job, chunk) => { job.delete(id); chunk.delete(range(id)) }).catch(e => console.warn(e));
/* ประกอบช่วงเสียงตามลำดับ ช่วงที่หายไปนับเป็น missing และใช้ได้เฉพาะส่วนต้นที่ต่อเนื่อง */
function assemble(info, parts) {
  const bytes = [];
  let n = 0;
  while (parts.has(n)) bytes.push(parts.get(n++));
  const total = Math.max(info.count, ...[...parts.keys()].map(k => k + 1), 0);
  return { blob: new Blob(bytes, { type: info.type || "" }), missing: total - parts.size, usable: n, total };
}
function start(meta) {
  const info = { ...meta, id: "j" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), t: Date.now(), beat: Date.now(), count: 0, type: "" };
  const pending = new Map();
  let writes = Promise.resolve(), saved = 0, warned = false;
  active.add(info.id);
  /* ล็อกบอกแท็บอื่นว่างานนี้ยังอัดอยู่ ปิดแอปแล้วล็อกหลุดเอง */
  let release = () => {};
  navigator.locks?.request("xstage-journal:" + info.id, () => new Promise(ok => { release = ok })).catch(() => {});
  const done = () => { active.delete(info.id); release() };
  const flush = async () => {
    for (const [n, blob] of [...pending]) {
      const buf = await blob.arrayBuffer();
      if (!await attempt(() => tx("readwrite", (job, chunk) => { info.beat = Date.now(); chunk.put({ id: info.id, n, buf }); job.put({ ...info }) }))) return false;
      pending.delete(n); saved++;
    }
    return true;
  };
  return {
    id: info.id,
    add(blob) {
      if (!blob || !blob.size) return writes;
      if (blob.type) info.type = blob.type;
      pending.set(info.count++, blob);
      return writes = writes.then(flush).then(ok => {
        if (!ok) { warned = true; show("fail", "บันทึกเสียงลงเครื่องไม่สำเร็จ กำลังเก็บไว้ในหน่วยความจำ อย่าปิดแอป", false) }
        else if (warned) { warned = false; show("ok", "บันทึกแล้ว") }
        return ok;
      });
    },
    /* จบการอัด: ได้ไฟล์ครบจากในเครื่องรวมกับส่วนที่ยังค้างในหน่วยความจำ */
    async finish(type) {
      await writes; await flush();
      if (type) info.type = type;
      let rows = [];
      try { rows = await tx("readonly", (job, chunk) => chunk.getAll(range(info.id))) } catch (e) { console.warn(e) }
      const parts = new Map(rows.map(r => [r.n, r.buf]));
      for (const [n, blob] of pending) parts.set(n, blob);
      const out = assemble(info, parts);
      return { ...out, at: info.t, stored: saved, unsaved: pending.size };
    },
    async drop() { await writes; await forget(info.id); done() },
    keep() { writes.then(done) },
  };
}
/* งานอัดที่ค้างจากครั้งก่อน (ไม่รวมงานที่ยังอัดอยู่ในหน้านี้หรือแท็บอื่น) */
async function orphans(kind) {
  let jobs = [];
  try { jobs = await tx("readonly", job => job.getAll()) } catch (e) { return [] }
  let held = null;
  try { if (navigator.locks) held = new Set((await navigator.locks.query()).held.map(l => l.name)) } catch (e) {}
  const out = [];
  for (const info of jobs) {
    if (info.kind !== kind || active.has(info.id)) continue;
    if (held ? held.has("xstage-journal:" + info.id) : Date.now() - info.beat < 15000) continue;
    const rows = await tx("readonly", (job, chunk) => chunk.getAll(range(info.id)));
    out.push({ ...info, ...assemble(info, new Map(rows.map(r => [r.n, r.buf]))) });
  }
  return out;
}
window.XJournal = { start, orphans, forget };
})();

/* ---------- ไมโครโฟน: โหมดอัด เลือกไมค์ มิเตอร์ เตือนหลุด เวลาที่อัดได้อีก ---------- */
(() => {
"use strict";
const KEY = "xstage-mic";
const MODES = {
  original: { name: "ต้นฉบับ", hint: "ไม่ปรับแต่งเสียง เหมาะกับร้องเพลงและเล่นดนตรี", audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } },
  clear: { name: "เสียงพูดชัด", hint: "ลดเสียงรบกวนและเสียงก้อง ปรับความดังให้ เหมาะกับห้องเรียน", audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } },
  quiet: { name: "ห้องเงียบ", hint: "ช่วยขยายเสียงเบา ไม่ตัดเสียงใด ๆ ออก เหมาะกับห้องที่เงียบอยู่แล้ว", audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } },
};
const prefs = () => { let p = {}; try { p = JSON.parse(localStorage.getItem(KEY)) || {} } catch (e) {} return { mode: MODES[p.mode] ? p.mode : "clear", id: typeof p.id === "string" ? p.id : "" } };
const set = change => { try { localStorage.setItem(KEY, JSON.stringify({ ...prefs(), ...change })) } catch (e) {} };
const streams = new Set();
const live = s => s.getTracks().some(t => t.readyState === "live");
const recording = () => { for (const s of streams) if (!live(s)) streams.delete(s); return streams.size > 0 };

/* เปิดไมค์ตามโหมดและตัวที่เลือกไว้ ถ้าตัวนั้นไม่อยู่ใช้ไมค์หลักแทนและบอกใน stream.fallback */
async function open(extra = {}) {
  const { mode, id } = prefs(), audio = { ...MODES[mode].audio };
  let stream, fallback = false;
  try { stream = await navigator.mediaDevices.getUserMedia({ ...extra, audio: id ? { ...audio, deviceId: { exact: id } } : audio }) }
  catch (e) {
    if (!id || !["OverconstrainedError", "NotFoundError", "DevicesNotFoundError"].includes(e?.name)) throw e;
    stream = await navigator.mediaDevices.getUserMedia({ ...extra, audio }); fallback = true;
  }
  stream.fallback = fallback;
  streams.add(stream);
  return stream;
}
async function devices() {
  try { return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === "audioinput" && d.deviceId && d.label) } catch (e) { return [] }
}
/* ระดับเสียง 0..1 ส่งให้ show ประมาณ 15 ครั้งต่อวินาที คืนฟังก์ชันหยุด */
function meter(stream, show) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return () => {};
  let c, source, timer;
  try {
    c = new Ctx(); source = c.createMediaStreamSource(stream);
    const a = c.createAnalyser(); a.fftSize = 1024; source.connect(a);
    const d = new Float32Array(a.fftSize);
    c.resume?.();
    timer = setInterval(() => {
      a.getFloatTimeDomainData(d);
      let sum = 0, peak = 0;
      for (const v of d) { sum += v * v; peak = Math.max(peak, Math.abs(v)) }
      /* -60 dB ถึง 0 dB */
      show(Math.max(0, Math.min(1, 1 + Math.log10(Math.sqrt(sum / d.length) + 1e-9) / 3)), peak);
    }, 66);
  } catch (e) { console.warn(e) }
  return () => { clearInterval(timer); try { source?.disconnect(); c?.close() } catch (e) {} };
}
/* เรียก lost ครั้งเดียวเมื่อไมค์ถูกถอด หรือถูกระบบแย่งไปนานเกิน 3 วินาที */
function watch(stream, lost) {
  const track = stream.getAudioTracks()[0];
  if (!track) return () => {};
  let done = false, muted = 0;
  const fire = why => { if (done) return; done = true; stop(); lost(why) };
  const ended = () => fire("ended"), mute = () => { clearTimeout(muted); muted = setTimeout(() => fire("muted"), 3000) }, unmute = () => clearTimeout(muted);
  const stop = () => { clearTimeout(muted); track.removeEventListener("ended", ended); track.removeEventListener("mute", mute); track.removeEventListener("unmute", unmute) };
  track.addEventListener("ended", ended); track.addEventListener("mute", mute); track.addEventListener("unmute", unmute);
  return stop;
}
/* พื้นที่ว่างโดยประมาณ หารสองเพราะระหว่างอัดมีสำเนากู้คืนอีกชุด คืนจำนวนวินาที หรือ null ถ้าบอกไม่ได้ */
async function remaining(bytesPerSecond, cap = Infinity) {
  try {
    const { quota, usage } = await navigator.storage.estimate();
    if (!quota) return null;
    return Math.max(0, Math.min((quota - usage) / 2, cap) / bytesPerSecond);
  } catch (e) { return null }
}
const duration = s => s >= 3600 ? Math.floor(s / 3600) + " ชม. " + Math.floor(s % 3600 / 60) + " นาที" : Math.floor(s / 60) + " นาที";
/* กันหน้าจอดับระหว่างอัด (เครื่องที่รองรับ) คืนฟังก์ชันปล่อย */
function awake() {
  let lock = null, off = false;
  const take = async () => { try { lock = await navigator.wakeLock?.request("screen"); if (off) lock?.release() } catch (e) {} };
  const again = () => { if (!document.hidden && !off) take() };
  document.addEventListener("visibilitychange", again); take();
  navigator.storage?.persist?.().catch(() => {});
  return () => { off = true; document.removeEventListener("visibilitychange", again); lock?.release().catch(() => {}) };
}
addEventListener("beforeunload", e => { if (recording()) { e.preventDefault(); e.returnValue = "" } });
window.XMic = { MODES, prefs, set, open, devices, meter, watch, remaining, duration, awake, recording };
})();
