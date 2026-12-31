/* X-Stage Notes · รูปแบบการสุ่มและเสียงเอฟเฟกต์
   ทุกแบบสุ่มผู้โชคดีด้วยโอกาสเท่ากันก่อน (k) แล้วจึงเล่นภาพและเสียงให้ไปจบที่คนนั้น
   ใช้ COL, disc, ac, soundOn จากสคริปต์หลัก (เรียกตอนทำงานเท่านั้น) */
(() => {
"use strict";
const KEY = "xstage-draw-style";
const STYLES = [["wheel", "🎡", "วงล้อ"], ["slot", "🎰", "สล็อต"], ["lamp", "💡", "ไฟวิ่ง"], ["balls", "🎱", "ลูกบอล"], ["cards", "🃏", "เปิดไพ่"], ["race", "🏁", "แข่งวิ่ง"], ["box", "🎁", "ของขวัญ"], ["any", "🎲", "สุ่มแบบ"]];
const DUR = { wheel: 3800, slot: 3800, lamp: 4200, balls: 4400, cards: 4400, race: 5200, box: 3400 };
const RUNNERS = ["🐘", "🐇", "🐢", "🐅", "🐎", "🐈", "🐕", "🐒"];
const tr = s => window.T ? window.T(s) : s;
const INK = "#14233b", TAU = Math.PI * 2;
const canvas = slot => document.querySelector(slot ? "#wheel2" : "#wheel");
const rnd = n => Math.random() * n | 0;
const clamp01 = v => Math.max(0, Math.min(1, v));
const out = q => 1 - Math.pow(1 - q, 3);
const color = (j, n) => COL[(j === n - 1 && n % 10 === 1) ? 5 : j % 10];

let style = "wheel";
try { const v = localStorage.getItem(KEY); if (STYLES.some(s => s[0] === v)) style = v } catch (e) {}
/* รูปแบบที่ใช้จริงบนจอ: "สุ่มแบบ" เปลี่ยนทุกครั้งที่กดสุ่ม */
let live = style === "any" ? "wheel" : style;

/* ---------- เสียง ---------- */
let noiseBuf = null;
function audio() { if (!soundOn) return null; try { ac = ac || new AudioContext(); return ac } catch (e) { return null } }
function tone(f, d, { type = "sine", to = 0, gain = .14, at = 0 } = {}) {
  const c = audio(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + d);
}
function hiss(d, f, { gain = .18, at = 0, to = 0 } = {}) {
  const c = audio(); if (!c) return;
  if (!noiseBuf || noiseBuf.sampleRate !== c.sampleRate) {
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const data = noiseBuf.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = c.createBufferSource(), pass = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at;
  src.buffer = noiseBuf; pass.type = "bandpass"; pass.Q.value = 1.2; pass.frequency.setValueAtTime(f, t); if (to) pass.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
  src.connect(pass).connect(g).connect(c.destination); src.start(t, Math.random() * .5); src.stop(t + d);
}
const SFX = {
  start: () => hiss(.35, 300, { to: 2400, gain: .14 }),
  wheel: () => { tone(1500, .03, { type: "triangle", to: 700, gain: .18 }) },
  slot: () => { tone(330, .05, { type: "square", gain: .07 }); hiss(.03, 3000, { gain: .07 }) },
  lamp: q => tone(440 + 660 * q, .07, { gain: .15 }),
  balls: () => tone(300 + rnd(500), .08, { to: 90, gain: .16 }),
  cards: () => hiss(.11, 1800, { to: 5000, gain: .2 }),
  race: n => { hiss(.05, n % 2 ? 500 : 800, { gain: .28 }); tone(n % 2 ? 130 : 170, .05, { to: 70, gain: .2 }) },
  box: q => { hiss(.07, 180, { gain: .14 + .25 * q }); tone(110, .07, { to: 70, gain: .1 + .1 * q }) },
  whistle: () => { tone(2100, .22, { type: "square", gain: .05 }); tone(2350, .3, { type: "square", gain: .05, at: .06 }) },
  pop: () => { tone(260, .2, { to: 1400, gain: .22 }); hiss(.12, 2500, { gain: .2 }) },
  flip: () => { hiss(.18, 900, { to: 4000, gain: .22 }); tone(880, .15, { at: .12, gain: .1 }) },
  win: () => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, .28, { type: "triangle", at: i * .12, gain: .18 }));
    [784, 1047, 1319].forEach(f => tone(f, .9, { type: "triangle", at: .52, gain: .09 }));
    hiss(1.1, 6500, { at: .52, gain: .14 });
    for (let i = 0; i < 6; i++) tone(2000 + rnd(1800), .08, { at: .6 + i * .1, gain: .05 });
  }
};

