/* เครื่องเล่นเสียง: EQ 31 แถบพร้อมไฟหลังปุ่ม ค่าสำเร็จรูป เอฟเฟกต์เสียง และเอฟเฟกต์ไฟตามจังหวะ
   เสียงผ่าน Web Audio เฉพาะเมื่อระบบเสียงพร้อม ถ้าไม่พร้อมจะเล่นตรงจากไฟล์ จึงไม่เงียบ */
"use strict";
window.XPlayer = (() => {
const mk = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k.filter(x => x !== null)); return e };
const clamp = (v, a, z) => Math.max(a, Math.min(z, v));
const KEY = "xstage-player-fx";
const HZ = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const HZ31 = [20, 25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000];
/* ค่าสำเร็จรูป 10 แถบ แปลงเป็น 31 แถบตามตำแหน่งความถี่ */
const spread = eq => HZ31.map(hz => {
  const at = clamp(Math.log2(hz / HZ[0]), 0, HZ.length - 1), i = Math.min(HZ.length - 2, Math.floor(at));
  return Math.round(eq[i] + (eq[i + 1] - eq[i]) * (at - i));
});
const PRESETS = [
  ["ปกติ", [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]], ["เพิ่มเบส", [7, 6, 5, 3, 1, 0, 0, 0, 0, 0]], ["เสียงร้อง", [-3, -2, -1, 1, 3, 4, 4, 2, 0, -1]],
  ["ป๊อป", [-1, 1, 3, 4, 3, 0, -1, -1, 1, 2]], ["ร็อก", [5, 4, 2, 0, -1, -1, 1, 3, 4, 4]], ["แดนซ์", [6, 5, 2, 0, -2, 0, 2, 3, 4, 3]],
  ["แจ๊ส", [3, 2, 1, 2, -1, -1, 0, 1, 2, 3]], ["คลาสสิก", [4, 3, 2, 1, -1, -1, 0, 2, 3, 4]], ["ลูกทุ่ง", [2, 3, 2, 0, 1, 3, 4, 3, 1, 0]],
  ["ฟังพูด", [-6, -5, -2, 1, 3, 4, 4, 3, 0, -3]]];
const LIGHTS = [["bars", "แท่งสี"], ["ring", "วงแหวน"], ["wave", "คลื่นนีออน"], ["disco", "ดิสโก้"], ["spark", "ละอองแสง"], ["off", "ปิดไฟ"]];
const THEMES = [["gold", "อำพัน", i => 26 + i * 26], ["rainbow", "รุ้ง", i => i * 300], ["ocean", "ทะเล", i => 175 + i * 75], ["fire", "ไฟ", i => i * 55], ["neon", "นีออน", i => 275 + i * 80]];
const state = (() => {
  let p = {}; try { p = JSON.parse(localStorage.getItem(KEY)) || {} } catch (e) {}
  const list = a => HZ31.map((_, i) => +a?.[i] || 0), eq = HZ.map((_, i) => +p.eq?.[i] || 0);
  const old10 = !p.uni && p.mode !== "31";
  const mine31 = p.mine31 || (p.mine ? [spread(p.mine), spread(p.mine)] : null);
  return { uni: 1, mode: "31", left: old10 ? spread(eq) : list(p.left), right: old10 ? spread(eq) : list(p.right), link: old10 || p.link !== false, mine31,
    eq, preamp: +p.preamp || 0, preset: p.preset ?? "ปกติ", mine: p.mine || null, on: p.on !== false, bass: +p.bass || 0, reverb: +p.reverb || 0, echo: +p.echo || 0,
    balance: +p.balance || 0, bare: !!p.bare, comp: !!p.comp, volume: p.volume ?? 1, rate: p.rate || 1, light: p.light || "bars", theme: p.skin === 2 ? p.theme || "gold" : p.theme && p.theme !== "rainbow" ? p.theme : "gold", skin: 2, tab: p.tab || "eq" };
})();
/* ตัวกรอง 1/3 ออกเทฟข้างกันซ้อนเสริมกัน จึงคำนวณค่าของตัวกรองให้เสียงที่ได้ตรงกับตำแหน่งปุ่ม */
const Q31 = 4.32;
function peakDb(center, gain, hz, rate) {
  const A = Math.pow(10, gain / 40), w0 = 2 * Math.PI * center / rate, al = Math.sin(w0) / (2 * Q31), w = 2 * Math.PI * hz / rate, c1 = Math.cos(w), c2 = Math.cos(2 * w), s1 = Math.sin(w), s2 = Math.sin(2 * w);
  const size = (x0, x1, x2) => { const re = x0 + x1 * c1 + x2 * c2, im = x1 * s1 + x2 * s2; return re * re + im * im };
  return 10 * Math.log10(size(1 + al * A, -2 * Math.cos(w0), 1 - al * A) / size(1 + al / A, -2 * Math.cos(w0), 1 - al / A));
}
function solve(values, rate) {
  const gains = values.slice();
  if (!values.some(v => v)) return gains;
  for (let pass = 0; pass < 14; pass++) {
    const heard = HZ31.map(hz => gains.reduce((sum, g, j) => g ? sum + peakDb(HZ31[j], g, hz, rate) : sum, 0));
    values.forEach((v, i) => gains[i] = clamp(gains[i] + (v - heard[i]) * .55, -18, 18));
  }
  return gains;
}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(state)) } catch (e) {} };

