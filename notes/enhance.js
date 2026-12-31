/* X-Stage Notes · ปรับคุณภาพเสียงเพลงจาก AI ในเครื่อง (ทำงานเป็น worker หรือเรียกตรงก็ได้)
   กติกา: ไม่แก้ข้อมูลต้นฉบับ ความยาว คีย์ และจังหวะคงเดิม ไม่มีการสุ่ม ปิดแต่ละส่วนได้ ความดังเฉลี่ยเท่าต้นฉบับ */
(() => {
"use strict";
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), db = v => Math.pow(10, v / 20);

/* ---------- ตัวกรอง biquad (สูตร RBJ) ---------- */
function biquad(d, rate, type, hz, gain = 0, q = .707) {
  const w = 2 * Math.PI * Math.min(hz, rate * .45) / rate, cos = Math.cos(w), al = Math.sin(w) / (2 * q), A = Math.pow(10, gain / 40), r = 2 * Math.sqrt(A) * al;
  const [b0, b1, b2, a0, a1, a2] = type === "low" ? [(1 - cos) / 2, 1 - cos, (1 - cos) / 2, 1 + al, -2 * cos, 1 - al]
    : type === "high" ? [(1 + cos) / 2, -1 - cos, (1 + cos) / 2, 1 + al, -2 * cos, 1 - al]
    : type === "peak" ? [1 + al * A, -2 * cos, 1 - al * A, 1 + al / A, -2 * cos, 1 - al / A]
    : [A * (A + 1 - (A - 1) * cos + r), 2 * A * (A - 1 - (A + 1) * cos), A * (A + 1 - (A - 1) * cos - r), A + 1 + (A - 1) * cos + r, -2 * (A - 1 + (A + 1) * cos), A + 1 + (A - 1) * cos - r];
  const out = new Float32Array(d.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < d.length; i++) { const x = d[i], y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; out[i] = y }
  return out;
}
const rms = d => { let s = 0; for (let i = 0; i < d.length; i++) s += d[i] * d[i]; return Math.sqrt(s / (d.length || 1)) };

/* ---------- FFT ---------- */
const tables = new Map();
function table(n) {
  let t = tables.get(n); if (t) return t;
  const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2), rev = new Uint32Array(n), win = new Float64Array(n), bits = Math.log2(n);
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = -Math.sin(2 * Math.PI * i / n) }
  for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); rev[i] = r; win[i] = .5 - .5 * Math.cos(2 * Math.PI * i / n) }
  tables.set(n, t = { cos, sin, rev, win }); return t;
}
function fft(re, im, { cos, sin, rev }) {
  const n = re.length;
  for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let v = re[i]; re[i] = re[j]; re[j] = v; v = im[i]; im[i] = im[j]; im[j] = v } }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1, step = n / size;
    for (let i = 0; i < n; i += size) for (let j = i, k = 0; j < i + half; j++, k += step) {
      const x = re[j + half] * cos[k] - im[j + half] * sin[k], y = re[j + half] * sin[k] + im[j + half] * cos[k];
      re[j + half] = re[j] - x; im[j + half] = im[j] - y; re[j] += x; im[j] += y;
    }
  }
}

