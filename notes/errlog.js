/* ---------- ระบบรับข้อผิดพลาด ----------
   เก็บในเครื่องเท่านั้น (ตัดลิงก์ส่วนท้าย อีเมล รหัส และข้อมูลรูปออก) จะออกจากเครื่องก็ต่อเมื่อผู้ใช้กดส่ง คัดลอก หรือบันทึกเอง
   ต้องโหลดเป็นสคริปต์แรก เพื่อจับข้อผิดพลาดตั้งแต่เริ่มเปิดแอป */
(() => {
const KEY = "xstage-errlog-v1", MAX = 40;
const VER = (document.currentScript?.src.match(/[?&]v=([\d.]+)/) || [])[1] || "";
const APP = location.href.replace(/[?#].*$/, "").replace(/[^/]*$/, "");
let list = [], added = 0, told = false, timer = 0;
const crumbs = [];
const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v : [] } catch (e) { return [] } };
const write = () => { clearTimeout(timer); timer = 0; try { localStorage.setItem(KEY, JSON.stringify(list)) } catch (e) { } };
list = read();
const clean = (s, max = 300) => String(s ?? "")
  .split(APP).join("")
  .replace(/\?v=[\d.]+/g, "")
  .replace(/\b(data|blob):[^\s"')]+/g, "$1:…")
  .replace(/\b(https?|file):\/\/([^/\s"')]*)[^\s"')]*/g, "$1://$2/…")
  .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[อีเมล]")
  .replace(/[A-Za-z0-9_-]{32,}(\.[A-Za-z0-9_-]+)*/g, "[รหัส]")
  .slice(0, max);
function screenName() {
  const c = document.body?.classList, on = id => { const e = document.getElementById(id); return !!e && !e.hidden };
  if (!c) return "กำลังเปิดแอป";
  if (document.getElementById("lib")?.getClientRects().length) return "หน้าหลัก";
  if (c.contains("insheet")) return "ตาราง";
  if (c.contains("inlesson")) return "สื่อนำเสนอ/สื่อการสอน";
  if (c.contains("indoc")) return "เอกสาร";
  if (on("viewer")) return "ดูไฟล์";
  if (on("web")) return "เว็บ";
  const bg = document.getElementById("bg");
  return bg && !bg.hidden ? "สมุดบันทึก" : "หน้าหลัก";
}
function add(type, msg, stack) {
  if (added > 200) return;
  msg = clean(msg);
  if (!msg || /^ResizeObserver loop|AbortError|NotAllowedError|\[agent-proxy\]/.test(msg)) return;
  added++;
  stack = String(stack || "").split("\n").map(x => x.trim()).filter(x => x && !x.includes("errlog.js") && !msg.includes(x.replace(/^\w*Error: /, ""))).slice(0, 5).map(x => clean(x, 200));
  const now = Date.now(), old = list.find(x => x.type === type && x.msg === msg && (x.stack[0] || "") === (stack[0] || ""));
  const item = old || { type, msg, stack, n: 0, first: now };
  Object.assign(item, { n: item.n + 1, t: now, v: VER, at: screenName(), path: crumbs.slice() });
  list = [item, ...list.filter(x => x !== item)].slice(0, MAX);
  if (!timer) timer = setTimeout(write, 300);
  if (type === "crash") chip();
}
addEventListener("error", e => {
  const node = e.target;
  if (node && node !== window) {
    /* เฉพาะไฟล์ของแอปเอง รูปหรือเว็บของผู้ใช้ที่เปิดไม่ขึ้นไม่นับ */
    const src = node.src || node.href || "";
    if ((node.tagName === "SCRIPT" || node.tagName === "LINK") && src.startsWith(APP)) add("load", "โหลดไฟล์แอปไม่สำเร็จ: " + src.slice(APP.length));
    return;
  }
  add("crash", e.message, e.error?.stack || (e.filename ? e.filename + ":" + e.lineno + ":" + e.colno : ""));
}, true);
addEventListener("unhandledrejection", e => {
  const r = e.reason;
  if (r?.name === "AbortError" || r?.name === "NotAllowedError") return;
  add("crash", r?.message ? (r.name || "Error") + ": " + r.message : r, r?.stack);
});
const text = a => a instanceof Error ? a.name + ": " + a.message : typeof a === "object" && a ? (a.message || Object.prototype.toString.call(a)) : a;
for (const level of ["error", "warn"]) {
  const real = console[level].bind(console);
  console[level] = (...a) => {
    real(...a);
    try {
      const err = a.find(x => x instanceof Error || x?.name && x?.message && x?.stack !== undefined);
      /* คำเตือนทั่วไปของเบราว์เซอร์ไม่นับ นับเฉพาะคำเตือนที่มาจากข้อผิดพลาดจริง */
      if (level === "error" || err) add("log", a.map(text).join(" "), err?.stack);
    } catch (e) { }
  };
}
/* จำเฉพาะชื่อปุ่มในโค้ด (ไม่เก็บข้อความบนปุ่ม) เพื่อให้ทำตามเพื่อหาสาเหตุได้ */
addEventListener("click", e => {
  const b = e.target.closest?.("button,[data-act],[role=tab]"); if (!b) return;
  const key = b.id ? "#" + b.id : ["data-act", "data-w", "data-cmd", "data-x", "data-s", "data-view", "data-tool", "data-tab", "data-wtab"].map(k => b.hasAttribute(k) ? k.slice(5) + "=" + b.getAttribute(k) : "").find(Boolean);
  if (!key) return;
  crumbs.push(clean(key, 40)); if (crumbs.length > 6) crumbs.shift();
}, true);
addEventListener("pagehide", () => { if (timer) write() });

const el_ = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n };
const note_ = m => { if (window.toast) window.toast(m) };
const when = t => { const d = new Date(t), p = v => String(v).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes()) };
const KIND = { crash: "แอปทำงานผิดพลาด", log: "คำสั่งทำไม่สำเร็จ", load: "โหลดไฟล์ไม่สำเร็จ", note: "แอปแจ้งผู้ใช้" };
function report(story, space) {
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const head = ["X-Stage Notes+ รายงานข้อผิดพลาด",
    "รุ่น " + VER + " · " + when(Date.now()) + " (" + (Intl.DateTimeFormat().resolvedOptions().timeZone || "") + ")",
    "เครื่อง: " + navigator.userAgent,
    "จอ: " + innerWidth + "×" + innerHeight + " @" + devicePixelRatio + " · " + (window.xstage ? "แอป Windows" : standalone ? "เว็บแอปที่ติดตั้ง" : "เบราว์เซอร์") + " · " + (navigator.onLine ? "ออนไลน์" : "ออฟไลน์") + " · ภาษา " + (document.documentElement.lang || "th"),
    space ? "พื้นที่: " + space : "",
    "อาการที่พบ: " + (story.trim() || "-"), "",
    list.length ? "--- " + list.length + " รายการ ---" : "--- ไม่มีข้อผิดพลาดที่ระบบจับได้ ---"];
  const rows = list.map((x, i) => [(i + 1) + ") [" + (KIND[x.type] || x.type) + "] ×" + x.n + " · ล่าสุด " + when(x.t) + " · รุ่น " + x.v + " · หน้า: " + x.at,
    "   " + x.msg, ...x.stack.map(s => "     " + s), x.path.length ? "   กดก่อนหน้า: " + x.path.join(" > ") : ""].filter(Boolean).join("\n"));
  return head.filter((l, i) => l || i > 4).concat(rows).join("\n");
}
const CSS = `#xerr{width:min(620px,100vw - 16px);max-height:calc(100dvh - 24px);box-sizing:border-box;border:1px solid var(--line);border-radius:20px;padding:14px;background:var(--card);color:var(--ink);flex-direction:column;gap:8px}
#xerr[open]{display:flex}#xerr::backdrop{background:#0f172a88}
#xerr .eh{text-align:left;display:flex;align-items:center;gap:8px}#xerr .eh b{flex:1}
#xerr p{margin:0;font-size:.85rem;color:var(--mute);line-height:1.5}
#xerr textarea{width:100%;box-sizing:border-box;min-height:64px;flex:none;padding:10px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);font:inherit}
#xerr pre{flex:1;min-height:90px;overflow:auto;margin:0;padding:10px;border-radius:12px;background:var(--soft,#eef1f7);color:var(--ink);font:11px/1.5 ui-monospace,monospace;white-space:pre-wrap;word-break:break-word;text-align:left;user-select:text;-webkit-user-select:text}
#xerr .er{display:flex;flex-wrap:wrap;gap:6px;flex:none}#xerr .er button{flex:1 1 auto;margin:0}
#errchip{position:fixed;left:50%;bottom:calc(72px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:300;display:flex;align-items:center;gap:8px;padding:6px 6px 6px 14px;border-radius:999px;background:#7f1d1d;color:#fff;font-size:.9rem;white-space:nowrap;box-shadow:0 6px 20px #0004}
#errchip button{margin:0;min-height:34px;padding:0 12px;border:0;border-radius:999px;background:#fff;color:#7f1d1d;box-shadow:none}#errchip button+button{background:transparent;color:#fff;padding:0 8px}`;
const style = () => { if (!document.getElementById("xerr-css")) document.head.append(el_("style", { id: "xerr-css", textContent: CSS })) };
function chip() {
  if (told || !document.body) return;
  told = true; style();
  const box = el_("div", { id: "errchip", role: "status" });
  box.append(el_("span", { textContent: "พบข้อผิดพลาด" }),
    el_("button", { type: "button", textContent: "ดูรายงาน", onclick: () => { box.remove(); open() } }),
    el_("button", { type: "button", textContent: "✕", ariaLabel: "ปิด", onclick: () => box.remove() }));
  document.body.append(box); setTimeout(() => box.remove(), 9000);
}
async function open() {
  style(); document.getElementById("xerr")?.remove();
  const story = el_("textarea", { placeholder: "เล่าว่ากำลังทำอะไรอยู่ แล้วเกิดอะไรขึ้น (ไม่บังคับ)", ariaLabel: "อาการที่พบ" });
  const view = el_("pre", {}); view.setAttribute("data-noi18n", "");
  let space = "";
  const now = () => report(story.value, space), show = () => { view.textContent = now() };
  const d = el_("dialog", { id: "xerr" }), close = () => { d.close(); d.remove() };
  const name = () => "xstage-error-" + when(Date.now()).replace(/[-: ]/g, "") + ".txt";
  const button = (label, run, cls) => el_("button", { type: "button", textContent: label, className: cls || "", onclick: run });
  const copy = async () => {
    try { await navigator.clipboard.writeText(now()); note_("คัดลอกรายงานแล้ว นำไปวางส่งได้เลย") }
    catch (e) { const r = document.createRange(); r.selectNodeContents(view); const s = getSelection(); s.removeAllRanges(); s.addRange(r); if (document.execCommand("copy")) note_("คัดลอกรายงานแล้ว นำไปวางส่งได้เลย"); else note_("กดค้างที่ข้อความเพื่อคัดลอก") }
  };
  story.oninput = show;
  d.append(el_("div", { className: "eh" }, el_("b", { textContent: "รายงานข้อผิดพลาด" }), button("✕", close)),
    el_("p", { textContent: "ข้อผิดพลาดเก็บไว้ในเครื่องนี้เท่านั้น จะส่งออกเมื่อคุณกดส่ง คัดลอก หรือบันทึก ตรวจข้อความด้านล่างก่อนส่งได้" }),
    story, view,
    el_("div", { className: "er" },
      navigator.share ? button("ส่งรายงาน", () => navigator.share({ title: "X-Stage Notes+ รายงานข้อผิดพลาด", text: now() }).catch(e => { if (e.name !== "AbortError") copy() }), "primary") : null,
      button("คัดลอก", copy, navigator.share ? "" : "primary"),
      button("บันทึกเป็นไฟล์", () => { const blob = new Blob(["\ufeff" + now()], { type: "text/plain" }); if (window.sendFile) window.sendFile(name(), blob, true); else el_("a", { href: URL.createObjectURL(blob), download: name() }).click() }),
      button("ล้างรายการ", () => { list = []; added = 0; write(); show() })));
  d.addEventListener("cancel", e => { e.preventDefault(); close() });
  document.body.append(d); show(); d.showModal();
  try { const e = await navigator.storage.estimate(), mb = v => Math.round(v / 1048576) + " MB"; space = "ใช้ " + mb(e.usage) + " จาก " + mb(e.quota); show() } catch (e) { }
}
document.addEventListener("click", e => {
  if (!e.target.closest?.("#errbtn")) return;
  document.getElementById("about")?.close(); open();
});
window.XErr = {
  open,
  /* ข้อความแจ้งผู้ใช้ที่บอกว่าทำไม่สำเร็จ */
  note(message) { if (/ไม่สำเร็จ|ผิดพลาด|เปิดไม่ได้|อ่านไม่ได้|บันทึกไม่ได้/.test(message)) add("note", message) },
  get items() { return list.slice() },
};
})();
