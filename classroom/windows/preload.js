// ให้หน้าแอปของเราสั่งแคสได้อย่างเดียว เว็บภายนอกใน webview ไม่ได้รับ preload นี้
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("xstage", { cast: () => ipcRenderer.send("xstage-cast") });
