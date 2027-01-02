#!/bin/bash
# Lets the Mac start the helper by itself, at every login. Run it again after an update.
#   bash scripts/helper.sh          put it in, or update it, and start it
#   bash scripts/helper.sh off      stop it and take it out. The songs and the key stay
# It gets a home of its own: macOS does not let background programs read the folders Downloads, Documents and Desktop.
set -euo pipefail
cd "$(dirname "$0")/.."

NAME=worship-beats.helper
H="${HELPER_HOME:-$HOME/.worship-beats-helper}"           # no space in this name: Python did not start with one
PAPER="$HOME/Library/LaunchAgents/$NAME.plist"
ME="gui/$(id -u)"
runs() { launchctl print "$ME/$NAME" >/dev/null 2>&1; }
stop() {
  runs || return 0
  launchctl bootout "$ME/$NAME" 2>/dev/null || true
  for _ in $(seq 1 40); do runs || return 0; sleep 0.5; done
}

if [ "${1:-}" = off ]; then
  stop
  rm -f "$PAPER"
  echo "The helper is off. New songs wait until you double-click Helper.command again."
  exit 0
fi

if pgrep -f "backend/app/helper.py" >/dev/null; then
  echo "The helper still runs in another window, the old way. Close that window, then start this again."
  exit 1
fi

# -----------------------------------------------------------------------------
# Step 1: the key, and the songs that an older version kept in this folder
# -----------------------------------------------------------------------------
mkdir -p "$H/bin" "$H/songs" "$H/models" && chmod 700 "$H"
if [ -f .helper/key.json ] && [ ! "$H/key.json" -nt .helper/key.json ]; then cp .helper/key.json "$H/key.json"; fi
[ -f "$H/key.json" ] || { echo "The helper needs its key first:  cd frontend && npm run -s helper-key https://your-site.vercel.app"; exit 1; }
chmod 600 "$H/key.json"
if [ -d .helper/songs ]; then cp -pn .helper/songs/* "$H/songs/" 2>/dev/null || true; fi

# -----------------------------------------------------------------------------
# Step 2: its own Python. Only the first time, and when the list of packages has changed
# -----------------------------------------------------------------------------
export UV_PYTHON_INSTALL_DIR="$H/python"
[ "$(uname -m)" = arm64 ] && PYTHON=3.13 || PYTHON=3.12               # the last PyTorch for Intel Macs needs Python 3.12
SUM="$PYTHON $(shasum -a 256 < backend/requirements.txt)"
if [ "$(cat "$H/packages" 2>/dev/null)" != "$SUM" ]; then
  echo "Getting Python and its packages. The first time this takes a few minutes."
  UV="$(command -v uv)" || { echo "Run  bash scripts/setup.sh  first."; exit 1; }
  [ "$UV" -ef "$H/bin/uv" ] || cp -L "$UV" "$H/bin/uv"                # the helper renews its YouTube part with it
  stop
  "$H/bin/uv" venv --quiet --clear --managed-python --python "$PYTHON" "$H/env"
  "$H/bin/uv" pip install --quiet --python "$H/env/bin/python" -r backend/requirements.txt
  echo "$SUM" > "$H/packages"
fi

# -----------------------------------------------------------------------------
# Step 3: the program, and the note that tells macOS to start it
# -----------------------------------------------------------------------------
stop
rsync -a --delete --exclude __pycache__ backend/app/ "$H/app/"
cat > "$H/Worship Beats Helper" <<END
#!/bin/bash
# macOS starts this at every login. Switch it off:  bash scripts/helper.sh off
cd "\$(dirname "\$0")" || exit 1
export HELPER_HOME="\$PWD" HELPER_ALONE=1 PATH="\$PWD/bin:\$PWD/env/bin:/usr/bin:/bin:/usr/sbin:/sbin"
export VOICE_MODEL="\$PWD/models/MelBandRoformer.ckpt"                # the better voice model, if the file is there: docs/10-music-without-the-voice.md
exec env/bin/python app/helper.py
END
chmod 700 "$H/Worship Beats Helper"
mkdir -p "$(dirname "$PAPER")"
rm -f "$PAPER"
plutil -create xml1 "$PAPER"
plutil -insert Label -string "$NAME" "$PAPER"
plutil -insert ProgramArguments -json '[]' "$PAPER"
plutil -insert ProgramArguments.0 -string "$H/Worship Beats Helper" "$PAPER"
plutil -insert RunAtLoad -bool true "$PAPER"
plutil -insert KeepAlive -bool true "$PAPER"                          # it comes back if it ever stops
plutil -insert ThrottleInterval -integer 60 "$PAPER"
plutil -insert ProcessType -string Interactive "$PAPER"               # full speed, also without a window
plutil -insert StandardOutPath -string "$H/log.txt" "$PAPER"
plutil -insert StandardErrorPath -string "$H/log.txt" "$PAPER"

# -----------------------------------------------------------------------------
# Step 4: start it, and look whether it really runs
# -----------------------------------------------------------------------------
touch "$H/log.txt"
BEFORE=$(wc -l < "$H/log.txt")
launchctl enable "$ME/$NAME"
launchctl bootstrap "$ME" "$PAPER"
for _ in $(seq 1 40); do
  NEW="$(tail -n +$((BEFORE + 1)) "$H/log.txt")"
  case "$NEW" in *"The helper is ready"*) echo "$NEW"; [ -f "$H/models/MelBandRoformer.ckpt" ] && echo "It uses the better voice model."; echo "It starts by itself from now on, at every login. You can close this window."; exit 0 ;; esac
  sleep 0.5
done
echo "The helper did not start. This is what it said:"; echo "$NEW"; exit 1
