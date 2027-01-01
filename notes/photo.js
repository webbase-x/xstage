/* โหมด "รูปภาพ": จัดการ · ดู · ปรับแสง · แก้ไข
   รูปต้นฉบับไม่ถูกแก้: เรตติ้ง คำค้น และค่าปรับแสง เก็บไว้กับรายการในคลัง (x.ph) การแก้ไขแบบเลเยอร์บันทึกเป็นไฟล์ใหม่ */
(() => {
"use strict";
const C = window.XPhotoCore;
let H, root, mode = "manage", cur = null, picked = new Set(), multi = false, shown = false;
const PKEY = "xstage-photo-v1";
const view = (() => { try { return { size: 150, sort: "date", dir: -1, group: "", ...JSON.parse(localStorage.getItem(PKEY) || "{}") } } catch (e) { return { size: 150, sort: "date", dir: -1, group: "" } } })();
const keepView = () => { try { localStorage.setItem(PKEY, JSON.stringify(view)) } catch (e) {} };
let filter = { folder: null, stars: 0, label: "", flag: "", word: "", q: "" };

const E = (t, p = {}, ...c) => { const e = document.createElement(t); for (const k in p) { if (k === "style") e.style.cssText = p[k]; else if (k.startsWith("data-") || k.startsWith("aria-")) e.setAttribute(k, p[k]); else e[k] = p[k] } e.append(...c.filter(x => x !== null && x !== false && x !== undefined)); return e };
const P = {
  back: "M15 5l-7 7 7 7", plus: "M12 5v14M5 12h14", camera: "M4 8h4l2-3h4l2 3h4v11H4zM12 17a3.5 3.5 0 100-7 3.5 3.5 0 000 7z", sort: "M4 6h11M4 12h8M4 18h5M18 5v14M15 16l3 3 3-3", group: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z", check: "M4 4h16v16H4zM8 12l3 3 5-6", batch: "M8 4h12v12M4 8h12v12H4z", play: "M8 5l11 7-11 7z", compare: "M3 5h8v14H3zM13 5h8v14h-8z", dup: "M8 8h12v12H8zM4 16V4h12", left: "M7 7H3V3M3 7c3-4 10-5 14-1s4 10 0 13", right: "M17 7h4V3M21 7c-3-4-10-5-14-1s-4 10 0 13", info: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v6M12 7.5v.5", full: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5", pen: "M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3", share: "M12 15V4M8 8l4-4 4 4M5 12v8h14v-8", trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13", zin: "M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4M8 11h6M11 8v6", zout: "M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4M8 11h6", fit: "M3 8V5h18v3M3 16v3h18v-3M7 12h10", undo: "M9 7L4 12l5 5M4 12h10a6 6 0 016 6", redo: "M15 7l5 5-5 5M20 12H10a6 6 0 00-6 6", panel: "M3 5h18v14H3zM9 5v14", props: "M3 5h18v14H3zM15 5v14", move: "M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3", brush: "M14 4l6 6-8 8-6-6zM6 12c-3 2 0 6-3 8 3 1 8 0 9-2", eraser: "M4 16l9-10 7 6-7 8H8zM9 11l7 7M8 20h12", clone: "M9 10h6l1 5H8zM12 10a3 3 0 100-6 3 3 0 000 6zM5 20h14v-3H5z", heal: "M7 4l13 13-3 3L4 7zM11 9l4 4M17 4l3 3-3 3-3-3zM7 14l3 3-3 3-3-3z", eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z", blur: "M12 3c4 5 7 8 7 12a7 7 0 01-14 0c0-4 3-7 7-12z", text: "M5 6V4h14v2M12 4v16M9 20h6", rect: "M4 6h16v12H4z", oval: "M12 19c5 0 9-3 9-7s-4-7-9-7-9 3-9 7 4 7 9 7z", line: "M4 20L20 4", arrow: "M4 20L20 4M10 4h10v10", select: "M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4", crop: "M7 2v15h15M2 7h15v15", layers: "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5", image: "M3 5h18v14H3zM3 17l5-5 4 4 3-3 6 6M15.5 9h.01", filter: "M4 5h16l-6 7v6l-4 2v-8z", frame: "M3 3h18v18H3zM7 7h10v10H7z", size: "M4 4h16v16H4zM9 15l6-6M10 9h5v5", save: "M5 3h12l4 4v14H5zM8 3v6h8V3M8 21v-7h10v7", auto: "M5 19L19 5M15 4l1 3 3 1-3 1-1 3-1-3-3-1 3-1zM6 7l.7 1.8L8.5 9.5l-1.8.7L6 12l-.7-1.8L3.5 9.5l1.8-.7z", reset: "M5 12a7 7 0 102-5M5 3v5h5", copy: "M8 8h12v13H8zM4 16V3h12", paste: "M9 4h6v3H9zM9 5H5v16h14V5h-4", flag: "M5 21V4h12l-2 4 2 4H5", x: "M6 6l12 12M18 6L6 18", eyeoff: "M3 3l18 18M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z", up: "M12 19V5M6 11l6-6 6 6", down: "M12 5v14M6 13l6 6 6-6", merge: "M7 4v5l5 5v6M17 4v5l-5 5",
};
const icon = n => { const s = E("span", { className: "pi" }); s.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`; return s };
const btn = (ic, label, run, o = {}) => { const b = E("button", { type: "button", className: o.cls || "", title: label, "aria-label": label }, ic ? icon(ic) : null, o.text ? E("span", { textContent: o.text }) : null); if (o.id) b.dataset.k = o.id; b.onclick = () => run(b); return b };
const menu = (key, items, anchor) => H.menu("ph" + key, items, anchor);
/* แถบเครื่องมือแบบเดียวกับหน้าเอกสาร: ปุ่มมีไอคอนกับชื่อ แบ่งกลุ่มและมีชื่อกลุ่ม */
const tb = (ic, text, label, run, o = {}) => btn(ic, label, run, { ...o, text, cls: "xrbtn" + (o.cls ? " " + o.cls : "") });
const grp = (name, ...items) => window.xsGroup(name, ...items);
const rib = (...groups) => { const e = E("div", { className: "pbar xrpane" }, ...groups); e.setAttribute("role", "toolbar"); return e };
const narrow = g => { g.classList.add("xr-narrow"); return g };

/* ---------- ข้อมูลรูป ---------- */
const LABELS = { red: ["แดง", "#e5484d"], yellow: ["เหลือง", "#f5c518"], green: ["เขียว", "#30a46c"], blue: ["น้ำเงิน", "#3b82f6"], purple: ["ม่วง", "#8e4ec6"] };
const meta = x => x.ph || {};
function setMeta(items, patch) {
  for (const x of items) { const m = { ...meta(x), ...(typeof patch === "function" ? patch(x) : patch) }; for (const k in m) if (!m[k] || Array.isArray(m[k]) && !m[k].length || typeof m[k] === "object" && !Object.keys(m[k]).length) delete m[k]; if (Object.keys(m).length) x.ph = m; else delete x.ph; x.t = Date.now() }
  H.keep();
}
const all = () => H.list();
const find = fid => all().find(x => x.fid === fid) || null;
const stem = n => n.replace(/\.[a-z0-9]{2,5}$/i, "");
const fmtDate = t => t ? new Intl.DateTimeFormat("th-TH-u-ca-buddhist", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(t) : "—";
const bytes = n => n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";
const sizeOf = x => +(x.fid.split("|")[1]) || 0, modOf = x => +(x.fid.split("|")[2]) || x.c || x.t;

function listed() {
  const q = filter.q.toLowerCase();
  const list = all().filter(x => { const m = meta(x); return (filter.folder === null || (x.g || "") === filter.folder) && (m.r || 0) >= filter.stars && (!filter.label || m.l === filter.label) && (filter.flag === "star" ? H.starred(x) : filter.flag === "dev" ? !!m.dev : filter.flag ? m.f === filter.flag : true) && (!filter.word || (m.k || []).includes(filter.word)) && (!q || (x.name + " " + (m.k || []).join(" ") + " " + (m.cap || "")).toLowerCase().includes(q)) });
  const by = { date: (a, b) => modOf(a) - modOf(b), added: (a, b) => (a.c || 0) - (b.c || 0), name: (a, b) => a.name.localeCompare(b.name, "th", { numeric: true }), size: (a, b) => sizeOf(a) - sizeOf(b), rating: (a, b) => (meta(a).r || 0) - (meta(b).r || 0) }[view.sort];
  return list.sort((a, b) => by(a, b) * view.dir);
}

/* ---------- โหลดรูป ---------- */
const cache = new Map();
async function loadImage(fid) {
  if (cache.has(fid)) { const v = cache.get(fid); cache.delete(fid); cache.set(fid, v); return v }
  const f = await H.file(fid); if (!f) throw new Error("ไม่มีไฟล์ต้นฉบับในเครื่องนี้ ให้ซิงก์คลาวด์หรือนำเข้าใหม่");
  const url = URL.createObjectURL(f), img = new Image(); img.src = url;
  try { await img.decode() } catch (e) { URL.revokeObjectURL(url); throw new Error("เปิดรูปนี้ไม่ได้ (เบราว์เซอร์ไม่รองรับชนิดไฟล์)") }
  const rec = { img, url, file: f };
  cache.set(fid, rec);
  if (cache.size > 6) { const [k, v] = cache.entries().next().value; URL.revokeObjectURL(v.url); cache.delete(k) }
  return rec;
}
const thumbs = new Map();
async function thumb(x, node) {
  const dev = meta(x).dev, key = x.fid + JSON.stringify(dev || "");
  if (thumbs.has(key)) return void (node.src = thumbs.get(key));
  if (!dev && x.th) return void (node.src = x.th);
  try {
    const { img } = await loadImage(x.fid), url = C.render(img, dev || {}, 360).toDataURL("image/jpeg", .8);
    thumbs.set(key, url); node.src = url;
  } catch (e) { node.alt = "ไม่มีไฟล์ในเครื่อง" }
}
let lazy;
const lazyThumb = (x, node) => { node.dataset.fid = x.fid; if (x.th && !meta(x).dev) node.src = x.th; else lazy.observe(node) };

const fail = what => e => { console.warn(e); H.alert(what + "ไม่สำเร็จ: " + (e && e.message || e)) };
const toBlob = (cv, type, q) => new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(new Error("สร้างไฟล์ภาพไม่ได้")), type, q));
const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const typeFor = x => /\.png$/i.test(x.name) ? "image/png" : /\.webp$/i.test(x.name) ? "image/webp" : "image/jpeg";
function withMark(cv, text) {
  if (!text) return cv;
  const g = cv.getContext("2d"), size = Math.max(14, Math.round(cv.width / 32));
  g.save(); g.font = `700 ${size}px Sarabun, sans-serif`; g.textAlign = "right"; g.textBaseline = "bottom"; g.lineWidth = size / 7; g.strokeStyle = "#0008"; g.fillStyle = "#fffd";
  g.strokeText(text, cv.width - size * .6, cv.height - size * .5); g.fillText(text, cv.width - size * .6, cv.height - size * .5); g.restore();
  return cv;
}
async function produce(x, { type = typeFor(x), max = 4096, q = .92, mark = "", params } = {}) {
  const { img, file } = await loadImage(x.fid), dev = params || meta(x).dev || {};
  if (C.isDefault(dev) && !mark && max >= Math.max(img.naturalWidth, img.naturalHeight) && file.type === type) return file;
  let cv = C.render(img, dev, max);
  if (type === "image/jpeg") { const o = C.canvas(cv.width, cv.height), g = o.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, o.width, o.height); g.drawImage(cv, 0, 0); cv = o }
  return toBlob(withMark(cv, mark), type, q);
}
const uniqueName = (base, ext) => { const has = n => all().some(x => x.name === n); let n = `${base}.${ext}`, k = 2; while (has(n)) n = `${base} (${k++}).${ext}`; return n };
async function addCopy(blob, name, folder) {
  const fid = await H.add(new File([blob], name, { type: blob.type, lastModified: Date.now() }), folder);
  if (!fid) throw new Error("บันทึกลงคลังไม่ได้ (พื้นที่เครื่องอาจไม่พอ)");
  return fid;
}

/* ---------- ส่งออกและคำสั่งหลายรูป ---------- */
function exportDialog(items) {
  const one = items.length === 1;
  H.dialog(one ? "ส่งออกรูป" : `แปลง/ย่อ ${items.length} รูป`, [["type", "ชนิดไฟล์", "image/jpeg", [["image/jpeg", "JPEG (.jpg)"], ["image/png", "PNG (.png)"], ["image/webp", "WebP (.webp)"]]], ["max", "ด้านยาวสุด", "4096", [["4096", "ขนาดเดิม"], ["2048", "2048 px"], ["1600", "1600 px"], ["1200", "1200 px"], ["800", "800 px"]]], ["q", "คุณภาพ", "0.92", [["0.97", "สูงสุด"], ["0.92", "สูง"], ["0.8", "กลาง"], ["0.6", "ไฟล์เล็ก"]]], ["mark", "ลายน้ำ", ""], ["to", "ปลายทาง", one ? "send" : "zip", one ? [["send", "แชร์ / บันทึกลงเครื่อง"], ["lib", "สำเนาใหม่ในคลัง"]] : [["zip", "ไฟล์ .zip ลงเครื่อง"], ["lib", "สำเนาใหม่ในคลัง"]]]],
    [["ยกเลิก", null], ["ส่งออก", v => (async () => {
      const zip = v.to === "zip" ? new (await H.zip())() : null, names = new Set();
      let n = 0;
      for (const x of items) {
        H.toast(`กำลังส่งออก ${++n}/${items.length}`);
        const blob = await produce(x, { type: v.type, max: +v.max, q: +v.q, mark: v.mark }), type = blob.type || v.type;
        let name = `${stem(x.name)}.${EXT[type] || "jpg"}`;
        if (zip) { for (let k = 2; names.has(name); k++) name = `${stem(x.name)} (${k}).${EXT[type]}`; names.add(name); zip.file(name, blob) }
        else if (v.to === "lib") await addCopy(blob, uniqueName(stem(x.name) + " (ส่งออก)", EXT[type]), x.g);
        else await H.send(name, blob);
      }
      if (zip) H.download("รูปภาพ.zip", await zip.generateAsync({ type: "blob" }));
      if (v.to !== "send") H.toast("ส่งออกแล้ว " + n + " รูป");
      draw();
    })().catch(fail("ส่งออก")), true]]);
}
function renameDialog(items) {
  if (items.length === 1) { const x = items[0], ext = (x.name.match(/\.[a-z0-9]{2,5}$/i) || [""])[0]; return H.dialog("เปลี่ยนชื่อ", [["n", "ชื่อ", stem(x.name)]], [["ยกเลิก", null], ["ตกลง", v => { if (v.n) { x.name = v.n.slice(0, 90) + ext; x.t = Date.now(); H.keep(); draw() } }, true]]) }
  H.dialog(`เปลี่ยนชื่อ ${items.length} รูป`, [[null, "ใช้ {n} = ลำดับเลข · {name} = ชื่อเดิม · {date} = วันที่ถ่าย"], ["p", "รูปแบบ", "รูป {n}"], ["from", "เริ่มเลขที่", "1"]], [["ยกเลิก", null], ["ตกลง", v => {
    const start = parseInt(v.from, 10) || 0, width = String(start + items.length - 1).length;
    items.forEach((x, i) => { const ext = (x.name.match(/\.[a-z0-9]{2,5}$/i) || [""])[0], d = new Date(modOf(x)); let n = (v.p || "{n}").replace(/\{n\}/g, String(start + i).padStart(width, "0")).replace(/\{name\}/g, stem(x.name)).replace(/\{date\}/g, `${d.getFullYear() + 543}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`); if (!/\{n\}/.test(v.p)) n += " " + (start + i); x.name = n.slice(0, 90) + ext; x.t = Date.now() });
    H.keep(); draw();
  }, true]]);
}
const turnItems = (items, by) => { setMeta(items, x => { const d = { ...(meta(x).dev || {}) }; d.rot = (((d.rot || 0) + by) % 360 + 360) % 360; delete d.crop; return { dev: C.compact({ ...C.DEF, ...d }) } }); draw() };
const presets = () => ({ ...C.PRESETS, ...(view.mine || {}) });
function presetMenu(items, anchor) { menu("preset", Object.entries(presets()).map(([n, p]) => ({ t: n, go: () => { setMeta(items, x => ({ dev: C.compact({ ...C.DEF, ...geo(meta(x).dev), ...p }) })); draw(); H.toast(`ใช้ "${n}" กับ ${items.length} รูปแล้ว`) } })), anchor) }
const geo = d => d ? Object.fromEntries(["rot", "flipH", "flipV", "angle", "crop"].filter(k => d[k] !== undefined).map(k => [k, d[k]])) : {};
async function contactSheet(items) {
  const cols = Math.ceil(Math.sqrt(items.length)), cell = 360, lab = 34, rows = Math.ceil(items.length / cols), cv = C.canvas(cols * cell + 20, rows * (cell + lab) + 20), g = cv.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); g.font = "18px Sarabun, sans-serif"; g.textAlign = "center"; g.fillStyle = "#222";
  for (let i = 0; i < items.length; i++) {
    H.toast(`กำลังทำแผ่นรวมภาพ ${i + 1}/${items.length}`);
    const x = items[i], { img } = await loadImage(x.fid), t = C.render(img, meta(x).dev || {}, cell - 16), cx = 10 + (i % cols) * cell, cy = 10 + Math.floor(i / cols) * (cell + lab);
    g.drawImage(t, cx + (cell - t.width) / 2, cy + (cell - t.height) / 2);
    g.fillText(stem(x.name).slice(0, 34), cx + cell / 2, cy + cell + 14);
  }
  await addCopy(await toBlob(cv, "image/jpeg", .9), uniqueName("แผ่นรวมภาพ", "jpg"), items[0].g);
  H.toast("เพิ่มแผ่นรวมภาพในคลังแล้ว"); draw();
}
async function findDups() {
  const items = listed(), marks = [];
  for (let i = 0; i < items.length; i++) { H.toast(`กำลังเทียบรูป ${i + 1}/${items.length}`); try { marks.push({ x: items[i], h: C.dhash((await loadImage(items[i].fid)).img) }) } catch (e) {} }
  const groups = [], used = new Set();
  for (const a of marks) { if (used.has(a)) continue; const g = marks.filter(b => !used.has(b) && C.alike(a.h, b.h)); if (g.length > 1) { g.forEach(b => used.add(b)); groups.push(g.map(b => b.x)) } }
  if (!groups.length) return H.alert("ไม่พบรูปซ้ำหรือคล้ายกันมาก");
  multi = true; picked = new Set(groups.flatMap(g => g.slice().sort((a, b) => sizeOf(b) - sizeOf(a)).slice(1).map(x => x.fid)));
  view.group = ""; draw(groups);
  H.toast(`พบ ${groups.length} กลุ่ม เลือกตัวที่เกินไว้ให้แล้ว ตรวจก่อนลบ`);
}
function removeItems(items) {
  if (!items.length) return;
  H.confirm(`ย้าย ${items.length} รูปไปถังขยะ? กู้คืนได้ภายหลัง`, () => (async () => {
    const list = listed(), at = list.findIndex(x => x.fid === cur);
    await H.remove(items.map(x => x.fid)); picked.clear();
    if (!find(cur)) { const left = listed(); cur = left[Math.min(Math.max(at, 0), left.length - 1)]?.fid || null }
    if (!cur && mode !== "manage") mode = "manage";
    draw();
  })().catch(fail("ลบ")));
}
const chosenItems = () => { const l = all().filter(x => picked.has(x.fid)); return l.length ? l : find(cur) ? [find(cur)] : [] };
function need(run) { const items = chosenItems(); if (!items.length) return H.alert("แตะเลือกรูปก่อน"); run(items) }
function batchMenu(anchor) {
  menu("batch", [
    { t: "แปลง / ย่อ / ใส่ลายน้ำ / ส่งออก…", go: () => need(exportDialog) },
    { t: "เปลี่ยนชื่อ…", go: () => need(renameDialog) },
    { t: "หมุนซ้าย 90°", go: () => need(l => turnItems(l, -90)) }, { t: "หมุนขวา 90°", go: () => need(l => turnItems(l, 90)) },
    { t: "ใช้พรีเซ็ตปรับแสง…", go: () => need(l => presetMenu(l, anchor)) },
    { t: "ล้างค่าปรับแสง", go: () => need(l => { setMeta(l, { dev: null }); draw() }) },
    { t: "ทำแผ่นรวมภาพ (contact sheet)", go: () => need(l => contactSheet(l).catch(fail("ทำแผ่นรวมภาพ"))) },
    { t: "ย้ายไปโฟลเดอร์…", go: () => need(l => H.move(l.map(x => x.fid), draw)) },
    { t: "เพิ่มคำค้น…", go: () => need(l => H.dialog("เพิ่มคำค้น", [["k", "คำค้น (คั่นด้วย ,)", ""]], [["ยกเลิก", null], ["ตกลง", v => { setMeta(l, x => ({ k: [...new Set([...(meta(x).k || []), ...words(v.k)])] })); draw() }, true]])) },
    { t: "รายการโปรด ★", go: () => need(l => { H.star(l, true); draw() }) },
    { t: "ลบ…", go: () => need(removeItems) },
  ], anchor);
}
const words = s => String(s).split(",").map(w => w.trim().slice(0, 30)).filter(Boolean).slice(0, 20);

/* ---------- โครงหน้าจอ ---------- */
const MODES = [["manage", "จัดการ"], ["view", "ดู"], ["develop", "ปรับแสง"], ["edit", "แก้ไข"]];
let body, tabs, title, stageCleanup = [];
function mount(hooks) {
  H = hooks;
  root = E("section", { id: "xphoto", hidden: true, "aria-label": "รูปภาพ" });
  tabs = E("div", { className: "ptabs xrtabs", role: "tablist" }, ...MODES.map(([k, t]) => { const b = E("button", { type: "button", className: "xrtab", role: "tab", textContent: t }); b.dataset.mode = k; b.onclick = () => go(k); return b }));
  title = E("b", { className: "ptitle" });
  body = E("div", { className: "pbody" });
  root.append(E("header", { className: "phead" }, btn("back", "กลับหน้าเอกสาร", () => leave(close), { cls: "pback", text: "กลับ" }), title, tabs), body, E("div", { className: "ptoast", hidden: true }));
  document.body.append(root);
  lazy = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; lazy.unobserve(e.target); const x = find(e.target.dataset.fid); if (x) thumb(x, e.target) }), { rootMargin: "300px" });
  addEventListener("keydown", key, true);
  addEventListener("resize", () => { if (shown && mode !== "manage") fit?.() });
}
function open(fid = null, m = fid ? "view" : "manage") {
  root.hidden = false; shown = true; document.body.classList.add("inphoto");
  if (fid) { cur = fid; if (!listed().some(x => x.fid === fid)) filter = { folder: null, stars: 0, label: "", flag: "", word: "", q: "" } }
  mode = m; draw();
}
function close() { cleanup(); stopShow(); shown = false; root.hidden = true; document.body.classList.remove("inphoto"); picked.clear(); multi = false; H.closed() }
const cleanup = () => { stageCleanup.splice(0).forEach(f => f()); fit = null };
/* ออกจากโหมดแก้ไขที่ยังไม่บันทึก ต้องถามก่อน */
function leave(run) {
  if (mode === "edit" && doc && doc.dirty) return H.dialog("ยังไม่ได้บันทึกการแก้ไข", [[null, "บันทึกเป็นรูปใหม่ก่อนออกหรือไม่ (ต้นฉบับไม่ถูกแก้)"]], [["ยกเลิก", null], ["ไม่บันทึก", () => { doc = null; run() }], ["บันทึก", () => saveDoc().then(() => { doc = null; run() }).catch(fail("บันทึก")), true]]);
  if (mode === "edit") doc = null;
  run();
}
function go(m, fid = cur) {
  if (m === mode && fid === cur) return;
  leave(() => {
    if (m !== "manage" && !find(fid)) fid = listed()[0]?.fid;
    if (m !== "manage" && !fid) return H.alert("ยังไม่มีรูป กดนำเข้าก่อน");
    mode = m; cur = fid; draw();
  });
}
function draw(groups) {
  if (!shown) return;
  cleanup();
  root.dataset.mode = mode;
  [...tabs.children].forEach(b => b.setAttribute("aria-selected", String(b.dataset.mode === mode)));
  const x = find(cur);
  title.textContent = mode === "manage" ? "รูปภาพ" : x ? x.name : "";
  body.replaceChildren();
  ({ manage, view: viewMode, develop, edit })[mode](groups);
}
function toast(t) { const n = root.querySelector(".ptoast"); n.textContent = t; n.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => n.hidden = true, 1600) }
function step(by) {
  const l = listed(), i = l.findIndex(x => x.fid === cur); if (!l.length) return;
  go(mode, l[(i + by + l.length) % l.length].fid);
}
function key(e) {
  if (!shown || document.querySelector("dialog[open]")) return;
  e.stopImmediatePropagation();
  if (e.target.closest?.("input,textarea,select")) return;
  const k = e.key, mod = e.ctrlKey || e.metaKey, x = find(cur);
  const done = () => e.preventDefault();
  if (show) { done(); if (k === "Escape") stopShow(); else if (k === "ArrowRight") show.next(1); else if (k === "ArrowLeft") show.next(-1); else if (k === " ") show.toggle(); return }
  if (k === "Escape") { done(); if (!document.querySelector("#wdrop:not([hidden])")) mode === "manage" ? close() : go("manage"); else H.closeMenu(); return }
  if (mode === "edit") { if (mod && k.toLowerCase() === "z") done(), e.shiftKey ? editRedo() : editUndo(); else if (mod && k.toLowerCase() === "y") done(), editRedo(); else if (mod && k.toLowerCase() === "s") done(), saveDoc().catch(fail("บันทึก")); return }
  if (mode === "develop" && mod && k.toLowerCase() === "z") return done(), devStep(e.shiftKey ? 1 : -1);
  if (mod && k.toLowerCase() === "a" && mode === "manage") return done(), multi = true, picked = new Set(listed().map(y => y.fid)), draw();
  if (mod) return;
  if (/^[0-5]$/.test(k) && x) return done(), setMeta(mode === "manage" ? chosenItems() : [x], { r: +k }), draw();
  if (k === "ArrowRight" || k === "ArrowLeft") return done(), mode === "manage" ? move(k === "ArrowRight" ? 1 : -1) : step(k === "ArrowRight" ? 1 : -1);
  if (k === "Enter" && mode === "manage" && x) return done(), go("view");
  if (k === "Delete" || k === "Backspace") return done(), removeItems(mode === "manage" ? chosenItems() : x ? [x] : []);
}
function move(by) { const l = listed(), i = l.findIndex(x => x.fid === cur), x = l[Math.min(l.length - 1, Math.max(0, i + by))]; if (x) select(x) }

/* ---------- โหมดจัดการ ---------- */
let gridBox, propBox;
function manage(groups) {
  const left = E("aside", { className: "pleft" }), main = E("div", { className: "pmain" }), right = E("aside", { className: "pright" });
  const toggle = cls => { root.classList.toggle(cls) };
  const search = E("input", { type: "search", placeholder: "ค้นหาชื่อ คำค้น คำบรรยาย", value: filter.q, "aria-label": "ค้นหารูป" });
  search.oninput = () => { filter.q = search.value; drawGrid() };
  const size = E("input", { type: "range", min: 90, max: 280, value: view.size, "aria-label": "ขนาดรูปย่อ" });
  size.oninput = () => { view.size = +size.value; gridBox.style.setProperty("--ts", view.size + "px"); keepView() };
  const bar = rib(
    narrow(grp("แผง", tb("panel", "ตัวกรอง", "แผงโฟลเดอร์และตัวกรอง", () => toggle("showleft")), tb("props", "ข้อมูล", "แผงคุณสมบัติ", () => toggle("showright")))),
    grp("นำเข้า", tb("plus", "นำเข้า", "นำเข้ารูป", () => H.pick(false, imported), { cls: "primary" }), tb("camera", "ถ่ายรูป", "ถ่ายรูป", () => H.pick(true, imported))),
    grp("จัดเรียง", tb("sort", "เรียง", "เรียงลำดับ", sortMenu), tb("group", "กลุ่ม", "จัดกลุ่ม", groupMenu)),
    grp("เลือก", tb("check", "เลือก", "เลือกหลายรูป", () => { multi = !multi; if (!multi) picked.clear(); draw() }, { cls: multi ? "on" : "" }), tb("batch", "คำสั่ง", "คำสั่งกับรูปที่เลือก", batchMenu)),
    grp("แสดง", tb("play", "สไลด์", "สไลด์โชว์", () => startShow()), tb("compare", "เทียบ", "เทียบรูป", () => need(compare)), tb("dup", "รูปซ้ำ", "หารูปซ้ำ", () => findDups().catch(fail("หารูปซ้ำ")))),
    grp("ค้นหา", E("div", { className: "pfind" }, search, E("label", { className: "psize" }, icon("image"), size))));
  gridBox = E("div", { className: "pgrid" }); gridBox.style.setProperty("--ts", view.size + "px");
  propBox = right;
  main.append(bar, gridBox, E("div", { className: "pstatus" }));
  const item = (label, on, run, count, dot) => { const b = E("button", { type: "button", className: on ? "on" : "" }, dot ? E("i", { style: "background:" + dot }) : null, E("span", { textContent: label }), count !== undefined ? E("small", { textContent: count }) : null); b.onclick = () => { run(); root.classList.remove("showleft"); draw() }; return b };
  const list = all(), folders = H.folders(), allWords = [...new Set(list.flatMap(x => meta(x).k || []))].sort((a, b) => a.localeCompare(b, "th"));
  left.append(E("h3", { textContent: "โฟลเดอร์" }), item("รูปทั้งหมด", filter.folder === null, () => filter.folder = null, list.length), item("ไม่อยู่ในโฟลเดอร์", filter.folder === "", () => filter.folder = "", list.filter(x => !x.g).length),
    ...folders.map(f => item("📁 " + f, filter.folder === f, () => filter.folder = f, list.filter(x => x.g === f).length)),
    E("h3", { textContent: "คัดกรอง" }), item("ทุกสถานะ", !filter.flag, () => filter.flag = ""), item("★ รายการโปรด", filter.flag === "star", () => filter.flag = "star"), item("⚑ คัดไว้", filter.flag === "pick", () => filter.flag = "pick"), item("✕ คัดออก", filter.flag === "reject", () => filter.flag = "reject"), item("ปรับแสงแล้ว", filter.flag === "dev", () => filter.flag = "dev"),
    E("h3", { textContent: "เรตติ้ง" }), ...[0, 1, 2, 3, 4, 5].map(n => item(n ? "★".repeat(n) + (n < 5 ? " ขึ้นไป" : "") : "ทั้งหมด", filter.stars === n, () => filter.stars = n)),
    E("h3", { textContent: "ป้ายสี" }), item("ทุกสี", !filter.label, () => filter.label = ""), ...Object.entries(LABELS).map(([k, [t, c]]) => item(t, filter.label === k, () => filter.label = k, undefined, c)),
    ...(allWords.length ? [E("h3", { textContent: "คำค้น" }), item("ทั้งหมด", !filter.word, () => filter.word = ""), ...allWords.map(w => item(w, filter.word === w, () => filter.word = w))] : []));
  body.append(left, main, right);
  drawGrid(groups);
}
const imported = ids => { if (ids.length) { cur = ids[ids.length - 1]; if (mode === "manage") filter.q = "" ; draw() } };
function sortMenu(anchor) {
  const set = (k, v) => () => { view[k] = v; keepView(); draw() };
  menu("sort", [...[["date", "วันที่ของไฟล์"], ["added", "วันที่นำเข้า"], ["name", "ชื่อ"], ["size", "ขนาดไฟล์"], ["rating", "เรตติ้ง"]].map(([v, t]) => ({ t, on: view.sort === v, go: set("sort", v) })), "-", { t: "น้อย → มาก / เก่า → ใหม่", on: view.dir === 1, go: set("dir", 1) }, { t: "มาก → น้อย / ใหม่ → เก่า", on: view.dir === -1, go: set("dir", -1) }], anchor);
}
function groupMenu(anchor) { menu("group", [["", "ไม่จัดกลุ่ม"], ["day", "ตามวัน (ไทม์ไลน์)"], ["month", "ตามเดือน"], ["rating", "ตามเรตติ้ง"], ["label", "ตามป้ายสี"], ["folder", "ตามโฟลเดอร์"]].map(([v, t]) => ({ t, on: view.group === v, go: () => { view.group = v; keepView(); draw() } })), anchor) }
function groupName(x) {
  const d = modOf(x);
  return view.group === "day" ? new Intl.DateTimeFormat("th-TH-u-ca-buddhist", { dateStyle: "full" }).format(d) : view.group === "month" ? new Intl.DateTimeFormat("th-TH-u-ca-buddhist", { month: "long", year: "numeric" }).format(d) : view.group === "rating" ? (meta(x).r ? "★".repeat(meta(x).r) : "ยังไม่ให้ดาว") : view.group === "label" ? (LABELS[meta(x).l]?.[0] || "ไม่มีป้ายสี") : x.g || "ไม่อยู่ในโฟลเดอร์";
}
function card(x) {
  const m = meta(x), img = E("img", { alt: x.name, draggable: false });
  const c = E("button", { type: "button", className: "pcard" + (picked.has(x.fid) ? " picked" : "") + (x.fid === cur ? " cur" : "") + (m.f === "reject" ? " rejected" : ""), title: x.name },
    E("span", { className: "pth" }, img, m.dev ? E("em", { className: "pbadge", textContent: "ปรับแล้ว" }) : null, m.f ? E("em", { className: "pflag", textContent: m.f === "pick" ? "⚑" : "✕" }) : null, m.l ? E("i", { className: "pdot", style: "background:" + LABELS[m.l]?.[1] }) : null, picked.has(x.fid) ? E("em", { className: "ptick", textContent: "✓" }) : null),
    E("span", { className: "pname", textContent: x.name }), E("span", { className: "pstars", textContent: "★".repeat(m.r || 0) + (H.starred(x) ? " ♥" : "") }));
  c.dataset.fid = x.fid;
  lazyThumb(x, img);
  c.onclick = e => {
    if (multi || e.ctrlKey || e.metaKey) { multi = true; picked.has(x.fid) ? picked.delete(x.fid) : picked.add(x.fid); cur = x.fid; return draw() }
    if (e.shiftKey && cur) { const l = listed().map(y => y.fid), [a, b] = [l.indexOf(cur), l.indexOf(x.fid)].sort((p, q) => p - q); multi = true; picked = new Set(l.slice(Math.max(0, a), b + 1)); return draw() }
    if (cur === x.fid) return go("view", x.fid);
    select(x);
  };
  c.ondblclick = () => { if (!multi) go("view", x.fid) };
  return c;
}
function select(x) {
  cur = x.fid;
  gridBox.querySelectorAll(".pcard").forEach(n => n.classList.toggle("cur", n.dataset.fid === cur));
  gridBox.querySelector(".pcard.cur")?.scrollIntoView({ block: "nearest" });
  drawProps(); status();
}
function drawGrid(groups) {
  const list = listed();
  if (!list.some(x => x.fid === cur)) cur = list[0]?.fid || null;
  const nodes = [];
  if (groups) groups.forEach((g, i) => { nodes.push(E("h4", { textContent: `กลุ่มคล้ายกันที่ ${i + 1}` }), ...g.map(card)) });
  else {
    let last = null;
    const sorted = view.group ? [...list].sort((a, b) => view.group === "day" || view.group === "month" ? (modOf(a) - modOf(b)) * view.dir : view.group === "rating" ? (meta(b).r || 0) - (meta(a).r || 0) : groupName(a).localeCompare(groupName(b), "th")) : list;
    for (const x of sorted) { if (view.group) { const n = groupName(x); if (n !== last) nodes.push(E("h4", { textContent: last = n })) } nodes.push(card(x)) }
  }
  gridBox.replaceChildren(...(nodes.length ? nodes : [E("p", { className: "pempty", textContent: all().length ? "ไม่มีรูปตรงกับตัวกรอง" : "ยังไม่มีรูป กด นำเข้า หรือ ถ่ายรูป" })]));
  drawProps(); status();
}
function status() {
  const n = root.querySelector(".pstatus"); if (!n) return;
  const l = listed(), sel = l.filter(x => picked.has(x.fid));
  n.textContent = `${l.length} รูป · ${bytes(l.reduce((a, x) => a + sizeOf(x), 0))}` + (sel.length ? ` · เลือก ${sel.length} รูป (${bytes(sel.reduce((a, x) => a + sizeOf(x), 0))})` : "");
}
function ratingRow(items, x) {
  const m = meta(x);
  return E("div", { className: "prate" }, ...[1, 2, 3, 4, 5].map(n => { const b = E("button", { type: "button", textContent: (m.r || 0) >= n ? "★" : "☆", "aria-label": n + " ดาว" }); b.onclick = () => { setMeta(items, { r: m.r === n ? 0 : n }); draw() }; return b }));
}
function labelRow(items, x) {
  const m = meta(x);
  return E("div", { className: "plabels" }, ...Object.entries(LABELS).map(([k, [t, c]]) => { const b = E("button", { type: "button", "aria-label": "ป้ายสี" + t, title: t, className: m.l === k ? "on" : "", style: "background:" + c }); b.onclick = () => { setMeta(items, { l: m.l === k ? "" : k }); draw() }; return b }),
    ...[["pick", "⚑ คัดไว้"], ["reject", "✕ คัดออก"]].map(([k, t]) => { const b = E("button", { type: "button", textContent: t, className: "pf" + (m.f === k ? " on" : "") }); b.onclick = () => { setMeta(items, { f: m.f === k ? "" : k }); draw() }; return b }));
}
async function info(x) {
  const { img, file } = await loadImage(x.fid);
  const ex = /jpe?g$/i.test(x.name) || file.type === "image/jpeg" ? C.exif(await file.slice(0, 262144).arrayBuffer()) : {};
  const rows = [["ชื่อ", x.name], ["ชนิด", file.type || "—"], ["ขนาดภาพ", `${img.naturalWidth} × ${img.naturalHeight} (${(img.naturalWidth * img.naturalHeight / 1e6).toFixed(1)} MP)`], ["ขนาดไฟล์", bytes(file.size)], ["วันที่ไฟล์", fmtDate(file.lastModified)], ["นำเข้าเมื่อ", fmtDate(x.c)], ["โฟลเดอร์", x.g || "—"]];
  if (ex.taken) rows.push(["ถ่ายเมื่อ", ex.taken.replace(/^(\d{4}):(\d\d):(\d\d)/, "$3/$2/$1")]);
  if (ex.make || ex.model) rows.push(["กล้อง", [ex.make, ex.model].filter(Boolean).join(" ")]);
  if (ex.lens) rows.push(["เลนส์", ex.lens]);
  if (ex.shutter) rows.push(["ชัตเตอร์", ex.shutter < 1 ? "1/" + Math.round(1 / ex.shutter) + " วิ" : ex.shutter + " วิ"]);
  if (ex.f) rows.push(["รูรับแสง", "f/" + +ex.f.toFixed(1)]);
  if (ex.iso) rows.push(["ISO", [].concat(ex.iso)[0]]);
  if (ex.focal) rows.push(["ระยะโฟกัส", +ex.focal.toFixed(1) + " mm"]);
  if (ex.gps) rows.push(["พิกัด", ex.gps]);
  return { img, rows };
}
function histCanvas(src) {
  const cv = C.canvas(256, 90); cv.className = "phist"; drawHist(cv, src); return cv;
}
function drawHist(cv, src) {
  const g = cv.getContext("2d"), h = C.histogram(src); g.clearRect(0, 0, 256, 90); g.globalCompositeOperation = "lighter";
  const max = Math.max(1, ...h.map(a => [...a].sort((p, q) => q - p)[3]));
  h.forEach((a, c) => { g.fillStyle = ["#c0303080", "#2a9a4a80", "#2f62d080"][c]; g.beginPath(); g.moveTo(0, 90); a.forEach((v, i) => g.lineTo(i, 90 - Math.min(88, v / max * 88))); g.lineTo(255, 90); g.fill() });
  g.globalCompositeOperation = "source-over";
}
const table = rows => E("dl", { className: "pdl" }, ...rows.flatMap(([a, b]) => [E("dt", { textContent: a }), E("dd", { textContent: String(b) })]));
function drawProps() {
  const x = find(cur), box = propBox;
  if (!x) return box.replaceChildren(E("p", { className: "pempty", textContent: "เลือกรูปเพื่อดูคุณสมบัติ" }));
  const items = picked.size > 1 && picked.has(x.fid) ? chosenItems() : [x];
  const prev = E("img", { className: "pprev", alt: x.name }); thumb(x, prev); prev.onclick = () => go("view", x.fid);
  const kw = E("input", { type: "text", value: (meta(x).k || []).join(", "), placeholder: "เช่น กิจกรรม, ป.1", "aria-label": "คำค้น" });
  kw.onchange = () => { setMeta([x], { k: words(kw.value) }); draw() };
  const cap = E("textarea", { rows: 2, value: meta(x).cap || "", placeholder: "คำบรรยายภาพ", "aria-label": "คำบรรยายภาพ" });
  cap.onchange = () => setMeta([x], { cap: cap.value.trim().slice(0, 500) });
  const more = E("div");
  box.replaceChildren(btn("x", "ปิดแผง", () => root.classList.remove("showright"), { cls: "only-narrow pclose" }), prev, ratingRow(items, x), labelRow(items, x),
    E("div", { className: "pacts" }, btn("image", "ดู", () => go("view", x.fid), { text: "ดู" }), btn("auto", "ปรับแสง", () => go("develop", x.fid), { text: "ปรับแสง" }), btn("brush", "แก้ไข", () => go("edit", x.fid), { text: "แก้ไข" }), btn("share", "แชร์ / ส่งออก", () => exportDialog(items), { text: "แชร์" }), btn("trash", "ลบ", () => removeItems(items), { text: "ลบ" })),
    E("h3", { textContent: "คำค้น" }), kw, cap, E("h3", { textContent: "คุณสมบัติ" }), more);
  info(x).then(({ img, rows }) => { if (cur !== x.fid) return; more.replaceChildren(table(rows), histCanvas(C.render(img, meta(x).dev || {}, 320))) }).catch(e => more.replaceChildren(E("p", { textContent: e.message })));
}

/* ---------- เทียบรูป / สไลด์โชว์ ---------- */
function compare(items) {
  items = items.length > 1 ? items.slice(0, 4) : (() => { const l = listed(), i = l.findIndex(x => x.fid === items[0].fid); return [l[i], l[(i + 1) % l.length]].filter((x, j, a) => x && a.indexOf(x) === j) })();
  if (items.length < 2) return H.alert("ต้องมีอย่างน้อย 2 รูป");
  let z = 1, px = 0, py = 0;
  const imgs = [], paint = () => imgs.forEach(n => n.style.transform = `translate(${px}px,${py}px) scale(${z})`);
  const box = E("div", { className: "pcompare" }, ...items.map(x => { const img = E("img", { alt: x.name, draggable: false }); imgs.push(img); loadImage(x.fid).then(({ img: src }) => img.src = C.render(src, meta(x).dev || {}, 1600).toDataURL("image/jpeg", .9)).catch(() => {}); return E("figure", {}, E("div", {}, img), E("figcaption", {}, E("span", { textContent: x.name }), ratingCompare(x))) }));
  const over = E("div", { className: "pover" }, E("div", { className: "pobar" }, E("span", { textContent: "เทียบรูป (ซูมและเลื่อนพร้อมกัน)" }), btn("zout", "ย่อ", () => { z = Math.max(1, z / 1.4); if (z === 1) px = py = 0; paint() }), btn("zin", "ขยาย", () => { z = Math.min(8, z * 1.4); paint() }), btn("x", "ปิด", () => { over.remove(); draw() })), box);
  box.onpointerdown = e => { if (e.target.closest("button")) return; e.preventDefault(); const sx = e.clientX - px, sy = e.clientY - py; const mv = ev => { px = ev.clientX - sx; py = ev.clientY - sy; paint() }, up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up) }; addEventListener("pointermove", mv); addEventListener("pointerup", up) };
  root.append(over); stageCleanup.push(() => over.remove());
}
function ratingCompare(x) { const row = E("span", { className: "prate" }); const fill = () => row.replaceChildren(...[1, 2, 3, 4, 5].map(n => { const b = E("button", { type: "button", textContent: (meta(x).r || 0) >= n ? "★" : "☆", "aria-label": n + " ดาว " + x.name }); b.onclick = () => { setMeta([x], { r: meta(x).r === n ? 0 : n }); fill() }; return b })); fill(); return row }
let show = null;
function startShow() {
  const l = chosenItems().length > 1 ? chosenItems() : listed(); if (!l.length) return H.alert("ยังไม่มีรูป");
  stopShow();
  let i = Math.max(0, l.findIndex(x => x.fid === cur)), playing = true, timer, sec = view.sec || 4, seq = 0;
  const img = E("img", { alt: "" }), cap = E("p"), play = btn("play", "เล่น/หยุด", () => api.toggle(), { text: "หยุด" });
  const speed = E("select", { "aria-label": "เวลาต่อรูป" }, ...[2, 4, 6, 10].map(n => E("option", { value: n, textContent: n + " วิ" }))); speed.value = sec; speed.onchange = () => { sec = view.sec = +speed.value; keepView(); arm() };
  const over = E("div", { className: "pover pshow" }, img, cap, E("div", { className: "pobar" }, btn("back", "รูปก่อน", () => api.next(-1)), play, btn("redo", "รูปถัดไป", () => api.next(1)), speed, btn("x", "ปิดสไลด์โชว์", () => stopShow())));
  const arm = () => { clearTimeout(timer); if (playing) timer = setTimeout(() => api.next(1), sec * 1000) };
  const load = async () => { const x = l[i], n = ++seq; try { const { img: src } = await loadImage(x.fid); if (n !== seq) return; img.classList.remove("in"); img.src = C.render(src, meta(x).dev || {}, 2000).toDataURL("image/jpeg", .9); requestAnimationFrame(() => img.classList.add("in")); cap.textContent = meta(x).cap || stem(x.name) } catch (e) { cap.textContent = e.message } arm() };
  const api = { next: by => { i = (i + by + l.length) % l.length; load() }, toggle: () => { playing = !playing; play.querySelector("span:last-child").textContent = playing ? "หยุด" : "เล่น"; arm() }, stop: () => { clearTimeout(timer); seq++; over.remove() } };
  show = api; root.append(over); over.requestFullscreen?.().catch(() => {}); load();
}
function stopShow() { if (!show) return; show.stop(); show = null; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}) }

/* ---------- พื้นที่แสดงภาพที่ซูม/เลื่อนได้ ---------- */
let fit = null;
function zoomStage(opts = {}) {
  const stage = E("div", { className: "pstage" }), holder = E("div", { className: "pholder" }); stage.append(holder);
  const z = { k: 1, x: 0, y: 0, w: 1, h: 1, fitted: true, stage, holder, onchange: null };
  const paint = () => { holder.style.width = z.w + "px"; holder.style.height = z.h + "px"; holder.style.transform = `translate(${z.x}px,${z.y}px) scale(${z.k})`; z.onchange?.() };
  z.fit = () => { const r = stage.getBoundingClientRect(), pad = opts.pad ?? 12; z.k = Math.min((r.width - pad * 2) / z.w, (r.height - pad * 2) / z.h) || 1; z.x = (r.width - z.w * z.k) / 2; z.y = (r.height - z.h * z.k) / 2; z.fitted = true; paint() };
  z.size = (w, h) => { const changed = w !== z.w || h !== z.h; z.w = w; z.h = h; if (changed || z.fitted) z.fit(); else paint() };
  z.zoom = (k, cx, cy) => { const r = stage.getBoundingClientRect(); cx ??= r.width / 2; cy ??= r.height / 2; k = Math.min(16, Math.max(.02, k)); z.x = cx - (cx - z.x) * k / z.k; z.y = cy - (cy - z.y) * k / z.k; z.k = k; z.fitted = false; paint() };
  z.point = e => { const r = stage.getBoundingClientRect(); return [(e.clientX - r.left - z.x) / z.k, (e.clientY - r.top - z.y) / z.k] };
  stage.addEventListener("wheel", e => { e.preventDefault(); const r = stage.getBoundingClientRect(); z.zoom(z.k * Math.exp(-e.deltaY / 400), e.clientX - r.left, e.clientY - r.top) }, { passive: false });
  const pts = new Map(); let start = null, tool = null;
  stage.addEventListener("pointerdown", e => {
    if (e.target.closest("button,.pnav,.pinfo")) return;
    e.preventDefault(); try { stage.setPointerCapture(e.pointerId) } catch (x) {}
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { if (tool) { tool.cancel?.(); tool = null } const [a, b] = [...pts.values()]; start = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, k: z.k, two: true, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 }; return }
    tool = opts.down?.(e, z) || null;
    start = { x: e.clientX, y: e.clientY, zx: z.x, zy: z.y, moved: 0 };
  });
  stage.addEventListener("pointermove", e => {
    opts.hover?.(e, z);
    if (!pts.has(e.pointerId) || !start) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (start.two) { if (pts.size < 2) return; const [a, b] = [...pts.values()], r = stage.getBoundingClientRect(), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; z.x += mx - start.mx; z.y += my - start.my; start.mx = mx; start.my = my; z.zoom(start.k * Math.hypot(a[0] - b[0], a[1] - b[1]) / start.d, mx - r.left, my - r.top); return }
    start.moved = Math.max(start.moved, Math.hypot(e.clientX - start.x, e.clientY - start.y));
    if (tool) return tool.move?.(e, z);
    z.x = start.zx + e.clientX - start.x; z.y = start.zy + e.clientY - start.y; paint();
  });
  const up = e => {
    if (!pts.delete(e.pointerId)) return;
    if (pts.size) return;
    if (tool) tool.up?.(e, z);
    else if (start && !start.two && opts.swipe && z.fitted !== false) { const dx = e.clientX - start.x; if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(e.clientY - start.y) * 1.5) opts.swipe(dx < 0 ? 1 : -1); else z.fit() }
    tool = null; start = null;
  };
  stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", up);
  stage.addEventListener("dblclick", e => { if (e.target.closest("button") || opts.noDbl?.()) return; const r = stage.getBoundingClientRect(); z.fitted ? z.zoom(1, e.clientX - r.left, e.clientY - r.top) : z.fit() });
  fit = () => z.fit();
  return z;
}
const zoomButtons = z => { const label = E("button", { type: "button", className: "pzv xrbtn", title: "ขนาดจริง 100%" }); label.onclick = () => z.zoom(1); z.onchange = () => label.textContent = Math.round(z.k * 100) + "%"; return grp("ซูม", tb("zout", "ย่อ", "ย่อ", () => z.zoom(z.k / 1.3)), label, tb("zin", "ขยาย", "ขยาย", () => z.zoom(z.k * 1.3)), tb("fit", "พอดีจอ", "พอดีจอ", () => z.fit())) };
function filmstrip() {
  const strip = E("div", { className: "pfilm" }, ...listed().map(x => { const img = E("img", { alt: x.name, draggable: false }), b = E("button", { type: "button", className: x.fid === cur ? "cur" : "", title: x.name }, img); b.onclick = () => go(mode, x.fid); lazyThumb(x, img); return b }));
  requestAnimationFrame(() => strip.querySelector(".cur")?.scrollIntoView({ inline: "center", block: "nearest" }));
  return strip;
}

/* ---------- โหมดดู ---------- */
function viewMode() {
  const x = find(cur); if (!x) return;
  const z = zoomStage({ swipe: by => step(by), pad: 8 });
  const panel = E("div", { className: "pinfo", hidden: !view.info });
  const stars = ratingRow([x], x);
  const bar = rib(zoomButtons(z),
    grp("หมุน", tb("left", "ซ้าย", "หมุนซ้าย", () => turnItems([x], -90)), tb("right", "ขวา", "หมุนขวา", () => turnItems([x], 90))),
    grp("จัดเกรด", stars, tb("flag", "คัดไว้", "คัดไว้", () => { setMeta([x], { f: meta(x).f === "pick" ? "" : "pick" }); draw() }, { cls: meta(x).f === "pick" ? "on" : "" })),
    grp("แสดง", tb("info", "ข้อมูล", "ข้อมูลและฮิสโทแกรม", () => { view.info = !view.info; keepView(); panel.hidden = !view.info }),
      tb("play", "สไลด์", "สไลด์โชว์", () => startShow()),
      tb("full", "เต็มจอ", "เต็มจอ", () => document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen?.())),
    grp("รูป", tb("pen", "เขียนบนรูป", "เขียนบนรูปด้วยปากกา", () => { close(); H.annotate(x.fid) }),
      tb("share", "แชร์", "แชร์ / ส่งออก", () => exportDialog([x])),
      tb("trash", "ลบ", "ลบ", () => removeItems([x]))));
  const nav = (by, cls, label) => { const b = E("button", { type: "button", className: "pnav " + cls, textContent: by < 0 ? "‹" : "›", "aria-label": label }); b.onclick = () => step(by); return b };
  z.stage.append(nav(-1, "prev", "รูปก่อนหน้า"), nav(1, "next", "รูปถัดไป"), panel);
  body.append(E("div", { className: "pcol" }, bar, z.stage, filmstrip()));
  const mine = cur;
  loadImage(x.fid).then(({ img }) => {
    if (cur !== mine || mode !== "view") return;
    const dev = meta(x).dev, shownNode = dev ? C.render(img, dev, 4096) : img.cloneNode();
    z.holder.replaceChildren(shownNode);
    z.size(dev ? shownNode.width : img.naturalWidth, dev ? shownNode.height : img.naturalHeight);
    info(x).then(({ rows }) => panel.replaceChildren(histCanvas(dev ? shownNode : C.render(img, {}, 320)), table(rows))).catch(() => {});
  }).catch(e => z.stage.append(E("p", { className: "perr", textContent: e.message })));
}

/* ---------- โหมดปรับแสง ---------- */
const GROUPS = [
  ["แสง", [["exposure", "การรับแสง", -100, 100], ["contrast", "ความต่างแสง", -100, 100], ["highlights", "ส่วนสว่าง", -100, 100], ["shadows", "ส่วนเงา", -100, 100], ["whites", "จุดขาว", -100, 100], ["blacks", "จุดดำ", -100, 100]]],
  ["ระดับ (Levels)", [["levBlack", "ดำเข้า", 0, 200], ["levWhite", "ขาวเข้า", 55, 255], ["gamma", "แกมมา", 20, 300]]],
  ["สี", [["temp", "อุณหภูมิสี", -100, 100], ["tint", "โทนสี", -100, 100], ["vibrance", "ความสดธรรมชาติ", -100, 100], ["saturation", "ความอิ่มสี", -100, 100], ["bw", "ขาวดำ"]]],
  ["อีคิวสี (ความอิ่มรายสี)", [["hr", "แดง", -100, 100], ["hy", "เหลือง", -100, 100], ["hg", "เขียว", -100, 100], ["hc", "ฟ้า", -100, 100], ["hb", "น้ำเงิน", -100, 100], ["hm", "ม่วงแดง", -100, 100]]],
  ["โทนแยกส่วน", [["splitSh", "สีในเงา", 0, 360], ["splitShS", "ความเข้มในเงา", 0, 100], ["splitHi", "สีในส่วนสว่าง", 0, 360], ["splitHiS", "ความเข้มส่วนสว่าง", 0, 100]]],
  ["รายละเอียด", [["clarity", "ความใส", -100, 100], ["dehaze", "ลดหมอก", 0, 100], ["sharpen", "ความคมชัด", 0, 100], ["noise", "ลดจุดรบกวน", 0, 100]]],
  ["เอฟเฟกต์", [["vignette", "ขอบมืด/สว่าง", -100, 100], ["grain", "เกรนฟิล์ม", 0, 100]]],
];
let dev = null, devHist = [], devAt = 0, devClip = null, devDraw = null, devSync = null, devTimer;
const opened = new Set(["แสง", "สี"]);
function devSet(patch, commit = true) {
  dev = { ...dev, ...patch };
  devDraw?.();
  if (commit) devCommit();
}
function devCommit() {
  const c = C.compact(dev), last = devHist[devAt];
  if (JSON.stringify(c) !== JSON.stringify(last)) { devHist = devHist.slice(0, devAt + 1); devHist.push(c); if (devHist.length > 60) devHist.shift(); devAt = devHist.length - 1 }
  const x = find(cur); if (x && JSON.stringify(c) !== JSON.stringify(meta(x).dev || {})) setMeta([x], { dev: c });
}
function devStep(by) { const n = devAt + by; if (n < 0 || n >= devHist.length) return; devAt = n; dev = { ...C.DEF, ...devHist[n] }; const x = find(cur); if (x) setMeta([x], { dev: devHist[n] }); devSync?.(); devDraw?.() }
function develop() {
  const x = find(cur); if (!x) return;
  dev = { ...C.DEF, ...(meta(x).dev || {}) };
  if (devHist.fid !== x.fid) { devHist = [C.compact(dev)]; devHist.fid = x.fid; devAt = 0 }
  let src = null, small = null, smallKey = "", cropping = false, before = false, queued = false, after = null, ratio = "";
  const z = zoomStage({ pad: 14, noDbl: () => cropping, down: (e) => cropping ? cropDrag(e) : null });
  const hist = C.canvas(256, 90); hist.className = "phist";
  const cropEl = E("div", { className: "pcrop", hidden: true }, ...["nw", "ne", "sw", "se", "n", "s", "w", "e"].map(h => { const i = E("i", { className: h }); i.dataset.h = h; return i }));
  const render = () => {
    queued = false; if (!src) return;
    const gk = JSON.stringify([geo(dev), cropping]);
    if (gk !== smallKey) { small = C.geometry(src, dev, 1280, cropping); smallKey = gk }
    const cv = C.canvas(small.width, small.height); cv.getContext("2d").drawImage(small, 0, 0);
    if (!before) C.adjust(cv, dev);
    after = cv; z.holder.replaceChildren(cv, cropEl); z.size(cv.width, cv.height); drawHist(hist, cv); paintCrop();
  };
  devDraw = () => { if (!queued) { queued = true; requestAnimationFrame(render) } };
  const side = E("div", { className: "pright pdev" });
  const sliders = () => {
    const nodes = GROUPS.map(([name, list]) => {
      const d = E("details", { open: opened.has(name) }, E("summary", { textContent: name }));
      d.ontoggle = () => d.open ? opened.add(name) : opened.delete(name);
      for (const [k, label, min, max] of list) {
        if (min === undefined) { const c = E("input", { type: "checkbox", checked: !!dev[k] }); c.dataset.p = k; c.onchange = () => devSet({ [k]: c.checked }); d.append(E("label", { className: "pchk" }, c, E("span", { textContent: label }))); continue }
        const i = E("input", { type: "range", min, max, value: dev[k], "aria-label": label }), out = E("output", { textContent: dev[k] });
        i.dataset.p = k;
        i.oninput = () => { out.textContent = i.value; devSet({ [k]: +i.value }, false) };
        i.onchange = () => devCommit();
        const lab = E("span", { textContent: label, title: "แตะสองครั้งเพื่อคืนค่า" });
        lab.ondblclick = () => { i.value = C.DEF[k]; out.textContent = C.DEF[k]; devSet({ [k]: C.DEF[k] }) };
        d.append(E("div", { className: "psl" }, lab, out, i));
      }
      return d;
    });
    const curveBox = E("details", { open: opened.has("เส้นโค้ง") }, E("summary", { textContent: "เส้นโค้ง (Curves)" }), curveEditor());
    curveBox.ontoggle = () => curveBox.open ? opened.add("เส้นโค้ง") : opened.delete("เส้นโค้ง");
    nodes.splice(2, 0, curveBox);
    const angle = E("input", { type: "range", min: -45, max: 45, step: .5, value: dev.angle, "aria-label": "ปรับเอียง" }), angleOut = E("output", { textContent: dev.angle + "°" });
    angle.dataset.p = "angle"; angle.oninput = () => { angleOut.textContent = angle.value + "°"; devSet({ angle: +angle.value }, false) }; angle.onchange = () => devCommit();
    const geom = E("details", { open: opened.has("ครอบตัด") || cropping }, E("summary", { textContent: "ครอบตัดและหมุน" }),
      E("div", { className: "prow" }, btn("crop", "ครอบตัด", () => { cropping = !cropping; opened.add("ครอบตัด"); smallKey = ""; sliders(); devDraw() }, { text: cropping ? "เสร็จ" : "ครอบตัด", cls: cropping ? "on" : "" }),
        btn("left", "หมุนซ้าย", () => devSet({ rot: (dev.rot + 270) % 360, crop: null })), btn("right", "หมุนขวา", () => devSet({ rot: (dev.rot + 90) % 360, crop: null })),
        btn("compare", "กลับซ้ายขวา", () => devSet({ flipH: !dev.flipH }), { text: "⇋" }), btn("merge", "กลับบนล่าง", () => devSet({ flipV: !dev.flipV }), { text: "⇅" })),
      cropping ? E("div", { className: "prow ratios" }, ...[["", "อิสระ"], ["orig", "เดิม"], ["1", "1:1"], ["1.3333", "4:3"], ["1.5", "3:2"], ["1.7778", "16:9"], ["0.75", "3:4"], ["0.5625", "9:16"]].map(([v, t]) => { const b = E("button", { type: "button", textContent: t, className: ratio === v ? "on" : "" }); b.onclick = () => { ratio = v; applyRatio(); sliders() }; return b })) : null,
      E("div", { className: "psl" }, E("span", { textContent: "ปรับเอียง" }), angleOut, angle),
      btn("reset", "ยกเลิกการครอบตัด", () => { devSet({ crop: null, angle: 0 }); sliders() }, { text: "ล้างครอบตัด/เอียง" }));
    geom.ontoggle = () => geom.open ? opened.add("ครอบตัด") : opened.delete("ครอบตัด");
    side.replaceChildren(btn("x", "ปิดแผง", () => root.classList.remove("showright"), { cls: "only-narrow pclose" }), hist, geom, ...nodes);
  };
  devSync = () => { smallKey = ""; sliders() };
  function curveEditor() {
    const cv = C.canvas(256, 256); cv.className = "pcurve";
    const paint = () => { const g = cv.getContext("2d"); g.fillStyle = "#14171f"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "#ffffff1f"; g.beginPath(); for (let i = 64; i < 256; i += 64) { g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i) } g.stroke(); const l = C.curveLut(dev.curve); g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); l.forEach((v, i) => i ? g.lineTo(i, 255 - v) : g.moveTo(i, 255 - v)); g.stroke(); g.lineWidth = 1; g.fillStyle = "#4ea1ff"; for (const [a, b] of dev.curve || []) { g.beginPath(); g.arc(a, 255 - b, 6, 0, 7); g.fill() } };
    cv.onpointerdown = e => {
      e.preventDefault(); try { cv.setPointerCapture(e.pointerId) } catch (x) {}
      const at = ev => { const r = cv.getBoundingClientRect(); return [Math.round(Math.min(255, Math.max(0, (ev.clientX - r.left) / r.width * 256))), Math.round(Math.min(255, Math.max(0, 255 - (ev.clientY - r.top) / r.height * 256)))] };
      let pts = [...(dev.curve || [])], p = at(e), i = pts.findIndex(q => Math.abs(q[0] - p[0]) < 14);
      if (i < 0) { pts.push(p); i = pts.length - 1 } else pts[i] = p;
      devSet({ curve: [...pts] }, false); paint();
      cv.onpointermove = ev => { pts[i] = at(ev); devSet({ curve: [...pts] }, false); paint() };
      cv.onpointerup = cv.onpointercancel = () => { cv.onpointermove = null; dev.curve = [...pts].sort((a, b) => a[0] - b[0]); devCommit() };
    };
    paint();
    return E("div", {}, cv, btn("reset", "คืนค่าเส้นโค้ง", () => { devSet({ curve: null }); paint() }, { text: "คืนเส้นตรง" }));
  }
  /* กรอบครอบตัด เก็บเป็นสัดส่วน 0–1 ของภาพหลังหมุน */
  function paintCrop() {
    cropEl.hidden = !cropping; if (!cropping || !after) return;
    const c = dev.crop || [0, 0, 1, 1];
    cropEl.style.cssText = `left:${c[0] * after.width}px;top:${c[1] * after.height}px;width:${c[2] * after.width}px;height:${c[3] * after.height}px;--u:${1 / z.k}px`;
  }
  function applyRatio() {
    if (!after || !ratio) return;
    const want = ratio === "orig" ? after.width / after.height : +ratio, have = after.width / after.height;
    const w = Math.min(1, want / have), h = Math.min(1, have / want);
    dev.crop = w === 1 && h === 1 ? null : [(1 - w) / 2, (1 - h) / 2, w, h]; devCommit(); paintCrop();
  }
  function cropDrag(e) {
    const handle = e.target.dataset?.h, c0 = dev.crop || [0, 0, 1, 1], p0 = z.point(e), inside = e.target.closest(".pcrop");
    if (!handle && !inside) return null;
    return {
      move: ev => {
        const p = z.point(ev), dx = (p[0] - p0[0]) / after.width, dy = (p[1] - p0[1]) / after.height;
        let [l, t, w, h] = c0, r = l + w, b = t + h; const min = .05, cl = v => Math.min(1, Math.max(0, v));
        if (!handle) { l = Math.min(1 - w, Math.max(0, l + dx)); t = Math.min(1 - h, Math.max(0, t + dy)); r = l + w; b = t + h }
        else {
          if (handle.includes("w")) l = Math.min(r - min, cl(l + dx)); if (handle.includes("e")) r = Math.max(l + min, cl(r + dx));
          if (handle.includes("n")) t = Math.min(b - min, cl(t + dy)); if (handle.includes("s")) b = Math.max(t + min, cl(b + dy));
          if (ratio) {
            const k = (ratio === "orig" ? after.width / after.height : +ratio) * after.height / after.width;
            let nw = r - l, nh = b - t;
            if (handle === "n" || handle === "s") nw = nh * k; else nh = nw / k;
            const room = handle.includes("n") ? b : 1 - t, roomW = handle.includes("w") ? r : 1 - l, s = Math.min(1, room / nh, roomW / nw); nw *= s; nh *= s;
            if (handle.includes("w")) l = r - nw; else r = l + nw;
            if (handle.includes("n")) t = b - nh; else b = t + nh;
          }
        }
        dev.crop = [l, t, r - l, b - t].map(v => +v.toFixed(4)); if (dev.crop[2] > .999 && dev.crop[3] > .999) dev.crop = null; paintCrop();
      },
      up: () => devCommit(),
    };
  }
  const left = E("aside", { className: "pleft" });
  const drawPresets = () => left.replaceChildren(E("h3", { textContent: "พรีเซ็ต" }),
    ...Object.entries(presets()).map(([n, p]) => { const b = E("button", { type: "button" }, E("span", { textContent: n })); b.onclick = () => { devSet({ ...C.DEF, ...geo(dev), ...p }); sliders(); root.classList.remove("showleft") }; return b }),
    btn("plus", "บันทึกค่านี้เป็นพรีเซ็ต", () => H.dialog("บันทึกพรีเซ็ต", [["n", "ชื่อ", "พรีเซ็ตของฉัน"]], [["ยกเลิก", null], ["บันทึก", v => { if (!v.n) return; const p = C.compact(dev); for (const k of ["rot", "flipH", "flipV", "angle", "crop"]) delete p[k]; view.mine = { ...view.mine, [v.n.slice(0, 40)]: p }; keepView(); drawPresets() }, true]]), { text: "บันทึกพรีเซ็ต" }),
    ...(view.mine && Object.keys(view.mine).length ? [btn("trash", "ลบพรีเซ็ตของฉัน", b => menu("delp", Object.keys(view.mine).map(n => ({ t: "ลบ " + n, go: () => { delete view.mine[n]; keepView(); drawPresets() } })), b), { text: "ลบพรีเซ็ต" })] : []));
  drawPresets();
  const hold = tb("eye", "ก่อนปรับ", "กดค้างเพื่อดูก่อนปรับ", () => {});
  hold.onpointerdown = () => { before = true; devDraw() }; hold.onpointerup = hold.onpointerleave = hold.onpointercancel = () => { if (before) { before = false; devDraw() } };
  const bar = rib(
    narrow(grp("แผง", tb("panel", "พรีเซ็ต", "พรีเซ็ต", () => root.classList.toggle("showleft")), tb("props", "แถบปรับ", "แถบปรับ", () => root.classList.toggle("showright")))),
    grp("ประวัติ", tb("undo", "ย้อน", "ย้อน", () => devStep(-1)), tb("redo", "ทำซ้ำ", "ทำซ้ำ", () => devStep(1))),
    grp("ปรับ", tb("auto", "อัตโนมัติ", "ปรับอัตโนมัติ", () => { if (!small) return; devSet({ ...C.autoLevels(small), vibrance: 15, shadows: 8 }); sliders() }),
      hold, tb("reset", "รีเซ็ต", "คืนค่าทั้งหมด", () => { devSet({ ...C.DEF }); smallKey = ""; sliders() })),
    grp("ค่าปรับ", tb("copy", "คัดลอก", "คัดลอกค่าปรับ", () => { devClip = C.compact(dev); H.toast("คัดลอกค่าปรับแล้ว") }),
      tb("paste", "วาง", "วางค่าปรับ", () => { if (!devClip) return H.alert("ยังไม่ได้คัดลอกค่าปรับ"); devSet({ ...C.DEF, ...devClip }); sliders() })),
    grp("ส่งออก", tb("share", "ส่งออก", "ส่งออกรูปที่ปรับแล้ว", () => exportDialog([x]))),
    zoomButtons(z));
  root.classList.add("showright");
  body.append(left, E("div", { className: "pcol" }, bar, z.stage, filmstrip()), side);
  sliders();
  stageCleanup.push(() => { devDraw = null; devSync = null; root.classList.remove("showright", "showleft") });
  const mine = cur;
  loadImage(x.fid).then(({ img }) => { if (cur !== mine || mode !== "develop") return; src = img; render() }).catch(e => z.stage.append(E("p", { className: "perr", textContent: e.message })));
}

/* ---------- โหมดแก้ไข (เลเยอร์) ---------- */
let doc = null, tool = "move", editApi = null;
const brush = { color: "#e5484d", size: 24, opacity: 100, font: 64, fill: false };
const BLENDS = [["source-over", "ปกติ"], ["multiply", "Multiply"], ["screen", "Screen"], ["overlay", "Overlay"], ["soft-light", "Soft light"], ["darken", "Darken"], ["lighten", "Lighten"], ["difference", "Difference"], ["color", "Color"], ["luminosity", "Luminosity"]];
const TOOLS = [["move", "move", "ย้ายเลเยอร์ (ลากไอคอนนี้เพื่อย้ายแถบเครื่องมือ)"], ["brush", "brush", "แปรง"], ["eraser", "eraser", "ยางลบ"], ["clone", "clone", "โคลน (แตะครั้งแรกเลือกต้นทาง)"], ["heal", "heal", "ซ่อมจุด/ลบรอย"], ["redeye", "eye", "แก้ตาแดง"], ["pixel", "blur", "เบลอโมเสก (ปิดบังใบหน้า/ข้อมูล)"], ["text", "text", "ข้อความ"], ["rect", "rect", "สี่เหลี่ยม"], ["oval", "oval", "วงรี"], ["line", "line", "เส้น"], ["arrow", "arrow", "ลูกศร"], ["select", "select", "เลือกพื้นที่"], ["crop", "crop", "ครอบตัด"]];
const newLayer = (name, props) => ({ id: Math.random().toString(36).slice(2, 8), name, x: 0, y: 0, opacity: 100, blend: "source-over", visible: true, ...props });
function drawShape(g, s) {
  const { x1, y1, x2, y2 } = s; g.lineWidth = s.size; g.strokeStyle = g.fillStyle = s.color; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath();
  if (s.shape === "rect") g.rect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
  else if (s.shape === "oval") g.ellipse((x1 + x2) / 2, (y1 + y2) / 2, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2, 0, 0, 7);
  else { g.moveTo(x1, y1); g.lineTo(x2, y2); if (s.shape === "arrow") { const a = Math.atan2(y2 - y1, x2 - x1), n = Math.max(16, s.size * 3.5); for (const d of [2.6, -2.6]) { g.moveTo(x2, y2); g.lineTo(x2 + Math.cos(a + d) * n, y2 + Math.sin(a + d) * n) } } }
  if (s.fill && (s.shape === "rect" || s.shape === "oval")) g.fill(); else g.stroke();
}
function textBox(g, l) { g.font = `${l.bold ? "700 " : ""}${l.size}px "${l.font}", Sarabun, sans-serif`; const lines = l.text.split("\n"); return { lines, w: Math.max(...lines.map(s => g.measureText(s).width)), h: lines.length * l.size * 1.3 } }
function drawLayer(g, l) {
  g.save(); g.globalAlpha = l.opacity / 100; g.globalCompositeOperation = l.blend; g.translate(l.x, l.y);
  if (l.canvas) g.drawImage(l.canvas, 0, 0, l.canvas.width * (l.scale || 1), l.canvas.height * (l.scale || 1));
  else if (l.type === "text") { const b = textBox(g, l); g.textBaseline = "top"; if (l.bg) { g.fillStyle = l.bg; g.fillRect(-l.size * .2, -l.size * .1, b.w + l.size * .4, b.h + l.size * .1) } g.fillStyle = l.color; g.lineWidth = l.size / 9; g.strokeStyle = l.stroke || ""; b.lines.forEach((s, i) => { if (l.stroke) g.strokeText(s, 0, i * l.size * 1.3 + l.size * .1); g.fillText(s, 0, i * l.size * 1.3 + l.size * .1) }) }
  else if (l.type === "shape") drawShape(g, l);
  g.restore();
}
function composite(d = doc) { const cv = C.canvas(d.w, d.h), g = cv.getContext("2d"); d.layers.forEach(l => l.visible && drawLayer(g, l)); return cv }
const copyCanvas = c => { const n = C.canvas(c.width, c.height); n.getContext("2d").drawImage(c, 0, 0); return n };
const snap = () => ({ w: doc.w, h: doc.h, at: doc.at, layers: doc.layers.map(l => ({ ...l })) });
/* ก่อนแก้: เก็บสภาพเดิมไว้ย้อนกลับ; เลเยอร์ที่จะระบายต้องคัดลอกผืนภาพก่อน */
function mark(layer) {
  doc.undo.push(snap()); if (doc.undo.length > 16) doc.undo.shift(); doc.redo = []; doc.dirty = true;
  if (layer?.canvas) layer.canvas = copyCanvas(layer.canvas);
}
function restore(from, to) { const s = from.pop(); if (!s) return; to.push(snap()); Object.assign(doc, s, { sel: null }); doc.dirty = true; editApi?.refresh() }
const editUndo = () => doc && restore(doc.undo, doc.redo), editRedo = () => doc && restore(doc.redo, doc.undo);
const active = () => doc.layers[doc.at] || doc.layers[0];
/* เลเยอร์ที่ระบายได้: ถ้าเลือกข้อความ/รูปทรง/รูปที่ย้ายหรือย่อไว้ ให้สร้างเลเยอร์วาดใหม่ด้านบน */
function paintLayer(fresh) {
  let l = active();
  if (!(fresh && !doc.at) && l.canvas && !l.x && !l.y && (l.scale || 1) === 1 && l.canvas.width === doc.w && l.canvas.height === doc.h) return l;
  l = newLayer("เลเยอร์วาด " + doc.layers.length, { type: "paint", canvas: C.canvas(doc.w, doc.h) });
  doc.layers.splice(++doc.at, 0, l);
  return l;
}
async function saveDoc() {
  if (!doc) return;
  const x = find(doc.fid), type = x ? typeFor(x) : "image/jpeg";
  let cv = composite();
  if (type === "image/jpeg") { const o = C.canvas(cv.width, cv.height), g = o.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, o.width, o.height); g.drawImage(cv, 0, 0); cv = o }
  const blob = await toBlob(cv, type, .93), fid = await addCopy(blob, uniqueName(stem(x?.name || "รูป") + " (แก้ไข)", EXT[blob.type] || "jpg"), x?.g);
  doc.dirty = false; H.toast("บันทึกเป็นรูปใหม่แล้ว ต้นฉบับไม่เปลี่ยน");
  return fid;
}
function transformDoc(kind) {
  mark();
  const w = doc.w, h = doc.h, flat = l => { const c = C.canvas(w, h); drawLayer(c.getContext("2d"), { ...l, opacity: 100, blend: "source-over" }); return c };
  const turned = kind === "cw" || kind === "ccw";
  doc.layers = doc.layers.map(l => { const src = flat(l), c = C.canvas(turned ? h : w, turned ? w : h), g = c.getContext("2d"); g.translate(c.width / 2, c.height / 2); if (turned) g.rotate((kind === "cw" ? 1 : -1) * Math.PI / 2); else g.scale(kind === "fh" ? -1 : 1, kind === "fv" ? -1 : 1); g.drawImage(src, -w / 2, -h / 2); return { ...l, type: "paint", canvas: c, x: 0, y: 0, scale: 1 } });
  if (turned) [doc.w, doc.h] = [h, w];
  doc.sel = null; editApi.refresh();
}
function cropDoc(x, y, w, h) {
  x = Math.max(0, Math.round(x)); y = Math.max(0, Math.round(y)); w = Math.min(doc.w - x, Math.round(w)); h = Math.min(doc.h - y, Math.round(h));
  if (w < 8 || h < 8) return;
  mark();
  doc.layers = doc.layers.map(l => { if (l.type === "shape") return { ...l, x: l.x - x, y: l.y - y }; if (l.type === "text" || !l.canvas || (l.scale || 1) !== 1 || l.canvas.width !== doc.w || l.canvas.height !== doc.h || l.x || l.y) return { ...l, x: l.x - x, y: l.y - y }; const c = C.canvas(w, h); c.getContext("2d").drawImage(l.canvas, -x, -y); return { ...l, canvas: c } });
  doc.w = w; doc.h = h; doc.sel = null; editApi.refresh();
}
function edit() {
  const x = find(cur); if (!x) return;
  if (!doc || doc.fid !== x.fid) { doc = null }
  let stroke = null, cloneFrom = null, cloneOff = null;
  const z = zoomStage({ pad: 14, noDbl: () => true, down: e => toolDown(e) });
  z.stage.classList.add("pframe");
  const overlay = E("div", { className: "psel", hidden: true });
  const side = E("div", { className: "pright pedit" }), opts = E("div", { className: "popts" });
  let view_ = null;
  const paint = () => { if (!view_) return; const g = view_.getContext("2d"); g.clearRect(0, 0, view_.width, view_.height); doc.layers.forEach(l => l.visible && drawLayer(g, l)); if (stroke?.preview) drawShape(g, stroke.preview); paintSel() };
  const paintSel = () => { const s = doc.sel; overlay.hidden = !s; if (s) overlay.style.cssText = `left:${s[0]}px;top:${s[1]}px;width:${s[2]}px;height:${s[3]}px;--u:${1 / z.k}px` };
  const refresh = () => {
    if (!view_ || view_.width !== doc.w || view_.height !== doc.h) { view_ = C.canvas(doc.w, doc.h); z.holder.replaceChildren(view_, overlay); z.size(doc.w, doc.h) }
    paint(); layers(); options();
  };
  editApi = { refresh };
  const setTool = t => { tool = t; cloneFrom = cloneOff = null; if (t !== "select" && t !== "crop") doc.sel = null; rail.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.k === t)); options(); paint() };
  const rail = E("div", { className: "prail", role: "toolbar", "aria-label": "เครื่องมือ" }, ...TOOLS.map(([k, ic, label]) => btn(ic, label, () => doc && setTool(k), { id: k, cls: tool === k ? "on" : "" })));
  function options() {
    const nodes = [E("b", { textContent: TOOLS.find(t => t[0] === tool)?.[2] || "" })];
    const range = (label, k, min, max) => { const i = E("input", { type: "range", min, max, value: brush[k], "aria-label": label }), o = E("output", { textContent: brush[k] }); i.oninput = () => { brush[k] = +i.value; o.textContent = i.value }; return E("label", {}, E("span", { textContent: label }), i, o) };
    const color = () => { const i = E("input", { type: "color", value: brush.color, "aria-label": "สี" }); i.oninput = () => brush.color = i.value; return E("label", {}, E("span", { textContent: "สี" }), i, ...["#111111", "#ffffff", "#e5484d", "#f5c518", "#30a46c", "#3b82f6"].map(c => { const b = E("button", { type: "button", className: "psw", style: "background:" + c, "aria-label": "สี " + c }); b.onclick = () => { brush.color = i.value = c }; return b })) };
    if (["brush", "rect", "oval", "line", "arrow", "text"].includes(tool)) nodes.push(color());
    if (["brush", "eraser", "clone", "heal", "redeye", "pixel", "rect", "oval", "line", "arrow"].includes(tool)) nodes.push(range("ขนาด", "size", 2, 240));
    if (["brush", "eraser", "clone"].includes(tool)) nodes.push(range("ความทึบ", "opacity", 5, 100));
    if (["rect", "oval"].includes(tool)) { const c = E("input", { type: "checkbox", checked: brush.fill }); c.onchange = () => brush.fill = c.checked; nodes.push(E("label", {}, c, E("span", { textContent: "เติมสีทึบ" }))) }
    if (tool === "text") nodes.push(range("ขนาดอักษร", "font", 12, 400), E("small", { textContent: "แตะบนภาพเพื่อเพิ่มข้อความ แตะข้อความเดิมด้วยเครื่องมือย้าย 2 ครั้งเพื่อแก้" }));
    if (tool === "clone") nodes.push(E("small", { textContent: cloneFrom ? "ระบายตรงที่ต้องการวาง" : "แตะจุดต้นทางก่อน" }), btn("reset", "เลือกต้นทางใหม่", () => { cloneFrom = cloneOff = null; options() }, { text: "ต้นทางใหม่" }));
    if (tool === "crop" || tool === "select") {
      nodes.push(E("small", { textContent: "ลากกรอบบนภาพ" }));
      if (doc.sel) nodes.push(...(tool === "crop" ? [btn("check", "ครอบตัดตามกรอบ", () => cropDoc(...doc.sel), { text: "ครอบตัด", cls: "primary" })] : [
        btn("copy", "คัดลอกเป็นเลเยอร์ใหม่", () => selAction("copy"), { text: "ลอกเป็นเลเยอร์" }), btn("trash", "ลบในกรอบ", () => selAction("clear"), { text: "ลบในกรอบ" }), btn("brush", "เติมสี", () => selAction("fill"), { text: "เติมสี" }), btn("crop", "ครอบตัด", () => cropDoc(...doc.sel), { text: "ครอบตัด" })]), btn("x", "ยกเลิกกรอบ", () => { doc.sel = null; refresh() }, { text: "ยกเลิก" }));
    }
    /* เครื่องมือย้ายไม่มีตัวเลือก ไม่ต้องมีแถบ */
    opts.hidden = tool === "move";
    opts.replaceChildren(...nodes);
    /* แถบตัวเลือกสูงไม่เท่ากันในแต่ละเครื่องมือ จัดภาพให้พอดีพื้นที่ใหม่ */
    if (z.fitted && z.stage.isConnected) z.fit();
  }
  function selAction(kind) {
    const [sx, sy, sw, sh] = doc.sel.map(Math.round);
    if (kind === "copy") { mark(); const c = C.canvas(sw, sh); c.getContext("2d").drawImage(composite(), -sx, -sy); doc.layers.push(newLayer("ส่วนที่ลอก", { type: "image", canvas: c, x: sx, y: sy, scale: 1 })); doc.at = doc.layers.length - 1; doc.sel = null; setTool("move"); return refresh() }
    mark(); let l = paintLayer(); if (l.canvas) l.canvas = copyCanvas(l.canvas);
    const g = l.canvas.getContext("2d"); if (kind === "clear") g.clearRect(sx, sy, sw, sh); else { g.fillStyle = brush.color; g.fillRect(sx, sy, sw, sh) }
    refresh();
  }
  const textDialog = (l, at) => H.dialog(l ? "แก้ข้อความ" : "เพิ่มข้อความ", [["text", "ข้อความ (\\n = ขึ้นบรรทัด)", l ? l.text.replace(/\n/g, "\\n") : ""], ["font", "แบบอักษร", l?.font || "Sarabun", ["Sarabun", "TH Sarabun New", "Tahoma", "Arial", "Georgia", "Courier New", ...(window.XFonts?.names() || [])].map(f => [f, f])], ["size", "ขนาด", String(l?.size || brush.font)], ["bold", "ตัวหนา", l ? !!l.bold : true], ["stroke", "ขอบตัวอักษร", l?.stroke || "", [["", "ไม่มี"], ["#ffffff", "ขาว"], ["#000000", "ดำ"]]], ["bg", "พื้นหลัง", l?.bg || "", [["", "ไม่มี"], ["#ffffff", "ขาว"], ["#000000cc", "ดำ"], ["#f5c518", "เหลือง"]]]],
    [["ยกเลิก", null], ...(l ? [["ลบ", () => { mark(); doc.layers = doc.layers.filter(n => n.id !== l.id); doc.at = Math.min(doc.at, doc.layers.length - 1); refresh() }]] : []), ["ตกลง", v => {
      if (!v.text) return; mark();
      const props = { text: v.text.replace(/\\n/g, "\n").slice(0, 500), font: v.font, size: Math.min(800, Math.max(8, +v.size || brush.font)), bold: v.bold, stroke: v.stroke, bg: v.bg };
      if (l) { const i = doc.layers.findIndex(n => n.id === l.id); doc.layers[i] = { ...doc.layers[i], ...props, color: l.color } }
      else { doc.layers.push(newLayer("ข้อความ: " + props.text.slice(0, 14), { type: "text", color: brush.color, ...props, x: at[0], y: at[1] })); doc.at = doc.layers.length - 1 }
      refresh();
    }, true]]);
  const hitLayer = p => { const g = view_.getContext("2d"); for (let i = doc.layers.length - 1; i >= 0; i--) { const l = doc.layers[i]; if (!l.visible) continue; if (l.type === "text") { g.save(); const b = textBox(g, l); g.restore(); if (p[0] >= l.x && p[0] <= l.x + b.w && p[1] >= l.y && p[1] <= l.y + b.h) return i } else if (l.canvas && i > 0) { const k = l.scale || 1, cx = Math.floor((p[0] - l.x) / k), cy = Math.floor((p[1] - l.y) / k); if (cx >= 0 && cy >= 0 && cx < l.canvas.width && cy < l.canvas.height && l.canvas.getContext("2d").getImageData(cx, cy, 1, 1).data[3] > 8) return i } else if (l.type === "shape") { if (p[0] >= l.x + Math.min(l.x1, l.x2) - l.size && p[0] <= l.x + Math.max(l.x1, l.x2) + l.size && p[1] >= l.y + Math.min(l.y1, l.y2) - l.size && p[1] <= l.y + Math.max(l.y1, l.y2) + l.size) return i } } return -1 };
  let lastTap = 0;
  function toolDown(e) {
    if (!doc) return null;
    const p = z.point(e);
    if (tool === "move") {
      const hit = hitLayer(p); if (hit >= 0 && hit !== doc.at) { doc.at = hit; layers() }
      const l = active(), double = Date.now() - lastTap < 350; lastTap = Date.now();
      if (double && l.type === "text" && hit >= 0) { textDialog(l); return {} }
      /* ลากในกรอบภาพ = ย้ายเลเยอร์ (รวมภาพหลัก) ลากนอกกรอบ = เลื่อนจอ */
      if (hit < 0 && (p[0] < 0 || p[1] < 0 || p[0] > doc.w || p[1] > doc.h)) return null;
      const x0 = l.x, y0 = l.y; let marked = false;
      return { move: ev => { const q = z.point(ev); if (!marked) { mark(); marked = true } const n = active(); n.x = x0 + q[0] - p[0]; n.y = y0 + q[1] - p[1]; paint() },
        cancel: () => { if (!marked) return; const n = active(); n.x = x0; n.y = y0; doc.undo.pop(); paint() } };
    }
    if (tool === "text") { textDialog(null, p); return {} }
    if (tool === "crop" || tool === "select") {
      const cl = q => [Math.min(doc.w, Math.max(0, q[0])), Math.min(doc.h, Math.max(0, q[1]))], a = cl(p);
      return { move: ev => { const b = cl(z.point(ev)); doc.sel = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])]; paintSel() }, up: () => { if (doc.sel && (doc.sel[2] < 4 || doc.sel[3] < 4)) doc.sel = null; options(); paintSel() } };
    }
    if (["rect", "oval", "line", "arrow"].includes(tool)) {
      const s = { shape: tool, color: brush.color, size: Math.max(2, brush.size / 3), fill: brush.fill, x1: p[0], y1: p[1], x2: p[0], y2: p[1], opacity: 100 };
      stroke = { preview: null };
      return { move: ev => { [s.x2, s.y2] = z.point(ev); stroke.preview = s; paint() }, cancel: () => { stroke = null; paint() }, up: () => { if (stroke?.preview) { mark(); doc.layers.push(newLayer({ rect: "สี่เหลี่ยม", oval: "วงรี", line: "เส้น", arrow: "ลูกศร" }[tool], { type: "shape", ...s })); doc.at = doc.layers.length - 1 } stroke = null; refresh() } };
    }
    if (tool === "redeye") { mark(); const l = paintLayer(); redEye(l, p); refresh(); return {} }
    if (tool === "clone" && !cloneFrom) { cloneFrom = p; options(); H.toast("เลือกต้นทางแล้ว ระบายจุดที่จะวาง"); return {} }
    /* แปรงต่างๆ */
    const before = snap();
    mark(); let l = paintLayer(tool === "brush"); l.canvas = copyCanvas(l.canvas);
    const g = l.canvas.getContext("2d"), size = brush.size, kind = tool;
    const source = kind === "brush" || kind === "eraser" ? null : composite();
    if (kind === "clone" && !cloneOff) cloneOff = [cloneFrom[0] - p[0], cloneFrom[1] - p[1]];
    const under = copyCanvas(l.canvas), ink = C.canvas(doc.w, doc.h), ig = ink.getContext("2d");
    let mosaic = null;
    if (kind === "pixel") { const n = Math.max(6, size / 3), small = C.canvas(doc.w / n, doc.h / n); small.getContext("2d").drawImage(source, 0, 0, small.width, small.height); mosaic = C.canvas(doc.w, doc.h); const m = mosaic.getContext("2d"); m.imageSmoothingEnabled = false; m.drawImage(small, 0, 0, doc.w, doc.h) }
    let last = p;
    const dab = q => {
      if (kind === "heal") return healDab(g, source, q, size / 2);
      ig.lineCap = ig.lineJoin = "round"; ig.lineWidth = size; ig.strokeStyle = kind === "brush" ? brush.color : "#000"; ig.beginPath(); ig.moveTo(last[0], last[1]); ig.lineTo(q[0] + .01, q[1]); ig.stroke();
      g.clearRect(0, 0, doc.w, doc.h); g.drawImage(under, 0, 0);
      let what = ink;
      if (kind === "clone" || kind === "pixel") { const t = copyCanvas(ink), tg = t.getContext("2d"); tg.globalCompositeOperation = "source-in"; if (kind === "clone") tg.drawImage(source, -cloneOff[0], -cloneOff[1]); else tg.drawImage(mosaic, 0, 0); what = t }
      g.globalCompositeOperation = kind === "eraser" ? "destination-out" : "source-over"; g.globalAlpha = kind === "pixel" ? 1 : brush.opacity / 100; g.drawImage(what, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
      last = q;
    };
    dab(p); paint();
    return { move: ev => { dab(z.point(ev)); paint() }, up: () => layers(), cancel: () => { Object.assign(doc, before); doc.undo.pop(); refresh() } };
  }
  function layers() {
    const l = active();
    const blend = E("select", { "aria-label": "โหมดผสม" }, ...BLENDS.map(([v, t]) => E("option", { value: v, textContent: t }))); blend.value = l.blend;
    blend.onchange = () => { mark(); active().blend = blend.value; paint() };
    const op = E("input", { type: "range", min: 0, max: 100, value: l.opacity, "aria-label": "ความทึบเลเยอร์" }); let started = false;
    op.oninput = () => { if (!started) { mark(); started = true } active().opacity = +op.value; paint() };
    op.onchange = () => started = false;
    const rows = doc.layers.map((n, i) => {
      const eye = btn(n.visible ? "eye" : "eyeoff", "ซ่อน/แสดงเลเยอร์", () => { mark(); doc.layers[i].visible = !doc.layers[i].visible; refresh() });
      const name = E("button", { type: "button", className: "lname", textContent: n.name }); name.onclick = () => { doc.at = i; layers() };
      return E("li", { className: i === doc.at ? "on" : "" }, eye, name);
    }).reverse();
    const swap = by => { const j = doc.at + by; if (j < 0 || j >= doc.layers.length) return; mark(); const a = doc.layers;[a[doc.at], a[j]] = [a[j], a[doc.at]]; doc.at = j; refresh() };
    const act = E("div", { className: "prow" },
      btn("plus", "เลเยอร์ใหม่", () => { mark(); doc.layers.splice(++doc.at, 0, newLayer("เลเยอร์ " + doc.layers.length, { type: "paint", canvas: C.canvas(doc.w, doc.h) })); refresh() }),
      btn("image", "เพิ่มรูปเป็นเลเยอร์", () => H.pickOne(f => addImageLayer(f).catch(fail("เพิ่มรูป")))),
      btn("copy", "ทำสำเนาเลเยอร์", () => { mark(); const n = active(); doc.layers.splice(doc.at + 1, 0, { ...n, id: newLayer("").id, name: n.name + " สำเนา", canvas: n.canvas && copyCanvas(n.canvas) }); doc.at++; refresh() }),
      btn("up", "เลื่อนขึ้น", () => swap(1)), btn("down", "เลื่อนลง", () => swap(-1)),
      btn("merge", "รวมกับเลเยอร์ล่าง", () => { if (!doc.at) return; mark(); const c = C.canvas(doc.w, doc.h), g = c.getContext("2d"), a = doc.layers[doc.at - 1]; drawLayer(g, a); drawLayer(g, active()); doc.layers.splice(doc.at - 1, 2, { ...newLayer(a.name), type: "paint", canvas: c }); doc.at--; refresh() }),
      btn("trash", "ลบเลเยอร์", () => { if (doc.layers.length < 2) return H.alert("ต้องมีอย่างน้อย 1 เลเยอร์"); mark(); doc.layers.splice(doc.at, 1); doc.at = Math.max(0, doc.at - 1); refresh() }));
    const scale = l.type === "image" ? E("label", {}, E("span", { textContent: "ย่อ/ขยาย" }), (() => { const i = E("input", { type: "range", min: 5, max: 300, value: Math.round((l.scale || 1) * 100), "aria-label": "ย่อขยายเลเยอร์" }); let s = false; i.oninput = () => { if (!s) { mark(); s = true } const n = active(); n.scale = +i.value / 100; paint() }; i.onchange = () => s = false; return i })()) : null;
    side.replaceChildren(btn("x", "ปิดแผง", () => root.classList.remove("showright"), { cls: "only-narrow pclose" }), E("h3", { textContent: "เลเยอร์" }), E("label", {}, E("span", { textContent: "ผสม" }), blend), E("label", {}, E("span", { textContent: "ความทึบ" }), op), ...(scale ? [scale] : []), E("ul", { className: "players" }, ...rows), act);
  }
  async function addImageLayer(f) {
    const url = URL.createObjectURL(f), img = new Image(); img.src = url; await img.decode();
    const c = C.geometry(img, {}, 2400); URL.revokeObjectURL(url);
    const k = Math.min(1, doc.w * .6 / c.width, doc.h * .6 / c.height);
    mark(); doc.layers.push(newLayer(f.name.slice(0, 20), { type: "image", canvas: c, scale: k, x: (doc.w - c.width * k) / 2, y: (doc.h - c.height * k) / 2 })); doc.at = doc.layers.length - 1; setTool("move"); refresh();
  }
  const imageMenu = b => menu("eimg", [
    { t: "หมุนซ้าย 90°", go: () => transformDoc("ccw") }, { t: "หมุนขวา 90°", go: () => transformDoc("cw") }, { t: "กลับซ้ายขวา", go: () => transformDoc("fh") }, { t: "กลับบนล่าง", go: () => transformDoc("fv") },
    { t: "เปลี่ยนขนาดภาพ…", go: () => H.dialog("เปลี่ยนขนาดภาพ", [["w", "กว้าง (px)", String(doc.w)], [null, "ความสูงปรับตามสัดส่วน"]], [["ยกเลิก", null], ["ตกลง", v => { const w = Math.min(6000, Math.max(16, Math.round(+v.w || doc.w))), k = w / doc.w, h = Math.max(16, Math.round(doc.h * k)); if (w * h > 16e6) return H.alert("ขนาดใหญ่เกินไป"); mark(); doc.layers = doc.layers.map(l => { const c = C.canvas(w, h), g = c.getContext("2d"); g.scale(k, k); drawLayer(g, { ...l, opacity: 100, blend: "source-over" }); return { ...l, type: "paint", canvas: c, x: 0, y: 0, scale: 1 } }); doc.w = w; doc.h = h; refresh() }, true]]) },
    { t: "ใส่กรอบ…", go: () => H.dialog("ใส่กรอบ", [["n", "ความหนา (% ของความกว้าง)", "3"], ["c", "สีกรอบ", "#ffffff", [["#ffffff", "ขาว"], ["#111111", "ดำ"], ["#c9a227", "ทอง"], ["#e5484d", "แดง"], ["#3b82f6", "น้ำเงิน"]]]], [["ยกเลิก", null], ["ตกลง", v => { const t = Math.round(doc.w * Math.min(20, Math.max(.5, +v.n || 3)) / 100); mark(); const c = C.canvas(doc.w, doc.h), g = c.getContext("2d"); g.fillStyle = v.c; g.fillRect(0, 0, doc.w, doc.h); g.clearRect(t, t, doc.w - 2 * t, doc.h - 2 * t); doc.layers.push(newLayer("กรอบ", { type: "paint", canvas: c })); doc.at = doc.layers.length - 1; refresh() }, true]]) },
    { t: "ลายน้ำ…", go: () => H.dialog("ลายน้ำ", [["t", "ข้อความ", ""]], [["ยกเลิก", null], ["ตกลง", v => { if (!v.t) return; mark(); const size = Math.max(14, Math.round(doc.w / 28)), g = view_.getContext("2d"), l = newLayer("ลายน้ำ", { type: "text", text: v.t.slice(0, 100), font: "Sarabun", size, bold: true, color: "#ffffff", stroke: "#000000", opacity: 60 }); g.save(); const b = textBox(g, l); g.restore(); l.x = doc.w - b.w - size; l.y = doc.h - b.h - size * .5; doc.layers.push(l); doc.at = doc.layers.length - 1; refresh() }, true]]) },
  ], b);
  const filterMenu = b => menu("efil", [...Object.entries(presets()).map(([n, p]) => ({ t: n, go: () => apply(p) })), "-",
    { t: "เบลอ", go: () => apply(null, "blur(6px)") }, { t: "กลับสี (เนกาทีฟ)", go: () => apply(null, "invert(1)") }, { t: "โปสเตอร์", go: () => posterize() }], b);
  function filtered(run) { mark(); const l = active(); if (!l.canvas) return H.alert("เลือกเลเยอร์ที่เป็นภาพก่อน"); l.canvas = run(copyCanvas(l.canvas)); refresh() }
  function apply(p, css) {
    filtered(c => { if (p) return C.adjust(c, p); if (css.startsWith("invert")) { const g = c.getContext("2d"), d = g.getImageData(0, 0, c.width, c.height); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = 255 - d.data[i]; d.data[i + 1] = 255 - d.data[i + 1]; d.data[i + 2] = 255 - d.data[i + 2] } g.putImageData(d, 0, 0); return c }
      /* เบลอด้วยการย่อแล้วขยาย ใช้ได้ทุกเบราว์เซอร์ */
      const s = C.canvas(c.width / 6, c.height / 6); s.getContext("2d").drawImage(c, 0, 0, s.width, s.height); const g = c.getContext("2d"); g.clearRect(0, 0, c.width, c.height); g.imageSmoothingQuality = "high"; g.drawImage(s, 0, 0, c.width, c.height); return c });
  }
  const posterize = () => filtered(c => { const g = c.getContext("2d"), d = g.getImageData(0, 0, c.width, c.height); for (let i = 0; i < d.data.length; i++) if (i % 4 !== 3) d.data[i] = Math.round(d.data[i] / 64) * 64; g.putImageData(d, 0, 0); return c });
  const bar = rib(
    grp("ประวัติ", tb("undo", "ย้อน", "ย้อน", editUndo), tb("redo", "ทำซ้ำ", "ทำซ้ำ", editRedo)),
    grp("รูปภาพ", tb("size", "ภาพ", "ขนาดและกรอบ", b => doc && imageMenu(b)), tb("filter", "ฟิลเตอร์", "ฟิลเตอร์กับเลเยอร์ที่เลือก", b => doc && filterMenu(b))),
    narrow(grp("แผง", tb("layers", "เลเยอร์", "แผงเลเยอร์", () => root.classList.toggle("showright")))),
    grp("บันทึก", tb("save", "บันทึก", "บันทึกเป็นรูปใหม่", () => saveDoc().catch(fail("บันทึก")), { cls: "primary" }),
      tb("share", "แชร์", "แชร์ / บันทึกลงเครื่อง", () => { if (!doc) return; const t = typeFor(x); toBlob(composite(), t, .93).then(b => H.send(stem(x.name) + " (แก้ไข)." + EXT[b.type], b)).catch(fail("แชร์")) })),
    zoomButtons(z));

  const col = E("div", { className: "pcol" }, bar, opts, z.stage);
  body.append(rail, col, side);
  /* ไอคอน 4 ทิศ: ลากเพื่อย้ายแถบเครื่องมือไปชิดซ้าย ขวา บน ล่าง หรือลอยตรงไหนก็ได้ แตะซ้ำเพื่อเลือกจากเมนู */
  const DOCKS = [["left", "ชิดซ้าย"], ["right", "ชิดขวา"], ["top", "ชิดบน"], ["bottom", "ชิดล่าง"], ["float", "ลอยอิสระ"]];
  const place = () => {
    const at = view.rail || { dock: "left" };
    rail.classList.remove("drag"); rail.classList.toggle("h", at.dock === "top" || at.dock === "bottom"); rail.classList.toggle("float", at.dock === "float"); rail.dataset.dock = at.dock; rail.style.left = rail.style.top = "";
    if (at.dock === "right") body.insertBefore(rail, side);
    else if (at.dock === "top") col.insertBefore(rail, z.stage);
    else if (at.dock === "bottom") col.append(rail);
    else if (at.dock === "float") {
      body.append(rail);
      rail.style.left = Math.max(0, Math.min(body.clientWidth - rail.offsetWidth, (at.x || 0) * body.clientWidth)) + "px";
      rail.style.top = Math.max(0, Math.min(body.clientHeight - rail.offsetHeight, (at.y || 0) * body.clientHeight)) + "px";
    } else body.prepend(rail);
    if (z.fitted && z.stage.isConnected) z.fit();
  };
  const dockTo = at => { view.rail = at; keepView(); place() };
  const grab = rail.querySelector('[data-k="move"]'); let dragged = false;
  grab.classList.add("pgrab");
  grab.onclick = () => {
    if (dragged || !doc) return;
    if (tool !== "move") return setTool("move");
    menu("erail", ["ตำแหน่งแถบเครื่องมือ", ...DOCKS.map(([k, t]) => ({ t, on: (view.rail?.dock || "left") === k, go: () => dockTo(k === "float" ? { dock: k, x: .12, y: .12 } : { dock: k }) }))], grab);
  };
  grab.addEventListener("pointerdown", e => {
    if (e.button) return;
    const x0 = e.clientX, y0 = e.clientY; let moving = false;
    const follow = ev => {
      if (ev.pointerId !== e.pointerId) return;
      if (!moving) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return; moving = dragged = true; rail.classList.remove("h"); rail.classList.add("float", "drag") }
      ev.preventDefault();
      rail.style.left = Math.max(0, Math.min(innerWidth - rail.offsetWidth, ev.clientX - 22)) + "px";
      rail.style.top = Math.max(0, Math.min(innerHeight - rail.offsetHeight, ev.clientY - 22)) + "px";
    };
    const done = ev => {
      if (ev.pointerId !== e.pointerId) return;
      removeEventListener("pointermove", follow); removeEventListener("pointerup", done); removeEventListener("pointercancel", done);
      if (!moving) return;
      setTimeout(() => dragged = false, 60);
      if (ev.type === "pointercancel") return place();
      const b = body.getBoundingClientRect(), s = z.stage.getBoundingClientRect(), x = ev.clientX, y = ev.clientY;
      dockTo(x - b.left < 60 ? { dock: "left" } : s.right - x < 60 ? { dock: "right" } : y - s.top < 60 ? { dock: "top" } : b.bottom - y < 60 ? { dock: "bottom" }
        : { dock: "float", x: (x - 22 - b.left) / b.width, y: (y - 22 - b.top) / b.height });
    };
    addEventListener("pointermove", follow); addEventListener("pointerup", done); addEventListener("pointercancel", done);
  });
  place();
  stageCleanup.push(() => { editApi = null; root.classList.remove("showright") });
  if (doc) return refresh();
  const mine = cur;
  loadImage(x.fid).then(({ img }) => {
    if (cur !== mine || mode !== "edit") return;
    const base = C.render(img, meta(x).dev || {}, 3000);
    doc = { fid: x.fid, w: base.width, h: base.height, layers: [newLayer("ภาพหลัก", { type: "image", canvas: base, scale: 1 })], at: 0, undo: [], redo: [], dirty: false, sel: null };
    refresh();
  }).catch(e => z.stage.append(E("p", { className: "perr", textContent: e.message })));
}
function healDab(g, source, [x, y], r) {
  r = Math.max(4, Math.round(r));
  const s = source.getContext("2d"), n = r * 2, ring = [];
  for (let a = 0; a < 16; a++) { const px = Math.round(x + Math.cos(a / 16 * 6.283) * r * 1.35), py = Math.round(y + Math.sin(a / 16 * 6.283) * r * 1.35); ring.push(s.getImageData(Math.min(source.width - 1, Math.max(0, px)), Math.min(source.height - 1, Math.max(0, py)), 1, 1).data) }
  const t = C.canvas(n, n), tg = t.getContext("2d"), img = tg.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const dx = i - r, dy = j - r, d = Math.hypot(dx, dy); if (d > r) continue;
    let sw = 0; const c = [0, 0, 0];
    for (let a = 0; a < 16; a++) { const w = 1 / (((dx - Math.cos(a / 16 * 6.283) * r * 1.35) ** 2 + (dy - Math.sin(a / 16 * 6.283) * r * 1.35) ** 2) || 1); sw += w; for (let k = 0; k < 3; k++) c[k] += ring[a][k] * w }
    const o = (j * n + i) * 4; for (let k = 0; k < 3; k++) img.data[o + k] = c[k] / sw; img.data[o + 3] = 255 * Math.min(1, (r - d) / (r * .35));
  }
  tg.putImageData(img, 0, 0); g.drawImage(t, x - r, y - r);
}
function redEye(l, [x, y]) {
  const r = Math.max(4, Math.round(brush.size / 2)), g = l.canvas.getContext("2d"), comp = composite(), sx = Math.round(x - r), sy = Math.round(y - r), src = comp.getContext("2d").getImageData(sx, sy, r * 2, r * 2), patch = C.canvas(r * 2, r * 2), pg = patch.getContext("2d"), out = pg.createImageData(r * 2, r * 2), d = src.data;
  for (let j = 0; j < r * 2; j++) for (let i = 0; i < r * 2; i++) {
    const o = (j * r * 2 + i) * 4; if (Math.hypot(i - r, j - r) > r || !(d[o] > 80 && d[o] > 1.5 * d[o + 1] && d[o] > 1.4 * d[o + 2])) continue;
    out.data[o] = (d[o + 1] + d[o + 2]) / 2 * .8; out.data[o + 1] = d[o + 1]; out.data[o + 2] = d[o + 2]; out.data[o + 3] = 255;
  }
  pg.putImageData(out, 0, 0); g.drawImage(patch, sx, sy);
}

window.XPhoto = { mount, open, close, isOpen: () => shown, redraw: () => { if (shown && mode === "manage") draw() }, toast, state: () => ({ mode, cur, picked: [...picked], doc }) };
})();
