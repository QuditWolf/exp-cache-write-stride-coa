#!/usr/bin/env bash
# Build the experiment with the official Virtual Labs tool (ph3-lab-mgmt) into ../vlabs-build.
# Needs git, node/npx (ph3-lab-mgmt requires Node 18; npx fetches it automatically).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(dirname "$HERE")"
PH3="$HERE/.ph3-lab-mgmt"
[ -d "$PH3" ] || git clone --depth 1 https://github.com/virtual-labs/ph3-lab-mgmt "$PH3"
[ -d "$PH3/node_modules" ] || (cd "$PH3" && npm install --no-audit --no-fund)
WORK="$(mktemp -d)"; EXP="$WORK/exp-cache-write-stride-coa"   # repo name = experiment short name
mkdir -p "$EXP"; cp -r "$ROOT/experiment" "$ROOT/experiment-descriptor.json" "$EXP/"
(cd "$PH3" && npx -y node@18 main.js build --env=production --disableAnalytics --src="$EXP")
# fill the breadcrumb that the standalone build leaves as placeholders
find "$EXP/build" -name '*.html' -exec perl -0pi \
  -e 's|<a href="">\s*Test\s*</a>|<a href="https://vlab.co.in/broad-area-computer-science-and-engineering"> Computer Science and Engineering </a>|;' \
  -e 's|<a href="https://">\s*Virtual Lab Display Name\s*</a>|<a href="./index.html"> Computer Architecture Lab (EEM713) </a>|;' \
  -e 's|<a href="https:///List of experiments.html">|<a href="./index.html">|;' {} +
rm -rf "$ROOT/vlabs-build"; cp -r "$EXP/build" "$ROOT/vlabs-build"; rm -rf "$WORK"
echo "built $ROOT/vlabs-build"
