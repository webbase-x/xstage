/* แม่แบบกระดานความคิดของ X-Stage: ออกแบบเอง วาดเป็นพื้นหลังหน้าสมุด (ยางลบและบ่วงเลือกไม่กระทบ)
   แต่ละแบบเป็นสูตรตามขนาดหน้า จึงเรียงใหม่ได้ทั้งจอแนวตั้งและแนวนอน พิกัดเดียวกับลายมือ */
(() => {
"use strict";
const HUE = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4"];
const FACE = "'XS Plex Thai',Sarabun,Thonburi,sans-serif";

/* ปากกาวาดแบบ: ข้อความและเส้นเปลี่ยนตามกระดาษสว่างหรือเข้ม */
function pen(c, u, dark) {
  const ink = dark ? "#ffffff" : "#26324d", mute = dark ? "#ffffffb0" : "#6b7390", rule = dark ? "#ffffff45" : "#9aa6c566";
  const path = (x, y, w, h, r) => { c.beginPath(); r = Math.min(r, w / 2, h / 2); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath() };
  const done = o => { if (o.f) { c.fillStyle = o.f; c.fill() } if (o.s !== "none") { c.strokeStyle = o.s || rule; c.lineWidth = o.lw || u * .28; c.setLineDash(o.dash ? [u * 1.2, u * 1.2] : []); c.stroke(); c.setLineDash([]) } };
  const R = (x, y, w, h, o = {}) => { path(x, y, w, h, o.r ?? u * 1.6); done(o) };
  const E = (x, y, rx, ry, o = {}) => { c.beginPath(); c.ellipse(x, y, Math.max(1, rx), Math.max(1, ry), 0, 0, 7); done(o) };
  const P = (pts, o = {}) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); done(o) };
  const L = (x1, y1, x2, y2, o = {}) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); done({ ...o, f: "" });
    if (o.arrow) { const a = Math.atan2(y2 - y1, x2 - x1), n = u * 1.8; c.beginPath(); c.moveTo(x2 - n * Math.cos(a - .5), y2 - n * Math.sin(a - .5)); c.lineTo(x2, y2); c.lineTo(x2 - n * Math.cos(a + .5), y2 - n * Math.sin(a + .5)); done({ ...o, f: "" }) } };
  const T = (x, y, str, o = {}) => { let size = o.size || u * 2.4; c.textAlign = o.align || "center"; c.textBaseline = "middle"; const font = () => c.font = `${o.bold ? 700 : 400} ${size}px ${FACE}`; font();
    if (o.max) { const wide = c.measureText(str).width; if (wide > o.max) { size *= o.max / wide; font() } } c.fillStyle = o.color || (o.mute ? mute : ink); c.fillText(str, x, y) };
  /* กล่องมีแถบหัวสี */
  const card = (x, y, w, h, title, hue, hint) => { R(x, y, w, h, { s: hue, f: hue + "0d" }); const th = Math.min(h * .5, u * 6.4, Math.max(h * .3, u * 5)); R(x, y, w, th, { f: hue + "2e", s: "none" });
    T(x + w / 2, y + th / 2 + u * .1, title, { bold: true, size: Math.min(u * 2.8, th * .55), max: w - u * 2 }); if (hint) T(x + w / 2, y + th + u * 2.4, hint, { mute: true, size: u * 1.9, max: w - u * 2 }) };
  const lines = (x, y, w, h, gap = u * 5.2) => { for (let at = y + gap; at <= y + h + .5; at += gap) L(x, at, x + w, at) };
  const num = (x, y, n, hue, r = u * 2.2) => { E(x, y, r, r, { f: hue, s: "none" }); T(x, y + r * .06, String(n), { bold: true, size: r * 1.1, color: "#ffffff" }) };
  return { R, E, P, L, T, card, lines, num, u, ink, mute };
}
const thai = n => String(n).replace(/\d/g, d => "๐๑๒๓๔๕๖๗๘๙"[d]);
/* แบ่งพื้นที่เป็นตาราง cols x rows */
const cells = (a, cols, rows, gap) => { const w = (a.w - gap * (cols - 1)) / cols, h = (a.h - gap * (rows - 1)) / rows;
  return Array.from({ length: cols * rows }, (_, i) => ({ x: a.x + (i % cols) * (w + gap), y: a.y + Math.floor(i / cols) * (h + gap), w, h })) };
const cardGrid = (p, a, items, cols, gap = p.u * 2) => cells(a, cols, Math.ceil(items.length / cols), gap).forEach((b, i) => items[i] && p.card(b.x, b.y, b.w, b.h, items[i][0], HUE[i % 6], items[i][1]));

