/* ส่วนเสริมของแอป: บันทึกอัตโนมัติ, ＋ใหม่, แชร์, ไม้บรรทัด และตารางคำนวณในคลังเอกสาร */
(() => {
const css = document.createElement("style");
css.textContent = `
#ohold{overflow:visible}#pop{flex:0 1 auto;flex-wrap:wrap;justify-content:center;max-width:100%;row-gap:2px;box-sizing:border-box}
#pop:not(.nocolor) #colors{flex-wrap:wrap;justify-content:center;flex:0 1 auto;max-width:100%}
@media(max-width:600px){#pop{gap:6px;padding:3px 6px}#colors{gap:6px}}
@media(max-width:900px){#sprev{display:none}}
#tools button:disabled{opacity:.4}
/* แถบตัวเลือกเส้นลอยทับหน้ากระดาษ ไม่กันที่ว่างไว้ใต้แถบเครื่องมือ */
#opts{position:relative;z-index:9;height:0;min-height:0;padding:0;border:0;overflow:visible;background:transparent}
#ohold{position:absolute;left:0;right:0;top:4px;pointer-events:none;padding:0 6px}#ohold>*{pointer-events:auto;box-shadow:0 8px 24px #17213a33}
/* เอกสารและตารางมีริบบิ้นอยู่ด้านบน: ให้แถบตัวเลือกเส้นไปอยู่ด้านล่าง ไม่บังปุ่ม */
body.insheet #ohold,body.indoc #ohold{position:fixed;top:auto;bottom:calc(84px + env(safe-area-inset-bottom))}
#rule{position:absolute;z-index:5;width:1600px;height:72px;margin:-36px 0 0 -800px;box-sizing:border-box;background:#fff6c9d9;border-block:1px solid #8a7a2a;box-shadow:0 4px 14px #0003;touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none;color:#4a4010}
#rule svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#rule button{position:absolute;top:50%;transform:translate(-50%,-50%);min-width:46px;min-height:36px;padding:0 8px;border-radius:999px;border:1px solid #8a7a2a;background:#fff;color:#4a4010;box-shadow:none;font-size:14px}
#rule [data-r=rot]{left:calc(50% + 120px);cursor:alias;touch-action:none;width:46px;height:46px;font-size:20px}#rule [data-r=ang]{left:50%;min-width:64px}#rule [data-r=off]{left:calc(50% - 120px)}
#truler.on{background:#fff!important;color:var(--brand)!important}
/* ตาราง: กระดานเขียนใสวางทับ ใช้แถบขีดเขียนเดียวกับงานอื่น (เครื่องมือ “เลื่อน/กด” = ใช้ตาราง) */
body.insheet #center>#stage{position:absolute;inset:0;z-index:5;background:transparent;overflow:hidden;pointer-events:none;margin:0}
body.insheet #stage #bg,body.insheet #stage #web,body.insheet #stage #viewer,body.insheet #stage #typing{display:none!important}
body.insheet #stage #cv{pointer-events:auto}body.insheet #stage #cv.pass{pointer-events:none}
body.insheet #thumbs,body.insheet #tthumbs,body.insheet #pmenu,body.insheet #zoombar{display:none!important}
#xsheet{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;background:#fff;color:#201f1e;position:relative;font-size:13px}
#xsheet[hidden],#xsheet [hidden]{display:none!important}
#xsheet .xgap{position:absolute;background:#dfe4ee;pointer-events:none}#xsheet .xgap.h{box-shadow:inset 0 1px 0 #8b96ad,inset 0 -1px 0 #8b96ad}#xsheet .xgap.v{box-shadow:inset 1px 0 0 #8b96ad,inset -1px 0 0 #8b96ad}
#xsheet button,#xsheet select,#xsheet input{font:inherit;color:inherit}
#xsheet button{border:1px solid transparent;background:transparent;box-shadow:none;border-radius:4px;min-height:0;padding:0;cursor:pointer;line-height:1.2}
#xsheet svg.i{width:18px;height:18px}
.xtabs{flex:none;display:flex;gap:2px;overflow-x:auto;background:var(--navy2,#155e85);padding:3px 6px 0;scrollbar-width:none}
#xsheet .xtabs button{flex:none;color:#fff;padding:7px 12px;border-radius:5px 5px 0 0;font-size:13.5px}
#xsheet .xtabs button[aria-selected=true]{background:#f3f5fa;color:#0369a1;font-weight:700}
.xribbon{flex:none;display:flex;overflow-x:auto;background:#f3f5fa;border-bottom:1px solid #e3e8f2;padding:3px 2px 1px;scrollbar-width:thin}
.xg{flex:none;display:flex;flex-direction:column;justify-content:space-between;align-items:center;padding:0 3px;border-right:1px solid #e3e8f2}
.xg>span{font-size:10.5px;color:var(--mute);white-space:nowrap}
.xr{display:flex;align-items:center;gap:2px;min-height:68px}
.xcol{display:flex;flex-direction:column;justify-content:center;gap:1px}
.xtwo{display:flex;flex-direction:column;gap:3px}.xtwo>div{display:flex;align-items:center;gap:1px}
#xsheet .xribbon button{min-width:28px;min-height:28px;display:inline-flex;align-items:center;justify-content:center;white-space:nowrap}
#xsheet .xribbon button:hover{background:#e0f1fc}#xsheet .xribbon button.on{background:#d9eefb;border-color:#0369a1}
#xsheet .xribbon button.big{flex-direction:column;gap:3px;min-width:52px;min-height:64px;padding:2px 5px;font-size:11.5px}
#xsheet .xribbon button.big>svg{width:26px;height:26px}
#xsheet .xribbon button.big>span{max-width:84px;white-space:normal;text-align:center}
#xsheet .xribbon button.small{justify-content:flex-start;gap:5px;min-height:22px;padding:0 5px;font-size:12px}#xsheet .xribbon button.small>svg{width:15px;height:15px}
#xsheet .xribbon button.arr{min-width:16px;font-size:9px;padding:0}
#xsheet .xribbon button.color{flex-direction:column;gap:1px}button.color em{display:block;width:18px;height:4px}
#xsheet .xribbon select{height:28px;min-height:0;border:1px solid #8a8886;border-radius:3px;background:#fff;padding:0 2px;width:64px;margin:0}
#xsheet .xribbon select.wide{width:100px}
#xsheet .xtabs button[data-tab=file][aria-selected=true]{background:#0c4a6e;color:#fff}
#xsheet .xribbon[data-pane=file]:not([hidden]){position:fixed;z-index:60;box-sizing:border-box;width:230px;flex-direction:column;align-items:stretch;overflow:auto;background:#155e85;border:0;padding:8px 0;box-shadow:0 0 0 100vmax #0004;clip-path:inset(0 -100vmax -100vmax 0)}
#xsheet .xribbon[data-pane=file] button{flex:none;flex-direction:row;justify-content:flex-start;gap:12px;width:100%;height:48px;min-height:48px;padding:0 18px;background:transparent;color:#fff;border:0;border-radius:0;font-size:15px}
#xsheet .xribbon[data-pane=file] button:hover{background:#0c4a6e}
#xsheet .xribbon[data-pane=file] button.big>svg{width:22px;height:22px}#xsheet .xribbon[data-pane=file] button.big>span{max-width:none;text-align:left}
#xsheet .xribbon[data-pane=file] hr{width:calc(100% - 36px);margin:6px 18px;border:0;border-top:1px solid #ffffff40}
@media(max-width:1250px){#xsheet .xribbon button.small{font-size:11px;gap:3px;padding:0 3px}#xsheet .xribbon button{min-width:26px}#xsheet .xribbon select{width:54px}}
.xfbar{flex:none;display:flex;gap:4px;align-items:center;padding:3px 6px;border-bottom:1px solid #e3e8f2;background:#fff}
#xsheet .xfbar input{height:30px;min-height:0;box-sizing:border-box;border:1px solid #c8c6c4;border-radius:3px;background:#fff;padding:0 6px;margin:0;font-size:16px}
#xsheet .xname{width:92px;flex:none}#xsheet .xfxin{flex:1;min-width:0}
#xsheet .xfbar button{width:28px;height:28px;flex:none}#xsheet .xfbar .xno,#xsheet .xfbar .xok{display:none}#xsheet.editing .xfbar .xno,#xsheet.editing .xfbar .xok{display:block}
.xfx{font-style:italic}.xsuggest{position:absolute;z-index:8;top:110px;left:140px;display:flex;flex-direction:column;background:#fff;border:1px solid #c8c6c4;border-radius:5px;box-shadow:0 8px 24px #0003;padding:3px}
#xsheet .xsuggest button{text-align:left;padding:6px 14px}#xsheet .xsuggest button:hover{background:#e0f1fc}
#xsheet.nofbar .xfbar{display:none}
.xwork{flex:1;min-height:0;position:relative;overflow:hidden;--hw:46px;--hh:24px}
#xsheet.noheads .xwork{--hw:0px;--hh:0px}#xsheet.noheads .xcols,#xsheet.noheads .xrows,#xsheet.noheads .xcorner{display:none}
#xsheet .xcorner{position:absolute;left:0;top:0;width:var(--hw);height:var(--hh);border-radius:0;background:linear-gradient(135deg,#f3f5fa 62%,#9aa4bd 62%);border:0;border-right:1px solid #c8c6c4;border-bottom:1px solid #c8c6c4;z-index:4}
.xcols,.xrows{position:absolute;overflow:hidden;background:#f3f5fa;z-index:3;user-select:none;-webkit-user-select:none;touch-action:none}
.xcols{left:var(--hw);right:0;top:0;height:var(--hh);border-bottom:1px solid #c8c6c4}.xrows{top:var(--hh);bottom:0;left:0;width:var(--hw);border-right:1px solid #c8c6c4}
.xh{position:absolute;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-size:12px;color:#444;background:#f3f5fa;border-right:1px solid #c8c6c4;border-bottom:1px solid #c8c6c4}
.xcols .xh{top:0;height:100%}.xrows .xh{left:0;width:100%}.xh.on{background:#d9eefb;color:#155e85;font-weight:700}
.xrz{position:absolute}.xrz.c{right:-5px;top:0;width:11px;height:100%;cursor:col-resize;z-index:2}.xrz.r{bottom:-5px;left:0;height:11px;width:100%;cursor:row-resize;z-index:2}
.xgrid{position:absolute;left:var(--hw);top:var(--hh);right:0;bottom:0;overflow:auto;-webkit-overflow-scrolling:touch;background:#fff;touch-action:pan-x pan-y}
.xcanvas{position:relative;overflow:hidden;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.xl{position:absolute;background:#e0f1fc;pointer-events:none}.xl.h{height:1px}.xl.v{width:1px}
.xc{position:absolute;box-sizing:border-box;display:flex;padding:0 4px;overflow:hidden;line-height:1.3;cursor:cell}
.xc>span{white-space:pre;position:relative;pointer-events:none;max-height:100%}.xc>span.wrap{white-space:pre-wrap;word-break:break-word;width:100%}
.xbar{position:absolute;left:1px;top:2px;bottom:2px;background:#5b9bd580}
.xc.note::after{content:"";position:absolute;right:0;top:0;border:4px solid transparent;border-top-color:#c00;border-right-color:#c00}
#xsheet .xfbtn{position:absolute;right:1px;bottom:1px;width:20px;height:20px;background:#f3f5fa;border:1px solid #9aa4bd;font-size:10px;z-index:4}
.xsel,.xact,.xhandle{position:absolute;pointer-events:none;box-sizing:border-box}
.xsel{border:2px solid #0369a1;z-index:2}.xsel.many{background:#0369a118}.xact{border:1px solid #0369a1;background:transparent;z-index:2}
.copied .xsel{border-style:dashed}
.xhandle{width:9px;height:9px;background:#0369a1;border:1px solid #fff;z-index:3;pointer-events:auto;touch-action:none;cursor:crosshair}
.xhandle::after{content:"";position:absolute;inset:-14px}
#xsheet .xedit{position:absolute;box-sizing:border-box;z-index:6;border:2px solid #0369a1;border-radius:0;padding:0 4px;margin:0;background:#fff;font-size:16px;min-height:0;user-select:text;-webkit-user-select:text}
.xfrozen{position:absolute;left:var(--hw);top:var(--hh);width:0;height:0;z-index:2}
.xfz{position:absolute;left:0;top:0;overflow:hidden;background:#fff;touch-action:none;user-select:none;-webkit-user-select:none}
.xfz.row{border-bottom:2px solid #9aa4bd}.xfz.col{border-right:2px solid #9aa4bd}.xfz.both{border:solid #9aa4bd;border-width:0 2px 2px 0;z-index:2}
.xfin{position:relative}
.xobj{position:absolute;z-index:4;background:#fff;border:1px solid #c8c6c4;box-shadow:0 2px 8px #0002;touch-action:none;cursor:move}
.xobj.on{border:2px solid #0369a1}.xobj img,.xobj svg{width:100%;height:100%;display:block;pointer-events:none}
.xgrip{position:absolute;right:-9px;bottom:-9px;width:18px;height:18px;border-radius:50%;background:#0369a1;border:2px solid #fff;cursor:nwse-resize}
.xbottom{flex:none;display:flex;background:#f3f5fa;border-top:1px solid #c8c6c4}
.xsheets{display:flex;overflow-x:auto;padding:0 6px;gap:2px;scrollbar-width:none}
#xsheet .xsheets button{flex:none;padding:6px 14px;border-radius:0;border-bottom:3px solid transparent;min-width:64px}
#xsheet .xsheets button.on{background:#fff;color:#0369a1;font-weight:700;border-bottom-color:#0369a1}#xsheet .xsheets button.add{min-width:36px;font-size:17px}
.xstatus{flex:none;display:flex;align-items:center;gap:4px;background:#f3f5fa;border-top:1px solid #e3e8f2;padding:1px 8px calc(1px + env(safe-area-inset-bottom,0px));font-size:12px}
.xstat{flex:1;white-space:pre;overflow:hidden}#xsheet .xstatus button{min-width:32px;min-height:26px}
.xfind{position:absolute;right:8px;top:60px;z-index:10;width:min(330px,calc(100% - 16px));box-sizing:border-box;display:flex;flex-direction:column;gap:7px;padding:10px;background:#fff;border:1px solid #c8c6c4;border-radius:8px;box-shadow:0 10px 30px #17213a45}
.xfind .h{display:flex;justify-content:space-between;align-items:center}#xsheet .xfind input{font-size:16px;padding:4px 8px;border:1px solid #8a8886;border-radius:4px;background:#fff;min-height:36px;margin:0}
.xfind .b{display:flex;gap:5px}#xsheet .xfind .b button{flex:1;min-height:36px;border-color:#c8c6c4}#xsheet .xfind .h button{width:32px;height:32px}
.xflist{max-height:220px;overflow:auto;border:1px solid #e3e8f2;border-radius:4px;padding:4px 8px}.xflist label{display:flex;gap:8px;align-items:center;padding:3px 0}
#wdrop .xfbar{border:0;padding:4px 0;justify-content:flex-end}#wdrop .xfbar button{width:auto;height:auto;padding:4px 10px;border:1px solid #c8c6c4}
.xprint{border-collapse:collapse;table-layout:fixed;font-size:14px}.xprint td,.xprint th{overflow:hidden;padding:0 4px}.xprint.lines td{border:1px solid #bbb}.xprint th{border:1px solid #999;background:#eee;font-weight:400}
#printbox table.xprint td{border:0;padding:0 4px}#printbox table.xprint.lines td{border:1px solid #bbb}
.cover.xcov{display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;background:#fff;color:#222;overflow:hidden;padding:0}
.xcov table{border-collapse:collapse;font-size:9px;width:100%;table-layout:fixed}.xcov td{border:1px solid #d6d6d6;height:14px;overflow:hidden;white-space:nowrap;padding:0 2px}.xcov tr:first-child td{background:#e2efda;font-weight:700}.xcov .wtag{background:#0369a1;color:#fff}
@media(max-width:600px){#xsheet .xname{width:66px}.xr{min-height:64px}.xstatus .xstat{font-size:11px}}
@media(max-height:500px){#xsheet .xribbon,#wbar .wpane{max-height:72px;overflow-y:auto}#xsheet .xstatus{padding-top:0;padding-bottom:0}#xsheet .xstatus button{min-height:22px}#xsheet .xsheets button{padding:3px 14px}}
#tabs #tview{flex:none;align-self:center;margin-left:auto;gap:5px;min-width:38px;min-height:32px;padding:0 9px;justify-content:center;background:#ffffff1f;border-color:transparent;color:#fff}
#tview~#tshare2{margin-left:4px}@media(max-width:700px){#tabs #tview span{display:none}}
body.xcast #tview{display:none}
/* ไม่มีปุ่ม « » บนหน้างาน เปิดปิดบานนำทางจากเมนูมุมมองหรือปุ่มรายการหน้า */
#center #tthumbs#tthumbs,#center #tfold#tfold,body #tthumbs#tthumbs{display:none!important}
body.xover #center #thumbs#thumbs{display:block!important;position:fixed!important;left:0!important;right:0!important;top:var(--overtop)!important;bottom:0!important;width:auto!important;max-width:none;z-index:45;background:var(--bg);padding:14px 14px 70px;box-shadow:none;border:0}
body.xover #tlist{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px;align-content:start}
body.xover #lesson .sside{display:flex!important;position:fixed!important;left:0!important;right:0!important;top:var(--overtop)!important;bottom:0!important;width:auto!important;max-width:none!important;max-height:none!important;z-index:45;background:var(--bg);overflow:auto;padding:14px 14px 70px}
body.xover #lesson .sstrip{display:grid!important;grid-template-columns:repeat(auto-fill,158px);justify-content:center;gap:14px;align-content:start;overflow:visible;flex:none}
body.xover #lesson .sstrip button{zoom:1.4}
@media(min-width:700px){body.xover #lesson .sstrip{grid-template-columns:repeat(auto-fill,224px)}body.xover #lesson .sstrip button{zoom:2}}
body.xover #tlist>.titem:has(>.xshead){grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px;align-items:start}
body.xover #tlist .xshead{grid-column:1/-1}
#overclose{position:fixed;z-index:46;left:50%;transform:translateX(-50%);bottom:calc(14px + env(safe-area-inset-bottom,0px));border-radius:999px;background:var(--navy);color:#fff;border-color:transparent;padding:8px 20px;box-shadow:0 6px 20px #0005}
@media print{#xsheet{display:none!important}}
`;
document.head.append(css);

/* ---------- บันทึกอัตโนมัติ: สมุดที่ยังไม่อยู่ในคลัง เก็บเข้าคลังทันทีที่เริ่มเขียน ---------- */
const inkSoon0 = inkSoon;
inkSoon = function () {
  if (!curFile && $("#viewer").hidden) { const e = boardEntry(); if (e && !e.doc && (pages.length > 1 || pages.some(p => p.s.length || p.tpl))) saveBoard(null, true) }
  return inkSoon0();
};

/* ---------- ＋ใหม่ จากแถบเครื่องมือ (เมนูเดียวกับคลังเอกสาร) ---------- */
const menu = $("#newmenu"); document.body.append(menu);
const place = btn => { menu.hidden = false; const r = btn.getBoundingClientRect(); menu.style.top = Math.max(8, Math.min(r.bottom + 8, innerHeight - menu.offsetHeight - 8)) + "px"; menu.style.left = Math.max(8, Math.min(innerWidth - menu.offsetWidth - 8, r.right - menu.offsetWidth)) + "px" };
$("#tnew").onclick = () => { wdropClose(); if (!menu.hidden) return void (menu.hidden = true); view = "docs"; folder = favOrigin = ""; libRender(); place($("#tnew")) };
document.addEventListener("pointerdown", e => { if (!menu.hidden && !e.target.closest("#newmenu,#lnew,#tnew")) menu.hidden = true }, true);
addEventListener("keydown", e => { if (e.key === "Escape" && !menu.hidden) { menu.hidden = true; e.stopImmediatePropagation() } }, true);
/* รายการที่ผลอยู่ในคลัง ต้องเปิดคลังให้เห็น */
menu.addEventListener("click", e => { const k = e.target.closest("[data-new]")?.dataset.new; if (k && $("#lib").hidden && !["note", "text", "sheet", "quick", "audio", "cards"].includes(k)) $("#mlib").click() }, true);

/* ---------- แชร์ ---------- */
const safeName = n => String(n || "X-Stage Notes").replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 80) || "X-Stage Notes";
const dataBlob = url => { const [head, body] = url.split(","), bin = atob(body), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: head.slice(5).split(";")[0] }) };
const canSend = (name, type) => !!(navigator.share && navigator.canShare && navigator.canShare({ files: [new File(["x"], name, { type })] }));
async function sendFile(name, blob, save) {
  if (!save && canSend(name, blob.type)) {
    try { await navigator.share({ files: [new File([blob], name, { type: blob.type })] }); return }
    catch (e) { if (e.name === "AbortError") return; console.warn(e) }
  }
  download(name, blob); toast("บันทึกลงเครื่องแล้ว: " + name);
}
async function pageCanvas() {
  const o = el("canvas", { width: cv.width, height: cv.height }), c = o.getContext("2d");
  c.fillStyle = "#fff";
  if (!$("#bg").hidden) c.fillStyle = c.createPattern(paperTile(P.pat, P.col, P.size, o.width / cv.clientWidth).canvas, "repeat");
  c.fillRect(0, 0, o.width, o.height);
  if (APP && current) { try { const im = new Image(); im.src = (await $("#web").capturePage()).toDataURL(); await im.decode(); c.drawImage(im, 0, 0, o.width, o.height) } catch (e) {} }
  if (!$("#viewer").hidden) { const R = cv.getBoundingClientRect(), d = cv.width / R.width; c.fillStyle = "#e9edf5"; c.fillRect(0, 0, o.width, o.height);
    $$("#viewer canvas,#viewer img,#viewer video").forEach(m => { const r = m.getBoundingClientRect(); try { c.drawImage(m, (r.left - R.left) * d, (r.top - R.top) * d, r.width * d, r.height * d) } catch (e) {} }) }
  const dom = document.body.classList.contains("insheet") ? $("#xsheet .xwork") : !$("#typing").hidden ? $("#typing") : null;
  if (dom) { const R = cv.getBoundingClientRect(); c.save(); c.scale(cv.width / R.width, cv.height / R.height); c.translate(-R.left, -R.top); domShot(dom, c); c.restore() }
  c.drawImage(cv, 0, 0); return o;
}
/* วาดสิ่งที่เห็นบนจอ (พื้น เส้นขอบ ข้อความ รูป) ลงแคนวาส */
function domShot(node, c) {
  const cs = getComputedStyle(node); if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0) return;
  const r = node.getBoundingClientRect();
  if (node.id === "page") { c.fillStyle = "#fff"; c.fillRect(r.left, r.top, r.width, r.height) }
  else if (cs.backgroundColor !== "rgba(0, 0, 0, 0)") { c.fillStyle = cs.backgroundColor; c.fillRect(r.left, r.top, r.width, r.height) }
  for (const [side, x, y, w, h] of [["Top", r.left, r.top, r.width, 0], ["Bottom", r.left, r.bottom, r.width, 0], ["Left", r.left, r.top, 0, r.height], ["Right", r.right, r.top, 0, r.height]]) {
    const n = parseFloat(cs["border" + side + "Width"]); if (!n || cs["border" + side + "Style"] === "none") continue;
    c.strokeStyle = cs["border" + side + "Color"]; c.lineWidth = n; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y + h); c.stroke();
  }
  if (node.tagName === "IMG" || node.tagName === "CANVAS") { try { c.drawImage(node, r.left, r.top, r.width, r.height) } catch (e) {} return }
  if (node.tagName === "svg" || node.tagName === "BUTTON") return;
  c.save();
  if (cs.overflowX !== "visible" || cs.overflowY !== "visible") { c.beginPath(); c.rect(r.left, r.top, r.width, r.height); c.clip() }
  for (const n of node.childNodes) {
    if (n.nodeType === 1) { domShot(n, c); continue }
    if (n.nodeType !== 3 || !n.textContent.trim()) continue;
    c.fillStyle = cs.color; c.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; c.textBaseline = "middle";
    const range = document.createRange(), words = typeof Intl.Segmenter === "function" ? [...new Intl.Segmenter("th", { granularity: "word" }).segment(n.textContent)] : [...n.textContent.matchAll(/\S+\s*/g)].map(m => ({ segment: m[0], index: m.index }));
    for (const w of words) {
      if (!w.segment.trim()) continue;
      range.setStart(n, w.index); range.setEnd(n, w.index + w.segment.length);
      const b = range.getClientRects()[0]; if (b) c.fillText(w.segment, b.left, b.top + b.height / 2);
    }
  }
  c.restore();
}
function boardPdf() {
  const W = cv.clientWidth, H = cv.clientHeight, k = Math.min(2, 1800 / W);
  return makePdf(pages.filter((p, i) => p.s.length || p.tpl || !i).map(pg => { const o = el("canvas", { width: Math.round(W * k), height: Math.round(H * k) }), c = o.getContext("2d"), ink = el("canvas", { width: o.width, height: o.height }), d = ink.getContext("2d");
    c.fillStyle = "#fff"; c.fillRect(0, 0, o.width, o.height); c.fillStyle = c.createPattern(paperTile(P.pat, P.col, P.size, k).canvas, "repeat"); c.fillRect(0, 0, o.width, o.height);
    if (pg.tpl && window.XBoards) { c.save(); c.scale(k, k); XBoards.paint(c, pg.tpl, darkPaper(P.col)); c.restore() }
    d.scale(k, k); pg.s.forEach(s => paint(s, d)); c.drawImage(ink, 0, 0); return jpegPage(o, .9) }));
}
/* ---------- ฉายขึ้นจอ: ทั้งหน้าต่าง หรือเฉพาะแผ่นงาน ----------
   คอมพิวเตอร์: เปิดหน้าต่างจอฉายแยก แล้วส่งภาพของแท็บนี้ไปแสดง (ครูยังเห็นเครื่องมือครบ)
   iPad/iPhone/Android: ระบบสะท้อนได้ทั้งจอเท่านั้น “เฉพาะแผ่นงาน” จึงซ่อนแถบทั้งหมดแทน */
const CAST_TOUCH = /iPad|iPhone|iPod|Android/.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
const canProject = () => !CAST_TOUCH && !!navigator.mediaDevices?.getDisplayMedia;
let casting = null, castPane = false;
const castShown = s => { const e = document.querySelector(s); return e && e.getClientRects().length ? e : null };
/* กรอบของแผ่นงานที่มองเห็นอยู่ตอนนี้ (พิกัดของหน้าต่างหลัก) */
function sheetRect() {
  const b = document.body.classList, box = e => e.getBoundingClientRect();
  const cut = (a, c) => { const x = Math.max(a.left, c.left), y = Math.max(a.top, c.top); return { left: x, top: y, right: Math.max(x + 1, Math.min(a.right, c.right)), bottom: Math.max(y + 1, Math.min(a.bottom, c.bottom)) } };
  let r;
  if (b.contains("inlesson")) r = box(castShown("#lesson .sshow") || castShown("#lesson .sstage .sfit") || castShown("#lesson .sstage") || $("#lesson"));
  else if (b.contains("insheet")) r = box(castShown("#xsheet .xwork") || $("#xsheet"));
  else {
    r = box($("#stage"));
    const paper = b.contains("indoc") ? castShown("#page") : castShown("#web") || castShown("#viewer") ? null : castShown("#bg");
    if (paper) r = cut(r, box(paper));
    /* ไม้บรรทัดและแถบย่อขยายที่ทับอยู่บนหน้าเอกสาร ไม่นับเป็นแผ่นงาน */
    const ruler = b.contains("indoc") && $("#wruler"), zoom = castShown("#zoombar"), low = box($("#stage"));
    if (ruler && ruler.firstElementChild?.getClientRects().length) r = cut(r, { left: 0, top: box(ruler.firstElementChild).bottom, right: innerWidth, bottom: innerHeight });
    if (zoom && box(zoom).top > low.top) r = cut(r, { left: 0, top: 0, right: innerWidth, bottom: box(zoom).top });
  }
  r = cut(r, { left: 0, top: 0, right: innerWidth, bottom: innerHeight });
  return { x: r.left, y: r.top, w: r.right - r.left, h: r.bottom - r.top };
}
function castStop() {
  const c = casting; if (!c) return;
  casting = null; clearInterval(c.timer); removeEventListener("pagehide", castStop);
  c.stream.getTracks().forEach(t => t.stop());
  try { c.win.close() } catch (e) { }
  $("#caststop")?.remove();
}
function castOpen(stream, mode) {
  const win = window.open("", "xstage-screen", "popup,width=1024,height=720");
  if (!win) return false;
  const d = win.document, css = d.createElement("style"), frame = d.createElement("div"), video = d.createElement("video"), tip = d.createElement("p");
  const say = t => window.T ? window.T(t) : t;
  d.title = say("ฉายขึ้นจอ") + " · X-Stage Notes+";
  css.textContent = "html,body{margin:0;height:100%;background:#000;overflow:hidden}div{position:fixed;overflow:hidden}video{position:absolute;max-width:none;object-fit:fill}p{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);margin:0;padding:8px 14px;border-radius:999px;background:#000b;color:#fff;font:15px sans-serif;white-space:nowrap;transition:opacity .6s}";
  tip.textContent = say("ลากหน้าต่างนี้ไปจอฉาย แล้วดับเบิลคลิกเพื่อเต็มจอ");
  video.muted = video.autoplay = video.playsInline = true; video.srcObject = stream;
  frame.append(video); d.head.replaceChildren(css); d.body.replaceChildren(frame, tip);
  video.play()?.catch(() => { });
  setTimeout(() => { tip.style.opacity = 0 }, 7000);
  win.addEventListener("dblclick", () => d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen?.().catch(() => { }));
  let last = "";
  const draw = () => {
    if (win.closed) return castStop();
    const vw = video.videoWidth, vh = video.videoHeight; if (!vw || !vh) return;
    const r = casting?.mode === "sheet" ? sheetRect() : { x: 0, y: 0, w: innerWidth, h: innerHeight };
    const kx = vw / innerWidth, ky = vh / innerHeight, sw = r.w * kx, sh = r.h * ky;
    const z = Math.min(win.innerWidth / sw, win.innerHeight / sh), key = [r.x, r.y, r.w, r.h, vw, vh, win.innerWidth, win.innerHeight].join();
    if (key === last) return; last = key;
    Object.assign(frame.style, { width: sw * z + "px", height: sh * z + "px", left: (win.innerWidth - sw * z) / 2 + "px", top: (win.innerHeight - sh * z) / 2 + "px" });
    Object.assign(video.style, { width: vw * z + "px", height: vh * z + "px", left: -r.x * kx * z + "px", top: -r.y * ky * z + "px" });
  };
  casting = { win, stream, mode, draw, timer: setInterval(draw, 150) };
  video.addEventListener("loadedmetadata", draw);
  stream.getVideoTracks()[0].addEventListener("ended", castStop);
  addEventListener("pagehide", castStop);
  $("#tabs").append(el("button", { type: "button", id: "caststop", textContent: "■ หยุดฉาย", onclick: castStop }));
  return true;
}
async function castStart(mode) {
  if (casting) { casting.mode = mode; casting.draw(); casting.win.focus(); return }
  let stream;
  try { stream = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: "browser", frameRate: 30 }, audio: false, preferCurrentTab: true, selfBrowserSurface: "include" }) }
  catch (e) { return toast("ยังไม่ได้เริ่มฉาย กดอนุญาตให้จับภาพแท็บนี้") }
  /* ตัดเฉพาะแผ่นงานได้ต่อเมื่อภาพที่ได้คือแท็บนี้ ถ้าเลือกทั้งจอหรือหน้าต่างอื่นจะตัดผิดที่ */
  const surface = stream.getVideoTracks()[0].getSettings().displaySurface;
  if (mode === "sheet" && surface && surface !== "browser") { mode = "window"; toast("เลือก “แท็บนี้” จึงจะฉายเฉพาะแผ่นงานได้") }
  if (castOpen(stream, mode)) return;
  /* เบราว์เซอร์กันป๊อปอัป: ให้กดอีกครั้ง ถ้าปิดกล่องไปก็เลิกจับภาพ */
  let opened = false;
  wform("ฉายขึ้นจอ", [[null, "กด “เปิดจอฉาย” เพื่อเปิดหน้าต่างสำหรับจอโปรเจกเตอร์"]], [["เปิดจอฉาย", () => { opened = castOpen(stream, mode) }, true]]);
  $("#wdlg").addEventListener("close", () => setTimeout(() => { if (!opened) stream.getTracks().forEach(t => t.stop()) }), { once: true });
}
/* โหมดเหลือแต่แผ่นงาน สำหรับเครื่องที่สะท้อนได้ทั้งจอ */
function castClean(on) {
  $("#castbar")?.remove();
  document.body.classList.toggle("xcast", on);
  /* บานนำทางปิดชั่วคราว ออกจากโหมดแล้วเปิดคืน */
  if (on) { castPane = $("#center").classList.contains("thumbs"); navSet(false) } else if (castPane) navSet(true);
  if (on) {
    const tool = (label, name) => el("button", { type: "button", textContent: label, onclick: () => setTool(name) });
    const page = (label, id) => el("button", { type: "button", textContent: label, onclick: () => $(id).click() });
    const b = document.body.classList, paged = !b.contains("indoc") && !b.contains("insheet");
    document.body.append(el("div", { id: "castbar" }, ...(paged ? [page("‹", "#prev"), page("›", "#next")] : []),
      tool("ลูกศร", "move"), tool("ปากกา", "pen"), tool("เลเซอร์", "laser"), tool("ยางลบ", "erase"),
      el("button", { type: "button", textContent: "✕ ออก", onclick: () => castClean(false) })));
  }
  dispatchEvent(new Event("resize")); fit();
}
function castSheet() {
  if (canProject()) return castStart("sheet");
  /* สไลด์มีโหมดนำเสนอที่เหลือแต่สไลด์อยู่แล้ว */
  if (slidesPage()) XSlides.present(); else if (!document.body.classList.contains("inlesson")) castClean(true);
  toast("เปิด “สะท้อนหน้าจอ” จากศูนย์ควบคุม เพื่อขึ้นจอ");
}
function castWhole() {
  if (canProject()) return castStart("window");
  walert("เปิด “สะท้อนหน้าจอ” จากศูนย์ควบคุมของเครื่อง แล้วเลือกจอหรือโปรเจกเตอร์ ภาพที่เห็นทั้งหน้าจะขึ้นจอ");
}
const castItems = () => ["ฉายขึ้นจอ",
  { t: "ฉายเฉพาะแผ่นงาน", s: canProject() ? "เปิดหน้าต่างจอฉาย เครื่องมือยังอยู่ที่เครื่องครู" : "ซ่อนแถบทั้งหมด เหลือแต่แผ่นงาน", on: casting?.mode === "sheet", go: castSheet },
  { t: "ฉายทั้งหน้าต่าง", s: "เห็นเหมือนหน้าจอครู", on: casting?.mode === "window", go: castWhole },
  ...(casting ? [{ t: "หยุดฉาย", go: castStop }] : []), "-"];
