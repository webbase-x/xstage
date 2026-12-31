// อัปเดตจาก GitHub Release ของ X-Stage: ถามก่อนดาวน์โหลดและก่อนติดตั้งทุกครั้ง
const { app, dialog } = require("electron");
const { autoUpdater } = require("electron-updater");
const { en } = require("./i18n");

module.exports = function setupUpdater(win) {
  let manual = false, busy = false;
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  const ask = async (options) => {
    const lang = await win.webContents.executeJavaScript("window.xLang && window.xLang()").catch(() => "th");
    if (lang === "en") options = { ...options, message: en(options.message), detail: options.detail && en(options.detail), buttons: options.buttons && options.buttons.map((b) => en(b)) };
    return dialog.showMessageBox(win, { title: "X-Stage Notes", ...options });
  };
  const fail = () => {
    win.setProgressBar(-1);
    if (manual) ask({ message: "ตรวจหรือดาวน์โหลดอัปเดตไม่สำเร็จ", detail: "ตรวจการเชื่อมต่ออินเทอร์เน็ตแล้วลองใหม่" });
    busy = false;
  };
  autoUpdater.on("error", fail);
  autoUpdater.on("update-not-available", () => {
    if (manual) ask({ message: "เป็นรุ่นล่าสุดแล้ว (" + app.getVersion() + ")" });
    busy = false;
  });
  autoUpdater.on("update-available", async (info) => {
    const { response } = await ask({ message: "มีรุ่นใหม่ " + info.version, detail: "ดาวน์โหลดตอนนี้ไหม ระหว่างดาวน์โหลดยังใช้งานต่อได้", buttons: ["ดาวน์โหลด", "ภายหลัง"], defaultId: 0, cancelId: 1 });
    if (response === 0) { manual = true; autoUpdater.downloadUpdate().catch(() => {}); } else busy = false;
  });
  autoUpdater.on("download-progress", (p) => win.setProgressBar(p.percent / 100));
  autoUpdater.on("update-downloaded", async () => {
    win.setProgressBar(-1);
    /* ระหว่างอัดเสียงหรือวิดีโอ ไม่ถามให้ปิดแอป */
    if (await win.webContents.executeJavaScript("!!(window.XMic && window.XMic.recording())").catch(() => false)) {
      busy = false; await ask({ message: "ดาวน์โหลดรุ่นใหม่แล้ว", detail: "กำลังอัดเสียงอยู่ จึงยังไม่ติดตั้ง หยุดอัดแล้วกด ตรวจหาอัปเดต อีกครั้ง" }); return;
    }
    const { response } = await ask({ message: "ดาวน์โหลดเสร็จแล้ว", detail: "ปิดแอปและติดตั้งรุ่นใหม่ตอนนี้ไหม ลายเส้นบนกระดานจะหาย", buttons: ["ติดตั้งและเปิดใหม่", "ภายหลัง"], defaultId: 0, cancelId: 1 });
    if (response === 0) autoUpdater.quitAndInstall(); else busy = false;
  });
  return (byUser) => {
    if (!app.isPackaged) return;
    if (busy) { if (byUser) ask({ message: "กำลังอัปเดตอยู่" }); return; }
    busy = true; manual = byUser;
    autoUpdater.checkForUpdates().catch(() => {});
  };
};
