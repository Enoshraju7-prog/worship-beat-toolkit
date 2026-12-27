#!/bin/bash
# Prepares Worship Beats on your own computer (Mac or Linux). Run it again after an update.
# Everything goes into this folder: the hidden folder .tools, backend/.venv and frontend/node_modules.
set -euo pipefail
cd "$(dirname "$0")/.."

NODE=26.15.1
TOOLS="$PWD/.tools"
export PATH="$TOOLS/node/bin:$TOOLS:$PATH" UV_PYTHON_INSTALL_DIR="$TOOLS/python" NEXT_TELEMETRY_DISABLED=1
mkdir -p "$TOOLS"
step() { printf '\n\033[1m%s\033[0m\n' "$1"; }

case "$(uname -s) $(uname -m)" in
  "Darwin arm64")  PYTHON=3.13 CHIP=darwin-arm64 ;;
  "Darwin x86_64") PYTHON=3.12 CHIP=darwin-x64 ;;      # the last PyTorch for Intel Macs needs Python 3.12
  "Linux x86_64")  PYTHON=3.13 CHIP=linux-x64 ;;
  "Linux aarch64") PYTHON=3.13 CHIP=linux-arm64 ;;
  *) echo "This works on a Mac or on Linux. On Windows, use the website instead."; exit 1 ;;
esac

# -----------------------------------------------------------------------------
# Step 1: two helpers, only if they are missing (uv brings Python, Node.js runs the page)
# -----------------------------------------------------------------------------
if ! command -v uv >/dev/null; then
  step "1 of 5: getting uv"
  curl -LsSf https://astral.sh/uv/install.sh | env UV_UNMANAGED_INSTALL="$TOOLS" sh
fi
if [ "$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)" -lt 22 ]; then
  step "1 of 5: getting Node.js $NODE"
  FILE="node-v$NODE-$CHIP.tar.gz"
  rm -rf "$TOOLS/node" "$TOOLS/download" && mkdir -p "$TOOLS/node" "$TOOLS/download"
  curl -fL --retry 3 --progress-bar -o "$TOOLS/download/$FILE" "https://nodejs.org/dist/v$NODE/$FILE"
  curl -fsSL "https://nodejs.org/dist/v$NODE/SHASUMS256.txt" | grep " $FILE\$" > "$TOOLS/download/sum"
  (cd "$TOOLS/download" && { command -v shasum >/dev/null && shasum -a 256 -c sum || sha256sum -c sum; })
  tar -xzf "$TOOLS/download/$FILE" -C "$TOOLS/node" --strip-components 1
  rm -rf "$TOOLS/download"
fi

# -----------------------------------------------------------------------------
# Step 2: the beat engine
# -----------------------------------------------------------------------------
step "2 of 5: Python and its packages (about 250 MB)"
if [ "$(backend/.venv/bin/python -c 'import sys; print("%d.%d" % sys.version_info[:2])' 2>/dev/null)" != "$PYTHON" ]; then
  uv venv --quiet --clear --python "$PYTHON" backend/.venv
fi
EXTRA=()
[ "${CHIP%%-*}" = linux ] && EXTRA=(--torch-backend auto)      # no graphics card: do not download the big programs for one
uv pip install --python backend/.venv/bin/python ${EXTRA[@]+"${EXTRA[@]}"} -r "backend/requirements${DEV:+-dev}.txt"

# -----------------------------------------------------------------------------
# Step 3: the page
# -----------------------------------------------------------------------------
step "3 of 5: the page"
cd frontend
npm ci --no-audit --no-fund --loglevel=error
npm run --silent build
cd ..

# -----------------------------------------------------------------------------
# Step 4: the three networks that listen. They go to ~/.cache/torch, the usual place for such files
# -----------------------------------------------------------------------------
step "4 of 5: the three listening programs (about 240 MB)"
(cd backend/app && ../.venv/bin/python -c "
import separate
from beat_this.inference import Audio2Frames
Audio2Frames(checkpoint_path='final0', device='cpu', float16=False)
separate.model('drums'), separate.model('vocals')
print('All three are here.')")

# -----------------------------------------------------------------------------
# Step 5: does everything start?
# -----------------------------------------------------------------------------
step "5 of 5: checking"
(cd backend/app && ../.venv/bin/python -c "import av, beat_this, demucs, numpy, scipy, soxr, torch, yt_dlp, workflow; print('The beat engine starts. PyTorch', torch.__version__)")
step "Ready. Double-click Launch.command, or type:  bash Launch.command"
