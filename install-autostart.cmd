@echo off
rem Double-click once: the library then starts by itself whenever you sign in to Windows.
rem (remove-autostart.cmd turns it off again. Running this twice is harmless.)
cd /d "%~dp0"
set "RUN=HKCU\Software\Microsoft\Windows\CurrentVersion\Run"
reg add "%RUN%" /v "My Home Library" /t REG_SZ /d "powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File \"%~dp0autostart.ps1\"" /f >nul
if errorlevel 1 (
    echo That did not work. Try again, or tell Claude what this window says.
    pause
    exit /b 1
)
echo The library will now start by itself when you sign in to Windows.
echo.
reg query "%RUN%" /v "Docker Desktop" >nul 2>&1
if errorlevel 1 (
    echo One more thing: Docker Desktop is not set to start when you sign in.
    echo Open Docker Desktop, then Settings, then General, and turn on
    echo "Start Docker Desktop when you sign in to your computer".
    echo.
)
echo After a sign-in it takes a minute or two. What it did is written to autostart.log.
pause