/* ---------- แบบทั้งหมด: [id, ชื่อ, คำชวนคิด, วาด(p, พื้นที่, แนวตั้งไหม)] ---------- */
const think = [
  ["mind", "ผังความคิด", "เขียนเรื่องหลักตรงกลาง แล้วแตกกิ่งความคิดออกไป", (p, a, tall) => { const cx = a.x + a.w / 2, cy = a.y + a.h / 2, bw = a.w * (tall ? .33 : .24), bh = a.h * (tall ? .13 : .2), rx = a.w * (tall ? .13 : .12), ry = a.h * (tall ? .07 : .12);
    [[0, 0], [1, 0], [0, .5], [1, .5], [0, 1], [1, 1]].forEach(([sx, sy], i) => { const x = a.x + sx * (a.w - bw), y = a.y + sy * (a.h - bh), hue = HUE[i], dx = x + bw / 2 - cx, dy = y + bh / 2 - cy;
      /* เส้นกิ่งจากขอบวงกลางถึงขอบกล่อง ไม่ทับที่ว่างสำหรับเขียน */
      const from = 1 / Math.hypot(dx / rx, dy / ry), to = 1 - Math.min(dx ? bw / 2 / Math.abs(dx) : 9, dy ? bh / 2 / Math.abs(dy) : 9);
      p.L(cx + dx * from, cy + dy * from, cx + dx * to, cy + dy * to, { s: hue, lw: p.u * .6 }); p.R(x, y, bw, bh, { s: hue, f: hue + "14", r: p.u * 3 }) });
    p.E(cx, cy, rx, ry, { f: "#f59e0b33", s: "#f59e0b", lw: p.u * .6 }); p.T(cx, cy, "หัวข้อ", { mute: true }) }],
  ["venn2", "เปรียบเทียบ ๒ สิ่ง", "เหมือนกันเขียนตรงกลาง ต่างกันเขียนด้านนอก", (p, a, tall) => { const r = Math.min(a.w / (tall ? 2 : 3.4), a.h / (tall ? 3.4 : 2.1)), cx = a.x + a.w / 2, cy = a.y + a.h / 2, d = r * .6;
    const c1 = tall ? [cx, cy - d] : [cx - d, cy], c2 = tall ? [cx, cy + d] : [cx + d, cy];
    p.E(...c1, r, r, { f: HUE[0] + "1f", s: HUE[0] }); p.E(...c2, r, r, { f: HUE[2] + "1f", s: HUE[2] });
    const t = (x, y, s) => p.T(x, y, s, { bold: true });
    t(c1[0] - (tall ? 0 : r * .45), c1[1] - r * .65, "สิ่งที่ ๑"); t(c2[0] + (tall ? 0 : r * .45), tall ? c2[1] + r * .65 : c2[1] - r * .65, "สิ่งที่ ๒"); t(cx, tall ? cy : cy - r * .55, "เหมือน") }],
  ["venn3", "เชื่อมโยง ๓ เรื่อง", "ส่วนที่ซ้อนกันคือสิ่งที่มีร่วมกัน", (p, a) => { const r = Math.min(a.w / 3.2, a.h / 3.2), cx = a.x + a.w / 2, cy = a.y + a.h / 2;
    [[0, -.62], [-.62, .45], [.62, .45]].forEach(([dx, dy], i) => { p.E(cx + dx * r, cy + dy * r, r, r, { f: HUE[i] + "1f", s: HUE[i] }); p.T(cx + dx * r * 1.75, cy + dy * r * 1.75 + (i ? r * .15 : -r * .05), "เรื่องที่ " + thai(i + 1), { bold: true }) }) }],
  ["fish", "ก้างปลาหาสาเหตุ", "เขียนปัญหาที่หัวปลา แล้วหาสาเหตุในแต่ละก้าง", (p, a, tall) => { const names = ["คน", "วิธีการ", "สื่อและอุปกรณ์", "สภาพแวดล้อม", "เวลา", "อื่น ๆ"];
    if (tall) { const x = a.x + a.w / 2, hh = a.h * .11, top = a.y, end = a.y + a.h - hh; p.L(x, top, x, end, { lw: p.u * .9, s: p.ink, arrow: true });
      names.forEach((n, i) => { const left = i % 2 === 0, row = Math.floor(i / 2), y = top + a.h * .2 + row * a.h * .24, sx = left ? a.x : a.x + a.w;
        p.L(sx, y - a.h * .12, x, y, { s: HUE[i], lw: p.u * .55 }); p.T(sx, y - a.h * .14, n, { bold: true, color: HUE[i], align: left ? "left" : "right" });
        p.lines(left ? a.x : x + p.u * 4, y - a.h * .1, a.w / 2 - p.u * 6, a.h * .1) });
      p.R(a.x + a.w * .2, end, a.w * .6, hh, { f: HUE[3] + "22", s: HUE[3] }); p.T(x, end + hh * .25, "ปัญหา", { bold: true }) }
    else { const y = a.y + a.h / 2, hw = a.w * .2, end = a.x + a.w - hw; p.L(a.x, y, end, y, { lw: p.u * .9, s: p.ink, arrow: true });
      names.forEach((n, i) => { const up = i < 3, k = i % 3, x = a.x + (k + .45) * (a.w - hw) / 3.1, tip = up ? a.y + p.u * 3 : a.y + a.h - p.u * 3;
        p.L(x, tip, x + a.w * .08, y, { s: HUE[i], lw: p.u * .55 }); p.T(x, up ? a.y : a.y + a.h, n, { bold: true, color: HUE[i] }) });
      p.R(end, y - a.h * .17, hw, a.h * .34, { f: HUE[3] + "22", s: HUE[3] }); p.T(end + hw / 2, y - a.h * .12, "ปัญหา", { bold: true }) } }],
  ["tree", "แผนภาพต้นไม้", "แยกเรื่องใหญ่เป็นกลุ่ม และแยกกลุ่มเป็นรายการ", (p, a) => { const bh = a.h * .13, cx = a.x + a.w / 2, y2 = a.y + a.h * .32, y3 = a.y + a.h * .64, col = a.w / 3;
    p.R(cx - col * .45, a.y, col * .9, bh, { f: "#f59e0b2b", s: "#f59e0b" });
    for (let i = 0; i < 3; i++) { const m = a.x + col * (i + .5), hue = HUE[i];
      p.L(cx, a.y + bh, cx, (a.y + bh + y2) / 2); p.L(cx, (a.y + bh + y2) / 2, m, (a.y + bh + y2) / 2); p.L(m, (a.y + bh + y2) / 2, m, y2);
      p.R(m - col * .42, y2, col * .84, bh, { f: hue + "24", s: hue }); p.L(m, y2 + bh, m, y3, { s: hue });
      p.R(m - col * .45, y3, col * .9, a.y + a.h - y3, { s: hue, dash: true }); p.lines(m - col * .38, y3, col * .76, a.y + a.h - y3 - p.u * 2) } }],
  ["swot", "วิเคราะห์ SWOT", "มองให้รอบด้านก่อนตัดสินใจ", (p, a) => cardGrid(p, a, [["จุดแข็ง (S)", "สิ่งที่เราทำได้ดี"], ["จุดอ่อน (W)", "สิ่งที่ต้องปรับปรุง"], ["โอกาส (O)", "สิ่งรอบตัวที่ช่วยได้"], ["อุปสรรค (T)", "สิ่งที่อาจเป็นปัญหา"]], 2)],
  ["proscons", "ข้อดี ข้อเสีย", "ชั่งน้ำหนักสองด้าน แล้วสรุปการตัดสินใจ", (p, a) => { const h = a.h * .76; cardGrid(p, { ...a, h }, [["ข้อดี"], ["ข้อเสีย"]], 2); cells({ ...a, h }, 2, 1, p.u * 2).forEach(b => p.lines(b.x + p.u * 2, b.y + p.u * 7, b.w - p.u * 4, b.h - p.u * 9));
    p.card(a.x, a.y + h + p.u * 2, a.w, a.h - h - p.u * 2, "สรุปว่า", HUE[4]) }],
  ["matrix", "สำคัญและเร่งด่วน", "จัดลำดับว่าควรทำสิ่งใดก่อน", (p, a) => { const s = p.u * 11, top = p.u * 5, g = { x: a.x + s, y: a.y + top, w: a.w - s, h: a.h - top };
    ["เร่งด่วน", "ไม่เร่งด่วน"].forEach((t, i) => p.T(g.x + g.w * (.25 + .5 * i), a.y + top / 2, t, { bold: true }));
    const q = cells(g, 2, 2, p.u * 1.5), name = ["ทำทันที", "วางแผนทำ", "ขอให้ช่วย", "ตัดออก"];
    q.forEach((b, i) => { const hue = [HUE[3], HUE[0], HUE[2], "#94a3b8"][i]; p.R(b.x, b.y, b.w, b.h, { s: hue, f: hue + "14" }); p.T(b.x + b.w / 2, b.y + p.u * 3.2, name[i], { bold: true, color: hue }) });
    ["สำคัญ", "ไม่สำคัญ"].forEach((t, i) => p.T(a.x + s / 2 - p.u * .5, g.y + g.h * (.25 + .5 * i), t, { bold: true, max: s - p.u })) }],
  ["views", "มองปัญหา ๖ มุม", "คิดทีละมุม จะเห็นคำตอบชัดขึ้น", (p, a, tall) => cardGrid(p, a, [["ข้อเท็จจริง", "เรารู้อะไรบ้าง"], ["ความรู้สึก", "เรารู้สึกอย่างไร"], ["ข้อควรระวัง", "อะไรอาจผิดพลาด"], ["ข้อดี", "มีประโยชน์อย่างไร"], ["ความคิดใหม่", "ลองวิธีอื่นได้ไหม"], ["สรุป", "เราจะทำอย่างไร"]], tall ? 2 : 3)],
];
const learn = [
  ["kwl", "รู้ อยากรู้ ได้เรียนรู้", "เติมสองช่องแรกก่อนเรียน ช่องสุดท้ายหลังเรียน", (p, a) => { cardGrid(p, a, [["รู้อะไรแล้ว"], ["อยากรู้อะไร"], ["ได้เรียนรู้อะไร"]], 3); cells(a, 3, 1, p.u * 2).forEach(b => p.lines(b.x + p.u * 1.5, b.y + p.u * 7, b.w - p.u * 3, b.h - p.u * 9)) }],
  ["w5h", "คำถาม ๕W ๑H", "อ่านเรื่องแล้วตอบคำถามให้ครบ", (p, a, tall) => { const items = [["ใคร"], ["ทำอะไร"], ["ที่ไหน"], ["เมื่อไร"], ["ทำไม"], ["อย่างไร"]], cols = tall ? 2 : 3; cardGrid(p, a, items, cols);
    cells(a, cols, 6 / cols, p.u * 2).forEach(b => p.lines(b.x + p.u * 1.5, b.y + p.u * 6, b.w - p.u * 3, b.h - p.u * 8)) }],
  ["story", "แผนภาพโครงเรื่อง", "ตัวละคร ฉาก เหตุการณ์ และข้อคิดจากเรื่อง", (p, a) => { const g = p.u * 2, h1 = a.h * .24, h3 = a.h * .18, h2 = a.h - h1 - h3 - g * 2;
    cardGrid(p, { ...a, h: h1 }, [["ตัวละคร"], ["ฉาก สถานที่ เวลา"]], 2);
    const mid = { x: a.x, y: a.y + h1 + g, w: a.w, h: h2 }; cells(mid, 3, 1, p.u * 4).forEach((b, i) => { p.card(b.x, b.y, b.w, b.h, ["ต้นเรื่อง", "กลางเรื่อง", "ท้ายเรื่อง"][i], HUE[i + 2]); if (i < 2) p.L(b.x + b.w + p.u * .6, b.y + b.h / 2, b.x + b.w + p.u * 3.4, b.y + b.h / 2, { s: p.ink, lw: p.u * .5, arrow: true }) });
    p.card(a.x, a.y + a.h - h3, a.w, h3, "ข้อคิดที่ได้", HUE[1]) }],
  ["word", "รู้จักคำใหม่", "หนึ่งคำ สี่มุมมอง จำได้นาน", (p, a) => { cardGrid(p, a, [["ความหมาย"], ["วาดภาพ"], ["แต่งประโยค"], ["คำที่เกี่ยวข้อง"]], 2);
    const cx = a.x + a.w / 2, cy = a.y + a.h / 2; p.E(cx, cy, a.w * .17, p.u * 7, { f: "#fff7d6", s: "#f59e0b", lw: p.u * .6 }); p.T(cx, cy, "คำศัพท์", { color: "#8a6d1d", bold: true }) }],
  ["spell", "ฝึกอ่านฝึกเขียนคำ", "อ่านคำ สะกดคำ คัดคำ แล้วแต่งประโยค", (p, a) => { const head = ["คำ", "สะกดว่า", "คัดคำ", "แต่งประโยค"], w = [.16, .22, .2, .42], hh = p.u * 5.5, n = 6, rh = (a.h - hh) / n;
    p.R(a.x, a.y, a.w, a.h, { s: HUE[0] }); p.R(a.x, a.y, a.w, hh, { f: HUE[0] + "2e", s: "none" });
    let x = a.x; head.forEach((t, i) => { p.T(x + a.w * w[i] / 2, a.y + hh / 2, t, { bold: true, max: a.w * w[i] - p.u }); if (i) p.L(x, a.y, x, a.y + a.h, { s: HUE[0] + "80" }); x += a.w * w[i] });
    for (let r = 0; r < n; r++) { const y = a.y + hh + r * rh; p.L(a.x, y, a.x + a.w, y, { s: HUE[0] + "80" }); p.L(a.x + a.w * .38, y + rh * .68, a.x + a.w, y + rh * .68, { dash: true }) } }],
  ["seq", "ลำดับเหตุการณ์", "เล่าเรื่องตามลำดับก่อนหลัง", (p, a, tall) => { const cols = tall ? 2 : 3, rows = 6 / cols, g = p.u * 5, box = cells(a, cols, rows, g);
    const at = i => { const r = Math.floor(i / cols), c = i % cols; return box[r * cols + (r % 2 ? cols - 1 - c : c)] };
    for (let i = 0; i < 6; i++) { const b = at(i), hue = HUE[i]; p.R(b.x, b.y, b.w, b.h, { s: hue, f: hue + "10" }); p.num(b.x + p.u * 3.4, b.y + p.u * 3.4, thai(i + 1), hue);
      if (i < 5) { const n = at(i + 1), flat = Math.abs(n.y - b.y) < 1, dir = n.x > b.x ? 1 : -1;
        if (flat) p.L(b.x + b.w / 2 + dir * (b.w / 2 + p.u * .6), b.y + b.h / 2, b.x + b.w / 2 + dir * (b.w / 2 + g - p.u * .6), b.y + b.h / 2, { s: p.ink, lw: p.u * .5, arrow: true });
        else p.L(b.x + b.w / 2, b.y + b.h + p.u * .6, b.x + b.w / 2, n.y - p.u * .6, { s: p.ink, lw: p.u * .5, arrow: true }) } } }],
  ["read", "บันทึกการอ่าน", "อ่านแล้วเล่าต่อด้วยคำของตัวเอง", (p, a) => { const u = p.u, row = u * 6;
    [["ชื่อเรื่อง", 0, .62], ["ผู้แต่ง", 1, .62], ["วันที่อ่าน", 2, .62]].forEach(([t, i, w]) => { const y = a.y + i * row; p.T(a.x, y + row / 2, t, { align: "left", bold: true }); p.L(a.x + u * 14, y + row * .72, a.x + a.w * w, y + row * .72) });
    p.T(a.x + a.w * .82, a.y + u * 3, "ให้ดาว", { bold: true });
    for (let i = 0; i < 5; i++) { const r = Math.min(u * 2.6, a.w * .03), cx = a.x + a.w * .82 + (i - 2) * r * 2.3, cy = a.y + u * 9;
      p.P(Array.from({ length: 10 }, (_, k) => { const q = -Math.PI / 2 + k * Math.PI / 5, d = k % 2 ? r * .45 : r; return [cx + d * Math.cos(q), cy + d * Math.sin(q)] }), { s: "#f59e0b" }) }
    const top = a.y + row * 3 + u * 2, h = a.y + a.h - top; p.card(a.x, top, a.w, h * .56, "เรื่องนี้เกี่ยวกับอะไร", HUE[0]); p.lines(a.x + u * 2, top + u * 6, a.w - u * 4, h * .56 - u * 8);
    cardGrid(p, { x: a.x, y: top + h * .56 + u * 2, w: a.w, h: h * .44 - u * 2 }, [["คำใหม่ที่พบ"], ["ตอนที่ชอบ"]], 2) }],
];
const plan = [
  ["kanban", "กระดานงาน", "ย้ายงานไปทีละช่องจนเสร็จ", (p, a) => { const names = [["ต้องทำ"], ["กำลังทำ"], ["เสร็จแล้ว"]]; cells(a, 3, 1, p.u * 2).forEach((b, i) => { const hue = [HUE[2], HUE[0], HUE[1]][i]; p.card(b.x, b.y, b.w, b.h, names[i][0], hue);
    const s = Math.min(b.w - p.u * 4, (b.h - p.u * 10) / 3 - p.u * 1.5); for (let k = 0; k < 3; k++) p.R(b.x + p.u * 2, b.y + p.u * 8 + k * (s + p.u * 1.5), b.w - p.u * 4, s, { s: hue + "80", dash: true, r: p.u }) }) }],
  ["week", "ตารางสัปดาห์", "วางแผนงานและการสอนทั้งสัปดาห์", (p, a, tall) => { const days = ["จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์"], col = ["#eab308", "#ec4899", "#22c55e", "#f97316", "#3b82f6"], side = p.u * 12, hh = p.u * 6;
    if (tall) { const h = a.h / 5; days.forEach((d, i) => { const y = a.y + i * h; p.R(a.x, y, a.w, h - p.u, { s: col[i] }); p.R(a.x, y, side, h - p.u, { f: col[i] + "30", s: "none" }); p.T(a.x + side / 2, y + h / 2, d, { bold: true, max: side - p.u }); p.lines(a.x + side + p.u * 2, y, a.w - side - p.u * 4, h - p.u * 3) }) }
    else { const w = (a.w - side) / 5; days.forEach((d, i) => { const x = a.x + side + i * w; p.R(x, a.y, w - p.u * .6, hh, { f: col[i] + "38", s: "none" }); p.T(x + w / 2, a.y + hh / 2, d, { bold: true, max: w - p.u }); p.R(x, a.y + hh + p.u, w - p.u * .6, a.h - hh - p.u, { s: col[i] + "90" }) });
      const rh = (a.h - hh - p.u) / 3; ["เช้า", "บ่าย", "หลังเลิก"].forEach((t, i) => { p.T(a.x + side / 2, a.y + hh + p.u + rh * (i + .5), t, { bold: true }); if (i) p.L(a.x, a.y + hh + p.u + rh * i, a.x + a.w, a.y + hh + p.u + rh * i, { dash: true }) }) } }],
  ["check", "รายการตรวจสอบ", "ทำเสร็จแล้วใส่เครื่องหมายถูก", (p, a, tall) => cells(a, tall ? 1 : 2, 1, p.u * 5).forEach(b => { const gap = p.u * 6; for (let y = b.y + gap; y <= b.y + b.h; y += gap) { p.R(b.x, y - p.u * 3.4, p.u * 3.2, p.u * 3.2, { s: HUE[0], r: p.u * .7 }); p.L(b.x + p.u * 5, y - p.u * .2, b.x + b.w, y - p.u * .2) } })],
  ["habit", "ติดตามนิสัยดี", "ระบายวงกลมในวันที่ทำได้", (p, a, tall) => { const n = tall ? 5 : 6, name = a.w * (tall ? .24 : .18), parts = tall ? 2 : 1, per = Math.ceil(31 / parts), h = a.h / n;
    for (let r = 0; r < n; r++) { const y = a.y + r * h; p.R(a.x, y, a.w, h - p.u, { s: HUE[r % 6] + "90" }); p.R(a.x, y, name, h - p.u, { f: HUE[r % 6] + "1f", s: "none" });
      const w = (a.w - name - p.u * 2) / per, rad = Math.min(w * .4, (h - p.u) / parts * .3);
      for (let d = 0; d < 31; d++) { const x = a.x + name + p.u + (d % per + .5) * w, cy = y + (h - p.u) / parts * (Math.floor(d / per) + .5); p.E(x, cy, rad, rad, { s: HUE[r % 6] }); p.T(x, cy, thai(d + 1), { mute: true, size: rad * 1.05 }) } } }],
  ["smart", "เป้าหมาย SMART", "ตั้งเป้าให้ชัด วัดได้ และทำได้จริง", (p, a) => { const rows = [["S", "ชัดเจน", "จะทำอะไรให้สำเร็จ"], ["M", "วัดได้", "รู้ได้อย่างไรว่าสำเร็จ"], ["A", "ทำได้", "มีวิธีและสิ่งช่วยอะไร"], ["R", "สอดคล้อง", "สำคัญอย่างไร"], ["T", "มีกำหนดเวลา", "จะเสร็จเมื่อไร"]], h = a.h / 5, side = Math.max(p.u * 20, a.w * .24);
    rows.forEach(([k, t, q], i) => { const y = a.y + i * h, hue = HUE[i]; p.R(a.x, y, a.w, h - p.u * 1.4, { s: hue }); p.R(a.x, y, side, h - p.u * 1.4, { f: hue + "26", s: "none" }); p.T(a.x + p.u * 4, y + h / 2 - p.u * .7, k, { bold: true, size: p.u * 5, color: hue });
      p.T(a.x + p.u * 8, y + h / 2 - p.u * .7, t, { align: "left", bold: true, max: side - p.u * 9 }); p.T(a.x + side + p.u * 2, y + p.u * 2.6, q, { align: "left", mute: true, size: p.u * 1.9 }) }) }],
  ["gantt", "แผนงานรายสัปดาห์", "ลากเส้นแสดงช่วงเวลาของแต่ละงาน", (p, a) => { const name = a.w * .26, hh = p.u * 5.5, n = 8, rows = 8, w = (a.w - name) / n, rh = (a.h - hh) / rows;
    p.R(a.x, a.y, a.w, a.h, { s: HUE[0] }); p.R(a.x, a.y, a.w, hh, { f: HUE[0] + "2e", s: "none" }); p.T(a.x + name / 2, a.y + hh / 2, "งาน", { bold: true });
    for (let i = 0; i < n; i++) { p.T(a.x + name + w * (i + .5), a.y + hh / 2, "ส." + thai(i + 1), { bold: true, max: w - p.u }); p.L(a.x + name + w * i, a.y, a.x + name + w * i, a.y + a.h, { s: HUE[0] + "66" }) }
    for (let r = 0; r < rows; r++) p.L(a.x, a.y + hh + r * rh, a.x + a.w, a.y + hh + r * rh, { s: HUE[0] + "66" }) }],
  ["meet", "บันทึกการประชุม", "วาระ มติ และงานที่ต้องทำต่อ", (p, a) => { const u = p.u; [["เรื่อง", 0], ["วันที่", 1]].forEach(([t, i]) => { p.T(a.x, a.y + u * 3 + i * u * 6, t, { align: "left", bold: true }); p.L(a.x + u * 10, a.y + u * 5 + i * u * 6, a.x + a.w, a.y + u * 5 + i * u * 6) });
    const top = a.y + u * 14, h = a.y + a.h - top; p.card(a.x, top, a.w, h * .36, "วาระและสาระสำคัญ", HUE[0]); p.lines(a.x + u * 2, top + u * 6, a.w - u * 4, h * .36 - u * 8);
    p.card(a.x, top + h * .36 + u * 2, a.w, h * .24, "มติที่ประชุม", HUE[1]); p.card(a.x, top + h * .6 + u * 4, a.w * .66 - u, h * .4 - u * 4, "งานที่ต้องทำ", HUE[2]); p.card(a.x + a.w * .66 + u, top + h * .6 + u * 4, a.w * .34 - u, h * .4 - u * 4, "ผู้รับผิดชอบ", HUE[4]) }],
];
const flow = [
  ["flow", "ผังงานตัดสินใจ", "เริ่ม ทำ ถาม แล้วเลือกทาง", (p, a) => { const cx = a.x + a.w * .42, w = a.w * .4, h = a.h * .11, gap = (a.h - h * 4 - a.h * .2) / 4, dh = a.h * .2; let y = a.y;
    const arrow = (x1, y1, x2, y2) => p.L(x1, y1, x2, y2, { s: p.ink, lw: p.u * .45, arrow: true });
    p.R(cx - w * .35, y, w * .7, h, { s: HUE[1], f: HUE[1] + "24", r: h / 2 }); p.T(cx, y + h / 2, "เริ่ม", { bold: true }); arrow(cx, y + h, cx, y + h + gap); y += h + gap;
    p.R(cx - w / 2, y, w, h, { s: HUE[0], f: HUE[0] + "18" }); arrow(cx, y + h, cx, y + h + gap); y += h + gap;
    p.P([[cx, y], [cx + w / 2, y + dh / 2], [cx, y + dh], [cx - w / 2, y + dh / 2]], { s: HUE[2], f: HUE[2] + "20" });
    const side = a.x + a.w - w * .6; arrow(cx + w / 2, y + dh / 2, side, y + dh / 2); p.T((cx + w / 2 + side) / 2, y + dh / 2 - p.u * 2, "ไม่ใช่", { mute: true }); p.R(side, y + dh / 2 - h / 2, w * .6, h, { s: HUE[3], f: HUE[3] + "18" });
    arrow(cx, y + dh, cx, y + dh + gap); p.T(cx + p.u * 5, y + dh + gap / 2, "ใช่", { mute: true }); y += dh + gap;
    p.R(cx - w / 2, y, w, h, { s: HUE[0], f: HUE[0] + "18" }); arrow(cx, y + h, cx, y + h + gap); y += h + gap;
    p.R(cx - w * .35, y, w * .7, h, { s: HUE[4], f: HUE[4] + "24", r: h / 2 }); p.T(cx, y + h / 2, "จบ", { bold: true }) }],
  ["cycle", "วงจรพัฒนา ๔ ขั้น", "ทำ ตรวจ ปรับ แล้วเริ่มรอบใหม่ให้ดีกว่าเดิม", (p, a) => { const bw = a.w * .42, bh = a.h * .34, names = ["๑ วางแผน", "๒ ลงมือทำ", "๓ ตรวจสอบ", "๔ ปรับปรุง"];
    const pos = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => [a.x + x * (a.w - bw), a.y + y * (a.h - bh)]);
    pos.forEach(([x, y], i) => p.card(x, y, bw, bh, names[i], HUE[i]));
    const m = p.u * 1.2, o = { s: p.ink, lw: p.u * .6, arrow: true };
    p.L(a.x + bw + m, a.y + bh / 2, a.x + a.w - bw - m, a.y + bh / 2, o); p.L(a.x + a.w - bw / 2, a.y + bh + m, a.x + a.w - bw / 2, a.y + a.h - bh - m, o);
    p.L(a.x + a.w - bw - m, a.y + a.h - bh / 2, a.x + bw + m, a.y + a.h - bh / 2, o); p.L(a.x + bw / 2, a.y + a.h - bh - m, a.x + bw / 2, a.y + bh + m, o) }],
  ["stair", "บันไดสู่เป้าหมาย", "แบ่งเป้าหมายเป็นก้าวเล็ก ๆ ที่ทำได้", (p, a) => { const n = 5, w = a.w / n, step = a.h * .78 / n;
    for (let i = 0; i < n; i++) { const x = a.x + i * w, h = step * (i + 1), y = a.y + a.h - h, hue = HUE[i]; p.R(x, y, w - p.u * .8, h, { s: hue, f: hue + "1c", r: p.u }); p.num(x + w / 2 - p.u * .4, y + p.u * 3.6, thai(i + 1), hue) }
    const fx = a.x + a.w - w / 2, fy = a.y + a.h - step * n; p.L(fx, fy, fx, a.y, { s: p.ink, lw: p.u * .5 }); p.P([[fx, a.y], [fx - p.u * 9, a.y + p.u * 3], [fx, a.y + p.u * 6]], { f: "#ef4444", s: "none" }); p.T(fx - p.u * 11, a.y + p.u * 3, "เป้าหมาย", { align: "right", bold: true }) }],
  ["funnel", "กรวยคัดเลือกความคิด", "เริ่มจากหลายความคิด เหลือสิ่งที่ดีที่สุด", (p, a) => { const names = ["คิดให้มาก", "จัดกลุ่ม", "เลือกที่เป็นไปได้", "ลงมือทำ"], h = a.h / 4, top = a.w, bot = a.w * .28, cx = a.x + a.w * .5, at = k => top - (top - bot) * k / 4;
    names.forEach((n, i) => { const y = a.y + i * h, w1 = at(i), w2 = at(i + 1); p.P([[cx - w1 / 2, y], [cx + w1 / 2, y], [cx + w2 / 2, y + h - p.u], [cx - w2 / 2, y + h - p.u]], { s: HUE[i], f: HUE[i] + "1c" }); p.T(cx, y + p.u * 3, n, { bold: true, max: w2 - p.u * 2 }) }) }],
  ["time", "เส้นเวลา", "เรียงเหตุการณ์สำคัญบนเส้นเวลา", (p, a, tall) => { const n = 6;
    if (tall) { const x = a.x + a.w * .18, h = a.h / n; p.L(x, a.y, x, a.y + a.h, { s: p.ink, lw: p.u * .7, arrow: true }); for (let i = 0; i < n; i++) { const y = a.y + h * (i + .45); p.num(x, y, thai(i + 1), HUE[i]); p.R(x + p.u * 6, y - h * .4, a.x + a.w - x - p.u * 6, h * .82, { s: HUE[i], f: HUE[i] + "10" }); p.L(a.x, y, x - p.u * 4, y, { dash: true }) } }
    else { const y = a.y + a.h / 2, w = a.w / n; p.L(a.x, y, a.x + a.w, y, { s: p.ink, lw: p.u * .7, arrow: true }); for (let i = 0; i < n; i++) { const x = a.x + w * (i + .5), up = i % 2 === 0, bh = a.h * .36, by = up ? y - a.h * .1 - bh : y + a.h * .1; p.L(x, y, x, up ? by + bh : by, { s: HUE[i], lw: p.u * .45 }); p.R(x - w * .62, by, w * 1.24, bh, { s: HUE[i], f: HUE[i] + "10" }); p.num(x, y, thai(i + 1), HUE[i]) } } }],
];
const GROUPS = [["คิดวิเคราะห์", think], ["การเรียนการสอน", learn], ["วางแผนงาน", plan], ["กระบวนการ", flow]];
const ALL = new Map(GROUPS.flatMap(([, list]) => list).map(([id, name, tip, draw]) => [id, { id, name, tip, draw }]));

