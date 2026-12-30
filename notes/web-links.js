// การเข้าใช้เว็บเป็นของเว็บและเบราว์เซอร์ เก็บเฉพาะวิธีเปิดของแต่ละ origin ในเครื่องนี้
const SiteLinks = (() => {
  "use strict";
  const key = "xstage-web-external-v1";
  function parse(raw) {
    if (typeof raw !== "string" || !/^https?:\/\//i.test(raw)) return null;
    try {
      const u = new URL(raw);
      return u.hostname && !u.username && !u.password ? u : null;
    } catch { return null }
  }
  function saved() {
    try {
      const items = JSON.parse(localStorage.getItem(key));
      if (Array.isArray(items)) return new Set(items.filter(s => typeof s === "string" && parse(s)?.origin === s));
    } catch {}
    return new Set();
  }
  function remember(origin, outside) {
    if (!origin || parse(origin)?.origin !== origin) return false;
    const sites = saved();
    if (outside) sites.add(origin); else sites.delete(origin);
    try {
      if (sites.size) localStorage.setItem(key, JSON.stringify([...sites]));
      else localStorage.removeItem(key);
      return true;
    } catch { return false }
  }
  // ไม่สร้างการ์ด/ภาพปก/ประวัติจากหน้าเข้าสู่ระบบและลิงก์ตอบกลับที่มีข้อมูลชั่วคราว
  function recordable(raw) {
    const u = parse(raw);
    if (!u || /^(?:accounts\.google\.com|login\.microsoftonline\.com|login\.live\.com)$/.test(u.hostname)) return false;
    if (/(?:^|\/)(?:sign-?in|log-?in|logout|oauth2?|authorize|callback|saml|reset-password)(?:[./]|$)/i.test(u.pathname)) return false;
    const secret = /^(?:code|token|access_token|id_token|refresh_token|auth_token|session(?:id)?|password|samlresponse|ticket|code_verifier)$/i;
    for (const q of [u.searchParams, new URLSearchParams(u.hash.slice(1).split("?").pop())])
      for (const name of q.keys()) if (secret.test(name)) return false;
    return true;
  }
  function invalid() { alert("ใช้ได้เฉพาะลิงก์ http หรือ https ที่ไม่มีชื่อผู้ใช้หรือรหัสผ่านในที่อยู่") }
  function external(raw) {
    const u = parse(raw);
    if (!u) return invalid();
    // เมื่อเบราว์เซอร์เสียสิทธิ์เปิดแท็บหลังรอคลิปบอร์ด ให้แตะลิงก์จริงได้
    if (!APP && navigator.userActivation?.isActive === false) return settings(raw);
    const a = el("a", { href: u.href, target: "_blank", rel: "noopener" });
    document.body.append(a);
    try { a.click() } finally { a.remove() }
  }
  // ตัดสินใจก่อนสร้างแท็บหรือเปลี่ยนเอกสาร ปุ่มย้อนกลับจึงไม่เปิดเว็บภายนอกซ้ำ
  function inside(raw, force = false) {
    const u = parse(raw);
    if (!u) { invalid(); return false }
    if (!force && saved().has(u.origin)) { external(raw); return false }
    if (!APP && !framed(raw)) { settings(raw); return false }
    return true;
  }
  function fromDocument(raw) {
    if (/^mailto:/i.test(raw)) {
      const a = el("a", { href: raw, rel: "noopener" });
      a.click();
      return;
    }
    goTab(raw, () => intoTab(() => go(raw)));
  }
  function update() {
    const u = !$("#web").hidden && parse(current);
    $("#sitebar").hidden = !u;
    const away = $("#siteAway");
    if (!u) { away.removeAttribute("href"); return }
    const yt = !!ytParts(u);
    $("#siteYoutube").hidden = APP || !yt;
    away.textContent = yt ? "เปิดใน YouTube ↗" : "เปิดในเบราว์เซอร์ ↗";
    away.href = u.href;
  }
  function settings(raw = "") {
    const d = $("#siteSettings"), u = parse(raw), message = $("#siteMessage"), toggle = $("#siteAlways");
    if (raw && !u) return invalid();
    const canShow = !!u && (APP || !!framed(raw));
    const failed = () => { message.textContent = "บันทึกวิธีเปิดไม่ได้ กรุณาตรวจพื้นที่เก็บข้อมูลของเบราว์เซอร์" };
    function redraw() {
      const sites = saved(), list = $("#siteList");
      toggle.checked = !!u && sites.has(u.origin);
      $("#siteInside").textContent = toggle.checked ? "เปิดใน Notes ครั้งนี้" : "เปิดใน Notes";
      list.replaceChildren();
      for (const origin of [...sites].sort()) {
        if (origin === u?.origin) continue;
        const reset = el("button", { type: "button", textContent: "คืนค่า", onclick: () => {
          if (!remember(origin, false)) return failed();
          redraw();
        } });
        reset.setAttribute("aria-label", "คืนค่า " + origin);
        list.append(el("div", {}, el("bdi", { textContent: origin }), reset));
      }
      $("#siteSaved").hidden = !list.childElementCount;
      $("#siteEmpty").hidden = !!u || sites.size > 0;
    }
    $("#siteOne").hidden = !u;
    message.textContent = APP
      ? "ลงชื่อเข้าใช้หรือสลับบัญชีบนแต่ละเว็บ เว็บที่รองรับจะจำบัญชีใน Notes บนเครื่องนี้ หากใช้เครื่องร่วมกัน ให้ออกจากระบบที่เว็บก่อนเลิกใช้"
      : "ลงชื่อเข้าใช้หรือสลับบัญชีบนแต่ละเว็บ หากเว็บไม่แสดงหรือจำบัญชีไม่ได้ ให้เปิดในเบราว์เซอร์และลงชื่อเข้าใช้ที่นั่น";
    if (u) {
      $("#siteOrigin").textContent = u.origin;
      $("#siteCannot").hidden = canShow;
      $("#siteInside").hidden = !canShow;
      $("#siteInside").onclick = () => {
        d.close();
        goTab(raw, () => intoTab(() => go(raw)), { inside: true });
      };
      $("#siteLibrary").hidden = canShow || !ytParts(u);
      $("#siteLibrary").onclick = () => { d.close(); window.XYoutube.open() };
      $("#siteOutside").href = u.href;
      $("#siteOutside").onclick = () => d.close();
      toggle.onchange = () => { if (!remember(u.origin, toggle.checked)) failed(); redraw() };
    }
    redraw();
    if (!d.open) d.showModal();
    d.scrollTop = 0;
  }
  function setup() {
    $("#siteAccount").onclick = () => settings(current);
    $("#newtab").onclick = () => { if (current) external(current) };
    $("#siteSettings").addEventListener("close", () => {
      if ($("#siteSettings").open) return;
      $("#siteOutside").removeAttribute("href");
      $("#siteInside").onclick = $("#siteAlways").onchange = null;
      $("#siteOrigin").textContent = "";
    });
  }
  return { parse, recordable, external, inside, fromDocument, update, settings, setup };
})();