/* ---------- ความดัง (ITU-R BS.1770 LUFS) และยอดเสียงจริง (True Peak) ---------- */
function loudness(data, rate) {
  const n = data[0].length; if (!n) return -Infinity;
  /* ตัวกรอง K-weighting สองชั้น คำนวณตามอัตราสุ่มจริง */
  const K1 = Math.tan(Math.PI * 1681.974450955533 / rate), Q1 = .7071752369554196, Vh = Math.pow(10, 3.999843853973347 / 20), Vb = Math.pow(Vh, .4996667741545416), A1 = 1 + K1 / Q1 + K1 * K1;
  const b0 = (Vh + Vb * K1 / Q1 + K1 * K1) / A1, b1 = 2 * (K1 * K1 - Vh) / A1, b2 = (Vh - Vb * K1 / Q1 + K1 * K1) / A1, a1 = 2 * (K1 * K1 - 1) / A1, a2 = (1 - K1 / Q1 + K1 * K1) / A1;
  const K2 = Math.tan(Math.PI * 38.13547087602444 / rate), Q2 = .5003270373238773, A2 = 1 + K2 / Q2 + K2 * K2, c1 = 2 * (K2 * K2 - 1) / A2, c2 = (1 - K2 / Q2 + K2 * K2) / A2;
  const hop = Math.max(1, Math.round(rate * .1)), count = Math.ceil(n / hop), sum = new Float64Array(count);
  for (const d of data) {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0;
    for (let i = 0; i < n; i++) {
      const x = d[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2, z = y - 2 * y1 + y2 - c1 * z1 - c2 * z2;
      x2 = x1; x1 = x; y2 = y1; y1 = y; z2 = z1; z1 = z; sum[(i / hop) | 0] += z * z;
    }
  }
  /* ช่วงละ 400 ms เลื่อนทีละ 100 ms ตัดช่วงเงียบสองรอบตามมาตรฐาน */
  const blocks = [], full = Math.floor(n / hop);
  for (let i = 0; i + 4 <= full; i++) blocks.push((sum[i] + sum[i + 1] + sum[i + 2] + sum[i + 3]) / (hop * 4));
  if (!blocks.length) { let s = 0; for (const v of sum) s += v; blocks.push(s / n) }
  const lk = z => -.691 + 10 * Math.log10(z), mean = list => list.reduce((s, z) => s + z, 0) / list.length;
  const loud = blocks.filter(z => z > 0 && lk(z) > -70); if (!loud.length) return -Infinity;
  const gate = lk(mean(loud)) - 10;
  return lk(mean(loud.filter(z => lk(z) > gate)));
}
/* ประมาณค่าระหว่างตัวอย่าง 4 เท่า (sinc หน้าต่าง Hann 32 จุด) */
const TAPS = 32, BACK = TAPS / 2 - 1;
const PHASES = [1, 2, 3].map(p => {
  const t = []; let s = 0;
  for (let k = -BACK; k <= TAPS / 2; k++) { const u = k - p / 4, w = .5 + .5 * Math.cos(Math.PI * u / (TAPS / 2 + .5)), v = Math.sin(Math.PI * u) / (Math.PI * u) * w; t.push(v); s += v }
  return Float32Array.from(t, v => v / s);
});
function between(d, i) {
  let top = 0;
  const lo = Math.max(0, BACK - i), hi = Math.min(TAPS, d.length - i + BACK), at = i - BACK;
  for (const t of PHASES) { let v = 0; for (let k = lo; k < hi; k++) v += d[at + k] * t[k]; v = Math.abs(v); if (v > top) top = v }
  return top;
}
function peakLinear(data) {
  let top = 0;
  for (const d of data) for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > top) top = v }
  const near = top * .6;
  for (const d of data) for (let i = 0; i < d.length - 1; i++) if (Math.abs(d[i]) > near || Math.abs(d[i + 1]) > near) { const v = between(d, i); if (v > top) top = v }
  return top;
}
const truePeak = data => 20 * Math.log10(peakLinear(data) || 1e-9);
/* คุมยอดเสียงจริงไม่ให้เกินเพดาน: ลดเฉพาะช่วงยอด มองล่วงหน้า 1.5 ms ปล่อยคืนนุ่มนวล */
function limit(x, rate, ceiling = -1) {
  const C = Math.pow(10, ceiling / 20) * .998, n = x[0].length, need = new Float32Array(n).fill(1);
  let any = false;
  for (const d of x) for (let i = 0; i < n; i++) {
    let p = Math.abs(d[i]);
    if (p > C * .5 || (i + 1 < n && Math.abs(d[i + 1]) > C * .5)) p = Math.max(p, between(d, i));
    if (p > C) { const g = C / p; any = true; for (let j = i; j <= Math.min(n - 1, i + 1); j++) if (g < need[j]) need[j] = g }
  }
  if (!any) return x;
  const L = Math.max(1, Math.round(rate * .0015)), low = new Float32Array(n), queue = new Int32Array(n);
  let head = 0, tail = 0;
  for (let i = n - 1; i >= 0; i--) {
    while (tail > head && need[queue[tail - 1]] >= need[i]) tail--;
    queue[tail++] = i;
    while (queue[head] > i + L) head++;
    low[i] = need[queue[head]];
  }
  const release = 1 - Math.exp(-1 / (rate * .06));
  let held = low[0];
  for (let i = 0; i < n; i++) low[i] = held = low[i] < held ? low[i] : held + (low[i] - held) * release;
  let sum = low[0] * (L + 1);
  for (let i = 0; i < n; i++) {
    sum += low[i] - (i - L - 1 >= 0 ? low[i - L - 1] : low[0]);
    const g = Math.min(1, sum / (L + 1));
    for (const d of x) d[i] *= g;
  }
  return x;
}