function shareMenu(anchor) {
  /* หน้าสไลด์มีปุ่มส่งออกของตัวเองอยู่ในแท็บ “ไฟล์” */
  const list = castItems().concat(document.body.classList.contains("inlesson") ? [] : shareItems());
  if (list[list.length - 1] === "-") list.pop();
  wmenuAt("share", list, anchor);
}
function shareItems() {
  const both = (label, name, type, make, hint) => [
    ...(canSend(name, type) ? [{ t: "แชร์" + label, s: hint, go: async () => sendFile(name, await make()) }] : []),
    { t: "บันทึก" + label + "ลงเครื่อง", go: async () => sendFile(name, await make(), true) }];
  const e = boardEntry(), x = e && e.doc && (N.lib || []).find(y => y.fid === e.doc), title = safeName(x ? x.name : "สมุดบันทึก");
  const png = async () => dataBlob((await pageCanvas()).toDataURL("image/png"));
  if (x && (x.kind === "text" || x.kind === "sheet") && !curFile && $("#web").hidden) {
    const file = x.kind === "text"
      ? both("เอกสาร (.docx)", title + ".docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", async () => { await lib("jszip"); return exportDocx() })
      : both("ตารางคำนวณ (.xlsx)", title + ".xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", makeXlsx);
    return [title, ...file, "-", ...both("ภาพหน้าจอพร้อมลายเขียน", title + ".png", "image/png", png)];
  }
  if (curFile) return ["ไฟล์นี้", ...both("ไฟล์ต้นฉบับ", curFile.name, curFile.type || "application/octet-stream", () => curFile), "-", ...both("ภาพหน้าจอพร้อมลายเขียน", safeName(curFile.name) + ".png", "image/png", png)];
  if (current && !$("#web").hidden) {
    const url = current;
    return ["หน้าเว็บนี้", ...(navigator.share ? [{ t: "แชร์ลิงก์", s: url, go: () => navigator.share({ url }).catch(() => {}) }] : []),
      { t: "คัดลอกลิงก์", s: url, go: () => navigator.clipboard.writeText(url).then(() => toast("คัดลอกลิงก์แล้ว"), () => walert(url)) }, "-", ...both("ภาพที่เขียน", "x-stage-web.png", "image/png", png)];
  }
  if (!$("#viewer").hidden) return ["หน้านี้", ...both("ภาพหน้าจอพร้อมลายเขียน", "x-stage.png", "image/png", png)];
  return [title, ...both(" PDF ทุกหน้า", title + ".pdf", "application/pdf", boardPdf, pages.length + " หน้าที่มีลายเขียน"), "-",
    ...both("รูปภาพหน้านี้", title + "-" + (pi + 1) + ".png", "image/png", png, "หน้า " + (pi + 1))];
}
$("#tshare").onclick = () => shareMenu($("#tshare"));
/* หน้าที่ซ่อนแถบเครื่องมือหลัก (เอกสาร ตาราง สไลด์ รูป สื่อ) ใช้ปุ่มแชร์บนแถบแท็บแทน */
const tshare2 = el("button", { type: "button", id: "tshare2", title: "แชร์และฉายขึ้นจอ", innerHTML: $("#tshare").innerHTML, onclick: () => shareMenu(tshare2) });
tshare2.setAttribute("aria-label", "แชร์และฉายขึ้นจอ"); tshare2.hidden = true;
$("#tabs").append(tshare2);
new ResizeObserver(() => { tshare2.hidden = !!$("#tshare").getClientRects().length }).observe($("#tshare"));

/* ---------- เมนู “มุมมอง” ปุ่มเดียวบนแถบแท็บ ใช้ได้ทุกงานทุกหน้า ---------- */
const slideSide = () => document.querySelector("#lesson:not([hidden]) .sside");
/* หน้าสไลด์ยังเป็นสไลด์แม้ซ่อนบานนำทางอยู่ (บานถูกถอดออกจากหน้า) */
const slidesPage = () => document.querySelector("#lesson:not([hidden]) .sbody");
const gamePage = () => document.body.classList.contains("inlesson") && !slidesPage();
/* หน้าที่มีบานนำทาง: สไลด์ หน้ากระดาน ไฟล์หลายหน้า เอกสาร และตาราง */
const hasPane = () => { const c = $("#center").classList;
  /* สมุดที่กระดานถูกซ่อนไว้ (เช่นเปิดไฟล์เว็บ) ไม่มีภาพย่อให้แสดง */
  return !!slidesPage() || (!gamePage() && (c.contains("deck") || c.contains("side") || (c.contains("paged") && cv.clientWidth > 0))) };
const navShown = () => slidesPage() ? !!slideSide()?.getClientRects().length : $("#center").classList.contains("thumbs");
let overWas = null;
/* ภาพรวม: ขยายบานนำทางเป็นตารางภาพย่อเต็มจอ แตะหน้าไหนก็ไปหน้านั้น */
function overview(on) {
  const b = document.body;
  if (on === b.classList.contains("xover")) return;
  if (on) { overWas = navShown(); b.style.setProperty("--overtop", $("#tabs").getBoundingClientRect().bottom + "px"); b.classList.add("xover"); if (!overWas) $("#tpane").click();
    b.append(el("button", { type: "button", id: "overclose", textContent: "✕ ปิดภาพรวม", onclick: () => overview(false) })) }
  else { b.classList.remove("xover"); $("#overclose")?.remove(); if (navShown() !== overWas) $("#tpane").click() }
}
document.addEventListener("click", e => {
  if (!document.body.classList.contains("xover")) return;
  if (e.target.closest("#tabs, #lib, #tlist .titem > button:not(.grip):not(.xshead), .sstrip button:not(.grip)")) setTimeout(() => overview(false));
}, true);
addEventListener("keydown", e => { if (e.key === "Escape" && document.body.classList.contains("xover")) overview(false) });
function focusMode() {
  /* สไลด์และกิจกรรมมีโหมดเต็มจอของตัวเอง หน้าอื่นซ่อนแถบทั้งหมด */
  if (slidesPage()) return XSlides.present();
  const own = castShown('#lesson [data-act="full"]');
  if (own) own.click(); else castClean(true);
}
/* ---------- มุมมองหลายแบบของงานหลายหน้า: เลื่อนต่อเนื่อง สองหน้าคู่ สไลด์โชว์ และพื้นหลังมืด ---------- */
const dpr = () => Math.min(2, devicePixelRatio || 1);
/* ลายเขียนของหน้าที่ i วางทับภาพหน้า ตามกรอบที่หน้าเคยวางบนจอตอนเขียน */
function inkLayer(i, w, ratio) {
  const p = pages[i]; if (!p?.s?.length || !p.box) return null;
  const c = el("canvas", { width: Math.round(w * dpr()), height: Math.round(w / ratio * dpr()), className: "xrd-ink" }), g = c.getContext("2d"), k = c.width / p.box[2];
  g.scale(k, k); g.translate(-p.box[0], -p.box[1]); p.s.forEach(t => paint(t, g)); return c;
}
/* หน้าสมุดบันทึกไม่มีไฟล์ต้นฉบับ วาดกระดาษแล้ววางลายเขียนทับ */
function paperShot(i, w) {
  const W = cv.clientWidth, H = cv.clientHeight, k = w / W * dpr(), out = el("canvas", { width: Math.round(W * k), height: Math.round(H * k) }), g = out.getContext("2d");
  g.fillStyle = "#fff"; if (!$("#bg").hidden) g.fillStyle = g.createPattern(paperTile(P.pat, P.col, P.size, k).canvas, "repeat");
  g.fillRect(0, 0, out.width, out.height);
  const ink = el("canvas", { width: out.width, height: out.height }), c = ink.getContext("2d");
  c.scale(k, k); (pages[i]?.s || []).forEach(t => paint(t, c)); g.drawImage(ink, 0, 0); return out;
}
function turnTo(i) { if (i === pi) return; const dir = i > pi ? 1 : -1; pi = i; redraw(); turned(dir) }
/* หน้าทั้งหมดของงานที่เปิดอยู่ (null = งานนี้ไม่ได้แบ่งเป็นหน้า) */
function pageSet() {
  if (!$("#lib").hidden) return null;
  const slides = slidesPage();
  if (slides) { const list = XSlides.shots(); return list.length ? { host: slides, at: XSlides.at(), go: XSlides.goto, list: list.map(shot => ({ ratio: 16 / 9, draw: async w => ({ ratio: 16 / 9, nodes: [shot(w)] }) })) } : null }
  const b = document.body.classList, host = $("#stage");
  if (b.contains("indoc") || b.contains("insheet") || b.contains("inlesson")) return null;
  if (deck && !viewer.hidden) {
    /* เฉพาะหน้าที่เป็นภาพ (รูป PDF) ไม่ใช่ตัวเล่นเสียง วิดีโอ หรือเว็บ */
    if (viewer.classList.contains("hasbar") || !/^(IMG|CANVAS)$/.test(deck.node?.tagName)) return null;
    const d = deck;
    return { host, at: pi, go: i => goSlide(i), list: d.order.map((o, i) => ({ ratio: d.ratio || .75, draw: async w => {
      const made = await d.make(o); if (made.paint) await made.paint(Math.round(w * dpr()));
      return { ratio: made.ratio, nodes: [made.node, inkLayer(i, w, made.ratio)].filter(Boolean) };
    } })) };
  }
  if (paperMode() && cv.clientWidth) return { host, at: pi, go: turnTo, list: pages.map((p, i) => ({ ratio: cv.clientWidth / cv.clientHeight, draw: async w => ({ ratio: cv.clientWidth / cv.clientHeight, nodes: [paperShot(i, w)] }) })) };
  return null;
}
const READS = [["scroll", "เลื่อนต่อเนื่อง", "ทุกหน้าต่อกัน เลื่อนอ่านขึ้นลง"], ["two", "สองหน้าคู่", "ดูทีละสองหน้าแบบหนังสือ"]];
let readBox = null;
const readMode = () => readBox?.isConnected ? readBox.dataset.mode : "";
function closeRead() { readBox?.io?.disconnect(); readBox?.remove(); readBox = null }
function readView(mode) {
  closeRead(); if (!mode) return;
  const set = pageSet(); if (!set || set.list.length < 2) return void toast("งานนี้มีหน้าเดียว");
  const body = el("div", { className: "xrd-body " + mode });
  const head = el("div", { className: "xrd-head" }, ...[["", "ทีละหน้า"], ...READS].map(([k, t]) => el("button", { type: "button", className: k === mode ? "on" : "", textContent: t, onclick: () => readView(k) })),
    el("button", { type: "button", className: "xrd-x", textContent: "✕", title: "ปิด", ariaLabel: "ปิด", onclick: closeRead }));
  const box = readBox = el("div", { id: "xread" }, head, body); box.dataset.mode = mode;
  /* การปัดในมุมมองนี้คือการเลื่อนอ่าน ไม่ใช่พลิกหน้าหรือเขียนบนกระดานข้างหลัง */
  for (const t of ["pointerdown", "pointerup", "pointermove", "touchstart", "touchmove", "touchend", "wheel"]) box.addEventListener(t, e => e.stopPropagation(), { passive: true });
  set.host.append(box);
  const io = box.io = new IntersectionObserver(list => list.forEach(v => {
    const shot = v.target;
    /* พ้นจอแล้วคืนหน่วยความจำ PDF หลายสิบหน้าจะได้ไม่ทำให้เครื่องค้าง */
    if (!v.isIntersecting) { delete shot.dataset.on; shot.replaceChildren(); return }
    if (shot.dataset.on) return; shot.dataset.on = "1";
    set.list[+shot.dataset.i].draw(shot.clientWidth || 300).then(r => { if (!shot.dataset.on || readBox !== box) return; shot.style.aspectRatio = r.ratio; shot.replaceChildren(...r.nodes) }).catch(e => console.warn(e));
  }), { root: body, rootMargin: "500px 0px" });
  set.list.forEach((pg, i) => {
    const shot = el("span", { className: "xrd-shot" }); shot.dataset.i = i; shot.style.aspectRatio = pg.ratio;
    const cell = el("button", { type: "button", className: "xrd-page", onclick: () => { closeRead(); set.go(i) } }, shot, el("small", { textContent: "หน้า " + (i + 1) }));
    cell.setAttribute("aria-current", i === set.at); body.append(cell); io.observe(shot);
  });
  const now = body.children[set.at]; if (now) body.scrollTop = now.offsetTop - body.offsetTop - 8;
}
function slideshow() {
  const set = pageSet(); if (!set || set.list.length < 2) return void toast("งานนี้มีหน้าเดียว");
  closeRead(); $("#xshow")?.remove();
  const frame = el("div", { className: "xshow-shot" }), count = el("span", {});
  let at = set.at, timer = 0, playing = true, secs = 5, turn = 0;
  const plan = () => { clearTimeout(timer); if (playing && box.isConnected) timer = setTimeout(() => show(at + 1), secs * 1000) };
  async function show(n) {
    at = (n + set.list.length) % set.list.length; const mine = ++turn; clearTimeout(timer);
    const pg = set.list[at], W = innerWidth, H = innerHeight - 64;
    try {
      const r = await pg.draw(Math.min(W, H * pg.ratio)); if (mine !== turn || !box.isConnected) return;
      frame.style.width = Math.min(W, H * r.ratio) + "px"; frame.style.aspectRatio = r.ratio; frame.replaceChildren(...r.nodes);
    } catch (e) { console.warn(e) }
    count.textContent = (at + 1) + " / " + set.list.length; plan();
  }
  const key = e => { if (e.key === "Escape") stop(); else if (e.key === "ArrowRight" || e.key === " ") show(at + 1); else if (e.key === "ArrowLeft") show(at - 1); else return; e.preventDefault(); e.stopPropagation() };
  function stop() { clearTimeout(timer); box.remove(); removeEventListener("keydown", key, true); if (document.fullscreenElement === box) document.exitFullscreen().catch(() => {}) }
  const btn = (text, label, run) => el("button", { type: "button", textContent: text, title: label, ariaLabel: label, onclick: e => { e.stopPropagation(); run(e.currentTarget) } });
  const box = el("div", { id: "xshow", role: "dialog" }, el("div", { className: "xshow-page", onclick: () => show(at + 1) }, frame),
    el("div", { className: "xshow-bar" }, btn("‹", "ก่อนหน้า", () => show(at - 1)), btn("❚❚", "หยุด/เล่นต่อ", b => { playing = !playing; b.textContent = playing ? "❚❚" : "▶"; plan() }), btn("›", "ถัดไป", () => show(at + 1)),
      btn("5 วิ", "ความเร็ว", b => { secs = secs === 5 ? 10 : secs === 10 ? 3 : 5; b.textContent = secs + " วิ"; plan() }), count, btn("✕", "ปิด", stop)));
  box.setAttribute("aria-label", "สไลด์โชว์");
  for (const t of ["pointerdown", "pointerup", "pointermove", "touchstart", "touchmove"]) box.addEventListener(t, e => e.stopPropagation(), { passive: true });
  document.body.append(box); addEventListener("keydown", key, true); show(at);
}
document.addEventListener("click", e => { if (readBox && e.target.closest("#tabs button:not(#tview), #lib")) closeRead() }, true);
const dim = () => { document.body.classList.toggle("xdim"); mediaApply() };
/* มุมมองของวิดีโอ เสียง และลิงก์ */
const mv = { fill: false, top: false, turn: 0, flip: false };
const mediaNode = () => !viewer.hidden && viewer.classList.contains("hasbar") ? viewer.firstElementChild : null;
const videoNode = () => mediaNode()?.tagName === "VIDEO" && mediaNode().videoWidth ? mediaNode() : null;
function mediaApply() {
  viewer.classList.toggle("xvfill", mv.fill); viewer.classList.toggle("xvtop", mv.top); viewer.classList.toggle("xvturn", !!(mv.turn || mv.flip));
  const s = viewer.style, side = mv.turn % 180 !== 0, v = viewer.querySelector(":scope>video");
  const size = mv.fill ? "fill" : mv.top ? "top" : "fit";
  s.setProperty("--xvw", (side ? viewer.clientHeight : viewer.clientWidth) + "px"); s.setProperty("--xvh", (side ? viewer.clientWidth : viewer.clientHeight) + "px");
  s.setProperty("--xvr", mv.turn + "deg"); s.setProperty("--xvf", mv.flip ? -1 : 1);
  /* ภาพที่หมุนหรือกลับด้านอยู่ ปุ่มควบคุมในตัวจะกลับตาม จึงซ่อนแล้วแตะที่ภาพเพื่อเล่นหรือหยุดแทน */
  if (v) { v.controls = !(mv.turn || mv.flip); v.onclick = v.controls ? null : () => v.paused ? v.play() : v.pause() }
  const state = { fit: size === "fit", top: mv.top, fill: mv.fill, turn: !!mv.turn, flip: mv.flip, dim: document.body.classList.contains("xdim") };
  $$("#mediabar [data-mv]").forEach(b => { b.classList.toggle("on", state[b.dataset.mv]); b.setAttribute("aria-pressed", state[b.dataset.mv]) });
}
new ResizeObserver(() => { if (mv.turn) mediaApply() }).observe(viewer);
const media = {
  fit: () => { mv.fill = mv.top = false; mediaApply() },
  top: () => { mv.top = true; mv.fill = false; mediaApply() },
  fill: () => { mv.fill = true; mv.top = false; mediaApply() },
  /* ลิงก์เว็บและยูทูบหมุนเป็นแนวนอนหรือกลับตรง ใช้ได้แม้ล็อกการหมุนหน้าจอไว้ */
  land: () => { mv.turn = mv.turn ? 0 : 90; mediaApply() },
  turn: () => { if (!videoNode()) return void toast("หมุนได้เฉพาะวิดีโอ"); mv.turn = (mv.turn + 90) % 360; mediaApply() },
  flip: () => { if (!videoNode()) return void toast("กลับด้านได้เฉพาะวิดีโอ"); mv.flip = !mv.flip; mediaApply() },
  full: () => { const n = mediaNode(); if (!n) return; if (n.webkitEnterFullscreen && videoNode()) n.webkitEnterFullscreen(); else if (viewer.requestFullscreen) viewer.requestFullscreen().catch(() => focusMode()); else focusMode() },
  canPip: () => !!videoNode() || !!(mediaNode()?.tagName === "VIDEO" && (document.pictureInPictureEnabled || mediaNode().webkitSupportsPresentationMode)),
  pip: () => { const v = videoNode(), no = () => toast("เปิดภาพในภาพไม่ได้"); if (!v) return void no(); if (v.requestPictureInPicture) v.requestPictureInPicture().catch(no); else if (v.webkitSetPresentationMode) v.webkitSetPresentationMode("picture-in-picture"); else no() },
};
/* แถบที่มีสองแท็บ: เครื่องมือของงาน และมุมมอง จำแท็บที่เลือกไว้แม้แถบจะสร้างใหม่ */
const tabAt = {};
function viewTabs(key, name, main, view) {
  const strip = el("div", { className: "xrtabs", role: "tablist" }), panes = [main, view];
  const show = i => { tabAt[key] = i; [...strip.children].forEach((b, k) => { b.classList.toggle("on", k === i); b.setAttribute("aria-selected", k === i) }); panes.forEach((p, k) => p.hidden = k !== i) };
  strip.append(...[name, "มุมมอง"].map((t, i) => el("button", { type: "button", className: "xrtab", role: "tab", textContent: t, onclick: () => show(i) })));
  show(tabAt[key] || 0);
  return [strip, main, view];
}
window.XView = { tabs: viewTabs, read: mode => readView(mode), close: () => closeRead(), show: () => slideshow(), dim: () => dim(), focus: () => focusMode(), media,
  grid: () => { closeRead(); if (!hasPane()) return false; overview(true); return true }, pane: () => $("#tpane").click(),
  apply: () => mediaApply(), fresh: () => { mv.turn = 0; mv.flip = false; queueMicrotask(mediaApply) }, reset: () => { mv.fill = mv.top = mv.flip = false; mv.turn = 0; mediaApply() } };
