#!/bin/bash
# All tests: engine self-check (node), then the UI flow in Playwright's headless Chromium on a free local port (no window),
# then phone-size screenshots of the main screens into screenshots/.
set -euo pipefail
cd "$(dirname "$0")/.."
node test/core.test.js
[ -f assets/ocr/eng.js ] || ./ocr.sh # the receipt reader, fetched once
# Playwright's chrome-headless-shell (npx playwright install chromium-headless-shell), or set CHROME
H=${CHROME:-$(ls -d ~/.cache/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell | tail -1)}
PORT=$(python3 -c 'import socket; s = socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1])')
python3 -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 &
SRV=$!
P=$(mktemp -d)
trap 'kill $SRV; rm -rf "$P"' EXIT
sleep 0.5
# --no-sandbox: AppArmor blocks the user-namespace sandbox here; it only opens this local page
run() { timeout 60 "$H" --headless --no-sandbox --disable-gpu --user-data-dir="$P/$1" --window-size=412,915 --virtual-time-budget=120000 \
  "${@:2}" "http://127.0.0.1:$PORT/test/ui.html#$1" 2>/dev/null; }
out=$(run a --dump-dom | grep -o '<pre id="out">[^<]*' | cut -d'>' -f2 || true)
echo "ui: ${out:-NO RESULT}"
mkdir -p screenshots
for ph in lock start home acc share hand line monthly ticket set gbp; do run "$ph" --screenshot="$PWD/screenshots/$ph.png" --force-device-scale-factor=2 >/dev/null; done
[[ $out == PASS* ]]
