/* ตารางคำนวณแบบ Excel: หน้าจอ แก้ไข จัดรูปแบบ กราฟ และ .xlsx */
(() => {
const X = XCalc, A = X.addr, CN = X.colName;
const E = (t, p = {}, ...c) => { const e = Object.assign(document.createElement(t), p); e.append(...c); return e };
const clone = v => JSON.parse(JSON.stringify(v));
const DW = 88, DH = 24, HW = 46, HH = 24, MAXR = 5000, MAXC = 200;
const FONTS = ["Sarabun", "TH Sarabun New", "Tahoma", "Arial", "Times New Roman", "Courier New"];
const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 28, 36, 48, 72];
const COLORS = ["000000", "444444", "808080", "BFBFBF", "D9D9D9", "FFFFFF", "C00000", "FF0000", "FFC000", "FFFF00", "92D050", "00B050", "00B0F0", "0070C0", "002060", "7030A0", "F4B6B6", "FCE4D6", "FFF2CC", "E2EFDA", "DDEBF7", "E4D7F2", "107C41", "1F4E79"];
const PALETTE = ["#4472C4", "#ED7D31", "#A5A5A5", "#FFC000", "#5B9BD5", "#70AD47", "#264478", "#9E480E"];
const NFS = [["general", "ทั่วไป"], ["number2", "ตัวเลข"], ["comma", "คั่นหลักพัน"], ["baht", "สกุลเงิน ฿"], ["date", "วันที่แบบสั้น"], ["datelong", "วันที่แบบยาว"], ["sci", "เชิงวิทยาศาสตร์"], ["frac", "เศษส่วน"], ["time", "เวลา"], ["percent", "เปอร์เซ็นต์"], ["thai", "เลขไทย"], ["thai2", "เลขไทย ทศนิยม"], ["text", "ข้อความ"]];
const blankSheet = name => ({ name, cells: {}, cw: {}, rh: {}, merges: [], fr: 0, fc: 0, cf: [], dv: [], objs: [] });
const blank = () => ({ sheets: [blankSheet("Sheet1")], active: 0, page: {} });
/* ข้อมูลจากคลาวด์หรือไฟล์สำรอง: เติมส่วนที่ขาด และตัดค่าที่ใช้ไม่ได้ */
function fix(d) {
  if (!d || !Array.isArray(d.sheets) || !d.sheets.length) return blank();
  d.sheets = d.sheets.slice(0, 50).map((s, i) => ({ ...blankSheet("Sheet" + (i + 1)), ...s }));
  for (const s of d.sheets) { s.name = String(s.name).slice(0, 31); s.objs = s.objs.filter(o => o && (o.type !== "img" || /^data:image\/(png|jpe?g|gif);base64,/.test(o.src))) }
  d.active = Math.max(0, Math.min(d.sheets.length - 1, d.active | 0)); d.page = d.page || {};
  return d;
}

let H = null, root, wb = blank(), eng, sel = { r: 0, c: 0, r2: 0, c2: 0 }, undo = [], redo = [], zoom = 1, clip = null, painter = null, editor = null, shut = true, pickedObj = null, extra = [0, 0], tabName = "home", view = { formulas: false, grid: true, fbar: true, heads: true };
let grid, canvas, colHead, rowHead, corner, frz, nameBox, fxIn, ribbon, tabsBar, status, suggest;
const S = () => wb.sheets[wb.active];
const cellAt = (r, c) => S().cells[r + "," + c];
const styleAt = (r, c) => (cellAt(r, c) || {}).s || {};
const box = () => ({ r1: Math.min(sel.r, sel.r2), c1: Math.min(sel.c, sel.c2), r2: Math.max(sel.r, sel.r2), c2: Math.max(sel.c, sel.c2) });
const inBox = (b, r, c) => r >= b.r1 && r <= b.r2 && c >= b.c1 && c <= b.c2;
const each = (b, fn) => { for (let r = b.r1; r <= b.r2; r++) for (let c = b.c1; c <= b.c2; c++) fn(r, c) };
const area = () => { const b = box(); return (b.r2 - b.r1 + 1) * (b.c2 - b.c1 + 1) };
/* คำสั่งจัดรูปแบบบนทั้งคอลัมน์/แถว ทำเฉพาะส่วนที่มีข้อมูลและที่เห็น */
const clamp = () => { const b = box(), [ur, uc] = X.used(S()); if ((b.r2 - b.r1 + 1) * (b.c2 - b.c1 + 1) > 20000) { b.r2 = Math.max(b.r1, Math.min(b.r2, Math.max(ur, 60) - 1)); b.c2 = Math.max(b.c1, Math.min(b.c2, Math.max(uc, 26) - 1)) } return b };
const tidy = (r, c) => { const k = r + "," + c, x = S().cells[k]; if (x && (x.v === null || x.v === undefined) && (!x.s || !Object.keys(x.s).length) && !x.n && !x.link) delete S().cells[k] };
const edit = (r, c) => S().cells[r + "," + c] || (S().cells[r + "," + c] = { v: null });

/* ---------- บันทึก / เลิกทำ ---------- */
const snapshot = () => JSON.stringify(wb);
function commit() { eng = X.engine(wb); if (H && !shut) H.changed(clone(wb), text()) }
/* แผ่นงานที่ป้องกันไว้ แก้ไม่ได้จนกว่าจะเลิกป้องกัน */
function guarded(before) {
  if (!before.includes('"lock":true')) return false;
  /* ตรึงแนวและการกรองเป็นแค่มุมมอง ยังใช้ได้ */
  const body = s => JSON.stringify({ ...s, fr: 0, fc: 0, filter: 0, color: 0 });
  return JSON.parse(before).sheets.some(o => { if (!o.lock) return false; const n = wb.sheets.find(s => s.name === o.name); return !n || n.lock && body(n) !== body(o) });
}
function change(fn) { const before = snapshot(); if (fn() === false) return; if (guarded(before)) { wb = JSON.parse(before); eng = X.engine(wb); H.toast("แผ่นงานถูกป้องกัน เลิกป้องกันที่แท็บรีวิวก่อน"); return draw() } if (snapshot() === before) return draw(); undo.push(before); if (undo.length > 80) undo.shift(); redo = []; commit(); draw() }
function step(from, to) { stopEdit(true); if (!from.length) return H.toast(from === undo ? "ยังไม่มีรายการให้เลิกทำ" : "ยังไม่มีรายการให้ทำซ้ำ"); to.push(snapshot()); wb = JSON.parse(from.pop()); commit(); draw() }
function text() {
  const s = wb.sheets[0], e = X.engine(wb), [ur, uc] = X.used(s), out = [];
  for (let r = 0; r < Math.min(ur, 200); r++) out.push(Array.from({ length: Math.min(uc, 12) }, (_, c) => X.format(e.value(0, r, c), ((s.cells[r + "," + c] || {}).s || {}).nf)).join("\t"));
  return out.join("\n").slice(0, 20000);
}
const show = (r, c, sheet = wb.active) => {
  const x = wb.sheets[sheet].cells[r + "," + c]; if (!x) return "";
  if (view.formulas && typeof x.v === "string" && x.v[0] === "=" && !x.t) return x.v;
  const st = x.s || {}; return st.nf === "text" ? String(x.v ?? "") : X.format(eng.value(sheet, r, c), st.nf, st.dec);
};
/* ข้อความในช่องแก้ไข */
const source = (r, c) => {
  const x = cellAt(r, c); if (!x || x.v === null || x.v === undefined) return "";
  const nf = (x.s || {}).nf;
  if (typeof x.v === "number") return nf && nf.startsWith("date") ? X.format(x.v, "date") : nf === "time" ? X.format(x.v, "time") : nf && nf.startsWith("percent") ? +(x.v * 100).toPrecision(12) + "%" : String(x.v);
  if (typeof x.v === "boolean") return x.v ? "TRUE" : "FALSE";
  return x.t && (x.v[0] === "=" || typeof X.parseInput(x.v).v !== "string") ? "'" + x.v : x.v;
};
function put(r, c, txt) {
  const x = edit(r, c), st = x.s || {}, p = st.nf === "text" ? { v: txt === "" ? null : txt, t: 1 } : X.parseInput(txt);
  x.v = p.v; if (p.t) x.t = 1; else delete x.t;
  if (p.nf && !st.nf) x.s = { ...st, nf: p.nf };
  tidy(r, c);
}

/* ---------- ขนาดและตำแหน่ง ---------- */
const hiddenRows = () => {
  const f = S().filter, out = new Set(); if (!f) return out;
  for (let r = f.r1 + 1; r <= f.r2; r++) for (const c in f.off) if (f.off[c].includes(show(r, +c))) out.add(r);
  return out;
};
let X0 = [0], Y0 = [0], X1 = [], Y1 = [], UX = [0], UY = [0], nR = 100, nC = 26;
/* ---------- แบ่งหน้าตามกระดาษที่ตั้งไว้ (ใช้ร่วมกันทั้งตาราง บานนำทาง และการพิมพ์) ---------- */
const PG = 16;
function paper() {
  const p = wb.page, [pw, ph] = p.paper === "letter" ? [816, 1056] : p.paper === "legal" ? [816, 1344] : p.paper === "a3" ? [1123, 1587] : [794, 1123];
  return { W: p.land ? ph : pw, H: p.land ? pw : ph, margin: p.margin === "narrow" ? 24 : p.margin === "wide" ? 96 : 56 };
}
const starts = (from, to, size, room, forced) => { const out = [from]; let sum = 0; for (let n = from; n < to; n++) { const z = size(n); if (sum > 0 && (sum + z > room || forced?.has(n))) out.push(n), sum = 0; sum += z } return out };
function split(i) {
  const s = wb.sheets[i], p = wb.page, sheet = paper(), [ur, uc] = X.used(s), area = p.area && i === wb.active ? p.area : null;
  const hide = i === wb.active ? hiddenRows() : new Set();
  const cw = c => s.cw[c] ?? DW, rh = r => hide.has(r) ? 0 : s.rh[r] ?? DH, r0 = area ? area[0] : 0, c0 = area ? area[1] : 0;
  const r9 = area ? area[2] : Math.max(0, ur - 1), c9 = area ? area[3] : Math.max(0, uc - 1), head = p.headings ? 36 : 0, avail = sheet.W - sheet.margin * 2;
  let total = head; for (let c = c0; c <= c9; c++) total += cw(c);
  const k = p.fit && total > avail ? avail / total : !p.fit && p.scale ? p.scale / 100 : 1;
  let titles = 0; for (let r = 0; r < (p.titles || 0); r++) titles += rh(r);
  return { ...sheet, k, r0, c0, r9, c9, cw, rh, cols: to => starts(c0, to, cw, avail / k - head), rows: to => starts(r0, to, rh, (sheet.H - sheet.margin * 2) / k - (p.headings ? DH : 0) - titles - (p.header ? DH : 0) - (p.footer ? DH : 0), new Set(s.brk || [])) };
}
/* ช่วงของแต่ละหน้า [แถวแรก, คอลัมน์แรก, แถวสุดท้าย, คอลัมน์สุดท้าย] เรียงลงก่อนแล้วไปขวา แบบ Excel */
function pagesOf(i) {
  const m = split(i), rs = m.rows(m.r9 + 1), cs = m.cols(m.c9 + 1), out = [];
  cs.forEach((c, a) => rs.forEach((r, b) => out.push([r, c, b + 1 < rs.length ? rs[b + 1] - 1 : m.r9, a + 1 < cs.length ? cs[a + 1] - 1 : m.c9])));
  return out;
}
function measure() {
  const s = S(), [ur, uc] = X.used(s), hide = hiddenRows();
  nR = Math.min(MAXR, Math.max(ur + 40, 100 + extra[0], sel.r2 + 20)); nC = Math.min(MAXC, Math.max(uc + 6, 26 + extra[1], sel.c2 + 4));
  let rowAt = new Set(), colAt = new Set();
  if (!wb.page.flat) { const m = split(wb.active); rowAt = new Set(m.rows(nR)); colAt = new Set(m.cols(nC)); rowAt.delete(0); colAt.delete(0) }
  /* X0/Y0 คือจุดเริ่ม X1/Y1 จุดจบของคอลัมน์และแถว (มีช่องว่างคั่นระหว่างหน้า) UX/UY ตำแหน่งบนแผ่นงานจริงที่ไม่มีช่องว่าง */
  X0 = [0]; X1 = []; UX = [0]; for (let c = 0; c < nC; c++) { const w = Math.round((s.cw[c] ?? DW) * zoom); UX.push(UX[c] + w); X1.push(X0[c] + w); X0.push(X1[c] + (colAt.has(c + 1) ? PG : 0)) }
  Y0 = [0]; Y1 = []; UY = [0]; for (let r = 0; r < nR; r++) { const h = hide.has(r) ? 0 : Math.round((s.rh[r] ?? DH) * zoom); UY.push(UY[r] + h); Y1.push(Y0[r] + h); Y0.push(Y1[r] + (rowAt.has(r + 1) ? PG : 0)) }
}
/* เลื่อนรูปและกราฟตามช่องว่างระหว่างหน้า จะได้อยู่ตรงช่องเดิม */
const gapAt = (at0, flat, v) => { const i = find(flat, v); return at0[i] - flat[i] };
const find = (arr, v) => { let lo = 0, hi = arr.length - 2; while (lo < hi) { const m = lo + hi + 1 >> 1; if (arr[m] <= v) lo = m; else hi = m - 1 } return Math.max(0, lo) };
const mergeAt = (r, c) => S().merges.find(m => r >= m[0] && r <= m[2] && c >= m[1] && c <= m[3]);

/* ---------- รูปแบบตามเงื่อนไข ---------- */
function cfStyles() {
  const out = new Map(), add = (k, s) => out.set(k, { ...out.get(k), ...s });
  for (const f of S().cf) {
    const [r1, c1, r2, c2] = f.rg, list = [];
    for (let r = r1; r <= Math.min(r2, r1 + MAXR); r++) for (let c = c1; c <= c2; c++) list.push([r + "," + c, eng.value(wb.active, r, c)]);
    const ns = list.map(x => x[1]).filter(v => typeof v === "number"), min = Math.min(...ns), max = Math.max(...ns);
    const count = new Map(); if (f.type === "dup") for (const [, v] of list) if (v !== null) count.set(v, (count.get(v) || 0) + 1);
    const a = X.parseInput(f.a ?? "").v, b = X.parseInput(f.b ?? "").v;
    const ranked = [...ns].sort((x, y) => f.type === "bottom" ? x - y : y - x), edge = ranked[Math.min(ranked.length, Math.max(1, +f.a || 10)) - 1], avg = ns.reduce((x, y) => x + y, 0) / (ns.length || 1);
    for (const [k, v] of list) {
      if (f.type === "scale" || f.type === "bar") {
        if (typeof v !== "number") continue;
        const t = max === min ? .5 : (v - min) / (max - min);
        if (f.type === "bar") add(k, { bar: Math.round((max > 0 ? Math.max(0, v) / max : 0) * 100) });
        else { const mix = (p, q) => Math.round(p + (q - p) * (t < .5 ? t * 2 : (t - .5) * 2)), lo = [248, 105, 107], mid = [255, 235, 132], hi = [99, 190, 123], [p, q] = t < .5 ? [lo, mid] : [mid, hi]; add(k, { bg: "#" + p.map((x, i) => mix(x, q[i]).toString(16).padStart(2, "0")).join("") }) }
        continue;
      }
      if (v === null) continue;
      const hit = f.type === "gt" ? typeof v === "number" && v > a : f.type === "lt" ? typeof v === "number" && v < a : f.type === "between" ? typeof v === "number" && v >= a && v <= b : f.type === "eq" ? String(v) === String(a) : f.type === "text" ? String(v).toLowerCase().includes(String(f.a).toLowerCase()) : f.type === "top" ? typeof v === "number" && v >= edge : f.type === "bottom" ? typeof v === "number" && v <= edge : f.type === "above" ? typeof v === "number" && v > avg : f.type === "below" ? typeof v === "number" && v < avg : f.type === "dup" && count.get(v) > 1;
      if (hit) add(k, { bg: f.bg || "#FFC7CE", fc: f.fc || "#9C0006" });
    }
  }
  return out;
}

/* ---------- วาดตาราง ---------- */
let raf = 0, cfMap = new Map(), marks = new Set(), ruler;
const draw = () => { if (shut) return; measure(); cfMap = cfStyles(); paint(); syncBar() };
function cellNode(r, c, m) {
  const x = cellAt(r, c), st = { ...(x && x.s), ...cfMap.get(r + "," + c) }, r2 = m ? m[2] : r, c2 = m ? m[3] : c;
  const w = X1[Math.min(c2, nC - 1)] - X0[c], h = Y1[Math.min(r2, nR - 1)] - Y0[r];
  const n = E("div", { className: "xc" }); n.dataset.r = r; n.dataset.c = c;
  const css = n.style; css.left = X0[c] + "px"; css.top = Y0[r] + "px"; css.width = w + "px"; css.height = h + "px";
  if (!h) css.display = "none";
  const raw = x && x.v, value = x ? eng.value(wb.active, r, c) : null;
  const t = x ? show(r, c) : "";
  const span = E("span", { textContent: t });
  if (st.bar !== undefined) n.append(E("i", { className: "xbar", style: "width:" + st.bar + "%" }));
  n.append(span);
  if (st.b) css.fontWeight = 700; if (st.i) css.fontStyle = "italic";
  if (st.u || st.st || x && x.link) css.textDecoration = [(st.u || x && x.link) && "underline", st.st && "line-through"].filter(Boolean).join(" ");
  css.fontSize = (st.sz || 11) * 1.25 * zoom + "px"; if (st.ff) css.fontFamily = '"' + st.ff + '",Sarabun,sans-serif';
  if (st.u === "double") css.textDecorationStyle = "double";
  if (marks.has(r + "," + c)) n.classList.add("xtrace");
  if (st.fc) css.color = st.fc; else if (x && x.link) css.color = "#0563c1";
  if (st.bg) css.backgroundColor = st.bg; else if (m) css.backgroundColor = "#fff";
  const al = st.al || (X.isErr(value) || typeof value === "boolean" ? "center" : typeof value === "number" && st.nf !== "text" && !(view.formulas && typeof raw === "string") ? "right" : "left");
  css.justifyContent = al === "center" ? "center" : al === "right" ? "flex-end" : "flex-start"; css.textAlign = al;
  css.alignItems = st.va === "top" ? "flex-start" : st.va === "middle" ? "center" : "flex-end";
  if (st.ind) css[al === "right" ? "paddingRight" : "paddingLeft"] = 3 + st.ind * 9 * zoom + "px";
  if (st.rot === "v") span.style.cssText = "writing-mode:vertical-rl;text-orientation:upright;letter-spacing:-.1em";
  else if (st.rot) span.style.cssText = "display:inline-block;white-space:nowrap;transform:rotate(" + -st.rot + "deg)";
  if (st.shrink && t && !st.wrap && !st.rot) { ruler ||= document.createElement("canvas").getContext("2d"); const px = (st.sz || 11) * 1.25 * zoom; ruler.font = (st.b ? "bold " : "") + px + "px " + (st.ff ? '"' + st.ff + '",' : "") + "Sarabun,sans-serif"; const need = ruler.measureText(t).width + 8; if (need > w) css.fontSize = Math.max(6, px * w / need) + "px" }
  if (st.wrap) span.className = "wrap";
  else if (al === "left" && t && typeof value === "string" && !m && !st.shrink && !st.rot) { let e = c + 1, extraW = 0; while (e < nC && e < c + 12 && !cellAt(r, e) && !mergeAt(r, e)) extraW += X1[e] - X0[e], e++; if (extraW) { span.style.marginRight = -extraW + "px"; css.overflow = "visible"; css.zIndex = 1 } }
  if (st.bd) { const line = "1px solid #222"; if (st.bd & 1) css.borderTop = line; if (st.bd & 2) css.borderRight = line; if (st.bd & 4) css.borderBottom = st.bd & 16 ? "3px double #222" : line; if (st.bd & 8) css.borderLeft = line }
  if (x && x.n) n.classList.add("note"), n.title = x.n;
  const f = S().filter; if (f && r === f.r1 && c >= f.c1 && c <= f.c2) { const b = E("button", { type: "button", className: "xfbtn", textContent: f.off[c] ? "▼" : "▾", ariaLabel: "กรองคอลัมน์ " + CN(c) }); b.dataset.filter = c; n.append(b) }
  const dv = S().dv.find(d => inBox({ r1: d.rg[0], c1: d.rg[1], r2: d.rg[2], c2: d.rg[3] }, r, c));
  if (dv && dv.list && r === sel.r && c === sel.c) { const b = E("button", { type: "button", className: "xfbtn dv", textContent: "▾", ariaLabel: "เลือกจากรายการ" }); b.dataset.dv = 1; n.append(b) }
  return n;
}
function cellsIn(r1, r2, c1, c2) {
  const out = [], seen = new Set();
  for (let r = r1; r <= r2; r++) { if (Y1[r] === Y0[r]) continue; for (let c = c1; c <= c2; c++) {
    const m = mergeAt(r, c);
    if (m) { if (!seen.has(m)) seen.add(m), out.push(cellNode(m[0], m[1], m)) }
    else if (S().cells[r + "," + c] || cfMap.has(r + "," + c) || S().filter && r === S().filter.r1 || r === sel.r && c === sel.c && S().dv.length) out.push(cellNode(r, c));
  } }
  return out;
}
/* เส้นตาราง + กรอบเลือก วาดเป็นเส้น ไม่สร้างกล่องให้ช่องว่าง */
function lines(r1, r2, c1, c2) {
  const out = [], right = X0[c2 + 1], bottom = Y0[r2 + 1], gapR = r => r > 0 && Y0[r] - Y1[r - 1] >= PG, gapC = c => c > 0 && X0[c] - X1[c - 1] >= PG;
  const across = y => E("i", { className: "xl h", style: `top:${y - 1}px;left:${X0[c1]}px;width:${right - X0[c1]}px` }), down = x => E("i", { className: "xl v", style: `left:${x - 1}px;top:${Y0[r1]}px;height:${bottom - Y0[r1]}px` });
  if (view.grid) {
    for (let r = r1; r <= r2 + 1; r++) { out.push(across(Y0[r])); if (gapR(r)) out.push(across(Y1[r - 1])) }
    for (let c = c1; c <= c2 + 1; c++) { out.push(down(X0[c])); if (gapC(c)) out.push(down(X1[c - 1])) }
  }
  for (let r = r1; r <= r2 + 1; r++) if (gapR(r)) out.push(E("i", { className: "xgap h", style: `top:${Y1[r - 1]}px;left:${X0[c1]}px;width:${right - X0[c1]}px;height:${Y0[r] - Y1[r - 1]}px` }));
  for (let c = c1; c <= c2 + 1; c++) if (gapC(c)) out.push(E("i", { className: "xgap v", style: `left:${X1[c - 1]}px;top:${Y0[r1]}px;height:${bottom - Y0[r1]}px;width:${X0[c] - X1[c - 1]}px` }));
  return out;
}
function selNodes() {
  let b = box(); const m = sel.r === sel.r2 && sel.c === sel.c2 && mergeAt(sel.r, sel.c); if (m) b = { r1: m[0], c1: m[1], r2: m[2], c2: m[3] };
  const r2 = Math.min(b.r2, nR - 1), c2 = Math.min(b.c2, nC - 1), x = X0[b.c1], y = Y0[b.r1], w = X1[c2] - x, h = Y1[r2] - y;
  const out = [E("i", { className: "xsel" + (area() > 1 && !m ? " many" : ""), style: `left:${x - 1}px;top:${y - 1}px;width:${w + 1}px;height:${h + 1}px` })];
  if (b.r1 !== b.r2 || b.c1 !== b.c2) { const am = mergeAt(sel.r, sel.c); out.push(E("i", { className: "xact", style: `left:${X0[sel.c]}px;top:${Y0[sel.r]}px;width:${X1[am ? am[3] : sel.c] - X0[sel.c]}px;height:${Y1[am ? am[2] : sel.r] - Y0[sel.r]}px` })) }
  const handle = E("i", { className: "xhandle", style: `left:${x + w - 4}px;top:${y + h - 4}px` }); out.push(handle);
  return out;
}
function objNode(o) {
  const n = E("div", { className: "xobj" + (pickedObj === o.id ? " on" : ""), style: `left:${o.x * zoom + gapAt(X0, UX, o.x * zoom)}px;top:${o.y * zoom + gapAt(Y0, UY, o.y * zoom)}px;width:${o.w * zoom}px;height:${o.h * zoom}px` });
  n.dataset.obj = o.id;
  if (o.clear) n.classList.add("clear");
  if (o.type === "img") n.append(E("img", { src: o.src, alt: "รูปภาพ", draggable: false }));
  else n.innerHTML = chartSvg(o);
  n.append(E("b", { className: "xgrip" }));
  return n;
}
function paint() {
  const vw = grid.clientWidth || 800, vh = grid.clientHeight || 500, sx = grid.scrollLeft, sy = grid.scrollTop, s = S();
  const fr = Math.min(s.fr, nR - 1), fc = Math.min(s.fc, nC - 1);
  const r1 = Math.max(fr, find(Y0, sy) - 4), r2 = Math.min(nR - 1, find(Y0, sy + vh) + 6), c1 = Math.max(fc, find(X0, sx) - 2), c2 = Math.min(nC - 1, find(X0, sx + vw) + 3);
  canvas.style.width = X0[nC] + "px"; canvas.style.height = Y0[nR] + "px";
  const keep = editor && editor.inCell ? editor.node : null;
  canvas.replaceChildren(...lines(r1, r2, c1, c2), ...cellsIn(r1, r2, c1, c2), ...selNodes(), ...s.objs.map(objNode), ...(keep ? [keep] : []));
  /* หัวคอลัมน์ / หัวแถว */
  const b = box(), cols = [], rows = [];
  const head = (i, isCol) => { const n = E("div", { className: "xh" + (isCol ? (i >= b.c1 && i <= b.c2 ? " on" : "") : (i >= b.r1 && i <= b.r2 ? " on" : "")), textContent: isCol ? CN(i) : i + 1 }); if (isCol) { n.style.left = (X0[i] - (i < fc ? 0 : sx)) + "px"; n.style.width = X1[i] - X0[i] + "px"; n.dataset.col = i; if (i < fc) n.style.zIndex = 1 } else { n.style.top = (Y0[i] - (i < fr ? 0 : sy)) + "px"; n.style.height = Y1[i] - Y0[i] + "px"; n.dataset.row = i; if (i < fr) n.style.zIndex = 1; if (Y1[i] === Y0[i]) n.style.display = "none" } n.append(E("i", { className: isCol ? "xrz c" : "xrz r" })); return n };
  for (let c = c1; c <= c2; c++) cols.push(head(c, true)); for (let c = 0; c < fc; c++) cols.push(head(c, true));
  for (let r = r1; r <= r2; r++) rows.push(head(r, false)); for (let r = 0; r < fr; r++) rows.push(head(r, false));
  colHead.replaceChildren(...cols); rowHead.replaceChildren(...rows);
  /* ตรึงแนว */
  const layers = [], layer = (w, h, dx, dy, a, bb, c, d, cls) => { const inner = E("div", { className: "xfin", style: `transform:translate(${-dx}px,${-dy}px)` }, ...lines(a, bb, c, d), ...cellsIn(a, bb, c, d), ...selNodes()); layers.push(E("div", { className: "xfz " + cls, style: `width:${w}px;height:${h}px` }, inner)) };
  if (fr) layer(Math.min(vw, X0[nC]), Y0[fr], sx, 0, 0, fr - 1, c1, c2, "row");
  if (fc) layer(X0[fc], Math.min(vh, Y0[nR]), 0, sy, r1, r2, 0, fc - 1, "col");
  if (fr && fc) layer(X0[fc], Y0[fr], 0, 0, 0, fr - 1, 0, fc - 1, "both");
  frz.replaceChildren(...layers);
}
function scrolled() {
  H.scrolled?.();
  if (grid.scrollTop + grid.clientHeight > Y0[nR] - 200 && nR < MAXR) extra[0] = nR + 60 - 100, measure();
  if (grid.scrollLeft + grid.clientWidth > X0[nC] - 100 && nC < MAXC) extra[1] = nC + 8 - 26, measure();
  cancelAnimationFrame(raf); raf = requestAnimationFrame(paint);
}
function reveal(r, c) {
  measure(); const s = S(), left = X0[Math.min(s.fc, nC)], top = Y0[Math.min(s.fr, nR)];
  if (c >= s.fc) { if (X0[c] - left < grid.scrollLeft) grid.scrollLeft = X0[c] - left; else if (X0[c + 1] > grid.scrollLeft + grid.clientWidth) grid.scrollLeft = X0[c + 1] - grid.clientWidth }
  if (r >= s.fr) { if (Y0[r] - top < grid.scrollTop) grid.scrollTop = Y0[r] - top; else if (Y0[r + 1] > grid.scrollTop + grid.clientHeight) grid.scrollTop = Y0[r + 1] - grid.clientHeight }
}
function select(r, c, r2 = r, c2 = c, noScroll) {
  r = Math.max(0, Math.min(MAXR - 1, r)); c = Math.max(0, Math.min(MAXC - 1, c));
  sel = { r, c, r2: Math.max(0, Math.min(MAXR - 1, r2)), c2: Math.max(0, Math.min(MAXC - 1, c2)) }; pickedObj = null;
  if (!noScroll) reveal(sel.r2, sel.c2);
  draw();
  if (painter) { const p = painter; painter = null; change(() => each(clamp(), (i, j) => { const x = edit(i, j), src = p[(i - box().r1) % p.length]; x.s = clone(src[(j - box().c1) % src.length]); tidy(i, j) })) }
}
function move(dr, dc, extend) {
  if (extend) return select(sel.r, sel.c, sel.r2 + dr, sel.c2 + dc);
  const m = mergeAt(sel.r, sel.c); let r = sel.r + dr, c = sel.c + dc;
  if (m) { if (dr > 0) r = m[2] + 1; if (dc > 0) c = m[3] + 1 }
  const hide = hiddenRows(); while (dr && hide.has(r)) r += dr;
  const to = mergeAt(r, c); if (to) r = to[0], c = to[1];
  select(r, c);
}

/* ---------- แก้ไขช่อง ---------- */
function startEdit(initial, inCell = true) {
  if (editor) return;
  const r = sel.r, c = sel.c, value = initial === undefined ? source(r, c) : initial;
  if (inCell) {
    reveal(r, c);
    const m = mergeAt(r, c), node = E("input", { type: "text", className: "xedit", value, autocomplete: "off", spellcheck: false, ariaLabel: "แก้ไขช่อง " + A(r, c), enterKeyHint: "done" });
    node.style.left = X0[c] + "px"; node.style.top = Y0[r] + "px"; node.style.minWidth = X1[m ? m[3] : c] - X0[c] + "px"; node.style.height = Math.max(26, Y1[m ? m[2] : r] - Y0[r]) + "px";
    editor = { r, c, node, inCell: true, sheet: wb.active };
    canvas.append(node); node.focus({ preventScroll: true }); node.setSelectionRange(value.length, value.length);
    node.oninput = () => { fxIn.value = node.value; suggestFor(node) };
    node.onkeydown = editKey; node.onblur = () => setTimeout(() => { if (editor && editor.node === node && document.activeElement !== node && document.activeElement !== fxIn) stopEdit() }, 120);
    fxIn.value = value;
  } else editor = { r, c, node: fxIn, inCell: false, sheet: wb.active };
  root.classList.add("editing");
}
const closeParens = v => { if (v[0] !== "=") return v; const t = v.replace(/"(?:[^"]|"")*"|'(?:[^']|'')*'/g, ""), n = t.split("(").length - t.split(")").length; return n > 0 ? v + ")".repeat(n) : v };
function stopEdit(cancel) {
  if (!editor) return;
  const { r, c, node, inCell, sheet } = editor, value = closeParens(node.value);
  editor = null; root.classList.remove("editing"); suggest.hidden = true;
  if (inCell) node.remove(); else node.blur();
  if (wb.active !== sheet) wb.active = sheet;
  if (!cancel && value !== source(r, c)) {
    const dv = S().dv.find(d => inBox({ r1: d.rg[0], c1: d.rg[1], r2: d.rg[2], c2: d.rg[3] }, r, c));
    if (dv && value !== "" && value[0] !== "=" && !allowed(dv, value)) { H.alert(dv.msg || (dv.list ? "ค่านี้ไม่อยู่ในรายการที่กำหนด: " + dv.list.join(", ") : "ค่าต้อง" + DVT[dv.type] + " " + dv.a + " ถึง " + dv.b)); return draw() }
    change(() => put(r, c, value));
  } else draw();
}
function editKey(e) {
  e.stopPropagation();
  if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); stopEdit(); move(e.shiftKey ? -1 : 1, 0) }
  else if (e.key === "Tab") { e.preventDefault(); stopEdit(); move(0, e.shiftKey ? -1 : 1) }
  else if (e.key === "Escape") { e.preventDefault(); stopEdit(true) }
}
/* ระหว่างพิมพ์สูตร แตะช่องอื่นเพื่อใส่การอ้างอิง */
function pointing() {
  if (!editor) return false;
  const n = editor.node, v = n.value, at = n.selectionStart;
  return v[0] === "=" && (editor.pick || /[=(,;+\-*/^&<>:]\s*$/.test(v.slice(0, at)));
}
function pointRef(r, c, r2 = r, c2 = c) {
  if (!editor) return;
  const n = editor.node, ref = r === r2 && c === c2 ? A(r, c) : A(Math.min(r, r2), Math.min(c, c2)) + ":" + A(Math.max(r, r2), Math.max(c, c2));
  const from = editor.pick ? editor.pick[0] : n.selectionStart, to = editor.pick ? editor.pick[1] : n.selectionEnd;
  const pre = wb.active !== editor.sheet ? "'" + S().name.replace(/'/g, "''") + "'!" : "";
  n.value = n.value.slice(0, from) + pre + ref + n.value.slice(to); editor.pick = [from, from + pre.length + ref.length];
  n.focus({ preventScroll: true }); n.setSelectionRange(editor.pick[1], editor.pick[1]); fxIn.value = n.value;
}
function suggestFor(n) {
  if (editor) editor.pick = null;
  const m = /(?:^=|[=(,;+\-*/&])([A-Za-z.]{1,})$/.exec(n.value.slice(0, n.selectionStart));
  const list = n.value[0] === "=" && m ? X.FN_NAMES.filter(f => f.startsWith(m[1].toUpperCase())).slice(0, 6) : [];
  suggest.hidden = !list.length;
  suggest.replaceChildren(...list.map(f => E("button", { type: "button", textContent: f, onpointerdown: e => e.preventDefault(), onclick: () => { const at = n.selectionStart; n.value = n.value.slice(0, at - m[1].length) + f + "(" + n.value.slice(at); const p = at - m[1].length + f.length + 1; n.focus(); n.setSelectionRange(p, p); fxIn.value = n.value; suggest.hidden = true } })));
}

/* ---------- ตัวชี้: เลือก ลาก ปรับขนาด ย้ายกราฟ ---------- */
let lastTap = { t: 0 }, downType = "";
function hit(e) {
  const rect = grid.getBoundingClientRect(), s = S();
  let x = e.clientX - rect.left, y = e.clientY - rect.top;
  if (x >= X0[Math.min(s.fc, nC)]) x += grid.scrollLeft;
  if (y >= Y0[Math.min(s.fr, nR)]) y += grid.scrollTop;
  return [find(Y0, Math.max(0, y)), find(X0, Math.max(0, x))];
}
function drag(e, move_, up) {
  const id = e.pointerId;
  const mm = ev => { if (ev.pointerId === id) move_(ev) };
  const uu = ev => { if (ev.pointerId !== id) return; removeEventListener("pointermove", mm); removeEventListener("pointerup", uu); removeEventListener("pointercancel", uu); if (up) up(ev) };
  addEventListener("pointermove", mm); addEventListener("pointerup", uu); addEventListener("pointercancel", uu);
}
function gridDown(e) {
  downType = e.pointerType;
  if (e.target.closest(".xedit,.xfbtn")) return;
  const o = e.target.closest(".xobj");
  if (o) return objDown(e, o);
  if (e.target.classList.contains("xhandle")) {
    e.preventDefault(); const fill = e.pointerType === "mouse", start = box();
    let to = null;
    return drag(e, ev => { const [r, c] = hit(ev); to = [r, c]; sel = fill ? { r: start.r1, c: start.c1, r2: Math.max(start.r2, r), c2: Math.abs(r - start.r2) >= Math.abs(c - start.c2) ? start.c2 : Math.max(start.c2, c) } : { ...sel, r2: r, c2: c }; if (fill && Math.abs(r - start.r2) < Math.abs(c - start.c2)) sel.r2 = start.r2; draw() }, () => { if (fill && to) fillRange(start, box()) });
  }
  if (e.pointerType !== "mouse" || e.button) return;
  const [r, c] = hit(e);
  if (pointing()) { e.preventDefault(); editor.pick = null; pointRef(r, c); return drag(e, ev => { const [r2, c2] = hit(ev); pointRef(r, c, r2, c2) }) }
  if (editor) stopEdit();
  e.preventDefault();
  if (e.shiftKey) return select(sel.r, sel.c, r, c);
  tapCell(r, c);
  drag(e, ev => { const [r2, c2] = hit(ev); if (r2 !== sel.r2 || c2 !== sel.c2) select(sel.r, sel.c, r2, c2) });
}
function tapCell(r, c, touch) {
  const m = mergeAt(r, c); if (m) r = m[0], c = m[1];
  /* จอสัมผัส: แตะช่องที่เลือกอยู่ซ้ำเมื่อไรก็เปิดพิมพ์ */
  const now = Date.now(), twice = lastTap.r === r && lastTap.c === c && (now - lastTap.t < 500 || touch && sel.r === r && sel.c === c);
  lastTap = { r, c, t: twice ? 0 : now };
  select(r, c, r, c, true);
  if (twice) startEdit();
}
function gridClick(e) {
  const f = e.target.closest(".xfbtn");
  if (f) return f.dataset.dv ? dvMenu(f) : filterMenu(+f.dataset.filter, f);
  /* Safari บางรุ่นรายงาน click จากนิ้วเป็น "mouse" จึงดูชนิดจาก pointerdown */
  const type = e.isTrusted ? downType || e.pointerType : "touch";
  if (type === "mouse" || e.target.closest(".xedit,.xobj,.xhandle")) return;
  const [r, c] = hit(e);
  if (pointing()) { editor.pick = null; return pointRef(r, c) }
  if (editor) stopEdit();
  tapCell(r, c, true);
}
function objDown(e, node) {
  e.preventDefault(); stopEdit();
  const o = S().objs.find(x => x.id === node.dataset.obj); if (!o) return;
  const resize = e.target.classList.contains("xgrip"), sx = e.clientX, sy = e.clientY, a = { ...o }, before = snapshot();
  pickedObj = o.id; $$o().forEach(n => n.classList.toggle("on", n.dataset.obj === o.id));
  let moved = false;
  if (objPinch) return;
  drag(e, ev => { if (objPinch) return; const dx = (ev.clientX - sx) / zoom, dy = (ev.clientY - sy) / zoom; if (Math.abs(dx) + Math.abs(dy) > 3) moved = true; if (!moved) return; if (resize) o.w = Math.max(120, a.w + dx), o.h = Math.max(80, a.h + dy); else o.x = Math.max(0, a.x + dx), o.y = Math.max(0, a.y + dy); paint() },
    () => { if (objPinch) return; if (moved) undo.push(before), redo = [], commit(), draw(); else objMenu(o, canvas.querySelector('[data-obj="' + o.id + '"]')) });
}
const $$o = () => [...canvas.querySelectorAll(".xobj")];
function headDown(e, isCol) {
  const n = e.target.closest(".xh"); if (!n) return; e.preventDefault(); stopEdit();
  const i = +(isCol ? n.dataset.col : n.dataset.row);
  if (e.target.classList.contains("xrz")) {
    const start = isCol ? e.clientX : e.clientY, size = isCol ? S().cw[i] ?? DW : S().rh[i] ?? DH, before = snapshot();
    let moved = false;
    return drag(e, ev => { const v = Math.max(isCol ? 24 : 16, Math.round(size + ((isCol ? ev.clientX : ev.clientY) - start) / zoom)); if (v !== size) moved = true; (isCol ? S().cw : S().rh)[i] = v; draw() }, () => { if (moved) undo.push(before), redo = [], commit() });
  }
  const pickTo = j => isCol ? select(0, sel.c, MAXR - 1, j, true) : select(sel.r, 0, j, MAXC - 1, true);
  const b = box(), already = isCol ? b.c1 <= i && b.c2 >= i && b.r2 === MAXR - 1 : b.r1 <= i && b.r2 >= i && b.c2 === MAXC - 1;
  if (e.button === 2 || already) return headMenu(isCol, n);
  if (e.shiftKey) return pickTo(i);
  if (isCol) select(0, i, MAXR - 1, i, true); else select(i, 0, i, MAXC - 1, true);
  if (e.pointerType === "mouse") drag(e, ev => { const [r, c] = hit(ev); pickTo(isCol ? c : r) });
}

/* ---------- แถว คอลัมน์ ---------- */
function reshape(axis, at, n) {
  const key = axis === "row" ? 0 : 1, sheet = S(), name = sheet.name, cells = {};
  for (const s of wb.sheets) for (const k in s.cells) { const x = s.cells[k]; if (typeof x.v === "string" && !x.t) x.v = X.restructure(x.v, axis, at, n, name, s.name) }
  for (const k in sheet.cells) { const p = k.split(",").map(Number); if (p[key] >= at) { if (n < 0 && p[key] < at - n) continue; p[key] += n } cells[p.join(",")] = sheet.cells[k] }
  sheet.cells = cells;
  const sizes = axis === "row" ? "rh" : "cw", next = {};
  for (const k in sheet[sizes]) { let i = +k; if (i >= at) { if (n < 0 && i < at - n) continue; i += n } next[i] = sheet[sizes][k] }
  sheet[sizes] = next;
  const span = rg => { const a = X.spanShift(rg[key], rg[key + 2], at, n); if (!a) return null; const out = [...rg]; out[key] = a[0]; out[key + 2] = a[1]; return out };
  if (axis === "row" && sheet.brk) sheet.brk = sheet.brk.filter(r => n > 0 || r < at || r >= at - n).map(r => r >= at ? r + n : r);
  sheet.merges = sheet.merges.map(span).filter(m => m && (m[0] !== m[2] || m[1] !== m[3]));
  for (const k of ["cf", "dv"]) sheet[k] = sheet[k].map(f => ({ ...f, rg: span(f.rg) })).filter(f => f.rg);
  if (sheet.filter) { const f = sheet.filter, g = span([f.r1, f.c1, f.r2, f.c2]); sheet.filter = g ? { r1: g[0], c1: g[1], r2: g[2], c2: g[3], off: {} } : null }
}
const insertRows = () => change(() => { const b = box(); reshape("row", b.r1, Math.min(500, b.r2 - b.r1 + 1)) });
const insertCols = () => change(() => { const b = box(); reshape("col", b.c1, Math.min(50, b.c2 - b.c1 + 1)) });
const deleteRows = () => change(() => { const b = box(); reshape("row", b.r1, -(b.r2 - b.r1 + 1)); sel.r2 = sel.r = b.r1 });
const deleteCols = () => change(() => { const b = box(); reshape("col", b.c1, -(b.c2 - b.c1 + 1)); sel.c2 = sel.c = b.c1 });
function autofit(cols) {
  const g = document.createElement("canvas").getContext("2d"), [ur, uc] = X.used(S()), b = box();
  change(() => { for (let c = b.c1; c <= Math.min(b.c2, Math.max(uc - 1, b.c1)); c++) { if (!cols) break; let w = 40; for (let r = 0; r < ur; r++) { if (mergeAt(r, c)) continue; const st = styleAt(r, c), t = show(r, c); if (!t) continue; g.font = (st.b ? "bold " : "") + (st.sz || 11) * 1.25 + "px " + (st.ff || "Sarabun") + ",sans-serif"; w = Math.max(w, g.measureText(t).width + 14) } S().cw[c] = Math.min(600, Math.ceil(w)) }
    if (!cols) for (let r = b.r1; r <= Math.min(b.r2, ur); r++) { let h = DH; for (let c = 0; c < uc; c++) { const st = styleAt(r, c); h = Math.max(h, Math.ceil((st.sz || 11) * 1.9)); if (st.wrap) { g.font = (st.sz || 11) * 1.25 + "px Sarabun,sans-serif"; const n = String(show(r, c)).split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(g.measureText(l).width / ((S().cw[c] ?? DW) - 8))), 0); h = Math.max(h, Math.ceil(n * (st.sz || 11) * 1.75 + 4)) } } S().rh[r] = h } });
}
function sizeDialog(isCol) {
  const b = box(), now = isCol ? S().cw[b.c1] ?? DW : S().rh[b.r1] ?? DH;
  H.dialog(isCol ? "ความกว้างคอลัมน์ (พิกเซล)" : "ความสูงแถว (พิกเซล)", [["v", "ขนาด", String(now)]], [["ยกเลิก", null], ["ตกลง", v => { const n = +v.v; if (n >= 0 && n <= 1000) change(() => { for (let i = isCol ? b.c1 : b.r1; i <= Math.min(isCol ? b.c2 : b.r2, (isCol ? b.c1 : b.r1) + 1000); i++) (isCol ? S().cw : S().rh)[i] = n }) }, true]]);
}
const unhide = isCol => change(() => { const m = isCol ? S().cw : S().rh; for (const k in m) if (!m[k]) delete m[k] });
function headMenu(isCol, anchor) {
  H.menu("xhead", [{ t: "ตัด", go: () => copy(true) }, { t: "คัดลอก", go: () => copy() }, { t: "วาง", go: pasteButton }, "-",
    { t: isCol ? "แทรกคอลัมน์" : "แทรกแถว", go: isCol ? insertCols : insertRows }, { t: isCol ? "ลบคอลัมน์" : "ลบแถว", go: isCol ? deleteCols : deleteRows }, { t: "ล้างเนื้อหา", go: () => clear("v") }, "-",
    { t: isCol ? "ความกว้างคอลัมน์…" : "ความสูงแถว…", go: () => sizeDialog(isCol) }, { t: "ปรับพอดีอัตโนมัติ", go: () => autofit(isCol) }, { t: "ซ่อน", go: () => change(() => { const b = box(); for (let i = isCol ? b.c1 : b.r1; i <= (isCol ? b.c2 : b.r2); i++) (isCol ? S().cw : S().rh)[i] = 0 }) }, { t: "ยกเลิกการซ่อนทั้งหมด", go: () => unhide(isCol) }], anchor);
}

/* ---------- คลิปบอร์ด ---------- */
function grab() {
  const b = clamp(), cells = [], txt = [];
  for (let r = b.r1; r <= b.r2; r++) { const row = [], line = []; for (let c = b.c1; c <= b.c2; c++) { const x = cellAt(r, c); row.push(x ? clone(x) : null); line.push(show(r, c).replace(/[\t\n]/g, " ")) } cells.push(row); txt.push(line.join("\t")) }
  return { cells, b, sheet: wb.active, text: txt.join("\n"), values: cells.map((row, i) => row.map((x, j) => x ? eng.value(wb.active, b.r1 + i, b.c1 + j) : null)) };
}
function copy(cut) { stopEdit(); clip = { ...grab(), cut: !!cut }; navigator.clipboard?.writeText(clip.text).catch(() => {}); root.classList.add("copied"); H.toast(cut ? "ตัดแล้ว เลือกปลายทางแล้ววาง" : "คัดลอกแล้ว") }
function paste(txt, mode) {
  const internal = clip && (txt === undefined || txt.replace(/\r/g, "").replace(/\n$/, "") === clip.text);
  const b = box();
  if (!internal) {
    if (!txt) return;
    const rows = txt.replace(/\r/g, "").replace(/\n$/, "").split("\n").map(l => l.split("\t"));
    change(() => rows.slice(0, MAXR).forEach((row, i) => row.slice(0, MAXC).forEach((v, j) => put(b.r1 + i, b.c1 + j, v))));
    return select(b.r1, b.c1, b.r1 + rows.length - 1, b.c1 + Math.max(...rows.map(r => r.length)) - 1);
  }
  const cp = clip, h = cp.cells.length, w = cp.cells[0].length;
  const tile = (n, size) => size > n && size % n === 0 ? size / n : 1;
  const th = mode === "transpose" ? 1 : tile(h, b.r2 - b.r1 + 1), tw = mode === "transpose" ? 1 : tile(w, b.c2 - b.c1 + 1);
  change(() => {
    if (cp.cut) { const s = wb.sheets[cp.sheet]; if (s) for (let r = cp.b.r1; r <= cp.b.r2; r++) for (let c = cp.b.c1; c <= cp.b.c2; c++) delete s.cells[r + "," + c] }
    for (let i = 0; i < h * th; i++) for (let j = 0; j < w * tw; j++) {
      const src = cp.cells[i % h][j % w], r = b.r1 + (mode === "transpose" ? j : i), c = b.c1 + (mode === "transpose" ? i : j);
      if (mode === "format") { const x = edit(r, c); x.s = clone(src?.s || {}); tidy(r, c); continue }
      if (mode === "value") { const x = edit(r, c), v = cp.values[i % h][j % w]; x.v = X.isErr(v) ? v.e : v; if (typeof v === "string") x.t = 1; else delete x.t; tidy(r, c); continue }
      if (!src) { delete S().cells[r + "," + c]; continue }
      const x = clone(src);
      if (!cp.cut && typeof x.v === "string" && !x.t) x.v = X.shift(x.v, r - (cp.b.r1 + i % h), c - (cp.b.c1 + j % w));
      S().cells[r + "," + c] = x;
    }
  });
  if (cp.cut) clip = null, root.classList.remove("copied");
  select(b.r1, b.c1, b.r1 + (mode === "transpose" ? w : h * th) - 1, b.c1 + (mode === "transpose" ? h : w * tw) - 1);
}
async function pasteButton() {
  let t; try { t = await navigator.clipboard.readText() } catch (e) { if (!clip) return H.alert("เบราว์เซอร์ไม่ให้อ่านคลิปบอร์ดจากปุ่ม ให้แตะสองครั้งที่ช่อง แล้วแตะค้างเลือก วาง") }
  paste(t || undefined);
}
function clear(what) {
  change(() => {
    const b = clamp();
    each(b, (r, c) => { const x = cellAt(r, c); if (!x) return; if (what === "v" || what === "all") x.v = null, delete x.t; if (what === "s" || what === "all") delete x.s; if (what === "all") delete x.n, delete x.link; tidy(r, c) });
    if (what === "all" || what === "s") { const s = S(), keep = m => m[2] < b.r1 || m[0] > b.r2 || m[3] < b.c1 || m[1] > b.c2; s.cf = s.cf.filter(f => keep(f.rg)); s.merges = s.merges.filter(keep); if (what === "all") s.dv = s.dv.filter(f => keep(f.rg)) }
  });
}
/* เติมอัตโนมัติ: ตัวเลขต่อเนื่อง วัน เดือน และสูตร */
const SERIES = [["จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์", "อาทิตย์"], ["จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส.", "อา."], ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"], ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."], ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]];
function fillRange(src, dst, series = true) {
  const down = dst.r2 > src.r2;
  if (!down && dst.c2 <= src.c2) return;
  change(() => {
    const lanes = down ? [src.c1, src.c2] : [src.r1, src.r2], len = down ? src.r2 - src.r1 + 1 : src.c2 - src.c1 + 1, end = down ? Math.min(dst.r2, src.r1 + MAXR - 1) : dst.c2;
    for (let k = lanes[0]; k <= lanes[1]; k++) {
      const at = i => down ? [src.r1 + i, k] : [k, src.c1 + i], base = Array.from({ length: len }, (_, i) => cellAt(...at(i)));
      const ns = base.map(x => x && typeof x.v === "number" ? x.v : null), allNum = series && ns.every(v => v !== null) && len > 1;
      const list = series && base.every(x => x && typeof x.v === "string") && SERIES.find(l => base.every(x => l.includes(x.v)));
      const tail = series && len === 1 && base[0] && typeof base[0].v === "string" && base[0].v[0] !== "=" && /^(.*?)(\d+)$/.exec(base[0].v);
      const step = allNum ? (ns[len - 1] - ns[0]) / (len - 1) : 0;
      for (let i = len; i <= end - (down ? src.r1 : src.c1); i++) {
        const from = base[i % len], [r, c] = at(i);
        if (!from) { delete S().cells[r + "," + c]; continue }
        const x = clone(from);
        if (allNum) x.v = +(ns[0] + step * i).toPrecision(12);
        else if (list) x.v = list[(list.indexOf(base[len - 1].v) + i - len + 1) % list.length];
        else if (tail) x.v = tail[1] + String(+tail[2] + i).padStart(tail[2].length, "0");
        else if (typeof x.v === "string" && !x.t) x.v = X.shift(x.v, down ? i - i % len : 0, down ? 0 : i - i % len);
        S().cells[r + "," + c] = x;
      }
    }
  });
  select(dst.r1, dst.c1, dst.r2, dst.c2, true);
}
const fillDir = down => { const b = box(); if (down ? b.r2 === b.r1 : b.c2 === b.c1) { if (down ? !b.r1 : !b.c1) return; return fillRange({ r1: b.r1 - (down ? 1 : 0), c1: b.c1 - (down ? 0 : 1), r2: down ? b.r1 - 1 : b.r2, c2: down ? b.c2 : b.c1 - 1 }, b, false) } fillRange({ ...b, r2: down ? b.r1 : b.r2, c2: down ? b.c2 : b.c1 }, b, false) };
function fillSeries() { const b = box(), down = b.r2 - b.r1 >= b.c2 - b.c1; let n = 0; while (n < (down ? b.r2 - b.r1 : b.c2 - b.c1) && cellAt(down ? b.r1 + n + 1 : b.r1, down ? b.c1 : b.c1 + n + 1)) n++; const src = { ...b, r2: down ? b.r1 + n : b.r2, c2: down ? b.c2 : b.c1 + n }; if (!cellAt(b.r1, b.c1)) return H.alert("พิมพ์ค่าเริ่มต้น เลือกช่วงที่จะเติม แล้วสั่งอีกครั้ง"); if (n === 0 && typeof cellAt(b.r1, b.c1).v === "number") change(() => { const first = cellAt(b.r1, b.c1); for (let i = 1; i <= (down ? b.r2 - b.r1 : b.c2 - b.c1); i++) S().cells[(down ? b.r1 + i : b.r1) + "," + (down ? b.c1 : b.c1 + i)] = { ...clone(first), v: first.v + i } }); else fillRange(src, b) }

