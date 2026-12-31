/* ตัดต่อวิดีโอ: ส่วนคำนวณล้วน (มาสก์ คีย์เฟรม จังหวะเพลง ลดเสียงรบกวน เอฟเฟกต์เสียง ติดตามภาพ ตัดตัวคน) */
window.XVFx = (() => {
"use strict";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- ไฟล์เสียง ---------- */
/* บางแหล่ง (แชต ที่เก็บไฟล์บางตัว) ส่งไฟล์มาโดยไม่ระบุชนิด ทำให้เล่นไม่ได้ จึงเติมจากนามสกุล */
const TYPES = { mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg", oga: "audio/ogg", flac: "audio/flac", opus: "audio/ogg", wma: "audio/x-ms-wma", mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm" };
function typed(f) {
  if (!(f instanceof File) || (f.type && f.type !== "application/octet-stream")) return f;
  const type = TYPES[(f.name.split(".").pop() || "").toLowerCase()];
  return type ? new File([f], f.name, { type, lastModified: f.lastModified }) : f;
}
/* บางเบราว์เซอร์ถอดรหัส MP3 ที่มีแท็ก ID3 (ปกเพลง เนื้อเพลง) ไม่ได้ ถ้าไม่สำเร็จให้ตัดแท็กแล้วลองใหม่ */
async function decode(ctx, file) {
  const run = buf => new Promise((ok, no) => { const p = ctx.decodeAudioData(buf, ok, no); p?.catch(no) });
  const bytes = await file.arrayBuffer();
  try { return await run(bytes.slice(0)) }
  catch (e) {
    const h = new Uint8Array(bytes, 0, Math.min(10, bytes.byteLength));
    if (!(h[0] === 73 && h[1] === 68 && h[2] === 51)) throw e;
    return run(bytes.slice(10 + ((h[6] << 21) | (h[7] << 14) | (h[8] << 7) | h[9]) + (h[5] & 16 ? 10 : 0)));
  }
}

/* ---------- มาสก์ (พิกัดมีจุดกลางภาพเป็น 0,0) ---------- */
function maskPath(g, m, W, H) {
  const cx = (m.x || 0) * W, cy = (m.y || 0) * H, r = Math.min(W, H) * (m.size ?? .7) / 2;
  if (m.shape === "circle") g.arc(cx, cy, r, 0, Math.PI * 2);
  else if (m.shape === "rect") g.rect(cx - r * 1.4, cy - r, r * 2.8, r * 2);
  else if (m.shape === "round") {
    const x = cx - r * 1.4, y = cy - r, w = r * 2.8, h = r * 2, k = r * .35;
    g.moveTo(x + k, y); g.arcTo(x + w, y, x + w, y + h, k); g.arcTo(x + w, y + h, x, y + h, k); g.arcTo(x, y + h, x, y, k); g.arcTo(x, y, x + w, y, k); g.closePath();
  }
  else if (m.shape === "heart") {
    g.moveTo(cx, cy + r);
    g.bezierCurveTo(cx - r * 1.5, cy, cx - r * .9, cy - r * 1.2, cx, cy - r * .4);
    g.bezierCurveTo(cx + r * .9, cy - r * 1.2, cx + r * 1.5, cy, cx, cy + r);
  }
  else if (m.shape === "star") for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, k = i % 2 ? r * .45 : r; g[i ? "lineTo" : "moveTo"](cx + Math.cos(a) * k, cy + Math.sin(a) * k) }
  else if (m.shape === "split") g.rect(-W, -H, W + cx, H * 2);
  g.closePath();
}

/* ---------- คีย์เฟรม: ค่าระหว่างจุดแบบนุ่มนวล ---------- */
function keyAt(list, t) {
  if (!list?.length) return null;
  if (t <= list[0].t) return list[0];
  for (let i = 1; i < list.length; i++) if (t <= list[i].t) {
    const a = list[i - 1], b = list[i]; let p = (t - a.t) / Math.max(1e-6, b.t - a.t); p = p * p * (3 - 2 * p);
    const out = { t };
    for (const k in b) if (k !== "t") out[k] = (a[k] ?? b[k]) + (b[k] - (a[k] ?? b[k])) * p;
    return out;
  }
  return list.at(-1);
}
function setKey(list, key) {
  const i = list.findIndex(k => Math.abs(k.t - key.t) < .08);
  if (i >= 0) list[i] = { ...key, t: list[i].t }; else { list.push(key); list.sort((a, b) => a.t - b.t) }
  return list;
}

/* ---------- จังหวะเพลง: จุดที่พลังเสียงพุ่งขึ้น ---------- */
function beats(data, rate) {
  const hop = Math.round(rate * .0116), n = Math.floor(data.length / hop), flux = new Float32Array(n);
  let low = 0, prev = 0, prevLow = 0;
  const a = Math.exp(-2 * Math.PI * 180 / rate);
  for (let i = 0; i < n; i++) {
    let e = 0, l = 0;
    for (let j = i * hop; j < (i + 1) * hop; j++) { const v = data[j]; low = a * low + (1 - a) * v; e += v * v; l += low * low }
    e = Math.log(1 + 1000 * e / hop); l = Math.log(1 + 1000 * l / hop);
    flux[i] = Math.max(0, e - prev) + 1.5 * Math.max(0, l - prevLow); prev = e; prevLow = l;
  }
  const out = [], win = Math.round(1 / .0116 / 2), step = hop / rate;
  for (let i = 1; i < n - 1; i++) {
    if (flux[i] < flux[i - 1] || flux[i] < flux[i + 1]) continue;
    let sum = 0, sq = 0, c = 0;
    for (let j = Math.max(0, i - win); j < Math.min(n, i + win); j++) { sum += flux[j]; sq += flux[j] * flux[j]; c++ }
    const mean = sum / c, sd = Math.sqrt(Math.max(0, sq / c - mean * mean));
    if (flux[i] > mean + 1.3 * sd && flux[i] > .08 && (!out.length || i * step - out.at(-1) > .28)) out.push(+(i * step).toFixed(3));
  }
  return out;
}

/* ---------- FFT และลดเสียงรบกวน (ตัดสเปกตรัมที่ต่ำกว่าพื้นเสียง) ---------- */
function fft(re, im, inv) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (inv ? 2 : -2) * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = i; k < i + len / 2; k++) {
        const m = k + len / 2, xr = re[m] * cr - im[m] * ci, xi = re[m] * ci + im[m] * cr;
        re[m] = re[k] - xr; im[m] = im[k] - xi; re[k] += xr; im[k] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}
