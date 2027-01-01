#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
target=.next/standalone
if [ ! -f "$target/server.js" ] || [ ! -d .next/static ]; then
  echo "Run npm run build first." >&2
  exit 1
fi
mkdir -p "$target/.next/static"
cp -R .next/static/. "$target/.next/static/"
if [ -d public ]; then
  mkdir -p "$target/public"
  cp -R public/. "$target/public/"
fi
export HOSTNAME=127.0.0.1 PORT="${PORT:-3200}"
exec node "$target/server.js"
