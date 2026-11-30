$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path
$url = 'http://127.0.0.1:8765/'

$respondiendo = $false
try {
  $r = Invoke-WebRequest -Uri ($url + 'api/ping') -UseBasicParsing -TimeoutSec 2
  $respondiendo = ($r.StatusCode -eq 200)
} catch {}

if (-not $respondiendo) {
  Start-Process -FilePath 'node' -ArgumentList 'servidor-ui.js' -WorkingDirectory $raiz -WindowStyle Hidden
  Start-Sleep -Milliseconds 1200
}

Start-Process $url
Write-Host "Mati abierto en $url"
