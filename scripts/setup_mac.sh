#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [ "$(uname -m)" = "arm64" ]; then
  PYTHON_VERSION=3.13
  CONSTRAINTS=requirements/macos-arm64-py313.txt
  command -v brew >/dev/null || { echo 'Install Homebrew from https://brew.sh, then run this script again.'; exit 1; }
  brew list python@3.13 >/dev/null 2>&1 || brew install python@3.13
  brew list ffmpeg >/dev/null 2>&1 || brew install ffmpeg
  PYTHON_BIN="$(brew --prefix python@3.13)/bin/python3.13"
else
  # Homebrew stopped making ready-made programs for Intel Macs. It would build Python and
  # FFmpeg on your Mac, which takes very long and can fail. So both come ready-made from
  # elsewhere, in fixed versions, and stay inside this folder.
  PYTHON_VERSION=3.11
  CONSTRAINTS=requirements/macos-intel-py311.txt
  PYTHON_BIN="$PWD/.python/bin/python3.11"
  if [ ! -x "$PYTHON_BIN" ]; then
    echo 'Getting Python 3.11 for Intel Macs (24 MB).'
    rm -rf .python-download
    mkdir .python-download
    curl -fL --retry 3 -o .python-download/python.tar.gz 'https://github.com/astral-sh/python-build-standalone/releases/download/20261215/cpython-3.11.18%2B20261215-x86_64-apple-darwin-install_only_stripped.tar.gz'
    echo '56b1ed9e7e9a6b70e827026058a0fdba5bbaab843df22d0da376a05a99feea15  .python-download/python.tar.gz' | shasum -a 256 -c -
    tar -xzf .python-download/python.tar.gz -C .python-download
    mv .python-download/python .python
    rm -r .python-download
  fi
fi
if [ -x .venv/bin/python ]; then
  CURRENT_VERSION=$(.venv/bin/python -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")')
  if [ "$CURRENT_VERSION" != "$PYTHON_VERSION" ]; then
    echo "Existing .venv uses Python $CURRENT_VERSION; expected $PYTHON_VERSION. Rename it and rerun setup."
    exit 1
  fi
fi
"$PYTHON_BIN" -m venv .venv
.venv/bin/python -m pip install --upgrade pip
.venv/bin/python -m pip install -c "$CONSTRAINTS" '.[app,separation,dev]'
if [ "$(uname -m)" != "arm64" ]; then
  .venv/bin/python -m pip install -c "$CONSTRAINTS" imageio-ffmpeg
  ln -sf "$(.venv/bin/python -c 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())')" .venv/bin/ffmpeg
fi
.venv/bin/worship-beats doctor
echo 'Ready. Double-click Launch.command or run .venv/bin/worship-beats app'