/* ---------- ปรับตามความถี่: เสียงโลหะ เสียงแข็งแหลม เสียง ส ซ ช และเสียงอื้อขุ่น (ไม่มีดีเลย์) ---------- */
function spectral(data, rate, p) {
  const N = rate > 24000 ? 2048 : 1024, hop = N / 4, half = N / 2, t = table(N), n = data[0].length;
  const L = data[0], R = data[1] || data[0], outL = new Float32Array(n), outR = data[1] ? new Float32Array(n) : null;
  const re = new Float64Array(N), im = new Float64Array(N), m = new Float64Array(half + 1), sum = new Float64Array(half + 2), g = new Float64Array(half + 1), held = new Float64Array(half + 1).fill(1);
  const bin = hz => clamp(Math.round(hz * N / rate), 1, half);
  const mean = (a, b) => (sum[bin(b) + 1] - sum[bin(a)]) / (bin(b) - bin(a) + 1);
  const cut = (a, b, amount) => { const i0 = bin(a), i1 = bin(b), edge = Math.max(2, Math.round((i1 - i0) * .15)); for (let k = i0; k <= i1; k++) { const s = Math.min(1, (k - i0 + 1) / edge, (i1 - k + 1) / edge); g[k] *= db(-amount * s) } };
  const a0 = bin(1500), a1 = bin(Math.min(14000, rate * .45));
  for (let start = hop - N; start < n; start += hop) {
    for (let i = 0; i < N; i++) { const j = start + i, w = j >= 0 && j < n ? t.win[i] : 0; re[i] = w ? L[j] * w : 0; im[i] = w ? R[j] * w : 0 }
    fft(re, im, t);
    for (let k = 0; k <= half; k++) { const q = (N - k) % N; m[k] = Math.sqrt((re[k] * re[k] + im[k] * im[k] + re[q] * re[q] + im[q] * im[q]) / 4); sum[k + 1] = sum[k] + m[k]; g[k] = 1 }
    if (p.artifact) for (let k = a0; k <= a1; k++) {
      const w = Math.max(3, Math.round(k * .12)), i0 = Math.max(0, k - w), i1 = Math.min(half, k + w), top = (sum[i1 + 1] - sum[i0]) / (i1 - i0 + 1) * 1.5;
      if (m[k] > top && top > 1e-7) g[k] = Math.max(.35, Math.pow(top / m[k], Math.min(1, p.artifact)));
    }
    const mid = mean(300, 2000) + 1e-9;
    if (p.smooth) { const r = mean(2500, 5500) / mid; if (r > .4) cut(2500, 5500, Math.min(6, 20 * Math.log10(r / .4)) * p.smooth) }
    if (p.deess) { const r = mean(5000, 10000) / (mean(300, 4000) + 1e-9); if (r > .5) cut(5000, 10000, Math.min(8, 20 * Math.log10(r / .5)) * p.deess) }
    if (p.balance) { const r = mean(180, 500) / (mean(500, 2000) + 1e-9); if (r > 2.2) cut(180, 500, Math.min(5, 20 * Math.log10(r / 2.2)) * p.balance) }
    for (let k = 0; k <= half; k++) {
      const v = held[k] += (g[k] - held[k]) * (g[k] < held[k] ? .7 : .35), q = (N - k) % N;
      re[k] *= v; im[k] *= v; if (q !== k) { re[q] *= v; im[q] *= v }
    }
    for (let i = 0; i < N; i++) im[i] = -im[i];
    fft(re, im, t);
    for (let i = Math.max(0, -start); i < N && start + i < n; i++) { const w = t.win[i] / (N * 1.5); outL[start + i] += re[i] * w; if (outR) outR[start + i] -= im[i] * w }
  }
  return outR ? [outL, outR] : [outL];
}

