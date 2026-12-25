@echo off
rem X-Stage VISITOR: opens in its own browser profile and prints passes without the confirmation window.
rem Passes go to the Windows default printer. Sign in once the first time.
set "ARGS=--kiosk-printing --user-data-dir="%LOCALAPPDATA%\XStageVisitorPrint" --app=https://webbase-x.github.io/xstage/visitor/"
set "KEY=SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe"
set "BROWSER=msedge"
reg query "HKLM\%KEY%" >nul 2>&1 && set "BROWSER=chrome"
reg query "HKCU\%KEY%" >nul 2>&1 && set "BROWSER=chrome"
start "" %BROWSER% %ARGS%
