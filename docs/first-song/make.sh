#!/bin/bash
# Prints guide.html to frontend/public/guide.pdf, the small guide for new users. The website shows it at /guide.pdf.
# Needs Google Chrome, and the internet for the fonts. After a change of the page, take new pictures for img/ first.
set -euo pipefail
cd "$(dirname "$0")"

CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
PDF="$(cd ../../frontend/public && pwd)/guide.pdf"
PROFILE="$(mktemp -d)" # an empty Chrome, so your own one stays as it is
trap 'rm -rf "$PROFILE"' EXIT

"$CHROME" --headless=new --user-data-dir="$PROFILE" --no-first-run --no-pdf-header-footer --virtual-time-budget=15000 --print-to-pdf="$PDF" "file://$PWD/guide.html"
ls -l "$PDF"
