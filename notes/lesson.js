"use strict";
/* สร้างสื่อการสอน: เลือกชนิดก่อน แต่ละชนิดมีหน้าสร้างของตัวเอง บันทึกเป็นชิ้นงานแยก เปิดเป็นหน้าในแท็บ
   ชิ้นงานคือรายการคลังชนิด cards: media = ชนิด, items = [{a,b,c,d,e,p}], words = ข้อความหลัก (ใช้นับ ค้น รวม และรุ่นเก่า)
   รูปถ่ายเก็บใน IndexedDB (รหัส "doc:"+fid) รายการอ้างด้วย p = "img:<รหัส>" */
(() => {
const css = document.createElement("style");
css.textContent = `
#lesson{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;background:var(--bg);color:var(--ink);position:relative;overflow:hidden}
#lesson[hidden],#lesson [hidden]{display:none!important}
body.inlesson #center>#stage,body.inlesson #thumbs,body.inlesson #tthumbs,body.inlesson #pmenu,body.inlesson #zoombar,body.inlesson:not(.xwrite) #opts,body.inlesson:not(.xwrite) #ohold,body.inlesson:not(.xwrite) #stamps,body.inlesson:not(.xwrite) #pop{display:none!important}
#lesson.lfull{position:fixed;inset:0;z-index:40;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
.lbody{flex:1;min-height:0;overflow:auto;-webkit-overflow-scrolling:touch;padding:14px}
.lwrap{max-width:860px;margin:0 auto;display:flex;flex-direction:column;gap:12px}
.ltypes{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}
.ltypes button{flex-direction:column;justify-content:flex-start;gap:6px;min-height:132px;padding:14px 10px;margin:0;border:1px solid var(--line);border-radius:16px;background:var(--card);color:var(--ink);white-space:normal;text-align:center;line-height:1.35}
.ltypes i{font-style:normal;font-size:2.4rem}.ltypes b{font-size:1rem}.ltypes small{color:var(--mute);font-size:.8rem}
.lrow{display:flex;align-items:flex-start;gap:8px;padding:8px;border:1px solid var(--line);border-radius:14px;background:var(--card)}
.lrow>.lno{width:26px;flex:none;line-height:44px;text-align:center;color:var(--mute)}
.lrow>.lf{flex:1;min-width:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:6px}
.lrow input{width:100%;box-sizing:border-box;min-height:44px;margin:0;font-size:1.05rem}
.lrow button{flex:none;width:44px;height:44px;min-height:44px;padding:0;margin:0;justify-content:center}
.lrow .lpic{font-size:1.6rem;overflow:hidden}.lrow .lpic img{width:100%;height:100%;object-fit:cover}
.lacts,.lbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center}
.lacts button,.lbar button{margin:0;min-height:44px}
.lbar label,.lacts label{display:flex;gap:6px;align-items:center}
.lbar input[type=checkbox],.lacts input[type=checkbox]{width:22px;height:22px;min-height:0;margin:0}
.lbar select,.lacts select{min-height:44px;margin:0;width:auto}
#lbulk{width:100%;box-sizing:border-box;min-height:160px;font-size:1.05rem;line-height:1.6;padding:10px}
.lnote{margin:0;text-align:center;color:var(--mute);font-size:.9rem}
.lmsg{margin:0;text-align:center;font-size:1.3rem;font-weight:700;min-height:1.6em}
.ltile{min-height:52px;min-width:52px;margin:0;padding:6px 14px;font-size:clamp(1.2rem,3.5vw,2rem);line-height:1.5;justify-content:center;background:var(--card);color:var(--ink);border:2px solid var(--line);border-radius:12px;white-space:normal}
.ltile.on{border-color:var(--brand);background:var(--soft);color:var(--ink)}
.ltile.ok{border-color:#16a34a;background:#dcfce7;color:#14532d}
.ltile.no{border-color:#dc2626;background:#fee2e2;color:#7f1d1d;animation:lshake .35s}
@keyframes lshake{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
@media(prefers-reduced-motion:reduce){.ltile.no{animation:none}}
.lpv{display:block;font-size:clamp(2.4rem,7vw,4rem);line-height:1.15}
img.lpv{max-width:100%;max-height:22vh;margin:0 auto;border-radius:10px}
.lbig{min-height:46vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;width:100%;margin:0;padding:12px;border:1px solid var(--line);border-radius:22px;background:var(--card);color:var(--ink);font-size:clamp(3rem,12vw,8rem);font-weight:700;line-height:1.4;white-space:normal;text-align:center;overflow-wrap:anywhere}
.lbig .lpv{font-size:clamp(4rem,18vw,10rem)}.lbig img.lpv{max-height:30vh}
.lcards{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px}
.lcards .ltile{min-height:110px;flex-direction:column}
.lcards .ltile.down{font-size:2.4rem;background:var(--brand);border-color:var(--brand);color:#fff}
.lpair{position:relative;display:grid;grid-template-columns:1fr 1fr;column-gap:clamp(48px,14vw,160px);row-gap:10px;touch-action:none}
.lpair .ltile{flex-direction:column;min-height:64px;user-select:none;-webkit-user-select:none}
.lpair svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}
.lpair line{stroke:var(--brand);stroke-width:4;stroke-linecap:round}.lpair line.ok{stroke:#16a34a}.lpair line.no{stroke:#dc2626}
.lslot{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;align-content:center;min-height:76px;padding:10px;border:2px dashed var(--field);border-radius:16px}
.lbank{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.lhint{text-align:center;font-size:1.3rem;margin:0}
.lwheel{display:block;width:min(100%,44vh,440px);aspect-ratio:1;margin:0 auto;flex:none;overflow:visible}
.lwheel .ldisc{transition:transform 0s cubic-bezier(.12,.66,.16,1);transform-origin:0 0}
.lwheel text{fill:#111827;font-weight:700}
.lwon{min-height:3.4em;display:flex;flex-direction:column;align-items:center;gap:6px}
.lboxes{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:12px}
.lbox{display:flex;flex-direction:column;align-items:center;gap:2px;margin:0;min-height:104px;border:2px solid var(--line);border-radius:18px;background:var(--card);color:var(--ink)}
.lbox i{font-style:normal;font-size:2.8rem;line-height:1.2}.lbox b{font-size:1.2rem}.lbox.used{opacity:.45}
.lbig.lopen{font-size:clamp(1.8rem,6vw,4rem);min-height:38vh}
.lbigq{font-size:clamp(1.6rem,5vw,2.6rem)}
.ltf{display:grid;grid-template-columns:1fr 1fr;gap:12px}.ltf .ltile{min-height:84px}
.lword{display:flex;flex-direction:column;align-items:center;gap:4px;min-height:3em;font-size:clamp(1.8rem,6vw,3rem);line-height:1.4;text-align:center}
.lbuckets{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px}
.lbucket{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:6px;margin:0;min-height:150px;padding:10px;border:2px solid var(--line);border-top-width:10px;border-radius:16px;background:var(--card);color:var(--ink);font-size:1.2rem;white-space:normal}
.lbucket span{display:flex;flex-wrap:wrap;gap:4px;justify-content:center}.lbucket i{font-style:normal;font-size:1rem;padding:2px 8px;border-radius:999px;background:var(--soft)}
.lbucket.no{border-color:#dc2626;animation:lshake .35s}
.lholes{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;width:100%;max-width:560px;margin:0 auto}
.lhole{position:relative;overflow:hidden;margin:0;min-height:88px;padding:4px;border:0;border-bottom:12px solid #78350f;border-radius:14px 14px 50% 50%;background:#a16207;color:#422006;justify-content:center;white-space:normal}
.lhole span{display:block;padding:6px 10px;border-radius:12px;background:#fde68a;font-size:clamp(1rem,4vw,1.6rem);font-weight:700;line-height:1.5;animation:lpop .25s}
.lhole.ok span{background:#bbf7d0}.lhole.no span{background:#fecaca}
@keyframes lpop{from{translate:0 100%}}
.wsgroups{display:grid;grid-template-columns:repeat(auto-fit,minmax(42mm,1fr));gap:6mm;margin-top:6mm}.wsgroups>div{border:1pt solid #000;padding:3mm}
.lgrid{display:grid;gap:2px;margin:0 auto;width:100%;max-width:min(560px,64vh);touch-action:none;user-select:none;-webkit-user-select:none}
body.inlesson:not(.xshow):has(#tools:not([hidden])) .lgrid{max-width:min(560px,calc(64vh - 96px))}
.lcell{position:relative;aspect-ratio:1;display:flex;align-items:center;justify-content:center;padding:0;margin:0;min-height:0;min-width:0;border:1px solid var(--field);border-radius:4px;background:var(--card);color:var(--ink);font-size:clamp(.9rem,3.6vw,1.6rem);line-height:1;box-shadow:none;font-weight:600}
.lcell.sel{background:var(--soft);border-color:var(--brand)}
.lcell.cur{outline:3px solid var(--brand);z-index:1}
.lcell.ok{background:#dcfce7;color:#14532d;border-color:#16a34a}
.lcell.no{background:#fee2e2;color:#7f1d1d}
.lcell sup{position:absolute;left:2px;top:1px;font-size:.55em;line-height:1;color:var(--mute);font-weight:400}
.lclues{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:6px}
.lclues button{justify-content:flex-start;text-align:left;white-space:normal;margin:0;min-height:44px;gap:8px}
.lclues button.on{border-color:var(--brand);background:var(--soft);color:var(--ink)}
.lclues .lpv,.lacts .lpv{font-size:1.7rem}.lclues img.lpv,.lacts img.lpv{height:34px;margin:0}
.lclues button.ok{text-decoration:line-through;color:#16a34a}
.lwords{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;font-size:1.3rem}
.lwords .ok{text-decoration:line-through;color:#16a34a}
.ljig{position:relative;display:grid;gap:3px;margin:0 auto;touch-action:none}
.ljig button{min-height:0;min-width:0;width:100%;height:100%;margin:0;padding:0;border:0;border-radius:3px;box-shadow:none;background-repeat:no-repeat;background-color:var(--card)}
.ljig button.on{outline:4px solid var(--brand);z-index:1}
.ljig.done{gap:0}.ljig.done button{border-radius:0}
.lcover{position:relative;margin:0 auto;width:min(520px,100%,60vh);aspect-ratio:4/3;display:flex;align-items:center;justify-content:center;border-radius:16px;overflow:hidden;background:var(--card);border:1px solid var(--line)}
.lcover>img.lpv{width:100%;height:100%;max-height:none;object-fit:contain;border-radius:0}
.lcover>.lpv{font-size:min(40vw,34vh,15rem)}
.lcover .ltiles{position:absolute;inset:0;display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:repeat(3,1fr)}
.lcover .ltiles button{min-height:0;min-width:0;margin:0;padding:0;border:1px solid #fff;border-radius:0;background:var(--brand);color:#fff;font-size:1.4rem;justify-content:center;box-shadow:none}
.lcover .ltiles button.gone{visibility:hidden}
.lchoices{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px}
.card .cover.deck b{font-size:3rem;font-weight:400}
#printbox .ws{white-space:normal}
#printbox .ws h2{text-align:center;margin:0 0 6pt}
#printbox .ws .wsname{text-align:right;margin:0 0 14pt}
#printbox .ws .wsq{margin:0 0 14pt;break-inside:avoid}
#printbox .ws .wsq>.wsp{display:inline-block;font-size:34pt;line-height:1.2;margin:0 8pt;vertical-align:middle}
#printbox .ws .wsq>img{max-height:40mm;margin:0 8pt;vertical-align:middle}
#printbox .ws .wsline{border-bottom:1px dotted #000;height:26pt}
#printbox .ws .wstok{display:inline-block;border:1px solid #000;border-radius:5pt;padding:1pt 10pt;margin:0 6pt 4pt 0}
#printbox .ws .wscut{display:grid;grid-template-columns:repeat(2,1fr)}
#printbox .ws .wscut>div{border:1px dashed #555;height:52mm;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:30pt;break-inside:avoid;text-align:center}
#printbox .ws .wscut img{max-height:30mm}
#printbox .ws .wscut span.wsp{font-size:52pt;line-height:1.1}
#printbox .ws .wsmatch{display:grid;grid-template-columns:1fr 1fr;column-gap:45mm;row-gap:10pt}
#printbox .ws .wsmatch>div{min-height:16mm;display:flex;align-items:center;gap:8pt;break-inside:avoid}
#printbox .ws .wsmatch>div:nth-child(odd){justify-content:flex-end}
#printbox .ws .wsmatch img{height:16mm}
#printbox .ws .wsgrid{display:grid;margin:0 auto 14pt;break-inside:avoid}
#printbox .ws .wsgrid span{position:relative;aspect-ratio:1;display:flex;align-items:center;justify-content:center}
#printbox .ws .wsgrid span.c{outline:1px solid #000}
#printbox .ws .wsgrid sup{position:absolute;left:2pt;top:1pt;font-size:9pt;line-height:1}
#printbox .ws .wsimg{display:block;margin:0 auto;position:relative;width:-moz-fit-content;width:fit-content}
#printbox .ws .wsimg img{max-height:170mm;max-width:100%}
#printbox .ws .wsimg i{position:absolute;border:0 dashed #000}
@media print{#printbox .ws *{-webkit-print-color-adjust:exact;print-color-adjust:exact}}`;
document.head.append(css);

const TYPES = {
  flash: { name: "บัตรคำ", icon: "🃏", tip: "เปิดทีละคำ แสดงแวบ สลับลำดับ", f: ["คำ"], pic: true, min: 1 },
  match: { name: "จับคู่คำ", icon: "🧩", tip: "แตะหาคู่ เปิดป้ายหรือคว่ำป้าย", f: ["คำ", "คู่ของคำ (เว้นว่างได้ถ้ามีรูป)"], pic: true, min: 2 },
  lines: { name: "โยงเส้น", icon: "🔗", tip: "ลากเส้นจับคู่สองฝั่ง", f: ["ข้อความฝั่งซ้าย", "คำตอบที่คู่กัน"], pic: true, min: 2 },
  sentence: { name: "เรียงคำเป็นประโยค", icon: "📝", tip: "สลับคำแล้วเรียงให้ถูก", f: ["ประโยค (เว้นวรรคระหว่างคำ)"], pic: true, min: 1 },
  spell: { name: "เรียงอักษรเป็นคำ", icon: "🔤", tip: "สะกดคำจากตัวอักษรที่สลับ", f: ["คำ", "คำใบ้"], pic: true, min: 1 },
  cross: { name: "อักษรไขว้", icon: "✏️", tip: "ใส่คำตอบและคำใบ้ ระบบวางตารางให้", f: ["คำตอบ", "คำใบ้"], pic: true, min: 2 },
  search: { name: "ค้นหาคำ", icon: "🔍", tip: "หาคำที่ซ่อนในตารางอักษร", f: ["คำ"], pic: false, min: 2 },
  jigsaw: { name: "จิกซอว์", icon: "🖼️", tip: "ต่อภาพจากรูปของคุณ", f: ["ชื่อภาพ"], pic: true, min: 1 },
  guess: { name: "ทายภาพ", icon: "❓", tip: "เปิดป้ายทีละแผ่นแล้วทาย", f: ["คำตอบ"], pic: true, min: 1 },
  quiz: { name: "เลือกคำตอบ", icon: "✅", tip: "คำถามแบบตัวเลือก", f: ["คำถาม", "คำตอบที่ถูก", "ตัวลวง 1", "ตัวลวง 2", "ตัวลวง 3"], pic: true, min: 1 },
  wheel: { name: "วงล้อสุ่ม", icon: "🎡", tip: "หมุนเลือกคำ คำถาม หรือชื่อ", f: ["คำ คำถาม หรือชื่อ"], pic: true, min: 2 },
  boxes: { name: "เปิดกล่อง", icon: "🎁", tip: "เลือกกล่อง เปิดดูคำถามข้างใน", f: ["คำถามหรือข้อความในกล่อง", "คำตอบ (เว้นว่างได้)"], pic: true, min: 2 },
  tf: { name: "ถูกหรือผิด", icon: "⚖️", tip: "อ่านแล้วตัดสินว่าถูกหรือผิด", f: ["ข้อความ", "เฉลย"], pic: true, min: 1 },
  sort: { name: "จัดกลุ่ม", icon: "🧺", tip: "แยกคำลงกลุ่มให้ถูก", f: ["คำ", "ชื่อกลุ่ม"], pic: true, min: 2 },
  mole: { name: "ตีตัวตุ่น", icon: "🔨", tip: "แตะคำที่ถูกก่อนมุดหนี", f: ["คำ", "คำใบ้ (เว้นว่างได้)"], pic: true, min: 3 },
};
const truth = it => !/^\s*(ผิด|ไม่|✗|✘|x|f|false|no)/i.test(it.b || "");
const KEYS = ["a", "b", "c", "d", "e"];
const typeOf = x => Object.hasOwn(TYPES, x.media) || window.XSlides?.is(x) ? x.media : "flash";
/* ชุดบัตรคำเดิมมีแต่ words กับ pics */
const itemsOf = x => Array.isArray(x.items) ? x.items : (x.words || []).map(a => ({ a }));

/* ---------- ตัวช่วย ---------- */
const AUTOEMO = Object.fromEntries("แมว🐱 หมา🐶 สุนัข🐶 ปลา🐟 นก🐦 ไก่🐔 เป็ด🦆 หมู🐷 วัว🐮 ควาย🐃 ม้า🐴 ช้าง🐘 ลิง🐵 เสือ🐯 สิงโต🦁 กระต่าย🐰 หนู🐭 งู🐍 กบ🐸 เต่า🐢 ผึ้ง🐝 มด🐜 ผีเสื้อ🦋 หมี🐻 ยีราฟ🦒 กุ้ง🦐 ปู🦀 หอย🐚 กา🐦 งา🌱 ข้าว🍚 ไข่🥚 นม🥛 น้ำ💧 ขนม🍪 กล้วย🍌 ส้ม🍊 แตงโม🍉 มะม่วง🥭 องุ่น🍇 แอปเปิล🍎 สับปะรด🍍 มะพร้าว🥥 บ้าน🏠 โรงเรียน🏫 วัด🛕 ตลาด🏪 รถ🚗 เรือ⛵ เครื่องบิน✈️ จักรยาน🚲 รถไฟ🚆 ต้นไม้🌳 ดอกไม้🌸 ใบไม้🍃 ภูเขา⛰️ ทะเล🌊 ฝน🌧️ ดวงอาทิตย์☀️ พระจันทร์🌙 ดาว⭐ เมฆ☁️ ไฟ🔥 ตา👁️ หู👂 จมูก👃 ปาก👄 มือ✋ เท้า🦶 ฟัน🦷 พ่อ👨 แม่👩 ครู👩‍🏫 เด็ก🧒 ปู่👴 ย่า👵 หนังสือ📖 ดินสอ✏️ ปากกา🖊️ กระเป๋า🎒 โต๊ะ🪑 นาฬิกา⏰ ร่ม☂️ หมวก🧢 เสื้อ👕 รองเท้า👟 ลูกบอล⚽ กลอง🥁".split(" ").map(s => { const m = s.match(/^([\u0E00-\u0E7F]+)(.+)$/); return [m[1], m[2]] }));
const rnd = n => Math.random() * n | 0;
const mix = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1);[a[i], a[j]] = [a[j], a[i]] } return a };
/* สลับให้ต่างจากเดิมเสมอเมื่อทำได้ */
const scramble = list => { let a = mix(list); for (let n = 0; n < 20 && new Set(list).size > 1 && a.join("\u0000") === list.join("\u0000"); n++) a = mix(list); return a };
const segs = (text, granularity) => [...new Intl.Segmenter("th", { granularity }).segment(text)].map(s => s.segment);
/* ตัวอักษรหนึ่งช่อง = พยัญชนะพร้อมสระบนล่างและวรรณยุกต์ ส่วนสระอำแยกเป็นอีกช่อง */
const clusters = word => segs(word.replace(/\s+/g, ""), "grapheme").flatMap(g => g.length > 1 && g.endsWith("ำ") ? [g.slice(0, -1), "ำ"] : [g]);
const tokens = s => s.includes("/") ? s.split("/").map(t => t.trim()).filter(Boolean) : /\s/.test(s.trim()) ? s.trim().split(/\s+/) : segs(s.trim(), "word").filter(t => t.trim());
const seeded = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
const thai = n => String(n).replace(/\d/g, d => "๐๑๒๓๔๕๖๗๘๙"[d]);
/* ข้อความของผู้ใช้ ห้ามระบบแปลภาษาแก้ */
const user = (tag, text, props = {}) => { const n = el(tag, { ...props, textContent: text }); n.setAttribute("data-noi18n", ""); return n };
const btn = (text, onclick, className = "") => el("button", { type: "button", textContent: text, onclick, className });
const win = () => { if (L.x.fx === false) return; fanfare(); confetti() };
const sound = list => { if (L.x.fx !== false) list.forEach((f, i) => beep(f, .16, i * .09)) };
const good = () => sound([660, 880]), bad = () => sound([220, 175]);

