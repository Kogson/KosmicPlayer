# The browser extension

Approved on 2026-12-27.

**Why:** the browser script needs Violentmonkey, a secret address and updates by hand. An extension installs with one click.

- One set of files for Firefox and Chrome-type browsers (`extension/`), without settings of its own.
- `video.js` takes the pictures, `quality.js` runs inside YouTube's page because only there it can use YouTube's own
  functions, and `background.js` talks to the player.
- No secret: browsers write the sender's address into `Origin`, websites cannot change it, and the player only takes
  `moz-extension://` and `chrome-extension://`. Another extension with access to 127.0.0.1 could still send a picture.
- Firefox only keeps extensions signed by Mozilla. Unlisted signing gives a file that installs with one click.
  Chrome's store comes once KosmicPlayer is public.

## Approaches

1. **One extension, signed file for Firefox now, Chrome's store later (chosen).**
2. Public store pages right away. Nobody could use it, because KosmicPlayer is private.
3. Keep the script. Nothing to sign, but the hardest to install.

## Work

- [x] The extension and its test (`node extension-test.js`), and the player takes pictures from extensions.
- [x] Tried on real YouTube in Firefox 162 and Chrome 159: 30 pictures a second, also from a background tab, and the
  quality follows the setting.
- [ ] Sign it for Firefox, which needs the owner's Mozilla account.
- [ ] "Install in browser" in the settings instead of "Needs the browser script in Firefox".
- [ ] Remove the browser script, its test, its secret in `install.sh` and its address in `kosmicplayer`.
