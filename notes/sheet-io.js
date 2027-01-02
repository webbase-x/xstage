/* ตารางคำนวณ: อ่าน/เขียน .xlsx ด้วย ExcelJS */
(() => {
const X = XCalc;
const argb = c => "FF" + c.replace("#", "").toUpperCase();
const hex = c => c && c.argb ? "#" + c.argb.slice(-6).toLowerCase() : undefined;
const PAPERS = { "": 9, a3: 8, letter: 1, legal: 5 };
const NFX = { number0: "0", number2: "#,##0.00", comma: "#,##0", baht: '"฿"#,##0.00', percent: "0%", percent2: "0.00%", sci: "0.00E+00", frac: "# ??/??", date: "d/m/yyyy", datelong: "[$-D07041E]d mmmm yyyy", time: "h:mm", text: "@", thai: "[$-D00041E]0", thai2: "[$-D00041E]#,##0.00" };
function fmtOut(st) {
  let f = NFX[st.nf];
  if (st.dec !== undefined) {
    const d = st.dec ? "." + "0".repeat(st.dec) : "";
    f = !st.nf ? "0" + d : st.nf.startsWith("percent") ? "0" + d + "%" : st.nf === "baht" ? '"฿"#,##0' + d : st.nf === "thai" || st.nf === "thai2" ? "[$-D00041E]#,##0" + d : st.nf === "number0" ? "0" + d : "#,##0" + d;
  }
  return f;
}
function fmtIn(f, out) {
  if (!f || f === "General") return;
  const found = Object.keys(NFX).find(k => NFX[k] === f); if (found) { out.nf = found; return }
  const d = (/\.(0+)/.exec(f) || [])[1];
  if (f === "@") out.nf = "text";
  else if (/E\+/.test(f)) out.nf = "sci";
  else if (/\?\/\?/.test(f)) out.nf = "frac";
  else if (f.includes("%")) out.nf = "percent", d && (out.dec = d.length);
  else if (/D00041E/i.test(f)) out.nf = "thai", d && (out.dec = d.length);
  else if (/[฿]/.test(f)) out.nf = "baht", out.dec = d ? d.length : 0;
  else if (/mmmm/i.test(f)) out.nf = "datelong";
  else if (/y|d/i.test(f.replace(/\[[^\]]*\]|"[^"]*"/g, ""))) out.nf = "date";
  else if (/h/i.test(f)) out.nf = "time";
  else if (/#,##0/.test(f)) out.nf = d ? "number2" : "comma", d && d.length !== 2 && (out.dec = d.length);
  else if (/^0/.test(f)) out.nf = "number0", d && (out.dec = d.length);
}
const ref = rg => X.addr(rg[0], rg[1]) + ":" + X.addr(rg[2], rg[3]);
const parseRange = s => { const [a, b = a] = String(s).split("!").pop().split(" ")[0].split(":"), p = X.parseAddr(a), q = X.parseAddr(b); return p && q ? [p[0], p[1], q[0], q[1]] : null };

async function chartPng(o) {
  const svg = XSheet.chartSvg(o).replace('width="100%" height="100%"', `width="${Math.round(o.w)}" height="${Math.round(o.h)}"`);
  const im = new Image(); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); await im.decode();
  const c = document.createElement("canvas"); c.width = Math.round(o.w * 2); c.height = Math.round(o.h * 2);
  const g = c.getContext("2d"); g.drawImage(im, 0, 0, c.width, c.height); return c.toDataURL("image/png");
}

/* d = ข้อมูลสมุดงานที่เปิดอยู่ (ค่าที่คิดแล้วอ่านจาก XSheet) */
async function write(d) {
  const wb = new ExcelJS.Workbook(); wb.calcProperties.fullCalcOnLoad = true;
  for (let si = 0; si < d.sheets.length; si++) {
    const s = d.sheets[si];
    const ws = wb.addWorksheet(s.name, { properties: s.color ? { tabColor: { argb: argb(s.color) } } : {}, views: [{ state: s.fr || s.fc ? "frozen" : "normal", xSplit: s.fc, ySplit: s.fr, activeCell: "A1" }] });
    ws.properties.defaultRowHeight = 18;
    const [ur, uc] = X.used(s);
    for (let c = 0; c < Math.max(uc, ...Object.keys(s.cw).map(n => +n + 1), 0); c++) { const col = ws.getColumn(c + 1), w = s.cw[c]; col.width = w === 0 ? 0 : ((w ?? 88) - 5) / 7; if (w === 0) col.hidden = true }
    for (let r = 0; r < Math.max(ur, ...Object.keys(s.rh).map(n => +n + 1), 0); r++) { const h = s.rh[r]; if (h === undefined) continue; const row = ws.getRow(r + 1); if (h === 0) row.hidden = true; else row.height = h * .75 }
    for (const k in s.cells) {
      const [r, c] = k.split(",").map(Number), x = s.cells[k], cell = ws.getCell(r + 1, c + 1), st = x.s || {};
      let v = x.v;
      if (typeof v === "string" && v[0] === "=" && v.length > 1 && !x.t) {
        const res = XSheet.evaluate(si, r, c);
        v = { formula: v.slice(1).replace(/\bTHAIDIGIT\(/gi, "THAINUMSTRING("), result: X.isErr(res) ? { error: res.e } : res ?? 0 };
      } else if (typeof v === "number" && st.nf && st.nf.startsWith("date")) v = X.fromSerial(v);
      if (x.link) v = { text: String(typeof x.v === "string" ? x.v : x.link), hyperlink: x.link };
      if (v !== null && v !== undefined) cell.value = v;
      const style = {};
      const font = { name: st.ff || "Sarabun", size: st.sz || 11 };
      if (st.b) font.bold = true; if (st.i) font.italic = true; if (st.u || x.link) font.underline = st.u === "double" ? "double" : true; if (st.st) font.strike = true;
      if (st.fc) font.color = { argb: argb(st.fc) };
      style.font = font;
      if (st.bg) style.fill = { type: "pattern", pattern: "solid", fgColor: { argb: argb(st.bg) } };
      const al = {}; if (st.al) al.horizontal = st.al; if (st.va) al.vertical = st.va; if (st.wrap) al.wrapText = true;
      if (st.ind) al.indent = st.ind; if (st.rot) al.textRotation = st.rot === "v" ? "vertical" : st.rot; if (st.shrink) al.shrinkToFit = true;
      style.alignment = al;
      if (st.bd) { const thin = { style: "thin" }; style.border = {}; if (st.bd & 1) style.border.top = thin; if (st.bd & 2) style.border.right = thin; if (st.bd & 4) style.border.bottom = st.bd & 16 ? { style: "double" } : thin; if (st.bd & 8) style.border.left = thin }
      const nf = fmtOut(st); if (nf) style.numFmt = nf;
      cell.style = style;
      if (x.n) cell.note = x.n;
    }
    for (const m of s.merges) ws.mergeCells(m[0] + 1, m[1] + 1, m[2] + 1, m[3] + 1);
    if (s.filter) ws.autoFilter = ref([s.filter.r1, s.filter.c1, s.filter.r2, s.filter.c2]);
    for (const v of s.dv.filter(v => !v.list)) for (let r = v.rg[0]; r <= Math.min(v.rg[2], v.rg[0] + 2000); r++) for (let c = v.rg[1]; c <= v.rg[3]; c++) ws.getCell(r + 1, c + 1).dataValidation = { type: v.type === "length" ? "textLength" : v.type, operator: "between", formulae: [+v.a, +v.b], allowBlank: true, showErrorMessage: true, error: v.msg || "ค่าไม่อยู่ในช่วงที่กำหนด" };
    for (const v of s.dv.filter(v => v.list)) for (let r = v.rg[0]; r <= Math.min(v.rg[2], v.rg[0] + 2000); r++) for (let c = v.rg[1]; c <= v.rg[3]; c++) ws.getCell(r + 1, c + 1).dataValidation = { type: "list", allowBlank: true, formulae: ['"' + v.list.join(",") + '"'] };
    let pri = 1;
    for (const f of s.cf) {
      const style = { fill: { type: "pattern", pattern: "solid", bgColor: { argb: argb(f.bg || "#FFC7CE") } }, font: { color: { argb: argb(f.fc || "#9C0006") } } }, tl = X.addr(f.rg[0], f.rg[1]);
      const val = t => { const n = X.parseInput(t ?? "").v; return typeof n === "number" ? String(n) : '"' + String(t).replace(/"/g, '""') + '"' };
      let rule;
      if (f.type === "gt" || f.type === "lt" || f.type === "eq") rule = { type: "cellIs", operator: { gt: "greaterThan", lt: "lessThan", eq: "equal" }[f.type], formulae: [val(f.a)], style };
      else if (f.type === "between") rule = { type: "cellIs", operator: "between", formulae: [val(f.a), val(f.b)], style };
      else if (f.type === "top" || f.type === "bottom") rule = { type: "top10", rank: Math.max(1, +f.a || 10), percent: false, bottom: f.type === "bottom", style };
      else if (f.type === "above" || f.type === "below") rule = { type: "aboveAverage", aboveAverage: f.type === "above", style };
      else if (f.type === "text") rule = { type: "containsText", operator: "containsText", text: String(f.a), style };
      else if (f.type === "dup") rule = { type: "expression", formulae: [`COUNTIF($${X.colName(f.rg[1])}$${f.rg[0] + 1}:$${X.colName(f.rg[3])}$${f.rg[2] + 1},${tl})>1`], style };
      else if (f.type === "scale") rule = { type: "colorScale", cfvo: [{ type: "min" }, { type: "percentile", value: 50 }, { type: "max" }], color: [{ argb: "FFF8696B" }, { argb: "FFFFEB84" }, { argb: "FF63BE7B" }] };
      else if (f.type === "bar") rule = { type: "dataBar", cfvo: [{ type: "min" }, { type: "max" }], color: { argb: "FF5B9BD5" } };
      if (rule) ws.addConditionalFormatting({ ref: ref(f.rg), rules: [{ priority: pri++, ...rule }] });
    }
    for (const o of s.objs) {
      const src = o.type === "img" ? o.src : await chartPng(o);
      const id = wb.addImage({ base64: src, extension: /^data:image\/png/.test(src) ? "png" : /^data:image\/gif/.test(src) ? "gif" : "jpeg" });
      /* ตำแหน่งเป็นหน่วยคอลัมน์/แถว */
      const unit = (v, sizes, def) => { let i = 0; while (v >= (sizes[i] ?? def) && i < 2000) v -= sizes[i] ?? def, i++; return i + v / ((sizes[i] ?? def) || 1) };
      ws.addImage(id, { tl: { col: unit(o.x, s.cw, 88), row: unit(o.y, s.rh, 24) }, ext: { width: o.w, height: o.h } });
    }
    const p = d.page || {};
    if (s.hidden && si !== d.active) ws.state = "hidden";
    if (s.lock) await ws.protect("", {});
    for (const r of s.brk || []) if (r > 0) ws.getRow(r).addPageBreak();
    const hf = t => "&C" + String(t).replace(/&/g, "&&").replace(/\{หน้า\}/g, "&P").replace(/\{ทั้งหมด\}/g, "&N");
    if (p.header) ws.headerFooter.oddHeader = hf(p.header); if (p.footer) ws.headerFooter.oddFooter = hf(p.footer);
    if (p.titles) ws.pageSetup.printTitlesRow = "1:" + p.titles;
    if (p.scale && !p.fit) ws.pageSetup.scale = p.scale; if (p.bw) ws.pageSetup.blackAndWhite = true;
    Object.assign(ws.pageSetup, { paperSize: PAPERS[p.paper || ""], orientation: p.land ? "landscape" : "portrait", fitToPage: !!p.fit, fitToWidth: 1, fitToHeight: 0, showGridLines: !!p.gridlines, showRowColHeaders: !!p.headings });
    if (p.area && si === d.active) ws.pageSetup.printArea = ref(p.area);
  }
  wb.views = [{ activeTab: d.active, x: 0, y: 0, width: 12000, height: 8000 }];
  return new Blob([await wb.xlsx.writeBuffer()], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

async function read(buffer) {
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buffer);
  const d = XSheet.blank(); d.sheets = []; let skipped = 0;
  wb.eachSheet(ws => {
    if (d.sheets.length >= 50) return void skipped++;
    const s = { ...XSheet.blank().sheets[0], name: ws.name.slice(0, 31) }; d.sheets.push(s);
    if (ws.properties?.tabColor) s.color = hex(ws.properties.tabColor);
    if (ws.rowCount > 5000 || ws.columnCount > 200) skipped++;
    const v = ws.views?.[0]; if (v?.state === "frozen") s.fr = Math.min(20, v.ySplit || 0), s.fc = Math.min(10, v.xSplit || 0);
    (ws.columns || []).slice(0, 200).forEach((col, i) => { if (col.hidden) s.cw[i] = 0; else if (col.width) s.cw[i] = Math.round(col.width * 7 + 5) });
    ws.eachRow({ includeEmpty: true }, (row, rn) => {
      if (rn > 5000) return;
      if (row.hidden) s.rh[rn - 1] = 0; else if (row.height && Math.abs(row.height - 18) > 1.6 && Math.abs(row.height - 15) > 1.6) s.rh[rn - 1] = Math.round(row.height / .75);
      row.eachCell({ includeEmpty: true }, (cell, cn) => {
        if (cn > 200) return;
        if (cell.isMerged && cell.master && cell.master.address !== cell.address) return;
        const x = { v: null }, st = {};
        let val = cell.value;
        if (val && typeof val === "object" && val.hyperlink) x.link = val.hyperlink, val = val.text;
        if (val && typeof val === "object" && !(val instanceof Date)) {
          if (val.formula !== undefined || val.sharedFormula !== undefined) { const f = cell.formula; val = f ? "=" + String(f).replace(/_xlfn\.|_xlws\./g, "") : val.result ?? null }
          else if (val.richText) val = val.richText.map(t => t.text).join("");
          else if (val.error) val = val.error; else val = String(val.text ?? "");
        }
        if (val instanceof Date) x.v = (val.getTime() - Date.UTC(1899, 11, 30)) / 864e5, st.nf = "date";
        else if (typeof val === "string") { x.v = val; const isF = val.length > 1 && val[0] === "=" && !!cell.formula; if (!isF && (val[0] === "=" || typeof X.parseInput(val).v !== "string")) x.t = 1 }
        else x.v = val ?? null;
        const f = cell.font || {};
        if (f.bold) st.b = true; if (f.italic) st.i = true; if (f.underline && !x.link) st.u = f.underline === "double" ? "double" : true; if (f.strike) st.st = true;
        if (f.size && f.size !== 11) st.sz = f.size; if (f.name && !["Calibri", "Sarabun", "Aptos Narrow"].includes(f.name)) st.ff = f.name;
        const fc = hex(f.color); if (fc && fc !== "#000000") st.fc = fc;
        if (cell.fill?.pattern === "solid") { const bg = hex(cell.fill.fgColor); if (bg) st.bg = bg }
        const al = cell.alignment || {};
        if (["left", "center", "right"].includes(al.horizontal)) st.al = al.horizontal;
        if (al.vertical) st.va = al.vertical === "center" ? "middle" : al.vertical; if (al.wrapText) st.wrap = true;
        if (al.indent) st.ind = Math.min(15, al.indent); if (al.textRotation === "vertical") st.rot = "v"; else if (al.textRotation) st.rot = Math.max(-90, Math.min(90, +al.textRotation || 0)); if (al.shrinkToFit) st.shrink = true;
        const b = cell.border || {}; const bd = (b.top ? 1 : 0) | (b.right ? 2 : 0) | (b.bottom ? b.bottom.style === "double" ? 20 : 4 : 0) | (b.left ? 8 : 0); if (bd) st.bd = bd;
        const dec = st.nf; fmtIn(cell.numFmt, st); if (dec === "date" && st.nf !== "datelong" && st.nf !== "time") st.nf = "date";
        if (cell.note) x.n = typeof cell.note === "string" ? cell.note : (cell.note.texts || []).map(t => t.text).join("");
        if (Object.keys(st).length) x.s = st;
        if (x.v !== null || x.s || x.n) s.cells[(rn - 1) + "," + (cn - 1)] = x;
        const dv = cell.dataValidation;
        if (dv?.type === "list" && /^".*"$/.test(dv.formulae?.[0] || "")) { const list = dv.formulae[0].slice(1, -1).split(","), key = list.join(","); const near = s.dv.find(q => q.list.join(",") === key && q.rg[1] === cn - 1 && q.rg[3] === cn - 1 && q.rg[2] === rn - 2); if (near) near.rg[2] = rn - 1; else s.dv.push({ rg: [rn - 1, cn - 1, rn - 1, cn - 1], list }) }
      });
    });
    for (const m of ws.model.merges || []) { const rg = parseRange(m); if (rg) s.merges.push(rg) }
    if (ws.autoFilter) { const a = ws.autoFilter, rg = parseRange(typeof a === "string" ? a : ""); if (rg) s.filter = { r1: rg[0], c1: rg[1], r2: rg[2], c2: rg[3], off: {} } }
    for (const cf of ws.conditionalFormattings || []) {
      const rg = parseRange(cf.ref); if (!rg) continue;
      for (const r of cf.rules || []) {
        const bg = hex(r.style?.fill?.bgColor), fc = hex(r.style?.font?.color), strip = t => String(t ?? "").replace(/^"|"$/g, "");
        if (r.type === "cellIs") { const type = { greaterThan: "gt", lessThan: "lt", equal: "eq", between: "between" }[r.operator]; if (type) s.cf.push({ rg, type, a: strip(r.formulae?.[0]), b: strip(r.formulae?.[1]), bg, fc }) }
        else if (r.type === "top10") s.cf.push({ rg, type: r.bottom ? "bottom" : "top", a: String(r.rank || 10), bg, fc });
        else if (r.type === "aboveAverage") s.cf.push({ rg, type: r.aboveAverage === false ? "below" : "above", bg, fc });
        else if (r.type === "containsText" && r.text) s.cf.push({ rg, type: "text", a: r.text, bg, fc });
        else if (r.type === "colorScale") s.cf.push({ rg, type: "scale" });
        else if (r.type === "dataBar") s.cf.push({ rg, type: "bar" });
        else if (r.type === "expression" && /^COUNTIF\(/i.test(r.formulae?.[0] || "")) s.cf.push({ rg, type: "dup", bg, fc });
        else skipped++;
      }
    }
    try {
      for (const im of ws.getImages()) {
        const media = wb.getImage(im.imageId); if (!media?.buffer || !/^(png|jpe?g|gif)$/.test(media.extension) || media.buffer.byteLength > 3e6) { skipped++; continue }
        let bin = ""; const u = new Uint8Array(media.buffer); for (let i = 0; i < u.length; i += 32768) bin += String.fromCharCode(...u.subarray(i, i + 32768));
        const pos = (n, sizes, def) => { let t = 0; for (let i = 0; i < Math.floor(n); i++) t += sizes[i] ?? def; return t + (n % 1) * (sizes[Math.floor(n)] ?? def) };
        const tl = im.range.tl, x = pos(tl.nativeCol ?? tl.col, s.cw, 88), y = pos(tl.nativeRow ?? tl.row, s.rh, 24);
        let w = im.range.ext?.width, h = im.range.ext?.height;
        if (!w && im.range.br) w = pos(im.range.br.nativeCol ?? im.range.br.col, s.cw, 88) - x, h = pos(im.range.br.nativeRow ?? im.range.br.row, s.rh, 24) - y;
        s.objs.push({ id: "i" + s.objs.length + "_" + Math.random().toString(36).slice(2, 7), type: "img", src: "data:image/" + (media.extension === "jpg" ? "jpeg" : media.extension) + ";base64," + btoa(bin), x, y, w: w || 300, h: h || 200 });
      }
    } catch (e) { console.warn(e) }
    const p = ws.pageSetup || {};
    if (ws.state === "hidden") s.hidden = true;
    if (ws.sheetProtection?.sheet) s.lock = true;
    if (d.sheets.length === 1) {
      d.page = { land: p.orientation === "landscape" ? "1" : "", paper: Object.keys(PAPERS).find(k => PAPERS[k] === p.paperSize) || "" };
      const hf = t => String(t || "").replace(/&P/g, "{หน้า}").replace(/&N/g, "{ทั้งหมด}").replace(/&[LCR]|&"[^"]*"|&\d+|&[BIUSXY]/g, "").replace(/&&/g, "&").trim();
      const head = hf(ws.headerFooter?.oddHeader), foot = hf(ws.headerFooter?.oddFooter);
      if (head) d.page.header = head; if (foot) d.page.footer = foot;
      const rows = /(\d+)\D*$/.exec(p.printTitlesRow || ""); if (rows) d.page.titles = Math.min(10, +rows[1]);
      if (p.scale && p.scale !== 100) d.page.scale = p.scale; if (p.blackAndWhite) d.page.bw = true;
    }
  });
  if (!d.sheets.length) d.sheets = XSheet.blank().sheets;
  d.active = Math.min(d.sheets.length - 1, Math.max(0, wb.views?.[0]?.activeTab || 0));
  return { data: d, skipped };
}
window.XSheetIO = { read, write };
})();
