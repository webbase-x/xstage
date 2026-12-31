/* เครื่องเล่นเสียง: EQ 10 แถบ ค่าสำเร็จรูป เอฟเฟกต์เสียง และเอฟเฟกต์ไฟตามจังหวะ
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
  const list = a => HZ31.map((_, i) => +a?.[i] || 0);
  return { mode: p.mode === "31" ? "31" : "10", left: list(p.left), right: list(p.right), link: p.link !== false, mine31: p.mine31 || null,
    eq: HZ.map((_, i) => +p.eq?.[i] || 0), preamp: +p.preamp || 0, preset: p.preset ?? "ปกติ", mine: p.mine || null, on: p.on !== false, bass: +p.bass || 0, reverb: +p.reverb || 0, echo: +p.echo || 0,
    balance: +p.balance || 0, comp: !!p.comp, volume: p.volume ?? 1, rate: p.rate || 1, light: p.light || "bars", theme: p.skin === 2 ? p.theme || "gold" : p.theme && p.theme !== "rainbow" ? p.theme : "gold", skin: 2, tab: p.tab || "eq" };
})();
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(state)) } catch (e) {} };

/* ---------- ตัวเล่นและสายเสียง ---------- */
const audio = mk("audio", { preload: "metadata" });
audio.setAttribute("playsinline", "");
let ac = null, graph = null;
const context = () => ac || (ac = new (window.AudioContext || window.webkitAudioContext)());
function build(c) {
  const gain = () => c.createGain(), filter = (type, hz, q) => { const f = c.createBiquadFilter(); f.type = type; f.frequency.value = hz; if (q) f.Q.value = q; return f };
  const source = c.createMediaElementSource(audio), pre = gain(), bands = HZ.map((hz, i) => filter(i === 0 ? "lowshelf" : i === HZ.length - 1 ? "highshelf" : "peaking", hz, i && i < HZ.length - 1 ? 1.3 : 0));
  const bass = filter("lowshelf", 110), comp = c.createDynamicsCompressor(), dry = gain(), wet = gain(), mix = gain();
  comp.threshold.value = -26; comp.ratio.value = 4;
  const pan = c.createStereoPanner ? c.createStereoPanner() : gain(), volume = gain(), analyser = c.createAnalyser();
  analyser.fftSize = 2048; analyser.smoothingTimeConstant = .78;
  source.connect(pre);
  bands.reduce((a, b) => (a.connect(b), b)).connect(bass);
  /* 2x31: แยกซ้ายขวา ข้างละ 31 แถบ (1/3 ออกเทฟ) เสียงโมโนถูกคัดลอกให้ครบสองข้างก่อนแยก */
  const up = gain(), split = c.createChannelSplitter(2), join = c.createChannelMerger(2);
  up.channelCount = 2; up.channelCountMode = "explicit"; up.channelInterpretation = "speakers"; up.connect(split);
  const sides = [0, 1].map(ch => {
    const list = HZ31.map(hz => filter("peaking", hz, 4.32));
    split.connect(list[0], ch); list.reduce((a, b) => (a.connect(b), b)).connect(join, 0, ch);
    return list;
  });
  join.connect(bass);
  bass.connect(dry); dry.connect(mix); bass.connect(comp); comp.connect(wet); wet.connect(mix);
  mix.connect(pan); pan.connect(volume); volume.connect(analyser); analyser.connect(c.destination);
  return { pre, bands, up, sides, mode: "", bass, dry, wet, pan, volume, analyser, echo: null, reverb: null };
}
function apply() {
  keep();
  audio.playbackRate = audio.defaultPlaybackRate = state.rate;
  if (!graph) { audio.volume = Math.min(1, state.volume); return }
  const g = graph, on = state.on;
  audio.volume = 1;
  g.pre.gain.value = on ? Math.pow(10, state.preamp / 20) : 1;
  if (g.mode !== state.mode) { if (g.mode) g.pre.disconnect(); g.pre.connect(state.mode === "31" ? g.up : g.bands[0]); g.mode = state.mode }
  g.bands.forEach((f, i) => f.gain.value = on ? state.eq[i] : 0);
  g.sides.forEach((list, ch) => list.forEach((f, i) => f.gain.value = on ? (ch ? state.right : state.left)[i] : 0));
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
function play() { hook(); return audio.play().catch(() => {}) }
const toggle = () => audio.paused ? play() : audio.pause();
audio.addEventListener("play", () => { if (graph) context().resume().catch(() => {}) });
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
#center.deck.multi:has(#viewer>.xpl) #tthumbs{display:none}
/* จอแสดงผลกระจกดำ */
.xpl .xpl-stage{flex:1 0 160px;min-height:160px;position:relative;border-radius:12px;overflow:hidden;background:radial-gradient(90% 70% at 50% 100%,#1c150c,transparent),#08090b;border:1px solid #000;box-shadow:0 0 0 3px #2c2e34,0 0 0 4px #55575e,inset 0 0 22px #000,0 0 var(--glow,0px) var(--glow-color,transparent)}
#viewer>.xpl .xpl-stage canvas{position:absolute;inset:0;width:100%;height:100%;display:block;max-width:none;margin:0;background:transparent;box-shadow:none;cursor:pointer}
.xpl .xpl-stage::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(168deg,#ffffff14 0,#ffffff05 34%,transparent 34.5%)}
.xpl .xpl-title{position:absolute;left:14px;right:14px;top:9px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--amber-hi);text-shadow:0 0 12px #f0b45a66,0 1px 4px #000;pointer-events:none}
.xpl .xpl-info{position:absolute;left:14px;right:14px;bottom:7px;display:flex;gap:6px;justify-content:flex-end;white-space:nowrap;overflow:hidden;font-size:.64rem;letter-spacing:.06em;color:#c9b18a;pointer-events:none}
.xpl .xpl-info span{padding:1px 7px;border:1px solid #f0b45a44;border-radius:4px;background:#0008}
.xpl .xpl-info span:empty{display:none}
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
.xpl button:active{box-shadow:inset 0 2px 5px #000a;transform:translateY(1px)}
.xpl button.on,.xpl button[aria-selected=true]{color:var(--amber-hi);border-color:#8a622a;background:linear-gradient(180deg,#2b2418,#1b1710);box-shadow:inset 0 2px 6px #000b,inset 0 -2px 0 var(--amber),0 0 9px #f0b45a33}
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
.xpl .xpl-eq[hidden],.xpl .xpl-wide[hidden]{display:none}
.xpl .xpl-eq{display:flex;justify-content:space-between;gap:2px;margin:4px 0 0}
.xpl .xpl-band{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:2px;font-size:.66rem;color:var(--dim);font-variant-numeric:tabular-nums}
.xpl .xpl-band>span:first-child{color:var(--amber-hi);min-height:1.2em}
.xpl .xpl-band .xpl-track{position:relative;width:100%;height:120px;touch-action:pan-x;cursor:pointer;background:repeating-linear-gradient(180deg,#ffffff1f 0 1px,transparent 1px 27px) center 6px/72% calc(100% - 11px) no-repeat}
.xpl .xpl-band .xpl-track::before{content:"";position:absolute;left:50%;top:4px;bottom:4px;width:5px;margin-left:-2.5px;border-radius:3px;background:#000;box-shadow:inset 0 1px 2px #000,1px 0 0 #ffffff1f}
.xpl .xpl-band .fill{position:absolute;left:50%;width:3px;margin-left:-1.5px;border-radius:2px;background:var(--amber);box-shadow:0 0 6px var(--amber)}
.xpl .xpl-band .knob{position:absolute;left:50%;width:22px;height:16px;margin:-8px 0 0 -11px;border-radius:3px;border:1px solid #0b0c0e;background:linear-gradient(180deg,transparent 6px,#d98f2a 6px 8px,transparent 8px),linear-gradient(180deg,#f4f5f7,#a9acb3 46%,#80838b 54%,#c9ccd2);box-shadow:0 3px 6px #000b}
.xpl .xpl-band:first-child{color:var(--amber);border-right:1px solid #ffffff1c}
.xpl .xpl-wide{overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch;margin:4px 0 0;padding-bottom:6px}
.xpl .xpl-wide .xpl-side{min-width:744px}
.xpl .xpl-wide h4{margin:4px 0 0;font-size:.72rem;font-weight:700;letter-spacing:.14em;color:#c9b18a;position:sticky;left:0;width:max-content}
.xpl .xpl-wide .xpl-eq{margin:0;gap:0}
.xpl .xpl-wide .xpl-band{min-width:24px;font-size:.55rem;border:0;color:var(--dim)}
.xpl .xpl-wide .xpl-band .xpl-track{height:92px;background-size:80% calc(100% - 11px);background-image:repeating-linear-gradient(180deg,#ffffff1a 0 1px,transparent 1px 20px)}
.xpl .xpl-wide .xpl-band .knob{width:17px;height:12px;margin:-6px 0 0 -8.5px;background:linear-gradient(180deg,transparent 4px,#d98f2a 4px 6px,transparent 6px),linear-gradient(180deg,#f4f5f7,#8b8e96)}
.xpl .xpl-line{display:grid;grid-template-columns:86px minmax(0,1fr) 58px;align-items:center;gap:8px}
.xpl .xpl-line input{width:100%;min-width:0}
.xpl .xpl-line output{font-size:.8rem;white-space:nowrap;text-align:right;color:var(--amber-hi);font-variant-numeric:tabular-nums}
@media(max-width:560px){#viewer>.xpl{padding:8px;gap:8px}.xpl .xpl-pane button{padding:3px 9px;min-height:32px;font-size:.82rem}.xpl .xpl-chips{flex-wrap:nowrap;justify-content:flex-start;overflow-x:auto;padding-bottom:4px}.xpl .xpl-chips button{flex:none;white-space:nowrap}.xpl .xpl-line{grid-template-columns:70px minmax(0,1fr) 54px;gap:6px}.xpl .xpl-transport{gap:10px}.xpl .xpl-pane{padding:6px}}
@media(max-width:420px){.xpl .xpl-band{font-size:.58rem}.xpl .xpl-band .knob{width:17px;margin-left:-8.5px}}
@media(min-width:760px) and (min-height:420px){#viewer>.xpl .xpl-stage{flex-basis:230px}}
/* มือถือแนวนอน: ย่อจอแสดงผลและหัวเครื่อง ให้ปุ่มเล่นอยู่ในหน้าจอโดยไม่ต้องเลื่อน */
@media(max-height:500px){.xpl .xpl-info{display:none}#viewer>.xpl{padding:6px 10px;gap:6px}#viewer>.xpl .xpl-head{display:none}#viewer>.xpl .xpl-stage{flex:1 0 64px;min-height:64px}.xpl .xpl-transport button{width:36px;height:36px}.xpl .xpl-transport button.xpl-big{width:46px;height:46px}}
/* ตัวเครื่องแคบ (เปิดรายการเพลงข้าง ๆ หรือจอมือถือ): ย่อปุ่มให้อยู่แถวเดียว */
@container (max-width:420px){.xpl .xpl-transport{gap:8px}.xpl .xpl-transport button{width:38px;height:38px}.xpl .xpl-transport button.xpl-big{width:54px;height:54px}.xpl .xpl-transport select{height:30px;min-height:30px;padding:0 4px;font-size:.78rem}.xpl [role=tablist] button{padding:3px 8px;font-size:.8rem}.xpl .xpl-brand{letter-spacing:.14em}.xpl .xpl-info span:first-child{display:none}}
@container (max-width:300px){.xpl .xpl-transport{gap:5px}.xpl .xpl-transport button{width:32px;height:32px}.xpl .xpl-transport button.xpl-big{width:44px;height:44px}.xpl .xpl-big svg{width:22px;height:22px}.xpl .xpl-transport svg{width:17px;height:17px}.xpl .xpl-transport select{width:54px;font-size:.72rem}.xpl .xpl-brand{font-size:.58rem}.xpl [role=tablist]{gap:0}.xpl [role=tablist] button{padding:3px 6px;font-size:.74rem}.xpl .xpl-info span:nth-child(3){display:none}}
` }));
const ICONS = { play: "M8 5l11 7-11 7z", pause: "M8 5v14M16 5v14", back: "M11 6l-6 6 6 6M19 6l-6 6 6 6", ahead: "M13 6l6 6-6 6M5 6l6 6-6 6", repeat: "M17 3l3 3-3 3M20 6H8a4 4 0 0 0-4 4v1M7 21l-3-3 3-3M4 18h12a4 4 0 0 0 4-4v-1", full: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" };
function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  svg.setAttribute("viewBox", "0 0 24 24"); path.setAttribute("d", ICONS[name]); svg.append(path);
  return svg;
}
const button = (text, run, label = text) => { const b = mk("button", { type: "button", textContent: text, onclick: run, title: label }); b.setAttribute("aria-label", label); return b };
const clock = s => Number.isFinite(s) ? Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0") : "0:00";
let box = null, ui = null, raf = 0;
function band(label, value, set, name) {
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
  track.onpointerdown = e => { from = { x: e.clientX, y: e.clientY, moving: e.pointerType !== "touch" }; try { track.setPointerCapture(e.pointerId) } catch (err) {} if (from.moving) move(e) };
  track.onpointermove = e => { if (!from) return; if (!from.moving && Math.abs(e.clientY - from.y) > 6 && Math.abs(e.clientY - from.y) > Math.abs(e.clientX - from.x)) from.moving = true; if (from.moving) move(e) };
  track.onpointerup = e => { if (from && !from.moving && Math.abs(e.clientX - from.x) < 8) move(e); from = null };
  track.onpointercancel = () => { from = null };
  track.ondblclick = () => put(0);
  track.onkeydown = e => { const d = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); put(+track.dataset.v + d) } };
  show(value);
  const column = mk("div", { className: "xpl-band" }, out, track, mk("span", { textContent: label }));
  column.show = show;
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
  const stage = mk("div", { className: "xpl-stage" }, canvas, title, mk("div", { className: "xpl-info" }, ...info));
  const listButton = button("รายการเพลง", () => document.querySelector("#tthumbs")?.click()); listButton.className = "xpl-list";
  const brand = mk("span", { className: "xpl-brand", textContent: "X-STAGE HI-FI" }); brand.setAttribute("data-noi18n", "");
  const head = mk("div", { className: "xpl-head" }, mk("i", { className: "xpl-led" }), brand, mk("i", { className: "xpl-grow" }), listButton);
  const now = mk("span", { textContent: "0:00" }), length = mk("span", { textContent: "0:00" });
  const seek = mk("input", { type: "range", min: 0, max: 1000, step: 1, value: 0, oninput: () => { paint(seek); if (audio.duration) audio.currentTime = seek.value / 1000 * audio.duration } });
  seek.setAttribute("aria-label", "ตำแหน่งเพลง");
  const face = button("", toggle, "เล่น"); face.className = "xpl-big";
  const skip = (d, name, label) => { const b = button("", () => audio.currentTime = clamp(audio.currentTime + d, 0, audio.duration || 0), label); b.append(icon(name)); return b };
  const loop = button("", () => { audio.loop = !audio.loop; loop.classList.toggle("on", audio.loop) }, "เล่นซ้ำเพลงนี้"); loop.append(icon("repeat")); loop.classList.toggle("on", audio.loop);
  const wide = button("", () => { if (document.fullscreenElement) document.exitFullscreen(); else stage.requestFullscreen?.().catch(() => {}) }, "ไฟเต็มจอ"); wide.append(icon("full")); wide.hidden = !stage.requestFullscreen;
  const speed = mk("select", { onchange: () => { state.rate = +speed.value; apply(); mark() } }, ...[.5, .75, 1, 1.25, 1.5, 2].map(v => mk("option", { value: v, textContent: v + "×" }))); speed.value = state.rate; speed.setAttribute("aria-label", "ความเร็ว");
  /* EQ */
  const bands = HZ.map((hz, i) => band(hz < 1000 ? hz : hz / 1000 + "k", state.eq[i], v => { state.eq[i] = v; state.preset = ""; mark(); apply() }, "EQ " + hz + " Hz"));
  const sides = ["left", "right"].map((key, ch) => HZ31.map((hz, i) => band(hz < 1000 ? hz : hz / 1000 + "k", state[key][i], v => {
    state[key][i] = v; state.preset = "";
    if (state.link) { const other = ch ? "left" : "right"; state[other][i] = v; sides[1 - ch][i].show(v) }
    mark(); apply();
  }, (ch ? "ขวา " : "ซ้าย ") + hz + " Hz")));
  const preamp = band("Pre", state.preamp, v => { state.preamp = v; apply() }, "ระดับรวม EQ");
  const small = mk("div", { className: "xpl-eq" }, preamp, ...bands);
  const wideSide = (title, list) => [mk("h4", { textContent: title }), mk("div", { className: "xpl-eq" }, ...list)];
  const big = mk("div", { className: "xpl-wide" }, mk("div", { className: "xpl-side" }, ...wideSide("ซ้าย (L)", sides[0]), ...wideSide("ขวา (R)", sides[1])));
  const redraw = () => { bands.forEach((b, i) => b.show(state.eq[i])); ["left", "right"].forEach((key, ch) => sides[ch].forEach((b, i) => b.show(state[key][i]))) };
  const setEq = (eq, name) => { if (state.mode === "31") { state.left = spread(eq); state.right = state.left.slice() } else state.eq = eq.slice(); state.preset = name; state.on = true; redraw(); mark(); apply() };
  const chips = PRESETS.map(([name, eq]) => button(name, () => setEq(eq, name)));
  const power = button("EQ เปิด", () => { state.on = !state.on; mark(); apply() }, "เปิดหรือปิด EQ");
  const mine = button("ของฉัน", () => {
    if (state.mode === "31") {
      if (!state.mine31) return flash("ยังไม่ได้บันทึกค่าของคุณ");
      state.left = state.mine31[0].slice(); state.right = state.mine31[1].slice(); state.preset = "ของฉัน"; state.on = true; redraw(); mark(); apply();
    } else if (state.mine) setEq(state.mine, "ของฉัน"); else flash("ยังไม่ได้บันทึกค่าของคุณ");
  }, "ใช้ค่าของฉัน");
  const store = button("บันทึกค่านี้", () => { if (state.mode === "31") state.mine31 = [state.left.slice(), state.right.slice()]; else state.mine = state.eq.slice(); state.preset = "ของฉัน"; mark(); keep(); flash("บันทึกค่าของคุณแล้ว") });
  const note = mk("small");
  const flash = text => { note.textContent = text; setTimeout(() => note.textContent = "", 2000) };
  const modes = [["10", "10 แถบ"], ["31", "2×31 แถบ"]].map(([id, name]) => button(name, () => { state.mode = id; state.preset = ""; mark(); apply() }));
  const link = button("ผูกซ้าย–ขวา", () => { state.link = !state.link; if (state.link) { state.right = state.left.slice(); redraw() } mark(); apply() }, "ปรับซ้ายและขวาพร้อมกัน");
  const mark = () => {
    const wideOn = state.mode === "31";
    power.classList.toggle("on", state.on); power.textContent = state.on ? "EQ เปิด" : "EQ ปิด";
    modes.forEach((b, i) => b.classList.toggle("on", (i === 1) === wideOn));
    small.hidden = wideOn; big.hidden = !wideOn; link.hidden = !wideOn; link.classList.toggle("on", state.link);
    chips.forEach((b, i) => b.classList.toggle("on", state.preset === PRESETS[i][0])); mine.classList.toggle("on", state.preset === "ของฉัน");
    info[1].textContent = !state.on ? "EQ ปิด" : "EQ " + (state.preset || "กำหนดเอง");
    info[2].textContent = wideOn ? "2×31 แถบ" : "10 แถบ";
    info[3].textContent = state.rate + "×";
  };
  const eqPane = mk("div", { className: "xpl-pane" },
    mk("div", { className: "xpl-row" }, power, ...modes, link), mk("div", { className: "xpl-row xpl-chips" }, ...chips, mine, store), small, big, mk("div", { className: "xpl-row" }, note));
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
  const panes = [["eq", "EQ", eqPane], ["sound", "แต่งเสียง", soundPane], ["light", "เอฟเฟกต์ไฟ", lightPane]];
  const tabs = panes.map(([id, name]) => { const b = button(name, () => show(id)); b.setAttribute("role", "tab"); return b });
  const show = id => { state.tab = id; keep(); panes.forEach(([key, , pane], i) => { pane.hidden = key !== id; tabs[i].setAttribute("aria-selected", key === id) }) };
  const tabRow = mk("div", { className: "xpl-row" }, ...tabs); tabRow.setAttribute("role", "tablist");
  const controls = mk("div", { className: "xpl-controls" },
    mk("div", { className: "xpl-row xpl-seek" }, now, seek, length),
    mk("div", { className: "xpl-row xpl-transport" }, loop, skip(-10, "back", "ถอย 10 วินาที"), face, skip(10, "ahead", "ไปหน้า 10 วินาที"), speed, wide));
  box = mk("div", { className: "xpl" }, head, stage, controls, tabRow, ...panes.map(p => p[2]), audio);
  /* ลากแถบปรับต้องไม่กลายเป็นการปัดเปลี่ยนเพลง (ปัดบนจอไฟยังเปลี่ยนเพลงได้) */
  for (const e of [head, controls, tabRow, eqPane, soundPane, lightPane]) e.addEventListener("pointerdown", ev => ev.stopPropagation());
  ui = { canvas, title, now, length, seek, face, stage, format: info[0] };
  mark(); show(state.tab); sync();
  return box;
}
function sync() {
  if (!ui) return;
  const playing = !audio.paused;
  box.classList.toggle("playing", playing);
  if (ui.face.dataset.playing !== String(playing)) { ui.face.dataset.playing = playing; ui.face.replaceChildren(icon(playing ? "pause" : "play")); ui.face.title = playing ? "หยุดชั่วคราว" : "เล่น"; ui.face.setAttribute("aria-label", ui.face.title) }
  ui.now.textContent = clock(audio.currentTime); ui.length.textContent = clock(audio.duration);
  if (document.activeElement !== ui.seek) ui.seek.value = audio.duration ? Math.round(audio.currentTime / audio.duration * 1000) : 0;
  paint(ui.seek);
}
for (const name of ["play", "pause", "timeupdate", "loadedmetadata", "emptied"]) audio.addEventListener(name, () => { sync(); if (!raf) frame() });
/* หน้าเครื่องเล่นของเพลง name (ใช้กล่องเดิมซ้ำ เพลงถัดไปจึงเล่นต่อได้) */
function view(name) {
  if (!box) create();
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
function frame(time = 0) {
  raf = 0;
  if (!box?.isConnected) return;
  const cv = ui.canvas, W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
  if (W && H) {
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr) }
    const x = cv.getContext("2d"), energy = listen(), bass = (levels[2] + levels[6] + levels[10]) / 3;
    glow += (bass - glow) * .2;
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.globalCompositeOperation = "source-over";
    x.clearRect(0, 0, W, H);
    ui.stage.style.setProperty("--glow", state.light === "off" ? "0px" : Math.round(glow * 30) + "px");
    ui.stage.style.setProperty("--glow-color", hue(.5, 55, glow * .7));
    draw[state.light]?.(x, W, H, time / 1000, energy, bass);
    if (!graph && !audio.paused) { x.fillStyle = "#c9b18a"; x.font = "12px sans-serif"; x.textAlign = "center"; x.fillText(window.T ? window.T("แตะหน้าจอ 1 ครั้งเพื่อเปิดไฟและ EQ") : "แตะหน้าจอ 1 ครั้งเพื่อเปิดไฟและ EQ", W / 2, H - 10) }
  }
  /* หยุดเพลงแล้ววาดต่อจนแสงจางหมด */
  if (!audio.paused || levels.some(v => v > .01)) raf = requestAnimationFrame(frame);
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
return { audio, view, play, toggle, state, apply, connected: () => !!graph, analyser: () => graph?.analyser };
})();
