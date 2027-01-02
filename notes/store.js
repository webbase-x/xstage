/* ร้านค้าของ X-Stage: ผังความคิดอัจฉริยะ ใบงานออกแบบพิเศษ สติกเกอร์ และกระดาษ ทุกชิ้นวาดเองในเครื่อง
   ตอนนี้ฟรีทั้งหมด (ช่อง price เตรียมไว้ให้ระบบขายในอนาคต) */
(() => {
"use strict";
const FACE = "'XS Plex Thai','XS Inter',Sarabun,Thonburi,sans-serif";
const fontsReady = () => Promise.all([400, 600, 700].map(n => document.fonts?.load(`${n} 20px 'XS Plex Thai'`, "กขค").catch(() => 0))).catch(() => 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const round = (c, x, y, w, h, r) => { r = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath() };
function text(c, str, x, y, size, colour, o = {}) {
  c.font = `${o.weight || 400} ${size}px ${FACE}`;
  if (o.max) { const w = c.measureText(str).width; if (w > o.max) c.font = `${o.weight || 400} ${size * o.max / w}px ${FACE}` }
  c.fillStyle = colour; c.textAlign = o.align || "left"; c.textBaseline = "middle"; c.fillText(str, x, y);
}
function star(c, x, y, r, points = 5, inner = .45, turn = -Math.PI / 2) {
  c.beginPath();
  for (let i = 0; i < points * 2; i++) { const a = turn + i * Math.PI / points, q = i % 2 ? r * inner : r; c[i ? "lineTo" : "moveTo"](x + Math.cos(a) * q, y + Math.sin(a) * q) }
  c.closePath();
}

/* ================= ใบงาน ================= */
const THEMES = {
  ocean: { name: "ฟ้าทะเล", a: "#0f4c75", b: "#1b9aaa", soft: "#eaf6f9", pop: "#f2a104" },
  berry: { name: "ชมพูเบอร์รี", a: "#7d2563", b: "#d6499a", soft: "#fdeff7", pop: "#f2a104" },
  forest: { name: "เขียวป่า", a: "#1c6444", b: "#3fa372", soft: "#edf8f1", pop: "#e9a23b" },
  sunset: { name: "ส้มตะวัน", a: "#b4432a", b: "#ef7b45", soft: "#fff2ea", pop: "#2aa876" },
};
const RULE = "#c3cee3", INK = "#1f2a44", MUTE = "#6b7590";
function tools(c, u, t) {
  const lines = (x, y, w, h, gap = 30 * u) => { c.strokeStyle = RULE; c.lineWidth = Math.max(1, u); const n = Math.max(1, Math.floor(h / gap)); for (let i = 1; i <= n; i++) { const at = y + h / n * i - 1; c.beginPath(); c.moveTo(x, at); c.lineTo(x + w, at); c.stroke() } };
  /* กล่องขาวมีเงา ป้ายหัวข้อคาบขอบบน */
  const card = (x, y, w, h, label, hue = t.a) => {
    c.save(); c.shadowColor = "#1f2a4420"; c.shadowBlur = 14 * u; c.shadowOffsetY = 4 * u; round(c, x, y, w, h, 14 * u); c.fillStyle = "#ffffff"; c.fill(); c.restore();
    round(c, x, y, w, h, 14 * u); c.strokeStyle = hue + "55"; c.lineWidth = 1.4 * u; c.stroke();
    if (label) { c.font = `700 ${14 * u}px ${FACE}`; const tw = Math.min(w - 20 * u, c.measureText(label).width + 26 * u); round(c, x + 12 * u, y - 12 * u, tw, 25 * u, 13 * u); c.fillStyle = hue; c.fill(); text(c, label, x + 12 * u + tw / 2, y + 1.5 * u, 14 * u, "#fff", { weight: 700, align: "center", max: tw - 14 * u }) }
  };
  const dotted = (x, y, w) => { c.strokeStyle = "#9aa6c0"; c.lineWidth = 1.2 * u; c.setLineDash([2 * u, 4 * u]); c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.stroke(); c.setLineDash([]) };
  return { lines, card, dotted };
}
const ART = {
  book: (c, r) => { c.beginPath(); c.moveTo(0, -r * .32); c.bezierCurveTo(-r * .25, -r * .55, -r * .6, -r * .52, -r * .7, -r * .36); c.lineTo(-r * .7, r * .4); c.bezierCurveTo(-r * .5, r * .26, -r * .22, r * .28, 0, r * .48);
    c.bezierCurveTo(r * .22, r * .28, r * .5, r * .26, r * .7, r * .4); c.lineTo(r * .7, -r * .36); c.bezierCurveTo(r * .6, -r * .52, r * .25, -r * .55, 0, -r * .32); c.closePath(); c.fill(); c.beginPath(); c.moveTo(0, -r * .32); c.lineTo(0, r * .48); c.stroke() },
  bulb: (c, r) => { c.beginPath(); c.arc(0, -r * .16, r * .42, Math.PI * .8, Math.PI * 2.2); c.lineTo(r * .18, r * .34); c.lineTo(-r * .18, r * .34); c.closePath(); c.fill(); c.stroke(); for (const y of [.46, .58]) { c.beginPath(); c.moveTo(-r * .16, r * y); c.lineTo(r * .16, r * y); c.stroke() } },
  search: (c, r) => { c.beginPath(); c.arc(-r * .12, -r * .12, r * .4, 0, 7); c.fill(); c.stroke(); c.lineWidth *= 2.2; c.beginPath(); c.moveTo(r * .2, r * .2); c.lineTo(r * .56, r * .56); c.stroke() },
  pencil: (c, r) => { c.save(); c.rotate(Math.PI / 4); c.beginPath(); c.moveTo(-r * .18, -r * .62); c.lineTo(r * .18, -r * .62); c.lineTo(r * .18, r * .3); c.lineTo(0, r * .64); c.lineTo(-r * .18, r * .3); c.closePath(); c.fill(); c.stroke();
    for (const y of [-r * .4, r * .3]) { c.beginPath(); c.moveTo(-r * .18, y); c.lineTo(r * .18, y); c.stroke() } c.restore() },
};
/* แถบหัวใบงาน คืนตำแหน่งที่เริ่มวางเนื้อหา */
function masthead(c, w, u, t, title, sub, art) {
  const H = 100 * u, g = c.createLinearGradient(0, 0, w, H); g.addColorStop(0, t.a); g.addColorStop(1, t.b);
  c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w, H - 14 * u); c.bezierCurveTo(w * .72, H + 14 * u, w * .36, H - 30 * u, 0, H); c.closePath(); c.fillStyle = g; c.fill();
  c.save(); c.clip(); c.fillStyle = "#ffffff1c"; for (const [x, y, r] of [[w * .58, -10, 54], [w * .74, H * .9, 30], [w - 20 * u, 14, 66]]) { c.beginPath(); c.arc(x, y * 1, r * u, 0, 7); c.fill() } c.restore();
  const left = Math.max(64, 22 * u), r = 30 * u, ax = w - r - 16 * u;
  text(c, title, left, 40 * u, 28 * u, "#fff", { weight: 700, max: ax - r - left - 8 * u });
  text(c, sub, left, 68 * u, 13 * u, "#ffffffd8", { max: ax - r - left - 8 * u });
  c.beginPath(); c.arc(ax, 45 * u, r, 0, 7); c.fillStyle = "#ffffff"; c.fill();
  c.save(); c.translate(ax, 45 * u); c.fillStyle = t.soft; c.strokeStyle = t.a; c.lineWidth = 2.4 * u; c.lineCap = c.lineJoin = "round"; ART[art](c, r * .92); c.restore();
  return H + 12 * u;
}
function nameRow(c, y, w, m, u, K) {
  const items = [["ชื่อ", .46], ["ชั้น", .14], ["เลขที่", .16], ["วันที่", .24]]; let x = m;
  for (const [label, part] of items) { const span = (w - m * 2) * part; c.font = `600 ${13 * u}px ${FACE}`; const lw = c.measureText(label).width; text(c, label, x, y, 13 * u, INK, { weight: 600 }); K.dotted(x + lw + 4 * u, y + 7 * u, Math.max(6, span - lw - 10 * u)); x += span }
  return y + 30 * u;
}
const SHEETS = {
  "x-reading": { title: "บันทึกรักการอ่าน", sub: "อ่านแล้วคิด เขียนแล้วจำ", art: "book", draw(c, a, u, t, K, wide) {
    const g = 22 * u;
    const left = wide ? { x: a.x, y: a.y, w: (a.w - g) * .5, h: a.h - 40 * u } : a;
    const right = wide ? { x: a.x + left.w + g, y: a.y, w: a.w - left.w - g, h: left.h } : null;
    const H = wide ? left.h : a.h - 40 * u, col = left;
    const h1 = 84 * u; K.card(col.x, col.y, col.w, h1, "หนังสือเล่มนี้");
    [["ชื่อเรื่อง", 34], ["ผู้แต่ง", 66]].forEach(([l, y]) => { text(c, l, col.x + 14 * u, col.y + y * u, 13 * u, MUTE); K.dotted(col.x + 78 * u, col.y + (y + 7) * u, col.w - 92 * u) });
    const rest = H - h1 - g, boxes = wide ? [["เรื่องย่อ", 1]] : [["เรื่องย่อ", .4], ["pair", .32], ["ข้อคิดที่นำไปใช้ได้", .28]];
    const drawBox = (x, y, w, h, label, hue) => { K.card(x, y, w, h, label, hue); K.lines(x + 14 * u, y + 12 * u, w - 28 * u, h - 22 * u) };
    const pair = (x, y, w, h) => { const half = (w - g * .6) / 2; drawBox(x, y, half, h, "ตัวละครที่ชอบ", t.b); K.card(x + half + g * .6, y, half, h, "วาดภาพประกอบ", t.pop); text(c, "🎨", x + w - 22 * u, y + h - 20 * u, 18 * u, INK, { align: "center" }) };
    let y = col.y + h1 + g;
    if (wide) { drawBox(col.x, y, col.w, rest, "เรื่องย่อ", t.a); const each = (right.h - g) / 2; pair(right.x, right.y, right.w, each); drawBox(right.x, right.y + each + g, right.w, each, "ข้อคิดที่นำไปใช้ได้", t.a) }
    else for (const [label, part] of boxes) { const h = (rest - g * 2) * part; if (label === "pair") pair(col.x, y, col.w, h); else drawBox(col.x, y, col.w, h, label, t.a); y += h + g }
    const sy = a.y + a.h - 14 * u; text(c, "ให้ดาวหนังสือ", a.x + 4 * u, sy, 14 * u, t.a, { weight: 700 });
    for (let i = 0; i < 5; i++) { star(c, a.x + 118 * u + i * 30 * u, sy, 12 * u); c.fillStyle = "#fff"; c.fill(); c.strokeStyle = t.pop; c.lineWidth = 2 * u; c.lineJoin = "round"; c.stroke() }
  } },
  "x-kwl": { title: "ตาราง KWL", sub: "ก่อนเรียน ระหว่างเรียน หลังเรียน", art: "bulb", draw(c, a, u, t, K) {
    const g = 10 * u, col = (a.w - g * 2) / 3, foot = Math.min(110 * u, a.h * .18), h = a.h - foot - 18 * u;
    [["K", "รู้อะไรแล้ว", t.a], ["W", "อยากรู้อะไร", t.b], ["L", "ได้เรียนรู้อะไร", t.pop]].forEach(([letter, label, hue], i) => {
      const x = a.x + i * (col + g); K.card(x, a.y, col, h, "", hue);
      round(c, x, a.y, col, 76 * u, 14 * u); c.fillStyle = hue; c.fill(); c.fillRect(x, a.y + 50 * u, col, 26 * u);
      text(c, letter, x + col / 2, a.y + 30 * u, 32 * u, "#fff", { weight: 700, align: "center" }); text(c, label, x + col / 2, a.y + 60 * u, 12.5 * u, "#fff", { weight: 600, align: "center", max: col - 10 * u });
      K.lines(x + 9 * u, a.y + 84 * u, col - 18 * u, h - 96 * u, 34 * u);
    });
    const y = a.y + h + 18 * u; K.card(a.x, y, a.w, foot, "สิ่งที่อยากค้นคว้าต่อ", t.a); K.lines(a.x + 14 * u, y + 12 * u, a.w - 28 * u, foot - 22 * u);
  } },
  "x-words": { title: "คลังคำของฉัน", sub: "อ่านได้ เข้าใจความหมาย ใช้เป็น", art: "search", draw(c, a, u, t, K, wide) {
    const cols = wide ? 2 : 1, rows = wide ? 2 : 3, g = 22 * u, w = (a.w - g * (cols - 1)) / cols, h = (a.h - g * (rows - 1)) / rows;
    for (let i = 0; i < cols * rows; i++) {
      const x = a.x + (i % cols) * (w + g), y = a.y + Math.floor(i / cols) * (h + g), hue = [t.a, t.b, t.pop, t.a][i];
      K.card(x, y, w, h, "คำที่ " + "๑๒๓๔"[i], hue);
      const bw = w * .36, top = y + 20 * u, inner = h - 30 * u;
      round(c, x + 10 * u, top, bw, inner * .52, 10 * u); c.fillStyle = t.soft; c.fill(); text(c, "เขียนคำ", x + 10 * u + bw / 2, top + 11 * u, 10.5 * u, MUTE, { align: "center" });
      round(c, x + 10 * u, top + inner * .58, bw, inner * .42, 10 * u); c.strokeStyle = hue + "70"; c.lineWidth = 1.2 * u; c.setLineDash([4 * u, 4 * u]); c.stroke(); c.setLineDash([]); text(c, "วาดภาพ", x + 10 * u + bw / 2, top + inner * .58 + 11 * u, 10.5 * u, MUTE, { align: "center" });
      const rx = x + bw + 20 * u, rw = w - bw - 30 * u;
      ["อ่านว่า", "ความหมาย", "แต่งประโยค"].forEach((l, k) => { const ry = top + inner / 3 * k; text(c, l, rx, ry + 8 * u, 11.5 * u, hue, { weight: 700 }); K.lines(rx, ry + 12 * u, rw, inner / 3 - 14 * u, 24 * u) });
    }
  } },
  "x-story": { title: "เล่าเรื่องสามตอน", sub: "วาดภาพ แล้วเล่าเป็นประโยค", art: "pencil", draw(c, a, u, t, K, wide) {
    const g = 22 * u, names = [["๑", "ตอนต้น · เริ่มเรื่อง"], ["๒", "ตอนกลาง · เกิดอะไรขึ้น"], ["๓", "ตอนจบ · ลงเอยอย่างไร"]];
    names.forEach(([n, label], i) => {
      const hue = [t.a, t.b, t.pop][i], b = wide ? { w: (a.w - g * 2) / 3, h: a.h, x: a.x + i * ((a.w - g * 2) / 3 + g), y: a.y } : { w: a.w, h: (a.h - g * 2) / 3, x: a.x, y: a.y + i * ((a.h - g * 2) / 3 + g) };
      K.card(b.x, b.y, b.w, b.h, n + "  " + label, hue);
      const pic = wide ? { x: b.x + 10 * u, y: b.y + 22 * u, w: b.w - 20 * u, h: b.h * .52 } : { x: b.x + 10 * u, y: b.y + 20 * u, w: b.w * .42, h: b.h - 30 * u };
      round(c, pic.x, pic.y, pic.w, pic.h, 10 * u); c.fillStyle = t.soft; c.fill();
      if (wide) K.lines(b.x + 12 * u, pic.y + pic.h + 6 * u, b.w - 24 * u, b.y + b.h - pic.y - pic.h - 16 * u);
      else K.lines(pic.x + pic.w + 10 * u, b.y + 18 * u, b.w - pic.w - 30 * u, b.h - 30 * u);
    });
  } },
};
/* tpl = {id, w, h, th, topic} พิกัดเดียวกับลายมือ */
function sheet(c, tpl) {
  const S = SHEETS[tpl.id], t = THEMES[tpl.th] || THEMES.ocean; if (!S || !(tpl.w > 120) || !(tpl.h > 160)) return;
  const w = tpl.w, h = tpl.h, wide = w > h * 1.05, u = clamp(Math.min(w / (wide ? 900 : 393), h / (wide ? 520 : 690)), .6, 1.7), K = tools(c, u, t);
  c.save(); c.lineCap = "round"; c.fillStyle = "#fbfcfe"; c.fillRect(0, 0, w, h);
  let y = masthead(c, w, u, t, tpl.topic || S.title, tpl.topic ? S.title : S.sub, S.art);
  const m = 14 * u; y = nameRow(c, y + 8 * u, w, m, u, K) + 10 * u;
  /* เว้นด้านล่างให้ปุ่มย่อขยาย */
  S.draw(c, { x: m, y, w: w - m * 2, h: h - y - 52 }, u, t, K, wide);
  c.restore();
}

/* ================= สติกเกอร์ ================= */
const SIZE = 300;
function fitLines(c, str, max, size, weight) {
  c.font = `${weight} ${size}px ${FACE}`;
  let lines = [str];
  if (c.measureText(str).width > max) { const at = str.indexOf(" "); if (at > 0) lines = [str.slice(0, at), str.slice(at + 1)];
    else if (window.Intl?.Segmenter) { const parts = [...new Intl.Segmenter("th", { granularity: "word" }).segment(str)].map(x => x.segment); let best = null; for (let i = 1; i < parts.length; i++) { const two = [parts.slice(0, i).join(""), parts.slice(i).join("")], wide = Math.max(...two.map(x => c.measureText(x).width)); if (!best || wide < best[0]) best = [wide, two] } if (best) lines = best[1] } }
  const wide = Math.max(...lines.map(x => c.measureText(x).width));
  return { lines, size: wide > max ? size * max / wide : size };
}
function words3(c, str, x, y, max, size, colour, o = {}) {
  const { lines, size: s } = fitLines(c, str, max, size, 700); c.font = `700 ${s}px ${FACE}`; c.textAlign = "center"; c.textBaseline = "middle";
  lines.forEach((l, i) => { const at = y + (i - (lines.length - 1) / 2) * s * 1.28; if (o.edge) { c.strokeStyle = o.edge; c.lineWidth = s * .16; c.lineJoin = "round"; c.strokeText(l, x, at) } c.fillStyle = colour; c.fillText(l, x, at) });
}
/* ขอบขาวแบบสติกเกอร์ไดคัท พร้อมเงา */
function cut(c, path) { c.save(); c.shadowColor = "#0f172a47"; c.shadowBlur = 12; c.shadowOffsetY = 6; c.lineJoin = "round"; c.lineWidth = 18; c.strokeStyle = c.fillStyle = "#fff"; path(); c.stroke(); c.fill(); c.restore() }
const grad = (c, y0, y1, a, b) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g };
const KINDS = {
  medal(c, label, [light, dark]) {
    const tail = (s) => { c.beginPath(); c.moveTo(150 + s * 8, 160); c.lineTo(150 + s * 66, 172); c.lineTo(150 + s * 82, 282); c.lineTo(150 + s * 52, 262); c.lineTo(150 + s * 26, 286); c.closePath() };
    for (const s of [-1, 1]) { cut(c, () => tail(s)); tail(s); c.fillStyle = grad(c, 170, 285, light, dark); c.fill() }
    const ring = () => { c.beginPath(); for (let i = 0; i <= 120; i++) { const a = i / 120 * Math.PI * 2, r = 112 + Math.sin(a * 24) * 5; c[i ? "lineTo" : "moveTo"](150 + Math.cos(a) * r, 132 + Math.sin(a) * r) } c.closePath() };
    cut(c, ring); ring(); c.fillStyle = grad(c, 20, 245, "#ffe89a", "#c98a1b"); c.fill();
    c.beginPath(); c.arc(150, 132, 92, 0, 7); c.fillStyle = grad(c, 40, 224, light, dark); c.fill(); c.strokeStyle = "#fff6cf"; c.lineWidth = 5; c.stroke();
    for (const [x, y, r] of [[112, 84, 11], [150, 72, 16], [188, 84, 11]]) { star(c, x, y, r); c.fillStyle = "#ffe27a"; c.fill() }
    words3(c, label, 150, 145, 150, 44, "#fff");
  },
  stamp(c, label, [colour]) {
    c.translate(150, 150); c.rotate(-.2); c.translate(-150, -150);
    c.beginPath(); c.arc(150, 150, 134, 0, 7); c.fillStyle = "#ffffffe0"; c.fill();
    c.strokeStyle = c.fillStyle = colour;
    c.lineWidth = 11; c.beginPath(); c.arc(150, 150, 128, 0, 7); c.stroke(); c.lineWidth = 4; c.beginPath(); c.arc(150, 150, 110, 0, 7); c.stroke();
    for (const y of [68, 232]) for (const [dx, r] of [[-34, 9], [0, 13], [34, 9]]) { star(c, 150 + dx, y + (dx ? (y < 150 ? 6 : -6) : 0), r); c.fill() }
    c.lineWidth = 5; for (const y of [104, 196]) { c.beginPath(); c.moveTo(52, y); c.lineTo(248, y); c.stroke() }
    words3(c, label, 150, 151, 206, 56, colour);
    /* รอยหมึกไม่สม่ำเสมอแบบตรายาง */
    c.globalCompositeOperation = "destination-out"; let n = 7;
    for (let i = 0; i < 520; i++) { n = (n * 16807) % 2147483647; const x = n % 300; n = (n * 16807) % 2147483647; const y = n % 300; c.beginPath(); c.arc(x, y, .6 + n % 17 / 10, 0, 7); c.fillStyle = "#000000b0"; c.fill() }
    c.globalCompositeOperation = "source-over";
  },
  burst(c, label, [light, dark]) {
    const shape = () => star(c, 150, 150, 136, 16, .82);
    cut(c, shape); shape(); c.fillStyle = grad(c, 20, 280, light, dark); c.fill();
    c.beginPath(); c.arc(150, 150, 94, 0, 7); c.setLineDash([3, 10]); c.lineCap = "round"; c.strokeStyle = "#ffffffd0"; c.lineWidth = 5; c.stroke(); c.setLineDash([]);
    for (const [x, y, r] of [[92, 88, 14], [214, 96, 9], [206, 216, 13], [88, 208, 8]]) { star(c, x, y, r, 4, .3); c.fillStyle = "#fff"; c.fill() }
    words3(c, label, 150, 152, 178, 50, "#fff", { edge: dark });
  },
  bubble(c, label, [light, dark]) {
    const shape = () => { c.beginPath(); const x = 22, y = 58, w = 256, h = 160, r = 74; c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.lineTo(128, y + h); c.lineTo(74, y + h + 46); c.lineTo(86, y + h - 2); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath() };
    cut(c, shape); shape(); c.fillStyle = grad(c, 58, 220, light, dark); c.fill();
    round(c, 60, 72, 120, 12, 6); c.fillStyle = "#ffffff59"; c.fill();
    words3(c, label, 150, 141, 212, 52, "#fff", { edge: dark });
    for (const [x, y, r, f] of [[254, 60, 24, "#ffd23f"], [40, 46, 14, "#ff7aa2"]]) { star(c, x, y, r); c.lineJoin = "round"; c.strokeStyle = "#fff"; c.lineWidth = 9; c.stroke(); c.fillStyle = f; c.fill() }
  },
  coin(c, label) {
    const disc = () => { c.beginPath(); c.arc(150, 150, 128, 0, 7) };
    cut(c, disc); disc(); c.fillStyle = grad(c, 20, 280, "#ffe58a", "#c3841a"); c.fill();
    c.beginPath(); c.arc(150, 150, 104, 0, 7); c.fillStyle = grad(c, 45, 255, "#f7c948", "#e9a823"); c.fill(); c.strokeStyle = "#fff3c4"; c.lineWidth = 5; c.stroke();
    c.fillStyle = "#fff3c4"; for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; c.beginPath(); c.arc(150 + Math.cos(a) * 116, 150 + Math.sin(a) * 116, 4, 0, 7); c.fill() }
    words3(c, label, 153, 160, 160, label.length > 1 ? 104 : 136, "#8a5a0a"); words3(c, label, 150, 156, 160, label.length > 1 ? 104 : 136, "#fffdf2");
  },
};
const HUES = { red: ["#ff7a7a", "#c9243f"], blue: ["#57b2f5", "#1d4ed8"], green: ["#5fd39a", "#0f7a55"], purple: ["#b18cf5", "#6a32c9"], orange: ["#ffb452", "#e0580b"], pink: ["#ff8fbd", "#c81e6e"], teal: ["#4fd1d9", "#0b6e86"] };
const set = (kind, list) => list.map(([label, hue]) => ({ kind, label, hue: HUES[hue] || [hue, hue] }));

