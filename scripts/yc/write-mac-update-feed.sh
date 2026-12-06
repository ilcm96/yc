#!/bin/bash
# Writes the latest-mac.yml the built-in updater reads. electron-builder's own copy hashes the zip
# before sign-macos-app.sh re-signs it, so the release needs one written from the signed zip.
# Usage: write-mac-update-feed.sh <version> <signed.zip> <latest-mac.yml>
set -euo pipefail

version=$1
zip=$2
output=$3

name=$(basename "$zip")
sha512=$(openssl dgst -sha512 -binary "$zip" | base64)
size=$(stat -f %z "$zip")

cat >"$output" <<EOF
version: $version
files:
  - url: $name
    sha512: $sha512
    size: $size
path: $name
sha512: $sha512
releaseDate: '$(date -u +%Y-%m-%dT%H:%M:%S.000Z)'
EOF
