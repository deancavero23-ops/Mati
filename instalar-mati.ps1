$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Instalando Mati desde: $raiz" -ForegroundColor Cyan

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
  Write-Error "Node.js no está instalado. Descargalo desde nodejs.org y volvé a ejecutar este script."
  exit 1
}
Write-Host "Node.js: $(node --version)" -ForegroundColor Green

$ollamaExe = '$env:LOCALAPPDATA\Programs\Ollama\ollama.exe'
if (Test-Path $ollamaExe) {
  Write-Host "Ollama: encontrado" -ForegroundColor Green
} else {
  Write-Host "Ollama: no está en la ruta esperada. Mati lo necesita para pensar." -ForegroundColor Yellow
}

try {
  $tags = Invoke-RestMethod -Uri 'http://127.0.0.1:11434/api/tags' -TimeoutSec 5
  $nombres = @($tags.models | ForEach-Object { $_.name })
  Write-Host ("Modelos locales: " + ($nombres -join ', ')) -ForegroundColor Green
} catch {
  Write-Host "Ollama no responde en 127.0.0.1:11434. Inicialo antes de usar Mati." -ForegroundColor Yellow
}

if (-not (Test-Path (Join-Path $raiz 'config.json'))) {
  Write-Error "Falta config.json en la carpeta de Mati."
  exit 1
}

$claveTele = Test-Path (Join-Path $raiz 'tmp\tv-client-key.json')
Write-Host ("Tele emparejada: " + $(if ($claveTele) { 'si' } else { 'no' })) -ForegroundColor Green

$iniciar = Join-Path $raiz 'iniciar-mati.ps1'
if (-not (Test-Path $iniciar)) {
  Write-Error "Falta iniciar-mati.ps1."
  exit 1
}

$escritorio = [Environment]::GetFolderPath('Desktop')
$shell = New-Object -ComObject WScript.Shell
$acceso = Join-Path $escritorio 'Mati.lnk'
$atajo = $shell.CreateShortcut($acceso)
$atajo.TargetPath = 'powershell.exe'
$atajo.Arguments = '-NoProfile -ExecutionPolicy Bypass -File "' + $iniciar + '"'
$atajo.WorkingDirectory = $raiz
$atajo.Description = 'Mati - asistente local, sin internet'
$atajo.Save()

Write-Host "Acceso directo creado: $acceso" -ForegroundColor Cyan
Write-Host "Probando Mati..." -ForegroundColor Cyan
& node (Join-Path $raiz 'src\mati.js') 'hola Mati' --json
Write-Host "Listo. Doble clic en Mati.lnk del Escritorio para hablarle." -ForegroundColor Green
