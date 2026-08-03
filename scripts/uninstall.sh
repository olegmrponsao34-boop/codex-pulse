#!/usr/bin/env bash
#
# Codex Pulse — удаление (Ubuntu/Debian/macOS)
#
# Применение: ./scripts/uninstall.sh [--purge]
#
set -euo pipefail

PURGE=0
for arg in "$@"; do
  [ "$arg" = "--purge" ] && PURGE=1
done

INSTALL_DIR=/opt/codex-pulse
DATA_DIR=/var/lib/codex-pulse

if [ "$(id -u)" = "0" ] && command -v systemctl >/dev/null 2>&1; then
  echo "[codex-pulse] Останавливаю и удаляю systemd-сервис…"
  systemctl disable --now codex-pulse.service 2>/dev/null || true
  rm -f /etc/systemd/system/codex-pulse.service
  systemctl daemon-reload
fi

echo "[codex-pulse] Удаляю $INSTALL_DIR…"
rm -rf "$INSTALL_DIR"

if [ "$PURGE" -eq 1 ]; then
  echo "[codex-pulse] Purge: удаляю данные $DATA_DIR…"
  rm -rf "$DATA_DIR"
fi

echo "[codex-pulse] Готово. Приложение и служба удалены."
[ "$PURGE" -eq 1 ] || echo "[codex-pulse] Данные остались: $DATA_DIR (добавьте --purge для полного удаления)."