/* ---------- ปรับตามเวลา ---------- */
/* ให้จังหวะตี ดีด เคาะ ชัดขึ้น โดยเร่งเฉพาะช่วงหัวเสียง */
function transient(x, rate, k) {
  const n = x[0].length, a = v => Math.exp(-1 / (rate * v));
  const fu = a(.001), fd = a(.06), su = a(.025), sd = a(.2), release = a(.012), ahead = Math.round(rate * .003);
  const gain = new Float32Array(n);
  let fast = 0, slow = 0, now = 1;
  for (let i = 0; i < n; i++) {
    let v = 0; for (const d of x) v = Math.max(v, Math.abs(d[i]));
    fast = v + (fast - v) * (v > fast ? fu : fd); slow = v + (slow - v) * (v > slow ? su : sd);
    const want = 1 + k * .6 * clamp(fast / (slow + 1e-5) - 1, 0, 1);
    now = want > now ? want : want + (now - want) * release;
    gain[i] = now;
  }
  /* มองล่วงหน้าเล็กน้อย ให้หัวเสียงได้รับการเร่งครบ (ตำแหน่งเสียงไม่เลื่อน) */
  for (let i = 0; i < n; i++) { const g = gain[Math.min(n - 1, i + ahead)]; for (const d of x) d[i] *= g }
}
/* คืนน้ำหนักหนัก–เบา: ท่อนที่ดังกว่าเฉลี่ยดังขึ้นอีกเล็กน้อย ท่อนเบาเบาลง (ไม่เกิน ±2.5 dB) */
function dynamics(x, rate, k) {
  const n = x[0].length, block = Math.max(64, Math.round(rate * .05)), count = Math.ceil(n / block), level = new Float64Array(count);
  let total = 0;
  for (let b = 0; b < count; b++) { let s = 0, c = 0; for (const d of x) for (let i = b * block; i < Math.min(n, (b + 1) * block); i++, c++) s += d[i] * d[i]; level[b] = Math.sqrt(s / (c || 1)); total += s / (c || 1) }
  const ref = Math.sqrt(total / count) || 1;
  const gain = Array.from(level, v => v < ref * .02 ? 1 : clamp(Math.pow(v / ref, .25 * k), db(-2.5), db(2.5)));
  for (let pass = 0; pass < 2; pass++) for (let b = 1; b < count; b++) gain[b] = gain[b - 1] + (gain[b] - gain[b - 1]) * .4;
  for (let i = 0; i < n; i++) { const p = i / block - .5, b = clamp(Math.floor(p), 0, count - 1), c = Math.min(count - 1, b + 1), f = clamp(p - b, 0, 1), v = gain[b] + (gain[c] - gain[b]) * f; for (const d of x) d[i] *= v }
}
/* เติมฮาร์มอนิกย่านสูงที่หายไป (เช่นไฟล์ MP3 ที่ถูกตัดยอดเสียง) */
function restore(d, rate, k) {
  if (rate < 30000) return d;
  const band = biquad(biquad(d, rate, "high", 4000), rate, "high", 4000), h = new Float32Array(d.length);
  for (let i = 0; i < d.length; i++) h[i] = band[i] * (band[i] + Math.abs(band[i]));
  const air = biquad(biquad(h, rate, "high", 10000), rate, "high", 10000), a = rms(band), b = rms(air);
  const add = b ? a / b * .12 * k : 0, out = new Float32Array(d.length);
  for (let i = 0; i < d.length; i++) out[i] = d[i] + air[i] * add;
  return out;
}
/* เสียงสะท้อนช่วงต้นของห้อง (ไม่เลื่อนเสียงหลัก) */
function room(x, rate, k) {
  const taps = [[.0071, .09], [.0113, .075], [.0173, .06], [.0231, .048], [.0317, .036], [.0433, .026]].map(([s, g]) => [Math.round(s * rate), g * k]);
  const wet = x.map(d => biquad(biquad(d, rate, "low", 4500), rate, "high", 200));
  x.forEach((d, c) => { for (const [t, g] of taps) { const from = x.length > 1 ? wet[(t & 1) ? 1 - c : c] : wet[0], shift = t + c * 41; for (let i = shift; i < d.length; i++) d[i] += from[i - shift] * g } });
}
/* แก้เสียงหักล้างกันระหว่างซ้ายขวา: กลับเฟสเมื่อสวนทางกันชัดเจน และให้เสียงทุ้มอยู่ตรงกลาง */
function correlation(x) {
  if (x.length < 2) return 1;
  let lr = 0, ll = 0, rr = 0;
  for (let i = 0; i < x[0].length; i++) { const l = x[0][i], r = x[1][i]; lr += l * r; ll += l * l; rr += r * r }
  return ll && rr ? lr / Math.sqrt(ll * rr) : 1;
}
/* ซ้ายขวาเหลื่อมเวลากันเล็กน้อย (ไม่เกิน 2 ms) ทำให้เสียงหายเมื่อรวมเป็นโมโน
   คืนจำนวนตัวอย่างที่ต้องเลื่อนข้างขวา หรือ 0 ถ้าไม่ชัดเจนพอ */