/* ================= สินค้า ================= */
const PACKS = [
  /* ผังความคิดทุกรูปแบบเป็นชุดเดียวกัน (สิทธิ์ t-map) รับครั้งเดียวใช้ได้ครบ */
  ...XMind.kinds.map(([kind, name, tip]) => kind === "mind"
    ? { id: "t-map", cat: "smart", kind, name, note: "แตะเพิ่มกิ่ง จัดผังให้เอง สอนทีละกิ่ง · รับครั้งเดียวได้ครบ 12 รูปแบบ" }
    : { id: "t-map-" + kind, own: "t-map", cat: "smart", kind, name, note: tip }),
  { id: "t-reading", cat: "sheet", tpl: "x-reading", name: "บันทึกรักการอ่าน", note: "ใบงานสี เลือกธีมและหัวเรื่องได้" },
  { id: "t-kwl", cat: "sheet", tpl: "x-kwl", name: "ตาราง KWL", note: "สามคอลัมน์พร้อมช่องค้นคว้าต่อ" },
  { id: "t-words", cat: "sheet", tpl: "x-words", name: "คลังคำของฉัน", note: "บัตรคำ คำอ่าน ความหมาย ประโยค และภาพ" },
  { id: "t-story", cat: "sheet", tpl: "x-story", name: "เล่าเรื่องสามตอน", note: "ต้น กลาง จบ พร้อมช่องวาดภาพ" },
  { id: "s-praise", cat: "sticker", name: "เหรียญรางวัล", note: "เหรียญริบบิ้นคำชม ๖ แบบ", items: set("medal", [["เก่งมาก", "blue"], ["ดีเยี่ยม", "red"], ["ยอดเยี่ยม", "purple"], ["ตั้งใจดี", "pink"], ["อ่านคล่อง", "teal"], ["ลายมือสวย", "green"]]) },
  { id: "s-mark", cat: "sticker", name: "ตราประทับตรวจงาน", note: "ตรายางสำหรับตรวจใบงาน ๖ แบบ", items: set("stamp", [["ตรวจแล้ว", "#c9243f"], ["ส่งแล้ว", "#0f7a55"], ["แก้ไข", "#e0580b"], ["ดีมาก", "#1d4ed8"], ["ผ่าน", "#6a32c9"], ["ลองอีกครั้ง", "#b4432a"]]) },
  { id: "s-cheer", cat: "sticker", name: "ป้ายให้กำลังใจ", note: "ป้ายคำพูดและดาวกระจาย ๘ แบบ", items: [...set("bubble", [["สู้ๆ นะ", "orange"], ["ทำได้แล้ว", "green"], ["พยายามต่อไป", "blue"], ["ขอบคุณนะ", "pink"]]), ...set("burst", [["เยี่ยมไปเลย", "red"], ["ว้าว!", "purple"], ["สุดยอด", "orange"], ["ภูมิใจ", "teal"]])] },
  { id: "s-thai", cat: "sticker", name: "เหรียญเลขไทย", note: "เหรียญทองสะสมแต้ม ๑ ถึง ๑๐", items: set("coin", ["๑", "๒", "๓", "๔", "๕", "๖", "๗", "๘", "๙", "๑๐"].map(n => [n, "orange"])) },
  { id: "p-story", cat: "paper", name: "วาดภาพเล่าเรื่อง", note: "แถบพื้นที่วาดและเส้นเขียนมีแนวนำ", pat: "story" },
  { id: "p-vocab", cat: "paper", name: "ตารางคำศัพท์", note: "ช่องคำเน้นสี พร้อมเส้นประนำ", pat: "vocab" },
  { id: "p-wide", cat: "paper", name: "คัดลายมือเส้นใหญ่", note: "แถบสีบอกตัวอักษรและสระบน", pat: "thaiwide" },
].map(p => ({ price: 0, ...p }));
const CATS = [["all", "ทั้งหมด"], ["smart", "ผังความคิด"], ["sheet", "ใบงาน"], ["sticker", "สติกเกอร์"], ["paper", "กระดาษ"], ["mine", "ของฉัน"]];
const byId = new Map(PACKS.map(p => [p.id, p]));