/* ---------- ตำแหน่งในแอปและการบันทึก ---------- */
const host = el("div", { id: "lesson", hidden: true }); $("#stage").before(host);
let L = null, shown = "", job = 0, stop = [];
const lessonDoc = () => { const e = trail[ti]; return e && e.doc && !e.f && (N.lib || []).find(x => x.fid === e.doc && x.kind === "cards") || null };
const picking = () => { const e = trail[ti]; return !!(e && e.lesson && !e.doc && !e.f) };
const quit = () => { stop.forEach(f => f()); stop = [] };
const later = (fn, ms) => { const t = setTimeout(fn, ms); stop.push(() => clearTimeout(t)); return t };
const listen = (target, name, fn) => { target.addEventListener(name, fn); stop.push(() => target.removeEventListener(name, fn)) };

const picValue = it => {
  if (it.p !== undefined) return it.p.startsWith("img:") ? L.img[it.p.slice(4)] || "" : it.p;
  const old = L.x.pics, a = (it.a || "").trim();
  if (old && Object.hasOwn(old, a)) return String(old[a]);
  return L.x.emo !== false && Object.hasOwn(AUTOEMO, a) ? AUTOEMO[a] : "";
};
const picEl = v => !v ? null : v.startsWith("data:image/") ? el("img", { src: v, alt: "", className: "lpv", draggable: false }) : user("span", v, { className: "lpv" });
const pic = it => picEl(picValue(it));

