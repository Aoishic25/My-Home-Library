# Saves a backup without asking, and tidies up. Run by the daily task that install-backups.cmd sets up.
#  - skips if the newest backup is less than 20 hours old
#  - keeps the newest 14 backups in backups\ and deletes older ones (only files named library-<date>-<time>.sql)
#  - if backup-copy-to.txt holds a folder path (a USB stick, OneDrive...), copies the new backup there too
# What it did is written to backup.log.
param([int]$Keep = 14, [int]$MinHours = 20)

Set-Location -LiteralPath $PSScriptRoot
$log = Join-Path $PSScriptRoot 'backup.log'
function Write-Log($text) { ('{0:yyyy-MM-dd HH:mm:ss}  {1}' -f (Get-Date), $text) | Add-Content -LiteralPath $log }
if ((Test-Path $log) -and (Get-Item $log).Length -gt 200KB) { Remove-Item $log }

$dir = Join-Path $PSScriptRoot 'backups'
$pattern = '^library-\d{4}-\d{2}-\d{2}-\d{6}\.sql$' # other files in there are never deleted
$newest = Get-ChildItem -LiteralPath $dir -Filter 'library-*.sql' -ErrorAction SilentlyContinue | Where-Object { $_.Name -match $pattern } | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if ($newest -and ((Get-Date) - $newest.LastWriteTime).TotalHours -lt $MinHours) {
    Write-Log "Skipped: the newest backup ($($newest.Name)) is recent enough."
    exit 0
}

& docker info *> $null
if ($LASTEXITCODE -ne 0) { Write-Log 'Docker is not running, so no backup was made.'; exit 1 }

& (Join-Path $PSScriptRoot 'backup.cmd') quiet | Out-Null
if ($LASTEXITCODE -ne 0) { Write-Log 'The backup failed.'; exit 1 }

$made = Get-ChildItem -LiteralPath $dir -Filter 'library-*.sql' | Where-Object { $_.Name -match $pattern } | Sort-Object LastWriteTime -Descending
$latest = $made | Select-Object -First 1
Write-Log "Saved $($latest.Name) ($([math]::Round($latest.Length / 1KB)) KB)."

$made | Select-Object -Skip $Keep | ForEach-Object { Remove-Item -LiteralPath $_.FullName; Write-Log "Removed the old backup $($_.Name)." }

$copyFile = Join-Path $PSScriptRoot 'backup-copy-to.txt'
if (Test-Path $copyFile) {
    $target = (Get-Content -LiteralPath $copyFile -TotalCount 1).Trim()
    if ($target -and (Test-Path -LiteralPath $target -PathType Container)) {
        Copy-Item -LiteralPath $latest.FullName -Destination $target -Force
        Get-ChildItem -LiteralPath $target -Filter 'library-*.sql' | Where-Object { $_.Name -match $pattern } | Sort-Object LastWriteTime -Descending | Select-Object -Skip $Keep | Remove-Item
        Write-Log "Copied it to $target."
    } else {
        Write-Log "Could not copy: '$target' is not a folder that exists right now."
    }
}
