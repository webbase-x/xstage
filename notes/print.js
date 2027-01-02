/* บน iPhone/iPad แอปที่เปิดจากหน้าจอโฮมสั่ง window.print() ไม่ได้ (เงียบเฉย ไม่มีข้อความ)
   จึงวาดหน้าที่จะพิมพ์เป็น PDF เอง แล้วเปิดเมนูแชร์ซึ่งมี “พิมพ์”
   ปุ่มพิมพ์ทุกที่สร้าง #printbox แล้วเรียก window.print() อยู่แล้ว จึงดักที่จุดเดียว
   ตัววาดหน้าคือ html2canvas-pro เพราะ Safari วาด foreignObject ใน SVG ผิด (ข้อความหาย) */
(() => {
  "use strict";
  /* navigator.standalone มีเฉพาะ Safari บน iPhone/iPad */
  if (!("standalone" in navigator)) return;
  const system = window.print.bind(window);
  const MM = 96 / 25.4, LIB = "vendor/html2canvas-pro.min.js";
  let lib = null;
  const load = () => lib ||= new Promise((ok, no) => {
    const s = document.createElement("script"); s.src = LIB;
    s.onload = () => ok(window.html2canvas); s.onerror = () => { lib = null; s.remove(); no(new Error("โหลดตัววาดหน้าไม่ได้ ต้องต่ออินเทอร์เน็ตครั้งแรก")) };
    document.head.append(s);
  });
  /* โหลดรอไว้ จะได้พิมพ์ได้แม้ออฟไลน์ */
  setTimeout(() => load().catch(() => {}), 5000);
  const px = v => { const n = parseFloat(v) || 0; return /mm/.test(v) ? n * MM : /cm/.test(v) ? n * 10 * MM : /pt/.test(v) ? n * 4 / 3 : n };

  /* ขนาดกระดาษและระยะขอบตาม @page ของงานนั้น ถ้าไม่ระบุใช้ค่าเดียวกับการพิมพ์ปกติ */
  function pageOf(box) {
    let W = 210 * MM, H = 297 * MM, m = [25, 20, 20, 30].map(v => v * MM);
    for (const s of box.querySelectorAll("style")) for (const [, body] of s.textContent.matchAll(/@page\s*\{([^}]*)\}/g)) {
      const size = /size\s*:\s*([^;]+)/.exec(body)?.[1].trim().split(/\s+/), mg = /margin\s*:\s*([^;]+)/.exec(body)?.[1].trim();
      if (size && /^a4$/i.test(size[0])) [W, H] = /landscape/i.test(size[1] || "") ? [297 * MM, 210 * MM] : [210 * MM, 297 * MM];
      else if (size?.length > 1) [W, H] = [px(size[0]), px(size[1])];
      if (mg) { const v = mg.split(/\s+/).map(px); m = [v[0], v[1] ?? v[0], v[2] ?? v[0], v[3] ?? v[1] ?? v[0]] }
    }
    return { W: Math.round(W), H: Math.round(H), m: m.map(Math.round) };
  }

  const dataUrl = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob) });
  const fetched = new Map();
  const inline = url => { if (!fetched.has(url)) fetched.set(url, fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.blob() }).then(dataUrl)); return fetched.get(url) };

  /* กฎ CSS ของแอปทั้งหมด กฎสำหรับการพิมพ์ใช้ทันที แบบอักษรฝังลงไปเพราะภาพ SVG โหลดไฟล์ภายนอกไม่ได้ */
  async function cssFor(html) {
    const out = [], faces = [];
    const walk = (rules, base) => {
      for (const r of rules) {
        if (r instanceof CSSFontFaceRule) faces.push([r.cssText, base]);
        else if (r instanceof CSSMediaRule && /\bprint\b/.test(r.media.mediaText)) walk(r.cssRules, base);
        else if (!(r instanceof CSSPageRule) && !(r instanceof CSSImportRule)) out.push(r.cssText);
      }
    };
    for (const sheet of document.styleSheets) { try { walk(sheet.cssRules, sheet.href || document.baseURI) } catch (e) { console.warn(e) } }
    for (const [text, base] of faces) out.push(text.replace(/url\(\s*["']?([^"')]+)["']?\s*\)/g, (all, url) => url.startsWith("data:") ? all : `url("${new URL(url, base).href}")`));
    /* ฟอนต์ที่ผู้ใช้เพิ่มเอง ฝังเฉพาะตัวที่งานนี้ใช้ */
    for (const f of window.XFonts?.list?.() || []) if (html.includes(f.family))
      out.push(`@font-face{font-family:"${f.family}";font-weight:${f.weight};font-style:${f.style};src:url(${await dataUrl(new Blob([f.buf], { type: "font/ttf" }))})}`);
    return out.join("\n");
  }

  /* สำเนาของงานที่จะพิมพ์ ทำทันที เพราะผู้เรียกจะลบของจริงเมื่อได้ afterprint */
  function copy(box) {
    const clone = box.cloneNode(true), from = box.querySelectorAll("canvas"), to = clone.querySelectorAll("canvas");
    from.forEach((c, i) => {
      const img = document.createElement("img");
      for (const a of to[i].attributes) img.setAttribute(a.name, a.value);
      img.setAttribute("width", c.getAttribute("width") || c.width);
      try { img.src = c.toDataURL() } catch (e) { console.warn(e) }
      to[i].replaceWith(img);
    });
    clone.querySelectorAll("video,audio,iframe,script").forEach(n => n.remove());
    return clone;
  }

  /* จุดตัดหน้า: ไม่ตัดกลางบรรทัด รูป หรือแถวตาราง และทำตามตัวแบ่งหน้าที่งานกำหนด */
  function cuts(doc, root, height) {
    const blocks = [], forced = [], range = doc.createRange(), win = doc.defaultView;
    const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n; (n = walker.nextNode());) { if (!n.data.trim() || n.parentElement.closest("style")) continue; range.selectNodeContents(n); for (const r of range.getClientRects()) blocks.push([r.top, r.bottom]) }
    for (const n of root.querySelectorAll("*")) {
      const r = n.getBoundingClientRect(); if (!r.height) continue;
      if (/^(IMG|svg|TR|HR)$/.test(n.nodeName) && r.height < height) blocks.push([r.top, r.bottom]);
      const s = win.getComputedStyle(n);
      if (s.breakAfter === "page" || s.pageBreakAfter === "always") forced.push(r.bottom);
      if (s.breakBefore === "page" || s.pageBreakBefore === "always") forced.push(r.top);
    }
    forced.sort((a, b) => a - b);
    const total = Math.ceil(root.getBoundingClientRect().bottom), pages = [];
    for (let y = 0; y < total - 2 && pages.length < 60;) {
      let end = y + height;
      const stop = forced.find(f => f > y + 2 && f <= end + 1);
      if (stop !== undefined) end = stop;
      else if (end < total) {
        const full = end;
        for (let moved = true; moved;) { moved = false; for (const [t, b] of blocks) if (t < end && b > end && t > y + height * .35) { end = t; moved = true } }
        if (end < full) end -= 2; /* วรรณยุกต์ของบรรทัดถัดไปสูงเกินกรอบบรรทัด จึงตัดเผื่อขึ้นเล็กน้อย */
      } else end = total;
      pages.push([Math.floor(y), Math.floor(end)]); y = Math.floor(end);
    }
    return pages.length ? pages : [[0, height]];
  }

  const within = (promise, ms) => Promise.race([promise, new Promise(ok => setTimeout(ok, ms))]);
  async function render(box, clone, progress) {
    const { W, H, m } = pageOf(box), cw = W - m[1] - m[3], ch = H - m[0] - m[2];
    const html2canvas = await load(), css = await cssFor(clone.innerHTML);
    const frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true"); frame.tabIndex = -1;
    frame.style.cssText = `position:fixed;left:-20000px;top:0;border:0;width:${cw}px;height:${ch}px`;
    document.body.append(frame);
    try {
      const doc = frame.contentDocument;
      doc.open(); doc.write('<!doctype html><html><head><meta charset="utf-8"><style></style></head><body class="printing"></body></html>'); doc.close();
      doc.querySelector("style").textContent = `${css}\nhtml,body.printing{margin:0!important;padding:0!important;width:${cw}px!important;min-width:0!important;height:auto!important;min-height:0!important;overflow:visible!important;background:#fff!important}
body.printing{display:flow-root!important;color:#17213a}body.printing>#printbox{display:block!important}`;
      doc.body.append(doc.importNode(clone, true));
      /* รูปหรือฟอนต์ที่โหลดไม่เสร็จต้องไม่ทำให้ค้าง */
      await within(Promise.all([...doc.images].map(i => i.decode().catch(() => {}))), 8000);
      await within(Promise.resolve(doc.fonts?.ready), 6000);
      const root = doc.querySelector("#printbox"), pages = cuts(doc, root, ch), top0 = root.getBoundingClientRect().top, out = [];
      for (const [i, [top, bottom]] of pages.entries()) {
        progress(i + 1, pages.length);
        const part = await html2canvas(root, { scale: 2, backgroundColor: "#ffffff", logging: false, useCORS: true, x: 0, y: top - top0, width: cw, height: Math.max(1, Math.min(ch, bottom - top)), windowWidth: cw, windowHeight: Math.max(ch, Math.ceil(root.scrollHeight)) });
        const canvas = document.createElement("canvas"); canvas.width = W * 2; canvas.height = H * 2;
        const g = canvas.getContext("2d");
        g.fillStyle = "#fff"; g.fillRect(0, 0, canvas.width, canvas.height); g.drawImage(part, m[3] * 2, m[0] * 2);
        out.push(jpegPage(canvas, .92));
        canvas.width = canvas.height = part.width = part.height = 1;
      }
      return { blob: makePdf(out), count: out.length };
    } finally { frame.remove() }
  }

  /* กล่องเดียวใช้ทั้งบอกความคืบหน้าและปุ่มพิมพ์ */
  function say(text) { const dialog = $("#wdlg"); if (dialog.open) dialog.close(); wform("พิมพ์", [[null, text]], []) }

  function offer(blob, count) {
    const label = (document.querySelector("#tabs .tab.on .tname")?.textContent || "x-stage").replace(/\.[^.]+$/, "").replace(/[\\/:*?"<>|]+/g, " ").trim() || "x-stage";
    const file = new File([blob], label + ".pdf", { type: "application/pdf" });
    const dialog = $("#wdlg"); say("เตรียมหน้าพิมพ์แล้ว " + count + " หน้า แตะปุ่มด้านล่าง แล้วเลือก “พิมพ์” ในเมนูแชร์");
    /* ต้องแชร์จากการแตะโดยตรง จึงผูกปุ่มเอง */
    const button = (text, cls, run) => el("button", { type: "button", textContent: text, className: cls, onclick: run });
    const save = () => { dialog.close(); download(file.name, file) };
    $("#wform .row").append(button("เปิดเมนูพิมพ์", "primary", () => {
      if (!navigator.canShare?.({ files: [file] })) return save();
      navigator.share({ files: [file] }).then(() => dialog.close(), e => { if (e.name !== "AbortError") save() });
    }), button("บันทึก PDF", "", save));
  }

  let job = 0;
  window.print = () => {
    const box = document.getElementById("printbox");
    if (!box) return system();
    const clone = copy(box), real = box.cloneNode(true), mine = ++job;
    dispatchEvent(new Event("afterprint"));
    say("กำลังเตรียมหน้าพิมพ์…");
    /* ผู้ใช้ปิดกล่องไปแล้ว หรือสั่งพิมพ์ใหม่ = เลิกงานเก่า */
    const dialog = $("#wdlg"), dropped = () => mine !== job || !dialog.open;
    const progress = (i, n) => { if (dropped()) throw new Error("dropped"); const line = $("#wform").querySelector("p"); if (line) line.textContent = "กำลังเตรียมหน้าพิมพ์ " + i + " / " + n };
    let timer;
    Promise.race([render(real, clone, progress), new Promise((_, no) => timer = setTimeout(no, 120000, new Error("ใช้เวลานานเกินไป")))])
      .then(({ blob, count }) => { if (!dropped()) offer(blob, count) }, e => {
        if (dropped()) return;
        console.warn(e); dialog.close(); walert("เตรียมหน้าพิมพ์ไม่สำเร็จ: " + String(e?.message || e).slice(0, 120));
      }).finally(() => clearTimeout(timer));
  };
})();
