#!/bin/sh
set -eu

CDPATH='' cd "$(dirname "$0")/.."

if ! command -v zip >/dev/null 2>&1; then
  printf '%s\n' 'Install zip before building the Chrome Web Store package.' >&2
  exit 1
fi

# Only package runtime files from the extension's known directories.
set -- manifest.json _locales/*/messages.json src/*.js src/shared/*.mjs \
  src/ui/*.html src/ui/*.js src/ui/*.mjs src/ui/*.css assets/icons/*.png
for file do
  if [ ! -f "$file" ] || [ -L "$file" ]; then
    printf 'Expected a regular extension file: %s\n' "$file" >&2
    exit 1
  fi
done

mkdir -p dist
build_dir=$(mktemp -d dist/.build-release.XXXXXX)
trap 'rm -f "$build_dir/socks5-proxy.zip"; rmdir "$build_dir"' EXIT

zip -q -X -MM "$build_dir/socks5-proxy.zip" "$@"
mv -f "$build_dir/socks5-proxy.zip" dist/socks5-proxy.zip
printf 'Built %s\n' 'dist/socks5-proxy.zip'
