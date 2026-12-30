/* ประมวลผลภาพของโหมด "รูปภาพ": ปรับแสง/สี ครอบตัด ฟิลเตอร์ ฮิสโทแกรม EXIF (ไม่แตะ DOM ของแอป) */
(() => {
"use strict";
const DEF = { exposure: 0, contrast: 0, highlights: 0, shadows: 0, whites: 0, blacks: 0, levBlack: 0, levWhite: 255, gamma: 100, temp: 0, tint: 0, vibrance: 0, saturation: 0, hr: 0, hy: 0, hg: 0, hc: 0, hb: 0, hm: 0, splitSh: 30, splitShS: 0, splitHi: 210, splitHiS: 0, bw: false, clarity: 0, dehaze: 0, sharpen: 0, noise: 0, vignette: 0, grain: 0, curve: null, rot: 0, flipH: false, flipV: false, angle: 0, crop: null };
const clamp = (v, a = 0, b = 255) => v < a ? a : v > b ? b : v;
const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
const ctx2 = c => c.getContext("2d", { willReadFrequently: true });
const isDefault = p => !p || Object.keys(DEF).every(k => p[k] === undefined || JSON.stringify(p[k]) === JSON.stringify(DEF[k]));
/* เก็บเฉพาะค่าที่ต่างจากค่าเริ่มต้น */
const compact = p => { const o = {}; for (const k in DEF) if (p[k] !== undefined && JSON.stringify(p[k]) !== JSON.stringify(DEF[k])) o[k] = p[k]; return o };

/* หมุน พลิก ปรับเอียง ครอบตัด แล้วย่อไม่ให้เกิน max (ด้านยาว) และไม่เกินขนาดแคนวาสที่ iPad รับได้ */
function geometry(src, p, max = 4096, noCrop = false) {
  const sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height, turn = ((p.rot || 0) / 90) & 1;
  let w = turn ? sh : sw, h = turn ? sw : sh;
  const c = (!noCrop && p.crop) || [0, 0, 1, 1];
  const k = Math.min(1, max / Math.max(w * c[2], h * c[3]), Math.sqrt(16e6 / (w * c[2] * h * c[3])));
  const out = canvas(w * c[2] * k, h * c[3] * k), g = ctx2(out);
  g.imageSmoothingQuality = "high";
  g.scale(k, k); g.translate(-c[0] * w, -c[1] * h); g.translate(w / 2, h / 2);
  const a = (p.angle || 0) * Math.PI / 180;
  if (a) { const z = Math.max(Math.abs(Math.cos(a)) + Math.abs(Math.sin(a)) * h / w, Math.abs(Math.cos(a)) + Math.abs(Math.sin(a)) * w / h); g.rotate(a); g.scale(z, z) }
  g.rotate((p.rot || 0) * Math.PI / 180);
  g.scale(p.flipH ? -1 : 1, p.flipV ? -1 : 1);
  g.drawImage(src, -sw / 2, -sh / 2, sw, sh);
  return out;
}

/* ตารางแปลงค่าแสง (ใช้กับทุกช่องสีเท่ากัน) */
function curveLut(pts) {
  const lut = new Float32Array(256);
  const q = [[0, 0], ...(pts || []).filter(x => x[0] > 0 && x[0] < 255), [255, 255]].sort((a, b) => a[0] - b[0]);
  if (pts) { for (const x of pts) if (x[0] === 0) q[0] = x; else if (x[0] === 255) q[q.length - 1] = x }
  const n = q.length, m = q.map((p, i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(n - 1, i + 1)]; return (b[1] - a[1]) / Math.max(1, b[0] - a[0]) });
  for (let i = 0, k = 0; i < 256; i++) {
    while (k < n - 2 && i > q[k + 1][0]) k++;
    const [x0, y0] = q[k], [x1, y1] = q[k + 1], d = Math.max(1, x1 - x0), t = clamp((i - x0) / d, 0, 1), t2 = t * t, t3 = t2 * t;
    lut[i] = clamp(y0 * (2 * t3 - 3 * t2 + 1) + m[k] * d * (t3 - 2 * t2 + t) + y1 * (-2 * t3 + 3 * t2) + m[k + 1] * d * (t3 - t2));
  }
  return lut;
}
function toneLut(p) {
  const ex = Math.pow(2, p.exposure / 50), co = p.contrast >= 0 ? 1 + p.contrast / 60 : 1 + p.contrast / 130;
  const lb = p.levBlack, lw = Math.max(lb + 1, p.levWhite), gm = 100 / Math.max(10, p.gamma), curve = curveLut(p.curve), out = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) {
    let v = Math.pow(clamp((i - lb) / (lw - lb), 0, 1), gm);
    v = v * ex;
    const sm = x => x * x * (3 - 2 * x), lo = sm(clamp(1 - v * 2, 0, 1)), hi = sm(clamp(v * 2 - 1, 0, 1)), mid = clamp(v, 0, 1);
    v += p.shadows / 100 * .9 * mid * Math.pow(1 - mid, 2) + p.highlights / 100 * .9 * mid * mid * (1 - mid);
    v += p.blacks / 100 * .18 * lo + p.whites / 100 * .18 * hi;
    v = (v - .5) * co + .5;
    out[i] = curve[Math.round(clamp(v * 255))];
  }
  return out;
}

