# Starts the library when you sign in to Windows (install-autostart.cmd arranges that).
# It waits for Docker Desktop, then brings the site up as it was last built, without
# the file watching that start.cmd adds. Progress is written to autostart.log.
param([switch]$DryRun)

Set-Location -LiteralPath $PSScriptRoot
$log = Join-Path $PSScriptRoot 'autostart.log'
function Write-Log($text) { ('{0:yyyy-MM-dd HH:mm:ss}  {1}' -f (Get-Date), $text) | Add-Content -LiteralPath $log }
Set-Content -LiteralPath $log -Value $null
Write-Log 'Signed in. Waiting for Docker Desktop.'

function Test-Engine { & docker info *> $null; return ($LASTEXITCODE -eq 0) }

# Docker Desktop normally starts itself at sign-in; start it if it did not
$started = $false
for ($waited = 0; $waited -lt 600; $waited += 5) {
    if (Test-Engine) { $started = $true; break }
    if ($waited -eq 60 -and -not (Get-Process -Name 'Docker Desktop' -ErrorAction SilentlyContinue)) {
        $exe = @("$env:LOCALAPPDATA\Programs\DockerDesktop\Docker Desktop.exe", "$env:ProgramFiles\Docker\Docker\Docker Desktop.exe") |
            Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
        if ($exe) { Write-Log 'Docker Desktop was not running. Starting it.'; if (-not $DryRun) { Start-Process -FilePath $exe } }
    }
    Start-Sleep -Seconds 5
}
if (-not $started) { Write-Log 'Docker did not become ready within 10 minutes. Giving up.'; exit 1 }

Write-Log 'Docker is ready. Starting the library.'
if ($DryRun) { Write-Log 'Dry run: would run docker compose up -d --build'; exit 0 }
& docker compose -f docker-compose.yml up -d --build 2>&1 | ForEach-Object { Write-Log "$_" }
if ($LASTEXITCODE -ne 0) { Write-Log 'docker compose failed.'; exit 1 }
Write-Log 'The library is running at http://localhost:3000'