/* ---------- ตัวเล่นและสายเสียง ---------- */
const makeAudio = () => { const a = mk("audio", { preload: "metadata" }); a.setAttribute("playsinline", ""); return a };
/* ตัวเล่นเปลี่ยนตัวใหม่ได้เมื่อระบบเสียงค้าง ตัวรับเหตุการณ์จึงจดไว้ผูกซ้ำ */
let audio = makeAudio();
const wired = [], on = (type, run) => { wired.push([type, run]); audio.addEventListener(type, run) };
let ac = null, graph = null;
const context = () => ac || (ac = new (window.AudioContext || window.webkitAudioContext)());
function build(c) {
  const gain = () => c.createGain(), filter = (type, hz, q) => { const f = c.createBiquadFilter(); f.type = type; f.frequency.value = hz; if (q) f.Q.value = q; return f };
  const source = c.createMediaElementSource(audio), pre = gain();
  const bass = filter("lowshelf", 110), comp = c.createDynamicsCompressor(), dry = gain(), wet = gain(), mix = gain();
  comp.threshold.value = -26; comp.ratio.value = 4;
  const pan = c.createStereoPanner ? c.createStereoPanner() : gain(), volume = gain(), analyser = c.createAnalyser();
  analyser.fftSize = 2048; analyser.smoothingTimeConstant = .78;
  source.connect(pre);
  /* แยกซ้ายขวา ข้างละ 31 แถบ (1/3 ออกเทฟ) เสียงโมโนถูกคัดลอกให้ครบสองข้างก่อนแยก */
  const stereo = () => { const g = gain(); g.channelCount = 2; g.channelCountMode = "explicit"; g.channelInterpretation = "speakers"; return g };
  const up = stereo(), split = c.createChannelSplitter(2), join = c.createChannelMerger(2);
  pre.connect(up); up.connect(split);
  const sides = [0, 1].map(ch => {
    const list = HZ31.map(hz => filter("peaking", hz, Q31));
    split.connect(list[0], ch); list.reduce((a, b) => (a.connect(b), b)).connect(join, 0, ch);
    return list;
  });
  join.connect(bass);
  bass.connect(dry); dry.connect(mix); bass.connect(comp); comp.connect(wet); wet.connect(mix);
  mix.connect(pan); pan.connect(volume); volume.connect(analyser); analyser.connect(c.destination);
  /* วัดหลังเอฟเฟกต์ทั้งหมด: ละเอียดย่านต่ำสำหรับไฟหลังปุ่ม และยอดเสียงแยกซ้ายขวา */
  const fine = c.createAnalyser(); fine.fftSize = 8192; fine.smoothingTimeConstant = .6; fine.minDecibels = -90; fine.maxDecibels = -12; analyser.connect(fine);
  const tap = stereo(), two = c.createChannelSplitter(2); analyser.connect(tap); tap.connect(two);
  const meters = [0, 1].map(ch => { const a = c.createAnalyser(); a.fftSize = 1024; two.connect(a, ch); return a });
  return { pre, sides, bass, dry, wet, pan, volume, analyser, fine, meters, key: "", echo: null, reverb: null };
}
function apply() {
  keep();
  audio.playbackRate = audio.defaultPlaybackRate = state.rate;
  if (!graph) { audio.volume = Math.min(1, state.volume); return }
  const g = graph, on = state.on;
  audio.volume = 1;
  g.pre.gain.value = on ? Math.pow(10, state.preamp / 20) : 1;
  const key = on ? state.left.join() + "|" + state.right.join() : "off";
  if (g.key !== key) {
    g.key = key;
    const rate = context().sampleRate, left = on ? solve(state.left, rate) : null, right = !on ? null : state.right.join() === state.left.join() ? left : solve(state.right, rate);
    g.sides.forEach((list, ch) => list.forEach((f, i) => f.gain.value = on ? (ch ? right : left)[i] : 0));
  }
  g.bass.gain.value = state.bass;
  g.dry.gain.value = state.comp ? 0 : 1; g.wet.gain.value = state.comp ? 1 : 0;
  if (g.pan.pan) g.pan.pan.value = state.balance;
  g.volume.gain.value = state.volume;
  const c = context();
  if (state.echo && !g.echo) {
    const delay = c.createDelay(1), back = c.createGain(), level = c.createGain(); delay.delayTime.value = .27; back.gain.value = .35;
    g.volume.connect(delay); delay.connect(back); back.connect(delay); delay.connect(level); level.connect(g.analyser); g.echo = level;
  }
  if (g.echo) g.echo.gain.value = state.echo / 100 * .7;
  if (state.reverb && !g.reverb) {
    const conv = c.createConvolver(), level = c.createGain(), n = Math.round(c.sampleRate * 1.8), ir = c.createBuffer(2, n, c.sampleRate);
    let seed = 7; const noise = () => (seed = seed * 48271 % 2147483647) / 1073741824 - 1;
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = noise() * Math.pow(1 - i / n, 3) }
    conv.buffer = ir; g.volume.connect(conv); conv.connect(level); level.connect(g.analyser); g.reverb = level;
  }
  if (g.reverb) g.reverb.gain.value = state.reverb / 100 * .8;
}
/* ต่อสาย Web Audio เมื่อระบบเสียงทำงานแล้วเท่านั้น (ต่อแล้วถอดไม่ได้ ถ้าระบบเสียงหลับ เพลงจะเงียบ) */
function hook() {
  let c; try { c = context() } catch (e) { return }
  const ready = () => { if (!graph && c.state === "running") { try { graph = build(c) } catch (e) { console.warn(e) } apply() } };
  if (c.state === "running") ready(); else c.resume().then(ready).catch(() => {});
}
function play() {
  hook();
  return audio.play().catch(e => {
    if (e?.name === "NotAllowedError") toast("แตะปุ่มเล่นอีกครั้ง");
    else if (e?.name === "NotSupportedError") toast("เล่นไฟล์นี้ไม่ได้ ลองแปลงเป็น MP4 หรือ MP3");
  });
}
const toggle = () => stuck ? revive() : audio.paused ? play() : audio.pause();
on("play", () => { if (graph) context().resume().catch(() => {}) });
/* iPhone/iPad: หลังสลับแอป ล็อกจอ หรือใช้ไมค์ ระบบเสียงอาจหลับหรือค้าง เพลงเดินแต่ไม่มีเสียง
   ขั้นแรกปลุกใหม่เอง ถ้ายังเงียบให้ผู้ใช้แตะเพื่อสร้างระบบเสียงใหม่ (ต้องมาจากการแตะ) */
let quiet = 0, stuck = false, lastAt = -1;
const heard = new Float32Array(2048);
const shake = () => { const c = ac; if (c) c.suspend().then(() => c.resume()).catch(() => c.resume().catch(() => {})) };
function silent(value) { stuck = value; if (ui?.fix) ui.fix.hidden = !value }
function watch() {
  const moved = audio.currentTime !== lastAt; lastAt = audio.currentTime;
  if (!graph || audio.paused || audio.seeking || document.hidden || !(state.volume > 0)) { quiet = 0; if (stuck && audio.paused) silent(false); return }
  const asleep = ac.state !== "running";
  if (!asleep && !moved) return;
  graph.analyser.getFloatTimeDomainData(heard);
  if (!asleep && heard.some(v => Math.abs(v) > 1e-5)) { quiet = 0; if (stuck) silent(false); return }
  if (++quiet === 2) shake();
  else if (quiet === 5) silent(true);
}
setInterval(watch, 600);
function revive() {
  const src = audio.src, at = audio.currentTime, loop = audio.loop, old = audio;
  silent(false); quiet = 0; old.pause();
  if (ac) ac.close().catch(() => {});
  ac = null; graph = null;
  audio = makeAudio(); wired.forEach(([type, run]) => audio.addEventListener(type, run));
  audio.loop = loop; old.replaceWith(audio); old.removeAttribute("src"); old.load();
  audio.addEventListener("loadedmetadata", () => { audio.currentTime = at }, { once: true });
  audio.src = src; apply(); return play();
}
addEventListener("visibilitychange", () => { if (!document.hidden && graph && !audio.paused) shake() });
/* การแตะครั้งแรกเปิดสิทธิ์ให้ตัวเล่น เพลงที่โหลดจากเครื่องเสร็จทีหลังจึงเริ่มได้ */
let primed = false;
const prime = () => { if (primed) return; primed = true; if (!audio.getAttribute("src")) audio.load() };
addEventListener("pointerup", prime, true); addEventListener("click", prime, true);
/* การแตะครั้งแรกปลุกระบบเสียง (iPhone/iPad ยอมให้ปลุกเฉพาะตอนผู้ใช้แตะ) */
addEventListener("pointerup", () => { if (ac && ac.state !== "running") ac.resume().catch(() => {}); if (audio.isConnected && !audio.paused) hook() }, true);