function saveImages() {
  if (L.sub) return L.sub.commit(); /* หน้ากิจกรรมในสไลด์/ชุดคละ: บันทึกรวมกับทั้งชุด */
  const x = L.x, img = L.img, used = new Set(L.items.map(i => i.p));
  const keep = Object.fromEntries(Object.entries(img).filter(([k]) => used.has("img:" + k))), names = Object.keys(keep).sort().join();
  /* เขียนเฉพาะเมื่อชุดรูปเปลี่ยน ไม่ให้เกิดความต่างระหว่างเครื่องโดยไม่จำเป็น */
  if (names === L.saved) return;
  L.saved = names; x.rev = Date.now();
  XSave.run("lesson:" + x.fid, () => docPut(x.fid, { s: [], lesson: { img: keep }, rev: x.rev })).then(ok => { if (ok) changed() });
}
const signature = x => JSON.stringify([x.items, x.sec, x.n, x.seed, x.emo, x.fx, x.down, x.diag, x.pics]);
function touch() {
  if (L.sub) { L.x.items = L.items; L.sub.commit(); return }
  /* ซิงก์อาจแทนที่ออบเจกต์ในคลังระหว่างที่กำลังพิมพ์ ต้องเขียนลงตัวปัจจุบัน */
  const x = L.x = (N.lib || []).find(y => y.fid === L.x.fid) || L.x;
  x.items = L.items; x.words = L.items.map(i => (i.a || "").trim()).filter(Boolean).slice(0, 200);
  const sig = signature(x); if (sig === L.sig) return; L.sig = sig;
  x.t = Date.now(); draftMark(x.fid, itemsBlank(x.items));
  navKeep();
}
/* รายการที่กรอกครบพอใช้เล่น */
function ready() {
  const t = L.type, list = L.items.filter(it => {
    const a = (it.a || "").trim(), b = (it.b || "").trim();
    if (t === "jigsaw" || t === "guess") return !!picValue(it) || (t === "jigsaw" && a);
    if (t === "match") return (a && (b || picValue(it))) || (b && picValue(it));
    if (t === "lines") return (a || picValue(it)) && (b || (a && picValue(it)));
    if (t === "quiz") return (a || picValue(it)) && b && (it.c || it.d || it.e || "").trim();
    if (t === "sort") return a && b;
    return !!a;
  });
  if (t === "sort" && new Set(list.map(it => it.b.trim())).size < 2) return [];
  return t === "cross" || t === "search" || t === "spell" ? list.filter(it => clusters(it.a).length > 1) : list;
}

/* ---------- เลือกชนิด ---------- */
function typePicker() {
  quit(); window.XSlides?.close(); L = null; host.classList.remove("lfull");
  const grid = types => el("div", { className: "ltypes" }, ...Object.entries(types).map(([id, t]) => {
    const b = el("button", { type: "button", onclick: () => create(id) }, el("i", { textContent: t.icon }), el("b", { textContent: t.name }), el("small", { textContent: t.tip }));
    b.dataset.type = id; return b;
  }));
  /* ตัวสร้างเดียว: สไลด์ เว็บไซต์ และเกมอยู่ในชิ้นเดียวกันได้ */
  const starts = window.XSlides && grid({ slides: XSlides.DECKS.slides, web: WEB, mixed: XSlides.DECKS.mixed });
  host.replaceChildren(el("div", { className: "lbody" }, el("div", { className: "lwrap" },
    el("h2", { textContent: "สร้างสื่อการสอน" }), el("p", { className: "lnote", textContent: "ทุกชิ้นอยู่ในตัวสร้างเดียว ใส่สไลด์ บล็อกเว็บ และเกมรวมกันได้" }),
    ...(starts ? [el("h3", { textContent: "เริ่มจาก" }), starts, el("h3", { textContent: "เกมและกิจกรรมสำเร็จรูป" })] : []),
    grid(TYPES))));
}
const WEB = { name: "เว็บไซต์", icon: "🌐", tip: "เว็บสำเร็จรูป เมนู ปุ่ม และบล็อกหน้าเว็บ" };
/* รอให้ตัวสร้างเปิดเสร็จ แล้วเปิดเครื่องมือนั้นให้ */
async function openWhenReady(fid, tool) {
  const ready = () => window.XSlides?.fid === fid && host.querySelector("#xdeck .xrpane");
  for (let i = 0; i < 60 && !ready(); i++) await new Promise(r => setTimeout(r, 50));
  if (ready()) XSlides.openTool(tool);
}
function create(id) {
  if (!picking()) return;
  const web = id === "web", media = web ? "mixed" : id, deck = window.XSlides?.DECKS[media];
  const x = draftNew(newEntry("cards", autoName((web ? WEB : deck || TYPES[id]).name), { media, items: [], words: [], ...(deck ? { count: 0 } : {}) }));
  const e = trail[ti]; delete e.lesson; Object.assign(e, { doc: x.fid, name: x.name });
  libRender(); drawTabs();
  if (web) openWhenReady(x.fid, "web");
}

/* ---------- หน้าสร้างและเล่น ---------- */
async function open(x) {
  quit(); host.classList.remove("lfull");
  if (window.XSlides?.is(x)) { L = null; return XSlides.open(x, host) }
  window.XSlides?.close();
  const me = L = { x, type: typeOf(x), items: [], img: {}, mode: "edit", bulk: false };
  host.replaceChildren();
  const rec = await docGet(x.fid).catch(() => null); if (L !== me) return;
  me.img = { ...(rec && rec.pages && rec.pages[0] && rec.pages[0].lesson && rec.pages[0].lesson.img) };
  me.saved = Object.keys(me.img).sort().join();
  me.items = itemsOf(x).map(i => ({ ...i }));
  me.stamp = x.t;
  while (me.items.length < TYPES[me.type].min) me.items.push({ a: "" });
  me.sig = signature({ ...x, items: me.items });
  if (ready().length >= TYPES[me.type].min) me.mode = "play";
  render();
}
function setMode(mode) {
  if (mode === "play" && ready().length < TYPES[L.type].min) {
    const need = TYPES[L.type].min;
    return walert(L.type === "quiz" ? "กรอกคำถาม คำตอบที่ถูก และตัวลวงอย่างน้อย 1 ตัว" : L.type === "jigsaw" || L.type === "guess" ? "เลือกรูปหรืออิโมจิให้รายการก่อน" : "กรอกให้ครบอย่างน้อย " + need + " ข้อก่อน");
  }
  L.mode = mode; render();
}
function render() {
  quit(); if (!L) return;
  if (L.sub) return renderSub();
  const t = TYPES[L.type], name = user("button", L.x.name, { type: "button", className: "lname", title: "แตะเพื่อแก้ชื่อ" });
  name.onclick = () => inlineName(name, v => { L.x.name = v; touch(); for (const list of [trail, ...tabs.filter((q, i) => i !== at).map(q => q.trail)]) for (const e of list || []) if (e.doc === L.x.fid) e.name = v; drawTabs(); libRender() }, L.x.name);
  const body = el("div", { className: "lbody" }), wrap = el("div", { className: "lwrap" }); body.append(wrap);
  const scroll = $(".lbody", host)?.scrollTop || 0;
  /* แถบเมนูแบบเดียวกับรูปภาพ */
  const { ribbon, tab, act, besideItem, shelf } = XSlides, fid = L.x.fid;
  const pick = (mode, icon, text, label) => { const b = act(icon, text, label, () => setMode(mode), { mode }); b.setAttribute("aria-pressed", L.mode === mode); b.classList.toggle("on", L.mode === mode); return b };
  /* แท็บชุดเดียวกับตัวสร้างสไลด์ (เฉพาะที่ใช้ได้กับกิจกรรมเดี่ยว) */
  const TABS = [["file", "ไฟล์"], ["home", "หน้าหลัก"], ["tpl", "แม่แบบ"], ["insert", "แทรก"], ["design", "ออกแบบ"]];
  const onTab = TABS.some(([id]) => id === L.tab) ? L.tab : "home", tabTo = ([id, label]) => { const b = tab(label, onTab === id, () => { L.tab = id; render() }); b.dataset.tab = id; return b };
  /* เลือกของจากแม่แบบหรือแทรก: สื่อนี้กลายเป็นหน้าแรกของชิ้นงานรวม */
  const grow = async tool => {
    const x = L.x;
    quit(); await XSave.wait("lesson:" + x.fid);
    if (!await XSlides.upgrade(x, tool) || !L || L.x.fid !== x.fid) return;
    shown = ""; L = null; typer();
    openWhenReady(x.fid, tool);
  };
  const add = (icon, text, tool, s, label = text) => act(icon, text, label, () => grow(tool), { s });
  const groups = {
    file: () => [
      xsGroup("ชิ้นงาน", act("plus", "สร้างใหม่", "สร้างสื่อชิ้นต่อไป", () => window.XLesson.create(), { act: "more" }), act("open", "คลัง", "คลังสื่อนำเสนอ", shelf, { act: "shelf" }), act("edit", "เปลี่ยนชื่อ", "เปลี่ยนชื่อชิ้นงาน", () => name.click(), { act: "rename" })),
      xsGroup("ส่งออก", act("print", "พิมพ์", "พิมพ์ใบงาน", worksheet, { act: "print" }), act("web", "หน้าเว็บ", "ส่งออกเป็นหน้าเว็บ (HTML)", () => { const img = { ...L.img }; XSlides.saveWeb(L.x.name, [XSlides.activityFrom({ ...L.x, items: L.items }, img)], img) }, { act: "html" }))
    ],
    home: () => [
      xsGroup("เลื่อนดู", act("prev", "ก่อนหน้า", "สื่อชิ้นก่อนหน้า (ในคลัง)", () => besideItem(fid, -1), { nav: "prev" }), act("next", "ถัดไป", "สื่อชิ้นถัดไป (ในคลัง)", () => besideItem(fid, 1), { nav: "next" })),
      xsGroup("กิจกรรม", pick("play", "view", "เล่น", "เล่นกิจกรรม"), pick("edit", "edit", "แก้ไข", "แก้ไขคำ รูป และตัวเลือก")),
      xsGroup("มุมมอง", act("full", "เต็มจอ", "เต็มจอ", () => { host.classList.toggle("lfull"); render() }, { act: "full" }))
    ],
    tpl: () => [xsGroup("สำเร็จรูป", ...XSlides.TPL_MENU.map(([id, icon, text, label]) => add(icon, text, id, id === "game" ? "activity" : id === "web" ? "web" : id === "pages" ? "tpl" : "sets", label)))],
    insert: () => [xsGroup("เพิ่มหน้า", ...XSlides.INSERT_MENU.map(([id, icon, text, s]) => add(icon, text, id, s)))],
    design: () => [xsGroup("หน้าใหม่", add("bg", "พื้นหลัง", "back", "bg"))]
  }[onTab]();
  host.replaceChildren(ribbon({ tabs: TABS.map(tabTo), name, groups }), body);
  if (L.mode === "edit") { editor(wrap); body.scrollTop = scroll } else PLAY[L.type](wrap, ready());
}

