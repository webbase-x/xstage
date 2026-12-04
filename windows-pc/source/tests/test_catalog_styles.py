"""Contrast and state-map regression for the catalog-only palette."""
import unittest
from unittest.mock import patch
from karaoke import catalog_styles as s


def luminance(color):
    rgb = [int(color[i:i+2], 16)/255 for i in (1,3,5)]
    linear = [v/12.92 if v <= 0.04045 else ((v+0.055)/1.055)**2.4 for v in rgb]
    return sum(a*b for a,b in zip(linear,(0.2126,0.7152,0.0722)))


def contrast(a,b):
    x,y = sorted((luminance(a),luminance(b)))
    return (y+0.05)/(x+0.05)


class CatalogStyleTests(unittest.TestCase):
    def test_text_contrast(self):
        for fg,bg in [(s.INK,s.BG),(s.MUTED,s.BG),(s.INK,s.BUTTON),
                      (s.ACCENT_INK,s.ACCENT),(s.DISABLED_INK,s.DISABLED),
                      (s.WARNING,s.BG),(s.ERROR,s.BG),(s.SUCCESS,s.BG),
                      (s.INK,s.FIELD)]:
            with self.subTest(fg=fg,bg=bg):
                self.assertGreaterEqual(contrast(fg,bg),4.5)

    def test_selected_tab_and_disabled_accent_have_explicit_maps(self):
        with patch.object(s.ttk,"Style") as factory:
            style=s.install_catalog_styles(None)
            maps={call.args[0]:call.kwargs for call in style.map.call_args_list}
            self.assertIn(("selected",s.ACCENT),maps["Catalog.TNotebook.Tab"]["background"])
            self.assertIn(("selected",s.ACCENT_INK),maps["Catalog.TNotebook.Tab"]["foreground"])
            self.assertIn(("disabled",s.DISABLED),maps["Catalog.Accent.TButton"]["background"])
            self.assertIn(("disabled",s.DISABLED_INK),maps["Catalog.Accent.TButton"]["foreground"])
            self.assertTrue(all(call.args[0].startswith("Catalog.") for call in style.configure.call_args_list))