function offset(x, rate) {
  if (x.length < 2) return 0;
  const n = x[0].length, D = Math.round(rate * .002), size = Math.min(n - 2 * D, 200000);
  if (size < 1000) return 0;
  const from = Math.max(D, Math.floor((n - size) / 2)), L = x[0], R = x[1];
  let ll = 0; for (let i = from; i < from + size; i++) ll += L[i] * L[i];
  const at = lag => { let lr = 0, rr = 0; for (let i = from; i < from + size; i++) { const r = R[i + lag]; lr += L[i] * r; rr += r * r } return ll && rr ? lr / Math.sqrt(ll * rr) : 0 };
  const zero = at(0); let best = 0, top = zero;
  if (zero > .6) return 0;
  for (let lag = -D; lag <= D; lag++) { const v = at(lag); if (v > top) { top = v; best = lag } }
  return top > .7 && top - zero > .3 ? best : 0;
}
/* บางท่อนกลับเฟส (ซ้ายขวาสวนทางกันชัดเจน) กลับเฉพาะท่อนนั้น ต่อรอยนุ่ม 10 ms */
function polarity(x, rate) {
  const n = x[0].length, size = Math.max(64, Math.round(rate * .5)), sign = [];
  for (let at = 0; at < n; at += size) {
    let lr = 0, ll = 0, rr = 0;
    for (let i = at; i < Math.min(n, at + size); i++) { const l = x[0][i], r = x[1][i]; lr += l * r; ll += l * l; rr += r * r }
    sign.push(ll > 1e-6 && rr > 1e-6 && lr / Math.sqrt(ll * rr) < -.6 ? -1 : 1);
  }
  if (!sign.includes(-1)) return;
  const fade = Math.max(1, Math.round(rate * .01)), step = 2 / fade;
  let now = sign[0];
  for (let i = 0; i < n; i++) { const want = sign[(i / size) | 0]; now = want > now ? Math.min(want, now + step) : Math.max(want, now - step); x[1][i] *= now }
}
function sides(x, run) {
  const n = x[0].length, mid = new Float32Array(n), side = new Float32Array(n);
  for (let i = 0; i < n; i++) { mid[i] = (x[0][i] + x[1][i]) / 2; side[i] = (x[0][i] - x[1][i]) / 2 }
  const s = run(side);
  for (let i = 0; i < n; i++) { x[0][i] = mid[i] + s[i]; x[1][i] = mid[i] - s[i] }
}

