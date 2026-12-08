"""NANO3_PROBE_1: contact sheets and pixel checks (no network, no key; run with python3 -I).

  sheet <place> <out.jpg> <file=label> ...        one row: each picture with the sketch's pins (the ruler's square: 15 % of the
                                                  width, centred on the pin, numbered), a header, the legend below
  pins <place> <picture> <out.jpg> [width]        one picture with its pins, large (the copy the eye judges)
  layers <place> <out.jpg> <layer.png> ...        Part B: each layer on a checkerboard, its alpha box and centre, the pins
  alpha <cutout.png> ...                          Part C: alpha statistics of each cut-out (JSON)
  tokens <out.jpg> <bg.jpg> <cutout.png> ...      Part C: the cut-outs at 40 px on a top-down ground, and large on a checkerboard
  diff <before> <after> <mask_out.png> <sheet_out.jpg> [box_json]  Part C: pixels over 8/255 in any channel, the mask, the sheet
  maskcells <place> <picture> <out.png> <keys_json>   Part A step 4: a binary PNG mask, white at the named pins' squares
"""
import json
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

SKETCH = "docs/runs/engine-2d-3a/sketch"
PROMPTS = "docs/runs/nano3-probe-1/prompts.json"
SIDE = 48 / 320  # the ruler's crop: RULER_CROP_ART / ART_WIDTH of the picture's width


def font(size):
    for name in ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()


def things(place):
    """[(n, key, label, x, y)] — the sketch's pins of a place, numbered in the sheet's order."""
    positions = json.load(open(f"{SKETCH}/positions.json"))[place]["positions"]
    rows = json.load(open(PROMPTS))["b"][place]["things"]
    return [(i + 1, r["key"], r["label"], positions[r["key"]]["x"], positions[r["key"]]["y"]) for i, r in enumerate(rows) if r["key"] in positions]