/* ---------- จัดรูปแบบ ---------- */
const fmt = patch => change(() => each(clamp(), (r, c) => { const x = edit(r, c), s = { ...x.s, ...patch }; for (const k in s) if (s[k] === undefined || s[k] === "" || s[k] === false) delete s[k]; x.s = s; if (!Object.keys(s).length) delete x.s; tidy(r, c) }));
const toggle = k => fmt({ [k]: !styleAt(sel.r, sel.c)[k] });
function numberFormat(nf) {
  change(() => each(clamp(), (r, c) => { const x = edit(r, c), s = { ...x.s }; delete s.dec; if (nf === "general") delete s.nf; else s.nf = nf; x.s = s; if (nf === "text" && typeof x.v === "number") x.v = String(x.v), x.t = 1; else if (nf !== "text" && x.t && typeof x.v === "string") { const p = X.parseInput(x.v); if (typeof p.v === "number") x.v = p.v, delete x.t } if (!Object.keys(s).length) delete x.s; tidy(r, c) }));
}
function decimals(d) {
  const b = clamp(); let numeric = false; each(b, (r, c) => { if (cellAt(r, c) && typeof eng.value(wb.active, r, c) === "number") numeric = true });
  if (!numeric) return H.toast("ใช้กับช่องที่เป็นตัวเลข");
  change(() => each(clamp(), (r, c) => { const v = cellAt(r, c) && eng.value(wb.active, r, c); if (typeof v !== "number") return; const x = edit(r, c), st = x.s || {}, now = st.dec ?? (show(r, c).split(".")[1] || "").replace(/[^\d๐-๙]/g, "").length; x.s = { ...st, dec: Math.max(0, Math.min(10, now + d)) } }));
}
function borders(kind) {
  change(() => { const b = clamp(); each(b, (r, c) => { const x = edit(r, c), s = { ...x.s }; let bd = s.bd || 0; if (kind === "none") bd = 0; else if (kind === "all") bd = 15; else { if ((kind === "out" || kind === "top") && r === b.r1) bd |= 1; if ((kind === "out" || kind === "right") && c === b.c2) bd |= 2; if ((kind === "out" || kind === "bottom" || kind === "double") && r === b.r2) bd |= kind === "double" ? 20 : 4; if ((kind === "out" || kind === "left") && c === b.c1) bd |= 8 } if (bd) s.bd = bd; else delete s.bd; x.s = s; if (!Object.keys(s).length) delete x.s; tidy(r, c) }) });
}
function merge(center, across) {
  const b = clamp(), s = S(), hits = s.merges.filter(m => !(m[2] < b.r1 || m[0] > b.r2 || m[3] < b.c1 || m[1] > b.c2));
  if (center === false || hits.length && center === "toggle") return change(() => { s.merges = s.merges.filter(m => !hits.includes(m)) });
  if (area() < 2 || across && b.c1 === b.c2) return H.toast("เลือกตั้งแต่สองช่องก่อน");
  change(() => {
    s.merges = s.merges.filter(m => !hits.includes(m));
    for (const [r1, r2] of across ? Array.from({ length: b.r2 - b.r1 + 1 }, (_, i) => [b.r1 + i, b.r1 + i]) : [[b.r1, b.r2]]) {
      const filled = []; for (let r = r1; r <= r2; r++) for (let c = b.c1; c <= b.c2; c++) if (cellAt(r, c)?.v != null) filled.push(cellAt(r, c));
      const first = filled[0] && clone(filled[0]);
      for (let r = r1; r <= r2; r++) for (let c = b.c1; c <= b.c2; c++) if (r !== r1 || c !== b.c1) { const x = cellAt(r, c); if (x) x.v = null, tidy(r, c) }
      if (first) S().cells[r1 + "," + b.c1] = first;
      if (center) { const x = edit(r1, b.c1); x.s = { ...x.s, al: "center", va: "middle" } }
      s.merges.push([r1, b.c1, r2, b.c2]);
    }
  });
}
const region = () => {
  /* ช่วงข้อมูลติดกันรอบช่องที่เลือก */
  const b = box(); if (b.r1 !== b.r2 || b.c1 !== b.c2) return clamp();
  const has = (r, c) => cellAt(r, c)?.v != null; let { r1, c1, r2, c2 } = b, grew = true;
  while (grew) { grew = false;
    const row = r => { for (let c = Math.max(0, c1 - 1); c <= c2 + 1; c++) if (has(r, c)) return true }, col = c => { for (let r = Math.max(0, r1 - 1); r <= r2 + 1; r++) if (has(r, c)) return true };
    if (r1 && row(r1 - 1)) r1--, grew = true; if (row(r2 + 1)) r2++, grew = true; if (c1 && col(c1 - 1)) c1--, grew = true; if (col(c2 + 1)) c2++, grew = true }
  return { r1, c1, r2, c2 };
};
function tableStyle(head, band) {
  const b = region();
  change(() => { each(b, (r, c) => { const x = edit(r, c), s = { ...x.s, bd: 15 }; delete s.bg; delete s.fc; if (r === b.r1) s.bg = head, s.fc = "#ffffff", s.b = true; else if ((r - b.r1) % 2 === 1) s.bg = band; x.s = s }); S().filter = { ...b, off: {} } });
}
const CELLSTYLES = [["ปกติ", {}], ["ดี", { bg: "#C6EFCE", fc: "#006100" }], ["แย่", { bg: "#FFC7CE", fc: "#9C0006" }], ["ปานกลาง", { bg: "#FFEB9C", fc: "#9C5700" }], ["หัวเรื่อง", { sz: 18, b: true, fc: "#1F4E79" }], ["หัวเรื่อง 1", { sz: 14, b: true, fc: "#1F4E79", bd: 4 }], ["ผลรวม", { b: true, bd: 21 }], ["หมายเหตุ", { bg: "#FFFFCC", bd: 15 }]];
const cellStyle = s => change(() => each(clamp(), (r, c) => { const x = edit(r, c), keep = x.s && x.s.nf ? { nf: x.s.nf } : {}; x.s = { ...keep, ...s }; if (!Object.keys(x.s).length) delete x.s; tidy(r, c) }));

