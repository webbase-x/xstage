"""Explicit, single-instrument VST3 configuration; no automatic plugin scanning."""
from pathlib import Path
import tkinter as tk
from tkinter import ttk, filedialog, messagebox


def edit_vst3_instrument(parent, settings, save):
    current=settings.get("vst3_instrument")
    current=current if isinstance(current,dict) else {}
    dialog=tk.Toplevel(parent)
    dialog.title("VST3 เครื่องดนตรี · ทดลองใช้")
    dialog.transient(parent)
    frame=ttk.Frame(dialog,padding=18)
    frame.pack(fill="both",expand=True)
    enabled=tk.BooleanVar(value=current.get("enabled") is True)
    path=tk.StringVar(value=str(current.get("plugin","")))
    channel=tk.StringVar(value=str(current.get("channel",0)+1))
    ttk.Checkbutton(frame,text="ใช้ VST3 แทนเครื่องดนตรี MIDI หนึ่งช่อง (ASIO)",variable=enabled).grid(row=0,column=0,columnspan=2,sticky="w")
    ttk.Entry(frame,textvariable=path,width=55).grid(row=1,column=0,columnspan=2,sticky="ew",pady=8)
    def choose(bundle):
        selected=(filedialog.askdirectory(parent=dialog) if bundle else filedialog.askopenfilename(parent=dialog,filetypes=[("VST3","*.vst3")]))
        if selected:
            path.set(selected)
    ttk.Button(frame,text="เลือกไฟล์ .vst3",command=lambda:choose(False)).grid(row=2,column=0,sticky="ew")
    ttk.Button(frame,text="เลือกโฟลเดอร์ .vst3",command=lambda:choose(True)).grid(row=2,column=1,sticky="ew")
    ttk.Label(frame,text="ช่อง MIDI (1–16)").grid(row=3,column=0,sticky="w",pady=12)
    ttk.Combobox(frame,textvariable=channel,state="readonly",values=tuple(map(str,range(1,17))),width=7).grid(row=3,column=1,sticky="w")
    ttk.Label(frame,text="ปลั๊กอินทำงานในโปรเซสแยก แต่ไม่ใช่ sandbox ด้านความปลอดภัย\n"
              "เลือกเฉพาะปลั๊กอินที่เชื่อถือได้ · ไม่ใช้ร่วมกับ ASIO สอง Deck ในรุ่นทดลอง\n"
              "หากไม่มี Native Host หรือปลั๊กอินไม่รองรับ จะใช้เสียง BASS สำรอง",
              wraplength=440).grid(row=4,column=0,columnspan=2,sticky="w",pady=8)
    def apply():
        old=settings.get("vst3_instrument")
        try:
            ch=int(channel.get())
            if not 1<=ch<=16:
                raise ValueError("ช่อง MIDI ต้องเป็น 1–16")
            value={"enabled":enabled.get(),"plugin":path.get(),"channel":ch-1}
            if enabled.get():
                from .vst3_instrument import configuration
                _,resolved=configuration({"vst3_instrument":value})
                if not messagebox.askyesno("ยืนยันปลั๊กอินที่เชื่อถือได้",
                        "อนุญาตให้เปิดปลั๊กอินนี้เมื่อเล่นเพลงถัดไป?\n"+str(resolved),
                        parent=dialog,default="no"):
                    return
                value["plugin"]=str(resolved)
            settings["vst3_instrument"]=value
            try:
                save()
            except Exception:
                if old is None:settings.pop("vst3_instrument",None)
                else:settings["vst3_instrument"]=old
                raise
        except (OSError,ValueError,TypeError) as exc:
            messagebox.showerror("VST3",str(exc),parent=dialog)
            return
        dialog.destroy()
    ttk.Button(frame,text="บันทึก",command=apply).grid(row=5,column=0,pady=8)
    ttk.Button(frame,text="ยกเลิก",command=dialog.destroy).grid(row=5,column=1,pady=8)
    dialog.grab_set()
    return dialog
