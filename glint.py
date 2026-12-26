"""Glint on an outline, shared by the window helper and the music popup. Same math and settings as HolyGlint."""
import math
import os
import re

import cairo

SETTINGS = os.path.join(os.environ.get("XDG_CONFIG_HOME") or os.path.expanduser("~/.config"),
                        "cosmic/com.system76.CosmicComp/v1/glint")
NUMBER = r"-?[\d.]+(?:[eE][-+]?\d+)?"


def settings(path=SETTINGS):
    """HolyGlint's settings, with its defaults for whatever is missing or broken."""
    try:
        with open(path) as file:
            text = file.read()
    except (OSError, UnicodeDecodeError):
        text = ""

    def read(key, default, low=0.0, high=1.0):
        found = re.search(rf"\b{key}\s*:\s*\(?\s*({NUMBER}(?:\s*,\s*{NUMBER})*)", text)
        try:
            values = tuple(min(max(float(v), low), high) for v in found[1].split(","))
        except (TypeError, ValueError):
            return default
        return values if len(values) == len(default) else default

    return {
        "on": not re.search(r"\b(enabled|popups)\s*:\s*false", text),
        "color": read("color", (1.0, 1.0, 1.0)),
        "brightness": read("brightness", (1.0,))[0],
        "length": read("length", (1.0,), 0.25, 3.0)[0],
        "reflection": read("reflection", (0.5,))[0],
        "light": read("light", (0.5, 0.0)),
    }


def glint(cr, x, y, w, h, radius, light_x, light_y=0, look=None):
    """Brighten the 1 px line inside this rectangle where it faces the light, plus a fainter reflection opposite."""
    look = look or settings(os.devnull)
    if not look["on"]:
        return
    cx, cy = x + w / 2, y + h / 2
    dx, dy = light_x - cx, light_y - cy
    if abs(dx) < 1 and abs(dy) < 1:
        dx, dy = 0, -1
    reach = min(w / 2 / max(abs(dx), 0.001), h / 2 / max(abs(dy), 0.001))
    size = min(max(0.3 * (w + h), 120), 420) * look["length"]
    r = radius - 0.5
    left, top, right, bottom = x + radius, y + radius, x + w - radius, y + h - radius
    cr.set_line_width(1)
    for side, strength in ((1, 1), (-1, look["reflection"])):
        gx, gy = cx + side * dx * reach, cy + side * dy * reach
        glow = cairo.RadialGradient(gx, gy, 0, gx, gy, size)
        for stop, alpha in ((0, 1), (0.35, 0.85), (1, 0)):
            glow.add_color_stop_rgba(stop, *look["color"], alpha * strength * look["brightness"])
        cr.set_source(glow)
        cr.new_path()
        for ax, ay, start in ((right, top, -90), (right, bottom, 0), (left, bottom, 90), (left, top, 180)):
            cr.arc(ax, ay, r, math.radians(start), math.radians(start + 90))
        cr.close_path()
        cr.stroke()
