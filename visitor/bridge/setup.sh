#!/bin/sh
# macOS: needs Python 3.12+. Linux: first install pcscd, libpcsclite-dev, swig, python3-venv and a keyring service.
set -e
cd "$(dirname "$0")"
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
[ -f Sarabun-Regular.ttf ] || curl --fail --location https://raw.githubusercontent.com/google/fonts/main/ofl/sarabun/Sarabun-Regular.ttf -o Sarabun-Regular.ttf
[ -f .env ] || cp .env.example .env
.venv/bin/python -m unittest test_core test_platform
exec .venv/bin/python bridge.py
