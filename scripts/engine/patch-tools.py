"""ENGINE_2D_2 Part 3 item 7: the patch of an inpaint — bake it into the painting, and measure the change outside it.

    python3 -I scripts/engine/patch-tools.py bake <painting> <sketch-with-new-mark> <patch-json> <out.png>
    python3 -I scripts/engine/patch-tools.py measure <painting> <model-output> <patch-json> <composite.jpg> <diff.png>

patch-json: {"x","y","w","h"} as fractions of the picture. Local files only.
"""
import json
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter


def box(patch, size):
    w, h = size
    return (round(patch["x"] * w), round(patch["y"] * h), round((patch["x"] + patch["w"]) * w), round((patch["y"] + patch["h"]) * h))


def bake(painting, sketch, patch, out):
    base = Image.open(painting).convert("RGB")
    sk = Image.open(sketch).convert("RGB").resize(base.size, Image.LANCZOS)
    b = box(patch, base.size)
    base.paste(sk.crop(b), b[:2])
    ImageDraw.Draw(base).rectangle(b, outline=(255, 0, 255), width=3)
    base.save(out)


def measure(painting, output, patch, composite_out, diff_out):
    base = Image.open(painting).convert("RGB")
    out = Image.open(output).convert("RGB")
    resized = out.size != base.size
    if resized:
        out = out.resize(base.size, Image.LANCZOS)
    a = np.asarray(base, dtype=np.int16)
    o = np.asarray(out, dtype=np.int16)
    b = box(patch, base.size)
    margin = 6  # the magenta outline and the feather sit just inside and round the patch edge
    outside = np.ones(a.shape[:2], dtype=bool)
    outside[max(0, b[1] - margin):b[3] + margin, max(0, b[0] - margin):b[2] + margin] = False
    d = np.abs(a - o).max(axis=2)
    mean_abs = float(np.abs(a - o)[outside].mean() / 255 * 100)
    changed = float((d[outside] > 16).mean() * 100)
    # what the app keeps: the model's patch pasted into the untouched painting with a soft edge; outside it, the painting
    mask = Image.new("L", base.size, 0)
    ImageDraw.Draw(mask).rectangle(b, fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(3))
    composite = Image.composite(out, base, mask)
    composite.save(composite_out, quality=90)
    c = np.asarray(composite, dtype=np.int16)
    comp_changed = float((np.abs(a - c).max(axis=2)[outside] > 16).mean() * 100)
    heat = Image.fromarray(np.clip(d * 3, 0, 255).astype(np.uint8))
    heat.save(diff_out)
    print(json.dumps({"resized": resized, "outsideMeanAbsPct": round(mean_abs, 2), "outsideChangedPct": round(changed, 2), "compositeOutsideChangedPct": round(comp_changed, 3), "patchPx": [b[2] - b[0], b[3] - b[1]], "size": list(base.size)}))


if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "bake":
        bake(sys.argv[2], sys.argv[3], json.loads(sys.argv[4]), sys.argv[5])
    elif cmd == "measure":
        measure(sys.argv[2], sys.argv[3], json.loads(sys.argv[4]), sys.argv[5], sys.argv[6])
