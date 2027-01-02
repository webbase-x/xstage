"use strict";
/* สื่อนำเสนอ: "สไลด์นำเสนอ" (จัดวางข้อความ รูป รูปทรง อิสระ) และ "ชุดคละ" (หลายกิจกรรมในชิ้นเดียว)
   เป็นรายการคลังชนิด cards เหมือนสื่อการสอน: media = slides | mixed, count = จำนวนหน้า
   หน้าทั้งหมดเก็บใน IndexedDB (รหัส "doc:"+fid) เป็น lesson:{img, deck:{pages}} รูปอ้างด้วย "img:<รหัส>"
   หน้าออกแบบ {id,k:"d",bg,els:[]}  หน้ากิจกรรม {id,k:"a",media,items:[],...ตัวเลือก} (ใช้ตัวสร้างและตัวเล่นจาก lesson.js) */
window.XSlides = (() => {
const W = 1280, H = 720;
const css = document.createElement("style");
css.textContent = `
.sstage{position:relative;flex:1;min-height:0;display:flex;align-items:flex-start;justify-content:center;padding-top:12px;box-sizing:border-box;overflow:hidden;background:var(--bg)}
.sfit{position:relative;flex:none;box-shadow:0 6px 24px rgba(23,33,58,.22);user-select:none;-webkit-user-select:none}
.sstage>.sfit{touch-action:none}
.sfit.clip>.sclip{overflow:hidden}
.sclip{position:absolute;inset:0;overflow:hidden}
.spage{position:absolute;left:0;top:0;width:1280px;height:720px;transform-origin:0 0;overflow:hidden;background:#fff;color:#17213a;font-family:'TH Sarabun New',Sarabun,Thonburi,sans-serif;text-align:left;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.spage .sel-el{position:absolute;box-sizing:border-box;margin:0}
.spage .stext{white-space:pre-wrap;overflow-wrap:break-word;line-height:1.35;outline:0;min-height:1.35em;padding:0 4px}
.spage .stext[contenteditable]:not([contenteditable=false]){user-select:text;-webkit-user-select:text;cursor:text;box-shadow:0 0 0 2px #2563eb}
.spage.edit .stext:empty::before{content:attr(data-ph);opacity:.45}
.spage img.sel-el{object-fit:cover;pointer-events:auto;-webkit-touch-callout:none}
.spage .semo{display:flex;align-items:center;justify-content:center;line-height:1;white-space:nowrap}
.spage svg.sel-el{overflow:visible}
.spage .stable table{width:100%;height:100%;table-layout:fixed;border-collapse:collapse;background:#fff}
.spage .stable th,.spage .stable td{border:3px solid #94a3b8;padding:2px 10px;text-align:center;vertical-align:middle;overflow:hidden;overflow-wrap:break-word;line-height:1.3;white-space:pre-wrap}
.spage .sact{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;background:linear-gradient(135deg,#eef2ff,#fdf2f8);text-align:center;padding:60px}
.spage .sact i{font-style:normal;font-size:220px;line-height:1.1}.spage .sact b{font-size:88px;line-height:1.3}.spage .sact span{font-size:52px;color:#52607a}
.spage .sbtn{display:flex;align-items:center;justify-content:center;overflow:visible}.spage .sbtn>svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}.spage .sbtn>span{position:relative;display:block;width:100%;padding:0 10px;box-sizing:border-box;text-align:center;line-height:1.2;white-space:pre-wrap;overflow-wrap:break-word}
.sshow [data-link]{cursor:pointer}
.sshow .swait{visibility:hidden}
.sin-fade{animation:sfade .5s}.sin-up{animation:sinup .5s}.sin-zoom{animation:sinzoom .45s}.sin-left{animation:sinleft .45s}
.str-fade{animation:sfade .35s}.str-slide{animation:strslide .35s}.str-zoom{animation:strzoom .35s}.str-up{animation:strup .35s}.str-flip{animation:strflip .35s}.str-wipe{animation:strwipe .35s}
.sin-right{animation:sinright .45s}.sin-down{animation:sindown .45s}.sin-spin{animation:sinspin .55s}.sin-pop{animation:sinpop .55s}
@keyframes sinright{from{opacity:0;translate:90px 0}}@keyframes sindown{from{opacity:0;translate:0 -70px}}@keyframes sinspin{from{opacity:0;rotate:-180deg;scale:.3}}@keyframes sinpop{0%{opacity:0;scale:.2}70%{opacity:1;scale:1.15}100%{scale:1}}
@keyframes strup{from{transform:translateY(100%)}}@keyframes strflip{from{transform:perspective(900px) rotateY(90deg)}}@keyframes strwipe{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes sinup{from{opacity:0;translate:0 60px}}@keyframes sinzoom{from{opacity:0;scale:.5}}@keyframes sinleft{from{opacity:0;translate:-90px 0}}@keyframes strslide{from{transform:translateX(100%)}}@keyframes strzoom{from{opacity:0;transform:scale(.82)}}
@media(prefers-reduced-motion:reduce){.sshow [class*=sin-],.sshow [class*=str-]{animation:none}}
@media(min-width:900px){.spanel.sdrawer{left:auto;right:0;top:auto;bottom:0;width:400px;max-height:78%;border-radius:18px 0 0 0;border:1px solid var(--line)}}
.sstage.zoomed{overflow:auto;justify-content:safe center;align-items:safe flex-start}
.sstage.zoomed>.sfit{touch-action:pan-x pan-y;margin-bottom:12px}.sstage.zoomed [data-el],.sstage.zoomed .sbox i{touch-action:none}
.sgridline{position:absolute;inset:0;pointer-events:none;background-image:linear-gradient(to right,#2563eb33 1px,transparent 1px),linear-gradient(to bottom,#2563eb33 1px,transparent 1px)}
.sitem.off>button>.sfit{opacity:.35}.sitem.off>button>b{background:#b45309}
.slist{display:flex;flex-direction:column;gap:6px}.slist .sline{display:flex;gap:6px;align-items:stretch}.slist button{margin:0;min-height:44px}.slist .sline>button:first-child{flex:1;min-width:0;justify-content:flex-start;text-align:left;white-space:normal}.slist .sline>button+button{flex:none;width:44px;padding:0;justify-content:center}
.spanel textarea{width:100%;box-sizing:border-box;min-height:160px;font:inherit}
.snote{position:absolute;left:8px;right:8px;bottom:8px;z-index:6;max-height:40%;overflow:auto;padding:10px 14px;border-radius:12px;background:#0b1020e6;color:#fff;font-size:1.1rem;white-space:pre-wrap}
.spanel h4{margin:10px 2px 6px;font-size:.85rem;color:var(--mute)}
.spanel .ltypes{grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}
.spanel .ltypes button{padding:10px 6px;min-height:0}.spanel .ltypes i{font-size:2rem}.spanel .ltypes small{font-size:.72rem}
.sgrid button.sstyle{justify-content:flex-start;text-align:left;min-height:56px}
.spanel input[type=range]{width:100%}
.spanel .spics{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px}.spanel .spics button{margin:0;padding:0;aspect-ratio:1;overflow:hidden}.spanel .spics img{width:100%;height:100%;object-fit:cover}
.sbox.locked{border-style:dashed;border-color:#b45309}
@media(max-width:520px){#xdeck .xrtabs .xrtab[data-tab=insert]~.lname{display:none}#xdeck .xrtabs .xrtab[data-tab=insert]~input.iname{min-width:150px}}
.sover{position:absolute;inset:0;pointer-events:none;overflow:visible}
.sbox{position:absolute;border:2px solid #2563eb;box-sizing:border-box}
.sbox i{position:absolute;width:30px;height:30px;margin:-15px;pointer-events:auto;touch-action:none;display:flex;align-items:center;justify-content:center;font-style:normal}
.sbox i::after{content:"";width:14px;height:14px;border-radius:50%;background:#fff;border:2px solid #2563eb;box-shadow:0 1px 4px rgba(0,0,0,.3)}
.sbox i[data-h=w]::after,.sbox i[data-h=e]::after{width:8px;height:22px;border-radius:5px}
.sbox i[data-h=rot]{top:-34px;left:50%}
.sguide{position:absolute;background:#ec4899}
.sbody{flex:1;min-height:0;display:flex;position:relative}
.sbody>.sstage,.sbody>.sactbox,.sbody>.lbody{flex:1;min-width:0}
.sside{flex:none;width:128px;height:auto;min-height:0;align-self:stretch;display:flex;flex-direction:column;background:var(--card);border-right:1px solid var(--line)}
@media(max-width:480px){#xdeck .xrpane .xrgrp{padding:0 2px}#xdeck .xrpane .xrrow{gap:0}#xdeck .xrpane .xrbtn{min-width:43px;padding:2px 1px;font-size:11px}}
.shd{display:flex;align-items:center;justify-content:center;gap:8px;padding:8px 8px 0;font-size:.8rem;color:var(--mute)}
.sstrip{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;gap:8px;overflow-y:auto;overscroll-behavior:contain;padding:8px;-webkit-overflow-scrolling:touch}
.sitem{position:relative;flex:none}
.sitem.drag{opacity:.75;outline:2px dashed var(--brand);outline-offset:1px}
.sitem>button{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
.sgrip{position:absolute;top:2px;right:2px;width:30px;height:30px;display:flex;align-items:center;justify-content:center;border-radius:8px;background:#0c4a6ecc;color:#fff;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}
.sstrip button{flex:none;position:relative;width:112px;height:65px;min-height:0;padding:0;margin:0;overflow:hidden;border:2px solid var(--line);border-radius:8px;background:#fff;box-shadow:none;display:block}
.sstrip button[aria-pressed=true]{border-color:var(--brand);box-shadow:0 0 0 2px var(--brand)}
.sstrip button>b{position:absolute;left:3px;bottom:3px;min-width:18px;border-radius:6px;background:rgba(23,33,58,.75);color:#fff;font-size:.7rem;line-height:18px;text-align:center}
.sstrip button.sadd{display:flex;align-items:center;justify-content:center;font-size:1.6rem;color:var(--ink);background:var(--bg);border-style:dashed}
:root[data-hand="left"] .sbody{flex-direction:row-reverse}:root[data-hand="left"] .sside{border-right:0;border-left:1px solid var(--line)}:root[data-hand="left"] .shd{flex-direction:row-reverse}
.sstage.flat{display:flex;align-items:stretch;flex-direction:column;padding-top:0}
.sstage:not(.flat){touch-action:pinch-zoom}
.sshow.sview{background:var(--bg);align-items:flex-start;padding-top:12px;box-sizing:border-box}.sview .sfit{box-shadow:0 6px 24px rgba(23,33,58,.22)}
#xdeck{flex:none;min-width:0}
#xdeck .xrtabs .xrtab{cursor:pointer}@media (max-width:520px){#xdeck .xrtabs .lname{display:none}#xdeck .xrtabs .xrtab{flex:none;padding-left:7px;padding-right:7px}#xdeck .xrtabs .xrplay{margin-left:auto;padding:0 10px}#xdeck .xrplay span{display:none}}#xdeck .xrbtn.xcolor svg{border-bottom:4px solid var(--c);box-sizing:content-box;height:19px}
#xdeck .xrtabs .lname{flex:1;min-width:90px;margin:0 6px 2px;min-height:28px;padding:0 6px;border:0;background:transparent;box-shadow:none;color:#fff;font:inherit;font-size:13px;display:block;text-align:right;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#xdeck .xrtabs input.iname{flex:1;min-width:0;margin:0 6px 2px;min-height:28px}
#xdeck .xrtabs .xrplay{position:sticky;right:0;box-shadow:8px 0 0 var(--navy2,#155e85),-6px 0 0 var(--navy2,#155e85);flex:none;margin:0 0 3px;min-height:30px;padding:0 12px;border:0;border-radius:6px;background:#fff;color:#17213a;font-size:13px;font-weight:700}
.sstrip .spage{pointer-events:none}
.sstrip button.sadd{position:sticky;bottom:0;right:0;z-index:3}
.spanel{position:absolute;left:0;right:0;bottom:0;max-height:min(70%,480px);display:flex;flex-direction:column;background:var(--card);border-top:1px solid var(--line);border-radius:18px 18px 0 0;box-shadow:0 -8px 30px rgba(23,33,58,.25);z-index:5}
.spanel>header{display:flex;align-items:center;gap:8px;padding:8px 12px;flex:none}
.spanel>header b{flex:1}.spanel>header button{margin:0;width:44px;height:44px;min-height:44px;padding:0;justify-content:center}
.spanel>div{overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:0 12px 14px}
.sgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.sgrid button{margin:0;min-height:52px;padding:8px;justify-content:center;gap:8px;white-space:normal}
.sgrid button.sthumb{position:relative;min-height:0;aspect-ratio:16/9;padding:0;overflow:hidden;border:1px solid var(--line);border-radius:8px;background:#fff}
.sgrid button.sthumb .spage{pointer-events:none}
.ssw{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px}
.sbody>.spanel.sview{position:absolute;inset:0;width:auto;height:auto;max-height:none;border:0;border-radius:0;box-shadow:none;z-index:8}
.sbody>.spanel.sview>header{border-bottom:1px solid var(--line);padding:4px 6px 4px 14px}.sbody>.spanel.sview>header b{color:var(--brand)}
.sbody>.spanel.sview>div{flex:1;min-height:0;padding:10px 12px 20px}
.sview .sgrid.stpls{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}.sview .sgrid button.stpl{display:flex;flex-direction:column;align-items:stretch;gap:6px}.sview .stpl .sshot{width:100%}
.sbody>.spanel.sdock{position:static;flex:none;width:300px;height:auto;min-height:0;max-height:none;border:0;border-left:1px solid var(--line);border-radius:0;box-shadow:none;z-index:2}
.sbody>.spanel.sdock>header{border-bottom:1px solid var(--line);padding:4px 6px 4px 12px}.sbody>.spanel.sdock>header b{color:var(--brand)}
.sbody>.spanel.sdock>div{flex:1;min-height:0;padding:0 10px 14px}
.sbody>.spanel.sdock>div>.sgrid,.sbody>.spanel.sdock>div>div>.sgrid{grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:8px;padding-top:8px}
@media(min-width:1100px){.sbody>.spanel.sdock{width:360px}}
:root[data-hand="left"] .sbody>.spanel.sdock{border-left:0;border-right:1px solid var(--line)}
@media(max-width:699px){.sbody.docked{flex-direction:column}:root[data-hand="left"] .sbody.docked{flex-direction:column}.sbody.docked>.sside{display:none}.sbody.docked>:is(.sstage,.sactbox,.lbody){min-height:0}.sbody>.spanel.sdock{width:auto;height:auto;max-height:56%;border:0;border-top:1px solid var(--line)}.sbody>.spanel.sdock.stpane{height:56%}}
.srow{display:flex;flex-wrap:nowrap;gap:8px;overflow-x:auto;overflow-y:hidden;padding:4px;margin-bottom:6px;scrollbar-width:none;flex:none}
.srow::-webkit-scrollbar{display:none}
.srow button{flex:none;margin:0;min-height:40px;padding:0 14px;white-space:nowrap}
.ssw.srow button{padding:0;min-height:44px}
.stools h4{margin:10px 2px 6px}
.swords,.sdots{display:flex;flex-wrap:wrap;gap:6px}
.swords button{margin:0;min-height:34px;padding:0 10px;font-size:.85rem}
.sdots button{flex:none;margin:0;width:30px;min-width:30px;height:30px;min-height:30px;padding:0;justify-content:center;border-radius:50%;font-size:.8rem}
.sdots button[aria-pressed=true]{outline:3px solid var(--brand);outline-offset:1px}
@media(max-width:699px){.sdots{flex-wrap:nowrap;overflow-x:auto;padding:4px;scrollbar-width:none}}
.swords button[aria-pressed=true],.stools .swide[aria-pressed=true]{background:var(--brand);border-color:var(--brand);color:#fff}
.stools .swide{width:100%;min-height:40px;margin:8px 0 0;justify-content:center}
.ssel{width:100%;box-sizing:border-box;min-height:40px;margin:8px 0 0;font:inherit;font-size:.9rem}
.sgal{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:10px;align-content:start;padding-top:10px}
.sgal>h4,.sgal>.shead,.sgal>.lnote,.sgal>.sgrid{grid-column:1/-1;margin-bottom:0}
.sgal button.stpl{display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;gap:0;margin:0;padding:0;min-height:0;min-width:0;overflow:hidden;border:1px solid var(--line);border-radius:8px;white-space:normal}
.sgal button.stpl:hover,.sgal button.stpl[aria-pressed=true]{border-color:var(--brand);box-shadow:0 0 0 2px var(--brand)}
.spanel.stall{max-height:92%;height:92%}
.spanel [hidden]{display:none!important}
.sshot.sgame{display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#eef2ff,#fdf2f8)}.sgame i{font-style:normal;font-size:2.2rem;line-height:1.2}
.sshot{display:block;width:100%;aspect-ratio:16/9;overflow:hidden;position:relative;background:var(--line)}
.sshot .sfit{box-shadow:none;border-radius:0}.sshot .spage{pointer-events:none}
.scap{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 6px;font-size:.78rem;text-align:left;line-height:1.35}
.scap b{font-weight:600}.scap i{font-style:normal;opacity:.65;white-space:nowrap}
.shead{grid-column:1/-1;display:flex;align-items:center;gap:8px;flex-wrap:wrap}.shead b{flex:1;min-width:120px}.sgrid .shead button{min-height:44px}
.ssw button{width:44px;height:44px;min-height:44px;margin:0;padding:0;border-radius:50%;border:2px solid var(--line)}
.ssw button[aria-pressed=true]{border-color:var(--brand);box-shadow:0 0 0 3px var(--brand)}
.ssw input[type=color]{width:52px;height:44px;min-height:44px;margin:0;padding:2px}
.sshow{position:relative;flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#0b1020;touch-action:none}
.sshow .sfit{box-shadow:none}
.sshow.act{background:var(--bg);display:flex;flex-direction:column;align-items:stretch;touch-action:auto}
.sshow.act>.lbody{flex:1}
.snav{flex:none;display:flex;gap:10px;align-items:center;justify-content:center;padding:6px 10px;background:#0b1020;color:#fff}
.snav button{margin:0;min-height:44px;min-width:56px;justify-content:center;background:#fff;color:#17213a;border:0;font-size:1.05rem}
.snav button:disabled{opacity:.35}
.snav span{min-width:60px;text-align:center}
.snav button[aria-pressed=true]{background:var(--brand);color:#fff}
.swrap{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;position:relative}
.swrap>#cv{z-index:2}
.swrap>#ecur{z-index:4}
body.xshow #top,body.xshow #tabs,body.xshow:not(.xwrite) #tools,body.xshow:not(.xwrite) #opts,body.inlesson.xnopage #tools,body.inlesson.xnopage #opts,body:has(#lesson:not([hidden]) .ltypes) #tools,body:has(#lesson:not([hidden]) .ltypes) #opts{display:none!important}
body.xwrite #tools{display:flex!important}body.xwrite #opts{display:flex!important}
.sfade{animation:sfade .3s}@keyframes sfade{from{opacity:0}}
@media(prefers-reduced-motion:reduce){.sfade{animation:none}}
.sactbox{flex:1;min-height:0;display:flex;flex-direction:column}
.card .cover.deck .sfit{position:absolute;left:0;top:0;box-shadow:none;pointer-events:none;border-radius:0}
#printbox.sprint .spw{position:relative;width:267mm;height:150.2mm;overflow:hidden;break-after:page;page-break-after:always;white-space:normal}
#printbox.sprint .spw .spage{transform:scale(.788)}`;
document.head.append(css);

const DECKS = {
  slides: { name: "สไลด์นำเสนอ", icon: "📽️", tip: "จัดวางข้อความ รูป รูปทรง แล้วนำเสนอ" },
  mixed: { name: "ชุดคละ", icon: "🗂️", tip: "หลายกิจกรรมในชิ้นเดียว" },
};
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const en = () => window.xLang && xLang() === "en";
const PH = { title: ["แตะเพื่อพิมพ์หัวข้อ", "Tap to add a title"], sub: ["พิมพ์ข้อความรอง", "Add a subtitle"], body: ["พิมพ์เนื้อหา", "Add text"], word: ["คำศัพท์", "Word"], mean: ["ความหมายหรือตัวอย่างประโยค", "Meaning or example"], q: ["พิมพ์คำถาม", "Add a question"] };
const ph = k => PH[k] ? PH[k][en() ? 1 : 0] : "";

/* สี: พื้น, ตัวหนังสือ, สีเน้น, สีอ่อน */
const THEMES = XTemplates.THEMES.map(t => t.colors);
const GRADS = ["linear-gradient(135deg,#bfe3ff,#fff3c4 55%,#ffd0e0)", "linear-gradient(135deg,#4338ca,#7c3aed 55%,#db2777)", "linear-gradient(160deg,#d9f99d,#6ee7b7 55%,#67e8f9)", "linear-gradient(160deg,#fef08a,#fdba74 55%,#fca5a5)", "linear-gradient(180deg,#bae6fd 0%,#e0f2fe 62%,#bbf7d0 62%,#86efac 100%)", "linear-gradient(160deg,#0f172a,#1e3a8a 60%,#312e81)"];
const COLORS = ["#17213a", "#ffffff", "#64748b", "#dc2626", "#ea580c", "#facc15", "#16a34a", "#0d9488", "#0284c7", "#4338ca", "#9333ea", "#db2777", "#92400e", "#fed7aa", "#bae6fd", "#bbf7d0"];
const SHAPES = { rect: "สี่เหลี่ยม", round: "สี่เหลี่ยมมน", ellipse: "วงรี", triangle: "สามเหลี่ยม", star: "ดาว", heart: "หัวใจ", bubble: "กรอบคำพูด", arrow: "ลูกศร", line: "เส้นตรง" };

const newPage = (tpl = "blank", theme = THEMES[0], deco) => ({ id: uid(), k: "d", ...XTemplates.page(tpl, theme, deco) });

/* ข้อมูลจากไฟล์สำรองหรือเครื่องอื่น: รับเฉพาะชนิดและค่าที่รู้จัก */
const num = (v, d, a, b) => Number.isFinite(v) ? clamp(v, a, b) : d;
const ANIMS = { fade: "ค่อยๆ ปรากฏ", up: "ลอยขึ้น", zoom: "ขยายเข้า", left: "เลื่อนจากซ้าย", right: "เลื่อนจากขวา", down: "หล่นจากบน", spin: "หมุนเข้า", pop: "เด้งออกมา" };
const TRANS = { fade: "จางเข้า", slide: "เลื่อนเข้า", zoom: "ซูมเข้า", up: "ดันขึ้น", flip: "พลิก", wipe: "กวาดเผย", none: "ตัดทันที" };
const FILTERS = { gray: ["ขาวดำ", "grayscale(1)"], sepia: ["ซีเปีย", "sepia(.8)"], bright: ["สว่างขึ้น", "brightness(1.25)"], dim: ["มืดลง", "brightness(.65)"], contrast: ["คมชัด", "contrast(1.4)"], vivid: ["สีสด", "saturate(1.7)"], soft: ["เบลอนุ่ม", "blur(4px)"] };
const CHARTS = { column: "แท่งตั้ง", bar: "แท่งนอน", line: "เส้น", pie: "วงกลม" };
const SPEEDS = [["0.2", "เร็วมาก"], ["0.35", "ปกติ"], ["0.7", "ช้า"], ["1.2", "ช้ามาก"]];
const LINK = /^(next|prev|first|last|page:[\w-]{1,40}|https?:\/\/[^\s"'<>]{1,500})$/;
const color = (v, d) => v === "none" || /^#[0-9a-f]{3,8}$/i.test(v) ? v : d;
const bgOf = v => /^#[0-9a-f]{3,8}$/i.test(v) || /^g:\d$/.test(v) || /^img:\w+$/.test(v) ? v : "#ffffff";
/* ค่าประจำหน้า: ซ่อนตอนนำเสนอ โน้ตผู้บรรยาย ความเร็วการเปลี่ยนหน้า และเลื่อนอัตโนมัติ */
function pageExtra(p) {
  const out = {};
  if (p.hide) out.hide = true;
  if (typeof p.note === "string" && p.note) out.note = p.note.slice(0, 2000);
  if (Number.isFinite(p.dur)) out.dur = clamp(p.dur, .1, 3);
  if (Number.isFinite(p.after) && p.after > 0) out.after = clamp(p.after, 1, 600);
  return out;
}
const tableRows = rows => { const list = (Array.isArray(rows) ? rows : []).slice(0, 15).map(r => (Array.isArray(r) ? r : []).slice(0, 8).map(c => String(c ?? "").slice(0, 200))); const n = Math.max(1, ...list.map(r => r.length)); return (list.length ? list : [[""]]).map(r => Array.from({ length: n }, (_, i) => r[i] || "")) };
const chartData = data => (Array.isArray(data) ? data : []).slice(0, 12).filter(Array.isArray).map(([a, b]) => [String(a ?? "").slice(0, 40), num(+b, 0, -1e9, 1e9)]);
function fix(deck) {
  const pages = (Array.isArray(deck?.pages) ? deck.pages : []).slice(0, 80).filter(p => p && typeof p === "object").map(p => {
    const id = typeof p.id === "string" ? p.id.slice(0, 40) : uid();
    if (p.k === "a" && Object.hasOwn(XLesson.types, p.media)) {
      const items = (Array.isArray(p.items) ? p.items : []).slice(0, 100).filter(i => i && typeof i === "object").map(i => Object.fromEntries(["a", "b", "c", "d", "e", "p"].filter(k => typeof i[k] === "string").map(k => [k, i[k].slice(0, k === "p" ? 400000 : 200)])));
      return { id, k: "a", media: p.media, items, ...pageExtra(p), ...Object.fromEntries(["sec", "n", "seed"].filter(k => Number.isFinite(p[k])).map(k => [k, p[k]])), ...Object.fromEntries(["emo", "fx", "down", "diag"].filter(k => typeof p[k] === "boolean").map(k => [k, p[k]])) };
    }
    const els = (Array.isArray(p.els) ? p.els : []).slice(0, 150).filter(e => e && ["text", "img", "emoji", "shape", "table", "chart"].includes(e.t)).map(e => {
      const out = { id: typeof e.id === "string" ? e.id.slice(0, 40) : uid(), t: e.t, x: num(e.x, 0, -W, 2 * W), y: num(e.y, 0, -H, 2 * H), w: num(e.w, 200, 4, 3 * W), h: num(e.h, 100, 4, 3 * H) };
      if (e.r) out.r = num(e.r, 0, -360, 360);
      if (e.op !== undefined && e.op < 100) out.op = num(e.op, 100, 5, 100);
      if (e.flip === "h" || e.flip === "v") out.flip = e.flip;
      if (e.lock) out.lock = true;
      if (e.shadow) out.shadow = true;
      if (Object.hasOwn(ANIMS, e.anim)) out.anim = e.anim;
      if (typeof e.link === "string" && LINK.test(e.link)) out.link = e.link;
      if (e.t === "text") Object.assign(out, { text: String(e.text || "").slice(0, 4000), size: num(e.size, 48, 8, 500), color: color(e.color, "#17213a"), align: ["left", "center", "right"].includes(e.align) ? e.align : "left", ...(e.bold ? { bold: true } : {}), ...(e.italic ? { italic: true } : {}), ...(e.underline ? { underline: true } : {}), ...(Number.isFinite(e.lh) ? { lh: num(e.lh, 1.35, .9, 2.5) } : {}), ...(typeof e.ph === "string" ? { ph: e.ph.slice(0, 12) } : {}), ...(typeof e.font === "string" ? { font: e.font.replace(/["'\\;<>{}]/g, "").slice(0, 60) } : {}) });
      if (e.t === "img") { out.p = /^img:\w+$/.test(e.p) ? e.p : ""; if (Object.hasOwn(FILTERS, e.fx)) out.fx = e.fx; if (typeof e.alt === "string" && e.alt) out.alt = e.alt.slice(0, 300) }
      if (e.t === "table") Object.assign(out, { rows: tableRows(e.rows), head: e.head !== false, size: num(e.size, 36, 8, 200), color: color(e.color, "#17213a"), fill: color(e.fill, "#c7d2fe") });
      if (e.t === "chart") Object.assign(out, { kind: Object.hasOwn(CHARTS, e.kind) ? e.kind : "column", data: chartData(e.data), title: String(e.title || "").slice(0, 120), color: color(e.color, "#17213a"), fill: color(e.fill, "#4338ca") });
      if (e.t === "emoji") out.ch = String(e.ch || "⭐").slice(0, 16);
      if (e.t === "shape") Object.assign(out, { shape: Object.hasOwn(SHAPES, e.shape) ? e.shape : "rect", fill: color(e.fill, "#e0e7ff"), stroke: color(e.stroke, "none") });
      if (e.t === "shape" && typeof e.text === "string") Object.assign(out, { text: e.text.slice(0, 400), size: num(e.size, 44, 8, 300), color: color(e.color, "#ffffff"), bold: e.bold !== false });
      return out;
    });
    return { id, k: "d", bg: bgOf(p.bg), els, ...(Object.hasOwn(TRANS, p.tr) ? { tr: p.tr } : {}), ...pageExtra(p) };
  });
  return { pages, ...(deck?.loop ? { loop: true } : {}) };
}

/* ---------- วาดหน้า ---------- */
const NS = "http://www.w3.org/2000/svg";
function shapeNode(e) {
  const { w, h } = e, svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`); svg.setAttribute("preserveAspectRatio", "none");
  const star = () => Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? .22 : .52, a = -Math.PI / 2 + i * Math.PI / 5; return `${(.5 + r * Math.cos(a)) * w},${(.54 + r * Math.sin(a)) * h}` }).join(" ");
  const d = {
    rect: `M0 0H${w}V${h}H0Z`,
    round: (() => { const r = Math.min(36, w / 2, h / 2); return `M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${h - r}Q${w} ${h} ${w - r} ${h}H${r}Q0 ${h} 0 ${h - r}V${r}Q0 0 ${r} 0Z` })(),
    ellipse: `M0 ${h / 2}a${w / 2} ${h / 2} 0 1 0 ${w} 0a${w / 2} ${h / 2} 0 1 0 ${-w} 0Z`,
    triangle: `M${w / 2} 0L${w} ${h}H0Z`,
    star: "M" + star() + "Z",
    heart: `M${w / 2} ${h}C${-w * .2} ${h * .55} ${w * .05} ${-h * .1} ${w / 2} ${h * .25}C${w * .95} ${-h * .1} ${w * 1.2} ${h * .55} ${w / 2} ${h}Z`,
    bubble: (() => { const b = h * .82, r = Math.min(40, w / 4, b / 2); return `M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${b - r}Q${w} ${b} ${w - r} ${b}H${w * .36}L${w * .18} ${h}L${w * .2} ${b}H${r}Q0 ${b} 0 ${b - r}V${r}Q0 0 ${r} 0Z` })(),
    arrow: (() => { const head = Math.min(w * .45, h), y1 = h * .28, y2 = h * .72; return `M0 ${y1}H${w - head}V0L${w} ${h / 2}L${w - head} ${h}V${y2}H0Z` })(),
    line: `M0 ${h / 2}H${w}`,
  }[e.shape];
  const path = document.createElementNS(NS, "path"); path.setAttribute("d", d);
  if (e.shape === "line") { path.setAttribute("stroke", e.fill === "none" ? "#17213a" : e.fill); path.setAttribute("stroke-width", 10); path.setAttribute("stroke-linecap", "round"); path.setAttribute("fill", "none") }
  else { path.setAttribute("fill", e.fill); if (e.stroke !== "none") { path.setAttribute("stroke", e.stroke); path.setAttribute("stroke-width", 8) } }
  svg.append(path); return svg;
}
function tableNode(e) {
  const t = el("table"), body = el("tbody");
  e.rows.forEach((r, i) => body.append(el("tr", {}, ...r.map(c => { const head = e.head && !i, n = el(head ? "th" : "td", { textContent: c }); if (head) n.style.background = e.fill === "none" ? "" : e.fill; return n }))));
  t.append(body);
  const n = el("div", { className: "stable" }, t); Object.assign(n.style, { fontSize: e.size + "px", color: e.color });
  return n;
}
/* แผนภูมิวาดเป็น SVG เอง จึงติดไปกับการพิมพ์และหน้าเว็บที่ส่งออกด้วย */
function chartNode(e) {
  const { w, h } = e, svg = document.createElementNS(NS, "svg"), data = e.data.length ? e.data : [["", 0]];
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`); svg.setAttribute("preserveAspectRatio", "none");
  const mk = (tag, attrs, text) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (text !== undefined) n.textContent = text; svg.append(n); return n };
  const size = Math.max(14, Math.min(34, Math.round(Math.min(w, h) / 18))), top = e.title ? size * 2.2 : size * 1.6;
  const text = (x, y, value, more) => mk("text", { x, y, "text-anchor": "middle", "font-size": size, fill: e.color, ...more }, value);
  const HUE = [e.fill === "none" ? "#4338ca" : e.fill, "#ea580c", "#16a34a", "#db2777", "#0284c7", "#ca8a04", "#7c3aed", "#0d9488", "#dc2626", "#64748b", "#65a30d", "#92400e"];
  const max = Math.max(0, ...data.map(d => d[1])), min = Math.min(0, ...data.map(d => d[1])), span = max - min || 1;
  if (e.title) text(w / 2, size * 1.25, e.title, { "font-weight": 700, "font-size": size * 1.15 });
  if (e.kind === "pie") {
    const total = data.reduce((a, d) => a + Math.max(0, d[1]), 0) || 1, r = Math.min(w * .3, (h - top - 8) / 2), cx = w * .32, cy = top + r;
    let at = -Math.PI / 2;
    data.forEach(([label, v], i) => {
      const part = Math.max(0, v) / total, to = at + part * Math.PI * 2;
      if (part >= .9999) mk("circle", { cx, cy, r, fill: HUE[i] });
      else if (part) mk("path", { d: `M${cx} ${cy}L${cx + r * Math.cos(at)} ${cy + r * Math.sin(at)}A${r} ${r} 0 ${part > .5 ? 1 : 0} 1 ${cx + r * Math.cos(to)} ${cy + r * Math.sin(to)}Z`, fill: HUE[i] });
      at = to;
      const y = top + size + i * size * 1.45;
      mk("rect", { x: w * .65, y: y - size * .8, width: size * .8, height: size * .8, fill: HUE[i] });
      text(w * .65 + size * 1.3, y, `${label} ${Math.round(part * 100)}%`, { "text-anchor": "start" });
    });
  } else if (e.kind === "bar") {
    const left = Math.min(w * .3, size * 7), row = (h - top) / data.length, zero = left + (-min / span) * (w - left - size * 3);
    data.forEach(([label, v], i) => {
      const len = v / span * (w - left - size * 3), y = top + i * row;
      mk("rect", { x: Math.min(zero, zero + len), y: y + row * .18, width: Math.abs(len), height: row * .64, rx: 4, fill: HUE[0] });
      text(left - 8, y + row / 2 + size * .35, label, { "text-anchor": "end" });
      text(Math.max(zero, zero + len) + 6, y + row / 2 + size * .35, String(v), { "text-anchor": "start" });
    });
  } else {
    const bottom = h - size * 1.8, tall = bottom - top, col = (w - 16) / data.length, zero = bottom - (-min / span) * tall, X = i => 8 + col * (i + .5), Y = v => zero - v / span * tall;
    mk("line", { x1: 8, x2: w - 8, y1: zero, y2: zero, stroke: "#94a3b8", "stroke-width": 2 });
    if (e.kind === "line") mk("polyline", { points: data.map(([, v], i) => `${X(i)},${Y(v)}`).join(" "), fill: "none", stroke: HUE[0], "stroke-width": 6, "stroke-linejoin": "round", "stroke-linecap": "round" });
    data.forEach(([label, v], i) => {
      if (e.kind === "line") mk("circle", { cx: X(i), cy: Y(v), r: 8, fill: HUE[0] });
      else mk("rect", { x: X(i) - col * .3, y: Math.min(Y(v), zero), width: col * .6, height: Math.abs(Y(v) - zero), rx: 4, fill: HUE[0] });
      text(X(i), h - size * .5, label); text(X(i), Math.min(Y(v), zero) - 8, String(v));
    });
  }
  return svg;
}
const picData = (v, img) => v && v.startsWith("img:") ? img[v.slice(4)] || "" : "";
function elNode(e, img) {
  let n;
  if (e.t === "text") {
    n = el("div", { className: "stext", textContent: e.text }); n.dataset.ph = ph(e.ph) || (en() ? "Text" : "ข้อความ");
    Object.assign(n.style, { fontSize: e.size + "px", color: e.color, fontWeight: e.bold ? "700" : "400", textAlign: e.align, fontStyle: e.italic ? "italic" : "", textDecoration: e.underline ? "underline" : "", lineHeight: e.lh || "" });
    /* ชื่อกลุ่มแบบอักษรมาตรฐานต้องไม่ใส่เครื่องหมายคำพูด ไม่อย่างนั้นเบราว์เซอร์มองเป็นชื่อฟอนต์ */
    if (e.font) n.style.fontFamily = /^(serif|cursive|monospace)$/.test(e.font) ? `${e.font},'TH Sarabun New',Sarabun,sans-serif` : `"${e.font}",'TH Sarabun New',Sarabun,sans-serif`;
  } else if (e.t === "img") { n = el("img", { src: picData(e.p, img), alt: e.alt || "", draggable: false }); if (e.fx && FILTERS[e.fx]) n.style.filter = FILTERS[e.fx][1] }
  else if (e.t === "table") n = tableNode(e);
  else if (e.t === "chart") n = chartNode(e);
  else if (e.t === "emoji") { n = el("div", { className: "semo", textContent: e.ch }); n.style.fontSize = Math.min(e.w, e.h) * .84 + "px" }
  else if (e.text !== undefined) {
    /* ปุ่มหรือป้าย: รูปทรงที่มีข้อความอยู่ข้างใน */
    const label = el("span", { textContent: e.text }); Object.assign(label.style, { fontSize: e.size + "px", color: e.color, fontWeight: e.bold ? "700" : "400" });
    n = el("div", { className: "sbtn" }, shapeNode(e), label);
  } else n = shapeNode(e);
  n.classList.add("sel-el"); n.dataset.el = e.id; if (e.link) n.dataset.link = e.link; if (e.op) n.style.opacity = e.op / 100; if (e.shadow) n.style.filter = (n.style.filter + " drop-shadow(8px 10px 10px rgba(15,23,42,.35))").trim(); place(n, e); return n;
}
function place(n, e) {
  Object.assign(n.style, { left: e.x + "px", top: e.y + "px", width: e.w + "px", height: e.t === "text" ? "auto" : e.h + "px", transform: (e.r ? `rotate(${e.r}deg)` : "") + (e.flip === "h" ? " scaleX(-1)" : e.flip === "v" ? " scaleY(-1)" : "") });
}
function pageNode(page, img, edit) {
  const box = el("div", { className: "spage" + (edit ? " edit" : "") }); box.setAttribute("data-noi18n", "");
  if (page.k === "a") {
    const t = XLesson.types[page.media], count = page.items.filter(i => (i.a || "").trim() || i.p).length;
    box.append(el("div", { className: "sact" }, el("i", { textContent: t.icon }), el("b", { textContent: en() ? "Activity" : t.name }), el("span", { textContent: count + (en() ? " items" : " ข้อ") })));
    return box;
  }
  const bg = page.bg || "#ffffff";
  if (bg.startsWith("g:")) box.style.background = GRADS[+bg.slice(2)] || GRADS[0];
  else if (bg.startsWith("img:")) { box.style.background = "#fff"; const src = picData(bg, img); if (src) box.style.background = `url(${src}) center/cover` }
  else box.style.background = bg;
  box.append(...page.els.map(e => elNode(e, img)));
  return box;
}
/* กรอบย่อขนาด: กว้าง w พิกเซล */
function fitted(node, w) {
  const k = w / W, box = el("div", { className: "sfit" }), clip = el("div", { className: "sclip" }, node);
  box.style.width = w + "px"; box.style.height = H * k + "px"; node.style.transform = `scale(${k})`;
  box.append(clip); return box;
}

/* ---------- สถานะหน้าที่เปิดอยู่ ---------- */
let D = null;
const lib = fid => (N.lib || []).find(x => x.fid === fid);
const page = () => D.deck.pages[D.at];
const selected = () => { const p = D && page(); return p && p.k === "d" && D.sel ? p.els.find(e => e.id === D.sel) : null };
let cleanup = [];
const drop = () => { cleanup.forEach(f => f()); cleanup = [] };
const on = (target, name, fn, opt) => { target.addEventListener(name, fn, opt); cleanup.push(() => target.removeEventListener(name, fn, opt)) };

function record() {
  const json = JSON.stringify(D.deck), used = new Set(json.match(/img:\w+/g));
  return { s: [], lesson: { img: Object.fromEntries(Object.entries(D.img).filter(([k]) => used.has("img:" + k))), deck: JSON.parse(json) }, rev: Date.now() };
}
function flush(d = D) {
  if (!d || !d.dirty) return;
  clearTimeout(d.timer); d.dirty = false;
  const x = lib(d.fid); if (!x) return;
  const keep = D; D = d; const rec = record(); D = keep;
  /* เนื้อหาเท่าที่บันทึกไว้แล้ว: ไม่เขียนซ้ำ */
  const sig = JSON.stringify(rec.lesson); if (sig === d.sig) return; d.sig = sig;
  const words = d.deck.pages.flatMap(p => p.k === "a" ? p.items.map(i => (i.a || "").trim()) : p.els.filter(e => e.t === "text").map(e => e.text.trim())).filter(Boolean);
  Object.assign(x, { rev: rec.rev, t: Date.now(), count: d.deck.pages.length, words: words.slice(0, 200).map(w => w.slice(0, 200)), items: [] });
  d.stamp = x.t; d.x = x; navKeep();
  XSave.run("lesson:" + d.fid, () => docPut(d.fid, rec)).then(ok => { if (ok) changed() });
}
/* หน้าที่ยังเป็นโครงเปล่าของแอป: ไม่มีข้อความ รูป หรือชิ้นงานที่ผู้ใช้เพิ่มเอง */
const stockKey = e => [e.t, e.shape || e.ch || "", Math.round(e.x), Math.round(e.y), Math.round(e.w)].join();
function blankPage(p) {
  if (p.k === "a") return itemsBlank(p.items);
  const stock = new Set([...newPage("cover").els, ...newPage("blank").els].map(stockKey));
  return p.els.every(e => e.t === "text" ? !e.text : e.t !== "img" && stock.has(stockKey(e)));
}
function save() { if (!D) return; draftMark(D.fid, D.deck.pages.every(blankPage)); D.dirty = true; clearTimeout(D.timer); const d = D; D.timer = setTimeout(() => flush(d), 500) }
addEventListener("pagehide", () => flush());
document.addEventListener("visibilitychange", () => { if (document.hidden) flush() });

/* ---------- ย้อนกลับ ---------- */
const snap = () => JSON.stringify(D.deck);
function push(state = snap()) { D.undo.push(state); if (D.undo.length > 60) D.undo.shift(); D.redo = [] }
function travel(from, to) {
  endEdit();
  if (!from.length) return;
  to.push(snap());
  const acts = new Map(D.deck.pages.filter(p => p.k === "a").map(p => [p.id, p]));
  D.deck = JSON.parse(from.pop());
  /* เนื้อหากิจกรรมแก้ในตัวสร้างของมันเอง ย้อนกลับเฉพาะงานออกแบบและลำดับหน้า */
  D.deck.pages = D.deck.pages.map(p => p.k === "a" && acts.get(p.id) || p);
  D.at = clamp(D.at, 0, Math.max(0, D.deck.pages.length - 1)); D.sel = null; save(); render();
}
function change(fn) { endEdit(); push(); fn(); save(); render() }

/* ---------- เปิดปิด ---------- */
async function open(x, host) {
  close();
  const me = D = { fid: x.fid, x, host, deck: { pages: [] }, img: {}, at: 0, mode: "edit", tab: "home", sel: null, undo: [], redo: [], dirty: false, stamp: x.t, ink: {}, writing: false, fold: innerWidth <= 700 };
  host.replaceChildren();
  let rec;
  try { rec = await docGet(x.fid) } catch (e) { console.warn(e); if (D === me) missing("อ่านข้อมูลสื่อไม่ได้ ลองเปิดใหม่อีกครั้ง"); return }
  if (D !== me) return;
  const lesson = rec?.pages?.[0]?.lesson;
  me.img = { ...lesson?.img };
  if (lesson?.deck) { me.deck = fix(lesson.deck); me.sig = JSON.stringify(record().lesson) }
  /* รายการมาถึงก่อนเนื้อหา (ซิงก์ยังไม่ครบ): ไม่สร้างหน้าว่างทับของจริง */
  else if (x.count > 1 || x.t > (x.c || x.t) + 1000) return missing(window.XCloud?.why("doc:" + x.fid) || "กำลังรอเนื้อหาจากคลาวด์ ซิงก์แล้วเปิดใหม่อีกครั้ง");
  else if (x.media === "slides") { me.deck.pages.push(newPage("cover")); me.dirty = me.fresh = true; flush() }
  /* เปิดแบบเดียวกับเอกสาร: อยู่ในหน้าทำงานทันที แก้ได้เลย */
  if (me.mode !== "show") me.mode = "edit";
  bind(); render();
}
function missing(message) {
  const me = D;
  me.host.replaceChildren(el("div", { className: "lbody" }, el("p", { className: "lnote", textContent: message }), el("div", { className: "lacts" }, btn("ลองอีกครั้ง", () => { const x = lib(me.fid); if (x) open(x, me.host) }, "primary"))));
}
function close() {
  if (!D) return;
  clearTimeout(D.auto); clearInterval(D.tick); if (D.speaking) speechSynthesis.cancel();
  document.body.classList.remove("xshow"); xBoard.off(); endEdit(); flush(); drop(); XLesson.unembed(); wdropClose(); D = null; mainRestore(); document.body.classList.remove("xnopage");
  $("#tLeft").classList.toggle("on", !$("#tools").hidden);
}
function reload(force) {
  if (!D) return;
  const x = lib(D.fid); if (!x) return;
  if (D.editing || D.dragging || D.host.contains(document.activeElement) && document.activeElement.matches("input,textarea")) return;
  if (force || x !== D.x && x.t !== D.stamp || x.t > D.stamp) { const { at, mode, ink, writing, fold } = D; D.dirty = false; open(x, D.host).then(() => { if (D && D.fid === x.fid && D.deck.pages.length) { D.at = clamp(at, 0, D.deck.pages.length - 1); D.mode = mode; D.ink = ink; D.writing = writing; D.fold = fold; render() } }) }
}

/* ---------- หน้าจอหลัก ---------- */
const btn = (label, onclick, className = "") => el("button", { type: "button", textContent: label, onclick, className });
/* แถบเมนูแบบเดียวกับรูปภาพ: แถวแท็บ (ชื่อชิ้นงานอยู่ด้วย) และแถวปุ่มแบ่งกลุ่ม ใช้ทั้งสไลด์และกิจกรรมเดี่ยว */
function ribbon({ tabs, name, side = [], groups }) {
  const head = el("div", { className: "xrtabs" }, ...tabs, name, ...side);
  const bar = el("div", { id: "xdeck", className: "xstool", role: "toolbar" }, head, ...(groups ? [el("div", { className: "xrpane" }, ...groups)] : []));
  bar.setAttribute("aria-label", "เครื่องมือสื่อนำเสนอ");
  return bar;
}
const tab = (label, on, go) => { const b = btn(label, go, "xrtab" + (on ? " on" : "")); b.setAttribute("aria-pressed", !!on); return b };
const act = (icon, text, label, run, data) => { const b = xsButton(icon, text, label, run); Object.assign(b.dataset, data); return b };
/* คลังสื่อนำเสนอ: ดาว เปลี่ยนชื่อ โฟลเดอร์ ลบ เลือกหลายชิ้น */
const shelf = () => { $("#mlib").onclick(); $('#lnav [data-view="present"]').click() };
/* ชิ้นก่อนหน้า/ถัดไปในคลังหมวดสื่อนำเสนอ เปิดแทนที่ในแท็บเดิม */
function besideItem(fid, by) {
  /* เลื่อนเฉพาะกิจกรรมเดี่ยวด้วยกัน จะได้เลื่อนกลับได้ */
  const list = libSort((N.lib || []).filter(x => x.kind === "cards" && !DECKS[x.media] && (!isDraft(x) || x.fid === fid))), i = list.findIndex(x => x.fid === fid), y = list[(i + by + list.length) % list.length];
  if (!y || y.fid === fid) return toast("ในคลังมีสื่อนี้ชิ้นเดียว");
  const other = tabs.findIndex((t, n) => { const e = n === at ? trail[ti] : t.trail[t.ti]; return e && e.doc === y.fid });
  if (other >= 0) return switchTab(other);
  Object.assign(trail[ti], { doc: y.fid, name: y.name }); drawTabs();
}
function title() {
  const x = D.x, name = el("button", { type: "button", className: "lname", textContent: x.name, title: "แตะเพื่อแก้ชื่อ" }); name.setAttribute("data-noi18n", "");
  name.onclick = () => inlineName(name, v => { const y = lib(D.fid); if (!y) return; y.name = v; y.t = D.stamp = Date.now(); D.x = y; navKeep(); for (const list of [trail, ...tabs.filter((q, i) => i !== at).map(q => q.trail)]) for (const e of list || []) if (e.doc === y.fid) e.name = v; drawTabs(); libRender() }, x.name);
  return name;
}
function go(mode) {
  endEdit(); closePanel();
  if (mode === "show") { if (!D.deck.pages.length) return walert("ยังไม่มีหน้าให้นำเสนอ"); D.from = D.mode === "show" ? D.from : D.mode; D.started = Date.now() }
  if (mode === "edit") D.editId = page()?.id;
  D.mode = mode; D.sel = null; D.try = false; render();
}
const dupPage = () => change(() => { const list = D.deck.pages, copy = JSON.parse(JSON.stringify(list[D.at])); copy.id = uid(); list.splice(D.at + 1, 0, copy); D.at++ });
const delPage = () => change(() => { const list = D.deck.pages; list.splice(D.at, 1); if (!list.length && D.x.media === "slides") list.push(newPage("blank")); D.at = clamp(D.at, 0, Math.max(0, list.length - 1)) });
function deckBar() {
  /* ไม่มีปุ่ม ▶ ลอยข้างแถบแท็บ เริ่มนำเสนอจากแท็บ “นำเสนอ” */
  return ribbon({ tabs: [], name: title(), side: [], groups: [] });
}
/* แถบภาพย่อด้านซ้าย เปิดปิดจาก มุมมอง ▸ ภาพย่อ */
function side() {
  D.strip = el("div", { className: "sstrip" });
  return el("aside", { className: "sside" }, el("div", { className: "shd" }, el("span", { textContent: `${D.deck.pages.length} หน้า` })), D.strip);
}
function render() {
  if (!D) return;
  clearTimeout(D.auto); clearInterval(D.tick);
  XLesson.unembed(); D.fit = D.stage = D.bar = D.strip = D.page = null; D.resize?.disconnect();
  document.body.classList.remove("xshow");
  $("#tLeft").classList.toggle("on", !$("#tools").hidden);
  mainState();
  if (D.mode === "show") return show();
  /* หน้าเลือกแบบยังไม่มีอะไรให้ใช้เครื่องมือ */
  document.body.classList.toggle("xnopage", !page());
  D.host.classList.toggle("lfull", !!D.full);
  let p = page();
  /* หน้าดูใช้เฉพาะตอนเขียนทับหรือมีลายเส้นให้เห็น */
  if (D.mode !== "show") D.mode = D.writing || p && inked(p) && D.editId !== p.id ? "view" : "edit";
  const edit = D.mode === "edit";
  D.stage = el("div", { className: "sstage" });
  const top = deckBar(); D.bar = top.querySelector(".xrpane");
  const body = el("div", { className: "sbody" });
  if (D.fold) { D.strip = null; body.append(D.stage) } else body.append(side(), D.stage);
  /* บานแม่แบบที่เปิดอยู่ ย้ายตามมาพร้อมตำแหน่งที่เลื่อนไว้ */
  const pane = edit && D.paneEl, scroll = pane ? pane.lastChild.scrollTop : 0;
  if (pane) { body.classList.add("docked"); body.append(pane) } else D.pane = D.paneEl = null;
  /* หน้าดู: มีลายเส้นหรือเปิดดินสออยู่ จึงวางกระดานทับ */
  if (edit || !p || !(D.writing || inked(p))) xBoard.off();
  D.host.replaceChildren(top, body);
  if (pane) pane.lastChild.scrollTop = scroll;
  toolbar(); strip();
  if (!p) return chooser();
  if (!edit) return viewPage(p);
  if (p.k === "a") {
    D.stage.className = "sactbox";
    XLesson.embed(D.stage, p, D.img, D.try && XLesson.playable(p, D.img) ? "play" : "edit", () => { D.undo = D.undo.slice(-60); save(); thumb(D.at) });
    return;
  }
  D.stage.classList.toggle("zoomed", D.zoom > 1);
  D.resize = new ResizeObserver(() => fitStage()); D.resize.observe(D.stage);
  swipePages(D.stage);
  fitStage();
}
/* ปัดบนพื้นที่ว่างของหน้าทำงาน เปลี่ยนหน้าได้เหมือนเลื่อนเอกสาร */
function swipePages(stage) {
  let from = null;
  stage.onpointerdown = e => { from = e.pointerType === "touch" && !D.sel && !(D.zoom > 1) && !e.target.closest("[data-el],.sbox,button") ? [e.clientX, e.clientY] : null };
  stage.onpointerup = e => { if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; from = null; if (D.sel || D.editing) return; if (swiped(dx, dy)) step(dx < 0 ? 1 : -1); else if (swiped(dy, dx)) step(dy < 0 ? 1 : -1) };
}
function fitStage() {
  if (!D || !D.stage || D.mode !== "edit" || page()?.k !== "d") return;
  const w = D.stage.clientWidth - 24, h = D.stage.clientHeight - 24;
  if (w <= 0 || h <= 0) return;
  const width = Math.floor(Math.min(w, h * W / H) * (D.zoom || 1));
  if (D.fit && Math.abs(D.fit.clientWidth - width) < 2) return;
  if (D.editing) { const k = width / W; D.k = k; D.fit.style.width = width + "px"; D.fit.style.height = H * k + "px"; D.page.style.transform = `scale(${k})`; return overlay() }
  paint(width);
}
function paint(width) {
  if (!D || !D.stage || page()?.k !== "d") return;
  width = width || D.fit?.clientWidth; if (!width) return;
  D.k = width / W; D.page = pageNode(page(), D.img, true); D.fit = fitted(D.page, width);
  D.over = el("div", { className: "sover" }); D.fit.append(D.over);
  if (D.grid) { const lines = el("div", { className: "sgridline" }); lines.style.backgroundSize = `${40 * D.k}px ${40 * D.k}px`; D.fit.insertBefore(lines, D.over) }
  D.fit.onpointerdown = down; D.fit.ondblclick = e => { const n = e.target.closest("[data-el]"); const q = n && page().els.find(v => v.id === n.dataset.el); if (q?.t === "text") startEdit(q); else if (q?.t === "shape" && !q.lock) labelDialog(q) };
  const panel = D.stage.querySelector(".spanel");
  D.stage.replaceChildren(D.fit, ...(panel ? [panel] : []));
  measure(); overlay();
}
/* ความสูงของข้อความขึ้นกับจำนวนบรรทัด */
function measure() {
  for (const e of page().els) if (e.t === "text") { const n = D.page.querySelector(`[data-el="${e.id}"]`); if (n && n.offsetHeight) e.h = n.offsetHeight }
}
function overlay(guides = []) {
  if (!D.over) return;
  const e = selected(), k = D.k, out = guides.map(g => { const n = el("div", { className: "sguide" }); Object.assign(n.style, g.x !== undefined ? { left: g.x * k + "px", top: 0, width: "1px", height: "100%" } : { top: g.y * k + "px", left: 0, height: "1px", width: "100%" }); return n });
  if (e) {
    const box = el("div", { className: "sbox" + (e.lock ? " locked" : "") });
    Object.assign(box.style, { left: e.x * k + "px", top: e.y * k + "px", width: e.w * k + "px", height: e.h * k + "px", transform: e.r ? `rotate(${e.r}deg)` : "" });
    if (!D.editing && !e.lock) for (const h of e.t === "text" ? ["nw", "ne", "sw", "se", "w", "e", "rot"] : ["nw", "ne", "sw", "se", ...(["shape", "table", "chart"].includes(e.t) ? ["w", "e"] : []), "rot"]) {
      const i = el("i", { textContent: "" }); i.dataset.h = h;
      if (h !== "rot") Object.assign(i.style, { left: h.includes("w") ? "0" : h.includes("e") ? "100%" : "50%", top: h.includes("n") ? "0" : h.includes("s") ? "100%" : "50%" });
      box.append(i);
    }
    out.push(box);
  }
  D.over.replaceChildren(...out);
}
function select(id) {
  if (D.sel === id) return;
  endEdit(); D.sel = id; toolbar(); overlay();
  /* บานข้างเวทีไม่ปิดเองบนจอกว้าง สไลด์จะได้ไม่ขยับหนีระหว่างแตะสองครั้ง */
  if (matchMedia("(max-width:699px)").matches) closePanel(); else D.host.querySelector(".spanel:not(.sdock)")?.remove();
}

/* ---------- ลาก ย่อขยาย หมุน ---------- */
const rot = (x, y, deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c] };
function down(ev) {
  if (ev.button > 0) return;
  if (D.editing && ev.target.closest(".stext") === D.editing.node) return;
  const handle = ev.target.closest(".sbox i")?.dataset.h;
  const node = ev.target.closest("[data-el]"), hit = node && page().els.find(v => v.id === node.dataset.el);
  if (!handle && !hit) { endEdit(); select(null); return }
  ev.preventDefault(); endEdit();
  const again = !handle && D.sel === hit.id;
  if (!handle) select(hit.id);
  if (!handle && D.paint) paintStyle(hit);
  const e = selected(); if (!e) return;
  /* ล็อกไว้: เลือกได้ แต่ไม่เลื่อนหรือย่อขยาย */
  if (e.lock) return;
  const box = D.fit.getBoundingClientRect(), at = p => [(p.clientX - box.left) / D.k, (p.clientY - box.top) / D.k];
  const from = at(ev), start = { ...e }, before = snap(), cx = start.x + start.w / 2, cy = start.y + start.h / 2;
  let moved = false;
  D.dragging = true;
  const target = D.fit;
  try { target.setPointerCapture(ev.pointerId) } catch (err) {}
  const move = p => {
    if (p.pointerId !== ev.pointerId) return;
    const now = at(p), dx = now[0] - from[0], dy = now[1] - from[1];
    if (!moved && Math.hypot(dx, dy) * D.k < 5) return;
    moved = true;
    const guides = [];
    if (!handle) {
      let x = start.x + dx, y = start.y + dy;
      for (const [v, g] of [[x + e.w / 2, W / 2], [x, 0], [x + e.w, W]]) if (Math.abs(v - g) < 10) { x += g - v; guides.push({ x: Math.min(g, W - 1) }); break }
      for (const [v, g] of [[y + e.h / 2, H / 2], [y, 0], [y + e.h, H]]) if (Math.abs(v - g) < 10) { y += g - v; guides.push({ y: Math.min(g, H - 1) }); break }
      if (D.grid) { if (!guides.some(g => g.x !== undefined)) x = Math.round(x / 40) * 40; if (!guides.some(g => g.y !== undefined)) y = Math.round(y / 40) * 40 }
      e.x = Math.round(clamp(x, 20 - e.w, W - 20)); e.y = Math.round(clamp(y, 20 - e.h, H - 20));
    } else if (handle === "rot") {
      let deg = Math.atan2(now[1] - cy, now[0] - cx) * 180 / Math.PI + 90;
      if (deg > 180) deg -= 360;
      const step = Math.round(deg / 45) * 45; if (Math.abs(deg - step) < 5) deg = step;
      e.r = Math.round(deg);
    } else {
      const sx = handle.includes("w") ? -1 : 1, sy = handle.includes("n") ? -1 : handle.includes("s") ? 1 : 0, r = start.r || 0;
      const off = rot(-sx * start.w / 2, -sy * start.h / 2, r), q = [cx + off[0], cy + off[1]], v = rot(now[0] - q[0], now[1] - q[1], -r);
      let w = Math.max(30, v[0] * sx), h = sy ? Math.max(e.shape === "line" ? 10 : 30, v[1] * sy) : start.h;
      if (sy && !["shape", "table", "chart"].includes(e.t)) { const k = Math.max(.08, (w * start.w + h * start.h) / (start.w * start.w + start.h * start.h)); w = start.w * k; h = start.h * k; if (e.t === "text") e.size = Math.round(clamp(start.size * k, 8, 500)) }
      e.w = Math.round(w); if (e.t !== "text") e.h = Math.round(h);
      const n = D.page.querySelector(`[data-el="${e.id}"]`);
      if (e.t === "text") { n.style.width = e.w + "px"; n.style.fontSize = e.size + "px"; e.h = n.offsetHeight }
      const c = rot(sx * e.w / 2, sy ? sy * e.h / 2 : 0, r), mid = sy ? [q[0] + c[0], q[1] + c[1]] : [cx + rot((e.w - start.w) / 2 * sx, 0, r)[0], cy + rot((e.w - start.w) / 2 * sx, 0, r)[1]];
      e.x = Math.round(mid[0] - e.w / 2); e.y = Math.round(mid[1] - e.h / 2);
    }
    const old = D.page.querySelector(`[data-el="${e.id}"]`);
    if (["shape", "emoji", "chart", "table"].includes(e.t)) old.replaceWith(elNode(e, D.img)); else { place(old, e); if (e.t === "text") old.style.fontSize = e.size + "px" }
    overlay(guides);
  };
  const up = p => {
    if (p.pointerId !== ev.pointerId) return;
    target.removeEventListener("pointermove", move); target.removeEventListener("pointerup", up); target.removeEventListener("pointercancel", up);
    if (!D) return;
    D.dragging = false;
    if (moved) { push(before); save(); overlay(); thumb(D.at) }
    else if (again && e.t === "text") startEdit(e);
    else if (again && e.t === "shape" && e.text !== undefined) labelDialog(e);
    else if (again && e.t === "table") tableDialog(e);
    else if (again && e.t === "chart") chartDialog(e);
  };
  target.addEventListener("pointermove", move); target.addEventListener("pointerup", up); target.addEventListener("pointercancel", up);
}
function startEdit(e) {
  if (D.editing?.e === e) return;
  endEdit(); if (D.sel !== e.id) { D.sel = e.id; toolbar() }
  const node = D.page.querySelector(`[data-el="${e.id}"]`);
  D.editing = { e, node, before: snap(), was: e.text };
  node.contentEditable = "plaintext-only"; if (node.contentEditable !== "plaintext-only") node.contentEditable = "true";
  node.oninput = () => { if (e.ph === "tp") delete e.ph; e.text = node.innerText.replace(/\n$/, "").slice(0, 4000); if (!e.text) node.textContent = ""; e.h = node.offsetHeight; overlay(); save() };
  node.onkeydown = k => { k.stopPropagation(); if (k.key === "Escape") { k.preventDefault(); endEdit() } };
  node.onblur = () => setTimeout(() => { if (D?.editing?.node === node && document.activeElement !== node) endEdit() }, 150);
  overlay(); node.focus();
  /* ข้อความตัวอย่างจากแม่แบบ: เลือกทั้งหมดไว้ พิมพ์ทับได้เลย */
  const range = document.createRange(); range.selectNodeContents(node); if (e.ph !== "tp") range.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(range);
  toolbar();
}
function endEdit() {
  const ed = D?.editing; if (!ed) return;
  D.editing = null;
  ed.node.contentEditable = "false"; ed.node.onblur = ed.node.oninput = null; ed.node.blur();
  if (ed.e.text !== ed.was) { push(ed.before); save(); thumb(D.at) }
  overlay(); toolbar();
}

/* ---------- แถบเครื่องมือ: แท็บและกลุ่มคำสั่งแบบเดียวกับหน้าเอกสาร ---------- */
/* แถบเดียว จัดแท็บแบบโปรแกรมนำเสนอมาตรฐาน: คำสั่งหนึ่งอยู่ที่เดียว */
const TABS = [["file", "ไฟล์"], ["home", "หน้าหลัก"], ["tpl", "แม่แบบ"], ["insert", "แทรก"], ["draw", "วาด"], ["design", "ออกแบบ"], ["trans", "เปลี่ยนหน้า"], ["anim", "เคลื่อนไหว"], ["show", "นำเสนอ"], ["review", "ตรวจทาน"], ["view", "มุมมอง"]];
/* ทางเข้าคลังแม่แบบ ใช้ร่วมกับหน้ากิจกรรมเดี่ยว */
const TPL_MENU = [["game", "game", "เกม", "เกมและกิจกรรมสำเร็จรูป"], ["web", "web", "เว็บไซต์", "เว็บไซต์และบล็อกหน้าเว็บ"], ["pages", "template", "หน้าเดี่ยว", "แม่แบบหน้าเดี่ยว"], ["sets", "copy", "ชุดสไลด์", "ชุดสไลด์หลายหน้า"]];
const INSERT_MENU = [["words", "text", "ข้อความ", "text"], ["photo", "image", "รูปภาพ", "img"], ["shape", "shape", "รูปทรง", "shape"], ["buttons", "elements", "ปุ่มกด", "parts"]];
function toolbar() {
  const bar = D.bar; if (!bar) return;
  const p = page(), e = selected(), ctx = p?.k === "a" ? ["act", "กิจกรรม"] : e ? ["format", "รูปแบบ"] : null;
  /* เลือกชิ้นหรือเปิดหน้ากิจกรรม จึงมีแท็บเฉพาะของมันและเปิดให้เอง (อยู่แท็บเคลื่อนไหวก็อยู่ต่อ) */
  const key = ctx ? e ? e.id : p.id : "";
  if (key !== D.ctx) { D.ctx = key; if (ctx) { if (!(D.writing || e && D.tab === "anim")) D.tab = ctx[0] } else if (D.tab === "format" || D.tab === "act") D.tab = "home" }
  const head = bar.previousElementSibling, scrolled = head.scrollLeft, panes = bar.scrollLeft, was = bar.dataset.pane;
  head.querySelectorAll("[data-tab]").forEach(b => b.remove());
  head.prepend(...(ctx ? [...TABS, ctx] : TABS).map(([id, label]) => { const b = tab(label, D.tab === id, () => { closePanel(); D.tab = id; toolbar(); if (id === "tpl") openTool("game") }); b.dataset.tab = id; return b }));
  head.scrollLeft = scrolled;
  requestAnimationFrame(() => {
    const now = head.querySelector(".xrtab.on"), end = head.querySelector(".xrplay");
    if (!now || !head.isConnected) return;
    const a = now.getBoundingClientRect(), box = head.getBoundingClientRect(), over = a.right - (end ? end.getBoundingClientRect().left : box.right);
    if (over > 0) head.scrollLeft += over + 4; else if (a.left < box.left) head.scrollLeft -= box.left - a.left + 4;
  });
  const b = (icon, text, s, run, label = text) => act(icon, text, label, run, { s });
  /* กำลังเขียนทับอยู่: คำสั่งแก้หน้าพากลับมาหน้าทำงานก่อน */
  const editing = () => { D.editId = page()?.id; if (D.mode !== "edit") { D.writing = false; D.mode = "edit"; render() } };
  const on = (node, yes) => { node.setAttribute("aria-pressed", !!yes); node.classList.toggle("on", !!yes); return node };
  const off = (node, yes) => { node.disabled = !!yes; return node };
  const page_ = (icon, text, s, run, label) => off(b(icon, text, s, () => { editing(); run() }, label), !p || p.k !== "d");
  const any = (icon, text, s, run, label) => b(icon, text, s, () => { editing(); run() }, label);
  const groups = [];
  if (D.tab === "home") {
    const prev = off(act("prev", "ก่อนหน้า", "หน้าก่อน", () => step(-1), { nav: "prev" }), D.at <= 0), next = off(act("next", "ถัดไป", "หน้าถัดไป", () => step(1), { nav: "next" }), D.at >= D.deck.pages.length - 1);
    const add = b("plus", "เพิ่มหน้า", "addpage", () => { editing(); addMenu(D.host.querySelector("#xdeck [data-s=addpage]")) });
    groups.push(
      xsGroup("ประวัติ", off(b("undo", "เลิกทำ", "undo", () => { editing(); travel(D.undo, D.redo) }), !D.undo.length), off(b("redo", "ทำซ้ำ", "redo", () => { editing(); travel(D.redo, D.undo) }), !D.redo.length)),
      xsGroup("หน้า", add, off(b("copy", "ทำสำเนา", "pagedup", () => { editing(); dupPage() }, "ทำสำเนาหน้านี้"), !p), off(b("trash", "ลบหน้า", "pagedel", () => { editing(); delPage() }, "ลบหน้านี้"), !p)),
      xsGroup("คลิปบอร์ด", off(page_("download", "วาง", "paste", pasteClip), !CLIP || p?.k !== "d"), off(b("cut", "ตัด", "cut", () => { copyClip(); remove() }), !e), off(b("layers", "คัดลอก", "copy", () => { copyClip(); toolbar() }), !e),
        off(on(b("style", "คัดลอกรูปแบบ", "painter", () => { D.paint = D.paint ? null : { ...e }; toolbar(); if (D.paint) toast("แตะชิ้นที่ต้องการให้มีรูปแบบเดียวกัน") }), !!D.paint), !e && !D.paint)),
      xsGroup("แก้ไข", any("search", "ค้นหา", "find", findDialog, "ค้นหาและแทนที่"), page_("level", "ชิ้นในหน้า", "selpane", selectPane, "รายการชิ้นในหน้า")),
      xsGroup("เลื่อนดู", prev, next));
  } else if (D.tab === "tpl") {
    groups.push(xsGroup("สำเร็จรูป", ...TPL_MENU.map(([id, icon, text, label]) => on(any(icon, text, id === "game" ? "activity" : id === "web" ? "web" : id === "pages" ? "tpl" : "sets", () => { if (D.pane === id) { closePanel(); toolbar() } else openTool(id) }, label), D.pane === id))));
  } else if (D.tab === "insert") {
    const add_ = ([id, icon, text, s]) => any(icon, text, s, () => openTool(id), id === "buttons" ? "ปุ่มกดและลิงก์ระหว่างหน้า" : text);
    groups.push(xsGroup("ข้อความ", add_(INSERT_MENU[0]), page_("sliders", "ท้ายกระดาษ", "footer", footerDialog, "ท้ายกระดาษ เลขหน้า และวันที่"), page_("keep", "สัญลักษณ์", "symbol", symbolPanel)),
      xsGroup("ภาพและรูปทรง", add_(INSERT_MENU[1]), page_("sticker", "อิโมจิ", "emoji", () => xEmoji(addEmoji)), page_("store", "ร้านค้า", "shop", () => XStore.menu()), add_(INSERT_MENU[2]), add_(INSERT_MENU[3])),
      xsGroup("ข้อมูล", any("split", "ตาราง", "table", () => tableDialog()), any("level", "แผนภูมิ", "chart", () => chartDialog())));
  } else if (D.tab === "draw") {
    const pen = (icon, text, s, name) => on(b(icon, text, s, () => draw(name)), D.writing && tool === name);
    groups.push(xsGroup("เขียนทับสไลด์", pen("edit", "ปากกา", "pen", "pen"), pen("style", "ไฮไลต์", "hi", "hi"), pen("remove", "ยางลบ", "erase", "erase"), pen("follow", "ชี้", "laser", "laser")),
      xsGroup("ขณะสอน", on(act("view", "เขียนทับ", "เปิดหรือปิดการเขียนทับสไลด์", () => $("#tLeft").click(), { act: "write" }), D.writing)));
  } else if (D.tab === "design") {
    groups.push(xsGroup("ทั้งชิ้น", any("filter", "สีธีม", "theme", themePanel, "เปลี่ยนสีทั้งชิ้น"), any("style", "ฟอนต์", "deckfont", deckFontPanel, "แบบอักษรทั้งชิ้น")),
      xsGroup("หน้านี้", page_("bg", "พื้นหลัง", "bg", bgPanel)));
  } else if (D.tab === "trans") {
    const now = p?.k === "d" ? p.tr || "fade" : "";
    const ICON = { fade: "fade", slide: "next", zoom: "bigger", up: "up", flip: "flip", wipe: "silence", none: "mute" };
    groups.push(xsGroup("ดูผล", page_("play", "ตัวอย่าง", "transplay", previewTrans, "ดูตัวอย่างการเปลี่ยนหน้า")),
      xsGroup("แบบการเปลี่ยนหน้า", ...Object.entries(TRANS).map(([v, label]) => { const n = on(page_(ICON[v], label, "tr-" + v, () => { change(() => { page().tr = v }); previewTrans() }), now === v); return n })),
      xsGroup("กำหนด", page_("speed", "จังหวะ", "timing", timingDialog, "ความเร็วและการเลื่อนอัตโนมัติ"), page_("batch", "ทุกหน้า", "transall", () => { change(() => { const q = page(); for (const o of D.deck.pages) if (o.k === "d") Object.assign(o, { tr: q.tr || "fade", dur: q.dur, after: q.after }) }); toast("ใช้กับทุกหน้าแล้ว") }, "ใช้การเปลี่ยนหน้านี้กับทุกหน้า")));
  } else if (D.tab === "anim") {
    const ICON = { "": "mute", fade: "fade", up: "up", zoom: "bigger", left: "next", right: "prev", down: "down", spin: "rotate", pop: "beat" };
    groups.push(xsGroup("ดูผล", off(page_("play", "ตัวอย่าง", "animplay", previewAnims, "ดูตัวอย่างการเคลื่อนไหว"), !p || !animated(p).length)),
      xsGroup(e ? "การปรากฏของชิ้นที่เลือก" : "เลือกชิ้นบนหน้าก่อน", ...[["", "ไม่เคลื่อนไหว"], ...Object.entries(ANIMS)].map(([v, label]) => off(on(b(ICON[v], label, "an-" + (v || "none"), () => { edit(q => { if (v) q.anim = v; else delete q.anim }); previewAnims(D.sel) }), !!e && (e.anim || "") === v), !e))));
  } else if (D.tab === "show") {
    groups.push(xsGroup("เริ่มนำเสนอ", off(b("view", "จากหน้านี้", "showcur", () => go("show")), !p), off(b("play", "ตั้งแต่ต้น", "showfirst", () => { D.at = Math.max(0, D.deck.pages.findIndex(q => !q.hide)); go("show") }), !p)),
      xsGroup("ตั้งค่า", off(on(b("mask", "ซ่อนหน้า", "hide", () => { editing(); change(() => { const q = page(); if (q.hide) delete q.hide; else q.hide = true }) }, "ซ่อนหน้านี้ตอนนำเสนอ"), p?.hide), !p),
        on(b("loop", "วนซ้ำ", "loop", () => { editing(); change(() => { if (D.deck.loop) delete D.deck.loop; else D.deck.loop = true }) }, "วนกลับหน้าแรกเมื่อจบ"), D.deck.loop),
        on(b("speed", "จับเวลา", "timer", () => { D.timerOn = !D.timerOn; toolbar() }, "แสดงเวลาขณะนำเสนอ"), D.timerOn)),
      xsGroup("ผู้บรรยาย", off(on(b("caption", "โน้ต", "note", notePanel, "โน้ตผู้บรรยายของหน้านี้"), !!p?.note), !p)));
  } else if (D.tab === "review") {
    groups.push(xsGroup("ตรวจสอบ", b("check", "ความพร้อม", "audit", auditPanel, "ตรวจความพร้อมก่อนนำเสนอ"), b("lines", "นับคำ", "stats", statsPanel, "สถิติของชิ้นงาน")),
      xsGroup("เสียง", off(on(b("voice", D.speaking ? "หยุดอ่าน" : "อ่านให้ฟัง", "speak", speakPage, "อ่านข้อความในหน้านี้ออกเสียง"), D.speaking), !p)));
  } else if (D.tab === "view") {
    groups.push(xsGroup("ภาพรวม", any("elements", "เรียงหน้า", "sorter", sorterPanel), any("lines", "โครงร่าง", "outline", outlinePanel)),
      xsGroup("แสดง", on(b("layers", "ภาพย่อ", "pane", () => { D.fold = !D.fold; render() }, "แถบภาพย่อ"), !D.fold), on(any("split", "เส้นตาราง", "grid", () => { D.grid = !D.grid; paint(); toolbar() }, "เส้นตารางและดูดเข้าช่อง"), D.grid)),
      xsGroup("ขนาด", off(any("smaller", "ย่อ", "zoomout", () => setZoom(-1), "ย่อหน้าทำงาน"), (D.zoom || 1) <= 1), off(page_("bigger", "ขยาย", "zoomin", () => setZoom(1), "ขยายหน้าทำงาน"), (D.zoom || 1) >= 3), off(any("full", "พอดี", "zoomfit", () => setZoom(0), "พอดีหน้าจอ"), (D.zoom || 1) === 1),
        on(b("open", "เต็มจอ", "full", () => { D.full = !D.full; D.host.classList.toggle("lfull", D.full); toolbar() }), D.full)));
  } else if (D.tab === "file") {
    groups.push(xsGroup("ชิ้นงาน", act("plus", "สร้างใหม่", "สร้างสื่อชิ้นต่อไป", () => XLesson.create(), { act: "more" }), act("open", "คลัง", "คลังสื่อนำเสนอ", shelf, { act: "shelf" }),
        act("edit", "เปลี่ยนชื่อ", "เปลี่ยนชื่อชิ้นงาน", () => D.host.querySelector("#xdeck .lname")?.click(), { act: "rename" }), act("copy", "ทำสำเนา", "ทำสำเนาทั้งชิ้นงาน", copyDeck, { act: "copydeck" })),
      xsGroup("ส่งออก", act("print", "พิมพ์", "พิมพ์ / PDF", printDeck, { act: "print" }), act("web", "หน้าเว็บ", "ส่งออกเป็นหน้าเว็บ (HTML)", exportWeb, { act: "html" })));
  } else if (D.tab === "act" && p?.k === "a") {
    const mode = (v, icon, label) => on(b(icon, label, v ? "try" : "fill", () => { D.try = v; editing(); render() }), !!D.try === v);
    groups.push(xsGroup(XLesson.types[p.media].name, mode(false, "edit", "แก้ไข"), mode(true, "play", "ลองเล่น")), xsGroup("เกม", b("replace", "เปลี่ยนแบบ", "gswap", () => { editing(); swapPanel() }, "เปลี่ยนแบบเกม")));
  } else if (D.tab === "format" && e) {
    const color = (text, s, value, run, label = text) => { const node = b(s === "color" ? "style" : s === "stroke" ? "shape" : "bg", text, s, run, label); node.classList.add("xcolor"); node.style.setProperty("--c", value === "none" ? "transparent" : value); return node };
    groups.push(xsGroup("ที่เลือก", b("check", "เสร็จ", "done", () => { endEdit(); select(null) })));
    if (e.t === "text") {
      const size = d => edit(q => q.size = Math.round(clamp(q.size * d, 8, 500)));
      const ALIGN = { left: ["aleft", "ชิดซ้าย"], center: ["acenter", "กึ่งกลาง"], right: ["aright", "ชิดขวา"] };
      groups.push(xsGroup("ข้อความ", b("edit", "แก้คำ", "edit", () => startEdit(e), "แก้ข้อความ"), color("สี", "color", e.color, () => colorPanel("สีตัวหนังสือ", e.color, v => edit(q => q.color = v)), "สีตัวหนังสือ")),
        xsGroup("แบบอักษร", b("smaller", "เล็กลง", "smaller", () => size(1 / 1.15), "ตัวเล็กลง"), b("bigger", "ใหญ่ขึ้น", "bigger", () => size(1.15), "ตัวใหญ่ขึ้น"),
          on(b("bold", "หนา", "bold", () => edit(q => q.bold = !q.bold), "ตัวหนา"), e.bold),
          on(b("italic", "เอียง", "italic", () => edit(q => q.italic = !q.italic), "ตัวเอียง"), e.italic),
          on(b("underline", "ขีดเส้นใต้", "underline", () => edit(q => q.underline = !q.underline)), e.underline),
          b(ALIGN[e.align][0], "จัดแนว", "align", () => edit(q => q.align = { left: "center", center: "right", right: "left" }[q.align]), ALIGN[e.align][1]),
          b("lines", "ระยะบรรทัด", "lh", () => edit(q => q.lh = q.lh === 1.7 ? 1.1 : q.lh === 1.1 ? undefined : 1.7)), b("style", "ฟอนต์", "font", fontPanel, "แบบอักษร")));
    }
    if (e.t === "shape") groups.push(xsGroup("รูปทรง", e.shape !== "line" ? b("text", "ใส่ข้อความ", "label", () => labelDialog(e), "ข้อความในรูปทรง") : null, color("สีพื้น", "fill", e.fill, () => colorPanel("สีพื้น", e.fill, v => edit(q => q.fill = v), true)),
      e.shape !== "line" ? color("สีขอบ", "stroke", e.stroke, () => colorPanel("สีขอบ", e.stroke, v => edit(q => q.stroke = v), true)) : null));
    if (e.t === "table" || e.t === "chart") groups.push(xsGroup(e.t === "table" ? "ตาราง" : "แผนภูมิ", b("edit", "แก้ข้อมูล", "data", () => e.t === "table" ? tableDialog(e) : chartDialog(e)),
      color("สีตัวหนังสือ", "color", e.color, () => colorPanel("สีตัวหนังสือ", e.color, v => edit(q => q.color = v))), color(e.t === "table" ? "สีหัวตาราง" : "สีกราฟ", "fill", e.fill, () => colorPanel(e.t === "table" ? "สีหัวตาราง" : "สีกราฟ", e.fill, v => edit(q => q.fill = v))),
      e.t === "table" ? b("smaller", "เล็กลง", "smaller", () => edit(q => q.size = Math.round(clamp(q.size / 1.15, 8, 200))), "ตัวเล็กลง") : null, e.t === "table" ? b("bigger", "ใหญ่ขึ้น", "bigger", () => edit(q => q.size = Math.round(clamp(q.size * 1.15, 8, 200))), "ตัวใหญ่ขึ้น") : null));
    if (e.t === "img") groups.push(xsGroup("รูปภาพ", b("full", "เต็มหน้า", "cover", () => edit(q => Object.assign(q, { x: 0, y: 0, w: W, h: H, r: 0 }))),
      b("bg", "เป็นพื้นหลัง", "asbg", () => change(() => { page().bg = e.p; page().els = page().els.filter(q => q.id !== e.id); D.sel = null }), "ตั้งเป็นพื้นหลัง"),
      b("replace", "เปลี่ยนรูป", "swap", () => pickImage(f => addImage(f, e))), on(b("filter", "ปรับสี", "imgfx", filterPanel, "ปรับสีและลูกเล่นรูป"), !!e.fx), on(b("caption", "คำอธิบาย", "alt", () => altDialog(e), "คำอธิบายรูป"), !!e.alt)));
    groups.push(xsGroup("ลูกเล่น", on(b("link", "ลิงก์", "link", linkPanel, "ลิงก์เมื่อกด"), !!e.link), on(b("level", "เงา", "shadow", () => edit(q => { if (q.shadow) delete q.shadow; else q.shadow = true })), e.shadow), b("opacity", "โปร่งใส", "opacity", opacityPanel, "ความโปร่งใส"),
      b("rotate", "หมุน", "rotate", () => edit(q => { q.r = ((q.r || 0) + 90) % 360 }), "หมุน 90 องศา"), e.t !== "text" ? b("flip", "พลิก", "flip", () => edit(q => q.flip = q.flip === "h" ? "v" : q.flip === "v" ? undefined : "h"), "พลิกกลับด้าน") : null));
    groups.push(xsGroup("จัดเรียง", b("place", "ตำแหน่ง", "place", placePanel, "จัดตำแหน่งบนหน้า"), on(b("lock", "ล็อก", "lock", () => edit(q => { if (q.lock) delete q.lock; else q.lock = true }), "ล็อกตำแหน่ง"), e.lock), b("up", "ขึ้นหน้า", "up", () => order(1)), b("down", "ลงหลัง", "down", () => order(-1)), b("copy", "ทำสำเนา", "dup", duplicate), b("trash", "ลบ", "del", remove)));
  }
  bar.dataset.pane = D.tab;
  bar.replaceChildren(...groups);
  bar.scrollLeft = was === D.tab ? panes : 0;
  bar.onpointerdown = ev => { if (D.editing && ev.target.closest("button")) ev.preventDefault() };
}
/* แก้คุณสมบัติของชิ้นที่เลือก */
function edit(fn) {
  const typing = D.editing?.e; endEdit();
  const e = selected(); if (!e) return;
  push(); fn(e); save(); paint(); toolbar(); thumb(D.at);
  if (typing === e) startEdit(e);
}
const spot = (w, h) => { const n = page().els.length % 6; return { x: Math.round((W - w) / 2 + n * 24), y: Math.round((H - h) / 2 + n * 24), w, h } };
function add(e) { change(() => { page().els.push(e); D.sel = e.id }) }
function addText(value = "") {
  const e = { id: uid(), t: "text", ...spot(700, 86), text: typeof value === "string" ? value.slice(0, 4000) : "", ph: "body", size: 64, color: dark(page()) ? "#ffffff" : "#17213a", align: "center" };
  add(e); if (!e.text) requestAnimationFrame(() => { if (D?.page && page().els.includes(e)) startEdit(e) });
}
const dark = p => { const m = /^#([0-9a-f]{6})$/i.exec(p.bg); if (!m) return p.bg === "g:1" || p.bg === "g:5"; const n = parseInt(m[1], 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 < 120 };
function addEmoji(ch) { if (D && page()?.k === "d") add({ id: uid(), t: "emoji", ch, ...spot(220, 220) }) }
const pickImage = go => { const i = el("input", { type: "file", accept: "image/*", hidden: true }); i.onchange = () => { const f = i.files[0]; i.remove(); if (f) go(f) }; document.body.append(i); i.click() };
/* ย่อรูปไม่เกิน 1280px: PNG เก็บความโปร่งใส ที่เหลือเป็น JPEG */
async function store(file) {
  const u = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = u; await im.decode();
    const k = Math.min(1, 1280 / Math.max(im.naturalWidth, im.naturalHeight)), c = el("canvas", { width: Math.max(1, Math.round(im.naturalWidth * k)), height: Math.max(1, Math.round(im.naturalHeight * k)) }), g = c.getContext("2d");
    const png = /png|webp|gif|svg/i.test(file.type);
    if (!png) { g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height) }
    g.drawImage(im, 0, 0, c.width, c.height);
    let src = png ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", .85);
    if (png && src.length > 700000) { g.globalCompositeOperation = "destination-over"; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); src = c.toDataURL("image/jpeg", .85) }
    return { src, w: c.width, h: c.height };
  } finally { URL.revokeObjectURL(u) }
}
async function addImage(file, replace) {
  const me = D, on = page();
  let pic;
  try { pic = await store(file) } catch (e) { console.warn(e); return walert("เปิดรูปนี้ไม่ได้") }
  if (D !== me || on.k !== "d" || !D.deck.pages.includes(on)) return;
  D.at = D.deck.pages.indexOf(on);
  const key = uid(); D.img[key] = pic.src;
  if (replace && on.els.includes(replace)) return change(() => { replace.p = "img:" + key; replace.h = Math.round(replace.w * pic.h / pic.w) });
  const k = Math.min(700 / pic.w, 500 / pic.h);
  add({ id: uid(), t: "img", p: "img:" + key, ...spot(Math.round(pic.w * k), Math.round(pic.h * k)) });
}
function order(d) {
  const e = selected(); if (!e) return;
  const list = page().els, i = list.indexOf(e), j = clamp(i + d, 0, list.length - 1);
  if (i !== j) change(() => { list.splice(i, 1); list.splice(j, 0, e) });
}
function duplicate() { const e = selected(); if (e) add({ ...e, id: uid(), x: e.x + 30, y: e.y + 30 }) }
function remove() { const e = selected(); if (e?.lock) return toast("ปลดล็อกก่อนจึงลบได้"); if (e) change(() => { page().els = page().els.filter(q => q !== e); D.sel = null }) }

/* ---------- แผงตัวเลือก ---------- */
function closePanel(keepPane) {
  if (!D) return;
  for (const node of D.host.querySelectorAll(".spanel")) if (!(keepPane && node === D.paneEl)) node.remove();
  if (!keepPane) { D.pane = D.paneEl = null; D.host.querySelector(".sbody")?.classList.remove("docked") }
}
function panel(title, ...kids) {
  closePanel(); wdropClose(); endEdit();
  const x = btn("✕", closePanel); x.title = x.ariaLabel = "ปิด"; x.dataset.s = "close";
  const box = el("div", { className: "spanel", role: "dialog" }, el("header", {}, el("b", { textContent: title }), x), el("div", {}, ...kids));
  box.setAttribute("aria-label", title); box.onpointerdown = e => e.stopPropagation();
  /* หน้าทำงาน: บานหน้าต่างข้างเวทีแบบเดียวกันทุกเครื่องมือ หน้าอื่นลอยเหนือเวที */
  const body = D.mode === "edit" && D.host.querySelector(".sbody");
  if (body) { box.classList.add("sdock"); body.classList.add("docked"); body.append(box) } else D.host.append(box);
  return box;
}
function swatches(current, choose, none) {
  const row = el("div", { className: "ssw" });
  for (const c of [...(none ? ["none"] : []), ...COLORS]) {
    const b = btn(c === "none" ? "∅" : "", () => { closePanel(); choose(c) }); if (c !== "none") b.style.background = c; b.title = b.ariaLabel = c === "none" ? "ไม่มีสี" : c; b.dataset.c = c; b.setAttribute("aria-pressed", c === current); row.append(b);
  }
  const own = el("input", { type: "color", value: /^#[0-9a-f]{6}$/i.test(current) ? current : "#4338ca" }); own.setAttribute("aria-label", "เลือกสีเอง"); own.onchange = () => { closePanel(); choose(own.value) };
  row.append(own); return row;
}
function colorPanel(title, current, choose, none) { panel(title, swatches(current, choose, none)) }
function fontPanel() {
  const names = ["", "serif", "cursive", "monospace", ...(window.XFonts ? XFonts.names() : [])], label = { "": "ค่าเริ่มต้น", serif: "มีหัว", cursive: "ลายมือ", monospace: "พิมพ์ดีด" };
  const grid = el("div", { className: "sgrid" }, ...names.map(f => {
    const b = btn(label[f] || f, () => { closePanel(); edit(q => { if (f) q.font = f; else delete q.font }) }); if (f) b.style.fontFamily = `"${f}",${f}`; if (label[f] === undefined) b.setAttribute("data-noi18n", ""); return b;
  }));
  panel("แบบอักษร", grid);
}
function shapePanel() {
  return panel("รูปทรง", el("div", { className: "sgrid" }, ...Object.entries(SHAPES).map(([kind, name]) => {
    const size = kind === "line" ? [500, 30] : kind === "arrow" ? [420, 180] : kind === "bubble" ? [480, 320] : [300, 300];
    const icon = shapeNode({ shape: kind, w: 40, h: kind === "line" || kind === "arrow" ? 24 : 40, fill: "#6366f1", stroke: "none" }); icon.setAttribute("width", 32); icon.setAttribute("height", 28);
    const b = btn("", () => { closePanel(); put({ id: uid(), t: "shape", shape: kind, ...spot(...size), fill: kind === "line" ? "#17213a" : "#a5b4fc", stroke: "none" }) });
    b.append(icon, el("span", { textContent: name })); b.dataset.shape = kind; return b;
  })));
}
function bgPanel() {
  const set = v => change(() => { page().bg = v });
  const grads = el("div", { className: "sgrid" }, ...GRADS.map((g, i) => { const b = btn("", () => { closePanel(); set("g:" + i) }, "sthumb"); b.style.background = g; b.title = b.ariaLabel = "ไล่สี " + (i + 1); b.dataset.grad = i; return b }));
  const photo = btn("🖼️ ใช้รูปจากเครื่อง", () => { closePanel(); const me = D, on = page(); pickImage(async f => { try { const pic = await store(f); if (D !== me || !D.deck.pages.includes(on)) return; const key = uid(); D.img[key] = pic.src; D.at = D.deck.pages.indexOf(on); change(() => { on.bg = "img:" + key }) } catch (e) { walert("เปิดรูปนี้ไม่ได้") } }) });
  const all = btn("ใช้พื้นหลังของหน้านี้กับทุกหน้า", () => { closePanel(); change(() => { for (const q of D.deck.pages) if (q.k === "d") q.bg = page().bg }) }); all.dataset.put = "bgall";
  panel("พื้นหลัง", swatches(page().bg, set), grads, el("div", { className: "lacts" }, photo, all));
}
/* ---------- แถบ "เพิ่ม": ทุกเครื่องมือสร้างรวมไว้ที่เดียว ---------- */
function openTool(id) {
  if (!D) return;
  endEdit();
  if (D.mode !== "edit") { D.editId = page()?.id; D.writing = false; D.mode = "edit"; render() }
  const box = ({ game: () => templatePanel(false, "list"), tpl: () => templatePanel(false, "list"), web: () => templatePanel(false, "web"), pages: () => templatePanel(false, "pages"), sets: () => templatePanel(false, "sets"), words: wordsPanel, shape: shapePanel, buttons: buttonsPanel, photo: photoPanel, back: () => { onDesign(); bgPanel() } })[id]?.() || D.host.querySelector(".spanel");
  box?.classList.add("sdrawer");
  return box;
}
/* ใส่ชิ้นลงหน้าออกแบบ ถ้าอยู่หน้ากิจกรรมหรือยังไม่มีหน้า เพิ่มหน้าว่างให้ก่อน */
function onDesign() {
  if (page()?.k === "d") return true;
  insert(newPage("blank"));
  return page()?.k === "d";
}
const put = (...list) => { if (!onDesign()) return; change(() => { page().els.push(...list); D.sel = list[list.length - 1].id }) };
const ink_ = () => dark(page() || { bg: "#ffffff" }) ? "#ffffff" : "#17213a";
const label_ = (text, size, y, more) => ({ id: uid(), t: "text", x: 140, y, w: 1000, h: Math.round(size * 1.35), text, ph: "body", size, color: ink_(), align: "center", ...more });
const button_ = (text, link, fill = "#4338ca", w = 320, h = 96) => ({ id: uid(), t: "shape", shape: "round", ...spot(w, h), fill, stroke: "none", text, size: 40, color: dark({ bg: fill }) ? "#ffffff" : "#17213a", bold: true, ...(link ? { link } : {}) });
const sheetButton = (name, label, run, size) => { const b = btn(label, () => { closePanel(); run() }, "sstyle"); if (size) b.style.fontSize = size; b.dataset.put = name; return b };
function wordsPanel() {
  const words = (name, text, size, bold, y = 300) => () => { if (!onDesign()) return; add(label_(text, size, y, bold ? { bold: true } : {})) };
  return panel("ข้อความ", el("div", { className: "sgrid" },
    sheetButton("box", "กล่องข้อความ (พิมพ์เอง)", () => { if (onDesign()) addText() }),
    sheetButton("head", "หัวเรื่อง", words("head", "หัวเรื่อง", 96, true, 120), "1.6rem"),
    sheetButton("sub", "หัวข้อย่อย", words("sub", "หัวข้อย่อย", 56, true, 280), "1.2rem"),
    sheetButton("body", "ข้อความเนื้อหา", words("body", "ข้อความเนื้อหา", 40, false, 400), "1rem"),
    sheetButton("pair", "หัวเรื่องและคำอธิบาย", () => put(label_("หัวเรื่อง", 92, 200, { bold: true }), label_("คำอธิบายสั้น ๆ", 44, 360))),
    sheetButton("badge", "ป้ายชื่อเรื่อง", () => put({ ...button_("ชื่อเรื่อง", "", "#facc15", 640, 150), x: 320, y: 90, size: 72 })),
    sheetButton("list", "รายการหัวข้อย่อย", () => put(label_("• ข้อที่หนึ่ง\n• ข้อที่สอง\n• ข้อที่สาม", 48, 220, { align: "left", h: 195 })))));
}
function buttonsPanel() {
  const press = (name, text, link, fill) => sheetButton(name, text, () => put(button_(text, link, fill)));
  const buttons = el("div", { className: "sgrid" }, press("b-next", "ถัดไป ›", "next", "#4338ca"), press("b-prev", "‹ ย้อนกลับ", "prev", "#64748b"), press("b-start", "เริ่มเลย", "next", "#16a34a"), press("b-home", "กลับหน้าแรก", "first", "#ea580c"),
    sheetButton("b-web", "ปุ่มเปิดเว็บไซต์", () => { const b = button_("เปิดเว็บไซต์", "", "#0284c7"); put(b); linkPanel() }));
  return panel("ปุ่มกด", el("p", { className: "lnote", textContent: "ใส่ปุ่มแล้วกดแก้ข้อความหรือเปลี่ยนลิงก์ได้" }), buttons);
}
function photoPanel() {
  const up = btn("⬆️ อัปโหลดรูปจากเครื่อง", () => { closePanel(); if (onDesign()) pickImage(addImage) }, "primary"); up.dataset.put = "upload";
  const pics = Object.entries(D.img).filter(([, v]) => typeof v === "string" && v.startsWith("data:image/"));
  const grid = el("div", { className: "spics" }, ...pics.map(([key, src]) => {
    const b = btn("", async () => {
      closePanel(); const im = new Image(); im.src = src; try { await im.decode() } catch (e) { return }
      if (!D || !onDesign()) return;
      const k = Math.min(700 / im.naturalWidth, 500 / im.naturalHeight);
      add({ id: uid(), t: "img", p: "img:" + key, ...spot(Math.round(im.naturalWidth * k), Math.round(im.naturalHeight * k)) });
    });
    b.title = b.ariaLabel = "ใช้รูปนี้"; b.append(el("img", { src, alt: "" })); return b;
  }));
  return panel("รูปภาพ", el("div", { className: "lacts" }, up), ...(pics.length ? [el("h4", { textContent: "รูปในชิ้นงานนี้" }), grid] : [el("p", { className: "lnote", textContent: "รูปที่อัปโหลดจะอยู่ตรงนี้ ใช้ซ้ำได้" })]));
}
/* ---------- เว็บไซต์สำเร็จรูป ---------- */
const colorsNow = () => tplTheme >= 0 ? THEMES[tplTheme] : THEMES[4];
const titleOf = (p, i) => p.k === "a" ? XLesson.types[p.media].name : p.els.filter(e => e.t === "text" && e.text).sort((a, b) => b.size - a.size)[0]?.text.split("\n")[0].slice(0, 14) || "หน้า " + (i + 1);
function makeMenu() {
  if (D.deck.pages.filter(p => p.k === "d").length < 2) return toast("มีหน้าอย่างน้อย 2 หน้าก่อนจึงสร้างเมนูได้");
  const pages = D.deck.pages;
  const names = pages.slice(0, 7).map(titleOf);
  change(() => { XTemplates.menu(pages, names, colorsNow()); D.sel = null });
  toast("ใส่เมนูด้านบนทุกหน้าแล้ว");
}
function useSite(key) {
  const made = XTemplates.site(key, uid);
  const fresh = D.deck.pages.length <= 1 && (!page() || untouched(page()));
  if (D.deck.pages.length + made.length - (fresh ? 1 : 0) > MAX) return walert("เพิ่มได้ไม่เกิน 80 หน้า");
  change(() => { const at = fresh ? 0 : D.deck.pages.length; D.deck.pages.splice(at, fresh ? 1 : 0, ...made); D.at = at; D.sel = null; D.try = false });
}
/* ---------- เกมสำเร็จรูป ---------- */
let wordSet = "";
const game = (media, key) => ({ id: uid(), k: "a", media, items: key ? XTemplates.gameItems(media, key) : Array.from({ length: XLesson.types[media].min }, () => ({ a: "" })) });
/* เปลี่ยนแบบเกมโดยใช้คำชุดเดิม */
function swapPanel() {
  const p = page(); if (p?.k !== "a") return;
  panel("เปลี่ยนแบบเกม", el("p", { className: "lnote", textContent: "ใช้คำและรูปชุดเดิม ช่องที่แบบใหม่ต้องการเพิ่มเติมกรอกต่อได้" }), el("div", { className: "ltypes" }, ...Object.entries(XLesson.types).filter(([id]) => id !== p.media).map(([id, t]) => {
    const b = el("button", { type: "button", onclick: () => { closePanel(); change(() => { p.media = id; while (p.items.length < t.min) p.items.push({ a: "" }) }) } }, el("i", { textContent: t.icon }), el("b", { textContent: t.name }));
    b.dataset.swap = id; return b;
  })));
}
/* ---------- คุณสมบัติของชิ้นที่เลือก ---------- */
function choices(title, list, now, go) {
  return panel(title, el("div", { className: "sgrid" }, ...list.map(([value, label, own]) => { const b = btn(label, () => { closePanel(); go(value) }); b.dataset.v = value; b.setAttribute("aria-pressed", value === now); if (own) b.setAttribute("data-noi18n", ""); return b })));
}
function linkPanel() {
  const e = selected(); if (!e) return;
  const set = v => edit(q => { if (v && LINK.test(v)) q.link = v; else delete q.link });
  const url = el("input", { type: "url", placeholder: "https://…", value: /^http/.test(e.link || "") ? e.link : "" }); url.setAttribute("aria-label", "ที่อยู่เว็บไซต์");
  const ok = btn("ใช้ลิงก์นี้", () => { let v = url.value.trim(); if (v && !/^https?:\/\//i.test(v)) v = "https://" + v; if (v && !LINK.test(v)) return toast("ที่อยู่เว็บไซต์ไม่ถูกต้อง"); closePanel(); set(v) }, "primary"); ok.dataset.put = "url";
  const box = choices("ลิงก์เมื่อกด", [["", "ไม่มีลิงก์"], ["next", "หน้าถัดไป"], ["prev", "หน้าก่อนหน้า"], ["first", "หน้าแรก"], ["last", "หน้าสุดท้าย"]], e.link || "", set);
  box.lastChild.append(el("h4", { textContent: "ไปยังหน้า" }), el("div", { className: "sgrid" }, ...D.deck.pages.map((p, i) => { const b = btn((i + 1) + ". " + titleOf(p, i), () => { closePanel(); set("page:" + p.id) }); b.setAttribute("data-noi18n", ""); b.dataset.v = "page:" + p.id; b.setAttribute("aria-pressed", e.link === "page:" + p.id); return b })),
    el("h4", { textContent: "เว็บไซต์ภายนอก" }), el("div", { className: "lacts" }, url, ok));
}
function opacityPanel() {
  const e = selected(); if (!e) return;
  const range = el("input", { type: "range", min: 10, max: 100, step: 5, value: e.op || 100 }); range.setAttribute("aria-label", "ความทึบ");
  const out = el("b", { textContent: (e.op || 100) + "%" });
  range.oninput = () => { out.textContent = range.value + "%"; const n = D.page?.querySelector(`[data-el="${e.id}"]`); if (n) n.style.opacity = range.value / 100 };
  range.onchange = () => { const v = +range.value; edit(q => { if (v < 100) q.op = v; else delete q.op }) };
  panel("ความโปร่งใส", out, range);
}
function placePanel() {
  const e = selected(); if (!e) return;
  choices("จัดตำแหน่งบนหน้า", [["l", "ชิดซ้าย"], ["c", "กึ่งกลางแนวนอน"], ["r", "ชิดขวา"], ["t", "ชิดบน"], ["m", "กึ่งกลางแนวตั้ง"], ["b", "ชิดล่าง"], ["f", "เต็มความกว้าง"]], "", v => edit(q => {
    if (q.lock) return;
    if (v === "l") q.x = 0; else if (v === "c") q.x = Math.round((W - q.w) / 2); else if (v === "r") q.x = W - q.w; else if (v === "t") q.y = 0; else if (v === "m") q.y = Math.round((H - q.h) / 2); else if (v === "b") q.y = H - q.h; else { q.x = 0; q.w = W }
  }));
}
function labelDialog(e) {
  endEdit();
  wform("ข้อความในรูปทรง", [["text", "ข้อความ", e.text || ""], ["size", "ขนาดตัวอักษร", String(e.size || 44), [24, 32, 40, 44, 56, 72, 96, 128].map(n => [String(n), String(n)]).concat([24, 32, 40, 44, 56, 72, 96, 128].includes(e.size || 44) ? [] : [[String(e.size), String(e.size)]])],
    ["color", "สีตัวอักษร", e.color || "#ffffff", [["#ffffff", "ขาว"], ["#17213a", "ดำน้ำเงิน"], ["#facc15", "เหลือง"], ["#dc2626", "แดง"], ["#4338ca", "คราม"]].concat(["#ffffff", "#17213a", "#facc15", "#dc2626", "#4338ca", undefined].includes(e.color) ? [] : [[e.color, "สีเดิม"]])]],
  [["ยกเลิก"], ["ตกลง", v => { if (!D) return; D.sel = e.id; edit(q => { if (v.text) Object.assign(q, { text: v.text.slice(0, 400), size: +v.size, color: v.color, bold: true }); else { delete q.text; delete q.size; delete q.color; delete q.bold } }) }, true]]);
}
/* หน้าที่ยังมีแต่โครงแม่แบบ (ไม่ได้พิมพ์หรือใส่รูป) ใช้แม่แบบใหม่แทนได้เลย */
const untouched = p => p && p.k === "d" && p.els.every(e => e.t === "shape" || e.t === "emoji" && e.ch === "🤔" || e.t === "text" && !e.text);
let tplTheme = -1, tplDeco = "", tplCat = "";
const MAX = 80;
/* ใส่หน้าจากแม่แบบ: หน้าที่ยังเป็นโครงเปล่าถูกแทน ไม่อย่างนั้นแทรกต่อจากหน้าปัจจุบัน */
function useTemplate(pages, asNew, keep) {
  const replace = !asNew && untouched(page());
  if (D.deck.pages.length + pages.length - (replace ? 1 : 0) > MAX) return walert("เพิ่มได้ไม่เกิน 80 หน้า");
  if (!keep || matchMedia("(max-width:699px)").matches) closePanel();
  change(() => {
    const made = pages.map(p => ({ id: uid(), k: "d", ...p }));
    if (replace) { made[0].id = page().id; D.deck.pages.splice(D.at, 1, ...made) }
    else { const i = D.deck.pages.length ? D.at + 1 : 0; D.deck.pages.splice(i, 0, ...made); D.at = i }
    D.sel = null; D.try = false;
  });
}
/* คลังแม่แบบเป็นบานหน้าต่างข้างเวที: ริบบอนเลือกหมวดหลัก บานแสดงภาพตัวอย่าง หน้าที่กำลังทำยังเห็นอยู่ */
const PANE_OF = { list: "game", web: "web", pages: "pages" };
const PANE_NAME = { game: "เกมและกิจกรรม", web: "เว็บไซต์", pages: "หน้าเดี่ยว", sets: "ชุดสไลด์" };
let setCat = "style";
function templatePanel(asNew, cat) {
  asNew = asNew === true;
  const X = XTemplates;
  if (cat === "sets") cat = setCat;
  if (cat) tplCat = cat; if (!tplCat) tplCat = "list";
  const kind = PANE_OF[tplCat] || "sets";
  if (kind === "sets") setCat = tplCat;
  const pick = (row, b) => { for (const c of row.children) c.setAttribute("aria-pressed", c === b) };
  const chip = (row, label, on, go) => { const b = btn(label, () => { go(); pick(row, b) }); b.setAttribute("aria-pressed", on); row.append(b); return b };
  const tools = el("div", { className: "stools" }), grid = el("div", { className: "sgal" });
  const colorsOf = set => tplTheme >= 0 ? THEMES[tplTheme] : set ? THEMES[set.theme] : THEMES[0];
  const shots = [];
  /* วาดตัวอย่างเฉพาะใบที่เลื่อนมาเห็น รายการยาวจะไม่หน่วง */
  const seen = new IntersectionObserver(list => { for (const v of list) if (v.isIntersecting && v.target.clientWidth) { seen.unobserve(v.target); v.target.replaceChildren(fitted(pageNode(v.target.make(), {}, true), v.target.clientWidth)) } }, { rootMargin: "200px" });
  const thumbBox = make => { const box = el("span", { className: "sshot" }); box.make = make; shots.push(box); return box };
  const cardOf = (shot, label, note) => {
    const b = el("button", { type: "button", className: "stpl" }, shot, el("span", { className: "scap" }, el("b", { textContent: label }), ...(note ? [el("i", { textContent: note })] : [])));
    b.title = b.ariaLabel = label; return b;
  };
  const card = (make, label, note) => cardOf(thumbBox(make), label, note);
  const show = () => { seen.disconnect(); for (const box of shots) seen.observe(box) };
  const select = (label, options, value, data, go) => {
    const node = el("select", { className: "ssel" }, ...options.map(([v, text]) => { const o = el("option", { value: v, textContent: text }); o.dataset[data] = v || "auto"; return o }));
    node.value = value; node.setAttribute("aria-label", label); node.onchange = () => go(node.value); return node;
  };
  /* เลือกทีละอย่าง หรือเลือกหลายเกมแล้วเพิ่มพร้อมกัน */
  let mixed = null;
  const games = () => {
    const words = el("div", { className: "swords" });
    for (const [key, name] of [["", "ใส่คำเอง"], ...Object.entries(X.WORDS).map(([k, v]) => [k, v.name])]) chip(words, name, wordSet === key, () => { wordSet = key }).dataset.words = key || "own";
    const many = btn("เลือกหลายเกม", () => { mixed = mixed ? null : new Set(); draw() }, "swide"); many.dataset.start = "mixed"; many.setAttribute("aria-pressed", !!mixed);
    const done = btn("", () => {
      if (!mixed.size) return;
      const made = [...mixed].map(id => game(id, wordSet));
      if (D.deck.pages.length + made.length > MAX) return walert("เพิ่มได้ไม่เกิน 80 หน้า");
      closePanel(); change(() => { const i = D.deck.pages.length ? D.at + 1 : 0; D.deck.pages.splice(i, 0, ...made); D.at = i; D.sel = null; D.try = false });
    }, "primary swide"); done.dataset.put = "mixed";
    const count = () => { done.textContent = "เพิ่มที่เลือก " + mixed.size + " เกม"; done.disabled = !mixed.size };
    const cards = Object.entries(XLesson.types).map(([id, t]) => {
      const b = cardOf(el("span", { className: "sshot sgame" }, el("i", { textContent: t.icon })), t.name);
      b.title = t.tip; b.dataset.activity = id; if (mixed) b.setAttribute("aria-pressed", mixed.has(id));
      b.onclick = () => {
        if (mixed) { if (!mixed.delete(id)) mixed.add(id); b.setAttribute("aria-pressed", mixed.has(id)); return count() }
        closePanel(); const q = game(id, wordSet); insert(q); if (wordSet) { D.try = true; render() }
      };
      return b;
    });
    if (mixed) count();
    tools.replaceChildren(el("h4", { textContent: "ชุดคำศัพท์" }), words, many, ...(mixed ? [done] : []));
    grid.replaceChildren(...cards, ...madeList());
  };
  const web = () => {
    const sites = X.SITES.map(v => {
      const b = card(() => X.site(v.key, uid)[0], v.name); b.dataset.put = "site-" + v.key;
      b.onclick = () => { closePanel(); useSite(v.key) }; return b;
    });
    const blocks = Object.entries(X.BLOCKS).map(([key, v]) => {
      const b = card(() => ({ k: "d", ...X.block(key, colorsNow()) }), v.name);
      b.onclick = () => useTemplate([X.block(key, colorsNow())], asNew, true); b.dataset.block = key; return b;
    });
    const nav = btn("🔗 สร้างเมนูเชื่อมทุกหน้า", () => { closePanel(); makeMenu() }, "swide"); nav.dataset.put = "menu";
    tools.replaceChildren(nav);
    grid.replaceChildren(el("h4", { textContent: "เว็บไซต์สำเร็จรูปทั้งชุด" }), ...sites, el("h4", { textContent: "บล็อกหน้าเว็บ" }), ...blocks);
  };
  /* สีและลายของแม่แบบ ใช้ร่วมกันทั้งหน้าเดี่ยวและชุดสไลด์ */
  const styling = redraw => {
    const colors = el("div", { className: "sdots" });
    const auto = chip(colors, "A", tplTheme < 0, () => { tplTheme = -1; redraw() }); auto.title = auto.ariaLabel = "สีตามแม่แบบ"; auto.dataset.theme = "auto";
    X.THEMES.forEach(({ name, colors: [bg, , ac] }, i) => { const b = chip(colors, "", i === tplTheme, () => { tplTheme = i; redraw() }); b.style.background = `linear-gradient(135deg,${bg} 50%,${ac} 50%)`; b.title = b.ariaLabel = name; b.dataset.theme = i });
    const decos = select("ลายประกอบ", [["", "ลายตามแม่แบบ"], ...Object.entries(X.DECOS).map(([k, d]) => [k, d.name])], tplDeco, "deco", v => { tplDeco = v; redraw() });
    return [el("h4", { textContent: "ชุดสี" }), colors, decos];
  };
  const draw = () => {
    shots.length = 0;
    if (kind === "game") games();
    else if (kind === "web") web();
    else if (kind === "pages") {
      tools.replaceChildren(...styling(draw));
      grid.replaceChildren(...Object.entries(X.LAYOUTS).map(([id, L]) => {
        const b = card(() => newPage(id, colorsOf(), tplDeco), L.name);
        b.onclick = () => useTemplate([X.page(id, colorsOf(), tplDeco)], asNew, true); b.dataset.tpl = id; return b;
      }));
    } else {
      const cats = select("หมวดชุดสไลด์", Object.entries(X.CATS).filter(([k]) => k !== "pages"), tplCat, "cat", v => { tplCat = setCat = v; opened = null; draw(); grid.parentNode?.scrollTo(0, 0) });
      tools.replaceChildren(cats, ...styling(() => opened ? open(opened) : draw()));
      grid.replaceChildren(...X.SETS.filter(s => s.cat === tplCat).map(set => {
        const make = () => X.pagesOf({ ...set, pages: set.pages.slice(0, 1) }, colorsOf(set), tplDeco)[0];
        const b = card(make, set.name, set.pages.length + " หน้า"); b.onclick = () => open(set); b.dataset.set = set.key; return b;
      }));
    }
    show();
  };
  /* เปิดดูทุกหน้าของชุด: ใช้ทั้งชุด หรือแตะเอาเฉพาะหน้า */
  const open = set => {
    shots.length = 0;
    const pages = () => X.pagesOf(set, colorsOf(set), tplDeco), made = pages();
    const all = btn("✓ ใช้ทั้งชุด", () => useTemplate(pages(), asNew), "primary"); all.dataset.use = "all";
    const back = btn("‹ กลับ", () => { opened = null; draw() }); back.dataset.use = "back";
    grid.replaceChildren(el("div", { className: "shead" }, back, el("b", { textContent: set.name }), all),
      ...made.map((p, i) => { const b = card(() => p, "หน้า " + (i + 1)); b.onclick = () => useTemplate([pages()[i]], true, true); b.dataset.one = i; return b }));
    opened = set; show(); grid.parentNode?.scrollTo(0, 0);
  };
  let opened = null;
  const box = panel(PANE_NAME[kind], tools, grid); box.classList.add("stpane");
  box.querySelector("[data-s=close]").onclick = () => { closePanel(); toolbar() };
  D.pane = kind; D.paneEl = box; D.tab = "tpl";
  toolbar(); draw();
  return box;
}

/* ---------- หน้า ---------- */
function insert(p) {
  if (D.deck.pages.length >= 80) return walert("เพิ่มได้ไม่เกิน 80 หน้า");
  change(() => { const i = D.deck.pages.length ? D.at + 1 : 0; D.deck.pages.splice(i, 0, p); D.at = i; D.sel = null; D.try = false });
}
const activity = id => ({ id: uid(), k: "a", media: id, items: Array.from({ length: XLesson.types[id].min }, () => ({ a: "" })) });
function activityList() {
  return el("div", { className: "sgrid" }, ...Object.entries(XLesson.types).map(([id, t]) => {
    const b = btn("", () => { closePanel(); insert(activity(id)) }); b.append(el("span", { textContent: t.icon }), el("span", { textContent: t.name })); b.dataset.activity = id; return b;
  }));
}
/* สื่อที่สร้างไว้แล้ว: คัดลอกเข้ามาเป็นหน้า ต้นฉบับไม่เปลี่ยน */
function madeList() {
  const made = (N.lib || []).filter(x => x.kind === "cards" && !DECKS[x.media] && !isDraft(x));
  if (!made.length) return [];
  return [el("p", { className: "lnote", textContent: "หรือใช้สื่อที่สร้างไว้แล้ว (คัดลอกเข้ามา ต้นฉบับไม่เปลี่ยน)" }), el("div", { className: "sgrid" }, ...made.slice(0, 60).map(x => {
    const b = btn(x.name, async () => {
      closePanel(); const me = D, rec = await docGet(x.fid).catch(() => null); if (D !== me) return;
      Object.assign(D.img, rec?.pages?.[0]?.lesson?.img);
      insert(activityFrom(x, D.img));
    }); b.setAttribute("data-noi18n", ""); b.dataset.made = x.fid; return b;
  }))];
}
function chooser() {
  D.stage.className = "lbody";
  D.stage.replaceChildren(el("div", { className: "lwrap" }, el("p", { className: "lnote", textContent: "เลือกกิจกรรมแรกของชุด แล้วเพิ่มชนิดอื่นต่อได้ด้วยปุ่ม ＋ ด้านล่าง" }), activityList(), ...madeList(),
    el("div", { className: "lacts" }, btn("เพิ่มหน้าสไลด์แทน", () => templatePanel(true, "pages")))));
}
function strip() {
  const row = D.strip; if (!row) return;
  const items = D.deck.pages.map((p, i) => {
    const b = btn("", () => {
      if (D.at === i) return D.mode === "edit" ? pageMenu(b) : undefined;
      endEdit(); closePanel(true); D.at = i; D.sel = null; D.try = false; render();
    });
    b.setAttribute("aria-pressed", i === D.at); b.setAttribute("aria-label", "หน้า " + (i + 1)); b.dataset.page = i; fill(b, p, i);
    const item = el("div", { className: "sitem" + (p.hide ? " off" : "") }, b); item.dataset.id = p.id;
    if (D.deck.pages.length > 1) item.append(gripOf(item, row));
    return item;
  });
  const plus = btn("＋", () => { if (D.mode !== "edit") go("edit"); addMenu(D.host.querySelector(".sadd") || plus) }, "sadd"); plus.title = plus.ariaLabel = "เพิ่มหน้า";
  row.replaceChildren(...items, plus);
  requestAnimationFrame(() => row.children[D?.at]?.scrollIntoView({ block: "nearest", inline: "nearest" }));
}
/* ลากจุดจับได้ทันที หรือแตะค้างที่ภาพย่อแล้วลาก */
function gripOf(item, row) {
  const g = el("span", { className: "sgrip", textContent: "⠿", title: "ลากเพื่อย้ายหน้า" });
  const begin = () => {
    item.classList.add("drag");
    return {
      move(ev) {
        const r = row.getBoundingClientRect(); if (ev.clientY < r.top + 50) row.scrollTop -= 12; else if (ev.clientY > r.bottom - 50) row.scrollTop += 12;
        const next = [...row.querySelectorAll(".sitem")].filter(x => x !== item).find(x => { const b = x.getBoundingClientRect(); return ev.clientY < b.top + b.height / 2 });
        const before = next || row.querySelector(".sadd"); if (item.nextSibling !== before) row.insertBefore(item, before);
      },
      end() {
        item.classList.remove("drag");
        if (!D || !item.isConnected) return;
        const ids = [...row.querySelectorAll(".sitem")].map(x => x.dataset.id);
        if (ids.join() === D.deck.pages.map(p => p.id).join()) return;
        const current = page().id;
        change(() => { D.deck.pages.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)); D.at = D.deck.pages.findIndex(p => p.id === current) });
      },
    };
  };
  holdDrag(g, begin, 0); const b = item.querySelector("button"); if (b) holdDrag(b, begin, 320);
  return g;
}
function fill(b, p, i) { b.replaceChildren(fitted(pageNode(p, D.img), 108), el("b", { textContent: i + 1 })) }
function thumb(i) { const b = D?.strip?.querySelector(`[data-page="${i}"]`); if (b && D.deck.pages[i]) fill(b, D.deck.pages[i], i) }
function addMenu(anchor) {
  wmenuAt("sadd", [
    { t: "หน้าว่าง", go: () => { const p = page(); insert(newPage("blank", p?.k === "d" && /^#/.test(p.bg) ? [p.bg] : THEMES[0])) } },
    { t: "จากแม่แบบและเกม…", go: () => templatePanel(true, "list") },
  ], anchor);
}
function pageMenu(anchor) {
  const list = D.deck.pages, i = D.at, move = d => change(() => { const [p] = list.splice(i, 1); list.splice(i + d, 0, p); D.at = i + d; D.sel = null });
  wmenuAt("spage", [
    { t: "ทำสำเนาหน้า", go: () => { const copy = JSON.parse(JSON.stringify(list[i])); copy.id = uid(); insert(copy) } },
    i > 0 && { t: "ย้ายไปก่อนหน้า", go: () => move(-1) },
    i < list.length - 1 && { t: "ย้ายไปถัดไป", go: () => move(1) },
    { t: "ลบหน้านี้", go: () => change(() => { list.splice(i, 1); if (!list.length && D.x.media === "slides") list.push(newPage("blank")); D.at = clamp(i, 0, Math.max(0, list.length - 1)); D.sel = null }) },
  ], anchor);
}

/* ---------- นำเสนอ ---------- */
const animated = p => p?.k === "d" ? p.els.filter(e => e.anim) : [];
function step(d) {
  /* กำลังนำเสนอและยังมีชิ้นที่รอปรากฏ: แสดงชิ้นถัดไปก่อนเปลี่ยนหน้า */
  if (D.mode === "show" && d > 0) {
    const list = animated(page());
    if (D.build < list.length) {
      const e = list[D.build++], n = D.host.querySelector(`.sshow [data-el="${e.id}"]`); if (n) n.classList.remove("swait"), n.classList.add("sin-" + e.anim);
      const next = D.host.querySelector('.snav [data-s=next]'); if (next) next.disabled = showNext(1) < 0 && D.build >= list.length;
      autoTurn();
      return;
    }
  }
  let n = clamp(D.at + d, 0, D.deck.pages.length - 1);
  if (D.mode === "show") { const to = showNext(d); n = to < 0 ? D.at : to }
  if (n !== D.at) { D.back = d < 0; D.at = n; render() }
}
/* หน้าถัดไปตอนนำเสนอ: ข้ามหน้าที่ซ่อน และวนกลับต้นเมื่อเปิดวนซ้ำ (-1 = ไม่มีแล้ว) */
function showNext(d) {
  const list = D.deck.pages, n = list.length;
  for (let i = 1; i <= n; i++) {
    let at_ = D.at + d * i;
    if (at_ < 0 || at_ >= n) { if (!D.deck.loop) return -1; at_ = ((at_ % n) + n) % n }
    if (!list[at_].hide) return at_ === D.at ? -1 : at_;
  }
  return -1;
}
/* กดปุ่มหรือชิ้นที่ใส่ลิงก์ไว้ตอนนำเสนอ */
function follow(link) {
  const list = D.deck.pages, to = link === "next" ? D.at + 1 : link === "prev" ? D.at - 1 : link === "first" ? 0 : link === "last" ? list.length - 1 : link.startsWith("page:") ? list.findIndex(p => p.id === link.slice(5)) : null;
  if (to === null) return void window.open(link, "_blank", "noopener");
  if (to >= 0 && to < list.length && to !== D.at) { D.back = false; D.at = to; render() }
}
/* ---------- หน้าดูและนำเสนอ ----------
   เปิดดินสอ (หน้าดู) หรือกด "✎ เขียน" (นำเสนอ) แล้วใช้แถบเครื่องมือหลักและกระดานของสมุดบันทึก (xBoard) ลายเส้นเก็บแยกตามสไลด์ระหว่างที่เปิดชิ้นงานนี้ */
const inkPage = id => D.ink[id] || (D.ink[id] = { s: [], r: [] });
const inked = p => !!D.ink[p.id]?.s.length;
const swiped = (dx, dy) => Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy);
/* เวทีแสดงหนึ่งหน้า พร้อมกระดานเขียนทับ ปัดเปลี่ยนหน้า (ตอนนำเสนอ แตะก็เปลี่ยนหน้า) */
function screen(p, wrap, stage, tapTurns) {
  if (D.writing || inked(p)) xBoard.show(wrap, D.deck.pages.map(q => inkPage(q.id)), D.at, D.writing); else xBoard.off();
  /* พิกัดลายเส้นอิงกรอบสไลด์ หน้ากิจกรรมอิงทั้งเวที */
  const sync = () => {
    const f = p.k === "d" && stage.querySelector(".sfit"), w = f ? f.offsetWidth : wrap.clientWidth;
    if (w) xBoard.size(f ? [stage.offsetLeft + f.offsetLeft, stage.offsetTop + f.offsetTop, f.offsetWidth, f.offsetHeight] : [0, 0, wrap.clientWidth, wrap.clientHeight]);
  };
  /* ใช้ Apple Pencil อยู่: นิ้วปัดบนกระดานเปลี่ยนหน้าได้เหมือนสมุดบันทึก */
  let finger = null;
  wrap.onpointerdown = e => { finger = e.target === cv && e.pointerType === "touch" && e.isPrimary && !fingerDraws() ? [e.clientX, e.clientY] : null };
  wrap.onpointerup = e => { const f = finger; finger = null; if (f && swiped(e.clientX - f[0], e.clientY - f[1])) step(e.clientX < f[0] ? 1 : -1) };
  if (p.k === "a") {
    stage.className = "sshow act";
    XLesson.embed(stage, p, D.img, "play", () => save());
    D.resize = new ResizeObserver(sync); D.resize.observe(wrap);
    return;
  }
  const fitShow = () => {
    const pad = tapTurns ? 0 : 24, w = stage.clientWidth - pad, h = stage.clientHeight - pad; if (w <= 0 || h <= 0) return;
    const node = pageNode(p, D.img), box = fitted(node, Math.floor(Math.min(w, h * W / H)));
    if (tapTurns) {
      animated(p).forEach((e, i) => { if (i >= D.build) node.querySelector(`[data-el="${e.id}"]`)?.classList.add("swait") });
      if (D.turned !== p.id) { D.turned = p.id; box.classList.add("str-" + (p.tr || "fade")); if (p.dur) box.style.animationDuration = p.dur + "s" }
    }
    stage.replaceChildren(box); sync();
  };
  D.resize = new ResizeObserver(fitShow); D.resize.observe(stage);
  let from = null;
  stage.onpointerdown = e => { from = [e.clientX, e.clientY] };
  stage.onpointerup = e => {
    if (!from) return;
    const dx = e.clientX - from[0], dy = e.clientY - from[1], r = stage.getBoundingClientRect(); from = null;
    const linked = Math.hypot(dx, dy) < 12 && e.target.closest?.("[data-link]");
    if (linked) return follow(linked.dataset.link);
    if (swiped(dx, dy)) step(dx < 0 ? 1 : -1);
    /* หน้าดู: ปัดขึ้นลงได้เหมือนดูรูป */
    else if (!tapTurns && Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx) * 1.5) step(dy < 0 ? 1 : -1);
    else if (tapTurns && Math.hypot(dx, dy) < 12) step(e.clientX - r.left < r.width / 4 ? -1 : 1);
  };
}
function viewPage(p) {
  const stage = el("div", { className: "sshow sview" }), wrap = el("div", { className: "swrap" }, stage);
  D.stage.className = "sstage flat"; D.stage.replaceChildren(wrap);
  screen(p, wrap, stage, false);
}
function show() {
  D.sel = null; D.editing = null;
  D.host.classList.toggle("lfull", !D.writing);
  document.body.classList.add("xshow");
  const p = page(), stage = el("div", { className: "sshow" }), wrap = el("div", { className: "swrap" }, stage);
  const exit = () => { D.mode = D.from || "view"; D.writing = false; D.built = D.turned = null; render() };
  const prev = btn("‹", () => step(-1)), next = btn("›", () => step(1)), out = btn("✕ ออก", exit);
  const write = btn("✎ เขียน", () => { D.writing = !D.writing; render() });
  prev.title = prev.ariaLabel = "หน้าก่อน"; next.title = next.ariaLabel = "หน้าถัดไป"; prev.dataset.s = "prev"; next.dataset.s = "next"; out.dataset.s = "exit";
  write.dataset.s = "write"; write.setAttribute("aria-pressed", !!D.writing);
  /* เข้าหน้าใหม่: ชิ้นที่มีแอนิเมชันเริ่มซ่อนใหม่ ย้อนกลับมาให้เห็นครบ */
  if (D.built !== p?.id) { D.built = p?.id; D.build = D.back ? animated(p).length : 0; D.back = false }
  prev.disabled = !p || showNext(-1) < 0; next.disabled = !p || showNext(1) < 0 && D.build >= animated(p).length;
  const extra = [];
  if (D.timerOn) {
    const clock = el("span", { className: "sclock" }), tick = () => { const t = Math.floor((Date.now() - D.started) / 1000); clock.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}` };
    tick(); D.tick = setInterval(tick, 1000); extra.push(clock);
  }
  if (D.deck.pages.some(q => q.note)) {
    const note = btn("โน้ต", () => { D.notes = !D.notes; note.setAttribute("aria-pressed", D.notes); sheet(); });
    note.dataset.s = "notes"; note.setAttribute("aria-pressed", !!D.notes); extra.push(note);
  }
  const sheet = () => { wrap.querySelector(".snote")?.remove(); if (D.notes && p?.note) { const n = el("div", { className: "snote", textContent: p.note }); n.setAttribute("data-noi18n", ""); wrap.append(n) } };
  D.host.replaceChildren(wrap, el("div", { className: "snav" }, prev, el("span", { textContent: `${D.at + 1} / ${D.deck.pages.length}` }), next, ...extra, write, out));
  if (!p) return exit();
  screen(p, wrap, stage, true);
  sheet(); autoTurn();
}
/* หน้าที่ตั้งเวลาไว้จะเลื่อนเอง (ไม่เลื่อนระหว่างเขียนทับ) */
function autoTurn() {
  clearTimeout(D.auto);
  const p = page(), me = D;
  if (p?.after && !D.writing) D.auto = setTimeout(() => { if (D === me && D.mode === "show" && page() === p) step(1) }, p.after * 1000);
}

/* ---------- แป้นพิมพ์ วาง และลากไฟล์ ---------- */
const typing = t => t?.closest?.("input,textarea,select,[contenteditable]:not([contenteditable=false])");
const busy = e => !D || !D.host.isConnected || D.host.hidden || !$("#lib").hidden || document.querySelector("dialog[open]") || typing(e.target);
function bind() {
  drop();
  /* ปุ่มดินสอมุมซ้าย: เปิดปิดแถบเครื่องมือเขียนทับสไลด์ เหมือนตอนเปิดรูปภาพ */
  /* ปุ่มดินสอเปิดปิดแถบเครื่องมือเหมือนทุกหน้า ถ้ากำลังเขียนทับอยู่ให้กลับมาแก้ไขก่อน */
  on($("#tLeft"), "click", () => { if (D && !D.host.hidden && D.writing && D.mode !== "show") { D.writing = false; D.editId = null; render() } }, true);
  on(document, "click", mainTool, true);
  on(window, "keydown", e => {
    if (busy(e)) return;
    const done = () => { e.preventDefault(); e.stopImmediatePropagation() }, k = e.key.toLowerCase();
    if (D.mode !== "edit") {
      if (e.key === "Escape") { if (D.writing) D.writing = false; else if (D.mode === "show") D.mode = D.from || "view"; else return; done(); return render() }
      /* เลือกของบนกระดานอยู่: ปุ่มลบเป็นของกระดาน ไม่ใช่ปุ่มย้อนหน้า */
      if (D.writing && !$("#selbar").hidden && (e.key === "Delete" || e.key === "Backspace")) return;
      const act = page()?.k === "a";
      if (e.key === "PageDown" || !act && (e.key === "ArrowRight" || e.key === " " || e.key === "Enter")) { done(); step(1) }
      else if (e.key === "PageUp" || !act && (e.key === "ArrowLeft" || e.key === "Backspace")) { done(); step(-1) }
      return;
    }
    if (!selected() && !e.ctrlKey && !e.metaKey) {
      const act_ = page()?.k === "a";
      if (e.key === "PageDown" || !act_ && e.key === "ArrowRight") { done(); return step(1) }
      if (e.key === "PageUp" || !act_ && e.key === "ArrowLeft") { done(); return step(-1) }
    }
    if (page()?.k !== "d") return;
    const sel = selected(), cmd = e.ctrlKey || e.metaKey;
    if (cmd && k === "z") { done(); e.shiftKey ? travel(D.redo, D.undo) : travel(D.undo, D.redo) }
    else if (cmd && k === "y") { done(); travel(D.redo, D.undo) }
    else if (cmd && k === "d" && sel) { done(); duplicate() }
    else if (sel && (e.key === "Delete" || e.key === "Backspace")) { done(); remove() }
    else if (sel && !sel.lock && e.key.startsWith("Arrow")) { done(); const n = e.shiftKey ? 20 : 2; edit(q => { q.x += e.key === "ArrowRight" ? n : e.key === "ArrowLeft" ? -n : 0; q.y += e.key === "ArrowDown" ? n : e.key === "ArrowUp" ? -n : 0 }) }
    else if (sel && e.key === "Escape") { done(); select(null) }
  }, true);
  /* คัดลอก/ตัดชิ้นที่เลือกด้วยแป้นพิมพ์: ฝากรหัสไว้ในคลิปบอร์ดของเครื่อง จะได้ไม่ชนกับการวางรูปหรือข้อความจากแอปอื่น */
  for (const name of ["copy", "cut"]) on(window, name, e => {
    if (busy(e) || D.mode !== "edit" || !selected()) return;
    copyClip(); e.clipboardData.setData("text/plain", "xstage-el:" + CLIP.el.id);
    e.preventDefault(); e.stopImmediatePropagation();
    if (name === "cut") remove(); else toolbar();
  }, true);
  on(window, "paste", e => {
    if (busy(e) || D.mode !== "edit" || page()?.k !== "d") return;
    if (CLIP && e.clipboardData?.getData("text/plain") === "xstage-el:" + CLIP.el.id) { e.preventDefault(); e.stopImmediatePropagation(); return pasteClip() }
    const file = [...e.clipboardData?.files || []].find(f => f.type.startsWith("image/")), value = e.clipboardData?.getData("text/plain")?.trim();
    if (!file && !value) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (file) addImage(file); else addText(value);
  }, true);
  on(window, "drop", e => {
    if (!D || D.mode !== "edit" || page()?.k !== "d" || !$("#lib").hidden || !D.host.contains(e.target)) return;
    const files = [...e.dataTransfer?.files || []].filter(f => f.type.startsWith("image/"));
    if (!files.length) return;
    e.preventDefault(); e.stopImmediatePropagation(); $("#drop").hidden = true;
    addImage(files[0]);
  }, true);
}

/* ---------- คลิปบอร์ดของชิ้นบนหน้า (ใช้ข้ามชิ้นงานได้ขณะเปิดแอป) ---------- */
let CLIP = null;
function copyClip() {
  const e = selected(); if (!e) return null;
  const key = e.p?.startsWith("img:") ? e.p.slice(4) : "";
  CLIP = { el: JSON.parse(JSON.stringify(e)), key, src: key ? D.img[key] : "", from: page().id };
  return CLIP;
}
function pasteClip() {
  if (!CLIP || !onDesign()) return;
  if (CLIP.key) D.img[CLIP.key] = CLIP.src;
  const shift = CLIP.from === page().id ? 30 : 0;
  add({ ...JSON.parse(JSON.stringify(CLIP.el)), id: uid(), x: CLIP.el.x + shift, y: CLIP.el.y + shift });
}
const STYLE_KEYS = ["color", "size", "bold", "italic", "underline", "align", "lh", "font", "fill", "stroke", "op", "shadow", "fx"];
/* คัดลอกรูปแบบ: ใช้กับชิ้นชนิดเดียวกันที่แตะถัดไปครั้งเดียว */
function paintStyle(target) {
  const from = D.paint; if (!from || from.id === target.id || from.t !== target.t) return;
  D.paint = null;
  edit(q => { for (const k of STYLE_KEYS) { if (k === "size" && from.t === "shape" && q.text === undefined) continue; if (from[k] === undefined) { if (["op", "shadow", "fx", "lh", "font", "italic", "underline"].includes(k)) delete q[k] } else q[k] = from[k] } });
}

/* ---------- ค้นหาและแทนที่ ---------- */
const textsOf = p => p.k === "a" ? p.items.flatMap(i => ["a", "b", "c", "d", "e"].filter(k => i[k]).map(k => ({ get: () => i[k], set: v => i[k] = v.slice(0, 200) }))) : p.els.flatMap(e => e.t === "table" ? e.rows.flatMap((r, i) => r.map((c, j) => ({ id: e.id, get: () => e.rows[i][j], set: v => e.rows[i][j] = v.slice(0, 200) }))) : typeof e.text === "string" ? [{ id: e.id, get: () => e.text, set: v => e.text = v.slice(0, 4000) }] : []);
function findDialog(last = "", to = "") {
  wform("ค้นหาและแทนที่", [["find", "ค้นหา", last], ["to", "แทนที่ด้วย", to]], [["ปิด"],
    ["แทนที่ทั้งหมด", v => {
      if (!D || !v.find) return;
      const hits = D.deck.pages.flatMap(textsOf).filter(t => t.get().includes(v.find));
      if (!hits.length) return toast("ไม่พบคำที่ค้นหา");
      change(() => { for (const t of D.deck.pages.flatMap(textsOf)) if (t.get().includes(v.find)) t.set(t.get().split(v.find).join(v.to)); D.sel = null });
      toast("แทนที่แล้ว " + hits.length + " จุด");
    }],
    ["ค้นหาถัดไป", v => {
      if (!D || !v.find) return;
      const n = D.deck.pages.length, low = v.find.toLowerCase();
      for (let i = 1; i <= n; i++) {
        const at_ = (D.at + i) % n, hit = textsOf(D.deck.pages[at_]).find(t => t.get().toLowerCase().includes(low));
        if (hit) { D.at = at_; D.sel = hit.id || null; D.try = false; render(); return findDialog(v.find, v.to) }
      }
      toast("ไม่พบคำที่ค้นหา"); findDialog(v.find, v.to);
    }, true]]);
}

/* ---------- รายการชิ้นในหน้า ---------- */
const KIND_NAME = { text: "ข้อความ", img: "รูปภาพ", emoji: "อิโมจิ", shape: "รูปทรง", table: "ตาราง", chart: "แผนภูมิ" };
const small = (label, title, run) => { const b = btn(label, run); b.title = b.ariaLabel = title; return b };
function selectPane() {
  const p = page(); if (p?.k !== "d") return;
  const rows = [...p.els].reverse().map(e => {
    const words = e.t === "emoji" ? e.ch : e.t === "table" ? e.rows[0].join(" | ") : e.t === "chart" ? e.title : e.t === "img" ? e.alt : e.text;
    const name = btn("", () => { D.sel = e.id; D.ctx = null; toolbar(); overlay(); selectPane() });
    const word = el("span", { textContent: words ? " · " + String(words).split("\n")[0].slice(0, 30) : "" }); word.setAttribute("data-noi18n", "");
    name.append(el("b", { textContent: KIND_NAME[e.t] }), word); name.dataset.pick = e.id; name.setAttribute("aria-pressed", D.sel === e.id);
    const move = by => { D.sel = e.id; order(by); selectPane() };
    return el("div", { className: "sline" }, name, small("▲", "ขึ้นหน้า", () => move(1)), small("▼", "ลงหลัง", () => move(-1)),
      small(e.lock ? "🔒" : "🔓", e.lock ? "ปลดล็อก" : "ล็อก", () => { D.sel = e.id; edit(q => { if (q.lock) delete q.lock; else q.lock = true }); selectPane() }),
      small("🗑", "ลบ", () => { D.sel = e.id; remove(); selectPane() }));
  });
  panel("ชิ้นในหน้า", rows.length ? el("div", { className: "slist" }, ...rows) : el("p", { className: "lnote", textContent: "หน้านี้ยังไม่มีชิ้น" })).classList.add("sdrawer");
}

/* ---------- ท้ายกระดาษ เลขหน้า วันที่ และสัญลักษณ์ ---------- */
const FOOT = ["foot", "pnum", "pdate"];
const today = () => new Date().toLocaleDateString(en() ? "en-GB" : "th-TH", { year: "numeric", month: "long", day: "numeric" });
function footerDialog() {
  const all = D.deck.pages.filter(p => p.k === "d"), now = k => all.flatMap(p => p.els).find(e => e.ph === k);
  wform("ท้ายกระดาษและเลขหน้า (ใส่ทุกหน้า)", [["foot", "ข้อความท้ายกระดาษ", now("foot")?.text || ""], ["num", "เลขหน้า", !!now("pnum")], ["date", "วันที่", !!now("pdate")]], [["ยกเลิก"], ["ตกลง", v => {
    if (!D) return;
    change(() => {
      D.deck.pages.forEach((p, i) => {
        if (p.k !== "d") return;
        p.els = p.els.filter(e => !FOOT.includes(e.ph));
        const line = (ph_, value, x, w, align) => p.els.push({ id: uid(), t: "text", x, y: 664, w, h: 38, text: value, ph: ph_, size: 28, color: dark(p) ? "#e2e8f0" : "#475569", align });
        if (v.date) line("pdate", today(), 40, 330, "left");
        if (v.foot) line("foot", v.foot, 390, 500, "center");
        if (v.num) line("pnum", String(i + 1), 1090, 150, "right");
      });
      D.sel = null;
    });
  }, true]]);
}
const SYMBOLS = "+ − × ÷ = ≠ < > ≤ ≥ ± √ π ° % ½ ⅓ ¼ ¾ → ← ↑ ↓ ⇒ • ★ ✓ ✗ ○ ● □ △ ฿ ฯ ๆ “ ” ‘ ’ … ๐ ๑ ๒ ๓ ๔ ๕ ๖ ๗ ๘ ๙".split(" ");
function symbolPanel() {
  const target = selected()?.t === "text" ? selected().id : "";
  const grid = el("div", { className: "sgrid semo" }, ...SYMBOLS.map(c => sheetButton("sym-" + c, c, () => {
    const e = page()?.k === "d" && page().els.find(q => q.id === target);
    if (e) { D.sel = e.id; edit(q => q.text = (q.text + c).slice(0, 4000)) } else if (onDesign()) add(label_(c, 120, 260));
  }, "1.6rem")));
  panel("สัญลักษณ์", grid).classList.add("sdrawer");
}

/* ---------- ตารางและแผนภูมิ ---------- */
function tableDialog(e) {
  const text = e ? e.rows.map(r => r.join(" | ")).join("\n") : "หัวข้อ | รายละเอียด | หมายเหตุ\n | | \n | | ";
  wform("ตาราง", [["text", "แถวละบรรทัด คั่นช่องด้วย |", text, "area"], ["head", "แถวแรกเป็นหัวตาราง", e ? e.head : true]], [["ยกเลิก"], ["ตกลง", v => {
    if (!D) return;
    const rows = tableRows(v.text.split("\n").slice(0, 15).map(line => line.split("|").map(c => c.trim())));
    if (e) { D.sel = e.id; return edit(q => Object.assign(q, { rows, head: v.head })) }
    if (!onDesign()) return;
    const h = Math.min(560, rows.length * 80);
    add({ id: uid(), t: "table", ...spot(1040, h), y: Math.round((H - h) / 2), rows, head: v.head, size: rows.length > 7 ? 28 : 36, color: "#17213a", fill: "#c7d2fe" });
  }, true]]);
}
function chartDialog(e) {
  const text = e ? e.data.map(d => d.join(", ")).join("\n") : "ข้อมูล ก, 12\nข้อมูล ข, 18\nข้อมูล ค, 9";
  wform("แผนภูมิ", [["title", "ชื่อแผนภูมิ", e?.title || ""], ["kind", "ชนิด", e?.kind || "column", Object.entries(CHARTS)], ["text", "บรรทัดละรายการ: ชื่อ, จำนวน", text, "area"]], [["ยกเลิก"], ["ตกลง", v => {
    if (!D) return;
    const data = chartData(v.text.split("\n").map(line => line.trim()).filter(Boolean).map(line => { const m = /^(.*?)[\s,|=:]+(-?[\d๐-๙]+(?:\.[\d๐-๙]+)?)$/.exec(line); return m ? [m[1].trim(), +m[2].replace(/[๐-๙]/g, d => "๐๑๒๓๔๕๖๗๘๙".indexOf(d))] : [line, 0] }));
    const next = { title: v.title, kind: v.kind, data };
    if (e) { D.sel = e.id; return edit(q => Object.assign(q, next)) }
    if (!onDesign()) return;
    add({ id: uid(), t: "chart", ...spot(900, 520), y: 140, color: ink_(), fill: "#4338ca", ...next });
  }, true]]);
}

/* ---------- เขียนทับ ---------- */
const startWriting = () => { endEdit(); closePanel(); toolsShow(true); D.writing = true; D.editId = null; D.sel = null; D.try = false; render() };
const stopWriting = () => { D.editId = page()?.id; D.writing = false; D.mode = "edit"; render() };
/* แถบเครื่องมือหลักชุดเดียวกับสมุดบันทึก: เลือกเครื่องมือเขียน = เขียนทับสไลด์ เลือกลูกศร = กลับไปแก้ไขชิ้นบนสไลด์ */
function mainTool(e) {
  if (!D || D.host.hidden || D.mode === "show" || !$("#lib").hidden) return;
  const b = e.target.closest?.("#tools button, #more button"); if (!b) return;
  const own = () => { e.preventDefault(); e.stopImmediatePropagation() };
  if (b.id === "savepdf") { own(); return printDeck() }
  if (b.id === "tpane") { own(); D.fold = !D.fold; return render() }
  if (b.id === "prev" || b.id === "next") { if (!D.writing) { own(); step(b.id === "next" ? 1 : -1) } return }
  if (b.id === "undo" || b.id === "redo") { if (!D.writing) { own(); b.id === "undo" ? travel(D.undo, D.redo) : travel(D.redo, D.undo) } return }
  const tool_ = b.dataset.tool;
  if (tool_ === "move") { if (D.mode !== "edit") stopWriting(); return }
  if (!D.writing && (tool_ || ["addimg", "truler", "clear"].includes(b.id))) startWriting();
}
/* เลขหน้าและปุ่มที่ใช้กับสไลด์ไม่ได้ */
function mainState() {
  const me = D;
  queueMicrotask(() => {
    if (D !== me || !D?.deck.pages.length) return;
    for (const id of ["#paper", "#save", "#treplay"]) $(id) && ($(id).disabled = true);
    if (D.mode === "show") { $("#prev").disabled = $("#next").disabled = false; return }
    $("#pno").textContent = `${D.at + 1}/${D.deck.pages.length}`;
    $("#prev").disabled = D.at <= 0; $("#next").disabled = D.at >= D.deck.pages.length - 1;
  });
}
const mainRestore = () => { for (const id of ["#paper", "#save", "#treplay", "#prev", "#next"]) $(id) && ($(id).disabled = false) };
function draw(name) {
  if (!D.writing) { endEdit(); closePanel(); toolsShow(true); D.writing = true; D.editId = null; D.sel = null; D.try = false; D.tab = "draw"; render() }
  setTool(name); showDraw(true); toolbar();
}

/* ---------- สีธีมและแบบอักษรทั้งชิ้น ---------- */
const lum = c => { const m = /^#([0-9a-f]{6})$/i.exec(c); if (!m) return 255; const n = parseInt(m[1], 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 };
function applyTheme([bg, ink, ac, soft]) {
  change(() => {
    for (const p of D.deck.pages) {
      if (p.k !== "d") continue;
      if (!p.bg?.startsWith("img:")) p.bg = bg;
      const solid = [];
      for (const e of p.els) {
        if (e.t === "shape") {
          /* สีอ่อนของเดิมเป็นสีอ่อนของธีม สีเข้มเป็นสีเน้น */
          if (e.fill !== "none") e.fill = lum(e.fill) > 185 ? soft : ac;
          if (e.stroke !== "none") e.stroke = ac;
          if (e.text !== undefined) e.color = dark({ bg: e.fill }) ? "#ffffff" : "#17213a";
          solid.push(e);
        } else if (e.t === "text") {
          const cx = e.x + e.w / 2, cy = e.y + e.h / 2, under = [...solid].reverse().find(s => s.fill !== "none" && cx > s.x && cx < s.x + s.w && cy > s.y && cy < s.y + s.h);
          e.color = !under ? ink : under.fill === ac ? (dark({ bg: ac }) ? "#ffffff" : "#17213a") : ink;
        } else if (e.t === "table") { e.fill = soft; e.color = lum(bg) < 120 ? "#17213a" : e.color }
        else if (e.t === "chart") { e.color = ink; e.fill = ac }
      }
    }
    D.sel = null;
  });
}
function themePanel() {
  const grid = el("div", { className: "sgrid" }, ...XTemplates.THEMES.map(({ name, colors }, i) => {
    const b = btn(name, () => { closePanel(); applyTheme(colors) }, "sstyle"); b.style.background = colors[0]; b.style.color = colors[1]; b.style.borderLeft = "14px solid " + colors[2]; b.dataset.theme = i; return b;
  }));
  panel("สีธีมทั้งชิ้น", el("p", { className: "lnote", textContent: "เปลี่ยนพื้นหลัง ตัวหนังสือ และรูปทรงทุกหน้า กดเลิกทำได้" }), grid).classList.add("sdrawer");
}
const FONT_LABEL = { "": "ค่าเริ่มต้น", serif: "มีหัว", cursive: "ลายมือ", monospace: "พิมพ์ดีด" };
function deckFontPanel() {
  const names = ["", "serif", "cursive", "monospace", ...(window.XFonts ? XFonts.names() : [])];
  const grid = el("div", { className: "sgrid" }, ...names.map(f => {
    const b = btn(FONT_LABEL[f] || f, () => { closePanel(); change(() => { for (const p of D.deck.pages) for (const e of p.els || []) if (e.t === "text") { if (f) e.font = f; else delete e.font } }) });
    if (f) b.style.fontFamily = `"${f}",${f}`; if (FONT_LABEL[f] === undefined) b.setAttribute("data-noi18n", ""); b.dataset.font = f || "default"; return b;
  }));
  panel("แบบอักษรทั้งชิ้น", grid).classList.add("sdrawer");
}

/* ---------- ตัวอย่างการเปลี่ยนหน้าและแอนิเมชัน ---------- */
function replay(node, name, dur) {
  node.classList.remove(name); void node.offsetWidth;
  if (dur) node.style.animationDuration = dur + "s";
  node.classList.add(name);
  node.addEventListener("animationend", () => { node.classList.remove(name); node.style.animationDuration = "" }, { once: true });
}
function previewTrans() { const p = page(); if (D.fit && p?.k === "d" && p.tr !== "none") replay(D.fit, "str-" + (p.tr || "fade"), p.dur) }
function previewAnims(only) {
  const p = page(); if (!D.page || p?.k !== "d") return;
  animated(p).filter(e => !only || e.id === only).forEach((e, i) => {
    const n = D.page.querySelector(`[data-el="${e.id}"]`); if (!n) return;
    n.style.visibility = "hidden";
    setTimeout(() => { n.style.visibility = ""; replay(n, "sin-" + e.anim) }, 60 + i * 450);
  });
}
function timingDialog() {
  const p = page(); if (p?.k !== "d") return;
  wform("จังหวะการเปลี่ยนหน้า", [["dur", "ความเร็ว", String(p.dur || .35), SPEEDS], ["after", "เลื่อนหน้าเองเมื่อครบ", String(p.after || 0), [["0", "ไม่เลื่อนเอง"], ["3", "3 วินาที"], ["5", "5 วินาที"], ["10", "10 วินาที"], ["15", "15 วินาที"], ["30", "30 วินาที"], ["60", "1 นาที"], ["180", "3 นาที"], ["300", "5 นาที"]]], ["all", "ใช้กับทุกหน้า", false]], [["ยกเลิก"], ["ตกลง", v => {
    if (!D) return;
    change(() => { for (const q of v.all ? D.deck.pages : [page()]) { if (+v.dur === .35) delete q.dur; else q.dur = +v.dur; if (+v.after) q.after = +v.after; else delete q.after } });
  }, true]]);
}

/* ---------- โน้ตผู้บรรยาย ตรวจทาน และมุมมองภาพรวม ---------- */
function notePanel() {
  const p = page(); if (!p) return;
  const box = el("textarea", { value: p.note || "", maxLength: 2000, placeholder: "ข้อความช่วยจำ เห็นเฉพาะเมื่อกดปุ่มโน้ตขณะนำเสนอ" }); box.setAttribute("aria-label", "โน้ตผู้บรรยาย");
  let before = null;
  box.oninput = () => { before ??= snap(); if (box.value) p.note = box.value; else delete p.note; save() };
  box.onchange = () => { if (before) { push(before); before = null; toolbar() } };
  panel("โน้ตผู้บรรยาย · หน้า " + (D.at + 1), box).classList.add("sdrawer");
}
const pageWords = p => textsOf(p).map(t => t.get().trim()).filter(Boolean);
const wordCount = list => { const seg = new Intl.Segmenter("th", { granularity: "word" }); return list.reduce((a, s) => a + [...seg.segment(s)].filter(w => w.isWordLike).length, 0) };
const jump = i => { closePanel(); D.at = i; D.sel = null; D.try = false; render() };
const jumpLine = (i, label, detail) => { const b = btn("", () => jump(i)); b.append(el("b", { textContent: label }), el("span", { textContent: detail })); b.dataset.jump = i; return el("div", { className: "sline" }, b) };
function auditPanel() {
  const found = [];
  D.deck.pages.forEach((p, i) => {
    const say = what => found.push(jumpLine(i, "หน้า " + (i + 1) + " ", what));
    if (p.k === "a") { if (!XLesson.playable(p, D.img)) say("กิจกรรมยังกรอกไม่ครบ เล่นไม่ได้"); return }
    if (blankPage(p)) say("หน้าว่าง");
    if (p.els.some(e => e.t === "img" && !e.alt)) say("รูปยังไม่มีคำอธิบาย");
    if (p.els.some(e => e.t === "text" && e.text && !FOOT.includes(e.ph) && e.size < 28)) say("ตัวหนังสือเล็ก นักเรียนหลังห้องอาจอ่านไม่เห็น");
    if (wordCount(pageWords(p)) > 60) say("ข้อความมากเกินหนึ่งหน้า");
    if (p.els.some(e => e.x + e.w < 0 || e.y + e.h < 0 || e.x > W || e.y > H)) say("มีชิ้นอยู่นอกหน้า");
  });
  panel("ตรวจความพร้อม", found.length ? el("div", { className: "slist" }, ...found) : el("p", { className: "lnote", textContent: "ไม่พบจุดที่ต้องแก้" })).classList.add("sdrawer");
}
function statsPanel() {
  const pages = D.deck.pages, els = pages.flatMap(p => p.els || []), row = (name, n) => el("p", { textContent: name + " " + n });
  panel("สถิติของชิ้นงาน", row("จำนวนหน้า", pages.length), row("หน้ากิจกรรม", pages.filter(p => p.k === "a").length), row("หน้าที่ซ่อน", pages.filter(p => p.hide).length),
    row("จำนวนคำ", wordCount(pages.flatMap(pageWords))), row("รูปภาพ", els.filter(e => e.t === "img").length)).classList.add("sdrawer");
}
function speakPage() {
  const s = window.speechSynthesis; if (!s) return toast("เครื่องนี้อ่านออกเสียงไม่ได้");
  if (D.speaking) { D.speaking = null; s.cancel(); return toolbar() }
  const p = page(), text = [...pageWords(p)].join("\n");
  if (!text) return toast("หน้านี้ยังไม่มีข้อความ");
  s.cancel();
  const u = new SpeechSynthesisUtterance(text), me = D; u.lang = /[ก-๙]/.test(text) ? "th-TH" : "en-US"; u.rate = .9;
  u.onend = u.onerror = () => { if (me.speaking === u) { me.speaking = null; if (D === me) toolbar() } };
  D.speaking = u; s.speak(u); toolbar();
}
function sorterPanel() {
  /* กดปุ่มเดิมซ้ำ กลับไปหน้าทำงาน */
  if (D.host.querySelector(".spanel.stall.sview")) return closePanel();
  const grid = el("div", { className: "sgrid stpls" }, ...D.deck.pages.map((p, i) => {
    const shot = el("span", { className: "sshot" }), b = el("button", { type: "button", className: "stpl", onclick: () => jump(i) }, shot, el("span", { className: "scap" }, el("b", { textContent: "หน้า " + (i + 1) }), ...(p.hide ? [el("i", { textContent: "ซ่อน" })] : [])));
    b.dataset.jump = i; b.setAttribute("aria-pressed", i === D.at);
    requestAnimationFrame(() => { if (shot.clientWidth) shot.replaceChildren(fitted(pageNode(p, D.img), shot.clientWidth)) });
    return b;
  }));
  const box = panel("เรียงหน้า", grid); box.classList.add("stall"); inPage(box);
}
/* มุมมองทั้งชิ้นงาน: เต็มพื้นที่ทำงานเดิม แถบเครื่องมือยังอยู่ ไม่ใช่หน้าต่างเด้งทับ */
function inPage(box) {
  const body = D.host.querySelector(".sbody");
  box.classList.remove("sdock", "sdrawer"); box.parentNode.classList.remove("docked");
  if (body) { box.classList.add("sview"); body.append(box) } else D.host.append(box);
  return box;
}
function outlinePanel() {
  if (D.host.querySelector(".spanel.soutline.sview")) return closePanel();
  const box = panel("โครงร่าง", el("div", { className: "slist" }, ...D.deck.pages.map((p, i) => {
    const line = jumpLine(i, i + 1 + ". " + titleOf(p, i), "");
    const rest = p.k === "d" ? pageWords(p).slice(1).join(" · ").slice(0, 140) : "";
    const span = line.querySelector("span"); span.textContent = rest ? " — " + rest : ""; line.querySelector("button").setAttribute("data-noi18n", "");
    return line;
  }))); box.classList.add("soutline"); inPage(box);
}
const ZOOMS = [1, 1.25, 1.6, 2, 3];
function setZoom(by) {
  const i = Math.max(0, ZOOMS.indexOf(D.zoom || 1));
  D.zoom = by ? ZOOMS[clamp(i + by, 0, ZOOMS.length - 1)] : 1;
  D.stage.classList.toggle("zoomed", D.zoom > 1); D.fit = null; fitStage(); toolbar();
}

/* ---------- รูปภาพและทั้งชิ้นงาน ---------- */
function filterPanel() {
  const e = selected(); if (!e) return;
  choices("ปรับสีรูป", [["", "ต้นฉบับ"], ...Object.entries(FILTERS).map(([k, v]) => [k, v[0]])], e.fx || "", v => edit(q => { if (v) q.fx = v; else delete q.fx }));
}
function altDialog(e) {
  wform("คำอธิบายรูป", [["alt", "อธิบายสิ่งที่เห็นในรูป", e.alt || ""]], [["ยกเลิก"], ["ตกลง", v => { if (!D) return; D.sel = e.id; edit(q => { if (v.alt) q.alt = v.alt.slice(0, 300); else delete q.alt }) }, true]]);
}
async function copyDeck() {
  endEdit(); closePanel(); flush();
  const me = D, x = me.x, rec = record();
  const y = newEntry("cards", autoName(x.name), { media: x.media, items: [], words: [...(x.words || [])], count: me.deck.pages.length, rev: Date.now() });
  if (x.g) y.g = x.g; else delete y.g;
  await docPut(y.fid, { ...rec, rev: y.rev });
  navKeep(); changed(); libRender();
  Object.assign(trail[ti], { doc: y.fid, name: y.name }); drawTabs();
  toast("ทำสำเนาแล้ว กำลังเปิดสำเนา");
}

/* ---------- พิมพ์ / PDF ---------- */
async function printDeck() {
  endEdit(); closePanel();
  const me = D, parts = [];
  for (const p of me.deck.pages) {
    if (p.k === "d") { parts.push(el("div", { className: "spw" }, pageNode(p, me.img))); continue }
    const sheet = await XLesson.sheet(p, me.img, me.x.name);
    if (sheet) { sheet.style.breakAfter = "page"; parts.push(sheet) }
    if (D !== me) return;
  }
  if (!parts.length) return walert("ยังไม่มีหน้าที่พิมพ์ได้");
  $("#printbox")?.remove();
  const land = el("style", { textContent: "@media print{@page{size:A4 landscape;margin:15mm}}" });
  const box = el("div", { id: "printbox", className: "sprint" }, ...parts);
  box.append(land); document.body.append(box); document.body.classList.add("printing");
  const done = () => { box.remove(); document.body.classList.remove("printing") };
  addEventListener("afterprint", done, { once: true });
  await Promise.all([...box.querySelectorAll("img")].map(n => n.decode().catch(() => {})));
  setTimeout(() => window.print(), 50); setTimeout(done, 60000);
}

/* ---------- ส่งออกเป็นหน้าเว็บ: ไฟล์ HTML ไฟล์เดียว เปิดในเบราว์เซอร์หรือนำไปวางบนเว็บโฮสต์ได้ ---------- */
/* ทำงานในไฟล์ที่ส่งออก จึงห้ามอ้างอะไรนอกตัวฟังก์ชัน และใส่ข้อความด้วย textContent เท่านั้น */
function webPlayer() {
  "use strict";
  const doc = document, secs = [...doc.querySelectorAll("section")];
  const fit = () => doc.querySelectorAll(".fit").forEach(f => { const k = f.clientWidth / 1280; f.firstElementChild.style.transform = "scale(" + k + ")"; f.style.height = 720 * k + "px" });
  addEventListener("resize", fit); fit();
  const to = n => n && n.scrollIntoView({ behavior: "smooth" }), at = i => to(secs[Math.max(0, Math.min(secs.length - 1, i))]);
  doc.addEventListener("click", e => {
    const n = e.target.closest("[data-link]"); if (!n) return;
    const l = n.dataset.link, i = secs.indexOf(n.closest("section"));
    if (l === "next") at(i + 1); else if (l === "prev") at(i - 1); else if (l === "first") at(0); else if (l === "last") at(secs.length - 1);
    else if (l.startsWith("page:")) to(doc.getElementById("p-" + l.slice(5)));
    else if (/^https?:\/\//.test(l)) open(l, "_blank", "noopener");
  });
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(list => list.forEach(v => {
      if (!v.isIntersecting) return; io.unobserve(v.target);
      v.target.querySelectorAll("[data-anim]").forEach((n, i) => setTimeout(() => { n.classList.remove("swait"); n.classList.add("sin-" + n.dataset.anim) }, i * 300));
    }), { threshold: .3 });
    secs.forEach(s => { const list = s.querySelectorAll("[data-anim]"); if (list.length) { list.forEach(n => n.classList.add("swait")); io.observe(s) } });
  }
  const h = (tag, cls, text, ...kids) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; n.append(...kids.filter(Boolean)); if (tag === "button") n.type = "button"; return n };
  const press = (cls, text, fn) => { const b = h("button", cls, text); b.onclick = fn; return b };
  const mix = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t } return a };
  const pic = it => { if (!it.pic) return null; if (it.pic.startsWith("data:image/")) { const n = h("img", "pic"); n.src = it.pic; n.alt = ""; return n } return h("span", "pic", it.pic) };
  const face = it => [pic(it), it.a ? h("span", "", it.a) : null];
  const show = (box, ...kids) => box.replaceChildren(...kids.filter(Boolean));
  /* ทีละข้อ นับคะแนน */
  function rounds(box, items, draw) {
    let order = mix(items), i = 0, score = 0;
    const step = () => {
      if (i >= order.length) return show(box, h("p", "msg", "จบแล้ว ตอบถูก " + score + " จาก " + order.length + " ข้อ"), press("main", "เล่นอีกครั้ง", () => { order = mix(items); i = score = 0; step() }));
      const msg = h("p", "msg"), next = press("main", "ข้อต่อไป ›", () => { i++; step() }); next.hidden = true;
      let done = false;
      const answer = ok => { if (done) return false; done = true; if (ok) score++; msg.textContent = ok ? "ถูกต้อง" : "ยังไม่ถูก"; next.hidden = false; return true };
      show(box, h("p", "count", (i + 1) + " / " + order.length), ...draw(order[i], answer), msg, next);
    };
    step();
  }
  const choose = (question, head, right, wrong, answer) => {
    const row = h("div", "choices");
    for (const c of mix([right, ...wrong])) { const b = press("tile", c, () => { if (!answer(c === right)) return; b.classList.add(c === right ? "ok" : "no"); [...row.children].forEach(q => { if (q.textContent === right) q.classList.add("ok") }) }); row.append(b) }
    return [head, question ? h("p", "q", question) : null, row];
  };
  const games = {
    quiz: (box, d) => rounds(box, d.items, (it, answer) => choose(it.a, pic(it), it.b, it.wrong, answer)),
    mole: (box, d) => rounds(box, d.items, (it, answer) => choose(it.b || (it.pic ? "" : "แตะคำว่า " + it.a), pic(it), it.a, mix([...new Set(d.items.map(q => q.a).filter(a => a !== it.a))]).slice(0, 2), answer)),
    tf: (box, d) => rounds(box, d.items, (it, answer) => {
      const row = h("div", "choices");
      [[true, "✓ ถูก"], [false, "✗ ผิด"]].forEach(([say, label]) => { const b = press("tile", label, () => { if (answer(say === it.truth)) b.classList.add(say === it.truth ? "ok" : "no") }); row.append(b) });
      return [pic(it), h("p", "q", it.a), row];
    }),
    order: (box, d) => rounds(box, d.items, (it, answer) => {
      const slot = h("div", "slot"), bank = h("div", "bank"), used = [], join = d.type === "spell" ? "" : " ";
      for (const t of mix(it.parts)) {
        const b = press("tile", t, () => {
          b.hidden = true; used.push([t, b]); const chip = press("tile", t, () => { if (chip.dataset.done) return; used.splice(used.findIndex(u => u[1] === b), 1); chip.remove(); b.hidden = false }); slot.append(chip);
          if (used.length === it.parts.length) { const ok = used.map(u => u[0]).join(join) === it.parts.join(join); if (answer(ok)) { slot.classList.add(ok ? "ok" : "no"); slot.querySelectorAll("button").forEach(c => c.dataset.done = 1); if (!ok) slot.after(h("p", "q", it.parts.join(join))) } }
        });
        bank.append(b);
      }
      return [pic(it), d.type === "spell" && it.b ? h("p", "q", it.b) : null, slot, bank];
    }),
    pairs: (box, d) => {
      const items = mix(d.items).slice(0, 10);
      let first = null, left = items.length;
      const msg = h("p", "msg"), cols = [h("div", "col"), h("div", "col")];
      const card = (k, right, kids) => {
        const b = press("tile", null, () => {
          if (b.classList.contains("ok")) return;
          if (!first || first.right === right) { if (first) first.b.classList.remove("on"); first = { k, right, b }; b.classList.add("on"); return }
          const ok = first.k === k, other = first.b; first = null; other.classList.remove("on");
          if (ok) { b.classList.add("ok"); other.classList.add("ok"); msg.textContent = --left ? "ถูกต้อง" : "ครบทุกคู่แล้ว" }
          else { msg.textContent = "ยังไม่ถูก"; [b, other].forEach(n => { n.classList.add("no"); setTimeout(() => n.classList.remove("no"), 500) }) }
        });
        b.append(...kids.filter(Boolean)); return b;
      };
      cols[0].append(...items.map((it, k) => card(k, false, it.b ? [pic(it), it.a ? h("span", "", it.a) : null] : [it.a ? h("span", "", it.a) : pic(it)])));
      cols[1].append(...mix(items.map((it, k) => card(k, true, it.b ? [h("span", "", it.b)] : [pic(it) || h("span", "", it.a)]))));
      show(box, h("div", "pairs", null, ...cols), msg, press("main", "เล่นใหม่", () => games.pairs(box, d)));
    },
    sort: (box, d) => {
      const groups = [...new Set(d.items.map(i => i.b))], placed = groups.map(() => []);
      let queue = mix(d.items);
      const step = note => {
        const it = queue[0], row = h("div", "choices");
        groups.forEach((g, i) => { const b = press("tile bucket", null, () => { if (!it) return; if (it.b === g) { placed[i].push(it.a); queue.shift(); step() } else step("ยังไม่ถูก") }); b.append(h("b", "", g), h("small", "", placed[i].join(", "))); row.append(b) });
        show(box, h("p", "q", null, ...(it ? face(it) : [h("span", "", "ครบแล้ว")])), h("p", "msg", note || ""), row, it ? null : press("main", "เล่นอีกครั้ง", () => games.sort(box, d)));
      };
      step();
    },
    wheel: (box, d) => {
      let left = [...d.items], busy = false;
      const out = h("div", "big"), spin = press("main", "สุ่ม", () => {
        if (busy) return; if (!left.length) left = [...d.items];
        busy = true; let i = 0, pick = 0;
        const roll = () => {
          pick = Math.floor(Math.random() * left.length); show(out, ...face(left[pick]));
          if (++i < 18) return void setTimeout(roll, 40 + i * i);
          busy = false; if (d.down) left.splice(pick, 1);
        };
        roll();
      });
      out.textContent = "🎡"; show(box, out, spin);
    },
    boxes: (box, d) => {
      const order = mix(d.items), used = new Set();
      const grid = () => show(box, h("div", "boxes", null, ...order.map((it, i) => press("tile" + (used.has(i) ? " used" : ""), "🎁 " + (i + 1), () => {
        used.add(i);
        const reply = h("p", "q"), peek = it.b ? press("", "ดูคำตอบ", () => { reply.textContent = it.b; peek.hidden = true }) : null;
        show(box, h("div", "big", null, ...face(it)), reply, peek, press("main", "กลับไปเลือกกล่อง", grid));
      }))));
      grid();
    },
    cards: (box, d) => show(box, h("p", "count", "แตะการ์ดเพื่อเปิด"), h("div", "cards", null, ...d.items.map(it => {
      const front = [pic(it), it.b ? h("span", "", it.b) : null].filter(Boolean), back = face(it);
      let open = !front.length;
      const b = press("tile card", null, () => { open = !open; if (front.length) show(b, ...(open ? back : front)) });
      show(b, ...(front.length ? front : back)); return b;
    }))),
  };
  const KIND = { sentence: "order", spell: "order", match: "pairs", lines: "pairs", quiz: "quiz", mole: "mole", tf: "tf", sort: "sort", wheel: "wheel", boxes: "boxes" };
  doc.querySelectorAll("section.game").forEach(sec => {
    const d = JSON.parse(sec.querySelector("script").textContent);
    games[KIND[d.type] || "cards"](sec.querySelector(".play"), d);
  });
}
const WEB_CSS = `html{scroll-behavior:smooth}body{margin:0;background:#e9ecf3;font-family:'TH Sarabun New',Sarabun,Thonburi,sans-serif;color:#17213a}
main{max-width:1280px;margin:0 auto}section{display:block;background:#fff}section+section{margin-top:8px}.fit{position:relative;overflow:hidden}
.swait{visibility:hidden}[data-link]{cursor:pointer}
.game{padding:24px 16px 32px;text-align:center;font-size:22px}.game h2{margin:0 0 14px;font-size:34px}.play{max-width:760px;margin:0 auto;display:flex;flex-direction:column;align-items:center;gap:14px}
button{font:inherit;cursor:pointer;min-height:48px;padding:8px 18px;border:2px solid #d5dbe8;border-radius:14px;background:#fff;color:#17213a}[hidden]{display:none!important}
button.main{background:#4338ca;border-color:#4338ca;color:#fff;font-weight:700}
.tile{font-size:28px}.tile.on{border-color:#4338ca;background:#e0e7ff}.tile.ok{border-color:#16a34a;background:#dcfce7}.tile.no{border-color:#dc2626;background:#fee2e2}.tile.used{opacity:.45}
.choices,.bank,.slot{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;width:100%}.slot{min-height:68px;padding:10px;box-sizing:border-box;border:2px dashed #9aa5bd;border-radius:14px}.slot.ok{border-color:#16a34a}.slot.no{border-color:#dc2626}
.q,.msg{margin:0;font-size:30px;font-weight:700}.msg{min-height:1.5em}.count{margin:0;color:#64748b}.pic{display:block;font-size:72px;line-height:1.2}img.pic{max-width:100%;max-height:220px;margin:0 auto}
.pairs{display:grid;grid-template-columns:1fr 1fr;gap:10px 40px;width:100%}.col{display:flex;flex-direction:column;gap:10px}
.boxes,.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:12px;width:100%}.card{min-height:130px}.big{min-height:180px;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:48px;font-weight:700}
.bucket{display:flex;flex-direction:column;min-width:160px;min-height:110px}`;
const webEsc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
function webHTML(name, pages, img) {
  const pageCss = css.textContent.split("\n").filter(l => l.startsWith(".spage") || l.startsWith(".sin-") || l.startsWith(".sfade{") || l.startsWith("@keyframes s")).join("\n");
  let used = 0;
  const body = pages.map(p => {
    if (p.k === "d") {
      const node = pageNode(p, img);
      for (const e of p.els) if (e.anim) node.querySelector(`[data-el="${e.id}"]`)?.setAttribute("data-anim", e.anim);
      used++;
      return `<section id="p-${webEsc(p.id)}"><div class="fit">${node.outerHTML}</div></section>`;
    }
    const data = XLesson.webData(p, img);
    if (!data.ok) return "";
    used++;
    /* "<" ในข้อมูลเขียนเป็นรหัส จึงปิดแท็กสคริปต์ก่อนเวลาไม่ได้ */
    return `<section class="game" id="p-${webEsc(p.id)}"><h2>${webEsc(data.name)}</h2><div class="play"></div><script type="application/json">${JSON.stringify(data).replace(/</g, "\\u003c")}</scr` + `ipt></section>`;
  }).join("\n");
  if (!used) return "";
  return `<!doctype html>\n<html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${webEsc(name)}</title><style>${pageCss}\n${WEB_CSS}</style></head><body><main>\n${body}\n</main><script>(${webPlayer})()</scr` + `ipt></body></html>`;
}
function saveWeb(name, pages, img) {
  const html = webHTML(name, pages, img);
  if (!html) return walert("ยังไม่มีหน้าที่ส่งออกได้ กรอกเกมให้ครบหรือเพิ่มหน้าก่อน");
  const file = (name.replace(/[\\\/:*?"<>|]+/g, " ").trim() || "เว็บไซต์") + ".html", blob = new Blob([html], { type: "text/html" });
  /* iPad/iPhone: ใช้แผ่นแชร์ เลือก "บันทึกไปยังไฟล์" ได้ โดยไม่หลุดออกจากแอป */
  if (!APP && navigator.maxTouchPoints > 1 && navigator.canShare) { const f = new File([blob], file, { type: blob.type }); if (navigator.canShare({ files: [f] })) return void navigator.share({ files: [f] }).catch(e => { if (e.name !== "AbortError") download(file, blob) }) }
  download(file, blob); toast("ส่งออกเป็นหน้าเว็บแล้ว");
}
function exportWeb() { endEdit(); closePanel(); saveWeb(D.x.name, D.deck.pages.filter(p => !p.hide), D.img) }

/* ---------- ปกในคลังและการรวม ---------- */
const watch = new ResizeObserver(list => { for (const { target: c } of list) { const node = c.xpage; if (!c.isConnected || !node || !c.clientWidth) continue; /* เห็นทั้งสไลด์บนการ์ดแนวตั้ง */
  const k = Math.min(c.clientWidth / W, c.clientHeight / H), box = fitted(node, W * k); box.style.left = (c.clientWidth - W * k) / 2 + "px"; box.style.top = (c.clientHeight - H * k) / 2 + "px"; c.querySelector(".sfit")?.remove(); c.prepend(box) } });
function cover(c, x) {
  const t = DECKS[x.media];
  c.className = "cover deck";
  c.replaceChildren(el("b", { textContent: t.icon }), el("span", { className: "cbadge", textContent: t.name + " " + (x.count || 0) + " หน้า" }));
  docGet(x.fid).then(rec => {
    const lesson = rec?.pages?.[0]?.lesson, first = lesson?.deck && fix(lesson.deck).pages[0];
    if (!first || first.k !== "d" || !first.els.some(e => e.t !== "shape" && (e.t !== "text" || e.text))) return;
    c.xpage = pageNode(first, lesson.img || {}); c.querySelector(":scope>b")?.remove(); watch.observe(c);
  }).catch(() => {});
}
/* หน้ากิจกรรมจากสื่อเดี่ยว: อิโมจิแบบเดิม (x.pics) ย้ายมาอยู่กับข้อ */
function activityFrom(x, img) {
  const items = XLesson.itemsOf(x).map(it => {
    const v = { ...it }, old = x.pics && Object.hasOwn(x.pics, v.a) ? String(x.pics[v.a]) : "";
    if (v.p === undefined && old) { if (old.startsWith("data:image/")) { const key = uid(); img[key] = old; v.p = "img:" + key } else v.p = old }
    return v;
  });
  const media = XLesson.typeOf(x);
  while (items.length < XLesson.types[media].min) items.push({ a: "" });
  return { id: uid(), k: "a", media, items, ...Object.fromEntries(["sec", "n", "seed", "emo", "fx", "down", "diag"].filter(k => x[k] !== undefined).map(k => [k, x[k]])) };
}
async function upgrade(x, tool) {
  const rec = await docGet(x.fid);
  const img = { ...rec?.pages?.[0]?.lesson?.img }, first = activityFrom(x, img);
  const y = lib(x.fid); if (!y) return false;
  Object.assign(y, { media: "mixed", items: [], count: 1, t: Date.now(), rev: Date.now() });
  delete y.pics;
  await docPut(y.fid, { s: [], lesson: { img, deck: { pages: [first] } }, rev: y.rev });
  navKeep(); changed();
  return true;
}
async function merge(items, add) {
  const img = {}, pages = [];
  for (const x of items) {
    const rec = await docGet(x.fid).catch(() => null), lesson = rec?.pages?.[0]?.lesson;
    Object.assign(img, lesson?.img);
    if (lesson?.deck) {
      const ids = new Map(), made = fix(lesson.deck).pages.map(p => { const id = uid(); ids.set(p.id, id); return { ...p, id } });
      for (const p of made) for (const e of p.els || []) if (e.link?.startsWith("page:")) e.link = "page:" + ids.get(e.link.slice(5));
      pages.push(...made);
    }
  }
  const x = add("cards", { media: items[0].media, items: [], count: Math.min(80, pages.length), words: items.flatMap(q => q.words || []).slice(0, 200), rev: Date.now() });
  await docPut(x.fid, { s: [], lesson: { img, deck: { pages: pages.slice(0, 80) } }, rev: x.rev });
  return x;
}

/* ของจากร้านค้า: รูปโปร่งใสและอีโมจิลงในหน้าปัจจุบัน */
const ready = () => { if (!D) return false; if (page()?.k !== "d") { toast("เลือกหน้าสไลด์ก่อน"); return false } D.editId = page().id; if (D.mode !== "edit") { D.writing = false; D.mode = "edit"; render() } return true };
function addPicture(src, w, h) { if (!ready()) return; const key = uid(); D.img[key] = src; add({ id: uid(), t: "img", p: "img:" + key, ...spot(w, h) }) }
return { addPicture, addEmoji: ch => { if (ready()) addEmoji(ch) }, DECKS, TPL_MENU, INSERT_MENU, present: () => go("show"), at: () => D?.at || 0, goto: i => { if (D) jump(i) }, shots: () => D ? D.deck.pages.map(p => w => fitted(pageNode(p, D.img), w)) : [], openTool, upgrade, saveWeb, activityFrom, is: x => Object.hasOwn(DECKS, x?.media), open, close, reload, step, blankPage, ribbon, tab, act, besideItem, shelf, fix, cover, merge, get fid() { return D?.fid || null } };
})();
