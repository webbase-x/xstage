/* แป้นพิมพ์เต็มความกว้างของแอปเอง
   iPadOS อาจย่อแป้นของเครื่องเป็นแป้นลอย และหน้าเว็บสั่งให้กลับเป็นแป้นเต็มไม่ได้
   จึงปิดแป้นของเครื่อง (inputmode="none") แล้ววาดแป้นเต็มติดขอบล่างแทน สลับกลับได้ทุกเมื่อ */
(() => {
  "use strict";
  if (APP || !(navigator.maxTouchPoints || matchMedia("(any-pointer:coarse)").matches)) return;
  const tr = s => window.T ? T(s) : s;
  const MODE = "xstage-kb", LANG = "xstage-kb-lang";
  const ipad = /iPad/.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  let full = pref(MODE, ipad ? "full" : "system") === "full";
  let thai = pref(LANG, "th") === "th", shift = false, num = false, lang = thai, field = null, timer = 0, repeat = 0, lifted = null;
  const layouts = {
    en: ["1234567890-=", "qwertyuiop[]\\", "asdfghjkl;'", "zxcvbnm,./"],
    upper: ["!@#$%^&*()_+", "QWERTYUIOP{}|", 'ASDFGHJKL:"', "ZXCVBNM<>?"],
    th: ["ๅ/-ภถุึคตจขช", "ๆไำพะัีรนยบลฃ", "ฟหกดเ้่าสวง", "ผปแอิืทมใฝ"],
    thShift: ["+๑๒๓๔ู฿๕๖๗๘๙", '๐"ฎฑธํ๊ณฯญฐ,ฅ', "ฤฆฏโฌ็๋ษศซ.", "()ฉฮฺ์?ฒฬฦ"],
    num: ["1234567890", "-/:;()฿&@\"", "[]{}#%^*+=", "_\\|~<>,.?!'"]
  };

  const style = document.createElement("style");
  style.textContent = `
#kbPad{--gap:clamp(3px,.62vw,9px);--key:clamp(40px,min(6.4dvh,7.4vw),62px);box-sizing:border-box;display:flex;flex-direction:column;gap:var(--gap);
  position:fixed;left:0;right:0;bottom:0;top:auto;width:auto;margin:0;z-index:2147483000;
  padding:8px max(8px,env(safe-area-inset-right)) max(10px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left));
  background:#d8dfed;border-top:1px solid #adb8ce;box-shadow:0 -6px 22px #15234224;text-align:center;
  -webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:none}
#kbPad[hidden]{display:none}
#kbPad.top{bottom:auto;top:0;padding-top:max(8px,env(safe-area-inset-top));box-shadow:0 6px 22px #15234224}
#kbPad>div{display:flex;gap:var(--gap);height:var(--key)}
#kbPad#kbPad button{box-sizing:border-box;flex:1 1 0;margin:0;padding:0;min-width:0;min-height:0;width:auto;height:auto;border:0;border-radius:clamp(5px,.85vw,10px);
  background:#fff;box-shadow:0 2px 0 #9aa7bf;color:#17213a;font:500 clamp(18px,2.3vw,26px)/1.3 system-ui,sans-serif;white-space:nowrap;overflow:hidden;transform:none;filter:none;touch-action:none}
#kbPad#kbPad .fn{background:#b8c5db;font-size:clamp(12px,1.7vw,19px);font-weight:600}
#kbPad#kbPad .go,#kbPad#kbPad [aria-pressed=true]{background:#2563eb;color:#fff;box-shadow:0 2px 0 #1e40af}
#kbPad#kbPad button.down{background:#fbbf24;color:#17213a;box-shadow:none;transform:translateY(2px)}
@media(max-width:600px){#kbPad{--gap:3px;--key:44px;padding-left:3px;padding-right:3px}#kbPad#kbPad button{font-size:18px}#kbPad#kbPad .fn{font-size:12px}}
@media(max-height:580px){#kbPad{--key:min(9.6dvh,44px);--gap:3px;padding-top:4px}#kbPad#kbPad button{font-size:min(5dvh,20px)}}`;
  document.head.append(style);
  const pad = document.createElement("section");
  pad.id = "kbPad"; pad.hidden = true; pad.setAttribute("aria-label", "แป้นพิมพ์เต็ม");
  document.body.append(pad);

  const TYPES = ["", "text", "search", "url", "email", "number", "tel", "password"];
  const isField = n => !!n && n.nodeType === 1 && !n.readOnly && !n.disabled &&
    (n.tagName === "TEXTAREA" || n.tagName === "INPUT" && TYPES.includes((n.getAttribute("type") || "").toLowerCase()) || n.isContentEditable);
  const typeOf = n => n.tagName === "INPUT" ? (n.getAttribute("type") || "text").toLowerCase() : "";
  const isUrl = n => n.id === "url" || typeOf(n) === "url" || n.dataset.kbim === "url";
  const lines = n => n.tagName === "TEXTAREA" || n.isContentEditable;

  /* ต้องตั้ง inputmode ก่อนช่องได้โฟกัส ไม่เช่นนั้นแป้นของเครื่องจะขึ้นมาก่อน */
  function mark(n) {
    if (!full || !isField(n)) return;
    const now = n.getAttribute("inputmode"); if (now === "none") return;
    n.dataset.kbim = now || ""; n.setAttribute("inputmode", "none");
  }
  const FIELDS = "input,textarea,[contenteditable]";
  const markIn = root => { if (root.nodeType !== 1) return; if (root.matches(FIELDS)) mark(root); for (const n of root.querySelectorAll(FIELDS)) mark(n) };
  new MutationObserver(list => { if (full) for (const m of list) m.type === "attributes" ? mark(m.target) : m.addedNodes.forEach(markIn) })
    .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["inputmode", "contenteditable"] });
  const modal0 = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function (...a) { if (full) markIn(this); return modal0.apply(this, a) };
  function unmarkAll() {
    for (const n of document.querySelectorAll("[data-kbim]")) {
      n.dataset.kbim ? n.setAttribute("inputmode", n.dataset.kbim) : n.removeAttribute("inputmode"); delete n.dataset.kbim;
    }
  }
  const focus0 = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (...a) { mark(this); return focus0.apply(this, a) };

  function draw() {
    const set = layouts[num ? "num" : lang ? (shift ? "thShift" : "th") : (shift ? "upper" : "en")];
    const key = (text, k = "type", grow = 1, cls = "", label = "") => {
      const b = document.createElement("button");
      b.type = "button"; b.tabIndex = -1; b.className = cls; b.textContent = text; b.dataset.key = k; b.style.flexGrow = grow;
      if (label) b.setAttribute("aria-label", label);
      if (k === "type") { b.dataset.value = text; b.setAttribute("data-noi18n", ""); if (/^[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]$/.test(text)) b.textContent = "◌" + text }
      if (k === "shift") b.setAttribute("aria-pressed", String(shift));
      return b;
    };
    const row = (...keys) => { const d = document.createElement("div"); d.append(...keys); return d };
    const letters = i => Array.from(set[i], c => key(c));
    const space = key("เว้นวรรค", "type", 4, "fn"); space.dataset.value = " "; space.removeAttribute("data-noi18n");
    const go = key(field && lines(field) ? "⏎" : field && (isUrl(field) || typeOf(field) === "search") ? "ไป" : "ตกลง", "enter", 1.8, "fn go", field && lines(field) ? "บรรทัดใหม่" : "");
    pad.replaceChildren(
      row(...letters(0), key("⌫", "del", 1.6, "fn", "ลบตัวอักษร")),
      row(...letters(1)),
      row(...letters(2), go),
      row(...(num ? [] : [key("⇧", "shift", 1.6, "fn", "Shift")]), ...letters(3), ...(num ? [] : [key("⇧", "shift", 1.6, "fn", "Shift")])),
      row(key(lang ? "ABC" : "ไทย", "lang", 1.4, "fn", lang ? "เปลี่ยนเป็นภาษาอังกฤษ" : "เปลี่ยนเป็นภาษาไทย"),
        key(num ? (lang ? "กขค" : "ABC") : "123", "num", 1.3, "fn", num ? "กลับไปใช้ตัวอักษร" : "ตัวเลขและสัญลักษณ์"),
        key("/"), space, key("."),
        key("←", "left", 1, "fn", "เลื่อนซ้าย"), key("→", "right", 1, "fn", "เลื่อนขวา"),
        key("แป้นระบบ", "system", 1.9, "fn", "ใช้แป้นพิมพ์ของเครื่อง"),
        key("⌄", "hide", 1.1, "fn", "ซ่อนแป้นพิมพ์")));
    for (const b of pad.querySelectorAll('[data-key="lang"] ,[data-key="num"]')) b.setAttribute("data-noi18n", "");
  }

  /* ---------- พิมพ์ลงช่อง ---------- */
  const fire = (n, type) => n.dispatchEvent(new Event(type, { bubbles: true }));
  let fresh = false, typed = "", set = "";
  /* ช่องตัวเลขไม่ยอมรับ "-" หรือ "1." ระหว่างพิมพ์ จึงจำสิ่งที่พิมพ์ไว้เองจนกลายเป็นตัวเลข */
  function number(n, next) {
    if (!/^-?\d*\.?\d*$/.test(next)) return;
    typed = next; fresh = false;
    if (next === "" || next === "-") n.value = "";
    else if (!next.endsWith(".")) n.value = next;
    set = n.value; fire(n, "input");
  }
  const sofar = n => fresh ? "" : n.value === set ? typed : n.value;
  function put(text) {
    const n = field; if (!n) return;
    if (typeOf(n) === "number") return number(n, sofar(n) + text);
    if (document.execCommand("insertText", false, text) || n.isContentEditable) return;
    n.setRangeText(text, n.selectionStart ?? n.value.length, n.selectionEnd ?? n.value.length, "end"); fire(n, "input");
  }
  function erase() {
    const n = field; if (!n) return;
    if (typeOf(n) === "number") return number(n, sofar(n).slice(0, -1));
    document.execCommand("delete");
  }
  function step(dir) {
    const n = field; if (!n) return;
    if (n.isContentEditable) return getSelection().modify?.("move", dir < 0 ? "backward" : "forward", "character");
    const a = n.selectionStart, b = n.selectionEnd; if (a === null) return;
    const at = a !== b ? (dir < 0 ? a : b) : Math.max(0, Math.min(n.value.length, a + dir));
    n.setSelectionRange(at, at);
  }
  function enter() {
    const n = field; if (!n) return;
    const init = { key: "Enter", code: "Enter", bubbles: true, cancelable: true };
    const go = n.dispatchEvent(new KeyboardEvent("keydown", init));
    if (go && lines(n)) document.execCommand(n.isContentEditable ? "insertParagraph" : "insertLineBreak");
    else if (go) {
      if (typeOf(n) === "number") fire(n, "change");
      const f = n.form, b = f && f.querySelector("button[type=submit],button:not([type]),input[type=submit]");
      if (b) b.click(); else if (f) f.requestSubmit();
    }
    n.dispatchEvent(new KeyboardEvent("keyup", init));
    if (go && !lines(n)) hide(true);
  }

  /* ---------- แสดง/ซ่อน และไม่ให้บังช่องที่กำลังพิมพ์ ---------- */
  const caret = () => {
    if (field.isContentEditable) {
      const s = getSelection(); if (s.rangeCount) { const r = s.getRangeAt(0).getBoundingClientRect(); if (r.height) return r; const n = s.anchorNode; const e = n && (n.nodeType === 1 ? n : n.parentElement); if (e && e !== field) return e.getBoundingClientRect() }
      const r = field.getBoundingClientRect(); return { top: r.top, bottom: Math.min(r.bottom, r.top + 40) };
    }
    return field.getBoundingClientRect();
  };
  function scroller(n) {
    for (let e = n; e && e !== document.body; e = e.parentElement) {
      if (e.tagName === "TEXTAREA" || e.tagName === "DIALOG") continue;
      if (/(auto|scroll)/.test(getComputedStyle(e).overflowY)) return e;
    }
    return null;
  }
  function lower() {
    if (!lifted) return;
    for (const [n, k, v] of lifted) n.style[k] = v;
    lifted = null;
  }
  const change = (n, k, v) => { lifted.push([n, k, n.style[k]]); n.style[k] = v };
  function place() {
    lower(); lifted = [];
    pad.classList.remove("top");
    const h = pad.offsetHeight, limit = innerHeight - h - 8, dialog = field.closest("dialog");
    if (dialog) { change(dialog, "bottom", h + "px"); change(dialog, "maxHeight", `calc(100dvh - ${h + 16}px)`) }
    const s = scroller(field);
    if (s && s.getBoundingClientRect().bottom > limit) change(s, "paddingBottom", h + 24 + "px");
    reveal();
  }
  function reveal() {
    if (pad.hidden || !field || pad.classList.contains("top")) return;
    const limit = pad.getBoundingClientRect().top - 8;
    let r = caret(); if (r.bottom <= limit) return;
    const s = scroller(field); if (s) { s.scrollTop += r.bottom - limit + 16; r = caret() }
    /* เลื่อนขึ้นไม่ได้แล้ว ย้ายแป้นไปไว้ด้านบน */
    if (r.bottom > limit && r.top > pad.offsetHeight + 8) pad.classList.add("top");
  }
  function show(n) {
    if (!full) return;
    const same = field === n && !pad.hidden;
    field = n; mark(n);
    if (same) return;
    const t = typeOf(n);
    num = t === "number" || t === "tel" || n.dataset.kbim === "numeric" || n.dataset.kbim === "decimal";
    lang = thai && !isUrl(n) && !["email", "password"].includes(t);
    shift = false; fresh = t === "number"; typed = set = "";
    const host = n.closest("dialog") || document.body; if (pad.parentNode !== host) host.append(pad);
    draw(); pad.hidden = false; place();
    clearInterval(timer);
    timer = setInterval(() => { if (!field || !field.isConnected || document.activeElement !== field || !field.getClientRects().length) hide() }, 300);
  }
  function hide(blur) {
    clearInterval(timer); clearTimeout(repeat); lower();
    const n = field; field = null; pad.hidden = true; pad.classList.remove("top");
    if (pad.parentNode !== document.body) document.body.append(pad);
    if (blur === true && n && document.activeElement === n) n.blur();
  }
  function mode(on) {
    full = on; setPref(MODE, on ? "full" : "system");
    if (!on) { hide(); unmarkAll() } else mark(document.activeElement);
    button.classList.toggle("on", on); button.setAttribute("aria-pressed", String(on));
  }

  function press(k, b) {
    if (k === "type") { put(b.dataset.value); if (shift) { shift = false; draw() } }
    else if (k === "del") erase();
    else if (k === "left") step(-1);
    else if (k === "right") step(1);
    else {
      if (k === "shift") shift = !shift;
      else if (k === "num") { num = !num; shift = false }
      else if (k === "lang") { lang = thai = !lang; setPref(LANG, thai ? "th" : "en"); num = shift = false }
      draw();
    }
    reveal();
  }
  /* ดักที่ window ก่อนใคร: การแตะแป้นต้องไม่ทำให้ช่องหลุดโฟกัส หรือไปปิดหน้าต่าง/เมนูที่เปิดอยู่ */
  let held = null;
  const mine = e => !pad.hidden && pad.contains(e.target);
  const release = () => { clearTimeout(repeat); if (held) held.classList.remove("down"); held = null };
  addEventListener("pointerdown", e => {
    if (!mine(e)) { touched = e.target; return mark(e.target.closest?.(FIELDS)) }
    e.preventDefault(); e.stopImmediatePropagation(); release();
    const b = e.target.closest("button"); if (!b) return;
    held = b; b.classList.add("down");
    const k = b.dataset.key;
    /* ปุ่มที่ปิดแป้นหรือปิดหน้าต่าง ทำตอนยกนิ้ว */
    if (k === "system" || k === "hide" || k === "enter") return;
    press(k, b);
    if (k === "del" || k === "left" || k === "right") repeat = setTimeout(function again() { press(k, b); repeat = setTimeout(again, 70) }, 420);
  }, true);
  addEventListener("pointerup", e => {
    const b = held; release();
    if (!mine(e)) return;
    e.stopImmediatePropagation();
    if (!b || e.target.closest("button") !== b) return;
    if (b.dataset.key === "hide") hide(true);
    else if (b.dataset.key === "enter") enter();
    else if (b.dataset.key === "system") {
      const n = field; mode(false);
      /* เรียกแป้นของเครื่องด้วยการโฟกัสใหม่ โดยไม่ให้ช่องคิดว่าแก้เสร็จแล้ว */
      if (n) { const done = n.onblur; n.onblur = null; n.blur(); focus0.call(n); n.onblur = done }
      toast(tr("ใช้แป้นของเครื่อง · เปิดแป้นเต็มได้ที่เมนู …"));
    }
  }, true);
  addEventListener("pointercancel", release, true);
  addEventListener("blur", release);
  for (const type of ["mousedown", "mouseup", "click", "dblclick", "contextmenu"])
    addEventListener(type, e => { if (mine(e)) { e.preventDefault(); e.stopImmediatePropagation() } }, true);
  for (const type of ["touchstart", "touchend"])
    addEventListener(type, e => { if (mine(e)) { if (e.cancelable) e.preventDefault(); e.stopImmediatePropagation() } }, { capture: true, passive: false });
  /* เอกสารถูกโฟกัสเองตอนเปิดไฟล์หรือกดปุ่มจัดรูปแบบ จึงขึ้นแป้นเมื่อผู้ใช้แตะในเนื้อหาเท่านั้น */
  let touched = null;
  const inside = n => !n.isContentEditable || !!touched && n.contains(touched);
  addEventListener("focusin", e => { isField(e.target) && inside(e.target) ? show(e.target) : hide() }, true);
  addEventListener("focusout", () => setTimeout(() => { if (field && document.activeElement !== field) hide() }, 30), true);
  addEventListener("click", e => { const n = document.activeElement; if (full && pad.hidden && isField(n) && (e.target === n || n.isContentEditable && n.contains(e.target))) show(n) }, true);
  /* มีแป้นพิมพ์จริงต่ออยู่: ซ่อนแป้นบนจอ แล้วพิมพ์จากแป้นจริงได้เลย */
  addEventListener("keydown", e => { if (e.isTrusted && !pad.hidden && (e.key.length === 1 || e.key === "Backspace")) { const n = field; clearInterval(timer); lower(); pad.hidden = true; field = n } }, true);
  addEventListener("resize", () => { if (!pad.hidden) place() });

  const button = document.createElement("button");
  button.type = "button"; button.id = "kbmode"; button.title = "แป้นพิมพ์เต็มความกว้าง"; button.setAttribute("aria-label", "แป้นพิมพ์เต็มความกว้าง");
  button.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6 9.8h.01M10 9.8h.01M14 9.8h.01M18 9.8h.01M8 14.5h8"/></svg><span>แป้นเต็ม</span>';
  button.classList.toggle("on", full); button.setAttribute("aria-pressed", String(full));
  button.onclick = () => { mode(!full); toast(tr(full ? "แป้นพิมพ์เต็ม: เปิด" : "แป้นพิมพ์เต็ม: ปิด")) };
  $("#more").insertBefore(button, $("#full"));
  if (full) markIn(document.body);
})();
