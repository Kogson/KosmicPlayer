# KosmicPlayer

Terminal-style media popup for the bar of the [COSMIC](https://system76.com/cosmic) desktop: cover, title, artist, album,
position and volume of whatever is playing, and the live picture of YouTube videos from your browser. Its settings window
has the color, how see-through it is, animations, YouTube's highest quality and the distance from the bar.

![A YouTube video plays in Firefox, and the popup shows the same picture](store/picture.png)

> [!NOTE]
> This is an early version. So far it has been tested on one PC (Pop!_OS 24.04).

## Install or update

1. Install [Rust](https://rustup.rs), which builds the settings window, and these packages:

       sudo apt install git build-essential pkg-config libxkbcommon-dev libwayland-dev python3-gi python3-gi-cairo gir1.2-gtk-3.0 gir1.2-gtklayershell-0.1 pulseaudio-utils

2. Download and install it. Everything goes into your home folder.

       git clone https://github.com/Kogson/KosmicPlayer
       cd KosmicPlayer
       ./install.sh

3. Add "KosmicPlayer Button" to the bar in COSMIC's settings (Desktop > Panel > Applets).

## YouTube's picture

It comes from the browser extension in `extension`. Its page at addons.mozilla.org is not there yet. Until then:

- **Firefox:** open `about:debugging#/runtime/this-firefox`, choose "Load Temporary Add-on" and pick
  `extension/manifest.json`. Firefox forgets it when it closes.
- **Chrome, Brave, Edge, Vivaldi:** switch on the developer mode in `chrome://extensions`, choose "Load unpacked" and pick
  the folder `extension`. Only tried in Chrome so far.

What it sends only goes to KosmicPlayer on your own computer. The [privacy policy](store/privacy.txt) has the details.

The older way still works in Firefox: the add-on Violentmonkey with the browser script. Run
`python3 -m http.server --bind 127.0.0.1 --directory ~/.local/share/kosmicplayer 8123`, open
`http://127.0.0.1:8123/kosmicplayer-video.user.js` in Firefox, confirm, and stop the server with Ctrl+C. Never install the
script straight from this folder: `install.sh` puts a secret into its own copy, and that must not get into git. Use only one
of the two at a time.

## Remove

    ~/.local/share/kosmicplayer/remove.sh

## Parts

| File | What it does |
|---|---|
| `kosmicplayer` | The popup. Running it again closes it. |
| `settings/` | The settings window, `kosmicplayer-settings`. |
| `kosmicplayer-clock` | Small service that notes when a song last moved, because Firefox loses track of repeated songs. |
| `extension` | Browser extension that sends the YouTube picture to the popup and limits YouTube's quality. |
| `store` | Texts and picture for the extension's page, and `publish.sh`, which sends a new version to Mozilla. |
| `kosmicplayer-video.user.js` | The older way to do the same. |
| `glint.py` | The white glint on the outline, only drawn on HolyGlint's COSMIC. |

The settings are files in `~/.config/cosmic/io.github.kogson.KosmicPlayer/v1/`. The popup watches them, so changes show
right away. The extension gets the quality from the popup and remembers it.

## Tests

    ./kosmicplayer --check
    node extension-test.js
    node script-test.js
    cargo test --manifest-path settings/Cargo.toml

## License

[GPL-3.0-only](LICENSE). Not affiliated with System76, YouTube or Mozilla. The film in the picture is
[Big Buck Bunny](https://peach.blender.org) by the Blender Foundation, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