const canDim = () => !!slidesPage() || (!!deck && !viewer.hidden);
css.textContent += `
#xread{position:absolute;inset:0;z-index:9;display:flex;flex-direction:column;background:var(--bg,#e9edf5);text-align:center}
.xrd-head{flex:none;display:flex;gap:6px;align-items:center;padding:6px 8px;background:var(--card);border-bottom:1px solid var(--line);overflow-x:auto}
.xrd-head button{flex:none;margin:0;min-height:36px;padding:0 12px;border-radius:999px;font-size:.85rem}.xrd-head button.on{background:var(--brand);border-color:var(--brand);color:#fff}.xrd-head .xrd-x{margin-left:auto;width:36px;padding:0;justify-content:center}
.xrd-body{grid-auto-rows:max-content;flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;touch-action:pan-y;overscroll-behavior:contain;padding:12px;display:grid;gap:14px;align-content:start;justify-content:center;grid-template-columns:minmax(0,900px)}
.xrd-body.two{grid-template-columns:repeat(2,minmax(0,640px));gap:12px 6px}
#xread .xrd-page{display:block;width:100%;height:auto;min-height:0;margin:0;padding:0;border:0;border-radius:0;background:transparent;box-shadow:none;color:var(--mute)}
.xrd-shot{display:block;position:relative;width:100%;overflow:hidden;background:#fff;box-shadow:0 2px 10px #17213a26}
.xrd-page[aria-current=true] .xrd-shot{outline:3px solid var(--brand)}
.xrd-shot>img,.xrd-shot>canvas{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:contain}.xrd-shot>*{pointer-events:none}.xrd-shot>.sfit{text-align:left}
.xrd-page small{display:block;padding:3px 0;font-size:.75rem}
#xshow{position:fixed;inset:0;z-index:2000;display:flex;flex-direction:column;background:#000}
.xshow-page{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:hidden}
.xshow-shot{position:relative;max-width:100%;max-height:100%;overflow:hidden;background:#fff}.xshow-shot>img,.xshow-shot>canvas{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:contain}.xshow-shot>*{pointer-events:none}
.xshow-bar{flex:none;display:flex;align-items:center;justify-content:center;gap:10px;padding:8px 8px calc(8px + env(safe-area-inset-bottom,0px));color:#fff}
.xshow-bar button{margin:0;min-width:48px;min-height:44px;border:0;border-radius:999px;background:#ffffff26;color:#fff;font-size:1rem;justify-content:center}
body.xdim #stage,body.xdim #viewer,body.xdim .sstage,body.xdim .xrd-body{background:#0b1220}
#viewer.xvfill:not(.xvturn)>:not(.xsedge){left:0!important;top:0!important;width:100%!important;height:100%!important;max-height:none!important;object-fit:cover;border-radius:0!important}
#viewer.xvtop:not(.xvturn)>:not(.xsedge){top:8px!important}
#viewer.xvfill.xvturn>video{object-fit:cover}
#viewer.xvturn>:is(video,iframe,webview){left:50%!important;top:50%!important;width:var(--xvw)!important;height:var(--xvh)!important;max-width:none!important;max-height:none!important;transform:translate(-50%,-50%) rotate(var(--xvr)) scaleX(var(--xvf))}
`;
function viewItems() {
  const b = document.body.classList, tools = !$("#tools").hidden;
  const ribbon = b.contains("indoc") ? '#wbar [data-wtab="view"]' : b.contains("insheet") ? '#xsheet .xtabs [data-tab="view"]' : slidesPage() ? '#lesson [data-tab="view"]' : "";
  const canZoom = !b.contains("indoc") && !b.contains("insheet") && !b.contains("inlesson") && !!$("#zoombar")?.getClientRects().length;
  const many = (pageSet()?.list.length || 0) > 1, grid = { t: "ภาพรวมทุกหน้า", s: "ดูทั้งหมดเป็นตาราง แตะเพื่อเปิด", go: () => { closeRead(); overview(true) } };
  const layouts = b.contains("indoc") ? [{ t: "เค้าโครงหน้าพิมพ์", s: "แบ่งหน้าตามขนาดกระดาษ", on: !wMeta.web, go: () => wview(false) }, { t: "เค้าโครงเว็บ", s: "ข้อความไหลเต็มความกว้างจอ", on: !!wMeta.web, go: () => wview(true) }]
    : many ? [{ t: "ทีละหน้า", s: "หน้าทำงานปกติ", on: !readMode(), go: closeRead }, ...READS.map(([k, t, s]) => ({ t, s, on: readMode() === k, go: () => readView(k) })),
      ...(hasPane() ? [grid] : []), { t: "สไลด์โชว์อัตโนมัติ", s: "เล่นเต็มจอ เปลี่ยนหน้าเอง", go: slideshow }] : [];
  const linked = /^(IFRAME|WEBVIEW)$/.test(mediaNode()?.tagName);
  if (mediaNode()) layouts.push({ t: "พอดีจอ", s: "เห็นภาพครบทั้งหมด", on: !mv.fill && !mv.top, go: media.fit }, { t: "ชิดบน", s: "เหลือที่ด้านล่างไว้เขียน", on: mv.top, go: media.top }, { t: "เต็มกรอบ", s: "ขยายจนเต็มพื้นที่", on: mv.fill, go: media.fill },
    ...(linked ? [{ t: "แนวนอน", s: "หมุนดูเต็มจอ แม้ล็อกการหมุนไว้", on: !!mv.turn, go: media.land }] : []),
    ...(videoNode() ? [{ t: "หมุนภาพ 90°", s: "แตะซ้ำเพื่อหมุนต่อ", on: !!mv.turn, go: media.turn }, { t: "กลับซ้ายขวา", s: "ภาพสะท้อนแบบกระจก", on: mv.flip, go: media.flip }, { t: "ภาพในภาพ", s: "วิดีโอลอยเหนือหน้าอื่น", go: media.pip }] : []),
    { t: "ดูเต็มจอ", go: media.full });
  return [...(layouts.length ? ["รูปแบบการแสดง", ...layouts, "-"] : []), "บานหน้าต่าง",
    ...(!hasPane() ? [] : [{ t: "บานนำทาง", s: "ภาพย่อหน้า ชีต หัวข้อ หรือรายการ", on: navShown(), go: () => $("#tpane").click() }, ...(many ? [] : [grid])]),
    { t: "แถบเครื่องมือเขียน", on: tools, go: () => $("#tLeft").click() },
    "-", "หน้าจอ",
    { t: "โหมดโฟกัส", s: "ซ่อนแถบ เหลือแต่งาน", go: focusMode },
    ...(canDim() ? [{ t: "พื้นหลังมืด", s: "ลดแสงรอบงาน", on: b.contains("xdim"), go: dim }] : []),
    ...(document.fullscreenEnabled ? [{ t: "เต็มจอ", on: !!document.fullscreenElement, go: () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}) }] : []),
    ...(canZoom ? [{ t: "ขยาย", go: () => setZoom(zoom + .25) }, { t: "ย่อ", go: () => setZoom(zoom - .25) }, { t: "พอดีหน้าจอ (100%)", go: () => setZoom(1) }] : []),
    "-",
    ...(ribbon && castShown(ribbon) ? [{ t: "ตัวเลือกมุมมองของงานนี้", s: "ไม้บรรทัด เส้นตาราง การย่อขยาย และอื่นๆ", go: () => { const t = castShown(ribbon); if (t.getAttribute("aria-selected") !== "true") t.click() } }] : []),
    { t: "ธีมและการแสดงผล", go: () => $("#mdisplay").click() }];
}
const tview = el("button", { type: "button", id: "tview", title: "มุมมอง", innerHTML: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v14H4zM4 10h16M10 10v9"/></svg><span>มุมมอง</span>', onclick: () => wmenuAt("view", viewItems(), tview) });
tview.setAttribute("aria-label", "มุมมอง");
$("#tabs").insertBefore(tview, tshare2);

/* ---------- ไม้บรรทัด ---------- */
const HALF = 36, CM = 96 / 2.54;
let rule = null, R = { x: 0, y: 0, a: 0 };
const norm = d => { d = ((d % 360) + 360) % 360; return d > 180 ? d - 360 : d };
function drawRule() {
  rule.style.left = R.x + "px"; rule.style.top = R.y + "px"; rule.style.transform = `rotate(${R.a}deg)`;
  const b = rule.querySelector("[data-r=ang]"); b.textContent = Math.abs(Math.round(norm(R.a))) + "°";
}
function makeRule() {
  let ticks = "";
  for (let i = -210; i <= 210; i++) { const x = 800 + i * CM / 10; if (x < 0 || x > 1600) continue; const h = i % 10 === 0 ? 14 : i % 5 === 0 ? 10 : 6; ticks += `M${x.toFixed(1)} 0v${h}M${x.toFixed(1)} 72v${-h}` }
  let nums = ""; for (let i = -21; i <= 21; i++) nums += `<text x="${800 + i * CM}" y="25" text-anchor="middle" font-size="10">${Math.abs(i)}</text>`;
  rule = el("div", { id: "rule", role: "group", ariaLabel: "ไม้บรรทัด ลากเพื่อเลื่อน" });
  rule.innerHTML = `<svg viewBox="0 0 1600 72" preserveAspectRatio="none"><path d="${ticks}" stroke="#6b5d18" stroke-width="1"/><g fill="#6b5d18">${nums}</g></svg><button type="button" data-r="off" aria-label="เก็บไม้บรรทัด">✕</button><button type="button" data-r="ang" title="แตะเพื่อหมุนทีละ ๔๕ องศา">0°</button><button type="button" data-r="rot" aria-label="ลากเพื่อหมุนไม้บรรทัด">↻</button>`;
  $("#stage").append(rule);
  const pts = new Map(); let base = null;
  const local = e => { const r = $("#stage").getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] };
  const reset = rot => { const list = [...pts.values()]; base = { R: { ...R }, rot, p: list.map(p => [...p]) } };
  rule.addEventListener("pointerdown", e => {
    e.stopPropagation(); e.preventDefault();
    const btn = e.target.closest("button");
    /* ปากกาที่เริ่มบนไม้บรรทัด คือการขีดตามขอบ ไม่ใช่การลากไม้ */
    if (!btn && e.pointerType === "pen" && (tool === "pen" || tool === "hi")) return void cv.onpointerdown(e);
    if (btn && btn.dataset.r !== "rot") return;
    rule.setPointerCapture(e.pointerId); pts.set(e.pointerId, local(e)); reset(!!btn);
  });
  rule.addEventListener("pointermove", e => {
    if (!pts.has(e.pointerId)) return; e.stopPropagation(); pts.set(e.pointerId, local(e));
    const now = [...pts.values()], was = base.p, ang = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI, c = [base.R.x, base.R.y];
    if (base.rot) R.a = base.R.a + ang(c, now[0]) - ang(c, was[0]);
    else {
      R.x = base.R.x + now[0][0] - was[0][0]; R.y = base.R.y + now[0][1] - was[0][1];
      if (now.length > 1) R.a = base.R.a + ang(now[0], now[1]) - ang(was[0], was[1]);
    }
    /* ดูดเข้ามุมสำคัญเมื่อใกล้ */
    const near = Math.round(R.a / 45) * 45; if (Math.abs(R.a - near) < 2) R.a = near;
    const s = $("#stage"); R.x = Math.max(0, Math.min(s.clientWidth, R.x)); R.y = Math.max(0, Math.min(s.clientHeight, R.y));
    drawRule();
  });
  const up = e => { if (pts.delete(e.pointerId) && pts.size) reset(base.rot) };
  rule.addEventListener("pointerup", up); rule.addEventListener("pointercancel", up);
  rule.addEventListener("click", e => { e.stopPropagation(); const a = e.target.closest("button")?.dataset.r; if (a === "off") ruler(false); if (a === "ang") { R.a = norm(Math.floor(R.a / 45 + 1.01) * 45); drawRule() } });
}
function ruler(on) {
  if (on && !rule) makeRule();
  if (rule) rule.hidden = !on;
  $("#truler").classList.toggle("on", on); $("#truler").setAttribute("aria-pressed", String(on));
  if (!on) return;
  const s = $("#stage"); R = { x: s.clientWidth / 2, y: s.clientHeight / 2, a: R.a }; drawRule();
  if (tool !== "pen" && tool !== "hi" && tool !== "erase") setTool("pen");
  toast("ขีดเส้นตามขอบไม้บรรทัดได้เลย");
}
css.textContent += "#rule[hidden]{display:none}";
$("#truler").onclick = () => ruler(!rule || rule.hidden);
/* จุดที่เขียนใกล้ขอบ ถูกดึงเข้าหาขอบเดียวกันตลอดเส้น */
function edge(e) {
  if (!rule || rule.hidden || !rule.offsetParent) return null;
  const s = $("#stage").getBoundingClientRect(), a = R.a * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), dx = e.clientX - s.left - R.x, dy = e.clientY - s.top - R.y, d = dy * ux - dx * uy, t = dx * ux + dy * uy;
  return Math.abs(t) <= 800 && Math.abs(d) >= HALF - 20 && Math.abs(d) <= HALF + 28 ? Math.sign(d) : null;
}
function onEdge(e, side) {
  const s = $("#stage").getBoundingClientRect(), a = R.a * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), ox = s.left + R.x, oy = s.top + R.y, t = (e.clientX - ox) * ux + (e.clientY - oy) * uy, d = side * (HALF + 1.5);
  return { clientX: ox + ux * t - uy * d, clientY: oy + uy * t + ux * d, pointerId: e.pointerId, pointerType: e.pointerType, button: e.button, preventDefault: () => e.preventDefault(), getCoalescedEvents: () => (e.getCoalescedEvents ? e.getCoalescedEvents() : []).map(q => onEdge(q, side)) };
}
const down0 = cv.onpointerdown, move0 = cv.onpointermove;
let ruled = null;
cv.onpointerdown = e => {
  const side = tool === "pen" || tool === "hi" ? edge(e) : null;
  if (side === null) return down0(e);
  const had = live; down0(onEdge(e, side)); if (live && live !== had) ruled = { line: live, side };
};
cv.onpointermove = e => move0(ruled && live === ruled.line && e.pointerId === live.id ? onEdge(e, ruled.side) : e);

/* ---------- ตารางคำนวณ ---------- */
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const host = el("div", { id: "xsheet", hidden: true }); $("#stage").before(host);
let shown = "", job = null, timer = 0, loads = 0;
const sheetDoc = () => { const e = trail[ti]; return e && e.doc && !e.f && (N.lib || []).find(x => x.fid === e.doc && x.kind === "sheet") || null };
const SDRAFT = "xstage-sheetdraft";
function flush() {
  const j = job; job = null; clearTimeout(timer); if (!j) return Promise.resolve();
  sheetWaiting.set(j.id, j.v);
  return sheetWrite(j.id);
}
const sheetWaiting = window.sheetPending = new Map();
/* เขียนไม่ได้: เก็บฉบับล่าสุดไว้ในหน่วยความจำและแบบร่าง แจ้งเตือน แล้วลองใหม่จนสำเร็จ */
function sheetWrite(id) {
  return XSave.run("sheet:" + id, async () => {
    const v = sheetWaiting.get(id); if (!v) return;
    try { await docPut(id, v) } catch (e) { try { localStorage.setItem(SDRAFT, JSON.stringify({ id, v })) } catch (x) {} throw e }
    if (sheetWaiting.get(id) !== v) return;
    sheetWaiting.delete(id);
    try { if (JSON.parse(localStorage.getItem(SDRAFT))?.id === id) localStorage.removeItem(SDRAFT) } catch (e) {}
  }).then(ok => { if (ok) changed(); return ok });
}
window.sheetFlush = () => { if (XSheet.isOpen) XSheet.flush(); return flush() };
function record(data, text) {
  const x = (N.lib || []).find(y => y.fid === shown); if (!x) return;
  x.text = text; x.t = x.rev = Date.now(); draftMark(x.fid, sheetBlank(data)); navKeep();
  if (job && job.id !== x.fid) flush();
  job = { id: x.fid, v: { s: [], sheet: data, text, rev: x.rev } }; clearTimeout(timer); timer = setTimeout(flush, 500);
}
const leaveDraft = () => { if (XSheet.isOpen) XSheet.flush(); if (job) { try { localStorage.setItem(SDRAFT, JSON.stringify(job)) } catch (e) {} flush() } };
addEventListener("visibilitychange", () => { if (document.hidden) leaveDraft() }); addEventListener("pagehide", leaveDraft);
async function load(x) {
  const n = ++loads; host.classList.add("wait"); await flush();
  const rec = await docGet(x.fid).catch(() => null); if (n !== loads) return;
  let v = sheetWaiting.get(x.fid) || rec && rec.pages && rec.pages[0], draft = null; try { draft = JSON.parse(localStorage.getItem(SDRAFT)) } catch (e) {}
  if (draft && draft.id === x.fid && draft.v.rev === x.rev && !(v && v.rev >= x.rev)) v = draft.v, docPut(x.fid, v).catch(e => console.warn(e));
  host.classList.remove("wait"); XSheet.open(v && v.sheet);
}
const typer0 = typer;
typer = function () {
  typer0();
  const x = $("#viewer").hidden && $("#web").hidden ? sheetDoc() : null;
  if (!x) { if (shown) { XSheet.close(); flush(); loads++; shown = ""; wdropClose() } host.hidden = true; document.body.classList.remove("insheet"); return }
  document.body.classList.add("insheet"); host.hidden = false;
  if (shown !== x.fid) { if (shown) XSheet.close(), flush(); shown = x.fid; setTool("move"); load(x); if (!APP && !REDIR && !window.google?.accounts?.oauth2) gsi().catch(() => {}) }
};
window.newSheet = () => openEntry(draftNew(newEntry("sheet", autoName("ตารางคำนวณ"), { text: "" })));
/* ---------- บานนำทางของเอกสารและตาราง: หน้าตาเดียวกับบานของรายการอื่น ---------- */
const docPane = (() => {
  document.head.append(el("style", { textContent: `
#center.side #tsort{display:none}
#center.wdoc #thumbs{bottom:calc(33px + env(safe-area-inset-bottom,0px))}
#center.side.thumbs #thumbs{display:block!important}
#center.side #tthumbs{display:inline-flex!important}#center.side.thumbs #tthumbs{display:none!important}
#center.wsheet #tthumbs{left:4px;width:30px;min-width:30px;height:28px;min-height:28px;border-radius:8px;box-shadow:none}
/* เอกสารและตารางเปิดปิดบานนำทางจากแท็บ “มุมมอง” จึงไม่มีปุ่ม « » ซ้อนอีก */
:is(#center.wdoc,#center.wsheet) #tthumbs#tthumbs,:is(#center.wdoc,#center.wsheet) #tfold{display:none!important}
@media(min-width:701px){
#center.wdoc.thumbs #stage{margin-left:128px}
#center.wsheet.thumbs #xsheet :is(.xfbar,.xwork,.xbottom,.xstatus){margin-left:128px}
body.insheet #center.wsheet.thumbs>#stage{left:128px}
:root[data-hand="left"] #center.wsheet.thumbs #xsheet :is(.xfbar,.xwork,.xbottom,.xstatus){margin-left:0;margin-right:128px}
:root[data-hand="left"] body.insheet #center.wsheet.thumbs>#stage{left:0;right:128px}
:root[data-hand="left"] #center.wdoc.thumbs #stage{margin-left:0!important;margin-right:128px}}
#wseg{display:none;flex:1;min-width:0;gap:2px}#center.wdoc #wseg{display:flex}
#thead #wseg button{flex:1;width:auto;min-width:0;height:38px;font-size:12px;border-radius:8px;padding:0 2px}#thead #wseg button.on{background:var(--brand);color:#fff}
#tlist .wmini{position:relative;overflow:hidden;background:#fff;width:100%}#tlist .wclone{position:absolute;left:0;top:0;max-width:none;box-sizing:border-box;transform-origin:0 0;pointer-events:none;text-align:left}
#tlist button.whead{text-align:left;font-size:12.5px;line-height:1.35;padding:6px;margin:0 0 4px;white-space:normal;word-break:break-word}
#tlist canvas.xmini{min-height:0}
#tlist button.xshead{position:relative;font-weight:700;font-size:12.5px;padding:7px 6px;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border:0;border-bottom:3px solid var(--line);border-radius:6px}
#tlist button.xshead.cur{background:var(--soft)}` }));
  const seg = el("div", { id: "wseg", role: "group" });
  $("#thead").append(seg);
  let kind = "", view_ = "page", timer = 0, last = "", cloned = false, seen = null, pagesOfPane = [], spin = 0;
  const now_ = () => document.body.classList.contains("insheet") ? "wsheet" : document.body.classList.contains("indoc") && !$("#typing").hidden ? "wdoc" : "";
  const shut = () => { if (narrow()) navSet(false) };
  const tile = (title, run) => { const b = el("button", { type: "button", className: "tadd", textContent: "＋", title, onclick: () => run(b) }); b.setAttribute("aria-label", title); return b };
  /* ---- เอกสาร: ภาพย่อทีละหน้า ---- */
  function cloneRules() {
    if (cloned) return; cloned = true; const out = [];
    for (const sheet of document.styleSheets) { if (sheet.ownerNode?.id === "pgcss") continue; let rules; try { rules = sheet.cssRules } catch (e) { continue }
      for (const r of rules) if (r.selectorText && /#page(?![\w-])/.test(r.selectorText)) out.push(r.cssText.replace(/#page(?![\w-])/g, ".wclone")) }
    document.head.append(el("style", { textContent: out.join("\n") }));
  }
  /* จอกว้างใช้หน้ากระดาษจริง จอแคบ (ข้อความไหลตามจอ) แบ่งหน้าตามความสูงกระดาษและตัวแบ่งหน้า */
  function geometry() {
    const p = wpage(), width = p.offsetWidth || PW, sheet = paged(), height = sheet ? PH : Math.round(width * PH / PW), kids = [...p.children];
    const own = c => c.offsetParent === p, topOf = c => c.offsetTop - (own(c) ? 0 : p.offsetTop), leftOf = c => c.offsetLeft - (own(c) ? 0 : p.offsetLeft);
    const tops = [0], pageOf = [];
    if (sheet) { for (let k = 1; k < wPages; k++) tops.push(k * PITCH); kids.forEach(c => pageOf.push(Math.max(0, Math.min(wPages - 1, Math.floor(topOf(c) / PITCH))))) }
    else {
      const pad = parseFloat(getComputedStyle(p).paddingTop) || 0; let cut = false;
      for (const c of kids) {
        const top = topOf(c), base = tops[tops.length - 1];
        if (cut || top + c.offsetHeight > base + height && top > base + pad + 1) tops.push(top - pad);
        cut = c.matches("hr.pb"); pageOf.push(tops.length - 1);
      }
      if (cut) tops.push(topOf(kids.at(-1)) + kids.at(-1).offsetHeight);
    }
    return { p, width, height, kids, tops, pageOf, topOf, leftOf, count: tops.length };
  }
  const zoomOf = p => p.getBoundingClientRect().height / (p.offsetHeight || 1) || 1;
  function current() {
    const g = geometry(), t = $("#typing").getBoundingClientRect(), y = (t.top + t.height * .35 - g.p.getBoundingClientRect().top) / zoomOf(g.p);
    return Math.max(0, g.tops.findLastIndex(v => v <= y));
  }
  function goPage(n) {
    const g = geometry(), t = $("#typing");
    t.scrollTop += g.p.getBoundingClientRect().top - t.getBoundingClientRect().top + g.tops[Math.min(n, g.count - 1)] * zoomOf(g.p) - (n ? 8 : 12);
    mark();
  }
  function draw(box, n) {
    const g = geometry(), k = box.clientWidth / g.width; if (!k) return;
    const cs = getComputedStyle(g.p), copy = el("div", { className: "wclone" + (g.p.classList.contains("marks") ? " marks" : "") });
    copy.setAttribute("data-noi18n", "");
    copy.style.cssText = `width:${g.width}px;height:${g.height}px;min-height:0;margin:0;padding:0;box-shadow:none;border:0;background:transparent;font-family:${cs.fontFamily};font-size:${cs.fontSize};line-height:${cs.lineHeight};color:${cs.color};transform:scale(${k})`;
    const start = g.tops[n], end = Math.min(g.height, (g.tops[n + 1] ?? Infinity) - start);
    for (const c of g.kids) {
      const top = g.topOf(c) - start, h = c.offsetHeight; if (top + h <= 0 || top >= end) continue;
      const x = c.cloneNode(true); x.removeAttribute("id"); x.querySelectorAll("[id]").forEach(q => q.removeAttribute("id"));
      Object.assign(x.style, { position: "absolute", margin: "0", left: g.leftOf(c) + "px", top: top + "px", width: c.offsetWidth + "px", boxSizing: "border-box" });
      copy.append(x);
    }
    box.style.background = cs.backgroundColor; box.replaceChildren(copy);
  }
  /* แทรกหน้าเปล่าให้เป็นหน้าที่ at (0 = บนสุด) ด้วยตัวแบ่งหน้าของเอกสารเอง */
  function addPage(at) {
    const g = geometry(), p = g.p, kids = g.kids, next = kids.find((c, i) => g.pageOf[i] >= at);
    const blank = el("p", {}, el("br")), br = () => el("hr", { className: "pb" });
    if (!next) p.append(br(), blank);
    else if (next === kids[0] || next.previousElementSibling?.matches("hr.pb")) next.before(blank, br());
    else next.before(br(), blank, br());
    docChanged(); repaginate(); setTimeout(() => { list(); goPage(Math.min(at, geometry().count - 1)) }, 120);
  }
  function pageMenu(anchor) {
    const n = current(), end = geometry().count;
    wmenuAt("wpageadd", ["เพิ่มหน้าเปล่า", { t: "หลังหน้านี้", go: () => addPage(n + 1) }, { t: "ก่อนหน้านี้", go: () => addPage(n) }, { t: "บนสุด", go: () => addPage(0) }, { t: "ล่างสุด", go: () => addPage(end) },
      "-", { t: "แทรกรูปภาพ…", go: () => $("#wimg").click() }], anchor);
  }
  function docList() {
    cloneRules();
    seg.replaceChildren(...[["page", "หน้า"], ["head", "หัวเรื่อง"]].map(([v, t]) => el("button", { type: "button", textContent: t, className: view_ === v ? "on" : "", onclick: () => { view_ = v; list() } })));
    seen?.disconnect();
    if (view_ === "head") {
      const found = headings(wpage());
      tlist.replaceChildren(...(found.length ? found.map(h => { const b = el("button", { type: "button", className: "whead", textContent: h.textContent.trim().slice(0, 80), onclick: () => { h.scrollIntoView({ block: "start" }); shut() } }); b.style.paddingLeft = 6 + (+h.tagName[1] - 1) * 10 + "px"; b.setAttribute("data-noi18n", ""); return b })
        : [el("small", { textContent: "ยังไม่มีหัวเรื่อง" })]));
      return;
    }
    const g = geometry();
    seen = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; seen.unobserve(e.target); draw(e.target, +e.target.dataset.n) }), { root: thumbs, rootMargin: "300px" });
    const items = Array.from({ length: g.count }, (_, n) => {
      const box = el("div", { className: "wmini" }); box.dataset.n = n; box.style.aspectRatio = g.width + "/" + g.height;
      const b = el("button", { type: "button", onclick: () => { goPage(n); shut() } }, box, el("small", { textContent: String(n + 1) })); b.setAttribute("aria-label", "หน้า " + (n + 1));
      seen.observe(box); return el("div", { className: "titem" }, b);
    });
    tlist.replaceChildren(...items, tile("เพิ่มหน้า", pageMenu));
    mark();
  }
  /* ---- ตาราง: แยกตามแผ่นงาน แล้วภาพย่อทีละหน้ากระดาษตามขนาดที่ตั้งไว้ ---- */
  function sheetThumb(sh, pg) {
    const W = 208, k = W / sh.W, c = el("canvas", { className: "xmini", width: W, height: Math.round(sh.H * k) }), x = c.getContext("2d");
    x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
    const z = k * sh.k, ox = sh.margin * k, oy = sh.margin * k, X = [0], Y = [0];
    pg.cols.forEach(w => X.push(X.at(-1) + w)); pg.rows.forEach(h => Y.push(Y.at(-1) + h));
    x.save(); x.beginPath(); x.rect(ox, oy, W - ox * 2, c.height - oy * 2); x.clip();
    for (const [r, q, text, bg, fc, bold] of pg.cells) {
      const a = ox + X[q] * z, t = oy + Y[r] * z, w = pg.cols[q] * z, h = pg.rows[r] * z; if (!h) continue;
      if (bg) x.fillStyle = bg, x.fillRect(a, t, w, h);
      if (text === "") continue;
      x.fillStyle = fc || "#17213a"; x.font = (bold ? "700 " : "") + Math.max(5, 13.5 * z) + "px Sarabun,sans-serif"; x.textBaseline = "middle"; x.fillText(String(text).slice(0, 40), a + 2, t + h / 2);
    }
    x.strokeStyle = "#d5dbea"; x.lineWidth = .5;
    for (const v of X) { x.beginPath(); x.moveTo(ox + v * z, oy); x.lineTo(ox + v * z, oy + Y.at(-1) * z); x.stroke() }
    for (const v of Y) { x.beginPath(); x.moveTo(ox, oy + v * z); x.lineTo(ox + X.at(-1) * z, oy + v * z); x.stroke() }
    x.restore(); return c;
  }
  /* บานนำทางแสดงเฉพาะแผ่นงานที่เลือก (สลับแผ่นและย้ายลำดับที่แท็บด้านล่าง) */
  function sheetList(data) {
    const i = Math.max(0, data.findIndex(sh => sh.on)), sh = data[i];
    if (!sh) return;
    const name = el("span", { textContent: sh.name }); name.setAttribute("data-noi18n", "");
    const head = el("button", { type: "button", className: "xshead cur", title: "แตะเพื่อจัดการแผ่นงาน", onclick: () => XSheet.menu(head) }, name);
    if (sh.color) head.style.borderBottomColor = sh.color;
    const item = el("div", { className: "titem" }, head);
    sh.pages.forEach((pg, n) => {
      const b = el("button", { type: "button", className: "xpg", onclick: () => { XSheet.go(i, pg.r, pg.c); mark(n); shut() } }, sheetThumb(sh, pg), el("small", { textContent: String(n + 1) }));
      b.setAttribute("aria-label", "หน้า " + (n + 1)); b.dataset.s = i; item.append(b);
    });
    tlist.replaceChildren(item, tile("แทรกแผ่นงานใหม่", () => XSheet.add()));
    pagesOfPane = sh.pages; mark();
    const on = tlist.querySelector(".xpg.on"); if (on) on.scrollIntoView({ block: "nearest" });
  }
  function list(force = true) {
    if (!kind || !center.classList.contains("thumbs") || tlist.querySelector(".drag")) return;
    if (kind === "wdoc") return docList();
    if (!XSheet.isOpen || host_().classList.contains("wait")) return later(false);
    const data = XSheet.list(), key = JSON.stringify(data);
    if (force || key !== last) { last = key; sheetList(data) }
  }
  const host_ = () => $("#xsheet");
  function later(force) { clearTimeout(timer); timer = setTimeout(() => list(force), kind === "wdoc" ? 500 : 180) }
  function mark(chosen) {
    if (kind === "wsheet") {
      if (!XSheet.isOpen) return;
      const at = XSheet.at();
      const n = chosen ?? pagesOfPane.findIndex(p => at.r >= p.r && at.r <= p.r1 && at.c >= p.c && at.c <= p.c1);
      return void [...tlist.querySelectorAll(".xpg")].forEach((b, i) => b.classList.toggle("on", i === n));
    }
    if (kind !== "wdoc" || view_ !== "page") return; const n = current(); [...tlist.querySelectorAll(":scope>.titem>button")].forEach((b, i) => b.classList.toggle("on", i === n)) }
  function sync() {
    const next = now_();
    if (next !== kind) {
      if (kind) { center.classList.remove("side", kind); if (!next && !center.classList.contains("paged") && !center.classList.contains("deck")) { center.classList.remove("thumbs"); tlist.replaceChildren() } seg.replaceChildren(); seen?.disconnect() }
      kind = next; last = "";
      if (next) { center.classList.remove("paged", "many", "deck", "multi"); center.classList.add("side", next); center.classList.toggle("thumbs", navWant()); tlist.replaceChildren(); view_ = "page" }
      requestAnimationFrame(fit);
    }
    if (kind) later(true);
  }
  let raf = 0;
  $("#typing").addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; mark() }) }, { passive: true });
  /* เปิดบาน: สร้างรายการทันที */
  new MutationObserver(() => { const open = center.classList.contains("thumbs"); if (kind && open) later(false) }).observe(center, { attributes: true, attributeFilter: ["class"] });
  const paginate_ = paginate;
  paginate = function () { paginate_(); if (kind === "wdoc" && center.classList.contains("thumbs")) later(true) };
  const typer1 = typer;
  typer = function () { typer1(); sync() };
  return {
    sync, sheets: () => { if (kind === "wsheet") later(false) },
    scrolled: () => { if (kind === "wsheet" && !spin && center.classList.contains("thumbs")) spin = requestAnimationFrame(() => { spin = 0; mark() }) },
    top: () => kind === "wsheet" ? host_().offsetTop + host_().querySelector(".xfbar").offsetTop : null,
  };
})();
window.docPane = docPane;

const current_ = () => (N.lib || []).find(y => y.fid === shown);
const fileName = ext => safeName(current_()?.name || "ตารางคำนวณ").replace(/\.(xlsx|csv)$/i, "") + ext;
const makeXlsx = async () => { XSheet.flush(); await lib("exceljs"); return XSheetIO.write(XSheet.data()) };
const failed = what => e => { console.warn(e); walert(what + "ไม่สำเร็จ: " + (e.message || e.name)) };
const csvBlob = () => new Blob(["\ufeff" + XSheet.csv()], { type: "text/csv" });
const picker = (accept, go) => { const i = el("input", { type: "file", accept, hidden: true }); i.onchange = () => { const f = i.files[0]; i.remove(); if (f) go(f) }; document.body.append(i); i.click() };

async function importSheet(file, src) {
  toast("กำลังเปิดตาราง…");
  let data, skipped = 0;
  if (/\.csv$/i.test(file.name)) data = XSheet.fromCsv(await file.text());
  else { await lib("exceljs"); ({ data, skipped } = await XSheetIO.read(await file.arrayBuffer())) }
  await flush();
  const g = src ? src.g : view === "docs" ? folder : "", rev = Date.now(), x = newEntry("sheet", file.name.replace(/\.(xlsx|csv)$/i, "") || "ตาราง", { text: "", rev });
  if (g) x.g = g; else delete x.g;
  await docPut(x.fid, { s: [], sheet: data, text: "", rev });
  const now = src && (N.lib || []).find(y => y.fid === src.fid); if (now) now.conv = x.fid;
  navKeep(); libRender(); await openEntry(x);
  if (skipped) setTimeout(() => walert("เปิดแล้ว แต่บางส่วนนำมาไม่ครบ (เช่น เกิน 5,000 แถว 200 คอลัมน์ หรือกฎ/รูปที่ยังไม่รองรับ) ไฟล์ต้นฉบับยังอยู่ในคลัง"), 300);
}
const isSheetFile = x => !x.kind && /\.(xlsx|csv)$/i.test(x.name);
let busy = Promise.resolve();
function openSheetFile(fid) {
  return busy = busy.then(async () => {
    const x = (N.lib || []).find(y => y.fid === fid); if (!x) return;
    const had = x.conv && (N.lib || []).find(y => y.fid === x.conv); if (had) return openEntry(had);
    const rec = await fstore("readonly", st => st.get(x.fid)); if (!rec) return void intoTab(() => openStored(x.fid));
    await importSheet(new File([rec.buf || rec.file], x.name, { type: rec.buf ? rec.type : rec.file.type }), x);
  }).catch(failed("เปิดไฟล์ตาราง"));
}
async function addSheetFile(f) { if (!await libAdd(f, view === "docs" ? folder : "")) return walert("ไฟล์ใหญ่เกินไป"); await openSheetFile(fileId(f)) }
const libOpen0 = libOpen; libOpen = x => isSheetFile(x) ? openSheetFile(x.fid) : libOpen0(x);
const openFiles0 = openFiles; openFiles = list => { const all = [...list]; if (all.length === 1 && /\.(xlsx|csv)$/i.test(all[0].name)) return void addSheetFile(all[0]).catch(failed("เปิดไฟล์")); openFiles0(all) };
const pick0 = $("#lpick").onchange;
$("#lpick").onchange = async e => { const list = [...e.target.files]; await pick0(e); if (list.length === 1 && /\.(xlsx|csv)$/i.test(list[0].name) && (N.lib || []).some(y => y.fid === fileId(list[0]))) await openSheetFile(fileId(list[0])) };

