// รีโมต iPad: เว็บเซิร์ฟเวอร์ในวง LAN เปิดเฉพาะเมื่อครูกดปุ่ม และต้องมีรหัสลับใน URL
const { ipcMain } = require("electron");
const http = require("http");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const QRCode = require("qrcode");

module.exports = function setupRemote(win) {
  let server = null, info = null, frame = null, frameAt = 0;

  const addresses = () => Object.entries(os.networkInterfaces())
    .flatMap(([name, list]) => (list || []).filter((a) => a.family === "IPv4" && !a.internal && !a.address.startsWith("169.254.")).map((a) => ({ name, ip: a.address })))
    // การ์ดเสมือน (VPN, VM) ไว้ท้ายสุด
    .sort((a, b) => /virtual|vmware|vbox|hyper-v|vethernet|wsl|tailscale/i.test(a.name) - /virtual|vmware|vbox|hyper-v|vethernet|wsl|tailscale/i.test(b.name));

  const call = (msg) => win.webContents.executeJavaScript(`window.__remote(${JSON.stringify(msg)})`);

  async function shot() {
    if (frame && Date.now() - frameAt < 120) return frame;
    const r = await call({ a: "rect" });
    let img = await win.webContents.capturePage(r);
    if (img.isEmpty()) return null;
    if (img.getSize().width > 1280) img = img.resize({ width: 1280 });
    frame = img.toJPEG(60); frameAt = Date.now();
    return frame;
  }

  function handle(token) {
    return (req, res) => {
      const send = (code, type, body) => { res.writeHead(code, { "content-type": type, "cache-control": "no-store", "referrer-policy": "no-referrer", "x-content-type-options": "nosniff" }); res.end(body); };
      const fail = () => send(500, "text/plain", "error");
      const url = req.url.split("?")[0];
      if (!url.startsWith(`/${token}/`)) return send(404, "text/plain", "not found");
      const route = url.slice(token.length + 2);
      if (req.method === "GET" && route === "") return send(200, "text/html; charset=utf-8", fs.readFileSync(path.join(__dirname, "remote.html")));
      if (req.method === "GET" && route === "frame") return shot().then((b) => (b ? send(200, "image/jpeg", b) : send(204, "text/plain", "")), fail);
      if (req.method === "POST" && route === "cmd") {
        let body = "";
        req.on("data", (d) => { body += d; if (body.length > 100000) req.destroy(); });
        req.on("end", () => {
          let msg;
          try { msg = JSON.parse(body); } catch (e) { return send(400, "text/plain", "bad"); }
          call(msg).then((out) => send(200, "application/json", JSON.stringify(out || {})), fail);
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
