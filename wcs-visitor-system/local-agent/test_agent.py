import unittest, io, uuid
import agent
from PIL import Image


class Fake:
    def getATR(self):
        return [59, 103]

    def transmit(self, c):
        if c[1] == 164:
            return [], 144, 0
        pos = c[2] * 256 + c[3]
        self.offsets.append(pos)
        if pos in [17, 5497]:
            return b"Test#Name".ljust(100), 144, 0
        start = pos - 379
        return self.data[start : start + 255], 144, 0


class Tests(unittest.TestCase):
    def test_card(self):
        f = Fake()
        buf = io.BytesIO()
        Image.new("RGB", (80, 100)).save(buf, "JPEG")
        f.data = buf.getvalue().ljust(5100)
        for address in [False, True]:
            f.offsets = []
            v = agent.chip(f, address)
            self.assertEqual(
                f.offsets,
                [17] + ([5497] if address else []) + [379 + 255 * i for i in range(20)],
            )
            self.assertEqual(bool(v["address"]), address)
            img = agent.receipt(
                dict(
                    v,
                    qr_token=str(uuid.uuid4()),
                    pass_no="WCS-20261223-001",
                    contact_person="ครูทดสอบ",
                    time="23/12/2569 10:00",
                )
            )
            self.assertEqual(img.mode, "1")

    def test_privacy(self):
        self.assertRaises(ValueError, agent.clean, "1 " * 13)
        buf = bytearray(b"bad image")
        self.assertRaises(Exception, agent.scan, buf, True)
        self.assertFalse(any(buf))
