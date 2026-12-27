# KosmicPlayer: the media popup as an app with settings

Approved on 2026-12-27.

**Why:** colors, video quality and position of the popup could only be changed in its code. The settings window makes
them adjustable, and later becomes a page of the Cosmic Plus app, next to HolyGlint's.

## What it does

- The bar button opens the popup as before. It is called KosmicPlayer everywhere, also in its top line
  (`❯ kosmicplayer --from firefox`).
- KosmicPlayer in the launcher opens a settings window in HolyGlint's style. Changes show live in an open popup.
- "Open player" in that window opens the popup so that it stays open beside it. "Close player", the bar button, or
  closing the settings window closes it again.

| Group | Setting | Default (exactly the look so far) |
|---|---|---|
| Look | Accent color | `#8FC7FF`; the outline is the same color, darker: `#4DA6FF` |
| Look | See-through | 54 % |
| Look | Animations | on |
| YouTube | Show video | on |
| YouTube | Highest quality, 144p to 1080p | 480p |
| Position | Distance from the bar | 8 pixels |

"Reset to defaults" sets all of them back.

- The popup takes the height of the bar from COSMIC's own settings.
- The browser script learns the quality from the popup and remembers it. It has to be installed in Firefox once more;
  after that a new quality applies while the popup is open.

**Not part of it:** music files, playlists, themes, a preview inside the settings window, other desktops.

**Must not happen:** the popup looks or behaves differently before anything is changed; the secret gets into git; the bar
button stops working before the next login.

## Approaches

1. **Popup as it is, plus a settings window made with COSMIC's own toolkit (chosen).** The same kind of app as HolyGlint,
   so both fit into Cosmic Plus. Two programs that share settings files.
2. Settings inside the popup. One program, but nothing that could become a page of Cosmic Plus, and it is cramped.
3. A full player window that also plays files. A much bigger job, and COSMIC's own player plays files already.

## How the parts talk

One file for each setting in `~/.config/cosmic/io.github.kogson.KosmicPlayer/v1/`, written by the settings window
(cosmic_config) and watched by the popup. The values are written the same way in RON and JSON, so the popup reads them
with Python's `json`. Whatever is missing or broken counts as the default.
