import tempfile, unittest
from pathlib import Path
from unittest import mock
import platform_support as p


@unittest.skipIf(p.WINDOWS, "Windows uses DPAPI and the registry")
class Tests(unittest.TestCase):
    def test_no_key_store_means_nothing_on_disk(self):
        with tempfile.TemporaryDirectory() as d:
            store = p.Store()
            store.path = Path(d) / "state.bin"
            with mock.patch.object(p, "seal", side_effect=OSError):
                store.save({"token": "secret"})
            self.assertFalse(store.path.exists())

    def test_sealed_roundtrip(self):
        from cryptography.fernet import Fernet
        cipher = Fernet(Fernet.generate_key())
        with tempfile.TemporaryDirectory() as d, mock.patch.object(p, "keychain_cipher", return_value=cipher):
            store = p.Store()
            store.path = Path(d) / "state.bin"
            store.save({"token": "secret"})
            self.assertNotIn(b"secret", store.path.read_bytes())
            self.assertEqual(store.load(), {"token": "secret"})

    def test_autostart_toggle(self):
        with tempfile.TemporaryDirectory() as d, mock.patch.object(p, "autostart_file", return_value=Path(d) / "a"):
            self.assertTrue(p.autostart(Path(d), True))
            self.assertFalse(p.autostart(Path(d), False))


if __name__ == "__main__":
    unittest.main()
