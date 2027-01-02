/* แอปที่เปิดจากหน้าจอโฮมของ iPhone/iPad สั่ง window.print() ไม่ได้ (เงียบเฉย ไม่มีข้อความ)
   จึงวาดหน้าที่จะพิมพ์เป็น PDF ด้วยตัวจัดหน้าของเบราว์เซอร์เอง แล้วเปิดเมนูแชร์ซึ่งมี “พิมพ์”
   ปุ่มพิมพ์ทุกที่สร้าง #printbox แล้วเรียก window.print() อยู่แล้ว จึงดักที่จุดเดียว */
(() => {
  "use strict";
  if (navigator.standalone !== true) return;
  const system = window.print.bind(window);
  const MM = 96 / 25.4, XHTML = "http://www.w3.org/1999/xhtml";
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
    for (const [text, base] of faces) {
      const url = /url\(\s*["']?([^"')]+)["']?\s*\)/.exec(text)?.[1];
      if (!url) continue;
      try { const data = url.startsWith("data:") ? url : await inline(new URL(url, base).href); out.push(text.replace(/src\s*:[^;}]+/, () => `src:url(${data})`)) } catch (e) { console.warn(e) }
    }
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
      else if (end < total) for (let moved = true; moved;) { moved = false; for (const [t, b] of blocks) if (t < end && b > end && t > y + height * .35) { end = t; moved = true } }
      else end = total;
      pages.push([Math.floor(y), Math.floor(end)]); y = Math.floor(end);
    }
    return pages.length ? pages : [[0, height]];
  }

  async function render(box, clone) {
    const { W, H, m } = pageOf(box), cw = W - m[1] - m[3], ch = H - m[0] - m[2];
    const css = await cssFor(clone.innerHTML);
    const frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true"); frame.tabIndex = -1;
    frame.style.cssText = `position:fixed;left:-20000px;top:0;border:0;width:${cw}px;height:${ch}px`;
    document.body.append(frame);
    try {
      const doc = frame.contentDocument;
      doc.open(); doc.write('<!doctype html><html><head><meta charset="utf-8"><style></style></head><body class="printing"></body></html>'); doc.close();
      const fixed = `${css}\nhtml,body.printing{margin:0!important;padding:0!important;width:${cw}px!important;min-width:0!important;height:auto!important;min-height:0!important;overflow:visible!important;background:#fff!important}
body.printing{display:flow-root!important;color:#17213a}body.printing>#printbox{display:block!important}`;
      doc.querySelector("style").textContent = fixed;
      doc.body.append(doc.importNode(clone, true));
      for (const img of doc.images) {
        const src = img.getAttribute("src") || "";
        if (src && !src.startsWith("data:")) { try { img.src = await inline(new URL(src, document.baseURI).href) } catch (e) { img.removeAttribute("src") } }
      }
      await Promise.all([...doc.images].map(i => i.decode().catch(() => {})));
      await doc.fonts?.ready;
      const pages = cuts(doc, doc.querySelector("#printbox"), ch), body = new XMLSerializer().serializeToString(doc.body), k = 2, out = [];
      for (const [top, bottom] of pages) {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * k}" height="${H * k}" viewBox="0 0 ${W} ${H}"><foreignObject x="${m[3]}" y="${m[0]}" width="${cw}" height="${Math.min(ch, bottom - top)}"><div xmlns="${XHTML}" style="width:${cw}px;height:${Math.min(ch, bottom - top)}px;overflow:hidden"><style><![CDATA[${fixed.replace(/]]>/g, "")}]]></style><div style="margin-top:${-top}px">${body}</div></div></foreignObject></svg>`;
        const image = new Image();
        /* ต้องเป็น data URL: ถ้าใช้ blob: ผืนผ้าใบจะถูกกันไม่ให้อ่านกลับ */
        await new Promise((ok, no) => { image.onload = ok; image.onerror = () => no(new Error("svg")); image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg) });
        const canvas = document.createElement("canvas"); canvas.width = W * k; canvas.height = H * k;
        const g = canvas.getContext("2d");
        const draw = () => { g.fillStyle = "#fff"; g.fillRect(0, 0, canvas.width, canvas.height); g.drawImage(image, 0, 0, canvas.width, canvas.height) };
        /* Safari วาดรูปและฟอนต์ที่ฝังอยู่ครบหลังรอบแรกเล็กน้อย */
        draw(); await new Promise(ok => setTimeout(ok, 250)); draw();
        out.push(jpegPage(canvas, .92));
        canvas.width = canvas.height = 1;
      }
      return { blob: makePdf(out), count: out.length };
    } finally { frame.remove() }
  }

  function offer(blob, count) {
    const label = (document.querySelector("#tabs .tab.on .tname")?.textContent || "x-stage").replace(/\.[^.]+$/, "").replace(/[\\/:*?"<>|]+/g, " ").trim() || "x-stage";
    const file = new File([blob], label + ".pdf", { type: "application/pdf" });
    const dialog = $("#wdlg"); if (dialog.open) dialog.close();
    wform("พิมพ์", [[null, "เตรียมหน้าพิมพ์แล้ว " + count + " หน้า แตะปุ่มด้านล่าง แล้วเลือก “พิมพ์” ในเมนูแชร์"]], []);
    /* ต้องแชร์จากการแตะโดยตรง จึงผูกปุ่มเอง */
    const button = (text, cls, run) => el("button", { type: "button", textContent: text, className: cls, onclick: run });
    const save = () => { dialog.close(); download(file.name, file) };
    $("#wform .row").append(button("เปิดเมนูพิมพ์", "primary", () => {
      if (!navigator.canShare?.({ files: [file] })) return save();
      navigator.share({ files: [file] }).then(() => dialog.close(), e => { if (e.name !== "AbortError") save() });
    }), button("บันทึก PDF", "", save));
  }

  let busy = false;
  window.print = () => {
    const box = document.getElementById("printbox");
    if (!box) return system();
    if (busy) return;
    busy = true;
    const clone = copy(box), real = box.cloneNode(true);
    dispatchEvent(new Event("afterprint"));
    toast("กำลังเตรียมหน้าพิมพ์…");
    render(real, clone).then(({ blob, count }) => offer(blob, count), e => { console.warn(e); walert("เตรียมหน้าพิมพ์ไม่สำเร็จ ให้เปิดแอปใน Safari แล้วกดพิมพ์อีกครั้ง") }).finally(() => busy = false);
  };
})();
