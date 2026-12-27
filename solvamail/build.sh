#!/bin/sh
set -eu
cd "$(dirname "$0")"
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
cp server/main.js server/store.js server/events.js server/package*.json dist/designer.js "$out"
sed -i 's|import("../dist/designer.js")|import("./designer.js")|' "$out/main.js"
tar czf - -C "$out" main.js store.js events.js package.json package-lock.json designer.js
