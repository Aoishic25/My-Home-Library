@echo off
rem Double-click to start the site; saved files show up in it while this window is open.
cd /d "%~dp0"
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build --watch
pause
