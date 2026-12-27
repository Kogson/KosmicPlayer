#!/bin/sh
# Installs or updates KosmicPlayer for the current user. Running it again keeps the browser script's secret.
set -eu
cd "$(dirname "$0")"
/usr/bin/python3 -c 'import cairo, gi; gi.require_version("Gtk", "3.0"); gi.require_version("GtkLayerShell", "0.1")' 2>/dev/null && command -v pactl >/dev/null || {
	echo "KosmicPlayer needs some packages first:" >&2
	echo "  sudo apt install python3-gi python3-gi-cairo gir1.2-gtk-3.0 gir1.2-gtklayershell-0.1 pulseaudio-utils" >&2
	exit 1
}
[ "${1:-}" != --check ] || exit 0 # Cosmic Plus asks before it changes anything
id=io.github.kogson.KosmicPlayer
share=$HOME/.local/share app=$HOME/.local/share/kosmicplayer bin=$HOME/.local/bin units=$HOME/.config/systemd/user

# Cosmic Plus has the same settings in its own window.
plus=$share/cosmic-plus
if [ -n "${COSMIC_PLUS:-}" ] || { [ -x "$plus/cosmic-plus" ] && grep -qx kosmicplayer "$plus/parts"; }; then
	own_window=false
else
	own_window=true
fi
if $own_window && [ -z "${BUILT:-}" ]; then # a ready-made download brings the window along
	command -v cargo >/dev/null || {
		echo "The settings window has to be built, and that needs Rust. Get it from https://rustup.rs" >&2
		exit 1
	}
	cargo build --release --locked --manifest-path settings/Cargo.toml
fi

mkdir -p "$app" "$bin" "$share/applications" "$units"

install -m755 kosmicplayer kosmicplayer-clock remove.sh "$app"
install -m644 glint.py "$app"
ln -sf "$app/kosmicplayer" "$app/kosmicplayer-clock" "$bin"

# Only this PC's browser script knows the secret, so other websites cannot send the popup pictures.
script=$app/kosmicplayer-video.user.js
secret=$(sed -nE 's|^const POPUP = .*/(\w+)";.*|\1|p' "$script" 2>/dev/null || true)
[ -n "$secret" ] || secret=$(od -An -N16 -tx1 /dev/urandom | tr -d ' \n')
before=$(cksum "$script" 2>/dev/null || true)
(umask 077; sed "s|/SECRET\"|/$secret\"|" kosmicplayer-video.user.js >"$script.new")
mv "$script.new" "$script"

for file in "$id.Popup.desktop" "$id.Button.desktop"; do
	sed "s|@HOME@|$HOME|" "$file" >"$share/applications/$file"
done
if $own_window; then
	install -m755 "${BUILT:-${CARGO_TARGET_DIR:-settings/target}/release}/kosmicplayer-settings" "$app"
	sed "s|@HOME@|$HOME|" "$id.desktop" >"$share/applications/$id.desktop"
	install -Dm644 -t "$share/icons/hicolor/scalable/apps" "$id.svg"
fi
install -m644 kosmicplayer-clock.service "$units"
systemctl --user daemon-reload
systemctl --user enable kosmicplayer-clock
systemctl --user restart kosmicplayer-clock

echo "Installed."
if [ -z "$before" ]; then
	echo "For YouTube's picture, your browser needs an extension: https://github.com/Kogson/KosmicPlayer#youtubes-picture"
elif [ "$before" != "$(cksum "$script")" ]; then
	echo "The older browser script changed. If you still use it, install it in Firefox again: https://github.com/Kogson/KosmicPlayer#youtubes-picture"
fi
