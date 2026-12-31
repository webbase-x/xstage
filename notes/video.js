/* ตัดต่อวิดีโอ: เส้นเวลา แยก/ตัดคลิป ความเร็ว เสียง เพลง ข้อความ สติกเกอร์ ฟิลเตอร์ และส่งออกเป็นไฟล์ใหม่ (ไฟล์ต้นฉบับไม่ถูกแก้) */
(() => {
"use strict";
const css = document.createElement("style");
css.textContent = `
#vedit{position:absolute;right:14px;top:14px;z-index:6;background:var(--brand,#4353e0);color:#fff;border:0;border-radius:999px;padding:10px 18px;font-weight:700;box-shadow:0 4px 14px #0006}
#xv{position:fixed;inset:0;z-index:200;background:#e9ecf5;color:#17213a;display:flex;flex-direction:column;font-size:14px;-webkit-user-select:none;user-select:none;touch-action:manipulation;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)}
#xv::before{content:"";position:absolute;left:0;right:0;top:0;height:env(safe-area-inset-top,0px);background:#161c3a}
#xv button,#xv select{background:#fff;color:#17213a;border:1px solid #d5dbea;border-radius:6px;font:inherit;min-height:36px;padding:4px 9px;cursor:pointer;box-shadow:none}
#xv button:disabled{opacity:.35}#xv select{color:#17213a}#xv button.on{background:var(--brand,#4353e0);border-color:var(--brand,#4353e0);color:#fff}
#xv .vtop{display:flex;align-items:center;gap:6px;padding:6px 8px;background:#161c3a;color:#fff}#xv .vtop b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#xv .vtop button{background:#ffffff1f;border-color:transparent;color:#fff}#xv .vtop button.on{background:var(--brand,#4353e0)}#xv .vtop .vx{background:transparent;font-size:20px}
#xv .vstage{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:6px 8px;background:#dfe3ee}
#xv .vstage canvas{max-width:100%;max-height:100%;background:#000;touch-action:none;border-radius:4px;box-shadow:0 2px 10px #161c3a40}
#xv .vbar{display:flex;align-items:center;justify-content:center;gap:8px;padding:4px 8px;background:#fff;border-top:1px solid #d5dbea}#xv .vbar time{flex:1;font-variant-numeric:tabular-nums;font-size:13px;color:#66728c;white-space:nowrap}#xv .vbar .vplay{width:44px;min-height:44px;border-radius:50%;font-size:17px;padding:0;background:var(--brand,#4353e0);border-color:var(--brand,#4353e0);color:#fff}#xv .vbar span{flex:1;display:flex;justify-content:flex-end;gap:6px}
#xv .vtlwrap{position:relative;background:#f3f5fa;border-top:1px solid #d5dbea}#xv .vin{max-height:30vh;overflow-y:auto;scrollbar-width:none}
#xv .vhead{position:absolute;left:50%;top:0;bottom:0;width:2px;margin-left:-1px;background:#161c3a;z-index:3;pointer-events:none;border-radius:2px}
#xv .vtl{overflow-x:auto;overflow-y:hidden;scrollbar-width:none;touch-action:pan-x}
#xv .vin{position:relative;box-sizing:content-box;width:max-content;padding:6px 0 8px}
#xv .vclips{display:flex;height:52px}
#xv .vclip{position:relative;flex:none;height:52px;box-sizing:border-box;border:2px solid transparent;border-right:1px solid #f3f5fa;border-radius:6px;overflow:hidden;background:#cfd5e6}
#xv .vclip canvas{display:block;height:100%;pointer-events:none}#xv .vclip small{position:absolute;left:12px;bottom:2px;font-size:10px;background:#000a;color:#fff;border-radius:4px;padding:0 4px;pointer-events:none}
#xv .vrow{position:relative;height:26px;margin-top:5px}
#xv .vitem{position:absolute;top:0;height:26px;box-sizing:border-box;border:2px solid transparent;border-radius:6px;background:#b45309;color:#fff;font-size:12px;line-height:22px;padding:0 12px;white-space:nowrap;overflow:hidden}
#xv .vitem.music{background:#0f766e}#xv .vitem.pip{background:#7c3aed}
#xv .sel{border-color:#ffb020!important}
#xv .vh{position:absolute;top:0;bottom:0;width:14px;background:#ffb020;touch-action:none;cursor:ew-resize;z-index:2}#xv .vh::after{content:"";position:absolute;left:6px;top:30%;bottom:30%;width:2px;background:#161c3a}#xv .vh.l{left:0}#xv .vh.r{right:0}
#xv .vpanel{flex:none;display:flex;flex-direction:column;gap:6px;padding:8px 10px;background:#fff;border-bottom:1px solid #d5dbea;max-height:30vh;overflow:auto}
#xv .vpanel label{display:flex;align-items:center;gap:8px}#xv .vpanel label span{width:76px;flex:none;font-size:13px}#xv .vpanel input[type=range]{flex:1;min-width:0;accent-color:var(--brand,#4353e0)}#xv .vpanel output{width:44px;text-align:right;font-size:12px}
#xv .vpanel input[type=text]{flex:1;min-width:0;font:inherit;font-size:16px;border:1px solid #cdd4e6;border-radius:8px;padding:8px;background:#fff;color:#111;-webkit-user-select:text;user-select:text}
#xv .vpanel .vchips{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}#xv .vsw{width:32px;min-height:32px;border-radius:50%!important;border:2px solid #cdd4e6!important;padding:0!important}
#xv .vbusy{position:absolute;inset:0;background:#f3f5faf2;z-index:10;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:20px;text-align:center}#xv .vbusy progress{width:min(320px,80%);accent-color:var(--brand,#4353e0)}
#xv .vmsg{position:absolute;left:50%;top:60px;transform:translateX(-50%);background:#000c;color:#fff;border-radius:999px;padding:8px 16px;z-index:11;pointer-events:none;max-width:90%;text-align:center}
@media(max-height:500px){#xv .vtop{padding:2px 8px}#xv .vclips,#xv .vclip{height:34px}#xv .vrow{height:20px;margin-top:2px}#xv .vitem{height:20px;line-height:16px}#xv .vin{padding-top:3px;padding-bottom:3px}#xv .vbar{padding:0 8px}#xv .vbar .vplay{width:34px;min-height:34px}#xv .xrtabs{display:none}#xv .vpanel{max-height:26vh;padding:4px 10px;gap:4px 10px;flex-direction:row;flex-wrap:wrap;justify-content:center;align-items:center}#xv .vpanel label{flex:1 1 300px}}`;
css.textContent += `
#xv .vtop button svg,#xv .vbar button svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;vertical-align:middle}
#xv .vclips .vadd{flex:none;width:44px;height:52px;margin-left:6px;font-size:22px;padding:0}
#xv .vsw.sel{border-color:#4353e0!important;box-shadow:0 0 0 2px #4353e0}#xv .vpanel small{color:#66728c;text-align:center}
#xv .vpanel .vcover{align-self:center;flex:none;max-width:60%;max-height:90px;border-radius:6px;box-shadow:0 2px 8px #0004}
#xv .vsub{display:flex;gap:6px;align-items:center}#xv .vsub input{flex:1;min-width:0}#xv .vsub button{flex:none;font-variant-numeric:tabular-nums}
#xv .vbusy input[type=search]{width:min(360px,90%);font:inherit;font-size:16px;border:1px solid #cdd4e6;border-radius:8px;padding:9px;background:#fff;color:#111;-webkit-user-select:text;user-select:text}
#xv .vfind{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;max-width:520px;max-height:55%;overflow:auto}
#xv.vfull{background:#000}#xv.vfull .vtop,#xv.vfull .xrtabs,#xv.vfull .vtools,#xv.vfull .vpanel,#xv.vfull .vtlwrap{display:none!important}#xv.vfull .vstage{padding:0;background:#000}#xv.vfull .vstage canvas{border-radius:0;width:100%;height:100%;object-fit:contain}
@media(max-width:420px){#xv .vtop{gap:4px;padding-left:6px;padding-right:4px}#xv .vtop button{padding:4px 7px}}
`;
document.head.append(css);

const mk = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k !== null && k !== undefined)); return n };
const btn = (text, label, go, cls) => { const b = mk("button", { type: "button", textContent: text, className: cls || "", title: label }); b.setAttribute("aria-label", label); b.onclick = go; return b };
const uid = () => Math.random().toString(36).slice(2, 9);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const time = s => { s = Math.max(0, s || 0); return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(Math.floor(s % 60)).padStart(2, "0") + "." + Math.floor(s * 10 % 10) };
const FILTERS = [["none", "ปกติ", 0, 1, 1, 0], ["vivid", "สดใส", .02, 1.1, 1.4, 0], ["warm", "อบอุ่น", .02, 1, 1.1, .12], ["cool", "เย็น", 0, 1.02, 1, -.12], ["bw", "ขาวดำ", 0, 1.08, 0, 0], ["soft", "นุ่มนวล", .08, .9, .9, .03], ["drama", "เข้ม", -.04, 1.3, 1.1, 0]];
const RATIOS = [["orig", "ต้นฉบับ"], ["9:16", "9:16"], ["16:9", "16:9"], ["1:1", "1:1"], ["4:5", "4:5"]];
const COLORS = ["#ffffff", "#111111", "#ffe14d", "#ff4d55", "#3b82f6", "#22c55e", "#f472b6"];
const TRANS = [["none", "ไม่มี"], ["dissolve", "ละลาย"], ["slide", "เลื่อนเข้า"], ["wipe", "กวาด"], ["zoom", "ซูมเข้า"], ["black", "ผ่านดำ"], ["white", "แฟลชขาว"]];
const ANIMS = [["none", "ไม่มี"], ["zoomin", "ค่อย ๆ ซูมเข้า"], ["zoomout", "ค่อย ๆ ซูมออก"], ["panl", "แพนซ้าย"], ["panr", "แพนขวา"]];
const TANIMS = [["none", "ไม่มี"], ["fade", "จางเข้าออก"], ["pop", "เด้ง"], ["up", "เลื่อนขึ้น"], ["type", "พิมพ์ดีด"]];
const EFFECTS = [["none", "ไม่มี"], ["vignette", "ขอบมืด"], ["shake", "สั่น"], ["pulse", "ซูมจังหวะ"], ["flash", "แฟลช"], ["glitch", "ภาพกระตุก"], ["oldfilm", "ฟิล์มเก่า"], ["mirror", "กระจก"], ["cinema", "แถบหนัง"]];
const BGS = ["#000000", "#ffffff", "#161c3a", "#4353e0", "#ffb020", "#22c55e", "#f472b6"];
const newClip = src => ({ id: uid(), src: src.id, in: 0, out: src.dur, speed: 1, vol: 1, rot: 0, flip: false, filter: "none", bright: 0, contrast: 0, sat: 0, fade: false, fit: "contain", trans: "none", anim: "none", chroma: false });

let S = null; // สถานะของตัวตัดต่อที่เปิดอยู่

/* ---------- เก็บงานค้าง ---------- */
let dbp = null;
const db = () => dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open("xstage-video", 1); r.onupgradeneeded = () => r.result.createObjectStore("p", { keyPath: "id" }); r.onsuccess = () => ok(r.result); r.onerror = () => { dbp = null; no(r.error) } }));
const store = async (mode, run) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction("p", mode), q = run(t.objectStore("p")); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error) }) };
async function save() {
  const s = S; if (!s) return;
  clearTimeout(s.saveT); s.saveT = 0;
  if (!s.dirty) return;
  try {
    const used = new Set([...s.P.clips, ...pips(), ...tracks()].map(c => c.src).concat(s.P.bgImg || [], s.P.cover?.src || [])), files = [];
    for (const src of s.sources.values()) if (src.id !== "main" && used.has(src.id)) files.push({ id: src.id, name: src.file.name, type: src.file.type, buf: await src.file.arrayBuffer() });
    await store("readwrite", o => o.put({ id: s.key, P: JSON.parse(JSON.stringify(s.P)), files, t: Date.now() }));
  } catch (e) { console.warn(e); say("พื้นที่ในเครื่องไม่พอ งานตัดต่อนี้อาจไม่ถูกจำไว้") }
}
const touch = () => { const s = S; if (!s) return; s.dirty = true; clearTimeout(s.saveT); s.saveT = setTimeout(save, 900) };

