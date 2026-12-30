#!/bin/bash
# Double-click this file, and your computer makes the songs of your private page. Keep the window open. To stop: Control + C.
# It needs a key once:  cd frontend && npm run helper-key https://your-site.vercel.app
cd "$(dirname "$0")" || exit 1
export PATH="$PWD/.tools/node/bin:$PWD/.tools:$PWD/backend/.venv/bin:$PATH" NEXT_TELEMETRY_DISABLED=1
if [ ! -x backend/.venv/bin/python ]; then
  bash scripts/setup.sh || { read -r -p "The setup stopped. The reason is above. Press Return to close."; exit 1; }
fi
exec backend/.venv/bin/python backend/app/helper.py
