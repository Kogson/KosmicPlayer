# KosmicPlayer

Terminal-style media popup for the bar of the COSMIC desktop: cover, title, artist, album, position and volume of
whatever is playing, and the live picture of YouTube videos from Firefox. KosmicPlayer in the launcher opens its
settings: color, see-through, animations, YouTube's quality and the distance from the bar.

## Install or update

    ./install.sh

Then add "KosmicPlayer Button" to the bar in COSMIC's settings (Desktop > Panel > Applets).

For the YouTube picture, Firefox needs the add-on Violentmonkey and the browser script. Again after every change to it:

1. `python3 -m http.server --bind 127.0.0.1 --directory ~/.local/share/kosmicplayer 8123`
2. Open `http://127.0.0.1:8123/kosmicplayer-video.user.js` in Firefox and confirm.
3. Stop the server with Ctrl+C.

Never install the script straight from this folder. `install.sh` puts a secret into its own copy, and that must not get
into git.

## Parts

| File | What it does |
|---|---|
| `kosmicplayer` | The popup. Running it again closes it. |
| `settings/` | The settings window, `kosmicplayer-settings`. |
| `kosmicplayer-clock` | Small service that notes when a song last moved, because Firefox loses track of repeated songs. |
| `kosmicplayer-video.user.js` | Sends the YouTube picture to the popup and limits YouTube's quality. |
| `glint.py` | The white glint on the outline, only drawn on HolyGlint's COSMIC. |

The settings are files in `~/.config/cosmic/io.github.kogson.KosmicPlayer/v1/`. The popup watches them, so changes show
right away. The browser script gets the quality from the popup and remembers it.

## Tests

    ./kosmicplayer --check
    node script-test.js
    cargo test --manifest-path settings/Cargo.toml