/* หน้ากิจกรรมที่ฝังในสไลด์/ชุดคละ: มีเฉพาะเนื้อหา ส่วนหัวเป็นของชุด */
function renderSub() {
  const body = el("div", { className: "lbody" }), wrap = el("div", { className: "lwrap" }); body.append(wrap);
  const box = L.sub.box, scroll = $(".lbody", box)?.scrollTop || 0;
  box.replaceChildren(body);
  if (L.mode === "edit") { editor(wrap); body.scrollTop = scroll; return }
  const list = ready();
  if (list.length >= TYPES[L.type].min) PLAY[L.type](wrap, list); else wrap.append(el("p", { className: "lmsg", textContent: "กิจกรรมนี้ยังกรอกไม่ครบ" }));
}
function rowOf(it, i) {
  const t = TYPES[L.type];
  const fields = t.f.map((label, k) => {
    if (L.type === "tf" && k === 1) {
      const pickT = el("select", { onchange: () => { it.b = pickT.value; touch() } }, el("option", { value: "ถูก", textContent: "ถูก" }), el("option", { value: "ผิด", textContent: "ผิด" }));
      pickT.value = truth(it) ? "ถูก" : "ผิด"; pickT.setAttribute("aria-label", label); pickT.dataset.k = "b"; return pickT;
    }
    const input = el("input", { type: "text", value: it[KEYS[k]] || "", placeholder: label, maxLength: L.type === "sentence" || L.type === "quiz" ? 200 : 80, autocomplete: "off" });
    input.setAttribute("aria-label", label); input.dataset.k = KEYS[k];
    input.oninput = () => { it[KEYS[k]] = input.value; touch(); if (!k && it.p === undefined) face(); if (L.type === "cross") preview() };
    input.onkeydown = e => { if (e.key !== "Enter") return; e.preventDefault(); const all = [...host.querySelectorAll(".lrow input")], n = all.indexOf(input) + 1; if (all[n]) all[n].focus(); else addRow() };
    return input;
  });
  const pb = btn("", () => picMenu(it, pb, face), "lpic"); pb.title = pb.ariaLabel = "เลือกรูปหรืออิโมจิ";
  function face() { const v = picValue(it); pb.replaceChildren(v.startsWith("data:image/") ? el("img", { src: v, alt: "" }) : user("span", v || "➕")) }
  face();
  const del = btn("✕", () => { L.items.splice(i, 1); if (!L.items.length) L.items.push({ a: "" }); touch(); saveImages(); render() }); del.title = del.ariaLabel = "ลบข้อนี้"; del.dataset.act = "del";
  return el("div", { className: "lrow" }, el("span", { className: "lno", textContent: i + 1 }), ...(t.pic ? [pb] : []), el("div", { className: "lf" }, ...fields), del);
}
function addRow() {
  if (L.items.length >= 100) return walert("เพิ่มได้ไม่เกิน 100 ข้อ");
  L.items.push({ a: "" }); render(); const body = $(".lbody", host), last = [...host.querySelectorAll(".lrow")].pop(); body.scrollTop = body.scrollHeight; $("input", last)?.focus();
}
function bulkAdd(text) {
  const n = TYPES[L.type].f.length;
  const rows = text.split("\n").map(s => s.trim()).filter(Boolean).map(s => {
    const parts = n > 1 ? s.split(/\s*[|=\t]\s*/) : [s];
    return Object.fromEntries(parts.slice(0, n).map((v, k) => [KEYS[k], v.slice(0, 200)]));
  });
  L.items = [...L.items.filter(it => KEYS.some(k => (it[k] || "").trim()) || it.p), ...rows].slice(0, 100);
  if (!L.items.length) L.items.push({ a: "" });
  L.bulk = false; touch(); render();
}
function option(label, key, choices, fallback, after) {
  const s = el("select", { onchange: () => { L.x[key] = +s.value; touch(); after?.() } }, ...choices.map(([v, text]) => el("option", { value: v, textContent: text })));
  s.value = L.x[key] ?? fallback; s.dataset.opt = key;
  return el("label", {}, el("span", { textContent: label }), s);
}
function check(label, key, fallback, after) {
  const c = el("input", { type: "checkbox", checked: L.x[key] ?? fallback, onchange: () => { L.x[key] = c.checked; touch(); after?.() } }); c.dataset.opt = key;
  return el("label", {}, c, el("span", { textContent: label }));
}
let preview = () => {};
function editor(wrap) {
  const t = TYPES[L.type];
  wrap.append(...L.items.map(rowOf));
  const bulk = btn("วางหลายข้อ", () => { L.bulk = !L.bulk; render() }); bulk.dataset.act = "bulk";
  const add = btn("+ เพิ่มข้อ", addRow, "primary"); add.dataset.act = "add";
  wrap.append(el("div", { className: "lacts" }, add, bulk));
  if (L.bulk) {
    const area = el("textarea", { id: "lbulk", placeholder: t.f.length > 1 ? "บรรทัดละ 1 ข้อ คั่นช่องด้วย | หรือ =" : "บรรทัดละ 1 ข้อ" });
    area.setAttribute("aria-label", "วางหลายข้อ");
    const put = btn("เพิ่มเข้ารายการ", () => bulkAdd(area.value), "primary"); put.dataset.act = "put";
    wrap.append(area, el("div", { className: "lacts" }, put)); later(() => area.focus(), 0);
  }
  const opts = [];
  if (L.type === "flash") opts.push(option("แสดงแวบ", "sec", [[0, "ค้างไว้"], [1, "1 วินาที"], [2, "2 วินาที"], [3, "3 วินาที"]], 0));
  if (L.type === "match") opts.push(check("คว่ำป้าย (เกมความจำ)", "down", false));
  if (L.type === "jigsaw") opts.push(option("จำนวนชิ้น", "n", [[2, "4 ชิ้น"], [3, "9 ชิ้น"], [4, "16 ชิ้น"], [5, "25 ชิ้น"]], 3));
  if (L.type === "search") opts.push(check("ซ่อนคำแนวทแยง", "diag", true));
  if (L.type === "cross" || L.type === "search") { const again = btn("จัดตารางใหม่", () => { L.x.seed = 1 + rnd(1e9); touch(); preview() }); again.dataset.act = "again"; opts.push(again) }
  opts.push(check("เสียงและลูกเล่น", "fx", true));
  wrap.append(el("div", { className: "lacts" }, ...opts));
  preview = () => {};
  if (L.type === "cross") {
    const box = el("div", { className: "lwrap" }); box.style.width = "100%"; wrap.append(box);
    preview = () => {
      const list = ready(); if (list.length < 2) return box.replaceChildren(el("p", { className: "lnote", textContent: "ใส่คำตอบอย่างน้อย 2 คำ ตารางจะแสดงที่นี่" }));
      const g = crossword(list);
      box.replaceChildren(crossGrid(g, (cell, c) => { cell.append(c.ch) }), ...(g.left.length ? [el("p", { className: "lnote" }, el("span", { textContent: "คำที่ไม่มีตัวอักษรไขว้กับคำอื่น: " }), user("b", g.left.join(", ")))] : []));
    };
    preview();
  }
}

/* ---------- รูป ---------- */
const filePick = go => { const i = el("input", { type: "file", accept: "image/*", hidden: true }); i.onchange = () => { const f = i.files[0]; i.remove(); if (f) go(f) }; document.body.append(i); i.click() };
async function addImage(it, file, done) {
  const me = L, u = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = u; await im.decode();
    const k = Math.min(1, 1000 / Math.max(im.naturalWidth, im.naturalHeight)), c = el("canvas", { width: Math.max(1, Math.round(im.naturalWidth * k)), height: Math.max(1, Math.round(im.naturalHeight * k)) }), g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    if (L !== me) return;
    const key = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    L.img[key] = c.toDataURL("image/jpeg", .82); it.p = "img:" + key; touch(); saveImages(); done();
  } catch (e) { console.warn(e); walert("เปิดรูปนี้ไม่ได้") } finally { URL.revokeObjectURL(u) }
}
function picMenu(it, anchor, done) {
  const set = v => { if (v === undefined) delete it.p; else it.p = v; touch(); saveImages(); done(); if (L.type === "cross") preview() };
  wdropClose();
  wmenuAt("lpic", [
    { t: "อิโมจิ…", go: () => xEmoji(set) },
    { t: "รูปจากเครื่อง…", go: () => filePick(f => addImage(it, f, done)) },
    { t: "อัตโนมัติตามคำ", go: () => set(undefined) },
    { t: "ไม่ใช้รูป", go: () => set("") },
  ], anchor);
}

/* ---------- ตารางอักษรไขว้ ---------- */
/* จัดหลายแบบ เลือกแบบที่วางคำได้มากที่สุดแล้วตารางเล็กที่สุด (ผลเท่าเดิมทุกครั้งตาม seed) */
function crossword(list) {
  const r = seeded(L.x.seed || 1), all = list.slice(0, 30).map(it => ({ it, ch: clusters(it.a) }));
  let best = null;
  for (let n = 0; n < 40; n++) {
    const sorted = all.map(w => ({ w, k: w.ch.length + r() * (n ? 4 : .5) })).sort((a, b) => b.k - a.k).map(q => q.w);
    const g = layout(sorted, r), better = !best || g.words.length > best.words.length || g.words.length === best.words.length && Math.max(g.w, g.h) * 100 + g.w * g.h < Math.max(best.w, best.h) * 100 + best.w * best.h;
    if (better) best = g;
  }
  return best;
}
function layout(words, r) {
  const grid = new Map(), placed = [], key = (y, x) => y + "," + x;
  const fits = (ch, y, x, down) => {
    const dy = down ? 1 : 0, dx = down ? 0 : 1; let cross = 0;
    if (grid.has(key(y - dy, x - dx)) || grid.has(key(y + dy * ch.length, x + dx * ch.length))) return -1;
    for (let i = 0; i < ch.length; i++) {
      const cy = y + dy * i, cx = x + dx * i, have = grid.get(key(cy, cx));
      if (have) { if (have.ch !== ch[i] || have[down ? "down" : "across"]) return -1; cross++ }
      else if (grid.has(key(cy - dx, cx - dy)) || grid.has(key(cy + dx, cx + dy))) return -1;
    }
    return cross;
  };
  const put = (w, y, x, down) => {
    const cells = w.ch.map((ch, i) => { const cy = y + (down ? i : 0), cx = x + (down ? 0 : i), k = key(cy, cx), c = grid.get(k) || { y: cy, x: cx, ch }; c[down ? "down" : "across"] = true; grid.set(k, c); return c });
    placed.push({ ...w, y, x, down, cells });
  };
  let waiting = words.slice(1);
  if (words.length) put(words[0], 0, 0, false);
  for (let again = true; again && waiting.length;) {
    again = false;
    waiting = waiting.filter(w => {
      let best = null;
      for (const c of grid.values()) for (let i = 0; i < w.ch.length; i++) {
        if (w.ch[i] !== c.ch || c.across && c.down) continue;
        const down = !!c.across, y = c.y - (down ? i : 0), x = c.x - (down ? 0 : i), n = fits(w.ch, y, x, down);
        if (n < 1) continue;
        const ys = [...grid.values()].map(q => q.y), xs = [...grid.values()].map(q => q.x);
        const hh = Math.max(...ys, y + (down ? w.ch.length - 1 : 0)) - Math.min(...ys, y) + 1, ww = Math.max(...xs, x + (down ? 0 : w.ch.length - 1)) - Math.min(...xs, x) + 1;
        const score = n * 20 - Math.max(hh, ww) * 3 - hh * ww / 10 + r() * 4;
        if (!best || score > best.score) best = { y, x, down, score };
      }
      if (!best) return true;
      put(w, best.y, best.x, best.down); again = true; return false;
    });
  }
  const all = [...grid.values()], y0 = Math.min(0, ...all.map(c => c.y)), x0 = Math.min(0, ...all.map(c => c.x));
  for (const c of all) c.y -= y0, c.x -= x0;
  for (const p of placed) p.y -= y0, p.x -= x0;
  let no = 0;
  for (const c of all.sort((a, b) => a.y - b.y || a.x - b.x)) { const starts = placed.filter(p => p.y === c.y && p.x === c.x); if (starts.length) { c.no = ++no; starts.forEach(p => p.no = c.no) } }
  return { cells: all, words: placed.sort((a, b) => a.down - b.down || a.no - b.no), h: Math.max(...all.map(c => c.y)) + 1, w: Math.max(...all.map(c => c.x)) + 1, left: waiting.map(w => w.it.a) };
}
function crossGrid(g, fill) {
  const box = el("div", { className: "lgrid" }); box.style.gridTemplateColumns = `repeat(${g.w},1fr)`; box.style.maxWidth = `min(${g.w * 56}px,100%)`;
  for (const c of g.cells) {
    const cell = el("button", { type: "button", className: "lcell" }, ...(c.no ? [el("sup", { textContent: c.no })] : []));
    cell.setAttribute("data-noi18n", ""); cell.style.gridArea = `${c.y + 1}/${c.x + 1}`; c.node = cell; fill(cell, c); box.append(cell);
  }
  return box;
}

