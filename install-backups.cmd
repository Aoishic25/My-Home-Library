@echo off
rem Double-click once: a backup is saved by itself every day (see README, "Backups").
rem Running this twice is harmless. remove-backups.cmd turns it off.
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$a = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument ('-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File \"{0}backup-auto.ps1\"' -f '%~dp0');" ^
  "$t = @((New-ScheduledTaskTrigger -Daily -At 12:00), (New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME));" ^
  "$s = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 30);" ^
  "Register-ScheduledTask -TaskName 'My Home Library backup' -Action $a -Trigger $t -Settings $s -Force | Out-Null"
if errorlevel 1 (
    echo That did not work. Try again, or tell Claude what this window says.
    pause
    exit /b 1
)
echo A backup will now be saved every day at 12:00, or when you next sign in if the
echo computer was off. The newest 10 are kept in the backups folder.
echo.
if not exist backup-copy-to.txt (
    echo To also copy each backup somewhere safer, such as a USB stick or a OneDrive folder,
    echo make a file called backup-copy-to.txt here containing just that folder's path.
    echo.
)
echo What it did is written to backup.log.
pause
