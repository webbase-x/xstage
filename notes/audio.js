/* สตูดิโอเสียง: หลายแทร็กหลายคลิปบนไทม์ไลน์ ตัดต่อแบบไม่ทำลายต้นฉบับ เส้นความดัง วาดคลื่น สเปกโตรแกรม
   วิเคราะห์ความถี่ อัดเสียง เอฟเฟกต์สด แยกเสียง โปรเจกต์ และส่งออก WAV/MP3 · ทุกอย่างประมวลผลในเครื่อง */
"use strict";
window.XAudio = (() => {
const mk = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k.filter(x => x !== null)); return e };
const btn = (text, run, p = {}) => mk("button", { type: "button", textContent: text, onclick: run, ...p });
document.head.append(mk("style", { textContent: `
#xaudio{position:fixed;inset:0;z-index:70;background:#e9ecf5;color:#17213a;display:flex;flex-direction:column;font-size:.95rem}
#xaudio header{flex:none;display:flex;align-items:center;gap:8px;padding:calc(6px + env(safe-area-inset-top)) 10px 4px;background:#0c4a6e;color:#fff}
#xaudio header svg{width:22px;height:22px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round}
#xaudio header b{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#xaudio header button{background:transparent;border-color:transparent;color:#fff;font-size:20px}
#xaudio button,#xaudio select,#xaudio input[type=text]{font:inherit;border:1px solid #cdd4e6;border-radius:6px;padding:7px 12px;background:#fff;color:#17213a;min-height:38px;box-shadow:none}
#xaudio button.on,#xaudio button.go{background:#0369a1;border-color:#0369a1;color:#fff}
#xaudio button.rec{background:#e5484d;border-color:#e5484d;color:#fff}
#xaudio button:disabled{opacity:.4}
#xaudio .xform{flex-wrap:wrap;align-content:flex-start;gap:6px 18px;padding:8px 12px;max-height:34vh;overflow-y:auto;white-space:normal}
#xaudio .xform [hidden]{display:none!important}
#xaudio .xform .row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;flex:1 1 100%}
#xaudio .xform small{flex:1 1 100%;color:#66728c}
#xaudio .xrpane select{align-self:center;margin:0 2px}
#xaudio .xswatch{width:30px;min-width:30px;height:30px;min-height:30px;padding:0;border-radius:50%;margin:0 2px;align-self:center}
#xaudio .xatransport{flex:none;display:flex;gap:4px;align-items:center;padding:4px 6px;background:#155e85;color:#fff;overflow-x:auto;scrollbar-width:none;white-space:nowrap}
#xaudio .xatransport button{flex:none;display:inline-flex;align-items:center;justify-content:center;min-width:38px;padding:0 7px;background:#125e8a;border-color:#2a7aa8;color:#fff}
#xaudio .xatransport button svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#xaudio .xatransport button.go{background:#2f9e63;border-color:#2f9e63}
#xaudio .xatransport button.on{background:#0369a1;border-color:#7dd3fc}
#xaudio .xatransport button.rec{background:#e5484d;border-color:#e5484d}
#xaudio .xatransport .xadot svg{fill:#ff6b70;stroke:#ff6b70}
#xaudio .xatransport .rec svg{fill:#fff;stroke:#fff}
#xaudio .xasep{flex:none;width:1px;align-self:stretch;background:#2a7aa8;margin:3px 3px}
#xaudio .xatime{flex:none;min-width:88px;padding:1px 8px;background:#06283d;border-radius:6px;text-align:center;font-variant-numeric:tabular-nums}
#xaudio .xatime b{display:block;font-size:1.05rem}
#xaudio .xatime small{display:block;color:#9cc3da;font-size:.68rem}
#xaudio .xatransport label{flex:none;display:flex;align-items:center;gap:4px;font-size:.8rem}
#xaudio .xamaster{flex:none;width:120px;display:flex;flex-direction:column;justify-content:center}
#xaudio .xamaster input{margin:0;height:24px}
#xaudio .xamaster .xameter+.xameter{margin-top:2px}
#xaudio .xameter{height:4px;background:#06283d;border-radius:2px;overflow:hidden}
#xaudio .xameter i{display:block;height:100%;width:0;background:linear-gradient(90deg,#2fb36f,#ffb020 80%,#e5484d)}
#xaudio [role=status]:not(:empty){flex:none;padding:5px 12px;background:#fff3d6}
#xaudio .xatimeline{flex:1;min-height:0;display:flex;flex-direction:column;background:#082f49;--panel:124px}
#xaudio .xaruler{flex:none;display:flex;background:#0b3d5c;border-bottom:1px solid #06283d}
#xaudio .xaruler button{flex:none;width:var(--panel);min-height:30px;padding:0;border:0;border-right:1px solid #06283d;border-radius:0;background:#0e4a6e;color:#fff;font-size:.85rem}
#xaudio .xaruler canvas{width:auto;height:30px;background:transparent;border-radius:0;touch-action:none;cursor:pointer}
#xaudio .xascroll{flex:none;padding:0 8px 0 var(--panel);background:#0b3d5c}
#xaudio .xascroll input{display:block;height:22px;margin:0}
#xaudio .xascroll[hidden],#xaudio .xascroll:has(input[hidden]){display:none}
#xaudio .xbody{flex:1;min-height:0;overflow:auto;padding-bottom:env(safe-area-inset-bottom);-webkit-overflow-scrolling:touch}
#xaudio .xatrack{display:flex;border-bottom:2px solid #06283d}
#xaudio .xapanel{flex:none;width:var(--panel);box-sizing:border-box;display:flex;gap:4px;padding:3px 3px 3px 6px;background:#0e4a6e;color:#fff;border-right:1px solid #06283d;overflow:hidden}
#xaudio .xatrack.on .xapanel{background:#136a9a;box-shadow:inset 3px 0 0 #ffb020}
#xaudio .xactl{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:space-between}
#xaudio .xapanel .row{display:flex;flex-wrap:nowrap;gap:3px;align-items:center;margin:0}
#xaudio .xapanel button{min-width:26px;min-height:26px;height:26px;padding:0 5px;font-size:.75rem;background:#1a76a8;border-color:transparent;color:#fff;border-radius:5px}
#xaudio .xapanel button.on{background:#ffb020;color:#082f49}
#xaudio .xapanel input[type=range]{height:18px;margin:0;min-width:0}
#xaudio .xapanel .xameters{display:flex;gap:1px;flex:none}#xaudio .xapanel .xameters .xameter{width:3px}
#xaudio .xapanel .xactl>.row:last-child button{min-width:22px;padding:0 3px}
#xaudio .xapanel .xach{display:flex;align-items:center;gap:4px}#xaudio .xapanel .xach input{flex:1;width:0}
#xaudio .xapanel .xach button{min-width:20px;width:20px;height:20px;min-height:20px;padding:0;font-weight:700}
#xaudio .xapanel .xach button.off{background:#b4232a;text-decoration:line-through}
#xaudio .xapanel .nm{font-size:.8rem}
#xaudio .xapanel .xameter{width:5px;height:auto;flex:none;display:flex;align-items:flex-end}
#xaudio .xapanel .xameter i{width:100%;height:0;background:linear-gradient(0deg,#2fb36f,#ffb020 80%,#e5484d)}
#xaudio .xalane{flex:1;min-width:0}
#xaudio canvas{width:100%;display:block;touch-action:pan-y;background:#0a3550;-webkit-user-select:none;user-select:none}
@media(min-width:700px){#xaudio .xatimeline{--panel:210px}#xaudio .xapanel button{font-size:.82rem}}
#xaudio .xaai select,#xaudio .xaai button{min-height:36px;padding:0 8px;font-size:.9rem}#xaudio .xaai button.on{background:#ffb020;border-color:#ffb020;color:#082f49}
#xaudio .xaai button[hidden]{display:none}#xaudio .xaai input[type=text]{min-height:36px;padding:0 8px;width:150px;max-width:100%}#xaudio .xapresets,#xaudio .xaparts{flex:1 1 100%}#xaudio .xapresets summary,#xaudio .xaparts summary{cursor:pointer;min-height:28px;color:#0369a1}#xaudio .xaparts>div{display:flex;flex-wrap:wrap;gap:2px 14px}#xaudio .xaparts label{display:flex;align-items:center;gap:6px;min-height:30px}
#xaudio .xform .xareport{color:#0b6b3a;font-weight:600}
#xaudio label.sl.off{opacity:.45}#xaudio .xareset select,#xaudio .xareset button{min-height:36px;padding:0 8px;font-size:.9rem}#xaudio .xareset{gap:6px}
#xaudio label.sl{flex:1 1 280px;display:grid;grid-template-columns:72px 1fr 52px;align-items:center;gap:8px;margin:2px 0;white-space:nowrap}
#xaudio input[type=range]{width:100%;accent-color:#0369a1}
#xaudio .nm{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#xaudio .xamodal{position:absolute;inset:0;z-index:5;background:#0c4a6e99;display:flex;align-items:center;justify-content:center;padding:10px}
#xaudio .xamodal>div{background:#fff;border-radius:12px;width:min(640px,100%);max-height:100%;overflow:auto;padding:10px 12px}
#xaudio .xamodal .top{display:flex;align-items:center;gap:8px}
#xaudio .xamodal .top b{flex:1}
#xaudio .xamodal .row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:8px 0}
#xaudio .xamodal canvas{height:240px;touch-action:none;background:#f3f5fa}
@media(max-height:500px){#xaudio .xform{max-height:40vh;padding:4px 10px;gap:4px 10px}#xaudio .xform .row{flex:0 1 auto}#xaudio .xform small{display:none}#xaudio .xform button,#xaudio .xform select,#xaudio .xform input[type=text]{min-height:32px;padding:4px 10px}#xaudio .xform input[type=text]{width:150px}#xaudio .xatransport{padding:2px 6px}#xaudio .xatransport button{min-height:32px}}
` }));
const RATES = [44100, 48000, 22050];
let S = null, ac = null, seq = 0, board = null; /* board = คลิปที่คัดลอกไว้ */
const context = () => ac || (ac = new (window.AudioContext || window.webkitAudioContext)());
const Offline = () => window.OfflineAudioContext || window.webkitOfflineAudioContext;
const copy = b => Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c).slice());
const clamp = (v, a, z) => Math.max(a, Math.min(z, v));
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
/* ---------- แทร็กและคลิป ----------
   คลิปชี้ไปที่ข้อมูลเสียงต้นฉบับ (data) และใช้เฉพาะช่วง a–z วางบนไทม์ไลน์ที่วินาที at
   การแยก ย้าย และย่อขอบจึงไม่แก้ข้อมูลเสียง ดึงขอบกลับได้เสมอ
   env คือจุดปรับความดังเฉพาะที่ [ตำแหน่งตัวอย่าง, ค่าความดัง] */
const newClip = (data, rate, at = 0) => ({ id: "c" + ++seq, data, rate, a: 0, z: data[0].length, at, env: [], envR: [], color: "", group: "", speed: 1, orig: null, dry: null, human: 0, ab: 1, rev: 0 });
const copyEnv = c => ({ env: c.env.map(x => x.slice()), envR: (c.envR || []).map(x => x.slice()) });
const again = (c, p = {}) => ({ ...c, ...copyEnv(c), id: "c" + ++seq, ...p });
const newTrack = (name, clips = [], p = {}) => ({ id: "t" + ++seq, name, clips, gain: 1, gl: 1, gr: 1, ml: false, mr: false, link: false, mute: false, solo: false, level: 0, color: "", fx: noFx(), ...p });
const noFx = () => ({ low: 0, mid: 0, high: 0, cut: false, echo: 0 });
const hasFx = f => !!f && !!(f.low || f.mid || f.high || f.cut || f.echo);
/* เอฟเฟกต์ต่อแทร็ก (ตัดเสียงหึ่ง EQ สะท้อน) คำนวณเองทีละช่วง ใช้ชุดเดียวกันตอนเล่นและตอนส่งออก */
function trackFx(rate) {
  const state = Array.from({ length: 8 }, () => [0, 0, 0, 0]), line = [new Float32Array(Math.round(rate * .28)), new Float32Array(Math.round(rate * .28))];
  let at = 0;
  const design = (type, hz, db, q = .707) => {
    const w = 2 * Math.PI * hz / rate, cos = Math.cos(w), sin = Math.sin(w), A = Math.pow(10, db / 40);
    let b0, b1, b2, a0, a1, a2;
    if (type === "cut") { const al = sin / (2 * q); b0 = (1 + cos) / 2; b1 = -(1 + cos); b2 = b0; a0 = 1 + al; a1 = -2 * cos; a2 = 1 - al }
    else if (type === "peak") { const al = sin / (2 * q); b0 = 1 + al * A; b1 = -2 * cos; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * cos; a2 = 1 - al / A }
    else {
      const s = type === "low" ? 1 : -1, root = 2 * Math.sqrt(A) * sin / Math.SQRT2;
      b0 = A * (A + 1 - s * (A - 1) * cos + root); b1 = 2 * s * A * (A - 1 - s * (A + 1) * cos); b2 = A * (A + 1 - s * (A - 1) * cos - root);
      a0 = A + 1 + s * (A - 1) * cos + root; a1 = -2 * s * (A - 1 + s * (A + 1) * cos); a2 = A + 1 + s * (A - 1) * cos - root;
    }
    return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
  };
  return (outs, n, f) => {
    const bands = [f.cut && design("cut", 100, 0), f.low && design("low", 200, f.low), f.mid && design("peak", 1000, f.mid, .8), f.high && design("high", 4000, f.high)];
    for (let c = 0; c < 2; c++) {
      const d = outs[c];
      bands.forEach((k, b) => {
        if (!k) return;
        const [b0, b1, b2, a1, a2] = k, z = state[c * 4 + b];
        let [x1, x2, y1, y2] = z;
        for (let i = 0; i < n; i++) { const x = d[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] = y }
        z[0] = x1; z[1] = x2; z[2] = y1; z[3] = y2;
      });
      if (f.echo) { const l = line[c]; for (let i = 0, k = at; i < n; i++, k = (k + 1) % l.length) { const echo = l[k]; l[k] = d[i] + echo * .35; d[i] += echo * f.echo * .7 } }
    }
    if (f.echo) at = (at + n) % line[0].length;
  };
}
const dur = c => (c.z - c.a) / c.rate;
const end = c => c.at + dur(c);
const trackEnd = t => t.clips.reduce((m, c) => Math.max(m, end(c)), 0);
const lengthOf = tracks => tracks.reduce((m, t) => Math.max(m, trackEnd(t)), 0);
const heard = tracks => { const solo = tracks.some(t => t.solo); return tracks.filter(t => solo ? t.solo : !t.mute) };
const rateOf = tracks => Math.max(0, ...tracks.flatMap(t => t.clips.map(c => c.rate))) || context().sampleRate;
function envAt(env, x) {
  if (!env.length) return 1;
  let j = 0; while (j < env.length && env[j][0] < x) j++;
  if (!j) return env[0][1];
  if (j === env.length) return env[j - 1][1];
  const [x0, v0] = env[j - 1], [x1, v1] = env[j];
  return v0 + (v1 - v0) * (x - x0) / (x1 - x0 || 1);
}
let listenDry = false;
const sound = c => listenDry && c.dry || c.data;
/* บวกเสียงของแทร็กลงบัฟเฟอร์ ตัวอย่างที่ i คือเวลา t0 + i*dt */
function mixTrack(track, t0, dt, outs, n, gain) {
  for (const clip of track.clips) {
    const i0 = Math.max(0, Math.ceil((clip.at - t0) / dt - 1e-6)), i1 = Math.min(n, Math.ceil((end(clip) - t0) / dt - 1e-6));
    if (i1 <= i0) continue;
    const inc = dt * clip.rate, first = clip.a + (t0 + i0 * dt - clip.at) * clip.rate;
    /* ฟังต้นฉบับ: ลดต้นฉบับลงให้ดังเท่าเสียงที่ปรับแล้ว ในกรณีที่ปรับให้ดังเท่าเดิมไม่ได้ */
    const match = listenDry && clip.dry ? clip.ab || 1 : 1;
    for (let c = 0; c < outs.length; c++) {
      const data = sound(clip), d = data[c] || data[0], out = outs[c], last = d.length - 1, env = (c ? clip.envR : clip.env) || [], level = gain * match * (outs.length < 2 ? 1 : c ? (track.mr ? 0 : track.gr ?? 1) : (track.ml ? 0 : track.gl ?? 1));
      let x = Math.max(0, first), j = 0;
      for (let i = i0; i < i1; i++, x += inc) {
        const k = x | 0; if (k > last) break;
        let v = d[k] + ((k < last ? d[k + 1] : d[k]) - d[k]) * (x - k);
        if (env.length) {
          while (j < env.length && env[j][0] < x) j++;
          v *= !j ? env[0][1] : j === env.length ? env[j - 1][1] : env[j - 1][1] + (env[j][1] - env[j - 1][1]) * (x - env[j - 1][0]) / (env[j][0] - env[j - 1][0] || 1);
        }
        out[i] += v * level;
      }
    }
  }
}
function mixdown(tracks, rate, seconds = lengthOf(tracks)) {
  const n = Math.max(1, Math.round(seconds * rate)), outs = [new Float32Array(n), new Float32Array(n)];
  for (const t of tracks) {
    if (!hasFx(t.fx)) { mixTrack(t, 0, 1 / rate, outs, n, t.gain); continue }
    const run = trackFx(rate), part = [new Float32Array(65536), new Float32Array(65536)];
    for (let at = 0; at < n; at += 65536) {
      const size = Math.min(65536, n - at);
      part[0].fill(0); part[1].fill(0);
      mixTrack(t, at / rate, 1 / rate, part, size, t.gain); run(part, size, t.fx);
      for (let c = 0; c < 2; c++) for (let i = 0; i < size; i++) outs[c][at + i] += part[c][i];
    }
  }
  return outs;
}
/* แยกคลิปที่คร่อมเวลา t ออกเป็นสองคลิป */
function splitAt(t, time) {
  t.clips = t.clips.flatMap(c => {
    const k = c.a + Math.round((time - c.at) * c.rate);
    if (k - c.a < 2 || c.z - k < 2) return [c];
    return [again(c, { z: k }), again(c, { a: k, at: time })];
  });
}
/* เอาช่วง from–to ออกจากแทร็ก คืนคลิปที่เอาออก (เวลานับจาก from) · ripple = ส่วนหลังเลื่อนมาชิด */
function cutRange(t, from, to, ripple) {
  splitAt(t, from); splitAt(t, to);
  const inside = c => c.at + dur(c) / 2 > from && c.at + dur(c) / 2 < to;
  const gone = t.clips.filter(inside).map(c => again(c, { at: c.at - from }));
  t.clips = t.clips.filter(c => !inside(c));
  if (ripple) for (const c of t.clips) if (c.at >= to - .001) c.at = Math.max(from, c.at - (to - from));
  return gone;
}
/* แยกคลิปตรงช่วงเงียบ เหลือเฉพาะส่วนที่มีเสียง โดยตำแหน่งเดิม */
function splitSilence(c, level = .012, gap = .3, keep = .08) {
  const win = Math.max(1, Math.round(c.rate * .02)), loud = [];
  for (let i = c.a; i < c.z; i += win) { let p = 0; for (const d of c.data) for (let j = i; j < Math.min(c.z, i + win); j += 2) p = Math.max(p, Math.abs(d[j])); loud.push(p >= level) }
  const runs = [];
  loud.forEach((on, i) => { if (!on) return; const last = runs[runs.length - 1]; if (last && (i - last[1]) * win < gap * c.rate) last[1] = i + 1; else runs.push([i, i + 1]) });
  const pad = Math.round(keep * c.rate);
  return runs.map(([i, j]) => { const a = Math.max(c.a, c.a + i * win - pad), z = Math.min(c.z, c.a + j * win + pad); return again(c, { a, z, at: c.at + (a - c.a) / c.rate }) });
}
/* ---------- เล่นสด ---------- */
/* สังเคราะห์เสียงทีละช่วงสั้น ๆ ด้วยวิธีเดียวกับ stretch แต่อ่านความเร็ว คีย์ ความดัง ปิด/ฟังเดี่ยว และคลิป
   จาก s ใหม่ทุกช่วง จึงปรับแล้วได้ยินทันทีโดยไม่ต้องหยุดเล่น ตำแหน่ง (วินาที) นับตามไทม์ไลน์ */
