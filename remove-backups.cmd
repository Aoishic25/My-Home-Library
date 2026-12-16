@echo off
rem Double-click to stop the daily automatic backups. Your saved backups stay.
schtasks /Delete /TN "My Home Library backup" /F >nul 2>&1
echo Automatic backups are off. (backup.cmd still saves one by hand.)
pause