async function denoise(data, strength = 1) {
  const N = 1024, H = 256, B = N / 2 + 1, win = Float32Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N));
  const out = [];
  for (const x of data) {
    const frames = Math.ceil((x.length + N) / H), y = new Float32Array(frames * H + N), norm = new Float32Array(y.length);
    const re = new Float32Array(N), im = new Float32Array(N);
    const load = f => { for (let i = 0; i < N; i++) { const j = f * H - N / 2 + i; re[i] = j >= 0 && j < x.length ? x[j] * win[i] : 0; im[i] = 0 } };
    /* พื้นเสียงของแต่ละความถี่: ค่าช่วงเงียบ (เปอร์เซ็นไทล์ที่ 15) จากเฟรมตัวอย่าง */
    const every = Math.max(1, Math.floor(frames / 600)), sample = [];
    for (let f = 0; f < frames; f += every) { load(f); fft(re, im); sample.push(Float32Array.from({ length: B }, (_, k) => Math.hypot(re[k], im[k]))) }
    const floor = new Float32Array(B), col = new Float32Array(sample.length);
    for (let k = 0; k < B; k++) { for (let i = 0; i < sample.length; i++) col[i] = sample[i][k]; col.sort(); floor[k] = col[Math.floor(col.length * .15)] }
    const gain = new Float32Array(B).fill(1);
    for (let f = 0; f < frames; f++) {
      load(f); fft(re, im);
      for (let k = 0; k < B; k++) {
        const mag = Math.hypot(re[k], im[k]) || 1e-9, g = clamp(1 - 2.2 * strength * floor[k] / mag, .06, 1);
        gain[k] = g > gain[k] ? g : .6 * gain[k] + .4 * g;
        re[k] *= gain[k]; im[k] *= gain[k];
        if (k && k < N / 2) { re[N - k] = re[k]; im[N - k] = -im[k] }
      }
      fft(re, im, true);
      for (let i = 0; i < N; i++) { const j = f * H - N / 2 + i; if (j >= 0 && j < x.length) { y[j] += re[i] / N * win[i]; norm[j] += win[i] * win[i] } }
      if (f % 800 === 799) await new Promise(ok => setTimeout(ok));
    }
    out.push(Float32Array.from({ length: x.length }, (_, i) => y[i] / (norm[i] || 1)));
  }
  return out;
}

