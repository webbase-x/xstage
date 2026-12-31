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
const THEMES = [["rainbow", "รุ้ง", i => i * 300], ["ocean", "ทะเล", i => 175 + i * 75], ["fire", "ไฟ", i => i * 55], ["neon", "นีออน", i => 275 + i * 80]];
const state = (() => {
  let p = {}; try { p = JSON.parse(localStorage.getItem(KEY)) || {} } catch (e) {}
  const list = a => HZ31.map((_, i) => +a?.[i] || 0);
  return { mode: p.mode === "31" ? "31" : "10", left: list(p.left), right: list(p.right), link: p.link !== false, mine31: p.mine31 || null,
    eq: HZ.map((_, i) => +p.eq?.[i] || 0), preamp: +p.preamp || 0, preset: p.preset ?? "ปกติ", mine: p.mine || null, on: p.on !== false, bass: +p.bass || 0, reverb: +p.reverb || 0, echo: +p.echo || 0,
    balance: +p.balance || 0, comp: !!p.comp, volume: p.volume ?? 1, rate: p.rate || 1, light: p.light || "bars", theme: p.theme || "rainbow", tab: p.tab || "eq" };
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
#viewer>.xpl{position:absolute;box-sizing:border-box;display:flex;flex-direction:column;gap:6px;padding:8px;overflow-y:auto;overflow-x:hidden;border-radius:14px;background:linear-gradient(160deg,#0c4a6e,#061f30);color:#fff;font-size:.9rem;-webkit-overflow-scrolling:touch;-webkit-user-select:none;user-select:none}
.xpl .xpl-stage{flex:1 0 150px;min-height:150px;position:relative;border-radius:12px;overflow:hidden;background:#05192a}
.xpl .xpl-stage canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.xpl .xpl-title{position:absolute;left:10px;right:10px;top:6px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 6px #000;pointer-events:none}
.xpl .xpl-row{flex:none;display:flex;gap:6px;align-items:center;justify-content:center;flex-wrap:wrap}
.xpl .xpl-seek{flex-wrap:nowrap;font-variant-numeric:tabular-nums;font-size:.8rem}
.xpl .xpl-seek input{flex:1;min-width:0}
.xpl input[type=range]{accent-color:#38bdf8;margin:0;height:28px}
.xpl button,.xpl select{font:inherit;min-height:34px;padding:4px 10px;border:1px solid #1d6a94;border-radius:8px;background:#0f4f76;color:#fff;box-shadow:none;width:auto;margin:0}
.xpl button.on,.xpl button[aria-selected=true]{background:#0369a1;border-color:#7dd3fc}
.xpl button svg{width:20px;height:20px;display:block;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.xpl .xpl-big{width:52px;height:52px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:#0369a1;border-color:#7dd3fc;padding:0}
.xpl .xpl-big svg{width:26px;height:26px}
.xpl .xpl-pane{flex:none}
.xpl .xpl-pane[hidden]{display:none}
.xpl .xpl-eq[hidden],.xpl .xpl-wide[hidden]{display:none}
.xpl .xpl-eq{display:flex;justify-content:space-between;gap:2px;margin:6px 0 2px}
.xpl .xpl-band{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;font-size:.68rem;color:#a9cfe6;font-variant-numeric:tabular-nums}
.xpl .xpl-band .xpl-track{position:relative;width:100%;height:112px;touch-action:pan-x;cursor:pointer}
.xpl .xpl-band .xpl-track::before{content:"";position:absolute;left:50%;top:6px;bottom:6px;width:4px;margin-left:-2px;border-radius:2px;background:#17577e}
.xpl .xpl-band .fill{position:absolute;left:50%;width:4px;margin-left:-2px;background:#38bdf8}
.xpl .xpl-band .knob{position:absolute;left:50%;width:20px;height:12px;margin:-6px 0 0 -10px;border-radius:4px;background:#fff;box-shadow:0 0 6px #38bdf8}
.xpl .xpl-band:first-child{color:#ffd27a;border-right:1px solid #17577e}
.xpl .xpl-wide{overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch;margin:6px 0 2px;padding-bottom:6px}
.xpl .xpl-wide .xpl-side{min-width:744px}
.xpl .xpl-wide h4{margin:4px 0 0;font-size:.75rem;font-weight:700;color:#ffd27a;position:sticky;left:0;width:max-content}
.xpl .xpl-wide .xpl-eq{margin:0;gap:0}
.xpl .xpl-wide .xpl-band{min-width:24px;font-size:.55rem;border:0;color:#a9cfe6}
.xpl .xpl-wide .xpl-band .xpl-track{height:88px}
.xpl .xpl-wide .xpl-band .knob{width:16px;height:10px;margin:-5px 0 0 -8px}
.xpl .xpl-line{display:grid;grid-template-columns:86px minmax(0,1fr) 58px;align-items:center;gap:8px}
.xpl .xpl-line input{width:100%;min-width:0}
.xpl .xpl-line output{font-size:.8rem;white-space:nowrap;text-align:right}
@media(max-width:560px){.xpl button,.xpl select{padding:3px 8px;min-height:32px;font-size:.82rem}.xpl .xpl-chips{flex-wrap:nowrap;justify-content:flex-start;overflow-x:auto;padding-bottom:4px}.xpl .xpl-chips button{flex:none;white-space:nowrap}.xpl .xpl-line{grid-template-columns:70px minmax(0,1fr) 54px;gap:6px}}
@media(max-width:420px){.xpl .xpl-band{font-size:.6rem}.xpl .xpl-band .knob{width:16px;margin-left:-8px}}
@media(min-width:760px) and (min-height:420px){#viewer>.xpl .xpl-stage{flex-basis:220px}}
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
function line(label, min, max, step, value, show, set) {
  const out = mk("output", { textContent: show(value) }), input = mk("input", { type: "range", min, max, step, value, oninput: () => { set(+input.value); out.textContent = show(+input.value); apply() } });
  input.setAttribute("aria-label", label);
  return mk("label", { className: "xpl-line" }, mk("span", { textContent: label }), input, out);
}
function create() {
  const canvas = mk("canvas", { onclick: toggle }), title = mk("div", { className: "xpl-title" }); title.setAttribute("data-noi18n", "");
  const stage = mk("div", { className: "xpl-stage" }, canvas, title);
  const now = mk("span", { textContent: "0:00" }), length = mk("span", { textContent: "0:00" });
  const seek = mk("input", { type: "range", min: 0, max: 1000, step: 1, value: 0, oninput: () => { if (audio.duration) audio.currentTime = seek.value / 1000 * audio.duration } });
  seek.setAttribute("aria-label", "ตำแหน่งเพลง");
  const face = button("", toggle, "เล่น"); face.className = "xpl-big";
  const skip = (d, name, label) => { const b = button("", () => audio.currentTime = clamp(audio.currentTime + d, 0, audio.duration || 0), label); b.append(icon(name)); return b };
  const loop = button("", () => { audio.loop = !audio.loop; loop.classList.toggle("on", audio.loop) }, "เล่นซ้ำเพลงนี้"); loop.append(icon("repeat")); loop.classList.toggle("on", audio.loop);
  const wide = button("", () => { if (document.fullscreenElement) document.exitFullscreen(); else stage.requestFullscreen?.().catch(() => {}) }, "ไฟเต็มจอ"); wide.append(icon("full")); wide.hidden = !stage.requestFullscreen;
  const speed = mk("select", { onchange: () => { state.rate = +speed.value; apply() } }, ...[.5, .75, 1, 1.25, 1.5, 2].map(v => mk("option", { value: v, textContent: v + "×" }))); speed.value = state.rate; speed.setAttribute("aria-label", "ความเร็ว");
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
    mk("div", { className: "xpl-row" }, loop, skip(-10, "back", "ถอย 10 วินาที"), face, skip(10, "ahead", "ไปหน้า 10 วินาที"), speed, wide));
  box = mk("div", { className: "xpl" }, stage, controls, tabRow, ...panes.map(p => p[2]), audio);
  /* ลากแถบปรับต้องไม่กลายเป็นการปัดเปลี่ยนเพลง (ปัดบนจอไฟยังเปลี่ยนเพลงได้) */
  for (const e of [controls, tabRow, eqPane, soundPane, lightPane]) e.addEventListener("pointerdown", ev => ev.stopPropagation());
  ui = { canvas, title, now, length, seek, face };
  mark(); show(state.tab); sync();
  return box;
}
function sync() {
  if (!ui) return;
  const playing = !audio.paused;
  if (ui.face.dataset.playing !== String(playing)) { ui.face.dataset.playing = playing; ui.face.replaceChildren(icon(playing ? "pause" : "play")); ui.face.title = playing ? "หยุดชั่วคราว" : "เล่น"; ui.face.setAttribute("aria-label", ui.face.title) }
  ui.now.textContent = clock(audio.currentTime); ui.length.textContent = clock(audio.duration);
  if (document.activeElement !== ui.seek) ui.seek.value = audio.duration ? Math.round(audio.currentTime / audio.duration * 1000) : 0;
}
for (const name of ["play", "pause", "timeupdate", "loadedmetadata", "emptied"]) audio.addEventListener(name, () => { sync(); if (!raf) frame() });
/* หน้าเครื่องเล่นของเพลง name (ใช้กล่องเดิมซ้ำ เพลงถัดไปจึงเล่นต่อได้) */
function view(name) {
  if (!box) create();
  ui.title.textContent = name.replace(/\.[^.]+$/, "");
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
    x.fillStyle = "#05192a"; x.fillRect(0, 0, W, H);
    box.style.boxShadow = state.light === "off" ? "none" : "0 0 " + Math.round(glow * 34) + "px " + hue(.3, 55, glow * .8);
    draw[state.light]?.(x, W, H, time / 1000, energy, bass);
    if (!graph && !audio.paused) { x.fillStyle = "#a9cfe6"; x.font = "12px sans-serif"; x.textAlign = "center"; x.fillText(window.T ? window.T("แตะหน้าจอ 1 ครั้งเพื่อเปิดไฟและ EQ") : "แตะหน้าจอ 1 ครั้งเพื่อเปิดไฟและ EQ", W / 2, H - 10) }
  }
  /* หยุดเพลงแล้ววาดต่อจนแสงจางหมด */
  if (!audio.paused || levels.some(v => v > .01)) raf = requestAnimationFrame(frame);
}
const draw = {
  bars(x, W, H) {
    const n = W < 420 ? 32 : 64, gap = 2, w = (W - gap * (n + 1)) / n, base = H * .82;
    for (let i = 0; i < n; i++) {
      const k = Math.floor(i * 64 / n), v = levels[k], h = Math.max(2, v * (base - 30)), left = gap + i * (w + gap);
      x.fillStyle = hue(i / n); x.fillRect(left, base - h, w, h);
      x.fillStyle = hue(i / n, 60, .25); x.fillRect(left, base + 3, w, h * .22);
      x.fillStyle = "#fff"; x.fillRect(left, base - Math.max(2, peaks[k] * (base - 30)) - 3, w, 2);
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
