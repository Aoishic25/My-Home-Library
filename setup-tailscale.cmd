@echo off
rem Double-click once to give the library a private https address for your phone (see README).
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup-tailscale.ps1"
echo.
pause