/* ---------- รวมทุกส่วน: parts = { ชื่อส่วน: ความแรง 0..1.5 } ---------- */
function render(data, rate, parts) {
  const p = parts || {}, on = Object.keys(p).some(k => p[k] > 0), n = data[0].length;
  let x = data.map(d => d.slice());
  if (!on || n < 64) return x;
  if (p.phase && x.length > 1) {
    if (correlation(x) < -.2) for (let i = 0; i < n; i++) x[1][i] = -x[1][i];
    else polarity(x, rate);
    const lag = offset(x, rate);
    if (lag) { const from = x[1].slice(); for (let i = 0; i < n; i++) x[1][i] = from[i + lag] || 0 }
    sides(x, s => { const hi = biquad(biquad(s, rate, "high", 120), rate, "high", 120), k = Math.min(1, p.phase); for (let i = 0; i < n; i++) hi[i] = s[i] * (1 - k) + hi[i] * k; return hi });
  }
  if (p.artifact || p.smooth || p.deess || p.balance) x = spectral(x, rate, p);
  if (p.restore) x = x.map(d => restore(d, rate, p.restore));
  if (p.transient) transient(x, rate, p.transient);
  if (p.dynamics) dynamics(x, rate, p.dynamics);
  if (p.presence) x = x.map(d => biquad(d, rate, "peak", 3000, 3 * p.presence, .9));
  if (p.warmth) {
    const drive = 1 + .8 * p.warmth;
    x = x.map(d => { const y = biquad(d, rate, "shelf", 240, 2.5 * p.warmth); for (let i = 0; i < n; i++) y[i] = Math.tanh(y[i] * drive) / drive; return y });
  }
  if (p.stereo && x.length > 1) sides(x, s => { const hi = biquad(s, rate, "high", 250); for (let i = 0; i < n; i++) hi[i] = s[i] + hi[i] * .4 * p.stereo; return hi });
  if (p.room) room(x, rate, p.room);
  /* ความดัง (LUFS) เท่าต้นฉบับ เพื่อเทียบ A/B ได้ยุติธรรม และยอดเสียงจริงไม่เกิน -1 dBTP กันเสียงแตก */
  const target = loudness(data, rate), gain = amount => { if (amount !== 1) for (const d of x) for (let i = 0; i < n; i++) d[i] *= amount };
  let now = loudness(x, rate);
  if (isFinite(target) && isFinite(now)) gain(Math.pow(10, (target - now) / 20));
  limit(x, rate);
  now = loudness(x, rate);
  if (isFinite(target) && isFinite(now) && target - now > .2) { gain(Math.pow(10, Math.min(3, target - now) / 20)); limit(x, rate); now = loudness(x, rate) }
  /* ถ้าต้นฉบับดังจนปรับให้เท่าไม่ได้ ตอนเทียบ A/B จะลดต้นฉบับลงให้เท่ากันแทน */
  x.ab = isFinite(target) && isFinite(now) && target - now > .1 ? +Math.pow(10, (now - target) / 20).toFixed(4) : 1;
  x.meter = { from: target, to: now, peakFrom: truePeak(data), peakTo: truePeak(x) };
  return x;
}