/* วาดแม่แบบลงพื้นที่กว้าง w สูง h ในพิกัดของลายมือ */
function paint(c, tpl, dark) {
  /* ใบงานจากร้านค้าวาดด้วยตัววาดของร้าน */
  if (tpl && String(tpl.id).startsWith("x-")) return void window.XStore?.sheet(c, tpl);
  const t = tpl && ALL.get(tpl.id); if (!t || !(tpl.w > 40) || !(tpl.h > 40)) return;
  const w = tpl.w, h = tpl.h, tall = h > w, u = Math.min(w, h * 1.25) / 100 * (tall ? 1.25 : 1), m = Math.max(12, u * 3);
  c.save(); c.lineCap = c.lineJoin = "round";
  const p = pen(c, u, dark), head = u * 10;
  /* เว้นที่ให้ปุ่มเปิดบานหน้า (มุมซ้ายบน) และปุ่มย่อขยาย (ด้านล่าง) */
  const left = Math.max(m, 58), foot = Math.max(u * 2, 50);
  p.T(left, m + u * 2.2, t.name, { align: "left", bold: true, size: u * 3.8, max: w - left - m });
  p.T(left, m + u * 6.4, t.tip, { align: "left", mute: true, size: u * 2.1, max: w - left - m });
  t.draw(p, { x: m, y: m + head, w: w - m * 2, h: h - m - head - foot }, tall);
  c.restore();
}
window.XBoards = { groups: GROUPS.map(([name, list]) => [name, list.map(([id, name]) => ({ id, name }))]), has: id => ALL.has(id), paint };
})();
