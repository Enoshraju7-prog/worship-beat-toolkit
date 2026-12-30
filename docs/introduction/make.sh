#!/bin/bash
# Prints the introduction for small churches to frontend/public/introduction.pdf. The website shows it at /introduction.pdf.
# For paper there is a light look that saves ink: bash make.sh light some-file.pdf
# Needs Node, Google Chrome, and the internet for the fonts. Print it again after a new price or a new look of the website.
set -euo pipefail

LOOK="${1:-dark}"
PDF="${2:-$(cd "$(dirname "$0")/../../frontend/public" && pwd)/introduction.pdf}"
case "$PDF" in /*) ;; *) PDF="$PWD/$PDF" ;; esac
cd "$(dirname "$0")"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
PROFILE="$(mktemp -d)" # an empty Chrome, so your own one stays as it is
trap 'rm -rf "$PROFILE" "$LOOK.html"' EXIT

node build.mjs "$LOOK" > "$LOOK.html"
"$CHROME" --headless=new --user-data-dir="$PROFILE" --no-first-run --no-pdf-header-footer --generate-pdf-document-outline --virtual-time-budget=15000 --print-to-pdf="$PDF" "file://$PWD/$LOOK.html" 2>/dev/null
ls -l "$PDF"