const coverArt0 = coverArt;
coverArt = function (c, x) {
  if (x.kind !== "sheet" && !isSheetFile(x)) return coverArt0(c, x);
  const rows = String(x.text || "").split("\n").slice(0, 9).map(l => l.split("\t"));
  const table = el("table", {}, ...Array.from({ length: 9 }, (_, r) => el("tr", {}, ...Array.from({ length: 4 }, (_, i) => el("td", { textContent: rows[r]?.[i] || "" })))));
  c.className = "cover xcov"; c.replaceChildren(table, el("span", { className: "wtag", textContent: "XLSX" }));
};
const refresh0 = refreshOpen;
refreshOpen = async function (id) { if (id.startsWith("doc:") && id.slice(4) === shown) return load(current_()); return refresh0(id) };

/* ---------- Google ชีต ---------- */
const SCOPE = "https://www.googleapis.com/auth/drive.file", GKEY = "xstage-gsheet";
let gtok = null, gwait = null, gcli = null;
const rand = () => [...crypto.getRandomValues(new Uint8Array(18))].map(b => b.toString(16).padStart(2, "0")).join("");
function sheetToken(op) {
  if (gtok && gtok.until > Date.now()) return Promise.resolve(gtok.t);
  if (REDIR) {
    const state = "notes.sheet." + rand();
    localStorage.setItem(GKEY, JSON.stringify({ state, fid: shown, op, at: Date.now() }));
    return flush().then(() => inkFlush()).then(() => { leaving = true; location.assign("https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({ client_id: GCID, redirect_uri: GBACK, response_type: "token", scope: SCOPE, include_granted_scopes: "false", state, ...(SY.email ? { login_hint: SY.email } : { prompt: "select_account" }) })); return new Promise(() => {}) });
  }
  if (!window.google?.accounts?.oauth2) { gsi().catch(() => {}); return Promise.reject(new Error("กำลังเตรียมระบบล็อกอิน กรุณาแตะอีกครั้ง")) }
  gcli = gcli || google.accounts.oauth2.initTokenClient({ client_id: GCID, scope: SCOPE, include_granted_scopes: false,
    callback: r => { const w = gwait; gwait = null; if (!w) return; if (r.access_token && String(r.scope || "").includes("drive.file")) { gtok = { t: r.access_token, until: Date.now() + (+r.expires_in - 60) * 1000 }; w[0](gtok.t) } else w[1](new Error("ยังไม่ได้อนุญาตให้สร้างไฟล์ใน Google Drive")) },
    error_callback: () => { const w = gwait; gwait = null; if (w) w[1](new Error("ปิดหน้าต่าง Google ก่อนเสร็จ หรือเบราว์เซอร์บล็อกป๊อปอัป")) } });
  return new Promise((ok, no) => { gwait = [ok, no]; gcli.requestAccessToken(SY.email ? { prompt: "", login_hint: SY.email } : { prompt: "select_account" }) });
}
async function api(token, url, opt = {}) {
  const r = await fetch(url, { ...opt, cache: "no-store", headers: { ...opt.headers, Authorization: "Bearer " + token } });
  if (r.status === 401) gtok = null;
  if (!r.ok) { let why = ""; try { why = (await r.json()).error.message } catch (e) {} throw Object.assign(new Error("Google ตอบ " + r.status + " " + why.slice(0, 160)), { status: r.status }) }
  return r;
}
async function upload(token, id, name, blob) {
  const mark = "xstage" + rand(), meta = id ? {} : { name, mimeType: "application/vnd.google-apps.spreadsheet" };
  const body = new Blob([`--${mark}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${mark}\r\nContent-Type: ${XLSX}\r\n\r\n`, blob, `\r\n--${mark}--`]);
  return (await api(token, UPLOAD + (id ? "/" + id : "") + "?uploadType=multipart&fields=id,modifiedTime,webViewLink", { method: id ? "PATCH" : "POST", headers: { "Content-Type": "multipart/related; boundary=" + mark }, body })).json();
}
const openLink = url => wform("Google ชีต", [[null, "พร้อมแล้ว แก้ใน Google ชีตเสร็จ ให้กลับมากด ดึงการแก้ไขกลับ"]], [["ปิด", null], ["เปิด Google ชีต", () => window.open(url, "_blank", "noopener"), true]]);
async function push(token, x) {
  const made = await upload(token, x.gid, x.name, await makeXlsx());
  x.gid = made.id; x.gtime = made.modifiedTime; x.t = Date.now(); navKeep(); changed(); openLink(made.webViewLink);
}
async function pull(token, x) {
  const blob = await (await api(token, DRIVE + "files/" + x.gid + "/export?mimeType=" + encodeURIComponent(XLSX))).arrayBuffer();
  await lib("exceljs"); const { data } = await XSheetIO.read(blob);
  /* แผนภูมิและรูปในแอปคงของเดิมไว้ */
  for (const old of XSheet.data().sheets) { const s = data.sheets.find(y => y.name === old.name); if (s && old.objs.length) s.objs = old.objs; if (s) s.filter = old.filter }
  XSheet.replace(data);
  const meta = await (await api(token, DRIVE + "files/" + x.gid + "?fields=modifiedTime")).json(); x.gtime = meta.modifiedTime; navKeep();
  toast("ดึงการแก้ไขจาก Google ชีตแล้ว · เลิกทำได้");
}
async function google_(op, token) {
  const x = current_(); if (!x) return;
  if (op === "pull") return pull(token, x);
  if (x.gid) {
    let meta = null;
    try { meta = await (await api(token, DRIVE + "files/" + x.gid + "?fields=modifiedTime,trashed,webViewLink")).json() } catch (e) { if (e.status !== 404) throw e }
    if (!meta || meta.trashed) delete x.gid;
    else if (meta.modifiedTime !== x.gtime) return wform("Google ชีตมีการแก้ไข", [[null, "ไฟล์ใน Google ชีตถูกแก้หลังส่งครั้งก่อน จะใช้ฉบับไหน"]], [["ยกเลิก", null], ["ใช้ของ Google", () => pull(token, x).catch(failed("ดึงข้อมูล"))], ["ทับด้วยในแอป", () => push(token, x).catch(failed("ส่งไป Google ชีต")), true]]);
  }
  return push(token, x);
}
function google(op) {
  const x = current_(); if (!x) return;
  if (APP) return wform("Google ชีต", [[null, "แอป Windows ยังเชื่อมตรงไม่ได้ กด ตกลง เพื่อบันทึก .xlsx แล้วเปิด Google ชีต จากนั้นเลือก ไฟล์ > นำเข้า"]], [["ยกเลิก", null], ["ตกลง", () => makeXlsx().then(b => { download(fileName(".xlsx"), b); window.open("https://sheets.google.com", "_blank", "noopener") }).catch(failed("ส่งออก")), true]]);
  if (op === "pull" && !x.gid) return walert("ยังไม่เคยส่งตารางนี้ไป Google ชีต ให้กด เปิดใน Google ชีต ก่อน");
  sheetToken(op).then(t => google_(op, t)).catch(failed("เชื่อมต่อ Google ชีต"));
}
/* กลับจากหน้าล็อกอิน Google (iPad/iPhone) */
addEventListener("load", async () => {
  const q = window.sheetBack; if (!q) return;
  let want = null; try { want = JSON.parse(localStorage.getItem(GKEY)); localStorage.removeItem(GKEY) } catch (e) {}
  if (!want || want.state !== q.get("state") || Date.now() - want.at > 600000 || !q.get("access_token") || !String(q.get("scope") || "").includes("drive.file")) return walert("ยังเชื่อมต่อ Google ชีตไม่สำเร็จ ลองอีกครั้ง");
  gtok = { t: q.get("access_token"), until: Date.now() + (+q.get("expires_in") - 60) * 1000 };
  const x = (N.lib || []).find(y => y.fid === want.fid); if (!x) return;
  await openEntry(x);
  for (let i = 0; i < 40 && (!XSheet.isOpen || host.classList.contains("wait")); i++) await new Promise(r => setTimeout(r, 100));
  google_(want.op, gtok.t).catch(failed("เชื่อมต่อ Google ชีต"));
});

XSheet.mount(host, {
  sheets: () => docPane.sheets(), scrolled: () => docPane.scrolled(), changed: record, active: () => $("#lib").hidden && wdrop.hidden,
  alert: walert, confirm: wconfirm, toast, dialog: wform, openLink: url => SiteLinks.fromDocument(url),
  menu: (key, items, anchor) => wmenuAt(key, items, anchor), closeMenu: () => wdropClose(), swatches: (list, go) => wswatches(list, go),
  newFile: () => newSheet(),
  openFile: () => picker(".xlsx,.csv", f => addSheetFile(f).catch(failed("เปิดไฟล์"))),
  saveNow: () => { XSheet.flush(); flush().then(() => shown && sheetWaiting.has(shown) ? sheetWrite(shown) : true).then(ok => { if (ok) toast("บันทึกแล้ว (บันทึกอัตโนมัติ)") }) },
  copyFile: async () => { XSheet.flush(); await flush(); const x = current_(), y = newEntry("sheet", autoName(x.name + " สำเนา"), { text: x.text, rev: Date.now() }); await docPut(y.fid, { s: [], sheet: XSheet.data(), text: y.text, rev: y.rev }); openEntry(y) },
  exportXlsx: () => makeXlsx().then(b => sendFile(fileName(".xlsx"), b)).catch(failed("ส่งออก")),
  exportCsv: () => sendFile(fileName(".csv"), csvBlob()),
  google,
  pickImage: go => picker("image/*", go),
  about: () => walert("ตารางคำนวณ · X-Stage Notes+"),
});
if (!$("#lib").hidden) libRender();

/* ---------- รูปภาพ: จัดการ ดู ปรับแสง แก้ไข ---------- */
document.head.append(el("style", { textContent: `
#xphoto{position:fixed;inset:0;z-index:49;display:flex;flex-direction:column;background:#e9ecf5;color:#17213a;font-size:14px;-webkit-user-select:none;user-select:none;padding-top:env(safe-area-inset-top)}
#xphoto[hidden],#xphoto [hidden]{display:none!important}
body.inphoto #wdrop{z-index:60}body.inphoto #ptoast{display:none}
#xphoto button{font:inherit;color:inherit;background:transparent;border:0;border-radius:8px;min-height:34px;min-width:34px;padding:0 8px;display:inline-flex;align-items:center;justify-content:center;gap:5px;cursor:pointer;touch-action:manipulation}
#xphoto button:hover{background:#e0f1fc}#xphoto button.on{background:#0369a1;color:#fff}#xphoto button.primary{background:#0369a1;color:#fff;font-weight:700}
#xphoto .pi{display:inline-flex}#xphoto .pi svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#xphoto input,#xphoto select,#xphoto textarea{font:inherit;color:inherit;background:#fff;border:1px solid #cdd4e6;border-radius:6px;padding:4px 8px;-webkit-user-select:text;user-select:text}
#xphoto input[type=range]{padding:0;border:0;background:transparent;accent-color:#0369a1;min-width:0}
#xphoto .phead{display:flex;align-items:center;gap:10px;padding:2px 8px 0;background:#0c4a6e;color:#fff;flex:none}#xphoto .phead .pback:hover{background:#ffffff1f}.ptitle{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#xphoto .ptabs{flex:none;align-self:flex-end;background:transparent;padding:4px 0 0}
.pbody{flex:1;display:flex;min-height:0;position:relative}
.pleft,.pright{width:220px;flex:none;overflow-y:auto;background:#fff;padding:8px;display:flex;flex-direction:column;gap:3px;box-sizing:border-box;-webkit-overflow-scrolling:touch}
.pleft{border-right:1px solid #d5dbea}.pright{width:290px;border-left:1px solid #d5dbea}.pleft>*,.pright>*{flex:none}
.pleft h3,.pright h3{margin:8px 2px 2px;font-size:12px;color:#66728c}
.pleft button{justify-content:flex-start!important;text-align:left;width:100%}.pleft button span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pleft button small{color:#66728c}#xphoto .pleft button.on small{color:#fff}.pleft button i{width:12px;height:12px;border-radius:50%;flex:none}
.pmain,.pcol{flex:1;min-width:0;display:flex;flex-direction:column;min-height:0}
.pbar input[type=search]{width:170px;height:28px}.psize{display:flex;align-items:center;gap:4px;justify-content:center}.psize input{width:110px;height:20px}.pfind{display:flex;flex-direction:column;gap:2px}
.pleft button .pi{flex:none}#xphoto .xr-narrow{display:none}#xphoto .xrpane .pzv{min-width:52px;font-size:12px;font-weight:700}
.pgrid{flex:1;overflow:auto;padding:12px;display:grid;grid-template-columns:repeat(auto-fill,minmax(var(--ts,150px),1fr));grid-auto-rows:max-content;gap:10px;align-content:start;-webkit-overflow-scrolling:touch}
.pgrid h4{grid-column:1/-1;margin:6px 2px 0;font-size:14px;color:#17213a;border-bottom:1px solid #cdd4e6;padding-bottom:4px}
#xphoto .pcard{flex-direction:column;align-items:stretch;gap:3px;padding:6px;background:#fff;border:2px solid #e3e8f2;border-radius:10px;min-width:0}
#xphoto .pcard.cur{border-color:#0369a1}#xphoto .pcard.picked{background:#d9eefb}.pcard.rejected{opacity:.45}
.pth{position:relative;display:block;aspect-ratio:1;background:#eef0f6;border-radius:6px;overflow:hidden}.pth img{width:100%;height:100%;object-fit:contain;display:block}
.pth em,.pth i{position:absolute;font-style:normal}.pbadge{left:4px;bottom:4px;font-size:10px;background:#0369a1;color:#fff;border-radius:4px;padding:1px 5px}.pflag{right:5px;top:3px;color:#fff;text-shadow:0 0 3px #000}.pdot{left:6px;top:6px;width:11px;height:11px;border-radius:50%;box-shadow:0 0 0 1.5px #fff}.ptick{right:4px;bottom:4px;width:22px;height:22px;border-radius:50%;background:#0369a1;color:#fff;display:flex;align-items:center;justify-content:center}
.pname{font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pstars{font-size:12px;color:#e0a100;min-height:16px;line-height:16px}
.pempty{grid-column:1/-1;text-align:center;color:var(--mute);margin-top:40px}
.pstatus{flex:none;padding:4px 10px calc(4px + env(safe-area-inset-bottom));font-size:12px;color:#66728c;background:#fff;border-top:1px solid #d5dbea}
.pprev{width:100%;max-height:200px;object-fit:contain;background:#eef0f6;border-radius:8px}
.prate{display:inline-flex;flex:none}#xphoto .prate button{color:#e0a100;font-size:19px;min-width:28px;padding:0 2px}
.plabels{display:flex;flex-wrap:wrap;gap:6px;align-items:center}#xphoto .plabels button:not(.pf){min-width:24px;min-height:24px;width:24px;border-radius:50%}#xphoto .plabels button.on:not(.pf){box-shadow:0 0 0 3px #17213a}#xphoto .pf{border:1px solid #cdd4e6}
.pacts{display:flex;flex-wrap:wrap;gap:4px}.pacts button{border:1px solid #cdd4e6!important}
.pright textarea{resize:vertical}
.pdl{display:grid;grid-template-columns:auto 1fr;gap:3px 8px;margin:0 0 8px;font-size:12px;-webkit-user-select:text;user-select:text}.pdl dt{color:#66728c}.pdl dd{margin:0;overflow-wrap:anywhere}
.phist{width:100%;height:90px;background:#12141a;border-radius:8px;flex:none}
.pstage{flex:1;position:relative;overflow:hidden;background:#dfe3ee;touch-action:none;min-height:0}
.pstage.pframe .pholder{background:repeating-conic-gradient(#fff 0 25%,#e6e9f0 0 50%) 0 0/48px 48px}
#xphoto .popts[hidden]{display:none}
.pholder{position:absolute;left:0;top:0;transform-origin:0 0}.pholder>img,.pholder>canvas{display:block;width:100%;height:100%}
#xphoto .pnav{position:absolute;top:50%;margin-top:-30px;height:60px;width:42px;font-size:30px;background:#0c4a6e99;color:#fff;z-index:3}.pnav.prev{left:6px}.pnav.next{right:6px}
.pinfo{position:absolute;right:10px;top:10px;width:260px;max-height:calc(100% - 20px);overflow:auto;background:#fffffff2;border:1px solid #d5dbea;box-shadow:0 6px 20px #0c4a6e26;border-radius:10px;padding:10px;z-index:4;touch-action:pan-y}
.perr{position:absolute;inset:40% 10px auto;text-align:center}
.pfilm{flex:none;display:flex;gap:4px;overflow-x:auto;padding:5px 6px calc(5px + env(safe-area-inset-bottom));background:#fff;border-top:1px solid #d5dbea;-webkit-overflow-scrolling:touch}
#xphoto .pfilm button{flex:none;width:62px;height:62px;padding:0;border:2px solid transparent;border-radius:6px;overflow:hidden}#xphoto .pfilm button.cur{border-color:#0369a1}.pfilm img{width:100%;height:100%;object-fit:cover}
#xphoto .pzv{min-width:54px;font-size:12px}
.pdev details{border-top:1px solid #e3e8f2;padding:4px 0}.pdev summary{cursor:pointer;font-weight:700;padding:5px 0}
.psl{display:grid;grid-template-columns:1fr auto;align-items:center;font-size:12px;margin:3px 0}.psl input{grid-column:1/-1;width:100%;height:28px}.psl output{color:#66728c}
.pchk{display:flex;gap:8px;align-items:center;padding:5px 0}
.prow{display:flex;flex-wrap:wrap;gap:3px;align-items:center}.prow button{border:1px solid #cdd4e6!important}.ratios button{font-size:12px;min-height:28px!important}
.pcurve{width:100%;aspect-ratio:1;border-radius:8px;touch-action:none;display:block;margin-bottom:4px}
.pcrop{position:absolute;box-sizing:border-box;border:calc(var(--u,1px)*2) solid #fff;box-shadow:0 0 0 9999px #0009;cursor:move;background:linear-gradient(#fff6,#fff6) 33.33% 0/var(--u,1px) 100% no-repeat,linear-gradient(#fff6,#fff6) 66.66% 0/var(--u,1px) 100% no-repeat,linear-gradient(#fff6,#fff6) 0 33.33%/100% var(--u,1px) no-repeat,linear-gradient(#fff6,#fff6) 0 66.66%/100% var(--u,1px) no-repeat}
.pcrop i{position:absolute;width:calc(var(--u,1px)*18);height:calc(var(--u,1px)*18);background:#fff;border-radius:50%;transform:translate(-50%,-50%)}
.pcrop .nw{left:0;top:0}.pcrop .ne{left:100%;top:0}.pcrop .sw{left:0;top:100%}.pcrop .se{left:100%;top:100%}.pcrop .n{left:50%;top:0}.pcrop .s{left:50%;top:100%}.pcrop .w{left:0;top:50%}.pcrop .e{left:100%;top:50%}
.psel{position:absolute;box-sizing:border-box;border:calc(var(--u,1px)*2) dashed #fff;box-shadow:0 0 0 var(--u,1px) #000;pointer-events:none}
.prail{flex:none;width:44px;overflow-y:auto;background:#fff;border-right:1px solid #d5dbea;display:flex;flex-direction:column;align-items:center;gap:2px;padding:4px 0;scrollbar-width:none}.prail button{flex:none}
.prail[data-dock=right]{border-right:0;border-left:1px solid #d5dbea}.prail.h{width:auto;height:44px;flex-direction:row;overflow-x:auto;overflow-y:hidden;padding:0 4px;border-right:0;border-bottom:1px solid #d5dbea}.prail.h[data-dock=bottom]{border-bottom:0;border-top:1px solid #d5dbea}
.prail.float{position:absolute;z-index:6;max-height:calc(100% - 12px);border:1px solid #c3cbe0;border-radius:12px;box-shadow:0 6px 20px #0003}.prail.drag{position:fixed;z-index:60;width:44px;height:auto;max-height:70%;opacity:.93}#xphoto .prail button.pgrab{touch-action:none;cursor:grab}
.popts{flex:none;display:flex;align-items:center;gap:12px;overflow-x:auto;padding:4px 10px;background:#fff;border-bottom:1px solid #d5dbea;white-space:nowrap;min-height:40px;font-size:12px}.popts>*{flex:none}.popts label{display:flex;align-items:center;gap:5px}.popts input[type=color]{width:34px;height:28px;padding:1px}#xphoto .popts .psw{min-width:22px;min-height:22px;width:22px;border-radius:50%;border:1px solid #888}
.pedit label{display:flex;gap:8px;align-items:center}.pedit label span{width:62px;flex:none;font-size:12px}.pedit label input,.pedit label select{flex:1;min-width:0}
.players{list-style:none;margin:6px 0;padding:0;display:flex;flex-direction:column;gap:3px}.players li{display:flex;gap:3px;background:#e8f5fd;border-radius:8px}.players li.on{background:#c5e6fb}#xphoto .players .lname{flex:1;justify-content:flex-start;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.pover{position:absolute;inset:0;z-index:20;background:#0c0d11;color:#fff;display:flex;flex-direction:column}#xphoto .pover button:hover{background:#ffffff24}#xphoto .pover button.primary{background:#0369a1}
.pobar{display:flex;gap:6px;align-items:center;justify-content:center;padding:8px calc(8px + env(safe-area-inset-right)) calc(8px + env(safe-area-inset-bottom));flex:none;flex-wrap:wrap}
.pcompare{flex:1;display:flex;gap:4px;min-height:0;touch-action:none;cursor:grab}.pcompare figure{flex:1;margin:0;display:flex;flex-direction:column;min-width:0}.pcompare figure>div{flex:1;overflow:hidden;min-height:0}.pcompare img{width:100%;height:100%;object-fit:contain;transform-origin:center}.pcompare figcaption{display:flex;flex-direction:column;align-items:center;font-size:12px;padding:4px}
#xphoto .pover select,.pover select{color:#fff;background:#23252d;border-color:#ffffff66;font-size:16px}#xphoto .pover select option,.pover select option{color:#111;background:#fff}
.pshow img{flex:1;min-height:0;width:100%;object-fit:contain;opacity:0}.pshow img.in{opacity:1;transition:opacity .5s}.pshow p{margin:6px;text-align:center}
.ptoast{position:absolute;left:50%;bottom:90px;transform:translateX(-50%);z-index:25;background:#0c4a6eee;color:#fff;padding:9px 18px;border-radius:999px;white-space:nowrap;pointer-events:none}
#xphoto .only-narrow{display:none}
@media(max-width:900px){
#xphoto .only-narrow{display:inline-flex}#xphoto .xr-narrow{display:flex}
.pleft,.pright{position:absolute;top:0;bottom:0;z-index:10;width:min(290px,84vw);box-shadow:0 0 30px #000a;display:none}.pleft{left:0}.pright{right:0}
#xphoto.showleft .pleft{display:flex}
#xphoto.showright[data-mode=manage] .pright,#xphoto.showright[data-mode=edit] .pright{display:flex}
#xphoto[data-mode=develop].showright .pbody{flex-direction:column}
#xphoto[data-mode=develop].showright .pdev{display:flex;position:static;width:auto;height:42%;box-shadow:none}
#xphoto[data-mode=develop] .pfilm{display:none}
.pinfo{width:min(240px,70vw)}
}
@media(max-width:600px){#xphoto .phead{flex-wrap:wrap;gap:0 4px}#xphoto .ptabs{order:3;width:100%}#xphoto .ptabs .xrtab{flex:1}#xphoto .pback span:last-child{display:none}.pbar input[type=search]{width:140px}#xphoto .pnav{display:none}}
` }));
const photoList = () => (N.lib || []).filter(x => !x.kind && mediaType(x) === "image" && !hiddenSrc(x));
async function photoFile(fid) {
  const r = await fstore("readonly", st => st.get(fid)).catch(() => null); if (!r) return null;
  const buf = r.buf || await r.file.arrayBuffer();
  return new File([buf], r.name || r.file.name, { type: (r.buf ? r.type : r.file.type) || "image/jpeg", lastModified: r.buf ? r.mod : r.file.lastModified });
}
async function photoAdd(f, group) {
  if (!await libAdd(f, group)) return null;
  const fid = fileId(f);
  if (await fstore("readonly", st => st.getKey(fid))) return fid;
  N.lib = N.lib.filter(x => x.fid !== fid); navKeep(); return null;
}
const filePick = (opts, go) => { const i = el("input", { type: "file", accept: "image/*", hidden: true, ...opts }); if (opts.capture) i.setAttribute("capture", opts.capture); i.onchange = () => { const list = [...i.files]; i.remove(); if (list.length) go(list) }; i.oncancel = () => i.remove(); document.body.append(i); i.click() };
XPhoto.mount({
  list: photoList,
  folders: () => { const set = typeFolders("image", folderParents()); return folderNames().filter(f => set.has(f)) },
  file: photoFile, add: photoAdd, keep: navKeep,
  remove: async ids => { await removeDocs(ids); if (!$("#lib").hidden) libRender() },
  starred, star: (items, on) => setStar("", items, on),
  move: (ids, done) => {
    const parents = folderParents(), set = typeFolders("image", parents), mine = photoList().filter(x => ids.includes(x.fid)), places = new Set(mine.map(x => x.g || "")), current = places.size === 1 ? [...places][0] : null;
    for (let p = current; p && !set.has(p); p = parents.get(p)) set.add(p);
    const put = g => { for (const x of photoList()) if (ids.includes(x.fid)) { touchFolder(x.g); if (g) x.g = g; else delete x.g; x.t = Date.now() } touchFolder(g); navKeep(); done() };
    moveSheet({ kind: "image", name: mine.length === 1 ? mine[0].name : mine.length + " รายการ", current, rows: moveRows("image", set, parents), onPick: put, onNew: g => { makeFolder(g, "", "image"); put(g) } });
  },
  pick: (camera, done) => filePick(camera ? { capture: "environment" } : { multiple: true }, async list => {
    const ids = []; for (const [i, f] of list.entries()) { XPhoto.toast(`กำลังนำเข้า ${i + 1}/${list.length}`); const fid = await photoAdd(f); if (fid) ids.push(fid) }
    if (ids.length < list.length) walert("นำเข้าไม่ได้ " + (list.length - ids.length) + " ไฟล์ (ไฟล์ใหญ่เกินไปหรือพื้นที่เครื่องไม่พอ)");
    done(ids);
  }),
  pickOne: go => filePick({}, list => go(list[0])),
  zip: async () => { await lib("jszip"); return window.JSZip },
  send: sendFile, download,
  dialog: wform, alert: walert, confirm: wconfirm, menu: (key, items, a) => wmenuAt(key, items, a), closeMenu: () => wdropClose(),
  toast: t => XPhoto.toast(t),
  annotate: fid => libOpen0(photoList().find(x => x.fid === fid)),
  closed: () => photoBack(),
});

/* ---------- รูปภาพเปิดในหน้าจดโน้ตเหมือนงานอื่น มีแถบรูปภาพสำหรับจัดการ ปรับแสง แก้ไข ---------- */
const hasDev = x => x && x.ph && x.ph.dev && !XPhotoCore.isDefault(x.ph.dev);
const entryOf = f => (N.lib || []).find(x => x.fid === fileId(f));
async function developed(blob, dev, max) {
  const url = URL.createObjectURL(blob), img = new Image(); img.src = url;
  try { await img.decode(); return XPhotoCore.render(img, dev, max) } finally { URL.revokeObjectURL(url) }
}
/* รูปที่ปรับแสงไว้ แสดงตามค่าที่ปรับ (ไฟล์ต้นฉบับไม่เปลี่ยน) */
window.xpSrc = async (f, url) => {
  const x = entryOf(f); if (!hasDev(x)) return url;
  try { return (await developed(f, x.ph.dev, 2400)).toDataURL("image/jpeg", .92) } catch (e) { console.warn(e); return url }
};
const openImage = () => curFile && !viewer.hidden && mediaType({ name: curFile.name }) === "image" ? entryOf(curFile) : null;
/* แถบเครื่องมือแบบเดียวกับหน้าเอกสาร (แท็บกรมท่า พื้นสว่าง แบ่งกลุ่มมีชื่อกลุ่ม) ใช้กับรูป เสียง วิดีโอ และลิงก์ */
const XPATHS = {
  fit: "M3 5h18v14H3zM7 9h10v6H7z", top: "M3 4h18M6 8h12v7H6zM4 20h16", fill: "M3 5h18v14H3zM3 5l6 6M21 19l-6-6M3 19l6-6M21 5l-6 6", turn: "M20 11a8 8 0 10-2.3 6.700M20 4v7h-7", mirror: "M12 3v18M8 7l-5 5 5 5zM16 7l5 5-5 5z", pip: "M3 5h18v14H3zM12 12h7v5h-7z",
  single: "M6 3h12v18H6z", stack: "M6 3h12v8H6zM6 14h12v7H6z", pair: "M3 5h8v14H3zM13 5h8v14h-8z", moon: "M20 15A8.500 8.500 0 019 4a8.500 8.500 0 1011 11z",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.5 1.5M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.5-1.5",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3", italic: "M11 5h7M6 19h7M14.5 5l-5 14", underline: "M7 4v7a5 5 0 0 0 10 0V4M5 20h14",
  lines: "M10 6h10M10 12h10M10 18h10M4.5 8.5L6 6.5l1.5 2M4.5 15.5L6 17.5l1.5-2M6 7v10", place: "M4 4v16M20 4v16M8 9h8v6H8z",
  opacity: "M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11zM12 9v11", web: "M4 5h16v14H4zM4 9h16M7 7h.01M10 7h.01M8 13h8M8 16h5",
  elements: "M8 4l4 7H4zM14 13h7v7h-7zM7.5 13.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM17.5 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z",
  split: "M12 3v18M7 8l-4 4 4 4M17 8l4 4-4 4",
  prev: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7", first: "M6 5v14M19 5l-9 7 9 7z", last: "M18 5v14M5 5l9 7-9 7z", play: "M4 5l9 7-9 7zM16 6v12M20 6v12",
  loop: "M17 3l3 3-3 3M20 6H8a4 4 0 0 0-4 4v1M7 21l-3-3 3-3M4 18h12a4 4 0 0 0 4-4v-1", cut: "M8.5 8L20 17M8.5 16L20 7M6 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM6 14a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  mixer: "M5 4v6M5 14v6M12 4v10M12 18v2M19 4v2M19 10v10M3 12h4M10 16h4M17 8h4", open: "M14 4h6v6M20 4l-9 9M18 14v5H5V6h5",
  manage: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z", view: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  light: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19", edit: "M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16zM13.5 6.5l4 4",
  back: "M20 12H4M10 6l-6 6 6 6", addclip: "M4 6h16v12H4zM12 9v6M9 12h6", music: "M9 17V5l10-2v12M9 17a3 2.5 0 1 1-6 0 3 2.5 0 0 1 6 0zM19 15a3 2.5 0 1 1-6 0 3 2.5 0 0 1 6 0z",
  layers: "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5", mic: "M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3", text: "M5 6V4h14v2M12 4v16M9 20h6",
  sticker: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 14a5 5 0 0 0 8 0M9 9h.01M15 9h.01", filter: "M9 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 9a6 6 0 1 0 0 12 6 6 0 0 0 0-12z",
  ratio: "M3 6h18v12H3zM7 10V9h2M17 14v1h-2", sliders: "M4 7h10M18 7h2M14 5v4M4 17h4M12 17h8M8 15v4", copy: "M9 9h11v11H9zM5 15H4V4h11v1", trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
  anim: "M11 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 16v5M16.5 18.5h5", volume: "M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12", speed: "M4 19a9 9 0 1 1 16 0M12 15l4-5M12 15h.01",
  rotate: "M20 5v5h-5M19.5 10A8 8 0 1 0 20 14", flip: "M12 3v18M8 7l-5 10h5zM16 7l5 10h-5z", fade: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 3v18M12 8h7M12 12h9M12 16h7",
  trans: "M4 5h6v14H4zM14 5h6v14h-6zM8 12h8M13 9l3 3-3 3", freeze: "M12 3v18M4 7.5l16 9M20 7.5l-16 9", chroma: "M4 4h16v16H4zM4 20L20 4M4 12l8-8M12 20l8-8",
  left: "M11 5l-7 7 7 7M4 12h16", right: "M13 5l7 7-7 7M20 12H4", undo: "M9 7L4 12l5 5M4 12h10a6 6 0 0 1 6 6", keep: "M7 2v15h15M2 7h15v15", remove: "M4 6h5v12H4zM15 6h5v12h-5zM10.5 10l3 4M13.5 10l-3 4",
  silence: "M3 12h3M8 8v8M11 11v2M13 11v2M16 8v8M18 12h3", fadein: "M4 19L20 5v14zM4 19h16", fadeout: "M4 5v14h16zM4 19h16", level: "M5 20V10M10 20V4M15 20v-7M20 20V7", plus: "M12 5v14M5 12h14",
  print: "M7 8V3h10v5M7 17H4V9h16v8h-3M7 14h10v7H7z",
  save: "M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6", download: "M12 3v12M7 10l5 5 5-5M5 21h14", image: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M9 9h.01", batch: "M8 4h12v12M4 8h12v12H4z",
  full: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5", search: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20 20", caption: "M3 5h18v14H3zM7 15h4M13 15h4M7 11h10", fx: "M13 3L5 14h6l-1 7 8-11h-6z",
  bg: "M4 4h16v16H4zM8 8h8v8H8z", cover: "M6 3h12v18H6zM9 8h6M9 16l2-3 2 2 2-2", ai: "M12 3l1.8 5.2L19 10l-5.200 1.8L12 17l-1.800-5.200L5 10l5.2-1.8zM18.5 15l.8 2.200 2.2.800-2.200.8-.800 2.2-.800-2.200-2.200-.800 2.2-.800z", mute: "M4 9h4l5-4v14l-5-4H4zM16 9l5 6M21 9l-5 6",
  key: "M12 4l7 8-7 8-7-8z", follow: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v4M12 18v4M2 12h4M18 12h4", style: "M4 20l6-16h2l6 16M7 13h8M19 4v6M16 7h6", beat: "M4 14v-4M8 18V6M12 15V9M16 20V4M20 14v-4",
  voice: "M12 4a3 3 0 0 1 3 3v4a3 3 0 0 1-6 0V7a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M9 21h6M19 3l2 2M19 7l2-2", curve: "M3 19c5 0 4-14 9-14s4 14 9 14", replace: "M4 8h13l-3-3M20 16H7l3 3", extract: "M9 17V5l8-2v8M9 17a3 2.5 0 1 1-6 0 3 2.5 0 0 1 6 0zM15 18h7M19 15l3 3-3 3",
  shape: "M4 4h9v9H4zM16 11a5 5 0 1 0 0 10 5 5 0 0 0 0-10z", game: "M7 8h10a5 5 0 0 1 0 10c-2 0-2.500-2-4-2h-2c-1.500 0-2 2-4 2A5 5 0 0 1 7 8zM8 11v4M6 13h4M16 12h.01M18 14h.01", redo: "M15 7l5 5-5 5M20 12H10a6 6 0 0 0-6 6", check: "M4 12l5 5L20 6",
  bold: "M7 5h6a3.500 3.500 0 0 1 0 7H7zM7 12h7a3.500 3.500 0 0 1 0 7H7z", smaller: "M3 19l6-14 6 14M5 14h8M16 8h6", bigger: "M3 19l6-14 6 14M5 14h8M16 8h6M19 5v6", aleft: "M4 6h16M4 10h10M4 14h16M4 18h10", acenter: "M4 6h16M7 10h10M4 14h16M7 18h10", aright: "M4 6h16M10 10h10M4 14h16M10 18h10",
  up: "M12 20V5M6 11l6-6 6 6", down: "M12 4v15M6 13l6 6 6-6", mask: "M4 4h16v16H4zM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z", steady: "M7 8h10v8H7zM3 6v12M21 6v12M10 12h4", template: "M4 4h16v5H4zM4 12h7v8H4zM14 12h6v8h-6z", camera: "M3 7h11v10H3zM14 11l7-4v10l-7-4z" };
const xsIcon = name => { const s = el("span", { className: "xrico" }); s.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${XPATHS[name]}"/></svg>`; return s.firstChild };
function xsButton(icon, text, label, run) {
  const b = el("button", { type: "button", className: "xrbtn", title: label, onclick: run });
  b.setAttribute("aria-label", label);
  b.append(xsIcon(icon), el("span", { textContent: text }));
  return b;
}
/* กลุ่มในแถบเครื่องมือ: ปุ่มเรียงแถวเดียว ชื่อกลุ่มอยู่ด้านล่าง */
function xsGroup(caption, ...items) {
  const g = el("div", { className: "xrgrp", role: "group" }, el("div", { className: "xrrow" }, ...items.filter(Boolean)), el("span", { className: "xrcap", textContent: caption }));
  g.setAttribute("aria-label", caption);
  return g;
}
const xsTabs = name => el("div", { className: "xrtabs" }, el("span", { className: "xrtab on", textContent: name }));
Object.assign(window, { xsIcon, xsButton, xsGroup, xsTabs });
const XR = ":is(#imgbar,#mediabar,#xv,#xaudio,#xphoto,#xdeck)";
document.head.append(el("style", { textContent: `
${XR} .xrtabs{flex:none;display:flex;align-items:flex-end;gap:0;margin:0;padding:4px 8px 0;background:var(--navy2,#155e85);overflow-x:auto;scrollbar-width:none}
${XR} .xrtabs .xrtab{flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:30px;min-width:0;margin:0;padding:0 14px;border:0;border-radius:6px 6px 0 0;background:transparent;color:#fff;font:inherit;font-size:13px;font-weight:600;box-shadow:none}
${XR} .xrtabs .xrtab.on,${XR} .xrtabs .xrtab[aria-selected=true]{background:#f3f5fa;color:var(--brand)}
${XR} .xrpane{flex:none;display:flex;align-items:stretch;flex-wrap:nowrap;gap:0;margin:0;padding:4px 2px 2px;min-height:75px;box-sizing:border-box;overflow-x:auto;overflow-y:hidden;background:#f3f5fa;color:var(--ink);border-bottom:1px solid #d5dbea;scrollbar-width:none;-webkit-overflow-scrolling:touch;white-space:nowrap}
${XR} .xrpane[hidden]{display:none}
${XR} .xrpane::-webkit-scrollbar,${XR} .xrtabs::-webkit-scrollbar{display:none}
${XR} .xrgrp{flex:none;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:0 5px;border-right:1px solid #d5dbea}
${XR} .xrpane>.xrgrp:last-child{border-right:0}
${XR} .xrrow{flex:1;display:flex;align-items:center;justify-content:center;gap:2px}
${XR} .xrcap{font-size:10.5px;line-height:1.5;color:var(--mute);white-space:nowrap}
${XR} .xrpane .xrbtn{flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-width:50px;height:52px;min-height:52px;margin:0;padding:2px 5px;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--ink);box-shadow:none;font:inherit;font-size:11.5px;font-weight:400;line-height:1.2;white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent}
${XR} .xrpane .xrbtn svg{width:23px;height:23px;flex:none;fill:none;stroke:var(--brand);stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
${XR} .xrpane .xrbtn:hover:not(:disabled){background:#e0f1fc;color:var(--ink)}
${XR} .xrpane .xrbtn:active:not(:disabled){transform:scale(.95)}
${XR} .xrpane .xrbtn.on{background:#d9eefb;border-color:var(--brand);color:var(--ink)}
${XR} .xrpane .xrbtn.primary{background:var(--brand);color:#fff;font-weight:700}
${XR} .xrpane .xrbtn.primary svg{stroke:#fff}
${XR} .xrpane .xrbtn:disabled{opacity:.4}
@media(max-height:500px){
${XR} .xrtabs{padding-top:1px}${XR} .xrtabs .xrtab{min-height:22px;font-size:12px}
${XR} .xrpane{min-height:44px;padding-top:1px}${XR} .xrcap{display:none}
${XR} .xrpane .xrbtn{height:40px;min-height:40px;gap:1px;font-size:10px}${XR} .xrpane .xrbtn svg{width:18px;height:18px}
}
#center:has(#viewer.hasbar)~#zoombar,#center:has(#viewer.hasbar) #zoombar,body:has(#viewer.hasbar) #zoombar{display:none}` }));
const imgbar = el("div", { id: "imgbar", className: "xstool", hidden: true, role: "toolbar" }); imgbar.setAttribute("aria-label", "เครื่องมือรูปภาพ");
$("#stage").before(imgbar);
/* แถบของเสียง วิดีโอ และลิงก์ อยู่ตำแหน่งเดียวกับแถบรูปภาพ */
const mediabar = el("div", { id: "mediabar", hidden: true });
$("#stage").before(mediabar);
const manage = mode => { const x = openImage(); if (x) XPhoto.open(x.fid, mode) };
const beside = by => { const x = openImage(); if (!x) return; if (deck && Array.isArray(trail[ti]?.f)) return goSlide(pi + by); const list = libSort(photoList()), i = list.findIndex(y => y.fid === x.fid), y = list[(i + by + list.length) % list.length]; if (y && y !== x) libOpen(y); else toast("ในคลังมีรูปนี้รูปเดียว") };
const imgMain = el("div", { className: "xrpane" },
  xsGroup("เลื่อนดู", xsButton("prev", "ก่อนหน้า", "รูปก่อนหน้า (ในคลัง)", () => beside(-1)), xsButton("next", "ถัดไป", "รูปถัดไป (ในคลัง)", () => beside(1))),
  xsGroup("จัดการ", xsButton("manage", "จัดการ", "จัดการรูปภาพ: ดาว ป้ายสี คำค้น หลายรูป", () => manage("manage")), xsButton("view", "ดูรูป", "ดูรูปเต็มจอ", () => manage("view"))),
  xsGroup("ปรับแต่ง", xsButton("light", "ปรับแสง", "ปรับแสงและสี", () => manage("develop")), xsButton("edit", "แก้ไข", "แก้ไขรูป เลเยอร์ ข้อความ", () => manage("edit"))));
const imgView = el("div", { className: "xrpane" },
  xsGroup("รูปแบบ", xsButton("single", "ทีละรูป", "ดูทีละรูป", () => XView.close()), xsButton("stack", "ต่อเนื่อง", "เลื่อนดูต่อเนื่อง", () => XView.read("scroll")), xsButton("pair", "สองรูป", "ดูสองรูปคู่กัน", () => XView.read("two")),
    xsButton("manage", "ตาราง", "ภาพรวมเป็นตาราง", () => { if (!XView.grid()) manage("manage") }), xsButton("play", "สไลด์โชว์", "สไลด์โชว์อัตโนมัติ", () => XView.show())),
  xsGroup("จอ", xsButton("moon", "พื้นมืด", "พื้นหลังมืด", () => XView.dim()), xsButton("full", "โฟกัส", "ซ่อนแถบ เหลือแต่รูป", () => XView.focus())));
imgbar.append(...XView.tabs("img", "รูปภาพ", imgMain, imgView));
async function photoBack() {
  if (!$("#lib").hidden) libRender();
  if (openImage() && deck) showSlide();
  for (const x of photoList()) {
    const key = hasDev(x) ? JSON.stringify(x.ph.dev) : "";
    if (key === (x.thd || "")) continue;
    try {
      const f = await photoFile(x.fid); if (!f) continue;
      const blob = key ? await new Promise(ok => developed(f, x.ph.dev, 520).then(c => c.toBlob(ok, "image/jpeg", .85))) : f;
      const th = await cover(new File([blob], x.name, { type: blob.type || "image/jpeg" })), now = (N.lib || []).find(y => y.fid === x.fid);
      if (!th || !now) continue;
      now.th = th; now.thd = key; now.t = Date.now(); navKeep(); if (!$("#lib").hidden) libRender();
    } catch (e) { console.warn(e) }
  }
}

/* ---------- หน้าที่มีเครื่องมือของตัวเอง (เอกสาร ตาราง รูปภาพ): พับแถบขีดเขียนหลักไว้ กดปุ่มปากกามุมซ้ายเพื่อเรียกกลับ ---------- */
let toolsWas = null;
let ownKey = "";
/* จอเล็กหรือเตี้ย (มือถือแนวนอน): ซ่อนแถบหลักไว้ก่อน ให้ปุ่มเล่นและพื้นที่พิมพ์ไม่หาย กดดินสอเรียกได้ */
const shortScreen = matchMedia("(max-height:500px)");
const toolsTight = key => key.startsWith("media:") ? matchMedia("(max-width:600px), (max-height:500px)").matches : /^(doc|sheet):/.test(key) && shortScreen.matches;
shortScreen.addEventListener("change", () => { ownKey = ""; ownTools() });
function ownTools() {
  const b = document.body.classList;
  const key = b.contains("indoc") ? "doc:" + (textDoc()?.fid || "") : b.contains("insheet") ? "sheet:" + shown : !imgbar.hidden ? "img:" + openImage()?.fid : !mediabar.hidden ? "media:" + at : "";
  if (key === ownKey) return;
  ownKey = key;
  /* แถบเครื่องมือหลักเปิดหรือปิดตามที่ผู้ใช้เลือกไว้ เหมือนกันทุกหน้า เปลี่ยนงานแค่กลับมาที่ลูกศร
     ยกเว้นตัวเล่นสื่อบนจอเล็ก ซ่อนไว้ก่อนให้ปุ่มเล่นไม่ตกจอ (กดดินสอเรียกได้) */
  if (key) setTool("move");
  if (toolsTight(key)) { if (toolsWas === null) toolsWas = !$("#tools").hidden; toolsShow(false) }
  else if (toolsWas !== null) { toolsShow(toolsWas); toolsWas = null }
  fit();
}
function imgbarUI() {
  imgbar.hidden = !openImage();
  const on = !viewer.hidden && viewer.classList.contains("hasbar");
  mediabar.hidden = !on; if (!on) { mediabar.replaceChildren(); window.XView?.reset() }
  ownTools();
}
new MutationObserver(imgbarUI).observe(viewer, { childList: true, attributes: true, attributeFilter: ["hidden"] });
new MutationObserver(ownTools).observe(document.body, { attributes: true, attributeFilter: ["class"] });
const typer1 = typer;
typer = function () { typer1(); ownTools() };
document.head.append(el("style", { textContent: `
#imgbar[hidden]{display:none}
#imgbar,#mediabar{flex:none}
#mediabar[hidden]{display:none}
` }));

/* ---------- ปุ่มบนแถบขีดเขียนทำงานตามชนิดงานที่เปิดอยู่ ---------- */
const workKind = () => !$("#web").hidden ? "web" : document.body.classList.contains("indoc") ? "doc" : document.body.classList.contains("insheet") ? "sheet" : deck ? "deck" : !viewer.hidden ? "file" : "board";
/* เลื่อนหนึ่งหน้าจอ คืน false ถ้าสุดแล้ว */
const scrollPage = (box, by) => { const top = box.scrollTop; box.scrollTop += by * box.clientHeight * .9; return Math.abs(box.scrollTop - top) > 1 };
function flip(by, original) {
  const kind = workKind(), end = by > 0 ? "สุดท้ายแล้ว" : "แรกแล้ว";
  if (kind === "board") return original();
  /* หน้าลายเขียนที่เคยเพิ่มไว้หลังไฟล์ ยังพลิกไปหาได้เหมือนเดิม */
  if (kind !== "deck" && pages.some((p, i) => i && p.s.length)) return by > 0 && pi === pages.length - 1 ? toast("หน้าสุดท้ายแล้ว") : original();
  if (kind === "web") return toast("หน้าเว็บไม่มีเลขหน้า เลือกเครื่องมือ “เลื่อน/กด” แล้วเลื่อนในเว็บ");
  if (kind === "deck") {
    if (deck.count > 1) { if (pi + by < 0 || pi + by >= deck.count) return toast("หน้า" + end); return goSlide(pi + by) }
    return openImage() ? beside(by) : toast("ไฟล์นี้มีหน้าเดียว");
  }
  if (kind === "sheet") {
    const tabs = [...document.querySelectorAll("#xsheet .xsheets button")].filter(b => !/^[+＋]?$/.test(b.textContent.trim()) && !b.dataset.add);
    const at = tabs.findIndex(b => b.classList.contains("on") || b.getAttribute("aria-selected") === "true");
    if (at >= 0 && tabs[at + by]) return tabs[at + by].click();
    if (!scrollPage($("#xsheet .xgrid"), by)) toast("ตาราง" + (by > 0 ? "สุดแล้ว" : "อยู่บนสุดแล้ว"));
    return;
  }
  const box = kind === "doc" ? $("#typing") : [viewer, ...viewer.querySelectorAll("*")].find(n => n.scrollHeight > n.clientHeight + 4 && getComputedStyle(n).overflowY !== "visible");
  if (!box || !scrollPage(box, by)) return toast(box ? "หน้า" + end : "ไฟล์นี้มีหน้าเดียว");
  redraw();
}
for (const [id, by] of [["#prev", -1], ["#next", 1]]) { const original = $(id).onclick; $(id).onclick = () => flip(by, original) }
const paper0 = $("#paper").onclick;
$("#paper").onclick = () => workKind() === "board" ? paper0() : toast("เปลี่ยนแบบกระดาษได้เฉพาะสมุดบันทึก");
const pdf0 = $("#savepdf").onclick;
/* ทุกหน้าของ PDF หรือชุดรูป พร้อมลายเขียน */
async function deckPdf() {
  const d = deck, out = [];
  for (let i = 0; i < d.count; i++) {
    const made = await d.make(d.order[i]); if (made.paint) { made.node.style.cssText += ";position:fixed;left:-20000px;width:900px"; document.body.append(made.node); await made.paint() }
    const n = made.node, w = n.naturalWidth || n.width || 900, h = n.naturalHeight || n.height || Math.round(w / made.ratio), k = Math.min(1, 1800 / Math.max(w, h));
    const o = el("canvas", { width: Math.round(w * k), height: Math.round(h * k) }), c = o.getContext("2d");
    c.fillStyle = "#fff"; c.fillRect(0, 0, o.width, o.height);
    try { c.drawImage(n, 0, 0, o.width, o.height) } catch (e) { console.warn(e) }
    if (made.paint) n.remove();
    const pg = pages[i];
    if (pg && pg.s.length && pg.box) {
      const ink = el("canvas", { width: o.width, height: o.height }), g = ink.getContext("2d"), s = o.width / pg.box[2];
      g.scale(s, s); g.translate(-pg.box[0], -pg.box[1]); pg.s.forEach(x => paint(x, g)); c.drawImage(ink, 0, 0);
    }
    out.push(jpegPage(o, .9));
  }
  return makePdf(out);
}
$("#savepdf").onclick = async () => {
  const kind = workKind();
  if (kind === "board") return pdf0();
  $("#more").hidden = true;
  if (kind === "doc") return wprint();
  const name = safeName(curFile ? curFile.name.replace(/\.[^.]+$/, "") : (N.lib || []).find(y => y.fid === trail[ti]?.doc)?.name || "x-stage") + ".pdf";
  try {
    toast("กำลังสร้าง PDF…");
    const blob = kind === "deck" ? await deckPdf() : makePdf([jpegPage(await pageCanvas(), .9)]);
    download(name, blob);
    if (kind === "web" && !APP) toast("ภาพหน้าเว็บบันทึกได้เฉพาะลายเขียน");
  } catch (e) { console.warn(e); walert("สร้าง PDF ไม่สำเร็จ: " + (e.message || e.name)) }
};
const save0 = $("#save").onclick;
$("#save").onclick = async () => {
  if (workKind() !== "sheet") return save0();
  $("#more").hidden = true; download("x-stage-sheet.png", dataBlob((await pageCanvas()).toDataURL("image/png")));
};
/* “เปิดในแท็บใหม่” ใช้ได้เฉพาะตอนเปิดหน้าเว็บ */
const newtabSync = () => { const hide = !current; if ($("#newtab").hidden !== hide) $("#newtab").hidden = hide };
const navRender_ = navRender;
navRender = function () { navRender_(); setTimeout(newtabSync, 0) };
newtabSync();
/* ---------- ตาราง: ชั้นลายเขียนคลุมเฉพาะพื้นที่ช่อง ไม่บังริบบิ้น แถบสูตร และแท็บแผ่นงาน ---------- */
const clipInk = () => {
  const stage = $("#stage"), work = document.body.classList.contains("insheet") && $("#xsheet .xwork");
  if (!work) { stage.style.clipPath = ""; return }
  const r = work.getBoundingClientRect(), s = stage.getBoundingClientRect();
  stage.style.clipPath = `inset(${Math.max(0, r.top - s.top)}px ${Math.max(0, s.right - r.right)}px ${Math.max(0, s.bottom - r.bottom)}px ${Math.max(0, r.left - s.left)}px)`;
};
const clipWatch = new ResizeObserver(clipInk); let clipWork = null;
new MutationObserver(() => {
  const work = $("#xsheet .xwork");
  if (work && work !== clipWork) { clipWork = work; clipWatch.observe(work); clipWatch.observe($("#stage")); clipWatch.observe(host) }
  clipInk();
}).observe(document.body, { attributes: true, attributeFilter: ["class"] });
/* นิ้วที่ไม่ได้ใช้วาด (ใช้ Apple Pencil อยู่): แตะเพื่อเลือกช่อง ลากเพื่อเลื่อนตาราง */
let finger = null;
cv.addEventListener("pointerdown", e => { finger = document.body.classList.contains("insheet") && e.pointerType === "touch" && e.isPrimary && (!fingerDraws() || tool === "pen" || tool === "hi") ? { draws: fingerDraws(), id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: Date.now(), moved: false } : null });
cv.addEventListener("pointermove", e => {
  if (!finger || e.pointerId !== finger.id) return;
  if (Math.hypot(e.clientX - finger.sx, e.clientY - finger.sy) > 8) finger.moved = true;
  if (finger.moved && !finger.draws) { const g = $("#xsheet .xgrid"); g.scrollLeft -= e.clientX - finger.x; g.scrollTop -= e.clientY - finger.y }
  finger.x = e.clientX; finger.y = e.clientY;
});
/* เขียนด้วยนิ้วเปิดอยู่: แตะสั้นๆ โดยไม่ลาก = เลือกช่อง (ไม่ทิ้งจุดหมึก) ลาก = เขียน */
const inkUp = cv.onpointerup;
cv.onpointerup = e => {
  if (finger && finger.draws && !finger.moved && Date.now() - finger.t <= 500 && live && live.id === e.pointerId) { clearTimeout(holdT); live = null; redraw(); return }
  if (finger && finger.draws) finger = null;
  inkUp(e);
};
cv.addEventListener("pointerup", e => {
  const f = finger; finger = null;
  if (!f || e.pointerId !== f.id || f.moved || Date.now() - f.t > 500) return;
  cv.style.pointerEvents = "none"; const under = document.elementFromPoint(e.clientX, e.clientY); cv.style.pointerEvents = "";
  if (under && under.closest("#xsheet .xwork")) under.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: e.clientX, clientY: e.clientY }));
});
/* ---------- ครอปรูปแบบลากกรอบ (ใช้ร่วมกันทุกที่ที่แทรกรูป) ---------- */
document.head.append(el("style", { textContent: `
#xcrop{position:fixed;inset:0;z-index:90;background:#0b1020f2;display:flex;flex-direction:column;gap:10px;padding:calc(10px + env(safe-area-inset-top)) 10px calc(10px + env(safe-area-inset-bottom));touch-action:none}
#xcrop .area{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:14px}
#xcrop .frame{position:relative;line-height:0;clip-path:inset(-16px)}
#xcrop .frame canvas{max-width:100%;display:block}
#xcrop .cut{position:absolute;border:2px solid #fff;box-shadow:0 0 0 2000px #0009;box-sizing:border-box;cursor:move}
#xcrop .cut i{position:absolute;width:30px;height:30px;margin:-15px;border-radius:50%;background:#fff;border:3px solid #4f46e5;box-sizing:border-box}
#xcrop .bar{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
#xcrop .bar button{min-height:44px;padding:0 16px;border-radius:999px;border:1px solid #ffffff55;background:#ffffff14;color:#fff;font:inherit;box-shadow:none}
#xcrop .bar button.on{background:#fff;color:#17213a}#xcrop .bar button.ok{background:#4f46e5;border-color:#4f46e5}` }));
window.xCrop = (img, crop, done) => {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  let [l, t, r, b] = crop || [0, 0, 0, 0], box = [l, t, 1 - r, 1 - b], ratio = 0, grab = null, pinch = null;
  const view = el("canvas"), k = Math.min(1, 1600 / Math.max(iw, ih)); view.width = Math.round(iw * k); view.height = Math.round(ih * k);
  view.getContext("2d").drawImage(img, 0, 0, view.width, view.height);
  const cut = el("div", { className: "cut" }), ends = [[0, 0], [.5, 0], [1, 0], [1, .5], [1, 1], [.5, 1], [0, 1], [0, .5]];
  ends.forEach(([x, y]) => { const h = el("i"); h.style.left = x * 100 + "%"; h.style.top = y * 100 + "%"; h.dataset.x = x; h.dataset.y = y; cut.append(h) });
  const frame = el("div", { className: "frame" }, view, cut), area = el("div", { className: "area" }, frame), bar = el("div", { className: "bar" });
  const show = () => Object.assign(cut.style, { left: box[0] * 100 + "%", top: box[1] * 100 + "%", width: (box[2] - box[0]) * 100 + "%", height: (box[3] - box[1]) * 100 + "%" });
  const clamp = v => Math.max(0, Math.min(1, v));
  const fit = () => { const a = area.getBoundingClientRect(); const s = Math.min((a.width - 28) / view.width, (a.height - 28) / view.height); view.style.width = view.width * s + "px"; view.style.height = view.height * s + "px" };
  const shape = v => { ratio = v; bar.querySelectorAll("[data-r]").forEach(n => n.classList.toggle("on", +n.dataset.r === v));
    if (v) { const want = v * ih / iw, w = Math.min(1, want), h = w / want; box = [(1 - w) / 2, (1 - h) / 2, (1 + w) / 2, (1 + h) / 2] } show() };
  const close = () => { removeEventListener("resize", fit); wrap.remove() };
  const chip = (text, go, extra = {}) => el("button", { type: "button", textContent: text, onclick: go, ...extra });
  [["อิสระ", 0], ["1:1", 1], ["4:3", 4 / 3], ["3:4", 3 / 4], ["16:9", 16 / 9]].forEach(([n, v]) => { const c = chip(n, () => shape(v), { className: v ? "" : "on" }); c.dataset.r = v; bar.append(c) });
  bar.append(chip("ทั้งรูป", () => { ratio = 0; box = [0, 0, 1, 1]; shape(0) }), chip("ยกเลิก", close), chip("ใช้รูปที่ครอป", () => { close(); done([box[0], box[1], 1 - box[2], 1 - box[3]].map(v => Math.round(v * 1000) / 1000)) }, { className: "ok" }));
  const wrap = el("div", { id: "xcrop" }, area, bar);
  const at = e => { const q = view.getBoundingClientRect(); return [(e.clientX - q.left) / q.width, (e.clientY - q.top) / q.height] };
  const down = new Map();
  cut.addEventListener("pointerdown", e => {
    e.preventDefault(); cut.setPointerCapture(e.pointerId); down.set(e.pointerId, [e.clientX, e.clientY]);
    if (down.size === 2) { const [p, q] = [...down.values()]; pinch = { d: Math.hypot(p[0] - q[0], p[1] - q[1]) || 1, box: box.slice() }; grab = null; return }
    grab = { p: at(e), box: box.slice(), x: e.target.dataset.x, y: e.target.dataset.y };
  });
  cut.addEventListener("pointermove", e => {
    if (!down.has(e.pointerId)) return; down.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && down.size === 2) {
      const [p, q] = [...down.values()], [x0, y0, x1, y1] = pinch.box, w = x1 - x0, h = y1 - y0, f = Math.max(.1, Math.min(Math.hypot(p[0] - q[0], p[1] - q[1]) / pinch.d, 1 / w, 1 / h));
      const nx = clamp(Math.min((x0 + x1) / 2 - w * f / 2, 1 - w * f)), ny = clamp(Math.min((y0 + y1) / 2 - h * f / 2, 1 - h * f));
      box = [nx, ny, nx + w * f, ny + h * f]; return show();
    }
    if (!grab) return;
    const [px, py] = at(e), dx = px - grab.p[0], dy = py - grab.p[1]; let [x0, y0, x1, y1] = grab.box;
    if (grab.x === undefined) { const mx = Math.max(-x0, Math.min(1 - x1, dx)), my = Math.max(-y0, Math.min(1 - y1, dy)); box = [x0 + mx, y0 + my, x1 + mx, y1 + my]; return show() }
    if (grab.x === "0") x0 = Math.min(x1 - .05, clamp(x0 + dx)); if (grab.x === "1") x1 = Math.max(x0 + .05, clamp(x1 + dx));
    if (grab.y === "0") y0 = Math.min(y1 - .05, clamp(y0 + dy)); if (grab.y === "1") y1 = Math.max(y0 + .05, clamp(y1 + dy));
    if (ratio) {
      const want = ratio * ih / iw; let w = x1 - x0, h = y1 - y0;
      if (grab.x === ".5" || grab.x === "0.5") w = h * want; else h = w / want;
      w = Math.min(w, grab.x === "0" ? x1 : 1 - x0); h = w / want; const room = grab.y === "0" ? y1 : 1 - y0; if (h > room) h = room, w = h * want;
      if (grab.x === "0") x0 = x1 - w; else x1 = x0 + w; if (grab.y === "0") y0 = y1 - h; else y1 = y0 + h;
    }
    box = [x0, y0, x1, y1]; show();
  });
  for (const n of ["pointerup", "pointercancel"]) cut.addEventListener(n, e => { down.delete(e.pointerId); if (down.size < 2) pinch = null; grab = null });
  document.body.append(wrap); addEventListener("resize", fit); fit(); show();
};
/* ---------- สองนิ้วบนรูป/สติกเกอร์ในหน้ากระดาษ = ย่อขยาย หมุน และย้าย ---------- */
let ink2 = null;
const two = e => { const [a, b] = e.touches; return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, a: Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX) * 180 / Math.PI } };
$("#center").addEventListener("touchstart", e => {
  if (e.touches.length !== 2 || cv.hidden || document.body.classList.contains("insheet") || e.target.closest("#typing")) return;
  if (live && !live.touch && live.t !== "drag" && live.t !== "lasso") return;
  const m = two(e), p = pos({ clientX: m.x, clientY: m.y }), k = hitItem(p, ["img", "text"]);
  if (!k || k.lock || !(tool === "move" || tool === "lasso" || sel && sel.items.includes(k))) return;
  e.preventDefault(); e.stopPropagation(); swipe = null; downAt = null;
  if (live) { live = null; clearTimeout(holdT) }
  pickTap(k); ink2 = { k, m, p };
}, { capture: true, passive: false });
$("#center").addEventListener("touchmove", e => {
  if (!ink2) return; e.preventDefault(); e.stopPropagation(); if (e.touches.length < 2) return;
  const m = two(e), p = pos({ clientX: m.x, clientY: m.y }), f = Math.max(.1, Math.min(12, m.d / ink2.m.d));
  let turn = ((m.a - ink2.m.a) % 360 + 540) % 360 - 180; if (Math.abs(turn) < 8) turn = 0;
  const c = midOf(ink2.k); let next = scaleItem(ink2.k, c, f); if (turn) next = rotateSel(turn, c)(next); next = moveBy(next, p[0] - ink2.p[0], p[1] - ink2.p[1]);
  editSel(() => next); $("#selbar").hidden = true;
}, { capture: true, passive: false });
for (const n of ["touchend", "touchcancel"]) $("#center").addEventListener(n, e => { if (!ink2 || e.touches.length) return; ink2 = null; editEnd(); inkSoon(); selBar() }, true);
/* ---------- สองนิ้วบนรูปในเอกสาร Word = ย่อขยายรูป ---------- */
let word2 = null;
$("#center").addEventListener("touchstart", e => {
  if (e.touches.length !== 2 || $("#typing").hidden) return;
  const m = two(e), n = [document.elementFromPoint(m.x, m.y), ...[...e.touches].map(t => document.elementFromPoint(t.clientX, t.clientY))];
  const under = document.elementsFromPoint(m.x, m.y).find(x => x.tagName === "IMG" && x.closest("#page")) || n.find(x => x && x.tagName === "IMG" && x.closest("#page"));
  if (!under) return;
  e.preventDefault(); e.stopPropagation(); if (live) { live = null; clearTimeout(holdT); redraw() }
  word2 = { n: under, d: m.d, w: under.clientWidth, was: under.style.width, now: null };
}, { capture: true, passive: false });
$("#center").addEventListener("touchmove", e => {
  if (!word2) return; e.preventDefault(); e.stopPropagation(); if (e.touches.length < 2) return;
  const max = $("#page").clientWidth - 40; word2.now = Math.round(Math.max(40, Math.min(max, word2.w * two(e).d / word2.d))) + "px";
  word2.n.style.width = word2.now; word2.n.style.height = "auto";
}, { capture: true, passive: false });
for (const n of ["touchend", "touchcancel"]) $("#center").addEventListener(n, e => { if (!word2 || e.touches.length) return; const g = word2; word2 = null; if (!g.now) return; g.n.style.width = g.was; wdo(() => { g.n.style.width = g.now }) }, true);
/* ---------- เอฟเฟกต์แสง สี เสียง ของเครื่องมือห้องเรียนใน “…” ---------- */
const FXKEY = "xstage-fx";
let fxOn = true; try { fxOn = localStorage.getItem(FXKEY) !== "0" } catch (e) {}
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const fx = () => fxOn && !calm.matches;
const HUES = ["#ff4d6d", "#ffb703", "#06d6a0", "#3a86ff", "#8338ec"];
document.head.append(el("style", { textContent: `
.fxbit{position:fixed;width:10px;height:14px;border-radius:2px;pointer-events:none;z-index:100;left:0;top:0}
.fxpop{position:fixed;pointer-events:none;z-index:100;font:800 34px/1 Sarabun,sans-serif;text-shadow:0 2px 0 #fff,0 0 14px #fff;transform:translate(-50%,-50%)}
.fxflash{position:fixed;inset:0;pointer-events:none;z-index:99;opacity:0}
#win.fxwin{animation:fxglow 1.1s ease-in-out 2}
#win.fxwin h2{animation:fxzoom .6s cubic-bezier(.2,1.6,.4,1);background:linear-gradient(90deg,#ff4d6d,#ffb703,#06d6a0,#3a86ff,#8338ec);-webkit-background-clip:text;background-clip:text;color:transparent}
@keyframes fxglow{50%{box-shadow:0 0 0 8px #ffb703,0 0 60px 20px #ff4d6d88}}
@keyframes fxzoom{from{transform:scale(.3)}}
#clock.fxhot{color:#e5243b!important;animation:fxbeat .9s ease-in-out infinite}
@keyframes fxbeat{50%{transform:scale(1.08);text-shadow:0 0 24px #e5243baa}}` }));
/* กระดาษสีพุ่งจากจุดหนึ่ง วางใน dialog ที่เปิดอยู่เพื่อให้ลอยเหนือ dialog */
function burst(x, y, n = 36, home = document.body) {
  if (!fx()) return;
  for (let i = 0; i < n; i++) {
    const bit = el("span", { className: "fxbit" }); bit.style.background = HUES[i % HUES.length]; home.append(bit);
    const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 180, dx = Math.cos(a) * d, dy = Math.sin(a) * d;
    bit.animate([{ transform: `translate(${x}px,${y}px) rotate(0)`, opacity: 1 }, { transform: `translate(${x + dx}px,${y + dy}px) rotate(${a * 200}deg)`, opacity: 1, offset: .6 }, { transform: `translate(${x + dx}px,${y + dy + 120}px) rotate(${a * 320}deg)`, opacity: 0 }], { duration: 900 + Math.random() * 500, easing: "cubic-bezier(.2,.7,.4,1)", fill: "forwards" }).onfinish = () => bit.remove();
  }
}
function pop(x, y, text, color) {
  if (!fx()) return;
  const n = el("span", { className: "fxpop", textContent: text }); Object.assign(n.style, { left: x + "px", top: y + "px", color }); document.body.append(n);
  n.animate([{ opacity: 0, scale: .5 }, { opacity: 1, scale: 1.25, offset: .25 }, { opacity: 0, translate: "0 -70px", scale: 1 }], { duration: 900, easing: "ease-out" }).onfinish = () => n.remove();
}
/* วาบสีนุ่ม ๆ ไม่เกินสองครั้ง */
function flashScreen(color) {
  if (!fx()) return;
  const n = el("div", { className: "fxflash" }); n.style.background = color; document.body.append(n);
  n.animate([{ opacity: 0 }, { opacity: .45 }, { opacity: 0 }], { duration: 650, iterations: 2 }).onfinish = () => n.remove();
}
/* วงล้อ: ได้ผู้โชคดี */
const win = $("#win");
new MutationObserver(() => {
  if (!win.open) return win.classList.remove("fxwin");
  if (!fx()) return;
  win.classList.add("fxwin"); const r = win.getBoundingClientRect();
  burst(r.width / 2, 40, 48, win);
}).observe(win, { attributes: true, attributeFilter: ["open"] });
/* คะแนน: ตัวเลขลอยขึ้นตรงปุ่มที่กด พร้อมประกายเมื่อได้คะแนน */
let lastPoint = [innerWidth / 2, innerHeight / 2];
addEventListener("pointerdown", e => { lastPoint = [e.clientX, e.clientY] }, true);
const add0 = add;
add = function (k, i, n) {
  const before = get(k, i); add0(k, i, n);
  const change = get(k, i) - before; if (!change) return;
  const [x, y] = lastPoint;
  pop(x, y - 10, (change > 0 ? "+" : "") + change, change > 0 ? "#0a9d58" : "#e5243b");
  if (change > 0) burst(x, y, 12);
};
/* จับเวลา: สิบวินาทีสุดท้ายเต้นสีแดง หมดเวลาวาบและโปรยกระดาษสี */
const clockNode = $("#clock");
let lastClock = clockNode.textContent;
new MutationObserver(() => {
  const now = clockNode.textContent, running = $("#tgo").textContent !== T("เริ่ม") || now === "00:00";
  const [m, s] = now.split(":").map(Number), left = m * 60 + s;
  clockNode.classList.toggle("fxhot", fx() && running && left > 0 && left <= 10);
  if (now === "00:00" && lastClock === "00:01") { flashScreen("#ff4d6d"); burst(innerWidth / 2, innerHeight / 3, 60) }
  lastClock = now;
}).observe(clockNode, { childList: true, characterData: true, subtree: true });
new MutationObserver(() => { if ($("#tgo").textContent === T("เริ่ม")) clockNode.classList.remove("fxhot") }).observe($("#tgo"), { childList: true, characterData: true, subtree: true });
/* ปุ่มเครื่องมือใน “…” มีเสียงคลิกเบา ๆ */
for (const box of [$("#more"), $("#tools")]) box.addEventListener("click", e => { if (e.target.closest("button[data-tab]")) beep(520, .05) });
const fxBtn = el("button", { id: "fxtoggle", type: "button", title: "เปิด/ปิดแสงสีเอฟเฟกต์", ariaLabel: "เปิด/ปิดแสงสีเอฟเฟกต์", className: fxOn ? "on" : "" });
fxBtn.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.500 2.500M15.500 15.500L18 18M18 6l-2.500 2.500M8.500 15.500L6 18"/></svg><span>เอฟเฟกต์</span>';
fxBtn.onclick = () => {
  fxOn = !fxOn; fxBtn.classList.toggle("on", fxOn); try { localStorage.setItem(FXKEY, fxOn ? "1" : "0") } catch (e) {}
  if (!fxOn) clockNode.classList.remove("fxhot"); else { const r = fxBtn.getBoundingClientRect(); burst(r.x + r.width / 2, r.y, 24) }
  toast(fxOn ? "แสงสีเอฟเฟกต์: เปิด" : "แสงสีเอฟเฟกต์: ปิด");
};
$("#sound").after(fxBtn);
/* ---------- นำเข้าจากหน้าจดโน้ต: เลือกว่าจะใส่ตรงไหน ---------- */
let fromNote = false;
document.addEventListener("click", e => {
  if (e.target.closest("#tnew")) fromNote = $("#lib").hidden;
  else if (e.target.closest("#lnew")) fromNote = false;
}, true);
const hereInput = el("input", { type: "file", hidden: true, id: "herepick" });
document.body.append(hereInput);
document.addEventListener("click", e => {
  const b = e.target.closest("#newmenu [data-new]");
  if (!b || !fromNote || !["import", "image", "camera"].includes(b.dataset.new)) return;
  e.stopPropagation(); $("#newmenu").hidden = true;
  const k = b.dataset.new;
  hereInput.accept = k === "import" ? $("#lpick").accept : "image/*"; hereInput.multiple = k !== "camera";
  if (k === "camera") hereInput.setAttribute("capture", "environment"); else hereInput.removeAttribute("capture");
  hereInput.click();
}, true);
hereInput.onchange = () => { const files = [...hereInput.files]; hereInput.value = ""; if (files.length) askPlace(files) };
const isPic = f => f.type.startsWith("image/") || /\.(png|jpe?g|gif|webp|bmp|heic)$/i.test(f.name);
const ext = f => (f.name.match(/\.([a-z0-9]+)$/i) || [, ""])[1].toLowerCase();
function askPlace(files) {
  if (["note", "pdf"].includes(insKind()) && files.every(f => isPic(f) || ext(f) === "pdf")) return openInsert(files);
  const kind = workKind(), all = test => files.every(test), buttons = [], add = (label, go) => buttons.push([label, () => Promise.resolve(go()).catch(err => { console.warn(err); walert("นำเข้าไม่สำเร็จ: " + (err.message || err.name)) })]);
  if (kind === "board" && all(f => isPic(f) || ext(f) === "pdf")) {
    add("หลังหน้านี้", () => toBoard(files, pi + 1)); add("ก่อนหน้านี้", () => toBoard(files, pi)); add("หน้าแรกสุด", () => toBoard(files, 0)); add("ท้ายเล่ม", () => toBoard(files, pages.length)); add("วางบนหน้านี้", () => toBoard(files, null));
  } else if ((kind === "file" || kind === "deck") && all(f => isPic(f) || ext(f) === "pdf") && (openImage() || (!viewer.hidden && curFile && /\.pdf$/i.test(curFile.name)))) {
    /* กำลังเปิดรูปหรือ PDF: วางทับหน้านี้ (ย่อขยายได้) หรือรวมรูปกับของใหม่เป็นสมุดบันทึกเล่มใหม่ ต้นฉบับไม่เปลี่ยน */
    const base = openImage() ? curFile : null;
    add(base ? "วางบนรูปนี้" : "วางบนหน้านี้", () => toBoard(files, null));
    if (base) { add("ใส่เป็นหน้าใหม่ หลังรูปนี้", () => toBook([base, ...files], 1)); add("ใส่เป็นหน้าใหม่ ก่อนรูปนี้", () => toBook([...files, base], 0)) }
  } else if (kind === "doc" && all(f => isPic(f) || ["docx", "txt", "md", "html", "htm"].includes(ext(f)))) {
    add("ตรงย่อหน้าที่พิมพ์อยู่", () => toWord(files, "here")); add("ต้นเอกสาร", () => toWord(files, "start")); add("ท้ายเอกสาร", () => toWord(files, "end"));
  } else if (kind === "sheet" && all(f => ["xlsx", "csv"].includes(ext(f)))) {
    const at = () => XSheet.data().active || 0;
    add("ก่อนแผ่นงานนี้", () => toSheet(files, at())); add("หลังแผ่นงานนี้", () => toSheet(files, at() + 1)); add("ท้ายสุด", () => toSheet(files, 999));
  } else if (kind === "sheet" && all(isPic)) add("วางบนแผ่นงานนี้", () => files.forEach(f => XSheet.addImage(f)));
  add("เอกสารใหม่ในแท็บใหม่", () => toTab(files));
  wform("นำเข้าไว้ที่ไหน", [[null, (files.length > 1 ? files.length + " ไฟล์" : files[0].name) + (buttons.length === 1 ? " · ไฟล์ชนิดนี้แทรกรวมกับงานที่เปิดอยู่ไม่ได้" : "")]], [...buttons, ["ยกเลิก", null]]);
}
/* ---------- เพิ่ม/แทรก: หน้าต่างเดียวใช้ทุกประเภท เลือกตำแหน่ง แล้วเลือกสิ่งที่จะเพิ่ม ---------- */
const INS_ICON = {
  top: "M5 4h14M12 20V9M7.5 13.5L12 9l4.5 4.5", before: "M6 12h12v8H6zM12 3v6M9 6h6", here: "M6 3h12v18H6zM12 9v6M9 12h6", after: "M6 4h12v8H6zM12 15v6M9 18h6", bottom: "M5 20h14M12 4v11M7.5 10.5L12 15l4.5-4.5",
  blank: "M7 3h7l5 5v13H7zM14 3v5h5", file: "M3 7a2 2 0 012-2h5l2 2.5h7a2 2 0 012 2V17a2 2 0 01-2 2H5a2 2 0 01-2-2zM12 10v6M9 13h6", camera: "M4 8h4l1.5-2.5h5L16 8h4v11H4zM12 10a3.5 3.5 0 100 7 3.5 3.5 0 000-7z",
  link: "M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"
};
const INS_POS = [["top", "บนสุด"], ["before", "ก่อนหน้า"], ["here", "ในหน้านี้"], ["after", "หลังหน้า"], ["bottom", "ล่างสุด"]];
const INS = {
  note: { title: "เพิ่ม/แทรกหน้า", here: true, what: [["blank", "หน้าเปล่า"], ["file", "ไฟล์ / รูป"], ["camera", "ถ่ายภาพ"]], accept: "image/*,.pdf,application/pdf" },
  pdf: { title: "เพิ่ม/แทรกหน้า", here: true, what: [["blank", "หน้าเปล่า"], ["file", "ไฟล์ / รูป"], ["camera", "ถ่ายภาพ"]], accept: "image/*,.pdf,application/pdf" },
  image: { title: "เพิ่ม/แทรกรูป", here: true, what: [["blank", "ภาพเปล่า"], ["file", "รูปภาพ"], ["camera", "ถ่ายภาพ"]], accept: "image/*" },
  audio: { title: "เพิ่ม/แทรกเสียง", what: [["file", "ไฟล์เสียง"]], accept: "audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac,.opus" },
  video: { title: "เพิ่ม/แทรกวิดีโอ", what: [["file", "ไฟล์วิดีโอ"], ["camera", "ถ่ายวิดีโอ"]], accept: "video/*,.mp4,.mov,.webm,.mkv" },
  web: { title: "เพิ่ม/แทรกลิงก์", what: [["link", "ลิงก์เว็บ"]] }
};
function insKind() {
  const set = gallery();
  if (set) return deck && set.orderName ? set.orderName.slice(0, set.orderName.indexOf(":")) : "";
  if (deck) return canInsert() ? "pdf" : "";
  return paperMode() ? "note" : "";
}
const insIcon = name => { const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS(svg.namespaceURI, "path"); svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true"); p.setAttribute("d", INS_ICON[name]); svg.append(p); return svg };
const insInput = el("input", { type: "file", hidden: true, id: "inspick" });
document.body.append(insInput);
let insPos = "after";
/* files: ส่งมาเมื่อนำเข้าจากเมนูใหม่ เหลือเพียงเลือกตำแหน่ง */
function openInsert(files) {
  const kind = insKind(), set = INS[kind], d = $("#insdlg"); if (!set) return;
  insPos = "after";
  const index = pos => ({ top: 0, before: pi, here: null, after: pi + 1, bottom: deck ? deck.count : pages.length })[pos];
  const list = INS_POS.filter(([k]) => k !== "here" || set.here);
  const pos = $("#insdlg .inspos"), what = $("#insdlg .inswhat");
  const mark = () => { [...pos.children].forEach(b => b.setAttribute("aria-checked", String(b.dataset.at === insPos))); const blank = what.querySelector('[data-add="blank"]'); if (blank) blank.disabled = insPos === "here" };
  pos.style.setProperty("--n", list.length);
  pos.replaceChildren(...list.map(([k, label]) => { const b = el("button", { type: "button", onclick: () => { insPos = k; mark() } }, insIcon(k), el("span", { textContent: label })); b.dataset.at = k; b.setAttribute("role", "radio"); return b }));
  const pick = k => {
    const at = index(insPos); d.close();
    if (k === "blank") return void insRun(kind, null, at);
    if (k === "link") return insLink(at);
    insInput.accept = k === "camera" && kind !== "video" ? "image/*" : set.accept; insInput.multiple = k !== "camera";
    if (k === "camera") insInput.setAttribute("capture", "environment"); else insInput.removeAttribute("capture");
    insInput.onchange = () => { const got = [...insInput.files]; insInput.value = ""; if (got.length) insRun(kind, got, at) };
    insInput.click();
  };
  what.style.setProperty("--n", set.what.length);
  what.replaceChildren(...(files ? [] : set.what).map(([k, label]) => { const b = el("button", { type: "button", onclick: () => pick(k) }, insIcon(k), el("span", { textContent: label })); b.dataset.add = k; return b }));
  $("#insh").textContent = files ? "นำเข้าไว้ที่ไหน" : set.title;
  $("#insfiles").textContent = files ? (files.length > 1 ? files.length + " ไฟล์" : files[0].name) : ""; $("#insfiles").hidden = !files;
  $("#inswhatlab").hidden = what.hidden = !!files;
  $("#insgo").hidden = $("#instab").hidden = !files;
  $("#insgo").onclick = () => { const at = index(insPos); d.close(); insRun(kind, files, at) };
  $("#instab").onclick = () => { d.close(); toTab(files).catch(e => walert("นำเข้าไม่สำเร็จ: " + (e.message || e.name))) };
  $("#insdel").hidden = !!files || !insertedPage();
  $("#insdel").onclick = () => { d.close(); deckRemove() };
  mark(); d.showModal();
}
window.openInsert = openInsert;
async function insRun(kind, files, at) {
  try {
    if (at === null) await toBoard(files, null);
    else if (kind === "note") files ? await toBoard(files, at) : noteBlank(at);
    else if (kind === "pdf") await deckInsert(files, at);
    else await setInsert(kind, files || [await blankPicture()], at);
    if (narrow()) navSet(false);
  } catch (e) { console.warn(e); walert("เพิ่มไม่สำเร็จ: " + (e.message || e.name)) }
}
function noteBlank(at) {
  const way = at > pi ? 1 : -1;
  unpick(); live = rlive = null; pages.splice(at, 0, { s: [], r: [] }); pi = at; inkSoon(); redraw(); turned(way);
}
/* PDF: หน้าใหม่เป็นกระดาษเปล่าที่จำไว้คู่กับลายเส้น รูปและหน้าจากไฟล์อื่นวางเต็มหน้านั้น ต้นฉบับไม่เปลี่ยน */
async function deckInsert(files, at) {
  const d = deck, pics = files ? await picCanvases(files) : [null]; if (d !== deck || !pics.length) return;
  const ratio = await d.blankRatio(), W = 1000, H = W / ratio;
  let id = Math.min(0, ...d.order);
  const fresh = pics.map(o => {
    if (!o) return { s: [], r: [] };
    const z = Math.min(W / o.width, H / o.height), w = o.width * z, h = o.height * z, x = (W - w) / 2, y = (H - h) / 2;
    return { s: [{ t: "img", img: o, c: "#000000", w: 1, pts: [[x, y], [x + w, y + h]] }], r: [], box: [0, 0, W, H] };
  });
  unpick(); live = rlive = null;
  pages.splice(at, 0, ...fresh); d.order.splice(at, 0, ...fresh.map(() => --id)); d.count = d.order.length; pi = at;
  deckList(); redraw(); await showSlide(); inkSoon();
  toast(`เพิ่ม ${fresh.length} หน้า ที่หน้า ${at + 1}`);
}
async function blankPicture() {
  const n = deck.node, w = n?.naturalWidth || 1600, h = n?.naturalHeight || 1200, k = Math.min(1, 2000 / Math.max(w, h));
  const c = blankSheet(w / h, Math.round(w * k)), blob = await new Promise(ok => c.toBlob(ok, "image/png"));
  return new File([blob], autoName("ภาพเปล่า") + ".png", { type: "image/png", lastModified: Date.now() });
}
/* ชุดรูป เพลง วิดีโอ: เก็บเข้าคลังในโฟลเดอร์เดียวกัน แล้วเปิดชุดใหม่ที่ตำแหน่งนั้น */
async function setInsert(kind, files, at) {
  const set = gallery(), group = set.orderName.slice(kind.length + 1), added = []; let failed = 0;
  for (const raw of files) {
    const f = window.XVFx ? XVFx.typed(raw) : raw;
    if (mediaType({ name: f.name }) !== kind || !await libAdd(f, group)) { failed++; continue }
    added.push(kind === "image" ? f : { fid: fileId(f), name: f.name, size: f.size, lastModified: f.lastModified });
  }
  if (failed) walert("นำเข้าไม่ได้ " + failed + " ไฟล์ (ไฟล์ใหญ่เกินไปหรือพื้นที่เครื่องไม่พอ)");
  if (added.length && gallery() === set) reopenSet(added, at);
}
function reopenSet(added, at) {
  const set = gallery(), { orderName, title, media } = set, now = deck.order.map(i => set[i]);
  const key_ = f => "d:" + (f.fid || fileId(f)), fresh = new Set(added.map(key_)), list = now.filter(f => !fresh.has(key_(f))), start = now.slice(0, at).filter(f => !fresh.has(key_(f))).length;
  list.splice(start, 0, ...added);
  saveSetOrder(orderName, list.map(key_));
  inkFlush();
  const key = list.map(f => f.link ? f.link.url : f.fid || fileId(f)).sort().join("\n");
  Object.assign(list, { gallery: true, start, title, key, orderName, ...(media ? { media } : {}) });
  openFile(list);
}
function insLink(at) {
  const set = gallery(), group = set.orderName.slice(4);
  wform("เพิ่มลิงก์เว็บ", [["url", "ที่อยู่เว็บ", ""], ["name", "ชื่อ", ""]], [["เพิ่ม", v => {
    const u = v.url && toUrl(v.url); if (!u || !SiteLinks.recordable(u)) return walert("ใช้ได้เฉพาะลิงก์เว็บ http หรือ https");
    let x = N.fav.find(y => y.url === u);
    if (!x) { x = { text: (v.name || pageTitle(u).replace(/\/$/, "")).slice(0, 80), url: u, t: Date.now(), c: Date.now(), ...(group ? { g: group } : {}) }; N.fav.unshift(x); touchFolder(group); navKeep(); navRender() }
    const item = linkItem(x);
    if (!item) return toast("เว็บนี้เปิดในแอปไม่ได้ เก็บไว้ในลิงก์เว็บแล้ว");
    if (gallery() === set) reopenSet([item], at);
  }, true], ["ยกเลิก", null]]);
}
/* รูปและหน้า PDF กลายเป็นวัตถุรูปบนหน้าสมุดบันทึก ย่อขยาย ครอป และเขียนทับได้ */
const shrink = (source, w, h, max) => { const k = Math.min(1, max / Math.max(w, h)), c = el("canvas", { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) }); c.getContext("2d").drawImage(source, 0, 0, c.width, c.height); return c };
async function picCanvases(files) {
  const out = [], LIMIT = 60; let cut = false;
  for (const f of files) {
    if (out.length >= LIMIT) { cut = true; break }
    if (ext(f) === "pdf") {
      await lib("pdf.worker"); await lib("pdf");
      const doc = await pdfjsLib.getDocument({ data: await f.arrayBuffer(), isEvalSupported: false }).promise;
      for (let n = 1; n <= doc.numPages; n++) {
        if (out.length >= LIMIT) { cut = true; break }
        toast(`กำลังนำเข้าหน้า ${n}/${doc.numPages}…`);
        const pg = await doc.getPage(n), base = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: 1400 / Math.max(base.width, base.height) }), c = el("canvas", { width: Math.round(vp.width), height: Math.round(vp.height) });
        await pg.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise; out.push(c);
      }
    } else {
      const u = URL.createObjectURL(f), im = new Image(); im.src = u;
      try { await im.decode(); out.push(shrink(im, im.naturalWidth, im.naturalHeight, 1600)) } finally { URL.revokeObjectURL(u) }
    }
  }
  if (cut) toast("นำเข้าได้ครั้งละ " + LIMIT + " หน้า ส่วนที่เหลือให้เปิดเป็นเอกสารใหม่");
  return out;
}
async function toBoard(files, at) {
  const pics = await picCanvases(files); if (!pics.length) return;
  showDraw(true); const W = cv.clientWidth, H = cv.clientHeight;
  const item = (o, fill, shift = 0) => { const z = Math.min((W - 24) * fill / o.width, (H - 24) * fill / o.height, 4), w = o.width * z, h = o.height * z, x = (W - w) / 2 + shift, y = fill === 1 ? 12 : (H - h) / 2 + shift; return { t: "img", img: o, c: "#000000", w: 1, pts: [[x, y], [x + w, y + h]] } };
  unpick();
  if (at === null) { const items = pics.map((o, i) => item(o, .6, i * 24)); commit([...page().s, ...items]); setTool("lasso"); choose(items.slice(-1)) }
  else { pages.splice(at, 0, ...pics.map(o => ({ s: [item(o, 1)], r: [] }))); pi = at; redraw(); inkSoon(); toast(`เพิ่ม ${pics.length} หน้า ที่หน้า ${at + 1}`) }
}
async function toBook(files, show) {
  const x = newEntry("white", autoName("สมุดบันทึก"), { paper: { pat: "plain", col: "#ffffff", size: 1 } });
  libRender(); await openEntry(x);
  await toBoard(files, 0);
  if (pages.length > 1 && !pages[pages.length - 1].s.length) pages.pop();
  pi = Math.min(show, pages.length - 1); redraw(); inkSoon();
}
async function toWord(files, where) {
  const box = el("div");
  for (const f of files) {
    if (ext(f) === "docx") box.insertAdjacentHTML("beforeend", (await readDocx(f)).html);
    else if (ext(f) === "html" || ext(f) === "htm") box.insertAdjacentHTML("beforeend", wclean(await f.text()));
    else if (isPic(f)) { const u = URL.createObjectURL(f), im = new Image(); im.src = u; try { await im.decode() } finally { URL.revokeObjectURL(u) }
      const c = shrink(im, im.naturalWidth, im.naturalHeight, 1200); box.append(el("p", {}, el("img", { src: c.toDataURL(f.type === "image/png" ? "image/png" : "image/jpeg", .85), style: "width:" + Math.min(c.width, 480) + "px" }))) }
    else (await f.text()).split(/\r?\n/).forEach(line => box.append(el("p", {}, line || el("br"))));
  }
  const nodes = [...box.childNodes]; if (!nodes.length) return toast("ไฟล์ว่าง ไม่มีอะไรให้นำเข้า");
  const page_ = wpage(); let near = null;
  if (where === "here" && wRange && page_.contains(wRange.startContainer)) { near = wRange.startContainer; while (near && near.parentNode !== page_) near = near.parentNode }
  wdo(() => { if (where === "start") page_.prepend(...nodes); else if (near) near.after(...nodes); else page_.append(...nodes) });
  if (nodes[0].scrollIntoView) nodes[0].scrollIntoView({ block: "center" });
  toast("นำเข้าลงเอกสารแล้ว (กดย้อนกลับได้)");
}
async function toSheet(files, at) {
  const list = [];
  for (const f of files) {
    let data;
    if (ext(f) === "csv") data = XSheet.fromCsv(await f.text()); else { await lib("exceljs"); ({ data } = await XSheetIO.read(await f.arrayBuffer())) }
    const stem = f.name.replace(/\.[a-z0-9]+$/i, "").slice(0, 31);
    list.push(...data.sheets.map(s => ext(f) === "csv" ? { ...s, name: stem || s.name } : s));
  }
  const n = XSheet.insertSheets(list, at);
  toast(`เพิ่ม ${n} แผ่นงาน (กดย้อนกลับได้)`);
}
async function toTab(files) {
  newTab();
  const ids = [];
  for (const f of files) { if (await libAdd(f, "")) ids.push(fileId(f)) }
  if (ids.length < files.length) walert("นำเข้าไม่ได้ " + (files.length - ids.length) + " ไฟล์ (ไฟล์ใหญ่เกินไปหรือพื้นที่เครื่องไม่พอ)");
  const x = (N.lib || []).find(y => y.fid === ids[0]); if (!x) return;
  navKeep(); libRender();
  if (/\.docx$/i.test(x.name)) await wordOpen({ fid: x.fid }); else if (isSheetFile(x)) await openSheetFile(x.fid); else await libOpen(x);
}
})();

