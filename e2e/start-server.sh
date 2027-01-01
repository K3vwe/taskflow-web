#!/bin/sh
set -eu

# Keep Next's lock, caches and generated TypeScript files local to this run.
mkdir -p playwright/.cache
project=$(mktemp -d playwright/.cache/app.XXXXXXXX)
trap 'rm -rf -- "$project"' EXIT
trap 'exit 0' INT TERM

cp -R app components context hooks lib types utils "$project/"
if [ -d public ]; then
  cp -R public "$project/"
fi
cp package.json tsconfig.json next.config.ts postcss.config.mjs "$project/"

node_modules/.bin/next dev "$project" --hostname 127.0.0.1 --port 3100
