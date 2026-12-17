"""Dedicated Classic PC dialog for the SAME SQLite catalog used by Karaoke Online."""
from __future__ import annotations

import threading
import webbrowser
import tkinter as tk
from pathlib import Path
from tkinter import ttk, filedialog, messagebox

from . import drive_online_catalog as catalog
from .library_setup import remembered_drive_root, remember_drive_library, drive_library, discover_shared_drive_libraries
from .shared_drive_layout import shared_profile_folder_id, sharing_browser_url


def open_shared_drive_catalog(app, *, parent=None):
    if parent is None:
        from .catalog_window import open_song_management
        return open_song_management(app, 'drive')
    window = parent.winfo_toplevel()
    body = ttk.Frame(parent, padding=18)
    body.pack(fill="both", expand=True)
    ttk.Label(body, text="GOOGLE DRIVE · คลังเพลงที่ผู้ใช้เลือก",
              font=("Leelawadee UI", 17, "bold")).pack(anchor="w")
    ttk.Label(body, text="อ่านฐาน DB/songs.sqlite3 จาก Google Drive บนเครื่องโดยตรง · ไม่แก้ SQLite ของ Online",
              style="Muted.TLabel").pack(anchor="w", pady=(3, 12))
    row = ttk.Frame(body)
    row.pack(fill="x", pady=4)
    selected_root = tk.StringVar(value=remembered_drive_root(app.settings))
    root_entry = ttk.Entry(row, textvariable=selected_root, state="readonly")
    root_entry.pack(side="left", fill="x", expand=True, padx=(0, 8))
    def browse():
        chosen = filedialog.askdirectory(parent=window,
            title="เลือกโฟลเดอร์หลักคลังเพลงใน Google Drive for desktop",
            initialdir=selected_root.get() or str(Path.home()))
        if chosen:
            if getattr(app, "_shared_build_busy", False):
                return
            try:
                _, root = remember_drive_library(app, chosen)
                if str(root) != selected_root.get():
                    drive_id.set(shared_profile_folder_id(root))
                selected_root.set(str(root))
                load()
            except (ValueError, OSError) as exc:
                summary.set(str(exc))
    ttk.Button(row, text="เลือกโฟลเดอร์ Google Drive…", command=browse).pack(side="left")
    discover_button = ttk.Button(row, text="ค้นหาคลังที่แชร์", command=lambda: discover())
    discover_button.pack(side="left", padx=(8, 0))
    id_row = ttk.Frame(body)
    id_row.pack(fill="x", pady=(0, 7))
    ttk.Label(id_row, text="Folder ID / ลิงก์ Google Drive").pack(side="left", padx=(0, 8))
    saved_id = (app.settings.get("shared_drive_folder_id", "")
                if selected_root.get() == app.settings.get("shared_drive_root") else "")
    drive_id = tk.StringVar(value=shared_profile_folder_id(selected_root.get()) or str(saved_id))
    ttk.Entry(id_row, textvariable=drive_id).pack(side="left", fill="x", expand=True)
    def open_sharing():
        try:
            _, root = drive_library(selected_root.get(), remembered=selected_root.get())
            catalog.shared_root(root)
            hint = shared_profile_folder_id(root)
            chosen = drive_id.get().strip()
            if hint and chosen and sharing_browser_url(hint) != sharing_browser_url(chosen):
                raise ValueError("Folder ID ไม่ตรงโปรไฟล์แชร์ของคลังที่เลือก")
            url = sharing_browser_url(hint or chosen)
            if not webbrowser.open(url):
                raise OSError("ไม่สามารถเปิดเว็บเบราว์เซอร์ได้")
            summary.set("เปิด WEB เพื่อยืนยันบัญชี Google และจัดการสิทธิ์คลังเดิม")
        except (ValueError, OSError) as exc:
            messagebox.showwarning("ยังเปิดระบบแชร์ไม่ได้", str(exc), parent=window)
    ttk.Button(id_row, text="แชร์ / จัดการสิทธิ์ผ่าน WEB", command=open_sharing).pack(side="left", padx=(8, 0))
    summary = tk.StringVar(value="ใช้ Folder ID จากโปรไฟล์แชร์ของคลังที่เลือกเมื่อมี · WEB ตรวจสิทธิ์จริงอีกครั้ง")
    ttk.Label(body, textvariable=summary, style="Muted.TLabel", wraplength=900).pack(anchor="w", pady=(3, 9))
    search_row = ttk.Frame(body)
    search_row.pack(fill="x")
    ttk.Label(search_row, text="ค้นหาเพลง/ศิลปิน/รหัส").pack(side="left", padx=(0, 6))
    query = tk.StringVar()
    search_input = ttk.Entry(search_row, textvariable=query)
    search_input.pack(side="left", fill="x", expand=True)
    box = ttk.Frame(body)
    box.pack(fill="both", expand=True, pady=10)
    columns = ("code", "title", "artist", "format", "available")
    tree = ttk.Treeview(box, columns=columns, show="headings", height=16)
    for name, label, width in (
        ("code", "รหัส", 105), ("title", "ชื่อเพลง", 300),
        ("artist", "ศิลปิน", 175), ("format", "ประเภท", 90),
        ("available", "ไฟล์ในเครื่อง", 110)
    ):
        tree.heading(name, text=label)
        tree.column(name, width=width, minwidth=60, stretch=name in ("title", "artist"))
    scroll = ttk.Scrollbar(box, orient="vertical", command=tree.yview)
    tree.configure(yscrollcommand=scroll.set)
    tree.pack(side="left", fill="both", expand=True)
    scroll.pack(side="right", fill="y")
    actions = ttk.Frame(body)
    actions.pack(fill="x", pady=(0, 8))
    results = {}
    revision = [0]
    closing = [False]
    busy = [False]

    def discover():
        if closing[0] or busy[0] or getattr(app, "_shared_build_busy", False):
            return
        original = selected_root.get()
        revision[0] += 1
        current = revision[0]
        busy[0] = True
        discover_button.configure(state="disabled")
        summary.set("กำลังค้นหาโปรไฟล์คลังที่แชร์ใน Google Drive Desktop…")
        def work():
            try:
                candidates, error = discover_shared_drive_libraries(), None
            except (ValueError, OSError) as exc:
                candidates, error = (), str(exc)
            def finish():
                if closing[0]:
                    return
                discover_button.configure(state="normal")
                if current != revision[0] or selected_root.get() != original:
                    return
                busy[0] = False
                if error:
                    summary.set(error)
                    return
                if not candidates:
                    summary.set("ไม่พบคลังที่แชร์บนเครื่อง · เปิด Google Drive ด้วยบัญชีผู้รับ แล้วเพิ่มทางลัดของคลังใน My Drive หากยังไม่ปรากฏ")
                    return
                if len(candidates) != 1:
                    summary.set("พบหลายคลัง · เลือกคลังที่ต้องการเพื่อไม่สลับผิดบัญชี")
                    return
                path, root_id = candidates[0]
                if not messagebox.askyesno("ใช้คลังที่แชร์",
                        "พบคลัง: " + path + "\nใช้คลังนี้หรือไม่? ไม่สร้างฐานหรือคัดลอกเพลง",
                        parent=window, default="no"):
                    summary.set("ยังไม่ได้เปลี่ยนคลัง")
                    return
                # Revalidate off the UI thread after the user's confirmation.
                # Save the remembered root only after the snapshot loads successfully.
                load(discovered=(path, root_id))
            try:
                app.after(0, finish)
            except RuntimeError:
                pass
        threading.Thread(target=work, daemon=True, name="drive-shared-discovery").start()

    def report_error(error):
        summary.set("ไม่สามารถอ่านฐานร่วมได้: " + str(error))

    def load(discovered=None):
        if closing[0]:
            return
        original = selected_root.get().strip()
        root_text = discovered[0] if discovered else original
        revision[0] += 1
        current = revision[0]
        lookup = query.get().strip()
        busy[0] = True
        results.clear()
        tree.delete(*tree.get_children())
        summary.set("กำลังอ่าน SQLite จาก Google Drive PC (อ่านอย่างเดียว)…")
        def work():
            try:
                if discovered and shared_profile_folder_id(root_text) != discovered[1]:
                    raise ValueError("โปรไฟล์คลังเปลี่ยน กรุณาค้นหาใหม่")
                info = catalog.summary(root_text)
                rows = catalog.search(info["root"], lookup, 150)
                if discovered and shared_profile_folder_id(info["root"]) != discovered[1]:
                    raise ValueError("โปรไฟล์คลังเปลี่ยน กรุณาค้นหาใหม่")
                error = None
            except Exception as exc:
                info, rows, error = None, None, str(exc)
            def finish():
                if closing[0] or current != revision[0]:
                    return
                busy[0] = False
                if error:
                    report_error(error)
                    return
                if discovered:
                    if selected_root.get().strip() != original or getattr(app, "_shared_build_busy", False):
                        summary.set("คลังหรือสถานะการสร้างฐานเปลี่ยน กรุณาค้นหาใหม่")
                        return
                    try:
                        if shared_profile_folder_id(info["root"]) != discovered[1]:
                            raise ValueError("โปรไฟล์คลังเปลี่ยน กรุณาค้นหาใหม่")
                        remember_drive_library(app, info["root"])
                        drive_id.set(discovered[1])
                    except (ValueError, OSError) as exc:
                        report_error(exc)
                        return
                selected_root.set(info["root"])
                # Browsing does not change the active PC library root.
                results.clear()
                for item in tree.get_children():
                    tree.delete(item)
                for index, song in enumerate(rows):
                    ident = str(index)
                    results[ident] = song
                    tree.insert("", "end", iid=ident, values=(
                        song.get("code") or "", song.get("title") or "",
                        song.get("artist") or "", song.get("source_format") or "",
                        "พร้อม" if song.get("local_path") else "ยังไม่ซิงก์"
                    ))
                summary.set("ฐานร่วม: " + info["database"] + " · " +
                            format(info["songs"], ",") + " เพลง · แสดง " + str(len(rows)) +
                            " · MIDI ซ้ำในฐาน " + str(info["duplicate_midi_groups"]) + " กลุ่ม")
            try:
                app.after(0, finish)
            except RuntimeError:
                pass
        threading.Thread(target=work, daemon=True, name="drive-online-catalog-read").start()

    def play_selected():
        if busy[0] or closing[0]:
            return
        selection = tree.selection()
        if not selection:
            return
        song = results.get(selection[0])
        if not song:
            return
        path = song.get("local_path")
        if not path:
            messagebox.showwarning("เพลงยังไม่พร้อม",
                "ไฟล์เพลงยังไม่ถูกซิงก์ลง Google Drive PC หรือไม่มีพาธตรงกับฐาน Online\n"
                "ตรวจ Google Drive for desktop ก่อน ไม่เดาตำแหน่งไฟล์จากชื่อเพลง",
                parent=window)
            return
        try:
            from .library import QueueItem, SUPPORTED
            if Path(path).suffix.lower() not in SUPPORTED:
                raise ValueError("รูปแบบไฟล์นี้ยังเล่นบน Karaoke PC ไม่ได้")
            # The shared SQLite is authoritative. Playback reads its local
            # media path without ever inserting a second song registry row.
            app._shared_drive_playback_song = {
                "id": -1, "path": path,
                "code": str(song.get("code") or ""),
                "title": str(song.get("title") or "ไม่ระบุชื่อเพลง"),
                "artist": str(song.get("artist") or ""),
                "kind": "MIDI" if Path(path).suffix.lower() in
                        (".mid", ".midi", ".kar", ".emk", ".xsk", ".xmid") else "AUDIO",
                "favorite": 0, "format": str(song.get("source_format") or "")
            }
            if not app.start_song(QueueItem(-1)):
                raise ValueError("เครื่องเล่น PC ยังไม่สามารถเปิดเพลงนี้ได้")
        except Exception as error:
            messagebox.showerror("เปิดเพลงไม่สำเร็จ", str(error), parent=window)

    def use_shared_as_main():
        try:
            from .shared_song_library import validate_shared
            root = str(validate_shared(selected_root.get().strip()))
        except (ValueError, OSError) as error:
            messagebox.showerror("ยังใช้ฐานร่วมไม่ได้", str(error), parent=window)
            return
        from .shared_catalog_builder_ui import open_builder
        open_builder(app, initial_root=root)

    def use_local_as_main():
        if not messagebox.askyesno("กลับไปใช้ฐานภายใน PC",
            "สลับกลับไปใช้ฐานเพลงภายในเครื่องเมื่อเปิดโปรแกรมใหม่? "
            "ไม่ลบฐาน Google Drive หรือคิวเพลงเดิม", parent=window):
            return
        app.settings["pending_pc_only"] = True
        app.settings.pop("pending_online_master", None)
        app.save_settings()
        summary.set("เลือกฐานภายใน PC แล้ว · มีผลหลังเปิดโปรแกรมใหม่")

    refresh = ttk.Button(search_row, text="ตรวจฐาน / ค้นหา", command=load)
    refresh.pack(side="left", padx=(8, 0))
    search_input.bind("<Return>", lambda event: load())
    ttk.Button(actions, text="สร้างฐาน PC จาก Google Drive", command=use_shared_as_main).pack(side="left", padx=(0,8))
    ttk.Button(actions, text="กลับใช้ฐานในเครื่อง", command=use_local_as_main).pack(side="left", padx=(0,8))
    ttk.Button(actions, text="เล่นจากฐาน Google Drive ใน PC", command=play_selected).pack(side="left")
    ttk.Button(actions, text="ปิด", command=window.withdraw).pack(side="right")
    ttk.Label(body, text="เลือกเล่นเพลงจาก SQLite ของ Google Drive โดยตรง · ไม่เพิ่มแถวเพลงเข้า SQLite ในเครื่องหรือแก้ฐาน Online · ต้องมีไฟล์เพลงซิงก์บนเครื่อง",
              style="Muted.TLabel", wraplength=900).pack(anchor="w")

    def close(event):
        if event.widget is body:
            closing[0] = True
            revision[0] += 1
    body.bind("<Destroy>", close, add="+")
    if selected_root.get().strip():
        load()
    else:
        body.after_idle(discover)
    def refresh_target():
        saved = remembered_drive_root(app.settings)
        if saved and saved != selected_root.get():
            selected_root.set(saved)
            drive_id.set(shared_profile_folder_id(saved))
            results.clear()
            tree.delete(*tree.get_children())
            load()
    body.refresh_target = refresh_target
    return body
