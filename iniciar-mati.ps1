$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $raiz

Write-Host "=== Mati · asistente local ===" -ForegroundColor Cyan
$frase = Read-Host "¿Qué le pedís a Mati?"
if ([string]::IsNullOrWhiteSpace($frase)) { Write-Host "Sin pedido. Hasta luego."; exit 0 }

$aprobar = Read-Host "¿Aprobar herramientas sin preguntar? [s/N]"
$args = @('src/mati.js', $frase, '--json')
if ($aprobar -match '^[sS]') { $args += '--yes' }

& node @args
Write-Host ""
Read-Host "Enter para cerrar"