/* ---------- บัญชี YouTube: เลือกบัญชี ดูเพลย์ลิสต์ และเลือกว่าจะเปิดที่ไหน ---------- */
(() => {
const YKEY = "xstage-yt-v1", YTOK = "xstage-yt-token", YBACK = "xstage-yt-state", SCOPE = "https://www.googleapis.com/auth/youtube.readonly", API = "https://www.googleapis.com/youtube/v3/";
const get = k => { try { return JSON.parse(localStorage.getItem(k)) || null } catch (e) { return null } };
const put = (k, v) => { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k) } catch (e) {} };
let me = get(YKEY) || {}, client = null, wait = null, note = "";
const keep = () => put(YKEY, me);
const token = () => { const t = get(YTOK); return t && t.until > Date.now() ? t.t : "" };
/* ทุกแท็บใช้โทเคนร่วมกัน จึงติดรหัส k ให้โทเคน และจำว่าชื่อที่อ่านได้เป็นของรหัสไหน */
const setToken = (t, secs) => put(YTOK, { t, until: Date.now() + (secs - 60) * 1000, k: Math.random().toString(36).slice(2, 10) });
const account = () => { const t = get(YTOK); return (t && t.k) || "" };
const SWITCHED = "บัญชี YouTube เปลี่ยนแล้ว เลือกรายการใหม่อีกครั้ง";
/* อ่านค่าล่าสุดที่แท็บอื่นอาจเปลี่ยนไว้ */
const sync = () => { me = get(YKEY) || {} };

