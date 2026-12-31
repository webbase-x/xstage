/* แยกเสียงเป็น ร้อง กลอง เบส และดนตรีอื่น ประมวลผลในเครื่อง ไม่อัปโหลดเสียง สองแบบ:
   เร็ว = Spleeter 4 stems ของ Deezer (MIT) · คุณภาพสูง = SCNet (MIT) ดู vendor/LICENSE-separate.txt
   ทำงานใน Worker หน้าจอจึงไม่ค้าง ขั้นตอนของ Spleeter ตรงกับ spleeter/model/__init__.py:
   เติมศูนย์ข้างหน้า 4096 ตัว, STFT 4096/1024 หน้าต่าง Hann, ช่วงละ 512 เฟรม, ความถี่ 1024 ช่องล่าง,
   แบ่งสัดส่วนด้วยกำลังสอง แล้วขยายช่วงความถี่สูงด้วยค่าเฉลี่ย (ผลรวมทุกส่วนจึงเท่าเสียงเดิม) */
import * as ort from "./vendor/ort.wasm.bundle.min.mjs";
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = { wasm: new URL("./vendor/ort-wasm-simd-threaded.wasm", import.meta.url).href };

const N = 4096, HOP = 1024, BINS = N / 2 + 1, T = 512, F = 1024, K = 4, EPS = 1e-10;
const STEMS = ["vocals", "drums", "bass", "other"];

/* FFT ฐานสอง ขนาด N */
const cos = new Float64Array(N / 2), sin = new Float64Array(N / 2), rev = new Uint16Array(N);
for (let i = 0; i < N / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / N); sin[i] = Math.sin(2 * Math.PI * i / N) }
for (let i = 0; i < N; i++) { let r = 0; for (let b = 1, v = i; b < N; b <<= 1, v >>= 1) r = (r << 1) | (v & 1); rev[i] = r }
function fft(re, im, sign) {
  for (let i = 0; i < N; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t } }
  for (let len = 2; len <= N; len <<= 1) {
    const half = len >> 1, skip = N / len;
    for (let i = 0; i < N; i += len) for (let k = 0; k < half; k++) {
      const c = cos[k * skip], s = sign * sin[k * skip], a = i + k, b = a + half, xr = re[b] * c - im[b] * s, xi = re[b] * s + im[b] * c;
      re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
    }
  }
}
const hann = Float64Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N));

async function modelBytes(path) {
  const url = new URL("./vendor/" + path, import.meta.url).href;
  let cache = null, res = null;
  try { cache = await caches.open("xstage-models"); res = await cache.match(url) } catch (e) {}
  if (!res) {
    res = await fetch(url);
    if (!res.ok && res.status) throw new Error("โหลดโมเดลแยกเสียงไม่ได้ (" + res.status + ")");
    try { if (cache) await cache.put(url, res.clone()) } catch (e) {}
  }
  return new Uint8Array(await res.arrayBuffer());
}