/* ---------- ช่วยวาด ---------- */
function panel(c, x, y, w, h, r, fill, stroke, width = 0) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  if (fill) { c.fillStyle = fill; c.fill() }
  if (width) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke() }
}
/* ข้อความกลางจุด ย่อขนาดให้พอดี ยาวเกินจึงตัด */
function text(c, s, x, y, max, size, fill = "#fff") {
  c.fillStyle = fill; c.textAlign = "center"; c.textBaseline = "middle";
  const set = v => c.font = `700 ${v}px Tahoma`;
  set(size); let w = c.measureText(s).width;
  if (w > max) { size = Math.max(Math.min(size, 15), size * max / w * .96); set(size) }
  if (c.measureText(s).width > max) { while (s.length > 2 && c.measureText(s + "…").width > max) s = s.slice(0, -1); s += "…" }
  c.fillText(s, x, y);
}
function emoji(c, s, x, y, size) { c.font = `${size}px sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = INK; c.fillText(s, x, y) }
function empty(c, msg) { c.clearRect(0, 0, 640, 640); text(c, tr(msg), 320, 320, 600, 36, INK) }
/* ป้ายผลลัพธ์ใหญ่ */
function banner(c, label, fill, y, grow = 1) {
  c.save(); c.translate(320, y); c.scale(grow, grow);
  panel(c, -270, -62, 540, 124, 30, fill, "#fff", 8); text(c, label, 0, 2, 490, 64); c.restore();
}

/* ---------- รูปแบบต่าง ๆ: สร้างฉาก แล้ววาดตามความคืบหน้า q (0..1) คืนเลขจังหวะเสียง ---------- */
const slotAt = [0, 0];
const MAKE = {
  wheel(c, list, k, slot, start) {
    const n = list.length, a = TAU / n, from = start % TAU, to = TAU * (slot ? 8 : 6) - (k + .15 + Math.random() * .7) * a;
    return { at: q => { const ang = from + (to - from) * out(q); disc(c, list, ang, ""); return { tick: Math.floor(ang / a), angle: ang } } };
  },
  slot(c, list, k, slot) {
    const n = list.length, from = slotAt[slot] % n, to = n * Math.ceil((slot ? 52 : 38) / n) + k;
    return { at: q => {
      const pos = from + (to - from) * out(q);
      slotAt[slot] = pos % n;
      reel(c, list, pos, q === 1);
      return { tick: Math.floor(pos + .5) };
    } };
  },
  lamp(c, list, k, slot) {
    const n = list.length, steps = n * Math.ceil((slot ? 46 : 34) / n) + k;
    return { at: q => { const s = q === 1 ? steps : Math.floor(steps * (1 - Math.pow(1 - q, 2.4))); tiles(c, list, s % n, q === 1); return { tick: s } } };
  },
  balls(c, list, k) {
    const set = pile(list);
    return { at: (q, ms) => {
      const rise = clamp01((q - .7) / .3);
      tumble(set, q < .7 ? 1.25 : 1 - rise);
      drum(c, set, rise > 0 ? k : -1, out(rise));
      return { tick: q < .7 ? Math.floor(ms / 95) : 0, cue: rise > 0 ? "pop" : "" };
    } };
  },
  cards(c, list, k) {
    const m = Math.min(12, list.length), spot = rnd(m), places = Array.from({ length: m }, (_, i) => i), swaps = [];
    if (m > 1) for (let s = 0; s < 14; s++) { const a = rnd(m); swaps.push([a, (a + 1 + rnd(m - 1)) % m]) }
    let done = 0;
    return { at: q => {
      const mix = clamp01(q / .66) * swaps.length, now = Math.min(swaps.length, Math.floor(mix));
      while (done < now) { const [a, b] = swaps[done++]; for (let i = 0; i < m; i++) places[i] = places[i] === a ? b : places[i] === b ? a : places[i] }
      deal(c, m, places, now < swaps.length ? swaps[now] : null, mix - now, spot, clamp01((q - .68) / .16), clamp01((q - .84) / .16), list[k].label, color(k, list.length));
      return { tick: now, cue: q > .84 ? "flip" : "" };
    } };
  },
  race(c, list, k) {
    const n = list.length, others = list.map((_, i) => i).filter(i => i !== k).sort(() => Math.random() - .5).slice(0, 7), field = [k, ...others].sort(() => Math.random() - .5);
    const runners = field.map((i, lane) => ({ i, lane, end: i === k ? 1 : .68 + Math.random() * .25, wave: 2 + Math.random() * 3, phase: Math.random() * TAU, amp: .05 + Math.random() * .08, face: RUNNERS[(lane + rnd(2) * 3) % RUNNERS.length] }));
    return { at: (q, ms) => {
      const e = q * q * (3 - 2 * q), at = runners.map(r => ({ ...r, p: clamp01(r.end * e + r.amp * Math.sin(r.wave * q * 3 + r.phase) * Math.sin(Math.PI * q)) * (r.i === k ? 1 : .96) }));
      track(c, list, at, q < 1 ? ms : 0, q === 1 ? k : -1, n);
      return { tick: q < .96 ? Math.floor(ms / 120) : 0, cue: q > .96 ? "whistle" : "" };
    } };
  },
  box(c, list, k) {
    return { at: (q, ms) => {
      const open = clamp01((q - .72) / .28), shake = q < .72 ? q / .72 : 0;
      present(c, list, shake, ms, out(open), k);
      return { tick: q < .72 ? Math.floor(Math.pow(q / .72, 1.8) * 26) : 0, cue: open > 0 ? "pop" : "" };
    } };
  }
};

function reel(c, list, pos, done) {
  const n = list.length, H = 126, mid = 320;
  c.clearRect(0, 0, 640, 640);
  panel(c, 30, 96, 580, 448, 40, "#c93b4a", "#8f2733", 8);
  panel(c, 64, 132, 512, 376, 22, "#fff");
  c.save(); c.beginPath(); c.rect(64, 132, 512, 376); c.clip();
  for (let d = -2; d <= 2; d++) {
    const at = Math.floor(pos + .5) + d, j = ((at % n) + n) % n, y = mid + (at - pos) * H;
    panel(c, 80, y - H / 2 + 6, 480, H - 12, 18, color(j, n));
    text(c, list[j].label, 320, y + 2, 440, 62);
  }
  const fade = c.createLinearGradient(0, 132, 0, 508);
  fade.addColorStop(0, "#14233bcc"); fade.addColorStop(.3, "#14233b00"); fade.addColorStop(.7, "#14233b00"); fade.addColorStop(1, "#14233bcc");
  c.fillStyle = fade; c.fillRect(64, 132, 512, 376);
  c.restore();
  panel(c, 70, mid - H / 2, 500, H, 20, "", done ? "#ffd23f" : INK, done ? 12 : 5);
  c.fillStyle = "#ffd23f";
  for (const [x, dir] of [[40, 1], [600, -1]]) { c.beginPath(); c.moveTo(x, mid - 30); c.lineTo(x + 42 * dir, mid); c.lineTo(x, mid + 30); c.fill() }
  emoji(c, "🎰", 320, 56, 64);
}
function tiles(c, list, hit, done) {
  const n = list.length, cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols), w = 592 / cols, h = Math.min(w, 592 / rows), top = (640 - rows * h) / 2;
  c.clearRect(0, 0, 640, 640);
  const box = j => { const r = Math.floor(j / cols), inRow = r === rows - 1 ? n - r * cols : cols; return [(640 - inRow * w) / 2 + (j % cols) * w, top + r * h] };
  const tile = (j, on) => {
    const [x, y] = box(j), pad = on ? (done ? -Math.min(w, h) * .12 : 1) : 6;
    c.save();
    if (on) { c.shadowColor = "#ffd23f"; c.shadowBlur = 34 }
    c.globalAlpha = hit < 0 || on ? 1 : .32;
    panel(c, x + pad, y + pad, w - pad * 2, h - pad * 2, Math.min(22, h / 4), color(j, n), on ? "#ffd23f" : "", on ? 9 : 0);
    c.restore();
    text(c, list[j].label, x + w / 2, y + h / 2 + 1, w - 14 + (on && done ? w * .2 : 0), Math.min(on && done ? 58 : 46, h * .42));
  };
  for (let j = 0; j < n; j++) if (j !== hit) tile(j, false);
  if (hit >= 0) tile(hit, true);
}
/* ลูกบอลในตู้ */
const R = 290;
function pile(list) {
  const n = list.length, r = Math.max(22, Math.min(74, 215 / Math.sqrt(n)));
  return { r, list, balls: list.map((_, j) => { const a = j * 2.399963, d = (R - r) * Math.sqrt((j + .5) / n); return { x: 320 + Math.cos(a) * d, y: 320 + Math.sin(a) * d, vx: (Math.random() - .5) * 30, vy: (Math.random() - .5) * 30 } }) };
}
function tumble(set, power) {
  const limit = R - set.r;
  for (const b of set.balls) {
    b.x += b.vx * power; b.y += b.vy * power; b.vy += .6 * power;
    const dx = b.x - 320, dy = b.y - 320, d = Math.hypot(dx, dy);
    if (d > limit) {
      const nx = dx / d, ny = dy / d, v = b.vx * nx + b.vy * ny;
      b.x = 320 + nx * limit; b.y = 320 + ny * limit;
      if (v > 0) { b.vx -= 2 * v * nx; b.vy -= 2 * v * ny }
      /* เติมแรงให้ลูกที่ช้าลง ตู้จึงคลุกอยู่ตลอด */
      if (Math.hypot(b.vx, b.vy) < 18) { b.vx -= nx * 14 + (Math.random() - .5) * 12; b.vy -= ny * 14 }
    }
  }
}
function ball(c, x, y, r, fill, label) {
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill();
  c.beginPath(); c.arc(x - r * .34, y - r * .38, r * .22, 0, TAU); c.fillStyle = "#ffffff66"; c.fill();
  text(c, label, x, y + 1, r * 1.75, r * .72);
}
function drum(c, set, hit, rise) {
  const n = set.list.length;
  c.clearRect(0, 0, 640, 640);
  c.beginPath(); c.arc(320, 320, R + 8, 0, TAU); c.fillStyle = "#e8f4ff"; c.fill(); c.lineWidth = 14; c.strokeStyle = "#2b6cb0"; c.stroke();
  c.save(); c.globalAlpha = 1 - rise * .75;
  set.balls.forEach((b, j) => { if (j !== hit) ball(c, b.x, b.y, set.r, color(j, n), set.list[j].label) });
  c.restore();
  if (hit >= 0) {
    const b = set.balls[hit], r = set.r + (170 - set.r) * rise;
    c.save(); c.shadowColor = "#ffd23f"; c.shadowBlur = 40 * rise;
    ball(c, b.x + (320 - b.x) * rise, b.y + (320 - b.y) * rise, r, color(hit, n), set.list[hit].label);
    c.restore();
  }
}
/* ไพ่คว่ำ */
function seat(i, m) {
  const cols = m <= 3 ? m : m <= 8 ? Math.ceil(m / 2) : 4, rows = Math.ceil(m / cols), w = Math.min(190, 620 / cols), h = Math.min(w * 1.35, 620 / rows), r = Math.floor(i / cols), inRow = r === rows - 1 ? m - r * cols : cols;
  return { x: 320 - inRow * w / 2 + (i % cols) * w + w / 2, y: 320 - rows * h / 2 + r * h + h / 2, w: w - 16, h: h - 16 };
}
function card(c, x, y, w, h, face, label, fill, sx = 1) {
  c.save(); c.translate(x, y); c.scale(Math.max(.02, sx), 1);
  if (face) { panel(c, -w / 2, -h / 2, w, h, w * .1, "#fff", fill, w * .08); text(c, label, 0, 0, w * .82, w * .36, INK); emoji(c, "⭐", 0, -h * .32, w * .18) }
  else { panel(c, -w / 2, -h / 2, w, h, w * .1, "#2b4c9b", "#fff", 6); panel(c, -w / 2 + 12, -h / 2 + 12, w - 24, h - 24, w * .07, "", "#ffd23f", 3); text(c, "?", 0, 2, w, w * .5, "#ffd23f") }
  c.restore();
}
function deal(c, m, places, swap, t, spot, lift, flip, label, fill) {
  c.clearRect(0, 0, 640, 640);
  const e = t * t * (3 - 2 * t);
  for (let i = 0; i < m; i++) {
    if (i === spot && lift > 0) continue;
    const here = seat(places[i], m);
    let x = here.x, y = here.y;
    if (swap && (places[i] === swap[0] || places[i] === swap[1])) {
      const to = seat(places[i] === swap[0] ? swap[1] : swap[0], m), arc = Math.sin(Math.PI * e) * (places[i] === swap[0] ? -36 : 36);
      x += (to.x - x) * e; y += (to.y - y) * e + arc;
    }
    c.globalAlpha = 1 - lift * .65;
    card(c, x, y, here.w, here.h, false, "", fill);
    c.globalAlpha = 1;
  }
  if (lift > 0) {
    const s = seat(places[spot], m), k = out(lift), w = s.w + (330 - s.w) * k, h = s.h + (440 - s.h) * k;
    card(c, s.x + (320 - s.x) * k, s.y + (320 - s.y) * k, w, h, flip > .5, label, fill, Math.abs(1 - flip * 2));
  }
}
/* ลู่วิ่ง */
function track(c, list, runners, ms, hit, total) {
  const lanes = runners.length, h = Math.min(100, 560 / lanes), top = (640 - lanes * h) / 2, X0 = 46, X1 = 566;
  c.clearRect(0, 0, 640, 640);
  for (const r of runners) {
    const y = top + r.lane * h;
    panel(c, 8, y + 3, 624, h - 6, 14, r.i === hit ? "#ffe47a" : r.lane % 2 ? "#e3f2e1" : "#d3ecd0");
    text(c, list[r.i].label, 320, y + h / 2, 420, Math.min(30, h * .38), "#14233b99");
  }
  for (let row = 0; row * 16 < lanes * h; row++) for (let col = 0; col < 2; col++) { c.fillStyle = (row + col) % 2 ? "#fff" : INK; c.fillRect(X1 + 14 + col * 16, top + row * 16, 16, Math.min(16, lanes * h - row * 16)) }
  for (const r of runners) {
    const x = X0 + (X1 - X0) * r.p, y = top + r.lane * h + h / 2 - (ms ? Math.abs(Math.sin(ms / 90 + r.phase)) * h * .14 : 0), size = Math.min(62, h * .78);
    c.save(); c.translate(x, y); c.scale(-1, 1); emoji(c, r.face, 0, 0, size); c.restore();
  }
  if (hit >= 0) banner(c, "🏆 " + list[hit].label, color(hit, total), top > 90 ? top / 2 + 6 : 70, .86);
}
/* กล่องของขวัญ */
function present(c, list, shake, ms, open, k) {
  c.clearRect(0, 0, 640, 640);
  const wob = shake ? Math.sin(ms / 38) * shake * .09 : 0, hop = shake ? Math.abs(Math.sin(ms / 110)) * shake * 26 : 0;
  if (open > 0) {
    c.save(); c.translate(320, 330); c.rotate(open * .5);
    for (let i = 0; i < 14; i++) { c.rotate(TAU / 14); c.beginPath(); c.moveTo(0, 0); c.lineTo(-44 * open, -330 * open); c.lineTo(44 * open, -330 * open); c.fillStyle = "#ffd23f55"; c.fill() }
    c.restore();
  }
  c.save(); c.translate(320, 560 - hop); c.rotate(wob);
  panel(c, -170, -270, 340, 270, 18, "#e5484d"); panel(c, -36, -270, 72, 270, 4, "#ffd23f");
  c.save(); c.translate(open * 190, -open * 300); c.rotate(open * 1.1);
  panel(c, -196, -336, 392, 76, 16, "#c93b4a"); panel(c, -40, -336, 80, 76, 4, "#ffd23f");
  emoji(c, "🎀", 0, -360, 96);
  c.restore(); c.restore();
  if (open > 0) banner(c, list[k].label, color(k, list.length), 440 - 250 * open, .4 + .6 * open);
  else if (!shake) text(c, list.length + " " + tr("รายการ"), 320, 130, 560, 44, INK);
}

/* ---------- ภาพตอนยังไม่สุ่ม ---------- */
function idle(slot, list, msg, angle) {
  const node = canvas(slot), c = node.getContext("2d"), n = list.length;
  chips();
  if (live === "wheel") return disc(c, list, angle, tr(msg));
  if (!n) return empty(c, msg);
  if (live === "slot") reel(c, list, Math.round(slotAt[slot]) % n, false);
  else if (live === "lamp") tiles(c, list, -1, false);
  else if (live === "balls") drum(c, pile(list), -1, 0);
  else if (live === "cards") { const m = Math.min(12, n); deal(c, m, Array.from({ length: m }, (_, i) => i), null, 0, 0, 0, 0, "", "") }
  else if (live === "race") { const m = Math.min(8, n); track(c, list, Array.from({ length: m }, (_, i) => ({ i, lane: i, p: 0, phase: 0, face: RUNNERS[i % RUNNERS.length] })), 0, -1, n) }
  else present(c, list, 0, 0, 0, 0);
}

/* ---------- เริ่มสุ่ม ---------- */
/* เลือกรูปแบบของรอบนี้ เรียกครั้งเดียวต่อการกดสุ่ม ก่อน plan */
function begin() {
  if (style === "any") { const all = Object.keys(MAKE).filter(id => id !== live); live = all[rnd(all.length)] }
  else live = style;
  SFX.start();
  return { dur: DUR[live], id: live };
}
function plan(slot, list, angle) {
  const c = canvas(slot).getContext("2d"), k = rnd(list.length), scene = MAKE[live](c, list, k, slot, angle);
  let last = null, cued = false;
  return { k, frame(q, ms) {
    const s = scene.at(q, ms);
    /* สองชุดพร้อมกันให้มีเสียงจังหวะชุดเดียว จนชุดแรกจบ */
    if (s.tick !== last) { if (last !== null && q < 1 && (!slot || canvas(0).dataset.q === "1")) SFX[live](live === "race" ? s.tick : q); last = s.tick }
    if (s.cue && !cued) { cued = true; SFX[s.cue]() }
    canvas(slot).dataset.q = q >= 1 ? "1" : "0";
    return s;
  } };
}

/* ---------- ปุ่มเลือกรูปแบบ ---------- */
let bar = null;
function chips() {
  if (bar) return;
  const css = document.createElement("style");
  css.textContent = `#dstyles{display:flex;flex-wrap:nowrap;gap:6px;overflow-x:auto;padding:2px 0 4px;scrollbar-width:none}#dstyles::-webkit-scrollbar{display:none}
#dstyles button{flex:1 0 60px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;min-height:50px;padding:3px 4px!important;font-size:12px;line-height:1.25;white-space:nowrap}
#dstyles button b{font-size:21px;font-weight:400;line-height:1.15}
#dstyles button[aria-pressed=true]{border-color:var(--brand,#2b6cb0);box-shadow:0 0 0 2px var(--brand,#2b6cb0) inset;font-weight:700}
aside.wide #dstyles{flex-wrap:wrap;justify-content:center}aside.wide #dstyles button{flex:0 0 76px}
@media(max-width:600px){aside.wide #dstyles button{flex:0 0 calc(25% - 6px)}}
aside.wide #wheel{width:min(90vw,max(220px,calc(100vh - 340px)))}
aside.wide #wheels.pair canvas{width:min(48%,max(150px,calc(100vh - 380px)))!important}`;
  document.head.append(css);
  bar = document.createElement("div"); bar.id = "dstyles"; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "รูปแบบการสุ่ม");
  for (const [id, icon, name] of STYLES) {
    const b = document.createElement("button"), pic = document.createElement("b"), label = document.createElement("span");
    b.type = "button"; b.dataset.style = id; pic.textContent = icon; pic.setAttribute("aria-hidden", "true"); label.textContent = name;
    b.append(pic, label);
    b.onclick = () => {
      if (document.querySelector("#spin").disabled) return;
      style = id; live = id === "any" ? live : id;
      try { localStorage.setItem(KEY, id) } catch (e) {}
      mark(); tone(660, .06, { to: 990 });
      document.querySelector("#result").textContent = "";
      window.wheel();
    };
    bar.append(b);
  }
  document.querySelector("#wheels").before(bar);
  mark();
}
function mark() { for (const b of bar.children) b.setAttribute("aria-pressed", String(b.dataset.style === style)) }
/* ปิดปุ่มรูปแบบระหว่างสุ่ม */
const lock = on => { if (bar) for (const b of bar.children) b.disabled = on };

window.XDraw = { idle, begin, plan, lock, win: () => SFX.win(), styles: () => STYLES.map(s => s[0]) };
})();