function hueOf(r, g, b, mx, d) { if (!d) return 0; let h = mx === r ? (g - b) / d : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (h * 60 + 360) % 360 }
function hueRgb(h) { const f = n => { const k = (n + h / 60) % 6; return 1 - Math.max(0, Math.min(k, 4 - k, 1)) }; return [f(5) * 255, f(3) * 255, f(1) * 255] }

/* เบลอแบบกล่องสองแกน ใช้กับความคมชัด ความใส และลดจุดรบกวน */
function blur(data, w, h, r) {
  const a = new Uint8ClampedArray(data), b = new Uint8ClampedArray(data);
  const pass = (s, d, n, m, step, line) => {
    for (let j = 0; j < m; j++) {
      const o = j * line;
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let i = -r; i <= r; i++) sum += s[o + clamp(i, 0, n - 1) * step + c];
        for (let i = 0; i < n; i++) { d[o + i * step + c] = sum / (2 * r + 1); sum += s[o + Math.min(n - 1, i + r + 1) * step + c] - s[o + Math.max(0, i - r) * step + c] }
      }
    }
  };
  pass(a, b, w, h, 4, w * 4); pass(b, a, h, w, w * 4, 4);
  return a;
}

function adjust(cv, params) {
  const p = { ...DEF, ...params }, w = cv.width, h = cv.height, g = ctx2(cv), img = g.getImageData(0, 0, w, h), d = img.data, scale = Math.max(w, h) / 1600;
  if (p.noise > 0) { const s = blur(d, w, h, Math.max(1, Math.round(scale))), k = p.noise / 100; for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] += (s[i + c] - d[i + c]) * k }
  const lut = toneLut(p), hues = [p.hr, p.hy, p.hg, p.hc, p.hb, p.hm], anyHue = hues.some(v => v), sat = 1 + p.saturation / 100, vib = p.vibrance / 100;
  const tr = 1 + p.temp / 250 + p.tint / 600, tg = 1 - p.tint / 300, tb = 1 - p.temp / 250 + p.tint / 600, sh = hueRgb(p.splitSh), hi = hueRgb(p.splitHi), haze = p.dehaze / 100;
  for (let i = 0; i < d.length; i += 4) {
    let r = lut[d[i]], gg = lut[d[i + 1]], b = lut[d[i + 2]];
    if (haze) { const m = Math.min(r, gg, b) * .45 * haze, k = 255 / (255 - m); r = (r - m) * k; gg = (gg - m) * k; b = (b - m) * k }
    r *= tr; gg *= tg; b *= tb;
    let l = .299 * r + .587 * gg + .114 * b;
    const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), dl = mx - mn;
    let s = sat * (1 + vib * (1 - clamp(dl / 255, 0, 1)));
    if (anyHue && dl > 6) { const hh = hueOf(r, gg, b, mx, dl) / 60, i0 = Math.floor(hh) % 6, f = hh - Math.floor(hh); s *= 1 + (hues[i0] * (1 - f) + hues[(i0 + 1) % 6] * f) / 100 }
    if (p.bw) s = 0;
    r = l + (r - l) * s; gg = l + (gg - l) * s; b = l + (b - l) * s;
    if (p.splitShS || p.splitHiS) {
      const t = clamp(l / 255, 0, 1), ws = (1 - t) * (1 - t) * p.splitShS / 100 * .6, wh = t * t * p.splitHiS / 100 * .6;
      r += (sh[0] - 128) * ws + (hi[0] - 128) * wh; gg += (sh[1] - 128) * ws + (hi[1] - 128) * wh; b += (sh[2] - 128) * ws + (hi[2] - 128) * wh;
    }
    d[i] = r; d[i + 1] = gg; d[i + 2] = b;
  }
  const local = (radius, amount) => { const s = blur(d, w, h, Math.max(1, Math.round(radius))); for (let i = 0; i < d.length; i += 4) { const diff = .299 * (d[i] - s[i]) + .587 * (d[i + 1] - s[i + 1]) + .114 * (d[i + 2] - s[i + 2]); d[i] += diff * amount; d[i + 1] += diff * amount; d[i + 2] += diff * amount } };
  if (p.clarity) local(20 * scale, p.clarity / 130);
  if (p.sharpen) local(1.2 * scale, p.sharpen / 45);
  if (p.vignette || p.grain) {
    let seed = 12345;
    const cx = w / 2, cy = h / 2, max = cx * cx + cy * cy;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      let m = 1, n = 0;
      if (p.vignette) { const q = ((x - cx) ** 2 + (y - cy) ** 2) / max; m = 1 + p.vignette / 100 * q * q * 1.6 }
      if (p.grain) { seed = (seed * 16807) % 2147483647; n = (seed / 2147483647 - .5) * p.grain * .9 }
      if (p.vignette > 0) { const q = m - 1; d[i] += (255 - d[i]) * q + n; d[i + 1] += (255 - d[i + 1]) * q + n; d[i + 2] += (255 - d[i + 2]) * q + n }
      else { d[i] = d[i] * m + n; d[i + 1] = d[i + 1] * m + n; d[i + 2] = d[i + 2] * m + n }
    }
  }
  g.putImageData(img, 0, 0);
  return cv;
}
const render = (src, p = {}, max = 4096) => { const c = geometry(src, p, max); return isDefault({ ...p, rot: 0, flipH: false, flipV: false, angle: 0, crop: null }) ? c : adjust(c, p) };

