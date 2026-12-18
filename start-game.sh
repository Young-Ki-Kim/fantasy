#!/bin/sh
set -eu
cd "$(dirname "$0")/dist"
printf '%s\n' 'Open http://127.0.0.1:8080/ in your browser. Press Ctrl+C to stop.'
exec python3 -m http.server 8080 --bind 127.0.0.1
