#!/bin/sh
# Installs or updates the player for the current user. Running it again keeps the browser script's secret.
set -eu
cd "$(dirname "$0")"
/usr/bin/python3 -c 'import cairo, gi; gi.require_version("GtkLayerShell", "0.1")' && command -v pactl >/dev/null || {
	echo "Missing packages. Run: sudo apt install python3-gi-cairo gir1.2-gtklayershell-0.1 pulseaudio-utils" >&2
	exit 1
}
share=$HOME/.local/share app=$HOME/.local/share/now-playing bin=$HOME/.local/bin units=$HOME/.config/systemd/user
mkdir -p "$app" "$bin" "$share/applications" "$units"

install -m755 now-playing now-playing-clock "$app"
install -m644 glint.py "$app"
ln -sf "$app/now-playing" "$app/now-playing-clock" "$bin"

# Only this PC's browser script knows the secret, so other websites cannot send the popup pictures.
script=$app/now-playing-video.user.js
secret=$(sed -nE 's|^const POPUP = .*/(\w+)";.*|\1|p' "$script" 2>/dev/null || true)
[ -n "$secret" ] || secret=$(od -An -N16 -tx1 /dev/urandom | tr -d ' \n')
before=$(cksum "$script" 2>/dev/null || true)
(umask 077; sed "s|/SECRET\"|/$secret\"|" now-playing-video.user.js >"$script.new")
mv "$script.new" "$script"

sed "s|@HOME@|$HOME|" local.kogson.NowPlaying.desktop >"$share/applications/local.kogson.NowPlaying.desktop"
install -m644 local.kogson.NowPlayingButton.desktop "$share/applications"
install -m644 now-playing-clock.service "$units"
systemctl --user daemon-reload
systemctl --user enable now-playing-clock
systemctl --user restart now-playing-clock

echo "Installed."
[ "$before" = "$(cksum "$script")" ] || echo "The browser script is new or changed: install it in Firefox, see README.md."