/* ---------- ตารางค้นหาคำ ---------- */
function wordSearch(list) {
  const r = seeded(L.x.seed || 1), words = list.map(it => ({ text: it.a.replace(/\s+/g, ""), ch: clusters(it.a) })).filter(w => w.ch.length <= 14).slice(0, 14).sort((a, b) => b.ch.length - a.ch.length);
  const dirs = (L.x.diag ?? true) ? [[0, 1], [1, 0], [1, 1]] : [[0, 1], [1, 0]];
  let size = Math.max(8, ...words.map(w => w.ch.length + 1), Math.ceil(Math.sqrt(words.reduce((n, w) => n + w.ch.length, 0) * 2)));
  for (; ; size++) {
    const g = Array.from({ length: size }, () => Array(size).fill("")), placed = [];
    for (const w of words) for (let tries = 0; tries < 300; tries++) {
      const [dy, dx] = dirs[r() * dirs.length | 0], y = r() * (size - dy * (w.ch.length - 1)) | 0, x = r() * (size - dx * (w.ch.length - 1)) | 0;
      if (!w.ch.every((c, i) => !g[y + dy * i][x + dx * i] || g[y + dy * i][x + dx * i] === c)) continue;
      w.ch.forEach((c, i) => g[y + dy * i][x + dx * i] = c);
      placed.push({ ...w, cells: w.ch.map((c, i) => (y + dy * i) * size + x + dx * i) }); break;
    }
    if (placed.length < words.length && size < 20) continue;
    const fill = [..."กขคงจชซดตถทนบปพฟมยรลวสหอ", "า", "เ", "แ", "โ", "ไ", "ะ", ...words.flatMap(w => w.ch)];
    return { size, placed, cells: g.flat().map(c => c || fill[r() * fill.length | 0]) };
  }
}