function engine(s, outRate, from) {
  const size = Math.round(outRate * .046) & ~1, hop = size >> 1, seek = .012, step = hop / outRate;
  const win = Float32Array.from({ length: size }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / size));
  const ready = [new Float32Array(hop), new Float32Array(hop)], lanes = new Map();
  const pair = () => [new Float32Array(hop), new Float32Array(hop)];
  const part = [new Float32Array(size), new Float32Array(size)], want = new Float32Array(Math.ceil(hop / 8));
  let used = hop, nom = from, prev = null, done = false;
  function grain() {
    listenDry = !!s.bypass;
    const live = heard(s.tracks), pitch = Math.pow(2, s.pitch / 12), speed = s.speed, dt = pitch / outRate;
    const stop = lengthOf(live.length ? live : s.tracks), loop = s.loop ? s.range || [0, stop] : null;
    if (loop && nom >= loop[1] - 1e-6) { nom = loop[0]; prev = null; lanes.forEach(l => l.tail.forEach(d => d.fill(0))) }
    let p = nom;
    if (prev !== null) {
      const next = prev + step * pitch;
      if (Math.abs(speed - pitch) < .001) p = nom = next;          /* ไม่ยืด/หดเวลา ต่อคลื่นตรง ๆ */
      else {
        /* หาตำแหน่งใกล้จุดที่ควรเป็น ซึ่งคลื่นต่อกับช่วงก่อนหน้าสนิทที่สุด (ใช้ตำแหน่งเดียวกันทุกแทร็ก) */
        const near = live.flatMap(t => t.clips.filter(c => c.at < nom + .3 && end(c) > nom - .1).map(c => [c, t.gain]));
        const mix = x => { let v = 0; for (const [c, g] of near) { const k = c.a + ((x - c.at) * c.rate | 0); if (k >= c.a && k < c.z) v += g * sound(c)[0][k] } return v };
        for (let k = 0; k < want.length; k++) want[k] = mix(next + k * 8 * dt);
        let best = -Infinity;
        for (let d = -seek; d <= seek; d += 4 / outRate) {
          if (nom + d < 0) continue;
          let dot = 0, energy = 1e-9;
          for (let k = 0; k < want.length; k++) { const v = mix(nom + d + k * 8 * dt); dot += v * want[k]; energy += v * v }
          const score = dot / Math.sqrt(energy);
          if (score > best) { best = score; p = nom + d }
        }
      }
    }
    const first = prev === null;
    ready[0].fill(0); ready[1].fill(0);
    for (const t of s.tracks) {
      if (!live.includes(t)) { t.level = 0; lanes.delete(t.id); continue }
      part[0].fill(0); part[1].fill(0);
      mixTrack(t, p, dt, part, size, t.gain);
      let lane = lanes.get(t.id);
      if (!lane) lanes.set(t.id, lane = { out: pair(), tail: pair(), fx: null });
      const peaks = [0, 0];
      for (let c = 0; c < 2; c++) {
        const src = part[c], out = lane.out[c], rest = lane.tail[c];
        for (let i = 0; i < hop; i++) out[i] = rest[i] + (first ? src[i] : src[i] * win[i]);
        for (let i = hop; i < size; i++) rest[i - hop] = src[i] * win[i];
      }
      if (hasFx(t.fx)) (lane.fx || (lane.fx = trackFx(outRate)))(lane.out, hop, t.fx);
      for (let c = 0; c < 2; c++) { const out = lane.out[c]; for (let i = 0; i < hop; i++) ready[c][i] += out[i]; for (let i = 0; i < hop; i += 4) peaks[c] = Math.max(peaks[c], Math.abs(out[i])) }
      t.peaks = peaks; t.level = Math.max(...peaks);
    }
    listenDry = false;
    prev = p; nom += step * speed; used = 0;
    if (!loop && p >= stop) done = true;
  }
  return {
    fill(left, right) {
      for (let i = 0; i < left.length; i++) {
        if (used >= hop) { if (!done) grain(); if (done) { left.fill(0, i); right.fill(0, i); return false } }
        left[i] = ready[0][used]; right[i] = ready[1][used]; used++;
      }
      return true;
    },
    seek(time) { nom = from = time; prev = null; done = false; used = hop; lanes.clear() },
    get at() { return prev === null ? from : prev + used / outRate * s.speed },
  };
}
/* ---------- เอฟเฟกต์สด: ตัดเสียงต่ำ EQ บีบไดนามิก สะท้อน ก้อง (ใช้ชุดเดียวกันตอนเล่นและตอนส่งออก) ---------- */
function chain(c, p) {
  const node = (make, set) => { const n = make(); set?.(n); return n };
  const gain = v => node(() => c.createGain(), n => n.gain.value = v);
  const filter = (type, hz) => node(() => c.createBiquadFilter(), n => { n.type = type; n.frequency.value = hz });
  const input = gain(1), cut = filter("highpass", 0), low = filter("lowshelf", 200), mid = filter("peaking", 1000), high = filter("highshelf", 4000);
  mid.Q.value = .8;
  const comp = c.createDynamicsCompressor(); comp.threshold.value = -24; comp.ratio.value = 4;
  const dry = gain(1), wet = gain(0), out = gain(1);
  input.connect(cut); cut.connect(low); low.connect(mid); mid.connect(high);
  high.connect(dry); dry.connect(out); high.connect(comp); comp.connect(wet); wet.connect(out); out.connect(c.destination);
  let echo = null, reverb = null;
  const api = {
    input, out,
    set(v) {
      cut.frequency.value = v.cut ? 100 : 0;
      out.gain.value = v.volume ?? 1;
      low.gain.value = v.eq[0]; mid.gain.value = v.eq[1]; high.gain.value = v.eq[2];
      dry.gain.value = v.comp ? 0 : 1; wet.gain.value = v.comp ? 1 : 0;
      if (v.echo && !echo) {
        const delay = c.createDelay(1), back = gain(.35), level = gain(0); delay.delayTime.value = .28;
        out.connect(delay); delay.connect(back); back.connect(delay); delay.connect(level); level.connect(c.destination); echo = { level, all: [delay, back, level] };
      }
      if (echo) echo.level.gain.value = v.echo * .7;
      if (v.reverb && !reverb) {
        const conv = c.createConvolver(), level = gain(0), n = Math.round(c.sampleRate * 1.8), ir = c.createBuffer(2, n, c.sampleRate);
        let seed = 7; const noise = () => (seed = seed * 48271 % 2147483647) / 1073741824 - 1;
        for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = noise() * Math.pow(1 - i / n, 3) }
        conv.buffer = ir; out.connect(conv); conv.connect(level); level.connect(c.destination); reverb = { level, all: [conv, level] };
      }
      if (reverb) reverb.level.gain.value = v.reverb * .8;
    },
    off() { for (const n of [input, cut, low, mid, high, comp, dry, wet, out, ...(echo?.all || []), ...(reverb?.all || [])]) n.disconnect() },
  };
  api.set(p);
  return api;
}
/* มิกซ์แทร็กที่เปิดอยู่ แล้วปรับความเร็ว ระดับเสียง และเอฟเฟกต์ */
async function render(rate) {
  const live = heard(S.tracks), base = rateOf(live), speed = S.speed, pitch = Math.pow(2, S.pitch / 12);
  const data = stretch(mixdown(live, base, Math.max(.05, lengthOf(live)) + (live.some(t => t.fx?.echo) ? 1.5 : 0)), pitch / speed, base);
  const tail = S.fx.reverb || S.fx.echo || live.some(t => t.fx?.echo) ? 1.8 : 0;
  const off = new (Offline())(2, Math.ceil((data[0].length / base / pitch + tail) * rate), rate);
  const fx = chain(off, S.fx), b = off.createBuffer(2, data[0].length, base); data.forEach((d, i) => b.getChannelData(i).set(d));
  const src = off.createBufferSource(); src.buffer = b; src.playbackRate.value = pitch; src.connect(fx.input); src.start();
  return copy(await off.startRendering());
}
async function resample(data, from, to) {
  const off = new (Offline())(2, Math.max(1, Math.ceil(data[0].length * to / from)), to);
  const b = off.createBuffer(2, data[0].length, from); [0, 1].forEach(c => b.getChannelData(c).set(data[c] || data[0]));
  const src = off.createBufferSource(); src.buffer = b; src.connect(off.destination); src.start();
  return copy(await off.startRendering());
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
  return new File([blob], name.replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 120) + "." + format, { type: blob.type, lastModified: Date.now() });
};
/* ---------- สเปกตรัม ---------- */
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) for (let k = 0, cr = 1, ci = 0; k < len / 2; k++) {
      const u = i + k, v = u + len / 2, xr = re[v] * cr - im[v] * ci, xi = re[v] * ci + im[v] * cr;
      re[v] = re[u] - xr; im[v] = im[u] - xi; re[u] += xr; im[u] += xi;
      const next = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = next;
    }
  }
}
/* ความดัง (dB) ของแต่ละความถี่ รอบตำแหน่งกลาง at ของข้อมูล d */
function magnitude(d, at, n) {
  const re = new Float64Array(n), im = new Float64Array(n), start = at - (n >> 1);
  for (let i = 0; i < n; i++) re[i] = (d[start + i] || 0) * (.5 - .5 * Math.cos(2 * Math.PI * i / n));
  fft(re, im);
  const out = new Float32Array(n >> 1);
  for (let i = 0; i < out.length; i++) out[i] = 10 * Math.log10((re[i] * re[i] + im[i] * im[i]) / (n * n / 16) + 1e-12);
  return out;
}
/* เฉลี่ยทั้งช่วง (สูงสุด 200 หน้าต่าง) */
function average(d, rate, n = 4096) {
  const count = Math.max(1, Math.min(200, Math.floor(d.length / (n / 2)))), sum = new Float64Array(n >> 1);
  for (let k = 0; k < count; k++) magnitude(d, Math.round((k + .5) * d.length / count), n).forEach((v, i) => sum[i] += Math.pow(10, v / 10));
  return { db: Float32Array.from(sum, v => 10 * Math.log10(v / count + 1e-12)), hz: rate / n };
}
const heat = v => { const x = clamp((v + 90) / 80, 0, 1); return [Math.round(255 * clamp(x * 2.2 - .4, 0, 1)), Math.round(255 * clamp(x * 2.2 - 1.2, 0, 1)), Math.round(255 * clamp(x < .45 ? x * 2 : 1.35 - x * 1.6, .12, 1))] };
/* ---------- หน้าจอ ---------- */
const HEAD = 24;
const laneH = () => Math.max(120, S.p.height);
/* สองแถว: บนคือข้างซ้าย ล่างคือข้างขวา · เส้นระดับ 100% อยู่ใกล้ขอบบนของแถว จึงไม่ทับคลื่น (ลากได้ 0–200%) */
const UNITY = .2;
const levelY = (g, ch, H) => { const h = (H - HEAD) / 2, top = HEAD + h * ch; return top + 3 + (h - 6) * (g <= 1 ? 1 - g * (1 - UNITY) : UNITY * (2 - g)) };
const levelAt = (y, ch, H) => { const h = (H - HEAD) / 2, f = clamp((y - HEAD - h * ch - 3) / (h - 6), 0, 1); return f >= UNITY ? (1 - f) / (1 - UNITY) : 2 - f / UNITY };
const laneOf = (y, H) => y < HEAD + (H - HEAD) / 2 ? 0 : 1;
const lineOf = (c, ch) => ch ? (c.envR || (c.envR = [])) : c.env;
const mirror = (t, c, ch) => { if (t.link) c[ch ? "env" : "envR"] = lineOf(c, ch).map(x => x.slice()) };
const COLORS = ["#e58a86", "#e8c662", "#62b79d", "#7ea6f2", "#d291cb", "#f2a976", "#93c870"], INK = "#0b2a3f";
const PRESETS = { "ทั่วไป": { spec: false, height: 112 }, "ดูละเอียด": { spec: true, height: 176 }, "มิกซ์": { spec: false, height: 96 } };
const VIEWKEY = "xstage-audio-view";
const prefs = () => { let p = {}; try { p = JSON.parse(localStorage.getItem(VIEWKEY)) || {} } catch (e) {} return { spec: false, height: 112, snap: true, ripple: true, mine: null, ...p } };
const keep = () => { try { localStorage.setItem(VIEWKEY, JSON.stringify(S.p)) } catch (e) {} };
const exact = s => Math.floor(s / 60) + ":" + (s % 60).toFixed(3).padStart(6, "0");
const clock = s => Math.floor(s / 60) + ":" + (s % 60).toFixed(1).padStart(4, "0");
const cur = () => S.tracks[S.sel];
/* ข้างที่ช่วงเลือกครอบอยู่: 0 = ซ้าย, 1 = ขวา, null = ทั้งสองข้าง (แทร็กที่ตั้ง "รวม" เป็นทั้งสองข้างเสมอ) */
const chan = () => S.range && S.rangeCh != null && cur() && !cur().link ? S.rangeCh : null;
const SIDE = ["ข้างซ้าย", "ข้างขวา"];
const total = () => Math.max(.05, lengthOf(S.tracks));
const view = () => S.view || { from: 0, span: total() };
const picked = () => S.tracks.flatMap(t => t.clips.filter(c => S.picked.has(c.id)));
function setView(from, span) {
  const all = total();
  span = clamp(span, 60 / 48000, Math.max(all * 3, 1));
  from = clamp(from, 0, Math.max(0, all * 3 - span));
  S.view = Math.abs(span - all) < 1e-6 && from < 1e-6 ? null : { from, span };
  paint();
}
const zoom = (factor, center) => { const v = view(), mid = center ?? (S.at ?? S.cursor), c = mid >= v.from && mid <= v.from + v.span ? mid : v.from + v.span / 2; const span = v.span * factor; setView(c - (c - v.from) * factor, span) };
function layer(t, W, H, v) {
  const key = [W, H, v.from, v.span, S.p.spec, t.color, ...t.clips.map(c => [c.id, c.at, c.a, c.z, c.color, c.rev].join())].join("|");
  if (t.cache?.key === key) return t.cache.cv;
  const cv = mk("canvas", { width: W, height: H }), x = cv.getContext("2d"), px = s => (s - v.from) / v.span * W, body = H - HEAD, spp = v.span / W;
  for (const c of t.clips) {
    const x0 = px(c.at), x1 = px(end(c)); if (x1 < 0 || x0 > W) continue;
    const color = c.color || t.color, left = Math.max(0, Math.floor(x0)), right = Math.min(W, Math.ceil(x1));
    x.fillStyle = color; x.fillRect(x0, 0, x1 - x0, H);
    x.fillStyle = "#ffffff30"; x.fillRect(x0, 0, x1 - x0, HEAD);
    const d = c.data[0], at = px0 => c.a + Math.round((v.from + px0 * spp - c.at) * c.rate);
    if (S.p.spec && spp * c.rate > .05) {
      const img = x.createImageData(Math.max(1, right - left), body);
      for (let i = 0; i < right - left; i++) {
        const k = at(left + i + .5); if (k < c.a || k >= c.z) continue;
        const m = magnitude(d, k, 512);
        for (let y = 0; y < body; y++) { const bin = Math.floor(Math.pow(1 - y / body, 1.6) * (m.length - 1)), o = (y * img.width + i) * 4, [r, g, b] = heat(m[bin]); img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = b; img.data[o + 3] = 255 }
      }
      x.putImageData(img, left, HEAD);
    } else if (spp * c.rate > 1) {
      const rows = [d, c.data[1] || d], h = body / 2;
      x.fillStyle = INK + "d0";
      rows.forEach((row, r) => {
        for (let i = left; i < right; i++) {
          const a = Math.max(c.a, at(i)), z = Math.min(c.z, at(i + 1)); if (a >= c.z) break;
          let p = 0; for (let j = a; j < Math.max(z, a + 1); j += Math.max(1, (z - a) >> 6)) p = Math.max(p, Math.abs(row[j]));
          p = Math.min(1, p);
          x.fillRect(i, HEAD + h * (r + .5) - p * h / 2, 1, Math.max(1, p * h));
        }
      });
    } else {
      /* ซูมถึงระดับตัวอย่าง: ลากวาดแก้คลื่นได้ */
      x.strokeStyle = x.fillStyle = INK;
      const step = 1 / (spp * c.rate);
      [d, c.data[1] || d].forEach((row, r) => {
        x.beginPath();
        for (let k = Math.max(c.a, at(0) - 1); k < Math.min(c.z, at(W) + 2); k++) {
          const sx = px(c.at + (k - c.a) / c.rate), sy = HEAD + body / 2 * (r + .5) - row[k] * body / 4;
          x.lineTo(sx, sy); if (step >= 4) x.fillRect(sx - 2, sy - 2, 4, 4);
        }
        x.stroke();
      });
    }
    x.strokeStyle = INK; x.lineWidth = 1; x.strokeRect(x0 + .5, .5, Math.max(1, x1 - x0 - 1), H - 1);
    x.fillStyle = INK + "99"; x.fillRect(x0 + 3, 6, 3, HEAD - 12); x.fillRect(x1 - 6, 6, 3, HEAD - 12);
    if (x1 - x0 > 50) { x.save(); x.beginPath(); x.rect(x0 + 9, 0, x1 - x0 - 18, HEAD); x.clip(); x.fillStyle = INK; x.font = "12px sans-serif"; x.textBaseline = "middle"; x.fillText((c.group ? "⛓ " : "") + (c.speed !== 1 ? Math.round(c.speed * 100) + "% " : "") + t.name, Math.max(x0, 0) + 10, HEAD / 2); x.restore() }
  }
  t.cache = { key, cv };
  return cv;
}
function paintTrack(t, i, v) {
  const cv = t.canvas; if (!cv || !cv.clientWidth) return;
  const W = cv.clientWidth, H = laneH();
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; cv.style.height = H + "px" }
  const x = cv.getContext("2d"), px = s => (s - v.from) / v.span * W, body = H - HEAD;
  x.clearRect(0, 0, W, H);
  const grid = gridStep(v.span, W);
  x.fillStyle = "#ffffff14"; for (let n = Math.ceil(v.from / grid); n * grid <= v.from + v.span; n++) x.fillRect(px(n * grid), 0, 1, H);
  x.drawImage(layer(t, W, H, v), 0, 0);
  if (i === S.sel && S.range) { const one = chan(); x.fillStyle = "#0369a166"; x.fillRect(px(S.range[0]), one === null ? HEAD : HEAD + body / 2 * one, px(S.range[1]) - px(S.range[0]), one === null ? body : body / 2) }
  for (const c of t.clips) {
    const x0 = px(c.at), x1 = px(end(c)); if (x1 < 0 || x0 > W) continue;
    if (S.picked.has(c.id)) { x.strokeStyle = "#fff"; x.lineWidth = 3; x.strokeRect(x0 + 1.5, 1.5, Math.max(1, x1 - x0 - 3), H - 3) }
    const left = Math.max(x0, 0), at = k => px(c.at + (k - c.a) / c.rate);
    x.fillStyle = INK + "66"; x.fillRect(left, HEAD + body / 2, Math.min(x1, W) - left, 1);
    for (const ch of [0, 1]) {
      const env = lineOf(c, ch), y = g => levelY(g, ch, H);
      if (ch ? t.mr : t.ml) { x.fillStyle = "#0b1b2b99"; x.fillRect(left, HEAD + body / 2 * ch, Math.min(x1, W) - left, body / 2) }
      /* เส้นระดับเสียง แสดงเสมอ มีขอบเข้มให้เห็นชัดบนคลื่นทุกสี */
      x.beginPath(); x.moveTo(x0, y(envAt(env, c.a)));
      for (const [k, g] of env) if (k > c.a && k < c.z) x.lineTo(at(k), y(g));
      x.lineTo(x1, y(envAt(env, c.z)));
      x.strokeStyle = "#06283d"; x.lineWidth = 4; x.stroke(); x.strokeStyle = "#ffe14d"; x.lineWidth = 2; x.stroke();
      x.font = "bold 11px sans-serif"; x.textBaseline = "middle"; x.fillStyle = "#06283d"; x.fillRect(left + 3, HEAD + body / 2 * (ch + 1) - 17, 14, 14);
      x.fillStyle = "#fff"; x.fillText(ch ? "R" : "L", left + 6, HEAD + body / 2 * (ch + 1) - 10);
      if (S.envelope) for (const [k, g] of env) if (k >= c.a && k <= c.z) {
        x.beginPath(); x.arc(at(k), y(g), 6, 0, 7); x.fillStyle = "#ffe14d"; x.fill(); x.lineWidth = 2; x.strokeStyle = "#06283d"; x.stroke();
        const text = Math.round(g * 100) + "%", tx = Math.min(W - 34, at(k) + 9), ty = y(g) + 10;
        x.fillStyle = "#06283d"; x.fillRect(tx - 2, ty - 7, x.measureText(text).width + 4, 14); x.fillStyle = "#fff"; x.fillText(text, tx, ty);
      }
    }
  }
  if (S.guide !== null) { x.fillStyle = "#ffb020"; x.fillRect(px(S.guide) - 1, 0, 2, H) }
  x.fillStyle = "#ffffff99"; if (i === S.sel) x.fillRect(px(S.cursor), 0, 1, H);
  if (S.at !== null) { x.fillStyle = "#fff"; x.fillRect(px(S.at), 0, 2, H) }
}
const gridStep = (span, W) => [.001, .002, .005, .01, .02, .05, .1, .2, .5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600].find(s => s / span * W >= 56) || 1200;
function paintRuler(v) {
  /* กว้างเท่าเลนแทร็กพอดี แม้รายการมีแถบเลื่อน */
  const cv = S.ruler, lane = S.tracks[0]?.canvas, W = lane?.clientWidth || cv.clientWidth, H = 30; if (!W) return;
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; cv.style.width = W + "px" }
  const x = cv.getContext("2d"), px = s => (s - v.from) / v.span * W;
  x.clearRect(0, 0, W, H);
  const step = gridStep(v.span, W);
  const digits = step < .01 ? 3 : step < .1 ? 2 : step < 1 ? 1 : 0;
  x.font = "10px sans-serif"; x.textAlign = "center";
  if (S.range) { x.fillStyle = "#0369a199"; x.fillRect(px(S.range[0]), 0, px(S.range[1]) - px(S.range[0]), H) }
  for (let n = Math.ceil(v.from / step); n * step <= v.from + v.span; n++) {
    const s = n * step; x.fillStyle = "#5f93b3"; x.fillRect(px(s), 18, 1, 12);
    x.fillStyle = "#e0f2fe"; x.fillText(Math.floor(s / 60) + ":" + (s % 60).toFixed(digits).padStart(digits ? digits + 3 : 2, "0"), clamp(px(s), 14, W - 14), 13);
  }
  const head = px(S.at ?? S.cursor);
  x.fillStyle = "#fff"; x.beginPath(); x.moveTo(head - 7, 17); x.lineTo(head + 7, 17); x.lineTo(head, 30); x.fill();
}
function paint() {
  if (!S) return;
  const v = view();
  paintRuler(v);
  S.tracks.forEach((t, i) => paintTrack(t, i, v));
  const all = total(), zoomed = v.span < all - 1e-6;
  S.scroll.hidden = !zoomed;
  if (zoomed && document.activeElement !== S.scroll) S.scroll.value = Math.round(v.from / (all - v.span) * 1000);
  S.clock.textContent = exact(S.at ?? S.cursor);
  S.time.textContent = S.range ? "เลือก " + clock(S.range[0]) + " – " + clock(S.range[1]) : "ยาว " + clock(all);
}
function meters() {
  S.tracks.forEach(t => [t.meter, t.meterR].forEach((m, c) => { if (m) m.style.height = Math.min(100, (S.node && t.peaks ? t.peaks[c] : 0) * 100) + "%" }));
  [S.master, S.masterR].forEach((m, c) => {
    let peak = 0;
    if (S.node && S.analysers) { S.analysers[c].getFloatTimeDomainData(S.wave); for (const v of S.wave) peak = Math.max(peak, Math.abs(v)) }
    m.style.width = Math.min(100, peak * 100) + "%";
  });
}
/* ---------- การจับบนคลื่น ---------- */
function wire(cv, t) {
  const fingers = new Map();
  let drag = null, pinch = null, lastTap = { time: 0 };
  const pos = e => { const r = cv.getBoundingClientRect(), v = view(); return { x: e.clientX - r.left, y: e.clientY - r.top, W: r.width, H: r.height, time: Math.max(0, v.from + (e.clientX - r.left) / r.width * v.span), v } };
  const choose = () => { const i = S.tracks.indexOf(t); if (S.sel !== i) { S.sel = i; S.range = null; [...S.list.children].forEach((n, k) => n.classList.toggle("on", k === i)); S.syncSliders() } };
  cv.onpointerdown = e => {
    fingers.set(e.pointerId, e.clientX);
    cv.setPointerCapture(e.pointerId);
    if (fingers.size === 2) {
      if (drag?.restore) drag.restore();
      drag = null; const [a, b] = [...fingers.values()], r = cv.getBoundingClientRect(), v = view();
      pinch = { gap: Math.abs(a - b) || 1, span: v.span, time: v.from + ((a + b) / 2 - r.left) / r.width * v.span, rect: r };
      return;
    }
    const p = pos(e), spp = p.v.span / p.W, px = s => (s - p.v.from) / spp;
    choose(); S.guide = null;
    const clip = [...t.clips].reverse().find(c => p.x >= px(c.at) - 6 && p.x <= px(end(c)) + 6);
    if (S.keyS) { if (clip) change(() => splitAt(t, p.time)); return }
    if (clip && p.y <= HEAD) {
      const grip = Math.min(18, (px(end(clip)) - px(clip.at)) / 4);
      const side = p.x - px(clip.at) < grip ? "a" : px(end(clip)) - p.x < grip ? "z" : "";
      if (side) { S.picked = new Set(kin(clip)); drag = { kind: "trim", side, clip, a: clip.a, z: clip.z, at: clip.at, time: p.time, x: p.x, view: p.v } }
      else {
        const multi = S.multi || e.shiftKey || e.ctrlKey || e.metaKey, was = S.picked.has(clip.id);
        if (multi) { for (const id of kin(clip)) was ? S.picked.delete(id) : S.picked.add(id) }
        else if (!was) S.picked = new Set(kin(clip));
        const moving = picked().map(c => ({ c, at: c.at, track: S.tracks.findIndex(tr => tr.clips.includes(c)) }));
        drag = S.picked.has(clip.id) ? { kind: "move", clip, moving, time: p.time, x: p.x, view: p.v, moved: false } : null;
      }
      cv.style.touchAction = "none";
      if (drag) { drag.before = snapshot(); const d = drag; drag.restore = () => { d.moving?.forEach(m => m.c.at = m.at); if (d.kind === "trim") Object.assign(d.clip, { a: d.a, z: d.z, at: d.at }) } }
      paint(); return;
    }
    if (clip && S.envelope) {
      const ch = laneOf(p.y, p.H), line = lineOf(clip, ch), k = Math.round(clip.a + (p.time - clip.at) * clip.rate);
      const hit = line.find(([q, g]) => Math.hypot(px(clip.at + (q - clip.a) / clip.rate) - p.x, levelY(g, ch, p.H) - p.y) < 16);
      const before = snapshot();
      if (hit && Date.now() - lastTap.time < 350 && lastTap.point === hit) { push(before); line.splice(line.indexOf(hit), 1); mirror(t, clip, ch); paint(); return }
      const point = hit || [clamp(k, clip.a, clip.z), levelAt(p.y, ch, p.H)];
      if (!hit) { line.push(point); line.sort((m, n) => m[0] - n[0]); mirror(t, clip, ch) }
      lastTap = { time: Date.now(), point };
      drag = { kind: "env", clip, point, ch, before, changed: !hit, restore: () => {} };
      paint(); return;
    }
    if (clip && spp * clip.rate <= .34 && !S.p.spec) {
      const before = snapshot();
      clip.data = clip.data.map(d => d.slice()); clip.dry = null;
      drag = { kind: "draw", clip, before, last: null, ch: laneOf(p.y, p.H), restore: () => {} };
      sketch(p); return;
    }
    drag = { kind: "select", time: p.time, x: p.x, y: e.clientY, moved: false, ch: p.y > HEAD ? laneOf(p.y, p.H) : null };
  };
  function sketch(p) {
    const c = drag.clip, half = (p.H - HEAD) / 2, v = clamp((HEAD + half * (drag.ch + .5) - p.y) / (half / 2), -1, 1), k = Math.round(c.a + (p.time - c.at) * c.rate);
    if (k < c.a || k >= c.z) return;
    const [k0, v0] = drag.last || [k, v], n = Math.abs(k - k0);
    for (let i = 0; i <= n; i++) { const q = k0 + Math.sign(k - k0) * i, value = n ? v0 + (v - v0) * i / n : v; for (const d of c.data.length < 2 || t.link ? c.data : [c.data[drag.ch]]) d[q] = value }
    drag.last = [k, v]; c.rev++; paint();
  }
  cv.onpointermove = e => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, e.clientX);
    if (pinch) {
      if (fingers.size < 2) return;
      const [a, b] = [...fingers.values()], r = pinch.rect, span = pinch.span * pinch.gap / (Math.abs(a - b) || 1);
      setView(pinch.time - ((a + b) / 2 - r.left) / r.width * span, span); return;
    }
    if (!drag) return;
    const p = pos(e), v = drag.view || p.v;
    if (drag.kind === "select") {
      if (!drag.moved && Math.abs(p.x - drag.x) < 5) return;
      drag.moved = true; S.range = [Math.min(drag.time, p.time), Math.max(drag.time, p.time)];
      /* ลากในแถบเดียวเลือกข้างนั้น ลากข้ามทั้งสองแถบเลือกทั้งคู่ */
      if (drag.ch !== null && (p.y < HEAD || laneOf(p.y, p.H) !== drag.ch)) drag.ch = null;
      S.rangeCh = drag.ch; paint(); return;
    }
    if (drag.kind === "draw") return sketch(p);
    if (drag.kind === "env") {
      const c = drag.clip, line = lineOf(c, drag.ch), i = line.indexOf(drag.point);
      if (i < 0) return;
      const lo = i ? line[i - 1][0] + 1 : 0, hi = i < line.length - 1 ? line[i + 1][0] - 1 : c.data[0].length;
      drag.point[0] = clamp(Math.round(c.a + (p.time - c.at) * c.rate), lo, hi); drag.point[1] = levelAt(p.y, drag.ch, p.H);
      drag.out = p.y < -30 || p.y > p.H + 30; drag.changed = true; mirror(t, c, drag.ch); paint(); return;
    }
    const delta = (p.x - drag.x) / p.W * v.span, snapping = 9 / p.W * v.span;
    if (drag.kind === "trim") {
      const c = drag.clip, min = Math.max(2, Math.round(c.rate * .01));
      S.view = v;
      if (drag.side === "a") {
        const a = clamp(drag.a + Math.round(delta * c.rate), Math.max(0, drag.a - Math.round(drag.at * c.rate)), drag.z - min);
        c.a = a; c.at = drag.at + (a - drag.a) / c.rate;
      } else c.z = clamp(drag.z + Math.round(delta * c.rate), drag.a + min, c.data[0].length);
      drag.changed = true; paint(); return;
    }
    if (!drag.moved && Math.abs(p.x - drag.x) < 6 && Math.abs(e.clientY - (drag.startY ??= e.clientY)) < 12) return;
    drag.moved = true; S.view = v;
    let shift = Math.max(delta, -Math.min(...drag.moving.map(m => m.at)));
    S.guide = null;
    if (S.p.snap) {
      const ids = new Set(drag.moving.map(m => m.c.id)), lead = drag.moving.find(m => m.c === drag.clip);
      const edges = [0, S.cursor, ...S.tracks.flatMap(tr => tr.clips.filter(c => !ids.has(c.id)).flatMap(c => [c.at, end(c)]))];
      let best = snapping;
      for (const edge of edges) for (const own of [lead.at, lead.at + dur(lead.c)]) if (Math.abs(own + shift - edge) < best) { best = Math.abs(own + shift - edge); shift = edge - own; S.guide = edge }
    }
    for (const m of drag.moving) m.c.at = Math.max(0, m.at + shift);
    /* ลากขึ้นลงข้ามแทร็ก */
    const over = [...S.list.children].findIndex(n => { const r = n.getBoundingClientRect(); return e.clientY >= r.top && e.clientY <= r.bottom });
    const lead = drag.moving.find(m => m.c === drag.clip), from = S.tracks.findIndex(tr => tr.clips.includes(drag.clip));
    if (over >= 0 && over !== from) {
      const step = over - from;
      if (drag.moving.every(m => { const i = S.tracks.findIndex(tr => tr.clips.includes(m.c)) + step; return i >= 0 && i < S.tracks.length })) {
        for (const m of drag.moving) { const i = S.tracks.findIndex(tr => tr.clips.includes(m.c)); S.tracks[i].clips = S.tracks[i].clips.filter(c => c !== m.c); S.tracks[i + step].clips.push(m.c) }
        S.sel = S.tracks.findIndex(tr => tr.clips.includes(lead.c)); [...S.list.children].forEach((n, k) => n.classList.toggle("on", k === S.sel)); S.syncSliders(); drag.crossed = true;
      }
    }
    paint();
  };
  cv.onpointerup = cv.onpointercancel = e => {
    fingers.delete(e.pointerId);
    if (pinch) { if (!fingers.size) pinch = null; return }
    const d = drag; drag = null;
    if (!d) return;
    if (d.kind === "select") {
      /* ปัดขึ้นลง = เลื่อนรายการ ไม่ใช่การแตะ */
      if (e.type === "pointercancel") return;
      if (!d.moved) { S.range = null; S.cursor = d.time; if (!e.shiftKey && !S.multi) S.picked.clear(); if (S.run) S.run.seek(d.time) }
      else { S.cursor = S.range[0]; const one = chan(); if (one !== null) S.status.textContent = window.T("เลือกเฉพาะ" + SIDE[one]) }
    } else {
      if (d.kind === "env" && d.out) { const line = lineOf(d.clip, d.ch); line.splice(line.indexOf(d.point), 1); mirror(t, d.clip, d.ch) }
      if (d.kind === "draw" || d.changed || d.moved) push(d.before);
      if (d.kind === "move" || d.kind === "trim") { S.guide = null; if (S.view && S.view.from < 1e-6 && Math.abs(S.view.span - total()) < .05) S.view = null }
    }
    cv.style.touchAction = S.envelope ? "none" : "";
    paint();
  };
}
const kin = c => c.group ? S.tracks.flatMap(t => t.clips).filter(x => x.group === c.group).map(x => x.id) : [c.id];
function drawTracks() {
  if (S.sel >= S.tracks.length) S.sel = Math.max(0, S.tracks.length - 1);
  S.list.replaceChildren(...S.tracks.map((t, i) => {
    if (!t.color) t.color = COLORS[S.tracks.reduce((n, x) => n + (x.color ? 1 : 0), 0) % COLORS.length];
    const cv = t.canvas = mk("canvas"); cv.style.height = laneH() + "px"; t.cache = null; if (S.envelope) cv.style.touchAction = "none";
    const flag = (text, key, label) => { const b = btn(text, () => { t[key] = !t[key]; drawTracks() }, { title: label, ariaLabel: label }); b.classList.toggle("on", !!t[key]); return b };
    const side = (key, mute, text, label) => {
      const other = key === "gl" ? "gr" : "gl";
      const range = mk("input", { type: "range", min: 0, max: 1.5, step: .05, value: t[key], className: key, title: label + " " + Math.round(t[key] * 100) + "%", ariaLabel: label });
      const set = v => { t[key] = v; range.value = v; range.title = label + " " + Math.round(v * 100) + "%" };
      range.oninput = () => { set(+range.value); if (t.link) { t[other] = t[key]; range.closest(".xactl").querySelector("input." + other).value = t[key] } };
      range.ondblclick = () => { range.value = 1; range.oninput() };
      const off = btn(text, () => { t[mute] = !t[mute]; if (t.link) t[mute === "ml" ? "mr" : "ml"] = t[mute]; drawTracks() }, { title: "ปิดเสียง" + label, ariaLabel: "ปิดเสียง" + label });
      off.classList.toggle("off", t[mute]); off.setAttribute("aria-pressed", String(t[mute]));
      return mk("div", { className: "row xach" }, off, range);
    };
    const link = btn(t.link ? "รวม" : "แยก", () => setLink(t, !t.link), { title: "ปรับซ้ายขวารวมกันหรือแยกกัน", ariaLabel: "ปรับซ้ายขวารวมกันหรือแยกกัน" });
    link.classList.toggle("on", !t.link); link.setAttribute("aria-pressed", String(!t.link));
    const name = mk("span", { className: "nm", textContent: t.name, title: t.name }); name.setAttribute("data-noi18n", "");
    const effects = btn("FX", () => trackEffects(t), { title: "เอฟเฟกต์ของแทร็ก", ariaLabel: "เอฟเฟกต์ของแทร็ก" }); effects.classList.toggle("on", hasFx(t.fx));
    t.meter = mk("i"); t.meterR = mk("i");
    const panel = mk("div", { className: "xapanel" },
      mk("div", { className: "xactl" },
        mk("div", { className: "row" }, name, S.tracks.length > 1 ? btn("✕", () => change(() => { S.tracks.splice(S.tracks.indexOf(t), 1); S.sel = 0; S.range = null }), { ariaLabel: "เอาแทร็กออก" }) : null),
        side("gl", "ml", "L", "ข้างซ้าย"), side("gr", "mr", "R", "ข้างขวา"),
        mk("div", { className: "row" }, flag("M", "mute", "ปิดเสียงแทร็ก"), flag("S", "solo", "ฟังเฉพาะแทร็กนี้"), effects, link)),
      mk("div", { className: "xameters" }, mk("div", { className: "xameter" }, t.meter), mk("div", { className: "xameter" }, t.meterR)));
    panel.style.height = laneH() + "px";
    panel.onpointerdown = () => { if (S.sel !== S.tracks.indexOf(t)) { S.sel = S.tracks.indexOf(t); S.range = null; [...S.list.children].forEach((n, k) => n.classList.toggle("on", k === S.sel)); paint(); S.syncSliders() } };
    const box = mk("div", { className: "xatrack" + (i === S.sel ? " on" : "") }, panel, mk("div", { className: "xalane" }, cv));
    wire(cv, t);
    return box;
  }));
  paint();
  S.syncSliders?.();
}
/* ---------- ปรับคุณภาพเสียงเพลง AI (enhance.js ทำงานใน worker ถ้าใช้ไม่ได้ทำในหน้านี้) ---------- */
let fxWorker = null, fxSeq = 0;
const fxWait = new Map();
const fxHere = (type, data, rate, parts) => type === "analyze" ? XEnhance.analyze(data, rate) : type === "measure" ? XEnhance.measure(data, rate) : XEnhance.render(data, rate, parts);
/* หยุดงานปรับเสียงที่ค้างอยู่ทันที ครั้งต่อไปสร้าง worker ใหม่ */
function stopFx() {
  if (fxWorker) { fxWorker.terminate(); fxWorker = null }
  for (const job of fxWait.values()) job.fail(new Error("ยกเลิกแล้ว"));
  fxWait.clear();
}
/* งานยาวที่กดยกเลิกได้ run(job) คืน false เพื่อคงข้อความสถานะไว้ */
function cancellable(text, run) {
  return busy(text, async () => {
    const s = S, job = s.aiJob = { stopped: false };
    s.aiStop.hidden = false;
    try { return await run(job) } catch (error) {
      if (!job.stopped) throw error;
      s.status.textContent = "ยกเลิกแล้ว ไม่มีอะไรเปลี่ยน"; return false;
    } finally { if (s.aiJob === job) { s.aiJob = null; s.aiStop.hidden = true } }
  });
}
function stopAi() { if (!S?.aiJob) return; S.aiJob.stopped = true; stopFx() }
function enhanceJob(type, data, rate, parts) {
  if (fxWorker === null) try {
    fxWorker = new Worker(document.querySelector('script[src^="enhance.js"]').src);
    fxWorker.onmessage = e => { const job = fxWait.get(e.data.id); if (!job) return; fxWait.delete(e.data.id); e.data.error ? job.fail(new Error(e.data.error)) : job.ok(e.data.result) };
    fxWorker.onerror = e => { e.preventDefault(); fxWorker = false; for (const job of fxWait.values()) job.here(); fxWait.clear() };
  } catch (e) { fxWorker = false }
  if (!fxWorker) return new Promise(ok => setTimeout(() => ok(fxHere(type, data, rate, parts)), 0));
  return new Promise((ok, fail) => {
    const id = ++fxSeq;
    fxWait.set(id, { ok, fail, here: () => { try { ok(fxHere(type, data, rate, parts)) } catch (error) { fail(error) } } });
    fxWorker.postMessage({ id, type, data, rate, parts });
  });
}
const enhanceTargets = () => !S.tracks.length ? [] : S.aiScope.value === "one" ? [cur()] : heard(S.tracks);
const roleOf = t => !t.part ? "full" : [STEM_NAMES.vocals, window.T(STEM_NAMES.vocals), "Vocals"].includes(t.part) ? "vocal" : "music";
function askSplit() {
  return new Promise(ok => {
    const done = v => { win.shut(); ok(v) };
    const win = modal("แยกเสียงร้องกับดนตรีก่อนปรับไหม", mk("p", { textContent: "แยกก่อนจะปรับเสียงร้องกับดนตรีได้ละเอียดกว่า แต่ใช้เวลาหลายนาที" }),
      mk("div", { className: "row" }, btn("แยกก่อน", () => done(true), { className: "go" }), btn("ปรับทั้งเพลงเลย", () => done(false))));
    win.box.querySelector('[aria-label="ปิดหน้าต่าง"]').addEventListener("click", () => ok(null));
  });
}
const decibel = v => isFinite(v) && v > -100 ? (v < 0 ? "−" : "") + Math.abs(v).toFixed(1) : "—";
const meterText = m => window.T("ความดังเฉลี่ย") + " " + decibel(m.from) + " → " + decibel(m.to) + " LUFS · " + window.T("ยอดสูงสุด") + " " + decibel(m.peakFrom) + " → " + decibel(m.peakTo) + " dBTP";
const chosenFor = (report, preset, allowed, found) => {
  const chosen = {};
  if (preset) for (const k of allowed) chosen[k] = preset[k] || .6;
  else { const plan = XEnhance.plan(report); plan.found.forEach(x => found?.add(x)); for (const k in plan.parts) if (allowed.includes(k)) chosen[k] = plan.parts[k] }
  return chosen;
};
/* วางผลของช่วง [a, z) ลงในเสียงเต็ม ต่อรอยนุ่ม 10 ms */
function paste(out, piece, from, a, z, rate) {
  const fade = Math.min(Math.round(rate * .01), (z - a) >> 1);
  out.forEach((d, ch) => {
    const src = piece[ch];
    for (let i = a; i < z; i++) { const edge = Math.min(i - a, z - 1 - i), mix = edge < fade ? edge / fade : 1; d[i] += (src[i - from] - d[i]) * mix }
  });
}
async function enhanceSound() {
  const s = S;
  if (s.busy || !s.tracks.length) return;
  const mode = s.fxMode.value, strength = +s.fxStrength.value, allowed = s.fxChecks();
  if (mode === "original") return ops.unnatural();
  if (!enhanceTargets().some(t => t.part)) {
    const split = await askSplit();
    if (split === null || S !== s) return;
    if (split) {
      const had = s.tracks.length;
      await separate(true);
      if (S !== s || s.tracks.length === had) return;
      s.aiScope.value = "all";
    }
  }
  const list = enhanceTargets();
  if (!list.some(t => t.clips.length)) return say("ไม่มีคลิปในแทร็กนี้");
  stopPlay();
  await cancellable(mode === "auto" ? "กำลังวิเคราะห์และปรับเสียง…" : "กำลังปรับเสียง…", async job => {
    const preset = XEnhance.MODES.find(m => m[0] === mode)[2], found = new Set(), used = new Set(), sources = new Map();
    const alive = () => { if (job.stopped || S !== s) throw new Error("ยกเลิกแล้ว") };
    let analysed = 0;
    for (const t of list) {
      if (!t.clips.length) continue;
      const role = roleOf(t), seen = new Map();
      /* โหมดอัตโนมัติ วิเคราะห์ทีละคลิป คลิปสั้นกว่า 2 วินาทีใช้ผลของคลิปที่ยาวที่สุด */
      const look = async c => {
        const dry = c.dry || c.data, key = c.a + ":" + c.z;
        let by = seen.get(dry); if (!by) seen.set(dry, by = new Map());
        if (!by.has(key)) { by.set(key, chosenFor(preset ? null : await enhanceJob("analyze", dry.map(d => d.slice(c.a, c.z)), c.rate), preset, allowed, found)); alive(); if (!preset) analysed++ }
        return by.get(key);
      };
      const longest = t.clips.reduce((a, b) => dur(b) > dur(a) ? b : a), main = await look(longest);
      for (const c of t.clips) {
        const chosen = preset || dur(c) < 2 ? main : await look(c), parts = XEnhance.fit(chosen, role, strength), dry = c.dry || c.data;
        Object.keys(parts).forEach(k => used.add(k));
        let items = sources.get(dry); if (!items) sources.set(dry, items = []);
        items.push({ c, parts, key: JSON.stringify(parts) });
      }
    }
    const patches = [];
    let meter = null, meterLength = 0, done = 0;
    for (const [dry, items] of sources) {
      s.status.textContent = window.T("กำลังปรับเสียง…") + " " + ++done + "/" + sources.size;
      const base = items.reduce((a, b) => dur(b.c) > dur(a.c) ? b : a), rate = base.c.rate;
      let out = dry;
      if (Object.keys(base.parts).length) { out = await enhanceJob("render", dry, rate, base.parts); alive(); base.ab = out.ab; if (out.meter && dur(base.c) > meterLength) { meter = out.meter; meterLength = dur(base.c) } }
      /* คลิปจากไฟล์เดียวกันที่ต้องปรับต่างออกไป ปรับเฉพาะช่วงของคลิปนั้น */
      const pieces = new Map();
      for (const item of items) {
        const { a, z } = item.c;
        item.ab = base.ab || 1; item.on = base.parts;
        if (item.key === base.key || (a < base.c.z && z > base.c.a)) continue;
        const where = a + ":" + z;
        if (!pieces.has(where)) {
          const pad = Math.round(rate * .2), from = Math.max(0, a - pad), to = Math.min(dry[0].length, z + pad), seg = dry.map(d => d.slice(from, to));
          const res = Object.keys(item.parts).length ? await enhanceJob("render", seg, rate, item.parts) : seg;
          alive();
          if (out === dry) out = dry.map(d => d.slice());
          paste(out, res, from, a, z, rate);
          pieces.set(where, { ab: res.ab || 1, parts: item.parts });
        }
        item.ab = pieces.get(where).ab; item.on = pieces.get(where).parts;
      }
      for (const { c, ab, on } of items) {
        if (out !== dry && Object.keys(on).length) patches.push([c, { dry, data: out, human: on, ab }]);
        else if (c.dry) patches.push([c, { data: dry, dry: null, human: 0, ab: 1 }]);
      }
    }
    alive();
    const before = snapshot();
    for (const [c, p] of patches) Object.assign(c, p, { rev: c.rev + 1 });
    push(before); s.setBypass(false); drawTracks();
    const names = XEnhance.PARTS.filter(x => used.has(x[0])).map(x => window.T(x[1]));
    s.report.hidden = false;
    s.report.replaceChildren(...[
      (found.size ? window.T("พบ: ").trim() + " " + [...found].map(x => window.T(x)).join(" · ") + " — " : "") + (names.length ? window.T("ปรับแล้ว: ").trim() + " " + names.join(" · ") : window.T("ไม่พบปัญหาที่ต้องปรับ")),
      analysed > 1 ? window.T("วิเคราะห์แยกคลิป") + " " + analysed : "",
      meter ? meterText(meter) : ""].filter(Boolean).map(x => mk("div", { textContent: x })));
    s.status.textContent = names.length ? "ปรับแล้ว กดเล่น แล้วกด ฟังต้นฉบับ เพื่อเทียบ" : "ไม่พบปัญหาที่ต้องปรับ";
    return false;
  });
}
/* วัดความดังของไฟล์ที่จะได้จริง (รวมเอฟเฟกต์ทั้งหมด) */
async function measureSound() {
  const s = S;
  if (s.busy || !s.tracks.length) return;
  await cancellable("กำลังวัดความดัง…", async job => {
    const rate = +s.rate.value, data = await render(rate);
    if (job.stopped || S !== s) return false;
    const m = await enhanceJob("measure", data, rate);
    s.report.hidden = false;
    s.report.replaceChildren(mk("div", { textContent: window.T("ความดังทั้งเพลง") + " " + decibel(m.lufs) + " LUFS · " + window.T("ยอดสูงสุด") + " " + decibel(m.peak) + " dBTP" }));
  });
}
/* ลองปรับเฉพาะช่วงสั้น ๆ แล้วฟังเทียบที่ความดังเท่ากัน โดยยังไม่แก้โปรเจกต์ */
async function preview() {
  const s = S;
  if (s.busy || !s.tracks.length) return;
  const mode = s.fxMode.value, strength = +s.fxStrength.value, allowed = s.fxChecks();
  if (mode === "original") return say("เลือกโหมดปรับเสียงก่อน");
  const list = enhanceTargets().filter(t => t.clips.length);
  if (!list.length) return say("ไม่มีคลิปในแทร็กนี้");
  stopPlay();
  const all = Math.max(...list.map(trackEnd));
  let length = Math.min(all, s.range ? clamp(s.range[1] - s.range[0], 15, 30) : 20);
  const from = clamp(s.range ? s.range[0] : s.cursor, 0, Math.max(0, all - length));
  await cancellable("กำลังเตรียมช่วงทดลอง…", async job => {
    const alive = () => { if (job.stopped || S !== s) throw new Error("ยกเลิกแล้ว") };
    const preset = XEnhance.MODES.find(m => m[0] === mode)[2], rate = rateOf(list), size = Math.max(1, Math.round(length * rate));
    const sum = () => [new Float32Array(size), new Float32Array(size)], dry = sum(), wet = sum();
    const add = (to, x) => to.forEach((d, c) => { for (let i = 0; i < size; i++) d[i] += x[c][i] });
    for (const t of list) {
      const part = sum();
      mixTrack({ ...t, clips: t.clips.map(c => ({ ...c, data: c.dry || c.data, dry: null, at: c.at - from })).filter(c => end(c) > 0 && c.at < length) }, 0, 1 / rate, part, size, t.gain);
      const parts = XEnhance.fit(chosenFor(preset ? null : await enhanceJob("analyze", part, rate), preset, allowed), roleOf(t), strength);
      alive();
      add(dry, part);
      add(wet, Object.keys(parts).length ? await enhanceJob("render", part, rate, parts) : part);
      alive();
    }
    const a = (await enhanceJob("measure", dry, rate)), b = (await enhanceJob("measure", wet, rate));
    alive();
    const low = Math.min(a.lufs, b.lufs), gains = [a, b].map(m => isFinite(low) ? Math.pow(10, (low - m.lufs) / 20) : 1);
    const top = Math.max(...[a, b].map((m, i) => Math.pow(10, m.peak / 20) * gains[i])), safe = top > .89 ? .89 / top : 1;
    previewBox([dry, wet], gains.map(g => g * safe), rate, from, length, { from: a.lufs, to: b.lufs, peakFrom: a.peak, peakTo: b.peak });
  });
}
function previewBox(sides, gains, rate, from, length, meter) {
  const s = S, c = context();
  let nodes = null, side = 1;
  const stop = () => { if (!nodes) return; for (const n of nodes) { try { n.source.stop() } catch (e) {} n.source.disconnect(); n.gain.disconnect() } nodes = null; face() };
  const listen = i => {
    side = i; c.resume();
    if (!nodes) {
      const at = c.currentTime + .05;
      nodes = sides.map(data => {
        const buffer = c.createBuffer(2, data[0].length, rate); data.forEach((d, k) => buffer.getChannelData(k).set(d));
        const source = c.createBufferSource(), gain = c.createGain(); source.buffer = buffer; source.loop = true;
        source.connect(gain); gain.connect(c.destination); source.start(at);
        return { source, gain };
      });
    }
    /* สองเสียงเล่นพร้อมกันตลอด สลับที่ความดังจึงต่อเนื่องตำแหน่งเดิม */
    nodes.forEach((n, k) => n.gain.gain.value = k === side ? gains[k] : 0); face();
  };
  const buttons = [btn("ฟังต้นฉบับ", () => listen(0)), btn("ฟังหลังปรับ", () => listen(1))];
  const face = () => buttons.forEach((b, i) => { b.classList.toggle("on", !!nodes && i === side); b.setAttribute("aria-pressed", String(!!nodes && i === side)) });
  const win = modal("ลองปรับเฉพาะช่วง",
    mk("p", { textContent: window.T("ช่วง") + " " + clock(from) + "–" + clock(from + length) }),
    mk("div", { className: "row xaai" }, ...buttons, btn("หยุด", () => stop())),
    mk("small", { textContent: meterText(meter) }),
    mk("p", {}, mk("small", { textContent: "เล่นวนซ้ำ ทั้งสองแบบดังเท่ากันเพื่อเทียบอย่างยุติธรรม ยังไม่ได้แก้โปรเจกต์" })),
    mk("div", { className: "row xaai" }, btn("ปรับทั้งเพลง", () => { win.shut(); enhanceSound() }, { className: "go" })));
  const remove = win.box.remove.bind(win.box);
  win.box.remove = () => { stop(); s.previewStop = null; remove() };
  s.previewStop = stop;
  face();
}
/* ปรับเสียง AI ให้ทุกเพลงในชุดที่เปิดอยู่ ได้เป็นไฟล์ใหม่ ต้นฉบับไม่ถูกแก้ */
async function enhanceAll() {
  const s = S;
  if (s.busy) return;
  const mode = s.fxMode.value, strength = +s.fxStrength.value, allowed = s.fxChecks();
  if (mode === "original") return say("เลือกโหมดปรับเสียงก่อน");
  stopPlay();
  await cancellable("กำลังปรับเสียงทั้งชุด…", async job => {
    const preset = XEnhance.MODES.find(m => m[0] === mode)[2], rate = +s.rate.value;
    let done = 0, same = 0, failed = 0;
    for (const [i, get] of s.all.entries()) {
      if (job.stopped || S !== s) break;
      s.status.textContent = window.T("กำลังปรับเสียง…") + " " + (i + 1) + "/" + s.all.length;
      try {
        const file = await get(); if (!file) { failed++; continue }
        const d = await decode(file);
        const parts = XEnhance.fit(chosenFor(preset ? null : await enhanceJob("analyze", d.data, d.rate), preset, allowed), "full", strength);
        if (job.stopped) break;
        if (!Object.keys(parts).length) { same++; continue }
        const made = await enhanceJob("render", d.data, d.rate, parts), out = await resample(made, d.rate, rate), name = file.name.replace(/\.[^.]+$/, "");
        const result = await output(out, rate, s.format.value, +s.kbps.value, { title: name }, name + " (AI)");
        if (job.stopped || S !== s) break;
        if (await libAdd(result, s.folder)) done++; else failed++;
      } catch (error) { if (job.stopped) break; console.warn(error); failed++ }
    }
    const text = [window.T("สร้างไฟล์ใหม่ในหมวดเสียง") + " " + done, same ? window.T("ไม่ต้องปรับ") + " " + same : "", failed ? window.T("ไม่สำเร็จ") + " " + failed : "", job.stopped ? window.T("ยกเลิกเพลงที่เหลือ") : ""].filter(Boolean).join(" · ");
    s.status.textContent = text; toast(text);
    return false;
  });
}
/* ---------- พรีเซ็ตปรับเสียงส่วนตัว ---------- */
const PRESETKEY = "xstage-ai-presets";
function presets() { try { const list = JSON.parse(localStorage.getItem(PRESETKEY)); return Array.isArray(list) ? list.filter(p => p && typeof p.name === "string" && Array.isArray(p.parts)) : [] } catch (e) { return [] } }
function presetsKeep(list) {
  try { localStorage.setItem(PRESETKEY, JSON.stringify(list)) } catch (e) { return false }
  if (typeof userSet === "function") userSet("aipresets");
  return true;
}
function presetRow(s, boxes) {
  const pick = mk("select", { ariaLabel: "พรีเซ็ตของฉัน" }), name = mk("input", { type: "text", placeholder: "ชื่อพรีเซ็ต", ariaLabel: "ชื่อพรีเซ็ต", maxLength: 40 });
  const fill = selected => {
    const list = presets();
    pick.replaceChildren(mk("option", { value: "", textContent: list.length ? "เลือกพรีเซ็ต" : "ยังไม่มีพรีเซ็ต" }), ...list.map(p => { const o = mk("option", { value: p.name, textContent: p.name }); o.setAttribute("data-noi18n", ""); return o }));
    pick.value = selected || "";
  };
  pick.onchange = () => {
    const p = presets().find(x => x.name === pick.value); if (!p) return;
    if (XEnhance.MODES.some(m => m[0] === p.mode)) s.fxMode.value = p.mode;
    s.fxStrength.value = p.strength; if (!s.fxStrength.value) s.fxStrength.value = 1;
    boxes.forEach(b => b.input.checked = p.parts.includes(b.input.value));
    name.value = p.name; s.report.hidden = true;
  };
  const save = btn("บันทึกพรีเซ็ต", () => {
    const list = presets();
    let title = name.value.trim();
    if (!title) { let n = list.length + 1; while (list.some(p => p.name === window.T("พรีเซ็ตที่") + " " + n)) n++; title = window.T("พรีเซ็ตที่") + " " + n }
    const row = { name: title, mode: s.fxMode.value, strength: +s.fxStrength.value, parts: s.fxChecks() }, i = list.findIndex(p => p.name === title);
    if (i < 0) list.push(row); else list[i] = row;
    if (!presetsKeep(list)) return say("พื้นที่ในเครื่องเต็ม บันทึกพรีเซ็ตไม่ได้");
    name.value = title; fill(title); s.status.textContent = "บันทึกพรีเซ็ตแล้ว";
  });
  const drop = btn("ลบพรีเซ็ต", () => {
    if (!pick.value) return say("เลือกพรีเซ็ตก่อน");
    if (!confirm(window.T("ลบพรีเซ็ตนี้ใช่ไหม") + " " + pick.value)) return;
    presetsKeep(presets().filter(p => p.name !== pick.value)); name.value = ""; fill(""); s.status.textContent = "ลบพรีเซ็ตแล้ว";
  });
  fill("");
  return mk("div", { className: "row xaai" }, pick, name, save, drop);
}
function setLink(t, on) {
  change(() => { t.link = on; if (on) { t.gr = t.gl; t.mr = t.ml; t.clips.forEach(c => c.envR = c.env.map(x => x.slice())) }
    S.status.textContent = on ? "ปรับซ้ายและขวารวมกัน" : "ปรับซ้ายและขวาแยกกัน" });
}
/* คืนค่าการปรับเสียง (ไม่ย้อนการตัดต่อคลิป ใช้ปุ่มเลิกทำ) */
function resetTrack(t) {
  Object.assign(t, { gain: 1, pan: 0, gl: 1, gr: 1, ml: false, mr: false, link: false, mute: false, solo: false, fx: noFx() });
  for (const c of t.clips) { c.env = []; c.envR = []; if (c.dry) Object.assign(c, { data: c.dry, dry: null, human: 0, rev: c.rev + 1 }) }
}
function resetSound(all) {
  if (!S.tracks.length || (all && !confirm(window.T("คืนค่าเดิมทุกแทร็ก รวมความเร็ว คีย์ และเอฟเฟกต์?")))) return;
  change(() => { (all ? S.tracks : [cur()]).forEach(resetTrack) });
  if (all) { S.speed = 1; S.pitch = 0; S.fx = { volume: 1, eq: [0, 0, 0], reverb: 0, echo: 0, comp: false, cut: false }; S.syncSliders(); S.chain?.set(S.fx); S.volumeInput.value = 1 }
  S.status.textContent = all ? "คืนค่าเดิมทุกแทร็กแล้ว" : "คืนค่าแทร็กนี้แล้ว";
}
function trackEffects(t) {
  const rows = [["ทุ้ม", "low"], ["กลาง", "mid"], ["แหลม", "high"]].map(([label, key]) => slider(label, -12, 12, 1, t.fx[key], v => (v > 0 ? "+" : "") + v + " dB", v => { t.fx = { ...t.fx, [key]: v }; mark() }));
  const echo = slider("เสียงสะท้อน", 0, 100, 5, Math.round(t.fx.echo * 100), v => v + "%", v => { t.fx = { ...t.fx, echo: v / 100 }; mark() });
  const cut = btn("ตัดเสียงหึ่ง", () => { t.fx = { ...t.fx, cut: !t.fx.cut }; mark() });
  const mark = () => { cut.classList.toggle("on", t.fx.cut); S.list.children[S.tracks.indexOf(t)]?.querySelector('[aria-label="เอฟเฟกต์ของแทร็ก"]')?.classList.toggle("on", hasFx(t.fx)) };
  const name = mk("small", { textContent: t.name }); name.setAttribute("data-noi18n", "");
  modal("เอฟเฟกต์ของแทร็ก", name, ...rows, echo, mk("div", { className: "row" }, cut, btn("ล้างเอฟเฟกต์", () => { t.fx = noFx(); rows.forEach(r => r.put(0)); echo.put(0); mark() })));
  mark();
}
/* ---------- เลิกทำ ทำซ้ำ ---------- */
const snapshot = () => ({ sel: S.sel, parts: S.saveParts.hidden, tracks: S.tracks.map(t => ({ ...t, clips: t.clips.map(c => ({ ...c, ...copyEnv(c) })) })) });
function push(state) { S.undos.push(state); if (S.undos.length > 30) S.undos.shift(); S.redos = [] }
function restore(state) { S.tracks = state.tracks; S.sel = state.sel; S.saveParts.hidden = state.parts; S.range = null; drawTracks() }
function step(from, to) { const state = from.pop(); if (!state || S.busy) return; to.push(snapshot()); restore(state) }
const undo = () => step(S.undos, S.redos), redo = () => step(S.redos, S.undos);
/* แก้ไขหนึ่งครั้ง (เลิกทำได้) */
function change(run) {
  if (S.busy) return;
  const before = snapshot();
  if (run() === false) return;
  push(before); drawTracks();
}
const say = text => { S.status.textContent = text; return false };
/* แก้ที่ต้องคำนวณนาน */
function edit(run) {
  busy("กำลังประมวลผล…", async () => { const before = snapshot(); if (run() === false) return false; push(before); drawTracks() });
}
/* เป้าหมายของคำสั่ง: ช่วงที่เลือกในแทร็กปัจจุบัน ไม่มีก็คลิปที่เลือก ไม่มีอีกก็ทุกคลิปของแทร็ก */
function target() {
  const t = cur();
  if (S.range) return { t, from: S.range[0], to: S.range[1], clips: t.clips.filter(c => end(c) > S.range[0] && c.at < S.range[1]) };
  const own = picked();
  return { t, from: null, to: null, clips: own.length ? own : t.clips.slice() };
}
const ownerOf = c => S.tracks.find(t => t.clips.includes(c));
/* แก้ตัวอย่างเสียงในช่วง: คัดลอกข้อมูลก่อน ต้นฉบับและคลิปอื่นจึงไม่เปลี่ยน */
function rewrite(clips, from, to, run) {
  const one = chan();
  for (const c of clips) {
    const i0 = clamp(from === null ? c.a : c.a + Math.round((from - c.at) * c.rate), c.a, c.z), i1 = clamp(to === null ? c.z : c.a + Math.round((to - c.at) * c.rate), c.a, c.z);
    if (i1 <= i0) continue;
    c.data = c.data.map(d => d.slice()); c.orig = null; c.dry = null; c.speed = 1; c.rev++;
    /* คลิปเสียงโมโนต้องแตกเป็นสองข้างก่อน จึงแก้ข้างเดียวได้ */
    if (one !== null && c.data.length < 2) c.data = [c.data[0], c.data[0].slice()];
    run(one === null ? c : { ...c, data: [c.data[one]] }, i0, i1);
  }
}
/* วางลงข้างเดียว: เขียนทับเสียงข้างนั้นของคลิปที่อยู่ตรงตำแหน่ง อีกข้างไม่เปลี่ยน */
function pasteSide(t, at, ch) {
  let done = 0;
  for (const d of t.clips) {
    if (end(d) <= at || d.at >= at + board.length) continue;
    d.data = d.data.map(x => x.slice()); if (d.data.length < 2) d.data = [d.data[0], d.data[0].slice()];
    d.orig = null; d.dry = null; d.speed = 1; d.rev++; done++;
    const out = d.data[ch], first = clamp(d.a + Math.round((at - d.at) * d.rate), d.a, d.z), last = clamp(d.a + Math.round((at + board.length - d.at) * d.rate), d.a, d.z);
    out.fill(0, first, last);
    for (const b of board.clips) {
      const src = b.data[ch] || b.data[0], from = at + b.at, k0 = clamp(d.a + Math.round((from - d.at) * d.rate), first, last), k1 = clamp(d.a + Math.round((from + dur(b) - d.at) * d.rate), first, last);
      for (let k = k0; k < k1; k++) {
        const q = b.a + (d.at + (k - d.a) / d.rate - from) * b.rate, i = Math.floor(q);
        if (i >= b.a && i < b.z) out[k] = src[i] + ((src[i + 1] ?? src[i]) - src[i]) * (q - i);
      }
    }
  }
  if (!done) return say("วางข้างเดียวได้เฉพาะช่วงที่มีเสียงอยู่");
}
const needRange = () => S.range ? true : say("ลากบนรูปคลื่นเพื่อเลือกช่วงก่อน");
const ops = {
  keep: () => edit(() => {
    if (!needRange()) return false;
    const { t } = target(), [from, to] = S.range;
    if (chan() !== null) return rewrite(t.clips, null, null, c => { const at = s => clamp(c.a + Math.round((s - c.at) * c.rate), c.a, c.z); c.data[0].fill(0, c.a, at(from)); c.data[0].fill(0, at(to), c.z) });
    splitAt(t, from); splitAt(t, to);
    t.clips = t.clips.filter(c => c.at + dur(c) / 2 > from && c.at + dur(c) / 2 < to);
    if (!t.clips.length) return say("ช่วงที่เลือกไม่มีเสียง");
    if (S.p.ripple) { for (const c of t.clips) c.at = Math.max(0, c.at - from); S.cursor = 0 }
    S.range = null;
  }),
  remove: () => edit(() => {
    /* ลบข้างเดียวคือทำให้ข้างนั้นเงียบ ความยาวเท่าเดิม อีกข้างจะได้ไม่เหลื่อม */
    if (chan() !== null) { const { clips } = target(); return rewrite(clips, S.range[0], S.range[1], (c, i0, i1) => c.data[0].fill(0, i0, i1)) }
    if (S.range) { cutRange(cur(), S.range[0], S.range[1], S.p.ripple); S.cursor = S.range[0]; S.range = null; return }
    if (!S.picked.size) return needRange();
    for (const t of S.tracks) {
      const gone = t.clips.filter(c => S.picked.has(c.id)).sort((a, b) => b.at - a.at);
      for (const c of gone) { t.clips = t.clips.filter(x => x !== c); if (S.p.ripple) for (const x of t.clips) if (x.at >= end(c) - .001) x.at = Math.max(0, x.at - dur(c)) }
    }
    S.picked.clear();
  }),
  copy() {
    if (S.range) {
      const one = chan(), t = { clips: cur().clips.slice() }; let clips = cutRange(t, S.range[0], S.range[1], false);
      if (one !== null) clips = clips.map(c => ({ ...c, data: [c.data[one] || c.data[0]], env: (one ? c.envR : c.env) || [], envR: [], orig: null, dry: null }));
      board = { clips, length: S.range[1] - S.range[0] };
    }
    else { const own = picked(); if (!own.length) return needRange(); const first = Math.min(...own.map(c => c.at)); board = { clips: own.map(c => again(c, { at: c.at - first })), length: Math.max(...own.map(end)) - first } }
    S.status.textContent = "คัดลอกแล้ว"; return true;
  },
  cut: () => { if (ops.copy()) ops.remove() },
  paste: () => change(() => {
    if (!board?.clips.length) return say("ยังไม่มีเสียงที่คัดลอกไว้");
    const t = cur(), at = S.range ? S.range[0] : S.cursor, one = chan();
    if (one !== null) return pasteSide(t, at, one);
    if (S.range) cutRange(t, S.range[0], S.range[1], S.p.ripple);
    if (S.p.ripple) { splitAt(t, at); for (const c of t.clips) if (c.at >= at - .001) c.at += board.length }
    const made = board.clips.map(c => again(c, { at: at + c.at, group: "" }));
    t.clips.push(...made); S.picked = new Set(made.map(c => c.id)); S.range = null; S.cursor = at + board.length;
  }),
  split: () => change(() => {
    const t = cur(), count = t.clips.length;
    if (S.range) { splitAt(t, S.range[0]); splitAt(t, S.range[1]) } else splitAt(t, S.at ?? S.cursor);
    if (t.clips.length === count) return say("แตะบนคลื่นตรงจุดที่จะแยกก่อน");
    S.status.textContent = "";
  }),
  quiet: () => edit(() => {
    const { t, clips } = target();
    if (S.range) { splitAt(t, S.range[0]); splitAt(t, S.range[1]) }
    const list = S.range ? t.clips.filter(c => c.at + dur(c) / 2 > S.range[0] && c.at + dur(c) / 2 < S.range[1]) : clips;
    for (const c of list) { const tr = ownerOf(c), parts = splitSilence(c); if (parts.length) tr.clips.splice(tr.clips.indexOf(c), 1, ...parts) }
    S.range = null; S.picked.clear();
  }),
  trim: () => edit(() => {
    if (chan() !== null) return say("ตัดเงียบเปลี่ยนความยาว ต้องเลือกทั้งสองข้าง (ลากข้ามสองแถบ)");
    const { clips } = target();
    for (const c of clips.sort((a, b) => b.at - a.at)) {
      const tr = ownerOf(c), was = dur(c), after = end(c), data = trimSilence(slice(c.data, c.a, c.z), c.rate);
      Object.assign(c, { data, a: 0, z: data[0].length, env: [], envR: [], orig: null, dry: null, speed: 1, rev: c.rev + 1 });
      if (S.p.ripple) for (const x of tr.clips) if (x !== c && x.at >= after - .001) x.at = Math.max(0, x.at - (was - dur(c)));
    }
    S.range = null;
  }),
  fade: out => edit(() => {
    let { from, to, clips } = target();
    if (!clips.length) return false;
    if (from === null) {
      const c = clips.reduce((m, x) => (out ? end(x) > end(m) : x.at < m.at) ? x : m);
      clips = [c]; from = out ? Math.max(c.at, end(c) - 3) : c.at; to = out ? end(c) : Math.min(end(c), c.at + 3);
    }
    rewrite(clips, from, to, (c, i0, i1) => {
      for (let k = i0; k < i1; k++) { const f = clamp((c.at + (k + (out ? 1 : 0) - c.a) / c.rate - from) / (to - from), 0, 1), g = out ? 1 - f : f; for (const d of c.data) d[k] *= g }
    });
  }),
  level: () => edit(() => {
    const { from, to, clips } = target();
    let sum = 0, peak = 0, n = 0;
    const span = c => [clamp(from === null ? c.a : c.a + Math.round((from - c.at) * c.rate), c.a, c.z), clamp(to === null ? c.z : c.a + Math.round((to - c.at) * c.rate), c.a, c.z)];
    const one = chan();
    for (const c of clips) { const [i0, i1] = span(c); for (const d of one === null ? c.data : [c.data[one] || c.data[0]]) for (let k = i0; k < i1; k++) { sum += d[k] * d[k]; peak = Math.max(peak, Math.abs(d[k])); n++ } }
    if (!peak) return say("ช่วงนี้ไม่มีเสียง");
    const gain = Math.min(Math.pow(10, -16 / 20) / Math.sqrt(sum / n), Math.pow(10, -1 / 20) / peak);
    rewrite(clips, from, to, (c, i0, i1) => { for (const d of c.data) for (let k = i0; k < i1; k++) d[k] *= gain });
  }),
  reverse: () => edit(() => {
    const { from, to, clips } = target();
    rewrite(clips, from, to, (c, i0, i1) => { for (const d of c.data) d.subarray(i0, i1).reverse() });
  }),
  all: () => { S.range = null; S.picked = new Set(S.tracks.flatMap(t => t.clips.map(c => c.id))); paint() },
  group: () => change(() => { const own = picked(); if (own.length < 2) return say("เลือกคลิปอย่างน้อย 2 คลิปก่อน"); const id = "g" + ++seq; own.forEach(c => c.group = id); S.status.textContent = "" }),
  ungroup: () => change(() => { const own = picked().filter(c => c.group); if (!own.length) return say("คลิปที่เลือกไม่ได้อยู่ในกลุ่ม"); own.forEach(c => c.group = "") }),
  duplicate: () => change(() => {
    const own = picked(); if (!own.length) return say("แตะแถบบนของคลิปเพื่อเลือกก่อน");
    const span = Math.max(...own.map(end)) - Math.min(...own.map(c => c.at)), groups = new Map(), made = [];
    for (const c of own) { if (c.group && !groups.has(c.group)) groups.set(c.group, "g" + ++seq); const d = again(c, { at: c.at + span, group: groups.get(c.group) || "" }); ownerOf(c).clips.push(d); made.push(d.id) }
    S.picked = new Set(made);
  }),
  join: () => edit(() => {
    let joined = 0;
    for (const t of S.tracks) {
      const own = t.clips.filter(c => S.picked.has(c.id)); if (own.length < 2) continue;
      const first = Math.min(...own.map(c => c.at)), rate = rateOf([{ clips: own }]);
      const data = mixdown([{ clips: own.map(c => ({ ...c, at: c.at - first })), gain: 1 }], rate, Math.max(...own.map(end)) - first);
      const one = newClip(data, rate, first); one.color = own[0].color;
      t.clips = [...t.clips.filter(c => !own.includes(c)), one]; S.picked = new Set([one.id]); joined++;
    }
    if (!joined) return say("เลือกคลิปในแทร็กเดียวกันอย่างน้อย 2 คลิปก่อน");
  }),
  untrim: () => change(() => {
    const own = picked(); if (!own.length) return say("แตะแถบบนของคลิปเพื่อเลือกก่อน");
    for (const c of own) { const at = Math.max(0, c.at - c.a / c.rate); Object.assign(c, { a: 0, z: c.data[0].length, at }) }
  }),
  speed: value => edit(() => {
    const own = picked(); if (!own.length) return say("แตะแถบบนของคลิปเพื่อเลือกก่อน");
    const made = new Map();
    for (const c of own) {
      if (c.dry) c.data = c.dry;
      const source = c.orig || c.data, k = c.speed / value, human = c.dry ? c.human : 0; c.dry = null;
      if (!made.has(source)) made.set(source, value === 1 ? source : stretch(source, 1 / value, c.rate));
      const data = made.get(source);
      Object.assign(c, { data, orig: value === 1 ? null : source, a: Math.min(data[0].length - 2, Math.round(c.a * k)), z: Math.min(data[0].length, Math.round(c.z * k)), envR: (c.envR || []).map(([q, g]) => [Math.round(q * k), g]), env: c.env.map(([q, g]) => [Math.round(q * k), g]), speed: value, rev: c.rev + 1 });
      if (human) { c.dry = c.data; c.data = XEnhance.render(c.dry, c.rate, typeof human === "number" ? XEnhance.fit(XEnhance.MODES[1][2], "full", human) : human) }
      c.rev++;
    }
  }),
  unnatural: () => change(() => {
    const list = enhanceTargets().flatMap(t => t.clips).filter(c => c.dry);
    for (const c of list) Object.assign(c, { data: c.dry, dry: null, human: 0, rev: c.rev + 1 });
    S.setBypass(false); S.status.textContent = list.length ? "คืนเสียงเดิมแล้ว" : "ยังเป็นเสียงต้นฉบับอยู่";
  }),
  color: value => change(() => { const own = picked(); if (!own.length) return say("แตะแถบบนของคลิปเพื่อเลือกก่อน"); own.forEach(c => c.color = value) }),
  flat: () => change(() => { const list = picked().length ? picked() : cur().clips; list.forEach(c => { c.env = []; c.envR = [] }) }),
};
/* ---------- เล่น หยุด อัด ---------- */
function stopPlay() {
  if (S?.node) { S.node.onaudioprocess = null; S.node.disconnect(); S.chain.off(); S.analysers.forEach(a => a.disconnect()); S.node = S.chain = S.run = null }
  if (S) { playFace(false); cancelAnimationFrame(S.raf); S.at = null; S.tracks.forEach(t => t.level = 0); meters() }
}
/* ไอคอนแถบควบคุม (วาดเอง ไม่ใช้อิโมจิ) */
const ICONS = { play: "M8 5l11 7-11 7z", pause: "M8 5v14M16 5v14", stop: "M6 6h12v12H6z", record: "M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12z", start: "M6 5v14M19 5l-9 7 9 7z", finish: "M18 5v14M5 5l9 7-9 7z",
  loop: "M17 3l3 3-3 3M20 6H8a4 4 0 0 0-4 4v1M7 21l-3-3 3-3M4 18h12a4 4 0 0 0 4-4v-1", undo: "M9 7L4 12l5 5M4 12h10a6 6 0 0 1 0 12", redo: "M15 7l5 5-5 5M20 12H10a6 6 0 0 0 0 12", curve: "M3 17l5-9 6 6 7-9",
  zin: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L21 21M8 10.500h5M10.500 8v5", zout: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L21 21M8 10.500h5", fit: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" };
function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  svg.setAttribute("viewBox", "0 0 24 24"); path.setAttribute("d", ICONS[name]); svg.append(path);
  return svg;
}
const iconButton = (name, label, run, className = "") => { const b = btn("", run, { title: label, ariaLabel: label, className }); b.append(icon(name)); return b };
function playFace(on) { const b = S.playBtn; b.replaceChildren(icon(on ? "pause" : "play")); b.title = on ? "หยุดชั่วคราว" : "เล่น"; b.setAttribute("aria-label", b.title) }
async function busy(text, run) {
  if (S.busy) return;
  const s = S; s.busy = true; s.status.textContent = text;
  await new Promise(ok => setTimeout(ok, 30));
  try { const done = await run(); if (S === s && done !== false) s.status.textContent = "" } catch (e) { console.warn(e); if (S === s) s.status.textContent = "ทำไม่สำเร็จ: " + (e.message || e) }
  s.busy = false;
}
function play(fromTime) {
  S.previewStop?.();
  if (S.node) { if (S.at !== null) S.cursor = S.at; stopPlay(); paint(); return }
  if (S.busy || !S.tracks.length) return;
  const s = S, c = context(); c.resume();
  let from = fromTime ?? (s.range ? s.range[0] : s.cursor);
  if (from >= total() - .02) from = 0;
  const run = engine(s, c.sampleRate, from), size = 4096;
  const node = c.createScriptProcessor(size, 1, 2);
  s.chain = chain(c, s.fx); s.analysers = [c.createAnalyser(), c.createAnalyser()]; s.wave = new Float32Array(2048);
  const split = c.createChannelSplitter(2); node.connect(s.chain.input); s.chain.out.connect(split);
  s.analysers.forEach((a, i) => { a.fftSize = 2048; split.connect(a, i) });
  let ending = 0;
  node.onaudioprocess = e => {
    if (s !== S || s.node !== node) return;
    const out = e.outputBuffer;
    if (run.fill(out.getChannelData(0), out.getChannelData(1))) ending = 0; else if (++ending > 2) { stopPlay(); paint() }
  };
  s.node = node; s.run = run; playFace(true);
  /* เส้นบอกตำแหน่งถอยหลังตามความหน่วงของบัฟเฟอร์เสียง */
  const tick = () => {
    if (S !== s || s.node !== node) return;
    s.at = Math.max(0, run.at - size * 1.5 / c.sampleRate * s.speed);
    if (s.view && (s.at > s.view.from + s.view.span || s.at < s.view.from - s.view.span * .1)) s.view.from = Math.max(0, s.at - s.view.span * .1);
    paint(); meters(); s.raf = requestAnimationFrame(tick);
  };
  tick();
}
function recFace(on) { const b = S?.recBtn; if (!b) return; b.classList.toggle("rec", on); b.replaceChildren(icon(on ? "stop" : "record")); b.title = on ? "หยุดอัด" : "อัดเสียง"; b.setAttribute("aria-label", b.title) }
/* หยุดแล้วกลับไปจุดเริ่มเล่นเดิม */
function halt() { if (S.rec) S.rec.stop(); stopPlay(); paint() }
function jump(time) { S.cursor = time; S.range = null; S.run?.seek(time); if (S.view) S.view.from = clamp(time - S.view.span / 2, 0, Math.max(0, total() - S.view.span)); paint() }
async function record() {
  const s = S;
  if (s.rec) return s.rec.stop();
  if (s.busy || s.arming) return;
  s.arming = true;
  try { await capture_(s) } finally { s.arming = false }
}
async function capture_(s) {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder !== "function") return say("เบราว์เซอร์นี้บันทึกเสียงไม่ได้");
  stopPlay();
  let stream;
  const mic = on => window.micMode?.(on);
  try { mic(true); stream = await XMic.open() } catch (e) { mic(false); return say("เปิดไมโครโฟนไม่ได้") }
  if (S !== s) { stream.getTracks().forEach(t => t.stop()); return mic(false) }
  /* เครื่องอัดเริ่มไม่ได้หลังเปิดไมค์แล้ว: ปิดไมค์และคืนสถานะ เพื่อให้กดเริ่มใหม่ได้ */
  let rec = null, log = null, listen = null, unwatch = null, wake = null;
  const at = s.cursor, started = Date.now();
  try {
  const c = context(); c.resume();
  /* ทยอยเก็บลงเครื่องระหว่างอัด ปิดแอปกลางคันยังกู้คืนได้ */
  rec = new MediaRecorder(stream); log = XJournal.start({ kind: "studio" });
  if (s.monitor) { const src = c.createMediaStreamSource(stream), fx = chain(c, s.fx); src.connect(fx.input); listen = () => { src.disconnect(); fx.off() } }
  rec.ondataavailable = e => { log.add(e.data) };
  unwatch = XMic.watch(stream, () => { if (s.rec === rec) { if (rec.state !== "inactive") rec.stop(); say("ไมโครโฟนหลุดระหว่างอัด เก็บส่วนที่อัดได้ไว้แล้ว") } }); wake = XMic.awake();
  rec.onstop = async () => {
    unwatch(); wake();
    listen?.(); stream.getTracks().forEach(t => t.stop()); mic(false); clearInterval(clockTick);
    s.rec = null; recFace(false);
    /* ปิดสตูดิโอขณะอัด: เก็บไว้กู้คืน ไม่ทิ้ง */
    if (S !== s) return log.keep();
    stopPlay();
    await busy("กำลังอ่านเสียงที่อัด…", async () => {
      const out = await log.finish(rec.mimeType);
      if (!out.blob.size) { log.drop(); throw new Error("ไม่ได้รับข้อมูลเสียง") }
      const d = await decode(new File([out.blob], "rec", { type: rec.mimeType }));
      s.logs.push(log);
      if (out.missing) toast("เสียงบางช่วงไม่ครบ");
      const before = snapshot(), name = window.T("เสียงอัด") + " " + (s.tracks.filter(t => t.take).length + 1);
      s.tracks.push(newTrack(name, [newClip(d.data, d.rate, at)], { take: true })); s.sel = s.tracks.length - 1; s.range = null;
      push(before); drawTracks();
    });
  };
  /* เล่นแทร็กอื่นประกอบตั้งแต่จุดที่เริ่มอัด */
  if (at < total() - .1 && s.tracks.some(t => t.clips.length)) play(at);
  rec.start(1000);
  } catch (e) {
    console.warn(e);
    if (rec) rec.ondataavailable = rec.onstop = null;
    listen?.(); unwatch?.(); wake?.(); log?.drop(); stopPlay();
    stream.getTracks().forEach(t => t.stop()); mic(false);
    return say("เริ่มบันทึกเสียงไม่ได้ ลองอีกครั้ง");
  }
  s.rec = rec; recFace(true);
  const clockTick = setInterval(() => { if (S === s) s.status.textContent = "กำลังอัด " + clock((Date.now() - started) / 1000) + (s.monitor ? " · ใช้หูฟังเพื่อกันเสียงหอน" : "") }, 200);
}
/* ---------- แยกเสียง (ร้อง กลอง เบส อื่น ๆ) ---------- */
const STEM_NAMES = { vocals: "เสียงร้อง", drums: "กลอง", bass: "เบส", other: "ดนตรีอื่น", music: "ดนตรี" }, LIMIT = 600;
function runWorker(s, channels, two, high) {
  return new Promise((ok, fail) => {
    const w = new Worker(new URL("separate.worker.mjs", document.baseURI), { type: "module" }), started = Date.now();
    let tick = null, done = 0;
    const report = () => { s.status.textContent = "กำลังแยกเสียง " + done + "% · ใช้เวลาแล้ว " + Math.round((Date.now() - started) / 1000) + " วินาที · อย่าปิดหน้านี้" };
    const finish = () => { clearInterval(tick); w.terminate(); s.job = null; s.cancel.hidden = true };
    s.job = () => { finish(); ok(null) };
    s.cancel.hidden = false;
    w.onerror = e => { finish(); fail(new Error(e.message || "เครื่องนี้เริ่มตัวแยกเสียงไม่ได้")) };
    w.onmessage = ({ data }) => {
      if (data.type === "load") s.status.textContent = "กำลังโหลดโมเดลแยกเสียง " + (data.done + 1) + "/" + data.total + " (ครั้งแรกใช้อินเทอร์เน็ตประมาณ " + (high ? 30 : 95) + " MB)";
      else if (data.type === "progress") { done = Math.round(data.done / data.total * 100); report(); tick = tick || setInterval(report, 1000) }
      else if (data.type === "done") { finish(); ok(data.stems) }
      else { finish(); fail(new Error(data.message)) }
    };
    w.postMessage({ channels, two, high }, channels.map(c => c.buffer));
  });
}
async function separate(two) {
  const s = S, t = cur();
  if (s.busy || !t) return;
  const high = s.quality.value === "high";
  /* คุณภาพสูงใช้หน่วยความจำมาก บนจอสัมผัสถามก่อน */
  if (high && matchMedia("(pointer: coarse)").matches && !confirm("คุณภาพสูงใช้หน่วยความจำราว 2 GB และช้ากว่าแบบเร็วราว 10 เท่า บนมือถือหรือ iPad หน้านี้อาจปิดตัว ทำต่อไหม")) return;
  const seconds = trackEnd(t);
  if (!seconds) { say("แทร็กนี้ไม่มีเสียง"); return }
  if (seconds > LIMIT) { say("แยกเสียงได้ครั้งละไม่เกิน 10 นาที เลือกช่วงแล้วกด “เก็บช่วง” ก่อน"); return }
  stopPlay();
  await busy("กำลังเตรียมเสียง…", async () => {
    const rate = rateOf([t]), mix = mixdown([{ ...t, gain: 1, gl: 1, gr: 1, ml: false, mr: false, fx: null }], rate, seconds);
    const stems = await runWorker(s, rate === 44100 ? mix : await resample(mix, rate, 44100), two, high);
    if (!stems || S !== s) return;
    const before = snapshot();
    s.tracks.forEach(x => { x.mute = true; x.solo = false });
    const base = stemOrigin(t.part ? t.base : t.name);
    const made = stems.map(x => newTrack(window.T(STEM_NAMES[x.name]) + " · " + base, [newClip(x.data, 44100)], { part: window.T(STEM_NAMES[x.name]), base }));
    s.tracks = [...made, ...s.tracks]; s.sel = 0; s.range = null; s.picked.clear();
    push(before); s.saveParts.hidden = false;
    drawTracks();
    await keepStems(s, made, t.key);
    return false;
  });
}
/* ชื่อต้นฉบับของเพลง ถอดประเภทเสียงที่ติดมาจากการแยกครั้งก่อนออก (ทั้งแบบ "กลอง_ชื่อ" และ "ชื่อ - กลอง") */
function stemOrigin(name) {
  const words = [...new Set([...Object.values(STEM_NAMES).flatMap(n => [n, window.T(n)]), "Vocals", "Drums", "Bass", "Other", "Music"])].join("|");
  let base = String(name).replace(/\.[a-z0-9]{2,5}$/i, ""), before;
  do { before = base; base = base.replace(new RegExp("^(?:" + words + ")(?:_| · )", "i"), "").replace(new RegExp(" - (?:" + words + ")$", "i"), "") } while (base !== before);
  return base.trim() || String(name);
}
/* โฟลเดอร์ชื่อตามงาน อยู่ใต้โฟลเดอร์เดียวกับต้นฉบับ (ถ้าต้นฉบับอยู่ในนั้นแล้วไม่ซ้อนอีกชั้น) */
function stemFolder(s, base) {
  const name = base.replace(/\s+/g, " ").trim().slice(0, 80).trim();
  if (!name) return s.folder;
  if (typeof makeFolder === "function") makeFolder(name, s.folder === name ? "" : s.folder, "audio");
  return name;
}
const stemTitle = (part, base) => part + "_" + base;
/* บันทึกไฟล์ที่แยกได้ลงหมวดเสียงทันที และจำไว้ว่าเป็นของเพลงไหน เปิดสตูดิโอครั้งหน้าจึงยังอยู่ (ปิดสตูดิโอระหว่างบันทึกก็ทำต่อจนครบ) */
async function keepStems(s, parts, key) {
  const made = parts.map(t => ({ part: t.part, base: t.base, name: t.name, data: t.clips[0].data })), saved = [];
  for (const [i, p] of made.entries()) {
    s.status.textContent = "กำลังบันทึกไฟล์ที่แยก " + (i + 1) + "/" + made.length;
    const title = stemTitle(p.part, p.base);
    const file = await output(p.data, 44100, "mp3", 192, { title, album: p.base }, title);
    if (await libAdd(file, stemFolder(s, p.base))) saved.push({ fid: fileId(file), part: p.part, base: p.base, name: p.name });
    s.saved = file.name;
  }
  if (key && saved.length) await stored("readwrite", st => st.put({ id: key, parts: saved }), "stems");
  s.status.textContent = saved.length ? window.T("บันทึกในโฟลเดอร์ “" + made[0].base.slice(0, 80) + "” แล้ว " + saved.length + " ไฟล์") : "บันทึกไฟล์ที่แยกไม่สำเร็จ";
  toast(s.status.textContent);
}
async function restoreStems(s, key) {
  const record = await stored("readonly", st => st.get(key), "stems").catch(() => null);
  if (!record || S !== s) return;
  await busy("กำลังเปิดแทร็กที่แยกไว้…", async () => {
    const made = [];
    for (const p of record.parts) {
      const f = await fstore("readonly", st => st.get(p.fid)); if (!f) continue;
      const d = await decode(new File([f.buf], f.name, { type: f.type }));
      made.push(newTrack(p.name, [newClip(d.data, d.rate)], { part: p.part, base: p.base }));
    }
    if (!made.length || S !== s) return;
    s.tracks.forEach(t => t.mute = true);
    s.tracks = [...made, ...s.tracks]; s.sel = 0; s.saveParts.hidden = false; drawTracks();
  });
}
/* บันทึกทุกส่วนที่แยกได้เป็นคนละไฟล์ */
async function saveParts(toDevice) {
  await busy("กำลังสร้างไฟล์…", async () => {
    const s = S, parts = s.tracks.filter(t => t.part);
    for (const [i, t] of parts.entries()) {
      if (S !== s) return;
      s.status.textContent = "กำลังบันทึก " + (i + 1) + "/" + parts.length;
      const title = stemTitle(t.part, t.base), rate = +s.rate.value, from = rateOf([t]);
      const file = await output(await resample(mixdown([{ ...t, gain: 1 }], from), from, rate), rate, s.format.value, +s.kbps.value, { title, album: t.base }, title);
      if (toDevice) download(file.name, file); else await libAdd(file, stemFolder(s, t.base));
      s.saved = file.name;
    }
    toast((toDevice ? "ดาวน์โหลดแล้ว " : "บันทึกในหมวดเสียงแล้ว ") + parts.length + " ไฟล์");
  });
}
async function importTrack(file) {
  await busy("กำลังอ่านไฟล์…", async () => {
    const d = await decode(file); if (!S) return;
    const before = S.tracks.length ? snapshot() : null;
    S.tracks.push(newTrack(file.name, [newClip(d.data, d.rate)], { key: file.name + "|" + file.size })); S.sel = S.tracks.length - 1; S.range = null;
    if (before) push(before);
    drawTracks();
  });
}
/* ---------- โปรเจกต์ (เก็บทุกแทร็ก คลิป และค่าปรับ ไว้แก้ต่อ) ---------- */
function pack(s) {
  const sources = [], index = data => { if (!data) return -1; let i = sources.findIndex(x => x.data[0] === data[0]); if (i < 0) i = sources.push({ data }) - 1; return i };
  const tracks = s.tracks.map(t => ({ name: t.name, gl: t.gl, gr: t.gr, ml: t.ml, mr: t.mr, link: t.link, color: t.color, fx: t.fx, gain: t.gain, mute: t.mute, solo: t.solo, part: t.part, base: t.base, take: t.take,
    clips: t.clips.map(c => { const n = index(c.data); sources[n].rate = c.rate; const d = index(c.dry); if (d >= 0) sources[d].rate = c.rate; const o = index(c.orig); if (o >= 0) sources[o].rate = c.rate; return { n, o, d, h: c.human || 0, x: c.ab || 1, a: c.a, z: c.z, at: c.at, env: c.env, envR: c.envR, color: c.color, group: c.group, speed: c.speed } }) }));
  const head = new TextEncoder().encode(JSON.stringify({ v: 1, speed: s.speed, pitch: s.pitch, fx: s.fx, tracks, sources: sources.map(x => ({ rate: x.rate, ch: x.data.length, n: x.data[0].length })) }));
  const lead = new Uint8Array(8); lead.set([88, 83, 65, 49]); new DataView(lead.buffer).setUint32(4, head.length, true);
  return new Blob([lead, head, ...sources.flatMap(x => x.data.map(d => Int16Array.from(d, pcm)))], { type: "application/octet-stream" });
}
/* โปรเจกต์เก่ามีความดังรวมกับตัวปรับซ้าย–ขวา แปลงเป็นระดับของแต่ละข้าง */
const sides = t => t.gl !== undefined ? { gain: t.gain, gl: t.gl, gr: t.gr, ml: !!t.ml, mr: !!t.mr, link: !!t.link }
  : { gain: 1, gl: t.gain * Math.min(1, 1 - (t.pan || 0)), gr: t.gain * Math.min(1, 1 + (t.pan || 0)), link: !t.pan };