/* ---------- ผลรวมอัตโนมัติ / ฟังก์ชัน ---------- */
function autosum(fn = "SUM") {
  const b = box(), isNum = (r, c) => typeof eng.value(wb.active, r, c) === "number";
  if (b.r1 === b.r2 && b.c1 === b.c2) {
    let r = b.r1 - 1; while (r >= 0 && !cellAt(r, b.c1)?.v && b.r1 - r < 3) r--;
    if (r >= 0 && isNum(r, b.c1)) { let top = r; while (top > 0 && isNum(top - 1, b.c1)) top--; return startEdit(`=${fn}(${A(top, b.c1)}:${A(r, b.c1)})`) }
    let c = b.c1 - 1; if (c >= 0 && isNum(b.r1, c)) { let left = c; while (left > 0 && isNum(b.r1, left - 1)) left--; return startEdit(`=${fn}(${A(b.r1, left)}:${A(b.r1, c)})`) }
    return startEdit(`=${fn}(`);
  }
  const d = clamp();
  change(() => { if (d.r1 === d.r2) return put(d.r1, d.c2 + 1, `=${fn}(${A(d.r1, d.c1)}:${A(d.r1, d.c2)})`); for (let c = d.c1; c <= d.c2; c++) { let any = false; for (let r = d.r1; r <= d.r2; r++) if (isNum(r, c)) any = true; if (any) put(d.r2 + 1, c, `=${fn}(${A(d.r1, c)}:${A(d.r2, c)})`) } });
}
const FUNCS = {
  "คณิตศาสตร์": [["SUM", "ผลรวม", "ช่วง"], ["SUMIF", "ผลรวมตามเงื่อนไข", "ช่วง,เกณฑ์,ช่วงรวม"], ["SUMIFS", "ผลรวมหลายเงื่อนไข", "ช่วงรวม,ช่วง,เกณฑ์"], ["SUMPRODUCT", "ผลรวมของผลคูณ", "ช่วง,ช่วง"], ["PRODUCT", "ผลคูณ", "ช่วง"], ["ROUND", "ปัดเศษ", "ค่า,ตำแหน่ง"], ["ROUNDUP", "ปัดขึ้น", "ค่า,ตำแหน่ง"], ["ROUNDDOWN", "ปัดลง", "ค่า,ตำแหน่ง"], ["INT", "จำนวนเต็ม", "ค่า"], ["MOD", "เศษจากการหาร", "ตัวตั้ง,ตัวหาร"], ["ABS", "ค่าสัมบูรณ์", "ค่า"], ["SQRT", "รากที่สอง", "ค่า"], ["POWER", "ยกกำลัง", "ฐาน,กำลัง"], ["RANDBETWEEN", "สุ่มจำนวนเต็ม", "ต่ำสุด,สูงสุด"]],
  "สถิติ": [["AVERAGE", "ค่าเฉลี่ย", "ช่วง"], ["AVERAGEIF", "ค่าเฉลี่ยตามเงื่อนไข", "ช่วง,เกณฑ์"], ["COUNT", "นับตัวเลข", "ช่วง"], ["COUNTA", "นับช่องที่มีค่า", "ช่วง"], ["COUNTBLANK", "นับช่องว่าง", "ช่วง"], ["COUNTIF", "นับตามเงื่อนไข", "ช่วง,เกณฑ์"], ["COUNTIFS", "นับหลายเงื่อนไข", "ช่วง,เกณฑ์"], ["MAX", "ค่าสูงสุด", "ช่วง"], ["MIN", "ค่าต่ำสุด", "ช่วง"], ["MEDIAN", "มัธยฐาน", "ช่วง"], ["MODE", "ฐานนิยม", "ช่วง"], ["STDEV", "ส่วนเบี่ยงเบนมาตรฐาน (ตัวอย่าง)", "ช่วง"], ["STDEVP", "ส่วนเบี่ยงเบนมาตรฐาน (ประชากร)", "ช่วง"], ["VAR", "ความแปรปรวน", "ช่วง"], ["RANK", "อันดับ", "ค่า,ช่วง"], ["LARGE", "ค่ามากลำดับที่", "ช่วง,ลำดับ"], ["SMALL", "ค่าน้อยลำดับที่", "ช่วง,ลำดับ"]],
  "ตรรกะ": [["IF", "ถ้า…แล้ว", "เงื่อนไข,จริง,เท็จ"], ["IFS", "หลายเงื่อนไข", "เงื่อนไข,ค่า,เงื่อนไข,ค่า"], ["IFERROR", "ค่าเมื่อผิดพลาด", "ค่า,ค่าแทน"], ["AND", "จริงทุกข้อ", "เงื่อนไข,เงื่อนไข"], ["OR", "จริงบางข้อ", "เงื่อนไข,เงื่อนไข"], ["NOT", "กลับค่า", "เงื่อนไข"]],
  "ข้อความ": [["CONCATENATE", "ต่อข้อความ", "ข้อความ,ข้อความ"], ["TEXTJOIN", "ต่อด้วยตัวคั่น", "ตัวคั่น,TRUE,ช่วง"], ["LEFT", "ตัดจากซ้าย", "ข้อความ,จำนวน"], ["RIGHT", "ตัดจากขวา", "ข้อความ,จำนวน"], ["MID", "ตัดกลาง", "ข้อความ,เริ่ม,จำนวน"], ["LEN", "ความยาว", "ข้อความ"], ["TRIM", "ตัดช่องว่างเกิน", "ข้อความ"], ["SUBSTITUTE", "แทนที่", "ข้อความ,เดิม,ใหม่"], ["TEXT", "จัดรูปแบบเป็นข้อความ", "ค่า,\"0.00\""], ["BAHTTEXT", "จำนวนเงินเป็นตัวอักษรไทย", "ค่า"], ["THAINUMSTRING", "เลขไทย", "ค่า"]],
  "ค้นหา": [["VLOOKUP", "ค้นหาแนวตั้ง", "ค่า,ตาราง,คอลัมน์,FALSE"], ["HLOOKUP", "ค้นหาแนวนอน", "ค่า,ตาราง,แถว,FALSE"], ["XLOOKUP", "ค้นหาแล้วคืนค่า", "ค่า,ช่วงค้น,ช่วงคืน"], ["INDEX", "ค่าตามตำแหน่ง", "ช่วง,แถว,คอลัมน์"], ["MATCH", "หาตำแหน่ง", "ค่า,ช่วง,0"], ["CHOOSE", "เลือกตามลำดับ", "ลำดับ,ค่า1,ค่า2"]],
  "การเงิน": [["PMT", "ค่างวดผ่อนชำระ", "อัตรา,จำนวนงวด,เงินต้น"], ["FV", "มูลค่าอนาคต", "อัตรา,จำนวนงวด,เงินต่องวด"], ["PV", "มูลค่าปัจจุบัน", "อัตรา,จำนวนงวด,เงินต่องวด"], ["NPV", "มูลค่าปัจจุบันสุทธิ", "อัตรา,กระแสเงิน"]],
  "ตรวจค่า": [["ISBLANK", "ช่องว่างหรือไม่", "ช่อง"], ["ISNUMBER", "เป็นตัวเลขหรือไม่", "ค่า"], ["ISTEXT", "เป็นข้อความหรือไม่", "ค่า"], ["ISERROR", "ผิดพลาดหรือไม่", "ค่า"]],
  "วันที่": [["TODAY", "วันนี้", ""], ["NOW", "วันและเวลาตอนนี้", ""], ["DATE", "สร้างวันที่", "ปี,เดือน,วัน"], ["YEAR", "ปี (ค.ศ.)", "วันที่"], ["MONTH", "เดือน", "วันที่"], ["DAY", "วัน", "วันที่"], ["WEEKDAY", "วันในสัปดาห์", "วันที่"]],
};
const useFn = f => { if (editor) { const n = editor.node, at = n.selectionStart; n.value = (n.value || "=") + (n.value ? n.value.slice(0, 0) : "") + f + "("; n.focus() } else startEdit("=" + f + "("); if (editor) fxIn.value = editor.node.value };
const fnMenu = (cat, anchor) => H.menu("xfn" + cat, [cat, ...FUNCS[cat].map(([f, d, a]) => ({ t: f, s: d + " (" + a + ")", go: () => useFn(f) }))], anchor);
const fnDialog = () => H.dialog("แทรกฟังก์ชัน", [["f", "ฟังก์ชัน", "SUM", Object.values(FUNCS).flat().map(([f, d, a]) => [f, f + " — " + d + " (" + a + ")"])]], [["ยกเลิก", null], ["ตกลง", v => useFn(v.f), true]]);