/* input: สองช่อง 44.1 kHz · two = true: ได้ "ร้อง" กับ "ดนตรี" */
async function separate(input, two) {
  const sessions = [];
  for (const [i, name] of STEMS.entries()) {
    postMessage({ type: "load", done: i, total: K });
    sessions.push(await ort.InferenceSession.create(await modelBytes("spleeter/" + name + ".fp16.onnx"), { executionProviders: ["wasm"], enableCpuMemArena: false, enableMemPattern: false }));
  }
  const n = input[0].length, frames = Math.ceil((n + N) / HOP), splits = Math.ceil(frames / T);
  const wanted = two ? [0] : [0, 1, 2, 3];
  const out = wanted.map(() => [new Float32Array(n), new Float32Array(n)]);
  const re = new Float64Array(N), im = new Float64Array(N);
  const specRe = new Float32Array(2 * T * BINS), specIm = new Float32Array(2 * T * BINS), mag = new Float32Array(2 * T * F);
  for (let p = 0; p < splits; p++) {
    postMessage({ type: "progress", done: p, total: splits });
    const count = Math.min(T, frames - p * T);
    specRe.fill(0); specIm.fill(0); mag.fill(0);
    for (let c = 0; c < 2; c++) for (let t = 0; t < count; t++) {
      const x = input[c], at = (p * T + t) * HOP - N;
      for (let i = 0; i < N; i++) { const j = at + i; re[i] = j >= 0 && j < n ? x[j] * hann[i] : 0; im[i] = 0 }
      fft(re, im, -1);
      const o = (c * T + t) * BINS;
      for (let f = 0; f < BINS; f++) { specRe[o + f] = re[f]; specIm[o + f] = im[f] }
      for (let f = 0; f < F; f++) mag[(c * T + t) * F + f] = Math.hypot(re[f], im[f]);
    }
    const est = [];
    for (const s of sessions) est.push((await s.run({ x: new ort.Tensor("float32", mag, [2, 1, T, F]) })).y.data);
    const mask = new Float32Array(BINS);
    for (const [w, k] of wanted.entries()) for (let c = 0; c < 2; c++) for (let t = 0; t < count; t++) {
      const m = (c * T + t) * F, o = (c * T + t) * BINS;
      let mean = 0;
      for (let f = 0; f < F; f++) {
        let sum = EPS; for (let q = 0; q < K; q++) sum += est[q][m + f] * est[q][m + f];
        mask[f] = (est[k][m + f] * est[k][m + f] + EPS / K) / sum; mean += mask[f];
      }
      mask.fill(mean / F, F);
      for (let f = 0; f < BINS; f++) { re[f] = specRe[o + f] * mask[f]; im[f] = specIm[o + f] * mask[f] }
      for (let f = BINS; f < N; f++) { re[f] = re[N - f]; im[f] = -im[N - f] }
      fft(re, im, 1);
      const dst = out[w][c], at = (p * T + t) * HOP - N, gain = 2 / 3 / N; /* 2/3 ชดเชยหน้าต่าง Hann ที่ซ้อนกันสี่ชั้น */
      for (let i = Math.max(0, -at), z = Math.min(N, n - at); i < z; i++) dst[at + i] += re[i] * hann[i] * gain;
    }
  }
  for (const s of sessions) await s.release?.();
  if (!two) return STEMS.map((name, i) => ({ name, data: out[i] }));
  const music = input.map((x, c) => { const d = new Float32Array(n), v = out[0][c]; for (let i = 0; i < n; i++) d[i] = x[i] - v[i]; return d });
  return [{ name: "vocals", data: out[0] }, { name: "music", data: music }];
}

/* ---------- SCNet (คุณภาพสูง): ช่วงละ 11 วินาที ซ้อนครึ่งช่วง ขั้นตอนตรงกับ demix() ของ Music-Source-Separation-Training ---------- */
const SEG = 485100, FRAMES = 476, STEP = SEG / 2, FADE = Math.floor(SEG / 10);
const mirror = (i, n) => { if (n === 1) return 0; const p = 2 * (n - 1); i = ((i % p) + p) % p; return i < n ? i : p - i };
/* หน้าต่างสี่เหลี่ยม ค่าปกติ 1/√N เติมขอบแบบสะท้อน ตรงกับที่โมเดลฝึกมา */
function stftFull(x, spec, at) {
  const re = new Float64Array(N), im = new Float64Array(N), k = 1 / Math.sqrt(N), len = Math.max(x.length, (FRAMES - 1) * HOP);
  for (let t = 0; t < FRAMES; t++) {
    const pos = t * HOP - N / 2;
    for (let i = 0; i < N; i++) { let j = pos + i; if (j < 0 || j >= len) j = mirror(j, len); re[i] = j < x.length ? x[j] : 0; im[i] = 0 }
    fft(re, im, -1);
    for (let f = 0; f < BINS; f++) { spec[at + f * FRAMES + t] = re[f] * k; spec[at + BINS * FRAMES + f * FRAMES + t] = im[f] * k }
  }
}
/* ประกอบกลับ: บวกเฟรมที่ซ้อนกันแล้วหารด้วยจำนวนเฟรม ณ ตำแหน่งนั้น */
function istftFull(z, at, sum, out) {
  const re = new Float64Array(N), im = new Float64Array(N), k = Math.sqrt(N) / N;
  sum.fill(0);
  for (let t = 0; t < FRAMES; t++) {
    for (let f = 0; f < BINS; f++) { re[f] = z[at + f * FRAMES + t]; im[f] = z[at + BINS * FRAMES + f * FRAMES + t] }
    for (let f = BINS; f < N; f++) { re[f] = re[N - f]; im[f] = -im[N - f] }
    fft(re, im, 1);
    for (let i = 0; i < N; i++) sum[t * HOP + i] += re[i] * k;
  }
  for (let i = 0; i < SEG; i++) { const j = i + N / 2, frames = Math.min(FRAMES - 1, Math.floor(j / HOP)) - Math.max(0, Math.ceil((j - N + 1) / HOP)) + 1; out[i] = sum[j] / frames }
}