/* ---------- การเล่น ---------- */
const bar = (...kids) => el("div", { className: "lbar" }, ...kids);
const act = (name, text, fn, cls) => { const b = btn(text, fn, cls); b.dataset.act = name; return b };
/* เล่นทีละข้อ มีคะแนนเมื่อจบรอบ */
function rounds(wrap, list, draw) {
  let order = mix(list), i = 0, score = 0;
  const show = () => {
    quit();
    if (i >= order.length) {
      win();
      return wrap.replaceChildren(el("p", { className: "lmsg", textContent: "จบแล้ว ตอบถูก " + score + " จาก " + order.length + " ข้อ" }), bar(act("redo", "เล่นอีกครั้ง", () => { order = mix(list); i = score = 0; show() }, "primary")));
    }
    const count = el("p", { className: "lnote", textContent: (i + 1) + " / " + order.length });
    wrap.replaceChildren(count);
    draw(wrap, order[i], ok => { if (ok) score++ }, () => { i++; show() });
  };
  show();
}
function flashPlay(wrap, list) {
  let order = list, i = 0, hidden = false, timer = 0;
  const card = el("button", { type: "button", className: "lbig" }), count = el("p", { className: "lnote" });
  const face = () => card.replaceChildren(...(hidden ? [el("span", { textContent: "❓" })] : [pic(order[i]), user("span", order[i].a || "")].filter(Boolean)));
  const show = () => {
    clearTimeout(timer); hidden = false; face(); count.textContent = (i + 1) + " / " + order.length; sound([440, 660]);
    const sec = +(L.x.sec || 0); if (sec) timer = later(() => { hidden = true; face() }, sec * 1000);
  };
  const turn = n => { const end = n > 0 && i === order.length - 1; i = (i + n + order.length) % order.length; show(); if (end) win() };
  card.onclick = () => { if (hidden) { show(); sound([523, 784, 1047]) } else { clearTimeout(timer); hidden = true; face() } };
  wrap.append(card, count,
    bar(act("prev", "‹ ก่อนหน้า", () => turn(-1)), act("next", "ถัดไป ›", () => turn(1), "primary")),
    bar(option("แสดงแวบ", "sec", [[0, "ค้างไว้"], [1, "1 วินาที"], [2, "2 วินาที"], [3, "3 วินาที"]], 0, show), act("mix", "สลับลำดับ", () => { order = scramble(order); i = 0; show() })));
  listen(window, "keydown", e => { if (e.target.closest("input,textarea,select") || $("dialog[open]")) return; if (e.key === "ArrowRight") turn(1); else if (e.key === "ArrowLeft") turn(-1) });
  show();
}
function matchPlay(wrap, list) {
  const pairs = mix(list).slice(0, 10), down = !!L.x.down;
  const faces = pairs.flatMap((it, k) => {
    const a = (it.a || "").trim(), b = (it.b || "").trim(), p = picValue(it);
    const first = a ? [user("span", a)] : [picEl(p)];
    const second = b ? [...(a && p ? [picEl(p)] : []), user("span", b)] : [picEl(p)];
    return [{ k, kids: first }, { k, kids: second }];
  });
  let open = null, busy = false, left = pairs.length, tries = 0;
  const msg = el("p", { className: "lmsg" });
  const grid = el("div", { className: "lcards" }, ...mix(faces).map(f => {
    const b = el("button", { type: "button", className: "ltile" + (down ? " down" : "") });
    const show = on => { b.classList.toggle("down", down && !on); b.replaceChildren(...(down && !on ? [el("span", { textContent: "❔" })] : f.kids)) };
    b.onclick = () => {
      if (busy || b.classList.contains("ok") || open && open.b === b) return;
      show(true); b.classList.add("on");
      if (!open) { open = { b, f, show }; return sound([523]) }
      const o = open; open = null; tries++;
      if (o.f.k === f.k) {
        for (const n of [o.b, b]) n.classList.remove("on"), n.classList.add("ok"); good();
        if (!--left) { msg.textContent = "ครบทุกคู่ ใช้ " + tries + " ครั้ง"; win() }
      } else {
        busy = true; for (const n of [o.b, b]) n.classList.add("no"); bad();
        later(() => { for (const n of [o.b, b]) n.classList.remove("on", "no"); o.show(false); show(false); busy = false }, 900);
      }
    };
    show(false); return b;
  }));
  wrap.append(msg, grid, bar(act("redo", "เล่นใหม่", render)));
}
function linesPlay(wrap, list) {
  const pairs = mix(list).slice(0, 8);
  const side = (it, right) => {
    const a = (it.a || "").trim(), b = (it.b || "").trim(), p = picValue(it);
    if (right) return b ? [user("span", b)] : [user("span", a)];
    if (!b) return [picEl(p)];
    return [picEl(p), a ? user("span", a) : null].filter(Boolean);
  };
  const tile = (k, right) => { const b = el("button", { type: "button", className: "ltile" }, ...side(pairs[k], right)); b.dataset.k = k; b.dataset.side = right ? "r" : "l"; return b };
  const lefts = mix(pairs.map((_, k) => k)), rights = scramble(lefts);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), box = el("div", { className: "lpair" });
  const nodes = { l: [], r: [] };
  lefts.forEach((k, row) => { const a = tile(k, false), b = tile(rights[row], true); nodes.l[k] = a; nodes.r[rights[row]] = b; box.append(a, b) });
  box.append(svg);
  const links = new Map(), msg = el("p", { className: "lmsg" });
  let from = null, checked = false, temp = null, moved = false;
  const point = n => ({ x: n.offsetLeft + (n.dataset.side === "l" ? n.offsetWidth : 0), y: n.offsetTop + n.offsetHeight / 2 });
  const line = (p, q, cls = "") => { const n = document.createElementNS(svg.namespaceURI, "line"); for (const [k, v] of Object.entries({ x1: p.x, y1: p.y, x2: q.x, y2: q.y })) n.setAttribute(k, v); if (cls) n.setAttribute("class", cls); svg.append(n); return n };
  const draw = () => {
    svg.replaceChildren();
    for (const [l, r] of links) line(point(nodes.l[l]), point(nodes.r[r]), checked ? l === r || same(l, r) ? "ok" : "no" : "");
    for (const n of box.querySelectorAll(".ltile")) n.classList.toggle("on", n === from);
  };
  const same = (l, r) => (pairs[l].b || pairs[l].a) === (pairs[r].b || pairs[r].a);
  const join = (p, q) => {
    if (p.dataset.side === q.dataset.side) return false;
    const l = +(p.dataset.side === "l" ? p : q).dataset.k, r = +(p.dataset.side === "r" ? p : q).dataset.k;
    for (const [a, b] of links) if (b === r) links.delete(a);
    links.set(l, r); checked = false; msg.textContent = ""; sound([587]); return true;
  };
  box.onpointerdown = e => {
    const n = e.target.closest(".ltile"); if (!n) return; e.preventDefault(); moved = false;
    if (from && from !== n && join(from, n)) from = null; else from = from === n ? null : n;
    draw();
    if (from !== n) return;
    const move = ev => {
      const b = box.getBoundingClientRect(), p = { x: ev.clientX - b.left, y: ev.clientY - b.top };
      if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) > 12) moved = true;
      if (!moved) return; temp?.remove(); temp = line(point(n), p);
    };
    const up = ev => {
      removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); temp?.remove(); temp = null;
      if (!moved || from !== n) return;
      const over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest(".ltile");
      if (over && box.contains(over) && over !== n && join(n, over)) from = null;
      draw();
    };
    listen(window, "pointermove", move); listen(window, "pointerup", up); listen(window, "pointercancel", up);
  };
  box.onclick = e => { const n = e.target.closest(".ltile"); if (!n || e.detail) return; if (from && from !== n && join(from, n)) from = null; else from = from === n ? null : n; draw() };
  wrap.append(msg, box, bar(
    act("check", "ตรวจคำตอบ", () => {
      checked = true; from = null; draw();
      const right = [...links].filter(([l, r]) => same(l, r)).length;
      msg.textContent = "ถูก " + right + " จาก " + pairs.length + " คู่";
      if (right === pairs.length) win(); else bad();
    }, "primary"),
    act("clear", "ล้างเส้น", () => { links.clear(); checked = false; from = null; msg.textContent = ""; draw() }),
    act("redo", "สลับใหม่", render)));
  const watch = new ResizeObserver(draw); watch.observe(box); stop.push(() => watch.disconnect());
}
/* เรียงแผ่นคำหรือแผ่นอักษร */
function order(parts, head) {
  return (wrap, list) => rounds(wrap, list, (w, it, scored, next) => {
    const answer = parts(it.a), pool = scramble(answer).map((t, id) => ({ t, id })), used = [];
    const slot = el("div", { className: "lslot" }), bank = el("div", { className: "lbank" }), msg = el("p", { className: "lmsg" });
    let done = false, missed = false;
    const tile = (p, fn) => { const b = user("button", p.t, { type: "button", className: "ltile", onclick: fn }); return b };
    const draw = () => {
      slot.replaceChildren(...used.map(p => { const b = tile(p, () => { if (done) return; used.splice(used.indexOf(p), 1); msg.textContent = ""; draw() }); if (done) b.classList.add("ok"); return b }));
      bank.replaceChildren(...pool.filter(p => !used.includes(p)).map(p => tile(p, () => {
        used.push(p); sound([523]); draw();
        if (used.length < pool.length) return;
        if (used.map(q => q.t).join("\u0000") === answer.join("\u0000")) { done = true; draw(); msg.textContent = "ถูกต้อง"; scored(!missed); good(); go.hidden = false }
        else { missed = true; msg.textContent = "ยังไม่ถูก แตะคำเพื่อนำออกแล้วเรียงใหม่"; for (const b of slot.children) b.classList.add("no"); bad() }
      })));
    };
    const go = act("next", "ข้อต่อไป ›", next, "primary"); go.hidden = true;
    w.append(...head(it), slot, msg, bank, bar(
      act("show", "เฉลย", () => { if (done) return; missed = true; done = true; used.splice(0, used.length, ...[...pool].sort((a, b) => a.id - b.id)); const left = [...pool]; used.splice(0, used.length, ...answer.map(t => left.splice(left.findIndex(p => p.t === t), 1)[0])); draw(); msg.textContent = ""; go.hidden = false }),
      go, ...(go.hidden ? [act("skip", "ข้าม", next)] : [])));
    draw();
  });
}
const searchPlay = (wrap, list) => {
  const g = wordSearch(list), found = new Set(), msg = el("p", { className: "lmsg" });
  const grid = el("div", { className: "lgrid" }); grid.style.gridTemplateColumns = `repeat(${g.size},1fr)`;
  const cells = g.cells.map((c, i) => { const n = user("button", c, { type: "button", className: "lcell" }); n.dataset.i = i; grid.append(n); return n });
  const words = el("div", { className: "lwords" }, ...g.placed.map(w => user("span", w.text)));
  let start = -1, dragging = false;
  const path = (a, b) => {
    const s = g.size, ay = a / s | 0, ax = a % s, by = b / s | 0, bx = b % s, n = Math.max(Math.abs(by - ay), Math.abs(bx - ax));
    if (!(ay === by || ax === bx || Math.abs(by - ay) === Math.abs(bx - ax))) return [a];
    return Array.from({ length: n + 1 }, (_, i) => (ay + Math.sign(by - ay) * i) * s + ax + Math.sign(bx - ax) * i);
  };
  const mark = list => cells.forEach((c, i) => c.classList.toggle("sel", list.includes(i)));
  const finish = list => {
    const text = list.map(i => g.cells[i]).join(""), back = [...list].reverse().map(i => g.cells[i]).join("");
    const k = g.placed.findIndex((w, n) => !found.has(n) && (w.text === text || w.text === back));
    start = -1; mark([]);
    if (k < 0) return list.length > 1 && bad();
    found.add(k); list.forEach(i => cells[i].classList.add("ok")); words.children[k].classList.add("ok"); good();
    if (found.size === g.placed.length) { msg.textContent = "พบครบทุกคำ"; win() }
  };
  const at_ = e => { const n = document.elementFromPoint(e.clientX, e.clientY)?.closest(".lcell"); return n && grid.contains(n) ? +n.dataset.i : -1 };
  grid.onpointerdown = e => {
    const i = at_(e); if (i < 0) return; e.preventDefault();
    if (start >= 0 && start !== i) return finish(path(start, i));
    start = i; dragging = true; mark([i]);
  };
  listen(window, "pointermove", e => { if (!dragging || start < 0) return; const i = at_(e); if (i >= 0) mark(path(start, i)) });
  listen(window, "pointerup", e => { if (!dragging) return; dragging = false; const i = at_(e); if (start >= 0 && i >= 0 && i !== start) finish(path(start, i)) });
  grid.onclick = e => { if (e.detail) return; const i = +e.target.closest(".lcell")?.dataset.i; if (Number.isNaN(i)) return; if (start >= 0 && start !== i) finish(path(start, i)); else start = i, mark([i]) };
  wrap.append(msg, words, grid, el("p", { className: "lnote", textContent: "ลากจากตัวแรกถึงตัวสุดท้าย หรือแตะหัวคำแล้วแตะท้ายคำ" }), bar(act("redo", "เล่นใหม่", render)));
};
function crossPlay(wrap, list) {
  const g = crossword(list), msg = el("p", { className: "lmsg" }), typed = new Map();
  let word = g.words[0], cur = 0;
  const grid = crossGrid(g, (cell, c) => { cell.append(el("span")); cell.onclick = () => select(c) });
  const clueText = w => [el("b", { textContent: w.no + (w.down ? " ลง" : " ขวาง") }), pic(w.it), user("span", (w.it.b || "").trim()), el("small", { textContent: w.ch.length + " ช่อง" })].filter(Boolean);
  const clues = el("div", { className: "lclues" }, ...g.words.map(w => el("button", { type: "button", onclick: () => { word = w; cur = Math.max(0, w.cells.findIndex(c => typed.get(c) !== c.ch)); draw() } }, ...clueText(w))));
  const now = el("div", { className: "lacts" });
  const solved = w => w.cells.every(c => typed.get(c) === c.ch);
  function select(c) {
    const here = g.words.filter(w => w.cells.includes(c)); if (!here.length) return;
    word = here.length > 1 && here.includes(word) && word.cells[cur] === c ? here.find(w => w !== word) : here.includes(word) ? word : here[0];
    cur = word.cells.indexOf(c); draw();
  }
  function draw() {
    const fixed = new Set(g.words.filter(solved).flatMap(w => w.cells));
    for (const c of g.cells) {
      $("span", c.node).textContent = typed.get(c) || "";
      c.node.classList.toggle("ok", fixed.has(c)); c.node.classList.toggle("sel", word.cells.includes(c) && !fixed.has(c)); c.node.classList.toggle("cur", word.cells[cur] === c);
      c.node.classList.toggle("no", !fixed.has(c) && word.cells.every(q => typed.get(q)) && word.cells.includes(c));
    }
    g.words.forEach((w, i) => { clues.children[i].classList.toggle("ok", solved(w)); clues.children[i].classList.toggle("on", w === word) });
    now.replaceChildren(...clueText(word));
  }
  const bank = el("div", { className: "lbank" }, ...[...new Set(g.cells.map(c => c.ch))].sort((a, b) => a.localeCompare(b, "th")).map(ch => user("button", ch, { type: "button", className: "ltile", onclick: () => put(ch) })));
  function put(ch) {
    const c = word.cells[cur];
    if (!word.cells.every(q => typed.get(q) === q.ch)) {
      const locked = g.words.some(w => w.cells.includes(c) && solved(w));
      if (!locked) typed.set(c, ch);
      cur = Math.min(word.cells.length - 1, cur + 1);
      if (solved(word)) { good(); const next = g.words.find(w => !solved(w)); if (next) { word = next; cur = Math.max(0, next.cells.findIndex(q => typed.get(q) !== q.ch)) } else { msg.textContent = "ถูกครบทุกคำ"; win() } } else sound([523]);
    }
    draw();
  }
  wrap.append(msg, grid, now, bank, bar(
    act("erase", "⌫ ลบ", () => { const free = c => !g.words.some(w => w.cells.includes(c) && solved(w)); if (!typed.get(word.cells[cur]) && cur) cur--; if (free(word.cells[cur])) typed.delete(word.cells[cur]); msg.textContent = ""; draw() }),
    act("show", "เฉลยคำนี้", () => { word.cells.forEach(c => typed.set(c, c.ch)); const next = g.words.find(w => !solved(w)); if (next) word = next, cur = 0; draw() }),
    act("redo", "เล่นใหม่", render)), clues);
  draw();
}
/* รูปของรายการเป็นภาพเต็มใบ อิโมจิหรือข้อความวาดเป็นภาพก่อน */
async function picture(it) {
  const v = picValue(it), im = new Image();
  if (v.startsWith("data:image/")) { im.src = v; await im.decode(); return { src: v, w: im.naturalWidth, h: im.naturalHeight } }
  const c = el("canvas", { width: 800, height: 800 }), g = c.getContext("2d"), grad = g.createLinearGradient(0, 0, 800, 800);
  grad.addColorStop(0, "#bfe3ff"); grad.addColorStop(.5, "#fff3c4"); grad.addColorStop(1, "#ffd0e0"); g.fillStyle = grad; g.fillRect(0, 0, 800, 800);
  g.strokeStyle = "#ffffff"; g.lineWidth = 18; for (let i = -800; i < 800; i += 90) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 800, 800); g.globalAlpha = .45; g.stroke() }
  g.globalAlpha = 1; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#17213a";
  const name = (it.a || "").trim();
  if (v) { g.font = "440px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif"; g.fillText(v, 400, name ? 340 : 420) }
  if (name) { let size = v ? 130 : 260; do g.font = `bold ${size}px 'TH Sarabun New',Sarabun,Thonburi,sans-serif`; while (g.measureText(name).width > 740 && (size -= 10) > 40); g.fillText(name, 400, v ? 690 : 400) }
  return { src: c.toDataURL("image/jpeg", .9), w: 800, h: 800 };
}
function jigsawPlay(wrap, list) {
  let k = 0;
  const show = async () => {
    quit();
    const it = list[k], n = Math.min(5, Math.max(2, +L.x.n || 3)), me = L, im = await picture(it);
    if (L !== me || !wrap.isConnected) return;
    const at = scramble([...Array(n * n).keys()]);
    let pick = -1, drag = -1;
    const msg = el("p", { className: "lmsg" }), box = el("div", { className: "ljig" });
    box.style.gridTemplate = `repeat(${n},1fr)/repeat(${n},1fr)`; box.style.aspectRatio = im.w + "/" + im.h;
    box.style.width = `min(100%,${(64 * im.w / im.h).toFixed(1)}vh)`;
    const draw = () => {
      const done = at.every((p, i) => p === i);
      box.classList.toggle("done", done);
      box.replaceChildren(...at.map((p, i) => {
        const b = el("button", { type: "button", ariaLabel: "ชิ้นที่ " + (i + 1), className: i === pick ? "on" : "" });
        b.style.backgroundImage = `url(${im.src})`; b.style.backgroundSize = `${n * 100}% ${n * 100}%`;
        b.style.backgroundPosition = `${(p % n) / (n - 1) * 100}% ${(p / n | 0) / (n - 1) * 100}%`;
        b.dataset.i = i; b.dataset.p = p; return b;
      }));
      if (done) { msg.textContent = (it.a || "").trim() || "ต่อสำเร็จ"; }
      return done;
    };
    const swap = (a, b) => { [at[a], at[b]] = [at[b], at[a]]; pick = -1; sound([523]); if (draw()) win() };
    const cell = e => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest(".ljig button"); return b && box.contains(b) ? +b.dataset.i : -1 };
    const tap = i => { if (box.classList.contains("done")) return; if (pick < 0) { pick = i; draw() } else if (pick === i) { pick = -1; draw() } else swap(pick, i) };
    box.onpointerdown = e => { e.preventDefault(); drag = cell(e); if (drag >= 0) tap(drag) };
    listen(window, "pointerup", e => { const i = cell(e); if (drag >= 0 && i >= 0 && i !== drag && pick === drag) swap(drag, i); drag = -1 });
    box.onclick = e => { if (!e.detail && e.target.dataset.i !== undefined) tap(+e.target.dataset.i) };
    draw();
    wrap.replaceChildren(msg, box, bar(
      option("จำนวนชิ้น", "n", [[2, "4 ชิ้น"], [3, "9 ชิ้น"], [4, "16 ชิ้น"], [5, "25 ชิ้น"]], 3, show),
      act("show", "เฉลย", () => { at.sort((a, b) => a - b); pick = -1; draw() }),
      act("redo", "สลับใหม่", show),
      ...(list.length > 1 ? [act("next", "ภาพต่อไป ›", () => { k = (k + 1) % list.length; show() }, "primary")] : [])));
  };
  show();
}
function guessPlay(wrap, list) {
  rounds(wrap, list, (w, it, scored, next) => {
    const answer = (it.a || "").trim(), others = [...new Set(list.map(q => (q.a || "").trim()).filter(a => a && a !== answer))];
    const tiles = el("div", { className: "ltiles" }), msg = el("p", { className: "lmsg" });
    let done = false, missed = false;
    for (let i = 0; i < 12; i++) tiles.append(btn(String(i + 1), e => { e.currentTarget.classList.add("gone"); sound([523]) }));
    const go = act("next", "ข้อต่อไป ›", next, "primary"); go.hidden = true;
    const reveal = () => { done = true; tiles.hidden = true; go.hidden = false; open.hidden = true };
    const open = act("open", "เปิดป้าย", () => { const left = [...tiles.children].filter(b => !b.classList.contains("gone")); if (left.length) left[rnd(left.length)].click() });
    const choices = el("div", { className: "lchoices" }, ...(answer && others.length ? mix([answer, ...mix(others).slice(0, 3)]).map(c => {
      const b = user("button", c, { type: "button", className: "ltile" });
      b.onclick = () => {
        if (done) return;
        if (c === answer) { b.classList.add("ok"); msg.textContent = "ถูกต้อง"; scored(!missed); good(); reveal() } else { missed = true; b.classList.add("no"); bad() }
      };
      return b;
    }) : []));
    w.append(el("div", { className: "lcover" }, pic(it) || el("span", { textContent: "❓" }), tiles), msg, choices,
      bar(open, act("show", "เฉลย", () => { if (done) return; reveal(); msg.textContent = answer; msg.setAttribute("data-noi18n", "") }), go));
  });
}
function quizPlay(wrap, list) {
  rounds(wrap, list, (w, it, scored, next) => {
    const right = it.b.trim(), all = mix([right, ...["c", "d", "e"].map(k => (it[k] || "").trim()).filter(Boolean)]), msg = el("p", { className: "lmsg" });
    let done = false;
    const go = act("next", "ข้อต่อไป ›", next, "primary"); go.hidden = true;
    const choices = el("div", { className: "lchoices" }, ...all.map(c => {
      const b = user("button", c, { type: "button", className: "ltile" });
      b.onclick = () => {
        if (done) return; done = true; go.hidden = false;
        if (c === right) { b.classList.add("ok"); msg.textContent = "ถูกต้อง"; scored(true); good() }
        else { b.classList.add("no"); [...choices.children].find(q => q.textContent === right)?.classList.add("ok"); msg.textContent = "ยังไม่ถูก"; bad() }
      };
      return b;
    }));
    w.append(...[pic(it), user("p", (it.a || "").trim(), { className: "lmsg" })].filter(Boolean), choices, msg, bar(go));
  });
}
/* ---------- วงล้อสุ่ม ---------- */
const svgNode = (tag, attrs) => { const n = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n };
const HUES = ["#f87171", "#fbbf24", "#34d399", "#60a5fa", "#a78bfa", "#f472b6", "#2dd4bf", "#fb923c"];
const faceOf = it => { const p = picValue(it); return (p && !p.startsWith("data:image/") ? p + " " : "") + (it.a || "").trim() };
function wheelPlay(wrap, list) {
  let left = list.slice(0, 40), turn = 0, busy = false;
  const out = el("div", { className: "lwon" }), svg = svgNode("svg", { viewBox: "-104 -104 208 208", class: "lwheel", "aria-hidden": "true" });
  let disc = svgNode("g", {});
  const draw = () => {
    const n = left.length, step = 360 / n, at = a => [Math.sin(a * Math.PI / 180) * 100, -Math.cos(a * Math.PI / 180) * 100];
    disc = svgNode("g", { class: "ldisc" }); turn = 0;
    left.forEach((it, i) => {
      const [x0, y0] = at(i * step), [x1, y1] = at((i + 1) * step);
      disc.append(n === 1 ? svgNode("circle", { r: 100, fill: HUES[0] }) : svgNode("path", { d: `M0 0L${x0} ${y0}A100 100 0 ${step > 180 ? 1 : 0} 1 ${x1} ${y1}Z`, fill: HUES[(i === n - 1 && n % HUES.length === 1 ? i + 1 : i) % HUES.length], stroke: "#fff", "stroke-width": 1 }));
      const label = svgNode("text", { x: 92, y: 0, "text-anchor": "end", "dominant-baseline": "central", transform: `rotate(${(i + .5) * step - 90})`, "font-size": n > 20 ? 6 : n > 10 ? 8 : 11 });
      const text = faceOf(it) || "🖼️"; label.textContent = text.length > 14 ? text.slice(0, 13) + "…" : text; label.setAttribute("data-noi18n", ""); disc.append(label);
    });
    svg.replaceChildren(disc, svgNode("circle", { r: 14, fill: "#fff", stroke: "#17213a", "stroke-width": 2 }), svgNode("path", { d: "M-9 -104L9 -104L0 -86Z", fill: "#17213a", stroke: "#fff", "stroke-width": 1.5 }));
  };
  const spin = act("spin", "หมุนวงล้อ", () => {
    if (busy) return;
    if (!left.length) { left = list.slice(0, 40); draw(); out.replaceChildren(); return }
    busy = true; spin.disabled = true; out.replaceChildren();
    const n = left.length, pick = rnd(n), step = 360 / n, calm = matchMedia("(prefers-reduced-motion: reduce)").matches, time = calm ? 60 : 3600;
    turn = turn - turn % 360 + 360 * 5 - (pick + .15 + Math.random() * .7) * step + 360;
    disc.style.transitionDuration = time + "ms"; disc.style.transform = `rotate(${turn}deg)`;
    for (let i = 0; i < 16 && !calm; i++) later(() => sound([520]), Math.round(time * Math.pow(i / 17, 1.9)));
    later(() => {
      const it = left[pick];
      out.replaceChildren(...[pic(it), user("p", (it.a || "").trim(), { className: "lmsg" })].filter(Boolean)); win(); busy = false; spin.disabled = false;
      if (L.x.down) { left = left.filter((q, i) => i !== pick); if (!left.length) spin.textContent = "เริ่มรอบใหม่"; else later(() => { draw(); }, 1600) }
    }, time + 60);
  }, "primary");
  draw();
  wrap.append(svg, out, bar(spin), bar(check("ข้อที่ออกแล้วไม่ออกซ้ำ", "down", false)));
}
/* ---------- เปิดกล่อง ---------- */
function boxesPlay(wrap, list) {
  const order_ = mix(list).slice(0, 30), opened = new Set();
  const grid = () => {
    quit();
    wrap.replaceChildren(el("div", { className: "lboxes" }, ...order_.map((it, i) => {
      const b = el("button", { type: "button", className: "lbox" + (opened.has(i) ? " used" : ""), onclick: () => show(i) }, el("i", { textContent: opened.has(i) ? "📭" : "🎁" }), el("b", { textContent: i + 1 }));
      b.setAttribute("aria-label", "กล่องที่ " + (i + 1)); return b;
    })), bar(act("redo", "ปิดกล่องทั้งหมด", () => { opened.clear(); grid() })));
  };
  const show = i => {
    const it = order_[i], answer = (it.b || "").trim(), reply = el("p", { className: "lhint" });
    opened.add(i); sound([523, 659, 784]);
    const peek = answer ? act("peek", "ดูคำตอบ", () => { reply.setAttribute("data-noi18n", ""); reply.textContent = answer; peek.hidden = true; good() }) : null;
    wrap.replaceChildren(el("div", { className: "lbig lopen" }, ...[pic(it), user("span", (it.a || "").trim())].filter(Boolean)), reply, bar(...[peek, act("back", "กลับไปเลือกกล่อง", () => { grid(); if (opened.size === order_.length) win() }, "primary")].filter(Boolean)));
  };
  grid();
}
/* ---------- ถูกหรือผิด ---------- */
function tfPlay(wrap, list) {
  rounds(wrap, list, (w, it, scored, next) => {
    const msg = el("p", { className: "lmsg" }), go = act("next", "ข้อต่อไป ›", next, "primary"); go.hidden = true;
    let done = false;
    const pickT = (say, label, name) => { const b = act(name, label, () => {
      if (done) return; done = true; go.hidden = false;
      if (say === truth(it)) { b.classList.add("ok"); msg.textContent = "ถูกต้อง"; scored(true); good() } else { b.classList.add("no"); msg.textContent = "ยังไม่ถูก"; bad() }
    }, "ltile"); return b };
    w.append(...[pic(it), user("p", (it.a || "").trim(), { className: "lmsg lbigq" })].filter(Boolean), el("div", { className: "ltf" }, pickT(true, "✓ ถูก", "yes"), pickT(false, "✗ ผิด", "no")), msg, bar(go));
  });
}
/* ---------- จัดกลุ่ม ---------- */
function sortPlay(wrap, list) {
  const groups = [...new Set(list.map(it => it.b.trim()))].slice(0, 6), pool = list.filter(it => groups.includes(it.b.trim()));
  let queue = mix(pool), misses = 0;
  const placed = new Map(groups.map(g => [g, []]));
  const show = () => {
    const it = queue[0], msg = el("p", { className: "lmsg" });
    const buckets = el("div", { className: "lbuckets" }, ...groups.map((g, i) => {
      const b = el("button", { type: "button", className: "lbucket", onclick: () => {
        if (!it) return;
        if (it.b.trim() === g) { placed.get(g).push(it); queue.shift(); good(); show() }
        else { misses++; bad(); msg.textContent = "ยังไม่ถูก"; b.classList.add("no"); later(() => b.classList.remove("no"), 500) }
      } }, user("b", g), el("span", {}, ...placed.get(g).map(q => user("i", faceOf(q)))));
      b.style.borderTopColor = HUES[i % HUES.length]; return b;
    }));
    if (!it) { win(); msg.textContent = "ครบแล้ว ตอบพลาด " + misses + " ครั้ง"; wrap.replaceChildren(msg, buckets, bar(act("redo", "เล่นอีกครั้ง", () => { queue = mix(pool); misses = 0; for (const v of placed.values()) v.length = 0; show() }, "primary"))) }
    else wrap.replaceChildren(el("div", { className: "lword" }, ...[pic(it), user("b", (it.a || "").trim())].filter(Boolean)), msg, buckets);
  };
  show();
}
/* ---------- ตีตัวตุ่น ---------- */
function molePlay(wrap, list) {
  const words = list.filter(it => (it.a || "").trim());
  const start = () => {
    quit();
    let score = 0, time = 45, target = null, last = null;
    const ask = el("div", { className: "lword" }), info = el("p", { className: "lnote" });
    const holes = Array.from({ length: 9 }, () => el("button", { type: "button", className: "lhole" }));
    const tell = () => { info.textContent = "คะแนน " + score + " · เหลือ " + time + " วินาที" };
    const aim = () => {
      do target = words[rnd(words.length)]; while (words.length > 1 && target === last);
      last = target;
      const hint = (target.b || "").trim(), p = pic(target);
      ask.replaceChildren(...(p ? [p] : []), ...(hint ? [user("b", hint)] : p ? [] : [user("b", (target.a || "").trim())]));
    };
    const pop = () => {
      const shown_ = mix([target, ...mix(words.filter(w => w !== target)).slice(0, 2)]), spots = mix(holes).slice(0, shown_.length);
      for (const h of holes) { h.replaceChildren(); h.classList.remove("up", "ok", "no"); h.onclick = null }
      spots.forEach((h, i) => {
        const it = shown_[i]; h.append(user("span", (it.a || "").trim())); h.classList.add("up");
        h.onclick = () => {
          h.onclick = null;
          if (it === target) { score++; h.classList.add("ok"); good(); tell(); aim(); clearTimeout(timer); timer = later(cycle, 450) } else { h.classList.add("no"); bad() }
        };
      });
    };
    let timer = 0;
    const cycle = () => { pop(); timer = later(cycle, 2600) };
    const tick = () => {
      time--; tell();
      if (time > 0) return void later(tick, 1000);
      quit(); win();
      wrap.replaceChildren(el("p", { className: "lmsg", textContent: "หมดเวลา ได้ " + score + " คะแนน" }), bar(act("redo", "เล่นอีกครั้ง", start, "primary")));
    };
    wrap.replaceChildren(ask, info, el("div", { className: "lholes" }, ...holes));
    tell(); aim(); cycle(); later(tick, 1000);
  };
  wrap.append(el("p", { className: "lnote", textContent: "ดูคำใบ้ด้านบน แล้วแตะคำที่ถูกก่อนมุดหนี (45 วินาที)" }), bar(act("start", "เริ่มเกม", start, "primary")));
}
const hintOf = it => [pic(it), (it.b || "").trim() ? user("p", it.b.trim(), { className: "lhint" }) : null].filter(Boolean);
const PLAY = {
  flash: flashPlay, match: matchPlay, lines: linesPlay, search: searchPlay, cross: crossPlay, jigsaw: jigsawPlay, guess: guessPlay, quiz: quizPlay, wheel: wheelPlay, boxes: boxesPlay, tf: tfPlay, sort: sortPlay, mole: molePlay,
  sentence: order(tokens, it => [pic(it)].filter(Boolean)), spell: order(clusters, hintOf),
};