/* ---------- ข้อมูล: เรียง กรอง ---------- */
function looksHeader(b) { if (b.r2 <= b.r1) return false; let texts = 0, diff = false; for (let c = b.c1; c <= b.c2; c++) { const a = eng.value(wb.active, b.r1, c), n = eng.value(wb.active, b.r1 + 1, c); if (typeof a === "string") texts++; else if (a !== null && a !== "") return false; if (typeof a === "string" && typeof n !== "string" && n !== null) diff = true } return texts > 0 && (diff || !!styleAt(b.r1, b.c1).b || !!S().filter) }
function sortRows(keys, header, b = region()) {
  const from = b.r1 + (header ? 1 : 0); if (from >= b.r2) return;
  change(() => {
    const rows = []; for (let r = from; r <= b.r2; r++) { const row = [], vals = []; for (let c = b.c1; c <= b.c2; c++) row.push(cellAt(r, c)), vals.push(eng.value(wb.active, r, c)); rows.push({ r, row, vals }) }
    rows.sort((p, q) => { for (const [c, dir] of keys) { const a = p.vals[c - b.c1], z = q.vals[c - b.c1]; if (a === z) continue; if (a === null) return 1; if (z === null) return -1; const d = typeof a === "number" && typeof z === "number" ? a - z : typeof a === "number" ? -1 : typeof z === "number" ? 1 : String(a).localeCompare(String(z), "th", { numeric: true }); if (d) return d * dir } return p.r - q.r });
    rows.forEach((x, i) => x.row.forEach((cell, j) => { const k = (from + i) + "," + (b.c1 + j); if (!cell) return delete S().cells[k]; const y = clone(cell); if (typeof y.v === "string" && !y.t) y.v = X.shift(y.v, from + i - x.r, 0); S().cells[k] = y }));
  });
}
const quickSort = dir => { const b = region(), single = box().r1 === box().r2; sortRows([[single ? sel.c : b.c1, dir]], looksHeader(b), b) };
function sortDialog() {
  const b = region(), head = looksHeader(b), cols = Array.from({ length: b.c2 - b.c1 + 1 }, (_, i) => [String(b.c1 + i), "คอลัมน์ " + CN(b.c1 + i) + (head ? " · " + show(b.r1, b.c1 + i) : "")]), dirs = [["1", "น้อยไปมาก (ก→ฮ)"], ["-1", "มากไปน้อย (ฮ→ก)"]];
  H.dialog("เรียงลำดับ", [["head", "แถวแรกเป็นหัวตาราง", head], ["a", "เรียงตาม", cols[0][0], cols], ["ad", "ลำดับ", "1", dirs], ["b", "แล้วตาม", "", [["", "—"], ...cols]], ["bd", "ลำดับ", "1", dirs]], [["ยกเลิก", null], ["ตกลง", v => sortRows([[+v.a, +v.ad], ...(v.b === "" ? [] : [[+v.b, +v.bd]])], v.head, b), true]]);
}
function toggleFilter() { change(() => { if (S().filter) S().filter = null; else { const b = region(); S().filter = { ...b, off: {} } } }) }
function filterMenu(col, anchor) {
  const f = S().filter; if (!f) return;
  const values = [...new Set(Array.from({ length: f.r2 - f.r1 }, (_, i) => show(f.r1 + 1 + i, col)))].sort((a, b) => a.localeCompare(b, "th", { numeric: true }));
  const off = new Set(f.off[col] || []);
  const list = E("div", { className: "xflist" }, ...values.slice(0, 500).map(v => { const i = E("input", { type: "checkbox", checked: !off.has(v) }); i.dataset.v = v; return E("label", {}, i, v === "" ? "(ว่าง)" : v) }));
  const apply = () => { const no = [...list.querySelectorAll("input")].filter(i => !i.checked).map(i => i.dataset.v); H.closeMenu(); change(() => { if (no.length) S().filter.off[col] = no; else delete S().filter.off[col] }) };
  const btn = (t, go) => E("button", { type: "button", textContent: t, onclick: go });
  H.menu("xfilter" + col, [{ t: "เรียงจากน้อยไปมาก", go: () => sortRows([[col, 1]], true, f) }, { t: "เรียงจากมากไปน้อย", go: () => sortRows([[col, -1]], true, f) }, "-",
    E("div", { className: "xfbar" }, btn("เลือกทั้งหมด", () => list.querySelectorAll("input").forEach(i => i.checked = true)), btn("ไม่เลือกเลย", () => list.querySelectorAll("input").forEach(i => i.checked = false))), list, E("div", { className: "xfbar" }, btn("ตกลง", apply))], anchor);
}
function removeDup() {
  const b = region(), head = looksHeader(b);
  H.dialog("ลบรายการซ้ำ", [[null, "ช่วง " + A(b.r1, b.c1) + ":" + A(b.r2, b.c2)], ["head", "แถวแรกเป็นหัวตาราง", head]], [["ยกเลิก", null], ["ลบที่ซ้ำ", v => {
    let gone = 0;
    change(() => { const from = b.r1 + (v.head ? 1 : 0), seen = new Set(), keep = []; for (let r = from; r <= b.r2; r++) { const key = JSON.stringify(Array.from({ length: b.c2 - b.c1 + 1 }, (_, i) => show(r, b.c1 + i))); if (seen.has(key)) { gone++; continue } seen.add(key); keep.push([r, Array.from({ length: b.c2 - b.c1 + 1 }, (_, i) => cellAt(r, b.c1 + i))]) } for (let r = from; r <= b.r2; r++) for (let c = b.c1; c <= b.c2; c++) delete S().cells[r + "," + c]; keep.forEach(([r, row], i) => row.forEach((x, j) => { if (!x) return; const y = clone(x); if (typeof y.v === "string" && !y.t) y.v = X.shift(y.v, from + i - r, 0); S().cells[(from + i) + "," + (b.c1 + j)] = y })) });
    H.alert(gone ? "ลบรายการซ้ำ " + gone + " แถว" : "ไม่พบรายการซ้ำ");
  }, true]]);
}
function textToColumns() {
  H.dialog("ข้อความเป็นคอลัมน์", [["sep", "ตัวคั่น", ",", [[",", "จุลภาค ,"], [" ", "ช่องว่าง"], ["\t", "แท็บ"], [";", "อัฒภาค ;"], ["-", "ขีด -"], ["/", "ทับ /"]]]], [["ยกเลิก", null], ["ตกลง", v => { const b = clamp(), sep = v.sep || " "; change(() => { for (let r = b.r1; r <= b.r2; r++) { const x = cellAt(r, b.c1); if (!x || typeof x.v !== "string" || x.v[0] === "=") continue; x.v.split(sep === " " ? /\s+/ : sep).forEach((p, i) => put(r, b.c1 + i, p)) } }) }, true]]);
}
const DVT = { whole: "เป็นจำนวนเต็มตั้งแต่", decimal: "เป็นตัวเลขตั้งแต่", length: "มีความยาวตั้งแต่" };
function allowed(d, value) {
  if (d.list) return d.list.includes(value);
  const v = d.type === "length" ? value.length : X.parseInput(value).v;
  return typeof v === "number" && (d.type !== "whole" || Number.isInteger(v)) && v >= +d.a && v <= +d.b;
}
function validation() {
  const b = clamp(), now = S().dv.find(d => inBox({ r1: d.rg[0], c1: d.rg[1], r2: d.rg[2], c2: d.rg[3] }, sel.r, sel.c));
  const drop = () => { S().dv = S().dv.filter(d => d.rg[2] < b.r1 || d.rg[0] > b.r2 || d.rg[3] < b.c1 || d.rg[1] > b.c2) };
  H.dialog("การตรวจสอบข้อมูล", [["type", "อนุญาต", now ? now.type || "list" : "list", [["list", "เลือกจากรายการ"], ["whole", "จำนวนเต็ม"], ["decimal", "ตัวเลข"], ["length", "ความยาวข้อความ"]]], ["list", "รายการ (คั่นด้วย ,)", now?.list ? now.list.join(",") : ""], ["a", "ต่ำสุด", now?.a ?? ""], ["b", "สูงสุด", now?.b ?? ""], ["msg", "ข้อความเตือน", now?.msg || ""]], [["ลบกฎ", () => change(drop)], ["ตกลง", v => {
    const rule = { rg: [b.r1, b.c1, b.r2, b.c2] };
    if (v.type === "list") { rule.list = v.list.split(",").map(x => x.trim()).filter(Boolean); if (!rule.list.length) return H.alert("พิมพ์รายการก่อน") }
    else { rule.type = v.type; rule.a = X.parseInput(v.a).v; rule.b = X.parseInput(v.b).v; if (typeof rule.a !== "number" || typeof rule.b !== "number" || rule.a > rule.b) return H.alert("ใส่ค่าต่ำสุดและสูงสุดเป็นตัวเลข") }
    if (v.msg) rule.msg = v.msg;
    change(() => { drop(); S().dv.push(rule) });
  }, true]]);
}
function dvMenu(anchor) { const d = S().dv.find(d => d.list && inBox({ r1: d.rg[0], c1: d.rg[1], r2: d.rg[2], c2: d.rg[3] }, sel.r, sel.c)); if (d) H.menu("xdv", d.list.map(v => ({ t: v, go: () => change(() => put(sel.r, sel.c, v)) })), anchor) }

/* ---------- การจัดรูปแบบตามเงื่อนไข ---------- */
function cfAdd(type) {
  const b = clamp(), rg = [b.r1, b.c1, b.r2, b.c2], add = f => change(() => { S().cf.push({ rg, type, ...f }) });
  if (type === "scale" || type === "bar" || type === "dup" || type === "above" || type === "below") return add({});
  const fields = type === "top" || type === "bottom" ? [["a", "จำนวนรายการ", "10"]] : type === "between" ? [["a", "ตั้งแต่", ""], ["b", "ถึง", ""]] : [["a", type === "text" ? "ข้อความที่มี" : "ค่า", ""]];
  const colors = [["#FFC7CE|#9C0006", "พื้นแดงอ่อน"], ["#FFEB9C|#9C5700", "พื้นเหลือง"], ["#C6EFCE|#006100", "พื้นเขียว"]];
  H.dialog("จัดรูปแบบเมื่อ" + { top: "อยู่ในกลุ่มค่าสูงสุด", bottom: "อยู่ในกลุ่มค่าต่ำสุด", gt: "มากกว่า", lt: "น้อยกว่า", between: "อยู่ระหว่าง", eq: "เท่ากับ", text: "ข้อความมีคำ" }[type], [...fields, ["col", "รูปแบบ", colors[0][0], colors]], [["ยกเลิก", null], ["ตกลง", v => { if (v.a === "") return; const [bg, fc] = v.col.split("|"); add({ a: v.a, b: v.b, bg, fc }) }, true]]);
}

/* ---------- กราฟและรูป ---------- */
function chartData(o) {
  const s = wb.sheets.findIndex(x => x.name === o.sheet), at = s < 0 ? wb.active : s, [r1, c1, r2, c2] = o.rg, v = (r, c) => eng.value(at, r, c);
  const headRow = typeof v(r1, c2) === "string" && r2 > r1, labelCol = c2 > c1 && typeof v(headRow ? r1 + 1 : r1, c1) !== "number";
  const rows = []; for (let r = headRow ? r1 + 1 : r1; r <= Math.min(r2, r1 + 60); r++) rows.push(r);
  const series = []; for (let c = labelCol ? c1 + 1 : c1; c <= Math.min(c2, c1 + 8); c++) series.push({ name: headRow ? String(v(r1, c) ?? "") : CN(c), values: rows.map(r => { const x = v(r, c); return typeof x === "number" ? x : 0 }) });
  return { labels: rows.map((r, i) => labelCol ? String(v(r, c1) ?? "") : String(i + 1)), series };
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function chartSvg(o) {
  const { labels, series } = chartData(o), W = Math.round(o.w), Ht = Math.round(o.h), pie = o.type === "pie" || o.type === "donut", top = 30, bottom = 40, left = o.type === "bar" ? 80 : 46, right = 12, pw = W - left - right, ph = Ht - top - bottom;
  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 ${W} ${Ht}" font-family="Sarabun,sans-serif" font-size="11" fill="#333"><rect width="${W}" height="${Ht}" fill="#fff"/><text x="${W / 2}" y="19" text-anchor="middle" font-size="14" font-weight="700">${esc(o.title)}</text>`;
  const legend = names => { let x = 8; return names.map((n, i) => { const g = `<rect x="${x}" y="${Ht - 14}" width="9" height="9" fill="${PALETTE[i % 8]}"/><text x="${x + 13}" y="${Ht - 6}">${esc(n.slice(0, 16))}</text>`; x += 26 + Math.min(16, n.length) * 7; return g }).join("") };
  if (pie) {
    const vals = series[0]?.values.map(v => Math.max(0, v)) || [], sum = vals.reduce((a, b) => a + b, 0) || 1, cx = W / 2, cy = top + ph / 2, R = Math.max(10, Math.min(pw, ph) / 2);
    let a = -Math.PI / 2;
    vals.forEach((v, i) => { const e = a + v / sum * Math.PI * 2, p = t => (cx + R * Math.cos(t)).toFixed(1) + " " + (cy + R * Math.sin(t)).toFixed(1); out += v >= sum ? `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${PALETTE[i % 8]}"/>` : v ? `<path d="M${cx} ${cy}L${p(a)}A${R} ${R} 0 ${e - a > Math.PI ? 1 : 0} 1 ${p(e)}Z" fill="${PALETTE[i % 8]}" stroke="#fff"/>` : ""; if (v / sum > .04) out += `<text x="${cx + R * .65 * Math.cos((a + e) / 2)}" y="${cy + R * .65 * Math.sin((a + e) / 2)}" text-anchor="middle" fill="#fff" font-weight="700">${Math.round(v / sum * 100)}%</text>`; a = e });
    if (o.type === "donut") out += `<circle cx="${cx}" cy="${cy}" r="${R * .55}" fill="#fff"/>`;
    return out + legend(labels.slice(0, 8)) + "</svg>";
  }
  if (o.type === "scatter") {
    const xs = series.length > 1 ? series[0].values : labels.map((_, i) => i + 1), ys = series.length > 1 ? series.slice(1) : series;
    const span = v => { const a = Math.min(...v), z = Math.max(...v); return z > a ? [a, z] : [a - 1, z + 1] };
    const [x0, x1] = span(xs), [y0, y1] = span(ys.flatMap(s => s.values)), px = v => left + (v - x0) / (x1 - x0) * pw, py = v => top + ph - (v - y0) / (y1 - y0) * ph, fmt_ = v => (+v.toPrecision(6)).toLocaleString("en-US");
    for (let i = 0; i <= 4; i++) { const x = x0 + (x1 - x0) * i / 4, y = y0 + (y1 - y0) * i / 4; out += `<line x1="${left}" x2="${left + pw}" y1="${py(y)}" y2="${py(y)}" stroke="#ddd"/><text x="${left - 5}" y="${py(y) + 4}" text-anchor="end">${fmt_(y)}</text><text x="${px(x)}" y="${top + ph + 13}" text-anchor="middle">${fmt_(x)}</text>` }
    ys.forEach((s, k) => s.values.forEach((v, i) => { out += `<circle cx="${px(xs[i])}" cy="${py(v)}" r="4" fill="${PALETTE[k % 8]}"/>` }));
    return out + (ys.length > 1 ? legend(ys.map(s => s.name)) : "") + "</svg>";
  }
  const stack = o.type === "stack", sums = sign => labels.map((_, i) => series.reduce((t, s) => t + (Math.sign(s.values[i]) === sign ? s.values[i] : 0), 0));
  const all = stack ? [...sums(1), ...sums(-1)] : series.flatMap(s => s.values), max = Math.max(0, ...all), min = Math.min(0, ...all), step = (() => { const raw = (max - min || 1) / 5, p = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 5, 10].find(m => m * p >= raw) * p })();
  const hi = Math.ceil(max / step) * step || step, lo = Math.floor(min / step) * step, flip = o.type === "bar";
  const pos = v => flip ? left + (v - lo) / (hi - lo) * pw : top + ph - (v - lo) / (hi - lo) * ph;
  for (let v = lo; v <= hi + step / 2; v += step) { const t = +v.toPrecision(10); out += flip ? `<line x1="${pos(t)}" x2="${pos(t)}" y1="${top}" y2="${top + ph}" stroke="#ddd"/><text x="${pos(t)}" y="${top + ph + 13}" text-anchor="middle">${t.toLocaleString("en-US")}</text>` : `<line x1="${left}" x2="${left + pw}" y1="${pos(t)}" y2="${pos(t)}" stroke="#ddd"/><text x="${left - 5}" y="${pos(t) + 4}" text-anchor="end">${t.toLocaleString("en-US")}</text>` }
  const n = labels.length || 1, slot = (flip ? ph : pw) / n, bw = slot * .7 / (series.length || 1);
  labels.forEach((l, i) => { out += flip ? `<text x="${left - 5}" y="${top + slot * i + slot / 2 + 4}" text-anchor="end">${esc(l.slice(0, 12))}</text>` : `<text x="${left + slot * i + slot / 2}" y="${top + ph + 13}" text-anchor="middle">${esc(l.slice(0, Math.max(2, Math.floor(slot / 7))))}</text>` });
  series.forEach((s, k) => {
    if (o.type === "line") out += `<polyline fill="none" stroke="${PALETTE[k % 8]}" stroke-width="2.5" points="${s.values.map((v, i) => left + slot * i + slot / 2 + "," + pos(v)).join(" ")}"/>` + s.values.map((v, i) => `<circle cx="${left + slot * i + slot / 2}" cy="${pos(v)}" r="3" fill="${PALETTE[k % 8]}"/>`).join("");
    else if (o.type === "area") { const xy = s.values.map((v, i) => (left + slot * i + slot / 2) + "," + pos(v)); out += `<polygon fill="${PALETTE[k % 8]}" fill-opacity=".35" stroke="${PALETTE[k % 8]}" stroke-width="2" points="${left + slot / 2},${pos(0)} ${xy.join(" ")} ${left + slot * (s.values.length - 1) + slot / 2},${pos(0)}"/>` }
    else if (stack) s.values.forEach((v, i) => { const below = series.slice(0, k).reduce((t, q) => t + (Math.sign(q.values[i]) === Math.sign(v) ? q.values[i] : 0), 0); if (v) out += `<rect x="${left + slot * i + slot * .15}" y="${Math.min(pos(below), pos(below + v))}" width="${slot * .7}" height="${Math.abs(pos(below) - pos(below + v))}" fill="${PALETTE[k % 8]}"/>` });
    else s.values.forEach((v, i) => { const a = pos(Math.max(0, v)), z = pos(Math.min(0, v)); out += flip ? `<rect x="${Math.min(a, z)}" y="${top + slot * i + slot * .15 + bw * k}" width="${Math.abs(a - z)}" height="${bw}" fill="${PALETTE[k % 8]}"/>` : `<rect x="${left + slot * i + slot * .15 + bw * k}" y="${Math.min(a, z)}" width="${bw}" height="${Math.abs(a - z)}" fill="${PALETTE[k % 8]}"/>` });
  });
  return out + (series.length > 1 ? legend(series.map(s => s.name)) : "") + "</svg>";
}
const newId = () => "o" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
function addChart(type) {
  const b = region(); let any = false; each(b, (r, c) => { if (typeof eng.value(wb.active, r, c) === "number") any = true });
  if (!any) return H.alert("เลือกช่วงที่มีตัวเลขก่อนแทรกแผนภูมิ");
  const id = newId();
  change(() => { S().objs.push({ id, type, sheet: S().name, rg: [b.r1, b.c1, b.r2, b.c2], title: "ชื่อแผนภูมิ", x: (grid.scrollLeft + 80) / zoom, y: (grid.scrollTop + 60) / zoom, w: 440, h: 280 }) });
  pickedObj = id; paint();
}
/* ครอป หมุน พลิก รูปในตาราง: ทำเป็นรูปใหม่ เก็บของเดิมไว้คืนค่าระหว่างที่ยังเปิดอยู่ */
const origins = new Map();
function reshapePic(o, how) {
  const im = new Image();
  im.onload = () => {
    const make = crop => {
      const [l, t, r, b] = crop || [0, 0, 0, 0], sw = Math.max(1, im.width * (1 - l - r)), sh = Math.max(1, im.height * (1 - t - b)), turn = how === "left" || how === "right";
      const c = E("canvas", { width: Math.round(turn ? sh : sw), height: Math.round(turn ? sw : sh) }), g = c.getContext("2d");
      if (!o.clear) { g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height) } g.translate(c.width / 2, c.height / 2);
      if (turn) g.rotate(how === "right" ? Math.PI / 2 : -Math.PI / 2);
      g.scale(how === "flip" ? -1 : 1, how === "flipv" ? -1 : 1); if (how === "gray") g.filter = "grayscale(1)";
      g.drawImage(im, im.width * l, im.height * t, sw, sh, -sw / 2, -sh / 2, sw, sh);
      if (!origins.has(o.id)) origins.set(o.id, { src: o.src, w: o.w, h: o.h });
      change(() => { const x = S().objs.find(y => y.id === o.id); if (!x) return; x.src = o.clear ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", .9);
        if (turn) [x.w, x.h] = [x.h, x.w]; else if (how === "crop") { x.w = Math.max(40, x.w * (1 - l - r)); x.h = Math.max(30, x.h * (1 - t - b)) } });
    };
    how === "crop" ? xCrop(im, null, make) : make();
  };
  im.src = o.src;
}
/* สองนิ้วกางหรือหุบบนรูป/แผนภูมิ = ย่อขยาย */
let objPinch = null;
function pinchStart(e) {
  if (e.touches.length !== 2) return;
  const [a, b] = e.touches, node = (document.elementFromPoint((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2) || a.target).closest(".xobj");
  if (!node) return;
  const o = S().objs.find(x => x.id === node.dataset.obj); if (!o) return;
  e.preventDefault(); e.stopPropagation();
  objPinch = { o, node, w: o.w, h: o.h, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, before: snapshot(), moved: false };
}
function pinchMove(e) {
  if (!objPinch || e.touches.length < 2) return;
  e.preventDefault(); e.stopPropagation();
  const [a, b] = e.touches, f = Math.max(.2, Math.min(6, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / objPinch.d));
  objPinch.o.w = Math.max(60, objPinch.w * f); objPinch.o.h = Math.max(40, objPinch.h * f); objPinch.moved = true;
  /* ห้ามวาดใหม่ระหว่างแตะ: ถ้ากล่องเดิมถูกถอด เหตุการณ์สัมผัสจะหายไป */
  objPinch.node.style.width = objPinch.o.w + "px"; objPinch.node.style.height = objPinch.o.h + "px";
}
function pinchEnd(e) {
  if (!objPinch || e.touches.length) return;
  const p = objPinch; objPinch = null;
  if (p.moved) undo.push(p.before), redo = [], commit(), draw();
}

function objMenu(o, anchor) {
  const set = f => change(() => { f(S().objs.find(x => x.id === o.id)) }), drop = () => change(() => { S().objs = S().objs.filter(x => x.id !== o.id) });
  if (o.type === "img") return H.menu("xobj", ["รูปภาพ", { t: "✂ ครอปรูป…", go: () => reshapePic(o, "crop") }, { t: "หมุนซ้าย 90°", go: () => reshapePic(o, "left") }, { t: "หมุนขวา 90°", go: () => reshapePic(o, "right") }, { t: "พลิกซ้ายขวา", go: () => reshapePic(o, "flip") }, { t: "พลิกบนล่าง", go: () => reshapePic(o, "flipv") }, { t: "ขาวดำ", go: () => reshapePic(o, "gray") }, ...(origins.has(o.id) ? [{ t: "คืนรูปเดิม", go: () => { const was = origins.get(o.id); origins.delete(o.id); set(x => Object.assign(x, was)) } }] : []), { t: "ขยาย", go: () => set(x => { x.w *= 1.25; x.h *= 1.25 }) }, { t: "ย่อ", go: () => set(x => { x.w *= .8; x.h *= .8 }) }, { t: "ลบรูป", go: drop }], anchor);
  H.menu("xobj", ["แผนภูมิ", { t: "เปลี่ยนชื่อแผนภูมิ…", go: () => H.dialog("ชื่อแผนภูมิ", [["t", "ชื่อ", o.title]], [["ยกเลิก", null], ["ตกลง", v => set(x => x.title = v.t), true]]) },
    ...[["column", "คอลัมน์"], ["bar", "แท่งแนวนอน"], ["line", "เส้น"], ["pie", "วงกลม"], ["area", "พื้นที่"], ["donut", "โดนัท"], ["scatter", "กระจาย"], ["stack", "คอลัมน์เรียงซ้อน"]].map(([t, n]) => ({ t: n, on: o.type === t, go: () => set(x => x.type = t) })),
    { t: "ใช้ช่วงที่เลือกเป็นข้อมูล", s: A(box().r1, box().c1) + ":" + A(box().r2, box().c2), go: () => set(x => { const b = clamp(); x.rg = [b.r1, b.c1, b.r2, b.c2] }) }, { t: "ลบแผนภูมิ", go: drop }], anchor);
}
function addImage(file) {
  if (!file) return;
  const u = URL.createObjectURL(file), im = new Image();
  im.onload = () => { const k = Math.min(1, 1000 / Math.max(im.width, im.height)), c = E("canvas", { width: Math.round(im.width * k), height: Math.round(im.height * k) }), g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); const w = Math.min(360, c.width); change(() => { S().objs.push({ id: newId(), type: "img", src: c.toDataURL("image/jpeg", .85), x: (grid.scrollLeft + 60) / zoom, y: (grid.scrollTop + 40) / zoom, w, h: w * c.height / c.width }) }) };
  im.onerror = () => { URL.revokeObjectURL(u); H.alert("เปิดรูปไม่ได้") };
  im.src = u;
}

