"""X-Stage VISITOR Bridge for Windows, macOS and Linux (PC/SC). Listens on 127.0.0.1 only."""
import base64, ctypes, io, json, os, re, shlex, subprocess, sys, threading, time, urllib.error, urllib.request, webbrowser
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, ImageDraw, ImageFont, ImageOps
from dotenv import load_dotenv

from core import Core, Offline, Unauthorized
from platform_support import DATA, Store, autostart, print_raw

HERE = Path(__file__).resolve().parent
load_dotenv(HERE / ".env")
APP_URL = "https://webbase-x.github.io/xstage/visitor/"
SUPABASE_URL = "https://xnpzkhjodokvcgzovlxx.supabase.co"
PUBLIC_KEY = "sb_publishable_r0M5jKyJcrQAKstRlmYOdQ_J_0aLofN"  # publishable, not a secret
ORIGINS = ["https://webbase-x.github.io"]
lock = threading.Lock()


def rpc(token, action, data):
    req = urllib.request.Request(
        SUPABASE_URL + "/rest/v1/rpc/visitor_bridge",
        data=json.dumps({"p_token": token, "p_action": action, "p_data": data}).encode(),
        headers={"apikey": PUBLIC_KEY, "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        if "bridge_unauthorized" in e.read(2000).decode("utf-8", "replace"):
            raise Unauthorized() from None
        if e.code >= 500:
            raise Offline() from None
        raise RuntimeError("rejected") from None
    except (urllib.error.URLError, TimeoutError, OSError):
        raise Offline() from None


def reader_names():
    from smartcard.System import readers
    return [str(r) for r in readers()]


def pick(name):
    from smartcard.System import readers
    found = readers()
    for r in found:
        if str(r) == name:
            return r
    return found[int(os.getenv("READER", "0"))]


def probe(name):
    from smartcard.Exceptions import NoCardException
    with lock:
        try:
            c = pick(name).createConnection()
        except IndexError:
            return "noreader"
        try:
            c.connect()
        except NoCardException:
            return "empty"
        c.disconnect()
        return "present"


def clean(s):
    if len(re.findall(r"\d", s)) >= 13:
        raise ValueError()
    return " ".join(s.replace("#", " ").replace("\0", "").split())


def chip(c):
    """Read name, address and photo. The ID number is never read."""
    p2 = 1 if list(c.getATR()[:2]) == [0x3B, 0x67] else 0

    def tx(cmd):
        data, a, b = c.transmit(cmd)
        if a == 0x61:
            data, a, b = c.transmit([0, 0xC0, 0, p2, b])
        if (a, b) != (0x90, 0):
            raise ValueError()
        return bytes(data)

    tx([0, 0xA4, 4, 0, 8, 0xA0, 0, 0, 0, 0x54, 0x48, 0, 1])

    def read(offset, n):
        data = tx([0x80, 0xB0, offset >> 8, offset & 255, 2, 0, n])
        if len(data) != n:
            raise ValueError()
        return data

    name = clean(read(0x11, 100).decode("tis-620"))
    try:
        address = clean(read(0x1579, 100).decode("tis-620"))
    except Exception:
        address = ""
    raw = b"".join(read(0x17B + i * 255, 255) for i in range(20))
    im = Image.open(io.BytesIO(raw)).convert("RGB")
    im.thumbnail((520, 650))
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=88)
    return {"full_name": name, "address": address, "photo": base64.b64encode(buf.getvalue()).decode()}


def read_card(name):
    with lock:
        c = pick(name).createConnection()
        c.connect()
        try:
            return chip(c)
        finally:
            c.disconnect()


def print_ticket(result, card):
    """ESC/POS pass. Returns False when no printer is configured, so the web app prints instead."""
    if not os.getenv("PRINTER"):
        return False
    import qrcode
    from escpos.printer import Dummy
    width = 384 if os.getenv("PAPER_MM") == "58" else 576
    fontfile = os.getenv("FONT", str(HERE / "Sarabun-Regular.ttf"))
    paper = Image.new("L", (width, 2000), 255)
    d = ImageDraw.Draw(paper)
    y = 8

    def line(s, size=28):
        nonlocal y
        font = ImageFont.truetype(fontfile, size)
        current = ""
        for ch in s + "\n":
            if ch == "\n" or d.textlength(current + ch, font=font) > width - 20:
                d.text((width // 2, y), current, font=font, anchor="mt", fill=0)
                y += size + 12
                current = ""
            if ch != "\n":
                current += ch

    def picture(im, size):
        nonlocal y
        pic = ImageOps.contain(im.convert("L"), (size, size))
        paper.paste(pic, ((width - pic.width) // 2, y))
        y += pic.height + 8

    line("X-Stage VISITOR", 26)
    line(result.get("org_name", ""), 24)
    line("ใบผ่าน " + result["pass_no"], 26)
    if card.get("photo"):
        picture(Image.open(io.BytesIO(base64.b64decode(card["photo"]))), 196)
    line(card.get("full_name", "")[:120])
    line("เข้า " + time.strftime("%d/%m/") + str(time.localtime().tm_year + 543) + time.strftime(" %H:%M"), 22)
    org = core.state.get("org_id", "")
    qr = qrcode.make(f"{APP_URL}#checkout={result['pass_no']}&org={org}", box_size=5, border=4)
    picture(qr.get_image(), width - 40)
    line("เจ้าหน้าที่สแกน QR เพื่อบันทึกออก", 22)
    p = Dummy()
    p.image(paper.crop((0, 0, width, y + 14)).convert("1"))
    p.cut()
    print_raw(os.environ["PRINTER"], p.output)
    return True


core = Core(probe, read_card, rpc, Store(), print_ticket, lambda: webbrowser.open(APP_URL))


app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(CORSMiddleware, allow_origins=ORIGINS, allow_methods=["GET", "POST"],
                   allow_headers=["content-type", "x-wcs", "authorization"])


@app.middleware("http")
async def protect(req: Request, call_next):
    if (req.headers.get("origin") not in ORIGINS or req.headers.get("host") != "127.0.0.1:8765"
            or (req.method != "OPTIONS" and req.headers.get("x-wcs") != "1")):
        return JSONResponse({}, 403)
    open_paths = ("/pair", "/health", "/read-idcard")
    if req.method != "OPTIONS" and req.url.path not in open_paths:
        if not core.check_key(req.headers.get("authorization", "")[7:]):
            return JSONResponse({"error": "pair_required"}, 401, {"Access-Control-Allow-Origin": req.headers["origin"]})
    try:
        r = await call_next(req)
    except Unauthorized:
        r = JSONResponse({"error": "unauthorized"}, 401, {"Access-Control-Allow-Origin": req.headers["origin"]})
    except Exception:
        r = JSONResponse({"error": "device"}, 422, {"Access-Control-Allow-Origin": req.headers["origin"]})
    r.headers["Cache-Control"] = "no-store"
    r.headers["Access-Control-Allow-Private-Network"] = "true"
    return r


@app.get("/health")
def health():
    return {"bridge": "X-Stage VISITOR Bridge", "version": "1.0.0", "status": core.status}


@app.get("/read-idcard")
def manual_read():
    return read_card(core.state["settings"]["reader"])


@app.post("/pair")
def pair(body: dict):
    return core.pair(body.get("code", ""), body.get("token", ""), body.get("device_id", ""))


@app.post("/unpair")
def unpair():
    core.unpair()
    return {"ok": True}


@app.get("/events")
def events(after: int = 0):
    return core.wait(after)


@app.post("/claim")
def claim(body: dict):
    return {"ok": core.claim(body.get("id", ""))}


@app.get("/settings")
def get_settings():
    return {**core.state["settings"], "autostart": autostart(HERE), "readers": reader_names(),
            "queued": len(core.state["queue"])}


@app.post("/settings")
def set_settings(body: dict):
    s = core.state["settings"]
    for name in ("auto_read", "background"):
        if name in body:
            s[name] = bool(body[name])
    if "reader" in body:
        s["reader"] = str(body["reader"])[:200]
    if "autostart" in body:
        autostart(HERE, bool(body["autostart"]))
    core.store.save(core.state)
    return get_settings()


def monitor():
    last = 0
    while True:
        try:
            if time.time() - last > 20:
                last = time.time()
                core.refresh()
            core.step()
        except Exception:
            core.set_status("error")
        time.sleep(0.7)


def main():
    import socket
    import uvicorn
    with socket.socket() as s:
        if s.connect_ex(("127.0.0.1", 8765)) == 0:
            print("Port 8765 is in use. Close the other card reader program first.")
            return
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=8765, access_log=False,
                                           proxy_headers=False, log_config=None))
    threading.Thread(target=server.run, daemon=True).start()
    worker = threading.Thread(target=monitor, daemon=True)
    worker.start()
    try:
        import pystray
        icon_image = Image.new("RGB", (64, 64), "#0F2C59")
        ImageDraw.Draw(icon_image).line([(14, 18), (32, 48), (50, 18)], fill="#C8A24A", width=9)
        # The pairing code is shown in the menu itself, which works on every desktop.
        menu = pystray.Menu(
            pystray.MenuItem(lambda _: "รหัสจับคู่: " + core.code, lambda: None),
            pystray.MenuItem("เปิด VISITOR", lambda: webbrowser.open(APP_URL), default=True),
            pystray.MenuItem("เริ่มพร้อมเครื่อง", lambda: autostart(HERE, not autostart(HERE)), checked=lambda _: autostart(HERE)),
            pystray.MenuItem("ยกเลิกการจับคู่", lambda: core.unpair()),
            pystray.MenuItem("ออกจากโปรแกรม", lambda icon: icon.stop()),
        )
        tray = pystray.Icon("visitor-bridge", icon_image, "X-Stage VISITOR Bridge", menu)

        def attention():
            tray.notify("อ่านบัตรแล้ว กรุณาเลือกผู้รับพบ", "X-Stage VISITOR")
            webbrowser.open(APP_URL)

        core.attention = attention
        tray.run()
    except Exception:
        # No system tray (some Linux desktops): keep running in the terminal.
        shown = None
        while worker.is_alive():
            if not core.paired and core.code != shown:
                shown = core.code
                print("รหัสจับคู่:", shown, flush=True)
            time.sleep(2)


if __name__ == "__main__":
    main()