/* ---------- ใบงาน ---------- */
async function sheetNodes(list, t) {
  const me = L, num = i => thai(i + 1) + ". ", text = (tag, s, cls) => user(tag, s, cls ? { className: cls } : {});
  const head = [text("h2", L.x.name), el("p", { className: "wsname", textContent: "ชื่อ ........................................ ชั้น ............ เลขที่ ............" })];
  const q = (i, ...kids) => el("div", { className: "wsq" }, el("span", { textContent: num(i) }), ...kids);
  const sheetPic = it => { const n = pic(it); if (n) n.className = n.tagName === "IMG" ? "" : "wsp"; return n };
  let body = [];
  if (t === "flash" || t === "match") {
    const cards = list.flatMap(it => {
      const a = (it.a || "").trim(), b = (it.b || "").trim(), first = el("div", {}, ...[sheetPic(it), a ? text("span", a) : null].filter(Boolean));
      if (t === "flash") return [first];
      return b ? [first, el("div", {}, text("span", b))] : [el("div", {}, text("span", a)), el("div", {}, sheetPic(it) || "")];
    });
    body = [el("div", { className: "wscut" }, ...cards)];
  } else if (t === "lines") {
    const lefts = list.map(it => (it.b || "").trim() ? [sheetPic(it), text("span", it.a || "")] : [sheetPic(it)]), rights = scramble(list.map(it => (it.b || it.a).trim()));
    body = [el("div", { className: "wsmatch" }, ...lefts.flatMap((l, i) => [el("div", {}, el("span", { textContent: num(i) }), ...l.filter(Boolean), el("span", { textContent: "●" })), el("div", {}, el("span", { textContent: "●" }), text("span", rights[i]))]))];
  } else if (t === "sentence" || t === "spell") {
    const parts = t === "spell" ? clusters : tokens;
    body = list.map((it, i) => q(i, ...[sheetPic(it), t === "spell" && it.b ? text("span", it.b) : null, el("div", {}, ...scramble(parts(it.a)).map(w => text("span", w, "wstok"))), el("div", { className: "wsline" })].filter(Boolean)));
  } else if (t === "cross") {
    const g = crossword(list), grid = el("div", { className: "wsgrid" });
    grid.style.gridTemplateColumns = `repeat(${g.w},1fr)`; grid.style.width = Math.min(160, g.w * 11) + "mm";
    for (const c of g.cells) { const n = el("span", { className: "c" }, ...(c.no ? [el("sup", { textContent: thai(c.no) })] : [])); n.style.gridArea = `${c.y + 1}/${c.x + 1}`; grid.append(n) }
    const clues = down => g.words.filter(w => w.down === down).map(w => el("div", {}, el("span", { textContent: thai(w.no) + ". " }), text("span", (w.it.b || "").trim() || "......................"), el("span", { textContent: " (" + thai(w.ch.length) + " ช่อง)" })));
    body = [grid, el("h3", { textContent: "แนวนอน" }), ...clues(false), el("h3", { textContent: "แนวตั้ง" }), ...clues(true)];
  } else if (t === "search") {
    const g = wordSearch(list), grid = el("div", { className: "wsgrid" });
    grid.style.gridTemplateColumns = `repeat(${g.size},1fr)`; grid.style.width = Math.min(160, g.size * 11) + "mm";
    grid.append(...g.cells.map(c => text("span", c, "c")));
    body = [grid, el("p", { textContent: "จงหาคำต่อไปนี้" }), el("div", {}, ...g.placed.map(w => text("span", w.text, "wstok")))];
  } else if (t === "jigsaw") {
    const n = +L.x.n || 3;
    for (const it of list) {
      const im = await picture(it), box = el("div", { className: "wsimg" }, el("img", { src: im.src }));
      for (let i = 1; i < n; i++) { const v = el("i"), h = el("i"); v.style.cssText = `left:${i / n * 100}%;top:0;bottom:0;border-left-width:1.5pt`; h.style.cssText = `top:${i / n * 100}%;left:0;right:0;border-top-width:1.5pt`; box.append(v, h) }
      body.push(el("div", { className: "wsq" }, box));
    }
  } else if (t === "guess") {
    body = list.map((it, i) => q(i, ...[sheetPic(it), el("span", { textContent: "ภาพนี้คือ ........................................" })].filter(Boolean)));
  } else if (t === "wheel" || t === "boxes" || t === "mole") {
    body = list.map((it, i) => q(i, ...[sheetPic(it), text("span", t === "mole" ? (it.b || "").trim() || it.a : it.a || ""), el("div", { className: "wsline" })].filter(Boolean)));
  } else if (t === "tf") {
    body = list.map((it, i) => q(i, ...[text("span", it.a || ""), sheetPic(it), el("span", { textContent: "  (   ) ถูก   (   ) ผิด" })].filter(Boolean)));
  } else if (t === "sort") {
    const groups = [...new Set(list.map(it => it.b.trim()))];
    body = [el("div", {}, ...mix(list).map(it => text("span", faceOf(it), "wstok"))), el("div", { className: "wsgroups" }, ...groups.map(g => el("div", {}, text("b", g), ...list.filter(it => it.b.trim() === g).map(() => el("div", { className: "wsline" })))))];
  } else {
    body = list.map((it, i) => q(i, ...[text("span", it.a || ""), sheetPic(it), el("div", {}, ...mix(["b", "c", "d", "e"].map(k => (it[k] || "").trim()).filter(Boolean)).map((c, j) => el("div", {}, el("span", { textContent: "กขคง"[j] + ". " }), text("span", c))))].filter(Boolean)));
  }
  if (L !== me) return;
  const sheet = el("div", { className: "ws" }, ...head, ...body); sheet.setAttribute("data-noi18n", "");
  return sheet;
}
async function worksheet() {
  const list = ready(), t = L.type;
  if (list.length < TYPES[t].min) return setMode("play");
  const sheet = await sheetNodes(list, t); if (!sheet) return;
  $("#printbox")?.remove();
  const box = el("div", { id: "printbox" }, sheet);
  document.body.append(box); document.body.classList.add("printing");
  const done = () => { box.remove(); document.body.classList.remove("printing") };
  addEventListener("afterprint", done, { once: true });
  await Promise.all([...box.querySelectorAll("img")].map(n => n.decode().catch(() => {})));
  setTimeout(() => window.print(), 50); setTimeout(done, 60000);
}

