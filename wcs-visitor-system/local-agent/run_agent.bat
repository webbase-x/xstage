@echo off
cd /d "%~dp0"
set PYTHONUTF8=1
.venv\Scripts\python.exe -m uvicorn agent:app --host 127.0.0.1 --port 8765 --no-access-log --no-proxy-headers
pause