/* ---------- ข้อคิดเห็น ลิงก์ ---------- */
function note() { const r = sel.r, c = sel.c, now = cellAt(r, c)?.n || ""; H.dialog("ข้อคิดเห็น " + A(r, c), [["t", "ข้อความ", now]], [["ลบ", () => change(() => { const x = cellAt(r, c); if (x) delete x.n, tidy(r, c) })], ["บันทึก", v => change(() => { const x = edit(r, c); if (v.t) x.n = v.t; else delete x.n, tidy(r, c) }), true]]) }
function nextNote() { const list = Object.keys(S().cells).filter(k => S().cells[k].n).map(k => k.split(",").map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (!list.length) return H.toast("ไม่มีข้อคิดเห็น"); const p = list.find(([r, c]) => r > sel.r || r === sel.r && c > sel.c) || list[0]; select(...p); H.toast(cellAt(...p).n) }
function link() {
  const r = sel.r, c = sel.c, x = cellAt(r, c);
  H.dialog("ลิงก์ " + A(r, c), [["url", "ที่อยู่เว็บ", x?.link || "https://"], ["t", "ข้อความ", x ? source(r, c) : ""]], [["ลบลิงก์", () => change(() => { const y = cellAt(r, c); if (y) delete y.link, tidy(r, c) })], ["เปิด", v => { H.openLink(v.url) }], ["บันทึก", v => { let u = v.url; if (!u || u === "https://") return; if (!/^(https?:|mailto:)/i.test(u)) u = "https://" + u; change(() => { put(r, c, v.t || u); edit(r, c).link = u }) }, true]]);
}

/* ---------- ค้นหาและแทนที่ ---------- */
let finder;
function findPanel() {
  if (!finder) {
    finder = E("div", { className: "xfind", role: "dialog", ariaLabel: "ค้นหาและแทนที่" });
    finder.innerHTML = '<div class="h"><b>ค้นหาและแทนที่</b><button type="button" data-f="close" aria-label="ปิดการค้นหา">✕</button></div><input type="text" name="q" placeholder="ค้นหา" aria-label="ค้นหาในตาราง"><input type="text" name="w" placeholder="แทนที่ด้วย" aria-label="แทนที่ในตารางด้วย"><div class="n" role="status"></div><div class="b"><button type="button" data-f="next">ค้นหาถัดไป</button><button type="button" data-f="one">แทนที่</button><button type="button" data-f="all">แทนที่ทั้งหมด</button></div>';
    root.append(finder);
    const q = () => finder.querySelector("[name=q]").value, w = () => finder.querySelector("[name=w]").value, say = t => finder.querySelector(".n").textContent = t;
    const hits = () => { const t = q().toLowerCase(); return !t ? [] : Object.keys(S().cells).map(k => k.split(",").map(Number)).filter(([r, c]) => show(r, c).toLowerCase().includes(t) || source(r, c).toLowerCase().includes(t)).sort((a, b) => a[0] - b[0] || a[1] - b[1]) };
    const next = () => { const h = hits(); if (!h.length) return say("ไม่พบ"); const p = h.find(([r, c]) => r > sel.r || r === sel.r && c > sel.c) || h[0]; select(...p); say("พบ " + h.length + " ช่อง · " + A(...p)) };
    const rep = (r, c) => { const s = source(r, c), re = new RegExp(q().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"); if (!re.test(s)) return 0; put(r, c, s.replace(re, () => w())); return 1 };
    finder.onclick = e => { const a = e.target.closest("[data-f]")?.dataset.f; if (!a) return; if (a === "close") return void (finder.hidden = true); if (a === "next") return next(); if (a === "one") { if (q()) change(() => { rep(sel.r, sel.c) }); return next() } let n = 0; change(() => { for (const [r, c] of hits()) n += rep(r, c) }); say("แทนที่แล้ว " + n + " ช่อง") };
    finder.querySelectorAll("input").forEach(i => i.onkeydown = e => { e.stopPropagation(); if (e.key === "Enter") e.preventDefault(), next(); if (e.key === "Escape") finder.hidden = true });
  }
  finder.hidden = false; finder.querySelector("[name=q]").focus();
}

/* ---------- แผ่นงาน ---------- */
const sheetName = base => { let n = base, i = 2; while (wb.sheets.some(s => s.name.toLowerCase() === n.toLowerCase())) n = base.slice(0, 27) + " (" + i++ + ")"; return n };
function goSheet(i) { if (!pointing()) stopEdit(); wb.active = i; marks = new Set(); clipPos(); }
const clipPos = () => { sel = { r: 0, c: 0, r2: 0, c2: 0 }; extra = [0, 0]; grid.scrollTop = grid.scrollLeft = 0; draw() };
const addSheet = () => { change(() => { let n = wb.sheets.length + 1; while (wb.sheets.some(s => s.name === "Sheet" + n)) n++; wb.sheets.push(blankSheet("Sheet" + n)); wb.active = wb.sheets.length - 1 }); clipPos() };
function renameSheet() {
  const s = S();
  H.dialog("เปลี่ยนชื่อแผ่นงาน", [["n", "ชื่อ", s.name]], [["ยกเลิก", null], ["ตกลง", v => { const n = v.n.replace(/[\\/?*[\]:!']/g, "").slice(0, 31).trim(); if (!n || n === s.name) return; if (wb.sheets.some(x => x !== s && x.name.toLowerCase() === n.toLowerCase())) return H.alert("มีชื่อนี้แล้ว"); change(() => { const old = S().name; for (const sh of wb.sheets) { for (const k in sh.cells) { const x = sh.cells[k]; if (typeof x.v === "string" && !x.t) x.v = X.mapRefs(x.v, (p, t) => p) , x.v = renameRefs(x.v, old, n) } for (const o of sh.objs) if (o.sheet === old) o.sheet = n } S().name = n }) }, true]]);
}
const renameRefs = (f, old, n) => f[0] !== "=" ? f : "=" + X.lex(f.slice(1)).map(k => k.t === "ref" && k.sheet !== null && k.sheet.toLowerCase() === old.toLowerCase() ? (/^[A-Za-z_\u0E00-\u0E7F][\w\u0E00-\u0E7F]*$/.test(n) ? n : "'" + n + "'") + "!" + k.ref : k.x).join("");
function sheetMenu(anchor) {
  const i = wb.active;
  H.menu("xsheet", [{ t: "เปลี่ยนชื่อ…", go: renameSheet }, { t: "แทรกแผ่นงานใหม่", go: addSheet },
    { t: "ทำสำเนา", go: () => change(() => { const s = clone(S()); s.name = sheetName(s.name); s.objs.forEach(o => { o.id = newId(); if (o.sheet) o.sheet = s.name }); wb.sheets.splice(i + 1, 0, s); wb.active = i + 1 }) },
    { t: "ย้ายไปซ้าย", go: () => i && change(() => { wb.sheets.splice(i - 1, 0, ...wb.sheets.splice(i, 1)); wb.active = i - 1 }) }, { t: "ย้ายไปขวา", go: () => i < wb.sheets.length - 1 && change(() => { wb.sheets.splice(i + 1, 0, ...wb.sheets.splice(i, 1)); wb.active = i + 1 }) },
    { t: "สีแท็บ", go: () => H.dialog("สีแท็บ", [["c", "สี", S().color || "", [["", "ไม่มีสี"], ["#c00000", "แดง"], ["#ffc000", "ส้ม"], ["#00b050", "เขียว"], ["#0070c0", "น้ำเงิน"], ["#7030a0", "ม่วง"]]]], [["ตกลง", v => change(() => { S().color = v.c }), true]]) },
    { t: "ลบแผ่นงาน", go: () => { if (wb.sheets.length < 2) return H.alert("ต้องมีอย่างน้อยหนึ่งแผ่นงาน"); H.confirm("ลบแผ่นงาน " + S().name + "?", () => { change(() => { wb.sheets.splice(wb.active, 1); wb.active = Math.max(0, wb.active - 1) }); clipPos() }) } }], anchor);
}

/* ---------- ไปที่ / ติดตามสูตร ---------- */
const filledKeys = test => Object.keys(S().cells).map(k => k.split(",").map(Number)).filter(([r, c]) => test(cellAt(r, c), r, c)).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
function nextOf(list, none) { if (!list.length) return H.toast(none); select(...list.find(([r, c]) => r > sel.r || r === sel.r && c > sel.c) || list[0]) }
const isFormula = x => x && typeof x.v === "string" && !x.t && x.v[0] === "=" && x.v.length > 1;
function goTo() { H.dialog("ไปที่", [["a", "ช่องหรือช่วง เช่น B12 หรือ A1:C5", ""]], [["ยกเลิก", null], ["ไป", v => { const [a, z = a] = v.a.trim().toUpperCase().split(":"), p = X.parseAddr(a), q = X.parseAddr(z); if (p && q) select(p[0], p[1], q[0], q[1]); else H.alert("ที่อยู่ช่องไม่ถูกต้อง") }, true]]) }
function nextBlank() { const b = region(); for (let r = sel.r; r <= b.r2; r++) for (let c = r === sel.r ? sel.c + 1 : b.c1; c <= b.c2; c++) if (cellAt(r, c)?.v == null) return select(r, c); H.toast("ไม่มีช่องว่างถัดไปในช่วงข้อมูล") }
const refsOf = f => X.lex(f.slice(1)).filter(k => k.t === "ref");
function boxOfRef(ref) { const [a, z = a] = ref.replace(/\$/g, "").split(":"), p = X.parseAddr(a), q = X.parseAddr(z); return p && q ? { r1: Math.min(p[0], q[0]), c1: Math.min(p[1], q[1]), r2: Math.max(p[0], q[0]), c2: Math.max(p[1], q[1]) } : null }
function trace(down) {
  const found = new Set(), here = S().name.toLowerCase(), mine = k => k.sheet === null || k.sheet.toLowerCase() === here;
  if (down) filledKeys(x => isFormula(x) && refsOf(x.v).some(k => { const b = mine(k) && boxOfRef(k.ref); return b && inBox(b, sel.r, sel.c) })).forEach(([r, c]) => found.add(r + "," + c));
  else { const x = cellAt(sel.r, sel.c); if (!isFormula(x)) return H.toast("เลือกช่องที่เป็นสูตร"); for (const k of refsOf(x.v)) { const b = mine(k) && boxOfRef(k.ref); if (b) each({ ...b, r2: Math.min(b.r2, b.r1 + 499), c2: Math.min(b.c2, b.c1 + 49) }, (r, c) => found.add(r + "," + c)) } }
  marks = found; draw(); H.toast(found.size ? (down ? "ช่องที่ใช้ค่านี้: " : "ช่องต้นทาง: ") + found.size + " ช่อง" : "ไม่พบช่องที่เกี่ยวข้อง");
}
const nextError = () => nextOf(filledKeys((x, r, c) => X.isErr(eng.value(wb.active, r, c))), "ไม่พบสูตรที่ผิดพลาด");

/* ---------- ตารางสรุป สถิติ ค้นหาค่าเป้าหมาย นำเข้า CSV ---------- */
const quoted = n => /^[A-Za-z_\u0E00-\u0E7F][\w\u0E00-\u0E7F]*$/.test(n) ? n : "'" + n + "'";
const colRange = (name, c, r1, r2) => quoted(name) + "!$" + CN(c) + "$" + (r1 + 1) + ":$" + CN(c) + "$" + (r2 + 1);
function newSheet(base, fill, widths) {
  change(() => { const s = blankSheet(sheetName(base)); wb.sheets.push(s); wb.active = wb.sheets.length - 1; const set = (r, c, v, st) => { const p = typeof v === "number" ? { v } : X.parseInput(v); s.cells[r + "," + c] = { v: p.v, ...(p.t ? { t: 1 } : {}), ...(st ? { s: st } : {}) } }; fill(set, s); Object.assign(s.cw, widths) });
  clipPos();
}
const HEADST = { b: true, bg: "#DDEBF7", bd: 15 }, BODYST = { bd: 15 };
const colNames = (b, head) => Array.from({ length: b.c2 - b.c1 + 1 }, (_, i) => [String(b.c1 + i), head ? show(b.r1, b.c1 + i) || "คอลัมน์ " + CN(b.c1 + i) : "คอลัมน์ " + CN(b.c1 + i)]);
const PIVOTS = { sum: ["ผลรวม", "SUMIF"], count: ["จำนวนรายการ", "COUNTIF"], avg: ["ค่าเฉลี่ย", "AVERAGEIF"], max: ["ค่าสูงสุด", "MAXIFS"], min: ["ค่าต่ำสุด", "MINIFS"] };
function pivot() {
  const b = region(), head = looksHeader(b), from = b.r1 + (head ? 1 : 0);
  if (b.c2 <= b.c1 || b.r2 < from) return H.alert("เลือกตารางที่มีอย่างน้อยสองคอลัมน์ก่อน");
  const cols = colNames(b, head), src = S().name;
  H.dialog("สรุปข้อมูลตามกลุ่ม", [["g", "จัดกลุ่มตาม", cols[0][0], cols], ["v", "ค่าที่สรุป", cols[cols.length - 1][0], cols], ["f", "วิธีสรุป", "sum", Object.entries(PIVOTS).map(([k, x]) => [k, x[0]])]], [["ยกเลิก", null], ["สร้างตารางสรุป", o => {
    const g = +o.g, v = +o.v, [label, fn] = PIVOTS[o.f], keys = [...new Set(Array.from({ length: b.r2 - from + 1 }, (_, i) => show(from + i, g)).filter(x => x !== ""))].sort((x, y) => x.localeCompare(y, "th", { numeric: true }));
    if (!keys.length) return H.alert("คอลัมน์ที่จัดกลุ่มว่างเปล่า");
    const G = colRange(src, g, from, b.r2), V = colRange(src, v, from, b.r2), title = cols.find(c => +c[0] === g)[1], what = cols.find(c => +c[0] === v)[1];
    newSheet("สรุป", set => {
      set(0, 0, title, HEADST); set(0, 1, label + " " + what, HEADST);
      keys.slice(0, 480).forEach((k, i) => { const at = "A" + (i + 2); set(i + 1, 0, "'" + k, BODYST); set(i + 1, 1, o.f === "count" ? `=COUNTIF(${G},${at})` : o.f === "sum" || o.f === "avg" ? `=${fn}(${G},${at},${V})` : `=${fn}(${V},${G},${at})`, BODYST) });
      const n = Math.min(480, keys.length);
      if (o.f === "sum" || o.f === "count") set(n + 1, 0, "รวมทั้งหมด", { b: true, bd: 21 }), set(n + 1, 1, `=SUM(B2:B${n + 1})`, { b: true, bd: 21 });
    }, { 0: 150, 1: 150 });
  }, true]]);
}
function describe() {
  const b = region(), head = looksHeader(b), from = b.r1 + (head ? 1 : 0), src = S().name;
  const cols = colNames(b, head).filter(([c]) => { for (let r = from; r <= b.r2; r++) if (typeof eng.value(wb.active, r, +c) === "number") return true; return false });
  if (!cols.length) return H.alert("เลือกช่วงที่มีตัวเลขก่อน");
  const rows = [["จำนวน (n)", "COUNT"], ["ค่าเฉลี่ย", "AVERAGE"], ["มัธยฐาน", "MEDIAN"], ["S.D. (ตัวอย่าง n−1)", "STDEV"], ["ต่ำสุด", "MIN"], ["สูงสุด", "MAX"], ["ผลรวม", "SUM"]];
  newSheet("สถิติ", set => {
    set(0, 0, "สถิติพรรณนา", HEADST);
    cols.slice(0, 20).forEach(([c, name], i) => { set(0, i + 1, "'" + name, HEADST); rows.forEach(([, f], k) => set(k + 1, i + 1, `=${f}(${colRange(src, +c, from, b.r2)})`, f === "AVERAGE" || f === "STDEV" ? { ...BODYST, nf: "number2" } : BODYST)) });
    rows.forEach(([t], k) => set(k + 1, 0, t, BODYST));
  }, { 0: 170 });
}
function goalSeek() {
  H.dialog("ค้นหาค่าเป้าหมาย", [["set", "ช่องสูตร", A(sel.r, sel.c)], ["to", "ต้องการให้ได้ค่า", ""], ["by", "โดยเปลี่ยนช่อง", ""]], [["ยกเลิก", null], ["ค้นหา", v => {
    const s = X.parseAddr(v.set.trim().toUpperCase()), by = X.parseAddr(v.by.trim().toUpperCase()), to = X.parseInput(v.to).v;
    if (!s || !by || typeof to !== "number") return H.alert("กรอกที่อยู่ช่องและค่าเป้าหมายให้ครบ");
    if (!isFormula(cellAt(...s))) return H.alert("ช่องเป้าหมายต้องเป็นสูตร");
    const key = by[0] + "," + by[1], old = S().cells[key];
    if (isFormula(old)) return H.alert("ช่องที่จะเปลี่ยนต้องเป็นค่าคงที่ ไม่ใช่สูตร");
    const at = x => { S().cells[key] = { ...old, v: x }; const y = X.engine(wb).value(wb.active, ...s); return typeof y === "number" ? y - to : NaN };
    let x0 = typeof old?.v === "number" ? old.v : 0, f0 = at(x0), x1 = x0 ? x0 * 1.01 : 1, f1 = at(x1);
    for (let i = 0; i < 80 && Math.abs(f1) > 1e-7 && isFinite(f1); i++) { if (f1 === f0) { x1 += Math.abs(x1) + 1; f1 = at(x1); continue } const x2 = x1 - f1 * (x1 - x0) / (f1 - f0); x0 = x1; f0 = f1; x1 = x2; f1 = at(x1) }
    if (old) S().cells[key] = old; else delete S().cells[key];
    eng = X.engine(wb);
    if (!(Math.abs(f1) <= 1e-6 * Math.max(1, Math.abs(to)))) return H.alert("หาค่าที่ให้ผลตามเป้าหมายไม่ได้");
    const out = +x1.toPrecision(12);
    change(() => { const x = edit(...by); x.v = out; delete x.t });
    H.toast(v.by.trim().toUpperCase() + " = " + out);
  }, true]]);
}
function importCsv() {
  const input = E("input", { type: "file", accept: ".csv,.tsv,.txt,text/csv,text/plain", hidden: true });
  input.onchange = async () => {
    const f = input.files[0]; input.remove(); if (!f) return;
    if (f.size > 2e6) return H.alert("ไฟล์ใหญ่เกินไป (ไม่เกิน 2 MB)");
    const bytes = await f.arrayBuffer();
    let text; try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes) } catch (e) { text = new TextDecoder("windows-874").decode(bytes) }
    const first = text.split("\n")[0];
    if (first.includes("\t") && !first.includes(",")) text = text.split("\n").map(line => line.replace(/\r$/, "").split("\t").map(x => '"' + x.replace(/"/g, '""') + '"').join(",")).join("\n");
    const cells = fromCsv(text).sheets[0].cells, at = { r: sel.r, c: sel.c };
    const put_ = () => change(() => { for (const k in cells) { const [r, c] = k.split(",").map(Number); if (at.r + r < MAXR && at.c + c < MAXC) S().cells[(at.r + r) + "," + (at.c + c)] = cells[k] } });
    if (Object.keys(cells).some(k => { const [r, c] = k.split(",").map(Number); return cellAt(at.r + r, at.c + c)?.v != null })) H.confirm("มีข้อมูลอยู่ในบริเวณที่จะนำเข้า เขียนทับ?", put_); else put_();
  };
  document.body.append(input); input.click();
}

/* ---------- หัวท้ายกระดาษ หัวตารางซ้ำ ตัวแบ่งหน้า ---------- */
function headerFooter() { H.dialog("หัวกระดาษและท้ายกระดาษ", [["h", "หัวกระดาษ", wb.page.header || ""], ["f", "ท้ายกระดาษ ({หน้า} = เลขหน้า)", wb.page.footer || ""]], [["ยกเลิก", null], ["ตกลง", v => page({ header: v.h.trim(), footer: v.f.trim() }), true]]) }
const pageBreak = () => { const r = sel.r; if (!r) return H.toast("เลือกแถวที่ 2 ลงไป"); const had = (S().brk || []).includes(r); change(() => { S().brk = had ? S().brk.filter(x => x !== r) : [...(S().brk || []), r] }); H.toast(had ? "เอาตัวแบ่งหน้าออกแล้ว" : "ขึ้นหน้าใหม่ที่แถว " + (r + 1)) };
const zoomToSel = () => { const b = box(), w = (X1[Math.min(b.c2, nC - 1)] - X0[b.c1]) / zoom, h = (Y1[Math.min(b.r2, nR - 1)] - Y0[b.r1]) / zoom; if (w > 0 && h > 0) setZoom(Math.min((grid.clientWidth - 12) / w, (grid.clientHeight - 12) / h)); reveal(b.r1, b.c1) };
const hideSheet = () => { if (wb.sheets.filter(s => !s.hidden).length < 2) return H.alert("ต้องเหลือแผ่นงานที่มองเห็นอย่างน้อยหนึ่งแผ่น"); change(() => { S().hidden = true; wb.active = wb.sheets.findIndex(s => !s.hidden) }); clipPos() };
function showSheets() { const list = wb.sheets.map((s, i) => [s, i]).filter(([s]) => s.hidden); if (!list.length) return H.toast("ไม่มีแผ่นงานที่ซ่อนอยู่"); H.dialog("เลิกซ่อนแผ่นงาน", [["i", "แผ่นงาน", String(list[0][1]), list.map(([s, i]) => [String(i), s.name])]], [["ยกเลิก", null], ["แสดง", v => { change(() => { delete wb.sheets[+v.i].hidden; wb.active = +v.i }); clipPos() }, true]]) }
const hideLines = isCol => change(() => { const b = box(); for (let i = isCol ? b.c1 : b.r1; i <= (isCol ? Math.min(b.c2, b.c1 + 49) : Math.min(b.r2, b.r1 + 499)); i++) (isCol ? S().cw : S().rh)[i] = 0 });
const protect = () => { const on = !S().lock; change(() => { if (on) S().lock = true; else delete S().lock }); H.toast(on ? "ป้องกันแผ่นงานแล้ว (ไม่มีรหัสผ่าน)" : "เลิกป้องกันแล้ว") };

/* ---------- พิมพ์ / CSV ---------- */
function csv() {
  const [ur, uc] = X.used(S());
  return Array.from({ length: ur }, (_, r) => Array.from({ length: uc }, (_, c) => { const t = show(r, c); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t }).join(",")).join("\r\n");
}
function fromCsv(t) {
  const d = blank(), s = d.sheets[0]; let r = 0, c = 0, v = "", q = false;
  t = t.replace(/^\uFEFF/, "");
  const end = () => { if (v !== "" && r < MAXR && c < MAXC) { const p = X.parseInput(v[0] === "=" ? "'" + v : v); s.cells[r + "," + c] = { v: p.v, ...(p.t ? { t: 1 } : {}), ...(p.nf ? { s: { nf: p.nf } } : {}) } } v = "" };
  for (let i = 0; i < t.length; i++) { const ch = t[i]; if (q) { if (ch === '"') { if (t[i + 1] === '"') v += '"', i++; else q = false } else v += ch } else if (ch === '"' && !v) q = true; else if (ch === ",") end(), c++; else if (ch === "\n") end(), r++, c = 0; else if (ch !== "\r") v += ch }
  end(); return d;
}
function print() {
  stopEdit(); const s = S(), p = wb.page, m = split(wb.active), hide = hiddenRows();
  const keepZoom = zoom; zoom = 1; measure(); cfMap = cfStyles();
  const has = ([r0, c0, r1, c1]) => Object.keys(s.cells).some(key => { const [r, c] = key.split(",").map(Number); return r >= r0 && r <= r1 && c >= c0 && c <= c1 });
  const all = pagesOf(wb.active), filled = all.filter(has), tables = (filled.length ? filled : all.slice(0, 1)).map(([r0, c0, r1, c1]) => {
    const table = E("table", { className: "xprint" + (p.gridlines ? " lines" : "") });
    let width = 0; for (let c = c0; c <= c1; c++) width += m.cw(c);
    table.append(E("colgroup", {}, ...(p.headings ? [E("col", { style: "width:36px" })] : []), ...Array.from({ length: c1 - c0 + 1 }, (_, i) => E("col", { style: "width:" + m.cw(c0 + i) + "px" }))));
    if (p.headings) table.append(E("tr", {}, E("th"), ...Array.from({ length: c1 - c0 + 1 }, (_, i) => E("th", { textContent: CN(c0 + i) }))));
    const rows = [...Array.from({ length: p.titles && r0 >= p.titles ? p.titles : 0 }, (_, i) => i), ...Array.from({ length: r1 - r0 + 1 }, (_, i) => r0 + i)];
    for (const r of rows) {
      if (hide.has(r) || s.rh[r] === 0) continue;
      const tr = E("tr", { style: "height:" + (s.rh[r] ?? DH) + "px" }, ...(p.headings ? [E("th", { textContent: r + 1 })] : []));
      for (let c = c0; c <= c1; c++) {
        const g = mergeAt(r, c);
        /* ช่องผสานที่เริ่มจากหน้าก่อน พิมพ์เป็นช่องว่าง */
        if (g && (g[0] < r0 || g[1] < c0)) { tr.append(E("td")); continue }
        if (g && (g[0] !== r || g[1] !== c)) continue;
        const node = cellNode(r, c, g), td = E("td"); if (g) td.rowSpan = Math.min(g[2], r1) - g[0] + 1, td.colSpan = Math.min(g[3], c1) - g[1] + 1;
        for (const k of ["fontWeight", "fontStyle", "textDecoration", "textDecorationStyle", "fontSize", "fontFamily", "paddingLeft", "paddingRight", "textAlign", "borderTop", "borderRight", "borderBottom", "borderLeft", ...(p.bw ? [] : ["color", "backgroundColor"])]) if (node.style[k]) td.style[k] = node.style[k];
        td.style.verticalAlign = styleAt(r, c).va || "bottom"; td.style.whiteSpace = styleAt(r, c).wrap ? "pre-wrap" : "nowrap"; if (styleAt(r, c).rot) td.append(node.querySelector("span")); else td.textContent = show(r, c); tr.append(td);
      }
      table.append(tr);
    }
    table.style.width = width + (p.headings ? 36 : 0) + "px"; if (m.k !== 1) table.style.zoom = m.k;
    return table;
  });
  const pagesOut = tables.map((t, i) => {
    const line = v => E("div", { style: "text-align:center;font-size:12px;height:" + DH + "px", textContent: v.replace(/\{หน้า\}/g, i + 1).replace(/\{ทั้งหมด\}/g, tables.length) });
    const box_ = E("div", {}, ...(p.header ? [line(p.header)] : []), t, ...(p.footer ? [line(p.footer)] : []));
    if (i < tables.length - 1) box_.style.breakAfter = "page";
    return box_;
  });
  zoom = keepZoom; draw();
  const charts = E("div", {}, ...s.objs.map(o => { const n = E("div", { style: `width:${o.w}px;height:${o.h}px;page-break-inside:avoid;margin-top:8px` }); if (o.type === "img") n.append(E("img", { src: o.src, style: "width:100%;height:100%" })); else n.innerHTML = chartSvg(o); return n }));
  const { W, H: Hh, margin } = m;
  document.getElementById("printbox")?.remove();
  const sheetBox = E("div", { id: "printbox" }, E("style", { textContent: `@page{size:${W}px ${Hh}px;margin:${margin}px}` }), ...pagesOut, charts);
  sheetBox.style.cssText = "font-family:Sarabun,sans-serif;white-space:normal";
  document.body.append(sheetBox); document.body.classList.add("printing");
  const done = () => { sheetBox.remove(); document.body.classList.remove("printing") };
  addEventListener("afterprint", done, { once: true }); setTimeout(() => window.print(), 50); setTimeout(done, 60000);
}

/* ---------- แถบคำสั่ง ---------- */
const IC = { shop: "M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0M9.5 20v-6h5v6", indin: "M4 5h16M12 10h8M12 14h8M4 19h16M4 9l4 3-4 3", indout: "M4 5h16M12 10h8M12 14h8M4 19h16M8 9l-4 3 4 3", rotate: "M5 19L19 5M9 5H5v4M8 20l12-12", goto: "M4 12h12M12 7l5 5-5 5M20 4v16", pivot: "M4 4h16v16H4zM4 9h16M9 9v11M13 13h4M13 17h4", area_: "M4 20V12l5-5 4 4 7-6v15z", donut: "M12 3a9 9 0 100 18 9 9 0 100-18M12 8a4 4 0 100 8 4 4 0 100-8M12 3v5M19 17l-4-3", scatter: "M4 4v16h16M8 15h.01M11 11h.01M15 13h.01M18 7h.01M13 7h.01", stack: "M4 20h16M7 20v-6h4v6M7 14V9h4v5M14 20v-9h4v9M14 11V5h4v6", headfoot: "M5 3h14v18H5zM5 7h14M5 17h14", titles: "M4 4h16v16H4zM4 9h16M8 6.5h8M9 13l3-2 3 2M12 11v6", brk: "M6 3v6h12V3M6 21v-6h12v6M3 12h2M8 12h2M14 12h2M19 12h2", scale: "M4 14v6h6M4 20l7-7M20 10V4h-6M20 4l-7 7", bw: "M12 3a9 9 0 100 18 9 9 0 100-18M12 3v18M12 8h7M12 12h9M12 16h7", traceup: "M12 20V5M6 11l6-6 6 6M5 21h14", tracedown: "M12 4v15M6 13l6 6 6-6M5 3h14", traceoff: "M6 6l12 12M18 6L6 18", errnext: "M12 4l9 16H3zM12 10v5M12 18h.01", csvin: "M6 3h9l4 4v14H6zM12 10v7M9 14l3 3 3-3", goal: "M12 3a9 9 0 100 18 9 9 0 100-18M12 8a4 4 0 100 8 4 4 0 100-8M12 12h.01", describe: "M4 20h16M6 17c3 0 3-11 6-11s3 11 6 11M12 9v8", noteprev: "M4 5h16v11H9l-5 4zM14 8l-3 3 3 3", lock: "M6 11h12v10H6zM8 11V8a4 4 0 018 0v3M12 15v3", zoomsel: "M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M9 9h6v6H9z", hidesheet: "M3 12s3-6 9-6 9 6 9 6-3 6-9 6-9-6-9-6M4 4l16 16", showsheet: "M3 12s3-6 9-6 9 6 9 6-3 6-9 6-9-6-9-6M12 9.5a2.5 2.5 0 100 5 2.5 2.5 0 100-5", undo: "M9 7H5V3M5 7c3-3 9-4 12 0s2 10-3 12H8", redo: "M15 7h4V3M19 7c-3-3-9-4-12 0s-2 10 3 12h6", paste: "M9 4h6v3H9zM9 5H5v16h14V5h-4", cut: "M6 6a2 2 0 104 0 2 2 0 10-4 0M6 18a2 2 0 104 0 2 2 0 10-4 0M10 7l10 10M10 17L20 7", copy: "M8 8h12v13H8zM4 16V3h12", brush: "M4 4h13v5H4zM17 6h3v6h-9v3M9 15h4v6H9z", wrap: "M4 6h16M4 12h13a3 3 0 010 6h-4M16 15l-3 3 3 3M4 18h5", merge: "M3 5h18v14H3zM7 12h10M9 10l-2 2 2 2M15 10l2 2-2 2", borders: "M4 4h16v16H4zM12 4v16M4 12h16", left: "M4 6h16M4 10h10M4 14h16M4 18h10", center: "M4 6h16M7 10h10M4 14h16M7 18h10", right: "M4 6h16M10 10h10M4 14h16M10 18h10", top: "M4 4h16M12 20V9M8 13l4-4 4 4", middle: "M4 12h16M12 3v6M9 6l3 3 3-3M12 21v-6M9 18l3-3 3 3", bottom: "M4 20h16M12 4v11M8 11l4 4 4-4", search: "M10 4a6 6 0 100 12 6 6 0 000-12zM15 15l5 5", new: "M6 3h9l4 4v14H6zM12 11v6M9 14h6", open: "M3 6h7l2 2h9v11H3z", save: "M4 4h13l3 3v13H4zM8 4v5h8V4M8 20v-6h8v6", down: "M12 4v11M7 11l5 5 5-5M5 20h14", print: "M7 9V3h10v6M7 17H4V9h16v8h-3M7 14h10v7H7z", cloud: "M7 18a4 4 0 010-8 6 6 0 0111 1 3.5 3.5 0 01-1 7z", table: "M4 5h16v14H4zM4 10h16M4 14h16M10 5v14", image: "M3 5h18v14H3zM3 17l5-5 4 4 3-3 6 6", column: "M5 20V11M11 20V5M17 20v-7M3 20h18", bar: "M4 6h11M4 12h16M4 18h8", line: "M3 17l6-7 4 4 8-9", pie: "M12 3a9 9 0 109 9h-9zM15 2a7 7 0 017 7h-7z", link: "M10 14a4 4 0 006 0l3-3a4 4 0 00-6-6l-1 1M14 10a4 4 0 00-6 0l-3 3a4 4 0 006 6l1-1", comment: "M4 5h16v11H10l-5 4v-4H4z", sort: "M7 4v16M3 16l4 4 4-4M14 6h7M14 11h5M14 16h3", filter: "M3 5h18l-7 8v6l-4-2v-4z", help: "M12 21a9 9 0 100-18 9 9 0 000 18zM9.5 9a2.5 2.5 0 115 0c0 2-2.500 2-2.500 4M12 17h.01", fx: "M14 4c-3 0-3 3-3.5 6L10 17c-.5 3-2 3-4 3M7 10h8M14 13l6 7M20 13l-6 7", sum: "M17 7V4H6l7 8-7 8h11v-3", xlsx: "M6 3h9l4 4v14H6zM9 11l6 7M15 11l-6 7", csv: "M6 3h9l4 4v14H6zM9 12h1M12 12h4M9 15h1M12 15h4M9 18h1M12 18h4", gpull: "M7 15a4 4 0 010-8 6 6 0 0111 1 3.5 3.5 0 010 7M12 11v10M9 18l3 3 3-3", copyfile: "M4 4h11l3 3v4M4 4v13h7M8 4v4h6V4M13 13h8v8h-8zM17 15v4M15 17h4", cond: "M3 4h18v16H3zM6 8h11M6 12h5M6 16h8", palette: "M12 3a9 9 0 100 18c2 0 2-1.5 1-3s0-3 2-3h3c2 0 3-1 3-3 0-5-4-9-9-9zM7 11h.01M10 7h.01M15 7h.01", cellfmt: "M3 9V5h4M17 5h4v4M21 15v4h-4M7 19H3v-4M8 9h8v6H8z", insert: "M4 4h16v16H4zM12 8v8M8 12h8", remove: "M4 4h16v16H4zM8 12h8", eraser: "M4 16l9-9 6 6-7 7H8zM9 11l6 6M12 20h8", filldown: "M6 3h12v5H6zM12 10v10M8 16l4 4 4-4", bucket: "M4 11l7-7 7 7-7 7zM4 11h14M20 15s2 2.5 2 4a2 2 0 11-4 0c0-1.5 2-4 2-4z", margins: "M4 3h16v18H4zM8 3v18M16 3v18M4 7h16M4 17h16", orient: "M3 3h9v14H3zM12 11h9v10h-9z", paper: "M6 3h9l4 4v14H6zM15 3v4h4", area: "M3 7V3h4M10 3h4M17 3h4v4M21 10v4M21 17v4h-4M14 21h-4M7 21H3v-4M3 14v-4M8 8h8v8H8z", fitw: "M3 4v16M21 4v16M7 12h10M10 9l-3 3 3 3M14 9l3 3-3 3", gridprint: "M4 4h16v16H4zM4 9h16M4 15h16M9 4v16M15 4v16", headprint: "M4 4h16v16H4zM4 9h16M9 4v16", calendar: "M4 6h16v15H4zM4 11h16M8 3v5M16 3v5M8 15h3v3H8z", omega: "M5 19h5v-2a6 6 0 114 0v2h5", fmath: "M4 7h6M7 4v6M14 7h6M5 14l5 5M10 14l-5 5M14 15h6M14 19h6", fstat: "M3 20h18M4 19c4 0 5-14 8-14s4 14 8 14M12 7v13", flogic: "M12 3v5M12 8l-6 6v7M12 8l6 6v7M4 18l2 3 2-3M16 18l2 3 2-3", ftext: "M5 7V4h14v3M12 4v16M9 20h6", flookup: "M3 4h15v5H3zM3 9v11h8M16 12a4 4 0 100 8 4 4 0 000-8zM19 19l3 3", fdate: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l4 2", showf: "M4 4h16v16H4zM8 10h8M8 14h8", recalc: "M20 11a8 8 0 00-14-5L4 8M4 4v4h4M4 13a8 8 0 0014 5l2-2M20 20v-4h-4", asc: "M7 4v16M3 16l4 4 4-4M14 6h3M14 12h5M14 18h8", desc: "M7 4v16M3 16l4 4 4-4M14 6h8M14 12h5M14 18h3", sortcustom: "M4 6h10M18 6h2M16 4v4M4 12h4M12 12h8M10 10v4M4 18h12M20 18h.01M18 16v4", sortfilter: "M7 20V4M3 8l4-4 4 4M17 4v16M13 16l4 4 4-4", unfilter: "M3 5h14l-6 7v7l-3-2v-5zM16 14l6 6M22 14l-6 6", textcols: "M3 5h7v14H3zM14 5h7v14h-7zM7 12h10M14 9l3 3-3 3", dedupe: "M3 4h12v4H3zM3 11h12v4H3zM3 19h8M15 16l6 6M21 16l-6 6", validate: "M4 4h16v16H4zM7 12l4 4 6-7", notenext: "M4 5h16v11H10l-5 4v-4H4zM8 10h8M13 7l3 3-3 3", noteclear: "M4 5h16v11H10l-5 4v-4H4zM9 8l6 5M15 8l-6 5", stats: "M4 4h16v16H4zM8 16v-4M12 16V8M16 16v-6", speak: "M4 9v6h4l5 5V4L8 9zM16 8a5 5 0 010 8M18.5 5a9 9 0 010 14", vgrid: "M4 8h16M4 16h16M8 4v16M16 4v16", vfbar: "M3 7h18v10H3zM7 10l4 4M11 10l-4 4M14 12h4", vheads: "M4 4h16v16H4zM4 9h16M9 4v16M5.5 5.5h2v2h-2z", zoomout: "M10 4a6 6 0 100 12 6 6 0 000-12zM15 15l5 5M7 10h6", zoomin: "M10 4a6 6 0 100 12 6 6 0 000-12zM15 15l5 5M7 10h6M10 7v6", zoom100: "M3 9l2-2v10M9 7h4v10H9zM17 7h4v10h-4z", freeze: "M12 3v18M4 7.5l16 9M20 7.5l-16 9M9 4l3 2 3-2M9 20l3-2 3 2", about: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v6M12 7.5h.01", vnav: "M4 4h16v16H4zM10 4v16M6 8h2M6 12h2" };
const icon = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg>`;
/* b(คำสั่ง, ชื่อ, ไอคอน/ตัวอักษร, แบบ) */
const b = (cmd, title, face, cls = "") => `<button type="button" data-x="${cmd}" title="${title}" aria-label="${title}" class="${cls}">${IC[face] ? icon(face) : face}${cls.includes("big") || cls.includes("small") ? `<span>${title}</span>` : ""}</button>`;
const sel_ = (cmd, title, options, cls = "") => `<select ${cmd === "font" ? "data-fonts " : ""}data-x="${cmd}" aria-label="${title}" title="${title}" class="${cls}"><option value="" hidden>${title}</option>${options.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select>`;
const grp = (name, ...inner) => `<div class="xg" role="group" aria-label="${name}"><div class="xr">${inner.join("")}</div><span>${name}</span></div>`;
const two = (a, z) => `<div class="xtwo"><div>${a}</div><div>${z}</div></div>`;
const col = (...x) => `<div class="xcol">${x.join("")}</div>`;
const PANES = {
  /* เมนูไฟล์เป็นแถบแนวตั้งด้านซ้ายแบบเดียวกับเอกสารข้อความ */
  file: () => [b("new", "สร้างใหม่", "new", "big"), b("open", "เปิด", "open", "big"), b("save", "บันทึก", "save", "big"), b("copyfile", "บันทึกสำเนา", "copyfile", "big"), b("xlsx", "ส่งออก .xlsx", "xlsx", "big"), b("csv", "ส่งออก .csv", "csv", "big"), b("print", "พิมพ์ / PDF", "print", "big"), "<hr>", b("gopen", "เปิดใน Google ชีต", "cloud", "big"), b("gpull", "ดึงการแก้ไขกลับ", "gpull", "big")].join(""),
  home: () => grp("คลิปบอร์ด", col(b("undo", "เลิกทำ", "undo"), b("redo", "ทำซ้ำ", "redo")), col(b("paste", "วาง", "paste", "big"), b("pasteMenu", "วางแบบพิเศษ", "▾", "arr")), col(b("cut", "ตัด", "cut", "small"), b("copy", "คัดลอก", "copy", "small"), b("painter", "คัดลอกรูปแบบ", "brush", "small"))) +
    grp("ฟอนต์", two(sel_("font", "แบบอักษร", FONTS.map(f => [f, f]), "wide") + sel_("size", "ขนาด", SIZES.map(n => [n, n])) + b("grow", "เพิ่มขนาดอักษร", "A▲") + b("shrink", "ลดขนาดอักษร", "A▼"), b("b", "ตัวหนา", "<b>B</b>") + b("i", "ตัวเอียง", "<i>I</i>") + b("u", "ขีดเส้นใต้", "<u>U</u>") + b("du", "ขีดเส้นใต้คู่", '<u style="text-decoration-style:double">U</u>') + b("st", "ขีดฆ่า", "<s>S</s>") + b("borders", "เส้นขอบ", "borders") + b("bordersMenu", "เลือกเส้นขอบ", "▾", "arr") + b("fill", "สีเติม", icon("bucket") + '<em data-c="bg"></em>', "color") + b("fillMenu", "เลือกสีเติม", "▾", "arr") + b("ink", "สีอักษร", '<b>ก</b><em data-c="fc"></em>', "color") + b("inkMenu", "เลือกสีอักษร", "▾", "arr"))) +
    grp("การจัดแนว", two(b("va-top", "ชิดบน", "top") + b("va-middle", "กึ่งกลางแนวตั้ง", "middle") + b("va-bottom", "ชิดล่าง", "bottom") + b("indOut", "ลดการเยื้อง", "indout") + b("indIn", "เพิ่มการเยื้อง", "indin") + b("rotMenu", "การวางแนวข้อความ", "rotate") + b("wrap", "ตัดข้อความ", "wrap"), b("al-left", "ชิดซ้าย", "left") + b("al-center", "กึ่งกลาง", "center") + b("al-right", "ชิดขวา", "right") + b("merge", "ผสานและจัดกึ่งกลาง", "merge", "small") + b("mergeMenu", "ตัวเลือกการผสาน", "▾", "arr"))) +
    grp("ตัวเลข", two(sel_("nf", "รูปแบบตัวเลข", NFS, "wide"), b("baht", "สกุลเงินบาท", "฿") + b("percent", "เปอร์เซ็นต์", "%") + b("comma", "คั่นหลักพัน", ",") + b("decUp", "เพิ่มทศนิยม", ".00→") + b("decDown", "ลดทศนิยม", "←.0"))) +
    grp("สไตล์", col(b("cfMenu", "การจัดรูปแบบตามเงื่อนไข ▾", "cond", "small"), b("tableMenu", "จัดรูปแบบเป็นตาราง ▾", "table", "small"), b("styleMenu", "สไตล์เซลล์ ▾", "palette", "small"))) +
    grp("เซลล์", col(b("insMenu", "แทรก ▾", "insert", "small"), b("delMenu", "ลบ ▾", "remove", "small"), b("sizeMenu", "รูปแบบ ▾", "cellfmt", "small"))) +
    grp("การแก้ไข", col(b("sum", "ผลรวมอัตโนมัติ", "sum", "small"), b("sumMenu", "ฟังก์ชันสรุปอื่น ▾", "fx", "small"), b("fillerMenu", "เติม ▾", "filldown", "small")), col(b("clearMenu", "ล้าง ▾", "eraser", "small"), b("sortMenu", "เรียงและกรอง ▾", "sortfilter", "small"), b("find", "ค้นหาและแทนที่", "search", "small"), b("gotoMenu", "ไปที่ ▾", "goto", "small"))),
  insert: () => grp("ตาราง", b("pivot", "ตารางสรุป", "pivot", "big"), b("tableMenu", "ตาราง", "table", "big")) + grp("ภาพประกอบ", b("image", "รูปภาพ", "image", "big") + b("shop", "ร้านค้า", "shop", "big")) + grp("แผนภูมิ", b("ch-column", "คอลัมน์", "column", "big"), b("ch-bar", "แท่ง", "bar", "big"), b("ch-line", "เส้น", "line", "big"), b("ch-pie", "วงกลม", "pie", "big"), b("ch-area", "พื้นที่", "area_", "big"), b("ch-donut", "โดนัท", "donut", "big"), b("ch-scatter", "กระจาย", "scatter", "big"), b("ch-stack", "เรียงซ้อน", "stack", "big")) + grp("ลิงก์และข้อความ", b("link", "ลิงก์", "link", "big"), b("note", "ข้อคิดเห็น", "comment", "big"), b("today", "วันที่วันนี้", "calendar", "big"), b("headfoot", "หัว/ท้ายกระดาษ", "headfoot", "big"), b("symbol", "สัญลักษณ์", "omega", "big")),
  layout: () => grp("ตั้งค่าหน้ากระดาษ", b("marginMenu", "ระยะขอบ", "margins", "big"), b("orientMenu", "การวางแนว", "orient", "big"), b("paperMenu", "ขนาด", "paper", "big"), b("areaMenu", "พื้นที่พิมพ์", "area", "big"), b("p-fit", "พอดีความกว้างหน้า", "fitw", "big"), b("scaleMenu", "มาตราส่วน", "scale", "big"), b("brk", "ตัวแบ่งหน้า", "brk", "big"), b("headfoot", "หัว/ท้ายกระดาษ", "headfoot", "big"), b("titles", "หัวตารางซ้ำ", "titles", "big")) + grp("ตัวเลือกการพิมพ์", col(b("p-gridlines", "พิมพ์เส้นตาราง", "gridprint", "small"), b("p-headings", "พิมพ์หัวแถว/คอลัมน์", "headprint", "small"), b("p-bw", "พิมพ์ขาวดำ", "bw", "small")), b("print", "พิมพ์", "print", "big")),
  formula: () => grp("ไลบรารีฟังก์ชัน", b("fx", "แทรกฟังก์ชัน", "fx", "big"), b("sum", "ผลรวมอัตโนมัติ", "sum", "big"), ...Object.keys(FUNCS).map(k => b("fn-" + k, k, { "คณิตศาสตร์": "fmath", "สถิติ": "fstat", "ตรรกะ": "flogic", "ข้อความ": "ftext", "ค้นหา": "flookup", "วันที่": "fdate", "การเงิน": "fx", "ตรวจค่า": "fx" }[k] || "fx", "big"))) + grp("การตรวจสอบสูตร", b("traceUp", "ช่องต้นทาง", "traceup", "big"), b("traceDown", "ช่องที่ใช้ค่านี้", "tracedown", "big"), b("traceOff", "ลบเครื่องหมาย", "traceoff", "big"), b("errNext", "หาข้อผิดพลาด", "errnext", "big"), b("showF", "แสดงสูตร", "showf", "big"), b("recalc", "คำนวณใหม่", "recalc", "big")),
  data: () => grp("เรียงและกรอง", b("asc", "เรียง ก→ฮ / น้อย→มาก", "asc", "big"), b("desc", "เรียง ฮ→ก / มาก→น้อย", "desc", "big"), b("sortDlg", "เรียงกำหนดเอง", "sortcustom", "big"), b("filter", "ตัวกรอง", "filter", "big"), b("unfilter", "ล้างตัวกรอง", "unfilter", "big")) + grp("เครื่องมือข้อมูล", b("t2c", "ข้อความเป็นคอลัมน์", "textcols", "big"), b("dedupe", "ลบรายการซ้ำ", "dedupe", "big"), b("dv", "ตรวจสอบข้อมูล", "validate", "big")) + grp("นำเข้าและวิเคราะห์", b("csvIn", "นำเข้า CSV", "csvin", "big"), b("goal", "ค้นหาค่าเป้าหมาย", "goal", "big"), b("describe", "สถิติพรรณนา", "describe", "big"), b("pivot", "ตารางสรุป", "pivot", "big")),
  review: () => grp("ข้อคิดเห็น", b("note", "ข้อคิดเห็น", "comment", "big"), b("notePrev", "ก่อนหน้า", "noteprev", "big"), b("noteNext", "ถัดไป", "notenext", "big"), b("noteClear", "ลบทั้งหมด", "noteclear", "big")) + grp("ป้องกัน", b("lock", "ป้องกันแผ่นงาน", "lock", "big")) + grp("สมุดงาน", b("stats", "สถิติสมุดงาน", "stats", "big"), b("speak", "อ่านออกเสียง", "speak", "big")),
  view: () => grp("แสดง", b("vnav", "นำทาง", "vnav", "big"), col(b("v-grid", "เส้นตาราง", "vgrid", "small"), b("v-fbar", "แถบสูตร", "vfbar", "small"), b("v-heads", "หัวแถว/คอลัมน์", "vheads", "small"))) + grp("ย่อ/ขยาย", b("zoomOut", "ย่อ", "zoomout", "big"), b("zoom100", "100%", "zoom100", "big"), b("zoomIn", "ขยาย", "zoomin", "big")) + grp("หน้าต่าง", b("freezeMenu", "ตรึงแนว", "freeze", "big"), b("zoomSel", "พอดีช่วงที่เลือก", "zoomsel", "big"), b("hideSheet", "ซ่อนแผ่นงาน", "hidesheet", "big"), b("showSheet", "เลิกซ่อน", "showsheet", "big")),
  help: () => grp("ความช่วยเหลือ", b("help", "วิธีใช้", "help", "big"), b("about", "เกี่ยวกับ", "about", "big")),
};
const TABS = [["file", "ไฟล์"], ["home", "หน้าแรก"], ["insert", "แทรก"], ["layout", "เค้าโครงหน้า"], ["formula", "สูตร"], ["data", "ข้อมูล"], ["review", "รีวิว"], ["view", "มุมมอง"], ["help", "ช่วยเหลือ"]];
let colors = { bg: "#ffff00", fc: "#c00000" };
/* เมนูไฟล์ลอยทับตารางยาวถึงล่างจอ ปิดแล้วกลับไปแท็บที่ใช้อยู่ก่อน */
let before = "home";
function fileMenuSize() {
  if (tabName !== "file") return;
  const r = tabsBar.getBoundingClientRect();
  ribbon.style.cssText = `top:${r.bottom}px;left:${r.left}px;height:${Math.max(200, innerHeight - r.bottom)}px`;
}
const closeFile = () => { if (tabName === "file") setTab(before) };
function setTab(name) {
  if (name === "file" && tabName !== "file") before = tabName;
  tabName = name; H.closeMenu();
  tabsBar.querySelectorAll("button").forEach(t => t.setAttribute("aria-selected", String(t.dataset.tab === name)));
  ribbon.innerHTML = name ? PANES[name]() : ""; ribbon.hidden = !name; ribbon.dataset.pane = name; ribbon.style.cssText = ""; fileMenuSize(); window.XFonts?.refresh();
  syncBar(); paint();
}
function syncBar() {
  if (!root || !eng) return;
  const st = styleAt(sel.r, sel.c);
  const on = { b: st.b, i: st.i, u: st.u && st.u !== "double", du: st.u === "double", lock: S().lock, "p-bw": wb.page.bw, titles: wb.page.titles, st: st.st, wrap: st.wrap, "al-left": st.al === "left", "al-center": st.al === "center", "al-right": st.al === "right", "va-top": st.va === "top", "va-middle": st.va === "middle", "va-bottom": st.va === "bottom", merge: !!mergeAt(sel.r, sel.c), painter: !!painter, showF: view.formulas, filter: !!S().filter, "v-grid": view.grid, "v-fbar": view.fbar, "v-heads": view.heads, vnav: !!document.querySelector("#center.thumbs"), "p-fit": wb.page.fit, "p-gridlines": wb.page.gridlines, "p-headings": wb.page.headings };
  ribbon.querySelectorAll("button[data-x]").forEach(n => n.classList.toggle("on", !!on[n.dataset.x]));
  ribbon.querySelectorAll("em[data-c]").forEach(n => n.style.background = colors[n.dataset.c]);
  const set = (k, v) => { const n = ribbon.querySelector(`select[data-x="${k}"]`); if (n) n.value = v };
  set("font", st.ff || ""); set("size", st.sz || 11); set("nf", st.nf || "general");
  const bx = box();
  if (!editor) { nameBox.value = bx.r1 === bx.r2 && bx.c1 === bx.c2 || mergeAt(sel.r, sel.c) ? A(sel.r, sel.c) : A(bx.r1, bx.c1) + ":" + (bx.r2 === MAXR - 1 ? CN(bx.c2) : bx.c2 === MAXC - 1 ? bx.r2 + 1 : A(bx.r2, bx.c2)); fxIn.value = source(sel.r, sel.c) }
  /* สถานะ: ค่าเฉลี่ย นับ ผลรวม */
  let n = 0, k = 0, sum = 0;
  for (const key in S().cells) { const [r, c] = key.split(",").map(Number); if (!inBox(bx, r, c)) continue; const v = eng.value(wb.active, r, c); if (v === null || v === "") continue; n++; if (typeof v === "number") k++, sum += v }
  const f = v => (+v.toFixed(4)).toLocaleString("en-US");
  status.querySelector(".xstat").textContent = n > 1 ? (k ? "เฉลี่ย: " + f(sum / k) + "   " : "") + "จำนวน: " + n + (k ? "   ผลรวม: " + f(sum) : "") : "พร้อม";
  status.querySelector(".xzoom").textContent = Math.round(zoom * 100) + "%";
  tabsSheet(); H.sheets?.();
}
function tabsSheet() {
  const host = root.querySelector(".xsheets");
  host.replaceChildren(...wb.sheets.map((s, i) => { if (s.hidden && i !== wb.active) return ""; const n = E("button", { type: "button", className: i === wb.active ? "on" : "", textContent: s.name, onpointerdown: e => e.preventDefault(), onclick: e => i === wb.active ? sheetMenu(e.currentTarget) : goSheet(i) }); if (s.color) n.style.borderBottomColor = s.color; return n }), E("button", { type: "button", className: "add", textContent: "＋", ariaLabel: "เพิ่มแผ่นงาน", onclick: addSheet }));
}
const setZoom = z => { zoom = Math.max(.5, Math.min(2.5, Math.round(z * 100) / 100)); draw() };
const page = patch => change(() => { Object.assign(wb.page, patch) });
const freeze = (fr, fc) => change(() => { S().fr = fr; S().fc = fc });
const M = (key, anchor, items) => H.menu(key, items, anchor);
function command(cmd, n, value) {
  if (cmd.startsWith("fn-")) return fnMenu(cmd.slice(3), n);
  if (cmd.startsWith("ch-")) return addChart(cmd.slice(3));
  if (cmd.startsWith("va-")) return fmt({ va: cmd.slice(3) });
  if (cmd.startsWith("al-")) return fmt({ al: styleAt(sel.r, sel.c).al === cmd.slice(3) ? "" : cmd.slice(3) });
  if (cmd.startsWith("p-")) return page({ [cmd.slice(2)]: !wb.page[cmd.slice(2)] });
  if (cmd.startsWith("v-")) { const k = cmd.slice(2); view[k] = !view[k]; root.classList.toggle("nofbar", !view.fbar); root.classList.toggle("noheads", !view.heads); return draw() }
  const run = {
    du: () => fmt({ u: styleAt(sel.r, sel.c).u === "double" ? "" : "double" }),
    indIn: () => fmt({ ind: Math.min(15, (styleAt(sel.r, sel.c).ind || 0) + 1) }), indOut: () => fmt({ ind: Math.max(0, (styleAt(sel.r, sel.c).ind || 0) - 1) || "" }),
    rotMenu: () => M("xrot", n, [...[["", "แนวนอนปกติ"], [45, "เอียงทวนเข็ม 45°"], [-45, "เอียงตามเข็ม 45°"], [90, "หมุนขึ้น 90°"], [-90, "หมุนลง 90°"], ["v", "ตัวอักษรแนวตั้ง"]].map(([v, t]) => ({ t, on: (styleAt(sel.r, sel.c).rot || "") === v, go: () => fmt({ rot: v }) })), "-", { t: "ย่อให้พอดีช่อง", on: !!styleAt(sel.r, sel.c).shrink, go: () => fmt({ shrink: !styleAt(sel.r, sel.c).shrink }) }]),
    gotoMenu: () => M("xgoto", n, [{ t: "ช่องหรือช่วง…", go: goTo }, { t: "เลือกช่วงข้อมูลทั้งหมด", go: () => { const b = region(); select(b.r1, b.c1, b.r2, b.c2) } }, { t: "ช่องว่างถัดไป", go: nextBlank }, { t: "ช่องสูตรถัดไป", go: () => nextOf(filledKeys(isFormula), "ไม่มีสูตรในแผ่นงาน") }, { t: "ช่องผิดพลาดถัดไป", go: nextError }, { t: "ข้อคิดเห็นถัดไป", go: nextNote }]),
    pivot, describe, goal: goalSeek, csvIn: importCsv, headfoot: headerFooter, brk: pageBreak,
    titles: () => { const had = wb.page.titles, n_ = Math.min(10, box().r2 + 1); page({ titles: had ? 0 : n_ }); H.toast(had ? "เลิกพิมพ์หัวตารางซ้ำ" : "พิมพ์แถว 1–" + n_ + " ซ้ำทุกหน้า") },
    scaleMenu: () => M("xscale", n, [50, 70, 85, 100, 125, 150].map(v => ({ t: v + "%", on: !wb.page.fit && (wb.page.scale || 100) === v, go: () => page({ scale: v === 100 ? 0 : v, fit: false }) }))),
    traceUp: () => trace(false), traceDown: () => trace(true), traceOff: () => { marks = new Set(); draw() }, errNext: nextError,
    notePrev: () => { const list = filledKeys(x => x.n); if (!list.length) return H.toast("ไม่มีข้อคิดเห็น"); const p = [...list].reverse().find(([r, c]) => r < sel.r || r === sel.r && c < sel.c) || list[list.length - 1]; select(...p); H.toast(cellAt(...p).n) },
    lock: protect, zoomSel: zoomToSel, hideSheet, showSheet: showSheets,
    new: () => H.newFile(), open: () => H.openFile(), save: () => H.saveNow(), copyfile: () => H.copyFile(), xlsx: () => H.exportXlsx(), csv: () => H.exportCsv(), print, gopen: () => H.google("open"), gpull: () => H.google("pull"),
    undo: () => step(undo, redo), redo: () => step(redo, undo), paste: pasteButton, cut: () => copy(true), copy: () => copy(),
    pasteMenu: () => M("xpaste", n, [{ t: "วาง", go: pasteButton }, { t: "วางเฉพาะค่า", go: () => clip ? paste(undefined, "value") : H.alert("คัดลอกจากตารางนี้ก่อน") }, { t: "วางเฉพาะรูปแบบ", go: () => clip ? paste(undefined, "format") : H.alert("คัดลอกจากตารางนี้ก่อน") }, { t: "สลับแถว/คอลัมน์", go: () => clip ? paste(undefined, "transpose") : H.alert("คัดลอกจากตารางนี้ก่อน") }]),
    painter: () => { if (painter) painter = null; else { const g = grab(); painter = g.cells.map(r => r.map(x => clone(x?.s || {}))); H.toast("เลือกช่องปลายทาง") } syncBar() },
    grow: () => fmt({ sz: SIZES.find(s => s > (styleAt(sel.r, sel.c).sz || 11)) || 72 }), shrink: () => fmt({ sz: [...SIZES].reverse().find(s => s < (styleAt(sel.r, sel.c).sz || 11)) || 8 }),
    font: () => fmt({ ff: value }), size: () => fmt({ sz: +value }), nf: () => numberFormat(value),
    b: () => toggle("b"), i: () => toggle("i"), u: () => toggle("u"), st: () => toggle("st"), wrap: () => { toggle("wrap"); autofit(false) },
    borders: () => borders("all"), bordersMenu: () => M("xbd", n, [["all", "เส้นขอบทั้งหมด"], ["out", "เส้นขอบรอบนอก"], ["top", "ขอบบน"], ["bottom", "ขอบล่าง"], ["left", "ขอบซ้าย"], ["right", "ขอบขวา"], ["double", "ขอบล่างคู่"], ["none", "ไม่มีเส้นขอบ"]].map(([k, t]) => ({ t, go: () => borders(k) }))),
    fill: () => fmt({ bg: colors.bg }), ink: () => fmt({ fc: colors.fc }),
    fillMenu: () => M("xfill", n, ["สีเติม", H.swatches(COLORS, c => { colors.bg = c; fmt({ bg: c }) }), { t: "ไม่เติมสี", go: () => fmt({ bg: "" }) }]),
    inkMenu: () => M("xink", n, ["สีอักษร", H.swatches(COLORS, c => { colors.fc = c; fmt({ fc: c }) }), { t: "อัตโนมัติ", go: () => fmt({ fc: "" }) }]),
    merge: () => merge(mergeAt(sel.r, sel.c) ? "toggle" : true), mergeMenu: () => M("xmerge", n, [{ t: "ผสานและจัดกึ่งกลาง", go: () => merge(true) }, { t: "ผสานตามแนวขวาง", go: () => merge(undefined, true) }, { t: "ผสานเซลล์", go: () => merge(undefined) }, { t: "ยกเลิกการผสาน", go: () => merge(false) }]),
    baht: () => numberFormat("baht"), percent: () => numberFormat("percent"), comma: () => numberFormat("number2"), decUp: () => decimals(1), decDown: () => decimals(-1),
    cfMenu: () => M("xcf", n, [["top", "ค่าสูงสุด 10 อันดับ…"], ["bottom", "ค่าต่ำสุด 10 อันดับ…"], ["above", "สูงกว่าค่าเฉลี่ย"], ["below", "ต่ำกว่าค่าเฉลี่ย"], ["gt", "มากกว่า…"], ["lt", "น้อยกว่า…"], ["between", "อยู่ระหว่าง…"], ["eq", "เท่ากับ…"], ["text", "ข้อความที่มี…"], ["dup", "ค่าที่ซ้ำกัน"], ["bar", "แถบข้อมูล"], ["scale", "สเกลสี"]].map(([k, t]) => ({ t, go: () => cfAdd(k) })).concat([{ t: "ล้างกฎทั้งแผ่นงาน", go: () => change(() => { S().cf = [] }) }])),
    tableMenu: () => M("xtable", n, ["รูปแบบตาราง", ...[["#107C41", "#E2EFDA", "เขียว"], ["#1F4E79", "#DDEBF7", "น้ำเงิน"], ["#C65911", "#FCE4D6", "ส้ม"], ["#5B2C83", "#E4D7F2", "ม่วง"], ["#444444", "#EDEDED", "เทา"]].map(([h, band, t]) => ({ t, pv: `<i style="display:block;width:34px;border-top:8px solid ${h};border-bottom:8px solid ${band};height:8px"></i>`, go: () => tableStyle(h, band) }))]),
    styleMenu: () => M("xstyle", n, ["สไตล์เซลล์", ...CELLSTYLES.map(([t, s]) => ({ t, pv: `<b style="padding:2px 6px;background:${s.bg || "#fff"};color:${s.fc || "#222"}">กข</b>`, go: () => cellStyle(s) }))]),
    insMenu: () => M("xins", n, [{ t: "แทรกแถวในแผ่นงาน", go: insertRows }, { t: "แทรกคอลัมน์ในแผ่นงาน", go: insertCols }, { t: "แทรกแผ่นงาน", go: addSheet }]),
    delMenu: () => M("xdel", n, [{ t: "ลบแถวในแผ่นงาน", go: deleteRows }, { t: "ลบคอลัมน์ในแผ่นงาน", go: deleteCols }, { t: "ลบแผ่นงาน", go: () => sheetMenu(n) }]),
    sizeMenu: () => M("xsize", n, [{ t: "ซ่อนแถว", go: () => hideLines(false) }, { t: "ซ่อนคอลัมน์", go: () => hideLines(true) }, { t: "แสดงแถวที่ซ่อน", go: () => unhide(false) }, { t: "แสดงคอลัมน์ที่ซ่อน", go: () => unhide(true) }, { t: "เปลี่ยนชื่อแผ่นงาน…", go: renameSheet }, { t: "ย้าย ทำสำเนา สีแท็บ…", go: () => sheetMenu(n) }, "-", { t: "ความสูงแถว…", go: () => sizeDialog(false) }, { t: "ปรับความสูงแถวอัตโนมัติ", go: () => autofit(false) }, { t: "ความกว้างคอลัมน์…", go: () => sizeDialog(true) }, { t: "ปรับความกว้างคอลัมน์อัตโนมัติ", go: () => autofit(true) }, "-", { t: "ซ่อนแถว", go: () => change(() => { const x = clamp(); for (let r = x.r1; r <= x.r2; r++) S().rh[r] = 0 }) }, { t: "ซ่อนคอลัมน์", go: () => change(() => { const x = clamp(); for (let c = x.c1; c <= x.c2; c++) S().cw[c] = 0 }) }, { t: "ยกเลิกการซ่อนแถว", go: () => unhide(false) }, { t: "ยกเลิกการซ่อนคอลัมน์", go: () => unhide(true) }, "-", { t: "เปลี่ยนชื่อแผ่นงาน…", go: renameSheet }]),
    sum: () => autosum(), sumMenu: () => M("xsum", n, [["SUM", "ผลรวม"], ["AVERAGE", "ค่าเฉลี่ย"], ["COUNT", "นับจำนวน"], ["MAX", "ค่าสูงสุด"], ["MIN", "ค่าต่ำสุด"]].map(([f, t]) => ({ t, go: () => autosum(f) }))),
    fillerMenu: () => M("xfiller", n, [{ t: "เติมลง", go: () => fillDir(true) }, { t: "เติมไปทางขวา", go: () => fillDir(false) }, { t: "เติมชุดข้อมูล", s: "1,2,3 · จันทร์,อังคาร · ข้อ1,ข้อ2", go: fillSeries }]),
    clearMenu: () => M("xclear", n, [{ t: "ล้างทั้งหมด", go: () => clear("all") }, { t: "ล้างรูปแบบ", go: () => clear("s") }, { t: "ล้างเนื้อหา", go: () => clear("v") }]),
    sortMenu: () => M("xsort", n, [{ t: "เรียงจากน้อยไปมาก (ก→ฮ)", go: () => quickSort(1) }, { t: "เรียงจากมากไปน้อย (ฮ→ก)", go: () => quickSort(-1) }, { t: "เรียงแบบกำหนดเอง…", go: sortDialog }, "-", { t: "ตัวกรอง", on: !!S().filter, go: toggleFilter }, { t: "ล้างตัวกรอง", go: () => change(() => { if (S().filter) S().filter.off = {} }) }]),
    find: findPanel, shop: () => { stopEdit(); window.XStore?.menu() }, image: () => H.pickImage(addImage), link, note, today: () => { const d = new Date(); change(() => { const x = edit(sel.r, sel.c); x.v = X.serial(d.getFullYear(), d.getMonth() + 1, d.getDate()); delete x.t; x.s = { ...x.s, nf: "date" } }) },
    symbol: () => M("xsym", n, [{ t: "😀 อิโมจิทั้งหมด…", go: () => { const at = { r: sel.r, c: sel.c }; xEmoji(x => { select(at.r, at.c); startEdit(source(at.r, at.c) + x); stopEdit() }) } }, ...[..."✓✗☐☑•★→←↑↓×÷±≤≥≠≈°½¼π√∑฿ๆฯ๏"].map(c => ({ t: c, go: () => startEdit(source(sel.r, sel.c) + c) }))]),
    marginMenu: () => M("xmargin", n, [["", "ปกติ"], ["narrow", "แคบ"], ["wide", "กว้าง"]].map(([v, t]) => ({ t, on: (wb.page.margin || "") === v, go: () => page({ margin: v }) }))),
    orientMenu: () => M("xorient", n, [["", "แนวตั้ง"], ["1", "แนวนอน"]].map(([v, t]) => ({ t, on: (wb.page.land || "") === v, go: () => page({ land: v }) }))),
    paperMenu: () => M("xpaper", n, [["", "A4"], ["a3", "A3"], ["letter", "Letter"], ["legal", "Legal"]].map(([v, t]) => ({ t, on: (wb.page.paper || "") === v, go: () => page({ paper: v }) }))),
    areaMenu: () => M("xarea", n, [{ t: "ตั้งพื้นที่พิมพ์เป็นช่วงที่เลือก", go: () => { const x = clamp(); page({ area: [x.r1, x.c1, x.r2, x.c2] }); H.toast("ตั้งพื้นที่พิมพ์แล้ว") } }, { t: "ล้างพื้นที่พิมพ์", go: () => page({ area: null }) }]),
    fx: fnDialog, showF: () => { view.formulas = !view.formulas; draw() }, recalc: () => { eng = X.engine(wb); draw(); H.toast("คำนวณใหม่แล้ว") },
    asc: () => quickSort(1), desc: () => quickSort(-1), sortDlg: sortDialog, filter: toggleFilter, unfilter: () => S().filter ? change(() => { S().filter.off = {} }) : H.toast("ยังไม่ได้เปิดตัวกรอง"), t2c: textToColumns, dedupe: removeDup, dv: validation,
    noteNext: nextNote, noteClear: () => H.confirm("ลบข้อคิดเห็นทั้งหมดในแผ่นงานนี้?", () => change(() => { for (const k in S().cells) { delete S().cells[k].n; tidy(...k.split(",").map(Number)) } })),
    stats: () => { let cells = 0, formulas = 0; for (const s of wb.sheets) for (const k in s.cells) { const v = s.cells[k].v; if (v !== null) cells++; if (typeof v === "string" && v[0] === "=" && !s.cells[k].t) formulas++ } const [ur, uc] = X.used(S()); H.dialog("สถิติสมุดงาน", [[null, "แผ่นงาน " + wb.sheets.length], [null, "ช่องที่มีข้อมูล " + cells], [null, "สูตร " + formulas], [null, "ช่วงที่ใช้ของแผ่นนี้ " + (ur ? "A1:" + A(ur - 1, uc - 1) : "ว่าง")]], [["ปิด", null, true]]) },
    speak: () => { const s = window.speechSynthesis; if (!s) return H.alert("เครื่องนี้อ่านออกเสียงไม่ได้"); if (s.speaking) return s.cancel(); const t = grab().text.replace(/\t/g, " "); if (!t.trim()) return H.toast("เลือกช่องที่มีข้อความก่อน"); const u = new SpeechSynthesisUtterance(t.slice(0, 2000)); u.lang = "th-TH"; s.speak(u) },
    vnav: () => { document.querySelector("#tthumbs").click(); setTimeout(syncBar, 0) }, zoomIn: () => setZoom(zoom + .1), zoomOut: () => setZoom(zoom - .1), zoom100: () => setZoom(1),
    freezeMenu: () => M("xfreeze", n, [{ t: "ตรึงตามช่องที่เลือก", s: "แถวบนและคอลัมน์ซ้ายของ " + A(sel.r, sel.c), go: () => freeze(Math.min(sel.r, 20), Math.min(sel.c, 10)) }, { t: "ตรึงแถวบนสุด", go: () => freeze(1, 0) }, { t: "ตรึงคอลัมน์แรก", go: () => freeze(0, 1) }, { t: "ยกเลิกการตรึงแนว", go: () => freeze(0, 0) }]),
    help: () => H.dialog("วิธีใช้ตารางคำนวณ", [[null, "แตะช่องเพื่อเลือก แตะสองครั้งเพื่อพิมพ์"], [null, "ลากจุดมุมกรอบเพื่อเลือกหลายช่อง (เมาส์: ลากจุดเพื่อเติมอัตโนมัติ)"], [null, "สูตรขึ้นต้นด้วย = ระหว่างพิมพ์ แตะช่องอื่นเพื่ออ้างอิง"], [null, "แตะหัวแถว/คอลัมน์ซ้ำเพื่อเปิดเมนู ลากขอบหัวเพื่อปรับขนาด"], [null, "แตะชื่อแผ่นงานที่เปิดอยู่เพื่อเปลี่ยนชื่อหรือลบ"]], [["ปิด", null, true]]),
    about: () => H.about(),
  }[cmd];
  if (run) run();
}
function key(e) {
  if (shut || editor || !H.active() || document.querySelector("dialog[open]") || e.target.closest("input,textarea,select") || !root.isConnected || root.hidden) return;
  const k = e.key, mod = e.ctrlKey || e.metaKey, low = k.toLowerCase();
  const go = () => { e.preventDefault(); e.stopImmediatePropagation() };
  if (mod) {
    const run = { z: () => e.shiftKey ? step(redo, undo) : step(undo, redo), y: () => step(redo, undo), b: () => toggle("b"), i: () => toggle("i"), u: () => toggle("u"), a: () => select(0, 0, Math.max(0, X.used(S())[0] - 1), Math.max(0, X.used(S())[1] - 1)), f: findPanel, h: findPanel, s: () => H.saveNow(), p: print, d: () => fillDir(true), r: () => fillDir(false) }[low];
    if (run) go(), run();
    return;
  }
  const arrows = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  if (arrows[k]) go(), move(...arrows[k], e.shiftKey);
  else if (k === "Enter") go(), move(e.shiftKey ? -1 : 1, 0);
  else if (k === "Tab") go(), move(0, e.shiftKey ? -1 : 1);
  else if (k === "F2") go(), startEdit();
  else if (k === "Delete" || k === "Backspace") { go(); if (pickedObj) { const id = pickedObj; change(() => { S().objs = S().objs.filter(o => o.id !== id) }) } else clear("v") }
  else if (k === "Home") go(), select(sel.r, 0);
  else if (k.length === 1) go(), startEdit(k);
}
const clipboardTarget = e => !shut && !editor && H.active() && !root.hidden && !e.target.closest?.("input,textarea,dialog");

/* ---------- สร้างหน้าจอ ---------- */
function mount(host, hooks) {
  H = hooks; root = host;
  root.innerHTML = `<div class="xtabs" role="tablist">${TABS.map(([k, t]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="false">${t}</button>`).join("")}</div><div class="xribbon"></div>
<div class="xfbar"><input class="xname" aria-label="กล่องชื่อ" autocomplete="off"><button type="button" class="xno" aria-label="ยกเลิกการพิมพ์">✕</button><button type="button" class="xok" aria-label="ยืนยัน">✓</button><button type="button" class="xfx" aria-label="แทรกฟังก์ชันในช่อง">fx</button><input class="xfxin" aria-label="แถบสูตร" autocomplete="off" spellcheck="false"></div><div class="xsuggest" hidden></div>
<div class="xwork"><button type="button" class="xcorner" aria-label="เลือกทั้งแผ่นงาน"></button><div class="xcols"></div><div class="xrows"></div><div class="xgrid"><div class="xcanvas"></div></div><div class="xfrozen"></div></div>
<div class="xbottom"><div class="xsheets" aria-label="แผ่นงาน"></div></div><div class="xstatus"><span class="xstat"></span><button type="button" data-z="-1" aria-label="ย่อตาราง">−</button><button type="button" data-z="0" class="xzoom" aria-label="ขนาดจริง">100%</button><button type="button" data-z="1" aria-label="ขยายตาราง">＋</button></div>`;
  const q = s => root.querySelector(s);
  [tabsBar, ribbon, nameBox, fxIn, suggest, corner, colHead, rowHead, grid, canvas, frz, status] = [".xtabs", ".xribbon", ".xname", ".xfxin", ".xsuggest", ".xcorner", ".xcols", ".xrows", ".xgrid", ".xcanvas", ".xfrozen", ".xstatus"].map(q);
  tabsBar.addEventListener("click", e => { const t = e.target.closest("[data-tab]"); if (t) t.dataset.tab === "file" && tabName === "file" ? closeFile() : setTab(t.getAttribute("aria-selected") === "true" ? "" : t.dataset.tab) });
  document.addEventListener("pointerdown", e => { if (!ribbon.contains(e.target) && !tabsBar.contains(e.target)) closeFile() }, true);
  document.addEventListener("keydown", e => { if (e.key === "Escape" && tabName === "file") { e.stopPropagation(); closeFile() } }, true);
  addEventListener("resize", fileMenuSize);
  ribbon.addEventListener("pointerdown", e => { if (e.target.closest("button")) e.preventDefault() });
  ribbon.addEventListener("click", e => { const n = e.target.closest("button[data-x]"); if (!n) return; const cmd = n.dataset.x; if (!/^(fx|fn-|sum|symbol)/.test(cmd)) stopEdit(); closeFile(); command(cmd, n) });
  ribbon.addEventListener("change", e => { const n = e.target.closest("select[data-x]"); if (n) stopEdit(), command(n.dataset.x, n, n.value) });
  grid.addEventListener("touchstart", pinchStart, { passive: false }); grid.addEventListener("touchmove", pinchMove, { passive: false }); grid.addEventListener("touchend", pinchEnd); grid.addEventListener("touchcancel", pinchEnd);
  grid.addEventListener("pointerdown", gridDown); grid.addEventListener("click", gridClick); grid.addEventListener("scroll", scrolled, { passive: true });
  frz.addEventListener("pointerdown", gridDown); frz.addEventListener("click", gridClick);
  grid.addEventListener("contextmenu", e => { e.preventDefault(); const [r, c] = hit(e); if (!inBox(box(), r, c)) select(r, c); headMenuCell(e.target.closest(".xc,.xsel,.xgrid")) });
  colHead.addEventListener("pointerdown", e => headDown(e, true)); rowHead.addEventListener("pointerdown", e => headDown(e, false));
  colHead.addEventListener("contextmenu", e => e.preventDefault()); rowHead.addEventListener("contextmenu", e => e.preventDefault());
  colHead.addEventListener("dblclick", e => { if (e.target.classList.contains("xrz")) autofit(true) });
  corner.onclick = () => { stopEdit(); select(0, 0, MAXR - 1, MAXC - 1, true) };
  nameBox.onkeydown = e => { e.stopPropagation(); if (e.key !== "Enter") return; e.preventDefault(); const [a, z = a] = nameBox.value.split(":"), p = X.parseAddr(a), s = X.parseAddr(z); nameBox.blur(); if (p && s) select(p[0], p[1], s[0], s[1]); else H.alert("พิมพ์ตำแหน่ง เช่น B12 หรือ A1:C5") };
  fxIn.onfocus = () => { if (!editor) startEdit(undefined, false) };
  fxIn.oninput = () => { if (editor?.inCell) editor.node.value = fxIn.value; suggestFor(fxIn) };
  fxIn.onkeydown = editKey;
  fxIn.onblur = () => setTimeout(() => { if (editor && !editor.inCell && document.activeElement !== fxIn && !pointing()) stopEdit() }, 200);
  for (const [c, fn] of [[".xno", () => stopEdit(true)], [".xok", () => stopEdit()]]) { q(c).onpointerdown = e => e.preventDefault(); q(c).onclick = fn }
  q(".xfx").onpointerdown = e => e.preventDefault(); q(".xfx").onclick = fnDialog;
  status.addEventListener("click", e => { const z = e.target.closest("[data-z]"); if (z) setZoom(+z.dataset.z ? zoom + .1 * z.dataset.z : 1) });
  addEventListener("keydown", key, true);
  document.addEventListener("copy", e => { if (!clipboardTarget(e)) return; clip = { ...grab(), cut: false }; e.clipboardData.setData("text/plain", clip.text); e.preventDefault() });
  document.addEventListener("cut", e => { if (!clipboardTarget(e)) return; clip = { ...grab(), cut: true }; e.clipboardData.setData("text/plain", clip.text); e.preventDefault() });
  document.addEventListener("paste", e => { if (!clipboardTarget(e)) return; const t = e.clipboardData.getData("text/plain"); if (t) e.preventDefault(), paste(t) });
  new ResizeObserver(() => { if (!shut) paint() }).observe(q(".xwork"));
  setTab("home");
}
const headMenuCell = anchor => H.menu("xcell", [{ t: "ตัด", go: () => copy(true) }, { t: "คัดลอก", go: () => copy() }, { t: "วาง", go: pasteButton }, "-", { t: "แทรกแถว", go: insertRows }, { t: "แทรกคอลัมน์", go: insertCols }, { t: "ลบแถว", go: deleteRows }, { t: "ลบคอลัมน์", go: deleteCols }, "-", { t: "ล้างเนื้อหา", go: () => clear("v") }, { t: "ข้อคิดเห็น…", go: note }, { t: "ลิงก์…", go: link }], anchor || grid);

window.XSheet = {
  mount, blank, fix, fromCsv,
  open(data) { shut = false; wb = fix(data ? clone(data) : blank()); eng = X.engine(wb); undo = []; redo = []; sel = { r: 0, c: 0, r2: 0, c2: 0 }; extra = [0, 0]; editor = null; painter = null; pickedObj = null; if (finder) finder.hidden = true; grid.scrollTop = grid.scrollLeft = 0; draw() },
  /* ปิดก่อนสลับแท็บ: เก็บสิ่งที่กำลังพิมพ์ */
  close() { if (shut) return; closeFile(); stopEdit(); shut = true },
  flush() { stopEdit() },
  get isOpen() { return !shut },
  replace(d) { stopEdit(true); change(() => { wb = fix(clone(d)); sel = { r: 0, c: 0, r2: 0, c2: 0 } }) },
  addImage: file => addImage(file),
  /* รูปโปร่งใสจากร้านค้า และอีโมจิต่อท้ายข้อความในช่องที่เลือก */
  addPicture(src, w, h) { stopEdit(); change(() => { S().objs.push({ id: newId(), type: "img", clear: 1, src, x: (grid.scrollLeft + 60) / zoom, y: (grid.scrollTop + 40) / zoom, w, h }) }) },
  addText(ch) { stopEdit(); const { r, c } = sel; change(() => put(r, c, source(r, c) + ch)) },
  /* แทรกแผ่นงานจากไฟล์อื่นที่ตำแหน่ง at (ย้อนกลับได้) คืนจำนวนที่แทรก */
  insertSheets(list, at) {
    stopEdit();
    const d = clone(wb), have = new Set(d.sheets.map(s => s.name));
    const extra = clone({ ...d, sheets: list }).sheets.map(s => { let name = s.name, n = 2; while (have.has(name)) name = s.name.slice(0, 27) + " " + n++; have.add(name); return { ...s, name } });
    d.sheets.splice(Math.max(0, Math.min(d.sheets.length, at)), 0, ...extra); d.active = Math.max(0, Math.min(d.sheets.length - 1, at));
    this.replace(d); return extra.length;
  },
  /* บานนำทาง: รายชื่อแผ่นงานพร้อมค่ามุมบนซ้ายไว้ทำภาพย่อ */
  list: () => wb.sheets.map((s, i) => {
    const m = split(i), keys = Object.keys(s.cells).map(k => k.split(",").map(Number));
    /* วาดภาพย่อเฉพาะแผ่นที่เลือก */
    return { name: s.name, color: s.color || "", on: i === wb.active, W: m.W, H: m.H, margin: m.margin, k: m.k, pages: (i === wb.active ? pagesOf(i) : []).slice(0, 60).map(([r0, c0, r1, c1]) => ({
      r: r0, c: c0, r1, c1, cols: Array.from({ length: c1 - c0 + 1 }, (_, n) => m.cw(c0 + n)), rows: Array.from({ length: r1 - r0 + 1 }, (_, n) => m.rh(r0 + n)),
      cells: keys.filter(([r, c]) => r >= r0 && r <= r1 && c >= c0 && c <= c1).slice(0, 400).map(([r, c]) => { const st = s.cells[r + "," + c].s || {}; return [r - r0, c - c0, show(r, c, i), st.bg || "", st.fc || "", st.b ? 1 : 0] })
    })) };
  }),
  go: (i, r = 0, c = 0) => {
    if (!wb.sheets[i]) return; if (i !== wb.active) goSheet(i);
    measure(); grid.scrollLeft = Math.max(0, X0[Math.min(c, nC - 1)] - X0[Math.min(S().fc, nC)]); grid.scrollTop = Math.max(0, Y0[Math.min(r, nR - 1)] - Y0[Math.min(S().fr, nR)]); paint();
  },
  at: () => ({ r: find(Y0, grid.scrollTop + grid.clientHeight * .3), c: find(X0, grid.scrollLeft + grid.clientWidth * .3) }),
  add: () => addSheet(), menu: anchor => sheetMenu(anchor),
  reorder: order => change(() => { const cur = wb.sheets[wb.active]; wb.sheets = order.map(i => wb.sheets[i]); wb.active = wb.sheets.indexOf(cur) }),
  data: () => clone(wb), text, csv, chartSvg: o => chartSvg(o), show: (r, c, s) => show(r, c, s), evaluate: (s, r, c) => eng.value(s, r, c),
};
})();
