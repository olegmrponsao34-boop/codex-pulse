# Codex Pulse — установка на Windows (PowerShell)
#
# Применение (в PowerShell от имени пользователя):
#   .\scripts\install.ps1 [-Demo] [-Port 8765] [-InstallDir C:\codex-pulse]
#
# Для запуска панели как фоновой задачи используется локальная команда.
# Параметр для loopback-only получается по умолчанию: панель слушает 127.0.0.1.

param(
    [switch]$Demo,
    [int]$Port = 8765,
    [string]$InstallDir = "$env:LOCALAPPDATA\codex-pulse"
)

$ErrorActionPreference = 'Stop'

function Log($m) { Write-Host "[codex-pulse] $m" -ForegroundColor Cyan }
function Warn($m) { Write-Host "[codex-pulse] $m" -ForegroundColor Yellow }
function Die($m) { throw "[codex-pulse] $m" }

Log "Устанавливаю Codex Pulse (demo=$Demo, port=$Port)…"

# --- 1. Node.js >= 24 (winget) ------------------------------------------------
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
    Log "Устанавливаю Node.js через winget…"
    winget install --id OpenJS.NodeJSLTS --accept-source-agreements --accept-package-agreements
    # Обнови путь в текущем процессе
    $env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')
    $node = Get-Command node -ErrorAction Stop
}
$nodePath = $node.Source

# --- 2. Копирование исходников -------------------------------------------------
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$src = Split-Path -Parent $scriptDir
if ((Resolve-Path $src).Path -ne $InstallDir) {
    Log "Копирую в $InstallDir…"
    New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
    foreach ($d in 'src','public','bin','deploy') {
        Copy-Item -Recurse -Force "$src\$d" $InstallDir
    }
    Copy-Item -Force "$src\package.json" $InstallDir
    Copy-Item -Force "$src\.env.example" $InstallDir
}
$ServerFile = "$InstallDir\src\server.mjs"
if (-not (Test-Path $ServerFile)) { Die "server.mjs не найден: $ServerFile" }

# --- 3. Данные -------------------------------------------------------------------
$dataDir = Join-Path $env:LOCALAPPDATA 'codex-pulse-data'
New-Item -ItemType Directory -Force -Path "$dataDir","$dataDir\images","$dataDir\cache" | Out-Null

# --- 4. Проверка синтаксиса ---------------------------------------------------------
Log "Проверяю синтаксис…"
& $nodePath --check $ServerFile
if ($LASTEXITCODE -ne 0) { Die "Ошибка проверки синтаксиса" }

# --- 5. Фоновый запуск -------------------------------------------------------------
$env:PULSE_PORT = "$Port"
$env:PULSE_HOST = '127.0.0.1'
$env:PULSE_INSTALL_DIR = $InstallDir
$env:PULSE_PUBLIC_DIR = Join-Path $InstallDir 'public'
$env:PULSE_DATA_DIR = $dataDir
if ($Demo) { $env:PULSE_DEMO = '1' }

# Убираем предыдущие фоновые процессы, если они были
Get-Process -Name node -ErrorAction SilentlyContinue | Where-Object { $_.Path -like '*codex-pulse*' } | Stop-Process -Force -ErrorAction SilentlyContinue

Start-Process -FilePath $nodePath -ArgumentList "src\server.mjs" -WorkingDirectory $InstallDir -WindowStyle Hidden

Write-Host "`n┌──────────────────────────────────────────────────────────────┐"
Write-Host "  Codex Pulse готов                                           "
Write-Host "  Запуск:      cd $InstallDir && node src\server.mjs            "
Write-Host "  Панель:      http://127.0.0.1:$Port                          "
Write-Host "  Демо-режим:  $($env.PULSE_DEMO -eq '1')                        "
Write-Host "└──────────────────────────────────────────────────────────────┘"
Write-Host "`nАвтозапуск Windows-службы (NSSM, опционально):"
Write-Host "  nssm install CodexPulse $nodePath `"$ServerFile`""
Write-Host "`nКак запустить как фон в Windows вручную:"
Write-Host "  Start-Process node -ArgumentList \"src\server.mjs\" -WorkingDirectory `"$InstallDir`""