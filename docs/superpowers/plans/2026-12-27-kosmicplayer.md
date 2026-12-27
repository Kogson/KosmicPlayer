# KosmicPlayer Implementation Plan

**Goal:** Turn the media popup into KosmicPlayer, with a settings window.

**Architecture:** The popup stays Python and GTK 3 and follows settings files. A small libcosmic app in `settings/` writes
them. The browser script gets the quality limit in the popup's answers.

**Tech Stack:** Python 3, GTK 3, gtk-layer-shell; Rust 2024, libcosmic at the commit in Cosmic Plus's `Cargo.lock`;
Violentmonkey.

**Spec:** `docs/superpowers/specs/2026-12-27-kosmicplayer-design.md`

## Global Constraints

- Names: commands `kosmicplayer`, `kosmicplayer-settings`, `kosmicplayer-clock`; folder `~/.local/share/kosmicplayer`;
  app id `io.github.kogson.KosmicPlayer`, the popup's own `io.github.kogson.KosmicPlayer.Popup`.
- Settings keys: `accent` "#RRGGBB", `see_through` 0 to 1, `animations`, `video`, `quality` (144, 240, 360, 480, 720 or
  1080), `distance` 0 to 200.
- The browser script keeps its `@name`, or Firefox would run the old and the new one side by side.
- The secret never gets into git.

## Review Focus

- A settings file that is empty, broken or out of range: the default, no crash (`--check`).
- A dark accent color: the text on a highlighted button stays readable (`--check`).
- The settings window ends or crashes while the player is open beside it: the player closes (sealed desktop).
- The bar has another height, or none: the popup keeps its distance (sealed desktop).
- A higher quality is picked while a video plays: the video goes up, not only down (`script-test.js`).

### Task 1: New name

- [x] `git mv` the files, change names, texts and `install.sh`; `kosmicplayer --check` prints `ok`; no old name is left
  except the script's `@name`.

### Task 2: The popup follows the settings

- [x] Checks first in `--check`: `load(folder)` gives the defaults for a missing folder and for broken values;
  `darker("#8FC7FF") == "#4DA6FF"`; the default `css()` has the colors from before.
- [x] `load(folder=SETTINGS) -> dict`, `css(look) -> bytes`, `Card.follow()`; a file monitor calls `App.follow()`.
- [x] `bar_height()` reads the bar's height from COSMIC's settings; it reserves no room that could be measured.
- [x] `--stay`: no window that catches clicks, and end of input closes the popup.

### Task 3: Quality from the settings

- [x] `script-test.js` runs the real script in node with a pretend player: 480 by default, follows `X-Limit` up and down,
  remembers it, a pick in YouTube's own menu still wins until the limit changes.
- [x] The popup answers with `X-Limit`; the script keeps it with `GM_setValue`.

### Task 4: Settings window

- [x] `settings/` crate `kosmicplayer-settings`, test: values are written so that the popup's `json` can read them.
- [x] Icon, launcher entry, and `install.sh` builds and installs it.

### Task 5: Try it

- [x] Sealed desktop: popup with default settings against the old one, pixel by pixel; live changes; "Open player".
- [x] Install here, with the old command still there until the next login; Cosmic Plus's submodule and bar button.