/* ---------- แหล่งไฟล์ ---------- */
const kindOf = f => f.type.startsWith("video/") || /\.(mp4|m4v|mov|webm|mkv|3gp)$/i.test(f.name) ? "video" : f.type.startsWith("audio/") || /\.(mp3|wav|m4a|aac|ogg|flac|opus)$/i.test(f.name) ? "audio" : f.type.startsWith("image/") ? "image" : "";
const waitFor = (node, ok, go, ms = 15000) => new Promise((done, fail) => {
  const end = good => { clearTimeout(t); node.removeEventListener(ok, yes); node.removeEventListener("error", no); good ? done() : fail(new Error("เปิดไฟล์ไม่ได้")) };
  const yes = () => end(true), no = () => end(false), t = setTimeout(no, ms);
  node.addEventListener(ok, yes); node.addEventListener("error", no); go();
});
function media(kind, url) {
  const m = mk(kind, { preload: "auto", playsInline: true });
  m.setAttribute("playsinline", ""); m.src = url; return m;
}
async function loadSource(file, id = uid()) {
  const kind = kindOf(file), url = URL.createObjectURL(file), src = { id, file, kind, url, dur: 3, w: 1280, h: 720, thumbs: [] };
  try {
    if (kind === "image") { const im = new Image(); im.src = url; await im.decode(); src.img = im; src.w = im.naturalWidth; src.h = im.naturalHeight }
    else if (kind) {
      const m = media(kind, url);
      await waitFor(m, "loadedmetadata", () => m.load());
      if (!Number.isFinite(m.duration)) await waitFor(m, "durationchange", () => { m.currentTime = 1e7 }, 8000).catch(() => {});
      if (!(m.duration > 0) || !Number.isFinite(m.duration)) throw new Error("อ่านความยาวของไฟล์ไม่ได้");
      src.dur = m.duration; src.w = m.videoWidth || src.w; src.h = m.videoHeight || src.h;
      m.removeAttribute("src"); m.load();
    } else throw new Error("ไม่รองรับไฟล์ชนิดนี้");
  } catch (e) { URL.revokeObjectURL(url); throw e }
  return src;
}
/* ภาพย่อบนเส้นเวลา ทำทีละภาพเพื่อไม่ให้เครื่องหน่วง */
function thumbs(src) {
  const s = S;
  s.queue = s.queue.then(async () => {
    if (S !== s) return;
    const shot = node => { const c = mk("canvas", { height: 56, width: Math.max(24, Math.round(56 * src.w / src.h)) }); c.getContext("2d").drawImage(node, 0, 0, c.width, c.height); return c };
    if (src.kind === "image") { src.thumbs = [shot(src.img)]; return drawTimeline() }
    const v = media("video", src.url); v.muted = true;
    v.style.cssText = "position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none"; document.body.append(v);
    try {
      await waitFor(v, "loadeddata", () => { v.load(); v.play().then(() => v.pause()).catch(() => {}) }, 8000);
      v.pause();
      const n = clamp(Math.ceil(src.dur), 1, 40);
      for (let i = 0; i < n && S === s; i++) {
        await waitFor(v, "seeked", () => { v.currentTime = Math.min(src.dur - .05, (i + .5) * src.dur / n) }, 4000);
        src.thumbs[i] = shot(v);
        if (i % 8 === 7) drawTimeline();
      }
      if (S === s) drawTimeline();
    } finally { v.removeAttribute("src"); v.load(); v.remove() }
  }).catch(e => console.warn(e));
}

/* ---------- เวลา ---------- */
const dur = c => Math.max(.1, (c.out - c.in) / c.speed);
const total = () => S.P.clips.reduce((a, c) => a + dur(c), 0);
function clipAt(t) {
  let at = 0;
  for (let i = 0; i < S.P.clips.length; i++) {
    const c = S.P.clips[i], d = dur(c);
    if (t < at + d || i === S.P.clips.length - 1) return { c, i, start: at, local: clamp(t - at, 0, d), d };
    at += d;
  }
  return null;
}
const startOf = id => { let at = 0; for (const c of S.P.clips) { if (c.id === id) break; at += dur(c) } return at };

/* ชั้นซ้อนภาพและแทร็กเสียง (เพลง + เสียงพากย์) */
const pips = () => S.P.pips || (S.P.pips = []);
const voices = () => S.P.voices || (S.P.voices = []);
const tracks = () => [...(S.P.music ? [{ ...S.P.music, key: "music" }] : []), ...voices().map(v => ({ ...v, key: v.id }))];
const layers = () => [...pips(), ...S.P.texts];
const track = id => id === "music" ? S.P.music : voices().find(v => v.id === id);
/* ---------- ตัวเล่นของแต่ละคลิป + เสียง ---------- */
function audioCtx() {
  if (!S.ac) { const A = window.AudioContext || window.webkitAudioContext; if (A) { S.ac = new A(); S.master = S.ac.createGain(); S.master.connect(S.ac.destination) } }
  return S.ac;
}
function player(key, src) {
  let p = S.players.get(key);
  if (p && p.src === src) return p;
  const m = media(src.kind, src.url);
  p = { m, src, gain: null };
  m.addEventListener("error", () => say("เล่นคลิปนี้ไม่ได้ ลองแปลงเป็น MP4"));
  S.players.set(key, p); S.bin.append(m); m.load();
  if (S.ac) wire(p);
  return p;
}
function wire(p) {
  if (p.gain) return;
  try { const g = S.ac.createGain(); g.gain.value = 0; S.ac.createMediaElementSource(p.m).connect(g); g.connect(S.master); p.gain = g } catch (e) { console.warn(e) }
}
function volume(p, v) { if (p.gain) p.gain.gain.value = v; else { p.m.muted = v <= 0; try { p.m.volume = clamp(v, 0, 1) } catch (e) {} } }
function sweep() {
  const keep = new Set([...S.P.clips, ...pips(), ...tracks().map(t => ({ id: t.key }))].map(c => c.id));
  for (const [k, p] of S.players) if (!keep.has(k)) { p.m.pause(); p.m.removeAttribute("src"); p.m.load(); p.m.remove(); p.gain?.disconnect(); S.players.delete(k) }
}
/* iPad/iPhone ยอมให้เล่นเมื่อเริ่มจากการแตะ: เตรียมทุกตัวเล่นไว้ในการแตะเดียวกัน */
function prime(active) {
  const ac = audioCtx();
  if (ac && ac.state !== "running") ac.resume().catch(() => {});
  for (const c of S.P.clips) { const src = S.sources.get(c.src); if (src?.kind === "video") player(c.id, src) }
  for (const c of pips()) { const src = S.sources.get(c.src); if (src?.kind === "video") player(c.id, src) }
  for (const t of tracks()) player(t.key, S.sources.get(t.src));
  for (const p of S.players.values()) {
    if (ac) wire(p);
    if (p.m !== active && !p.primed) { p.primed = true; volume(p, 0); p.m.play().then(() => { if (p.m !== S?.active) p.m.pause() }).catch(() => {}) }
  }
}
function pause() {
  if (!S) return;
  S.playing = false; for (const p of S.players.values()) p.m.pause();
  S.active = null; playButton();
}
function play() {
  if (!S || !S.P.clips.length) return;
  if (S.T >= total() - .05) S.T = 0;
  S.playing = true; S.active = null; S.last = performance.now();
  const at = clipAt(S.T), src = S.sources.get(at.c.src);
  const m = src.kind === "video" ? player(at.c.id, src).m : null;
  prime(m);
  if (m) begin(at, m);
  playButton();
}
function begin(at, m) {
  S.active = m;
  const want = at.c.in + at.local * at.c.speed;
  if (Math.abs(m.currentTime - want) > .08) m.currentTime = want;
  m.playbackRate = at.c.speed;
  m.play().catch(() => { if (S?.active === m) { pause(); say("กดเล่นอีกครั้ง") } });
}
function seek(t, fromScroll) {
  if (!S) return;
  if (S.playing) pause();
  S.T = clamp(t, 0, total());
  if (!fromScroll) follow();
  clock();
}
function step() {
  const s = S; if (!s) return;
  s.raf = requestAnimationFrame(step);
  const now = performance.now(), dt = Math.min(.1, (now - s.last) / 1000); s.last = now;
  if (!s.P.clips.length) return paint(null);
  let at = clipAt(s.T);
  const src = s.sources.get(at.c.src), m = src.kind === "video" ? player(at.c.id, src).m : null;
  let ready = true;
  if (s.playing) {
    if (m) {
      if (s.active !== m) { s.active?.pause(); begin(at, m) }
      ready = !m.seeking && m.readyState >= 2;
      if (ready) {
        if (m.ended || m.currentTime >= at.c.out - .03) s.T = at.start + at.d + .001;
        else { s.T = at.start + clamp((m.currentTime - at.c.in) / at.c.speed, 0, at.d); if (m.paused) m.play().catch(() => {}) }
      }
    } else { s.active?.pause(); s.active = null; s.T += dt }
    if (s.T >= total()) { s.T = total(); if (s.rec) finishExport(); if (s.voice) voiceStop(); pause() }
    follow(); clock();
    /* เตรียมคลิปถัดไปให้อยู่ตรงจุดเริ่ม */
    const next = s.P.clips[at.i + 1];
    if (next && at.start + at.d - s.T < 1.2 && s.sources.get(next.src).kind === "video") { const n = player(next.id, s.sources.get(next.src)).m; if (n !== s.active && n.paused && !n.seeking && Math.abs(n.currentTime - next.in) > .08) n.currentTime = next.in }
    at = clipAt(s.T);
  } else if (m && !m.seeking) {
    const want = Math.min(at.c.out - .03, at.c.in + at.local * at.c.speed);
    if (Math.abs(m.currentTime - want) > .03) m.currentTime = Math.max(0, want);
  }
  const clipKeys = new Set(s.P.clips.map(c => c.id));
  for (const [k, p] of s.players) if (clipKeys.has(k)) volume(p, s.playing && !s.voice && k === at.c.id ? at.c.vol * fadeAt(at) : 0);
  music(); overlaySync(); prevSync(at);
  /* ระหว่างส่งออก ถ้าคลิปยังโหลดไม่ทันให้พักการบันทึก จะได้ไม่มีภาพค้าง */
  if (s.rec && s.playing) { try { if (!ready && s.rec.state === "recording") s.rec.pause(); else if (ready && s.rec.state === "paused") s.rec.resume() } catch (e) {} s.bar.value = s.T / total() }
  paint(at);
}
function music() {
  for (const M of tracks()) {
    const src = S.sources.get(M.src), p = player(M.key, src), t = S.T - M.start + M.in;
    const on = S.playing && !S.voice && t >= M.in && t < src.dur - .05;
    volume(p, on ? M.vol : 0);
    if (!on) { if (!p.m.paused) p.m.pause(); continue }
    if (Math.abs(p.m.currentTime - t) > .3) p.m.currentTime = t;
    if (p.m.paused) p.m.play().catch(() => {});
  }
}
function overlaySync() {
  for (const o of pips()) {
    const src = S.sources.get(o.src); if (src.kind !== "video") continue;
    const p = player(o.id, src), m = p.m, t = S.T - o.start, on = S.T >= o.start && S.T < o.end && t < src.dur - .03;
    volume(p, on && S.playing && !S.voice ? o.vol : 0);
    if (S.playing && on) { if (Math.abs(m.currentTime - t) > .3) m.currentTime = t; if (m.paused) m.play().catch(() => {}) }
    else { if (!m.paused) m.pause(); const want = on ? t : 0; if (!m.seeking && Math.abs(m.currentTime - want) > .05) m.currentTime = want }
  }
}
/* ให้คลิปก่อนหน้าค้างเฟรมสุดท้ายไว้สำหรับทรานซิชัน */
function prevSync(at) {
  const prev = S.P.clips[at.i - 1];
  if (!prev || at.c.trans === "none" || !at.c.trans || at.local > .6) return;
  const src = S.sources.get(prev.src); if (src.kind !== "video") return;
  const m = player(prev.id, src).m, want = Math.max(0, prev.out - .06);
  if (!m.paused && m !== S.active) m.pause();
  if (m !== S.active && !m.seeking && Math.abs(m.currentTime - want) > .15) m.currentTime = want;
}
const fadeAt = at => at.c.fade ? clamp(Math.min(at.local, at.d - at.local) / .4, 0, 1) : 1;

