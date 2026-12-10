#!/usr/bin/env bash
# Renders scripts/icon.html into the PNG icons with headless Edge. Run from Git Bash: bash scripts/render-icons.sh
set -e
cd "$(dirname "$0")/.."
EDGE="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
URL="file:///$(cygpath -m "$PWD")/scripts/icon.html"
for size in 180 192 512; do
  # Own profile folder: otherwise a running Edge swallows the command and nothing is written.
  "$EDGE" --headless --disable-gpu --user-data-dir="$(cygpath -w "${TMP:-/tmp}")\\bills-icon-edge" --hide-scrollbars --virtual-time-budget=3000 \
    --window-size=$size,$size --screenshot="$(cygpath -w "$PWD")\\icon-$size.png" "$URL"
done
