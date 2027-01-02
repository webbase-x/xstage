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
const LAYOUTS = [["both", "สองข้าง"], ["right", "ไปทางขวา"], ["down", "บนลงล่าง"]];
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
  const walk = (n, d) => { out.push("  ".repeat(d) + (n.icon ? n.icon + " " : "") + n.t.replace(/\s*\n\s*/g, " ")); n.kids.forEach(k => walk(k, d + 1)) };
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
    let icon = ""; const m = body.match(/^((?:\p{Extended_Pictographic}|\p{Regional_Indicator})[\uFE0F\u200D\p{Extended_Pictographic}\p{Regional_Indicator}]*)\s+(.*)$/u);
    if (m) { icon = m[1]; body = m[2] }
    const prev = known.get(body); known.delete(body);
    const n = N(body.slice(0, 200), []); if (icon) n.icon = icon;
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

/* ---------- จัดผังอัตโนมัติ ---------- */
function layout(map) {
  const T = THEMES[map.theme] || THEMES.fresh, boxes = new Map(), down = map.layout === "down";
  each(map.root, (n, parent, depth) => {
    const up = parent && boxes.get(parent.id);
    const hue = depth === 1 ? T.hues[(n.col ?? parent.kids.indexOf(n)) % T.hues.length] : depth ? (n.col != null ? T.hues[n.col % T.hues.length] : up.hue) : T.root[0];
    boxes.set(n.id, { node: n, parent, depth, hue, ...measure(n, depth), x: 0, y: 0, dir: 1 });
  });
  const kidsOf = n => n.closed ? [] : n.kids;
  const main = down ? "w" : "h", gap = d => down ? (d ? 16 : 30) : (d === 0 ? 30 : d === 1 ? 16 : 10), step = d => down ? 66 : (d === 0 ? 86 : 52);
  const span = new Map();
  const size = (n, d) => {
    const b = boxes.get(n.id), kids = kidsOf(n);
    const total = kids.reduce((a, k) => a + size(k, d + 1), 0) + gap(d) * Math.max(0, kids.length - 1);
    const v = Math.max(b[main], total); span.set(n.id, v); return v;
  };
  size(map.root, 0);
  const root = boxes.get(map.root.id);
  /* วางกิ่งย่อยชุดหนึ่งให้กึ่งกลางตรงกับแม่ */
  const place = (kids, parent, d, dir) => {
    const total = kids.reduce((a, k) => a + span.get(k.id), 0) + gap(d) * Math.max(0, kids.length - 1);
    let at = (down ? parent.x : parent.y) - total / 2;
    for (const k of kids) {
      const b = boxes.get(k.id), mid = at + span.get(k.id) / 2; b.dir = dir;
      if (down) { b.x = mid; b.y = parent.y + parent.h / 2 + step(d) + b.h / 2 }
      else { b.y = mid; b.x = parent.x + dir * (parent.w / 2 + step(d) + b.w / 2) }
      place(kidsOf(k), b, d + 1, dir); at += span.get(k.id) + gap(d);
    }
  };
  const first = kidsOf(map.root);
  if (map.layout === "both" && first.length > 1) {
    /* แบ่งซ้ายขวาให้สูงใกล้เคียงกันที่สุด โดยเรียงตามเข็มนาฬิกา */
    const total = first.reduce((a, k) => a + span.get(k.id), 0); let sum = 0, cut = 1, best = Infinity;
    first.forEach((k, i) => { sum += span.get(k.id); const diff = Math.abs(total - sum * 2); if (i < first.length - 1 && diff < best) { best = diff; cut = i + 1 } });
    place(first.slice(0, cut), root, 0, 1); place(first.slice(cut).reverse(), root, 0, -1);
  } else place(first, root, 0, 1);
  const shown = [];
  const visit = n => { shown.push(boxes.get(n.id)); kidsOf(n).forEach(visit) };
  visit(map.root);
  const edge = (f) => f(...shown.map(b => f === Math.min ? b.x - b.w / 2 : b.x + b.w / 2));
  const x0 = edge(Math.min), x1 = edge(Math.max), y0 = Math.min(...shown.map(b => b.y - b.h / 2)), y1 = Math.max(...shown.map(b => b.y + b.h / 2));
  return { T, boxes, shown, down, x0, y0, x1, y1 };
}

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
  for (const b of L.shown) {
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
  for (const b of L.shown) {
    if (!seen(b)) continue;
    const x = b.x - b.w / 2, y = b.y - b.h / 2, hidden = o.hide?.has(b.node.id);
    let ink = T.ink;
    c.save();
    if (b.depth === 0) {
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
      const [bx, by] = L.down ? [b.x, b.y + b.h / 2 + 13] : [b.x + b.dir * (b.w / 2 + 14), b.y];
      c.beginPath(); c.arc(bx, by, 12, 0, 7); c.fillStyle = b.hue; c.fill(); c.fillStyle = "#fff"; c.font = `700 13px ${FACE}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("+" + b.node.kids.length, bx, by + 1);
    }
    if (o.sel === b.node.id || o.drop === b.node.id) {
      round(c, x - 6, y - 6, b.w + 12, b.h + 12, b.depth < 2 ? (b.h + 12) / 2 : 17); c.strokeStyle = o.drop === b.node.id ? "#f59e0b" : "#2563eb"; c.lineWidth = o.drop === b.node.id ? 5 : 3; c.setLineDash(o.drop === b.node.id ? [] : [8, 6]); c.stroke(); c.setLineDash([]);
    }
  }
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
#xmap header b{font:700 1rem ${FACE};margin-right:auto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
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
function open(data, done) {
  if (ui) return;
  let map = data ? JSON.parse(JSON.stringify(data)) : { v: 1, layout: "both", theme: "fresh", root: STARTERS[0][3]() };
  if (!data) map.layout = innerWidth < 700 ? "right" : "both";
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
      const side = L.down ? 1 : b.dir, [px, py] = toScreen(b.x + side * b.w / 2, b.y);
      plus.style.left = Math.max(24, Math.min(W - 24, px + side * 26)) + "px"; plus.style.top = Math.max(24, Math.min(H - 24, py)) + "px";
    }
  }
  function fit(ids) {
    const W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return;
    const list = ids ? L.shown.filter(b => ids.has(b.node.id)) : L.shown;
    const x0 = Math.min(...list.map(b => b.x - b.w / 2)), x1 = Math.max(...list.map(b => b.x + b.w / 2)), y0 = Math.min(...list.map(b => b.y - b.h / 2)), y1 = Math.max(...list.map(b => b.y + b.h / 2));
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
    change(() => { made = N(at.depth ? "กิ่งย่อย" : "กิ่งใหม่"); delete at.n.closed; at.n.kids.push(made); sel = made.id }); if (made) typing(true) };
  const addPeer = () => { const at = node(sel); if (!at) return; if (!at.p) return addChild(); let made;
    change(() => { made = N(at.depth > 1 ? "กิ่งย่อย" : "กิ่งใหม่"); at.p.kids.splice(at.p.kids.indexOf(at.n) + 1, 0, made); sel = made.id }); if (made) typing(true) };
  const remove = () => { const at = node(sel); if (!at?.p) return; change(() => { const i = at.p.kids.indexOf(at.n); pin(); at.p.kids.splice(i, 1); sel = (at.p.kids[i] || at.p.kids[i - 1] || at.p).id }) };
  /* ตรึงสีกิ่งหลักก่อนเปลี่ยนลำดับ สีจะได้ไม่สลับ */
  const pin = () => map.root.kids.forEach((k, i) => { if (k.col == null) k.col = i % 8 });
  const toggle = () => { const at = node(sel); if (!at?.n.kids.length || !at.p) return; change(() => { if (at.n.closed) delete at.n.closed; else at.n.closed = true }) };
  const move = (id, to) => {
    const a = node(id), b = node(to); if (!a?.p || !b || a.p === b.n) return;
    let inside = false; each(a.n, n => { if (n === b.n) inside = true }); if (inside) return;
    change(() => { pin(); a.p.kids.splice(a.p.kids.indexOf(a.n), 1); delete a.n.col; delete b.n.closed; b.n.kids.push(a.n); if (b.n === map.root) a.n.col = (b.n.kids.length - 1) % 8; sel = a.n.id });
  };
  function typing(fresh) {
    stage.querySelector(".edit")?.remove(); closePop();
    const at = node(sel); if (!at) return;
    const input = h("input", { value: at.n.t, maxLength: 200, enterKeyHint: "done", autocomplete: "off" });
    input.setAttribute("aria-label", "ข้อความของกิ่ง"); input.setAttribute("data-noi18n", "");
    const end = () => { if (!box.isConnected) return; const t = input.value.trim(); box.remove(); if (t && t !== at.n.t) change(() => at.n.t = t) };
    const box = h("div", { className: "edit" }, input, btn("เสร็จ", end, { className: "go" }));
    input.onkeydown = e => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); end() } else if (e.key === "Escape") { e.preventDefault(); box.remove() } else if (e.key === "Tab") { e.preventDefault(); end(); addChild() } };
    input.onblur = () => setTimeout(() => { if (document.activeElement !== input && !box.contains(document.activeElement)) end() }, 150);
    stage.append(box); input.focus(); if (fresh || true) input.select();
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
    h("div", { className: "icons" }, ...LAYOUTS.map(([k, name]) => { const b = btn(name, () => { change(() => map.layout = k); closePop(); fit(); themes() }, { className: map.layout === k ? "on" : "" }); b.dataset.layout = k; return b })));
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
  function bars() {
    const at = node(sel);
    undo.disabled = !past.length; redo.disabled = !next.length;
    peerB.disabled = colB.disabled = delB.disabled = !at?.p;
    foldB.disabled = !at?.p || !at.n.kids.length; foldB.textContent = at?.n.closed ? "ขยาย" : "ยุบ";
  }
  const dirty = () => snapshot() !== start;
  const quit = () => { ui.commit?.(); if (dirty() && !confirm(window.T ? window.T("ปิดโดยไม่บันทึกผังนี้?") : "ปิดโดยไม่บันทึกผังนี้?")) return; close() };
  const close = () => { removeEventListener("resize", resized); document.fullscreenElement && document.exitFullscreen().catch(() => 0); d.close(); d.remove(); ui = null };
  const save = async () => { ui.commit?.(); await fontsReady(); const out = render(map); const result = { map: { ...JSON.parse(snapshot()), nw: out.w }, ...out }; close(); done(result) };
  const head = h("header", { className: "bar" }, btn("✕", quit, { ariaLabel: "ปิด", title: "ปิด" }), h("b", { textContent: "ผังความคิดอัจฉริยะ" }), undo, redo, act("save", data ? "บันทึกผัง" : "วางลงสมุด", save));
  head.lastChild.classList.add("go");
  const foot = h("footer", {},
    h("div", { className: "bar" }, kidB, peerB, textB, iconB, colB, foldB, delB),
    h("div", { className: "bar" }, act("show", "▶ สอนทีละกิ่ง", show), act("start", "✨ โครงสำเร็จรูป", starters), act("outline", "≣ พิมพ์เป็นผัง", outline), act("style", "ธีมและรูปแบบ", themes), act("fit", "พอดีจอ", () => fit())));
  d.append(head, stage, foot);
  /* ---------- นิ้ว ปากกา เมาส์ ---------- */
  const fingers = new Map();
  let pinch = null, lastTap = { id: null, t: 0 };
  const local = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] };
  const hit = (x, y, skip) => { const [mx, my] = toMap(x, y), pad = 8 / view.z;
    return [...L.shown].reverse().find(b => (!skip || !skip.has(b.node.id)) && Math.abs(mx - b.x) <= b.w / 2 + pad && Math.abs(my - b.y) <= b.h / 2 + pad) };
  const badge = (x, y) => { const [mx, my] = toMap(x, y); return L.shown.find(b => { if (!b.node.closed || !b.node.kids.length) return false; const [bx, by] = L.down ? [b.x, b.y + b.h / 2 + 13] : [b.x + b.dir * (b.w / 2 + 14), b.y]; return Math.hypot(mx - bx, my - by) < 16 + 8 / view.z }) };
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
  fontsReady().then(() => { if (ui) { L = layout(map); fit() } });
}
window.XMind = { open, render, layout, toOutline, fromOutline, starters: STARTERS, themes: THEMES, get ui() { return ui } };
})();