/* ---------- ภาพ ---------- */
function size(long) {
  const P = S.P, first = P.clips[0] && S.sources.get(P.clips[0].src);
  let w, h;
  if (P.ratio === "orig") { w = first?.w || 16; h = first?.h || 9; if (first && P.clips[0].rot % 180) [w, h] = [h, w] } else [w, h] = P.ratio.split(":").map(Number);
  const k = long / Math.max(w, h);
  return [Math.round(w * k / 2) * 2, Math.round(h * k / 2) * 2];
}
/* ฟิลเตอร์ใช้ WebGL เพราะ Safari บน iPad ไม่มี ctx.filter */
function graded(node, w, h, c) {
  const f = FILTERS.find(x => x[0] === c.filter) || FILTERS[0];
  const bright = f[2] + c.bright / 200, contrast = f[3] * (1 + c.contrast / 100), sat = f[4] * (1 + c.sat / 100), warm = f[5] + (c.temp || 0) / 700, sharp = (c.sharp || 0) / 50;
  if (!bright && contrast === 1 && sat === 1 && !warm && !sharp && !c.chroma) return node;
  let G = S.gl;
  if (G === undefined) {
    G = S.gl = null;
    const cv = mk("canvas"), gl = cv.getContext("webgl", { preserveDrawingBuffer: true });
    if (gl) {
      const sh = (type, code) => { const o = gl.createShader(type); gl.shaderSource(o, code); gl.compileShader(o); return o }, pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, "attribute vec2 p;varying vec2 v;void main(){v=vec2((p.x+1.)/2.,(1.-p.y)/2.);gl_Position=vec4(p,0.,1.);}"));
      gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, "precision mediump float;varying vec2 v;uniform sampler2D t;uniform float b,k,s,w,h,q;uniform vec2 px;void main(){vec3 c=texture2D(t,v).rgb;if(q>0.){vec3 n=(texture2D(t,v+vec2(px.x,0.)).rgb+texture2D(t,v-vec2(px.x,0.)).rgb+texture2D(t,v+vec2(0.,px.y)).rgb+texture2D(t,v-vec2(0.,px.y)).rgb)/4.;c=clamp(c+(c-n)*q,0.,1.);}float a=1.;if(h>0.){float d=c.g-max(c.r,c.b);a=1.-smoothstep(.08,.28,d);c.g=min(c.g,max(c.r,c.b)+.04);}c=(c-.5)*k+.5+b;float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,s);c+=vec3(w,0.,-w);gl_FragColor=vec4(clamp(c,0.,1.)*a,a);}"));
      gl.linkProgram(pr); gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      G = S.gl = { cv, gl, u: Object.fromEntries(["b", "k", "s", "w", "h", "q", "px"].map(n => [n, gl.getUniformLocation(pr, n)])) };
    }
  }
  if (!G) return node;
  const { cv, gl, u } = G;
  const k = Math.min(1, 1920 / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; gl.viewport(0, 0, W, H) }
  try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, node) } catch (e) { return node }
  gl.uniform1f(u.b, bright); gl.uniform1f(u.k, contrast); gl.uniform1f(u.s, sat); gl.uniform1f(u.w, warm); gl.uniform1f(u.h, c.chroma ? 1 : 0); gl.uniform1f(u.q, sharp); gl.uniform2f(u.px, 1 / W, 1 / H);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  return cv;
}
const nodeOf = (id, src) => src.kind === "image" ? src.img : S.players.get(id)?.m;
const usable = (node, src) => !!node && !(src.kind === "video" && (node.readyState < 2 || node.seeking));
function drawClip(g, c, node, W, H, alpha, progress) {
  const src = S.sources.get(c.src), w = node.videoWidth || src.w, h = node.videoHeight || src.h, turned = c.rot % 180;
  const pick = f => f(W / (turned ? h : w), H / (turned ? w : h));
  const pic = graded(node, w, h, c);
  g.save(); g.globalAlpha = alpha; g.translate(W / 2, H / 2);
  const put = (k, zoom = 1, dx = 0) => { g.save(); g.translate(dx, 0); g.rotate(c.rot * Math.PI / 180); if (c.flip) g.scale(-1, 1); g.drawImage(pic, -w * k * zoom / 2, -h * k * zoom / 2, w * k * zoom, h * k * zoom); g.restore() };
  if (c.fit === "blur") {
    /* ย่อเล็กมากแล้วขยายกลับ ได้พื้นหลังเบลอโดยไม่ต้องใช้ ctx.filter */
    const small = S.blur || (S.blur = mk("canvas")), sw = 32, sh = Math.max(2, Math.round(32 * H / W));
    small.width = sw; small.height = sh;
    const s = small.getContext("2d"), k = Math.max(sw / (turned ? h : w), sh / (turned ? w : h)) * 1.15;
    s.translate(sw / 2, sh / 2); s.rotate(c.rot * Math.PI / 180); s.drawImage(pic, -w * k / 2, -h * k / 2, w * k, h * k);
    g.drawImage(small, -W / 2, -H / 2, W, H); g.fillStyle = "#0004"; g.fillRect(-W / 2, -H / 2, W, H);
  }
  const zoom = c.anim === "zoomin" ? 1 + .2 * progress : c.anim === "zoomout" ? 1.2 - .2 * progress : c.anim === "panl" || c.anim === "panr" ? 1.15 : 1;
  const dx = c.anim === "panl" ? W * .07 * (1 - 2 * progress) : c.anim === "panr" ? W * .07 * (2 * progress - 1) : 0;
  const fit = pick(c.fit === "cover" ? Math.max : Math.min), fx = c.effect || "none", t = progress * dur(c);
  if (fx === "shake") { g.translate(Math.sin(t * 47) * W * .008, Math.sin(t * 39) * H * .008); put(fit, zoom * 1.04, dx) }
  else if (fx === "pulse") put(fit, zoom * (1 + .07 * Math.max(0, Math.sin(t * Math.PI * 4))), dx);
  else if (fx === "mirror") for (const side of [1, -1]) { g.save(); g.scale(side, 1); g.beginPath(); g.rect(-W / 2, -H / 2, W / 2 + 1, H); g.clip(); put(fit, zoom, dx); g.restore() }
  else {
    put(fit, zoom, dx);
    if (fx === "glitch" && t * 2.5 % 1 < .3) for (let i = 0; i < 5; i++) { const y = -H / 2 + ((i * 37 + Math.floor(t * 12) * 53) % 100) / 100 * H; g.save(); g.beginPath(); g.rect(-W / 2, y, W, H * .045); g.clip(); put(fit, zoom, dx + Math.sin(i * 9 + t * 60) * W * .06); g.restore() }
  }
  if (fx === "vignette" || fx === "oldfilm") {
    if (fx === "oldfilm") { g.globalCompositeOperation = "color"; g.fillStyle = "#8a6a43"; g.fillRect(-W / 2, -H / 2, W, H); g.globalCompositeOperation = "source-over"; g.fillStyle = "#fff5"; for (let i = 0; i < 3; i++) g.fillRect(-W / 2 + ((Math.floor(t * 14) * 197 + i * 331) % 1000) / 1000 * W, -H / 2, 2, H) }
    const r = Math.hypot(W, H) / 2, shade = g.createRadialGradient(0, 0, r * .45, 0, 0, r); shade.addColorStop(0, "#0000"); shade.addColorStop(1, "#000d"); g.fillStyle = shade; g.fillRect(-W / 2, -H / 2, W, H);
  }
  if (fx === "flash") { g.globalAlpha = alpha * .75 * Math.max(0, 1 - (t % 1) * 5); g.fillStyle = "#fff"; g.fillRect(-W / 2, -H / 2, W, H) }
  if (fx === "cinema") { g.fillStyle = "#000"; g.fillRect(-W / 2, -H / 2, W, H * .11); g.fillRect(-W / 2, H * .39, W, H * .11) }
  g.restore();
}
/* พื้นหลังหลังคลิป: สีหรือรูปจากเครื่อง */
function backdrop(g, W, H) {
  g.fillStyle = S.P.bg || "#000"; g.fillRect(0, 0, W, H);
  const img = S.P.bgImg && S.sources.get(S.P.bgImg)?.img;
  if (img) { const k = Math.max(W / img.naturalWidth, H / img.naturalHeight); g.drawImage(img, (W - img.naturalWidth * k) / 2, (H - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k) }
}
/* ตัดบรรทัดคำบรรยายยาวให้พอดีจอ (ภาษาไทยไม่เว้นวรรค จึงตัดตามคำ) */
function wrapLines(g, text, max) {
  const out = [];
  for (const line of text.split("\n")) {
    const words = window.Intl?.Segmenter ? [...new Intl.Segmenter("th", { granularity: "word" }).segment(line)].map(x => x.segment) : line.split(/(\s+)/);
    let row = "";
    for (const w of words) { if (row && g.measureText(row + w).width > max) { out.push(row.trim()); row = w.trimStart() } else row += w }
    out.push(row);
  }
  return out;
}
const letters = text => window.Intl?.Segmenter ? [...new Intl.Segmenter("th").segment(text)].map(x => x.segment) : [...text];
function paint(at) {
  const cv = S.cv, g = cv.getContext("2d");
  const [W, H] = size(S.rec ? S.long : 1280);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H }
  if (!at) { g.fillStyle = "#000"; return g.fillRect(0, 0, W, H) }
  const c = at.c, src = S.sources.get(c.src), node = nodeOf(c.id, src);
  /* ยังไม่มีภาพใหม่ให้คงภาพเดิมไว้ ไม่กะพริบดำ */
  if (!usable(node, src)) return;
  backdrop(g, W, H);
  const fade = fadeAt(at), prog = clamp(at.local / at.d, 0, 1);
  const prev = S.P.clips[at.i - 1], p = clamp(at.local / .5, 0, 1);
  const prevSrc = prev && S.sources.get(prev.src), prevNode = prev && nodeOf(prev.id, prevSrc);
  if (prev && c.trans && c.trans !== "none" && p < 1 && usable(prevNode, prevSrc)) {
    const old = a => drawClip(g, prev, prevNode, W, H, a, 1), now = a => drawClip(g, c, node, W, H, a * fade, prog);
    if (c.trans === "dissolve") { old(1); now(p) }
    else if (c.trans === "slide") { old(1); g.save(); g.translate(W * (1 - p), 0); backdrop(g, W, H); now(1); g.restore() }
    else if (c.trans === "wipe") { old(1); g.save(); g.beginPath(); g.rect(0, 0, W * p, H); g.clip(); backdrop(g, W, H); now(1); g.restore() }
    else if (c.trans === "zoom") { old(1); g.save(); g.translate(W / 2, H / 2); const k = 1.4 - .4 * p; g.scale(k, k); g.translate(-W / 2, -H / 2); now(p); g.restore() }
    else { if (c.trans === "white") { g.fillStyle = "#fff"; g.fillRect(0, 0, W, H) } if (p < .5) old(1 - p * 2); else now(p * 2 - 1) }
  } else drawClip(g, c, node, W, H, fade, prog);
  S.boxes = [];
  const outline = (x, y, wide, high) => { if (S.playing || S.rec) return; g.setLineDash([12, 8]); g.lineWidth = 3; g.strokeStyle = "#fff"; g.strokeRect(x - 8, y - 8, wide + 16, high + 16); g.setLineDash([]) };
  for (const o of pips()) {
    if (S.T < o.start || S.T >= o.end) continue;
    const os = S.sources.get(o.src), on = nodeOf(o.id, os);
    const wide = o.size * W, high = wide * os.h / os.w, x = o.x * W - wide / 2, y = o.y * H - high / 2;
    S.boxes.push({ id: o.id, x, y, w: wide, h: high });
    if (usable(on, os)) {
      g.save();
      if (o.round) { const r = Math.min(wide, high) * .12; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + wide, y, x + wide, y + high, r); g.arcTo(x + wide, y + high, x, y + high, r); g.arcTo(x, y + high, x, y, r); g.arcTo(x, y, x + wide, y, r); g.clip() }
      g.drawImage(graded(on, os.w, os.h, { filter: "none", bright: 0, contrast: 0, sat: 0, chroma: o.chroma }), x, y, wide, high);
      g.restore();
    }
    if (S.sel === o.id) outline(x, y, wide, high);
  }
  for (const t of S.P.texts) {
    if (S.T < t.start || S.T > t.end) continue;
    const age = S.T - t.start, inP = S.playing || S.rec ? clamp(age / .4, 0, 1) : 1, left = S.playing || S.rec ? clamp((t.end - S.T) / .3, 0, 1) : 1;
    const px = t.size * Math.min(W, H), x = t.x * W, y = t.y * H + (t.anim === "up" ? (1 - inP) * px * 1.5 : 0), all = t.text.split("\n");
    let lines = all;
    if (t.sub) { g.font = `700 ${px}px "Sarabun","Noto Sans Thai",-apple-system,sans-serif`; lines = wrapLines(g, t.text, W * .9) }
    else if (t.anim === "type" && (S.playing || S.rec)) { const list = letters(t.text); lines = list.slice(0, Math.ceil(list.length * clamp(age / Math.min(2, list.length * .08), 0, 1))).join("").split("\n") }
    g.save();
    g.globalAlpha = t.anim === "fade" ? Math.min(inP, left) : t.anim === "up" ? inP : 1;
    if (t.anim === "pop" && inP < 1) { const k = .4 + .6 * inP + Math.sin(inP * Math.PI) * .18; g.translate(x, y); g.scale(k, k); g.translate(-x, -y) }
    g.font = `700 ${px}px "Sarabun","Noto Sans Thai",-apple-system,sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
    const rows = t.sub ? lines : all, wide = Math.max(1, ...rows.map(l => g.measureText(l).width)), high = rows.length * px * 1.3;
    if (t.bg) { g.fillStyle = t.color === "#111111" ? "#ffffffd9" : "#000000a6"; g.fillRect(x - wide / 2 - px * .3, y - high / 2, wide + px * .6, high) }
    g.lineJoin = "round"; g.lineWidth = px * .12; g.strokeStyle = t.color === "#111111" ? "#fff" : "#000000b3";
    lines.forEach((l, i) => { const ly = y - high / 2 + px * 1.3 * (i + .5); if (!t.bg && !t.sticker) g.strokeText(l, x, ly); g.fillStyle = t.color; g.fillText(l, x, ly) });
    g.restore();
    S.boxes.push({ id: t.id, x: x - wide / 2, y: y - high / 2, w: wide, h: high });
    if (S.sel === t.id) outline(x - wide / 2, y - high / 2, wide, high);
  }
}

/* ---------- ประวัติ ย้อน/ทำซ้ำ ---------- */
const snap = () => JSON.stringify(S.P);
function change(run) {
  const before = snap(); run();
  if (snap() === before) return;
  S.undo.push(before); if (S.undo.length > 80) S.undo.shift(); S.redo = []; changed();
}
function changed() {
  sweep(); S.T = clamp(S.T, 0, total());
  if (S.sel && !S.P.clips.some(c => c.id === S.sel) && !layers().some(t => t.id === S.sel) && !track(S.sel)) S.sel = null;
  touch(); drawAll();
}
function travel(from, to) { if (!from.length) return; pause(); to.push(snap()); S.P = JSON.parse(from.pop()); S.panel = null; changed() }

/* ---------- หน้าจอ ---------- */
function say(text) { if (!S) return; S.msg.textContent = text; S.msg.hidden = false; clearTimeout(S.msgT); S.msgT = setTimeout(() => S && (S.msg.hidden = true), 2600) }
const playButton = () => { const b = S.play; b.textContent = S.playing ? "❚❚" : "▶\uFE0E"; const l = S.playing ? "หยุดชั่วคราว" : "เล่น"; b.title = l; b.setAttribute("aria-label", l) };
const clock = () => { S.clock.textContent = time(S.T) + " / " + time(total()) };
const follow = () => { S.auto = S.T * S.pps; S.tl.scrollLeft = S.auto };
function drawAll() { drawTimeline(); drawPanel(); drawTools(); clock(); playButton(); S.undoB.disabled = !S.undo.length; S.redoB.disabled = !S.redo.length }
function select(id) { S.sel = id; S.panel = null; drawTimeline(); drawPanel(); drawTools() }
/* ลากขอบ/ย้ายชิ้นบนเส้นเวลา */
function drag(node, move) {
  node.onpointerdown = e => {
    e.preventDefault(); e.stopPropagation(); pause();
    const x0 = e.clientX, before = snap(), P0 = JSON.parse(before);
    node.setPointerCapture?.(e.pointerId);
    const on = ev => { if (!S) return; move((ev.clientX - x0) / S.pps, P0); widths(); clock() };
    const off = () => { removeEventListener("pointermove", on); removeEventListener("pointerup", off); removeEventListener("pointercancel", off); if (!S) return; if (snap() !== before) { S.undo.push(before); S.redo = [] } changed() };
    addEventListener("pointermove", on); addEventListener("pointerup", off); addEventListener("pointercancel", off);
  };
}
/* ระหว่างลาก ปรับเฉพาะความกว้าง ไม่สร้างใหม่ ปลายนิ้วจึงไม่หลุดจากขอบ */
function widths() {
  for (const n of S.clipRow.querySelectorAll(".vclip")) { const c = S.P.clips.find(x => x.id === n.dataset.id); if (c) n.style.width = dur(c) * S.pps + "px" }
  for (const n of S.tl.querySelectorAll(".vitem")) {
    const t = layers().find(x => x.id === n.dataset.id), m = !t && track(n.dataset.id);
    if (t) { n.style.left = t.start * S.pps + "px"; n.style.width = (t.end - t.start) * S.pps + "px" }
    else if (m) { n.style.left = m.start * S.pps + "px"; n.style.width = Math.max(30, (S.sources.get(m.src).dur - (m.in || 0)) * S.pps) + "px" }
  }
}
const handle = side => mk("span", { className: "vh " + side });
function drawTimeline() {
  if (!S) return;
  const P = S.P, pps = S.pps;
  S.clipRow.replaceChildren(...P.clips.map(c => {
    const src = S.sources.get(c.src), n = mk("div", { className: "vclip" + (S.sel === c.id ? " sel" : "") });
    n.dataset.id = c.id; n.style.width = dur(c) * pps + "px";
    const strip = mk("canvas", { width: Math.min(4000, Math.max(1, Math.round(dur(c) * pps))), height: 52 }), g = strip.getContext("2d");
    const tw = 52 * src.w / src.h, list = src.thumbs;
    if (list.length) for (let x = 0; x < strip.width; x += tw) { const at = c.in + (x + tw / 2) / pps * c.speed; const t = list[clamp(Math.floor(at / src.dur * list.length), 0, list.length - 1)]; if (t) g.drawImage(t, x, 0, tw, 52) }
    strip.style.width = strip.width + "px";
    n.append(strip, mk("small", { textContent: (dur(c)).toFixed(1) + "s" + (c.speed !== 1 ? " · " + c.speed + "×" : "") + (c.vol === 0 ? " · 🔇" : "") }));
    n.onclick = () => select(S.sel === c.id ? null : c.id);
    if (S.sel === c.id) {
      const l = handle("l"), r = handle("r");
      drag(l, (d, P0) => { const o = P0.clips.find(x => x.id === c.id), k = S.P.clips.find(x => x.id === c.id); k.in = src.kind === "image" ? 0 : clamp(o.in + d * o.speed, 0, o.out - .2 * o.speed); if (src.kind === "image") k.out = clamp(o.out - d, .2, 60) });
      drag(r, (d, P0) => { const o = P0.clips.find(x => x.id === c.id), k = S.P.clips.find(x => x.id === c.id); k.out = clamp(o.out + d * o.speed, o.in + .2 * o.speed, src.kind === "image" ? 60 : src.dur) });
      n.append(l, r);
    }
    return n;
  }), mk("button", { type: "button", className: "vadd", textContent: "＋", title: "เพิ่มสื่อต่อท้าย", ariaLabel: "เพิ่มสื่อต่อท้าย", onclick: () => pickFile("video/*,image/*", true, list => addClips(list, true)) }));
  /* ชิ้นที่เวลาซ้อนกัน แยกคนละชั้น จะได้แตะเลือกได้ทุกชิ้น */
  const high = matchMedia("(max-height:500px)").matches ? 22 : 29;
  const stack = (row, list, end) => {
    const lanes = [], lane = new Map();
    for (const t of [...list].sort((a, b) => a.start - b.start)) { let i = lanes.findIndex(e => e <= t.start + .01); if (i < 0) i = lanes.length; lanes[i] = end(t); lane.set(t.id || t.key, i) }
    row.style.height = Math.max(1, lanes.length) * high - 3 + "px"; row.hidden = !list.length;
    return lane;
  };
  const all = layers(), lane = stack(S.textRow, all, t => t.end);
  S.textRow.replaceChildren(...all.map(t => {
    const isPip = !!t.src;
    const n = mk("div", { className: "vitem" + (isPip ? " pip" : "") + (S.sel === t.id ? " sel" : ""), textContent: isPip ? "▣ " + S.sources.get(t.src).file.name : t.text });
    n.dataset.id = t.id; n.setAttribute("data-noi18n", ""); n.style.top = lane.get(t.id) * high + "px";
    const find = () => layers().find(x => x.id === t.id), old = P0 => [...(P0.pips || []), ...P0.texts].find(x => x.id === t.id);
    if (S.sel === t.id) {
      const l = handle("l"), r = handle("r");
      drag(l, (d, P0) => { const o = old(P0); find().start = clamp(o.start + d, 0, o.end - .3) });
      drag(r, (d, P0) => { const o = old(P0); find().end = clamp(o.end + d, o.start + .3, total()) });
      drag(n, (d, P0) => { const o = old(P0), k = find(), len = o.end - o.start; k.start = clamp(o.start + d, 0, Math.max(0, total() - len)); k.end = k.start + len });
      n.append(l, r);
    } else n.onclick = () => select(t.id);
    return n;
  }));
  const audio = tracks(), alane = stack(S.musicRow, audio, t => t.start + S.sources.get(t.src).dur - (t.in || 0));
  S.musicRow.replaceChildren(...audio.map(m => {
    const n = mk("div", { className: "vitem music" + (S.sel === m.key ? " sel" : ""), textContent: (m.key === "music" || m.song ? "♪ " : "🎙 ") + S.sources.get(m.src).file.name });
    n.dataset.id = m.key; n.setAttribute("data-noi18n", ""); n.style.top = alane.get(m.key) * high + "px";
    if (S.sel === m.key) drag(n, (d, P0) => { const o = m.key === "music" ? P0.music : P0.voices.find(v => v.id === m.key); track(m.key).start = clamp(o.start + d, 0, total()) }); else n.onclick = () => select(m.key);
    return n;
  }));
  widths();
  /* ระยะหัวท้ายครึ่งจอ ให้ต้น/ท้ายคลิปเลื่อนมาตรงเส้นกลางได้ */
  const half = S.tl.clientWidth / 2 + "px"; S.inner.style.paddingLeft = S.inner.style.paddingRight = half;
  follow();
}

/* ---------- แผงตั้งค่า ---------- */
const current = () => S.P.clips.find(c => c.id === S.sel) || (S.sel ? null : clipAt(S.T)?.c);
const curText = () => S.P.texts.find(t => t.id === S.sel);
const curPip = () => pips().find(t => t.id === S.sel);
function slider(label, min, max, stp, get, set, show = v => v) {
  const out = mk("output", { textContent: show(get()) }), r = mk("input", { type: "range", min, max, step: stp, value: get() });
  r.setAttribute("aria-label", label);
  let before = null;
  r.oninput = () => { before ??= snap(); set(+r.value); out.textContent = show(+r.value); drawTimeline(); clock() };
  r.onchange = () => { if (before && before !== snap()) { S.undo.push(before); S.redo = []; S.undoB.disabled = false; S.redoB.disabled = true; touch() } before = null };
  return mk("label", {}, mk("span", { textContent: label }), r, out);
}
const chips = (list, on, pick) => mk("div", { className: "vchips" }, ...list.map(([v, label]) => btn(label, label, () => { pick(v); drawPanel() }, v === on ? "on" : "")));
const done = () => mk("div", { className: "vchips" }, btn("✓ เสร็จ", "เสร็จ", () => { S.panel = null; drawPanel(); drawTools() }));
function drawPanel() {
  const box = S.panelBox, kind = S.panel, c = kind && current(), t = curText();
  const items = [], o = curPip(), m = S.sel && track(S.sel);
  if (kind === "trans" && c) items.push(chips(TRANS, c.trans || "none", v => { change(() => { c.trans = v }); if (v !== "none") seek(startOf(c.id) + .25) }), chips([[1, "ใช้กับทุกคลิป"]], 0, () => change(() => S.P.clips.forEach(k => { k.trans = c.trans || "none" }))));
  if (kind === "anim" && c) items.push(chips(ANIMS, c.anim || "none", v => change(() => { c.anim = v })));
  if (kind === "tanim" && t) items.push(chips(TANIMS, t.anim || "none", v => { change(() => { t.anim = v }); if (v !== "none") { seek(t.start); play() } }));
  if (kind === "pip" && o) items.push(slider("ขนาด", .1, 1.5, .01, () => o.size, v => { o.size = v }, v => Math.round(v * 100) + "%"), ...(S.sources.get(o.src).kind === "video" ? [slider("เสียง", 0, 1.5, .05, () => o.vol, v => { o.vol = v }, v => Math.round(v * 100) + "%")] : []),
    mk("div", { className: "vchips" }, btn("ตัดพื้นเขียว", "ตัดพื้นเขียว", () => { change(() => { o.chroma = !o.chroma }); drawPanel() }, o.chroma ? "on" : ""), btn("มุมมน", "มุมมน", () => { change(() => { o.round = !o.round }); drawPanel() }, o.round ? "on" : "")));
  if (kind === "speed" && c) items.push(chips([.25, .5, .75, 1, 1.5, 2, 3].map(v => [v, v + "×"]), c.speed, v => change(() => { c.speed = v })));
  if (kind === "volume" && m) items.push(slider(S.sel === "music" ? "เสียงเพลง" : "เสียงพากย์", 0, 1.5, .05, () => m.vol, v => { m.vol = v }, v => Math.round(v * 100) + "%"), slider("เริ่มเสียงที่", 0, Math.max(0, S.sources.get(m.src).dur - 1), .5, () => m.in || 0, v => { m.in = v }, v => Math.round(v) + "s"));
  else if (kind === "volume" && c) items.push(slider("เสียงคลิป", 0, 1.5, .05, () => c.vol, v => { c.vol = v }, v => Math.round(v * 100) + "%"), chips([[true, "ปิดเสียงทุกคลิป"]], null, () => change(() => S.P.clips.forEach(k => { k.vol = 0 }))));
  if (kind === "filter" && c) items.push(chips(FILTERS.map(f => [f[0], f[1]]), c.filter, v => change(() => { c.filter = v })), chips([[1, "ใช้กับทุกคลิป"]], 0, () => change(() => S.P.clips.forEach(k => { k.filter = c.filter }))));
  if (kind === "adjust" && c) items.push(slider("ความสว่าง", -50, 50, 1, () => c.bright, v => { c.bright = v }), slider("คอนทราสต์", -50, 50, 1, () => c.contrast, v => { c.contrast = v }), slider("ความสดสี", -100, 100, 1, () => c.sat, v => { c.sat = v }), slider("ความคมชัด", 0, 100, 1, () => c.sharp || 0, v => { c.sharp = v }), slider("อุณหภูมิสี", -100, 100, 1, () => c.temp || 0, v => { c.temp = v }));
  if (kind === "effect" && c) items.push(chips(EFFECTS, c.effect || "none", v => { change(() => { c.effect = v }); if (v !== "none") { seek(startOf(c.id) + .05); play() } }), chips([[1, "ใช้กับทุกคลิป"]], 0, () => change(() => S.P.clips.forEach(k => { k.effect = c.effect || "none" }))));
  if (kind === "bg") {
    const sw = mk("div", { className: "vchips" }, ...BGS.map(col => { const b = btn("", "สี " + col, () => { change(() => { S.P.bg = col; delete S.P.bgImg }); drawPanel() }, "vsw" + ((S.P.bg || "#000000") === col && !S.P.bgImg ? " sel" : "")); b.style.background = col; return b }),
      btn("รูปจากเครื่อง", "รูปพื้นหลังจากเครื่อง", () => pickFile("image/*", false, addBackdrop), S.P.bgImg ? "on" : ""));
    items.push(sw, ...(c ? [chips([["contain", "พอดีภาพ"], ["cover", "เต็มกรอบ"], ["blur", "พื้นหลังเบลอ"]], c.fit, v => change(() => S.P.clips.forEach(k => { k.fit = v })))] : []), mk("small", { textContent: "เห็นพื้นหลังเมื่อภาพไม่เต็มกรอบ ลองเปลี่ยนสัดส่วน" }));
  }
  if (kind === "cover") items.push(...coverPanel());
  if (kind === "subs") items.push(...subPanel());
  if (kind === "ratio") { items.push(chips(RATIOS, S.P.ratio, v => change(() => { S.P.ratio = v }))); if (c) items.push(chips([["contain", "พอดีภาพ"], ["cover", "เต็มกรอบ"], ["blur", "พื้นหลังเบลอ"]], c.fit, v => change(() => S.P.clips.forEach(k => { k.fit = v })))) }
  if (kind === "text" && t) {
    const input = mk("input", { type: "text", value: t.text, maxLength: 200 });
    input.setAttribute("aria-label", "ข้อความ");
    let before = null;
    input.oninput = () => { before ??= snap(); t.text = input.value || " "; drawTimeline() };
    input.onchange = () => { if (before && before !== snap()) { S.undo.push(before); S.redo = []; touch() } before = null };
    input.onkeydown = e => { if (e.key === "Enter") input.blur() };
    items.push(mk("label", {}, input),
      mk("div", { className: "vchips" }, ...COLORS.map(col => { const b = btn("", "สี " + col, () => { change(() => { t.color = col }) }, "vsw"); b.style.background = col; return b }), btn("พื้นหลัง", "พื้นหลังข้อความ", () => change(() => { t.bg = !t.bg }), t.bg ? "on" : "")),
      slider("ขนาด", .03, .35, .005, () => t.size, v => { t.size = v }, v => Math.round(v * 100)));
  }
  if (items.length) items.push(done()); else S.panel = null;
  box.replaceChildren(...items); box.hidden = !items.length;
}
const open_ = k => () => { S.panel = S.panel === k ? null : k; pause(); drawPanel(); drawTools() };

/* ---------- พื้นหลัง ภาพปก คำบรรยาย ---------- */
async function addImage(f) {
  const s = S;
  if (kindOf(f) !== "image") throw new Error("ต้องเป็นไฟล์รูปภาพ");
  const src = await loadSource(f); if (S !== s) return null;
  s.sources.set(src.id, src); return src;
}
async function addBackdrop([f]) {
  try { const src = await addImage(f); if (!src) return; change(() => { S.P.bgImg = src.id }); S.panel = "bg"; drawPanel(); drawTools() }
  catch (e) { say("เพิ่มรูปนี้ไม่ได้: " + f.name) }
}
const canvasFile = (cv, name) => new Promise(ok => cv.toBlob(b => ok(b && new File([b], name, { type: "image/jpeg" })), "image/jpeg", .92));
/* ภาพปก: รูปที่เลือก + ชื่อเรื่อง วาดตามสัดส่วนของวิดีโอ */
function coverCanvas(long = 1280) {
  const C = S.P.cover, img = S.sources.get(C.src).img, [W, H] = size(long), cv = mk("canvas", { width: W, height: H }), g = cv.getContext("2d");
  const k = Math.max(W / img.naturalWidth, H / img.naturalHeight); g.drawImage(img, (W - img.naturalWidth * k) / 2, (H - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
  if (C.title) {
    const px = Math.min(W, H) * .1; g.font = `700 ${px}px "Sarabun","Noto Sans Thai",sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = px * .16; g.strokeStyle = "#000c"; g.fillStyle = "#fff";
    const lines = wrapLines(g, C.title, W * .9); lines.forEach((l, i) => { const y = H * .8 + (i - (lines.length - 1) / 2) * px * 1.25; g.strokeText(l, W / 2, y); g.fillText(l, W / 2, y) });
  }
  return cv;
}
async function coverFrom(file) {
  try { const src = await addImage(file); if (!src) return; change(() => { S.P.cover = { src: src.id, title: S.P.cover?.title || "" } }); S.panel = "cover"; drawPanel(); drawTools() }
  catch (e) { console.warn(e); say("ทำภาพปกไม่สำเร็จ") }
}
async function coverFrame() {
  pause(); const s = S;
  select(null); paint(clipAt(S.T));
  const file = await canvasFile(S.cv, "ภาพปก.jpg"); if (file && S === s) await coverFrom(file);
}
function coverPanel() {
  const C = S.P.cover, out = [mk("div", { className: "vchips" }, btn("ใช้ภาพตรงนี้", "ใช้ภาพตรงหัวอ่านเป็นปก", coverFrame), btn("เลือกรูป", "เลือกรูปปกจากเครื่อง", () => pickFile("image/*", false, ([f]) => coverFrom(f))))];
  if (!C || !S.sources.has(C.src)) return out;
  const prev = coverCanvas(320); prev.className = "vcover";
  const input = mk("input", { type: "text", value: C.title, maxLength: 80, placeholder: "ชื่อบนปก", ariaLabel: "ชื่อบนปก" });
  input.onchange = () => { change(() => { S.P.cover.title = input.value.trim() }); drawPanel() };
  input.onkeydown = e => { if (e.key === "Enter") input.blur() };
  out.push(prev, mk("label", {}, input), mk("div", { className: "vchips" },
    btn("บันทึกภาพปก", "บันทึกภาพปกลงคลัง", async () => { const f = await canvasFile(coverCanvas(1920), S.name.replace(/\.[^.]+$/, "") + " ปก.jpg"); if (!f) return; say(await libAdd(f, "") ? "เก็บภาพปกในหมวดรูปภาพแล้ว" : "บันทึกไม่สำเร็จ") }),
    btn("ใส่ต้นวิดีโอ 1 วินาที", "ใส่ปกเป็นคลิปแรก", async () => { const s = S, f = await canvasFile(coverCanvas(1920), "ปกต้นวิดีโอ.jpg"); if (!f || S !== s) return; const src = await addImage(f); if (!src) return; change(() => S.P.clips.unshift({ ...newClip(src), out: 1 })); thumbs(src); seek(0) }),
    btn("ลบปก", "ลบภาพปก", () => { change(() => { delete S.P.cover }); drawPanel() })));
  return out;
}
const subs = () => S.P.texts.filter(t => t.sub).sort((a, b) => a.start - b.start);
const newSub = (text, start, end) => ({ id: uid(), text, start, end, x: .5, y: .86, size: .055, color: "#ffffff", bg: true, sticker: false, sub: true });
function addSub() {
  pause();
  const start = Math.min(S.T, Math.max(0, total() - .3)), next = subs().find(t => t.start > start + .05), end = Math.min(total(), start + 2.5, next ? next.start : Infinity);
  if (subs().some(t => start >= t.start && start < t.end - .05)) return say("ตรงนี้มีคำบรรยายแล้ว เลื่อนหัวอ่านไปตำแหน่งอื่น");
  const t = newSub("คำบรรยาย", start, Math.max(start + .3, end));
  change(() => { S.P.texts.push(t) }); drawPanel();
  const i = S.panelBox.querySelector(`[data-sub="${t.id}"] input`); i?.focus(); i?.select();
}
/* อ่านไฟล์ .srt / .vtt */
function parseSrt(raw) {
  const sec = t => t.replace(",", ".").split(":").reduce((a, v) => a * 60 + parseFloat(v), 0), out = [];
  for (const block of raw.replace(/\r/g, "").split(/\n\s*\n/)) {
    const lines = block.split("\n"), at = lines.findIndex(l => l.includes("-->")); if (at < 0) continue;
    const [a, b] = lines[at].split("-->").map(x => sec(x.trim().split(/\s+/)[0])), text = lines.slice(at + 1).join("\n").replace(/<[^>]+>/g, "").trim();
    if (text && b > a) out.push({ start: a, end: b, text: text.slice(0, 300) });
  }
  return out;
}
const toSrt = list => { const stamp = s => { const ms = Math.round(s * 1000), p = (n, w = 2) => String(n).padStart(w, "0"); return p(Math.floor(ms / 3600000)) + ":" + p(Math.floor(ms / 60000) % 60) + ":" + p(Math.floor(ms / 1000) % 60) + "," + p(ms % 1000, 3) };
  return list.map((t, i) => (i + 1) + "\n" + stamp(t.start) + " --> " + stamp(t.end) + "\n" + t.text + "\n").join("\n") };
