/* ส่วนเสริมของแอป: บันทึกอัตโนมัติ, ＋ใหม่, แชร์, ไม้บรรทัด และตารางคำนวณในคลังเอกสาร */
(() => {
const css = document.createElement("style");
css.textContent = `
#tools .tside{display:flex;gap:2px;flex:none;position:sticky;z-index:2;background:var(--navy2,#232c55)}
#tools .tside.tl{left:-8px;margin-right:auto;padding-left:4px}#tools .tside.tr{right:-8px;margin-left:auto;padding-right:4px}
#tools button:disabled{opacity:.4}
/* แถบตัวเลือกเส้นลอยทับหน้ากระดาษ ไม่กันที่ว่างไว้ใต้แถบเครื่องมือ */
#opts{position:relative;z-index:9;height:0;min-height:0;padding:0;border:0;overflow:visible;background:transparent}
#ohold{position:absolute;left:0;right:0;top:4px;pointer-events:none;padding:0 6px}#ohold>*{pointer-events:auto;box-shadow:0 8px 24px #17213a33}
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
#xsheet button,#xsheet select,#xsheet input{font:inherit;color:inherit}
#xsheet button{border:1px solid transparent;background:transparent;box-shadow:none;border-radius:4px;min-height:0;padding:0;cursor:pointer;line-height:1.2}
#xsheet svg.i{width:18px;height:18px}
.xtabs{flex:none;display:flex;gap:2px;overflow-x:auto;background:#107c41;padding:3px 6px 0;scrollbar-width:none}
#xsheet .xtabs button{flex:none;color:#fff;padding:7px 12px;border-radius:5px 5px 0 0;font-size:13.5px}
#xsheet .xtabs button[aria-selected=true]{background:#f3f2f1;color:#107c41;font-weight:700}
.xribbon{flex:none;display:flex;overflow-x:auto;background:#f3f2f1;border-bottom:1px solid #d2d0ce;padding:3px 2px 1px;scrollbar-width:thin}
.xg{flex:none;display:flex;flex-direction:column;justify-content:space-between;align-items:center;padding:0 3px;border-right:1px solid #d2d0ce}
.xg>span{font-size:10.5px;color:#605e5c;white-space:nowrap}
.xr{display:flex;align-items:center;gap:2px;min-height:68px}
.xcol{display:flex;flex-direction:column;justify-content:center;gap:1px}
.xtwo{display:flex;flex-direction:column;gap:3px}.xtwo>div{display:flex;align-items:center;gap:1px}
#xsheet .xribbon button{min-width:28px;min-height:28px;display:inline-flex;align-items:center;justify-content:center;white-space:nowrap}
#xsheet .xribbon button:hover{background:#e1dfdd}#xsheet .xribbon button.on{background:#c7e0d1;border-color:#107c41}
#xsheet .xribbon button.big{flex-direction:column;gap:3px;min-width:52px;min-height:64px;padding:2px 5px;font-size:11.5px}
#xsheet .xribbon button.big>svg{width:26px;height:26px}
#xsheet .xribbon button.big>span{max-width:84px;white-space:normal;text-align:center}
#xsheet .xribbon button.small{justify-content:flex-start;gap:5px;min-height:22px;padding:0 5px;font-size:12px}#xsheet .xribbon button.small>svg{width:15px;height:15px}
#xsheet .xribbon button.arr{min-width:16px;font-size:9px;padding:0}
#xsheet .xribbon button.color{flex-direction:column;gap:1px}button.color em{display:block;width:18px;height:4px}
#xsheet .xribbon select{height:28px;min-height:0;border:1px solid #8a8886;border-radius:3px;background:#fff;padding:0 2px;width:64px;margin:0}
#xsheet .xribbon select.wide{width:100px}
@media(max-width:1250px){#xsheet .xribbon button.small{font-size:11px;gap:3px;padding:0 3px}#xsheet .xribbon button{min-width:26px}#xsheet .xribbon select{width:54px}}
.xfbar{flex:none;display:flex;gap:4px;align-items:center;padding:3px 6px;border-bottom:1px solid #d2d0ce;background:#fff}
#xsheet .xfbar input{height:30px;min-height:0;box-sizing:border-box;border:1px solid #c8c6c4;border-radius:3px;background:#fff;padding:0 6px;margin:0;font-size:16px}
#xsheet .xname{width:92px;flex:none}#xsheet .xfxin{flex:1;min-width:0}
#xsheet .xfbar button{width:28px;height:28px;flex:none}#xsheet .xfbar .xno,#xsheet .xfbar .xok{display:none}#xsheet.editing .xfbar .xno,#xsheet.editing .xfbar .xok{display:block}
.xfx{font-style:italic}.xsuggest{position:absolute;z-index:8;top:110px;left:140px;display:flex;flex-direction:column;background:#fff;border:1px solid #c8c6c4;border-radius:5px;box-shadow:0 8px 24px #0003;padding:3px}
#xsheet .xsuggest button{text-align:left;padding:6px 14px}#xsheet .xsuggest button:hover{background:#e1dfdd}
#xsheet.nofbar .xfbar{display:none}
.xwork{flex:1;min-height:0;position:relative;overflow:hidden;--hw:46px;--hh:24px}
#xsheet.noheads .xwork{--hw:0px;--hh:0px}#xsheet.noheads .xcols,#xsheet.noheads .xrows,#xsheet.noheads .xcorner{display:none}
#xsheet .xcorner{position:absolute;left:0;top:0;width:var(--hw);height:var(--hh);border-radius:0;background:linear-gradient(135deg,#f3f2f1 62%,#a19f9d 62%);border:0;border-right:1px solid #c8c6c4;border-bottom:1px solid #c8c6c4;z-index:4}
.xcols,.xrows{position:absolute;overflow:hidden;background:#f3f2f1;z-index:3;user-select:none;-webkit-user-select:none;touch-action:none}
.xcols{left:var(--hw);right:0;top:0;height:var(--hh);border-bottom:1px solid #c8c6c4}.xrows{top:var(--hh);bottom:0;left:0;width:var(--hw);border-right:1px solid #c8c6c4}
.xh{position:absolute;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-size:12px;color:#444;background:#f3f2f1;border-right:1px solid #c8c6c4;border-bottom:1px solid #c8c6c4}
.xcols .xh{top:0;height:100%}.xrows .xh{left:0;width:100%}.xh.on{background:#d2e7da;color:#0b5c30;font-weight:700}
.xrz{position:absolute}.xrz.c{right:-5px;top:0;width:11px;height:100%;cursor:col-resize;z-index:2}.xrz.r{bottom:-5px;left:0;height:11px;width:100%;cursor:row-resize;z-index:2}
.xgrid{position:absolute;left:var(--hw);top:var(--hh);right:0;bottom:0;overflow:auto;-webkit-overflow-scrolling:touch;background:#fff;touch-action:pan-x pan-y}
.xcanvas{position:relative;overflow:hidden;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.xl{position:absolute;background:#e1dfdd;pointer-events:none}.xl.h{height:1px}.xl.v{width:1px}
.xc{position:absolute;box-sizing:border-box;display:flex;padding:0 4px;overflow:hidden;line-height:1.3;cursor:cell}
.xc>span{white-space:pre;position:relative;pointer-events:none;max-height:100%}.xc>span.wrap{white-space:pre-wrap;word-break:break-word;width:100%}
.xbar{position:absolute;left:1px;top:2px;bottom:2px;background:#5b9bd580}
.xc.note::after{content:"";position:absolute;right:0;top:0;border:4px solid transparent;border-top-color:#c00;border-right-color:#c00}
#xsheet .xfbtn{position:absolute;right:1px;bottom:1px;width:20px;height:20px;background:#f3f2f1;border:1px solid #a19f9d;font-size:10px;z-index:4}
.xsel,.xact,.xhandle{position:absolute;pointer-events:none;box-sizing:border-box}
.xsel{border:2px solid #107c41;z-index:2}.xsel.many{background:#107c4118}.xact{border:1px solid #107c41;background:transparent;z-index:2}
.copied .xsel{border-style:dashed}
.xhandle{width:9px;height:9px;background:#107c41;border:1px solid #fff;z-index:3;pointer-events:auto;touch-action:none;cursor:crosshair}
.xhandle::after{content:"";position:absolute;inset:-14px}
#xsheet .xedit{position:absolute;box-sizing:border-box;z-index:6;border:2px solid #107c41;border-radius:0;padding:0 4px;margin:0;background:#fff;font-size:16px;min-height:0;user-select:text;-webkit-user-select:text}
.xfrozen{position:absolute;left:var(--hw);top:var(--hh);width:0;height:0;z-index:2}
.xfz{position:absolute;left:0;top:0;overflow:hidden;background:#fff;touch-action:none;user-select:none;-webkit-user-select:none}
.xfz.row{border-bottom:2px solid #a19f9d}.xfz.col{border-right:2px solid #a19f9d}.xfz.both{border:solid #a19f9d;border-width:0 2px 2px 0;z-index:2}
.xfin{position:relative}
.xobj{position:absolute;z-index:4;background:#fff;border:1px solid #c8c6c4;box-shadow:0 2px 8px #0002;touch-action:none;cursor:move}
.xobj.on{border:2px solid #107c41}.xobj img,.xobj svg{width:100%;height:100%;display:block;pointer-events:none}
.xgrip{position:absolute;right:-9px;bottom:-9px;width:18px;height:18px;border-radius:50%;background:#107c41;border:2px solid #fff;cursor:nwse-resize}
.xbottom{flex:none;display:flex;background:#f3f2f1;border-top:1px solid #c8c6c4}
.xsheets{display:flex;overflow-x:auto;padding:0 6px;gap:2px;scrollbar-width:none}
#xsheet .xsheets button{flex:none;padding:6px 14px;border-radius:0;border-bottom:3px solid transparent;min-width:64px}
#xsheet .xsheets button.on{background:#fff;color:#107c41;font-weight:700;border-bottom-color:#107c41}#xsheet .xsheets button.add{min-width:36px;font-size:17px}
.xstatus{flex:none;display:flex;align-items:center;gap:4px;background:#f3f2f1;border-top:1px solid #d2d0ce;padding:1px 8px calc(1px + env(safe-area-inset-bottom,0px));font-size:12px}
.xstat{flex:1;white-space:pre;overflow:hidden}#xsheet .xstatus button{min-width:32px;min-height:26px}
.xfind{position:absolute;right:8px;top:60px;z-index:10;width:min(330px,calc(100% - 16px));box-sizing:border-box;display:flex;flex-direction:column;gap:7px;padding:10px;background:#fff;border:1px solid #c8c6c4;border-radius:8px;box-shadow:0 10px 30px #17213a45}
.xfind .h{display:flex;justify-content:space-between;align-items:center}#xsheet .xfind input{font-size:16px;padding:4px 8px;border:1px solid #8a8886;border-radius:4px;background:#fff;min-height:36px;margin:0}
.xfind .b{display:flex;gap:5px}#xsheet .xfind .b button{flex:1;min-height:36px;border-color:#c8c6c4}#xsheet .xfind .h button{width:32px;height:32px}
.xflist{max-height:220px;overflow:auto;border:1px solid #d2d0ce;border-radius:4px;padding:4px 8px}.xflist label{display:flex;gap:8px;align-items:center;padding:3px 0}
#wdrop .xfbar{border:0;padding:4px 0;justify-content:flex-end}#wdrop .xfbar button{width:auto;height:auto;padding:4px 10px;border:1px solid #c8c6c4}
.xprint{border-collapse:collapse;table-layout:fixed;font-size:14px}.xprint td,.xprint th{overflow:hidden;padding:0 4px}.xprint.lines td{border:1px solid #bbb}.xprint th{border:1px solid #999;background:#eee;font-weight:400}
#printbox table.xprint td{border:0;padding:0 4px}#printbox table.xprint.lines td{border:1px solid #bbb}
.cover.xcov{display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;background:#fff;color:#222;overflow:hidden;padding:0}
.xcov table{border-collapse:collapse;font-size:9px;width:100%;table-layout:fixed}.xcov td{border:1px solid #d6d6d6;height:14px;overflow:hidden;white-space:nowrap;padding:0 2px}.xcov tr:first-child td{background:#e2efda;font-weight:700}.xcov .wtag{background:#107c41;color:#fff}
@media(max-width:600px){#xsheet .xname{width:66px}.xr{min-height:64px}.xstatus .xstat{font-size:11px}}
@media print{#xsheet{display:none!important}}
`;
document.head.append(css);

/* ---------- บันทึกอัตโนมัติ: สมุดที่ยังไม่อยู่ในคลัง เก็บเข้าคลังทันทีที่เริ่มเขียน ---------- */
const inkSoon0 = inkSoon;
inkSoon = function () {
  if (!curFile && $("#viewer").hidden) { const e = boardEntry(); if (e && !e.doc && (pages.length > 1 || pages.some(p => p.s.length))) saveBoard(null, true) }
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
  return makePdf(pages.filter((p, i) => p.s.length || !i).map(pg => { const o = el("canvas", { width: Math.round(W * k), height: Math.round(H * k) }), c = o.getContext("2d"), ink = el("canvas", { width: o.width, height: o.height }), d = ink.getContext("2d");
    c.fillStyle = "#fff"; c.fillRect(0, 0, o.width, o.height); c.fillStyle = c.createPattern(paperTile(P.pat, P.col, P.size, k).canvas, "repeat"); c.fillRect(0, 0, o.width, o.height);
    d.scale(k, k); pg.s.forEach(s => paint(s, d)); c.drawImage(ink, 0, 0); return jpegPage(o, .9) }));
}
function shareItems() {
  const both = (label, name, type, make, hint) => [
    ...(canSend(name, type) ? [{ t: "แชร์" + label, s: hint, go: async () => sendFile(name, await make()) }] : []),
    { t: "บันทึก" + label + "ลงเครื่อง", go: async () => sendFile(name, await make(), true) }];
  const e = boardEntry(), x = e && e.doc && (N.lib || []).find(y => y.fid === e.doc), title = safeName(x ? x.name : "สมุดบันทึก");
  const png = async () => dataBlob((await pageCanvas()).toDataURL("image/png"));
  if (x && (x.kind === "text" || x.kind === "sheet") && !curFile && $("#web").hidden) {
    const file = x.kind === "text"
      ? both("เอกสาร Word (.docx)", title + ".docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", async () => { await lib("jszip"); return exportDocx() })
      : both("ตาราง Excel (.xlsx)", title + ".xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", makeXlsx);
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
$("#tshare").onclick = () => wmenuAt("share", shareItems(), $("#tshare"));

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
  return docPut(j.id, j.v).then(() => { try { localStorage.removeItem(SDRAFT) } catch (e) {} changed() }).catch(e => console.warn(e));
}
function record(data, text) {
  const x = (N.lib || []).find(y => y.fid === shown); if (!x) return;
  x.text = text; x.t = x.rev = Date.now(); navKeep();
  if (job && job.id !== x.fid) flush();
  job = { id: x.fid, v: { s: [], sheet: data, text, rev: x.rev } }; clearTimeout(timer); timer = setTimeout(flush, 500);
}
const leaveDraft = () => { if (XSheet.isOpen) XSheet.flush(); if (job) { try { localStorage.setItem(SDRAFT, JSON.stringify(job)) } catch (e) {} flush() } };
addEventListener("visibilitychange", () => { if (document.hidden) leaveDraft() }); addEventListener("pagehide", leaveDraft);
async function load(x) {
  const n = ++loads; host.classList.add("wait"); await flush();
  const rec = await docGet(x.fid).catch(() => null); if (n !== loads) return;
  let v = rec && rec.pages && rec.pages[0], draft = null; try { draft = JSON.parse(localStorage.getItem(SDRAFT)) } catch (e) {}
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
window.newSheet = () => openEntry(newEntry("sheet", autoName("ตารางคำนวณ"), { text: "" }));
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
  changed: record, active: () => $("#lib").hidden && wdrop.hidden,
  alert: walert, confirm: wconfirm, toast, dialog: wform,
  menu: (key, items, anchor) => wmenuAt(key, items, anchor), closeMenu: () => wdropClose(), swatches: (list, go) => wswatches(list, go),
  newFile: () => newSheet(),
  openFile: () => picker(".xlsx,.csv", f => addSheetFile(f).catch(failed("เปิดไฟล์"))),
  saveNow: () => { XSheet.flush(); flush().then(() => toast("บันทึกแล้ว (บันทึกอัตโนมัติ)")) },
  copyFile: async () => { XSheet.flush(); await flush(); const x = current_(), y = newEntry("sheet", autoName(x.name + " สำเนา"), { text: x.text, rev: Date.now() }); await docPut(y.fid, { s: [], sheet: XSheet.data(), text: y.text, rev: y.rev }); openEntry(y) },
  exportXlsx: () => makeXlsx().then(b => sendFile(fileName(".xlsx"), b)).catch(failed("ส่งออก")),
  exportCsv: () => sendFile(fileName(".csv"), csvBlob()),
  google,
  pickImage: go => picker("image/*", go),
  about: () => walert("ตารางคำนวณ · X-Stage Notes"),
});
if (!$("#lib").hidden) libRender();

/* ---------- รูปภาพ: จัดการ ดู ปรับแสง แก้ไข ---------- */
document.head.append(el("style", { textContent: `
#xphoto{position:fixed;inset:0;z-index:49;display:flex;flex-direction:column;background:#1b1e26;color:#e8eaf0;font-size:14px;-webkit-user-select:none;user-select:none;padding-top:env(safe-area-inset-top)}
#xphoto[hidden],#xphoto [hidden]{display:none!important}
body.inphoto #wdrop{z-index:60}body.inphoto #ptoast{display:none}
#xphoto button{font:inherit;color:inherit;background:transparent;border:0;border-radius:8px;min-height:34px;min-width:34px;padding:0 8px;display:inline-flex;align-items:center;justify-content:center;gap:5px;cursor:pointer;touch-action:manipulation}
#xphoto button:hover{background:#ffffff14}#xphoto button.on{background:#2f6fed;color:#fff}#xphoto button.primary{background:#2f6fed;color:#fff;font-weight:700}
#xphoto .pi{display:inline-flex}#xphoto .pi svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#xphoto input,#xphoto select,#xphoto textarea{font:inherit;color:inherit;background:#12141a;border:1px solid #3a3f4d;border-radius:7px;padding:4px 8px;-webkit-user-select:text;user-select:text}
#xphoto input[type=range]{padding:0;border:0;background:transparent;accent-color:#4ea1ff;min-width:0}
.phead{display:flex;align-items:center;gap:10px;padding:5px 8px;background:#12141a;flex:none}.ptitle{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ptabs{display:flex;gap:2px;flex:none}.ptabs button{padding:0 14px!important}.ptabs button[aria-selected=true]{background:#2f6fed;color:#fff;font-weight:700}
.pbody{flex:1;display:flex;min-height:0;position:relative}
.pleft,.pright{width:220px;flex:none;overflow-y:auto;background:#232733;padding:8px;display:flex;flex-direction:column;gap:3px;-webkit-overflow-scrolling:touch}
.pright{width:290px}.pleft>*,.pright>*{flex:none}
.pleft h3,.pright h3{margin:8px 2px 2px;font-size:12px;color:#9aa3b8}
.pleft button{justify-content:flex-start!important;text-align:left;width:100%}.pleft button span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pleft button small{color:#9aa3b8}.pleft button i{width:12px;height:12px;border-radius:50%;flex:none}
.pmain,.pcol{flex:1;min-width:0;display:flex;flex-direction:column;min-height:0}
.pbar{display:flex;align-items:center;gap:2px;padding:4px 6px;background:#2a2f3d;flex:none;overflow-x:auto;scrollbar-width:none;white-space:nowrap}.pbar::-webkit-scrollbar{display:none}.pbar>*{flex:none}
.pbar input[type=search]{width:190px;margin-left:6px}.psize{display:flex;align-items:center;gap:4px;padding:0 6px}.psize input{width:90px}
.pleft button .pi{flex:none}@media(min-width:601px){.pbar{flex-wrap:wrap}}
.pgrid{flex:1;overflow:auto;padding:12px;display:grid;grid-template-columns:repeat(auto-fill,minmax(var(--ts,150px),1fr));grid-auto-rows:max-content;gap:10px;align-content:start;-webkit-overflow-scrolling:touch}
.pgrid h4{grid-column:1/-1;margin:6px 2px 0;font-size:14px;color:#cfd5e6;border-bottom:1px solid #3a3f4d;padding-bottom:4px}
#xphoto .pcard{flex-direction:column;align-items:stretch;gap:3px;padding:6px;background:#262b37;border:2px solid transparent;border-radius:10px;min-width:0}
#xphoto .pcard.cur{border-color:#4ea1ff}#xphoto .pcard.picked{background:#2f4a7d}.pcard.rejected{opacity:.45}
.pth{position:relative;display:block;aspect-ratio:1;background:#12141a;border-radius:6px;overflow:hidden}.pth img{width:100%;height:100%;object-fit:contain;display:block}
.pth em,.pth i{position:absolute;font-style:normal}.pbadge{left:4px;bottom:4px;font-size:10px;background:#2f6fed;border-radius:4px;padding:1px 5px}.pflag{right:5px;top:3px;text-shadow:0 0 3px #000}.pdot{left:6px;top:6px;width:11px;height:11px;border-radius:50%;box-shadow:0 0 0 1.5px #fff}.ptick{right:4px;bottom:4px;width:22px;height:22px;border-radius:50%;background:#2f6fed;display:flex;align-items:center;justify-content:center}
.pname{font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pstars{font-size:12px;color:#f5c518;min-height:16px;line-height:16px}
.pempty{grid-column:1/-1;text-align:center;color:#9aa3b8;margin-top:40px}
.pstatus{flex:none;padding:4px 10px calc(4px + env(safe-area-inset-bottom));font-size:12px;color:#9aa3b8;background:#12141a}
.pprev{width:100%;max-height:200px;object-fit:contain;background:#12141a;border-radius:8px}
.prate{display:inline-flex;flex:none}#xphoto .prate button{color:#f5c518;font-size:19px;min-width:30px;padding:0 2px}
.plabels{display:flex;flex-wrap:wrap;gap:6px;align-items:center}#xphoto .plabels button:not(.pf){min-width:24px;min-height:24px;width:24px;border-radius:50%}#xphoto .plabels button.on:not(.pf){box-shadow:0 0 0 3px #fff}#xphoto .pf{border:1px solid #3a3f4d}
.pacts{display:flex;flex-wrap:wrap;gap:4px}.pacts button{border:1px solid #3a3f4d!important}
.pright textarea{resize:vertical}
.pdl{display:grid;grid-template-columns:auto 1fr;gap:3px 8px;margin:0 0 8px;font-size:12px;-webkit-user-select:text;user-select:text}.pdl dt{color:#9aa3b8}.pdl dd{margin:0;overflow-wrap:anywhere}
.phist{width:100%;height:90px;background:#12141a;border-radius:8px;flex:none}
.pstage{flex:1;position:relative;overflow:hidden;background:#14161c;touch-action:none;min-height:0}
.pholder{position:absolute;left:0;top:0;transform-origin:0 0}.pholder>img,.pholder>canvas{display:block;width:100%;height:100%}
#xphoto .pnav{position:absolute;top:50%;margin-top:-30px;height:60px;width:42px;font-size:30px;background:#0006;z-index:3}.pnav.prev{left:6px}.pnav.next{right:6px}
.pinfo{position:absolute;right:10px;top:10px;width:260px;max-height:calc(100% - 20px);overflow:auto;background:#1b1e26ee;border-radius:10px;padding:10px;z-index:4;touch-action:pan-y}
.perr{position:absolute;inset:40% 10px auto;text-align:center}
.pfilm{flex:none;display:flex;gap:4px;overflow-x:auto;padding:5px 6px calc(5px + env(safe-area-inset-bottom));background:#12141a;-webkit-overflow-scrolling:touch}
#xphoto .pfilm button{flex:none;width:62px;height:62px;padding:0;border:2px solid transparent;border-radius:6px;overflow:hidden}#xphoto .pfilm button.cur{border-color:#4ea1ff}.pfilm img{width:100%;height:100%;object-fit:cover}
#xphoto .pzv{min-width:54px;font-size:12px}
.pdev details{border-top:1px solid #3a3f4d;padding:4px 0}.pdev summary{cursor:pointer;font-weight:700;padding:5px 0}
.psl{display:grid;grid-template-columns:1fr auto;align-items:center;font-size:12px;margin:3px 0}.psl input{grid-column:1/-1;width:100%;height:28px}.psl output{color:#9aa3b8}
.pchk{display:flex;gap:8px;align-items:center;padding:5px 0}
.prow{display:flex;flex-wrap:wrap;gap:3px;align-items:center}.prow button{border:1px solid #3a3f4d!important}.ratios button{font-size:12px;min-height:28px!important}
.pcurve{width:100%;aspect-ratio:1;border-radius:8px;touch-action:none;display:block;margin-bottom:4px}
.pcrop{position:absolute;box-sizing:border-box;border:calc(var(--u,1px)*2) solid #fff;box-shadow:0 0 0 9999px #0009;cursor:move;background:linear-gradient(#fff6,#fff6) 33.33% 0/var(--u,1px) 100% no-repeat,linear-gradient(#fff6,#fff6) 66.66% 0/var(--u,1px) 100% no-repeat,linear-gradient(#fff6,#fff6) 0 33.33%/100% var(--u,1px) no-repeat,linear-gradient(#fff6,#fff6) 0 66.66%/100% var(--u,1px) no-repeat}
.pcrop i{position:absolute;width:calc(var(--u,1px)*18);height:calc(var(--u,1px)*18);background:#fff;border-radius:50%;transform:translate(-50%,-50%)}
.pcrop .nw{left:0;top:0}.pcrop .ne{left:100%;top:0}.pcrop .sw{left:0;top:100%}.pcrop .se{left:100%;top:100%}.pcrop .n{left:50%;top:0}.pcrop .s{left:50%;top:100%}.pcrop .w{left:0;top:50%}.pcrop .e{left:100%;top:50%}
.psel{position:absolute;box-sizing:border-box;border:calc(var(--u,1px)*2) dashed #fff;box-shadow:0 0 0 var(--u,1px) #000;pointer-events:none}
.prail{flex:none;width:44px;overflow-y:auto;background:#232733;display:flex;flex-direction:column;align-items:center;gap:2px;padding:4px 0;scrollbar-width:none}.prail button{flex:none}
.popts{flex:none;display:flex;align-items:center;gap:12px;overflow-x:auto;padding:4px 10px;background:#232733;white-space:nowrap;min-height:40px;font-size:12px}.popts>*{flex:none}.popts label{display:flex;align-items:center;gap:5px}.popts input[type=color]{width:34px;height:28px;padding:1px}#xphoto .popts .psw{min-width:22px;min-height:22px;width:22px;border-radius:50%;border:1px solid #888}
.pedit label{display:flex;gap:8px;align-items:center}.pedit label span{width:62px;flex:none;font-size:12px}.pedit label input,.pedit label select{flex:1;min-width:0}
.players{list-style:none;margin:6px 0;padding:0;display:flex;flex-direction:column;gap:3px}.players li{display:flex;gap:3px;background:#2a2f3d;border-radius:8px}.players li.on{background:#2f4a7d}#xphoto .players .lname{flex:1;justify-content:flex-start;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.pover{position:absolute;inset:0;z-index:20;background:#0c0d11;display:flex;flex-direction:column}
.pobar{display:flex;gap:6px;align-items:center;justify-content:center;padding:8px calc(8px + env(safe-area-inset-right)) calc(8px + env(safe-area-inset-bottom));flex:none;flex-wrap:wrap}
.pcompare{flex:1;display:flex;gap:4px;min-height:0;touch-action:none;cursor:grab}.pcompare figure{flex:1;margin:0;display:flex;flex-direction:column;min-width:0}.pcompare figure>div{flex:1;overflow:hidden;min-height:0}.pcompare img{width:100%;height:100%;object-fit:contain;transform-origin:center}.pcompare figcaption{display:flex;flex-direction:column;align-items:center;font-size:12px;padding:4px}
.pshow img{flex:1;min-height:0;width:100%;object-fit:contain;opacity:0}.pshow img.in{opacity:1;transition:opacity .5s}.pshow p{margin:6px;text-align:center}
.ptoast{position:absolute;left:50%;bottom:90px;transform:translateX(-50%);z-index:25;background:#000d;color:#fff;padding:9px 18px;border-radius:999px;white-space:nowrap;pointer-events:none}
#xphoto .only-narrow{display:none}
@media(max-width:900px){
#xphoto .only-narrow{display:inline-flex}
.pleft,.pright{position:absolute;top:0;bottom:0;z-index:10;width:min(290px,84vw);box-shadow:0 0 30px #000a;display:none}.pleft{left:0}.pright{right:0}
#xphoto.showleft .pleft{display:flex}
#xphoto.showright[data-mode=manage] .pright,#xphoto.showright[data-mode=edit] .pright{display:flex}
#xphoto[data-mode=develop].showright .pbody{flex-direction:column}
#xphoto[data-mode=develop].showright .pdev{display:flex;position:static;width:auto;height:42%;box-shadow:none}
#xphoto[data-mode=develop] .pfilm{display:none}
.pinfo{width:min(240px,70vw)}
}
@media(max-width:600px){.phead{flex-wrap:wrap;gap:4px}.ptabs{order:3;width:100%}.ptabs button{flex:1}#xphoto .pback span:last-child{display:none}.pbar button span:not(.pi){display:none}.pbar input[type=search]{width:130px}#xphoto .pnav{display:none}}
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
  folders: () => folderNames().filter(f => !(N.fmeta?.[f]?.web)),
  file: photoFile, add: photoAdd, keep: navKeep,
  remove: async ids => { await removeDocs(ids); if (!$("#lib").hidden) libRender() },
  starred, star: (items, on) => setStar("", items, on),
  move: (ids, done) => wform("ย้ายไปโฟลเดอร์", [["g", "โฟลเดอร์", "", [["", "(ไม่อยู่ในโฟลเดอร์)"], ...folderNames().map(f => [f, f])]], ["n", "หรือสร้างใหม่", ""]], [["ยกเลิก", null], ["ย้าย", v => { const g = (v.n || v.g).slice(0, 40); if (g && !folderNames().includes(g)) (N.folders || (N.folders = [])).push(g); for (const x of photoList()) if (ids.includes(x.fid)) { touchFolder(x.g); if (g) x.g = g; else delete x.g; x.t = Date.now() } touchFolder(g); navKeep(); done() }, true]]),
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
const imgbar = el("div", { id: "imgbar", hidden: true, role: "toolbar" }); imgbar.setAttribute("aria-label", "เครื่องมือรูปภาพ");
$("#stage").before(imgbar);
const barButton = (text, label, go) => { const b = el("button", { type: "button", textContent: text, title: label }); b.setAttribute("aria-label", label); b.onclick = go; return b };
const manage = mode => { const x = openImage(); if (x) XPhoto.open(x.fid, mode) };
const beside = by => { const x = openImage(); if (!x) return; const list = libSort(photoList()), i = list.findIndex(y => y.fid === x.fid), y = list[(i + by + list.length) % list.length]; if (y && y !== x) libOpen(y); else toast("ในคลังมีรูปนี้รูปเดียว") };
imgbar.append(
  barButton("‹", "รูปก่อนหน้า (ในคลัง)", () => beside(-1)), barButton("›", "รูปถัดไป (ในคลัง)", () => beside(1)),
  barButton("จัดการ", "จัดการรูปภาพ: ดาว ป้ายสี คำค้น หลายรูป", () => manage("manage")), barButton("ดูรูป", "ดูรูปเต็มจอ", () => manage("view")),
  barButton("ปรับแสง", "ปรับแสงและสี", () => manage("develop")), barButton("แก้ไข", "แก้ไขรูป เลเยอร์ ข้อความ", () => manage("edit")));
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
let ownKey = "";
function ownTools() {
  const b = document.body.classList;
  const key = b.contains("indoc") ? "doc:" + (textDoc()?.fid || "") : b.contains("insheet") ? "sheet:" + shown : !imgbar.hidden ? "img:" + openImage()?.fid : "";
  if (key === ownKey) return;
  ownKey = key;
  if (key) { if (toolsWas === null) toolsWas = !$("#tools").hidden; toolsShow(false); setTool("move") }
  else if (toolsWas !== null) { toolsShow(toolsWas); toolsWas = null }
  fit();
}
function imgbarUI() { imgbar.hidden = !openImage(); ownTools() }
new MutationObserver(imgbarUI).observe(viewer, { childList: true, attributes: true, attributeFilter: ["hidden"] });
new MutationObserver(ownTools).observe(document.body, { attributes: true, attributeFilter: ["class"] });
const typer1 = typer;
typer = function () { typer1(); ownTools() };
document.head.append(el("style", { textContent: `
#imgbar[hidden]{display:none}
#imgbar{display:flex;gap:4px;padding:4px 8px;background:var(--card);border-bottom:1px solid var(--line);overflow-x:auto;flex:none}
#imgbar button{flex:none;min-height:34px;padding:4px 12px}
@media(max-width:600px){#imgbar button{padding:4px 9px}}` }));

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
$("#mmore").addEventListener("click", () => { $("#newtab").hidden = !current }, true);
})();
