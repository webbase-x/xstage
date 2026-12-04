"""High-contrast theme for Karaoke PC's catalog window only."""
from tkinter import ttk

BG = "#101A2C"
PANEL = "#17263B"
FIELD = "#0D1728"
INK = "#F5F8FF"
MUTED = "#C4D3E8"
BORDER = "#607B9B"
BUTTON = "#28415F"
ACCENT = "#50E3D5"
ACCENT_INK = "#08252A"
DISABLED = "#253247"
DISABLED_INK = "#B0BED1"
WARNING = "#FFD17A"
ERROR = "#FFABAC"
SUCCESS = "#86E6B4"


def install_catalog_styles(widget):
    style = ttk.Style(widget)
    style.configure("Catalog.TFrame", background=BG)
    style.configure("Catalog.TLabel", background=BG, foreground=INK)
    style.configure("Catalog.Muted.TLabel", background=BG, foreground=MUTED)
    for state, color in (("Warning", WARNING), ("Error", ERROR), ("Success", SUCCESS)):
        style.configure("Catalog."+state+".TLabel", background=BG, foreground=color)
    style.configure("Catalog.TLabelframe", background=BG, bordercolor=BORDER,
                    lightcolor=BORDER, darkcolor=BORDER, relief="solid", borderwidth=1)
    style.configure("Catalog.TLabelframe.Label", background=BG, foreground=ACCENT,
                    font=("Leelawadee UI", 11, "bold"))
    style.configure("Catalog.TNotebook", background=BG, bordercolor=BORDER, borderwidth=0)
    style.configure("Catalog.TNotebook.Tab", background=BUTTON, foreground=INK,
                    padding=(8, 8), font=("Leelawadee UI", 10, "bold"),
                    bordercolor=BORDER, lightcolor=BUTTON, darkcolor=BUTTON)
    style.map("Catalog.TNotebook.Tab",
              background=[("disabled", DISABLED), ("selected", ACCENT), ("active", "#385574")],
              foreground=[("disabled", DISABLED_INK), ("selected", ACCENT_INK), ("!selected", INK)],
              lightcolor=[("selected", ACCENT)], darkcolor=[("selected", ACCENT)])
    for name, bg, fg, hover in (
        ("Catalog.TButton", BUTTON, INK, "#385574"),
        ("Catalog.Accent.TButton", ACCENT, ACCENT_INK, "#8AF4E8"),
        ("Catalog.Cancel.TButton", "#713A42", INK, "#944650"),
    ):
        style.configure(name, background=bg, foreground=fg, padding=(10, 8),
                        bordercolor=BORDER, lightcolor=bg, darkcolor=bg,
                        font=("Leelawadee UI", 10, "bold"))
        style.map(name,
                  background=[("disabled", DISABLED), ("pressed", hover), ("active", hover)],
                  foreground=[("disabled", DISABLED_INK), ("!disabled", fg)],
                  lightcolor=[("disabled", DISABLED)], darkcolor=[("disabled", DISABLED)])
    style.configure("Catalog.TEntry", fieldbackground=FIELD, foreground=INK,
                    bordercolor=BORDER, lightcolor=BORDER, darkcolor=BORDER, padding=7)
    style.map("Catalog.TEntry", fieldbackground=[("readonly", FIELD), ("disabled", DISABLED)],
              foreground=[("disabled", DISABLED_INK), ("readonly", INK)])
    style.configure("Catalog.TCheckbutton", background=BG, foreground=INK,
                    indicatorcolor=FIELD, indicatorforeground=ACCENT)
    style.map("Catalog.TCheckbutton", background=[("active", BG)],
              foreground=[("disabled", DISABLED_INK), ("!disabled", INK)])
    style.configure("Catalog.Horizontal.TProgressbar", background=ACCENT, troughcolor=FIELD,
                    bordercolor=BORDER, lightcolor=ACCENT, darkcolor=ACCENT, thickness=13)
    return style
