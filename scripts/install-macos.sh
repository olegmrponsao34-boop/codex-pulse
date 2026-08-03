#!/usr/bin/env bash
#
# Codex Pulse — установка на macOS (launchd)
#
# Применение:
#   ./scripts/install-macos.sh [--demo] [--port=NNNN]
#
# Требования: Homebrew
#
set -euo pipefail

DEMO=0
PORT=8765
INSTALL_DIR=/opt/codex-pulse

for arg in "$@"; do
  case "$arg" in
    --demo) DEMO=1 ;;
    --install-dir=*) INSTALL_DIR="${arg#*=}" ;;
    --port=*) PORT="${arg#*=}" ;;
    *) echo "Неизвестный аргумент: $arg" >&2; exit 2 ;;
  esac
done

log()  { printf '[codex-pulse] \033[1;34m%s\033[0m\n' "$*"; }
warn() { printf '[codex-pulse] \033[1;33m%s\033[0m\n' "$*"; }
die()  { printf '[codex-pulse] \033[1;31m%s\033[0m\n' "$*" >&2; exit 1; }

log "Устанавливаю Codex Pulse на macOS (демо=$DEMO, порт=$PORT)…"

# --- 1. Node.js >= 24 (Homebrew) -------------------------------------------
if ! command -v brew >/dev/null 2>&1; then
  die "Homebrew не найден. Установите: /bin/bash -c \"\$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)\""
fi
if ! command -v node >/dev/null 2>&1 || [ "$(node -v | sed 's/^v//;s/\..*//')" -lt 24 ]; then
  log "Устанавливаю node…"
  brew install node
fi
NODE="$(command -v node)"

# --- 2. Копирование ---------------------------------------------------------
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [ "$SRC" != "$INSTALL_DIR" ]; then
  log "Копирую в $INSTALL_DIR…"
  install -d "$INSTALL_DIR"
  cp -r "$SRC"/src "$SRC"/public "$SRC"/bin "$SRC"/deploy "$SRC"/package.json "$SRC"/.env.example "$INSTALL_DIR/"
fi
chmod +x "$INSTALL_DIR"/bin/*.sh "$INSTALL_DIR"/bin/codex-pulse-tunnel 2>/dev/null || true

# --- 3. Данные --------------------------------------------------------------
DATA_DIR="$HOME/Library/Application Support/codex-pulse"
install -d -m 0700 "$DATA_DIR" "$DATA_DIR/cache" "$DATA_DIR/images"

# --- 4. Проверки -------------------------------------------------------------
log "Проверяю синтаксис…"
(cd "$INSTALL_DIR" && node --check src/server.mjs)
log "Тесты…"
(cd "$INSTALL_DIR" && npm test) || warn "Тесты не выполнены — продолжаем."

# --- 5. Тестовый запуск (без launchd) ----------------------------------------
log "Запускаю в foreground для проверки (Ctrl-C для остановки)…"
ENVS=(PULSE_PORT=$PORT PULSE_INSTALL_DIR="$INSTALL_DIR" PULSE_PUBLIC_DIR="$INSTALL_DIR/public" PULSE_DATA_DIR="$DATA_DIR")
if [ "$DEMO" -eq 1 ]; then ENVS+=(PULSE_DEMO=1); fi
env "${ENVS[@]}" "$NODE" "$INSTALL_DIR/src/server.mjs"