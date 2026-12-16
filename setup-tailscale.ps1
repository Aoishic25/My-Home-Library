# Sets up the private https address for the library (see README, "On your phone").
# Asks for the one-time key from your Tailscale account, keeps it only in .env (never in git),
# starts the tailscale container, and prints the address to open on the phone.
Set-Location -LiteralPath $PSScriptRoot
$envFile = Join-Path $PSScriptRoot '.env'
if (-not (Test-Path $envFile)) { Write-Host 'There is no .env file here. Run start.cmd once first.'; exit 1 }

function Set-EnvValue($name, $value) {
    $lines = @(Get-Content -LiteralPath $envFile | Where-Object { $_ -notmatch "^\s*$name\s*=" })
    $lines += "$name=$value"
    Set-Content -LiteralPath $envFile -Value $lines -Encoding ASCII
}

Write-Host ''
Write-Host 'In your Tailscale account: Settings > Keys > Generate auth key (tick "Reusable" off, "Ephemeral" off).'
Write-Host 'Also under DNS, make sure "HTTPS Certificates" is enabled.'
$secure = Read-Host 'Paste the key here (it will not show) and press Enter' -AsSecureString
$key = [System.Net.NetworkCredential]::new('', $secure).Password.Trim()
if ($key -notmatch '^tskey-[A-Za-z0-9-]+$') { Write-Host 'That does not look like a Tailscale key (it starts with tskey-). Nothing was changed.'; exit 1 }

Set-EnvValue 'TS_AUTHKEY' $key
Set-EnvValue 'COMPOSE_PROFILES' 'tailscale'
Write-Host 'Starting the library with the private address...'
& docker compose up -d
if ($LASTEXITCODE -ne 0) { Write-Host 'docker compose failed. Is Docker Desktop running?'; exit 1 }

$name = $null
for ($i = 0; $i -lt 30 -and -not $name; $i++) {
    Start-Sleep -Seconds 3
    try {
        $status = (& docker compose exec -T tailscale tailscale status --json 2>$null) -join '' | ConvertFrom-Json
        if ($status.BackendState -eq 'Running' -and $status.Self.DNSName) { $name = $status.Self.DNSName.TrimEnd('.') }
    } catch { }
}
# the key is only needed once; the login is remembered in the tailscale-state volume
Set-EnvValue 'TS_AUTHKEY' ''
if (-not $name) { Write-Host 'It did not connect in time. Check the key, then run this again. (docker compose logs tailscale shows why.)'; exit 1 }
Write-Host ''
Write-Host "Done. On the phone, with the Tailscale app signed in to the same account, open:"
Write-Host "    https://$name"
Write-Host 'The first time may take a minute while the certificate is made.'
