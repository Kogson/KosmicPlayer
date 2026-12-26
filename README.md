# now-playing

Terminal-style media popup for the bar of the COSMIC desktop: cover, title, artist, album, position and volume of
whatever is playing, and the live picture of YouTube videos from Firefox.

## Install or update

    ./install.sh

Then add "Now Playing Button" to the bar in COSMIC's settings (Desktop > Panel > Applets).

For the YouTube picture, Firefox needs the add-on Violentmonkey and the browser script. Again after every change to it:

1. `python3 -m http.server --bind 127.0.0.1 --directory ~/.local/share/now-playing 8123`
2. Open `http://127.0.0.1:8123/now-playing-video.user.js` in Firefox and confirm.
3. Stop the server with Ctrl+C.

Never install the script straight from this folder. `install.sh` puts a secret into its own copy, and that must not get
into git.

## Parts

| File | What it does |
|---|---|
| `now-playing` | The popup. Running it again closes it. `now-playing --check` tests it. |
| `now-playing-clock` | Small service that notes when a song last moved, because Firefox loses track of repeated songs. |
| `now-playing-video.user.js` | Sends the YouTube picture to the popup and limits YouTube's quality to 480p. |
| `glint.py` | The white glint on the outline, only drawn on HolyGlint's COSMIC. |

`BAR` in `now-playing` is the height of the bar plus its gap to the screen edge. Change it with the size of the bar.