/* รหัสสติกเกอร์: x:ชุด:ลำดับ */
const find = code => { const [, pack, i] = String(code).split(":"); return byId.get(pack)?.items?.[+i] };
const made = new Map();
function art(code) {
  let o = made.get(code); if (o) return o;
  const item = find(code); if (!item) return null;
  o = document.createElement("canvas"); o.width = o.height = SIZE;
  KINDS[item.kind](o.getContext("2d"), item.label, item.hue);
  made.set(code, o); return o;
}
const copy = src => { const o = document.createElement("canvas"); o.width = src.width; o.height = src.height; o.getContext("2d").drawImage(src, 0, 0); return o };
const codes = p => p.items.map((x, i) => "x:" + p.id + ":" + i);
const thumb = code => { const o = copy(art(code)); o.className = "xstk"; return o };
function place(code, p, w) {
  const src = art(code); if (!src) return;
  const size = w * 8 + 56;
  push({ t: "img", img: copy(src), c: "#000000", w: 1, sticker: code, pts: [[p[0] - size / 2, p[1] - size / 2], [p[0] + size / 2, p[1] + size / 2]] });
  redraw();
}

/* ---------- ผังความคิด ---------- */
function board() {
  const r = cv.getBoundingClientRect(), [sx, sy] = scrolled();
  return { sx, sy, w: r.width / (Z * V), h: r.height / (Z * V) };
}
function putMap(result) {
  showDraw(true); setTool("lasso");
  const b = board(), z = Math.min((b.w - 16) / result.w, (b.h - 90) / result.h, 1), W = result.w * z, H = result.h * z, x = b.sx + (b.w - W) / 2, y = b.sy + Math.max(8, (b.h - H) / 2);
  const item = { t: "img", img: result.canvas, c: "#000000", w: 1, map: result.map, pts: [[x, y], [x + W, y + H]] };
  push(item); choose([item]);
}
function editMap(item) {
  closeEdit();
  const pg = page();
  XMind.open(item.map, result => {
    if (pg !== page() || !pg.s.includes(item)) return void toast("ไม่พบผังเดิมในหน้านี้");
    const [a, b] = item.pts, z = (b[0] - a[0]) / (item.map.nw || result.w), W = result.w * z, H = result.h * z, cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
    const next = { ...item, img: result.canvas, map: result.map, crop: undefined, base0: 0, base1: 0, pts: [[cx - W / 2, cy - H / 2], [cx + W / 2, cy + H / 2]] };
    commit(pg.s.map(k => k === item ? next : k)); choose([next]);
  });
}
const blankPaper = pat => ({ pat, col: "#ffffff", size: 1 });
async function newNote(name, pat = "plain") {
  view = "docs";
  const x = newEntry("note", autoName(window.T ? window.T(name) : name), { paper: blankPaper(pat) });
  draftNew(x);
  await openEntry(x);
  return x;
}
/* สมุดที่กำลังเปิดค้างอยู่ (ถ้ามี) */
const openNote = () => { const e = trail[ti]; return e && e.doc && !e.f && (N.lib || []).find(x => x.fid === e.doc && x.kind === "note") || null };
/* ---------- หน้าต่างตั้งค่าก่อนใช้ ---------- */
function dialog(title, ...content) {
  const d = el("dialog", { id: "xshop" }), close = () => { d.close(); d.remove() };
  d.append(el("div", { className: "shop-head" }, el("b", { textContent: title }), el("button", { type: "button", textContent: "✕", ariaLabel: "ปิด", onclick: close })), ...content);
  d.addEventListener("cancel", e => { e.preventDefault(); close() });
  document.body.append(d); d.showModal(); return close;
}
const size = () => { const W = innerWidth, H = innerHeight; return { w: Math.round(Math.min(W, 1400)), h: Math.round(Math.max(420, H - (W < 700 ? 130 : 140))) } };
function customise(p, into) {
  let th = "ocean";
  const page_ = size(), cvs = el("canvas", { className: "shop-sheet" }), topic = el("input", { type: "text", maxLength: 60, placeholder: "หัวเรื่อง (เว้นว่างได้)" });
  topic.setAttribute("aria-label", "หัวเรื่องของใบงาน");
  const drawIt = () => { const k = Math.min(2, 560 / page_.w); cvs.width = Math.round(page_.w * k); cvs.height = Math.round(page_.h * k); const c = cvs.getContext("2d"); c.scale(k, k); sheet(c, { id: p.tpl, ...page_, th, topic: topic.value.trim() }) };
  const chips = el("div", { className: "shop-themes" }, ...Object.entries(THEMES).map(([k, t]) => { const b = el("button", { type: "button", title: t.name, ariaLabel: "ธีม " + t.name, className: k === th ? "on" : "", onclick: () => { th = k; [...chips.children].forEach(x => x.classList.toggle("on", x === b)); drawIt() } }); b.style.background = `linear-gradient(135deg,${t.a},${t.b})`; b.dataset.th = k; return b }));
  topic.oninput = drawIt;
  const go = el("button", { type: "button", className: "primary", textContent: into ? into.label : "สร้างใบงาน", onclick: async () => {
    const value = topic.value.trim(); close();
    if (into) return void into.use(th, value);
    const x = await newNote(value || p.name);
    setTimeout(() => {
      if (trail[ti]?.doc !== x.fid) return;
      page().tpl = { id: p.tpl, w: Math.round(cv.clientWidth), h: Math.round(cv.clientHeight), th, ...(value ? { topic: value } : {}) };
      vKey = []; doneKey = []; draftMark(x.fid, false); inkSoon(); redraw();
    }, 250);
  } });
  const close = dialog(p.name, el("div", { className: "shop-view" }, cvs), chips, topic, go);
  drawIt(); fontsReady().then(drawIt);
}
async function use(p) {
  if (p.cat === "sticker") return void walert("เปิดสมุดบันทึกหรือไฟล์ แล้วเลือกเครื่องมือ “สติกเกอร์” จะเห็นชุดนี้เป็นแท็บใหม่");
  if (p.cat === "paper") return void await newNote(p.name, p.pat);
  if (p.cat === "sheet") return customise(p);
  await fontsReady();
  XMind.open(null, async result => { await newNote(p.name); setTimeout(() => putMap(result), 250) }, p.kind);
}

