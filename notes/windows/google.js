// ล็อกอิน Google ของแอป Windows: Google ไม่ให้ล็อกอินในหน้าต่างแอป จึงเปิดในเบราว์เซอร์ของเครื่อง
// แล้วหน้า auth.html ส่งสิทธิ์ (อายุ 1 ชั่วโมง เฉพาะโฟลเดอร์ซ่อนของแอป) กลับมาที่เครื่องนี้เท่านั้น
const { ipcMain, shell } = require("electron");
const http = require("http");
const crypto = require("crypto");
const { en } = require("./i18n");
const AUTH = "https://webbase-x.github.io/xstage/notes/auth.html";
const PAGE = `<!doctype html><meta charset="utf-8"><title>X-Stage Notes</title><body style="font-family:sans-serif;text-align:center;padding:3em"><h2 id="m">กำลังเชื่อมต่อ…</h2><script>
const d=location.hash.slice(1);history.replaceState(null,"","/cb");
fetch("/token",{method:"POST",body:d}).then(r=>{document.getElementById("m").textContent=r.ok?"เชื่อมต่อแล้ว กลับไปที่แอป X-Stage Notes ได้เลย":"เชื่อมต่อไม่สำเร็จ ลองใหม่จากแอป"});
</script>`;

const page = (lang) => lang === "en" ? PAGE.replace(/(>|")([^<>"]*[\u0E01-\u0E5B][^<>"]*)(<|")/g, (m, a, text, b) => a + en(text) + b) : PAGE;

module.exports = function setupGoogle(win, open = (url) => shell.openExternal(url)) {
  let cancel = null;
  ipcMain.handle("xstage-google", (event) => {
    if (event.sender !== win.webContents) throw new Error("denied");
    if (cancel) cancel();
    let lang = "th";
    Promise.resolve(win.webContents.executeJavaScript && win.webContents.executeJavaScript("window.xLang && window.xLang()")).then((l) => { if (l === "en") lang = l; }).catch(() => {});
    return new Promise((resolve, reject) => {
      const state = crypto.randomBytes(18).toString("hex");
      const server = http.createServer((req, res) => {
        const port = server.address().port;
        if (req.headers.host !== `127.0.0.1:${port}`) return res.writeHead(403).end();
        if (req.method === "GET" && req.url === "/cb") return res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }), res.end(page(lang));
        if (req.method !== "POST" || req.url !== "/token") return res.writeHead(404).end();
        let body = "";
        req.on("data", (c) => { body += c; if (body.length > 8000) req.destroy(); });
        req.on("end", () => {
          const q = new URLSearchParams(body);
          if (q.get("state") !== state || !q.get("token")) return res.writeHead(400).end();
          res.writeHead(200).end("ok");
          done();
          resolve({ token: q.get("token"), expiresIn: Number(q.get("expires")) || 3600 });
          if (!win.isDestroyed()) { win.show(); win.focus(); }
        });
      });
      const timer = setTimeout(() => { done(); reject(new Error("หมดเวลารอการล็อกอิน")); }, 180000);
      function done() { clearTimeout(timer); cancel = null; setTimeout(() => server.close(), 500); }
      cancel = () => { done(); reject(new Error("ยกเลิกการล็อกอินเดิม")); };
      server.on("error", (e) => { done(); reject(e); });
      server.listen(0, "127.0.0.1", () => open(`${AUTH}#port=${server.address().port}&state=${state}`));
    });
  });
};
