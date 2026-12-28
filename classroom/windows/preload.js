// หน้าแอปของเราสั่งตรวจอัปเดตได้อย่างเดียว เว็บภายนอกใน webview ไม่ได้รับ preload นี้
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("xstage", { checkUpdate: () => ipcRenderer.send("xstage-check-update") });