def draw_pins(im, place, scale_font=1.0):
    im = im.convert("RGB")
    d = ImageDraw.Draw(im)
    w, h = im.size
    side = SIDE * w
    f = font(max(12, int(w / 40 * scale_font)))
    for n, _key, _label, x, y in things(place):
        cx, cy = x * w, y * h
        box = [cx - side / 2, cy - side / 2, cx + side / 2, cy + side / 2]
        lw = max(2, w // 400)
        d.rectangle(box, outline=(0, 0, 0), width=lw + 2)
        d.rectangle(box, outline=(255, 214, 0), width=lw)
        r = max(3, w // 300)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 214, 0), outline=(0, 0, 0))
        tx, ty = box[0] + lw + 2, box[1] + lw
        d.rectangle([tx - 1, ty, tx + f.size * 0.75 * len(str(n)) + 4, ty + f.size + 2], fill=(0, 0, 0))
        d.text((tx + 1, ty), str(n), fill=(255, 214, 0), font=f)
    return im


def legend(place):
    return "   ".join(f"{n} {label}" for n, _k, label, _x, _y in things(place))


def fit(im, width):
    w, h = im.size
    return im.resize((width, round(h * width / w)), Image.LANCZOS)


def sheet(place, out, items, tile=560):
    tiles = []
    for item in items:
        file, label = item.split("=", 1)
        im = Image.open(file).convert("RGB")
        im = fit(im, tile)
        tiles.append((draw_pins(im, place), label))
    head = 34
    leg_font = font(17)
    lines = wrap(legend(place), leg_font, tile * len(tiles) + 8 * (len(tiles) - 1))
    h = max(t.size[1] for t, _ in tiles)
    W = tile * len(tiles) + 8 * (len(tiles) - 1)
    H = head + h + 10 + 24 * len(lines)
    canvas = Image.new("RGB", (W, H), (24, 22, 20))
    d = ImageDraw.Draw(canvas)
    f = font(17)
    for i, (t, label) in enumerate(tiles):
        x = i * (tile + 8)
        d.text((x + 4, 7), label, fill=(232, 200, 140), font=f)
        canvas.paste(t, (x, head))
    for j, line in enumerate(lines):
        d.text((6, head + h + 6 + 24 * j), line, fill=(220, 220, 220), font=leg_font)
    canvas.save(out, quality=88)


def wrap(text, f, width):
    words, lines, line = text.split(" "), [], ""
    for word in words:
        trial = (line + " " + word).strip()
        if f.getlength(trial) > width - 12 and line:
            lines.append(line)
            line = word
        else:
            line = trial
    if line:
        lines.append(line)
    return lines


def pins(place, picture, out, width=1100):
    im = fit(Image.open(picture).convert("RGB"), int(width))
    draw_pins(im, place).save(out, quality=90)


def grid(place, out, items, tile=900, cols=2):
    """The eye's copy: the pictures large, two to a row, each with its pins."""
    tiles = []
    for item in items:
        file, label = item.split("=", 1)
        tiles.append((draw_pins(fit(Image.open(file).convert("RGB"), tile), place), label))
    head, top = 30, 30
    h = max(t.size[1] for t, _ in tiles)
    nrows = (len(tiles) + cols - 1) // cols
    canvas = Image.new("RGB", (cols * (tile + 8) - 8, top + nrows * (head + h)), (24, 22, 20))
    d = ImageDraw.Draw(canvas)
    f = font(20)
    d.text((4, 4), legend(place), fill=(220, 220, 220), font=f)
    for i, (t, label) in enumerate(tiles):
        x, y = (i % cols) * (tile + 8), top + (i // cols) * (head + h)
        d.text((x + 4, y + 4), label, fill=(232, 200, 140), font=f)
        canvas.paste(t, (x, y + head))
    canvas.save(out, quality=90)


def zoom(place, out, items, cell=200):
    """The pins' cells: rows = pictures, columns = pins; each crop is twice the ruler's square, the square drawn in it."""
    pins_ = things(place)
    f = font(15)
    label_w = 130
    rows = []
    for item in items:
        file, label = item.split("=", 1)
        im = Image.open(file).convert("RGB")
        w, h = im.size
        side = SIDE * w
        crops = []
        for _n, _key, _label, x, y in pins_:
            cx, cy = x * w, y * h
            box = (int(cx - side), int(cy - side), int(cx + side), int(cy + side))
            crop = Image.new("RGB", (box[2] - box[0], box[3] - box[1]), (0, 0, 0))
            src = im.crop((max(0, box[0]), max(0, box[1]), min(w, box[2]), min(h, box[3])))
            crop.paste(src, (max(0, -box[0]), max(0, -box[1])))
            crop = crop.resize((cell, cell), Image.LANCZOS)
            d = ImageDraw.Draw(crop)
            d.rectangle([cell / 4, cell / 4, cell * 3 / 4, cell * 3 / 4], outline=(255, 214, 0), width=2)
            d.ellipse([cell / 2 - 3, cell / 2 - 3, cell / 2 + 3, cell / 2 + 3], fill=(255, 214, 0), outline=(0, 0, 0))
            crops.append(crop)
        rows.append((label, crops))
    head = 40
    W = label_w + len(pins_) * (cell + 4)
    H = head + len(rows) * (cell + 4)
    canvas = Image.new("RGB", (W, H), (24, 22, 20))
    d = ImageDraw.Draw(canvas)
    for j, (n, _key, lab, _x, _y) in enumerate(pins_):
        d.text((label_w + j * (cell + 4) + 4, 4), f"{n} {lab}"[:24], fill=(220, 220, 220), font=f)
    for i, (label, crops) in enumerate(rows):
        y = head + i * (cell + 4)
        for k, part in enumerate(wrap(label, f, label_w)):
            d.text((4, y + 4 + 18 * k), part, fill=(232, 200, 140), font=f)
        for j, crop in enumerate(crops):
            canvas.paste(crop, (label_w + j * (cell + 4), y))
    canvas.save(out, quality=88)


def checker(size, cell=16):
    w, h = size
    a = np.indices((h, w)).sum(axis=0) // cell % 2
    arr = np.where(a[..., None] == 0, 200, 150).astype(np.uint8).repeat(3, axis=2)
    return Image.fromarray(arr)


def alpha_box(alpha, threshold=128):
    ys, xs = np.nonzero(alpha >= threshold)
    if len(xs) == 0:
        return None
    return [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()), float(xs.mean()), float(ys.mean()), int(len(xs))]


def layers(place, out, files, tile=480):
    """Each layer over a checkerboard with its alpha box and centre; the sketch's pins on every tile; JSON on stdout."""
    rows, tiles = [], []
    for i, file in enumerate(files):
        im = Image.open(file)
        rgba = im.convert("RGBA")
        a = np.asarray(rgba)[..., 3]
        w, h = rgba.size
        box = alpha_box(a)
        opaque = float((a >= 250).mean())
        clear = float((a <= 5).mean())
        partial = float(((a > 5) & (a < 250)).mean())
        rows.append({"layer": i, "file": file, "mode": im.mode, "size": [w, h], "opaque": round(opaque, 4), "clear": round(clear, 4), "partial": round(partial, 4),
                     "box": None if box is None else [round(box[0] / w, 4), round(box[1] / h, 4), round(box[2] / w, 4), round(box[3] / h, 4)],
                     "centre": None if box is None else [round(box[4] / w, 4), round(box[5] / h, 4)], "area": None if box is None else round(box[6] / (w * h), 4)})
        bg = checker(rgba.size)
        bg.paste(rgba, (0, 0), rgba)
        t = fit(bg, tile)
        t = draw_pins(t, place, 0.9)
        d = ImageDraw.Draw(t)
        if box is not None:
            s = tile / w
            d.rectangle([box[0] * s, box[1] * s, box[2] * s, box[3] * s], outline=(0, 200, 255), width=3)
            cx, cy = box[4] * s, box[5] * s
            d.line([cx - 10, cy, cx + 10, cy], fill=(0, 200, 255), width=3)
            d.line([cx, cy - 10, cx, cy + 10], fill=(0, 200, 255), width=3)
        tiles.append((t, f"L{i}" + (" (opaque: the background)" if opaque > 0.99 else f" (alpha {round(100 * (1 - clear), 1)} %)")))
    head = 30
    h = max(t.size[1] for t, _ in tiles)
    cols = min(3, len(tiles))
    nrows = (len(tiles) + cols - 1) // cols
    leg_font = font(16)
    lines = wrap(legend(place), leg_font, cols * (tile + 8))
    W = cols * (tile + 8) - 8
    H = nrows * (head + h + 6) + 10 + 22 * len(lines)
    canvas = Image.new("RGB", (W, H), (24, 22, 20))
    d = ImageDraw.Draw(canvas)
    f = font(16)
    for i, (t, label) in enumerate(tiles):
        x, y = (i % cols) * (tile + 8), (i // cols) * (head + h + 6)
        d.text((x + 4, y + 6), label, fill=(232, 200, 140), font=f)
        canvas.paste(t, (x, y + head))
    for j, line in enumerate(lines):
        d.text((6, nrows * (head + h + 6) + 4 + 22 * j), line, fill=(220, 220, 220), font=leg_font)
    canvas.save(out, quality=88)
    print(json.dumps(rows))


def alpha(files):
    out = []
    for file in files:
        im = Image.open(file)
        rgba = np.asarray(im.convert("RGBA"))
        a = rgba[..., 3]
        h, w = a.shape
        box = alpha_box(a)
        # edge cleanliness: partial-alpha pixels as a share of the figure's outline length (a hard cut has ~1–3 px of partial alpha)
        solid = a >= 128
        edge = solid ^ np.roll(solid, 1, 0) | solid ^ np.roll(solid, 1, 1)
        partial = (a > 5) & (a < 250)
        # stray specks: opaque pixels outside the main box's 4 % margin
        far = 0
        if box is not None:
            m = int(0.04 * w)
            mask = np.ones_like(solid)
            mask[max(0, box[1] - m):box[3] + m, max(0, box[0] - m):box[2] + m] = False
            far = int((solid & mask).sum())
        # the colour of the fully clear pixels (a «fake» transparency would leave a checker or a flat colour with alpha 255)
        out.append({"file": file, "mode": im.mode, "size": [w, h], "hasAlpha": im.mode in ("RGBA", "LA", "PA") or "transparency" in im.info,
                    "clear": round(float((a <= 5).mean()), 4), "opaque": round(float((a >= 250).mean()), 4), "partial": round(float(partial.mean()), 4),
                    "partialPerEdgePx": round(float(partial.sum()) / max(1, int(edge.sum())), 2),
                    "box": None if box is None else [round(box[0] / w, 3), round(box[1] / h, 3), round(box[2] / w, 3), round(box[3] / h, 3)],
                    "fill": None if box is None else round(box[6] / ((box[2] - box[0] + 1) * (box[3] - box[1] + 1)), 3), "straySolidPx": far})
    print(json.dumps(out, indent=1))


def tokens(out, ground, files):
    """Row 1: each cut-out large on a checkerboard. Row 2: the same at 40 px on the top-down ground (and at 80 px, 2× for a
    phone's density), so the eye can say whether it reads."""
    big = 300
    g = Image.open(ground).convert("RGB")
    gw = 360
    g = fit(g, gw).crop((0, 0, gw, 160))
    cells = []
    for file in files:
        im = Image.open(file).convert("RGBA")
        box = alpha_box(np.asarray(im)[..., 3], 40)
        if box is not None:
            pad = 4
            im = im.crop((max(0, box[0] - pad), max(0, box[1] - pad), min(im.size[0], box[2] + pad), min(im.size[1], box[3] + pad)))
        sq = max(im.size)
        square = Image.new("RGBA", (sq, sq), (0, 0, 0, 0))
        square.paste(im, ((sq - im.size[0]) // 2, (sq - im.size[1]) // 2))
        cb = checker((big, big), 12)
        t = square.resize((big, big), Image.LANCZOS)
        cb.paste(t, (0, 0), t)
        board = g.copy()
        for size, x in ((40, 60), (80, 200)):
            s = square.resize((size, size), Image.LANCZOS)
            board.paste(s, (x, (160 - size) // 2), s)
        cells.append((cb, board, file.split("/")[-1]))
    W = len(cells) * (gw + 10)
    H = 30 + big + 10 + 160 + 30
    canvas = Image.new("RGB", (W, H), (24, 22, 20))
    d = ImageDraw.Draw(canvas)
    f = font(15)
    for i, (cb, board, name) in enumerate(cells):
        x = i * (gw + 10)
        d.text((x + 4, 6), name, fill=(232, 200, 140), font=f)
        canvas.paste(cb, (x + (gw - big) // 2, 30))
        canvas.paste(board, (x, 30 + big + 10))
        d.text((x + 4, 30 + big + 10 + 160 + 6), "40 px            80 px (40 px at 2×)", fill=(220, 220, 220), font=f)
    canvas.save(out, quality=90)


def diff(before, after, mask_out, sheet_out, box_json=None):
    a = Image.open(before).convert("RGB")
    b = Image.open(after).convert("RGB")
    resized = False
    if b.size != a.size:
        b = b.resize(a.size, Image.LANCZOS)
        resized = True
    A = np.asarray(a).astype(np.int16)
    B = np.asarray(b).astype(np.int16)
    over = (np.abs(A - B) > 8).any(axis=2)
    Image.fromarray((over * 255).astype(np.uint8)).save(mask_out)
    h, w = over.shape
    result = {"before": before, "after": after, "size": [w, h], "afterResized": resized, "changed": round(float(over.mean()), 4)}
    if box_json:
        x0, y0, x1, y1 = json.loads(box_json)
        inside = np.zeros_like(over)
        inside[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)] = True
        result["box"] = [x0, y0, x1, y1]
        result["changedInBox"] = round(float(over[inside].mean()), 4)
        result["changedOutsideBox"] = round(float(over[~inside].mean()), 4)
        result["outsideShareOfChange"] = round(float(over[~inside].sum()) / max(1, int(over.sum())), 4)
    # a looser view: the mean absolute difference outside the box (a global shift of tone shows here even under 8/255)
    result["meanAbsDiff"] = round(float(np.abs(A - B).mean()), 2)
    if resized:
        # the floor the resize alone makes: the before picture taken to the reply's size and back, by the same rule
        size_b = Image.open(after).size
        F = np.asarray(a.resize(size_b, Image.LANCZOS).resize(a.size, Image.LANCZOS)).astype(np.int16)
        floor = (np.abs(A - F) > 8).any(axis=2)
        result["resizeFloor"] = round(float(floor.mean()), 4)
        if box_json:
            result["resizeFloorOutsideBox"] = round(float(floor[~inside].mean()), 4)
            result["changedOutsideBoxAboveFloor"] = round(float((over & ~floor)[~inside].mean()), 4)
    tile = 640
    t1, t2 = fit(a, tile), fit(b, tile)
    m = Image.fromarray((over * 255).astype(np.uint8)).convert("RGB")
    tinted = Image.blend(a, Image.new("RGB", a.size, (0, 0, 0)), 0.55)
    tinted.paste(Image.new("RGB", a.size, (255, 40, 40)), (0, 0), Image.fromarray((over * 255).astype(np.uint8)))
    t3 = fit(tinted, tile)
    canvas = Image.new("RGB", (tile * 3 + 16, t1.size[1] + 34), (24, 22, 20))
    d = ImageDraw.Draw(canvas)
    f = font(16)
    for i, (t, label) in enumerate(((t1, "before"), (t2, "after (one edit call)"), (t3, f"changed > 8/255: {result['changed'] * 100:.1f} % of the picture"))):
        canvas.paste(t, (i * (tile + 8), 30))
        d.text((i * (tile + 8) + 4, 6), label, fill=(232, 200, 140), font=f)
    if box_json:
        x0, y0, x1, y1 = json.loads(box_json)
        for i in range(3):
            d.rectangle([i * (tile + 8) + x0 * tile, 30 + y0 * t1.size[1], i * (tile + 8) + x1 * tile, 30 + y1 * t1.size[1]], outline=(255, 214, 0), width=2)
    canvas.save(sheet_out, quality=88)
    print(json.dumps(result))


def diffmask(before, after, mask):
    """Part A step 4: pixels over 8/255 in any channel, inside the mask's white and outside it (sizes must match)."""
    A = np.asarray(Image.open(before).convert("RGB")).astype(np.int16)
    B = np.asarray(Image.open(after).convert("RGB")).astype(np.int16)
    M = np.asarray(Image.open(mask).convert("L")) > 127
    if A.shape != B.shape:
        raise SystemExit(f"sizes differ: {A.shape} {B.shape}")
    over = (np.abs(A - B) > 8).any(axis=2)
    ring = np.zeros_like(M)
    # the 12-px band just outside the mask (where «blend the edges» may reach) counted apart
    from itertools import product
    grown = M.copy()
    for dy, dx in product(range(-12, 13, 4), repeat=2):
        grown |= np.roll(np.roll(M, dy, 0), dx, 1)
    ring = grown & ~M
    far = ~grown
    print(json.dumps({"before": before, "after": after, "maskShare": round(float(M.mean()), 4), "changedInside": round(float(over[M].mean()), 4),
                      "changedBand12px": round(float(over[ring].mean()), 4), "changedOutside": round(float(over[far].mean()), 4),
                      "meanAbsOutside": round(float(np.abs(A - B)[far].mean()), 3), "maxAbsOutside": int(np.abs(A - B)[far].max())}))


def maskcells(place, picture, out, keys_json):
    keys = json.loads(keys_json)
    w, h = Image.open(picture).size
    m = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(m)
    side = SIDE * w
    for _n, key, _label, x, y in things(place):
        if key in keys:
            d.rectangle([x * w - side / 2, y * h - side / 2, x * w + side / 2, y * h + side / 2], fill=255)
    m.convert("1").convert("L").save(out, format="PNG", optimize=True)


if __name__ == "__main__":
    cmd, *args = sys.argv[1:]
    if cmd == "sheet":
        sheet(args[0], args[1], args[2:])
    elif cmd == "pins":
        pins(*args)
    elif cmd == "grid":
        grid(args[0], args[1], args[2:])
    elif cmd == "zoom":
        zoom(args[0], args[1], args[2:])
    elif cmd == "layers":
        layers(args[0], args[1], args[2:])
    elif cmd == "alpha":
        alpha(args)
    elif cmd == "tokens":
        tokens(args[0], args[1], args[2:])
    elif cmd == "diff":
        diff(*args)
    elif cmd == "diffmask":
        diffmask(*args)
    elif cmd == "maskcells":
        maskcells(*args)
    else:
        raise SystemExit("unknown command " + cmd)
