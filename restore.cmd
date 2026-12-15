@echo off
rem Drag a backup from the backups folder onto this file to put it back.
cd /d "%~dp0"
if "%~1"=="" echo Drag a backup file onto restore.cmd.& pause & exit /b 1
if not exist "%~f1" echo There is no file %~f1& pause & exit /b 1
echo This replaces everything in the library with the copy in %~nx1.
set /p "ANSWER=Type YES to go on: "
if not "%ANSWER%"=="YES" echo Nothing was changed.& pause & exit /b 1
docker compose up -d --wait db || goto failed
docker compose exec -T db sh -c "MYSQL_PWD=$MYSQL_ROOT_PASSWORD exec mysql -uroot" < "%~f1" || goto failed
echo.
echo Restored. Refresh the page.
pause
exit /b 0
:failed
echo.
echo The restore did not work. Is Docker Desktop running?
pause
exit /b 1
