# The browser extension

Approved on 2026-12-27.

**Why:** the browser script needs Violentmonkey, a secret address and updates by hand. An extension installs with one click.

- One set of files for Firefox and Chrome-type browsers (`extension/`), without settings of its own.
- `video.js` takes the pictures, `quality.js` runs inside YouTube's page because only there it can use YouTube's own
  functions, and `background.js` talks to the player.
- No secret: browsers write the sender's address into `Origin`, websites cannot change it, and the player only takes
  `moz-extension://` and `chrome-extension://`. Another extension with access to 127.0.0.1 could still send a picture.
- Firefox only keeps extensions signed by Mozilla. Unlisted signing gives a file that installs with one click.
  A public page gives the same to everybody.
- YouTube is only limited after the player was open once, so the extension changes nothing for people without it.

## Approaches

1. One extension, signed file for Firefox now, Chrome's store later.
2. **A public page for Firefox right away, Chrome's store later (chosen).** Only makes sense once KosmicPlayer is public.
3. Keep the script. Nothing to sign, but the hardest to install.

## Work

- [x] The extension and its test (`node extension-test.js`), and the player takes pictures from extensions.
- [x] Tried on real YouTube in Firefox 162 and Chrome 159: 30 pictures a second, also from a background tab, and the
  quality follows the setting.
- [ ] A public page at addons.mozilla.org (the owner's wish, instead of an unlisted file) with `store/publish.sh`. Needs the
  owner's Mozilla account, and KosmicPlayer has to be public, or nobody can use or review the extension.
- [ ] "Install in browser" in the settings instead of "Needs the browser script in Firefox".
- [ ] Remove the browser script, its test, its secret in `install.sh` and its address in `kosmicplayer`.