function histogram(cv) {
  const k = Math.min(1, 320 / cv.width), t = canvas(cv.width * k, cv.height * k), g = ctx2(t); g.drawImage(cv, 0, 0, t.width, t.height);
  const d = g.getImageData(0, 0, t.width, t.height).data, h = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)];
  for (let i = 0; i < d.length; i += 4) { h[0][d[i]]++; h[1][d[i + 1]]++; h[2][d[i + 2]]++ }
  return h;
}
function autoLevels(cv) {
  const h = histogram(cv), sum = i => h[0][i] + h[1][i] + h[2][i]; let total = 0;
  for (let i = 0; i < 256; i++) total += sum(i);
  const find = (from, step) => { let n = 0; for (let i = from; i >= 0 && i < 256; i += step) { n += sum(i); if (n > total * .005) return i } return from };
  const lo = find(0, 1), hi = find(255, -1);
  return hi - lo < 20 ? { levBlack: 0, levWhite: 255 } : { levBlack: lo, levWhite: hi };
}
/* ลายนิ้วมือภาพ 64 บิต สำหรับหารูปซ้ำ/คล้ายกัน */
function dhash(src) {
  const c = canvas(9, 8), g = ctx2(c); g.drawImage(src, 0, 0, 9, 8);
  const d = g.getImageData(0, 0, 9, 8).data, bits = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const a = (y * 9 + x) * 4, b = a + 4; bits.push(d[a] + d[a + 1] + d[a + 2] > d[b] + d[b + 1] + d[b + 2] ? 1 : 0) }
  let avg = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) avg[k] += d[i + k] / 72;
  return { bits, avg };
}
const alike = (a, b) => a.bits.reduce((n, v, i) => n + (v !== b.bits[i]), 0) <= 5 && a.avg.every((v, i) => Math.abs(v - b.avg[i]) < 24);