async function importSrt([f]) {
  const got = parseSrt(await f.text()).filter(t => t.start < total());
  if (!got.length) return say("ไม่พบคำบรรยายที่อยู่ในช่วงความยาววิดีโอ");
  change(() => { S.P.texts = S.P.texts.filter(t => !t.sub).concat(got.map(t => newSub(t.text, t.start, Math.min(t.end, total())))) });
  S.panel = "subs"; drawPanel(); drawTools(); say("นำเข้าคำบรรยาย " + got.length + " ข้อ");
}
function subPanel() {
  const list = subs().map(t => {
    const input = mk("input", { type: "text", value: t.text.replace(/\n/g, " "), maxLength: 300, ariaLabel: "คำบรรยาย" });
    input.onchange = () => { change(() => { S.P.texts.find(x => x.id === t.id).text = input.value.trim() || " " }) };
    input.onkeydown = e => { if (e.key === "Enter") input.blur() };
    const at = btn(time(t.start), "ไปที่ " + time(t.start), () => seek(t.start + .01));
    at.setAttribute("data-noi18n", "");
    const row = mk("div", { className: "vsub" }, at, input, btn("✕", "ลบคำบรรยายนี้", () => { change(() => { S.P.texts = S.P.texts.filter(x => x.id !== t.id) }); drawPanel() }));
    row.dataset.sub = t.id; input.setAttribute("data-noi18n", ""); return row;
  });
  return [mk("div", { className: "vchips" }, btn("＋ เพิ่มตรงนี้", "เพิ่มคำบรรยายตรงหัวอ่าน", addSub, "on"), btn("นำเข้า .srt", "นำเข้าไฟล์คำบรรยาย", () => pickFile("", false, importSrt)),
    ...(list.length ? [btn("บันทึก .srt", "บันทึกไฟล์คำบรรยาย", () => download(S.name.replace(/\.[^.]+$/, "") + ".srt", new Blob(["\ufeff" + toSrt(subs())], { type: "text/plain" })))] : [])), ...list];
}

