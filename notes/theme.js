/* X-Stage Notes: ธีมของส่วนติดต่อผู้ใช้ โหมดมืด ถนัดซ้าย และฟอนต์ของเมนู
   เปลี่ยนเฉพาะหน้าตาแอป ไม่เปลี่ยนสีของกระดาษ เอกสาร ตาราง ปากกา หรือไฟล์ที่ส่งออก */
(() => {
  const KEY = "xstage-theme", root = document.documentElement, system = matchMedia("(prefers-color-scheme: dark)");
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch (e) { return {} } };
  let set = { theme: "ocean", hand: "right", font: "app", ...read() };

  const DARK = ':where(:root[data-theme="dark"])', INDIGO = ':where(:root[data-theme="indigo"])';
  /* ส่วนที่เป็นเนื้อหาของผู้ใช้ ห้ามแปลงสี */
  const CONTENT = /#page\b|#printbox|#rvbody|#hf\b|\.fnline|#stage\b|#bg\b|#viewer (canvas|img|pre|table|iframe|webview)|#tlist (canvas|img)|\.cover\b|\.fpaper|\.ffront|\.dghost|\.xprint|\.xcov|\.xgrid|\.xfz|\.xobj|\.xedit|\.xl\b|\.wgal|\.wsty|\.wprev|\.pcrop|#xcrop|\.vbeat|#rule\b|\.knob|\.customColor|swatch/;

  const rgb = /rgba?\(\s*([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/g;
  const lum = (r, g, b) => (.2126 * r + .7152 * g + .0722 * b) / 255;
  const hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m;
    let h = 0; if (d) h = (M === r ? (g - b) / d + 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 % 360;
    return [h, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l] };
  const out = (h, s, l, a) => `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}% / ${a})`;
  const map = (value, fn) => { let changed = false; const next = value.replace(rgb, (m, r, g, b, a = 1) => { const c = fn(+r, +g, +b, +a); if (c) changed = true; return c || m }); return changed ? next : null };

  /* โหมดมืด: พื้นสว่างเป็นพื้นเข้ม ตัวอักษรเข้มเป็นตัวอักษรสว่าง เส้นสว่างเป็นเส้นเข้ม */
  const darkBg = (r, g, b, a) => { if (a < .4 || lum(r, g, b) <= .8) return null; const [h, s, l] = hsl(r, g, b);
    return out(s < .08 ? 221 : h, s < .08 ? .34 : Math.min(s, .4), .13 + (1 - l) * 1.1, a) };
  const darkText = (r, g, b, a) => { if (a < .4 || lum(r, g, b) >= .45 || (r === 15 && g === 23 && b === 42)) return null; const [h, s, l] = hsl(r, g, b);
    return out(h, Math.min(s, .75), Math.max(.68, .93 - l * .45), a) };
  const darkLine = (r, g, b, a) => lum(r, g, b) > .7 && a > .4 ? out(221, .28, .34, a) : null;
  /* อินดิโก: หมุนเฉดสีฟ้าหลักของแอปเป็นครามม่วง */
  const indigo = (r, g, b, a) => { const [h, s, l] = hsl(r, g, b); return h >= 188 && h <= 215 && s > .45 ? out(h + 41, s * .85, l, a) : null };

  const BORDERS = ["border-top-color", "border-right-color", "border-bottom-color", "border-left-color", "outline-color"];
  function variants(rule) {
    const st = rule.style, dark = [], ind = [];
    const put = (list, prop, value) => value && list.push(prop + ":" + value + (st.getPropertyPriority(prop) ? "!important" : ""));
    const bg = st.getPropertyValue("background-color"), image = st.getPropertyValue("background-image"), color = st.getPropertyValue("color");
    /* ถ้ากฎเดียวกันตั้งพื้นสีสด (เช่น ทอง) ให้คงสีตัวอักษรไว้ */
    const solid = bg && /rgb/.test(bg) && map(bg, darkBg) === null && !/, 0\)$/.test(bg);
    for (const [prop, v] of [["background-color", bg], ["background-image", image]]) if (v && !v.startsWith("url(")) { put(dark, prop, map(v, darkBg)); put(ind, prop, map(v, indigo)) }
    if (color) {
      if (/var\(--(brand2?|navy)\b/.test(color)) put(dark, "color", "#8ed0fb");
      else if (!solid) put(dark, "color", map(color, darkText));
      put(ind, "color", map(color, indigo));
    }
    for (const prop of BORDERS) { const v = st.getPropertyValue(prop); if (v) { put(dark, prop, map(v, darkLine)); put(ind, prop, map(v, indigo)) } }
    return [[DARK, dark], [INDIGO, ind]].filter(x => x[1].length);
  }

  const split = s => { const list = []; let depth = 0, from = 0;
    for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === "(" || c === "[") depth++; else if (c === ")" || c === "]") depth--; else if (c === "," && !depth) { list.push(s.slice(from, i)); from = i + 1 } }
    return [...list, s.slice(from)].map(x => x.trim()) };
  const prefix = (where, sel) => split(sel).map(s => /^(html|:root)/.test(s) ? where + s.replace(/^(html|:root)/, "") : where + " " + s).join(",");

  const done = new WeakSet();
  /* แทรกกฎของธีมต่อท้ายกฎต้นฉบับทันที ลำดับความสำคัญของ CSS เดิมจึงไม่เปลี่ยน */
  function walk(group) {
    let rules; try { rules = group.cssRules } catch (e) { return }
    for (let i = rules.length - 1; i >= 0; i--) {
      const rule = rules[i];
      if (done.has(rule)) continue; done.add(rule);
      if (!rule.selectorText) { if (rule.media && /print/.test(rule.media.mediaText)) continue; if (rule.cssRules && !rule.name) walk(rule); continue }
      if (rule.selectorText.startsWith(":where(:root[data-theme") || CONTENT.test(rule.selectorText)) continue;
      for (const [where, list] of variants(rule)) try { group.insertRule(prefix(where, rule.selectorText) + "{" + list.join(";") + "}", i + 1); done.add((group.cssRules)[i + 1]) } catch (e) {}
    }
  }
  let queued = 0;
  const themed = () => root.dataset.theme !== "ocean";
  const scan = () => { if (!themed() || queued) return; queued = requestAnimationFrame(() => { queued = 0; for (const s of document.styleSheets) if (s.ownerNode?.id !== "pgcss") walk(s) }) };

  function apply() {
    const theme = set.theme === "system" ? (system.matches ? "dark" : "ocean") : set.theme;
    root.dataset.theme = theme; root.dataset.hand = set.hand; root.dataset.uifont = set.font;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === "dark" ? "#0b1220" : theme === "indigo" ? "#312e81" : "#0c4a6e";
    scan();
  }
  apply();
  system.addEventListener?.("change", apply);

  addEventListener("DOMContentLoaded", () => {
    apply();
    /* บางเครื่องมือเพิ่ม CSS ตอนเปิดใช้ ต้องแปลงเพิ่มภายหลัง */
    new MutationObserver(list => { if (list.some(m => m.target.nodeName === "STYLE" || [...m.addedNodes].some(n => n.nodeName === "STYLE" || n.parentNode?.nodeName === "STYLE"))) scan() })
      .observe(root, { childList: true, subtree: true });
    const dlg = document.getElementById("display"), open = document.getElementById("mdisplay");
    if (!dlg || !open) return;
    const inputs = [...dlg.querySelectorAll("input")];
    open.addEventListener("click", () => { for (const i of inputs) i.checked = i.type === "checkbox" ? set.hand === "left" : set[i.name] === i.value; dlg.showModal() });
    dlg.addEventListener("change", e => {
      const i = e.target; if (i.type === "checkbox") set.hand = i.checked ? "left" : "right"; else set[i.name] = i.value;
      try { localStorage.setItem(KEY, JSON.stringify(set)) } catch (x) {}
      apply();
    });
  });
})();