/* ---------- วิเคราะห์ ---------- */
function analyze(data, rate) {
  const N = rate > 24000 ? 2048 : 1024, half = N / 2, t = table(N), n = data[0].length, L = data[0], R = data[1] || data[0];
  const re = new Float64Array(N), im = new Float64Array(N), long = new Float64Array(half + 1), sib = [];
  const bin = hz => clamp(Math.round(hz * N / rate), 1, half), band = (m, a, b) => { let s = 0; for (let k = bin(a); k <= bin(b); k++) s += m[k]; return s / (bin(b) - bin(a) + 1) };
  const step = Math.max(N, Math.floor(n / 400)), m = new Float64Array(half + 1);
  let peaky = 0, frames = 0;
  for (let at = 0; at + N <= n; at += step) {
    for (let i = 0; i < N; i++) { re[i] = L[at + i] * t.win[i]; im[i] = R[at + i] * t.win[i] }
    fft(re, im, t);
    for (let k = 0; k <= half; k++) { const q = (N - k) % N; m[k] = Math.sqrt((re[k] * re[k] + im[k] * im[k] + re[q] * re[q] + im[q] * im[q]) / 4) }
    if (band(m, 100, 8000) < 1e-3) continue;
    frames++;
    for (let k = 0; k <= half; k++) long[k] += m[k];
    sib.push(band(m, 5000, 10000) / (band(m, 300, 4000) + 1e-9));
    let over = 0, all = 0;
    for (let k = bin(2000); k <= bin(12000); k++) { const w = Math.max(3, Math.round(k * .12)); let s = 0, c = 0; for (let j = k - w; j <= Math.min(half, k + w); j++, c++) s += m[j]; over += Math.max(0, m[k] - s / c * 1.5); all += m[k] }
    peaky += all ? over / all : 0;
  }
  if (!frames) return { silent: true };
  for (let k = 0; k <= half; k++) long[k] /= frames;
  sib.sort((a, b) => a - b);
  const ref = band(long, 1000, 4000);
  let top = half; while (top > 1 && band(long, (top - 6) * rate / N, top * rate / N) < ref * .01) top -= 4;
  let peak = 0; for (const d of data) for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]));
  const level = Math.hypot(...data.map(rms)) / Math.sqrt(data.length);
  let side = 0, mid = 0; if (data.length > 1) for (let i = 0; i < n; i += 7) { side += (L[i] - R[i]) ** 2; mid += (L[i] + R[i]) ** 2 }
  return {
    silent: false, stereo: data.length > 1, rate,
    harsh: band(long, 2500, 5500) / (band(long, 300, 2000) + 1e-9), sib: sib[Math.floor(sib.length * .95)],
    mud: band(long, 180, 500) / (band(long, 500, 2000) + 1e-9), peaky: peaky / frames, cutoff: Math.round(top * rate / N),
    crest: 20 * Math.log10((peak || 1e-9) / (level || 1e-9)), corr: correlation(data), width: mid ? Math.sqrt(side / mid) : 0,
    lag: offset(data, rate), lufs: loudness(data, rate), peak: truePeak(data),
  };
}

/* ---------- โหมดสำเร็จรูป ---------- */
const PARTS = [["artifact", "ลดเสียงโลหะ/สังเคราะห์"], ["smooth", "ลดเสียงแข็งแหลม"], ["deess", "ลดเสียง ส ซ ช"], ["warmth", "เพิ่มความอุ่น"], ["dynamics", "น้ำหนักหนัก–เบา"], ["restore", "ฟื้นย่านเสียงสูง"],
  ["balance", "ลดเสียงอื้อขุ่น"], ["transient", "จังหวะตีดีดชัด"], ["presence", "เพิ่มความชัด"], ["stereo", "มิติสเตอริโอ"], ["phase", "แก้เฟสหักล้าง"], ["room", "บรรยากาศห้อง"]];
