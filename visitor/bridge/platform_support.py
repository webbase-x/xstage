"""The parts that differ between Windows, macOS and Linux."""
import ctypes, json, os, plistlib, subprocess, sys
from pathlib import Path

NAME = "XStageVisitorBridge"
RUN_KEY = r"Software\Microsoft\Windows\CurrentVersion\Run"
WINDOWS, MAC = sys.platform == "win32", sys.platform == "darwin"
DATA = (Path(os.getenv("APPDATA", str(Path.home()))) if WINDOWS
        else Path.home() / "Library/Application Support" if MAC
        else Path(os.getenv("XDG_DATA_HOME", str(Path.home() / ".local/share")))) / "X-Stage VISITOR Bridge"


def dpapi(data: bytes, protect: bool) -> bytes:
    class Blob(ctypes.Structure):
        _fields_ = [("size", ctypes.c_ulong), ("data", ctypes.POINTER(ctypes.c_char))]
    buf = ctypes.create_string_buffer(data, len(data))
    src, out = Blob(len(data), ctypes.cast(buf, ctypes.POINTER(ctypes.c_char))), Blob()
    fn = ctypes.windll.crypt32.CryptProtectData if protect else ctypes.windll.crypt32.CryptUnprotectData
    if not fn(ctypes.byref(src), None, None, None, None, 0, ctypes.byref(out)):
        raise OSError("DPAPI failed")
    try:
        return ctypes.string_at(out.data, out.size)
    finally:
        ctypes.windll.kernel32.LocalFree(out.data)


def keychain_cipher():
    """Key held by the macOS Keychain or the Linux Secret Service."""
    import keyring
    from cryptography.fernet import Fernet
    key = keyring.get_password(NAME, "state-key")
    if not key:
        key = Fernet.generate_key().decode()
        keyring.set_password(NAME, "state-key", key)
    return Fernet(key.encode())


def seal(data: bytes, protect: bool) -> bytes:
    if WINDOWS:
        return dpapi(data, protect)
    cipher = keychain_cipher()
    return cipher.encrypt(data) if protect else cipher.decrypt(data)


class Store:
    """Never writes plain text. Without a working key store, state lives only in memory."""
    path = DATA / "state.bin"

    def load(self):
        try:
            return json.loads(seal(self.path.read_bytes(), False))
        except Exception:
            return {}

    def save(self, state):
        try:
            sealed = seal(json.dumps(state).encode(), True)
        except Exception:
            self.path.unlink(missing_ok=True)
            return
        self.path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self.path.with_suffix(".tmp")
        tmp.write_bytes(sealed)
        tmp.chmod(0o600)
        tmp.replace(self.path)


def autostart_file():
    if MAC:
        return Path.home() / "Library/LaunchAgents" / f"com.xstage.{NAME}.plist"
    return Path(os.getenv("XDG_CONFIG_HOME", str(Path.home() / ".config"))) / "autostart" / f"{NAME}.desktop"


def autostart(folder: Path, value=None) -> bool:
    """Per-user autostart; no administrator rights. Returns the current state."""
    script = folder / "bridge.py"
    if WINDOWS:
        import winreg
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, RUN_KEY, 0, winreg.KEY_READ | winreg.KEY_WRITE) as k:
            if value is True:
                exe = Path(sys.executable).with_name("pythonw.exe")
                winreg.SetValueEx(k, NAME, 0, winreg.REG_SZ, f'"{exe}" "{script}"')
            elif value is False:
                try:
                    winreg.DeleteValue(k, NAME)
                except FileNotFoundError:
                    pass
            try:
                winreg.QueryValueEx(k, NAME)
                return True
            except FileNotFoundError:
                return False
    target = autostart_file()
    if value is True:
        target.parent.mkdir(parents=True, exist_ok=True)
        if MAC:
            target.write_bytes(plistlib.dumps({"Label": f"com.xstage.{NAME}", "RunAtLoad": True,
                                               "ProgramArguments": [sys.executable, str(script)]}))
        else:
            target.write_text("[Desktop Entry]\nType=Application\nName=X-Stage VISITOR Bridge\n"
                              f'Exec="{sys.executable}" "{script}"\n', encoding="utf-8")
    elif value is False:
        target.unlink(missing_ok=True)
    return target.exists()


def print_raw(printer: str, data: bytes):
    if WINDOWS:
        import win32print as w
        handle = w.OpenPrinter(printer)
        try:
            w.StartDocPrinter(handle, 1, ("VISITOR pass", None, "RAW"))
            w.StartPagePrinter(handle)
            w.WritePrinter(handle, data)
            w.EndPagePrinter(handle)
            w.EndDocPrinter(handle)
        finally:
            w.ClosePrinter(handle)
    else:
        subprocess.run(["lp", "-d", printer, "-o", "raw"], input=data, check=True, timeout=15)
