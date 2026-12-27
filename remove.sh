#!/bin/sh
# Removes KosmicPlayer. Its settings stay in ~/.config/cosmic/io.github.kogson.KosmicPlayer.
set -eu
id=io.github.kogson.KosmicPlayer
share=$HOME/.local/share bin=$HOME/.local/bin units=$HOME/.config/systemd/user

systemctl --user disable --now kosmicplayer-clock 2>/dev/null || true
rm -f "$units/kosmicplayer-clock.service" "$bin/kosmicplayer" "$bin/kosmicplayer-clock" "$HOME/.cache/kosmicplayer-icon" \
	"$share/applications/$id.desktop" "$share/applications/$id.Popup.desktop" "$share/applications/$id.Button.desktop" \
	"$share/icons/hicolor/scalable/apps/$id.svg"
systemctl --user daemon-reload
rm -rf "$share/kosmicplayer"
echo "KosmicPlayer is removed. Its button disappears from the bar after the next login."
