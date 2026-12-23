@echo off
setlocal
cd /d "%~dp0"
set PYTHONUTF8=1
if not exist .venv\Scripts\python.exe (
  py -3.12 -m venv .venv || goto fail
)
.venv\Scripts\python.exe -m pip install -r requirements.txt || goto fail
if not exist yunet.onnx (
  curl.exe --fail --location https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx -o yunet.tmp || goto fail
  move /Y yunet.tmp yunet.onnx
)
if not exist Sarabun-Regular.ttf (
  curl.exe --fail --location https://raw.githubusercontent.com/google/fonts/main/ofl/sarabun/Sarabun-Regular.ttf -o font.tmp || goto fail
  move /Y font.tmp Sarabun-Regular.ttf
)
if not exist .env copy ..\.env.example .env
.venv\Scripts\python.exe -m unittest || goto fail
echo Set PRINTER and PAPER_MM in .env, save and close Notepad.
echo Thai OCR requires Tesseract with tha.traineddata.
start /wait notepad.exe .env
call run_agent.bat
exit /b
:fail
echo Setup failed. Check Python 3.12 and internet connection.
pause
exit /b 1
