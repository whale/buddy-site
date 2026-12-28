#!/bin/sh
# Puts what belongs on the web in dist/, and nothing else: no notes, no code.
set -e
cd "$(dirname "$0")/.."
rm -rf dist
mkdir dist
cp -R index.html favicon.svg assets cloudflare/_headers cloudflare/404.html dist/
