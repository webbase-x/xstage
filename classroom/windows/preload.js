// หน้าแอปของเราสั่งตรวจอัปเดตและเปิด/ปิดรีโมต iPad เท่านั้น เว็บภายนอกใน webview ไม่ได้รับ preload นี้
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("xstage", {
  checkUpdate: () => ipcRenderer.send("xstage-check-update"),
  remote: (on) => ipcRenderer.invoke("xstage-remote", !!on)
});
