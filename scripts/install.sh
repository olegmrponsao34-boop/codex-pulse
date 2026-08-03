#!/usr/bin/env bash
#
# Codex Pulse — установка на Ubuntu / Debian (systemd)
#
# Применение:
#   curl -fsSL https://raw.githubusercontent.com/olegmrponsao34-boop/codex-pulse/main/scripts/install.sh | bash
#   ИЛИ
#   ./scripts/install.sh [--demo]
#
# Флаги:
#   --demo        запустить панель в демо-режиме (без настроенного Codex/пула аккаунтов)
#   --port=NNNN   порт панели (по умолчанию 8765)
#
set -euo pipefail

DEMO=0
PORT=8765
INSTALL_DIR=/opt/codex-pulse
DATA_DIR=/var/lib/codex-pulse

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

IS_ROOT=0
[ "$(id -u)" = "0" ] && IS_ROOT=1

log "Устанавливаю Codex Pulse (демо=$DEMO, порт=$PORT)…"

# --- 1. Node.js >= 24 -------------------------------------------------------
if ! command -v node >/dev/null 2>&1 || [ "$(node -v | sed 's/^v//;s/\..*//')" -lt 24 ]; then
  log "Устанавливаю Node.js 24 (nodesource)…"
  if command -v curl >/dev/null 2>&1; then
    curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
  else
    wget -qO- https://deb.nodesource.com/setup_24.x | bash -
  fi
  apt-get install -y nodejs
fi
NODE="$(command -v node)"

# --- 2. Копирование исходников ---------------------------------------------
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [ "$SRC" = "$INSTALL_DIR" ]; then
  log "Исходники уже в $INSTALL_DIR"
else
  log "Копирую в $INSTALL_DIR…"
  if [ "$IS_ROOT" -eq 1 ]; then
    install -d -m 0755 "$INSTALL_DIR"
    cp -r "$SRC"/src "$SRC"/public "$SRC"/bin "$SRC"/deploy "$SRC"/package.json "$SRC"/.env.example "$INSTALL_DIR/"
  else
    install -d "$INSTALL_DIR"
    cp -r "$SRC"/src "$SRC"/public "$SRC"/bin "$SRC"/deploy "$SRC"/package.json "$SRC"/.env.example "$INSTALL_DIR/"
  fi
fi
chmod +x "$INSTALL_DIR"/bin/*.sh "$INSTALL_DIR"/bin/codex-pulse-tunnel "$INSTALL_DIR"/bin/codex-profile "$INSTALL_DIR"/bin/codexx 2>/dev/null || true

# --- 3. Каталоги данных -----------------------------------------------------
if [ "$IS_ROOT" -eq 1 ]; then
  install -d -m 0700 "$DATA_DIR"
  install -d -m 0700 "$DATA_DIR/cache"
  install -d -m 0700 "$DATA_DIR/images"
fi

# --- 4. Проверки / автотест -------------------------------------------------
log "Проверяю синтаксис…"
(cd "$INSTALL_DIR" && node --check src/server.mjs)
log "Тесты…"
(cd "$INSTALL_DIR" && npm test) || warn "Тесты не выполнены (нет npm?) — продолжаем."

# --- 5. systemd-сервис ------------------------------------------------------
if [ "$IS_ROOT" -eq 1 ] && command -v systemctl >/dev/null 2>&1; then
  SVC_FILE=/etc/systemd/system/codex-pulse.service
  log "Создаю systemd-сервис → $SVC_FILE"

  CODEX_HOME="${HOME:-/root}/.codex"
  PROFILES_DIR="${HOME:-/root}/.codex-profiles"
  ENV_LINES="Environment=PULSE_HOST=127.0.0.1
Environment=PULSE_PORT=$PORT
Environment=PULSE_INSTALL_DIR=$INSTALL_DIR
Environment=PULSE_PUBLIC_DIR=$INSTALL_DIR/public
Environment=PULSE_DATA_DIR=$DATA_DIR
Environment=PULSE_REFRESH_INTERVAL_MS=60000
Environment=PULSE_CODEX_HOME=$CODEX_HOME
Environment=PULSE_PROFILES_DIR=$PROFILES_DIR"

  if [ "$DEMO" -eq 1 ]; then
    ENV_LINES+="
Environment=PULSE_DEMO=1"
  else
    ENV_LINES+="
Environment=PULSE_OPENCODEX_ENABLED=0"
  fi

  cat > "$SVC_FILE" <<EOF
[Unit]
Description=Codex Pulse dashboard (local, loopback-only)
After=network-online.target
Wants=network-online.target
StartLimitIntervalSec=60
StartLimitBurst=5

[Service]
Type=simple
WorkingDirectory=$INSTALL_DIR
Environment=NODE_ENV=production
${ENV_LINES}
ExecStart=$node $INSTALL_DIR/src/server.mjs

Restart=on-failure
RestartSec=5s
TimeoutStartSec=30s
TimeoutStopSec=15s
KillMode=mixed
UMask=0077

StateDirectory=codex-pulse
StateDirectoryMode=0700

NoNewPrivileges=yes
CapabilityBoundingSet=
AmbientCapabilities=
PrivateTmp=yes
PrivateDevices=yes
PrivateIPC=yes
PrivateMounts=yes
ProtectSystem=strict
ProtectHome=read-only
ProtectHostname=yes
ProtectClock=yes
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectKernelLogs=yes
ProtectControlGroups=yes
ProtectProc=invisible
ProcSubset=pid
KeyringMode=private
LockPersonality=yes
RemoveIPC=yes
RestrictNamespaces=yes
RestrictRealtime=yes
RestrictSUIDSGID=yes
SystemCallArchitectures=native
SystemCallFilter=@system-service
SystemCallErrorNumber=EPERM

RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6
SocketBindDeny=any
SocketBindAllow=tcp:$PORT

TasksMax=64
LimitNOFILE=4096
MemoryAccounting=yes
MemoryHigh=384M
MemoryMax=512M

StandardOutput=journal
StandardError=journal
SyslogIdentifier=codex-pulse

[Install]
WantedBy=multi-user.target
EOF

  systemctl daemon-reload
  systemctl enable --now codex-pulse.service
  sleep 2
  systemctl --no-pager -l status codex-pulse.service | head -12 || true
  log "Сервис запущен: systemctl status codex-pulse"
else
  warn "Ни root, ни systemd. Запуск вручную:"
  log "  PULSE_DEMO=$DEMO PULSE_PORT=$PORT node $INSTALL_DIR/src/server.mjs"
  exit 0
fi

# --- 6. Проверка / доступ ---------------------------------------------------
sleep 1
if curl -fsS "http://127.0.0.1:$PORT/health" >/dev/null 2>&1; then
  log "OK. Панель доступна: http://127.0.0.1:$PORT"
else
  warn "Панель пока не отвечает. Смотрите логи: journalctl -u codex-pulse -f"
fi

echo
echo "┌──────────────────────────────────────────────────────────┐"
echo "│  Codex Pulse установлен                                  │"
echo "│  http://127.0.0.1:$PORT                                  │"
echo "│  Логи:       journalctl -u codex-pulse -f               │"
echo "│  Рестарт:    systemctl restart codex-pulse              │"
echo "│  Удаление:   ./scripts/uninstall.sh                     │"
echo "└──────────────────────────────────────────────────────────┘"