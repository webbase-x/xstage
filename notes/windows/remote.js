// รีโมต iPad: เว็บเซิร์ฟเวอร์ในวง LAN เปิดเฉพาะเมื่อครูกดปุ่ม และต้องมีรหัสลับใน URL
const { ipcMain, webContents } = require("electron");
const http = require("http");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const QRCode = require("qrcode");

module.exports = function setupRemote(win) {
  let server = null, info = null, frame = null, frameAt = 0, frameFull = false, frameId = "";

  const addresses = () => Object.entries(os.networkInterfaces())
    .flatMap(([name, list]) => (list || []).filter((a) => a.family === "IPv4" && !a.internal && !a.address.startsWith("169.254.")).map((a) => ({ name, ip: a.address })))
    // การ์ดเสมือน (VPN, VM) ไว้ท้ายสุด
    .sort((a, b) => /virtual|vmware|vbox|hyper-v|vethernet|wsl|tailscale/i.test(a.name) - /virtual|vmware|vbox|hyper-v|vethernet|wsl|tailscale/i.test(b.name));

  const call = (msg) => win.webContents.executeJavaScript(`window.__remote(${JSON.stringify(msg)})`, true);

  // โหมดจอคอม: แตะบน iPad = เมาส์บนคอม ถ้าจุดนั้นเป็นหน้าเว็บที่เปิดอยู่ ส่งเข้าหน้าเว็บโดยตรง
  let target = null, typeInto = null;
  const unit = (n) => Math.min(1, Math.max(0, +n || 0));
  async function locate(p) {
    const [w, h] = win.getContentSize(), x = unit(p[0]) * (w - 1), y = unit(p[1]) * (h - 1);
    const web = await call({ a: "webat", x, y });
    const guest = web && web.id && webContents.fromId(web.id); // หน้าเว็บของแท็บที่แสดงอยู่
    return guest ? { wc: guest, map: (q) => [(unit(q[0]) * (w - 1) - web.x) * web.k, (unit(q[1]) * (h - 1) - web.y) * web.k] } : { wc: win.webContents, map: (q) => [unit(q[0]) * (w - 1), unit(q[1]) * (h - 1)] };
  }
  const input = (t, type, q, extra) => { const [x, y] = t.map(q); t.wc.sendInputEvent({ type, x: Math.round(x), y: Math.round(y), ...extra }); };
  let holdTimer = null;
  function drop() {
    clearTimeout(holdTimer);
    if (target && !target.wc.isDestroyed()) input(target, "mouseUp", target.last, { button: "left", clickCount: 1 });
    target = null;
  }
  const hold = () => { clearTimeout(holdTimer); holdTimer = setTimeout(drop, 8000); };
  async function control(m) {
    if (m.a === "down" && Array.isArray(m.p)) {
      drop();
      target = await locate(m.p); target.last = m.p; typeInto = target.wc;
      win.webContents.focus(); target.wc.focus();
      input(target, "mouseMove", m.p);
      input(target, "mouseDown", m.p, { button: "left", clickCount: 1 });
      hold();
      return {};
    } else if (m.a === "drag" && target && Array.isArray(m.pts)) {
      hold();
      for (const q of m.pts.filter(Array.isArray)) { target.last = q; input(target, "mouseMove", q, { button: "left", modifiers: ["leftButtonDown"] }); }
    } else if (m.a === "up" && target) {
      drop();
      await new Promise((ok) => setTimeout(ok, 60)); // รอให้การคลิกมีผลก่อน แล้วบอกเครื่องมือปัจจุบัน
      return call({ a: "ink" });
    } else if (m.a === "wheel" && Array.isArray(m.p)) {
      const t = await locate(m.p), [w, h] = win.getContentSize();
      input(t, "mouseWheel", m.p, { deltaX: Math.round((+m.dx || 0) * w), deltaY: Math.round((+m.dy || 0) * h), canScroll: true });
    } else if (m.a === "type" && typeof m.text === "string") {
      // พิมพ์ลงหน้าที่แตะล่าสุด
      const wc = typeInto && !typeInto.isDestroyed() ? typeInto : win.webContents;
      if (m.text) await wc.insertText(m.text.slice(0, 2000));
      if (m.enter) for (const type of ["keyDown", "char", "keyUp"]) wc.sendInputEvent({ type, keyCode: type === "char" ? "\r" : "Enter" });
    }
    return {};
  }

  async function shot(full) {
    if (frame && frameFull === full && Date.now() - frameAt < 100) return frame;
    let img = await win.webContents.capturePage(full ? undefined : await call({ a: "rect" }));
    if (img.isEmpty()) return null;
    if (img.getSize().width > 1280) img = img.resize({ width: 1280, quality: "good" });
    frame = img.toJPEG(60); frameAt = Date.now(); frameFull = full;
    frameId = crypto.createHash("sha1").update(frame).digest("hex").slice(0, 12);
    return frame;
  }

  function handle(token) {
    return (req, res) => {
      const send = (code, type, body, extra) => { res.writeHead(code, { ...extra, "content-type": type, "cache-control": "no-store", "referrer-policy": "no-referrer", "x-content-type-options": "nosniff" }); res.end(body); };
      const fail = () => send(500, "text/plain", "error");
      const [url, seen] = req.url.split("?");
      if (!url.startsWith(`/${token}/`)) return send(404, "text/plain", "not found");
      const route = url.slice(token.length + 2);
      if (req.method === "GET" && route === "") return win.webContents.executeJavaScript("window.xLang && window.xLang()").catch(() => "th").then((lang) => {
        const file = (name) => fs.readFileSync(path.join(__dirname, name), "utf8");
        /* หน้ารีโมตใช้ภาษาเดียวกับแอปบนคอม */
        const head = lang === "en" ? `<script>try { localStorage.setItem("xstage-lang", "en"); } catch (e) {}</script><script>${file("i18n.js")}</script>` : `<script>try { localStorage.setItem("xstage-lang", "th"); } catch (e) {}</script>`;
        send(200, "text/html; charset=utf-8", file("remote.html").replace("<title>", () => head + "<title>"));
      }, fail);
      if (req.method === "GET" && (route === "frame" || route === "screen")) return shot(route === "screen").then((b) => (b && seen !== frameId ? send(200, "image/jpeg", b, { "x-frame": frameId }) : send(204, "text/plain", "")), fail);
      if (req.method === "POST" && route === "cmd") {
        let body = "";
        req.on("data", (d) => { body += d; if (body.length > 200000) req.destroy(); });
        req.on("end", () => {
          let msg;
          try { msg = JSON.parse(body); } catch (e) { return send(400, "text/plain", "bad"); }
          (["down", "drag", "up", "wheel", "type"].includes(msg.a) ? control(msg) : call(msg)).then((out) => send(200, "application/json", JSON.stringify(out || {})), fail);
        });
        return undefined;
      }
      return send(404, "text/plain", "not found");
    };
  }

  function stop() {
    if (server) { server.close(); server.closeAllConnections(); }
    server = null; info = null; frame = null;
  }

  async function start() {
    if (!server) {
      const token = crypto.randomBytes(16).toString("hex");
      const s = http.createServer(handle(token));
      const listen = (port) => new Promise((ok, no) => { s.once("error", no); s.listen(port, "0.0.0.0", () => { s.removeListener("error", no); ok(); }); });
      // ให้ Windows เลือกพอร์ตว่างเอง พอร์ตตายตัวอาจมีโปรแกรมอื่นใช้อยู่แล้ว iPad จะไปเจอโปรแกรมนั้นแทน
      await listen(0);
      s.keepAliveTimeout = 65000; // ค่าเดิม 5 วินาที ทำให้บางคำสั่งหลุดตอนเบราว์เซอร์ใช้การเชื่อมต่อเดิม
      server = s;
      info = { token, port: s.address().port };
    }
    const links = await Promise.all(addresses().map(async (a) => {
      const link = `http://${a.ip}:${info.port}/${info.token}/`;
      return { name: a.name, link, qr: await QRCode.toDataURL(link, { width: 320, margin: 1 }) };
    }));
    return { links };
  }

  ipcMain.handle("xstage-remote", (event, on) => {
    if (event.sender !== win.webContents) return null;
    if (on) return start();
    stop();
    return null;
  });
  win.on("closed", stop);
};
