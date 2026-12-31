/* สตูดิโอเสียง (เฟสแรก): รูปคลื่น ตัดต่อ ตัดช่วงเงียบ เฟด ปรับความดัง ความเร็ว/ระดับเสียง EQ มิกซ์หลายแทร็ก
   แปลงเป็น WAV/MP3 พร้อมแท็กและรูปปก ทุกอย่างประมวลผลในเครื่อง ไม่อัปโหลดไฟล์ */
"use strict";
window.XAudio = (() => {
const mk = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k.filter(x => x !== null)); return e };
const btn = (text, run, p = {}) => mk("button", { type: "button", textContent: text, onclick: run, ...p });
document.head.append(mk("style", { textContent: `
#xaudio{position:fixed;inset:0;z-index:70;background:#e9ecf5;color:#17213a;display:flex;flex-direction:column;font-size:.95rem}
#xaudio header{flex:none;display:flex;align-items:center;gap:8px;padding:calc(6px + env(safe-area-inset-top)) 10px 4px;background:#161c3a;color:#fff}
#xaudio header svg{width:22px;height:22px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round}
#xaudio header b{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#xaudio header button{background:transparent;border-color:transparent;color:#fff;font-size:20px}
#xaudio button,#xaudio select,#xaudio input[type=text]{font:inherit;border:1px solid #cdd4e6;border-radius:6px;padding:7px 12px;background:#fff;color:#17213a;min-height:38px;box-shadow:none}
#xaudio button.on,#xaudio button.go{background:#4353e0;border-color:#4353e0;color:#fff}
#xaudio .xform{flex-wrap:wrap;align-content:flex-start;gap:6px 18px;padding:8px 12px;max-height:40vh;overflow-y:auto;white-space:normal}
#xaudio .xform [hidden]{display:none!important}
#xaudio .xform .row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;flex:1 1 100%}
#xaudio .xform small{flex:1 1 100%;color:#66728c}
#xaudio .xatransport{flex:none;display:flex;gap:8px;align-items:center;padding:6px 10px;background:#fff;border-bottom:1px solid #d5dbea}
#xaudio .xatransport span{margin-left:auto;font-variant-numeric:tabular-nums;color:#66728c}
#xaudio [role=status]:not(:empty){flex:none;padding:5px 12px;background:#fff3d6}
#xaudio .xbody{flex:1;min-height:0;overflow:auto;padding:0 10px calc(16px + env(safe-area-inset-bottom));-webkit-overflow-scrolling:touch}
#xaudio .xatrack{background:#fff;border:2px solid #e3e8f2;border-radius:10px;padding:8px;margin:8px 0;box-shadow:0 1px 4px #161c3a14}
#xaudio .xatrack .row{display:flex;gap:6px;align-items:center;margin:4px 0}
#xaudio .xatrack.on{border-color:#4353e0}
#xaudio canvas{width:100%;height:84px;display:block;touch-action:none;background:#f3f5fa;border-radius:6px}
#xaudio label.sl{flex:1 1 280px;display:grid;grid-template-columns:72px 1fr 52px;align-items:center;gap:8px;margin:2px 0;white-space:nowrap}
#xaudio input[type=range]{width:100%;accent-color:#4353e0}
#xaudio .nm{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
@media(max-height:500px){#xaudio .xform{max-height:46vh;padding:4px 10px;gap:4px 10px}#xaudio .xform .row{flex:0 1 auto}#xaudio .xform small{display:none}#xaudio .xform button,#xaudio .xform select,#xaudio .xform input[type=text]{min-height:32px;padding:4px 10px}#xaudio .xform input[type=text]{width:150px}#xaudio .xatransport{padding:3px 10px}#xaudio .xatransport button{min-height:32px;padding:3px 10px}}
` }));
const RATES = [44100, 48000, 22050];
let S = null, ac = null;
const context = () => ac || (ac = new (window.AudioContext || window.webkitAudioContext)());
const copy = b => Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c).slice());
async function decode(file) {
  const b = await window.XVFx.decode(context(), file);
  return { rate: b.sampleRate, data: copy(b).slice(0, 2) };
}
/* ---------- ประมวลผลตัวอย่างเสียง ---------- */
const slice = (d, a, z) => d.map(c => c.slice(a, z));
const join = parts => parts[0].map((_, ch) => { const out = new Float32Array(parts.reduce((n, p) => n + p[ch].length, 0)); let at = 0; for (const p of parts) { out.set(p[ch], at); at += p[ch].length } return out });
function trimSilence(data, rate, level = .012, keep = .12) {
  const win = Math.round(rate * .02), n = data[0].length, loud = [];
  for (let i = 0; i < n; i += win) { let peak = 0; for (const c of data) for (let j = i; j < Math.min(n, i + win); j++) peak = Math.max(peak, Math.abs(c[j])); loud.push(peak >= level) }
  const pad = Math.ceil(keep / .02), parts = [];
  let start = -1;
  for (let i = 0; i <= loud.length; i++) {
    const on = i < loud.length && loud.slice(Math.max(0, i - pad), i + pad + 1).includes(true);
    if (on && start < 0) start = i; else if (!on && start >= 0) { parts.push(slice(data, start * win, Math.min(n, i * win))); start = -1 }
  }
  return parts.length ? join(parts) : data;
}
function fade(data, a, z, out) {
  const n = z - a;
  return data.map(c => { const d = c.slice(); for (let i = 0; i < n; i++) d[a + i] *= out ? 1 - (i + 1) / n : i / n; return d });
}
/* ความดังเฉลี่ย (RMS) ไปที่ราว -16 dB โดยยอดคลื่นไม่เกิน -1 dB */
function normalize(data) {
  let sum = 0, peak = 0;
  for (const c of data) for (let i = 0; i < c.length; i++) { sum += c[i] * c[i]; peak = Math.max(peak, Math.abs(c[i])) }
  if (!peak) return data;
  const k = Math.min(Math.pow(10, -16 / 20) / Math.sqrt(sum / (data.length * data[0].length)), Math.pow(10, -1 / 20) / peak);
  return data.map(c => c.map(v => v * k));
}
/* ยืด/หดเวลาโดยระดับเสียงคงเดิม (ซ้อนทับหน้าต่างแบบหาตำแหน่งที่คลื่นต่อกันสนิท) */
function stretch(data, factor, rate) {
  if (Math.abs(factor - 1) < .001) return data;
  const size = Math.round(rate * .05), hop = size >> 1, seek = Math.round(rate * .012), n = data[0].length, len = Math.round(n * factor);
  const out = data.map(() => new Float32Array(len + size)), win = new Float32Array(size), ref = data[0];
  for (let i = 0; i < size; i++) win[i] = .5 - .5 * Math.cos(2 * Math.PI * i / size);
  let prev = 0;
  for (let at = 0; at < len; at += hop) {
    let pos = Math.round(at / factor);
    if (at) {
      const want = prev + hop; let best = -Infinity, pick = pos;
      for (let p = Math.max(0, pos - seek); p <= Math.min(n - size, pos + seek); p += 4) {
        let s = 0; for (let i = 0; i < hop; i += 8) s += ref[p + i] * (ref[want + i] || 0);
        if (s > best) { best = s; pick = p }
      }
      pos = pick;
    }
    pos = Math.max(0, Math.min(n - 1, pos)); prev = pos;
    for (let c = 0; c < data.length; c++) for (let i = 0; i < size && pos + i < n; i++) out[c][at + i] += data[c][pos + i] * (at || i >= hop ? win[i] : 1);
  }
  return out.map(c => c.slice(0, len));
}
/* มิกซ์แทร็กที่เปิดอยู่ แล้วปรับความเร็ว ระดับเสียง และ EQ */
async function render(rate) {
  const solo = S.tracks.some(t => t.solo), live = S.tracks.filter(t => solo ? t.solo : !t.mute);
  const speed = S.speed, pitch = Math.pow(2, S.pitch / 12);
  const ready = live.map(t => ({ t, data: stretch(t.data, pitch / speed, t.rate) }));
  const seconds = Math.max(.05, ...ready.map(r => r.data[0].length / r.t.rate / pitch));
  const off = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, Math.ceil(seconds * rate), rate);
  let head = off.destination;
  for (const [type, hz, gain] of [["highshelf", 4000, S.eq[2]], ["peaking", 1000, S.eq[1]], ["lowshelf", 200, S.eq[0]]]) if (gain) {
    const f = off.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.gain.value = gain; if (type === "peaking") f.Q.value = .8; f.connect(head); head = f;
  }
  for (const { t, data } of ready) {
    if (!data[0].length) continue;
    const b = off.createBuffer(data.length, data[0].length, t.rate); data.forEach((c, i) => b.getChannelData(i).set(c));
    const src = off.createBufferSource(), g = off.createGain(); src.buffer = b; src.playbackRate.value = pitch; g.gain.value = t.gain; src.connect(g); g.connect(head); src.start();
  }
  return copy(await off.startRendering());
}
/* ---------- เล่นสด ---------- */
/* สังเคราะห์เสียงทีละช่วงสั้น ๆ ด้วยวิธีเดียวกับ stretch แต่อ่านความเร็ว คีย์ ความดัง ปิด/ฟังเดี่ยว
   จาก s ใหม่ทุกช่วง จึงปรับแล้วได้ยินทันทีโดยไม่ต้องหยุดเล่น และไม่ต้องคัดลอกข้อมูลเสียง
   ตำแหน่ง (วินาที) นับตามเสียงต้นฉบับ */
