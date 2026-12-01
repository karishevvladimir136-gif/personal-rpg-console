"""ENGINE_2D_2 Part 4: the tile atlases. Each theme's six source textures (512 x 512, engine-2d-2-tiles.mjs) become four
64 x 64 variants each (the texture eased to 128 x 128 and cut in quarters), every variant made seamless (a cross-fade
with itself rolled by half, first across, then down: each pass joins its own edges and leaves no seam of its own), a tile too dark to read under
the map's light lifted to a floor of mean brightness, laid out one atlas per theme: 4 variants across, 6 rows (ground, wall, cover, difficult, water, elevation) = 256 x 384,
reduced to 256 colours.

    python3 -I scripts/engine/engine-2d-2-tiles.py <raw-dir> <out-dir> <sheet.jpg>
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

SLOTS = ["ground", "wall", "cover", "difficult", "water", "elevation"]
THEMES = ["mine", "village", "road", "inn", "hall", "ford", "lair", "winter"]
T = 64


def seamless(tile):
    a = tile.astype(np.float32)
    n = a.shape[0]
    d = np.minimum(np.arange(n), n - 1 - np.arange(n)).astype(np.float32)
    m = np.clip(1.0 - d / (n / 4), 0.0, 1.0)  # 1 at the edge, 0 a quarter in
    mx = m[None, :, None]
    a = a * (1 - mx) + np.roll(a, n // 2, axis=1) * mx
    my = m[:, None, None]
    a = a * (1 - my) + np.roll(a, n // 2, axis=0) * my
    return np.clip(a + 0.5, 0, 255).astype(np.uint8)


def lifted(a, slot):
    """A tile too dark to read under the map's light is lifted (gamma) to a floor of mean brightness; others unchanged."""
    floor = 0.24 if slot == "water" else 0.34
    x = a.astype(np.float32) / 255.0
    mean = float((x @ np.array([0.3, 0.59, 0.11], dtype=np.float32)).mean())
    if mean >= floor or mean <= 0.0:
        return a
    gamma = np.log(floor) / np.log(mean)
    return np.clip(np.power(x, gamma) * 255.0 + 0.5, 0, 255).astype(np.uint8)


def main(raw, out, sheet):
    os.makedirs(out, exist_ok=True)
    sizes = {}
    atlases = []
    for theme in THEMES:
        atlas = np.zeros((T * len(SLOTS), T * 4, 3), dtype=np.uint8)
        for row, slot in enumerate(SLOTS):
            src = Image.open(os.path.join(raw, f"{theme}-{slot}.jpg")).convert("RGB").resize((T * 2, T * 2), Image.LANCZOS)
            a = lifted(np.asarray(src), slot)
            for v, (y, x) in enumerate([(0, 0), (0, T), (T, 0), (T, T)]):
                atlas[row * T:(row + 1) * T, v * T:(v + 1) * T] = seamless(a[y:y + T, x:x + T])
        image = Image.fromarray(atlas).quantize(colors=256, method=Image.MEDIANCUT, dither=Image.NONE).convert("RGB")
        path = os.path.join(out, f"{theme}.png")
        image.quantize(colors=256, method=Image.MEDIANCUT, dither=Image.NONE).save(path, optimize=True)
        sizes[theme] = os.path.getsize(path)
        atlases.append((theme, image))
    # a sheet for reading: each atlas at 2x, with its rows named
    font = ImageFont.load_default(size=14)
    w, h = T * 4 * 2, T * len(SLOTS) * 2
    out_sheet = Image.new("RGB", (len(atlases) * (w + 8) + 90, h + 30), (13, 12, 11))
    draw = ImageDraw.Draw(out_sheet)
    for r, slot in enumerate(SLOTS):
        draw.text((6, 28 + r * T * 2 + T - 8), slot, fill=(232, 220, 196), font=font)
    for i, (theme, image) in enumerate(atlases):
        x = 90 + i * (w + 8)
        out_sheet.paste(image.resize((w, h), Image.NEAREST), (x, 24))
        draw.text((x + 2, 4), theme, fill=(232, 220, 196), font=font)
    out_sheet.save(sheet, quality=85)
    print(sizes, sum(sizes.values()))


if __name__ == "__main__":
    main(*sys.argv[1:4])
