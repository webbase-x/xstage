import unittest
from tools.preview_publish_guard import source_identity, should_publish, validate_summary


class PreviewPublishGuardTests(unittest.TestCase):
    def feed(self, **changes):
        data = dict(channel="preview", platform="windows-x64", version="1.0.90", build=1090)
        data.update(changes)
        return data

    def test_monotonic_version_and_build(self):
        self.assertTrue(should_publish(self.feed(), "1.0.91", 1091))
        self.assertTrue(should_publish(self.feed(), "1.1.0", 1100))
        self.assertFalse(should_publish(self.feed(), "1.0.90", 1090))
        for version, build in (("1.0.91", 1090), ("1.0.90", 1091), ("1.0.89", 1089),
                               ("1.0.89", 1091), ("1.0.91", 1089)):
            with self.subTest(version=version, build=build), self.assertRaises(ValueError):
                should_publish(self.feed(), version, build)

    def test_reject_bad_manifest_and_wrong_channel(self):
        self.assertEqual(source_identity(dict(platform="windows", source_imported=True,
                                              version="1.0.91", build=1091)), ("1.0.91", 1091))
        for bad in (dict(version="1.0.91\nEVIL=1"), dict(build=True), dict(build="1091"),
                    dict(source_imported=False), dict(platform="android")):
            manifest = dict(platform="windows", source_imported=True, version="1.0.91", build=1091)
            manifest.update(bad)
            with self.assertRaises(ValueError):
                source_identity(manifest)
        with self.assertRaises(ValueError):
            should_publish(self.feed(channel="stable"), "1.0.91", 1091)

    def test_mandatory_regression_summary(self):
        summary = dict(schema=1, **{"pass": True}, tests_run=1298, fatal=None,
                       failures=[], errors=[], skipped_count=81)
        validate_summary(summary)
        for bad in ({"pass": False}, {"tests_run": 0}, {"fatal": "crash"},
                    {"failures": [{}]}, {"errors": [{}]}):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                validate_summary({**summary, **bad})
