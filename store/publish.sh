#!/bin/sh
# Sends the extension to addons.mozilla.org. The first time this also makes its public page.
# Raise "version" in extension/manifest.json before every later run: Mozilla takes each number only once.
set -eu
cd "$(dirname "$(realpath "$0")")"
key=${XDG_CONFIG_HOME:-$HOME/.config}/kosmicplayer-store/key
[ -r "$key" ] || { echo "Put the key from https://addons.mozilla.org/developers/addon/api/key/ into $key" >&2; exit 1; }
set -a
. "$key" # WEB_EXT_API_KEY and WEB_EXT_API_SECRET, never in this repo
set +a
[ -n "${WEB_EXT_API_KEY:-}" ] && [ -n "${WEB_EXT_API_SECRET:-}" ] || { echo "$key has no key in it yet." >&2; exit 1; }

# It does not wait for Mozilla's approval, which can take days.
${WEB_EXT:-npx --yes web-ext@10} sign --channel listed --source-dir ../extension --artifacts-dir "$(mktemp -d)" \
	--amo-metadata listing.json --approval-timeout 0
python3 page.py
