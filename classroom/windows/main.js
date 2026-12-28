const { app, dialog, ipcMain, BrowserWindow, Menu, session, shell } = require("electron");
const path = require("path");
const isWeb = (u) => /^https?:\/\//i.test(u) || u === "about:blank";

// ใช้โฟลเดอร์ข้อมูลเดิม รายชื่อและคะแนนจะไม่หายหลังเปลี่ยนชื่อแอป
app.setPath("userData", path.join(app.getPath("appData"), "X-Stage Classroom"));

// เปิดหน้าต่างแคสของ Windows ด้วยการกด Win+K (คำสั่งคงที่ ไม่รับข้อความจากหน้าเว็บ)
const childProcess = require("child_process");
const WIN_K = [
  "$k = Add-Type -Name K -Namespace X -PassThru -MemberDefinition '[DllImport(\\\"user32.dll\\\")] public static extern void keybd_event(byte v, byte s, uint f, UIntPtr e);'",
  "$k::keybd_event(0x5B,0,0,[UIntPtr]::Zero)",
  "$k::keybd_event(0x4B,0,0,[UIntPtr]::Zero)",
  "$k::keybd_event(0x4B,0,2,[UIntPtr]::Zero)",
  "$k::keybd_event(0x5B,0,2,[UIntPtr]::Zero)"
].join("; ");
function openCast() {
  const script = Buffer.from(WIN_K.replace(/\\"/g, '"'), "utf16le").toString("base64");
  childProcess.execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-EncodedCommand", script], { windowsHide: true }, (error) => {
    if (error) dialog.showMessageBox({ message: "เปิดหน้าต่างแคสอัตโนมัติไม่ได้", detail: "กดปุ่ม Windows + K บนแป้นพิมพ์" });
  });
}

app.on("web-contents-created", (_e, contents) => {
  // หน้าเว็บภายนอก: ไม่มีสิทธิ์ Node, เปิดได้เฉพาะ http/https
  contents.on("will-attach-webview", (event, prefs, params) => {
    delete prefs.preload;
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
  session.fromPartition("classroom").setPermissionRequestHandler((_wc, permission, done) => done(permission === "fullscreen"));
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({ width: 1366, height: 768, title: "X-Stage Board", webPreferences: { webviewTag: true, preload: path.join(__dirname, "preload.js") } });
  // ตั้งหลังสร้างหน้าต่างแล้ว ถ้าตั้งใน web-contents-created ค่าจะไม่ถูกใช้
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isWeb(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  ipcMain.on("xstage-cast", (event) => { if (event.sender === win.webContents) openCast(); });
  win.maximize();
  win.loadFile(path.join(__dirname, "index.html"));
});
app.on("window-all-closed", () => app.quit());
