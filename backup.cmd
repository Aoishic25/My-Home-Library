@echo off
rem Double-click to save a copy of every database (catalogue, shelves, decorations, reading) in backups\
cd /d "%~dp0"
if not exist backups mkdir backups
for /f %%d in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd-HHmmss"') do set "FILE=backups\library-%%d.sql"
docker compose up -d --wait db || goto failed
docker compose exec -T db sh -c "MYSQL_PWD=$MYSQL_ROOT_PASSWORD exec mysqldump -uroot --databases shelf collection names writer tracker --add-drop-database --routines --triggers --single-transaction --hex-blob" > "%FILE%.part" || goto failed
move /y "%FILE%.part" "%FILE%" >nul || goto failed
echo.
echo Saved %FILE%
echo Keep a copy somewhere else too, such as a USB stick or a cloud drive.
if not "%~1"=="quiet" pause
exit /b 0
:failed
if exist "%FILE%.part" del "%FILE%.part"
echo.
echo The backup did not work. Is Docker Desktop running?
if not "%~1"=="quiet" pause
exit /b 1
