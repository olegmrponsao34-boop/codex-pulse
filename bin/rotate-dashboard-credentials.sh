#!/usr/bin/env bash
# Ротация учётных данных панели.
# Переопределяемые переменные: CADDYFILE, CREDENTIALS_FILE, PULSE_PUBLIC_ORIGIN
set -euo pipefail

umask 077

caddyfile="${CADDYFILE:-/etc/caddy/Caddyfile}"
credentials_file="${CREDENTIALS_FILE:-/root/.codex-pulse-access}"
public_origin="${PULSE_PUBLIC_ORIGIN:-https://pulse.example.com}"
next_caddyfile="${credentials_file}.caddy.next"
next_credentials="${credentials_file}.next"
username="${PULSE_USERNAME:-codex-admin}"
password="CP-$(openssl rand -hex 24)"
password_hash="$(printf '%s\n' "$password" | caddy hash-password --algorithm bcrypt)"

cleanup() {
  for path in "$next_caddyfile" "$next_credentials"; do
    if [[ -f "$path" ]]; then
      truncate -s 0 "$path"
      unlink "$path"
    fi
  done
}
trap cleanup EXIT

PASSWORD_HASH="$password_hash" python3 - "$caddyfile" "$next_caddyfile" <<'PY'
import os
import re
import sys
from pathlib import Path

source = Path(sys.argv[1])
target = Path(sys.argv[2])
text = source.read_text(encoding="utf-8")
replacement = f"\t\tcodex-admin {os.environ['PASSWORD_HASH']}"
updated, count = re.subn(
    r"(?m)^\s*codex-admin\s+\S+\s*$",
    replacement,
    text,
    count=1,
)
if count != 1:
    raise SystemExit("Не найдена единственная запись codex-admin в Caddyfile")
target.write_text(updated, encoding="utf-8")
target.chmod(0o600)
PY

caddy validate --config "$next_caddyfile" --adapter caddyfile >/dev/null
install -o root -g root -m 0644 "$next_caddyfile" "$caddyfile"
systemctl reload caddy

printf 'Codex Pulse\nURL=%s\nUSERNAME=%s\nPASSWORD=%s\n' \
  "$public_origin" "$username" "$password" > "$next_credentials"
install -o root -g root -m 0600 "$next_credentials" "$credentials_file"

printf '%s\n' 'Учётные данные Codex Pulse успешно ротированы.'