const style = document.createElement("style");
style.textContent = `
#ytdlg .ymode button[aria-pressed=true]::before{content:"✓";font-weight:bold}
#ytdlg .ymode button{flex:auto}
#ytdlg{width:min(440px,calc(100vw - 20px));max-height:calc(100dvh - 30px);overflow:auto;box-sizing:border-box}
#ytdlg .yh{display:flex;align-items:center;gap:8px}#ytdlg h3{margin:0;flex:1}
#ytdlg .yme{display:flex;align-items:center;gap:10px;margin:10px 0}#ytdlg .yme img{width:44px;height:44px;border-radius:50%}
#ytdlg .yrow{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}#ytdlg button{min-height:38px}
#ytdlg .ylist{display:flex;flex-direction:column;gap:4px;margin-top:6px}
#ytdlg .ylist button{display:flex;align-items:center;gap:8px;text-align:left;justify-content:flex-start;width:100%}
#ytdlg .ylist img{width:64px;height:36px;object-fit:cover;border-radius:4px;flex:none}
#ytdlg small{display:block;opacity:.75;margin-top:8px;line-height:1.5}#ytdlg .yerr{color:#c0262c;font-weight:700}`;
document.head.append(style);
const dlg = el("dialog", { id: "ytdlg" }); dlg.setAttribute("aria-label", "ตั้งค่า YouTube"); document.body.append(dlg);
const btn = (text, fn, cls = "") => el("button", { type: "button", textContent: text, className: cls, onclick: fn });
const user = (tag, text, p = {}) => { const e = el(tag, { ...p, textContent: text }); e.setAttribute("data-noi18n", ""); return e };

