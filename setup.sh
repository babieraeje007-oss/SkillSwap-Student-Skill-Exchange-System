#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
umask 077
if [ -e .env ]; then
  echo "Existing .env preserved."
  exit 0
fi
command -v openssl >/dev/null || { echo "OpenSSL is required."; exit 1; }
tmp="$(mktemp .env.tmp.XXXXXX)"
trap 'rm -f "$tmp"' EXIT
for name in MYSQL_ROOT_PASSWORD MYSQL_PASSWORD SESSION_SECRET SKILLSWAP_ADMIN_PASSWORD SKILLSWAP_PRINCES_PASSWORD SKILLSWAP_CHRISTIAN_PASSWORD SKILLSWAP_MATTEO_PASSWORD SKILLSWAP_ALEX_PASSWORD; do
  printf '%s=%s\n' "$name" "$(openssl rand -hex 24)" >> "$tmp"
done
ln "$tmp" .env
echo "Created private .env credentials. Never upload .env to GitHub."
echo "Next: sudo docker compose up -d --build"
