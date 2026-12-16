@echo off
rem Double-click if you forget the site password: it is forgotten, and the next person to open the site chooses a new one.
cd /d "%~dp0"
echo This removes the site password. Until you open the site and choose a new one,
echo anyone who can reach it can set one, so do it straight away.
echo.
set /p ok=Type YES to go on: 
if /i not "%ok%"=="YES" (
    echo Nothing was changed.
    pause
    exit /b
)
docker compose exec -T app node lib/reset-auth.js
pause
