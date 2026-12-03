"""Regression coverage for independent Windows update feeds."""
import unittest
from unittest.mock import patch
from urllib.error import URLError

from karaoke import program_updates as updater


class PreviewFeedFallbackTests(unittest.TestCase):
    def preview(self):
        return dict(available=True, version='1.0.91', build=1091,
                    installer_file='X-StageKaraoke.exe', sha256='a' * 64,
                    channel='preview', platform='windows-x64',
                    download_url=updater.DOWNLOADS + 'X-StageKaraoke.exe')

    def test_stable_network_failure_allows_verified_preview(self):
        with patch.object(updater, '_read_feed', side_effect=[URLError('offline'), self.preview()]):
            result = updater.check_release('1.0.88', 1088)
        self.assertEqual(result['channel'], 'preview')
        self.assertEqual(result['version'], '1.0.91')

    def test_invalid_stable_json_allows_preview(self):
        with patch.object(updater, '_read_feed', side_effect=[ValueError('bad JSON'), self.preview()]):
            self.assertEqual(updater.check_release('1.0.88', 1088)['channel'], 'preview')

    def test_stable_failure_is_not_reported_as_up_to_date(self):
        with patch.object(updater, '_read_feed', side_effect=[URLError('offline'), {'available': False}]):
            with self.assertRaises(URLError):
                updater.check_release('1.0.88', 1088)

    def test_invalid_preview_hash_still_rejected(self):
        preview = dict(self.preview(), sha256='invalid')
        with patch.object(updater, '_read_feed', side_effect=[URLError('offline'), preview]):
            with self.assertRaises(ValueError):
                updater.check_release('1.0.88', 1088)

    def test_stable_remains_preferred(self):
        with patch.object(updater, '_read_feed', return_value=self.preview()) as read:
            self.assertEqual(updater.check_release('1.0.88', 1088)['channel'], 'stable')
            read.assert_called_once_with(updater.FEED)
