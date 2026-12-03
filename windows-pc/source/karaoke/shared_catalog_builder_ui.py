"""Windows PC menu for locally rebuilding the shared Karaoke PC/Online SQLite."""
from __future__ import annotations

import threading
import tkinter as tk
from tkinter import ttk, messagebox, filedialog
from pathlib import Path

from . import shared_catalog_builder as builder
from .library_setup import remembered_drive_root, drive_library, remember_drive_library


def open_builder(app, initial_root=None, *, parent=None):
    if parent is None:
        from .catalog_window import open_song_management
        return open_song_management(app, 'build', initial_root)
    panel = parent.winfo_toplevel()
    frame = ttk.Frame(parent, padding=24)
    frame.pack(fill="both", expand=True)
    ttk.Label(frame, text="สร้างฐานใหม่สำหรับ PC / Online",
              font=("Leelawadee UI", 17, "bold")).pack(anchor="w")
    ttk.Label(frame, text="ไฟล์เพลงอยู่ที่ใดก็ได้ · ฐานหลัก PC อยู่ในโฟลเดอร์ติดตั้ง DB/songs.sqlite3",
              style="Muted.TLabel").pack(anchor="w", pady=(6, 15))
    row = ttk.Frame(frame)
    row.pack(fill="x", pady=(2, 12))
    saved_root = remembered_drive_root(app.settings)
    folder = tk.StringVar(value=str(initial_root or app.settings.get("catalog_source") or saved_root))
    target = tk.StringVar(value=saved_root)
    ttk.Label(row, text="ต้นทางเพลง").pack(side="left", padx=(0, 8))
    ttk.Entry(row, textvariable=folder, state="readonly", width=20).pack(side="left", fill="x", expand=True, padx=(0, 8))
    def select():
        name = filedialog.askdirectory(parent=panel, title="เลือกโฟลเดอร์คลังเพลง",
                                       initialdir=folder.get() or str(Path.home()))
        if name and not state["busy"]:
            set_source(name)
    ttk.Button(row, text="เปลี่ยนต้นทางเพลง…", command=select).pack(side="left")
    target_row = ttk.Frame(frame)
    target_row.pack(fill="x", pady=(0, 8))
    ttk.Label(target_row, text="สำเนา DB Online").pack(side="left", padx=(0, 8))
    ttk.Entry(target_row, textvariable=target, state="readonly", width=20).pack(side="left", fill="x", expand=True)
    def change_target():
        if state["busy"] or getattr(app, "_shared_build_busy", False):
            return
        chosen = filedialog.askdirectory(parent=panel, title="เปลี่ยนโฟลเดอร์หลัก Google Drive", initialdir=target.get() or str(Path.home()), mustexist=True)
        if chosen:
            try:
                _, root = remember_drive_library(app, chosen)
                target.set(str(root))
                state["approved"] = None
            except (ValueError, OSError) as exc:
                status.set(str(exc))
    ttk.Button(target_row, text="เปลี่ยนคลัง…", command=change_target).pack(side="left", padx=(8, 0))

    ttk.Label(frame, text="ฐานหลัก PC: " + str(Path(getattr(app, "home", app.data_dir)) / "DB" / "songs.sqlite3"), style="Muted.TLabel", wraplength=640).pack(anchor="w", pady=5)
    full_verify = tk.BooleanVar(value=False)
    ttk.Checkbutton(frame, text="ตรวจแพ็กเกจใหม่ทั้งหมด (ช้ากว่า)", variable=full_verify).pack(anchor="w")
    status = tk.StringVar(value="เลือกต้นทางเพลง แล้วสร้างฐาน PC · คัดลอกฐานไป Drive ได้ภายหลัง")
    ttk.Label(frame, textvariable=status, style="Muted.TLabel",
              wraplength=860).pack(fill="x", pady=8)
    progress = ttk.Progressbar(frame, mode="determinate", maximum=100)
    progress.pack(fill="x", pady=(7, 16))
    state = {"busy": False, "approved": None, "closed": False}
    stop = threading.Event()
    buttons = ttk.Frame(frame)
    buttons.pack(fill="x", pady=(4, 10))

    def update(info, message):
        if state["closed"]:
            return
        def paint():
            if state["closed"]:
                return
            total = info.get("total") or 0
            if total:
                progress.configure(value=min(100, info.get("scanned", 0) * 100 / total))
            status.set(message + " · " + str(info.get("scanned", 0)) + " / " +
                       str(total) + " · พร้อม " + str(info.get("accepted", 0)) +
                       " · MIDI ซ้ำ " + str(info.get("duplicates", 0)) + " · ใช้ผลเดิม " + str(info.get("reused", 0)))
        try:
            app.after(0, paint)
        except RuntimeError:
            pass

    def submit(publish):
        if state["busy"] or getattr(app, "_shared_build_busy", False) or getattr(app, "scanning", False) or getattr(getattr(app, "duplicate_review_window", None), "busy", False):
            return
        requested = folder.get().strip()
        if not requested:
            status.set("กรุณาเลือกโฟลเดอร์ต้นทางเพลงก่อน")
            return
        try:
            source = Path(requested).resolve(strict=True)
            if not source.is_dir():
                raise ValueError("ไม่พบโฟลเดอร์ต้นทางเพลง")
            # The selected source and the Online destination are independent.
            if (source / "SONGS").is_dir():
                source = source / "SONGS"
            root = Path(app.home).resolve(strict=True)
            # Retain paths relative to SONGS if user chose the shared root.
            source = source.resolve(strict=True)
        except (ValueError, OSError) as exc:
            status.set(str(exc))
            return
        if publish and not messagebox.askyesno(
                "สร้างฐาน SQLite สำหรับ PC / Web / APK",
                "สร้างฐานร่วมจากเพลงที่เลือกใน App/DB เท่านั้น\n"
                "ไม่คัดลอกเพลงหรือเชื่อม Google Drive\nเปิดโปรแกรมใหม่เพื่อใช้ฐานที่สร้าง",
                parent=panel, default="no"):
            return
        selected_library = root
        selected_source = source
        verify_all = full_verify.get()
        state["busy"] = True
        app._shared_build_busy = True
        stop.clear()
        inspect.configure(state="disabled")
        confirm.configure(state="disabled")
        cancel.configure(state="normal")
        status.set("กำลังตรวจ XMID/XSK2/KAR/MIDI+JSON ใน SONGS…")
        def work():
            error = None
            try:
                result = builder.build(selected_library, progress=update, cancel=stop,
                                       publish=publish, cache_dir=Path(app.data_dir) / "index-cache",
                                       full_verify=verify_all, deduplicate=not publish,
                                       source_songs=selected_source, local_only=True)
                result["root"] = str(selected_library)
            except Exception as exc:
                result, error = None, str(exc)
            def finish():
                app._shared_build_busy = False
                if state["closed"]:
                    return
                state["busy"] = False
                inspect.configure(state="normal")
                confirm.configure(state="normal")
                cancel.configure(state="disabled")
                if error:
                    state["approved"] = None
                    status.set("ไม่สำเร็จ · "+error+" · เก็บต้นฉบับและงานที่บันทึกแล้วไว้")
                    return
                summary = (" · ใหม่ " + str(result.get("added", 0)) +
                           " · เปลี่ยน " + str(result.get("changed", 0)) +
                           " · ย้าย " + str(result.get("moved", 0)) +
                           " · ไม่พบ " + str(result.get("removed", 0)) +
                           " · เดิม " + str(result.get("unchanged_files", 0)))
                if not publish:
                    state["approved"] = requested
                    confirm.configure(state="normal" if result["accepted"] else "disabled")
                    status.set("พร้อม "+str(result["accepted"])+" เพลง · MIDI ซ้ำ "+
                        str(result["duplicates"])+" · ยังไม่มี Drive File ID "+
                        str(result["pending_drive_ids"])+" รายการ"+summary+" · กดยืนยันสร้างฐาน")
                else:
                    state["approved"] = None
                    app.settings["pending_online_master"] = {
                        "root": result["root"], "generation": result["generation"],
                        "source_songs": str(selected_source), "local_only": True}
                    app.settings.pop("pending_pc_only", None)
                    app.save_settings()
                    app.settings["catalog_source"] = requested
                    app.save_settings()
                    messagebox.showinfo("สร้างฐานเพลงสำเร็จ",
                        "ฐาน PC พร้อมแล้ว · ไม่ได้ส่งไป Drive" +
                        "\nเปิดโปรแกรมใหม่เพื่อใช้งานฐานหลักใน DB/songs.sqlite3",
                        parent=panel)
                    status.set(("ฐาน SQLite ไม่เปลี่ยนแปลง " if result.get("unchanged") else "อัปเดต SQLite สำเร็จ ")+str(result["accepted"]) +
                               " เพลง" + summary +
                               " · เปิดโปรแกรมใหม่เพื่อใช้ฐาน PC")
                    if getattr(app, "shared_drive_mode", False):
                        try:
                            app.refresh_library()
                            app.refresh_queue()
                        except (OSError, ValueError):
                            pass
            try:
                app.after(0, finish)
            except RuntimeError:
                pass
        threading.Thread(target=work, daemon=True,
                         name="xstage-shared-sqlite-pc-build").start()

    inspect = ttk.Button(buttons, text="ตรวจเพลงซ้ำจากต้นทาง", command=lambda: submit(False))
    inspect.pack(side="left", padx=(0, 10))
    confirm = ttk.Button(buttons, text="สร้าง/อัปเดตฐาน PC",
                         command=lambda: submit(True))
    confirm.pack(side="left", padx=(0, 10))
    cancel = ttk.Button(buttons, text="หยุดอย่างปลอดภัย",
                        command=stop.set, state="disabled")
    cancel.pack(side="left")
    def migrate_existing():
        if state["busy"] or getattr(app, "_shared_build_busy", False) or getattr(app, "scanning", False):
            return
        source_db = filedialog.askopenfilename(parent=panel, title="เลือกฐาน PC เดิม",
            initialdir=str(Path(app.home) / "DB"), filetypes=[("SQLite", "*.sqlite3"), ("All files", "*.*")])
        if not source_db:
            return
        source = Path(folder.get())
        if (source / "SONGS").is_dir():
            source = source / "SONGS"
        if not source.is_dir() or source.name.casefold() != "songs":
            status.set("เลือกโฟลเดอร์ SONGS ของคลังที่ใช้งานก่อน")
            return
        output = filedialog.asksaveasfilename(parent=panel, title="บันทึกฐานร่วมเป็นไฟล์ใหม่",
            defaultextension=".sqlite3", initialfile="songs-shared.sqlite3",
            filetypes=[("SQLite", "*.sqlite3")])
        if not output:
            return
        if not messagebox.askyesno("แปลงฐานเดิม",
                "ใช้ข้อมูลชื่อเพลงและรหัสเดิม ไม่สแกนโฟลเดอร์หรือถอด MIDI ใหม่\n"
                "อ่านเฉพาะไฟล์ XMID ตามรายการเดิมเพื่อยืนยันขนาดและ MD5\n"
                "สร้างไฟล์ใหม่เท่านั้น ไม่แทนที่ฐานที่กำลังใช้งาน",
                parent=panel, default="no"):
            return
        state["busy"] = True
        app._shared_build_busy = True
        stop.clear()
        for button in (inspect, confirm, migrate_button, export_button, sync_button, import_button):
            button.configure(state="disabled")
        cancel.configure(state="normal")
        status.set("กำลังแปลงรายการเพลงเดิมเป็น SQLite ร่วม…")
        def worker():
            from .local_catalog_migration import migrate
            try:
                result = migrate(source_db, source, output, progress=update, cancel=stop)
                message = "สร้างสำเนาฐานร่วม " + str(result["accepted"]) + " เพลง: " + result["database"]
            except Exception as exc:
                message = "ไม่สำเร็จ · " + str(exc)
            def done():
                app._shared_build_busy = False
                state["busy"] = False
                if not state["closed"]:
                    for button in (inspect, confirm, migrate_button, export_button, sync_button, import_button):
                        button.configure(state="normal")
                    cancel.configure(state="disabled")
                    status.set(message)
            try:
                app.after(0, done)
            except RuntimeError:
                pass
        threading.Thread(target=worker, daemon=True, name="xstage-catalog-migration").start()

    migrate_button = ttk.Button(buttons, text="แปลงฐาน XMID เดิม", command=migrate_existing)
    migrate_button.pack(side="left", padx=(8, 0))

    def export_database():
        if state["busy"] or getattr(app, "_shared_build_busy", False) or getattr(app, "scanning", False):
            return
        if app.settings.get("pending_online_master"):
            status.set("เปิดโปรแกรมใหม่เพื่อใช้ฐานที่เพิ่งสร้างก่อนคัดลอก")
            return
        if not target.get():
            change_target()
        try:
            _, root = drive_library(target.get(), explicit=True, remembered=target.get())
            destination = root / "DB" / "songs.sqlite3"
            overwrite = destination.exists()
            if not messagebox.askyesno("คัดลอกฐาน PC ไป Online",
                    "ตรวจสอบเพลงใน SONGS แล้วคัดลอกฐาน PC ไปยังคลังที่เลือก\n"
                    "หากมีฐานเดิม ระบบจะสำรองก่อนแทนที่\n" + str(destination),
                    parent=panel, default="no"):
                return
        except (ValueError, OSError) as exc:
            status.set(str(exc))
            return
        state["busy"] = True
        app._shared_build_busy = True
        stop.clear()
        inspect.configure(state="disabled")
        confirm.configure(state="disabled")
        export_button.configure(state="disabled")
        cancel.configure(state="normal")
        status.set("กำลังตรวจและคัดลอกฐาน SQLite ไป Google Drive…")
        def worker():
            from .local_master import export_portable
            try:
                unchanged = []
                result = export_portable(app.home, root, overwrite=overwrite, cancel=stop,
                                         on_unchanged=lambda: unchanged.append(True))
                message = ("ฐาน SQLite เหมือนเดิม · ไม่ส่งซ้ำ: " if unchanged else
                           "คัดลอกฐานสำเร็จ · รอ Google Drive ซิงก์: ") + str(result)
            except Exception as exc:
                message = "ไม่สำเร็จ · " + str(exc)
            def done():
                app._shared_build_busy = False
                state["busy"] = False
                if not state["closed"]:
                    inspect.configure(state="normal")
                    confirm.configure(state="normal")
                    export_button.configure(state="normal")
                    cancel.configure(state="disabled")
                    status.set(message)
            try:
                app.after(0, done)
            except RuntimeError:
                pass
        threading.Thread(target=worker, daemon=True, name="xstage-catalog-export").start()

    def sync_songs():
        if state["busy"] or getattr(app, "_shared_build_busy", False) or getattr(app, "scanning", False):
            return
        if app.settings.get("pending_online_master"):
            status.set("เปิดโปรแกรมใหม่เพื่อใช้ฐานที่เพิ่งสร้างก่อน Sync")
            return
        if not target.get():
            change_target()
        try:
            _, root = drive_library(target.get(), explicit=True, remembered=target.get())
            source = Path(app.settings.get("shared_source_songs") or (Path(app.home) / "SONGS"))
            if not source.is_dir():
                raise ValueError("ไม่พบต้นทางเพลงของฐาน PC ที่เปิดใช้งาน")
            if not messagebox.askyesno("Sync เพลงตามฐาน PC",
                    "คัดลอกเฉพาะไฟล์ที่ขาดตามพาธในฐาน PC ไปยังคลังที่เลือก\\n"
                    "ไม่จัดโฟลเดอร์ใหม่ ไม่เขียนทับไฟล์เดิม ไม่ลบไฟล์\\n"
                    "หลังส่งเพลงให้ตรวจ Google Drive ซิงก์เสร็จก่อนส่ง DB",
                    parent=panel, default="no"):
                return
        except (ValueError, OSError) as exc:
            status.set(str(exc))
            return
        state["busy"] = True
        app._shared_build_busy = True
        stop.clear()
        for button in (inspect, confirm, export_button, sync_button, import_button):
            button.configure(state="disabled")
        cancel.configure(state="normal")
        status.set("กำลังตรวจและส่งเพลงตามพาธในฐาน PC…")
        def worker():
            from .portable_catalog_sync import sync_catalog
            try:
                result = sync_catalog(app.home, source, root, copy=True, cancel=stop)
                message = ("ตรวจ " + str(result["total"]) + " · ตรงกัน " +
                           str(result["identical"]) + " · ส่งใหม่ " + str(result["copied"]) +
                           " · ขัดแย้ง " + str(result["conflict"]))
                message += (" · ไม่ส่งไฟล์เมื่อพบข้อขัดแย้ง" if result["conflict"] else
                            " · รอ Google Drive ซิงก์ขึ้น Cloud ก่อนคัดลอก DB")
            except Exception as exc:
                message = "ไม่สำเร็จ · " + str(exc)
            def done():
                app._shared_build_busy = False
                state["busy"] = False
                if not state["closed"]:
                    for button in (inspect, confirm, export_button, sync_button):
                        button.configure(state="normal")
                    cancel.configure(state="disabled")
                    status.set(message)
            try:
                app.after(0, done)
            except RuntimeError:
                pass
        threading.Thread(target=worker, daemon=True, name="xstage-portable-sync").start()

    def import_database():
        if state["busy"] or getattr(app, "_shared_build_busy", False) or getattr(app, "scanning", False):
            return
        if app.settings.get("pending_online_master"):
            status.set("เปิดโปรแกรมใหม่เพื่อใช้ฐานที่รอเปิดก่อนนำเข้า")
            return
        if not target.get():
            change_target()
        try:
            _, root = drive_library(target.get(), explicit=True, remembered=target.get())
            if not folder.get().strip():
                raise ValueError("เลือกคลังเพลง PC ก่อนนำเข้าฐาน")
            source = Path(folder.get()).resolve(strict=True)
            if (source / "SONGS").is_dir():
                source = source / "SONGS"
            pull = messagebox.askyesnocancel("นำเข้า DB Online",
                    "ใช่: คัดลอกเฉพาะเพลงที่ขาดจาก Drive เข้า PC แล้วตรวจฐาน\n"
                    "ไม่: ตรวจเพลง PC ที่มีอยู่เท่านั้น\n"
                    "ยกเลิก: ไม่เปลี่ยนแปลงอะไร\n"
                    "ไม่เขียนทับ ไม่ลบเพลง · สำรองฐาน PC ก่อนเปิดใช้หลังเริ่มโปรแกรมใหม่",
                    parent=panel, default="cancel")
            if pull is None:
                return
        except (ValueError, OSError) as exc:
            status.set(str(exc))
            return
        state["busy"] = True
        app._shared_build_busy = True
        stop.clear()
        for button in (inspect, confirm, export_button, sync_button, import_button):
            button.configure(state="disabled")
        cancel.configure(state="normal")
        status.set("กำลังตรวจฐาน Online กับคลังเพลง PC…")
        def worker():
            from .portable_catalog_sync import stage_import
            try:
                pending = stage_import(app.home, source, root, cancel=stop, pull_missing=pull)
                error = None
            except Exception as exc:
                pending, error = None, str(exc)
            def done():
                app._shared_build_busy = False
                state["busy"] = False
                if pending is not None:
                    app.settings["pending_online_master"] = pending
                    app.settings.pop("pending_pc_only", None)
                    app.save_settings()
                if not state["closed"]:
                    for button in (inspect, confirm, export_button, sync_button, import_button):
                        button.configure(state="normal")
                    cancel.configure(state="disabled")
                    status.set("ไม่สำเร็จ · " + error if error else
                               "นำเข้าฐานแล้ว · เปิดโปรแกรมใหม่เพื่อใช้ฐานที่ตรวจสอบแล้ว")
            try:
                app.after(0, done)
            except RuntimeError:
                pass
        threading.Thread(target=worker, daemon=True, name="xstage-portable-import").start()

    import_button = ttk.Button(buttons, text="นำเข้า DB Online", command=import_database)
    import_button.pack(side="left", padx=8)

    sync_button = ttk.Button(buttons, text="Sync เพลงตามฐาน PC", command=sync_songs)
    sync_button.pack(side="left", padx=8)

    export_button = ttk.Button(buttons, text="คัดลอกฐานไป Google Drive", command=export_database)
    export_button.pack(side="left", padx=8)

    ttk.Label(frame, text="ใช้ Sync เพลงตามฐาน PC ก่อนคัดลอก DB · ตรวจสถานะ Google Drive ซิงก์ "
              "· SQLite ของ Song Studio Pro ยังแยก · ไม่มีการลบไฟล์เพลงต้นฉบับ",
              style="Muted.TLabel", wraplength=860).pack(anchor="w")
    def set_source(value):
        if not state["busy"]:
            folder.set(str(value))
            app.settings["catalog_source"] = str(value)
            if hasattr(app, "save_settings"):
                app.save_settings()
            if not target.get():
                try:
                    _, root = remember_drive_library(app, value, explicit=False)
                    target.set(str(root))
                except (ValueError, OSError):
                    pass
            state["approved"] = None

    def refresh_target():
        if not state["busy"]:
            old = target.get()
            saved = remembered_drive_root(app.settings)
            if saved and saved != old:
                target.set(saved)
                state["approved"] = None
    frame.refresh_target = refresh_target

    def on_destroy(event):
        if event.widget is frame:
            state["closed"] = True
            stop.set()

    frame.set_source = set_source
    frame.bind("<Destroy>", on_destroy, add="+")
    return frame
