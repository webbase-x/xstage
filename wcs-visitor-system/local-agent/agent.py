import base64, io, os, re, subprocess, threading
from uuid import UUID
from pathlib import Path
from contextlib import suppress
import numpy as np
import cv2, qrcode
from PIL import Image, ImageDraw, ImageFont, ImageOps
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from starlette.concurrency import run_in_threadpool

load_dotenv()
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
origins = [
    s.strip()
    for s in os.getenv("ALLOWED_ORIGINS", "").split(",")
    if s.strip().startswith(("https://", "http://localhost:"))
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["GET", "POST"],
    allow_headers=["content-type", "x-wcs"],
)
lock = threading.Lock()


@app.middleware("http")
async def protect(req: Request, call_next):
    if (
        req.headers.get("origin") not in origins
        or req.headers.get("host") != "127.0.0.1:8765"
        or (req.method != "OPTIONS" and req.headers.get("x-wcs") != "1")
    ):
        return JSONResponse({}, 403)
    try:
        if (
            req.method == "POST"
            and not 0 < int(req.headers.get("content-length", "0")) <= 4000000
        ):
            return JSONResponse({}, 413)
        r = await call_next(req)
    except Exception:
        r = JSONResponse(
            {"error": "device"},
            422,
            headers={"Access-Control-Allow-Origin": req.headers["origin"]},
        )
    r.headers["Cache-Control"] = "no-store"
    r.headers["Access-Control-Allow-Private-Network"] = "true"
    return r


def reader():
    from smartcard.System import readers

    return readers()[int(os.getenv("READER", "0"))]


@app.get("/card-present")
def card_present():
    # Probe the slot without issuing an APDU or returning a card identifier.
    from smartcard.Exceptions import NoCardException
    with lock:
        connection = reader().createConnection()
        try:
            connection.connect()
        except NoCardException:
            return {"present": False}
        connection.disconnect()
        return {"present": True}


@app.get("/health")
def health():
    result = dict(card=False, camera=False, printer=False)
    with suppress(Exception):
        result["card"] = bool(reader())
    with suppress(Exception):
        import win32print as w

        handle = w.OpenPrinter(os.environ["PRINTER"])
        try:
            info = w.GetPrinter(handle, 2)
            result["printer"] = not bool(info["Status"] & (2 | 8 | 16 | 128 | 4096))
        finally:
            w.ClosePrinter(handle)
    with suppress(Exception):
        from pygrabber.dshow_graph import FilterGraph

        result["camera"] = bool(FilterGraph().get_input_devices())
    return result


def jpeg(im):
    im = im.convert("RGB")
    im.thumbnail((520, 650))
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=88)
    return base64.b64encode(buf.getvalue()).decode()


def clean(s):
    if len(re.findall(r"\d", s)) >= 13:
        raise ValueError()
    return " ".join(s.replace("#", " ").replace("\0", "").split())


def chip(c, address):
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
    addr = clean(read(0x1579, 100).decode("tis-620")) if address else ""
    raw = b"".join(read(0x17B + i * 255, 255) for i in range(20))
    return dict(full_name=name, address=addr, photo=jpeg(Image.open(io.BytesIO(raw))))


@app.get("/read-idcard")
def card(address: bool = False):
    with lock:
        c = reader().createConnection()
        c.connect()
        try:
            return chip(c, address)
        finally:
            c.disconnect()


