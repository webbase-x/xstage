/* ผังความคิดอัจฉริยะของ X-Stage: จัดผังอัตโนมัติ เส้นกิ่งโค้งเรียว พิมพ์โครงเป็นผัง และเปิดสอนทีละกิ่ง
   วาดด้วยตัววาดเดียวกันทั้งตอนแก้และตอนวางลงสมุด ข้อมูลผัง (map) เก็บไว้กับรูป จึงกดกลับมาแก้ต่อได้ */
(() => {
"use strict";
const FACE = "'XS Plex Thai','XS Inter',Sarabun,Thonburi,sans-serif";
const EMOJI_FACE = "'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";
const THEMES = {
  fresh: { name: "สดใส", bg: "#ffffff", ink: "#1f2a44", root: ["#0f4c75", "#1b7fa8"], rootInk: "#ffffff", fill: "solid",
    hues: ["#e8505b", "#f29f05", "#2aa876", "#2d7dd2", "#8e5bd9", "#d6499a", "#0f9fb5", "#7a9e1f"] },
  pastel: { name: "พาสเทล", bg: "#fffaf3", ink: "#473b52", root: ["#f7a8b8", "#f6c28b"], rootInk: "#3d2b3f", fill: "soft",
    hues: ["#ee8695", "#e9a23b", "#5bb98c", "#6aa6e8", "#a98be0", "#e07bb5", "#4fb7c5", "#9bb556"] },
  board: { name: "กระดานดำ", bg: "#14313a", ink: "#f4fbf8", root: ["#fde68a", "#fbbf24"], rootInk: "#1c1917", fill: "line",
    hues: ["#fda4af", "#fcd34d", "#86efac", "#93c5fd", "#c4b5fd", "#f9a8d4", "#67e8f9", "#bef264"] },
  royal: { name: "ทางการ", bg: "#fbfaf7", ink: "#1a2238", root: ["#14213d", "#2b3a67"], rootInk: "#f6d98b", fill: "soft",
    hues: ["#1d4e89", "#8a6d1d", "#1f6f5c", "#7b2d3a", "#4a3f8f", "#5c6b73", "#0b6e8a", "#6b5b3e"] },
};
const LAYOUTS = [["both", "สองข้าง"], ["right", "ไปทางขวา"]];
const ICONS = ["", "⭐", "💡", "📌", "✅", "❓", "❗", "📖", "✏️", "👤", "📍", "⏰", "❤️", "🎯", "🔑", "🌱", "🐘", "🏫", "🏠", "🍎"];
let seq = 0;
const uid = () => "n" + Date.now().toString(36) + (seq++).toString(36);
const N = (t, kids = [], extra = {}) => ({ id: uid(), t, kids, ...extra });

/* ---------- โครงสำเร็จรูป ---------- */
const branch = (t, icon, ...kids) => N(t, kids.map(k => N(k)), icon ? { icon } : {});
const STARTERS = [
  ["blank", "เริ่มใหม่", "หัวข้อกลางกับสามกิ่ง", () => N("หัวข้อ", [N("กิ่งที่ 1"), N("กิ่งที่ 2"), N("กิ่งที่ 3")])],
  ["w5", "5W1H", "ใคร ทำอะไร ที่ไหน เมื่อไร", () => N("เรื่องที่อ่าน", [branch("ใคร", "👤"), branch("ทำอะไร", "🎯"), branch("ที่ไหน", "📍"), branch("เมื่อไร", "⏰"), branch("ทำไม", "❓"), branch("อย่างไร", "🔑")])],
  ["tale", "วิเคราะห์นิทาน", "ตัวละคร ฉาก เหตุการณ์ ข้อคิด", () => N("ชื่อนิทาน", [branch("ตัวละคร", "👤"), branch("ฉาก", "📍"), branch("เหตุการณ์", "📖", "ตอนต้น", "ตอนกลาง", "ตอนจบ"), branch("ปัญหา", "❗"), branch("การแก้ปัญหา", "💡"), branch("ข้อคิด", "❤️")])],
  ["final", "มาตราตัวสะกด", "แม่ ก กา และแปดมาตรา", () => N("มาตราตัวสะกด", [branch("แม่ ก กา", "", "ปู", "ตา"), branch("แม่กก", "", "นก", "เมฆ"), branch("แม่กด", "", "มด", "รถ"), branch("แม่กบ", "", "กบ", "ภาพ"), branch("แม่กง", "", "ลิง", "ช้าง"), branch("แม่กน", "", "ฟัน", "บุญ"), branch("แม่กม", "", "ลม", "นม"), branch("แม่เกย", "", "ยาย", "กล้วย"), branch("แม่เกอว", "", "แมว", "ข้าว")])],
  ["word", "เจาะลึกคำศัพท์", "ความหมาย คำคล้าย แต่งประโยค", () => N("คำศัพท์", [branch("อ่านว่า", "📖"), branch("ความหมาย", "💡"), branch("ชนิดของคำ", "🔑"), branch("คำคล้าย", "✅"), branch("คำตรงข้าม", "❗"), branch("แต่งประโยค", "✏️")])],
  ["cause", "เหตุและผล", "สาเหตุ ผลที่เกิด ทางแก้", () => N("เรื่องที่ศึกษา", [branch("สาเหตุ", "❓", "สาเหตุที่ 1", "สาเหตุที่ 2"), branch("ผลที่เกิด", "❗", "ผลดี", "ผลเสีย"), branch("ทางแก้", "💡", "วิธีที่ 1", "วิธีที่ 2")])],
];

/* ---------- โครงแบบข้อความ: บรรทัดแรกคือหัวข้อ ย่อหน้าหรือขีดนำหน้าคือกิ่งย่อย ---------- */
function toOutline(root) {
  const out = [];
  const walk = (n, d) => { out.push("  ".repeat(d) + (n.link ? "[" + n.link + "] " : "") + (n.icon ? n.icon + " " : "") + n.t.replace(/\s*\n\s*/g, " ")); n.kids.forEach(k => walk(k, d + 1)) };
  walk(root, 0); return out.join("\n");
}
function fromOutline(text, old) {
  const rows = String(text).split("\n").map(line => {
    const lead = line.match(/^[\t ]*/)[0].replace(/\t/g, "  ").length;
    let body = line.trim();
    const dash = body.match(/^(?:[-•*]\s*)+/);
    const marks = dash ? (dash[0].match(/[-•*]/g) || []).length : 0;
    if (dash) body = body.slice(dash[0].length);
    /* ขีดเดียวที่ย่อหน้าอยู่แล้วเป็นแค่หัวข้อย่อย ขีดซ้อนจึงนับเป็นชั้นเพิ่ม */
    return { depth: lead + (marks ? (marks - 1) * 2 + (lead ? 0 : 1) : 0), body };
  }).filter(r => r.body);
  if (!rows.length) return null;
  /* ข้อความเดิมคงรหัส สี และการยุบไว้ */
  const known = new Map(); if (old) each(old, n => { if (!known.has(n.t)) known.set(n.t, n) });
  const make = body => {
    let link = ""; const l = body.match(/^\[([^\]]{1,40})\]\s*(.+)$/); if (l) { link = l[1].trim(); body = l[2] }
    let icon = ""; const m = body.match(/^((?:\p{Extended_Pictographic}|\p{Regional_Indicator})[\uFE0F\u200D\p{Extended_Pictographic}\p{Regional_Indicator}]*)\s+(.*)$/u);
    if (m) { icon = m[1]; body = m[2] }
    const prev = known.get(body); known.delete(body);
    const n = N(body.slice(0, 200), []); if (icon) n.icon = icon; if (link) n.link = link;
    if (prev) { n.id = prev.id; if (prev.col != null) n.col = prev.col; if (prev.closed) n.closed = true }
    return n;
  };
  const root = make(rows[0].body), stack = [{ depth: -1, node: root }];
  let count = 1;
  for (const r of rows.slice(1)) {
    while (stack.length > 1 && stack[stack.length - 1].depth >= r.depth) stack.pop();
    const n = make(r.body); stack[stack.length - 1].node.kids.push(n); stack.push({ depth: r.depth, node: n });
    if (++count >= 200) break;
  }
  return root;
}
function each(n, fn, parent = null, depth = 0) { fn(n, parent, depth); n.kids.forEach(k => each(k, fn, n, depth + 1)) }

/* ---------- วัดขนาดและตัดบรรทัด (คำไทยไม่มีช่องว่าง) ---------- */
const meter = document.createElement("canvas").getContext("2d");
const words = s => window.Intl?.Segmenter ? [...new Intl.Segmenter("th", { granularity: "word" }).segment(s)].map(x => x.segment) : s.split(/(\s+)/);
const clusters = s => window.Intl?.Segmenter ? [...new Intl.Segmenter("th").segment(s)].map(x => x.segment) : [...s];
function wrap(text, font, max) {
  meter.font = font; const lines = [];
  for (const para of String(text).split("\n")) {
    let line = "";
    for (const w of words(para)) {
      if (meter.measureText(line + w).width <= max) { line += w; continue }
      if (line.trim()) lines.push(line.trim()); line = "";
      if (meter.measureText(w).width <= max) { line = w.trimStart(); continue }
      for (const ch of clusters(w)) { if (line && meter.measureText(line + ch).width > max) { lines.push(line); line = "" } line += ch }
    }
    lines.push(line.trim());
  }
  return lines.slice(0, 8);
}
const STYLE = [{ size: 34, weight: 700, max: 280, px: 34, py: 22 }, { size: 24, weight: 700, max: 230, px: 22, py: 13 }, { size: 20, weight: 600, max: 220, px: 16, py: 10 }, { size: 18, weight: 400, max: 220, px: 10, py: 7 }];
function measure(n, depth) {
  const s = STYLE[Math.min(depth, 3)], font = `${s.weight} ${s.size}px ${FACE}`, lines = wrap(n.t || " ", font, s.max);
  meter.font = font;
  const tw = Math.max(20, ...lines.map(l => meter.measureText(l).width)), iw = n.icon ? s.size * 1.45 : 0, lh = s.size * 1.45;
  return { s, font, lines, lh, iw, w: Math.max(depth ? 64 : 170, tw + iw + s.px * 2), h: Math.max(depth ? 0 : 84, lines.length * lh + s.py * 2) };
}

/* ---------- รูปแบบของแผนผัง: ใช้โครงเนื้อหาเดียวกัน จึงสลับรูปแบบได้โดยไม่ต้องพิมพ์ใหม่ ---------- */
const kindOf = map => KINDS.some(k => k[0] === map.kind) ? map.kind : map.layout === "down" ? "tree" : "mind";
const sample = (title, ...rows) => () => fromOutline([title, ...rows.map(r => "  " + r.split("|").join("\n    "))].join("\n"));
const KINDS = [
  ["mind", "แผนผังความคิดมายด์แมป", "แตกกิ่งรอบหัวข้อกลาง", sample("มาตราตัวสะกด", "แม่กก|นก|เมฆ", "แม่กด|มด|รถ", "แม่กบ|กบ|ภาพ", "แม่กง|ลิง|ช้าง")],
  ["fish", "แผนผังความคิดก้างปลา", "หาสาเหตุของปัญหา", sample("อ่านไม่คล่อง", "นักเรียน|จำพยัญชนะไม่ได้|สะกดคำไม่ถูก", "ครู|สื่อไม่หลากหลาย|เวลาฝึกน้อย", "ครอบครัว|ไม่มีคนฝึกอ่าน|ใช้หน้าจอนาน", "สภาพแวดล้อม|หนังสือน้อย|มุมอ่านไม่จูงใจ")],
  ["spider", "แผนผังความคิดใยแมงมุม", "รายละเอียดรอบเรื่องเดียว", sample("ฤดูร้อน", "อากาศ|แดดจัด", "ผลไม้|มะม่วง", "กิจกรรม|ว่ายน้ำ", "การแต่งกาย|เสื้อบาง", "อาหาร|น้ำแข็งไส", "สถานที่|ชายทะเล")],
  ["tree", "แผนผังความคิดต้นไม้", "จำแนกประเภทจากบนลงล่าง", sample("ชนิดของคำ", "คำนาม|คน|สัตว์", "คำสรรพนาม|ฉัน|เธอ", "คำกริยา|กิน|นอน")],
  ["org", "แผนผังความคิดโครงสร้าง", "ลำดับชั้นและหน้าที่", () => fromOutline("หัวหน้าห้อง\n  รองหัวหน้าห้อง\n    ฝ่ายการเรียน\n    ฝ่ายกิจกรรม\n  เลขานุการ\n  เหรัญญิก")],
  ["concept", "แผนผังความคิดมโนทัศน์", "โยงความคิดด้วยคำเชื่อม", () => fromOutline("สิ่งมีชีวิต\n  [ได้แก่] พืช\n    [สร้าง] อาหารเอง\n  [ได้แก่] สัตว์\n    [กิน] พืชและสัตว์\n  [ต้องการ] น้ำและอากาศ")],
  ["venn", "แผนผังความคิดเวนน์", "เหมือนและต่างกัน", sample("กบ กับ ปลา", "กบ|มีขา|ขึ้นบกได้", "ปลา|มีครีบ|มีเกล็ด", "เหมือนกัน|ออกลูกเป็นไข่|ว่ายน้ำได้")],
  ["cycle", "แผนผังความคิดวัฏจักร", "สิ่งที่หมุนเวียนเป็นรอบ", sample("ชีวิตผีเสื้อ", "ไข่", "หนอน", "ดักแด้", "ผีเสื้อ")],
  ["flow", "แผนผังความคิดลำดับขั้นตอน", "ทำอะไรก่อนหลัง", sample("ขั้นตอนล้างมือ", "เปิดน้ำให้มือเปียก", "ฟอกสบู่|ฝ่ามือ|ซอกนิ้ว", "ถูให้ครบ 20 วินาที", "ล้างด้วยน้ำสะอาด", "เช็ดมือให้แห้ง")],
  ["timeline", "แผนผังความคิดเส้นเวลา", "เหตุการณ์เรียงตามเวลา", sample("กิจวัตรของฉัน", "06.00 น.|ตื่นนอน", "07.30 น.|ไปโรงเรียน", "12.00 น.|กินข้าวกลางวัน", "15.30 น.|กลับบ้าน", "20.00 น.|เข้านอน")],
  ["table", "แผนผังความคิดเปรียบเทียบ", "เทียบกันเป็นช่อง", sample("สัตว์บกและสัตว์น้ำ", "สัตว์บก|ช้าง แมว|หายใจด้วยปอด|มีขาเดิน", "สัตว์น้ำ|ปลา กุ้ง|หายใจด้วยเหงือก|มีครีบว่าย")],
  ["pyramid", "แผนผังความคิดพีระมิด", "ลำดับจากยอดสู่ฐาน", sample("ธงโภชนาการ", "น้ำตาล เกลือ|กินน้อย", "นม เนื้อสัตว์|กินพอดี", "ผัก ผลไม้|กินมาก", "ข้าว แป้ง|กินเป็นหลัก")],
];
const flat = (n, level = 0, out = []) => { if (!n.closed) for (const k of n.kids) { out.push([k, level]); flat(k, level + 1, out) } return out };
const sum = list => list.reduce((a, v) => a + v, 0);
/* จุดบนขอบกล่องในทิศไปหาเป้าหมาย */
const rim = (b, x, y, pad = 4) => { const dx = x - b.x, dy = y - b.y, t = Math.min((b.w / 2 + pad) / (Math.abs(dx) || 1e-6), (b.h / 2 + pad) / (Math.abs(dy) || 1e-6)); return [b.x + dx * t, b.y + dy * t] };
function stroke(c, colour, width, ...pts) { c.beginPath(); c.moveTo(...pts[0]); pts.slice(1).forEach(p => c.lineTo(...p)); c.strokeStyle = colour; c.lineWidth = width; c.lineCap = "round"; c.lineJoin = "round"; c.stroke() }
function head(c, tip, from, colour, size = 13) {
  const a = Math.atan2(tip[1] - from[1], tip[0] - from[0]);
  c.beginPath(); c.moveTo(...tip); c.lineTo(tip[0] - size * Math.cos(a - .48), tip[1] - size * Math.sin(a - .48)); c.lineTo(tip[0] - size * Math.cos(a + .48), tip[1] - size * Math.sin(a + .48)); c.closePath(); c.fillStyle = colour; c.fill();
}
const arrow = (c, colour, width, a, b) => { stroke(c, colour, width, a, [b[0] - (b[0] - a[0]) * .04, b[1] - (b[1] - a[1]) * .04]); head(c, b, a, colour) };
/* แตกกิ่งบนลงล่าง ใช้กับต้นไม้ โครงสร้าง และมโนทัศน์ */
function tidy({ map, boxes, kids }, step, gap) {
  const span = new Map(), B = n => boxes.get(n.id);
  const size = n => { const k = kids(n), total = sum(k.map(size)) + gap * Math.max(0, k.length - 1), v = Math.max(B(n).w, total); span.set(n.id, v); return v };
  size(map.root);
  const place = n => {
    const p = B(n), k = kids(n); let at = p.x - (sum(k.map(x => span.get(x.id))) + gap * Math.max(0, k.length - 1)) / 2;
    for (const c of k) { const b = B(c); b.x = at + span.get(c.id) / 2; b.y = p.y + p.h / 2 + step + b.h / 2; b.below = true; at += span.get(c.id) + gap; place(c) }
  };
  B(map.root).below = true; place(map.root);
}
/* เรียงกิ่งเป็นรัศมีรอบหัวข้อกลาง ขยายวงจนไม่มีกล่องทับกัน */
function radial({ map, boxes, kids }, start = 150) {
  const B = n => boxes.get(n.id), root = B(map.root), first = kids(map.root), n = first.length, angle = i => -Math.PI / 2 + i * 2 * Math.PI / Math.max(1, n);
  const apart = (a, b, ux, uy) => Math.min((a.w + b.w) / 2 / (Math.abs(ux) || 1e-6), (a.h + b.h) / 2 / (Math.abs(uy) || 1e-6));
  let R = start;
  for (let round_ = 0; ; round_++, R *= 1.08) {
    const all = [root];
    first.forEach((k, i) => {
      const a = angle(i), ux = Math.cos(a), uy = Math.sin(a), b = B(k);
      b.x = ux * R * 1.12; b.y = uy * R; b.dir = ux < -.1 ? -1 : 1; all.push(b);
      let prev = b;
      for (const [item] of flat(k)) { const m = B(item), d = apart(prev, m, ux, uy) + 24; m.x = prev.x + ux * d; m.y = prev.y + uy * d; m.dir = b.dir; all.push(m); prev = m }
    });
    const hit = all.some((a, i) => all.some((b, j) => j > i && Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 12 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + 10));
    if (!hit || round_ > 30) break;
  }
  return { R, angle, n, first };
}
const SHAPES = {
  tree(ctx) { tidy(ctx, 66, 20); return { limbs: true } },
  org(ctx) {
    tidy(ctx, 48, 18); const { boxes, map } = ctx;
    for (const b of boxes.values()) b.look = "card";
    return { edges(c, seen, shown) { for (const b of shown) { if (!b.depth || !seen(b)) continue; const p = boxes.get(b.parent.id), top = p.y + p.h / 2, my = b.y - b.h / 2 - 24; stroke(c, b.hue, 3, [p.x, top], [p.x, my], [b.x, my], [b.x, b.y - b.h / 2]) } } };
  },
  concept(ctx) {
    tidy(ctx, 92, 34); const { boxes, T } = ctx;
    for (const b of boxes.values()) b.look = "card";
    return { edges(c, seen, shown) {
      for (const b of shown) {
        if (!b.depth || !seen(b)) continue;
        const p = boxes.get(b.parent.id), from = rim(p, b.x, b.y), to = rim(b, p.x, p.y, 5);
        arrow(c, b.hue, 2.6, from, to);
        if (b.node.link) {
          const x = from[0] + (to[0] - from[0]) * .52, y = from[1] + (to[1] - from[1]) * .52;
          c.save(); c.font = `600 15px ${FACE}`; const w = c.measureText(b.node.link).width + 18;
          round(c, x - w / 2, y - 13, w, 26, 13); c.fillStyle = T.bg; c.fill(); c.strokeStyle = b.hue; c.lineWidth = 1.4; c.stroke();
          c.fillStyle = T.ink; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(b.node.link, x, y + 1); c.restore();
        }
      }
    } };
  },
  spider(ctx) {
    const { R, angle, n } = radial(ctx), { boxes, T, extent } = ctx, root = boxes.get(ctx.map.root.id);
    const ring = (k, i) => [Math.cos(angle(i)) * R * 1.12 * k, Math.sin(angle(i)) * R * k];
    if (n > 2) for (let i = 0; i < n; i++) extent.push(ring(1.3, i));
    return {
      under(c) { if (n < 3) return; c.save(); c.globalAlpha = .16; for (const k of [.4, .7, 1, 1.3]) { const pts = Array.from({ length: n + 1 }, (_, i) => ring(k, i % n)); stroke(c, T.ink, 2, ...pts) } for (let i = 0; i < n; i++) stroke(c, T.ink, 2, [0, 0], ring(1.3, i)); c.restore() },
      edges(c, seen, shown) { for (const b of shown) { if (!b.depth || !seen(b)) continue; const p = boxes.get(b.parent.id); stroke(c, b.hue, b.depth === 1 ? 5 : 2.4, [p === root ? 0 : p.x, p === root ? 0 : p.y], [b.x, b.y]) } }
    };
  },
  cycle(ctx) {
    const { R, angle, n, first } = radial(ctx, 196), { boxes, extent } = ctx;
    const bend = Math.min(1.75, 1 / Math.max(.4, Math.cos(Math.PI / Math.max(2, n)))) * 1.08;
    const ctrl = i => { const a = angle(i) + Math.PI / n; return [Math.cos(a) * R * 1.12 * bend, Math.sin(a) * R * bend] };
    if (n > 1) first.forEach((k, i) => extent.push([ctrl(i)[0] * .86, ctrl(i)[1] * .86]));
    return { edges(c, seen, shown) {
      if (n > 1) first.forEach((k, i) => {
        const a = boxes.get(k.id), b = boxes.get(first[(i + 1) % n].id); if (!seen(a) || !seen(b)) return;
        const q = ctrl(i), from = rim(a, ...q, 8), to = rim(b, ...q, 9);
        c.beginPath(); c.moveTo(...from); c.quadraticCurveTo(...q, ...to); c.strokeStyle = a.hue; c.lineWidth = 7; c.lineCap = "round"; c.stroke(); head(c, to, q, a.hue, 21);
      });
      for (const b of shown) if (b.depth > 1 && seen(b)) { const p = boxes.get(b.parent.id); stroke(c, b.hue, 2.4, rim(p, b.x, b.y, 0), rim(b, p.x, p.y, 0)) }
    } };
  },
  fish({ map, boxes, kids, T, extent }) {
    const B = n => boxes.get(n.id), root = B(map.root), cats = kids(map.root), bones = [], cols = [];
    cats.forEach((k, i) => {
      const items = flat(k), row = Math.max(34, ...items.map(([m]) => B(m).h)) + 10, H = Math.max(118, (items.length + .7) * row + 16), dx = H * .42;
      const need = Math.max(B(k).w + dx * .3, ...items.map(([m, l]) => B(m).w + l * 16 + dx + 24), 150), j = i >> 1;
      cols[j] = Math.max(cols[j] || 0, need); bones.push({ k, items, row, H, dx, j, side: i % 2 ? 1 : -1 });
    });
    root.x = root.w / 2 + 14; root.y = 0;
    for (const bone of bones) {
      const { k, items, row, H, dx, j, side } = bone, xs = -(24 + sum(cols.slice(0, j)) + j * 22), b = B(k);
      bone.xs = xs; b.x = xs - dx; b.y = side * (H + b.h / 2 - 4); b.dir = -1;
      items.forEach(([m, l], at) => { const it = B(m), y = side * (at + .9) * row; it.y = y; it.x = xs - dx * Math.abs(y) / H - 20 - l * 16 - it.w / 2; it.dir = -1 });
    }
    const tail = -(24 + sum(cols) + Math.max(0, cols.length - 1) * 22) - 20, nose = root.x + root.w / 2 + 96, hh = Math.max(root.h / 2 + 30, 74);
    extent.push([tail - 46, -50], [tail - 46, 50], [nose, -hh], [nose, hh]);
    return {
      under(c) {
        const g = c.createLinearGradient(tail, 0, nose, 0); g.addColorStop(0, T.root[1]); g.addColorStop(1, T.root[0]);
        stroke(c, g, 10, [tail, 0], [root.x - root.w / 2, 0]);
        c.beginPath(); c.moveTo(tail + 8, 0); c.quadraticCurveTo(tail - 20, -14, tail - 46, -48); c.quadraticCurveTo(tail - 24, 0, tail - 46, 48); c.quadraticCurveTo(tail - 20, 14, tail + 8, 0); c.fillStyle = T.root[1]; c.fill();
        const neck = root.x - root.w / 2 - 14;
        c.beginPath(); c.moveTo(neck, -hh); c.bezierCurveTo(nose - 50, -hh - 4, nose, -hh * .5, nose, 0); c.bezierCurveTo(nose, hh * .5, nose - 50, hh + 4, neck, hh); c.quadraticCurveTo(neck + 22, 0, neck, -hh); c.closePath();
        c.fillStyle = T.root[0] + "24"; c.fill(); c.strokeStyle = T.root[1]; c.lineWidth = 3; c.stroke();
        c.beginPath(); c.arc(nose - 30, -hh * .34, 7, 0, 7); c.fillStyle = T.root[0]; c.fill();
      },
      edges(c, seen) {
        for (const { k, items, H, xs, side, dx } of bones) {
          const b = B(k); if (!seen(b)) continue;
          stroke(c, b.hue, 6, [xs, 0], [xs - dx, side * H]);
          for (const [m] of items) { const it = B(m); if (seen(it)) stroke(c, it.hue, 2.4, [it.x + it.w / 2 + 2, it.y], [xs - dx * Math.abs(it.y) / H, it.y]) }
        }
      }
    };
  },
  flow({ map, boxes, kids, T }) {
    const B = n => boxes.get(n.id), root = B(map.root), steps = kids(map.root), wide = Math.max(190, root.w, ...steps.map(k => B(k).w + 34));
    root.x = root.y = 0; root.below = true; let y = root.h / 2 + 42;
    const lists = steps.map(k => {
      const b = B(k), items = flat(k), tall = sum(items.map(([m]) => B(m).h)) + 8 * Math.max(0, items.length - 1), row = Math.max(b.h + 6, tall);
      b.x = 0; b.y = y + row / 2; b.w = wide; b.look = "card"; b.below = !items.length;
      let at = b.y - tall / 2; for (const [m, l] of items) { const it = B(m); it.x = wide / 2 + 44 + l * 18 + it.w / 2; it.y = at + it.h / 2; at += it.h + 8 }
      y += row + 42; return items;
    });
    return {
      edges(c, seen) {
        steps.forEach((k, i) => {
          const b = B(k); if (!seen(b)) return;
          const p = i ? B(steps[i - 1]) : root;
          arrow(c, b.hue, 5, [0, p.y + p.h / 2 + 2], [0, b.y - b.h / 2 - 3]);
          for (const [m] of lists[i]) { const it = B(m); if (seen(it)) stroke(c, it.hue, 2.2, [wide / 2, b.y], [wide / 2 + 22, b.y], [wide / 2 + 22, it.y], [it.x - it.w / 2, it.y]) }
        });
      },
      over(c, seen) { steps.forEach((k, i) => { const b = B(k); if (!seen(b)) return; const x = b.x - b.w / 2; c.beginPath(); c.arc(x, b.y, 17, 0, 7); c.fillStyle = T.bg; c.fill(); c.strokeStyle = b.hue; c.lineWidth = 3.5; c.stroke(); c.fillStyle = T.ink; c.font = `700 16px ${FACE}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(i + 1, x, b.y + 1) }) }
    };
  },
  timeline({ map, boxes, kids, T, extent }) {
    const B = n => boxes.get(n.id), root = B(map.root), events = kids(map.root), lists = events.map(k => flat(k));
    const col = events.map((k, i) => Math.max(B(k).w, ...lists[i].map(([m]) => B(m).w))), xs = [];
    col.forEach((w, i) => xs.push(i ? Math.max(xs[i - 1] + 104, i > 1 ? xs[i - 2] + (w + col[i - 2]) / 2 + 18 : xs[0] + 104) : w / 2));
    root.x = Math.min(0, (xs[0] ?? 0) - (col[0] ?? 0) / 2) - root.w / 2 - 34; root.y = 0;
    events.forEach((k, i) => {
      const side = i % 2 ? 1 : -1, b = B(k); b.x = xs[i]; b.y = side * (46 + b.h / 2); b.below = side > 0;
      let at = b.y + side * (b.h / 2 + 10); for (const [m] of lists[i]) { const it = B(m); it.x = xs[i]; it.y = at + side * it.h / 2; at += side * (it.h + 8) }
    });
    const end = events.length ? Math.max(...xs.map((x, i) => x + col[i] / 2)) + 40 : root.x + root.w / 2 + 120;
    extent.push([end + 4, 0]);
    return {
      under(c) { arrow(c, T.root[0] === T.bg ? T.ink : T.root[1], 9, [root.x + root.w / 2 - 4, 0], [end, 0]) },
      edges(c, seen) {
        events.forEach((k, i) => {
          const b = B(k); if (!seen(b)) return; const side = i % 2 ? 1 : -1;
          stroke(c, b.hue, 3.5, [b.x, 0], [b.x, b.y - side * b.h / 2]);
          c.beginPath(); c.arc(b.x, 0, 11, 0, 7); c.fillStyle = T.bg; c.fill(); c.strokeStyle = b.hue; c.lineWidth = 5; c.stroke();
        });
      }
    };
  },
  venn({ map, boxes, kids, T, extent }) {
    const B = n => boxes.get(n.id), root = B(map.root), first = kids(map.root), [a, b, both] = first;
    const region = k => k ? flat(k).map(([m]) => B(m)) : [], lists = [region(a), region(b), region(both)];
    for (const list of lists) for (const it of list) it.look = "plain";
    const tall = l => sum(l.map(i => i.h)), wide = l => Math.max(100, ...l.map(i => i.w));
    const side = Math.max(wide(lists[0]), wide(lists[1])), mid = wide(lists[2]);
    let R = Math.max((side + mid + 44) / 2, Math.max(tall(lists[0]), tall(lists[1])) * .6 + 70, 170), D;
    for (let i = 0; i < 20; i++, R *= 1.07) { D = Math.min(Math.max(side + 24, R * 1.12), 2 * R - mid - 16); if (2 * Math.sqrt(Math.max(0, R * R - D * D / 4)) > tall(lists[2]) + 90) break }
    const cx = [-D / 2, D / 2];
    const stack = (list, x, cy) => { let at = cy - tall(list) / 2; for (const it of list) { it.x = x; it.y = at + it.h / 2; at += it.h } };
    stack(lists[0], -R, 8); stack(lists[1], R, 8); stack(lists[2], 0, 26);
    [a, b].forEach((k, i) => { if (!k) return; const h = B(k); h.x = cx[i] + (i ? 1 : -1) * R * .18; h.y = -R - h.h / 2 + 6 });
    if (both) { const h = B(both); h.x = 0; h.y = 26 - tall(lists[2]) / 2 - h.h / 2 - 2; h.look = "plain"; h.strong = true }
    root.x = 0; root.y = -R - 78 - root.h / 2;
    let low = R + 36; for (const k of first.slice(3)) for (const it of [B(k), ...region(k)]) { it.x = 0; it.y = low + it.h / 2; low += it.h + 10 }
    extent.push([cx[0] - R, -R], [cx[1] + R, R]);
    return { under(c, seen) {
      [a, b].forEach((k, i) => { if (!k || !seen(B(k))) return; const hue = B(k).hue; c.beginPath(); c.arc(cx[i], 0, R, 0, 7); c.fillStyle = hue + (T.fill === "line" ? "30" : "26"); c.fill(); c.strokeStyle = hue; c.lineWidth = 4; c.stroke() });
    } };
  },
  table({ map, boxes, kids, T, extent }) {
    const B = n => boxes.get(n.id), root = B(map.root), cols = kids(map.root), lists = cols.map(k => flat(k).map(([m]) => B(m)));
    const widths = cols.map((k, i) => Math.max(170, B(k).w, ...lists[i].map(x => x.w)) + 16), total = sum(widths), rows = Math.max(1, ...lists.map(l => l.length));
    const headH = Math.max(52, ...cols.map(k => B(k).h)), rowH = Array.from({ length: rows }, (_, r) => Math.max(46, ...lists.map(l => l[r]?.h || 0)) + 6);
    root.x = total / 2; root.y = 0; root.below = true;
    const top = root.h / 2 + 22, first = top + headH + 10, bottom = first + sum(rowH);
    let left = 0; const lefts = cols.map((k, i) => { const x = left; left += widths[i]; const b = B(k); b.x = x + widths[i] / 2; b.y = top + headH / 2; b.w = widths[i] - 10; b.h = headH; b.look = "card"; let y = first; lists[i].forEach((it, r) => { it.x = b.x; it.y = y + rowH[r] / 2; it.w = widths[i] - 18; it.look = "plain"; it.below = true; y += rowH[r] }); return x });
    extent.push([0, top], [total, bottom]);
    return { under(c, seen) {
      cols.forEach((k, i) => {
        const b = B(k); if (!seen(b)) return; const x = lefts[i] + 5, w = widths[i] - 10;
        round(c, x, top, w, bottom - top, 16); c.fillStyle = b.hue + "14"; c.fill(); c.strokeStyle = b.hue; c.lineWidth = 2.4; c.stroke();
        let y = first; for (let r = 1; r < rows; r++) { y += rowH[r - 1]; stroke(c, b.hue + "66", 1.4, [x + 10, y], [x + w - 10, y]) }
      });
    } };
  },
  pyramid({ map, boxes, kids, extent }) {
    const B = n => boxes.get(n.id), root = B(map.root), levels = kids(map.root), lists = levels.map(k => flat(k).map(([m]) => B(m)));
    const apex = root.h / 2 + 22; let y = apex, slope = 1.15;
    const rows = levels.map((k, i) => { const b = B(k), tall = sum(lists[i].map(x => x.h)) + 6 * Math.max(0, lists[i].length - 1), h = Math.max(i ? 100 : 150, b.h + 22, tall + 14), top = y; y += h; const at = i ? top + h / 2 : top + h * .7; slope = Math.max(slope, (b.w - 22) / (at - apex)); return { top, h, at, tall } });
    const half = v => slope * (v - apex) / 2;
    root.x = 0; root.y = 0; root.below = true;
    levels.forEach((k, i) => {
      const b = B(k), row = rows[i]; b.x = 0; b.y = row.at; b.look = "plain"; b.ink = "#ffffff"; b.strong = true;
      let at = row.top + row.h / 2 - row.tall / 2; for (const it of lists[i]) { it.x = half(at + it.h) + 20 + it.w / 2; it.y = at + it.h / 2; at += it.h + 6 }
    });
    extent.push([-half(y), y], [half(y), y]);
    return {
      under(c, seen) { rows.forEach((row, i) => { const b = B(levels[i]); if (!seen(b)) return; const t = row.top + 2, u = row.top + row.h - 2; c.beginPath(); c.moveTo(-half(t), t); c.lineTo(half(t), t); c.lineTo(half(u), u); c.lineTo(-half(u), u); c.closePath(); c.fillStyle = b.hue; c.fill() }) },
      edges(c, seen) { rows.forEach((row, i) => { const b = B(levels[i]); if (!seen(b)) return; for (const it of lists[i]) if (seen(it)) stroke(c, it.hue, 2.2, [half(row.top + row.h / 2) - 2, row.top + row.h / 2], [it.x - it.w / 2 - 2, it.y]) }) }
    };
  },
  mind({ map, boxes, kids }) {
    const B = n => boxes.get(n.id), gap = d => d === 0 ? 30 : d === 1 ? 16 : 10, step = d => d === 0 ? 86 : 52, span = new Map();
    const size = (n, d) => { const k = kids(n), total = sum(k.map(x => size(x, d + 1))) + gap(d) * Math.max(0, k.length - 1), v = Math.max(B(n).h, total); span.set(n.id, v); return v };
    size(map.root, 0);
    const root = B(map.root);
    /* วางกิ่งย่อยชุดหนึ่งให้กึ่งกลางตรงกับแม่ */
    const place = (list, parent, d, dir) => {
      let at = parent.y - (sum(list.map(k => span.get(k.id))) + gap(d) * Math.max(0, list.length - 1)) / 2;
      for (const k of list) { const b = B(k); b.dir = dir; b.y = at + span.get(k.id) / 2; b.x = parent.x + dir * (parent.w / 2 + step(d) + b.w / 2); place(kids(k), b, d + 1, dir); at += span.get(k.id) + gap(d) }
    };
    const first = kids(map.root);
    if (map.layout === "both" && first.length > 1) {
      /* แบ่งซ้ายขวาให้สูงใกล้เคียงกันที่สุด โดยเรียงตามเข็มนาฬิกา */
      const total = sum(first.map(k => span.get(k.id))); let run = 0, cut = 1, best = Infinity;
      first.forEach((k, i) => { run += span.get(k.id); const diff = Math.abs(total - run * 2); if (i < first.length - 1 && diff < best) { best = diff; cut = i + 1 } });
      place(first.slice(0, cut), root, 0, 1); place(first.slice(cut).reverse(), root, 0, -1);
    } else place(first, root, 0, 1);
    return { limbs: true };
  },
};
/* ---------- จัดผังอัตโนมัติ ---------- */
function layout(map) {
  const T = THEMES[map.theme] || THEMES.fresh, boxes = new Map(), kind = kindOf(map), extent = [];
  each(map.root, (n, parent, depth) => {
    const up = parent && boxes.get(parent.id);
    const hue = depth === 1 ? T.hues[(n.col ?? parent.kids.indexOf(n)) % T.hues.length] : depth ? (n.col != null ? T.hues[n.col % T.hues.length] : up.hue) : T.root[0];
    boxes.set(n.id, { node: n, parent, depth, hue, ...measure(n, depth), x: 0, y: 0, dir: 1 });
  });
  const kids = n => n.closed ? [] : n.kids;
  const art = SHAPES[kind]({ map, boxes, kids, T, extent });
  const shown = [];
  const visit = n => { shown.push(boxes.get(n.id)); kids(n).forEach(visit) };
  visit(map.root);
  const xs = [...shown.flatMap(b => [b.x - b.w / 2, b.x + b.w / 2]), ...extent.map(p => p[0])], ys = [...shown.flatMap(b => [b.y - b.h / 2, b.y + b.h / 2]), ...extent.map(p => p[1])];
  return { T, boxes, shown, kind, art, down: kind === "tree", x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}
const badgeAt = b => b.below ? [b.x, b.y + b.h / 2 + 13] : [b.x + b.dir * (b.w / 2 + 14), b.y];

/* ---------- วาด ---------- */
const round = (c, x, y, w, h, r) => { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath() };
function limb(c, a, b, c1, c2, w0, w1, colour) {
  const pts = [], at = (t, i) => { const u = 1 - t; return u * u * u * a[i] + 3 * u * u * t * c1[i] + 3 * u * t * t * c2[i] + t * t * t * b[i] };
  for (let i = 0; i <= 24; i++) pts.push([at(i / 24, 0), at(i / 24, 1)]);
  const L = [], R = [];
  pts.forEach((p, i) => {
    const q = pts[Math.min(24, i + 1)], o = pts[Math.max(0, i - 1)], dx = q[0] - o[0], dy = q[1] - o[1], len = Math.hypot(dx, dy) || 1, half = (w0 + (w1 - w0) * i / 24) / 2;
    L.push([p[0] - dy / len * half, p[1] + dx / len * half]); R.push([p[0] + dy / len * half, p[1] - dx / len * half]);
  });
  c.beginPath(); c.moveTo(...L[0]); L.forEach(p => c.lineTo(...p)); R.reverse().forEach(p => c.lineTo(...p)); c.closePath(); c.fillStyle = colour; c.fill();
}
/* o: {sel, drop, only:Set, hide:Set, plus} */
function draw(c, L, o = {}) {
  const T = L.T, seen = b => !o.only || o.only.has(b.node.id);
  L.art.under?.(c, seen, L.shown);
  if (L.art.limbs) for (const b of L.shown) {
    if (!b.depth || !seen(b)) continue;
    const p = L.boxes.get(b.parent.id), w0 = b.depth === 1 ? 14 : b.depth === 2 ? 6 : 3.5, w1 = b.depth === 1 ? 5 : 2;
    if (L.down) {
      const a = [p.x, p.y + p.h / 2 - 3], z = [b.x, b.y - b.h / 2 + 2], my = (a[1] + z[1]) / 2;
      limb(c, a, z, [a[0], my], [z[0], my], w0, w1, b.hue);
    } else {
      const a = [p.x + b.dir * (p.depth ? p.w / 2 - 2 : p.w * .3), p.depth >= 3 ? p.y + p.h / 2 - 2 : p.y], z = [b.x - b.dir * (b.w / 2 - 2), b.depth >= 3 ? b.y + b.h / 2 - 2 : b.y], mx = (a[0] + z[0]) / 2;
      limb(c, a, z, [mx, a[1]], [mx, z[1]], w0, w1, b.hue);
    }
  }
  L.art.edges?.(c, seen, L.shown);
  for (const b of L.shown) {
    if (!seen(b)) continue;
    const x = b.x - b.w / 2, y = b.y - b.h / 2, hidden = o.hide?.has(b.node.id);
    let ink = b.ink || T.ink;
    c.save();
    if (b.look === "plain") {
      if (hidden) ink = b.ink || T.ink;
    } else if (b.look === "card" && b.depth) {
      c.shadowColor = "#00000022"; c.shadowBlur = 10; c.shadowOffsetY = 4; round(c, x, y, b.w, b.h, 12);
      if (b.depth === 1 && T.fill === "solid") { c.fillStyle = b.hue; c.fill(); ink = "#ffffff" }
      else { c.fillStyle = T.bg; c.fill(); c.shadowColor = "transparent"; c.fillStyle = b.hue + "24"; c.fill(); c.strokeStyle = b.hue; c.lineWidth = b.depth === 1 ? 3 : 1.8; c.stroke() }
    } else if (b.depth === 0) {
      const g = c.createLinearGradient(x, y, x + b.w, y + b.h); g.addColorStop(0, T.root[0]); g.addColorStop(1, T.root[1]);
      c.shadowColor = "#0000002e"; c.shadowBlur = 22; c.shadowOffsetY = 9; round(c, x, y, b.w, b.h, Math.min(34, b.h / 2)); c.fillStyle = g; c.fill();
      c.shadowColor = "transparent"; round(c, x + 5, y + 5, b.w - 10, b.h - 10, Math.min(29, b.h / 2 - 5)); c.strokeStyle = "#ffffff55"; c.lineWidth = 1.6; c.stroke(); ink = T.rootInk;
    } else if (b.depth === 1) {
      c.shadowColor = "#00000024"; c.shadowBlur = 12; c.shadowOffsetY = 5; round(c, x, y, b.w, b.h, b.h / 2);
      if (T.fill === "solid") { c.fillStyle = b.hue; c.fill(); ink = "#ffffff" }
      else { c.fillStyle = T.bg; c.fill(); c.shadowColor = "transparent"; c.fillStyle = b.hue + (T.fill === "line" ? "22" : "33"); c.fill(); c.strokeStyle = b.hue; c.lineWidth = 3; c.stroke() }
    } else if (b.depth === 2) {
      round(c, x, y, b.w, b.h, 13); c.fillStyle = T.bg; c.fill(); c.fillStyle = b.hue + "1f"; c.fill(); c.strokeStyle = b.hue; c.lineWidth = 1.8; c.stroke();
    } else {
      c.beginPath(); c.moveTo(x + 2, y + b.h - 2); c.lineTo(x + b.w - 2, y + b.h - 2); c.strokeStyle = b.hue; c.lineWidth = 2.4; c.lineCap = "round"; c.stroke();
    }
    c.shadowColor = "transparent"; c.textBaseline = "middle"; c.textAlign = "left";
    if (b.strong) b.font = b.font.replace(/^\d+/, "700");
    if (hidden) {
      c.fillStyle = ink; c.globalAlpha = .75; c.font = `700 ${b.s.size}px ${FACE}`; c.textAlign = "center"; c.fillText("?", b.x, b.y);
    } else {
      c.font = b.font; const tw = Math.max(...b.lines.map(l => c.measureText(l).width)), left = b.x - (tw + b.iw) / 2;
      let ty = b.y - (b.lines.length - 1) * b.lh / 2;
      if (b.node.icon) { c.font = `${b.s.size}px ${EMOJI_FACE}`; c.fillStyle = ink; c.fillText(b.node.icon, left, b.y + 1); c.font = b.font }
      c.fillStyle = ink; c.textAlign = "center";
      for (const line of b.lines) { c.fillText(line, left + b.iw + tw / 2, ty + 1); ty += b.lh }
    }
    c.restore();
    if (b.node.closed && b.node.kids.length) {
      const [bx, by] = badgeAt(b);
      c.beginPath(); c.arc(bx, by, 12, 0, 7); c.fillStyle = b.hue; c.fill(); c.fillStyle = "#fff"; c.font = `700 13px ${FACE}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("+" + b.node.kids.length, bx, by + 1);
    }
    if (o.sel === b.node.id || o.drop === b.node.id) {
      round(c, x - 6, y - 6, b.w + 12, b.h + 12, b.depth < 2 ? (b.h + 12) / 2 : 17); c.strokeStyle = o.drop === b.node.id ? "#f59e0b" : "#2563eb"; c.lineWidth = o.drop === b.node.id ? 5 : 3; c.setLineDash(o.drop === b.node.id ? [] : [8, 6]); c.stroke(); c.setLineDash([]);
    }
  }
  L.art.over?.(c, seen, L.shown);
}
const PAD = 36;
/* รูปสำหรับวางลงสมุด: พื้นการ์ดมุมมน ขนาดพอดีผัง */
function render(map, scale = 2) {
  const L = layout(map), w = Math.ceil(L.x1 - L.x0 + PAD * 2), h = Math.ceil(L.y1 - L.y0 + PAD * 2);
  const k = Math.min(scale, 2200 / Math.max(w, h)), o = document.createElement("canvas");
  o.width = Math.round(w * k); o.height = Math.round(h * k);
  const c = o.getContext("2d"); c.scale(k, k);
  round(c, 0, 0, w, h, 26); c.fillStyle = L.T.bg; c.fill();
  c.translate(PAD - L.x0, PAD - L.y0); draw(c, L);
  return { canvas: o, w, h };
}
const fontsReady = () => Promise.all([400, 600, 700].map(n => document.fonts?.load(`${n} 20px 'XS Plex Thai'`, "กขค").catch(() => 0))).catch(() => 0);

/* ---------- หน้าต่างแก้ไข ---------- */
const css = `
#xmap{position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:#eef1f7;color:#17213a;display:flex;flex-direction:column;overflow:hidden}
#xmap:not([open]){display:none}
#xmap button{margin:0;min-height:40px;min-width:40px;padding:0 12px;border-radius:12px;white-space:nowrap;flex:none;color:#17213a;background:#fff;border:1px solid #dbe1ee;box-shadow:none;font:600 .92rem ${FACE}}
#xmap button:disabled{opacity:.35}
#xmap button.on{background:#0f4c75;border-color:#0f4c75;color:#fff}
#xmap button.go{background:linear-gradient(135deg,#0f4c75,#1b7fa8);border-color:transparent;color:#fff}
#xmap .bar{display:flex;gap:6px;align-items:center;padding:8px 10px;overflow-x:auto;background:#fff;scrollbar-width:none;flex:none}
#xmap .bar::-webkit-scrollbar{display:none}
#xmap header.bar{padding-top:max(8px,env(safe-area-inset-top));border-bottom:1px solid #dbe1ee}
#xmap footer{border-top:1px solid #dbe1ee;padding-bottom:env(safe-area-inset-bottom);background:#fff}
#xmap header b{font:700 1rem/1.25 ${FACE};margin-right:auto;overflow:hidden;min-width:0;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}
@media(max-width:500px){#xmap header b{font-size:.86rem}#xmap header.bar{gap:4px;padding-left:6px;padding-right:6px}#xmap .pop .grid.kinds span{font-size:.79rem}#xmap .pop .grid.kinds small{font-size:.7rem}#xmap .pop.wide{left:4px;right:4px;padding:8px}#xmap .pop .grid.kinds button{padding:6px 3px}}
#xmap .sep{width:1px;height:26px;background:#dbe1ee;flex:none;margin:0 4px}
#xmap .stage{position:relative;flex:1;min-height:0;touch-action:none;overflow:hidden}
#xmap canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
#xmap .plus{position:absolute;width:42px;height:42px;min-width:0;border-radius:50%;padding:0;font-size:1.4rem;line-height:1;background:#2563eb;color:#fff;border:3px solid #fff;box-shadow:0 4px 12px #0003;transform:translate(-50%,-50%)}
#xmap .edit{position:absolute;left:8px;right:8px;top:8px;display:flex;gap:6px;z-index:3;background:#fff;padding:8px;border-radius:16px;box-shadow:0 10px 30px #0f172a33;max-width:640px;margin:0 auto}
#xmap .edit input{flex:1;min-width:0;font:600 1.05rem ${FACE};padding:8px 12px;border:2px solid #2563eb;border-radius:12px;background:#fff;color:#17213a}
#xmap .pop{position:absolute;left:8px;right:8px;bottom:8px;margin:0 auto;max-width:560px;max-height:calc(100% - 16px);overflow:auto;background:#fff;border-radius:18px;box-shadow:0 14px 40px #0f172a40;padding:12px;z-index:4;display:flex;flex-direction:column;gap:8px}
#xmap .pop h4{margin:0;font:700 1rem ${FACE}}
#xmap .pop .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
#xmap .pop .grid button{white-space:normal;text-align:left;padding:10px 12px;line-height:1.35}
#xmap .pop .grid small{display:block;font-weight:400;color:#64748b;font-size:.76rem}
#xmap .pop.wide{max-width:900px;top:8px;overflow:hidden}
#xmap .pop .grid.kinds{grid-template-columns:repeat(auto-fill,minmax(145px,1fr));grid-auto-rows:max-content;overflow:auto;min-height:0;flex:1}
#xmap .pop .grid.kinds button{display:flex;flex-direction:column;align-items:stretch;text-align:center;padding:8px;gap:4px;border-width:2px}
#xmap .pop .grid.kinds button.on{background:#e8f1fb;color:#17213a;border-color:#0f4c75}
#xmap .pop .grid.kinds canvas{position:static;width:100%;height:96px;object-fit:contain;border-radius:8px}
#xmap .edit input.link{flex:0 1 8em;font-weight:400}
#xmap .pop .icons{display:flex;flex-wrap:wrap;gap:6px}#xmap .pop .icons button{font-size:1.25rem;padding:0;width:46px}
#xmap .pop .swatch{width:46px;height:46px;border-radius:50%;padding:0;border:3px solid #fff;box-shadow:0 0 0 1px #cbd5e1}
#xmap .pop textarea{width:100%;box-sizing:border-box;min-height:min(260px,40vh);font:400 1rem/1.7 ${FACE};padding:10px 12px;border:1px solid #cbd5e1;border-radius:12px;background:#fff;color:#17213a;white-space:pre;tab-size:2}
#xmap .pop .end{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
#xmap .pop p{margin:0;color:#64748b;font-size:.85rem}
#xmap.show header,#xmap.show footer,#xmap.show .plus{display:none}
#xmap .showbar{position:absolute;left:8px;right:8px;margin:0 auto;width:max-content;max-width:calc(100% - 16px);box-sizing:border-box;bottom:calc(14px + env(safe-area-inset-bottom));display:flex;flex-wrap:wrap;justify-content:center;gap:6px;background:#fffffff2;padding:8px;border-radius:18px;box-shadow:0 10px 30px #0f172a40;z-index:3}
`;
const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null && k !== false)); return e };
const btn = (text, run, props = {}) => h("button", { type: "button", textContent: text, onclick: run, ...props });
let ui = null;
/* data = ผังเดิมที่จะแก้, want = รูปแบบของผังใหม่ (ไม่ระบุ = เปิดหน้าต่างให้เลือก) */
function open(data, done, want) {
  if (ui) return;
  const K = KINDS.find(k => k[0] === want);
  let map = data ? JSON.parse(JSON.stringify(data)) : { v: 1, kind: K ? K[0] : "mind", layout: innerWidth < 700 ? "right" : "both", theme: "fresh", root: K ? K[3]() : STARTERS[0][3]() };
  /* ยังไม่ได้แก้เนื้อหาตัวอย่าง: เปลี่ยนรูปแบบแล้วเปลี่ยนตัวอย่างตามได้ */
  let untouched = data ? null : toOutline(map.root);
  let sel = map.root.id, L = null, view = { x: 0, y: 0, z: 1 }, drag = null, drop = null, present = null;
  const past = [], next = [], start = JSON.stringify(map);
  const d = h("dialog", { id: "xmap" }), cv = h("canvas"), stage = h("div", { className: "stage" }, cv), g = cv.getContext("2d");
  if (!document.getElementById("xmapcss")) document.head.append(h("style", { id: "xmapcss", textContent: css }));
  const snapshot = () => JSON.stringify(map);
  const change = fn => { const before = snapshot(); fn(); if (snapshot() === before) return; past.push(before); if (past.length > 100) past.shift(); next.length = 0; refresh() };
  const node = id => { let hit = null; each(map.root, (n, p, depth) => { if (n.id === id) hit = { n, p, depth } }); return hit };
  const toScreen = (x, y) => [x * view.z + view.x, y * view.z + view.y];
  const toMap = (x, y) => [(x - view.x) / view.z, (y - view.y) / view.z];
  function paint() {
    const W = stage.clientWidth, H = stage.clientHeight, r = Math.min(3, devicePixelRatio || 1);
    if (!W || !H) return;
    if (cv.width !== Math.round(W * r) || cv.height !== Math.round(H * r)) { cv.width = Math.round(W * r); cv.height = Math.round(H * r) }
    g.setTransform(r, 0, 0, r, 0, 0); g.fillStyle = L.T.bg; g.fillRect(0, 0, W, H);
    g.translate(view.x, view.y); g.scale(view.z, view.z);
    draw(g, L, present ? { only: present.only(), hide: present.hidden } : { sel, drop });
    const b = !present && !drag?.moved && L.boxes.get(sel);
    plus.hidden = !b || !L.shown.includes(b);
    if (!plus.hidden) {
      /* ปุ่ม + อยู่ข้างกิ่งเสมอ ผังบนลงล่างจะได้ไม่บังกิ่งลูก */
      const side = b.below ? 1 : b.dir, [px, py] = toScreen(b.x + side * b.w / 2, b.y);
      plus.style.left = Math.max(24, Math.min(W - 24, px + side * 26)) + "px"; plus.style.top = Math.max(24, Math.min(H - 24, py)) + "px";
    }
  }
  function fit(ids) {
    const W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return;
    const list = ids && L.art.limbs ? L.shown.filter(b => ids.has(b.node.id)) : null;
    const x0 = list ? Math.min(...list.map(b => b.x - b.w / 2)) : L.x0, x1 = list ? Math.max(...list.map(b => b.x + b.w / 2)) : L.x1, y0 = list ? Math.min(...list.map(b => b.y - b.h / 2)) : L.y0, y1 = list ? Math.max(...list.map(b => b.y + b.h / 2)) : L.y1;
    const m = Math.min(W, H) < 500 ? 18 : 56, z = Math.min((W - m * 2) / (x1 - x0), (H - m * 2 - (present ? 70 : 0)) / (y1 - y0), present ? 2 : 1.25);
    view = { z: Math.max(.15, z), x: 0, y: 0 }; view.x = W / 2 - (x0 + x1) / 2 * view.z; view.y = (H - (present ? 70 : 0)) / 2 - (y0 + y1) / 2 * view.z; paint();
  }
  /* เลื่อนให้กิ่งที่เลือกอยู่ในจอเสมอ */
  function reveal() {
    const b = L.boxes.get(sel), W = stage.clientWidth, H = stage.clientHeight; if (!b || !W) return;
    const [x, y] = toScreen(b.x, b.y), hw = b.w * view.z / 2 + 56, hh = b.h * view.z / 2 + 40;
    if (x - hw < 0) view.x += Math.min(W / 2, hw) - x; else if (x + hw > W) view.x -= x - Math.max(W / 2, W - hw);
    if (y - hh < 0) view.y += Math.min(H / 2, hh) - y; else if (y + hh > H) view.y -= y - Math.max(H / 2, H - hh);
  }
  function refresh(keep) {
    if (!node(sel)) sel = map.root.id;
    L = layout(map); if (keep !== false) reveal(); paint(); bars();
  }
  /* ---------- คำสั่ง ---------- */
  const addChild = () => { const at = node(sel); if (!at) return; let made;
    change(() => { made = N(at.depth ? "กิ่งย่อย" : "กิ่งใหม่"); delete at.n.closed; at.n.kids.push(made); sel = made.id }); if (made) typing() };
  const addPeer = () => { const at = node(sel); if (!at) return; if (!at.p) return addChild(); let made;
    change(() => { made = N(at.depth > 1 ? "กิ่งย่อย" : "กิ่งใหม่"); at.p.kids.splice(at.p.kids.indexOf(at.n) + 1, 0, made); sel = made.id }); if (made) typing() };
  const remove = () => { const at = node(sel); if (!at?.p) return; change(() => { const i = at.p.kids.indexOf(at.n); pin(); at.p.kids.splice(i, 1); sel = (at.p.kids[i] || at.p.kids[i - 1] || at.p).id }) };
  /* ตรึงสีกิ่งหลักก่อนเปลี่ยนลำดับ สีจะได้ไม่สลับ */
  const pin = () => map.root.kids.forEach((k, i) => { if (k.col == null) k.col = i % 8 });
  const toggle = () => { const at = node(sel); if (!at?.n.kids.length || !at.p) return; change(() => { if (at.n.closed) delete at.n.closed; else at.n.closed = true }) };
  const move = (id, to) => {
    const a = node(id), b = node(to); if (!a?.p || !b || a.p === b.n) return;
    let inside = false; each(a.n, n => { if (n === b.n) inside = true }); if (inside) return;
    change(() => { pin(); a.p.kids.splice(a.p.kids.indexOf(a.n), 1); delete a.n.col; delete b.n.closed; b.n.kids.push(a.n); if (b.n === map.root) a.n.col = (b.n.kids.length - 1) % 8; sel = a.n.id });
  };
  function typing() {
    stage.querySelector(".edit")?.remove(); closePop();
    const at = node(sel); if (!at) return;
    const field = (value, label, props) => { const e = h("input", { value, autocomplete: "off", ...props }); e.setAttribute("aria-label", label); e.setAttribute("data-noi18n", ""); return e };
    const input = field(at.n.t, "ข้อความของกิ่ง", { maxLength: 200, enterKeyHint: "done" });
    const link = kindOf(map) === "concept" && at.p ? field(at.n.link || "", "คำเชื่อม", { maxLength: 40, className: "link", placeholder: "คำเชื่อม" }) : null;
    const end = () => { if (!box.isConnected) return; const t = input.value.trim(), l = link?.value.trim(); box.remove(); change(() => { if (t) at.n.t = t; if (link) { if (l) at.n.link = l; else delete at.n.link } }) };
    const box = h("div", { className: "edit" }, link, input, btn("เสร็จ", end, { className: "go" }));
    for (const e of [link, input].filter(Boolean)) {
      e.onkeydown = ev => { ev.stopPropagation(); if (ev.key === "Enter") { ev.preventDefault(); end() } else if (ev.key === "Escape") { ev.preventDefault(); box.remove() } else if (ev.key === "Tab" && e === input) { ev.preventDefault(); end(); addChild() } };
      e.onblur = () => setTimeout(() => { if (!box.contains(document.activeElement)) end() }, 150);
    }
    stage.append(box); input.focus(); input.select();
    ui.commit = end;
  }
  const closePop = () => stage.querySelector(".pop")?.remove();
  function pop(title, ...content) {
    stage.querySelector(".edit")?.remove(); const old = stage.querySelector(".pop"); const same = old?.dataset.t === title; old?.remove(); if (same) return null;
    const p = h("div", { className: "pop" }, h("h4", { textContent: title }), ...content); p.dataset.t = title; stage.append(p); return p;
  }
  const starters = () => pop("เริ่มจากโครงสำเร็จรูป", h("div", { className: "grid" }, ...STARTERS.map(([id, name, tip, make]) => {
    const b = btn("", () => { closePop(); change(() => { map.root = make(); sel = map.root.id }); fit() }); b.dataset.start = id;
    b.append(h("span", { textContent: name }), h("small", { textContent: tip })); return b;
  })), h("p", { textContent: "โครงใหม่จะแทนผังปัจจุบัน กด ↶ เพื่อย้อนกลับได้" }));
  function useKind(kind, sample) {
    closePop();
    const swap = sample || (untouched !== null && toOutline(map.root) === untouched);
    change(() => {
      map.kind = kind; if (map.layout === "down") map.layout = "both";
      if (swap) { map.root = KINDS.find(k => k[0] === kind)[3](); sel = map.root.id; untouched = toOutline(map.root) }
    });
    fit();
  }
  function kinds() {
    const now = kindOf(map);
    const p = pop("เลือกรูปแบบแผนผังความคิด", h("div", { className: "grid kinds" }, ...KINDS.map(([id, name, tip, make]) => {
      const b = btn("", () => useKind(id), { className: id === now ? "on" : "" }); b.dataset.kind = id;
      const pic = render({ v: 1, kind: id, layout: "both", theme: map.theme, root: make() }, .35).canvas;
      b.append(pic, h("span", { textContent: name }), h("small", { textContent: tip })); return b;
    })), h("div", { className: "end" }, btn("ใส่ตัวอย่างของรูปแบบนี้", () => useKind(kindOf(map), true)), btn("ใช้ต่อ", closePop, { className: "go" })));
    p?.classList.add("wide");
  }
  function outline() {
    const area = h("textarea", { value: toOutline(map.root), spellcheck: false }); area.setAttribute("aria-label", "โครงผังแบบข้อความ"); area.setAttribute("data-noi18n", "");
    area.onkeydown = e => { e.stopPropagation(); if (e.key === "Tab") { e.preventDefault(); area.setRangeText("  ", area.selectionStart, area.selectionEnd, "end") } };
    pop("พิมพ์เป็นผัง", h("p", { textContent: "บรรทัดแรกคือหัวข้อกลาง ย่อหน้า 2 ช่องว่าง หรือใส่ - นำหน้า เพื่อเป็นกิ่งย่อย" }), area,
      h("div", { className: "end" }, btn("ยกเลิก", closePop), btn("สร้างผัง", () => { const root = fromOutline(area.value, map.root); if (!root) return; closePop(); change(() => { map.root = root; sel = root.id }); fit() }, { className: "go" })));
  }
  const icons = () => pop("ไอคอนของกิ่ง", h("div", { className: "icons" }, ...ICONS.map(x => btn(x || "✕", () => { const at = node(sel); closePop(); if (at) change(() => { if (x) at.n.icon = x; else delete at.n.icon }) }, { ariaLabel: x ? "ไอคอน " + x : "ไม่ใช้ไอคอน" }))));
  const colours = () => pop("สีของกิ่ง", h("div", { className: "icons" }, ...THEMES[map.theme].hues.map((c, i) => { const b = btn("", () => { const at = node(sel); closePop(); if (at?.p) change(() => at.n.col = i) }, { className: "swatch", ariaLabel: "สีที่ " + (i + 1) }); b.style.background = c; return b })));
  const themes = () => pop("ธีมและรูปแบบ",
    h("div", { className: "icons" }, ...Object.entries(THEMES).map(([k, t]) => { const b = btn(t.name, () => { change(() => map.theme = k); closePop(); themes() }, { className: map.theme === k ? "on" : "" }); b.dataset.theme = k; return b })),
    kindOf(map) === "mind" ? h("div", { className: "icons" }, ...LAYOUTS.map(([k, name]) => { const b = btn(name, () => { change(() => map.layout = k); closePop(); fit(); themes() }, { className: map.layout === k ? "on" : "" }); b.dataset.layout = k; return b })) : null);
  /* ---------- เปิดสอนทีละกิ่ง ---------- */
  function show() {
    stage.querySelector(".edit")?.remove(); closePop();
    const first = map.root.kids, state = { at: 0, quiz: false, hidden: new Set() };
    state.only = () => { const s = new Set([map.root.id]); first.slice(0, state.at).forEach(k => each(k, n => s.add(n.id))); return s };
    const leaves = () => { const s = new Set(); each(map.root, (n, p, depth) => { if (depth && (depth > 1 || !n.kids.length)) s.add(n.id) }); return s };
    const label = h("button", { type: "button", disabled: true });
    const go = to => { state.at = Math.max(0, Math.min(first.length, to)); label.textContent = state.at + " / " + first.length; fit(state.at ? state.only() : new Set([map.root.id, ...first.map(k => k.id)])) };
    const quiz = btn("ซ่อนคำตอบ", () => { state.quiz = !state.quiz; state.hidden = state.quiz ? leaves() : new Set(); quiz.classList.toggle("on", state.quiz); paint() });
    quiz.dataset.act = "quiz";
    const bar = h("div", { className: "showbar" }, btn("‹ ก่อนหน้า", () => go(state.at - 1)), label, btn("ถัดไป ›", () => go(state.at + 1), { className: "go" }), btn("ทั้งหมด", () => go(first.length)), quiz,
      btn("ออก", () => { present = null; bar.remove(); d.classList.remove("show"); document.fullscreenElement && document.exitFullscreen().catch(() => 0); requestAnimationFrame(() => fit()) }));
    state.go = go; present = state; d.classList.add("show"); stage.append(bar); d.requestFullscreen?.().catch(() => 0);
    requestAnimationFrame(() => go(0));
  }
  /* ---------- แถบเครื่องมือ ---------- */
  const undo = btn("↶", () => { if (!past.length) return; next.push(snapshot()); map = JSON.parse(past.pop()); refresh() }, { ariaLabel: "เลิกทำ", title: "เลิกทำ" });
  const redo = btn("↷", () => { if (!next.length) return; past.push(snapshot()); map = JSON.parse(next.pop()); refresh() }, { ariaLabel: "ทำซ้ำ", title: "ทำซ้ำ" });
  const plus = btn("+", addChild, { className: "plus", ariaLabel: "เพิ่มกิ่งย่อย", title: "เพิ่มกิ่งย่อย" });
  stage.append(plus);
  const act = (key, text, run) => { const b = btn(text, run); b.dataset.act = key; return b };
  const kidB = act("child", "＋ กิ่งย่อย", addChild), peerB = act("peer", "＋ กิ่งข้างกัน", addPeer), textB = act("text", "✎ ข้อความ", () => typing()), iconB = act("icon", "☺ ไอคอน", icons), colB = act("color", "🎨 สี", colours), foldB = act("fold", "ยุบ", toggle), delB = act("del", "🗑 ลบ", remove);
  const title = h("b");
  function bars() {
    const at = node(sel);
    undo.disabled = !past.length; redo.disabled = !next.length;
    const name = KINDS.find(k => k[0] === kindOf(map))[1]; if (title.dataset.name !== name) title.textContent = title.dataset.name = name;
    peerB.disabled = colB.disabled = delB.disabled = !at?.p;
    foldB.disabled = !at?.p || !at.n.kids.length; foldB.textContent = at?.n.closed ? "ขยาย" : "ยุบ";
  }
  const dirty = () => snapshot() !== start;
  const quit = () => { ui.commit?.(); if (dirty() && !confirm(window.T ? window.T("ปิดโดยไม่บันทึกผังนี้?") : "ปิดโดยไม่บันทึกผังนี้?")) return; close() };
  const close = () => { removeEventListener("resize", resized); document.fullscreenElement && document.exitFullscreen().catch(() => 0); d.close(); d.remove(); ui = null };
  const save = async () => { ui.commit?.(); await fontsReady(); const out = render(map); const result = { map: { ...JSON.parse(snapshot()), nw: out.w }, ...out }; close(); done(result) };
  const head = h("header", { className: "bar" }, btn("✕", quit, { ariaLabel: "ปิด", title: "ปิด" }), title, undo, redo, act("save", data ? "บันทึกผัง" : "วางลงสมุด", save));
  head.lastChild.classList.add("go");
  const foot = h("footer", {},
    h("div", { className: "bar" }, kidB, peerB, textB, iconB, colB, foldB, delB),
    h("div", { className: "bar" }, act("kind", "◫ รูปแบบ", kinds), act("show", "▶ สอนทีละกิ่ง", show), act("start", "✨ โครงสำเร็จรูป", starters), act("outline", "≣ พิมพ์เป็นผัง", outline), act("style", "ธีมและรูปแบบ", themes), act("fit", "พอดีจอ", () => fit())));
  d.append(head, stage, foot);
  /* ---------- นิ้ว ปากกา เมาส์ ---------- */
  const fingers = new Map();
  let pinch = null, lastTap = { id: null, t: 0 };
  const local = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] };
  const hit = (x, y, skip) => { const [mx, my] = toMap(x, y), pad = 8 / view.z;
    return [...L.shown].reverse().find(b => (!skip || !skip.has(b.node.id)) && Math.abs(mx - b.x) <= b.w / 2 + pad && Math.abs(my - b.y) <= b.h / 2 + pad) };
  const badge = (x, y) => { const [mx, my] = toMap(x, y); return L.shown.find(b => { if (!b.node.closed || !b.node.kids.length) return false; const [bx, by] = badgeAt(b); return Math.hypot(mx - bx, my - by) < 16 + 8 / view.z }) };
  const zoomAt = (x, y, z) => { const [mx, my] = toMap(x, y); view.z = Math.max(.15, Math.min(3, z)); view.x = x - mx * view.z; view.y = y - my * view.z; paint() };
  cv.onpointerdown = e => {
    if (e.button > 0) return;
    e.preventDefault(); cv.setPointerCapture(e.pointerId); const [x, y] = local(e); fingers.set(e.pointerId, [x, y]);
    if (stage.querySelector(".edit")) ui.commit?.();
    closePop();
    if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, z: view.z, mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; drag = null; drop = null; return }
    const b = !present && hit(x, y);
    drag = { x, y, vx: view.x, vy: view.y, box: b, moved: false };
  };
  cv.onpointermove = e => {
    if (!fingers.has(e.pointerId)) return; const [x, y] = local(e); fingers.set(e.pointerId, [x, y]);
    if (pinch && fingers.size >= 2) { const [a, b] = [...fingers.values()], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      view.x += mid[0] - pinch.mid[0]; view.y += mid[1] - pinch.mid[1]; pinch.mid = mid; zoomAt(...mid, pinch.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d); return }
    if (!drag) return;
    if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) < 8) return;
    drag.moved = true;
    /* ลากกิ่งไปวางบนกิ่งอื่นเพื่อย้าย ลากที่ว่างเพื่อเลื่อนผัง */
    if (drag.box?.depth) {
      const mine = new Set(); each(drag.box.node, n => mine.add(n.id)); const over = hit(x, y, mine); drop = over && over.node !== drag.box.parent ? over.node.id : null; sel = drag.box.node.id; paint();
      const [mx, my] = toMap(x, y); g.globalAlpha = .75; g.fillStyle = drag.box.hue; round(g, mx - drag.box.w / 2, my - drag.box.h / 2, drag.box.w, drag.box.h, 18); g.fill(); g.globalAlpha = 1; g.fillStyle = "#fff"; g.font = drag.box.font; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(drag.box.lines[0], mx, my);
    } else { view.x = drag.vx + x - drag.x; view.y = drag.vy + y - drag.y; paint() }
  };
  const up = e => {
    if (!fingers.delete(e.pointerId)) return;
    if (pinch) { if (fingers.size < 2) pinch = null; drag = null; return }
    const was = drag; drag = null; if (!was) return;
    if (present) { if (!was.moved) { const b = hit(was.x, was.y); if (b && present.hidden.has(b.node.id)) { present.hidden.delete(b.node.id); paint() } else present.go(present.at + 1) } return }
    if (was.moved) { const to = drop; drop = null; if (to && was.box?.depth && e.type === "pointerup") move(was.box.node.id, to); else paint(); return }
    const fold = badge(was.x, was.y);
    if (fold) { sel = fold.node.id; return toggle() }
    if (!was.box) return void paint();
    const now = Date.now(), twice = lastTap.id === was.box.node.id && now - lastTap.t < 420;
    lastTap = { id: was.box.node.id, t: now }; sel = was.box.node.id; paint(); bars();
    if (twice) typing();
  };
  cv.onpointerup = cv.onpointercancel = up;
  cv.addEventListener("wheel", e => { e.preventDefault(); const [x, y] = local(e); if (e.ctrlKey || e.metaKey) zoomAt(x, y, view.z * Math.exp(-e.deltaY * .01)); else { view.x -= e.deltaX; view.y -= e.deltaY; paint() } }, { passive: false });
  d.addEventListener("keydown", e => {
    e.stopPropagation();
    if (e.target.closest("input,textarea")) return;
    const k = e.key;
    if (present) { if (k === "ArrowRight" || k === " " || k === "PageDown") { e.preventDefault(); present.go(present.at + 1) } else if (k === "ArrowLeft" || k === "PageUp") { e.preventDefault(); present.go(present.at - 1) } return }
    if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === "z") { e.preventDefault(); (e.shiftKey ? redo : undo).click() }
    else if (k === "Tab") { e.preventDefault(); addChild() }
    else if (k === "Enter" && !e.target.closest("button")) { e.preventDefault(); addPeer() }
    else if (k === "F2") { e.preventDefault(); typing() }
    else if (k === "Delete" || k === "Backspace") { e.preventDefault(); remove() }
  });
  d.addEventListener("cancel", e => { e.preventDefault(); if (present) return void d.querySelector(".showbar button:last-child").click(); if (stage.querySelector(".pop")) return closePop(); quit() });
  const resized = () => { if (ui) requestAnimationFrame(() => present ? present.go(present.at) : paint()) };
  addEventListener("resize", resized);
  document.body.append(d); d.showModal();
  ui = { d, commit: null, get map() { return map }, get layout() { return L }, get view() { return view }, get selected() { return sel }, toScreen };
  L = layout(map); bars(); fit();
  fontsReady().then(() => { if (ui) { L = layout(map); fit(); if (!data && !K) kinds() } });
}
window.XMind = { open, render, layout, toOutline, fromOutline, kinds: KINDS, kindOf, starters: STARTERS, themes: THEMES, get ui() { return ui } };
})();
