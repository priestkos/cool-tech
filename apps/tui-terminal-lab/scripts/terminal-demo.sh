#!/usr/bin/env bash
# Runs each lab app briefly under `script` for local ANSI captures (Node 24 required).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NODE="${TUI_TERMINAL_LAB_NODE:-/home/ubuntu/.nvm/versions/node/v24.23.0/bin/node}"
OUT="$ROOT/docs/captures"
mkdir -p "$OUT"

run_capture() {
  local name="$1"
  local file="$2"
  local sec="$3"
  script -q -c "timeout ${sec}s env TERM=xterm-256color \"$NODE\" \"$file\"" "$OUT/${name}.typescript" </dev/null || true
  # Strip backspace noise for readable text artifact
  perl -pe 's/\x08+//g' "$OUT/${name}.typescript" > "$OUT/${name}.txt"
}

run_capture picker "$ROOT/src/apps/picker.ts" 2
run_capture ridgeline "$ROOT/src/apps/ridgeline.ts" 3
run_capture chat "$ROOT/src/apps/chat-stream.ts" 4

echo "Captures in $OUT"