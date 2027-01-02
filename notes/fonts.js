/* ฟอนต์ที่ผู้ใช้เพิ่มจากเครื่อง (.ttf .otf .woff .woff2) เก็บในเครื่องนี้ ใช้ได้กับตาราง เอกสาร ข้อความบนกระดาษ และแต่งรูป */
"use strict";
window.XFonts = (() => {
let dbp = null, fonts = [];
const db = () => dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open("xstage-fonts", 1); r.onupgradeneeded = () => r.result.createObjectStore("f", { keyPath: "id" }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) }));
const store = async (mode, run) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction("f", mode), q = run(t.objectStore("f")); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error) }) };
const names = () => [...new Set(fonts.map(f => f.family))].sort((a, b) => a.localeCompare(b));

/* ชื่อตระกูลและลักษณะจากตาราง name ของ TTF/OTF ชื่อจะตรงกับที่ Word/Excel บนคอมพิวเตอร์รู้จัก */
function nameOf(buf) {
  try {
    const v = new DataView(buf), tag = v.getUint32(0);
    if (tag !== 0x00010000 && tag !== 0x4F54544F && tag !== 0x74727565) return null;
    for (let i = 0; i < v.getUint16(4); i++) {
      if (v.getUint32(12 + i * 16) !== 0x6E616D65) continue;
      const at = v.getUint32(20 + i * 16), count = v.getUint16(at + 2), strings = at + v.getUint16(at + 4), found = {};
      for (let k = 0; k < count; k++) {
        const r = at + 6 + k * 12, platform = v.getUint16(r), lang = v.getUint16(r + 4), id = v.getUint16(r + 6), len = v.getUint16(r + 8), off = strings + v.getUint16(r + 10);
        if (![1, 2, 16, 17].includes(id) || (platform !== 3 && platform !== 1)) continue;
        const rank = platform === 3 ? (lang === 0x409 ? 3 : 2) : 1;
        if (found[id] && found[id].rank >= rank) continue;
        let text = "";
        if (platform === 3) for (let j = 0; j + 1 < len; j += 2) text += String.fromCharCode(v.getUint16(off + j));
        else for (let j = 0; j < len; j++) text += String.fromCharCode(v.getUint8(off + j));
        found[id] = { text, rank };
      }
      const family = (found[16] || found[1])?.text, style = (found[17] || found[2])?.text || "";
      return family ? { family, style } : null;
    }
  } catch (e) {}
  return null;
}
const clean = s => s.replace(/["'\\;<>{}]+/g, "").replace(/\s+/g, " ").trim().slice(0, 60);
async function register(rec) {
  const face = new FontFace(rec.family, rec.buf.slice(0), { weight: rec.weight, style: rec.style });
  await face.load();
  document.fonts.add(face);
  rec.face = face;
}
function changed() { refresh(); dispatchEvent(new Event("xfonts")) }
async function add(file) {
  if (file.size > 30e6) throw new Error("ไฟล์ฟอนต์ใหญ่เกิน 30 MB");
  const buf = await file.arrayBuffer(), info = nameOf(buf), base = file.name.replace(/\.[^.]+$/, "");
  const sub = info ? info.style : base;
  const family = clean(info ? info.family : base.replace(/[-_ ]?(Regular|Bold ?Italic|Bold|Italic)$/i, "")) || "ฟอนต์ของฉัน";
  const rec = { family, weight: /bold/i.test(sub) ? "700" : "400", style: /italic|oblique/i.test(sub) ? "italic" : "normal", buf, file: file.name };
  rec.id = [family, rec.weight, rec.style].join("|");
  try { await register(rec) } catch (e) { throw new Error("ไฟล์นี้ไม่ใช่ฟอนต์ที่ใช้ได้") }
  const old = fonts.find(f => f.id === rec.id); if (old) document.fonts.delete(old.face);
  fonts = [...fonts.filter(f => f.id !== rec.id), rec];
  const { face, ...saved } = rec;
  await store("readwrite", s => s.put(saved));
  return family;
}
async function remove(family) {
  for (const f of fonts.filter(n => n.family === family)) { document.fonts.delete(f.face); await store("readwrite", s => s.delete(f.id)) }
  fonts = fonts.filter(f => f.family !== family);
  changed();
}
/* เติมรายชื่อลงในช่องเลือกแบบอักษรทุกช่องที่มี data-fonts */
function refresh() {
  document.querySelectorAll("select[data-fonts]").forEach(sel => {
    const value = sel.value;
    sel.querySelectorAll("[data-own]").forEach(o => o.remove());
    for (const name of names()) if (![...sel.options].some(o => o.value === name)) { const o = new Option(name, name); o.dataset.own = 1; o.setAttribute("data-noi18n", ""); sel.append(o) }
    const more = new Option(window.T("＋ เพิ่มฟอนต์จากเครื่อง…"), "__add"); more.dataset.own = 1; sel.append(more);
    sel.value = value;
  });
}
/* หน้าจัดการฟอนต์ */
let box = null;
function manage() {
  if (box) return;
  const mk = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e };
  const list = mk("div", { className: "flist" }), status = mk("p", { role: "status" });
  const close = () => { box.close(); box.remove(); box = null };
  const show = () => list.replaceChildren(...names().map(name => {
    const own = mk("b", { textContent: name }), sample = mk("span", { textContent: "สวัสดีครับ กขค ๑๒๓ ABC abc 123" });
    own.setAttribute("data-noi18n", ""); sample.setAttribute("data-noi18n", ""); sample.style.fontFamily = '"' + name + '",Sarabun,sans-serif';
    return mk("div", { className: "frow" }, mk("div", {}, own, sample), mk("button", { type: "button", textContent: "ลบ", onclick: async () => { if (!confirm("ลบฟอนต์นี้ออกจากเครื่อง?")) return; await remove(name); show() } }));
  }), ...(fonts.length ? [] : [mk("p", { className: "fnone", textContent: "ยังไม่มีฟอนต์ที่เพิ่มเอง" })]));
  /* ไม่กำหนด accept: แอปไฟล์ของ iPhone/iPad อาจทำให้ไฟล์ฟอนต์กดเลือกไม่ได้ */
  const pick = mk("input", { type: "file", multiple: true, hidden: true, onchange: async () => {
    const files = [...pick.files]; pick.value = ""; const done = [], bad = [];
    status.textContent = "กำลังเพิ่มฟอนต์…";
    for (const f of files) try { done.push(await add(f)) } catch (e) { bad.push(f.name + ": " + window.T(e.message)) }
    if (done.length) changed();
    status.textContent = bad.length ? bad.join(" · ") : "";
    if (done.length && typeof toast === "function") toast("เพิ่มฟอนต์แล้ว " + done.length + " ไฟล์");
    if (box) show();
  } });
  box = mk("dialog", { id: "xfontbox", oncancel: e => { e.preventDefault(); close() } },
    mk("header", {}, mk("b", { textContent: "ฟอนต์ของฉัน" }), mk("button", { type: "button", textContent: "✕", ariaLabel: "ปิด", onclick: close })),
    list, status,
    mk("button", { type: "button", className: "go", textContent: "เลือกไฟล์ฟอนต์จากเครื่อง", onclick: () => pick.click() }), pick,
    mk("small", { textContent: "รองรับ .ttf .otf .woff .woff2 · เก็บในเครื่องนี้เท่านั้น ไม่ซิงก์ · เครื่องที่เปิดไฟล์ต้องมีฟอนต์เดียวกันจึงจะเห็นเหมือนกัน" }));
  document.body.append(box); show(); box.showModal();
}
document.head.append(Object.assign(document.createElement("style"), { textContent: `
#xfontbox{width:min(440px,calc(100vw - 24px));max-height:min(80dvh,640px);border:0;border-radius:14px;padding:0 14px 14px;box-shadow:0 18px 50px #0c4a6e55;color:#17213a;background:#fff;box-sizing:border-box}
#xfontbox[open]{display:flex;flex-direction:column;gap:10px}#xfontbox::backdrop{background:#0c4a6e66}
#xfontbox header{display:flex;align-items:center;margin:0 -14px;padding:8px 8px 8px 14px;background:#0c4a6e;color:#fff}#xfontbox header b{flex:1}
#xfontbox header button{background:transparent;border:0;color:#fff;font-size:20px;box-shadow:none;min-height:36px}
#xfontbox .flist{flex:1;min-height:60px;overflow:auto}#xfontbox .frow{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #e3e8f2}
#xfontbox .frow>div{flex:1;min-width:0}#xfontbox .frow b{display:block;font-size:.85rem;color:#66728c}#xfontbox .frow span{display:block;font-size:1.25rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#xfontbox button{font:inherit;border:1px solid #cdd4e6;border-radius:8px;padding:8px 14px;background:#fff;color:#17213a;min-height:40px}
#xfontbox button.go{background:#0369a1;border-color:#0369a1;color:#fff}#xfontbox small,#xfontbox .fnone{color:#66728c}#xfontbox p{margin:0}
` }));
/* เลือก "เพิ่มฟอนต์" ในช่องแบบอักษรใด ๆ ให้เปิดหน้าจัดการแทนการตั้งค่าฟอนต์ */
document.addEventListener("change", e => { const s = e.target; if (s.matches?.("select[data-fonts]") && s.value === "__add") { e.stopImmediatePropagation(); s.value = ""; manage() } }, true);
addEventListener("xlang", refresh);
const ready = (async () => {
  try {
    const saved = await store("readonly", s => s.getAll());
    for (const rec of saved || []) try { await register(rec); fonts.push(rec) } catch (e) { console.warn(e) }
  } catch (e) { console.warn(e) }
  changed();
})();
return { names, list: () => fonts, add: async f => { const n = await add(f); changed(); return n }, remove, refresh, manage, ready, test: { nameOf } };
})();