def scan(data, ocr):
    with lock:
        im = None
        try:
            with Image.open(io.BytesIO(data)) as source:
                if source.format != "JPEG" or source.width * source.height > 5000000:
                    raise ValueError()
            im = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
            h, w = im.shape[:2]
            model = cv2.FaceDetectorYN.create("yunet.onnx", "", (w, h), 0.86)
            faces = model.detect(im)[1]
            if faces is None:
                raise ValueError()
            x, y, a, b = map(int, max(faces, key=lambda f: f[2] * f[3])[:4])
            crop = im[
                max(0, y - int(0.28 * b)) : y + int(1.18 * b),
                max(0, x - int(0.18 * a)) : x + int(1.18 * a),
            ]
            if ocr and crop.shape[0] * crop.shape[1] > 0.45 * w * h:
                raise ValueError()
            photo = jpeg(Image.fromarray(cv2.cvtColor(crop, cv2.COLOR_BGR2RGB)))
            name = ""
            if ocr:
                # Pipe directly to OCR. Do not use a temporary image file.
                text = subprocess.run(
                    [
                        os.getenv("TESSERACT", "tesseract"),
                        "stdin",
                        "stdout",
                        "-l",
                        "tha",
                        "--psm",
                        "6",
                        "-c",
                        "tessedit_char_blacklist=0123456789๐๑๒๓๔๕๖๗๘๙",
                    ],
                    input=data,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.DEVNULL,
                    timeout=15,
                    check=True,
                ).stdout.decode()
                for line in text.splitlines():
                    m = re.search(
                        r"(?:ชื่อ(?:ตัวและชื่อสกุล)?|นาย|นางสาว|นาง|ด\.ช\.|ด\.ญ\.)\s*[: ]*([ก-๎]+\s+[ก-๎]+)",
                        line,
                    )
                    if m:
                        name = m[1]
                        break
            return dict(photo=photo, full_name=name)
        finally:
            if im is not None:
                im.fill(0)
            data[:] = bytes(len(data))


@app.post("/scan-other-card")
async def other(request: Request, ocr: bool = True):
    data = bytearray()
    async for part in request.stream():
        data.extend(part)
    return await run_in_threadpool(scan, data, ocr)


def receipt(v):
    width = 384 if os.getenv("PAPER_MM") == "58" else 576
    fontfile = os.getenv("FONT", "Sarabun-Regular.ttf")
    paper = Image.new("L", (width, 3000), 255)
    d = ImageDraw.Draw(paper)
    y = 8

    def center(im, size):
        nonlocal y
        pic = ImageOps.contain(im.convert("L"), (size, size), Image.Resampling.LANCZOS)
        paper.paste(pic, ((width - pic.width) // 2, y))
        y += pic.height + 8

    def line(s, size=28):
        nonlocal y
        font = ImageFont.truetype(fontfile, size)
        current = ""
        for ch in clean(s) + "\n":
            if ch == "\n" or d.textlength(current + ch, font=font) > width - 20:
                d.text((width // 2, y), current, font=font, anchor="mt", fill=0)
                y += size + 12
                current = ""
            current += ch

    center(Image.open("../web-app/public/icon-192.png"), 108)
    line("โรงเรียนวรนารีเฉลิม จังหวัดสงขลา", 23)
    line("ในพระอุปถัมภ์สมเด็จพระเจ้าพี่นางเธอ", 18)
    line("เจ้าฟ้ากัลยาณิวัฒนา กรมหลวงนราธิวาสราชนครินทร์", 16)
    line("ใบผ่าน ว.ฉ. • " + v["pass_no"], 24)
    if v.get("photo"):
        center(Image.open(io.BytesIO(base64.b64decode(v["photo"], validate=True))), 196)
    line(v["full_name"][:120])
    line("พบ " + v["contact_person"][:120], 24)
    line("เข้า " + v["time"], 22)
    qr = qrcode.QRCode(box_size=6, border=4)
    qr.add_data(str(UUID(v["qr_token"])))
    img = qr.make_image().convert("L")
    center(img, img.width)
    line("กรุณาสแกนคืนบัตรก่อนออก", 22)
    return paper.crop((0, 0, width, y + 14)).convert(
        "1", dither=Image.Dither.FLOYDSTEINBERG
    )


@app.post("/print-pass")
def print_pass(v: dict):
    from escpos.printer import Win32Raw

    with lock:
        ticket = receipt(v)
        p = Win32Raw(os.environ["PRINTER"])
        try:
            p.image(ticket)
            p.cut()
        finally:
            p.close()
    return {"printed": True}
