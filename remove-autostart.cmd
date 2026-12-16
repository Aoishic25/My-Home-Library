@echo off
rem Double-click to stop the library starting by itself when you sign in to Windows.
reg delete "HKCU\Software\Microsoft\Windows\CurrentVersion\Run" /v "My Home Library" /f >nul 2>&1
echo The library no longer starts by itself. (start.cmd still starts it by hand.)
pause
