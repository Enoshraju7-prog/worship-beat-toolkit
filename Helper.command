#!/bin/bash
# Double-click this file once, and your computer makes the songs of your private page.
# On a Mac it then starts by itself at every login. On Linux, keep the window open.
# It needs a key once:  cd frontend && npm run helper-key https://your-site.vercel.app
cd "$(dirname "$0")" || exit 1
export PATH="$PWD/.tools/node/bin:$PWD/.tools:$PATH" NEXT_TELEMETRY_DISABLED=1
if [ ! -x backend/.venv/bin/python ]; then
  bash scripts/setup.sh || { read -r -p "The setup stopped. The reason is above. Press Return to close."; exit 1; }
fi
[ "$(uname -s)" = Darwin ] || exec backend/.venv/bin/python backend/app/helper.py
bash scripts/helper.sh
echo
read -r -p "Press Return to close. To switch the helper off, type  off  and press Return: " WORD
[ "$WORD" = off ] && bash scripts/helper.sh off
exit 0
