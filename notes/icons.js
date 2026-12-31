/* X-Stage Notes · ไอคอนควบคุมเป็น SVG ชุดเดียว ไม่ขึ้นกับฟอนต์ของเครื่อง
   ปุ่มที่เขียนด้วยอักขระ ✕ ☰ ⛶ ⤓ จะถูกวาดเป็น SVG ให้เอง คำอธิบายปุ่มและคำแนะนำคงเดิม */
(() => {
"use strict";
const P = {
  close: "M6 6l12 12M18 6L6 18",
  menu: "M4 7h16M4 12h16M4 17h16",
  full: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
  download: "M12 4v11M7 11l5 5 5-5M5 20h14",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  pick: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 9a3 3 0 100 6 3 3 0 000-6z",
  /* หมวดหมู่ของคลัง */
  bookmark: "M6 3h12v18l-6-4-6 4z",
  folder: "M3 7a2 2 0 012-2h5l2 2.5h7a2 2 0 012 2V17a2 2 0 01-2 2H5a2 2 0 01-2-2z",
  image: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 8.5h.01",
  music: "M9 18V5l11-2v13M9 18a3 2.6 0 11-6 0 3 2.6 0 016 0zM20 16a3 2.6 0 11-6 0 3 2.6 0 016 0z",
  film: "M4 5h16v14H4zM8 5v14M16 5v14M4 9h4M4 15h4M16 9h4M16 15h4",
  globe: "M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  palette: "M12 3a9 9 0 100 18c1.700 0 2-1 1.500-2s0-2.500 1.500-2.500h2.500c2 0 3.500-1.500 3.500-4C21 7 17 3 12 3zM7.500 12h.01M9.500 7.500h.01M14.500 7.500h.01",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  info: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v6M12 7.500h.01",
  cloud: "M7 18a4.500 4.500 0 01-.500-9 6 6 0 0111.500 1.500 3.800 3.800 0 01-.500 7.500z",
};
const GLYPH = { "✕": "close", "✖": "close", "☰": "menu", "⛶": "full", "⤓": "download", "▦": "grid", "◉": "pick" };
const RE = /^\s*([✕✖☰⛶⤓▦◉])\uFE0E?(\s*)/;
function icon(name) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "xi"); s.setAttribute("aria-hidden", "true"); s.dataset.icon = name;
  const p = document.createElementNS(s.namespaceURI, "path");
  p.setAttribute("d", P[name]); s.append(p);
  return s;
}
function swap(button) {
  if (button.closest("[data-noi18n],#xemoji")) return;
  for (const node of [...button.childNodes]) {
    if (node.nodeType !== 3) continue;
    const m = RE.exec(node.data); if (!m) continue;
    const name = GLYPH[m[1]], rest = node.data.slice(m[0].length);
    if (!rest.trim() && name === "close" && !button.getAttribute("aria-label")) button.setAttribute("aria-label", "ปิด");
    node.data = rest ? " " + rest : "";
    button.insertBefore(icon(name), node);
  }
}
const scan = root => {
  if (root.nodeType === 3) root = root.parentElement;
  if (!root || root.nodeType !== 1) return;
  const own = root.closest("button");
  if (own) swap(own); else root.querySelectorAll("button").forEach(swap);
};
const style = document.createElement("style");
style.textContent = ".xi{width:1.15em;height:1.15em;flex:none;vertical-align:-.2em;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}";
document.head.append(style);
new MutationObserver(list => { for (const m of list) { if (m.type === "characterData") scan(m.target); else m.addedNodes.forEach(scan) } })
  .observe(document.documentElement, { childList: true, subtree: true, characterData: true });
if (document.body) scan(document.body);
addEventListener("DOMContentLoaded", () => scan(document.body));
window.XIcons = { icon, scan };
})();
