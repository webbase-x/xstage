@echo off
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe py -3.12 -m venv .venv || goto fail
.venv\Scripts\python.exe -m pip install -r requirements.txt || goto fail
if not exist Sarabun-Regular.ttf curl.exe --fail --location https://raw.githubusercontent.com/google/fonts/main/ofl/sarabun/Sarabun-Regular.ttf -o Sarabun-Regular.ttf || goto fail
if not exist .env copy .env.example .env
.venv\Scripts\python.exe -m unittest test_core || goto fail
start "" .venv\Scripts\pythonw.exe bridge.py
exit /b
:fail
echo Setup failed. Check Python 3.12 and internet connection.
pause
