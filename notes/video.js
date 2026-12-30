/* ตัดต่อวิดีโอ: เส้นเวลา แยก/ตัดคลิป ความเร็ว เสียง เพลง ข้อความ สติกเกอร์ ฟิลเตอร์ และส่งออกเป็นไฟล์ใหม่ (ไฟล์ต้นฉบับไม่ถูกแก้) */
(() => {
"use strict";
const css = document.createElement("style");
css.textContent = `
#vedit{position:absolute;right:14px;top:14px;z-index:6;background:#4f46e5;color:#fff;border:0;border-radius:999px;padding:10px 18px;font-weight:700;box-shadow:0 4px 14px #0006}
#xv{position:fixed;inset:0;z-index:200;background:#0f1117;color:#fff;display:flex;flex-direction:column;font-size:14px;-webkit-user-select:none;user-select:none;touch-action:manipulation;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)}
#xv button,#xv select{background:#ffffff14;color:#fff;border:0;border-radius:10px;font:inherit;min-height:36px;padding:4px 10px;cursor:pointer;box-shadow:none}
#xv button:disabled{opacity:.35}#xv select option{color:#111}#xv button.on{background:#4f46e5}
#xv .vtop{display:flex;align-items:center;gap:6px;padding:6px 8px}#xv .vtop b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#xv .vtop .vx{background:transparent;font-size:20px}
#xv .vstage{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:4px 8px}
#xv .vstage canvas{max-width:100%;max-height:100%;background:#000;touch-action:none;border-radius:4px}
#xv .vbar{display:flex;align-items:center;justify-content:center;gap:8px;padding:4px 8px}#xv .vbar time{flex:1;font-variant-numeric:tabular-nums;font-size:13px;color:#c5cade;white-space:nowrap}#xv .vbar .vplay{width:44px;min-height:44px;border-radius:50%;font-size:17px;padding:0}#xv .vbar span{flex:1;display:flex;justify-content:flex-end;gap:6px}
#xv .vtlwrap{position:relative;background:#171a23}#xv .vin{max-height:30vh;overflow-y:auto;scrollbar-width:none}
#xv .vhead{position:absolute;left:50%;top:0;bottom:0;width:2px;margin-left:-1px;background:#fff;z-index:3;pointer-events:none;border-radius:2px}
#xv .vtl{overflow-x:auto;overflow-y:hidden;scrollbar-width:none;touch-action:pan-x}
#xv .vin{position:relative;box-sizing:content-box;width:max-content;padding:6px 0 8px}
#xv .vclips{display:flex;height:52px}
#xv .vclip{position:relative;flex:none;height:52px;box-sizing:border-box;border:2px solid transparent;border-right:1px solid #0f1117;border-radius:6px;overflow:hidden;background:#2a2f42}
#xv .vclip canvas{display:block;height:100%;pointer-events:none}#xv .vclip small{position:absolute;left:12px;bottom:2px;font-size:10px;background:#000a;border-radius:4px;padding:0 4px;pointer-events:none}
#xv .vrow{position:relative;height:26px;margin-top:5px}
#xv .vitem{position:absolute;top:0;height:26px;box-sizing:border-box;border:2px solid transparent;border-radius:6px;background:#b45309;font-size:12px;line-height:22px;padding:0 12px;white-space:nowrap;overflow:hidden}
#xv .vitem.music{background:#0f766e}
#xv .sel{border-color:#fff!important}
#xv .vh{position:absolute;top:0;bottom:0;width:14px;background:#fff;touch-action:none;cursor:ew-resize;z-index:2}#xv .vh::after{content:"";position:absolute;left:6px;top:30%;bottom:30%;width:2px;background:#333}#xv .vh.l{left:0}#xv .vh.r{right:0}
#xv .vpanel{display:flex;flex-direction:column;gap:6px;padding:8px 10px;background:#1d2130;max-height:34vh;overflow:auto}
#xv .vpanel label{display:flex;align-items:center;gap:8px}#xv .vpanel label span{width:76px;flex:none;font-size:13px}#xv .vpanel input[type=range]{flex:1;min-width:0}#xv .vpanel output{width:44px;text-align:right;font-size:12px}
#xv .vpanel input[type=text]{flex:1;min-width:0;font:inherit;font-size:16px;border:0;border-radius:8px;padding:8px;background:#fff;color:#111;-webkit-user-select:text;user-select:text}
#xv .vpanel .vchips{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}#xv .vsw{width:32px;min-height:32px;border-radius:50%!important;border:2px solid #ffffff66!important;padding:0!important}
#xv .vtools{display:flex;gap:2px;overflow-x:auto;scrollbar-width:none;padding:4px 6px 6px;justify-content:safe center;background:#0f1117}
#xv .vtools button{flex:none;display:flex;flex-direction:column;align-items:center;gap:2px;min-width:62px;background:transparent;font-size:11px;padding:4px 6px}#xv .vtools button i{font-style:normal;font-size:19px;line-height:22px}
#xv .vbusy{position:absolute;inset:0;background:#0f1117e6;z-index:10;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:20px;text-align:center}#xv .vbusy progress{width:min(320px,80%)}
#xv .vmsg{position:absolute;left:50%;top:60px;transform:translateX(-50%);background:#000c;border-radius:999px;padding:8px 16px;z-index:11;pointer-events:none;max-width:90%;text-align:center}
@media(max-height:500px){#xv .vtop{padding:2px 8px}#xv .vclips,#xv .vclip{height:34px}#xv .vrow{height:20px;margin-top:2px}#xv .vitem{height:20px;line-height:16px}#xv .vin{padding-top:3px;padding-bottom:3px}#xv .vbar{padding:0 8px}#xv .vbar .vplay{width:34px;min-height:34px}#xv .vtools{padding:0 6px}#xv .vtools button{min-height:34px}#xv .vtools button i{font-size:15px;line-height:17px}}`;
document.head.append(css);

const mk = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k !== null && k !== undefined)); return n };
const btn = (text, label, go, cls) => { const b = mk("button", { type: "button", textContent: text, className: cls || "", title: label }); b.setAttribute("aria-label", label); b.onclick = go; return b };
const uid = () => Math.random().toString(36).slice(2, 9);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const time = s => { s = Math.max(0, s || 0); return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(Math.floor(s % 60)).padStart(2, "0") + "." + Math.floor(s * 10 % 10) };
const FILTERS = [["none", "ปกติ", 0, 1, 1, 0], ["vivid", "สดใส", .02, 1.1, 1.4, 0], ["warm", "อบอุ่น", .02, 1, 1.1, .12], ["cool", "เย็น", 0, 1.02, 1, -.12], ["bw", "ขาวดำ", 0, 1.08, 0, 0], ["soft", "นุ่มนวล", .08, .9, .9, .03], ["drama", "เข้ม", -.04, 1.3, 1.1, 0]];
const RATIOS = [["orig", "ต้นฉบับ"], ["9:16", "9:16"], ["16:9", "16:9"], ["1:1", "1:1"], ["4:5", "4:5"]];
const COLORS = ["#ffffff", "#111111", "#ffe14d", "#ff4d55", "#3b82f6", "#22c55e", "#f472b6"];
const newClip = src => ({ id: uid(), src: src.id, in: 0, out: src.dur, speed: 1, vol: 1, rot: 0, flip: false, filter: "none", bright: 0, contrast: 0, sat: 0, fade: false, fit: "contain" });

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
    const used = new Set([...s.P.clips.map(c => c.src), s.P.music?.src]), files = [];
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
  const keep = new Set([...S.P.clips.map(c => c.id), "music"]);
  for (const [k, p] of S.players) if (!keep.has(k) || k === "music" && !S.P.music) { p.m.pause(); p.m.removeAttribute("src"); p.m.load(); p.m.remove(); p.gain?.disconnect(); S.players.delete(k) }
}
/* iPad/iPhone ยอมให้เล่นเมื่อเริ่มจากการแตะ: เตรียมทุกตัวเล่นไว้ในการแตะเดียวกัน */
function prime(active) {
  const ac = audioCtx();
  if (ac && ac.state !== "running") ac.resume().catch(() => {});
  for (const c of S.P.clips) { const src = S.sources.get(c.src); if (src?.kind === "video") player(c.id, src) }
  if (S.P.music) player("music", S.sources.get(S.P.music.src));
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
    if (s.T >= total()) { s.T = total(); if (s.rec) finishExport(); pause() }
    follow(); clock();
    /* เตรียมคลิปถัดไปให้อยู่ตรงจุดเริ่ม */
    const next = s.P.clips[at.i + 1];
    if (next && at.start + at.d - s.T < 1.2 && s.sources.get(next.src).kind === "video") { const n = player(next.id, s.sources.get(next.src)).m; if (n !== s.active && n.paused && !n.seeking && Math.abs(n.currentTime - next.in) > .08) n.currentTime = next.in }
    at = clipAt(s.T);
  } else if (m && !m.seeking) {
    const want = Math.min(at.c.out - .03, at.c.in + at.local * at.c.speed);
    if (Math.abs(m.currentTime - want) > .03) m.currentTime = Math.max(0, want);
  }
  for (const [k, p] of s.players) if (k !== "music") volume(p, s.playing && k === at.c.id ? at.c.vol * fadeAt(at) : 0);
  music();
  /* ระหว่างส่งออก ถ้าคลิปยังโหลดไม่ทันให้พักการบันทึก จะได้ไม่มีภาพค้าง */
  if (s.rec && s.playing) { try { if (!ready && s.rec.state === "recording") s.rec.pause(); else if (ready && s.rec.state === "paused") s.rec.resume() } catch (e) {} s.bar.value = s.T / total() }
  paint(at);
}
function music() {
  const M = S.P.music; if (!M) return;
  const src = S.sources.get(M.src), p = player("music", src), t = S.T - M.start + M.in;
  const on = S.playing && t >= M.in && t < src.dur - .05;
  volume(p, on ? M.vol : 0);
  if (!on) { if (!p.m.paused && p.primed !== false) p.m.pause(); return }
  if (Math.abs(p.m.currentTime - t) > .3) p.m.currentTime = t;
  if (p.m.paused) p.m.play().catch(() => {});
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
  const bright = f[2] + c.bright / 200, contrast = f[3] * (1 + c.contrast / 100), sat = f[4] * (1 + c.sat / 100), warm = f[5];
  if (!bright && contrast === 1 && sat === 1 && !warm) return node;
  let G = S.gl;
  if (G === undefined) {
    G = S.gl = null;
    const cv = mk("canvas"), gl = cv.getContext("webgl", { preserveDrawingBuffer: true });
    if (gl) {
      const sh = (type, code) => { const o = gl.createShader(type); gl.shaderSource(o, code); gl.compileShader(o); return o }, pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, "attribute vec2 p;varying vec2 v;void main(){v=vec2((p.x+1.)/2.,(1.-p.y)/2.);gl_Position=vec4(p,0.,1.);}"));
      gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, "precision mediump float;varying vec2 v;uniform sampler2D t;uniform float b,k,s,w;void main(){vec3 c=texture2D(t,v).rgb;c=(c-.5)*k+.5+b;float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,s);c+=vec3(w,0.,-w);gl_FragColor=vec4(c,1.);}"));
      gl.linkProgram(pr); gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      G = S.gl = { cv, gl, u: Object.fromEntries(["b", "k", "s", "w"].map(n => [n, gl.getUniformLocation(pr, n)])) };
    }
  }
  if (!G) return node;
  const { cv, gl, u } = G;
  const k = Math.min(1, 1920 / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; gl.viewport(0, 0, W, H) }
  try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, node) } catch (e) { return node }
  gl.uniform1f(u.b, bright); gl.uniform1f(u.k, contrast); gl.uniform1f(u.s, sat); gl.uniform1f(u.w, warm);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  return cv;
}
function paint(at) {
  const cv = S.cv, g = cv.getContext("2d");
  const [W, H] = size(S.rec ? S.long : 1280);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H }
  if (!at) { g.fillStyle = "#000"; return g.fillRect(0, 0, W, H) }
  const c = at.c, src = S.sources.get(c.src), node = src.kind === "image" ? src.img : S.players.get(c.id)?.m;
  /* ยังไม่มีภาพใหม่ให้คงภาพเดิมไว้ ไม่กะพริบดำ */
  if (!node || src.kind === "video" && (node.readyState < 2 || node.seeking)) return;
  g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
  const w = node.videoWidth || src.w, h = node.videoHeight || src.h, turned = c.rot % 180;
  const k = (c.fit === "cover" ? Math.max : Math.min)(W / (turned ? h : w), H / (turned ? w : h));
  g.save(); g.translate(W / 2, H / 2); g.rotate(c.rot * Math.PI / 180); if (c.flip) g.scale(-1, 1);
  g.globalAlpha = fadeAt(at);
  g.drawImage(graded(node, w, h, c), -w * k / 2, -h * k / 2, w * k, h * k);
  g.restore();
  S.boxes = [];
  for (const t of S.P.texts) {
    if (S.T < t.start || S.T > t.end) continue;
    const px = t.size * Math.min(W, H), x = t.x * W, y = t.y * H, lines = t.text.split("\n");
    g.font = `700 ${px}px "Sarabun","Noto Sans Thai",-apple-system,sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
    const wide = Math.max(...lines.map(l => g.measureText(l).width)), high = lines.length * px * 1.3;
    if (t.bg) { g.fillStyle = t.color === "#111111" ? "#ffffffd9" : "#000000a6"; g.fillRect(x - wide / 2 - px * .3, y - high / 2, wide + px * .6, high) }
    g.lineJoin = "round"; g.lineWidth = px * .12; g.strokeStyle = t.color === "#111111" ? "#fff" : "#000000b3";
    lines.forEach((l, i) => { const ly = y - high / 2 + px * 1.3 * (i + .5); if (!t.bg && !t.sticker) g.strokeText(l, x, ly); g.fillStyle = t.color; g.fillText(l, x, ly) });
    S.boxes.push({ id: t.id, x: x - wide / 2, y: y - high / 2, w: wide, h: high });
    if (S.sel === t.id && !S.playing && !S.rec) { g.setLineDash([12, 8]); g.lineWidth = 3; g.strokeStyle = "#fff"; g.strokeRect(x - wide / 2 - 8, y - high / 2 - 8, wide + 16, high + 16); g.setLineDash([]) }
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
  if (S.sel && !S.P.clips.some(c => c.id === S.sel) && !S.P.texts.some(t => t.id === S.sel) && !(S.sel === "music" && S.P.music)) S.sel = null;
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
  for (const n of S.clipRow.children) { const c = S.P.clips.find(x => x.id === n.dataset.id); if (c) n.style.width = dur(c) * S.pps + "px" }
  for (const n of S.tl.querySelectorAll(".vitem")) {
    const t = S.P.texts.find(x => x.id === n.dataset.id);
    if (t) { n.style.left = t.start * S.pps + "px"; n.style.width = (t.end - t.start) * S.pps + "px" }
    else if (S.P.music) { n.style.left = S.P.music.start * S.pps + "px"; n.style.width = Math.max(30, (S.sources.get(S.P.music.src).dur - S.P.music.in) * S.pps) + "px" }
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
  }));
  /* ข้อความ/สติกเกอร์ที่เวลาซ้อนกัน แยกคนละชั้น จะได้แตะเลือกได้ทุกชิ้น */
  const lanes = [], lane = new Map(), high = matchMedia("(max-height:500px)").matches ? 22 : 29;
  for (const t of [...P.texts].sort((a, b) => a.start - b.start)) { let i = lanes.findIndex(end => end <= t.start + .01); if (i < 0) i = lanes.length; lanes[i] = t.end; lane.set(t.id, i) }
  S.textRow.style.height = Math.max(1, lanes.length) * high - 3 + "px";
  S.textRow.replaceChildren(...P.texts.map(t => {
    const n = mk("div", { className: "vitem" + (S.sel === t.id ? " sel" : ""), textContent: t.text });
    n.dataset.id = t.id; n.setAttribute("data-noi18n", ""); n.style.left = t.start * pps + "px"; n.style.width = (t.end - t.start) * pps + "px"; n.style.top = lane.get(t.id) * high + "px";
    const find = () => S.P.texts.find(x => x.id === t.id);
    if (S.sel === t.id) {
      const l = handle("l"), r = handle("r");
      drag(l, (d, P0) => { const o = P0.texts.find(x => x.id === t.id); find().start = clamp(o.start + d, 0, o.end - .3) });
      drag(r, (d, P0) => { const o = P0.texts.find(x => x.id === t.id); find().end = clamp(o.end + d, o.start + .3, total()) });
      drag(n, (d, P0) => { const o = P0.texts.find(x => x.id === t.id), k = find(), len = o.end - o.start; k.start = clamp(o.start + d, 0, Math.max(0, total() - len)); k.end = k.start + len });
      n.append(l, r);
    } else n.onclick = () => select(t.id);
    return n;
  }));
  S.textRow.hidden = !P.texts.length;
  S.musicRow.hidden = !P.music;
  S.musicRow.replaceChildren();
  if (P.music) {
    const n = mk("div", { className: "vitem music" + (S.sel === "music" ? " sel" : ""), textContent: "♪ " + S.sources.get(P.music.src).file.name });
    n.setAttribute("data-noi18n", "");
    if (S.sel === "music") drag(n, (d, P0) => { S.P.music.start = clamp(P0.music.start + d, 0, total()) }); else n.onclick = () => select("music");
    S.musicRow.append(n);
  }
  widths();
  /* ระยะหัวท้ายครึ่งจอ ให้ต้น/ท้ายคลิปเลื่อนมาตรงเส้นกลางได้ */
  const half = S.tl.clientWidth / 2 + "px"; S.inner.style.paddingLeft = S.inner.style.paddingRight = half;
  follow();
}

/* ---------- แผงตั้งค่า ---------- */
const current = () => S.P.clips.find(c => c.id === S.sel) || (S.sel ? null : clipAt(S.T)?.c);
const curText = () => S.P.texts.find(t => t.id === S.sel);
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
  const items = [];
  if (kind === "speed" && c) items.push(chips([.25, .5, .75, 1, 1.5, 2, 3].map(v => [v, v + "×"]), c.speed, v => change(() => { c.speed = v })));
  if (kind === "volume" && S.sel === "music") items.push(slider("เสียงเพลง", 0, 1.5, .05, () => S.P.music.vol, v => { S.P.music.vol = v }, v => Math.round(v * 100) + "%"), slider("เริ่มเพลงที่", 0, Math.max(0, S.sources.get(S.P.music.src).dur - 1), .5, () => S.P.music.in, v => { S.P.music.in = v }, v => Math.round(v) + "s"));
  else if (kind === "volume" && c) items.push(slider("เสียงคลิป", 0, 1.5, .05, () => c.vol, v => { c.vol = v }, v => Math.round(v * 100) + "%"), chips([[true, "ปิดเสียงทุกคลิป"]], null, () => change(() => S.P.clips.forEach(k => { k.vol = 0 }))));
  if (kind === "filter" && c) items.push(chips(FILTERS.map(f => [f[0], f[1]]), c.filter, v => change(() => { c.filter = v })), chips([[1, "ใช้กับทุกคลิป"]], 0, () => change(() => S.P.clips.forEach(k => { k.filter = c.filter }))));
  if (kind === "adjust" && c) items.push(slider("ความสว่าง", -50, 50, 1, () => c.bright, v => { c.bright = v }), slider("คอนทราสต์", -50, 50, 1, () => c.contrast, v => { c.contrast = v }), slider("ความสดสี", -100, 100, 1, () => c.sat, v => { c.sat = v }));
  if (kind === "ratio") { items.push(chips(RATIOS, S.P.ratio, v => change(() => { S.P.ratio = v }))); if (c) items.push(chips([["contain", "พอดีภาพ"], ["cover", "เต็มกรอบ"]], c.fit, v => change(() => S.P.clips.forEach(k => { k.fit = v })))) }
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

/* ---------- คำสั่ง ---------- */
function split() {
  pause();
  const at = clipAt(S.T);
  if (!at || at.local < .2 || at.d - at.local < .2) return say("เลื่อนเส้นเวลาไปตรงจุดที่ต้องการแยกก่อน");
  change(() => { const cut = at.c.in + at.local * at.c.speed, two = { ...at.c, id: uid(), in: cut }; at.c.out = cut; if (S.sources.get(at.c.src).kind === "image") { two.in = 0; two.out = at.d - at.local; at.c.out = at.local } S.P.clips.splice(at.i + 1, 0, two); S.sel = two.id });
}
const moveClip = by => () => { const i = S.P.clips.findIndex(c => c.id === S.sel), j = i + by; if (i < 0 || j < 0 || j >= S.P.clips.length) return say("อยู่ริมสุดแล้ว"); change(() => { const [c] = S.P.clips.splice(i, 1); S.P.clips.splice(j, 0, c) }); seek(startOf(S.sel)) };
function copy() {
  const t = curText();
  change(() => {
    if (t) { const n = { ...t, id: uid(), y: clamp(t.y + .08, .05, .95) }; S.P.texts.push(n); S.sel = n.id; return }
    const i = S.P.clips.findIndex(c => c.id === S.sel); if (i < 0) return;
    const n = { ...S.P.clips[i], id: uid() }; S.P.clips.splice(i + 1, 0, n); S.sel = n.id;
  });
}
function remove() {
  pause();
  if (S.sel === "music") return change(() => { S.P.music = null });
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
async function addClips(files) {
  const s = S, got = [];
  for (const f of files) {
    try { if (kindOf(f) === "audio") throw new Error(); const src = await loadSource(f); if (S !== s) return; s.sources.set(src.id, src); got.push(src) }
    catch (e) { say("เพิ่มไฟล์นี้ไม่ได้: " + f.name) }
  }
  if (S !== s || !got.length) return;
  /* แทรกต่อจากคลิปที่เลือก หรือคลิปที่เส้นเวลาชี้อยู่ */
  const after = current(), i = after ? S.P.clips.indexOf(after) + 1 : S.P.clips.length;
  change(() => { const list = got.map(newClip); S.P.clips.splice(i, 0, ...list); S.sel = list[0].id });
  got.forEach(thumbs); seek(startOf(S.sel));
}
async function addMusic([f]) {
  const s = S;
  try { if (kindOf(f) === "image") throw new Error(); const src = await loadSource(f); if (S !== s) return; src.kind = "audio"; s.sources.set(src.id, src); change(() => { S.P.music = { src: src.id, start: 0, in: 0, vol: .8 }; S.sel = "music" }) }
  catch (e) { say("เพิ่มเพลงนี้ไม่ได้: " + f.name) }
}
function drawTools() {
  const tool = (icon, label, go, on) => { const b = btn("", label, go, on ? "on" : ""); b.append(mk("i", { textContent: icon }), mk("span", { textContent: label })); return b };
  const t = curText(), c = S.P.clips.find(x => x.id === S.sel), back = tool("‹", "กลับ", () => select(null));
  let list;
  if (t) list = [back, tool("✎", "แก้ข้อความ", open_("text"), S.panel === "text"), tool("⧉", "ทำซ้ำ", copy), tool("🗑", "ลบ", remove)];
  else if (S.sel === "music") list = [back, tool("🔊", "เสียง", open_("volume"), S.panel === "volume"), tool("🗑", "ลบ", remove)];
  else if (c) list = [back, tool("✂", "แยก", split), tool("⏱", "ความเร็ว", open_("speed"), S.panel === "speed"), tool("🔊", "เสียง", open_("volume"), S.panel === "volume"),
    tool("⟳", "หมุน", () => change(() => { c.rot = (c.rot + 90) % 360 })), tool("⇋", "กลับด้าน", () => change(() => { c.flip = !c.flip })), tool("🎨", "ฟิลเตอร์", open_("filter"), S.panel === "filter"), tool("☀", "ปรับภาพ", open_("adjust"), S.panel === "adjust"),
    tool("◐", "เฟด", () => change(() => { c.fade = !c.fade }), c.fade), tool("⧉", "ทำซ้ำ", copy), tool("⇤", "ย้ายซ้าย", moveClip(-1)), tool("⇥", "ย้ายขวา", moveClip(1)), tool("🗑", "ลบ", remove)];
  else list = [tool("✂", "แยก", split), tool("＋", "เพิ่มคลิป", () => pickFile("video/*,image/*", true, addClips)), tool("♪", "เพลง", () => pickFile("audio/*,video/*", false, addMusic)), tool("T", "ข้อความ", () => addText(window.T ? window.T("ข้อความ") : "ข้อความ")),
    tool("☺", "สติกเกอร์", () => { pause(); window.xEmoji?.(e => S && addText(e, true)) }), tool("🎨", "ฟิลเตอร์", open_("filter"), S.panel === "filter"), tool("☀", "ปรับภาพ", open_("adjust"), S.panel === "adjust"), tool("▭", "สัดส่วน", open_("ratio"), S.panel === "ratio")];
  S.tools.replaceChildren(...list);
}

/* ---------- ส่งออก ---------- */
const mime = () => ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1,mp4a", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find(m => MediaRecorder.isTypeSupported(m)) || "";
function busy(...c) { S.busy.replaceChildren(...c); S.busy.hidden = !c.length }
function askExport() {
  pause(); select(null);
  if (typeof MediaRecorder !== "function" || !S.cv.captureStream) return say("เบราว์เซอร์นี้ส่งออกวิดีโอไม่ได้");
  busy(mk("b", { textContent: "ส่งออกวิดีโอ" }), mk("small", { textContent: "ใช้เวลาเท่าความยาววิดีโอ ระหว่างนี้อย่าปิดจอหรือสลับแอป" }),
    btn("720p (แนะนำ)", "ส่งออก 720p", () => startExport(1280)), btn("1080p", "ส่งออก 1080p", () => startExport(1920)), btn("ยกเลิก", "ยกเลิก", () => busy()));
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
  try { const m = mime(); rec = new MediaRecorder(stream, { ...(m ? { mimeType: m } : {}), videoBitsPerSecond: long > 1280 ? 10e6 : 6e6, audioBitsPerSecond: 160000 }) }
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
  if (S.rec) cancelExport("หยุดส่งออกเพราะสลับออกจากหน้าจอ ลองส่งออกใหม่"); else pause();
  save();
}
function keys(e) {
  if (!S || document.querySelector("dialog[open]")) return;
  e.stopPropagation();
  if (e.target.closest?.("input[type=text]")) return;
  const k = e.key.toLowerCase();
  if (S.rec) { if (k === "escape") cancelExport(); return e.preventDefault() }
  if (k === " ") S.playing ? pause() : play();
  else if ((e.ctrlKey || e.metaKey) && k === "z") e.shiftKey ? travel(S.redo, S.undo) : travel(S.undo, S.redo);
  else if ((e.ctrlKey || e.metaKey) && k === "y") travel(S.redo, S.undo);
  else if (k === "delete" || k === "backspace") { if (S.sel) remove() }
  else if (k === "arrowleft") seek(S.T - .1);
  else if (k === "arrowright") seek(S.T + .1);
  else if (k === "s" && !e.ctrlKey && !e.metaKey) split();
  else if (k === "escape") S.sel ? select(null) : close();
  else return;
  e.preventDefault();
}
/* แตะ/ลากข้อความบนภาพ และกางสองนิ้วเพื่อปรับขนาด */
function stageTouch(cv) {
  const pts = new Map();
  let grab = null;
  const pos = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height } };
  const gap = () => { const [a, b] = [...pts.values()]; return Math.hypot((a.x - b.x) * cv.width, (a.y - b.y) * cv.height) };
  cv.onpointerdown = e => {
    if (S.rec) return;
    const p = pos(e); pts.set(e.pointerId, p); cv.setPointerCapture?.(e.pointerId);
    if (pts.size === 2 && grab) { grab.gap = gap(); grab.size = curText().size; return }
    const hit = [...(S.boxes || [])].reverse().find(b => p.x * cv.width >= b.x - 20 && p.x * cv.width <= b.x + b.w + 20 && p.y * cv.height >= b.y - 20 && p.y * cv.height <= b.y + b.h + 20);
    if (hit) { pause(); if (S.sel !== hit.id) select(hit.id); const t = curText(); grab = { before: snap(), dx: t.x - p.x, dy: t.y - p.y } }
    else grab = null;
    if (!hit && !S.sel) S.playing ? pause() : play(); else if (!hit) select(null);
  };
  cv.onpointermove = e => {
    if (!grab || !pts.has(e.pointerId)) return;
    const p = pos(e); pts.set(e.pointerId, p);
    const t = curText(); if (!t) return;
    if (pts.size === 2 && grab.gap) t.size = clamp(grab.size * gap() / grab.gap, .03, .35);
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
  const s = S = { name: file.name, key: file.name + "|" + file.size + "|" + file.lastModified, sources: new Map(), players: new Map(), queue: Promise.resolve(), P: { clips: [], texts: [], music: null, ratio: "orig" }, T: 0, pps: 50, sel: null, panel: null, playing: false, undo: [], redo: [], last: 0, cv };
  s.undoB = btn("↶", "เลิกทำ", () => travel(s.undo, s.redo)); s.redoB = btn("↷", "ทำซ้ำอีกครั้ง", () => travel(s.redo, s.undo));
  s.play = btn("▶\uFE0E", "เล่น", () => s.playing ? pause() : play(), "vplay");
  s.clock = mk("time"); s.clock.setAttribute("data-noi18n", "");
  s.clipRow = mk("div", { className: "vclips" }); s.textRow = mk("div", { className: "vrow" }); s.musicRow = mk("div", { className: "vrow" });
  const inner = s.inner = mk("div", { className: "vin" }, s.clipRow, s.textRow, s.musicRow);
  s.tl = mk("div", { className: "vtl" }, inner);
  s.panelBox = mk("div", { className: "vpanel", hidden: true }); s.tools = mk("div", { className: "vtools" });
  s.busy = mk("div", { className: "vbusy", hidden: true }); s.msg = mk("div", { className: "vmsg", hidden: true });
  s.bin = mk("div"); s.bin.style.cssText = "position:fixed;left:0;top:0;width:2px;height:2px;overflow:hidden;opacity:0;pointer-events:none";
  const title = mk("b", { textContent: file.name }); title.setAttribute("data-noi18n", "");
  const zoom = k => () => { s.pps = clamp(s.pps * k, 8, 200); drawTimeline() };
  s.exportB = btn("ส่งออก", "ส่งออกวิดีโอ", askExport, "on");
  s.root = mk("div", { id: "xv" },
    mk("div", { className: "vtop" }, title, s.undoB, s.redoB, s.exportB, btn("✕", "ปิดตัวตัดต่อ", close, "vx")),
    mk("div", { className: "vstage" }, cv),
    mk("div", { className: "vbar" }, s.clock, s.play, mk("span", {}, btn("－", "ย่อเส้นเวลา", zoom(1 / 1.5)), btn("＋", "ขยายเส้นเวลา", zoom(1.5)))),
    mk("div", { className: "vtlwrap" }, mk("div", { className: "vhead" }), s.tl),
    s.panelBox, s.tools, s.busy, s.msg, s.bin);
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
      if (P.music && !s.sources.has(P.music.src)) P.music = null; else if (P.music) s.sources.get(P.music.src).kind = "audio";
      if (P.clips.length) s.P = P;
    }
    if (!s.P.clips.length) s.P.clips = [newClip(main)];
    s.pps = clamp((innerWidth * .8) / Math.max(1, total()), 14, 70);
    busy(); drawAll(); s.last = performance.now(); step();
    for (const src of s.sources.values()) if (src.kind !== "audio") thumbs(src);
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