/* ---------- หน้าร้าน ---------- */
const put = (id, on) => {
  const s = storeState(); s[id] = { on: on ? 1 : 0, at: Date.now() };
  try { localStorage.setItem(STOREKEY, JSON.stringify(s)) } catch (e) { toast("พื้นที่เก็บข้อมูลของเครื่องเต็ม"); return false }
  userSet("store"); dispatchEvent(new Event("xstore")); return true;
};
let cat = "all";
const pics = new Map();
function preview(p) {
  const box = el("div", { className: "shop-pic " + p.cat });
  if (p.cat === "paper") tileBg(box, paperTile(p.pat, "#ffffff", p.pat === "story" ? .22 : .6, 2));
  else if (p.cat === "sticker") box.append(...codes(p).slice(0, 3).map(thumb));
  else {
    let o = pics.get(p.id);
    if (!o) {
      if (p.cat === "sheet") { o = el("canvas", { width: 786, height: 520 }); const c = o.getContext("2d"); c.scale(2, 2); sheet(c, { id: p.tpl, w: 393, h: 690, th: { "x-reading": "ocean", "x-kwl": "forest", "x-words": "berry", "x-story": "sunset" }[p.tpl] }) }
      else o = XMind.render({ v: 1, layout: "both", kind: p.kind, theme: "fresh", root: XMind.kinds.find(k => k[0] === p.kind)[3]() }, .8).canvas;
      pics.set(p.id, o);
    }
    box.append(copy(o));
  }
  return box;
}
function card(p, hero) {
  const right = p.own || p.id, mine = owned(right), box = el("div", { className: "shop-card" + (hero ? " hero" : "") }, preview(p));
  box.dataset.pack = p.id;
  const act = mine
    ? el("div", { className: "shop-act" }, el("button", { type: "button", className: "primary", textContent: "ใช้เลย", onclick: () => use(p).catch(e => { console.warn(e); walert("เปิดไม่สำเร็จ") }) }),
      cat === "mine" ? el("button", { type: "button", textContent: "เอาออก", onclick: () => { if (put(right, false)) libRender() } }) : el("span", { className: "shop-got", textContent: "✓ รับแล้ว" }))
    : el("div", { className: "shop-act" }, el("button", { type: "button", className: "primary", textContent: "รับฟรี", onclick: () => { if (put(right, true)) { toast("รับแล้ว ใช้ได้ทันที"); libRender() } } }), el("span", { className: "shop-got", textContent: "ฟรี" }));
  box.append(el("div", { className: "shop-info" }, ...(hero ? [el("i", { textContent: "เด่น" })] : []), el("b", { textContent: p.name }), el("small", { textContent: p.note }), act));
  return box;
}
function draw(grid, q) {
  const tabs = el("div", { className: "shop-tabs", role: "tablist" }, ...CATS.map(([k, t]) => el("button", { type: "button", role: "tab", textContent: t, className: k === cat ? "on" : "", ariaSelected: String(k === cat), onclick: () => { cat = k; libRender() } })));
  const list = PACKS.filter(p => (cat === "all" || (cat === "mine" ? owned(p.own || p.id) : p.cat === cat)) && (!q || (p.name + " " + (window.T ? window.T(p.name) : "")).toLowerCase().includes(q)));
  const hero = cat === "all" && !q;
  const cards = list.map(p => card(p, hero && p.id === "t-map"));
  const y = grid.scrollTop;
  grid.replaceChildren(tabs, ...(cards.length ? cards : [el("p", { className: "shop-none", textContent: cat === "mine" ? "ยังไม่มีของที่รับไว้ เลือกจากหมวดอื่นแล้วแตะ “รับฟรี”" : "ไม่พบรายการ" })]));
  grid.scrollTop = y;
}
document.head.append(el("style", { textContent: `
#addmap[hidden]{display:none!important}
#xpick{width:min(640px,100vw - 16px);height:min(640px,100dvh - 24px);max-height:none;max-width:none;border:1px solid var(--line);border-radius:20px;padding:12px;background:var(--card);color:var(--ink);display:flex;flex-direction:column;gap:8px;box-sizing:border-box}
#xpick:not([open]){display:none}#xpick::backdrop{background:#0f172a88}
#xpick button{margin:0;box-shadow:none}
#xpick .shop-head{display:flex;align-items:center;gap:8px}#xpick .shop-head b{flex:1;font-size:1.05rem}
#xpick .pick-tabs{display:flex;gap:4px;overflow-x:auto;padding:4px;background:var(--soft,#eef1f7);border-radius:999px;scrollbar-width:none;flex:none}
#xpick .pick-tabs button{flex:1 0 auto;min-height:36px;padding:0 10px;border:0;border-radius:999px;background:transparent;color:var(--ink);font-size:.9rem}
#xpick .pick-tabs button.on{background:#c2410c;color:#fff}
@media(max-width:480px){#xpick .pick-tabs button{flex:1 1 auto;padding:0 4px;font-size:.82rem}}
#xpick .pick-body{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:8px}
#xpick h4{margin:6px 0 0;font-size:.9rem;color:var(--mute)}
#xpick .pick-grid{display:grid;gap:8px;grid-auto-rows:max-content;flex:none}
#xpick .pick-grid.small{grid-template-columns:repeat(auto-fill,minmax(74px,1fr))}
#xpick .pick-grid.emoji{grid-template-columns:repeat(auto-fill,minmax(46px,1fr))}
#xpick .pick-grid.wide{grid-template-columns:repeat(auto-fill,minmax(140px,1fr))}
#xpick .pick-sticker{height:74px;padding:4px;min-width:0;background:var(--card);border:1px solid var(--line);border-radius:14px}#xpick .pick-sticker canvas{width:100%;height:100%;object-fit:contain;pointer-events:none}
#xpick .pick-emoji{height:46px;min-width:0;padding:0;font-size:1.6rem;background:var(--card);border:1px solid var(--line);border-radius:12px}
#xpick .pick-card{position:relative;display:flex;flex-direction:column;align-items:stretch;gap:6px;padding:6px;height:auto;min-width:0;background:var(--card);border:1px solid var(--line);border-radius:14px;color:var(--ink);white-space:normal}
#xpick .pick-card .shop-pic{height:96px;border-radius:10px;pointer-events:none}#xpick .pick-card .shop-pic.smart{padding:4px}
#xpick .pick-card span{font-size:.82rem;line-height:1.35}
#xpick .pick-card i{position:absolute;right:8px;top:8px;font:700 .68rem/1 inherit;font-style:normal;background:#15803d;color:#fff;padding:3px 7px;border-radius:99px}
#xpick .pick-more{min-height:42px;flex:none;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink)}
#lgrid.shop{display:grid;grid-template-columns:repeat(auto-fill,minmax(158px,1fr));grid-auto-rows:max-content;gap:12px;align-content:start;align-items:stretch}
#lgrid.shop>.shop-tabs,#lgrid.shop>.shop-none,#lgrid.shop>.shop-card.hero{grid-column:1/-1}
.shop-tabs{display:flex;gap:4px;overflow-x:auto;padding:4px;background:var(--soft,#eef1f7);border-radius:999px;scrollbar-width:none;justify-self:start;max-width:100%;box-sizing:border-box}.shop-tabs::-webkit-scrollbar{display:none}
#lgrid .shop-tabs button{flex:1 0 auto;margin:0;min-height:34px;padding:0 10px;border:0;border-radius:999px;background:transparent;box-shadow:none;color:var(--ink);font-size:.9rem}
#lgrid .shop-tabs button.on{background:var(--cat,var(--brand));color:#fff}
.shop-card{display:flex;flex-direction:column;background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:18px;text-align:left;min-width:0;overflow:hidden;box-shadow:0 6px 18px #0f172a14}
.shop-info{display:flex;flex-direction:column;gap:4px;padding:10px 12px 12px;flex:1}
@media(max-width:500px){.shop-card:not(.hero) .shop-info b{font-size:.84rem;line-height:1.35}}
.shop-info small{color:var(--mute);flex:1;line-height:1.4}.shop-info i{align-self:start;font:700 .7rem/1 inherit;font-style:normal;background:#f2a104;color:#1c1917;padding:4px 9px;border-radius:99px}
.shop-pic{height:132px;overflow:hidden;display:flex;align-content:center;align-items:center;justify-content:center;gap:2px;background:#fff}
.shop-pic.sheet{align-items:flex-start;background:#e9edf5;padding:10px 12px 0}.shop-pic.sheet canvas{width:100%;border-radius:8px 8px 0 0;box-shadow:0 4px 14px #0f172a30}
.shop-pic.smart{padding:10px;background:#fff}.shop-pic.smart canvas{max-width:100%;max-height:100%}.shop-card.hero .shop-pic{height:clamp(170px,24vw,240px)}
.shop-pic.sticker{background:radial-gradient(circle at 50% 30%,#ffffff,#e9edf7)}.shop-pic.sticker canvas{width:33%;max-width:104px;height:auto;flex:none}
.shop-act{display:flex;align-items:center;gap:8px;margin-top:4px}.shop-act button{margin:0;min-height:38px;flex:none}.shop-got{margin-left:auto;font-size:.8rem;font-weight:700;color:#15803d}
.shop-none{color:var(--mute);text-align:center;padding:30px 0}
#stamps .g.art{grid-template-columns:repeat(auto-fill,minmax(72px,1fr));grid-auto-rows:72px}#stamps .g.art button{padding:2px}#stamps canvas.xstk{width:100%;height:100%;object-fit:contain;pointer-events:none}
#xshop{width:min(440px,100vw - 20px);max-height:calc(100dvh - 20px);border:1px solid var(--line);border-radius:20px;padding:14px;background:var(--card);color:var(--ink);display:flex;flex-direction:column;gap:10px;box-sizing:border-box}
#xshop:not([open]){display:none}#xshop::backdrop{background:#0f172a88}
#xshop button{margin:0}#xshop .shop-head{display:flex;align-items:center;gap:8px}#xshop .shop-head b{flex:1;font-size:1.05rem}
#xshop .shop-view{min-height:0;flex:1;display:flex;justify-content:center;background:#e9edf5;border-radius:12px;padding:10px;overflow:hidden}
#xshop .shop-sheet{max-width:100%;max-height:52dvh;object-fit:contain;border-radius:6px;box-shadow:0 6px 20px #0f172a33}
#xshop .shop-themes{display:flex;gap:10px;justify-content:center;flex:none}#xshop .shop-themes button{width:40px;height:40px;min-height:40px;min-width:40px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 1px #cbd5e1;padding:0}#xshop .shop-themes button.on{box-shadow:0 0 0 3px #2563eb}
#xshop input{flex:none;width:100%;box-sizing:border-box;min-height:42px;padding:0 12px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);font:inherit}
` }));
const mapButton = () => { const b = document.getElementById("addmap"); if (b) b.hidden = !owned("t-map") };
document.getElementById("addmap").onclick = async () => {
  await fontsReady();
  if ($("#bg").hidden || $("#typing").hidden === false) return void toast("เปิดสมุดบันทึกก่อนแทรกผัง");
  XMind.open(null, putMap);
};
/* ================= เมนูร้านค้าในทุกงาน: เลือกของแล้ววางในงานที่เปิดอยู่ ================= */
const TABS = { tpl: "แม่แบบ", sticker: "สติกเกอร์", emoji: "อีโมจิ", map: "ผังความคิด", paper: "กระดาษ" };
const PLACES = { note: ["tpl", "sticker", "emoji", "map", "paper"], doc: ["tpl", "sticker", "emoji", "map"], sheet: ["sticker", "emoji", "map"], slides: ["tpl", "sticker", "emoji", "map"], ink: ["sticker", "emoji", "map"] };
const QUICK = "⭐ 🌟 ✨ 🏆 🥇 🎖️ 👏 👍 💯 ✅ ❌ ❓ ❗ 💡 📌 📝 📚 📖 ✏️ 🖍️ 📏 🔍 ⏰ 📅 😀 😊 😍 🤔 😮 😢 🙋 🙌 💪 ❤️ 🌈 ☀️ 🌧️ 🌳 🌸 🍎 🐶 🐱 🐘 🐟 🚌 🏫 🎵 🎉".split(" ");
const TPL_THEME = { "x-reading": "ocean", "x-kwl": "forest", "x-words": "berry", "x-story": "sunset" };
const shown = node => !!node && !node.closest("[hidden]") && node.getClientRects().length > 0;
function where() {
  const c = document.body.classList;
  if (c.contains("insheet") && window.XSheet?.isOpen) return "sheet";
  if (window.XSlides?.fid && shown(document.getElementById("xdeck"))) return "slides";
  if (c.contains("inlesson")) return null;
  if (!$("#typing").hidden) return c.contains("indoc") ? "doc" : null;
  if (!$("#viewer").hidden) return "ink";
  return !$("#web").hidden || $("#bg").hidden ? null : "note";
}
const middle = () => { const b = board(); return [b.sx + b.w / 2, b.sy + b.h / 2] };
function inkImage(canvas, w, h, extra) {
  showDraw(true); setTool("lasso");
  const [cx, cy] = middle(), item = { t: "img", img: canvas, c: "#000000", w: 1, ...extra, pts: [[cx - w / 2, cy - h / 2], [cx + w / 2, cy + h / 2]] };
  push(item); choose([item]);
}
/* วางรูปตามชนิดของงาน size = ความกว้างที่ต้องการในแต่ละงาน */
function picture(place_, canvas, kind, extra) {
  const ratio = canvas.height / canvas.width;
  if (place_ === "note" || place_ === "ink") {
    const b = board(), max = kind === "sticker" ? 150 : Math.min(b.w - 24, (b.h - 90) / ratio, kind === "tpl" ? 520 : 760);
    return inkImage(kind === "sticker" ? copy(canvas) : canvas, max, max * ratio, extra);
  }
  const src = canvas.toDataURL("image/png");
  if (place_ === "doc") return void whtml('<img src="' + src + '" style="width:' + (kind === "sticker" ? "35mm" : "100%") + '">');
  if (place_ === "sheet") { const w = kind === "sticker" ? 120 : Math.min(kind === "tpl" ? 420 : 560, canvas.width); return XSheet.addPicture(src, w, Math.round(w * ratio)) }
  const w = kind === "sticker" ? 260 : Math.round(Math.min(1100, 640 / ratio));
  XSlides.addPicture(src, w, Math.round(w * ratio));
}
function emoji(place_, ch) {
  if (place_ === "note" || place_ === "ink") {
    showDraw(true); setTool("lasso");
    const [x, y] = middle(), w = 12, f = w * 4 + 20, item = { t: "text", c: "#111111", w, text: ch, pts: [[x - f / 2, y + f * .35]] };
    push(item); choose([item]);
  } else if (place_ === "doc") wcmd("insertText", ch);
  else if (place_ === "sheet") XSheet.addText(ch);
  else XSlides.addEmoji(ch);
}
const got = p => {
  const right = p.own || p.id;
  if (owned(right)) return true;
  if (!put(right, true)) return false;
  toast("รับฟรีแล้ว เก็บไว้ใน “ของฉัน”"); return true;
};
const sheetPicture = (p, th, topic) => {
  const w = 794, h = 1123, o = el("canvas", { width: w * 2, height: h * 2 }), c = o.getContext("2d");
  c.scale(2, 2); c.fillStyle = "#ffffff"; c.fillRect(0, 0, w, h); sheet(c, { id: p.tpl, w, h, th, topic }); return o;
};
let lastTab = null;
function menu(want) {
  const place_ = where();
  if (!place_) return void walert("เปิดสมุดบันทึก เอกสาร ตาราง สไลด์ รูปภาพ หรือ PDF ก่อน แล้วค่อยเลือกของจากร้านค้า");
  document.getElementById("xpick")?.remove();
  const tabs = PLACES[place_];
  let tab = tabs.includes(want) ? want : tabs.includes(lastTab) ? lastTab : tabs.includes("sticker") ? "sticker" : tabs[0];
  const bar = el("div", { className: "pick-tabs", role: "tablist" }), body = el("div", { className: "pick-body" });
  const d = el("dialog", { id: "xpick" }), close = () => { d.close(); d.remove() };
  const run = fn => async () => { close(); try { await fontsReady(); fn() } catch (e) { console.warn(e); walert("วางไม่สำเร็จ") } };
  const cardOf = (p, pic, name, use_) => {
    const b = el("button", { type: "button", className: "pick-card", onclick: () => { if (got(p)) use_() } }, pic, el("span", { textContent: name }), ...(owned(p.own || p.id) ? [] : [el("i", { textContent: "ฟรี" })]));
    b.dataset.pack = p.id; return b;
  };
  const grid = (cls, ...kids) => el("div", { className: "pick-grid " + cls }, ...kids);
  const more = (text, run_) => el("button", { type: "button", className: "pick-more", textContent: text, onclick: run_ });
  const pages = {
    sticker: () => PACKS.filter(p => p.cat === "sticker").flatMap(p => [el("h4", { textContent: p.name }), grid("small", ...codes(p).map(code => {
      const b = el("button", { type: "button", className: "pick-sticker", title: find(code).label, ariaLabel: find(code).label, onclick: () => { if (got(p)) run(() => picture(place_, art(code), "sticker", { sticker: code }))() } }, thumb(code));
      b.dataset.code = code; return b;
    }))]),
    emoji: () => [grid("emoji", ...QUICK.map(ch => { const b = el("button", { type: "button", className: "pick-emoji", textContent: ch, ariaLabel: "อีโมจิ " + ch, onclick: run(() => emoji(place_, ch)) }); b.setAttribute("data-noi18n", ""); return b })),
      more("ดูอีโมจิทั้งหมด", () => { close(); xEmoji(ch => emoji(place_, ch)) })],
    map: () => [grid("wide", ...PACKS.filter(p => p.cat === "smart").map(p => cardOf(p, preview(p), p.name, () => { close(); fontsReady().then(() => XMind.open(null, r => {
      if (place_ === "note") return putMap(r);
      picture(place_, r.canvas, "map", { map: r.map });
    }, p.kind)) })))],
    tpl: () => [
      ...(place_ === "slides" ? [more("แม่แบบและชุดสไลด์ของสื่อนำเสนอ", () => { close(); XSlides.openTool("sets") })] : []),
      grid("wide", ...PACKS.filter(p => p.cat === "sheet").map(p => cardOf(p, preview(p), p.name, () => { close(); customise(p, place_ === "note"
        ? { label: "ใส่ในหน้านี้", use: (th, topic) => { page().tpl = { id: p.tpl, w: Math.round(cv.clientWidth), h: Math.round(cv.clientHeight), th, ...(topic ? { topic } : {}) }; vKey = []; doneKey = []; const x = openNote(); if (x) draftMark(x.fid, false); inkSoon(); redraw() } }
        : { label: "แทรกใบงาน", use: (th, topic) => picture(place_, sheetPicture(p, th, topic), "tpl") }) }))),
    ],
    paper: () => [grid("wide", ...PACKS.filter(p => p.cat === "paper").map(p => cardOf(p, preview(p), p.name, () => { close(); setPaper({ pat: p.pat }) }))),
      more("กระดาษทั้งหมด", () => { close(); document.getElementById("paper")?.click() })],
  };
  const fill = () => {
    lastTab = tab;
    bar.replaceChildren(...tabs.map(k => { const b = el("button", { type: "button", role: "tab", textContent: TABS[k], className: k === tab ? "on" : "", ariaSelected: String(k === tab), onclick: () => { tab = k; fill() } }); b.dataset.tab = k; return b }));
    body.replaceChildren(...pages[tab]()); body.scrollTop = 0;
  };
  d.append(el("div", { className: "shop-head" }, el("b", { textContent: "ร้านค้า" }), el("button", { type: "button", textContent: "✕", ariaLabel: "ปิด", onclick: close })), bar, body);
  d.addEventListener("cancel", e => { e.preventDefault(); close() });
  document.body.append(d); d.showModal(); fill(); fontsReady().then(() => { if (d.isConnected && tab === "map") fill() });
}
document.addEventListener("click", e => { if (e.target.closest?.("#addshop,#wshop")) menu() });
window.XStore = {
  menu, where, draw, sheet, art, thumb, place, editMap, packs: PACKS, themes: THEMES, label: code => find(code)?.label,
  stickers: () => PACKS.filter(p => p.cat === "sticker" && owned(p.id)).map(p => [{ "s-praise": "🏅", "s-mark": "✅", "s-cheer": "💬", "s-thai": "🪙" }[p.id], p.name, codes(p)]),
};
mapButton();
/* ใบงานที่เปิดค้างอยู่วาดใหม่เมื่อร้านโหลดเสร็จและฟอนต์พร้อม */
fontsReady().then(() => { if (page().tpl?.id?.startsWith?.("x-")) { doneKey = []; redraw() } });
dispatchEvent(new Event("xstore"));
addEventListener("xstore", () => { mapButton(); if (!$("#lib").hidden && view === "store") libRender() });
})();