/* ---------- เอฟเฟกต์เสียง ---------- */
/* เปลี่ยนระดับเสียงโดยความยาวเท่าเดิม: ยืดเวลาแบบซ้อนทับ (หาจุดต่อที่เข้ากันดีที่สุด) แล้วอ่านเร็ว/ช้าลง */
function pitch(x, ratio, rate) {
  const size = Math.round(rate * .05), hop = size >> 1, seek = Math.round(rate * .012), len = Math.ceil(x.length * ratio);
  const y = new Float32Array(len + size), win = Float32Array.from({ length: size }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / size));
  let from = 0;
  for (let o = 0; o < len; o += hop) {
    const want = Math.round(o / ratio); let best = want;
    if (o) { const ref = from + hop; let top = -Infinity; for (let d = -seek; d <= seek; d += 4) { let s = 0; for (let i = 0; i < hop; i += 6) s += (x[want + d + i] || 0) * (x[ref + i] || 0); if (s > top) { top = s; best = want + d } } }
    for (let i = 0; i < size; i++) y[o + i] += (x[best + i] || 0) * (o ? win[i] : i < hop ? 1 : win[i]);
    from = best;
  }
  return Float32Array.from({ length: x.length }, (_, i) => { const p = i * ratio, j = Math.floor(p), f = p - j; return y[j] * (1 - f) + (y[j + 1] || 0) * f });
}
const VOICES = [["chipmunk", "เสียงแหลม"], ["deep", "เสียงทุ้ม"], ["robot", "หุ่นยนต์"], ["echo", "เสียงสะท้อน"], ["hall", "ห้องโถง"], ["phone", "โทรศัพท์"]];
function voice(data, rate, kind) {
  return data.map(x => {
    if (kind === "chipmunk") return pitch(x, 1.45, rate);
    if (kind === "deep") return pitch(x, .74, rate);
    const y = Float32Array.from(x);
    if (kind === "robot") for (let i = 0; i < y.length; i++) y[i] = clamp(x[i] * Math.sin(2 * Math.PI * 70 * i / rate) * 1.6, -1, 1);
    else if (kind === "echo") { const d = Math.round(rate * .28); for (let i = d; i < y.length; i++) y[i] = clamp(x[i] + y[i - d] * .45, -1, 1) }
    else if (kind === "hall") for (const [ms, k] of [[29, .35], [41, .3], [53, .25], [71, .2]]) { const d = Math.round(rate * ms / 1000), line = new Float32Array(x.length); for (let i = d; i < y.length; i++) { line[i] = x[i - d] + line[i - d] * .7; y[i] = clamp(y[i] + line[i] * k * .35, -1, 1) } }
    else if (kind === "phone") { const hi = Math.exp(-2 * Math.PI * 400 / rate), lo = Math.exp(-2 * Math.PI * 3000 / rate); let a = 0, b = 0; for (let i = 0; i < y.length; i++) { a = hi * a + (1 - hi) * x[i]; b = lo * b + (1 - lo) * (x[i] - a); y[i] = clamp(b * 1.8, -1, 1) } }
    return y;
  });
}