async function separateScnet(input, two) {
  postMessage({ type: "load", done: 0, total: 1 });
  const session = await ort.InferenceSession.create(await modelBytes("scnet/scnet.int8.onnx"), { executionProviders: ["wasm"], enableCpuMemArena: false, enableMemPattern: false });
  const n = input[0].length;
  let mean = 0, sq = 0;
  for (let i = 0; i < n; i++) mean += (input[0][i] + input[1][i]) / 2;
  mean /= n;
  for (let i = 0; i < n; i++) sq += ((input[0][i] + input[1][i]) / 2 - mean) ** 2;
  const std = Math.sqrt(sq / Math.max(1, n - 1)) + 1e-8;
  const border = n > SEG ? SEG - STEP : 0, M = n + 2 * border;
  const sample = (c, i) => (input[c][mirror(i - border, n)] - mean) / std;
  /* ลำดับผลของโมเดล: กลอง เบส อื่น ร้อง */
  const names = two ? ["vocals"] : ["vocals", "drums", "bass", "other"], index = two ? [3] : [3, 0, 1, 2];
  const out = names.map(() => [new Float32Array(n), new Float32Array(n)]), weight = new Float32Array(n);
  const starts = [];
  for (let s = 0; ; s += STEP) { starts.push(s); if (s + SEG >= M) break }
  const spec = new Float32Array(4 * BINS * FRAMES), wave = new Float32Array(SEG), sum = new Float64Array((FRAMES - 1) * HOP + N), plane = BINS * FRAMES;
  for (let k = 0; k < starts.length; k++) {
    postMessage({ type: "progress", done: k, total: starts.length });
    const start = starts[k], len = Math.min(SEG, M - start);
    for (let c = 0; c < 2; c++) {
      const seg = new Float32Array(SEG);
      for (let i = 0; i < SEG; i++) seg[i] = i < len ? sample(c, start + i) : len > SEG / 2 ? sample(c, start + mirror(i, len)) : 0;
      stftFull(seg, spec, 2 * c * plane);
    }
    const res = await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", spec, [1, 4, BINS, FRAMES]) });
    const z = res[session.outputNames[0]].data;
    const fade = i => { let w = 1; if (k > 0 && i < FADE) w = i / (FADE - 1); if (k < starts.length - 1 && i >= SEG - FADE) w = Math.min(w, (SEG - 1 - i) / (FADE - 1)); return w };
    const from = Math.max(0, border - start), to = Math.min(len, border + n - start);
    for (let i = from; i < to; i++) weight[start + i - border] += fade(i);
    for (let g = 0; g < names.length; g++) for (let c = 0; c < 2; c++) {
      istftFull(z, 2 * (index[g] * 2 + c) * plane, sum, wave);
      const dst = out[g][c];
      for (let i = from; i < to; i++) dst[start + i - border] += wave[i] * fade(i);
    }
  }
  await session.release?.();
  for (const stem of out) for (const d of stem) for (let i = 0; i < n; i++) d[i] = weight[i] > 0 ? d[i] / weight[i] * std : 0;
  if (!two) return names.map((name, i) => ({ name, data: out[i] }));
  const music = input.map((x, c) => { const d = new Float32Array(n), v = out[0][c]; for (let i = 0; i < n; i++) d[i] = x[i] - v[i]; return d });
  return [{ name: "vocals", data: out[0] }, { name: "music", data: music }];
}

onmessage = async e => {
  try {
    const stems = await (e.data.high ? separateScnet : separate)(e.data.channels, e.data.two);
    postMessage({ type: "done", stems }, stems.flatMap(s => s.data.map(d => d.buffer)));
  } catch (err) {
    console.warn(err);
    postMessage({ type: "error", message: String(err?.message || err) });
  }
};
