#!/bin/sh
# Locked in the Workshop: starts the game on macOS and Linux. Type: sh play.sh
cd "$(dirname "$0")" || exit 1

if ! command -v node >/dev/null 2>&1; then
  echo "Brakuje programu Node.js. Zainstaluj go ze strony https://nodejs.org i uruchom ten plik jeszcze raz."
  echo "Node.js is missing. Install it from https://nodejs.org and run this file again."
  exit 1
fi
if ! node -e "const [a, b] = process.versions.node.split('.').map(Number); process.exit(a > 22 || (a === 22 && b >= 12) ? 0 : 1)"; then
  echo "Ten Node.js jest za stary. Zainstaluj nowszy (co najmniej 22.12) ze strony https://nodejs.org."
  echo "This Node.js is too old. Install a newer one (at least 22.12) from https://nodejs.org."
  exit 1
fi

exec node game/app/server/main.mjs --prod