/* ---------- เสียงของคลิป: ปิดเสียง ตัดช่วงเงียบ แยกเสียง ---------- */
function muteClips() {
  const all = S.P.clips.every(c => c.vol === 0);
  change(() => S.P.clips.forEach(c => { if (all) c.vol = c.vol0 ?? 1; else { if (c.vol) c.vol0 = c.vol; c.vol = 0 } }));
  say(all ? "เปิดเสียงคลิปแล้ว" : "ปิดเสียงคลิปแล้ว");
}
async function clipAudio(src) { return audioCtx().decodeAudioData(await src.file.arrayBuffer()) }
/* ช่วงที่มีเสียง (วินาทีของไฟล์ต้นฉบับ) เงียบต่อเนื่องเกิน .6 วินาทีจึงตัด */
function loudSpans(buf, from, to, level = .015, gap = .6, pad = .15) {
  const data = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i)), step = Math.round(buf.sampleRate * .05), spans = [];
  for (let i = Math.floor(from * buf.sampleRate); i < Math.min(data[0].length, to * buf.sampleRate); i += step) {
    let peak = 0; for (const d of data) for (let j = i; j < Math.min(d.length, i + step); j += 4) peak = Math.max(peak, Math.abs(d[j]));
    if (peak < level) continue;
    const a = Math.max(from, i / buf.sampleRate - pad), b = Math.min(to, (i + step) / buf.sampleRate + pad), last = spans.at(-1);
    if (last && a - last[1] < gap) last[1] = b; else spans.push([a, b]);
  }
  return spans;
}
async function cutSilence() {
  pause(); select(null); const s = S, found = new Map(); let saved = 0;
  busy(mk("b", { textContent: "กำลังหาช่วงเงียบ…" }));
  try {
    for (const c of s.P.clips) {
      const src = s.sources.get(c.src); if (src.kind !== "video") continue;
      if (!found.has(src.id)) found.set(src.id, await clipAudio(src).catch(() => null));
      if (S !== s) return;
    }
    const next = [];
    for (const c of s.P.clips) {
      const buf = found.get(c.src), spans = buf && loudSpans(buf, c.in, c.out);
      if (!spans?.length) { next.push(c); continue }
      const kept = spans.reduce((n, [a, b]) => n + b - a, 0);
      if (c.out - c.in - kept < .3) { next.push(c); continue }
      saved += (c.out - c.in - kept) / c.speed;
      spans.forEach(([a, b], i) => next.push({ ...c, id: i ? uid() : c.id, in: a, out: b, trans: i ? "none" : c.trans }));
    }
    busy();
    if (!saved) return say("ไม่พบช่วงเงียบที่ตัดได้");
    change(() => { s.P.clips = next }); seek(0); say("ตัดช่วงเงียบออก " + saved.toFixed(1) + " วินาที กด ↶ เพื่อย้อน");
  } catch (e) { console.warn(e); if (S === s) { busy(); say("อ่านเสียงของคลิปนี้ไม่ได้") } }
}
/* แยกเสียงร้อง/ดนตรีของคลิปด้วยโมเดลในเครื่อง ได้สองแทร็ก แล้วปิดเสียงเดิมของคลิป */
async function splitVoice() {
  pause(); const s = S, c = current() || clipAt(S.T).c, src = s.sources.get(c.src);
  if (src.kind !== "video") return say("เลือกคลิปวิดีโอที่มีเสียง");
  if (c.speed !== 1) return say("ตั้งความเร็วคลิปเป็น 1× ก่อนแยกเสียง");
  if (c.out - c.in > 180) return say("แยกเสียงได้ครั้งละไม่เกิน 3 นาที แยกคลิปให้สั้นลงก่อน");
  let worker = null;
  const note = mk("b", { textContent: "กำลังเตรียมเสียง…" });
  busy(note, mk("small", { textContent: "ประมวลผลในเครื่อง ครั้งแรกโหลดโมเดลประมาณ 95 MB อย่าปิดจอ" }), btn("ยกเลิก", "ยกเลิกการแยกเสียง", () => { worker?.terminate(); worker = null; busy() }));
  const mine = s.busy.firstChild;
  try {
    const buf = await clipAudio(src), rate = 44100;
    const off = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, Math.ceil((c.out - c.in) * rate), rate);
    const node = off.createBufferSource(); node.buffer = buf; node.connect(off.destination); node.start(0, c.in, c.out - c.in);
    const mixed = await off.startRendering(), channels = [0, 1].map(i => mixed.getChannelData(i).slice());
    if (S !== s || s.busy.firstChild !== mine) return;
    const stems = await new Promise((ok, fail) => {
      worker = new Worker(new URL("separate.worker.mjs", document.baseURI), { type: "module" });
      worker.onerror = e => fail(new Error(e.message || "เริ่มตัวแยกเสียงไม่ได้"));
      worker.onmessage = ({ data }) => { if (data.type === "progress") note.textContent = "กำลังแยกเสียง " + Math.round(data.done / data.total * 100) + "%"; else if (data.type === "load") note.textContent = "กำลังโหลดโมเดล " + (data.done + 1) + "/" + data.total; else if (data.type === "done") ok(data.stems); else fail(new Error(data.message)) };
      worker.postMessage({ channels, two: true }, channels.map(x => x.buffer));
    });
    worker.terminate(); worker = null;
    const made = [];
    for (const stem of stems) {
      const label = stem.name === "vocals" ? "เสียงร้อง" : "ดนตรี";
      const track = await loadSource(new File([window.XAudio.test.wav(stem.data, rate)], (window.T ? window.T(label) : label) + ".wav", { type: "audio/wav" }));
      if (S !== s) return; track.kind = "audio"; s.sources.set(track.id, track); made.push(track);
    }
    busy();
    const start = startOf(c.id);
    change(() => { made.forEach(t => voices().push({ id: uid(), src: t.id, start, in: 0, vol: 1, song: true })); const k = s.P.clips.find(x => x.id === c.id); if (k.vol) k.vol0 = k.vol; k.vol = 0 });
    say("แยกเป็นแทร็กเสียงร้องและดนตรีแล้ว แตะแทร็กเพื่อปรับหรือลบ");
  } catch (e) { console.warn(e); worker?.terminate(); if (S === s) { busy(); say("แยกเสียงคลิปนี้ไม่สำเร็จ") } }
}