/* ---------- ผูกกับแท็บ คลัง และการซิงก์ ---------- */
const typer0 = typer;
typer = function () {
  typer0();
  const free = $("#viewer").hidden && $("#web").hidden, x = free ? lessonDoc() : null, pickNow = free && picking();
  if (!x && !pickNow) {
    if (shown) { shown = ""; window.XSlides?.close(); quit(); L = null; host.hidden = true; host.classList.remove("lfull"); host.replaceChildren(); document.body.classList.remove("inlesson"); wdropClose(); fit(); redraw() }
    return;
  }
  document.body.classList.add("inlesson"); host.hidden = false; setTool("move");
  const id = x ? x.fid : "pick";
  if (shown !== id) { shown = id; if (x) open(x); else typePicker() }
};
/* ข้อมูลจากเครื่องอื่นเข้ามา: โหลดหน้าที่เปิดอยู่ใหม่เมื่อไม่ได้พิมพ์ค้าง */
function reload(force) {
  if (window.XSlides?.fid) return XSlides.reload(force);
  if (!L || L.sub || host.contains(document.activeElement) && document.activeElement.matches("input,textarea")) return;
  const x = (N.lib || []).find(y => y.fid === L.x.fid); if (!x) return;
  if (force || x !== L.x || x.t !== L.stamp && x.t > L.x.t) open(x);
}
const navRender0 = navRender; navRender = function (...a) { navRender0(...a); if (window.XSlides?.fid || L && !L.sub && (N.lib || []).find(y => y.fid === L.x.fid) !== L.x) reload() };
const refresh0 = refreshOpen; refreshOpen = async function (id) { const fid = window.XSlides?.fid || L && !L.sub && L.x.fid; if (fid && id === "doc:" + fid) return reload(true); return refresh0(id) };

window.XLesson = {
  types: TYPES, typeOf, itemsOf,
  /* ให้สไลด์/ชุดคละยืมตัวสร้าง ตัวเล่น และใบงานของกิจกรรม */
  embed(box, page, img, mode, commit) {
    quit();
    L = { x: page, type: page.media, items: page.items, img, mode, bulk: false, sub: { box, commit } };
    while (L.items.length < TYPES[L.type].min) L.items.push({ a: "" });
    render();
  },
  unembed() { if (L && L.sub) { quit(); L = null } },
  playable(page, img) { const keep = L; L = { x: page, type: page.media, items: page.items, img }; const n = ready().length; L = keep; return n >= TYPES[page.media].min },
  /* ข้อมูลของหน้าเกมสำหรับส่งออกเป็นหน้าเว็บ: เฉพาะข้อที่ครบ พร้อมรูป */
  webData(page, img) {
    const keep = L; L = { x: page, type: page.media, items: page.items, img };
    try {
      const type = page.media, list = ready();
      return { type, name: TYPES[type].name, ok: list.length >= TYPES[type].min, down: !!page.down, items: list.map(it => {
        const v = { a: (it.a || "").trim(), b: (it.b || "").trim(), pic: picValue(it) };
        if (type === "quiz") v.wrong = ["c", "d", "e"].map(k => (it[k] || "").trim()).filter(Boolean);
        if (type === "sentence") v.parts = tokens(it.a); else if (type === "spell") v.parts = clusters(it.a);
        if (type === "tf") v.truth = truth(it);
        return v;
      }) };
    } finally { L = keep }
  },
  async sheet(page, img, name) {
    const keep = L, me = L = { x: { ...page, name }, type: page.media, items: page.items, img };
    try { const list = ready(); return list.length < TYPES[me.type].min ? null : await sheetNodes(list, me.type) } finally { L = keep }
  },
  /* หน้าเลือกชนิดในแท็บใหม่ */
  create() { intoTab(() => { openPage("board"); Object.assign(trail[ti], { lesson: true, name: "สื่อการสอน" }); drawTabs() }) },
  cover(c, x) {
    if (window.XSlides?.is(x)) return XSlides.cover(c, x);
    const t = TYPES[typeOf(x)];
    c.className = "cover deck";
    c.replaceChildren(el("b", { textContent: t.icon }), el("span", { className: "cbadge", textContent: t.name + " " + itemsOf(x).filter(i => (i.a || "").trim() || i.p).length + " ข้อ" }));
  },
  /* รวมชิ้นงานชนิดเดียวกันเป็นชิ้นใหม่ พร้อมรูป */
  async merge(items, add) {
    if (window.XSlides?.is(items[0])) return XSlides.merge(items, add);
    const img = {}, list = [];
    for (const x of items) {
      const rec = await docGet(x.fid).catch(() => null);
      Object.assign(img, rec?.pages?.[0]?.lesson?.img);
      list.push(...itemsOf(x).map(it => x.pics && it.p === undefined && Object.hasOwn(x.pics, it.a) ? { ...it, p: String(x.pics[it.a]) } : { ...it }));
    }
    const rows = list.slice(0, 100), x = add("cards", { media: typeOf(items[0]), items: rows, words: rows.map(i => (i.a || "").trim()).filter(Boolean), rev: Date.now() });
    await docPut(x.fid, { s: [], lesson: { img }, rev: x.rev });
  },
};
if (!$("#lib").hidden) libRender();
})();