/* ---------- หน้าจอ ---------- */
document.head.append(mk("style", { textContent: `
/* ตัวเครื่อง: โลหะขัดสีกราไฟต์ คาดเส้นแชมเปญ */
#viewer>.xpl{container-type:inline-size;--amber:#f0b45a;--amber-hi:#ffe0a8;--ink:#e9e4da;--dim:#9b968c;--edge:#3b3d43;position:absolute;box-sizing:border-box;display:flex;flex-direction:column;gap:9px;padding:10px 12px 12px;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;border-radius:18px;color:var(--ink);font-size:.9rem;border:1px solid #4a4c52;background:repeating-linear-gradient(90deg,#ffffff05 0 1px,transparent 1px 3px),radial-gradient(120% 60% at 50% 0,#34363d,transparent 70%),linear-gradient(180deg,#232429,#141519);box-shadow:inset 0 1px 0 #ffffff1f,inset 0 -2px 6px #000a}
.xpl .xpl-head{flex:none;display:flex;align-items:center;gap:8px;min-height:22px}
.xpl .xpl-led{width:8px;height:8px;border-radius:50%;background:#4a3a22;box-shadow:inset 0 1px 2px #000}
.xpl.playing .xpl-led{background:var(--amber-hi);box-shadow:0 0 8px 2px #f0b45a99}
.xpl .xpl-brand{font-size:.68rem;font-weight:700;letter-spacing:.24em;color:#c9b18a;white-space:nowrap}
.xpl .xpl-grow{flex:1;height:1px;background:linear-gradient(90deg,#f0b45a55,transparent)}
.xpl button.xpl-list{display:none;min-height:30px;padding:2px 12px;font-size:.78rem;white-space:nowrap}
#center.multi .xpl button.xpl-list{display:inline-block}
/* เว้นที่ให้ปุ่มเปิดบานนำทางที่มุมบน ไม่ให้บังหัวเครื่องเล่น */
#center.deck.multi:not(.thumbs) #viewer>.xpl:not(.xpl-full) .xpl-brand{margin-left:40px}
:root[data-hand="left"] #center.deck.multi:not(.thumbs) #viewer>.xpl:not(.xpl-full) button.xpl-list{margin-right:40px}
/* จอแสดงผลกระจกดำ */
.xpl .xpl-stage[hidden]{display:none}
.xpl .xpl-stage{flex:1 0 160px;min-height:160px;position:relative;border-radius:12px;overflow:hidden;background:radial-gradient(90% 70% at 50% 100%,#1c150c,transparent),#08090b;border:1px solid #000;box-shadow:0 0 0 3px #2c2e34,0 0 0 4px #55575e,inset 0 0 22px #000,0 0 var(--glow,0px) var(--glow-color,transparent)}
#viewer>.xpl .xpl-stage canvas{position:absolute;inset:0;width:100%;height:100%;display:block;max-width:none;margin:0;background:transparent;box-shadow:none;cursor:pointer}
.xpl .xpl-stage::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(168deg,#ffffff14 0,#ffffff05 34%,transparent 34.5%)}
.xpl .xpl-now{flex:none;display:flex;align-items:center;gap:8px;min-width:0;padding:5px 12px;border-radius:10px;background:#08090b;border:1px solid #000;box-shadow:inset 0 0 14px #000,0 1px 0 #ffffff17}
.xpl .xpl-title{flex:1;min-width:0;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--amber-hi);text-shadow:0 0 12px #f0b45a66}
.xpl .xpl-info{flex:none;display:flex;gap:6px;white-space:nowrap;font-size:.64rem;letter-spacing:.06em;color:#c9b18a}
.xpl .xpl-info span{padding:1px 7px;border:1px solid #f0b45a44;border-radius:4px;background:#0008}
.xpl .xpl-info span:empty{display:none}
/* ชั้นปุ่มปรับเสียงพร้อมไฟ */
.xpl .xpl-rack{flex:1 0 210px;min-height:210px;display:flex;gap:6px;padding:6px 8px;border-radius:12px;background:radial-gradient(90% 60% at 50% 100%,#1c150c,transparent),#08090b;border:1px solid #000;box-shadow:0 0 0 3px #2c2e34,0 0 0 4px #55575e,inset 0 0 22px #000,0 0 var(--glow,0px) var(--glow-color,transparent);margin:2px 4px}
.xpl .xpl-rack[hidden]{display:none}
.xpl .xpl-rack:fullscreen{border-radius:0;margin:0;padding:16px}
.xpl .xpl-pre{flex:none;width:30px;display:flex;border-right:1px solid #ffffff1c;padding-right:4px}
.xpl .xpl-scroll{flex:1;min-width:0;display:flex;overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch}
.xpl .xpl-inner{flex:1 0 100%;position:relative;display:flex}
#viewer>.xpl .xpl-inner>canvas,#viewer>.xpl .xpl-lr canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block;max-width:none;margin:0;background:transparent;box-shadow:none;pointer-events:none}
.xpl .xpl-lr{flex:none;width:30px;position:relative}
.xpl .xpl-row{flex:none;display:flex;gap:8px;align-items:center;justify-content:center;flex-wrap:wrap}
.xpl .xpl-seek{flex-wrap:nowrap;font-variant-numeric:tabular-nums;font-size:.8rem;color:var(--amber-hi);gap:10px}
.xpl .xpl-seek input{flex:1;min-width:0}
/* แถบเลื่อนแบบร่องลึกและลูกบิดโลหะ */
.xpl input[type=range]{-webkit-appearance:none;appearance:none;margin:0;height:30px;background:transparent;accent-color:var(--amber)}
.xpl input[type=range]::-webkit-slider-runnable-track{height:6px;border-radius:3px;background:linear-gradient(90deg,#b87a2b,var(--amber-hi)) 0/var(--p,0%) 100% no-repeat,#050506;box-shadow:inset 0 1px 2px #000,0 1px 0 #ffffff1c}
.xpl input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:20px;height:20px;margin-top:-7px;border-radius:50%;border:1px solid #6b6d74;background:radial-gradient(circle,var(--amber) 0 3px,transparent 3.5px),radial-gradient(circle at 35% 30%,#fff,#b9bcc3 45%,#6e7178);box-shadow:0 2px 5px #000a}
.xpl input[type=range]::-moz-range-track{height:6px;border-radius:3px;background:#050506}
.xpl input[type=range]::-moz-range-progress{height:6px;border-radius:3px;background:var(--amber)}
.xpl input[type=range]::-moz-range-thumb{width:18px;height:18px;border-radius:50%;border:1px solid #6b6d74;background:#d4d6db}
/* ปุ่มกด */
.xpl button,.xpl select{font:inherit;min-height:34px;padding:4px 12px;border:1px solid #0b0c0e;border-radius:9px;background:linear-gradient(180deg,#3a3c43,#232428);color:var(--ink);box-shadow:inset 0 1px 0 #ffffff24,0 2px 4px #0007;width:auto;margin:0;cursor:pointer}
.xpl button.xpl-fix{flex:none;color:#2a1c06;font-weight:700;background:linear-gradient(180deg,#ffe0a8,#e5a447)}
.xpl button.xpl-fix[hidden]{display:none}
.xpl button.xpl-tool{flex:none;width:34px;height:34px;min-width:0;padding:0;display:flex;align-items:center;justify-content:center}
.xpl button.xpl-tool:hover:not(:disabled){background:linear-gradient(180deg,#3a3c43,#232428);border-color:#0b0c0e}
.xpl button.xpl-mini{display:none}
.xpl.xpl-bare button.xpl-mini{display:flex}
.xpl.xpl-bare .xpl-transport,.xpl.xpl-bare .xpl-foot{display:none!important}
#viewer>.xpl.xpl-full{position:fixed!important;inset:0!important;width:auto!important;height:auto!important;max-width:none!important;margin:0!important;transform:none!important;z-index:1000;border-radius:0;border:0;padding:max(8px,env(safe-area-inset-top)) max(10px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left))}
.xpl.xpl-full button.xpl-list{display:none!important}
@container (max-width:340px){.xpl .xpl-seek{gap:5px}.xpl button.xpl-tool{width:28px;height:30px}}
.xpl button:active{box-shadow:inset 0 2px 5px #000a;transform:translateY(1px)}
.xpl button.on,.xpl button.on:hover:not(:disabled),.xpl button[aria-selected=true]{color:var(--amber-hi);border-color:#8a622a;background:linear-gradient(180deg,#2b2418,#1b1710);box-shadow:inset 0 2px 6px #000b,inset 0 -2px 0 var(--amber),0 0 9px #f0b45a33}
.xpl button svg{width:20px;height:20px;display:block;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.xpl .xpl-transport{gap:12px}
.xpl .xpl-transport button{width:46px;height:46px;padding:0;border-radius:50%;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 35% 28%,#55585f,#2a2c31 55%,#1b1c20);border-color:#08090a;box-shadow:inset 0 1px 1px #ffffff40,0 0 0 2px #2f3137,0 4px 8px #0009}
.xpl .xpl-transport button[hidden]{display:none}
.xpl .xpl-transport button.on{color:var(--amber-hi);box-shadow:inset 0 2px 5px #000c,0 0 0 2px var(--amber),0 0 10px #f0b45a66}
.xpl .xpl-transport button.xpl-big{width:68px;height:68px;color:#2a1c06;background:radial-gradient(circle at 36% 28%,#fff1d2,#f0b45a 48%,#a86c22);border-color:#5a3a10;box-shadow:inset 0 1px 2px #fff9,0 0 0 4px #26272c,0 0 0 5px #6b5331,0 6px 16px #000b}
.xpl.playing .xpl-transport button.xpl-big{box-shadow:inset 0 1px 2px #fff9,0 0 0 4px #26272c,0 0 0 5px var(--amber),0 0 22px #f0b45a88}
.xpl .xpl-big svg{width:30px;height:30px;stroke-width:2.2}
.xpl .xpl-transport select{height:34px;min-height:34px;border-radius:17px;font-variant-numeric:tabular-nums;color:var(--amber-hi);padding:0 10px}
/* แท็บแบบสวิตช์เลือกในร่อง */
.xpl [role=tablist]{align-self:center;gap:3px;padding:3px;border-radius:12px;background:#0b0c0e;box-shadow:inset 0 2px 5px #000,0 1px 0 #ffffff1a}
.xpl [role=tablist] button{border-color:transparent;background:transparent;box-shadow:none;color:var(--dim)}
.xpl [role=tablist] button[aria-selected=true]{color:#2a1c06;background:linear-gradient(180deg,#ffe0a8,#e5a447);box-shadow:inset 0 1px 0 #fff8,0 2px 6px #0008;font-weight:700}
.xpl .xpl-pane{flex:none;padding:8px;border-radius:12px;background:linear-gradient(180deg,#0f1013,#17181c);border:1px solid #05060799;box-shadow:inset 0 2px 8px #000a,0 1px 0 #ffffff17;display:flex;flex-direction:column;gap:6px}
.xpl .xpl-pane[hidden]{display:none}
.xpl .xpl-pane small{color:var(--dim)}
.xpl .xpl-pane small:empty{display:none}
.xpl .xpl-pane .xpl-row:has(>small:only-child:empty){display:none}
.xpl .xpl-chips button{border-radius:16px;min-height:32px;font-size:.82rem}
/* เฟเดอร์ EQ */
.xpl .xpl-band{position:relative;z-index:1;flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;gap:2px;font-size:.62rem;line-height:1.2;color:var(--dim);font-variant-numeric:tabular-nums;white-space:nowrap}
.xpl .xpl-band>span:first-child{color:var(--amber-hi);min-height:1.2em}
.xpl .xpl-band .xpl-track{position:relative;flex:1;width:100%;min-height:80px;touch-action:none;cursor:pointer}
.xpl .xpl-scrolls .xpl-inner .xpl-track{touch-action:pan-x}
.xpl .xpl-band .xpl-track::before{content:"";position:absolute;left:50%;top:4px;bottom:4px;width:3px;margin-left:-1.5px;border-radius:3px;background:#000a;box-shadow:1px 0 0 #ffffff1f}
.xpl .xpl-band .fill{position:absolute;left:50%;width:3px;margin-left:-1.5px;border-radius:2px;background:var(--amber);box-shadow:0 0 6px var(--amber)}
.xpl .xpl-band .knob{position:absolute;left:50%;width:min(26px,calc(100% - 3px));height:16px;transform:translate(-50%,-50%);border-radius:3px;border:1px solid #0b0c0e;background:linear-gradient(180deg,transparent 6px,#d98f2a 6px 8px,transparent 8px),linear-gradient(180deg,#f4f5f7,#a9acb3 46%,#80838b 54%,#c9ccd2);box-shadow:0 3px 7px #000e}
.xpl .xpl-pre .xpl-band{color:var(--amber)}
.xpl .xpl-rack.xpl-dense .xpl-band{font-size:.5rem;letter-spacing:-.03em}
.xpl .xpl-rack.xpl-dense .xpl-minor>span:last-child{visibility:hidden}
.xpl .xpl-foot{display:contents}
.xpl .xpl-eqbar{flex-wrap:nowrap;justify-content:safe center;overflow-x:auto;padding-bottom:2px;-webkit-overflow-scrolling:touch}
.xpl .xpl-eqbar button{flex:none;white-space:nowrap}
.xpl .xpl-eqbar button[hidden]{display:none}
.xpl .xpl-line{display:grid;grid-template-columns:86px minmax(0,1fr) 58px;align-items:center;gap:8px}
.xpl .xpl-line input{width:100%;min-width:0}
.xpl .xpl-line output{font-size:.8rem;white-space:nowrap;text-align:right;color:var(--amber-hi);font-variant-numeric:tabular-nums}
@media(max-width:560px){#viewer>.xpl{padding:8px;gap:8px}.xpl .xpl-pane button{padding:3px 9px;min-height:32px;font-size:.82rem}.xpl .xpl-chips{flex-wrap:nowrap;justify-content:flex-start;overflow-x:auto;padding-bottom:4px}.xpl .xpl-chips button{flex:none;white-space:nowrap}.xpl .xpl-line{grid-template-columns:70px minmax(0,1fr) 54px;gap:6px}.xpl .xpl-transport{gap:10px}.xpl .xpl-pane{padding:6px}}
@media(max-width:420px){.xpl .xpl-band{font-size:.56rem}.xpl .xpl-rack{gap:4px;padding:5px 5px}.xpl .xpl-pre,.xpl .xpl-lr{width:24px}}
@media(min-width:760px) and (min-height:420px){#viewer>.xpl .xpl-stage{flex-basis:230px}#viewer>.xpl .xpl-rack{flex-basis:250px}}
/* มือถือแนวนอน: ย่อจอแสดงผลและหัวเครื่อง ให้ปุ่มเล่นอยู่ในหน้าจอโดยไม่ต้องเลื่อน */
@media(max-height:500px){.xpl .xpl-info{display:none}#viewer>.xpl .xpl-now{padding:2px 10px;font-size:.8rem}#viewer>.xpl .xpl-rack{flex:1 0 100px;min-height:100px;padding:3px 6px}.xpl .xpl-band .xpl-track{min-height:34px}#viewer>.xpl{padding:6px 10px;gap:6px}#viewer>.xpl .xpl-head{display:none}#viewer>.xpl .xpl-stage{flex:1 0 64px;min-height:64px}.xpl .xpl-transport button{width:34px;height:34px}.xpl .xpl-transport button.xpl-big{width:42px;height:42px}#viewer>.xpl .xpl-now{display:none}.xpl .xpl-controls{display:flex;align-items:center;gap:10px}.xpl .xpl-seek{flex:1;min-width:0}.xpl .xpl-transport{flex-wrap:nowrap;gap:8px}.xpl .xpl-foot{display:flex;flex:none;align-items:flex-start;gap:6px}.xpl .xpl-foot [role=tablist]{flex:none}.xpl .xpl-foot .xpl-pane{flex:1;min-width:0;padding:3px 5px}}
/* ตัวเครื่องแคบ (เปิดรายการเพลงข้าง ๆ หรือจอมือถือ): ย่อปุ่มให้อยู่แถวเดียว */
@container (max-width:420px){.xpl .xpl-transport{gap:8px}.xpl .xpl-transport button{width:38px;height:38px}.xpl .xpl-transport button.xpl-big{width:54px;height:54px}.xpl .xpl-transport select{height:30px;min-height:30px;padding:0 4px;font-size:.78rem}.xpl [role=tablist] button{padding:3px 8px;font-size:.8rem}.xpl .xpl-brand{letter-spacing:.14em}.xpl .xpl-info span:first-child{display:none}}
@container (max-width:300px){.xpl .xpl-brand{display:none}.xpl .xpl-transport{flex-wrap:nowrap;gap:4px}.xpl .xpl-transport button{width:30px;height:30px;min-width:0;padding:0}.xpl .xpl-transport button.xpl-big{width:44px;height:44px}.xpl .xpl-transport select{width:42px;min-width:0;padding:0 2px}.xpl .xpl-lr{width:20px}.xpl .xpl-pre{width:20px}.xpl .xpl-rack{gap:3px;padding:4px}}
@container (max-width:210px){.xpl .xpl-pre{display:none}.xpl .xpl-lr{width:14px}.xpl .xpl-rack{gap:2px;padding:4px 2px}.xpl .xpl-band{font-size:.48rem;letter-spacing:-.05em}.xpl .xpl-transport{gap:2px}.xpl .xpl-transport button{width:26px;height:26px}.xpl .xpl-transport button.xpl-big{width:36px;height:36px}.xpl .xpl-transport select{width:34px}}
@container (max-width:300px){.xpl .xpl-transport{gap:5px}.xpl .xpl-transport button{width:32px;height:32px}.xpl .xpl-transport button.xpl-big{width:44px;height:44px}.xpl .xpl-big svg{width:22px;height:22px}.xpl .xpl-transport svg{width:17px;height:17px}.xpl .xpl-transport select{width:54px;font-size:.72rem}.xpl .xpl-brand{font-size:.58rem}.xpl [role=tablist]{gap:0}.xpl [role=tablist] button{padding:3px 6px;font-size:.74rem}.xpl .xpl-info span:nth-child(3){display:none}}
` }));
const ICONS = { play: "M8 5l11 7-11 7z", pause: "M8 5v14M16 5v14", back: "M11 6l-6 6 6 6M19 6l-6 6 6 6", ahead: "M13 6l6 6-6 6M5 6l6 6-6 6", repeat: "M17 3l3 3-3 3M20 6H8a4 4 0 0 0-4 4v1M7 21l-3-3 3-3M4 18h12a4 4 0 0 0 4-4v-1", full: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5", shrink: "M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5", fold: "M6 9l6 6 6-6", unfold: "M6 15l6-6 6 6" };
function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  svg.setAttribute("viewBox", "0 0 24 24"); path.setAttribute("d", ICONS[name]); svg.append(path);
  return svg;
}
const button = (text, run, label = text) => { const b = mk("button", { type: "button", textContent: text, onclick: run, title: label }); b.setAttribute("aria-label", label); return b };
const clock = s => Number.isFinite(s) ? Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0") : "0:00";
let box = null, ui = null, raf = 0;
function band(label, value, set, name, start) {
  const fill = mk("i", { className: "fill" }), knob = mk("i", { className: "knob" }), track = mk("div", { className: "xpl-track" }, fill, knob), out = mk("span");
  track.setAttribute("role", "slider"); track.setAttribute("aria-label", name); track.setAttribute("aria-valuemin", -12); track.setAttribute("aria-valuemax", 12); track.tabIndex = 0;
  const show = v => {
    const y = (12 - v) / 24 * 100, mid = 50;
    knob.style.top = "calc(6px + (100% - 12px) * " + y / 100 + ")";
    fill.style.top = "calc(6px + (100% - 12px) * " + Math.min(y, mid) / 100 + ")"; fill.style.height = "calc((100% - 12px) * " + Math.abs(y - mid) / 100 + ")";
    out.textContent = (v > 0 ? "+" : "") + v; track.setAttribute("aria-valuenow", v); track.dataset.v = v;
  };
  const put = v => { v = clamp(Math.round(v), -12, 12); show(v); set(v) };
  const move = e => { const r = track.getBoundingClientRect(); put(12 - (e.clientY - r.top - 6) / (r.height - 12) * 24) };
  /* เมาส์ปรับทันที นิ้วรอให้รู้ว่าลากขึ้นลงหรือแตะ (ปัดซ้ายขวาคือเลื่อนดูแถบอื่น) */
  let from = null;
  track.onpointerdown = e => { start?.(); from = { x: e.clientX, y: e.clientY, moving: e.pointerType !== "touch" || !track.closest(".xpl-scrolls .xpl-inner") }; try { track.setPointerCapture(e.pointerId) } catch (err) {} if (from.moving) move(e) };
  track.onpointermove = e => { if (!from) return; if (!from.moving && Math.abs(e.clientY - from.y) > 6 && Math.abs(e.clientY - from.y) > Math.abs(e.clientX - from.x)) from.moving = true; if (from.moving) move(e) };
  track.onpointerup = e => { if (from && !from.moving && Math.abs(e.clientX - from.x) < 8) move(e); from = null };
  track.onpointercancel = () => { from = null };
  track.ondblclick = () => { start?.(); put(0) };
  track.onkeydown = e => { const d = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); start?.(); put(+track.dataset.v + d) } };
  show(value);
  const column = mk("div", { className: "xpl-band" }, out, track, mk("span", { textContent: label }));
  column.show = show; column.track = track;
  return column;
}
const paint = input => input.style.setProperty("--p", (input.value - input.min) / (input.max - input.min) * 100 + "%");
function line(label, min, max, step, value, show, set) {
  const out = mk("output", { textContent: show(value) }), input = mk("input", { type: "range", min, max, step, value, oninput: () => { set(+input.value); out.textContent = show(+input.value); paint(input); apply() } });
  input.setAttribute("aria-label", label); paint(input);
  return mk("label", { className: "xpl-line" }, mk("span", { textContent: label }), input, out);
}
function create() {
  const canvas = mk("canvas", { onclick: toggle }), title = mk("div", { className: "xpl-title" }); title.setAttribute("data-noi18n", "");
  const info = [mk("span"), mk("span"), mk("span"), mk("span")];
  const stage = mk("div", { className: "xpl-stage" }, canvas), strip = mk("div", { className: "xpl-now" }, title, mk("div", { className: "xpl-info" }, ...info));
  const listButton = button("รายการเพลง", () => document.querySelector("#tthumbs")?.click()); listButton.className = "xpl-list";
  const brand = mk("span", { className: "xpl-brand", textContent: "X-STAGE HI-FI" }); brand.setAttribute("data-noi18n", "");
  const head = mk("div", { className: "xpl-head" }, mk("i", { className: "xpl-led" }), brand, mk("i", { className: "xpl-grow" }), listButton);
  const now = mk("span", { textContent: "0:00" }), length = mk("span", { textContent: "0:00" });
  const seek = mk("input", { type: "range", min: 0, max: 1000, step: 1, value: 0, oninput: () => { paint(seek); if (audio.duration) audio.currentTime = seek.value / 1000 * audio.duration } });
  seek.setAttribute("aria-label", "ตำแหน่งเพลง");
  const face = button("", toggle, "เล่น"); face.className = "xpl-big";
  const skip = (d, name, label) => { const b = button("", () => audio.currentTime = clamp(audio.currentTime + d, 0, audio.duration || 0), label); b.append(icon(name)); return b };
  const loop = button("", () => { audio.loop = !audio.loop; loop.classList.toggle("on", audio.loop) }, "เล่นซ้ำเพลงนี้"); loop.append(icon("repeat")); loop.classList.toggle("on", audio.loop);
  /* ซ่อน/เรียกปุ่มกลับ และขยายเครื่องเล่นเต็มจอ (ใช้ CSS เพราะ iPhone ขอเต็มจอจากหน้าเว็บไม่ได้) */
  const tool = (kind, run) => { const b = button("", run, ""); b.className = "xpl-tool " + kind; return b };
  const face2 = tool("xpl-mini", toggle);
  const fold = tool("xpl-fold", () => { state.bare = !state.bare; keep(); dress() });
  const wide = tool("xpl-wide", () => { box.classList.toggle("xpl-full"); dress() });
  const speed = mk("select", { onchange: () => { state.rate = +speed.value; apply(); mark() } }, ...[.5, .75, 1, 1.25, 1.5, 2].map(v => mk("option", { value: v, textContent: v + "×" }))); speed.value = state.rate; speed.setAttribute("aria-label", "ความเร็ว");
  /* EQ: ปุ่มที่เห็นปรับตามความกว้างจอ (10, 15, 31) แถบเสียงข้างในเป็น 31 แถบเสมอ ปุ่มใหญ่หนึ่งปุ่มจึงพาแถบรอบข้างไปด้วย */
  let cols = [], shown = 0, side = 0, detail = false;
  const values = () => state.link || !side ? state.left : state.right;
  const hzLabel = hz => hz < 1000 ? String(Math.floor(hz)) : hz / 1000 + "k";
  const preamp = band("Pre", state.preamp, v => { state.preamp = v; apply() }, "ระดับรวม EQ");
  const leds = mk("canvas"), meters = mk("canvas"), inner = mk("div", { className: "xpl-inner" }, leds), scroller = mk("div", { className: "xpl-scroll" }, inner);
  const rack = mk("div", { className: "xpl-rack" }, mk("div", { className: "xpl-pre" }, preamp), scroller, mk("div", { className: "xpl-lr" }, meters));
  const redraw = () => cols.forEach(c => c.show(values()[c.center]));
  function column(center, lo, hi) {
    let base = null;
    const col = band(hzLabel(HZ31[center]), values()[center], v => {
      if (!base) base = [state.left.slice(), state.right.slice()];
      const from = base[state.link ? 0 : side], delta = v - from[center], targets = state.link ? [state.left, state.right] : [side ? state.right : state.left];
      for (let j = lo; j <= hi; j++) { const next = j === center ? v : clamp(from[j] + delta, -12, 12); for (const t of targets) t[j] = next }
      state.preset = ""; mark(); apply();
    }, (state.link ? "EQ " : side ? "ขวา " : "ซ้าย ") + HZ31[center] + " Hz", () => base = [state.left.slice(), state.right.slice()]);
    if (shown === 31 && center % 3 !== 2) col.classList.add("xpl-minor");
    return Object.assign(col, { center, lo: HZ31[lo] / Math.pow(2, 1 / 6), hi: HZ31[hi] * Math.pow(2, 1 / 6), level: 0, peak: 0 });
  }
  function rebuild(n) {
    shown = n;
    cols = Array.from({ length: n }, (_, i) => n === 31 ? column(i, i, i) : n === 15 ? column(2 * i + 1, 2 * i, i === 14 ? 30 : 2 * i + 1) : column(3 * i + 2, i ? 3 * i + 1 : 0, i === 9 ? 30 : 3 * i + 3));
    inner.replaceChildren(leds, ...cols);
  }
  function layout() {
    const width = scroller.clientWidth; if (!width) return;
    const fits = matchMedia("(max-height:500px)").matches ? 15 : width >= 540 ? 31 : width >= 440 ? 15 : 10, n = detail ? 31 : fits;
    fine.hidden = fits === 31; fine.classList.toggle("on", detail);
    inner.style.minWidth = detail && fits < 31 ? "930px" : "";
    if (n !== shown) rebuild(n);
    rack.classList.toggle("xpl-scrolls", inner.offsetWidth > scroller.clientWidth + 1);
    rack.classList.toggle("xpl-dense", inner.offsetWidth / n < 24);
  }
  const fine = button("ละเอียด 31", () => { detail = !detail; layout(); if (!raf) frame() });
  const setEq = (eq, name) => { state.left = spread(eq); state.right = state.left.slice(); state.preset = name; state.on = true; redraw(); mark(); apply() };
  const chips = PRESETS.map(([name, eq]) => button(name, () => setEq(eq, name)));
  const power = button("EQ เปิด", () => { state.on = !state.on; mark(); apply() }, "เปิดหรือปิด EQ");
  const mine = button("ของฉัน", () => {
    if (!state.mine31) return flash("ยังไม่ได้บันทึกค่าของคุณ");
    state.left = state.mine31[0].slice(); state.right = state.mine31[1].slice(); state.preset = "ของฉัน"; state.on = true; redraw(); mark(); apply();
  }, "ใช้ค่าของฉัน");
  const store = button("บันทึกค่านี้", () => { state.mine31 = [state.left.slice(), state.right.slice()]; state.preset = "ของฉัน"; mark(); keep(); flash("บันทึกค่าของคุณแล้ว") });
  const note = mk("small");
  const flash = text => { note.textContent = text; setTimeout(() => note.textContent = "", 2000) };
  const link = button("ผูกซ้าย–ขวา", () => { state.link = !state.link; if (state.link) { state.right = state.left.slice(); side = 0 } rebuild(shown); mark(); apply() }, "ปรับซ้ายและขวาพร้อมกัน");
  const channels = ["ซ้าย (L)", "ขวา (R)"].map((name, i) => button(name, () => { side = i; rebuild(shown); mark() }));
  const mark = () => {
    power.classList.toggle("on", state.on); power.textContent = state.on ? "EQ เปิด" : "EQ ปิด";
    link.classList.toggle("on", state.link);
    channels.forEach((b, i) => { b.hidden = state.link; b.classList.toggle("on", i === side) });
    chips.forEach((b, i) => b.classList.toggle("on", state.preset === PRESETS[i][0])); mine.classList.toggle("on", state.preset === "ของฉัน");
    info[1].textContent = !state.on ? "EQ ปิด" : "EQ " + (state.preset || "กำหนดเอง");
    info[2].textContent = state.link ? "31 แถบ" : "2×31 แถบ";
    info[3].textContent = state.rate + "×";
  };
  const eqPane = mk("div", { className: "xpl-pane" },
    mk("div", { className: "xpl-row xpl-eqbar" }, power, link, ...channels, fine, ...chips, mine, store), mk("div", { className: "xpl-row" }, note));
  rebuild(10);
  new ResizeObserver(() => { layout(); if (!raf && box?.isConnected) frame() }).observe(scroller);
  /* เอฟเฟกต์เสียง */
  const comp = button("บีบเสียงให้ดังสม่ำเสมอ", () => { state.comp = !state.comp; comp.classList.toggle("on", state.comp); apply() }); comp.classList.toggle("on", state.comp);
  const soundPane = mk("div", { className: "xpl-pane" },
    line("ความดัง", 0, 1.5, .05, state.volume, v => Math.round(v * 100) + "%", v => state.volume = v),
    line("เบสหนัก", 0, 12, 1, state.bass, v => "+" + v + " dB", v => state.bass = v),
    line("เสียงก้อง", 0, 100, 5, state.reverb, v => v + "%", v => state.reverb = v),
    line("เสียงสะท้อน", 0, 100, 5, state.echo, v => v + "%", v => state.echo = v),
    line("ซ้าย–ขวา", -1, 1, .1, state.balance, v => v ? (v < 0 ? "ซ้าย " : "ขวา ") + Math.round(Math.abs(v) * 100) : "กลาง", v => state.balance = v),
    mk("div", { className: "xpl-row" }, comp));
  /* ไฟ */
  const choose = (list, key) => { const buttons = list.map(([id, name]) => button(name, () => { state[key] = id; keep(); buttons.forEach((b, i) => b.classList.toggle("on", list[i][0] === id)); if (!raf) frame() })); buttons.forEach((b, i) => b.classList.toggle("on", list[i][0] === state[key])); return buttons };
  const lightPane = mk("div", { className: "xpl-pane" },
    mk("div", { className: "xpl-row" }, ...choose(LIGHTS, "light")), mk("div", { className: "xpl-row" }, ...choose(THEMES, "theme")),
    mk("div", { className: "xpl-row" }, mk("small", { textContent: "แตะจอไฟเพื่อเล่นหรือหยุด" })));
  const panes = [["eq", "EQ + ไฟ", eqPane], ["sound", "แต่งเสียง", soundPane], ["light", "เอฟเฟกต์ไฟอื่น", lightPane]];
  const tabs = panes.map(([id, name]) => { const b = button(name, () => show(id)); b.setAttribute("role", "tab"); return b });
  const show = id => { state.tab = id; keep(); panes.forEach(([key, , pane], i) => { pane.hidden = key !== id; tabs[i].setAttribute("aria-selected", key === id) }); stage.hidden = id !== "light"; rack.hidden = id === "light"; if (box && !raf) frame() };
  const tabRow = mk("div", { className: "xpl-row" }, ...tabs); tabRow.setAttribute("role", "tablist");
  const controls = mk("div", { className: "xpl-controls" },
    mk("div", { className: "xpl-row xpl-seek" }, face2, now, seek, length, fold, wide),
    mk("div", { className: "xpl-row xpl-transport" }, loop, skip(-10, "back", "ถอย 10 วินาที"), face, skip(10, "ahead", "ไปหน้า 10 วินาที"), speed));
  const fix = button("ไม่มีเสียง? แตะเพื่อเปิดเสียงอีกครั้ง", revive); fix.className = "xpl-fix"; fix.hidden = true;
  box = mk("div", { className: "xpl" }, head, strip, fix, rack, stage, controls, mk("div", { className: "xpl-foot" }, tabRow, ...panes.map(p => p[2])), audio);
  /* ลากแถบปรับต้องไม่กลายเป็นการปัดเปลี่ยนเพลง (ปัดบนจอไฟยังเปลี่ยนเพลงได้) */
  for (const e of [head, strip, rack, controls, tabRow, eqPane, soundPane, lightPane]) e.addEventListener("pointerdown", ev => ev.stopPropagation());
  ui = { fix, fold, wide, mini: face2, canvas, title, now, length, seek, face, stage, format: info[0], rack, inner, leds, meters, cols: () => cols };
  mark(); show(state.tab); dress(); sync();
  return box;
}
function label(b, kind, text) {
  if (b.dataset.icon === kind) return;
  b.dataset.icon = kind; b.replaceChildren(icon(kind)); b.title = text; b.setAttribute("aria-label", text);
}
function dress() {
  const full = box.classList.contains("xpl-full");
  box.classList.toggle("xpl-bare", !!state.bare);
  label(ui.fold, state.bare ? "unfold" : "fold", state.bare ? "แสดงปุ่ม" : "ซ่อนปุ่ม");
  label(ui.wide, full ? "shrink" : "full", full ? "ออกจากเต็มจอ" : "เต็มจอ");
  if (!raf) frame();
}
addEventListener("keydown", e => { if (e.key === "Escape" && box?.isConnected && box.classList.contains("xpl-full")) { box.classList.remove("xpl-full"); dress() } });
function sync() {
  if (!ui) return;
  const playing = !audio.paused;
  box.classList.toggle("playing", playing);
  if (ui.face.dataset.playing !== String(playing)) { ui.face.dataset.playing = playing; ui.face.replaceChildren(icon(playing ? "pause" : "play")); ui.face.title = playing ? "หยุดชั่วคราว" : "เล่น"; ui.face.setAttribute("aria-label", ui.face.title) }
  label(ui.mini, playing ? "pause" : "play", playing ? "หยุดชั่วคราว" : "เล่น");
  ui.now.textContent = clock(audio.currentTime); ui.length.textContent = clock(audio.duration);
  if (document.activeElement !== ui.seek) ui.seek.value = audio.duration ? Math.round(audio.currentTime / audio.duration * 1000) : 0;
  paint(ui.seek);
}
for (const name of ["play", "pause", "timeupdate", "loadedmetadata", "emptied"]) on(name, () => { sync(); if (!raf) frame() });
/* หน้าเครื่องเล่นของเพลง name (ใช้กล่องเดิมซ้ำ เพลงถัดไปจึงเล่นต่อได้) */
function view(name) {
  if (!box) create();
  /* เปิดใหม่จากหน้าอื่น เริ่มที่ขนาดปกติ */
  if (!box.isConnected && box.classList.contains("xpl-full")) { box.classList.remove("xpl-full"); dress() }
  ui.title.textContent = name.replace(/\.[^.]+$/, "");
  const kind = /\.([a-z0-9]{2,4})$/i.exec(name); ui.format.textContent = kind ? kind[1].toUpperCase() : "";
  audio.playbackRate = audio.defaultPlaybackRate = state.rate;
  apply(); sync();
  if (!raf) raf = requestAnimationFrame(frame);
  return box;
}

