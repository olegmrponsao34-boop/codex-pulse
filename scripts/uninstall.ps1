# Codex Pulse — удаление (Windows, PowerShell)
#
# Применение: .\scripts\uninstall.ps1 [-Purge]
param(
    [switch]$Purge,
    [string]$InstallDir = "$env:LOCALAPPDATA\codex-pulse"
)

$ErrorActionPreference = 'Stop'

Write-Host "[codex-pulse] Останавливаю фоновый процесс…"
Get-Process -Name node -ErrorAction SilentlyContinue | Where-Object { $_.Path -like '*codex-pulse*' } | Stop-Process -Force -ErrorAction SilentlyContinue

Write-Host "[codex-pulse] Удаляю $InstallDir…"
if (Test-Path $InstallDir) { Remove-Item -Recurse -Force $InstallDir }

if ($Purge) {
    $data = Join-Path $env:LOCALAPPDATA 'codex-pulse-data'
    Write-Host "[codex-pulse] Purge: удаляю $data…"
    if (Test-Path $data) { Remove-Item -Recurse -Force $data }
}

Write-Host "[codex-pulse] Готово."