/* EXIF เฉพาะที่แสดงในแผงคุณสมบัติ (JPEG) */
function exif(buf) {
  const v = new DataView(buf), out = {};
  try {
    if (v.getUint16(0) !== 0xffd8) return out;
    let at = 2;
    while (at + 4 < v.byteLength) {
      const mark = v.getUint16(at), len = v.getUint16(at + 2);
      if (mark === 0xffe1 && v.getUint32(at + 4) === 0x45786966) { read(at + 10); break }
      if ((mark & 0xff00) !== 0xff00 || mark === 0xffda) break;
      at += 2 + len;
    }
  } catch (e) {}
  function read(base) {
    const le = v.getUint16(base) === 0x4949, u16 = o => v.getUint16(o, le), u32 = o => v.getUint32(o, le), size = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8];
    const dir = (off, names) => {
      const start = base + off, n = u16(start);
      for (let i = 0; i < n; i++) {
        const e = start + 2 + i * 12, tag = u16(e), type = u16(e + 2), count = u32(e + 4), bytes = (size[type] || 1) * count, p = bytes > 4 ? base + u32(e + 8) : e + 8, name = names[tag];
        if (!name) continue;
        const val = i2 => type === 3 ? u16(p + i2 * 2) : type === 4 ? u32(p + i2 * 4) : type === 5 || type === 10 ? u32(p + i2 * 8) / (u32(p + i2 * 8 + 4) || 1) : v.getUint8(p + i2);
        out[name] = type === 2 ? String.fromCharCode(...new Uint8Array(buf, p, Math.min(count, 100))).replace(/\0.*$/, "").trim() : count > 1 ? Array.from({ length: Math.min(count, 4) }, (_, i2) => val(i2)) : val(0);
      }
    };
    dir(u32(base + 4), { 0x010f: "make", 0x0110: "model", 0x8769: "sub", 0x8825: "gpsAt" });
    if (out.sub) dir(out.sub, { 0x9003: "taken", 0x829a: "shutter", 0x829d: "f", 0x8827: "iso", 0x920a: "focal", 0xa434: "lens" });
    if (out.gpsAt) dir(out.gpsAt, { 1: "latRef", 2: "lat", 3: "lonRef", 4: "lon" });
    delete out.sub; delete out.gpsAt;
  }
  if (Array.isArray(out.lat) && Array.isArray(out.lon)) { const deg = a => a[0] + a[1] / 60 + a[2] / 3600; out.gps = (deg(out.lat) * (out.latRef === "S" ? -1 : 1)).toFixed(5) + ", " + (deg(out.lon) * (out.lonRef === "W" ? -1 : 1)).toFixed(5) }
  delete out.lat; delete out.lon; delete out.latRef; delete out.lonRef;
  return out;
}

const PRESETS = {
  "อัตโนมัติ (สดใส)": { contrast: 12, shadows: 18, highlights: -12, vibrance: 28, clarity: 12, sharpen: 15 },
  "คมชัดสีสด": { contrast: 28, saturation: 18, clarity: 22, sharpen: 30 },
  "ละมุนนุ่มตา": { contrast: -14, shadows: 22, highlights: 8, saturation: -6, clarity: -25 },
  "แสงอุ่นเย็นย่ำ": { temp: 32, tint: 8, shadows: 8, vignette: -18, splitHi: 40, splitHiS: 25 },
  "โทนเย็น": { temp: -28, contrast: 8, splitSh: 215, splitShS: 30 },
  "ฟิล์มเก่า": { contrast: -8, blacks: 25, saturation: -28, temp: 16, grain: 22, vignette: -30 },
  "ขาวดำ": { bw: true, contrast: 18, clarity: 10 },
  "ขาวดำเข้ม": { bw: true, contrast: 45, blacks: -20, vignette: -28, grain: 12 },
  "ซีเปีย": { bw: true, splitSh: 32, splitShS: 70, splitHi: 42, splitHiS: 55 },
  "เอกสาร/ใบงาน": { bw: true, levBlack: 45, levWhite: 205, sharpen: 25 },
};

const api = { DEF, PRESETS, canvas, isDefault, compact, geometry, adjust, render, curveLut, toneLut, histogram, autoLevels, dhash, alike, exif };
if (typeof window !== "undefined") window.XPhotoCore = api;
})();
