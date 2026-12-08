"""NANO3_PROBE_1 Part B: the pins from the layers (no network, no key; python3 -I).

  python3 -I scripts/eval/nano3/pins.py <place> <tag>     e.g. inn b-inn-named

For each named layer (in the order asked; the fully opaque layer is the background, whatever its index): the alpha's box
and centre, the centre of its largest connected blob, and their distance from the sketch's pin and from 3C's ruler point
(the vision pass that measured the same Sunburst painting) — in % of the picture's width, the ruler's unit; inside = within
the ruler's square (half-side 7.5 % of the width). Writes b/<tag>-pins.json and prints a table.
"""
import json
import sys

import numpy as np
from PIL import Image

OUT = "docs/runs/nano3-probe-1"
HALF = 48 / 320 / 2


def largest_blob(mask):
    """Centre and area of the largest 4-connected blob of a boolean mask (a plain flood fill on a 1/4-size grid)."""
    small = mask[::4, ::4]
    h, w = small.shape
    seen = np.zeros_like(small, dtype=bool)
    best = (0, None)
    for y0, x0 in zip(*np.nonzero(small)):
        if seen[y0, x0]:
            continue
        stack, pts = [(y0, x0)], []
        seen[y0, x0] = True
        while stack:
            y, x = stack.pop()
            pts.append((y, x))
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ny, nx = y + dy, x + dx
                if 0 <= ny < h and 0 <= nx < w and small[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    stack.append((ny, nx))
        if len(pts) > best[0]:
            ys, xs = zip(*pts)
            best = (len(pts), (float(np.mean(xs)) / w, float(np.mean(ys)) / h))
    return best


def main(place, tag):
    prompts = json.load(open(f"{OUT}/prompts.json"))["b"][place]
    results = json.load(open(f"{OUT}/results.json"))[tag]
    positions = json.load(open("docs/runs/engine-2d-3a/sketch/positions.json"))[place]["positions"]
    ruler = json.load(open("docs/runs/engine-2d-3c/ruler/results.json")).get(f"{place}-b-gpt" if place != "town-greywater" else "town-greywater-gpt", {})
    # the ruler's measured centre: its crop (15 % of the width, centred on the pin) and the found centre (cx, cy) inside it
    rw, rh = ruler.get("width", 1), ruler.get("height", 1)
    rpoint = {r["key"]: (r["point"]["x"] - 0.075 + r["cx"] * 0.15, r["point"]["y"] - 0.075 * rw / rh + r["cy"] * 0.15 * rw / rh)
              for r in ruler.get("rows", []) if r.get("answer") == "yes" and r.get("cx") is not None}
    files = [f["file"] for f in results["files"]]
    layers = [(f, np.asarray(Image.open(f).convert("RGBA"))[..., 3]) for f in files]
    background = [f for f, a in layers if (a >= 250).mean() > 0.99]
    things = [(f, a) for f, a in layers if (a >= 250).mean() <= 0.99]
    W, H = Image.open(files[0]).size
    aspect = H / W
    rows = []
    for (f, a), key in zip(things, prompts["layered"]):
        solid = a >= 128
        ys, xs = np.nonzero(solid)
        box = [xs.min() / W, ys.min() / H, xs.max() / W, ys.max() / H] if len(xs) else None
        centre = (float(xs.mean()) / W, float(ys.mean()) / H) if len(xs) else None
        area, blob = largest_blob(solid)
        pin = (positions[key]["x"], positions[key]["y"])

        def dist(p, q):
            return None if p is None or q is None else round(100 * float(np.hypot(p[0] - q[0], (p[1] - q[1]) * aspect)), 1)

        def inside(p):
            return None if p is None else bool(abs(p[0] - pin[0]) <= HALF and abs(p[1] - pin[1]) * aspect <= HALF)

        label = next(t["label"] for t in prompts["things"] if t["key"] == key)
        rows.append({"key": key, "label": label, "layer": f, "share": round(float(solid.mean()), 4), "box": None if box is None else [round(v, 3) for v in box],
                     "boxWidth": None if box is None else round(box[2] - box[0], 3), "centre": None if centre is None else [round(v, 3) for v in centre],
                     "blob": None if blob is None else [round(v, 3) for v in blob], "blobShareOfLayer": round(area * 16 / max(1, int(solid.sum())), 2),
                     "pin": pin, "centreToPin": dist(centre, pin), "blobToPin": dist(blob, pin), "centreInside": inside(centre), "blobInside": inside(blob),
                     "rulerPoint": None if key not in rpoint else [round(v, 3) for v in rpoint[key]], "blobToRuler": dist(blob, rpoint.get(key)), "rulerToPin": dist(rpoint.get(key), pin)})
    out = {"place": place, "tag": tag, "background": background, "layersReturned": len(files), "namesInReply": False, "rows": rows}
    json.dump(out, open(f"{OUT}/b/{tag}-pins.json", "w"), indent=1)
    print(f"{place}: {len(files)} layers, background = {background}")
    print("| thing | layer share | box width | centre → pin | inside | largest blob → pin | inside | 3C ruler → pin | blob → 3C ruler |")
    for r in rows:
        print(f"| {r['label']} | {r['share'] * 100:.1f} % | {r['boxWidth']} | {r['centreToPin']} | {r['centreInside']} | {r['blobToPin']} | {r['blobInside']} | {r['rulerToPin']} | {r['blobToRuler']} |")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