/* ---------- ติดตามภาพ: หาตำแหน่งแม่แบบในภาพถัดไปด้วยสหสัมพันธ์ ---------- */
function gray(rgba, w, h) { const out = new Float32Array(w * h); for (let i = 0; i < out.length; i++) out[i] = rgba[i * 4] * .299 + rgba[i * 4 + 1] * .587 + rgba[i * 4 + 2] * .114; return out }
function crop(img, w, x, y, tw, th) { const t = new Float32Array(tw * th); for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) t[j * tw + i] = img[(y + j) * w + x + i]; return t }
function match(img, w, h, tpl, tw, th, x0, y0, radius) {
  let mt = 0; for (const v of tpl) mt += v; mt /= tpl.length;
  let best = { x: x0, y: y0, score: -2 };
  const test = (x, y) => {
    if (x < 0 || y < 0 || x + tw > w || y + th > h) return;
    let m = 0; for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) m += img[(y + j) * w + x + i]; m /= tpl.length;
    let ab = 0, aa = 0, bb = 0;
    for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) { const a = img[(y + j) * w + x + i] - m, b = tpl[j * tw + i] - mt; ab += a * b; aa += a * a; bb += b * b }
    /* คะแนนลดลงเล็กน้อยตามระยะ ภาพเรียบจะได้ไม่ลอยไปเอง */
    const score = (aa && bb ? ab / Math.sqrt(aa * bb) : 0) - Math.hypot(x - x0, y - y0) * .002;
    if (score > best.score) best = { x, y, score };
  };
  for (let y = y0 - radius; y <= y0 + radius; y += 2) for (let x = x0 - radius; x <= x0 + radius; x += 2) test(x, y);
  const c = { ...best };
  for (let y = c.y - 1; y <= c.y + 1; y++) for (let x = c.x - 1; x <= c.x + 1; x++) test(x, y);
  return best;
}

/* ---------- ตัดตัวคนออกจากฉากหลัง (MediaPipe Selfie Segmentation ในเครื่อง) ---------- */
let segLoading = null;
function segmenter() {
  return segLoading || (segLoading = (async () => {
    const base = new URL("vendor/mediapipe/", document.baseURI).href;
    if (!window.SelfieSegmentation) await new Promise((ok, fail) => { const s = document.createElement("script"); s.src = base + "selfie_segmentation.js"; s.onload = ok; s.onerror = () => fail(new Error("โหลดตัวตัดพื้นหลังไม่ได้")); document.head.append(s) });
    const seg = new window.SelfieSegmentation({ locateFile: f => base + f });
    seg.setOptions({ modelSelection: 1 });
    let done = null;
    seg.onResults(r => done?.(r));
    await seg.initialize();
    let queue = Promise.resolve();
    /* คืน canvas หน้ากากของภาพ ทำทีละภาพ */
    return (node, mask) => queue = queue.then(async () => {
      let got = null; done = r => got = r.segmentationMask;
      await seg.send({ image: node });
      if (!got) return null;
      mask = mask || document.createElement("canvas");
      mask.width = got.width; mask.height = got.height;
      const g = mask.getContext("2d"); g.clearRect(0, 0, mask.width, mask.height); g.drawImage(got, 0, 0);
      return mask;
    }).catch(e => { console.warn(e); return null });
  })().catch(e => { segLoading = null; throw e }));
}

return { typed, decode, maskPath, keyAt, setKey, beats, denoise, voice, VOICES, pitch, gray, crop, match, segmenter };
})();