const MODES = [
  ["auto", "Auto Smart · วิเคราะห์เอง", null],
  ["human", "Natural Human · เสียงร้อง", { artifact: .8, smooth: .6, deess: .6, warmth: .6, dynamics: .4, room: .35 }],
  ["instrument", "Real Instrument · เครื่องดนตรี", { transient: .8, warmth: .4, balance: .4, dynamics: .5, restore: .4, stereo: .3 }],
  ["live", "Live Band · วงดนตรีสด", { transient: .5, stereo: .8, room: 1, dynamics: .5, warmth: .3 }],
  ["warm", "Warm Studio · ห้องอัดอบอุ่น", { warmth: 1, smooth: .4, deess: .3, room: .25 }],
  ["repair", "AI Repair · ซ่อมเสียง AI", { artifact: 1, smooth: .7, deess: .6, restore: .6, phase: 1, balance: .4 }],
  ["karaoke", "Karaoke Clear · ดนตรีชัด", { balance: .7, presence: .8, transient: .5, phase: 1, stereo: .3 }],
  ["original", "Original · เสียงต้นฉบับ", {}],
];
/* เลือกส่วนที่ต้องปรับตามปัญหาที่พบ (เกณฑ์ประมาณจากสัดส่วนย่านความถี่ ต้องฟังเทียบเสมอ) */
function plan(r) {
  const parts = {}, found = [];
  if (!r || r.silent) return { parts, found };
  if (r.peaky > .12) { parts.artifact = r.peaky > .2 ? 1 : .7; found.push("มีเสียงแหลมแคบคล้ายโลหะ") }
  if (r.harsh > .55) { parts.smooth = r.harsh > .8 ? .9 : .6; found.push("ย่านแหลมแข็ง") }
  if (r.sib > .7) { parts.deess = r.sib > 1.1 ? .9 : .6; found.push("เสียง ส ซ ช แรง") }
  if (r.mud > 3.2) { parts.balance = r.mud > 4.5 ? .9 : .6; found.push("เสียงอื้อขุ่น") }
  if (r.cutoff < 16500 && r.rate >= 30000) { parts.restore = .6; found.push("ย่านสูงถูกตัด") }
  if (r.crest < 11) { parts.dynamics = .6; parts.transient = .4; found.push("น้ำหนักเสียงแบน") }
  if (r.stereo && r.corr < 0) { parts.phase = 1; found.push("ซ้ายขวาหักล้างกัน") }
  else if (r.stereo && r.lag) { parts.phase = 1; found.push("ซ้ายขวาเหลื่อมเวลา") }
  if (r.stereo && r.width > .02 && r.width < .2) { parts.stereo = .5; found.push("มิติซ้ายขวาแคบ") }
  if (found.length) parts.warmth = .3;
  return { parts, found };
}
/* ปรับส่วนให้เหมาะกับชนิดแทร็ก (vocal / music / full) และความแรงที่เลือก */
function fit(parts, role, strength) {
  const skip = role === "vocal" ? ["transient", "stereo", "presence"] : role === "music" ? ["deess"] : [];
  const out = {};
  for (const k in parts) if (!skip.includes(k) && parts[k] > 0) out[k] = Math.min(1.5, +(parts[k] * strength).toFixed(3));
  return out;
}

const measure = (data, rate) => ({ lufs: loudness(data, rate), peak: truePeak(data) });
const api = { measure, render, analyze, plan, fit, biquad, loudness, truePeak, limit, offset, PARTS, MODES };
if (typeof module !== "undefined" && module.exports) module.exports = api;
if (typeof document === "undefined" && typeof self !== "undefined" && self.postMessage) {
  self.onmessage = e => {
    const { id, type, data, rate, parts } = e.data;
    try {
      if (type === "analyze") self.postMessage({ id, result: analyze(data, rate) });
      else if (type === "measure") self.postMessage({ id, result: measure(data, rate) });
      else { const result = render(data, rate, parts); self.postMessage({ id, result }, result.map(d => d.buffer)) }
    } catch (error) { self.postMessage({ id, error: String(error && error.message || error) }) }
  };
} else if (typeof self !== "undefined") self.XEnhance = api;
})();