async function call(path, q) {
  const used = token();
  const r = await fetch(API + path + "?" + new URLSearchParams(q), { cache: "no-store", headers: { Authorization: "Bearer " + used } });
  /* สลับบัญชีระหว่างรอ: ทิ้งผลของบัญชีเดิม */
  if (token() && token() !== used) throw new Error(SWITCHED);
  if (r.ok) { const data = await r.json(); if (token() !== used) throw new Error(SWITCHED); return data }
  let why = ""; try { why = (await r.json()).error.message } catch (e) {}
  if (r.status === 401) { if (get(YTOK)?.t === used) put(YTOK, null); throw new Error("หมดเวลาเชื่อมต่อ แตะเชื่อมต่อบัญชีอีกครั้ง") }
  if (/has not been used|is disabled|accessNotConfigured/i.test(why)) throw new Error("ยังไม่ได้เปิด YouTube Data API v3 ในโปรเจกต์ Google ของแอป");
  throw new Error("YouTube ตอบ " + r.status + " " + why.slice(0, 120));
}
/* โทเคนใหม่อาจเป็นคนละบัญชี จึงไม่แสดงชื่อเดิมคู่กับรายการของบัญชีใหม่ */
function signedIn(t, secs) { setToken(t, secs); me = { mode: me.mode, on: true }; keep(); draw(); return profile() }
async function profile() {
  const t = token(), k = account(), c = (await call("channels", { part: "snippet", mine: "true" })).items?.[0];
  if (t !== token()) return;
  sync(); me.k = k; me.name = c ? c.snippet.title : ""; me.pic = c ? c.snippet.thumbnails?.default?.url || "" : ""; me.on = true; keep();
}
/* ต้องเรียกจากการแตะโดยตรง: iPad/iPhone พาไปหน้าล็อกอินทั้งหน้า ที่อื่นใช้หน้าต่างของ Google */
function connect(same) {
  const email = same && SY.email, hint = email ? { login_hint: email } : { prompt: "select_account" };
  note = "";
  if (REDIR) {
    const state = "notes.yt." + [...crypto.getRandomValues(new Uint8Array(18))].map(b => b.toString(16).padStart(2, "0")).join("");
    put(YBACK, { state, at: Date.now() });
    return Promise.resolve(inkFlush()).then(() => { leaving = true; location.assign("https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({ client_id: GCID, redirect_uri: GBACK, response_type: "token", scope: SCOPE, include_granted_scopes: "false", state, ...hint })) });
  }
  if (!window.google?.accounts?.oauth2) { gsi().catch(() => {}); note = "กำลังเตรียมระบบล็อกอิน กรุณาแตะอีกครั้ง"; return draw() }
  client = client || google.accounts.oauth2.initTokenClient({ client_id: GCID, scope: SCOPE, include_granted_scopes: false,
    callback: r => { const w = wait; wait = null; if (!w) return; r.access_token && String(r.scope || "").includes("youtube.readonly") ? w[0](r) : w[1](new Error("ยังไม่ได้อนุญาตให้ดูบัญชี YouTube")) },
    error_callback: () => { const w = wait; wait = null; if (w) w[1](new Error("ปิดหน้าต่าง Google ก่อนเสร็จ หรือเบราว์เซอร์บล็อกป๊อปอัป")) } });
  new Promise((ok, no) => { wait = [ok, no]; client.requestAccessToken(email ? { prompt: "", login_hint: email } : { prompt: "select_account" }) })
    .then(r => signedIn(r.access_token, +r.expires_in)).then(draw).catch(fail);
}
const fail = e => { note = e.message || String(e); draw() };
function signOut() { put(YTOK, null); sync(); me = { mode: me.mode }; keep(); note = ""; draw() }

/* เปิดวิดีโอตามโหมดที่จำไว้ */
function play(url) {
  dlg.close();
  if (me.mode === "app") SiteLinks.external(url); else goTab(url, () => intoTab(() => go(url)), { inside: true })
}
const thumb = s => s.thumbnails?.default?.url || "";
function row_(s, fn) { const b = btn("", fn); if (thumb(s)) b.append(el("img", { src: thumb(s), alt: "" })); b.append(user("span", s.title)); return b }
function listInto(box, load) {
  const list = el("div", { className: "ylist" }); box.replaceChildren(list);
  const more = btn("ดูเพิ่มเติม", () => next(more.page)), owner = account();
  const next = async page => {
    /* รายการนี้เปิดไว้ด้วยบัญชีอื่น ห้ามดึงต่อด้วยบัญชีใหม่ */
    if (account() !== owner) { sync(); note = SWITCHED; return draw() }
    more.remove(); const wait_ = el("p", { textContent: "กำลังโหลด…" }); list.append(wait_);
    try { const j = await load(page); wait_.remove(); j.rows.forEach(r => list.append(r)); if (!list.children.length) list.append(el("p", { textContent: "ไม่มีรายการ" })); if (j.next) { more.page = j.next; list.append(more) } }
    catch (e) { wait_.remove(); list.append(el("p", { className: "yerr", textContent: e.message })) }
  };
  next("");
}
const page_ = p => p ? { pageToken: p } : {};
const playlists = box => listInto(box, async p => { const j = await call("playlists", { part: "snippet", mine: "true", maxResults: "25", ...page_(p) });
  return { next: j.nextPageToken, rows: (j.items || []).map(x => row_(x.snippet, () => videos(box, x.id))) } });
const videos = (box, id) => { listInto(box, async p => { const j = await call("playlistItems", { part: "snippet", playlistId: id, maxResults: "25", ...page_(p) });
  return { next: j.nextPageToken, rows: (j.items || []).filter(x => thumb(x.snippet)).map(x => row_(x.snippet, () => play("https://www.youtube.com/watch?v=" + x.snippet.resourceId.videoId))) } });
  box.prepend(btn("‹ กลับไปเพลย์ลิสต์", () => playlists(box))) };
const liked = box => listInto(box, async p => { const j = await call("videos", { part: "snippet", myRating: "like", maxResults: "25", ...page_(p) });
  return { next: j.nextPageToken, rows: (j.items || []).map(x => row_(x.snippet, () => play("https://www.youtube.com/watch?v=" + x.id))) } });

function draw() {
  const parts = [el("div", { className: "yh" }, el("h3", { textContent: "ตั้งค่า YouTube" }), btn("✕", () => dlg.close(), "dx"))];
  dlg.classList.add("hasx");
  parts[0].lastChild.setAttribute("aria-label", "ปิด");
  if (note) parts.push(el("p", { className: "yerr", textContent: note }));
  const linked = !!token(), mine = !linked || (me.k || "") === account();
  const who = el("div", { className: "yme" });
  if (me.on) { if (mine && me.pic) who.append(el("img", { src: me.pic, alt: "" })); who.append(mine && me.name ? user("b", me.name) : el("b", { textContent: !mine || me.name === undefined ? "ยังอ่านชื่อบัญชีไม่ได้" : "บัญชีนี้ยังไม่มีช่อง YouTube" })) }
  else who.append(el("span", { textContent: "ยังไม่ได้เชื่อมต่อบัญชี" }));
  const actions = el("div", { className: "yrow" });
  if (SY.email) actions.append(btn("ใช้บัญชีเดียวกับ Notes", () => connect(true), linked ? "" : "primary"));
  actions.append(btn(me.on ? "สลับบัญชี" : "เลือกบัญชีอื่น", () => connect(false)));
  if (me.on) actions.append(btn("ออกจากระบบ", signOut));
  parts.push(who, actions);
  if (me.on && !linked) parts.push(el("small", { textContent: "เชื่อมต่อบัญชีอีกครั้งเพื่อดูรายการ" }));
  const mode = el("div", { className: "yrow ymode", role: "group", ariaLabel: "เล่นวิดีโอที่เลือกใน" });
  const selectMode = () => {
    for (const b of mode.children) {
      const on = b.value === (me.mode || "notes");
      b.classList.toggle("primary", on);
      b.setAttribute("aria-pressed", String(on));
    }
  };
  for (const [v, t] of [["notes", "Notes"], ["app", "YouTube"]]) {
    const b = btn(t, () => { sync(); me.mode = v; keep(); selectMode() });
    b.value = v; mode.append(b);
  }
  selectMode();
  parts.push(el("p", { textContent: "เล่นวิดีโอที่เลือกใน" }), mode);
  if (linked) {
    const box = el("div");
    parts.push(el("small", { textContent: "เลือกเพลย์ลิสต์หรือวิดีโอที่ชอบ แล้วแตะคลิปเพื่อเล่น" }),
      el("div", { className: "yrow" }, btn("เพลย์ลิสต์ของฉัน", () => playlists(box)), btn("วิดีโอที่ชอบ", () => liked(box))), box);
  }
  parts.push(el("small", { textContent: "บัญชีที่เชื่อมใช้ดูรายการวิดีโอ ส่วนการเล่นใช้บัญชีที่ YouTube อนุญาตในแต่ละอุปกรณ์ หากต้องการใช้ Premium ให้เลือก YouTube และตรวจบัญชีในแอป" }));
  dlg.replaceChildren(...parts);
}
function show() {
  if (APP) return SiteLinks.settings("https://www.youtube.com/");
  note = ""; sync();
  if (!dlg.open) dlg.showModal();
  if (!REDIR) gsi().catch(() => {});
  draw();
}
window.XYoutube = { open: show };
/* แท็บอื่นสลับบัญชี ออกจากระบบ หรืออ่านชื่อได้แล้ว: วาดใหม่ทั้งหมด รายการเดิมจะถูกล้าง */
addEventListener("storage", e => { if (e.key !== YKEY && e.key !== YTOK && e.key !== null) return; sync(); note = ""; if (dlg.open) draw() });
draw();
const open_ = btn("", () => { $("#more").hidden = true; show() }); open_.id = "ytmenu"; open_.title = "YouTube / เลือกบัญชี"; open_.setAttribute("aria-label", "YouTube / เลือกบัญชี");
open_.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10 9l5 3-5 3z"/></svg><span>YouTube</span>';
$("#more").insertBefore(open_, $("#save"));
if ($("#siteYoutube")) $("#siteYoutube").onclick = show;
/* กลับจากหน้าล็อกอิน (iPad/iPhone) */
addEventListener("load", () => {
  const q = window.ytBack; if (!q) return;
  const want = get(YBACK); put(YBACK, null);
  show();
  if (!want || want.state !== q.get("state") || Date.now() - want.at > 600000 || !q.get("access_token") || !String(q.get("scope") || "").includes("youtube.readonly")) return fail(new Error("ยังเชื่อมต่อบัญชี YouTube ไม่สำเร็จ ลองอีกครั้ง"));
  signedIn(q.get("access_token"), +q.get("expires_in")).then(draw).catch(fail);
});
})();

/* ---------- แตะรูป เสียง วิดีโอ หรือลิงก์ในคลัง: เปิดเป็นชุดในสมุดเหมือนเอกสารหลายหน้า ปัดเปลี่ยนรายการ มีบานนำทาง
   เสียง วิดีโอ และ YouTube เล่นจบแล้วต่อรายการถัดไปทันที กดพักหรือปิดการเล่นต่อเนื่องได้ ---------- */
(() => {
document.head.append(el("style", { textContent: `
#viewer>.xsedge{margin:0}
.xsedge{position:absolute;top:0;bottom:0;width:22px;z-index:4;touch-action:none}
.xsedge::after{content:"";position:absolute;top:50%;left:8px;width:5px;height:56px;margin-top:-28px;border-radius:3px;background:#155e8566}
.xsedge.l{left:0}.xsedge.r{right:0}
#viewer iframe.xsweb,#viewer webview.xsweb{background:#fff;border:0}
.titem .xsth{display:block;position:relative;font-size:2.4rem;line-height:76px;text-align:center}.titem .xsth img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}` }));
const AUTO = "xstage-autonext";
let auto = true; try { auto = localStorage.getItem(AUTO) !== "0" } catch (e) {}
/* เครื่องเล่นตัวเดียวใช้ทั้งชุด iPad จึงยอมให้เล่นรายการถัดไปเองได้ */
const player = el("video", { controls: true, playsInline: true, preload: "metadata" });
let wanted = false;
const playNow = () => player.play().catch(() => {});
const here = node => deck && node.isConnected && trail[ti]?.f?.media;
const ended = node => {
  if (!auto || !here(node)) return;
  if (deck.count > 1) { wanted = true; goSlide((pi + 1) % deck.count) } else { node.currentTime = 0; node.play?.()?.catch(() => {}) }
};
player.addEventListener("ended", () => ended(player));
window.XPlayer?.on("ended", () => ended(XPlayer.audio));
function bar(kind, toggle, more) {
  const loop = xsButton("loop", "ต่อเนื่อง", "เล่นต่อเนื่อง", () => { auto = !auto; try { localStorage.setItem(AUTO, auto ? "1" : "0") } catch (e) {} mark(); toast(auto ? "เล่นต่อเนื่อง จบรายการสุดท้ายแล้ววนกลับรายการแรก" : "จบแล้วหยุด") });
  const mark = () => { loop.classList.toggle("on", auto); loop.setAttribute("aria-pressed", auto) };
  mark();
  const tool = (key, icon, label, title, run) => { const b = xsButton(icon, label, title, run); if (key) b.dataset.mv = key; return b };
  const video = kind === "วิดีโอ", linked = kind === "ลิงก์เว็บ", m = XView.media;
  const view = el("div", { className: "xrpane" },
    xsGroup("ขนาด", tool("fit", "fit", "พอดีจอ", "เห็นภาพครบทั้งหมด", m.fit), tool("top", "top", "ชิดบน", "เหลือที่ด้านล่างไว้เขียน", m.top), tool("fill", "fill", "เต็มกรอบ", "ขยายจนเต็มพื้นที่", m.fill), ...(linked ? [tool("turn", "turn", "แนวนอน", "หมุนดูเต็มจอ แม้ล็อกการหมุนไว้", m.land)] : []), tool("", "full", "เต็มจอ", "ดูเต็มจอ", m.full)),
    ...(video ? [xsGroup("ภาพ", tool("turn", "turn", "หมุน", "หมุนภาพ 90°", m.turn), tool("flip", "mirror", "กลับด้าน", "กลับซ้ายขวา", m.flip), tool("", "pip", "ภาพในภาพ", "วิดีโอลอยเหนือหน้าอื่น", m.pip))] : []),
    xsGroup("จอ", tool("dim", "moon", "พื้นมืด", "พื้นหลังมืด", () => XView.dim()), tool("", "full", "โฟกัส", "ซ่อนแถบ เหลือแต่งาน", () => XView.focus())),
    xsGroup("รายการ", tool("", "view", "บานนำทาง", "รายการข้างจอ", () => XView.pane()), tool("", "manage", "ภาพรวม", "ดูทุกรายการเป็นตาราง", () => XView.grid())));
  XView.fresh();
  const main = el("div", { className: "xrpane" },
    xsGroup("เล่น", xsButton("first", "ก่อนหน้า", "ก่อนหน้า", () => goSlide(pi - 1)), ...(toggle ? [xsButton("play", "เล่น/พัก", "เล่น / หยุด", toggle)] : []), xsButton("last", "ถัดไป", "ถัดไป", () => goSlide(pi + 1))),
    ...(toggle ? [xsGroup("ตัวเลือก", loop)] : []),
    ...(more ? [xsGroup("เครื่องมือ", ...[].concat(more))] : []));
  return el("div", { className: "xsbar xstool", role: "toolbar" }, ...XView.tabs("media", kind, main, view));
}
const mount = b => $("#mediabar").replaceChildren(b);
const edges = () => ["l", "r"].map(side => el("div", { className: "xsedge " + side, title: "ปัดเพื่อเปลี่ยนรายการ" }));
async function fileOf(id, local) {
  try { const rec = local ? await fstore("readonly", st => st.get(id)) : await fileRec(id); if (!rec) return null;
    return new File([rec.buf || await rec.file.arrayBuffer()], rec.name || rec.file.name, { type: rec.buf ? rec.type : rec.file.type, lastModified: rec.buf ? rec.mod : rec.file.lastModified }) } catch (e) { console.warn(e); return null }
}
const icon = node => el("span", { style: "display:grid;place-items:center;padding:14px 0;font-size:2.4rem" }, node);
const togglePlayer = () => player.paused ? playNow() : player.pause();
async function ratioOf(url) {
  const shape = new Promise(ok => { player.onloadedmetadata = () => ok(player.videoWidth / player.videoHeight || 16 / 9); player.onerror = () => ok(16 / 9); setTimeout(() => ok(16 / 9), 2500) });
  player.src = url; return shape;
}
/* โหลดไฟล์ทีละรายการตอนจะเล่น วิดีโอใหญ่จึงไม่กินหน่วยความจำพร้อมกัน */
async function media(items, first) {
  const urls = [];
  let turn = 0;
  wanted = first;
  await startDeck(items.length, async n => {
    const mine = ++turn, file = await fileOf(items[n].fid);
    /* เปลี่ยนรายการไปแล้วระหว่างอ่านไฟล์ อย่าให้ไฟล์เก่าทับของใหม่ */
    if (mine !== turn) return { node: note(""), ratio: 4 / 3 };
    if (!file) return { node: note("ไม่มีสำเนาไฟล์นี้ในเครื่อง: " + items[n].name), ratio: 4 / 3 };
    player.pause(); window.XPlayer?.audio.pause(); urls.splice(0).forEach(u => URL.revokeObjectURL(u));
    const url = URL.createObjectURL(file); urls.push(url); if (deck) deck.urls.splice(0, deck.urls.length, url);
    const type = mediaType(items[n]), own = type === "audio" && window.XPlayer;
    /* เพลงมีหน้าเครื่องเล่นของตัวเอง (EQ และไฟ) เต็มพื้นที่ */
    if (own) XPlayer.audio.src = url;
    const ratio = own ? 0 : await ratioOf(url);
    const edit = type === "video" && window.XVideo ? xsButton("cut", "ตัดต่อ", "ตัดต่อวิดีโอ", () => XVideo.open(file)) : null;
    const studio = type === "audio" && window.XAudio ? xsButton("mixer", "สตูดิโอ", "สตูดิโอเสียง", () => XAudio.open(file, { folder: (N.lib || []).find(y => y.fid === items[n].fid)?.g || "", all: items.map(x => () => fileOf(x.fid)) })) : null;
    mount(bar(type === "audio" ? "เสียง" : "วิดีโอ", own ? XPlayer.toggle : togglePlayer, edit || studio));
    return { node: own ? XPlayer.view(items[n].name) : player, ratio, file, bar: true, paint: async () => { if (!wanted) return; wanted = false; own ? XPlayer.play() : playNow() } };
  }, async (n, b) => {
    const x = (N.lib || []).find(y => y.fid === items[n].fid), th = x && x.th;
    b.firstChild.replaceWith(th ? el("img", { src: th, alt: "", draggable: false }) : icon(XIcons.icon("music")));
  }, [], items.map(x => x.name));
}
/* ลิงก์: YouTube บอกได้ว่าคลิปจบ ส่วนเว็บทั่วไปไม่มี "จบ" จึงเปลี่ยนด้วยการปัดที่ขอบจอหรือปุ่ม */
let yt = null;
const ytSend = (func, args) => yt && yt.node.contentWindow?.postMessage(JSON.stringify(func ? { event: "command", func, args: args || [], id: "xs", channel: "widget" } : { event: "listening", id: "xs", channel: "widget" }), "*");
addEventListener("message", e => {
  if (!yt || e.source !== yt.node.contentWindow || !here(yt.node)) return;
  yt.ready = true; yt.seen = Date.now();
  let d; try { d = typeof e.data === "string" ? JSON.parse(e.data) : e.data } catch (err) { return }
  const info = d && d.info;
  if (info && typeof info === "object") { if (info.playlist) yt.list = info.playlist; if (info.playlistIndex >= 0) yt.at = info.playlistIndex }
  const state = d?.event === "onStateChange" ? info : info?.playerState;
  if (state === undefined || state === null) return;
  if (state === 1 || state === 3) yt.went = Date.now();
  if (state !== 0) { yt.state = state; return }
  if (yt.state === 0) return;
  yt.state = 0;
  if (!yt.list || yt.list.length < 2 || yt.at >= yt.list.length - 1) ended(yt.node);
});
const appVideo = (view, code) => { try { return view.executeJavaScript(`(()=>{const v=document.querySelector("video");if(!v||document.querySelector(".ad-showing"))return false;${code}})()`).catch(() => false) } catch (e) { return Promise.resolve(false) } };
/* จอของลิงก์บางครั้งดับเป็นสีดำ (เครื่องคืนหน่วยความจำ กลับจากแอปอื่น หรือถูกห้ามเล่นเอง) โหลดกรอบใหม่ตามรายการปัจจุบัน */
function linkReload() {
  const n = deck?.node; if (!n?.matches?.(".xsweb")) return;
  if (n.tagName === "WEBVIEW") return void n.reload();
  if (yt?.node === n) yt = { node: n, state: -1 };
  n.src = n.dataset.src || n.src;
}
/* กลับเข้าแอปแล้วตัวเล่นที่เคยตอบได้กลับเงียบ แปลว่าจอตายแล้ว */
document.addEventListener("visibilitychange", () => {
  const p = yt; if (document.hidden || !p?.seen || deck?.node !== p.node) return;
  const asked = Date.now(); ytSend();
  setTimeout(() => { if (yt === p && p.seen < asked && p.node.isConnected && !document.hidden) linkReload() }, 2500);
});
async function links(items) {
  let frameNode = null;
  await startDeck(items.length, async n => {
    const link = items[n].link, url = link.url, u = new URL(url);
    player.pause();
    const open = xsButton("open", "เปิดเว็บ", "เปิดเป็นแท็บเว็บ", () => intoTab(() => go(url)));
    const again = xsButton("loop", "โหลดใหม่", "โหลดหน้าจอนี้ใหม่", linkReload);
    const done = (node, ratio, toggle, paint) => { mount(bar("ลิงก์เว็บ", toggle, node === player ? open : [open, again])); return { node, ratio, file: null, bar: true, extra: edges(), paint } };
    if (/\.(mp4|m4v|webm|mov|mp3|m4a|wav|ogg|aac)$/i.test(u.pathname)) { yt = null; const ratio = await ratioOf(url); return done(player, ratio, togglePlayer, async () => playNow()) }
    const parts = ytParts(u), ratio = parts ? 16 / 9 : 0;
    const source = () => framed(url) + (parts ? "&enablejsapi=1" + (location.protocol.startsWith("http") ? "&origin=" + encodeURIComponent(location.origin) : "") : "");
    if (APP) {
      yt = null;
      const view = el("webview", { className: "xsweb" }); view.setAttribute("partition", "persist:classroom"); view.src = url;
      let was = false;
      const timer = setInterval(async () => { if (!view.isConnected) { if (deck?.node !== view) clearInterval(timer); return } const end = await appVideo(view, "return v.ended"); if (end && !was) ended(view); was = end }, 1000);
      return done(view, ratio, () => appVideo(view, "v.paused?v.play():v.pause();return true"));
    }
    if (parts) {
      const reuse = yt && yt.ready && yt.node === frameNode && frameNode.isConnected && parts.id && !parts.list;
      if (reuse) { yt = { node: frameNode, state: -1, ready: true }; return done(frameNode, ratio, () => ytSend(yt.state === 1 ? "pauseVideo" : "playVideo"), async () => {
        frameNode.dataset.src = source(); const p = yt, asked = Date.now(); ytSend("loadVideoById", [parts.id, parts.start]);
        /* สั่งเล่นแล้วไม่ขยับ จอจะค้างดำ โหลดใหม่ให้เห็นภาพปกและปุ่มเล่น */
        setTimeout(() => { if (yt === p && !(p.went >= asked) && p.node.isConnected && !document.hidden) linkReload() }, 4000);
      }) }
    }
    const node = el("iframe", { className: "xsweb", title: link.text });
    node.allow = "autoplay; fullscreen; encrypted-media; picture-in-picture"; node.referrerPolicy = "strict-origin-when-cross-origin";
    const src = source();
    if (parts) {
      yt = { node, state: -1 }; frameNode = node;
      node.onload = () => [0, 500, 1500].forEach(ms => setTimeout(() => { ytSend(); ytSend("addEventListener", ["onStateChange"]) }, ms));
    } else yt = null;
    node.src = node.dataset.src = src;
    return done(node, ratio, parts ? () => ytSend(yt.state === 1 ? "pauseVideo" : "playVideo") : null);
  }, async (n, b) => { const im = shotImg(items[n].link), box = el("span", { className: "xsth" }, XIcons.icon("globe")); if (im) box.append(im); b.firstChild.replaceWith(box) }, [], items.map(x => x.name));
}
/* เปลี่ยนรายการด้วยการปัด ปุ่ม หรือบานนำทาง: เล่นรายการใหม่ต่อเลย */
const goSlide0 = goSlide;
goSlide = n => { if (deck && trail[ti]?.f?.media && n !== pi && n >= 0 && n < deck.count) { wanted = true; if (player.isConnected) playNow(); else if (window.XPlayer?.audio.isConnected) XPlayer.play() } goSlide0(n) };
function reuseTab(key, id) {
  const open_ = tabs.findIndex((t, i) => { const e = i === at ? trail[ti] : t.trail[t.ti]; return e && e.f && e.f.key === key });
  if (open_ < 0) return false;
  const e = open_ === at ? trail[ti] : tabs[open_].trail[tabs[open_].ti], n = e.f.findIndex(f => fileId(f) === id), page = e.pages && e.pages.order ? e.pages.order.indexOf(n) : n;
  $("#lib").hidden = true;
  if (open_ === at) goSlide(page); else { e.pi = page; switchTab(open_) }
  return true;
}
/* ชุดเล่นจำลำดับที่ลากไว้ แยกตามชนิดและโฟลเดอร์ (ที่เก็บเดียวกับการเรียงเองในคลัง จึงซิงก์และสำรองไปด้วย) */
const itemKey = f => "d:" + (f.fid || fileId(f));
function setOrdered(items, name) {
  const rank = new Map((N.orders?.[name] || []).map((k, i) => [k, i])), at = f => rank.get(itemKey(f)) ?? Infinity;
  return rank.size ? [...items].sort((a, b) => at(a) - at(b) || 0) : items;
}
async function openSet(id, kind) {
  const list = $$("#lgrid .card[data-fid]").map(c => (N.lib || []).find(y => y.fid === c.dataset.fid)).filter(x => x && mediaType(x) === kind);
  const title = folder || VIEWS[kind], key = list.map(x => x.fid).sort().join("\n");
  inkFlush();
  if (reuseTab(key, id)) return;
  let items;
  if (kind === "image") {
    /* ดึงจากคลาวด์เฉพาะรูปที่แตะ รูปอื่นในชุดรอคิวซิงก์ จะได้เปิดได้ทันที */
    items = (await Promise.all(list.map(x => fileOf(x.fid, x.fid !== id)))).filter(Boolean);
  } else {
    items = list.map(x => { const p = x.fid.split("|"), lastModified = +p.pop(), size = +p.pop(); return { fid: x.fid, name: p.join("|"), size, lastModified } });
  }
  const orderName = kind + ":" + folder;
  items = setOrdered(items, orderName);
  const first = items.findIndex(f => fileId(f) === id);
  if (first < 0) return walert("ไม่มีสำเนาไฟล์นี้ในเครื่อง");
  Object.assign(items, { gallery: true, start: first, title, key, orderName, ...(kind === "image" ? {} : { media }) });
  intoTab(() => openFile(items));
}
const openPlain = libOpen;
libOpen = x => !$("#lib").hidden && mediaType(x) ? openSet(x.fid, mediaType(x)) : openPlain(x);
/* ลิงก์ที่ตั้งให้เปิดนอกแอป หรือเว็บที่ห้ามแสดงในกรอบ ยังเปิดแบบเดิม */
function canShow(x) {
  const u = SiteLinks.parse(x.url); if (!u || !SiteLinks.recordable(x.url)) return false;
  try { if (JSON.parse(localStorage.getItem("xstage-web-external-v1") || "[]").includes(u.origin)) return false } catch (e) {}
  return APP || !!framed(x.url);
}
const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const linkEntry = link => ({ link, fid: "link:" + link.url, name: link.text, size: 0, lastModified: hash(link.url) });
window.linkItem = link => canShow(link) ? linkEntry(link) : null;
function openLinks(x) {
  const list = $$("#lgrid .card[data-link]").map(c => N.fav.find(y => y.url === c.dataset.link)).filter(y => y && canShow(y));
  if (list.length < 2 || !list.includes(x)) return false;
  const orderName = "web:" + folder;
  const items = setOrdered(list.map(linkEntry), orderName);
  const first = items.findIndex(f => f.link === x), key = list.map(y => y.url).sort().join("\n");
  inkFlush();
  if (reuseTab(key, fileId(items[first]))) return true;
  Object.assign(items, { gallery: true, start: first, title: folder || "ลิงก์เว็บ", key, orderName, media: links });
  intoTab(() => openFile(items));
  return true;
}
const linkCard0 = linkCard;
linkCard = x => {
  const box = linkCard0(x), cover = box.querySelector(".cover.link"), plain = cover.onclick;
  cover.onclick = e => { if (!openLinks(x)) plain.call(cover, e) };
  return box;
};
})();

/* ---------- แถบเครื่องมือหลัก: จัดเป็นหมวด หมวดละ 2 แถว ส่วนที่ล้นจอเท่านั้นไปอยู่ใน “…” ---------- */
(() => {
  const CATS = [["hist", "ประวัติ", ["#undo", "#redo"]], ["sel", "เลือก", ["move", "lasso"]], ["write", "เขียน", ["pen", "hi", "erase", "laser"]],
    ["shape", "รูปทรง", ["line", "rect", "oval", "text"]], ["add", "แทรก", ["tape", "stamp", "#addimg", "#paper"]], ["aid", "ตัวช่วย", ["#truler", "#treplay", "#tFinger", "#clear"]],
    ["class", "ห้องเรียน", ["tab:spin", "tab:score", "tab:time", "tab:fav", "tab:setup"]],
    ["screen", "หน้าจอ", ["#full", "#save", "#savepdf", "#newtab", "#tTop", "#rscreen", "#sound", "#fxtoggle", "#kbmode", "#ytmenu", "#mremote"]]];
  const css = document.createElement("style");
  css.textContent = `
nav#tools{flex-wrap:nowrap;align-items:stretch;justify-content:flex-start;gap:0;overflow:visible;padding:3px 4px 1px}
nav#tools[hidden]{display:none}
#tools .tcats{flex:1;min-width:0;display:flex;align-items:stretch;overflow:hidden}
#tools .tcat{flex:none;display:flex;flex-direction:column;align-items:center;padding:0 3px}
#tools .tcat[hidden]{display:none}
#tools .tcat+.tcat{border-left:1px solid #ffffff3d}
#tools .tgrid{display:grid;grid-template-columns:repeat(var(--n,1),40px);grid-auto-rows:38px;gap:2px}
#tools .tgrid>button{width:40px;min-width:0;height:38px;min-height:38px;margin:0;padding:0}
#tools button[hidden]{display:none}
#tools button[data-off],#more button[data-off]{display:none!important}
#tbdlg{width:min(440px,94vw);max-height:86dvh;padding:18px 16px;text-align:left;background:var(--card);color:var(--ink)}
#tbdlg[open]{display:flex;flex-direction:column;gap:10px}#tbdlg h3{margin:0 44px 0 0}
#tbdlg .tbbody{overflow:auto;overscroll-behavior:contain;min-height:0}
#tbdlg .tbrow{display:flex;align-items:center;gap:6px;border-bottom:1px solid var(--line);min-height:44px}
#tbdlg .tbrow>:first-child{flex:1;min-width:0;display:flex;align-items:center;gap:10px}#tbdlg .tbrow input{width:20px;height:20px;flex:none}#tbdlg .tbrow svg.i{flex:none;width:20px;height:20px}
#tbdlg .tbhead{background:var(--soft);padding-left:8px;border-radius:8px}
#tbdlg .tbmove{flex:none;margin:0;width:38px;min-width:38px;height:36px;min-height:36px;padding:0;justify-content:center}
#tbdlg .tbreset{margin:0;justify-content:center}
#tools .tcat>small{max-width:calc(var(--n,1)*42px - 2px);overflow:hidden;white-space:nowrap;font-size:10px;line-height:14px;color:#d3e7f4}
#tools>#mmore{flex:none;align-self:center;width:40px;min-width:40px;height:78px;background:#ffffff1f}
nav#tools.one>#mmore{height:38px}nav#tools.one .tnav{flex-direction:row;align-items:center;gap:4px}
#tools .tnav{flex:none;display:flex;flex-direction:column;justify-content:center;align-items:flex-end;gap:2px;padding-left:4px;border-left:1px solid #ffffff3d}
#tools .tnav>div,#tools .tnav>.tside{display:flex;align-items:center;gap:2px}
#tools .tnav button{min-width:36px;width:36px;height:38px;min-height:38px;padding:0}
#tools .tnav #pno{min-width:34px;text-align:center;padding:0}
:root #tools .tcat[data-cat=screen] button.on,:root #tools .tcat[data-cat=screen] button.on:hover:not(:disabled){background:#ffffff33;color:#fff;box-shadow:none}
body:has(#side[hidden]) :is(#tools,#more) button[data-tab].on{background:transparent;color:inherit;box-shadow:none}
body:has(#side[hidden]) #tools button[data-tab].on{color:#fff}
#tools button:disabled{opacity:.35}
/* มีปุ่มรายการหน้าในแถบแล้ว ปุ่ม » ที่ลอยอยู่ใช้เฉพาะตอนซ่อนแถบ */
body:has(#top:not([hidden]) #tools:not([hidden])) #tthumbs{display:none!important}
:root[data-hand="left"] nav#tools,:root[data-hand="left"] #tools .tcats{flex-direction:row-reverse}
#more .msec{grid-column:1/-1}#more .msec[hidden]{display:none}#more .msec h5{margin:6px 6px 2px;font-size:12px;font-weight:600;color:var(--muted,#667)}
#more .msec>div{display:grid;grid-template-columns:repeat(3,92px);gap:4px}
@media(max-width:600px){nav#tools{padding:2px 2px 0}#tools .tcat{padding:0 1px}#tools .tgrid{grid-template-columns:repeat(var(--n,1),36px);grid-auto-rows:36px;gap:1px}
#tools .tgrid>button{width:36px;height:36px;min-height:36px}#tools .tcat>small{max-width:calc(var(--n,1)*37px - 1px)}#tools>#mmore{width:32px;min-width:32px;height:72px}
#tools .tnav{padding-left:2px;gap:1px}#tools .tnav button{min-width:32px;width:32px;height:36px;min-height:36px}#tools .tnav #pno{min-width:28px;font-size:.75rem}}
@media(max-height:500px) and (min-width:700px){nav#tools.one>#mmore{height:32px}#tools .tgrid{grid-auto-rows:32px}#tools .tgrid>button{height:32px;min-height:32px}#tools .tcat>small{display:none}#tools .tnav button{height:32px;min-height:32px}#tools>#mmore{height:64px}}`;
  function build() {
    document.head.append(css);
    const bar = $("#tools"), more = $("#more"), mm = $("#mmore"), find = k => k[0] === "#" ? $(k) : k.startsWith("tab:") ? $(`[data-tab="${k.slice(4)}"]`, more) || more.querySelector(`[data-tab="${k.slice(4)}"]`) : bar.querySelector(`[data-tool="${k}"]`);
    const wrap = el("div", { className: "tcats" }), used = new Set(), cats = CATS.map(([id, label, keys]) => {
      const items = keys.map(find).filter(Boolean); items.forEach(n => used.add(n));
      const grid = el("div", { className: "tgrid" }), box = el("div", { className: "tcat" }, grid, el("small", { textContent: label }));
      box.dataset.cat = id; wrap.append(box); return { id, label, items, grid, box };
    });
    /* ปุ่มที่ส่วนอื่นของแอปเพิ่มเข้ามาและยังไม่มีหมวด ต้องไม่หายไป */
    const rest = [...bar.querySelectorAll("button"), ...more.querySelectorAll("button")].filter(b => !used.has(b) && !["mmore", "prev", "next", "tnew", "tshare"].includes(b.id));
    cats[cats.length - 1].items.push(...rest);
    /* ---- ปรับแถบเครื่องมือ: ซ่อน/แสดง เรียงลำดับปุ่มและหมวด คืนค่าเริ่มต้น (จำไว้ในเครื่อง) ---- */
    const custom = el("button", { id: "tcustom", type: "button", title: "ปรับแถบเครื่องมือ" });
    custom.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg><span>ปรับแถบเครื่องมือ</span>';
    custom.setAttribute("aria-label", "ปรับแถบเครื่องมือ"); cats[cats.length - 1].items.push(custom);
    const FIXED = ["move", "#tcustom"], keyOf = b => b.dataset.tool || (b.id ? "#" + b.id : "tab:" + b.dataset.tab);
    const defaults = cats.map(c => ({ c, items: [...c.items] }));
    const read = () => { try { const v = JSON.parse(localStorage.getItem("xstage-toolbar")) || {}; return { hide: v.hide || [], cat: v.cat || [], order: v.order || {} } } catch (e) { return { hide: [], cat: [], order: {} } } };
    let prefs = read();
    /* ของที่ยังไม่อยู่ในลำดับที่จำไว้ (ปุ่มใหม่ในรุ่นหลัง) ต่อท้ายตามลำดับเดิม */
    const ranked = (list, order, key) => [...list].sort((a, b) => (order.indexOf(key(a)) + 1 || 999) - (order.indexOf(key(b)) + 1 || 999));
    const apply = () => {
      cats.splice(0, cats.length, ...ranked(defaults, prefs.cat, d => d.c.id).map(d => d.c));
      for (const d of defaults) {
        d.c.items = ranked(d.items, prefs.order[d.c.id] || [], keyOf);
        for (const b of d.items) b.toggleAttribute("data-off", prefs.hide.includes(keyOf(b)) && !FIXED.includes(keyOf(b)));
      }
      wrap.append(...cats.map(c => c.box));
    };
    const keep = () => { try { localStorage.setItem("xstage-toolbar", JSON.stringify(prefs)) } catch (e) { } apply(); lay() };
    const dlg = el("dialog", { id: "tbdlg", className: "hasx" }), body = el("div", { className: "tbbody" });
    const swap = (list, i, d) => { const out = [...list];[out[i], out[i + d]] = [out[i + d], out[i]]; return out };
    const arrow = (glyph, label, off, run) => { const b = el("button", { type: "button", className: "tbmove", textContent: glyph, disabled: off, onclick: run }); b.setAttribute("aria-label", label); return b };
    const draw = () => {
      const top = body.scrollTop;
      body.replaceChildren(...cats.map((c, ci) => el("section", {},
        el("div", { className: "tbrow tbhead" }, el("b", { textContent: c.label }),
          arrow("▲", "เลื่อนหมวดขึ้น", !ci, () => { prefs.cat = swap(cats.map(x => x.id), ci, -1); keep(); draw() }),
          arrow("▼", "เลื่อนหมวดลง", ci === cats.length - 1, () => { prefs.cat = swap(cats.map(x => x.id), ci, 1); keep(); draw() })),
        ...c.items.map((b, i) => {
          if (b.hidden) return "";
          const key = keyOf(b), box = el("input", { type: "checkbox", checked: !b.hasAttribute("data-off"), disabled: FIXED.includes(key) });
          box.onchange = () => { prefs.hide = prefs.hide.filter(k => k !== key); if (!box.checked) prefs.hide.push(key); keep() };
          const icon = b.querySelector("svg")?.cloneNode(true) || "";
          const row = el("div", { className: "tbrow" }, el("label", {}, box, icon, el("span", { textContent: b.title || b.textContent.trim() })),
            arrow("▲", "เลื่อนขึ้น", !i, () => { prefs.order[c.id] = swap(c.items.map(keyOf), i, -1); keep(); draw() }),
            arrow("▼", "เลื่อนลง", i === c.items.length - 1, () => { prefs.order[c.id] = swap(c.items.map(keyOf), i, 1); keep(); draw() }));
          row.dataset.key = key; return row;
        }))));
      body.scrollTop = top;
    };
    const reset = el("button", { type: "button", className: "tbreset", textContent: "คืนค่าเริ่มต้น", onclick: () => { prefs = { hide: [], cat: [], order: {} }; keep(); draw() } });
    dlg.append(el("button", { type: "button", className: "dx", textContent: "✕", title: "ปิด", onclick: () => dlg.close() }), el("h3", { textContent: "ปรับแถบเครื่องมือ" }), body, reset);
    document.body.append(dlg);
    custom.onclick = () => { more.hidden = true; draw(); dlg.showModal() };
    const list = el("button", { type: "button", id: "tpane", title: "รายการหน้า", onclick: () => $("#tthumbs")?.click() });
    list.setAttribute("aria-label", "รายการหน้า");
    list.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v14H4zM9 5v14M11.5 9h6M11.5 12h6M11.5 15h4"/></svg>';
    const pages_ = el("div", { className: "tpages" }, list, $("#prev"), $("#pno"), $("#next")), nav = el("div", { className: "tnav" }, pages_, $("#tshare").parentNode);
    /* บนแถบแสดงเฉพาะไอคอน ชื่อปุ่มยังเห็นใน “…” */
    for (const c of cats) for (const b of c.items) {
      for (const t of [...b.childNodes]) if (t.nodeType === 3 && t.textContent.trim()) { const s = el("span"); t.replaceWith(s); s.append(t) }
      const short = { addimg: "รูปภาพ", truler: "ไม้บรรทัด", treplay: "บันทึกเสียง", tFinger: "ใช้นิ้วเขียน", clear: "ล้าง/ลบหน้า" }[b.id]; if (short && !b.querySelector("span")) b.append(el("span", { textContent: short }));
      const name = b.textContent.trim(); if (!b.title && name) b.title = name; if (!b.getAttribute("aria-label") && (b.title || name)) b.setAttribute("aria-label", b.title || name);
    }
    bar.replaceChildren(wrap, mm, nav); more.replaceChildren();
    const shown = n => getComputedStyle(n).display !== "none";
    const size = c => { const n = c.items.filter(x => x.parentNode === c.grid && shown(x)).length; c.box.hidden = !n; c.box.style.setProperty("--n", Math.max(1, bar.classList.contains("one") ? n : Math.ceil(n / 2))) };
    /* พอดีจอ: แถวเดียว / ล้นไม่เกิน SPILL ปุ่ม: แถวเดียวแล้วเก็บท้ายไว้ใน “…” / ล้นมาก: หมวดละ 2 แถว */
    const SPILL = 6;
    const over = () => wrap.scrollWidth > wrap.clientWidth + 1;
    const arrange = single => {
      bar.classList.toggle("one", single);
      for (const c of cats) c.grid.append(...c.items);
      more.replaceChildren(); mm.hidden = true; cats.forEach(size);
    };
    const spill = single => {
      for (let i = cats.length - 1; i >= 0 && over(); i--) {
        const c = cats[i]; let sec = null;
        while (over()) {
          const v = c.items.filter(x => x.parentNode === c.grid && shown(x)); if (!v.length) break;
          if (!sec) { sec = el("div", { className: "msec" }, el("h5", { textContent: c.label }), el("div")); more.prepend(sec) }
          sec.lastChild.prepend(...v.slice(single || v.length % 2 ? -1 : -2)); size(c);
        }
      }
    };
    function lay() {
      arrange(true);
      if (!wrap.clientWidth || !over()) return;
      mm.hidden = false;
      if (wrap.scrollWidth - wrap.clientWidth <= SPILL * 41) return spill(true);
      arrange(false);
      if (!over()) return;
      mm.hidden = false; spill(false);
    }
    let width = -1, mode = "";
    new ResizeObserver(() => { if (bar.clientWidth !== width) { width = bar.clientWidth; lay() } }).observe(bar);
    const state = () => ["xwrite", "indoc", "insheet", "clean"].filter(k => document.body.classList.contains(k)).join();
    new MutationObserver(() => { const now = state(); if (now !== mode) { mode = now; lay() } }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    const watch = new MutationObserver(lay);
    for (const c of cats) for (const n of c.items) watch.observe(n, { attributes: true, attributeFilter: ["hidden"] });
    apply(); lay();
  }
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", build) : build();
})();

/* ---------- ร้านค้า: ของเสริมที่รับแล้วใช้ได้ทันที ตอนนี้ฟรีทั้งหมด (ช่อง price เตรียมไว้ให้ระบบขายในอนาคต) ---------- */
(() => {
const CATS = [["all", "ทั้งหมด"], ["sticker", "สติกเกอร์"], ["paper", "กระดาษ"], ["template", "แม่แบบ"], ["mine", "ของฉัน"]];
const words = (color, list) => list.map(t => [t, color]);
const PACKS = [
  { id: "s-praise", cat: "sticker", icon: "🏅", name: "คำชมในห้องเรียน", note: "เก่งมาก ดีเยี่ยม ส่งแล้ว มีสีสัน", items: [["เก่งมาก 👍", "#1d4ed8"], ["ดีเยี่ยม 🌟", "#b45309"], ["ยอดเยี่ยม 🏆", "#be123c"], ["ตั้งใจดี ❤️", "#be185d"], ["สู้ๆ นะ ✌️", "#0f766e"], ["ลองอีกครั้ง 💪", "#7c3aed"], ["ส่งแล้ว ✅", "#15803d"], ["แก้ไข ✏️", "#c2410c"], ["อ่านคล่อง 📖", "#0369a1"], ["ลายมือสวย ✍️", "#6d28d9"]] },
  { id: "s-mark", cat: "sticker", icon: "✔️", name: "เครื่องหมายตรวจงาน", note: "ถูก ผิด วงกลม และคะแนนเต็ม", items: words("#dc2626", ["✔️", "❌", "⭕", "❓", "❗", "💯", "🔟", "👀", "📌", "🖍️", "➕", "➖", "✖️", "➗"]) },
  { id: "s-thai", cat: "sticker", icon: "๑", name: "เลขไทย", note: "๐ ถึง ๑๐ วางบนใบงานได้เลย", items: words("#1d4ed8", ["๐", "๑", "๒", "๓", "๔", "๕", "๖", "๗", "๘", "๙", "๑๐"]) },
  { id: "s-animal", cat: "sticker", icon: "🐰", name: "สัตว์น่ารัก", note: "สำหรับให้รางวัลและตกแต่ง", items: words("", ["🐶", "🐱", "🐰", "🐻", "🐼", "🐨", "🐯", "🦁", "🐸", "🐵", "🐔", "🐧", "🐘", "🦒", "🐢", "🐬", "🦋", "🐝"]) },
  { id: "s-party", cat: "sticker", icon: "🎉", name: "เทศกาลและวันสำคัญ", note: "วันเกิด ปีใหม่ ไหว้ครู", items: words("", ["🎉", "🎊", "🎂", "🎁", "🎈", "🎄", "🎆", "🙏", "🪷", "🕯️", "💐", "🇹🇭", "🧧", "🌕"]) },
  { id: "p-story", cat: "paper", icon: "🖼️", name: "วาดภาพเล่าเรื่อง", note: "ช่องวาดด้านบน เส้นเขียนด้านล่าง", pat: "story" },
  { id: "p-vocab", cat: "paper", icon: "🔤", name: "ตารางคำศัพท์", note: "ช่องเรียงกันพร้อมเส้นประนำ", pat: "vocab" },
  { id: "p-wide", cat: "paper", icon: "✍️", name: "คัดลายมือเส้นใหญ่", note: "เหมาะกับผู้เริ่มหัดคัด", pat: "thaiwide" },
  { id: "t-reading", cat: "template", icon: "📚", name: "บันทึกรักการอ่าน", note: "ชื่อหนังสือ เรื่องย่อ ข้อคิด และดาว" },
  { id: "t-kwl", cat: "template", icon: "💡", name: "ตาราง KWL", note: "รู้แล้ว อยากรู้ ได้เรียนรู้" },
  { id: "t-map", cat: "template", icon: "🕸️", name: "ผังความคิด", note: "หัวข้อกลาง แตกสี่กิ่ง" },
  { id: "t-words", cat: "template", icon: "🔎", name: "คำใหม่วันนี้", note: "ตารางคำ คำอ่าน และแต่งประโยค" },
].map(p => ({ price: 0, ...p }));
const colors = new Map(PACKS.filter(p => p.cat === "sticker").flatMap(p => p.items.filter(x => x[1])));
const put = (id, on) => {
  const s = storeState(); s[id] = { on: on ? 1 : 0, at: Date.now() };
  try { localStorage.setItem(STOREKEY, JSON.stringify(s)) } catch (e) { toast("พื้นที่เก็บข้อมูลของเครื่องเต็ม"); return false }
  userSet("store"); dispatchEvent(new Event("xstore")); return true;
};
/* เนื้อหาแม่แบบวางตามขนาดกระดานของเครื่องที่สร้าง */
function layout(id, W, H) {
  const out = [], u = Math.min(1.5, Math.max(1, W / 620)), ink = "#17213a", line = "#5b7fc0";
  const text = (t, x, y, size = 20, c = ink) => out.push({ t: "text", c, w: (Math.max(20, size) - 20) / 4, text: t, pts: [[x, y]] });
  const shape = (t, a, b, c = line, w = 2) => out.push({ t, c, w, pts: [a, b] });
  const m = Math.round(W * .06), R = W - m, f = Math.round(20 * u), top = Math.round(40 * u);
  if (id === "t-reading") {
    text("บันทึกรักการอ่าน", m, top, 28 * u, "#1d4ed8");
    let y = top + 46 * u;
    for (const label of ["ชื่อหนังสือ", "ผู้แต่ง", "วันที่อ่าน"]) { text(label, m, y, f); shape("line", [m + 130 * u, y + 4], [R, y + 4]); y += 42 * u }
    const rest = H - y - 70 * u, each = rest / 2;
    for (const label of ["เรื่องนี้เกี่ยวกับอะไร", "ข้อคิดที่ได้"]) { text(label, m, y + 12 * u, f); shape("rect", [m, y + 22 * u], [R, y + each - 22 * u]); y += each }
    text("ให้คะแนน  ☆ ☆ ☆ ☆ ☆", m, y + 30 * u, f, "#b45309");
  } else if (id === "t-kwl") {
    text("ตาราง KWL  เรื่อง ....................", m, top, 24 * u, "#1d4ed8");
    const y = top + 24 * u, col = (R - m) / 3, end = H - 30;
    ["รู้แล้ว (K)", "อยากรู้ (W)", "ได้รู้ (L)"].forEach((t, i) => { shape("rect", [m + col * i, y], [m + col * (i + 1), end]); text(t, m + col * i + 8, y + 30 * u, f) });
    shape("line", [m, y + 44 * u], [R, y + 44 * u]);
  } else if (id === "t-map") {
    const cx = W / 2, cy = H / 2, bw = Math.min(W * .36, 260), bh = bw * .55;
    text("ผังความคิด", m, top, 24 * u, "#1d4ed8");
    for (const [x, y] of [[m + bw / 2, H * .22], [R - bw / 2, H * .22], [m + bw / 2, H * .8], [R - bw / 2, H * .8]]) {
      shape("line", [cx, cy], [x, y + (y < cy ? bh / 2 : -bh / 2)]); shape("oval", [x - bw / 2, y - bh / 2], [x + bw / 2, y + bh / 2]);
    }
    shape("oval", [cx - bw / 2, cy - bh / 2], [cx + bw / 2, cy + bh / 2], "#c2410c", 3); out[out.length - 1].fill = "#ffffff"; text("หัวข้อ", cx - 28 * u, cy + 7, f, "#c2410c");
  } else {
    text("คำใหม่วันนี้", m, top, 26 * u, "#1d4ed8");
    const y = top + 22 * u, rows = 7, each = (H - y - 30) / rows, cols = [m, m + (R - m) * .26, m + (R - m) * .52, R];
    for (let i = 0; i <= rows; i++) shape("line", [m, y + each * i], [R, y + each * i]);
    for (const x of cols) shape("line", [x, y], [x, y + each * rows]);
    ["คำ", "อ่านว่า", "แต่งประโยค"].forEach((t, i) => text(t, cols[i] + 8, y + each / 2 + 7, f));
  }
  return out;
}
const blankPaper = pat => ({ pat, col: "#ffffff", size: 1 });
async function use(p) {
  if (p.cat === "sticker") return void walert("เปิดสมุดบันทึกหรือไฟล์ แล้วเลือกเครื่องมือ “สติกเกอร์” จะเห็นชุดนี้เป็นแท็บใหม่");
  view = "docs";
  const x = newEntry("note", autoName(window.T(p.name)), { paper: blankPaper(p.pat || "plain") });
  /* กระดาษเปล่าที่ยังไม่เขียนถือเป็นร่าง ปิดแล้วไม่ค้างในคลัง */
  if (p.cat === "paper") draftNew(x);
  await openEntry(x);
  if (p.cat === "template") setTimeout(() => {
    if (trail[ti]?.doc !== x.fid) return;
    commit([...page().s, ...layout(p.id, cv.clientWidth, cv.clientHeight)]); redraw();
  }, 300);
}
let cat = "all";
function preview(p) {
  const box = el("div", { className: "shop-pic " + p.cat });
  if (p.cat === "paper") tileBg(box, paperTile(p.pat, "#ffffff", p.pat === "story" ? .2 : .5, 2));
  else if (p.cat === "sticker") { box.setAttribute("data-noi18n", ""); box.append(...p.items.slice(0, p.items[0][0].includes(" ") ? 4 : 6).map(([t, c]) => el("span", { textContent: t, style: c ? "color:" + c : "" }))) }
  else box.append(el("span", { textContent: p.icon }));
  return box;
}
function draw(grid, q) {
  const tabs = el("div", { className: "shop-tabs", role: "tablist" }, ...CATS.map(([k, t]) => el("button", { type: "button", role: "tab", textContent: t, className: k === cat ? "on" : "", ariaSelected: String(k === cat), onclick: () => { cat = k; libRender() } })));
  const list = PACKS.filter(p => (cat === "all" || (cat === "mine" ? owned(p.id) : p.cat === cat)) && (!q || (p.name + " " + window.T(p.name)).toLowerCase().includes(q)));
  const cards = list.map(p => {
    const mine = owned(p.id), card = el("div", { className: "shop-card" }, preview(p), el("b", { textContent: p.name }), el("small", { textContent: p.note }));
    card.dataset.pack = p.id;
    card.append(mine
      ? el("div", { className: "shop-act" }, el("button", { type: "button", className: "primary", textContent: "ใช้เลย", onclick: () => use(p).catch(e => { console.warn(e); walert("เปิดไม่สำเร็จ") }) }),
        cat === "mine" ? el("button", { type: "button", textContent: "เอาออก", onclick: () => { if (put(p.id, false)) libRender() } }) : el("span", { className: "shop-got", textContent: "✓ รับแล้ว" }))
      : el("div", { className: "shop-act" }, el("button", { type: "button", className: "primary", textContent: "รับฟรี", onclick: () => { if (put(p.id, true)) { toast("รับแล้ว ใช้ได้ทันที"); libRender() } } }), el("span", { className: "shop-got", textContent: "ฟรี" })));
    return card;
  });
  const y = grid.scrollTop;
  grid.replaceChildren(tabs, ...(cards.length ? cards : [el("p", { className: "shop-none", textContent: cat === "mine" ? "ยังไม่มีของที่รับไว้ เลือกจากหมวดอื่นแล้วแตะ “รับฟรี”" : "ไม่พบรายการ" })]));
  grid.scrollTop = y;
}
document.head.append(el("style", { textContent: `
#lgrid.shop{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));grid-auto-rows:max-content;gap:14px;align-content:start;align-items:stretch}
#lgrid.shop>.shop-tabs,#lgrid.shop>.shop-none{grid-column:1/-1}
.shop-tabs{display:flex;flex-wrap:wrap;gap:5px}.shop-tabs button{flex:none;margin:0;min-height:38px;padding:0 11px;border-radius:999px}#lgrid .shop-tabs button.on{background:var(--cat,var(--brand));border-color:var(--cat,var(--brand));color:#fff}
.shop-card{display:flex;flex-direction:column;gap:6px;padding:10px;background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:14px;text-align:left;min-width:0}
.shop-card small{color:var(--mute);flex:1}
.shop-pic{height:104px;border-radius:10px;border:1px solid var(--line);overflow:hidden;display:flex;flex-wrap:wrap;align-content:center;justify-content:center;gap:4px 8px;padding:6px;background:#fff;color:#17213a}
.shop-pic.sticker span{line-height:1.25;font-size:.95rem;font-weight:700;white-space:nowrap}.shop-pic.template span{font-size:2.8rem}
.shop-act{display:flex;align-items:center;gap:8px}.shop-act button{margin:0;min-height:38px;flex:none}.shop-got{margin-left:auto;font-size:.8rem;font-weight:700;color:#15803d}
.shop-none{color:var(--mute);text-align:center;padding:30px 0}
#stamps .g.words{grid-template-columns:repeat(auto-fill,minmax(128px,1fr))}#stamps .g.words button{font-family:inherit;font-size:1rem;font-weight:700;color:var(--ink)}
` }));
window.XStore = {
  draw, color: t => colors.get(t), packs: PACKS,
  stickers: () => PACKS.filter(p => p.cat === "sticker" && owned(p.id)).map(p => [p.icon, p.name, p.items.map(x => x[0])]),
};
dispatchEvent(new Event("xstore"));
addEventListener("xstore", () => { if (!$("#lib").hidden && view === "store") libRender() });
})();
