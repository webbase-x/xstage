const { app, BrowserWindow, ipcMain, Menu, session, shell, clipboard } = require("electron");
const setupUpdater = require("./updater");
const setupRemote = require("./remote");
const setupGoogle = require("./google");
const path = require("path");
const sitePartition = "persist:classroom";
const isWeb = (u) => /^https?:\/\//i.test(u) || u === "about:blank";

// ใช้โฟลเดอร์ข้อมูลเดิม รายชื่อและคะแนนจะไม่หายหลังเปลี่ยนชื่อแอป
app.setPath("userData", path.join(app.getPath("appData"), "X-Stage Classroom"));

app.on("web-contents-created", (_e, contents) => {
  // หน้าเว็บภายนอก: ไม่มีสิทธิ์ Node, เปิดได้เฉพาะ http/https
  contents.on("will-attach-webview", (event, prefs, params) => {
    delete prefs.preload;
    prefs.partition = sitePartition;
    prefs.nodeIntegration = false;
    prefs.contextIsolation = true;
    prefs.sandbox = true;
    if (!isWeb(params.src || "about:blank")) event.preventDefault();
  });
  if (contents.getType() === "webview") {
    contents.setWindowOpenHandler(({ url }) => {
      if (isWeb(url)) contents.loadURL(url).catch(() => {});
      return { action: "deny" };
    });
    contents.on("will-navigate", (event, url) => { if (!isWeb(url)) event.preventDefault(); });
  } else {
    contents.on("will-navigate", (event) => event.preventDefault());
  }
});

app.whenReady().then(() => {
  // ไม่ให้เว็บภายนอกใช้กล้อง ไมค์ ตำแหน่ง หรือการแจ้งเตือน
  // ทุกแท็บใช้โปรไฟล์เว็บถาวรของเครื่องเดียวกัน แยกจากข้อมูลของตัว Notes
  const sites = session.fromPartition(sitePartition);
  sites.setPermissionCheckHandler((_wc, permission) => permission === "fullscreen");
  sites.setPermissionRequestHandler((_wc, permission, done) => done(permission === "fullscreen"));
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({ width: 1366, height: 768, title: "X-Stage Notes+", webPreferences: { webviewTag: true, backgroundThrottling: false, preload: path.join(__dirname, "preload.js") } });
  // วิดีโอสดให้ iPad: จับภาพเฉพาะเนื้อหาของหน้าแอปเราเอง ไม่ใช่ทั้งจอคอม
  session.defaultSession.setDisplayMediaRequestHandler((request, done) => {
    if (request.frame === win.webContents.mainFrame) done({ video: win.webContents.mainFrame });
    else done({});
  });
  const checkUpdate = setupUpdater(win);
  setupRemote(win);
  setupGoogle(win);
  ipcMain.handle("xstage-clip", (event) => (event.sender === win.webContents ? clipboard.readText().slice(0, 4000) : ""));
  ipcMain.handle("xstage-disk", async (event) => {
    if (event.sender !== win.webContents) return null;
    const s = await require("fs").promises.statfs(app.getPath("userData"));
    return { free: s.bavail * s.bsize, total: s.blocks * s.bsize };
  });
  ipcMain.on("xstage-check-update", (event) => { if (event.sender === win.webContents) checkUpdate(true); });
  win.webContents.once("did-finish-load", () => setTimeout(() => checkUpdate(false), 5000));
  // ตั้งหลังสร้างหน้าต่างแล้ว ถ้าตั้งใน web-contents-created ค่าจะไม่ถูกใช้
  win.webContents.setWindowOpenHandler(({ url, frameName }) => {
    // หน้าต่างจอฉายของแอปเอง (หน้าเปล่า หน้าหลักเป็นผู้วาดภาพลงไป)
    if (frameName === "xstage-screen" && url === "about:blank") return { action: "allow", overrideBrowserWindowOptions: { title: "X-Stage Notes+", autoHideMenuBar: true, backgroundColor: "#000000", width: 1024, height: 720 } };
    if (isWeb(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.maximize();
  win.loadFile(path.join(__dirname, "index.html"));
});
app.on("window-all-closed", () => app.quit());