async function unpack(blob) {
  const b = await blob.arrayBuffer(), v = new DataView(b);
  if (b.byteLength < 8 || v.getUint32(0) !== 0x58534131) throw new Error("ไม่ใช่ไฟล์โปรเจกต์เสียง");
  const size = v.getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, size)));
  let at = 8 + size;
  const sources = head.sources.map(x => ({ rate: x.rate, data: Array.from({ length: x.ch }, () => { const ints = new Int16Array(b.slice(at, at + x.n * 2)); at += x.n * 2; return Float32Array.from(ints, q => q / 32767) }) }));
  const tracks = head.tracks.map(t => newTrack(t.name, t.clips.map(c => ({ ...newClip(sources[c.n].data, sources[c.n].rate, c.at), a: c.a, z: c.z, env: c.env, envR: c.envR || c.env.map(x => x.slice()), color: c.color, group: c.group, speed: c.speed, human: c.h || 0, ab: c.x || 1, dry: c.d >= 0 ? sources[c.d].data : null, orig: c.o >= 0 ? sources[c.o].data : null })),
    { ...sides(t), color: t.color || "", fx: { ...noFx(), ...t.fx }, mute: t.mute, solo: t.solo, part: t.part, base: t.base, take: t.take }));
  return { speed: head.speed, pitch: head.pitch, fx: head.fx, tracks };
}
const db = () => new Promise((ok, no) => { const q = indexedDB.open("xstage-audio", 1); q.onupgradeneeded = () => ["projects", "stems"].forEach(n => q.result.createObjectStore(n, { keyPath: "id" })); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error) });
async function stored(mode, run, store = "projects") {
  const base = await db();
  try { return await new Promise((ok, no) => { const tx = base.transaction(store, mode), q = run(tx.objectStore(store)); tx.oncomplete = () => ok(q?.result); tx.onerror = tx.onabort = () => no(tx.error) }) } finally { base.close() }
}
function load(project) {
  stopPlay();
  Object.assign(S, { tracks: project.tracks, speed: project.speed, pitch: project.pitch, fx: { ...S.fx, ...project.fx }, sel: 0, range: null, cursor: 0, view: null });
  S.picked.clear(); S.undos = []; S.redos = []; S.setBypass(false); S.report.hidden = true; S.syncSliders(); S.saveParts.hidden = !S.tracks.some(t => t.part); drawTracks();
}
const projectName = () => (S.title.value.trim() || "เสียง").slice(0, 80);
async function saveProject() {
  await busy("กำลังบันทึกโปรเจกต์…", async () => {
    const s = S, name = projectName();
    const row = { id: s.project || (s.project = "p" + Date.now()), name, date: Date.now(), blob: pack(s) }, logs = s.logs.splice(0);
    if (!await XSave.run("studio:" + row.id, async () => { await stored("readwrite", st => st.put(row)); for (const log of logs) await log.drop() })) throw new Error("พื้นที่ในเครื่องไม่พอ");
    s.status.textContent = "บันทึกโปรเจกต์แล้ว"; return false;
  });
}
function modal(title, ...body) {
  S.box.querySelector(".xamodal")?.remove();
  const box = mk("div", { className: "xamodal" }), shut = () => box.remove();
  box.append(mk("div", {}, mk("div", { className: "top" }, mk("b", { textContent: title }), btn("✕", shut, { ariaLabel: "ปิดหน้าต่าง" })), ...body));
  S.box.append(box);
  return { box, shut };
}
async function openProject() {
  if (S.busy) return;
  const s = S, all = (await stored("readonly", st => st.getAll())).sort((a, b) => b.date - a.date);
  if (S !== s) return;
  const list = mk("div");
  const win = modal("โปรเจกต์ที่บันทึกไว้", list);
  if (!all.length) list.append(mk("p", { textContent: "ยังไม่มีโปรเจกต์ที่บันทึกไว้" }));
  for (const p of all) {
    const name = btn(p.name + " · " + new Date(p.date).toLocaleDateString("th-TH"), () => { win.shut(); busy("กำลังเปิดโปรเจกต์…", async () => { const data = await unpack(p.blob); if (S !== s) return; s.project = p.id; s.title.value = p.name; load(data) }) });
    name.style.flex = "1"; name.setAttribute("data-noi18n", "");
    const row = mk("div", { className: "row" }, name, btn("ลบ", async () => { if (!confirm(window.T("ลบโปรเจกต์นี้?"))) return; await stored("readwrite", st => st.delete(p.id)); row.remove() }));
    list.append(row);
  }
}
/* ---------- วิเคราะห์ความถี่ ---------- */
function analyse() {
  const t = cur(); if (!t) return;
  const own = picked(), from = S.range ? S.range[0] : own.length ? Math.min(...own.map(c => c.at)) : 0, to = S.range ? S.range[1] : own.length ? Math.max(...own.map(end)) : trackEnd(t);
  if (to - from <= 0) return say("แทร็กนี้ไม่มีเสียง");
  const rate = rateOf([t]), first = Math.round(from * rate), mono = new Float32Array(Math.min(Math.round((to - from) * rate), rate * 600));
  mixTrack({ ...t }, first / rate, 1 / rate, [mono], mono.length, 1);
  const now = { ...average(mono, rate), label: t.name + " " + clock(from) + "–" + clock(to) };
  const cv = mk("canvas"), legend = mk("div"), info = mk("small", { textContent: "แตะบนกราฟเพื่ออ่านค่าความถี่" });
  const top = mk("select", { ariaLabel: "ความถี่สูงสุด", onchange: () => draw() }, ...[[20000, "ถึง 20 kHz"], [8000, "ถึง 8 kHz"], [2000, "ถึง 2 kHz"], [500, "ถึง 500 Hz"]].map(([v, text]) => mk("option", { value: v, textContent: text })));
  const curves = () => [...S.spectra, now];
  function draw() {
    const W = cv.width = cv.clientWidth, H = cv.height = 240, x = cv.getContext("2d"), max = +top.value, lo = 20;
    const px = hz => Math.log(hz / lo) / Math.log(max / lo) * W, py = v => (-v) / 100 * H;
    x.clearRect(0, 0, W, H); x.font = "10px sans-serif"; x.fillStyle = "#66728c";
    for (const hz of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) if (hz < max) { x.fillStyle = "#d5dbea"; x.fillRect(px(hz), 0, 1, H); x.fillStyle = "#66728c"; x.fillText(hz < 1000 ? hz : hz / 1000 + "k", px(hz) + 2, H - 4) }
    for (let v = -20; v >= -80; v -= 20) { x.fillStyle = "#e3e8f2"; x.fillRect(0, py(v), W, 1); x.fillStyle = "#66728c"; x.fillText(v + " dB", 2, py(v) - 2) }
    curves().forEach((curve, i) => {
      x.strokeStyle = COLORS[i % COLORS.length]; x.lineWidth = 1.5; x.beginPath();
      for (let col = 0; col < W; col++) {
        const a = lo * Math.pow(max / lo, col / W), z = lo * Math.pow(max / lo, (col + 1) / W);
        let v = -120; for (let k = Math.floor(a / curve.hz); k <= Math.max(Math.floor(a / curve.hz), Math.ceil(z / curve.hz) - 1); k++) v = Math.max(v, curve.db[k] ?? -120);
        col ? x.lineTo(col, py(v)) : x.moveTo(col, py(v));
      }
      x.stroke();
    });
    legend.replaceChildren(...curves().map((curve, i) => { const e = mk("div", { textContent: "● " + curve.label }); e.style.color = COLORS[i % COLORS.length]; e.setAttribute("data-noi18n", ""); return e }));
  }
  cv.onpointerdown = e => { const r = cv.getBoundingClientRect(), hz = 20 * Math.pow(+top.value / 20, (e.clientX - r.left) / r.width); info.textContent = Math.round(hz) + " Hz · " + Math.round(now.db[Math.round(hz / now.hz)] ?? -120) + " dB" };
  modal("วิเคราะห์ความถี่", cv, info, legend, mk("div", { className: "row" }, top,
    btn("เก็บเส้นนี้ไว้เทียบ", () => { S.spectra.push(now); if (S.spectra.length > 4) S.spectra.shift(); draw() }), btn("ล้างเส้นที่เก็บ", () => { S.spectra = []; draw() })));
  draw();
}
/* ---------- ประกอบหน้าจอ ---------- */
function close() {
  if (!S) return;
  const s = S;
  stopPlay(); s.job?.(); stopAi(); s.previewStop?.(); s.box.remove(); S = null;
  s.rec?.stop();
  /* ผู้ใช้ปิดเองโดยไม่บันทึก: ไม่ต้องกู้คืนเสียงที่อัดในรอบนี้ */
  for (const log of s.logs.splice(0)) log.drop();
}
async function save(toDevice) {
  await busy("กำลังสร้างไฟล์…", async () => {
    const s = S, rate = +s.rate.value, data = await render(rate);
    const tags = { title: s.title.value.trim(), artist: s.artist.value.trim(), album: s.album.value.trim(), cover: s.cover };
    const file = await output(data, rate, s.format.value, +s.kbps.value, tags, tags.title || "เสียง");
    if (toDevice) download(file.name, file); else if (!await libAdd(file, s.folder)) throw new Error(libWhy());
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
      const name = file.name.replace(/\.[^.]+$/, "");
      await libAdd(await output(normalize(await resample(d.data, d.rate, rate)), rate, s.format.value, +s.kbps.value, { title: name }, name + " (ปรับแล้ว)"), s.folder); done++;
    }
    toast("แปลงแล้ว " + done + " ไฟล์ อยู่ในหมวดเสียง");
  });
}
function slider(label, min, max, step, value, show, set) {
  const out = mk("output", { textContent: show(value) });
  const input = mk("input", { type: "range", min, max, step, value, ariaLabel: label, oninput: () => { set(+input.value); out.textContent = show(+input.value) } });
  const row = mk("label", { className: "sl" }, mk("span", { textContent: label }), input, out);
  row.put = v => { input.value = v; out.textContent = show(v) };
  return row;
}
async function open(file, options = {}) {
  if (S || !file) return;
  document.querySelectorAll("video,audio").forEach(m => m.pause());
  const base = file.name.replace(/\.[^.]+$/, "");
  const s = S = { tracks: [], sel: 0, range: null, cursor: 0, view: null, picked: new Set(), multi: false, envelope: false, keyS: false, guide: null, undos: [], redos: [], speed: 1, pitch: 0, loop: false,
    fx: { volume: 1, eq: [0, 0, 0], reverb: 0, echo: 0, comp: false, cut: false }, p: prefs(), node: null, run: null, chain: null, analysers: null, rec: null, monitor: false, busy: false, at: null, cover: null, project: "", spectra: [], logs: [], folder: options.folder || "", all: options.all || [] };
  s.playBtn = btn("", () => play(), { className: "go" }); s.recBtn = btn("", record, { className: "xadot" }); s.clock = mk("b"); s.time = mk("small"); s.status = mk("div", { role: "status" }); s.list = mk("div"); s.master = mk("i"); s.masterR = mk("i");
  const select = (label, items) => mk("select", { ariaLabel: label }, ...items.map(([v, t]) => mk("option", { value: v, textContent: t })));
  s.format = select("ชนิดไฟล์", [["mp3", "MP3"], ["wav", "WAV"]]); s.kbps = select("บิตเรต", [["192", "192 kbps"], ["320", "320 kbps"], ["128", "128 kbps"]]); s.rate = select("อัตราสุ่ม", RATES.map(r => [r, r / 1000 + " kHz"]));
  const text = (label, value) => mk("input", { type: "text", value, placeholder: label, ariaLabel: label, maxLength: 120 });
  s.title = text("ชื่อเพลง", base); s.artist = text("ศิลปิน", ""); s.album = text("อัลบั้ม", "");
  const pic = mk("input", { type: "file", accept: "image/jpeg,image/png", hidden: true, onchange: () => { s.cover = pic.files[0] || null; coverBtn.textContent = s.cover ? "รูปปก ✓" : "รูปปก" } });
  const coverBtn = btn("รูปปก", () => pic.click());
  const more = mk("input", { type: "file", accept: "audio/*,.mp3,.m4a,.wav,.aac,.ogg,.oga,.flac,.opus,.wma", multiple: true, hidden: true, onchange: async () => { stopPlay(); for (const f of [...more.files]) await importTrack(f); more.value = "" } });
  const projectFile = mk("input", { type: "file", accept: ".xsaudio", hidden: true, onchange: () => { const f = projectFile.files[0]; projectFile.value = ""; if (f) busy("กำลังเปิดโปรเจกต์…", async () => { const data = await unpack(f); if (S !== s) return; s.project = ""; s.title.value = f.name.replace(/\.xsaudio$/i, ""); load(data) }) } });
  const tool = window.xsButton, group = window.xsGroup;
  const toggle = (icon, label, title, get, set) => { const b = tool(icon, label, title, () => { set(!get()); b.classList.toggle("on", get()) }); b.classList.toggle("on", get()); b.sync = () => b.classList.toggle("on", get()); return b };
  s.quality = mk("select", { ariaLabel: "คุณภาพการแยก" }, mk("option", { value: "fast", textContent: "เร็ว (แนะนำ)" }), mk("option", { value: "high", textContent: "คุณภาพสูง (ช้ามาก)" }));
  s.cancel = btn("ยกเลิกการแยก", () => s.job?.(), { hidden: true });
  s.saveParts = mk("div", { className: "row", hidden: true }, btn("บันทึกทุกส่วนในหมวดเสียง", () => saveParts(false)), btn("ดาวน์โหลดทุกส่วน", () => saveParts(true)));
  const clipSpeed = select("ความเร็วคลิป", [["", "ยืดเวลา"], [.5, "50%"], [.75, "75%"], [.9, "90%"], [1, "100%"], [1.1, "110%"], [1.25, "125%"], [1.5, "150%"], [2, "200%"]]);
  clipSpeed.onchange = () => { if (clipSpeed.value) ops.speed(+clipSpeed.value); clipSpeed.value = "" };
  const swatch = (color, i) => { const b = btn("", () => ops.color(color), { className: "xswatch", ariaLabel: "สีคลิป " + (i + 1) }); b.style.background = color; return b };
  const fxToggle = (icon, label, title, key) => toggle(icon, label, title, () => s.fx[key], v => { s.fx[key] = v; s.chain?.set(s.fx) });
  const fxSet = () => s.chain?.set(s.fx);
  const pct = v => v + "%";
  /* ปรับรวมทุกแทร็ก หรือแยกเฉพาะแทร็กที่เลือก (ความเร็ว คีย์ เสียงก้อง บีบเสียง มีผลกับเสียงรวมเท่านั้น) */
  const scope = mk("select", { ariaLabel: "ปรับรวมหรือแยกแทร็ก" }, mk("option", { value: "all", textContent: "รวมทุกแทร็ก" }), mk("option", { value: "one", textContent: "แยกแทร็กที่เลือก" }));
  const sides = mk("select", { ariaLabel: "ปรับซ้ายขวารวมกันหรือแยกกัน" }, mk("option", { value: "1", textContent: "ซ้าย–ขวา รวม" }), mk("option", { value: "", textContent: "ซ้าย–ขวา แยก" }));
  const one = () => scope.value === "one" ? cur() : null;
  const setTrackFx = (key, v) => {
    const t = cur(); t.fx = { ...t.fx, [key]: v };
    s.list.children[s.sel]?.querySelector('[aria-label="เอฟเฟกต์ของแทร็ก"]')?.classList.toggle("on", hasFx(t.fx));
  };
  const sliders = [
    slider("ความเร็ว", .5, 2, .05, 1, v => v.toFixed(2) + "×", v => s.speed = v),
    slider("คีย์", -12, 12, 1, 0, v => (v > 0 ? "+" : "") + v, v => s.pitch = v),
    ...["ทุ้ม", "กลาง", "แหลม"].map((label, i) => slider(label, -12, 12, 1, 0, v => (v > 0 ? "+" : "") + v + " dB", v => { if (one()) setTrackFx(["low", "mid", "high"][i], v); else { s.fx.eq[i] = v; fxSet() } })),
    slider("เสียงก้อง", 0, 100, 5, 0, pct, v => { s.fx.reverb = v / 100; fxSet() }),
    slider("เสียงสะท้อน", 0, 100, 5, 0, pct, v => { if (one()) setTrackFx("echo", v / 100); else { s.fx.echo = v / 100; fxSet() } })];
  const comp = fxToggle("level", "บีบเสียง", "บีบไดนามิก ให้ดังสม่ำเสมอ", "comp"), cut = toggle("silence", "ตัดเสียงหึ่ง", "ตัดเสียงต่ำรบกวน", () => one() ? one().fx.cut : s.fx.cut, v => { if (one()) setTrackFx("cut", v); else { s.fx.cut = v; fxSet() } });
  s.syncSliders = () => {
    const t = one(), f = t ? [t.fx.low, t.fx.mid, t.fx.high, t.fx.echo] : [...s.fx.eq, s.fx.echo];
    [s.speed, s.pitch, f[0], f[1], f[2], Math.round(s.fx.reverb * 100), Math.round(f[3] * 100)].forEach((v, i) => sliders[i].put(v));
    for (const x of [sliders[0], sliders[1], sliders[5]]) x.classList.toggle("off", !!t), x.querySelector("input").disabled = !!t;
    comp.sync(); cut.sync(); comp.disabled = !!t; sides.value = cur()?.link === false ? "" : "1";
  };
  scope.onchange = () => { s.syncSliders(); s.status.textContent = one() ? window.T("ปรับเฉพาะแทร็ก: " + one().name) : "ปรับรวมทุกแทร็ก" };
  sides.onchange = () => { if (cur()) setLink(cur(), !!sides.value) };
  const prefToggle = (icon, label, title, key, after) => toggle(icon, label, title, () => s.p[key], v => { s.p[key] = v; keep(); after?.() });
  const specBtn = prefToggle("light", "สเปกโตรแกรม", "แสดงเป็นสเปกโตรแกรม", "spec", () => paint());
  const workspace = w => { Object.assign(s.p, { spec: w.spec, height: w.height }); keep(); specBtn.sync(); drawTracks() };
  const envelope = v => { s.envelope = v; envBtn.sync(); envQuick.classList.toggle("on", v); drawTracks(); s.status.textContent = v ? "แตะบนคลื่นเพื่อเพิ่มจุดบนเส้นระดับเสียง (บนคือซ้าย ล่างคือขวา) ลากปรับ แตะสองครั้งเพื่อลบ" : "" };
  const envBtn = toggle("curve", "เส้นระดับเสียง", "ปรับระดับเสียงเฉพาะจุด แยกข้างซ้ายและขวา แตะเพื่อเพิ่มจุด แตะสองครั้งเพื่อลบ", () => s.envelope, envelope);
  const envQuick = iconButton("curve", "เส้นระดับเสียง", () => envelope(!s.envelope));
  const loopBtn = iconButton("loop", "เล่นวนซ้ำ (ช่วงเลือกหรือทั้งเพลง)", () => { s.loop = !s.loop; loopBtn.classList.toggle("on", s.loop) });
  const snap = mk("input", { type: "checkbox", checked: s.p.snap, onchange: () => { s.p.snap = snap.checked; keep(); snapBtn.sync() } });
  const snapBtn = prefToggle("follow", "ชิดขอบ", "ลากคลิปแล้วดูดติดขอบคลิปอื่นและหัวอ่าน", "snap", () => snap.checked = s.p.snap);
  const volume = mk("input", { type: "range", min: 0, max: 1.5, step: .05, value: 1, ariaLabel: "ความดังรวม", title: "ความดังรวม", oninput: () => { s.fx.volume = +volume.value; s.chain?.set(s.fx) } });
  s.volumeInput = volume;
  s.fxMode = mk("select", { ariaLabel: "โหมดปรับเสียง" }, ...XEnhance.MODES.map(([value, label]) => mk("option", { value, textContent: label })));
  s.fxStrength = mk("select", { ariaLabel: "ความแรงของการปรับ" }, ...[[.6, "เบา"], [1, "ปานกลาง"], [1.5, "มาก"]].map(([value, label]) => mk("option", { value, textContent: label })));
  s.fxStrength.value = 1;
  s.aiScope = mk("select", { ariaLabel: "ปรับเสียง AI กับแทร็กไหน" }, mk("option", { value: "all", textContent: "รวมทุกแทร็ก" }), mk("option", { value: "one", textContent: "แยกแทร็กที่เลือก" }));
  const boxes = XEnhance.PARTS.map(([value, label]) => { const input = mk("input", { type: "checkbox", value, checked: true }); return { input, label: mk("label", {}, input, mk("span", { textContent: label })) } });
  s.fxChecks = () => boxes.filter(b => b.input.checked).map(b => b.input.value);
  s.fxMode.onchange = () => { const preset = XEnhance.MODES.find(m => m[0] === s.fxMode.value)[2]; boxes.forEach(b => b.input.checked = !preset || !!preset[b.input.value]); s.report.hidden = true };
  const abButton = btn("ฟังต้นฉบับ", () => {
    if (!s.tracks.some(t => t.clips.some(c => c.dry))) return say("ยังไม่ได้ปรับเสียง");
    s.setBypass(!s.bypass); s.status.textContent = s.bypass ? "กำลังฟังเสียงต้นฉบับ" : "กำลังฟังเสียงที่ปรับแล้ว";
  }, { ariaLabel: "สลับฟังต้นฉบับกับเสียงที่ปรับ" });
  s.setBypass = on => { s.bypass = on; abButton.classList.toggle("on", on); abButton.setAttribute("aria-pressed", String(on)) };
  s.report = mk("small", { className: "xareport", hidden: true });
  s.aiStop = btn("ยกเลิกการประมวลผล", stopAi, { hidden: true, className: "xastopai" });
  const enhanceRows = [
    mk("div", { className: "row xaai" }, s.fxMode, s.fxStrength, s.aiScope, btn("ปรับให้สมจริง", enhanceSound, { className: "go" }), abButton, btn("คืนเสียงเดิม", ops.unnatural), s.aiStop),
    mk("div", { className: "row xaai" }, btn("ทดลองช่วงสั้น", preview), btn("วัดความดัง", measureSound), s.all.length > 1 ? btn("ปรับเสียงทั้งชุด (" + s.all.length + ")", enhanceAll) : null),
    mk("details", { className: "xapresets" }, mk("summary", { textContent: "พรีเซ็ตของฉัน" }), presetRow(s, boxes)),
    mk("details", { className: "xaparts" }, mk("summary", { textContent: "เลือกส่วนที่จะปรับ (ติ๊กออกเพื่อปิด)" }), mk("div", {}, ...boxes.map(b => b.label))),
    s.report,
    mk("small", { textContent: "ไม่เปลี่ยนคีย์ จังหวะ หรือความยาวเพลง · ไม่เขียนทับไฟล์ต้นฉบับ · ช่วยลดความแข็งและความเป็นเสียงสังเคราะห์ได้ แต่สร้างลมหายใจหรืออารมณ์ร้องที่ไม่มีไม่ได้" })];
  const sep = () => mk("span", { className: "xasep" });
  const bar1 = mk("div", { className: "xatransport" },
    s.playBtn, iconButton("stop", "หยุด", halt), s.recBtn,
    mk("span", { className: "xatime" }, s.clock, s.time),
    iconButton("undo", "เลิกทำ", undo), iconButton("redo", "ทำซ้ำ", redo), sep(), iconButton("start", "ไปต้นเพลง", () => jump(0)), iconButton("finish", "ไปท้ายเพลง", () => jump(total())), loopBtn, envQuick, iconButton("zin", "ขยายไทม์ไลน์", () => zoom(.5)), iconButton("zout", "ย่อไทม์ไลน์", () => zoom(2)), iconButton("fit", "พอดีจอ", () => { s.view = null; paint() }), sep(),
    mk("label", {}, snap, mk("span", { textContent: "ชิด" })), mk("div", { className: "xamaster" }, volume, mk("div", { className: "xameter" }, s.master), mk("div", { className: "xameter" }, s.masterR)));
  const name = mk("b", { textContent: file.name }); name.setAttribute("data-noi18n", "");
  const bar = (...g) => mk("div", { className: "xrpane", hidden: true }, ...g), form = (...g) => mk("div", { className: "xrpane xform", hidden: true }, ...g);
  const panes = [
    ["ตัดต่อ", bar(
      group("ช่วงเลือก",
        tool("keep", "เก็บช่วง", "เก็บเฉพาะช่วงเลือก", ops.keep),
        tool("remove", "ลบช่วง", "ลบช่วงเลือกหรือคลิปที่เลือก", ops.remove),
        tool("cut", "ตัด", "ตัดไปคลิปบอร์ด", ops.cut),
        tool("copy", "คัดลอก", "คัดลอก", ops.copy),
        tool("replace", "วาง", "วางที่ตำแหน่งหัวอ่าน", ops.paste),
        prefToggle("left", "เลื่อนมาชิด", "ลบ ตัด หรือวางแล้วเลื่อนเสียงส่วนหลังตาม (ปิด = เว้นช่องว่าง)", "ripple")),
      group("แยก",
        tool("split", "แยกคลิป", "แยกคลิปที่หัวอ่านหรือขอบช่วงเลือก", ops.split),
        tool("mute", "แยกช่วงเงียบ", "แยกคลิปตรงช่วงเงียบ", ops.quiet),
        tool("silence", "ตัดเงียบ", "ตัดช่วงเงียบ", ops.trim)),
      group("ปรับคลื่นเสียง",
        tool("fadein", "เฟดเข้า", "เฟดเข้า", () => ops.fade(false)),
        tool("fadeout", "เฟดออก", "เฟดออก", () => ops.fade(true)),
        tool("level", "ปรับดัง", "ปรับความดังให้พอดี", ops.level),
        tool("undo", "กลับเสียง", "เล่นเสียงย้อนหลัง", ops.reverse)),
      group("มิกซ์", tool("plus", "เพิ่มแทร็ก", "เพิ่มแทร็กมิกซ์", () => more.click())))],
    ["คลิป", bar(
      group("เลือก",
        toggle("layers", "หลายคลิป", "เลือกหลายคลิป", () => s.multi, v => s.multi = v),
        tool("manage", "ทั้งหมด", "เลือกทุกคลิป", ops.all)),
      group("จัดคลิป",
        tool("addclip", "ทำสำเนา", "ทำสำเนาคลิป", ops.duplicate),
        tool("trans", "รวมคลิป", "รวมคลิปที่เลือกเป็นคลิปเดียว", ops.join),
        tool("follow", "จับกลุ่ม", "จับกลุ่มคลิปให้ย้ายด้วยกัน", ops.group),
        tool("flip", "เลิกกลุ่ม", "เลิกกลุ่มคลิป", ops.ungroup),
        tool("full", "คืนส่วนที่ย่อ", "ดึงขอบคลิปกลับเต็มต้นฉบับ", ops.untrim),
        clipSpeed),
      group("ความดังเฉพาะจุด", envBtn, tool("remove", "ล้างจุด", "ล้างจุดปรับความดัง", ops.flat)),
      group("สีคลิป", ...COLORS.map(swatch)))],
    ["แยกเสียง", form(
      mk("div", { className: "row" }, btn("แยก 4 ส่วน", () => separate(false), { className: "go" }), btn("แยก ร้อง/ดนตรี", () => separate(true)), s.quality, s.cancel),
      s.saveParts,
      mk("small", { textContent: "ได้ ร้อง กลอง เบส ดนตรีอื่น เป็นแทร็ก กด S ฟังเดี่ยว กด M ปิดเสียง · ประมวลผลในเครื่อง อาจมีเสียงส่วนอื่นปนบ้าง · คุณภาพสูงเหมาะกับคอมพิวเตอร์และคลิปสั้น" }))],
    ["เสียง AI", form(...enhanceRows)],
    ["ปรับเสียง", form(
      mk("div", { className: "row xareset" }, scope, sides, btn("คืนค่าแทร็กนี้", () => resetSound(false)), btn("คืนค่าเดิมทั้งหมด", () => resetSound(true))),
      ...sliders, mk("div", { className: "row" }, comp, cut), mk("small", { textContent: "ได้ยินผลทันทีขณะเล่น และติดไปกับไฟล์ที่บันทึก" }))],
    ["มุมมอง", bar(
      group("ซูม",
        tool("search", "ขยาย", "ขยายไทม์ไลน์", () => zoom(.5)),
        tool("back", "ย่อ", "ย่อไทม์ไลน์", () => zoom(2)),
        tool("ratio", "พอดีจอ", "แสดงทั้งหมด", () => { s.view = null; paint() }),
        tool("keep", "ซูมช่วง", "ขยายเฉพาะช่วงเลือก", () => { if (needRange()) setView(s.range[0], s.range[1] - s.range[0]) })),
      group("แสดง", specBtn,
        tool("sliders", "ความถี่", "วิเคราะห์ความถี่", analyse),
        snapBtn),
      group("พื้นที่ทำงาน",
        ...Object.entries(PRESETS).map(([label, w], i) => tool(["view", "full", "mixer"][i], label, "พื้นที่ทำงาน " + label, () => workspace(w))),
        tool("save", "จำมุมมองนี้", "จำมุมมองปัจจุบันเป็นของฉัน", () => { s.p.mine = { spec: s.p.spec, height: s.p.height }; keep(); s.status.textContent = "จำมุมมองนี้แล้ว" }),
        tool("open", "ของฉัน", "ใช้มุมมองของฉัน", () => s.p.mine ? workspace(s.p.mine) : say("ยังไม่ได้จำมุมมองไว้"))))],
    ["บันทึก", form(
      mk("div", { className: "row" }, s.title, s.artist, s.album, coverBtn, pic),
      mk("div", { className: "row" }, s.format, s.kbps, s.rate),
      mk("div", { className: "row" }, btn("บันทึกในหมวดเสียง", () => save(false), { className: "go" }), btn("ดาวน์โหลด", () => save(true)),
        s.all.length > 1 ? btn("แปลง+ปรับความดังทั้งชุด (" + s.all.length + ")", batch) : null),
      mk("div", { className: "row" }, btn("บันทึกโปรเจกต์", saveProject), btn("เปิดโปรเจกต์", openProject),
        btn("ส่งออกโปรเจกต์", () => busy("กำลังสร้างไฟล์…", async () => download(projectName() + ".xsaudio", pack(s)))), btn("นำเข้าโปรเจกต์", () => projectFile.click()), projectFile),
      mk("div", { className: "row" }, mk("label", {}, mk("input", { type: "checkbox", onchange: e => s.monitor = e.target.checked }), mk("span", { textContent: " ฟังเสียงตัวเองผ่านเอฟเฟกต์ขณะอัด (ใช้หูฟัง)" }))),
      mk("small", { textContent: "โปรเจกต์เก็บทุกแทร็กและคลิปไว้แก้ต่อ · แท็กและรูปปกใส่ได้ในไฟล์ MP3 · ต้นฉบับไม่ถูกแก้" }))]];
  panes[0][1].hidden = false;
  const tabs = panes.map(([label, pane], i) => {
    const b = btn(label, () => { panes.forEach(([, p], k) => { p.hidden = k !== i; tabs[k].setAttribute("aria-selected", k === i) }) }, { className: "xrtab" });
    b.setAttribute("role", "tab"); b.setAttribute("aria-selected", !i);
    return b;
  });
  const tabBar = mk("div", { className: "xrtabs" }, ...tabs); tabBar.setAttribute("role", "tablist");
  s.ruler = mk("canvas", { ariaLabel: "ไม้บรรทัดเวลา" });
  s.scroll = mk("input", { type: "range", min: 0, max: 1000, step: 1, value: 0, hidden: true, ariaLabel: "เลื่อนดูไทม์ไลน์", oninput: () => { const v = view(); s.view = { from: s.scroll.value / 1000 * Math.max(0, total() - v.span), span: v.span }; paint() } });
  /* ลากหัวอ่านได้ทั้งตอนหยุดและตอนเล่น */
  const seek = e => { const r = s.ruler.getBoundingClientRect(), v = view(); s.cursor = clamp(v.from + (e.clientX - r.left) / r.width * v.span, 0, total()); s.range = null; s.run?.seek(s.cursor); paint() };
  let seeking = false;
  s.ruler.onpointerdown = e => { seeking = true; s.ruler.setPointerCapture(e.pointerId); seek(e) };
  s.ruler.onpointermove = e => { if (seeking) seek(e) };
  s.ruler.onpointerup = s.ruler.onpointercancel = () => { seeking = false };
  s.box = mk("div", { id: "xaudio" },
    mk("header", {}, window.xsIcon("mixer"), name, btn("✕", close, { ariaLabel: "ปิด" })),
    tabBar, ...panes.map(p => p[1]), bar1, s.status,
    mk("div", { className: "xatimeline" },
      mk("div", { className: "xaruler" }, btn("＋ เพิ่มแทร็ก", () => more.click()), s.ruler),
      mk("div", { className: "xbody" }, s.list),
      mk("div", { className: "xascroll" }, s.scroll)), more);
  document.body.append(s.box);
  playFace(false); recFace(false);
  await importTrack(file);
  await restoreStems(s, file.name + "|" + file.size);
}
addEventListener("resize", () => { if (S) paint() });
/* คีย์ลัด: เว้นวรรคเล่น/หยุด · กด S ค้างแล้วคลิกเพื่อแยก · Ctrl+Z/Y/X/C/V · Delete */
addEventListener("keydown", e => {
  if (!S) return;
  if (e.key === "Escape") { const m = S.box.querySelector(".xamodal"); return m ? m.remove() : close() }
  if (e.target.matches?.("input[type=text],textarea")) return;
  const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  const run = mod ? { z: e.shiftKey ? redo : undo, y: redo, x: ops.cut, c: ops.copy, v: ops.paste }[k] : k === " " ? () => play() : k === "delete" || k === "backspace" ? ops.remove : null;
  if (run) { e.preventDefault(); e.stopPropagation(); run() } else if (k === "s" || e.code === "KeyS") S.keyS = true;
}, true);
addEventListener("keyup", e => { if (S && (e.key.toLowerCase() === "s" || e.code === "KeyS")) S.keyS = false });
return { open, close,
  state: () => S && { tracks: S.tracks.map(t => ({ name: t.name, gl: t.gl, gr: t.gr, ml: t.ml, mr: t.mr, link: t.link, seconds: trackEnd(t), clips: t.clips.map(c => ({ at: c.at, seconds: dur(c), loud: c.data.map(d => { let sum = 0, n = 0; for (let i = c.a; i < c.z; i += 7, n++) sum += Math.abs(d[i]); return +(sum / (n || 1)).toFixed(3) }), env: c.env.length, envR: (c.envR || []).length, human: c.human, group: c.group, speed: c.speed, color: c.color })) })),
    range: S.range && cur() ? S.range.map(v => v / (trackEnd(cur()) || 1)) : null, cursor: S.cursor, view: S.view, picked: S.picked.size, busy: S.busy, playing: !!S.node, recording: !!S.rec, at: S.at, status: S.status.textContent, saved: S.saved },
  test: { stretch, trimSilence, normalize, wav, mp3, id3, engine, mixdown, splitAt, cutRange, splitSilence, pack, unpack, newClip, newTrack, average } };
})();
