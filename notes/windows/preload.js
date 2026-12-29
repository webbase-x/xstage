// หน้าแอปของเราอ่านลิงก์ในคลิปบอร์ด สั่งตรวจอัปเดตและเปิด/ปิดรีโมต iPad เท่านั้น เว็บภายนอกใน webview ไม่ได้รับ preload นี้
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("xstage", {
  clip: () => ipcRenderer.invoke("xstage-clip"),
  checkUpdate: () => ipcRenderer.send("xstage-check-update"),
  google: () => ipcRenderer.invoke("xstage-google"),
  remote: (on) => ipcRenderer.invoke("xstage-remote", !!on)
});
