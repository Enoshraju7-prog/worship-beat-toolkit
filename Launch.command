#!/bin/bash
# Double-click this file to use Worship Beats on your own computer. YouTube links work here.
cd "$(dirname "$0")" || exit 1
export PATH="$PWD/.tools/node/bin:$PWD/.tools:$PATH" NEXT_TELEMETRY_DISABLED=1
PAGE=http://127.0.0.1:3210
show() { if command -v open >/dev/null; then open "$PAGE"; else xdg-open "$PAGE" 2>/dev/null || echo "Open $PAGE in your browser."; fi; }

if curl -s -o /dev/null "$PAGE"; then show; exit; fi            # it is running already

BUILT=frontend/.next/BUILD_ID                                   # the first time, and after an update
if [ ! -x backend/.venv/bin/python ] || [ ! -f "$BUILT" ] || [ -n "$(find backend/requirements.txt frontend/{app,components,lib,package-lock.json,next.config.ts} -newer "$BUILT" -print -quit)" ]; then
  bash scripts/setup.sh || { read -r -p "The setup stopped. The reason is above. Press Return to close."; exit 1; }
fi

(until curl -s -o /dev/null "$PAGE"; do sleep 0.3; done; show) &
echo
echo "Worship Beats runs at $PAGE. Keep this window open while you use it. To stop: Control + C."
cd frontend && exec npm run --silent home