function engine(s, outRate, from) {
  const size = Math.round(outRate * .046) & ~1, hop = size >> 1, seek = .012, step = hop / outRate;
  const win = Float32Array.from({ length: size }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / size));
  const ready = [new Float32Array(hop), new Float32Array(hop)], tail = [new Float32Array(hop), new Float32Array(hop)];
  const want = new Float32Array(Math.ceil(hop / 8));
  let used = hop, nom = from, prev = null, done = false;
  const heard = () => { const solo = s.tracks.some(t => t.solo); return s.tracks.filter(t => solo ? t.solo : !t.mute) };
  function grain() {
    const live = heard(), pitch = Math.pow(2, s.pitch / 12), speed = s.speed, dt = pitch / outRate;
    const end = Math.max(0, ...(live.length ? live : s.tracks).map(t => t.data[0].length / t.rate));
    let p = nom;
    if (prev !== null) {
      const next = prev + step * pitch;
      if (Math.abs(speed - pitch) < .001) p = nom = next;          /* ไม่ยืด/หดเวลา ต่อคลื่นตรง ๆ */
      else {
        /* หาตำแหน่งใกล้จุดที่ควรเป็น ซึ่งคลื่นต่อกับช่วงก่อนหน้าสนิทที่สุด (ใช้ตำแหน่งเดียวกันทุกแทร็ก) */
        const mix = x => { let v = 0; for (const t of live) v += t.gain * (t.data[0][(x * t.rate) | 0] || 0); return v };
        for (let k = 0; k < want.length; k++) want[k] = mix(next + k * 8 * dt);
        let best = -Infinity;
        for (let d = -seek; d <= seek; d += 4 / outRate) {
          if (nom + d < 0) continue;
          let dot = 0, energy = 1e-9;
          for (let k = 0; k < want.length; k += 1) { const v = mix(nom + d + k * 8 * dt); dot += v * want[k]; energy += v * v }
          const score = dot / Math.sqrt(energy);
          if (score > best) { best = score; p = nom + d }
        }
      }
    }
    const first = prev === null;
    for (let c = 0; c < 2; c++) {
      const out = ready[c], rest = tail[c];
      out.set(rest); rest.fill(0);
      for (const t of live) {
        const d = t.data[c] || t.data[0], g = t.gain, inc = dt * t.rate;
        let x = p * t.rate;
        for (let i = 0; i < size; i++, x += inc) {
          const k = x | 0; if (k + 1 >= d.length) break;
          const v = (d[k] + (d[k + 1] - d[k]) * (x - k)) * g;
          if (i < hop) out[i] += first ? v : v * win[i]; else rest[i - hop] += v * win[i];
        }
      }
    }
    prev = p; nom += step * speed; used = 0;
    if (p >= end) done = true;
  }
  return {
    fill(left, right) {
      for (let i = 0; i < left.length; i++) {
        if (used >= hop) { if (!done) grain(); if (done) { left.fill(0, i); right.fill(0, i); return false } }
        left[i] = ready[0][used]; right[i] = ready[1][used]; used++;
      }
      return true;
    },
    get at() { return prev === null ? from : prev + used / outRate * s.speed },
  };
}
/* ---------- ไฟล์ปลายทาง ---------- */
const pcm = v => Math.max(-32768, Math.min(32767, Math.round(v * 32767)));
function wav(data, rate) {
  const ch = data.length, n = data[0].length, b = new ArrayBuffer(44 + n * ch * 2), v = new DataView(b), s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  s(0, "RIFF"); v.setUint32(4, b.byteLength - 8, true); s(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true); v.setUint32(24, rate, true); v.setUint32(28, rate * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); s(36, "data"); v.setUint32(40, n * ch * 2, true);
  let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++, o += 2) v.setInt16(o, pcm(data[c][i]), true);
  return new Blob([b], { type: "audio/wav" });
}
/* แท็ก ID3v2.3: ชื่อเพลง ศิลปิน อัลบั้ม และรูปปก */
async function id3(tags) {
  const frames = [], frame = (name, body) => { const h = new Uint8Array(10); [...name].forEach((c, i) => h[i] = c.charCodeAt(0)); new DataView(h.buffer).setUint32(4, body.length); frames.push(h, body) };
  const utf16 = t => { const u = new Uint8Array(3 + t.length * 2); u.set([1, 255, 254]); for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); u[3 + i * 2] = c & 255; u[4 + i * 2] = c >> 8 } return u };
  for (const [name, value] of [["TIT2", tags.title], ["TPE1", tags.artist], ["TALB", tags.album]]) if (value) frame(name, utf16(value));
  if (tags.cover) { const img = new Uint8Array(await tags.cover.arrayBuffer()), head = [0, ...[...(tags.cover.type || "image/jpeg")].map(c => c.charCodeAt(0)), 0, 3, 0], u = new Uint8Array(head.length + img.length); u.set(head); u.set(img, head.length); frame("APIC", u) }
  if (!frames.length) return null;
  const size = frames.reduce((n, f) => n + f.length, 0), h = new Uint8Array([73, 68, 51, 3, 0, 0, size >>> 21 & 127, size >>> 14 & 127, size >>> 7 & 127, size & 127]);
  return new Blob([h, ...frames]);
}
async function mp3(data, rate, kbps, tags) {
  await lib("lamejs");
  const enc = new lamejs.Mp3Encoder(data.length, rate, kbps), out = [], head = await id3(tags || {});
  if (head) out.push(head);
  const ints = data.map(c => Int16Array.from(c, pcm));
  for (let i = 0, k = 0; i < ints[0].length; i += 1152, k++) {
    const part = enc.encodeBuffer(...ints.map(c => c.subarray(i, i + 1152))); if (part.length) out.push(new Uint8Array(part));
    if (k % 400 === 399) await new Promise(ok => setTimeout(ok));
  }
  const last = enc.flush(); if (last.length) out.push(new Uint8Array(last));
  return new Blob(out, { type: "audio/mpeg" });
}
const output = async (data, rate, format, kbps, tags, name) => {
  const blob = format === "wav" ? wav(data, rate) : await mp3(data, rate, kbps, tags);
  return new File([blob], name.replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 80) + "." + format, { type: blob.type, lastModified: Date.now() });
};
/* ---------- หน้าจอ ---------- */
const clock = s => Math.floor(s / 60) + ":" + (s % 60).toFixed(1).padStart(4, "0");
const cur = () => S.tracks[S.sel];
function stopPlay() {
  if (S?.node) { S.node.onaudioprocess = null; S.node.disconnect(); S.fx.forEach(f => f.disconnect()); S.node = S.fx = null }
  if (S) { S.playBtn.textContent = "▶ เล่น"; cancelAnimationFrame(S.raf); S.at = null }
}
async function busy(text, run) {
  if (S.busy) return;
  const s = S; s.busy = true; s.status.textContent = text;
  await new Promise(ok => setTimeout(ok, 30));
  try { await run(); if (S === s) s.status.textContent = "" } catch (e) { console.warn(e); if (S === s) s.status.textContent = "ทำไม่สำเร็จ: " + (e.message || e) }
  s.busy = false;
}
const EQ = [["lowshelf", 200], ["peaking", 1000], ["highshelf", 4000]];
function play() {
  if (S.node) { stopPlay(); paint(); return }
  if (S.busy || !S.tracks.length) return;
  const s = S, c = context(); c.resume();
  const from = s.range ? s.range[0] * cur().data[0].length / cur().rate : 0;
  const run = engine(s, c.sampleRate, from), size = 4096;
  const node = c.createScriptProcessor(size, 1, 2);
  s.fx = EQ.map(([type, hz], i) => { const f = c.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.gain.value = s.eq[i]; if (type === "peaking") f.Q.value = .8; return f });
  [node, ...s.fx].reduce((a, b) => (a.connect(b), b)).connect(c.destination);
  let ending = 0;
  node.onaudioprocess = e => {
    if (s !== S || s.node !== node) return;
    const out = e.outputBuffer;
    if (!run.fill(out.getChannelData(0), out.getChannelData(1)) && ++ending > 2) { stopPlay(); paint() }
  };
  s.node = node; s.playBtn.textContent = "⏸ หยุด";
  /* เส้นบอกตำแหน่งถอยหลังตามความหน่วงของบัฟเฟอร์เสียง */
  const tick = () => { if (S !== s || s.node !== node) return; s.at = Math.max(from, run.at - size * 1.5 / c.sampleRate * s.speed); paint(); s.raf = requestAnimationFrame(tick) };
  tick();
}
function paint() {
  S.tracks.forEach((t, i) => {
    const cv = t.canvas; if (!cv || !cv.clientWidth) return;
    const W = cv.width = cv.clientWidth, H = cv.height = 84, x = cv.getContext("2d"), n = t.data[0].length;
    if (!t.peaks || t.peaks.length !== W) t.peaks = Array.from({ length: W }, (_, k) => { let p = 0; const a = Math.floor(k * n / W), z = Math.floor((k + 1) * n / W); for (let j = a; j < z; j += Math.max(1, (z - a) >> 6)) p = Math.max(p, Math.abs(t.data[0][j])); return p });
    if (i === S.sel && S.range) { x.fillStyle = "#ffb02066"; x.fillRect(S.range[0] * W, 0, (S.range[1] - S.range[0]) * W, H) }
    x.fillStyle = "#4353e0"; t.peaks.forEach((p, k) => x.fillRect(k, H / 2 - p * H / 2, 1, Math.max(1, p * H)));
    if (S.at !== null && S.at !== undefined) { x.fillStyle = "#e5484d"; x.fillRect(S.at * t.rate / n * W, 0, 2, H) }
  });
  const t = cur(), sec = t.data[0].length / t.rate;
  S.time.textContent = S.range ? "เลือก " + clock(S.range[0] * sec) + " – " + clock(S.range[1] * sec) : "ยาว " + clock(sec);
}
function drawTracks() {
  S.list.replaceChildren(...S.tracks.map((t, i) => {
    const cv = t.canvas = mk("canvas"); t.peaks = null;
    const flag = (text, key, label) => { const b = btn(text, () => { t[key] = !t[key]; drawTracks() }, { title: label, ariaLabel: label }); b.classList.toggle("on", !!t[key]); return b };
    const vol = mk("input", { type: "range", min: 0, max: 1.5, step: .05, value: t.gain, ariaLabel: "ความดังแทร็ก", oninput: () => { t.gain = +vol.value } });
    const name = mk("span", { className: "nm", textContent: t.name }); name.setAttribute("data-noi18n", "");
    const box = mk("div", { className: "xatrack" + (i === S.sel ? " on" : "") },
      mk("div", { className: "row" }, name, flag("M", "mute", "ปิดเสียงแทร็ก"), flag("S", "solo", "ฟังเฉพาะแทร็กนี้"), S.tracks.length > 1 ? btn("✕", () => { S.tracks.splice(i, 1); S.sel = 0; S.range = null; drawTracks() }, { ariaLabel: "เอาแทร็กออก" }) : null),
      cv, mk("div", { className: "row" }, vol));
    let from = null;
    const at = e => { const r = cv.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) };
    cv.onpointerdown = e => { stopPlay(); cv.setPointerCapture(e.pointerId); if (S.sel !== i) { S.sel = i; [...S.list.children].forEach((n, k) => n.classList.toggle("on", k === i)) } from = at(e); S.range = null; paint() };
    cv.onpointermove = e => { if (from === null) return; const to = at(e); S.range = Math.abs(to - from) > .004 ? [Math.min(from, to), Math.max(from, to)] : null; paint() };
    cv.onpointerup = cv.onpointercancel = () => { from = null };
    return box;
  }));
  paint();
}
/* แก้ข้อมูลเสียงของแทร็กที่เลือก เก็บของเดิมไว้เลิกทำได้ */
function edit(run, needRange) {
  if (needRange && !S.range) { S.status.textContent = "ลากบนรูปคลื่นเพื่อเลือกช่วงก่อน"; return }
  busy("กำลังประมวลผล…", async () => {
    stopPlay();
    const t = cur(), n = t.data[0].length, a = S.range ? Math.round(S.range[0] * n) : 0, z = S.range ? Math.round(S.range[1] * n) : n;
    const next = run(t, a, z, n);
    if (!next || !next[0].length) return;
    S.undo.push({ t, data: t.data }); if (S.undo.length > 8) S.undo.shift();
    t.data = next; S.range = null; drawTracks();
  });
}
function undo() { const u = S.undo.pop(); if (!u) return; stopPlay(); if (u.back) u.back(); else u.t.data = u.data; S.range = null; drawTracks() }
/* ---------- แยกเสียง (ร้อง กลอง เบส อื่น ๆ) ---------- */
const STEM_NAMES = { vocals: "เสียงร้อง", drums: "กลอง", bass: "เบส", other: "ดนตรีอื่น", music: "ดนตรี" }, LIMIT = 600;
async function to441(t) {
  const off = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, Math.max(1, Math.ceil(t.data[0].length * 44100 / t.rate)), 44100);
  const b = off.createBuffer(2, t.data[0].length, t.rate); [0, 1].forEach(c => b.getChannelData(c).set(t.data[c] || t.data[0]));
  const src = off.createBufferSource(); src.buffer = b; src.connect(off.destination); src.start();
  return copy(await off.startRendering());
}
function runWorker(s, channels, two, high) {
  return new Promise((ok, fail) => {
    const w = new Worker(new URL("separate.worker.mjs", document.baseURI), { type: "module" }), started = Date.now();
    let tick = null, done = 0;
    const report = () => { s.status.textContent = "กำลังแยกเสียง " + done + "% · ใช้เวลาแล้ว " + Math.round((Date.now() - started) / 1000) + " วินาที · อย่าปิดหน้านี้" };
    const end = () => { clearInterval(tick); w.terminate(); s.job = null; s.cancel.hidden = true };
    s.job = () => { end(); ok(null) };
    s.cancel.hidden = false;
    w.onerror = e => { end(); fail(new Error(e.message || "เครื่องนี้เริ่มตัวแยกเสียงไม่ได้")) };
    w.onmessage = ({ data }) => {
      if (data.type === "load") s.status.textContent = "กำลังโหลดโมเดลแยกเสียง " + (data.done + 1) + "/" + data.total + " (ครั้งแรกใช้อินเทอร์เน็ตประมาณ " + (high ? 30 : 95) + " MB)";
      else if (data.type === "progress") { done = Math.round(data.done / data.total * 100); report(); tick = tick || setInterval(report, 1000) }
      else if (data.type === "done") { end(); ok(data.stems) }
      else { end(); fail(new Error(data.message)) }
    };
    w.postMessage({ channels, two, high }, channels.map(c => c.buffer));
  });
}
async function separate(two) {
  const s = S, t = cur();
  if (s.busy) return;
  const high = s.quality.value === "high";
  /* คุณภาพสูงใช้หน่วยความจำมาก บนจอสัมผัสถามก่อน */
  if (high && matchMedia("(pointer: coarse)").matches && !confirm("คุณภาพสูงใช้หน่วยความจำราว 2 GB และช้ากว่าแบบเร็วราว 10 เท่า บนมือถือหรือ iPad หน้านี้อาจปิดตัว ทำต่อไหม")) return;
  if (t.data[0].length / t.rate > LIMIT) { s.status.textContent = "แยกเสียงได้ครั้งละไม่เกิน 10 นาที เลือกช่วงแล้วกด “เก็บช่วง” ก่อน"; return }
  stopPlay();
  await busy("กำลังเตรียมเสียง…", async () => {
    const stems = await runWorker(s, await to441(t), two, high);
    if (!stems || S !== s) return;
    const before = s.tracks.slice(), muted = before.map(x => [x.mute, x.solo]), sel = s.sel;
    before.forEach(x => { x.mute = true; x.solo = false });
    const base = t.name.replace(/\.[^.]+$/, "");
    const made = stems.map(x => ({ name: window.T(STEM_NAMES[x.name]) + " · " + base, part: window.T(STEM_NAMES[x.name]), base, rate: 44100, data: x.data, gain: 1, mute: false, solo: false }));
    s.tracks = [...made, ...before]; s.sel = 0; s.range = null;
    s.undo.push({ back: () => { s.tracks = before; before.forEach((x, i) => [x.mute, x.solo] = muted[i]); s.sel = sel; s.saveParts.hidden = !before.some(x => x.part) } });
    s.saveParts.hidden = false;
    drawTracks();
  });
}
/* บันทึกทุกส่วนที่แยกได้เป็นคนละไฟล์ */
async function saveParts(toDevice) {
  await busy("กำลังสร้างไฟล์…", async () => {
    const s = S, parts = s.tracks.filter(t => t.part);
    for (const [i, t] of parts.entries()) {
      if (S !== s) return;
      s.status.textContent = "กำลังบันทึก " + (i + 1) + "/" + parts.length;
      const title = t.base + " - " + t.part, rate = +s.rate.value;
      const off = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, Math.ceil(t.data[0].length * rate / t.rate), rate);
      const b = off.createBuffer(2, t.data[0].length, t.rate); t.data.forEach((c, k) => b.getChannelData(k).set(c));
      const src = off.createBufferSource(); src.buffer = b; src.connect(off.destination); src.start();
      const file = await output(copy(await off.startRendering()), rate, s.format.value, +s.kbps.value, { title, album: t.base }, title);
      if (toDevice) download(file.name, file); else await libAdd(file, s.folder);
      s.saved = file.name;
    }
    toast((toDevice ? "ดาวน์โหลดแล้ว " : "บันทึกในหมวดเสียงแล้ว ") + parts.length + " ไฟล์");
  });
}
async function addTrack(file) {
  await busy("กำลังอ่านไฟล์…", async () => { const d = await decode(file); if (!S) return; S.tracks.push({ name: file.name, ...d, gain: 1, mute: false, solo: false }); S.sel = S.tracks.length - 1; S.range = null; drawTracks() });
}
function slider(label, min, max, step, value, show, set) {
  const out = mk("output", { textContent: show(value) });
  const input = mk("input", { type: "range", min, max, step, value, ariaLabel: label, oninput: () => { set(+input.value); out.textContent = show(+input.value) } });
  return mk("label", { className: "sl" }, mk("span", { textContent: label }), input, out);
}
function close() { if (!S) return; stopPlay(); S.job?.(); S.box.remove(); S = null }
async function save(toDevice) {
  await busy("กำลังสร้างไฟล์…", async () => {
    const s = S, rate = +s.rate.value, data = await render(rate);
    const tags = { title: s.title.value.trim(), artist: s.artist.value.trim(), album: s.album.value.trim(), cover: s.cover };
    const file = await output(data, rate, s.format.value, +s.kbps.value, tags, tags.title || "เสียง");
    if (toDevice) download(file.name, file); else await libAdd(file, s.folder);
    s.saved = file.name; toast((toDevice ? "ดาวน์โหลด " : "บันทึกในหมวดเสียง ") + file.name);
  });
}
/* แปลงและปรับความดังทุกไฟล์เสียงในชุดที่เปิดอยู่ ได้เป็นไฟล์ใหม่ ต้นฉบับไม่ถูกแก้ */
async function batch() {
  const s = S;
  await busy("กำลังแปลงทั้งชุด…", async () => {
    let done = 0;
    for (const [i, get] of s.all.entries()) {
      if (S !== s) return;
      s.status.textContent = "กำลังแปลง " + (i + 1) + "/" + s.all.length;
      const file = await get(); if (!file) continue;
      const d = await decode(file), rate = +s.rate.value;
      const off = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, Math.ceil(d.data[0].length * rate / d.rate), rate);
      const b = off.createBuffer(d.data.length, d.data[0].length, d.rate); d.data.forEach((c, k) => b.getChannelData(k).set(c));
      const src = off.createBufferSource(); src.buffer = b; src.connect(off.destination); src.start();
      const name = file.name.replace(/\.[^.]+$/, "");
      await libAdd(await output(normalize(copy(await off.startRendering())), rate, s.format.value, +s.kbps.value, { title: name }, name + " (ปรับแล้ว)"), s.folder); done++;
    }
    toast("แปลงแล้ว " + done + " ไฟล์ อยู่ในหมวดเสียง");
  });
}
async function open(file, options = {}) {
  if (S || !file) return;
  document.querySelectorAll("video,audio").forEach(m => m.pause());
  const base = file.name.replace(/\.[^.]+$/, "");
  const s = S = { tracks: [], sel: 0, range: null, undo: [], speed: 1, pitch: 0, eq: [0, 0, 0], node: null, fx: null, busy: false, at: null, cover: null, folder: options.folder || "", all: options.all || [] };
  s.playBtn = btn("▶ เล่น", play, { className: "go" }); s.time = mk("span"); s.status = mk("div", { role: "status" }); s.list = mk("div");
  const select = (label, items) => { const e = mk("select", { ariaLabel: label }, ...items.map(([v, t]) => mk("option", { value: v, textContent: t }))); return e };
  s.format = select("ชนิดไฟล์", [["mp3", "MP3"], ["wav", "WAV"]]); s.kbps = select("บิตเรต", [["192", "192 kbps"], ["320", "320 kbps"], ["128", "128 kbps"]]); s.rate = select("อัตราสุ่ม", RATES.map(r => [r, r / 1000 + " kHz"]));
  const text = (label, value) => mk("input", { type: "text", value, placeholder: label, ariaLabel: label, maxLength: 120 });
  s.title = text("ชื่อเพลง", base); s.artist = text("ศิลปิน", ""); s.album = text("อัลบั้ม", "");
  const pic = mk("input", { type: "file", accept: "image/jpeg,image/png", hidden: true, onchange: () => { s.cover = pic.files[0] || null; coverBtn.textContent = s.cover ? "รูปปก ✓" : "รูปปก" } });
  const coverBtn = btn("รูปปก", () => pic.click());
  const more = mk("input", { type: "file", accept: "audio/*,.mp3,.m4a,.wav,.aac,.ogg,.oga,.flac,.opus,.wma", multiple: true, hidden: true, onchange: async () => { stopPlay(); for (const f of [...more.files]) await addTrack(f); more.value = "" } });
  const tool = window.xsButton, group = window.xsGroup;
  s.quality = mk("select", { ariaLabel: "คุณภาพการแยก" }, mk("option", { value: "fast", textContent: "เร็ว (แนะนำ)" }), mk("option", { value: "high", textContent: "คุณภาพสูง (ช้ามาก)" }));
  s.cancel = btn("ยกเลิกการแยก", () => s.job?.(), { hidden: true });
  s.saveParts = mk("div", { className: "row", hidden: true }, btn("บันทึกทุกส่วนในหมวดเสียง", () => saveParts(false)), btn("ดาวน์โหลดทุกส่วน", () => saveParts(true)));
  const name = mk("b", { textContent: file.name }); name.setAttribute("data-noi18n", "");
  const panes = [
    ["ตัดต่อ", mk("div", { className: "xrpane" },
      group("ช่วงเลือก",
        tool("keep", "เก็บช่วง", "เก็บเฉพาะช่วงเลือก", () => edit((t, a, z) => slice(t.data, a, z), true)),
        tool("remove", "ลบช่วง", "ลบช่วงเลือก", () => edit((t, a, z, n) => join([slice(t.data, 0, a), slice(t.data, z, n)]), true))),
      group("ปรับคลื่นเสียง",
        tool("silence", "ตัดเงียบ", "ตัดช่วงเงียบ", () => edit(t => trimSilence(t.data, t.rate))),
        tool("fadein", "เฟดเข้า", "เฟดเข้า", () => edit((t, a, z) => fade(t.data, a, S.range ? z : Math.min(z, t.rate * 3), false))),
        tool("fadeout", "เฟดออก", "เฟดออก", () => edit((t, a, z) => fade(t.data, S.range ? a : Math.max(0, z - t.rate * 3), z, true))),
        tool("level", "ปรับดัง", "ปรับความดังให้พอดี", () => edit(t => normalize(t.data)))),
      group("มิกซ์", tool("plus", "เพิ่มแทร็ก", "เพิ่มแทร็กมิกซ์", () => more.click())))],
    ["แยกเสียง", mk("div", { className: "xrpane xform", hidden: true },
      mk("div", { className: "row" }, btn("แยก 4 ส่วน", () => separate(false), { className: "go" }), btn("แยก ร้อง/ดนตรี", () => separate(true)), s.quality, s.cancel),
      s.saveParts,
      mk("small", { textContent: "ได้ ร้อง กลอง เบส ดนตรีอื่น เป็นแทร็ก กด S ฟังเดี่ยว กด M ปิดเสียง · ประมวลผลในเครื่อง อาจมีเสียงส่วนอื่นปนบ้าง · คุณภาพสูงเหมาะกับคอมพิวเตอร์และคลิปสั้น" }))],
    ["ปรับเสียง", mk("div", { className: "xrpane xform", hidden: true },
      slider("ความเร็ว", .5, 2, .05, 1, v => v.toFixed(2) + "×", v => s.speed = v),
      slider("คีย์", -12, 12, 1, 0, v => (v > 0 ? "+" : "") + v, v => s.pitch = v),
      ...["ทุ้ม", "กลาง", "แหลม"].map((label, i) => slider(label, -12, 12, 1, 0, v => (v > 0 ? "+" : "") + v + " dB", v => { s.eq[i] = v; if (s.fx) s.fx[i].gain.value = v })))],
    ["บันทึก", mk("div", { className: "xrpane xform", hidden: true },
      mk("div", { className: "row" }, s.title, s.artist, s.album, coverBtn, pic),
      mk("div", { className: "row" }, s.format, s.kbps, s.rate),
      mk("div", { className: "row" }, btn("บันทึกในหมวดเสียง", () => save(false), { className: "go" }), btn("ดาวน์โหลด", () => save(true)),
        s.all.length > 1 ? btn("แปลง+ปรับความดังทั้งชุด (" + s.all.length + ")", batch) : null),
      mk("small", { textContent: "แท็กและรูปปกใส่ได้ในไฟล์ MP3 · ต้นฉบับไม่ถูกแก้" }))]];
  const tabs = panes.map(([label, pane], i) => {
    const b = btn(label, () => { panes.forEach(([, p], k) => { p.hidden = k !== i; tabs[k].setAttribute("aria-selected", k === i) }) }, { className: "xrtab" });
    b.setAttribute("role", "tab"); b.setAttribute("aria-selected", !i);
    return b;
  });
  const tabBar = mk("div", { className: "xrtabs" }, ...tabs); tabBar.setAttribute("role", "tablist");
  s.box = mk("div", { id: "xaudio" },
    mk("header", {}, window.xsIcon("mixer"), name, btn("✕", close, { ariaLabel: "ปิด" })),
    tabBar, ...panes.map(p => p[1]),
    mk("div", { className: "xatransport" }, s.playBtn, btn("↶ เลิกทำ", undo), s.time), s.status,
    mk("div", { className: "xbody" }, s.list), more);
  document.body.append(s.box);
  await addTrack(file);
}
addEventListener("resize", () => { if (S) paint() });
addEventListener("keydown", e => { if (S && e.key === "Escape") close() });
return { open, close, state: () => S && { tracks: S.tracks.map(t => ({ name: t.name, seconds: t.data[0].length / t.rate })), range: S.range, busy: S.busy, playing: !!S.node, at: S.at, status: S.status.textContent, saved: S.saved }, test: { stretch, trimSilence, normalize, wav, mp3, id3 } };
})();
