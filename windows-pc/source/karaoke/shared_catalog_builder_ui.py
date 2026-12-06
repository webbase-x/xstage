"""Windows PC menu for locally rebuilding the shared Karaoke PC/Online SQLite."""
from __future__ import annotations

import threading
import time
import json
import os
import re
import tempfile
import tkinter as tk
from tkinter import ttk, messagebox, filedialog
from pathlib import Path

from . import shared_catalog_builder as builder
from .catalog_styles import install_catalog_styles
from .library_setup import remembered_drive_root, drive_library, remember_drive_library


def open_builder(app, initial_root=None, *, parent=None):
    if parent is None:
        from .catalog_window import open_song_management
        return open_song_management(app, 'build', initial_root)
    panel = parent.winfo_toplevel()
    install_catalog_styles(panel)
    frame = ttk.Frame(parent, padding=12, style="Catalog.TFrame")
    frame.pack(fill="both", expand=True)
    ttk.Label(frame, style="Catalog.TLabel", text="สร้างฐาน SQLite ร่วม PC / WEB / APK",
              font=("Leelawadee UI", 17, "bold")).pack(anchor="w")
    ttk.Label(frame, text="ไฟล์เพลงอยู่ที่ใดก็ได้ · ฐานหลัก PC อยู่ในโฟลเดอร์ติดตั้ง DB/songs.sqlite3",
              style="Catalog.Muted.TLabel", wraplength=610).pack(anchor="w", pady=(6, 10))
    step1 = ttk.LabelFrame(frame, style="Catalog.TLabelframe", text="1. เลือกคลังเพลง", padding=10)
    step1.pack(fill="x", pady=(0, 8))
    step2 = ttk.LabelFrame(frame, style="Catalog.TLabelframe", text="2. สร้างฐานเพลง", padding=10)
    step2.pack(fill="x", pady=(0, 8))
    step3 = ttk.LabelFrame(frame, style="Catalog.TLabelframe", text="3. ใช้ร่วมกับ WEB / APK (ถ้าต้องการ)", padding=10)
    step3.pack(fill="x", pady=(0, 8))
    row = ttk.Frame(step1, style="Catalog.TFrame")
    row.pack(fill="x")
    saved_root = remembered_drive_root(app.settings)
    folder = tk.StringVar(value=str(initial_root or app.settings.get("catalog_source") or saved_root))
    target = tk.StringVar(value=saved_root)
    ttk.Entry(row, textvariable=folder, state="readonly", width=12, style="Catalog.TEntry").pack(fill="x", pady=(0, 5))
    def select():
        name = filedialog.askdirectory(parent=panel, title="เลือกโฟลเดอร์คลังเพลง",
                                       initialdir=folder.get() or str(Path.home()))
        if name and not state["busy"]:
            set_source(name)
    ttk.Button(row, text="เปลี่ยนต้นทางเพลง…", command=select, style="Catalog.TButton").pack(anchor="w")
    target_row = ttk.Frame(step3, style="Catalog.TFrame")
    target_row.pack(fill="x", pady=(0, 8))
    ttk.Label(target_row, text="คลัง Google Drive", style="Catalog.TLabel").pack(anchor="w")
    ttk.Entry(target_row, textvariable=target, state="readonly", width=12, style="Catalog.TEntry").pack(fill="x", pady=(4, 5))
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
    ttk.Button(target_row, text="เปลี่ยนคลัง…", command=change_target, style="Catalog.TButton").pack(anchor="w")

    ttk.Label(step2, text="ฐานหลัก PC: " + str(Path(getattr(app, "home", app.data_dir)) / "DB" / "songs.sqlite3"), style="Catalog.Muted.TLabel", wraplength=540).pack(anchor="w", pady=5)
    full_verify = tk.BooleanVar(value=False)
    report_path = tk.StringVar(value="")
    ttk.Label(step2, text="สร้างจากไฟล์เพลงโดยตรง · ใช้ฐานใหม่ทันทีเมื่อสร้างเสร็จ",
              style="Catalog.Muted.TLabel", wraplength=540).pack(anchor="w")
    status = tk.StringVar(value="เลือกต้นทางเพลง แล้วสร้างฐาน PC · คัดลอกฐานไป Drive ได้ภายหลัง")
    status_label = ttk.Label(step2, textvariable=status, style="Catalog.TLabel", wraplength=540, font=("Leelawadee UI", 11, "bold"))
    status_label.pack(fill="x", pady=8)
    def update_status_color(*_):
        value = status.get()
        style = ("Error" if value.startswith("ไม่สำเร็จ") else
                 "Warning" if re.search(r"XMID ไม่ผ่าน [1-9][0-9]*", value) or "ฐานไม่ครบ" in value else
                 "Success" if value.startswith(("อัปเดต SQLite สำเร็จ", "คัดลอกฐานสำเร็จ")) else "")
        status_label.configure(style="Catalog." + (style + "." if style else "") + "TLabel")
    status.trace_add("write", update_status_color)
    progress = ttk.Progressbar(step2, mode="determinate", maximum=100, style="Catalog.Horizontal.TProgressbar")
    progress.pack(fill="x", pady=(7, 4))
    format_status = tk.StringVar(value="")
    ttk.Label(step2, textvariable=format_status, wraplength=570, style="Catalog.Muted.TLabel").pack(fill="x", pady=(0, 12))
    state = {"busy": False, "approved": None, "closed": False}
    stop = threading.Event()
    buttons = ttk.Frame(step2, style="Catalog.TFrame")
    buttons.pack(fill="x")
    online_actions = ttk.Frame(step3, style="Catalog.TFrame")
    online_actions.pack(fill="x", pady=4)
    drive_status = tk.StringVar(value="ยังไม่ได้ส่งฐานไป Drive")
    ttk.Label(step3, textvariable=drive_status, style="Catalog.Muted.TLabel", wraplength=540).pack(fill="x", pady=(4, 2))
    drive_progress = ttk.Progressbar(step3, mode="determinate", maximum=100, style="Catalog.Horizontal.TProgressbar")
    drive_progress.pack(fill="x", pady=(2, 4))
    advanced = ttk.Frame(frame, padding=8, style="Catalog.TFrame")
    def toggle_advanced():
        if advanced.winfo_manager():
            advanced.pack_forget()
            advanced_toggle.configure(text="เครื่องมือเพิ่มเติม ▸")
        else:
            advanced.pack(fill="x", pady=4)
            advanced_toggle.configure(text="เครื่องมือเพิ่มเติม ▾")
    advanced_toggle = ttk.Button(frame, style="Catalog.TButton", text="เครื่องมือเพิ่มเติม ▸", command=toggle_advanced)
    advanced_toggle.pack(anchor="w", pady=4)
    ttk.Checkbutton(advanced, style="Catalog.TCheckbutton", text="ตรวจ Hash และแพ็กเกจทั้งหมด (เฉพาะเมื่อจำเป็น)", variable=full_verify).pack(anchor="w")
    ttk.Label(advanced, text="ไม่ลบไฟล์เพลง · ฐานเดิมไม่ถูกแทนที่เมื่อพบ XMID ไม่ผ่าน เว้นแต่ยืนยัน",
              wraplength=720, style="Catalog.Muted.TLabel").pack(anchor="w")
    extra_actions = ttk.Frame(advanced, style="Catalog.TFrame")
    extra_actions.pack(fill="x", pady=4)
    def open_report():
        if report_path.get():
            try:
                os.startfile(report_path.get())
            except (OSError, AttributeError):
                messagebox.showinfo("รายงาน XMID", report_path.get(), parent=panel)
    report_button = ttk.Button(buttons, style="Catalog.TButton", text="รายงานข้อผิดพลาด", command=open_report)


    def update(info, message):
        if state["closed"]:
            return
        def paint():
            if state["closed"]:
                return
            phase = info.get("phase")
            scanned = info.get("scanned", 0)
            total = info.get("total") or 0
            if phase == "inventory":
                if str(progress.cget("mode")) != "indeterminate":
                    progress.configure(mode="indeterminate")
                    progress.start(15)
                status.set(f"{message} · พบ {scanned:,} ไฟล์เพลงหลัก · {info.get('directories', 0):,} โฟลเดอร์")
                formats = info.get("formats", {})
                format_status.set(" · ".join(f"{ext} {count:,}" for ext, count in sorted(formats.items())))
                return
            if total:
                if str(progress.cget("mode")) != "determinate":
                    progress.stop()
                    progress.configure(mode="determinate")
                progress.configure(value=min(100, scanned * 100 / total))
            detail = (f"{message} · {scanned:,} / {total:,} · พร้อม {info.get('accepted', 0):,}"
                      f" · MIDI ซ้ำ {info.get('duplicates', 0):,} · ใช้ผลเดิม {info.get('reused', 0):,}"
                      f" · XMID ไม่ผ่าน {info.get('rejected', 0):,}")
            if phase == "verify" and info.get("rate", 0) > 0:
                seconds = max(0, int(info.get("eta_seconds", 0)))
                detail += f" · {info['rate']:.1f} เพลง/วินาที · เหลือประมาณ {seconds // 3600:02d}:{seconds // 60 % 60:02d}:{seconds % 60:02d}"
            if "inventory_seconds" in info:
                format_status.set(
                    f"สำรวจ {info['inventory_seconds']:.0f} วิ · เตรียม/แคช {info['prepare_seconds']:.0f} วิ "
                    f"· รออ่านไฟล์ {info['read_wait_seconds']:.0f} วิ · บันทึกฐาน {info['write_seconds']:.0f} วิ")
            status.set(detail)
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
            source = builder.pc_song_root(requested)
            root = Path(app.home).resolve(strict=True)
        except (ValueError, OSError) as exc:
            status.set(str(exc))
            return
        # The primary confirmation explicitly authorizes a partial local snapshot.
        permit_partial = bool(publish)
        if publish and not messagebox.askyesno(
                "สร้างฐาน SQLite สำหรับ PC / Web / APK",
                "สร้าง SQLite ร่วม PC / WEB / APK แบบรวดเร็วจากข้อมูลเพลง พาธ และขนาด\n"
                "ไม่คำนวณ MD5 ของเพลงในโหมดปกติ · ตรวจรายละเอียดเมื่อเปิดเล่น\n"
                "ไฟล์ที่เปลี่ยนเนื้อหาแต่ขนาดเท่าเดิมอาจตรวจไม่พบระหว่างส่งออนไลน์\n"
                "ต้นทาง: " + str(source) + "\n"
                "ไม่คัดลอกเพลงหรือเชื่อม Google Drive\nเปิดใช้ฐานใหม่ทันทีเมื่อสร้างเสร็จ" +
                "\nหาก XMID อ่านไม่ได้ ให้สร้างจากเพลงที่ผ่านและแสดงรายงาน\nเพลงเดิมที่อ่านไม่ได้อาจไม่อยู่ในฐานใหม่ แต่ไม่ลบไฟล์ต้นฉบับ\nกด Yes เพื่อยืนยันเงื่อนไขนี้",
                parent=panel, default="no"):
            return
        selected_library = root
        selected_source = source
        verify_all = full_verify.get()
        state["busy"] = True
        app._shared_build_busy = True
        stop.clear()
        for button in (inspect, confirm, export_button, sync_button, import_button):
            button.configure(state="disabled")
        cancel.configure(state="normal")
        format_status.set("")
        progress.configure(mode="indeterminate", value=0)
        progress.start(15)
        status.set("กำลังนับไฟล์เพลงหลักทุกสกุลที่รองรับในทุกโฟลเดอร์…")
        report_path.set("")
        report_button.pack_forget()
        def work():
            error = None
            rejected = []
            report = ""
            report_error = ""
            try:
                if publish and not verify_all:
                    from .portable_fast_catalog import build
                    result = build(selected_library, selected_source, progress=update, cancel=stop, rejected=rejected,
                                   cache_dir=Path(app.data_dir) / "index-cache")
                else:
                    result = builder.build_pc(selected_library, selected_source,
                                              progress=update, cancel=stop, publish=publish,
                                              cache_dir=Path(app.data_dir) / "index-cache",
                                              full_verify=verify_all, deduplicate=not publish,
                                              rejected=rejected, allow_rejected=permit_partial)
                result["root"] = str(selected_library)
            except Exception as exc:
                result, error = None, str(exc)
            if rejected:
                try:
                    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", suffix=".json",
                            prefix="xmid-rejected-", dir=app.data_dir, delete=False) as handle:
                        json.dump({"source": str(selected_source), "count": len(rejected),
                                   "rejected": rejected}, handle, ensure_ascii=False, indent=2)
                        report = handle.name
                except OSError as exc:
                    report_error = str(exc)
            def finish():
                app._shared_build_busy = False
                if state["closed"]:
                    return
                state["busy"] = False
                progress.stop()
                progress.configure(mode="determinate", value=0 if error else 100)
                for button in (inspect, confirm, export_button, sync_button, import_button):
                    button.configure(state="normal")
                cancel.configure(state="disabled")
                report_path.set(report)
                if report:
                    report_button.pack(anchor="w", pady=4)
                rejected_note = (" · XMID ไม่ผ่าน " + str(len(rejected)) + " รายการ" if rejected else "")
                if report_error:
                    rejected_note += " · บันทึกรายงานไม่ได้: " + report_error
                if error:
                    state["approved"] = None
                    status.set("ไม่สำเร็จ · "+error+rejected_note+" · เก็บต้นฉบับและงานที่บันทึกแล้วไว้")
                    messagebox.showwarning("สร้างฐาน SQLite ไม่สำเร็จ", str(error) +
                        ("\nXMID ไม่ผ่าน " + str(len(rejected)) + " รายการ\n" + (report or report_error) if rejected else ""), parent=panel)
                    return
                summary = (" · ใหม่ " + str(result.get("added", 0)) +
                           " · เปลี่ยน " + str(result.get("changed", 0)) +
                           " · ย้าย " + str(result.get("moved", 0)) +
                           " · ไม่พบ " + str(result.get("removed", 0)) +
                           " · เดิม " + str(result.get("unchanged_files", 0)) + rejected_note)
                if not publish:
                    state["approved"] = requested
                    confirm.configure(state="normal" if result["accepted"] else "disabled")
                    status.set("พร้อม "+str(result["accepted"])+" เพลง · MIDI ซ้ำ "+
                        str(result["duplicates"])+" · ยังไม่มี Drive File ID "+
                        str(result["pending_drive_ids"])+" รายการ"+summary+" · กดยืนยันสร้างฐาน")
                else:
                    state["approved"] = None
                    pending = {
                        "root": result["root"], "generation": result["generation"],
                        "source_songs": str(selected_source), "local_only": True}
                    app.settings["pending_online_master"] = pending
                    app.settings.pop("pending_pc_only", None)
                    app.settings["catalog_source"] = requested
                    app.save_settings()
                    status.set("บันทึกฐานสำเร็จ · กำลังเปิดใช้ฐานใหม่…")
                    drive_status.set("รอเปิดใช้ฐาน PC ก่อนส่ง")
                    open_pending(pending, f"อัปเดต SQLite สำเร็จ · พร้อมเล่น {result['accepted']:,} เพลง" + summary)
            try:
                app.after(0, finish)
            except RuntimeError:
                pass
        threading.Thread(target=work, daemon=True,
                         name="xstage-shared-sqlite-pc-build").start()

    inspect = ttk.Button(extra_actions, style="Catalog.TButton", text="ตรวจสอบคลัง / เพลงซ้ำ", command=lambda: submit(False))
    inspect.pack(anchor="w", pady=3)
    confirm = ttk.Button(buttons, text="สร้าง / อัปเดตฐานร่วม PC / WEB / APK", style="Catalog.Accent.TButton",
                         command=lambda: submit(True))
    confirm.pack(anchor="w", pady=3)
    cancel = ttk.Button(buttons, style="Catalog.Cancel.TButton", text="หยุดอย่างปลอดภัย",
                        command=stop.set, state="disabled")
    cancel.pack(anchor="w", pady=3)
    def open_pending(pending, success_message):
        state["busy"] = True
        app._shared_build_busy = True
        for button in (inspect, confirm, export_button, sync_button, import_button):
            button.configure(state="disabled")
        from .live_catalog_activation import activate_live
        def completed(path, error):
            state["busy"] = False
            app._shared_build_busy = False
            if state["closed"]:
                return
            for button in (inspect, confirm, export_button, sync_button, import_button):
                button.configure(state="normal")
            if error:
                status.set("บันทึกฐานแล้ว · เปิดใช้ยังไม่สำเร็จ: " + str(error))
                drive_status.set("ยังไม่ส่งฐานเดิม · กดเปิดฐานที่บันทึกไว้")
                retry_activation.pack(anchor="w", pady=3)
            else:
                retry_activation.pack_forget()
                status.set(success_message)
                drive_status.set("ฐาน PC พร้อม · กดส่งฐานร่วมไป Drive ได้ทันที")
                drive_progress.configure(value=0)
        activate_live(app, pending, completed)

    def retry_pending_activation():
        if state["busy"] or getattr(app, "_shared_build_busy", False):
            return
        pending = app.settings.get("pending_online_master")
        if not pending:
            retry_activation.pack_forget()
            return
        if not pending.get("local_only") or pending.get("reconcile_ticket"):
            status.set("ฐานรอเปิดชนิดนี้ต้องเปิดโปรแกรมใหม่ตามขั้นตอนเดิม")
            return
        status.set("กำลังเปิดใช้ฐานที่บันทึกไว้…")
        open_pending(pending, "อัปเดต SQLite สำเร็จ · พร้อมค้นหาและเล่นเพลง")

    retry_activation = ttk.Button(buttons, text="เปิดฐานที่บันทึกไว้", command=retry_pending_activation, style="Catalog.Accent.TButton")
    if app.settings.get("pending_online_master"):
        retry_activation.pack(anchor="w", pady=3)

    def export_database():
        if state["busy"] or getattr(app, "_shared_build_busy", False) or getattr(app, "scanning", False):
            return
        if app.settings.get("fast_local_index"):
            status.set("ดัชนีเร็ว PC ส่งออนไลน์ไม่ได้ · สร้างฐานร่วมและเปิดโปรแกรมใหม่ก่อน")
            return
        if app.settings.get("pending_online_master"):
            retry_pending_activation()
            return
        if not target.get():
            change_target()
        if not target.get():
            return
        try:
            _, root = drive_library(target.get(), explicit=True, remembered=target.get())
            destination = root / "DB" / "songs.sqlite3"
            guard = app.settings.get("reconcile_export_guard")
            if guard and guard.get("drive") != str(root):
                raise ValueError("ฐานผลรวมผูกกับคลังเดิม · ตรวจและรวมใหม่ก่อนส่ง")
            expected_revision = guard["revisions"][1] if guard else None
            allow_catalog_removals = bool(guard and guard.get("allow_removals"))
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
        drive_progress.configure(mode="determinate", value=0)
        drive_status.set("กำลังเตรียมฐาน SQLite เพื่อส่งไป Drive…")
        copy_started = [None]
        def export_progress(info):
            def paint():
                if state["closed"]:
                    return
                phase, amount, total = info["phase"], info["done"], info["total"]
                if phase == "assets":
                    drive_status.set(f"ตรวจตำแหน่งเพลงใน Drive · {amount:,} / {total:,} ไฟล์")
                elif phase == "copy":
                    if copy_started[0] is None or amount == 0:
                        copy_started[0] = time.monotonic()
                    elapsed = max(0.001, time.monotonic() - copy_started[0])
                    percent = 100 * amount / total if total else 0
                    eta = f" · เหลือประมาณ {max(0, int(elapsed*(total-amount)/amount))} วินาที" if amount else ""
                    drive_status.set(f"คัดลอกฐาน · {percent:.0f}% · {amount/1048576:.1f} / {total/1048576:.1f} MiB" + eta)
                elif phase == "verify":
                    drive_status.set("คัดลอกแล้ว · กำลังตรวจสำเนาและเผยแพร่ไฟล์")
                elif phase == "prepare_copy":
                    drive_status.set("ตรวจตำแหน่งเพลงเสร็จ · กำลังเตรียมสำเนาฐาน")
                elif phase == "prepare":
                    drive_status.set("กำลังเตรียมฐาน SQLite…")
                if total:
                    drive_progress.configure(value=min(100, amount*100/total))
            try:
                app.after(0, paint)
            except RuntimeError:
                pass
        def worker():
            from .local_master import export_portable
            try:
                unchanged = []
                result = export_portable(app.home, root, overwrite=overwrite, cancel=stop,
                                         on_unchanged=lambda: unchanged.append(True),
                                         expected_revision=expected_revision,
                                         allow_catalog_removals=allow_catalog_removals, progress=export_progress)
                exported = True
                message = ("ฐาน SQLite เหมือนเดิม · ไม่ส่งซ้ำ: " if unchanged else
                           "คัดลอกฐานสำเร็จ · รอ Google Drive ซิงก์: ") + str(result)
            except Exception as exc:
                exported = False
                message = "ไม่สำเร็จ · " + str(exc)
            def done():
                app._shared_build_busy = False
                state["busy"] = False
                if exported and guard and app.settings.get("reconcile_export_guard") == guard:
                    app.settings.pop("reconcile_export_guard", None)
                    app.save_settings()
                if not state["closed"]:
                    inspect.configure(state="normal")
                    confirm.configure(state="normal")
                    export_button.configure(state="normal")
                    cancel.configure(state="disabled")
                    drive_progress.configure(value=100 if exported else 0)
                    drive_status.set(message)
            try:
                app.after(0, done)
            except RuntimeError:
                pass
        threading.Thread(target=worker, daemon=True, name="xstage-catalog-export").start()

    def sync_songs():
        if state["busy"] or getattr(app, "_shared_build_busy", False) or getattr(app, "scanning", False):
            return
        if app.settings.get("fast_local_index"):
            status.set("ดัชนีเร็ว PC ซิงก์ไม่ได้ · สร้างฐานร่วมและเปิดโปรแกรมใหม่ก่อน")
            return
        if app.settings.get("pending_online_master"):
            status.set("เปิดโปรแกรมใหม่เพื่อใช้ฐานที่เพิ่งสร้างก่อน Sync")
            return
        if not target.get():
            change_target()
        if not target.get():
            return
        try:
            _, root = drive_library(target.get(), explicit=True, remembered=target.get())
            source = Path(app.settings.get("shared_source_songs") or (Path(app.home) / "SONGS"))
            if not source.is_dir():
                raise ValueError("ไม่พบต้นทางเพลงของฐาน PC ที่เปิดใช้งาน")
            both = messagebox.askyesnocancel("Sync เพลง PC ↔ Drive",
                    "ใช่: ซิงก์ไฟล์ที่ขาดทั้งสองทิศทางตามฐาน PC และ Drive\\n"
                    "ไม่: ส่งไฟล์ที่ขาดจาก PC ไป Drive เท่านั้น\\n"
                    "ไม่จัดโฟลเดอร์ใหม่ ไม่เขียนทับไฟล์เดิม ไม่ลบไฟล์\\n"
                    "หลังส่งเพลงให้ตรวจ Google Drive ซิงก์เสร็จก่อนส่ง DB",
                    parent=panel, default="cancel")
            if both is None:
                return
            merge_candidate = both and messagebox.askyesno("สร้างสำเนาฐานผลรวม",
                "หลังซิงก์ไฟล์ ให้ตรวจและรวมรายการเพลงที่ไม่ขัดแย้งเป็นสำเนา SQLite ใหม่ใน App/DB?\\n"
                "ไม่เขียนทับ ไม่เปิดใช้ ไม่ส่งฐานอัตโนมัติ · รายการขัดแย้งต้องตรวจเอง",
                parent=panel, default="no")
            use_incremental = merge_candidate and messagebox.askyesno(
                "ตรวจการแก้ไขสองทิศทาง",
                "ใช้ฐานอ้างอิงเพื่อตรวจเพลงที่แก้ไขและสถานะลบหรือไม่?\n"
                "ระบบจะแสดงจำนวนรายการและขออนุญาตอีกครั้งก่อนแทนที่ไฟล์",
                parent=panel, default="no")
            activate_candidate = merge_candidate and messagebox.askyesno(
                "ยืนยันเปิดใช้ฐานผลรวมหลังเริ่มโปรแกรมใหม่",
                "หากตรวจแล้วไม่พบข้อขัดแย้ง ให้สำรองฐาน PC และเปิดใช้ผลรวมเมื่อเริ่มโปรแกรมใหม่?\\n"
                "ไม่เขียนทับ Drive · ตรวจฐานและคลังที่เลือกอีกครั้งก่อนเปิดใช้",
                parent=panel, default="no")
        except (ValueError, OSError) as exc:
            status.set(str(exc))
            return
        state["busy"] = True
        app._shared_build_busy = True
        stop.clear()
        for button in (inspect, confirm, export_button, sync_button, import_button):
            button.configure(state="disabled")
        cancel.configure(state="normal")
        status.set("กำลังตรวจเพลง PC ↔ Drive…" if both else "กำลังตรวจและส่งเพลงตามพาธในฐาน PC…")
        def worker():
            from .portable_catalog_sync import sync_catalog, sync_bidirectional
            pending_merge = None
            try:
                allow_removals = False
                if use_incremental:
                    from .incremental_edit_plan import inspect_incremental, apply_incremental
                    plan = inspect_incremental(app.home, source, root, cancel=stop,
                                               allow_removals=True)
                    if plan["conflict"] or plan["catalog_conflicts"]:
                        raise ValueError("พบรายการขัดแย้ง " + str(plan["conflict"]) +
                                         " / ฐาน " + str(plan["catalog_conflicts"]) + " · ไม่แก้ไฟล์")
                    approval = []
                    confirmed = threading.Event()
                    def ask_plan():
                        try:
                            if not state["closed"] and not stop.is_set():
                                approval.append(messagebox.askyesno(
                                    "ยืนยันแผน Incremental Sync",
                                    "ส่ง " + str(plan["push"]) + " · รับ " + str(plan["pull"]) +
                                    " · แทนที่พร้อมสำรอง " + str(plan["replacement"]) +
                                    " · สถานะลบ " + str(plan["catalog_removals"]) +
                                    "\nไม่ลบไฟล์เพลงจริง · ฐานเดิมยังคงอยู่\n" +
                                    "\n".join(item["path"] for item in plan["items"][:8]),
                                    parent=panel, default="no"))
                        finally:
                            confirmed.set()
                    app.after(0, ask_plan)
                    while not confirmed.wait(0.1):
                        if stop.is_set() or state["closed"]:
                            raise InterruptedError("ยกเลิกก่อนซิงก์")
                    if approval != [True] or stop.is_set():
                        raise InterruptedError("ไม่ได้ยืนยันแผนซิงก์")
                    allow_removals = True
                    applied = apply_incremental(app.home, source, root, plan,
                                                allow_removals=True, allow_replacements=True,
                                                cancel=stop)
                    result = dict(total=plan["unchanged"] + len(plan["items"]),
                                  identical=plan["unchanged"], pushed=applied["pushed"],
                                  pulled=applied["pulled"], copied=applied["pushed"] + applied["pulled"],
                                  conflict=0)
                else:
                    operation = sync_bidirectional if both else sync_catalog
                    result = operation(app.home, source, root, copy=True, cancel=stop)
                message = ("ตรวจ " + str(result["total"]) + " · ตรงกัน " +
                           str(result["identical"]) + " · ส่งใหม่ " + str(result.get("pushed", result["copied"])) +
                           " · รับใหม่ " + str(result.get("pulled", 0)) +
                           " · ขัดแย้ง " + str(result["conflict"]))
                message += (" · ไม่คัดลอกเมื่อพบข้อขัดแย้ง" if result["conflict"] else
                            " · ไฟล์พร้อมแล้ว · ยังไม่รวมฐาน PC/Drive")
                if result.get("conflicts"):
                    message += " · " + result["conflicts"][0]
                if merge_candidate and not result["conflict"]:
                    from .reconciliation_checkpoint import prepare, queue_activation
                    merged = prepare(app.home, source, root, cancel=stop,
                                     allow_removals=allow_removals)
                    if merged["conflict_count"]:
                        message += " · ฐานขัดแย้ง " + str(merged["conflict_count"]) + " รายการ"
                        message += " · " + str(merged["conflicts"][0][0])
                    elif merged.get("unchanged"):
                        message += " · ฐานตรงกัน · บันทึกฐานอ้างอิงแล้ว ไม่สร้าง SQLite ซ้ำ"
                    else:
                        message += " · สำเนาผลรวม " + str(merged["songs"]) + " เพลง: " + merged["candidate"]
                        if activate_candidate:
                            pending_merge = queue_activation(app.home, source, root, merged["ticket"], cancel=stop)
                            message += " · เริ่มโปรแกรมใหม่เพื่อเปิดใช้ · ยังไม่ส่ง Cloud"
                        else:
                            message += " · ยังไม่เปิดใช้หรือส่ง Cloud"
            except Exception as exc:
                message = "ไม่สำเร็จ · " + str(exc)
            def done():
                app._shared_build_busy = False
                state["busy"] = False
                if pending_merge is not None:
                    app.settings["pending_online_master"] = pending_merge
                    app.settings.pop("pending_pc_only", None)
                    app.save_settings()
                if not state["closed"]:
                    for button in (inspect, confirm, export_button, sync_button, import_button):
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
        if not target.get():
            return
        try:
            _, root = drive_library(target.get(), explicit=True, remembered=target.get())
            if not folder.get().strip():
                raise ValueError("เลือกคลังเพลง PC ก่อนนำเข้าฐาน")
            source = builder.pc_song_root(folder.get())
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

    import_button = ttk.Button(extra_actions, style="Catalog.TButton", text="นำฐาน Online มาใช้บน PC", command=import_database)
    import_button.pack(anchor="w", pady=3)

    sync_button = ttk.Button(online_actions, style="Catalog.TButton", text="ซิงก์ไฟล์เพลง PC ↔ Drive", command=sync_songs)
    sync_button.pack(anchor="w", pady=3)

    export_button = ttk.Button(online_actions, style="Catalog.TButton", text="ส่งฐานร่วมไป Drive", command=export_database)
    export_button.pack(anchor="w", pady=3)

    ttk.Label(step3, text="ถ้าเพลงอยู่ในคลัง Drive นี้แล้ว ให้ส่งฐานได้เลย · หากอยู่คนละคลัง ให้ส่งเพลงที่ขาดก่อน · รอ Drive ซิงก์เสร็จ",
              style="Catalog.Muted.TLabel", wraplength=540).pack(anchor="w")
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