/* ---------- เต็มจอ และค้นหาเครื่องมือ ---------- */
function fullscreen(on = !S.root.classList.contains("vfull")) {
  S.root.classList.toggle("vfull", on);
  const b = S.fullB, label = on ? "ออกจากเต็มจอ" : "ขยายเต็มจอ"; b.title = label; b.setAttribute("aria-label", label); b.classList.toggle("on", on);
  if (on) S.root.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
function searchTools() {
  pause(); select(null);
  const all = [["แยกคลิป", "ตัด split", split], ["เพิ่มสื่อต่อท้าย", "คลิป รูป วิดีโอ", () => pickFile("video/*,image/*", true, l => addClips(l, true))], ["ตัดช่วงเงียบ", "อัตโนมัติ", cutSilence], ["เพลง", "เสียง แทร็ก", () => pickFile("audio/*,video/*", false, addMusic)], ["พากย์เสียง", "ไมค์ อัด", voiceStart], ["ปิดเสียงคลิป", "เงียบ mute", muteClips],
    ["แยกเสียงร้อง (AI)", "ดนตรี คาราโอเกะ", splitVoice], ["ข้อความ", "ตัวอักษร", () => addText(window.T ? window.T("ข้อความ") : "ข้อความ")], ["คำบรรยาย", "ซับไตเติล subtitle srt", () => open_("subs")()], ["สติกเกอร์", "อิโมจิ", () => window.xEmoji?.(e => S && addText(e, true))], ["ซ้อนภาพ", "pip", () => pickFile("video/*,image/*", false, addPip)],
    ["เอฟเฟกต์", "effect", () => open_("effect")()], ["ฟิลเตอร์", "สี", () => open_("filter")()], ["ปรับภาพ", "แสง สี ความคมชัด", () => open_("adjust")()], ["สัดส่วน", "อัตราส่วน 9:16", () => open_("ratio")()], ["พื้นหลัง", "สี รูป เบลอ", () => open_("bg")()], ["ภาพปก", "หน้าปก cover", () => open_("cover")()], ["ส่งออก", "บันทึก export 4K", askExport]];
  const input = mk("input", { type: "search", placeholder: "ค้นหาเครื่องมือ", ariaLabel: "ค้นหาเครื่องมือ" }), list = mk("div", { className: "vfind" });
  const show = () => { const q = input.value.trim().toLowerCase(); list.replaceChildren(...all.filter(([name, extra]) => !q || (name + " " + extra + " " + (window.T?.(name) || "")).toLowerCase().includes(q)).map(([name, , run]) => btn(name, name, () => { busy(); run() }))) };
  input.oninput = show; input.onkeyup = e => { if (e.key === "Enter") list.firstChild?.click() };
  show(); busy(input, list, btn("ปิด", "ปิดการค้นหา", () => busy())); input.focus();
}

/* ---------- คำสั่ง ---------- */
function split() {
  pause();
  const at = clipAt(S.T);
  if (!at || at.local < .2 || at.d - at.local < .2) return say("เลื่อนเส้นเวลาไปตรงจุดที่ต้องการแยกก่อน");
  change(() => { const cut = at.c.in + at.local * at.c.speed, two = { ...at.c, id: uid(), in: cut }; at.c.out = cut; if (S.sources.get(at.c.src).kind === "image") { two.in = 0; two.out = at.d - at.local; at.c.out = at.local } S.P.clips.splice(at.i + 1, 0, two); S.sel = two.id });
}
const moveClip = by => () => { const i = S.P.clips.findIndex(c => c.id === S.sel), j = i + by; if (i < 0 || j < 0 || j >= S.P.clips.length) return say("อยู่ริมสุดแล้ว"); change(() => { const [c] = S.P.clips.splice(i, 1); S.P.clips.splice(j, 0, c) }); seek(startOf(S.sel)) };
function copy() {
  const t = curText(), o = curPip();
  change(() => {
    if (t || o) { const n = { ...(t || o), id: uid(), y: clamp((t || o).y + .08, .05, .95) }; (t ? S.P.texts : pips()).push(n); S.sel = n.id; return }
    const i = S.P.clips.findIndex(c => c.id === S.sel); if (i < 0) return;
    const n = { ...S.P.clips[i], id: uid() }; S.P.clips.splice(i + 1, 0, n); S.sel = n.id;
  });
}
function remove() {
  pause();
  if (S.sel === "music") return change(() => { S.P.music = null });
  if (voices().some(v => v.id === S.sel)) return change(() => { S.P.voices = voices().filter(v => v.id !== S.sel) });
  if (curPip()) return change(() => { S.P.pips = pips().filter(t => t.id !== S.sel) });
  if (curText()) return change(() => { S.P.texts = S.P.texts.filter(t => t.id !== S.sel) });
  if (S.P.clips.length < 2) return say("ต้องเหลืออย่างน้อย 1 คลิป");
  change(() => { S.P.clips = S.P.clips.filter(c => c.id !== S.sel); S.sel = null });
}
function addText(text, sticker) {
  pause();
  const start = Math.min(S.T, Math.max(0, total() - .5));
  change(() => { const t = { id: uid(), text, start, end: Math.min(total(), start + 3), x: .5, y: sticker ? .4 : .75, size: sticker ? .18 : .08, color: "#ffffff", bg: false, sticker: !!sticker }; S.P.texts.push(t); S.sel = t.id });
  if (!sticker) { S.panel = "text"; drawPanel(); drawTools(); const i = S.panelBox.querySelector("input[type=text]"); i?.focus(); i?.select() }
}
function pickFile(accept, multiple, use) {
  pause();
  const i = mk("input", { type: "file", accept, multiple, hidden: true });
  i.onchange = async () => { const list = [...i.files]; i.remove(); if (list.length && S) await use(list) };
  S.root.append(i); i.click();
}
async function addClips(files, atEnd) {
  const s = S, got = [];
  for (const f of files) {
    try { if (kindOf(f) === "audio") throw new Error(); const src = await loadSource(f); if (S !== s) return; s.sources.set(src.id, src); got.push(src) }
    catch (e) { say("เพิ่มไฟล์นี้ไม่ได้: " + f.name) }
  }
  if (S !== s || !got.length) return;
  /* แทรกต่อจากคลิปที่เลือก หรือคลิปที่เส้นเวลาชี้อยู่ */
  const after = atEnd ? null : current(), i = after ? S.P.clips.indexOf(after) + 1 : S.P.clips.length;
  change(() => { const list = got.map(newClip); S.P.clips.splice(i, 0, ...list); S.sel = list[0].id });
  got.forEach(thumbs); seek(startOf(S.sel));
}
async function addMusic([f]) {
  const s = S;
  try { if (kindOf(f) === "image") throw new Error(); const src = await loadSource(f); if (S !== s) return; src.kind = "audio"; s.sources.set(src.id, src); /* เพลงแรกเป็นเพลงพื้นหลัง เพลงต่อไปเป็นแทร็กเพิ่มที่ตำแหน่งหัวอ่าน */
    change(() => { if (!S.P.music) { S.P.music = { src: src.id, start: 0, in: 0, vol: .8 }; S.sel = "music" } else { const v = { id: uid(), src: src.id, start: Math.min(S.T, Math.max(0, total() - .5)), in: 0, vol: .8, song: true }; voices().push(v); S.sel = v.id } }) }
  catch (e) { say("เพิ่มเพลงนี้ไม่ได้: " + f.name) }
}
function drawTools() {
  const tool = (icon, label, go, on) => { const b = window.xsButton(icon, label, label, go); if (on) b.classList.add("on"); return b };
  const g = (name, ...items) => window.xsGroup(name, ...items);
  if (S.voice) return;
  let tab = "หน้าหลัก";
  const o = curPip(), t = curText(), c = S.P.clips.find(x => x.id === S.sel), back = tool("back", "กลับ", () => select(null));
  const on = k => S.panel === k, pick = () => g("เลือก", back);
  let list;
  if (o) { tab = "ภาพซ้อน"; list = [pick(), g("ชั้นภาพ", tool("sliders", "ปรับชั้นภาพ", open_("pip"), on("pip")), tool("copy", "ทำซ้ำ", copy), tool("trash", "ลบ", remove))] }
  else if (t) { tab = "ข้อความ"; list = [pick(), g("ปรับแต่ง", tool("edit", "แก้ข้อความ", open_("text"), on("text")), tool("anim", "แอนิเมชัน", open_("tanim"), on("tanim"))), g("จัดการ", tool("copy", "ทำซ้ำ", copy), tool("trash", "ลบ", remove))] }
  else if (S.sel && track(S.sel)) { tab = "เสียง"; list = [pick(), g("เสียง", tool("volume", "เสียง", open_("volume"), on("volume")), tool("trash", "ลบ", remove))] }
  else if (c) { tab = "คลิป"; list = [pick(),
    g("ตัดต่อ", tool("cut", "แยก", split), tool("speed", "ความเร็ว", open_("speed"), on("speed")), tool("volume", "เสียง", open_("volume"), on("volume")), tool("freeze", "หยุดภาพ", freeze)),
    g("จัดวาง", tool("rotate", "หมุน", () => change(() => { c.rot = (c.rot + 90) % 360 })), tool("flip", "กลับด้าน", () => change(() => { c.flip = !c.flip }))),
    g("ภาพ", tool("fx", "เอฟเฟกต์", open_("effect"), on("effect")), tool("filter", "ฟิลเตอร์", open_("filter"), on("filter")), tool("light", "ปรับภาพ", open_("adjust"), on("adjust")), tool("fade", "เฟด", () => change(() => { c.fade = !c.fade }), c.fade), tool("chroma", "ตัดพื้นเขียว", () => change(() => { c.chroma = !c.chroma }), c.chroma)),
    g("เคลื่อนไหว", tool("trans", "ทรานซิชัน", () => S.P.clips[0].id === c.id ? say("เลือกคลิปที่สองเป็นต้นไป ทรานซิชันอยู่ระหว่างสองคลิป") : open_("trans")(), on("trans")), tool("anim", "แอนิเมชัน", open_("anim"), on("anim"))),
    g("จัดการ", tool("copy", "ทำซ้ำ", copy), tool("first", "ย้ายซ้าย", moveClip(-1)), tool("last", "ย้ายขวา", moveClip(1)), tool("trash", "ลบ", remove))] }
  else list = [
    g("คลิป", tool("cut", "แยก", split), tool("addclip", "เพิ่มคลิป", () => pickFile("video/*,image/*", true, addClips)), tool("silence", "ตัดเงียบ", cutSilence)),
    g("เสียง", tool("music", "เพลง", () => pickFile("audio/*,video/*", false, addMusic)), tool("mic", "พากย์เสียง", voiceStart), tool("mute", "ปิดเสียงคลิป", muteClips, S.P.clips.every(c => c.vol === 0)), tool("ai", "แยกเสียง AI", splitVoice)),
    g("แทรก", tool("layers", "ซ้อนภาพ", () => pickFile("video/*,image/*", false, addPip)), tool("text", "ข้อความ", () => addText(window.T ? window.T("ข้อความ") : "ข้อความ")), tool("caption", "คำบรรยาย", open_("subs"), on("subs")), tool("sticker", "สติกเกอร์", () => { pause(); window.xEmoji?.(e => S && addText(e, true)) })),
    g("ภาพ", tool("filter", "ฟิลเตอร์", open_("filter"), on("filter")), tool("light", "ปรับภาพ", open_("adjust"), on("adjust")), tool("ratio", "สัดส่วน", open_("ratio"), on("ratio")), tool("fx", "เอฟเฟกต์", open_("effect"), on("effect")), tool("bg", "พื้นหลัง", open_("bg"), on("bg")), tool("cover", "ภาพปก", open_("cover"), on("cover")))];
  S.tools.replaceChildren(...list); S.tabEl.textContent = tab;
}

/* ขนาดเริ่มต้น: ไม่เกิน 45% ของความกว้างและความสูงของภาพหลัก */
const pipSize = src => { const [W, H] = size(1280); return clamp(Math.min(.45, .45 * H / W * src.w / src.h), .1, .45) };
async function addPip([f]) {
  const s = S;
  try {
    if (kindOf(f) === "audio") throw new Error();
    const src = await loadSource(f); if (S !== s) return; s.sources.set(src.id, src);
    const start = Math.min(S.T, Math.max(0, total() - .5));
    change(() => { const o = { id: uid(), src: src.id, start, end: Math.min(total(), start + (src.kind === "video" ? src.dur : 3)), x: .5, y: .3, size: pipSize(src), vol: 0, chroma: false, round: true }; pips().push(o); S.sel = o.id });
    S.panel = "pip"; drawPanel(); drawTools();
  } catch (e) { say("เพิ่มไฟล์นี้ไม่ได้: " + f.name) }
}
/* หยุดภาพ: เก็บเฟรมปัจจุบันเป็นภาพนิ่ง 3 วินาที แทรกตรงหัวอ่าน */
async function freeze() {
  pause();
  const s = S, at = clipAt(S.T), src = S.sources.get(at.c.src), node = nodeOf(at.c.id, src);
  if (!usable(node, src)) return say("ภาพยังโหลดไม่เสร็จ ลองอีกครั้ง");
  const shot = mk("canvas", { width: node.videoWidth || src.w, height: node.videoHeight || src.h }); shot.getContext("2d").drawImage(node, 0, 0);
  const blob = await new Promise(ok => shot.toBlob(ok, "image/jpeg", .92)); if (!blob || S !== s) return;
  const still = await loadSource(new File([blob], "ภาพหยุด.jpg", { type: "image/jpeg" })); if (S !== s) return;
  s.sources.set(still.id, still);
  change(() => {
    const clip = { ...at.c, id: uid(), src: still.id, in: 0, out: 3, speed: 1, anim: "none", trans: "none" };
    let i = at.i + 1;
    if (at.local < .2) i = at.i;
    else if (at.d - at.local >= .2) { const cut = at.c.in + at.local * at.c.speed, two = { ...at.c, id: uid(), in: cut, trans: "none" }; if (src.kind === "image") { two.in = 0; two.out = at.d - at.local; at.c.out = at.local } else at.c.out = cut; S.P.clips.splice(i, 0, two) }
    S.P.clips.splice(i, 0, clip); S.sel = clip.id;
  });
  thumbs(still); seek(startOf(S.sel));
}
/* พากย์เสียง: อัดจากไมค์ขณะเล่นวิดีโอ เริ่มที่ตำแหน่งหัวอ่าน */
async function voiceStart() {
  pause(); const s = S;
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder !== "function") return say("เบราว์เซอร์นี้บันทึกเสียงไม่ได้");
  const mic = on => typeof micMode === "function" && micMode(on);
  let stream;
  try { mic(true); stream = await navigator.mediaDevices.getUserMedia({ audio: true }) } catch (e) { mic(false); return say("เปิดไมโครโฟนไม่ได้") }
  if (S !== s) { stream.getTracks().forEach(t => t.stop()); return mic(false) }
  const rec = new MediaRecorder(stream), chunks = [], start = S.T >= total() - .2 ? 0 : S.T;
  s.voice = rec; S.T = start;
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  rec.onstop = async () => {
    stream.getTracks().forEach(t => t.stop()); mic(false);
    if (S !== s) return;
    s.voice = null; pause(); busy();
    const type = (rec.mimeType || chunks[0]?.type || "audio/webm").split(";")[0];
    try {
      const n = voices().length + 1, src = await loadSource(new File([new Blob(chunks, { type })], "เสียงพากย์ " + n + (type.includes("mp4") ? ".m4a" : ".webm"), { type }));
      if (S !== s) return; src.kind = "audio"; s.sources.set(src.id, src);
      change(() => { const v = { id: uid(), src: src.id, start, in: 0, vol: 1 }; voices().push(v); S.sel = v.id });
    } catch (e) { console.warn(e); say("บันทึกเสียงพากย์ไม่สำเร็จ") }
  };
  rec.start(500);
  const stop = btn("■ หยุดพากย์", "หยุดพากย์", voiceStop, "on");
  stop.style.cssText = "background:#e5484d;font-weight:700";
  S.panelBox.hidden = false; S.panel = null; S.panelBox.replaceChildren(mk("div", { className: "vchips" }, stop)); S.tools.replaceChildren();
  play();
}
function voiceStop() { const r = S?.voice; if (r && r.state !== "inactive") { pause(); r.stop() } }
/* ---------- ส่งออก ---------- */
const mime = () => ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1,mp4a", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find(m => MediaRecorder.isTypeSupported(m)) || "";
function busy(...c) { S.busy.replaceChildren(...c); S.busy.hidden = !c.length }
function askExport() {
  pause(); select(null);
  if (typeof MediaRecorder !== "function" || !S.cv.captureStream) return say("เบราว์เซอร์นี้ส่งออกวิดีโอไม่ได้");
  busy(mk("b", { textContent: "ส่งออกวิดีโอ" }), mk("small", { textContent: "ใช้เวลาเท่าความยาววิดีโอ ระหว่างนี้อย่าปิดจอหรือสลับแอป" }),
    btn("720p (แนะนำ)", "ส่งออก 720p", () => startExport(1280)), btn("1080p", "ส่งออก 1080p", () => startExport(1920)), btn("2K", "ส่งออก 2K", () => startExport(2560)), btn("4K", "ส่งออก 4K", () => startExport(3840)),
    mk("small", { textContent: "2K/4K เป็นการขยายขนาดภาพ ไม่ได้เพิ่มรายละเอียดด้วย AI เครื่องเล็กอาจส่งออกไม่สำเร็จ" }), btn("ยกเลิก", "ยกเลิก", () => busy()));
}
async function startExport(long) {
  const s = S;
  pause(); s.T = 0; s.long = long; follow();
  const ac = audioCtx(); if (ac) await ac.resume().catch(() => {});
  if (S !== s) return;
  const [W, H] = size(long); s.cv.width = W; s.cv.height = H;
  const stream = s.cv.captureStream(30);
  if (ac) { s.dest = ac.createMediaStreamDestination(); s.master.connect(s.dest); s.dest.stream.getAudioTracks().forEach(t => stream.addTrack(t)) }
  const chunks = [];
  let rec;
  try { const m = mime(); rec = new MediaRecorder(stream, { ...(m ? { mimeType: m } : {}), videoBitsPerSecond: long > 2560 ? 35e6 : long > 1920 ? 18e6 : long > 1280 ? 10e6 : 6e6, audioBitsPerSecond: 160000 }) }
  catch (e) { endStream(stream); busy(); return say("เริ่มส่งออกไม่ได้") }
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  rec.onerror = () => cancelExport("ส่งออกไม่สำเร็จ");
  rec.onstop = () => { if (S === s && s.rec === rec) deliver(chunks, rec.mimeType || chunks[0]?.type || "video/webm", stream) };
  s.bar = mk("progress", { max: 1, value: 0 });
  busy(mk("b", { textContent: "กำลังส่งออก…" }), s.bar, mk("small", { textContent: "อย่าปิดจอหรือสลับแอป" }), btn("ยกเลิก", "ยกเลิกการส่งออก", () => cancelExport()));
  try { s.wake = await navigator.wakeLock?.request("screen") } catch (e) {}
  if (S !== s) return;
  s.rec = rec; s.stream = stream;
  prime(null);
  /* รอให้ภาพแรกพร้อมก่อนเริ่มบันทึก */
  const at = clipAt(0), src = s.sources.get(at.c.src);
  if (src.kind === "video") { const m = player(at.c.id, src).m; if (Math.abs(m.currentTime - at.c.in) > .02 || m.readyState < 2) await waitFor(m, "seeked", () => { m.currentTime = at.c.in }, 5000).catch(() => {}) }
  if (S !== s || s.rec !== rec) return;
  paint(clipAt(0));
  rec.start(1000);
  s.playing = true; s.active = null; s.last = performance.now();
}
const endStream = stream => { stream?.getTracks().forEach(t => t.stop()); if (S?.dest) { try { S.master.disconnect(S.dest) } catch (e) {} S.dest = null } S?.wake?.release().catch(() => {}); if (S) S.wake = null };
function finishExport() { const r = S.rec; if (!r || r.state === "inactive") return; setTimeout(() => { try { r.stop() } catch (e) {} }, 150) }
function cancelExport(why) {
  const r = S?.rec; if (!r) return;
  S.rec = null; try { r.state !== "inactive" && r.stop() } catch (e) {}
  endStream(S.stream); pause(); busy(); if (why) say(why);
}
async function deliver(chunks, type, stream) {
  const s = S; s.rec = null; endStream(stream); pause();
  const blob = new Blob(chunks, { type });
  if (!blob.size) { busy(); return say("ส่งออกไม่สำเร็จ") }
  const base = s.name.replace(/\.[^.]+$/, "").replace(/[\\/:*?"<>|]/g, ""), d = new Date(), stamp = [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, "0")).join("");
  const file = new File([blob], base + " ตัดต่อ " + stamp + (type.includes("mp4") ? ".mp4" : ".webm"), { type: type.split(";")[0], lastModified: Date.now() });
  let kept = false;
  try { kept = await libAdd(file, "") } catch (e) { console.warn(e) }
  /* ใช้ภาพปกที่ตั้งไว้เป็นปกในคลัง */
  if (kept && s.P.cover && S === s) try { const small = mk("canvas", { width: 200, height: 260 }), big = coverCanvas(640), k = Math.max(200 / big.width, 260 / big.height); small.getContext("2d").drawImage(big, (200 - big.width * k) / 2, (260 - big.height * k) / 2, big.width * k, big.height * k); const x = N.lib.find(y => y.fid === fileId(file)); if (x) { x.th = small.toDataURL("image/jpeg", .85); navKeep() } } catch (e) { console.warn(e) }
  if (S !== s) return;
  const share = async () => {
    if (navigator.canShare?.({ files: [file] })) try { return await navigator.share({ files: [file] }) } catch (e) { if (e.name === "AbortError") return }
    const url = URL.createObjectURL(file), a = mk("a", { href: url, download: file.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 8000);
  };
  const name = mk("small", { textContent: file.name + " · " + (file.size / 1048576).toFixed(1) + " MB" }); name.setAttribute("data-noi18n", "");
  busy(mk("b", { textContent: "ส่งออกเสร็จแล้ว" }), name, mk("small", { textContent: kept ? "เก็บไว้ในคลัง หมวดวิดีโอแล้ว" : "ไฟล์ใหญ่เกินกว่าจะเก็บในคลัง ให้บันทึกลงเครื่อง" }),
    btn("บันทึกลงเครื่อง / แชร์", "บันทึกลงเครื่อง", share), btn("ตัดต่อต่อ", "ตัดต่อต่อ", () => busy()), btn("ปิดตัวตัดต่อ", "ปิดตัวตัดต่อ", close));
}

/* ---------- เปิด/ปิด ---------- */
async function close() {
  const s = S; if (!s) return;
  if (s.voice) voiceStop();
  if (s.rec) { if (!confirm("หยุดการส่งออกและปิดตัวตัดต่อ?")) return; cancelExport() }
  pause(); await save();
  if (S !== s) return;
  cancelAnimationFrame(s.raf); clearTimeout(s.msgT);
  for (const p of s.players.values()) { p.m.pause(); p.m.removeAttribute("src"); p.m.load() }
  for (const src of s.sources.values()) URL.revokeObjectURL(src.url);
  s.ac?.close().catch(() => {});
  removeEventListener("keydown", keys, true); removeEventListener("resize", drawTimeline); document.removeEventListener("visibilitychange", hidden);
  s.root.remove(); S = null;
}
function hidden() {
  if (!S || !document.hidden) return;
  if (S.voice) voiceStop();
  if (S.rec) cancelExport("หยุดส่งออกเพราะสลับออกจากหน้าจอ ลองส่งออกใหม่"); else pause();
  save();
}
function keys(e) {
  if (!S || document.querySelector("dialog[open]")) return;
  e.stopPropagation();
  if (e.target.closest?.("input[type=text],input[type=search]")) return;
  const k = e.key.toLowerCase();
  if (S.rec) { if (k === "escape") cancelExport(); return e.preventDefault() }
  if (k === " ") S.playing ? pause() : play();
  else if ((e.ctrlKey || e.metaKey) && k === "z") e.shiftKey ? travel(S.redo, S.undo) : travel(S.undo, S.redo);
  else if ((e.ctrlKey || e.metaKey) && k === "y") travel(S.redo, S.undo);
  else if (k === "delete" || k === "backspace") { if (S.sel) remove() }
  else if (k === "arrowleft") seek(S.T - .1);
  else if (k === "arrowright") seek(S.T + .1);
  else if (k === "s" && !e.ctrlKey && !e.metaKey) split();
  else if (k === "escape") S.root.classList.contains("vfull") ? fullscreen(false) : S.sel ? select(null) : close();
  else return;
  e.preventDefault();
}
/* แตะ/ลากข้อความบนภาพ และกางสองนิ้วเพื่อปรับขนาด */
const curLayer = () => layers().find(x => x.id === S.sel);
function stageTouch(cv) {
  const pts = new Map();
  let grab = null;
  const pos = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height } };
  const gap = () => { const [a, b] = [...pts.values()]; return Math.hypot((a.x - b.x) * cv.width, (a.y - b.y) * cv.height) };
  cv.onpointerdown = e => {
    if (S.rec) return;
    const p = pos(e); pts.set(e.pointerId, p); cv.setPointerCapture?.(e.pointerId);
    if (pts.size === 2 && grab) { grab.gap = gap(); grab.size = curLayer().size; return }
    const hit = [...(S.boxes || [])].reverse().find(b => p.x * cv.width >= b.x - 20 && p.x * cv.width <= b.x + b.w + 20 && p.y * cv.height >= b.y - 20 && p.y * cv.height <= b.y + b.h + 20);
    if (hit) { pause(); if (S.sel !== hit.id) select(hit.id); const t = curLayer(); grab = { before: snap(), dx: t.x - p.x, dy: t.y - p.y } }
    else grab = null;
    if (!hit && !S.sel) S.playing ? pause() : play(); else if (!hit) select(null);
  };
  cv.onpointermove = e => {
    if (!grab || !pts.has(e.pointerId)) return;
    const p = pos(e); pts.set(e.pointerId, p);
    const t = curLayer(); if (!t) return;
    if (pts.size === 2 && grab.gap) t.size = clamp(grab.size * gap() / grab.gap, t.src ? .1 : .03, t.src ? 1.5 : .35);
    else if (pts.size === 1 && !grab.gap) { t.x = clamp(p.x + grab.dx, 0, 1); t.y = clamp(p.y + grab.dy, 0, 1) }
  };
  cv.onpointerup = cv.onpointercancel = e => {
    pts.delete(e.pointerId);
    if (pts.size || !grab) return;
    if (grab.before !== snap()) { S.undo.push(grab.before); S.redo = []; touch(); drawAll() }
    grab = null;
  };
}
async function openEditor(file) {
  if (S || !file) return;
  document.querySelectorAll("video,audio").forEach(m => m.pause());
  const cv = mk("canvas", { width: 1280, height: 720 });
  const s = S = { name: file.name, key: file.name + "|" + file.size + "|" + file.lastModified, sources: new Map(), players: new Map(), queue: Promise.resolve(), P: { clips: [], texts: [], pips: [], voices: [], music: null, ratio: "orig" }, T: 0, pps: 50, sel: null, panel: null, playing: false, undo: [], redo: [], last: 0, cv };
  s.undoB = btn("↶", "เลิกทำ", () => travel(s.undo, s.redo)); s.redoB = btn("↷", "ทำซ้ำอีกครั้ง", () => travel(s.redo, s.undo));
  s.play = btn("▶\uFE0E", "เล่น", () => s.playing ? pause() : play(), "vplay");
  s.clock = mk("time"); s.clock.setAttribute("data-noi18n", "");
  s.clipRow = mk("div", { className: "vclips" }); s.textRow = mk("div", { className: "vrow" }); s.musicRow = mk("div", { className: "vrow" });
  const inner = s.inner = mk("div", { className: "vin" }, s.clipRow, s.textRow, s.musicRow);
  s.tl = mk("div", { className: "vtl" }, inner);
  s.panelBox = mk("div", { className: "vpanel", hidden: true }); s.tools = mk("div", { className: "vtools xrpane", role: "toolbar" });
  s.tabEl = mk("span", { className: "xrtab on", textContent: "หน้าหลัก" });
  s.busy = mk("div", { className: "vbusy", hidden: true }); s.msg = mk("div", { className: "vmsg", hidden: true });
  s.bin = mk("div"); s.bin.style.cssText = "position:fixed;left:0;top:0;width:2px;height:2px;overflow:hidden;opacity:0;pointer-events:none";
  const title = mk("b", { textContent: file.name }); title.setAttribute("data-noi18n", "");
  const zoom = k => () => { s.pps = clamp(s.pps * k, 8, 200); drawTimeline() };
  s.exportB = btn("ส่งออก", "ส่งออกวิดีโอ", askExport, "on");
  s.findB = btn("", "ค้นหาเครื่องมือ", searchTools); s.findB.append(window.xsIcon("search")); s.fullB = btn("", "ขยายเต็มจอ", () => fullscreen()); s.fullB.append(window.xsIcon("full"));
  s.root = mk("div", { id: "xv" },
    mk("div", { className: "vtop" }, title, s.findB, s.undoB, s.redoB, s.exportB, btn("✕", "ปิดตัวตัดต่อ", close, "vx")),
    mk("div", { className: "xrtabs" }, s.tabEl), s.tools, s.panelBox,
    mk("div", { className: "vstage" }, cv),
    mk("div", { className: "vbar" }, s.clock, s.play, mk("span", {}, s.fullB, btn("－", "ย่อเส้นเวลา", zoom(1 / 1.5)), btn("＋", "ขยายเส้นเวลา", zoom(1.5)))),
    mk("div", { className: "vtlwrap" }, mk("div", { className: "vhead" }), s.tl),
    s.busy, s.msg, s.bin);
  s.root.setAttribute("role", "dialog"); s.root.setAttribute("aria-label", "ตัดต่อวิดีโอ");
  s.tl.onscroll = () => { if (Math.abs(s.tl.scrollLeft - s.auto) < 2 || s.rec) return; seek(s.tl.scrollLeft / s.pps, true) };
  s.tl.addEventListener("pointerdown", () => { if (s.playing && !s.rec) pause() });
  document.body.append(s.root);
  stageTouch(cv);
  addEventListener("keydown", keys, true); addEventListener("resize", drawTimeline); document.addEventListener("visibilitychange", hidden);
  s.busy.hidden = false; s.busy.replaceChildren(mk("b", { textContent: "กำลังเปิดวิดีโอ…" }), btn("ยกเลิก", "ยกเลิก", close));
  try {
    const main = await loadSource(file, "main"); if (S !== s) return;
    s.sources.set("main", main);
    let saved = null; try { saved = await store("readonly", o => o.get(s.key)) } catch (e) { console.warn(e) }
    if (saved) for (const f of saved.files || []) {
      try { const src = await loadSource(new File([f.buf], f.name, { type: f.type }), f.id); s.sources.set(src.id, src) } catch (e) { console.warn(e) }
    }
    if (S !== s) return;
    if (saved?.P) {
      const P = saved.P;
      P.clips = P.clips.filter(c => s.sources.has(c.src));
      P.pips = (P.pips || []).filter(c => s.sources.has(c.src));
      P.voices = (P.voices || []).filter(c => s.sources.has(c.src));
      for (const v of P.voices) s.sources.get(v.src).kind = "audio";
      if (P.bgImg && !s.sources.has(P.bgImg)) delete P.bgImg;
      if (P.cover && !s.sources.has(P.cover.src)) delete P.cover;
      if (P.music && !s.sources.has(P.music.src)) P.music = null; else if (P.music) s.sources.get(P.music.src).kind = "audio";
      if (P.clips.length) s.P = P;
    }
    if (!s.P.clips.length) s.P.clips = [newClip(main)];
    s.pps = clamp((innerWidth * .8) / Math.max(1, total()), 14, 70);
    busy(); drawAll(); s.last = performance.now(); step();
    for (const src of s.sources.values()) if (s.P.clips.some(c => c.src === src.id)) thumbs(src);
    if (saved?.P) say("เปิดงานตัดต่อที่ทำค้างไว้");
  } catch (e) {
    console.warn(e);
    if (S === s) busy(mk("b", { textContent: "เปิดวิดีโอนี้เพื่อตัดต่อไม่ได้" }), mk("small", { textContent: "ลองแปลงเป็น MP4 ก่อน" }), btn("ปิด", "ปิด", close));
  }
}
window.XVideo = {
  open: openEditor, close,
  button: file => { const b = btn("✂ ตัดต่อวิดีโอ", "ตัดต่อวิดีโอ", () => openEditor(file)); b.id = "vedit"; return b },
  state: () => S && { T: S.T, playing: S.playing, total: total(), sel: S.sel, P: JSON.parse(snap()), exporting: !!S.rec, size: [S.cv.width, S.cv.height] }
};
})();