/* ---------- เอฟเฟกต์ไฟ ---------- */
const levels = new Float32Array(64), peaks = new Float32Array(64), freq = new Uint8Array(1024), wave = new Uint8Array(2048);
let sparks = [], glow = 0;
const hue = (x, light = 60, alpha = 1) => "hsla(" + Math.round(THEMES.find(t => t[0] === state.theme)[2](x)) % 360 + ",95%," + light + "%," + alpha + ")";
/* ความแรงของ 64 ช่วงความถี่ (แบ่งแบบลอการิทึม) ขึ้นเร็ว ลงช้า จึงไม่กะพริบแรง */
function listen() {
  const playing = !audio.paused && graph;
  if (playing) { graph.analyser.getByteFrequencyData(freq); graph.analyser.getByteTimeDomainData(wave) }
  let energy = 0;
  for (let i = 0; i < 64; i++) {
    let v = 0;
    if (playing) { const a = Math.floor(Math.pow(700, i / 64)) + 1, z = Math.max(a + 1, Math.floor(Math.pow(700, (i + 1) / 64)) + 1); for (let k = a; k < z; k++) v = Math.max(v, freq[k] / 255) }
    levels[i] += (v - levels[i]) * (v > levels[i] ? .5 : .12);
    peaks[i] = Math.max(levels[i], peaks[i] - .008);
    energy += levels[i];
  }
  if (!playing) wave.fill(128);
  return energy / 64;
}
const fineData = new Uint8Array(4096), peakData = new Float32Array(1024), meter = [{ level: 0, clip: 0 }, { level: 0, clip: 0 }];
function sized(cv) {
  const W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
  if (!W || !H) return null;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr) }
  const x = cv.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
  return { x, W, H };
}
/* วาดแท่งไฟ LED หลังปุ่มแต่ละปุ่ม ตามความแรงของย่านความถี่ที่ปุ่มนั้นคุม */
function lamps() {
  const cv = sized(ui.leds), playing = !audio.paused && graph, lit = state.light !== "off", cols = ui.cols();
  let busy = false;
  if (playing) graph.fine.getByteFrequencyData(fineData);
  if (cv) {
    const bin = playing ? context().sampleRate / graph.fine.fftSize : 1;
    cols.forEach((col, i) => {
      let v = 0;
      if (playing) for (let k = Math.max(1, Math.floor(col.lo / bin)), z = Math.min(fineData.length - 1, Math.ceil(col.hi / bin)); k <= z; k++) v = Math.max(v, fineData[k] / 255);
      col.level += (v - col.level) * (v > col.level ? .55 : .14);
      col.peak = Math.max(col.level, col.peak - .008);
      if (col.level > .01) busy = true;
      if (!lit) return;
      const track = col.track, w = Math.max(5, Math.min(20, col.offsetWidth * .62)), left = col.offsetLeft + (col.offsetWidth - w) / 2, top = col.offsetTop + track.offsetTop + 3, height = track.offsetHeight - 6;
      const rows = Math.max(1, Math.floor(height / 6)), on = Math.round(col.level * rows), t = cols.length > 1 ? i / (cols.length - 1) : 0;
      cv.x.fillStyle = "#ffffff0d";
      for (let r = on; r < rows; r++) cv.x.fillRect(left, top + height - (r + 1) * 6, w, 4);
      for (let r = 0; r < on; r++) { cv.x.fillStyle = hue(state.theme === "gold" ? r / rows : t, 46 + r / rows * 30, .88); cv.x.fillRect(left, top + height - (r + 1) * 6, w, 4) }
      if (col.peak > .02) { cv.x.fillStyle = "#fff3d6"; cv.x.fillRect(left, top + height - Math.max(1, Math.round(col.peak * rows)) * 6 - 1, w, 2) }
    });
    if (!graph && !audio.paused) { cv.x.fillStyle = "#c9b18a"; cv.x.font = "12px sans-serif"; cv.x.textAlign = "center"; cv.x.fillText(window.T ? window.T("แตะหน้าจอ 1 ครั้งเพื่อเปิดไฟและ EQ") : "แตะหน้าจอ 1 ครั้งเพื่อเปิดไฟและ EQ", cv.W / 2, cv.H / 2) }
  }
  const m = sized(ui.meters);
  meter.forEach((side, ch) => {
    let top = 0;
    if (playing) { graph.meters[ch].getFloatTimeDomainData(peakData); for (const v of peakData) top = Math.max(top, Math.abs(v)) }
    if (top >= .999) side.clip = performance.now() + 1200;
    const level = top ? clamp((20 * Math.log10(top) + 48) / 48, 0, 1) : 0;
    side.level = Math.max(level, side.level - .025);
    if (side.level > .01) busy = true;
    if (!m) return;
    const w = m.W / 2 - 3, left = ch * (w + 4) + 1, base = m.H - 16, rows = Math.max(1, Math.floor((base - 14) / 6)), on = Math.round(side.level * rows);
    for (let r = 0; r < rows; r++) { const t = r / rows; m.x.fillStyle = r < on ? (t > .9 ? "#e5484d" : t > .72 ? "#ffcf4a" : "#3fc47e") : "#ffffff0d"; m.x.fillRect(left, base - (r + 1) * 6, w, 4) }
    m.x.font = "bold 10px sans-serif"; m.x.textAlign = "center"; m.x.fillStyle = "#ffe0a8"; m.x.fillText(ch ? "R" : "L", left + w / 2, m.H - 4);
    if (side.clip > performance.now()) { m.x.fillStyle = "#e5484d"; m.x.fillRect(left, 2, w, 8) }
  });
  return busy;
}
function frame(time = 0) {
  cancelAnimationFrame(raf);
  raf = 0;
  if (!box?.isConnected) return;
  const cv = ui.canvas, W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
  const energy = listen(), bass = (levels[2] + levels[6] + levels[10]) / 3;
  glow += (bass - glow) * .2;
  for (const el of [ui.stage, ui.rack]) {
    el.style.setProperty("--glow", state.light === "off" ? "0px" : Math.round(glow * 30) + "px");
    el.style.setProperty("--glow-color", hue(.5, 55, glow * .7));
  }
  const busy = ui.rack.hidden ? false : lamps();
  if (W && H) {
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr) }
    const x = cv.getContext("2d");
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.globalCompositeOperation = "source-over";
    x.clearRect(0, 0, W, H);
    draw[state.light]?.(x, W, H, time / 1000, energy, bass);
    if (!graph && !audio.paused) { x.fillStyle = "#c9b18a"; x.font = "12px sans-serif"; x.textAlign = "center"; x.fillText(window.T ? window.T("แตะหน้าจอ 1 ครั้งเพื่อเปิดไฟและ EQ") : "แตะหน้าจอ 1 ครั้งเพื่อเปิดไฟและ EQ", W / 2, H - 10) }
  }
  /* หยุดเพลงแล้ววาดต่อจนแสงจางหมด */
  if (!audio.paused || busy || levels.some(v => v > .01)) raf = requestAnimationFrame(frame);
}
const draw = {
  /* แท่งไฟ LED เป็นช่อง ๆ พร้อมจุดค้างยอดและเงาสะท้อน */
  bars(x, W, H) {
    const n = W < 560 ? 32 : 64, side = 12, gap = W < 560 ? 3 : 2, w = (W - side * 2 - gap * (n - 1)) / n, top = H < 110 ? 30 : 38, base = H < 110 ? H - 4 : H - 48, step = 6, rows = Math.max(1, Math.floor((base - top) / step));
    x.fillStyle = "#ffffff0d";
    for (let i = 0; i < n; i++) for (let r = 0; r < rows; r++) x.fillRect(side + i * (w + gap), base - (r + 1) * step, w, step - 2);
    for (let i = 0; i < n; i++) {
      const k = Math.floor(i * 64 / n), left = side + i * (w + gap), lit = Math.max(1, Math.round(levels[k] * rows));
      for (let r = 0; r < lit; r++) { x.fillStyle = hue(state.theme === "gold" ? r / rows : i / n, 46 + r / rows * 30); x.fillRect(left, base - (r + 1) * step, w, step - 2) }
      x.fillStyle = hue(state.theme === "gold" ? .2 : i / n, 60, .16); x.fillRect(left, base + 3, w, Math.min(16, lit * step * .22));
      x.fillStyle = "#fff3d6"; x.fillRect(left, base - Math.max(1, Math.round(peaks[k] * rows)) * step - 3, w, 2);
    }
  },
  ring(x, W, H, t, energy, bass) {
    const cx = W / 2, cy = H / 2 + 6, r = Math.min(W, H) * .2 * (1 + bass * .25), reach = Math.min(W, H) * .26, n = 96;
    const core = x.createRadialGradient(cx, cy, 0, cx, cy, r); core.addColorStop(0, hue(.5, 75, .2 + bass * .7)); core.addColorStop(1, hue(.1, 45, .05));
    x.fillStyle = core; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    x.lineWidth = Math.max(2, r * 6.28 / n * .6); x.lineCap = "round";
    for (let i = 0; i < n; i++) {
      const side = i < n / 2 ? i : n - 1 - i, v = levels[Math.floor(side * 56 / (n / 2))], a = i / n * Math.PI * 2 - Math.PI / 2 + t * .15;
      x.strokeStyle = hue(side / (n / 2)); x.beginPath(); x.moveTo(cx + Math.cos(a) * (r + 4), cy + Math.sin(a) * (r + 4)); x.lineTo(cx + Math.cos(a) * (r + 5 + v * reach), cy + Math.sin(a) * (r + 5 + v * reach)); x.stroke();
    }
  },
  wave(x, W, H, t, energy) {
    x.globalCompositeOperation = "lighter";
    for (let layer = 0; layer < 3; layer++) {
      x.strokeStyle = hue(layer / 3 + t * .03 % 1, 60, .85); x.lineWidth = 3 - layer * .7; x.shadowColor = x.strokeStyle; x.shadowBlur = 14; x.beginPath();
      for (let i = 0; i <= 200; i++) {
        const v = (wave[(i * 5 + layer * 90) % 2048] - 128) / 128, y = H / 2 + v * H * .42 * (1 - layer * .2) + Math.sin(i / 22 + t * 2 + layer * 2) * (3 + energy * 18);
        i ? x.lineTo(i / 200 * W, y) : x.moveTo(0, y);
      }
      x.stroke();
    }
    x.shadowBlur = 0;
  },
  disco(x, W, H, t, energy, bass) {
    x.globalCompositeOperation = "lighter";
    for (let i = 0; i < 6; i++) {
      const v = levels[2 + i * 10], top = W * (i + .5) / 6, aim = top + Math.sin(t * (.5 + i * .11) + i * 1.7) * W * .35, spread = 18 + v * W * .09;
      const beam = x.createLinearGradient(top, 0, aim, H); beam.addColorStop(0, hue(i / 6, 65, .15 + v * .75)); beam.addColorStop(1, hue(i / 6, 55, 0));
      x.fillStyle = beam; x.beginPath(); x.moveTo(top - 4, 0); x.lineTo(top + 4, 0); x.lineTo(aim + spread, H); x.lineTo(aim - spread, H); x.fill();
      x.fillStyle = hue(i / 6, 70, .5 + v * .5); x.beginPath(); x.arc(top, 4, 4 + v * 7, 0, 7); x.fill();
    }
    const cols = 10, w = W / cols, h = 16;
    for (let row = 0; row < 3; row++) for (let i = 0; i < cols; i++) { const v = levels[(i * 6 + row * 7) % 60]; x.fillStyle = hue(((i + row) % 5) / 5, 50, .08 + v * v * .8); x.fillRect(i * w + 2, H - (3 - row) * (h + 3), w - 4, h) }
  },
  spark(x, W, H, t, energy, bass) {
    if (bass > .35 && !audio.paused) for (let i = 0; i < bass * 6 && sparks.length < 260; i++) { const a = Math.random() * 6.28, speed = (1 + Math.random() * 3) * (.5 + bass); sparks.push({ x: W / 2, y: H / 2, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 1, c: Math.random() }) }
    x.globalCompositeOperation = "lighter";
    sparks = sparks.filter(p => (p.life -= .012) > 0);
    for (const p of sparks) { p.x += p.vx; p.y += p.vy; p.vy += .015; x.fillStyle = hue(p.c, 65, p.life); x.beginPath(); x.arc(p.x, p.y, 1 + p.life * 3, 0, 7); x.fill() }
    x.fillStyle = hue(.2, 70, .25 + bass * .6); x.beginPath(); x.arc(W / 2, H / 2, 10 + bass * 34, 0, 7); x.fill();
  },
};
return { get audio() { return audio }, on, view, play, toggle, state, apply, connected: () => !!graph, analyser: () => graph?.analyser };
})();
