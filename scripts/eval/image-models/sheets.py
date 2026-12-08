"""IMAGE_MODELS_PROBE_1: contact sheets, measure crops, marks, alpha and diff checks. No key, no network (run via clean.sh).

  python3 -I sheets.py grid <out.jpg> <cols> <tile_w> <label=file> ...   a labelled grid of pictures
"""
import json
import sys
from PIL import Image, ImageChops, ImageDraw, ImageFont

FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def font(size, bold=False):
    try:
        return ImageFont.truetype(FONT_BOLD if bold else FONT, size)
    except OSError:
        return ImageFont.load_default()


def on_dark(image):
    """An RGBA picture flattened on a mid-grey checker so its alpha shows; RGB as it is."""
    if image.mode in ("RGBA", "LA", "P"):
        image = image.convert("RGBA")
        board = Image.new("RGBA", image.size, (110, 110, 110, 255))
        draw = ImageDraw.Draw(board)
        step = max(8, image.size[0] // 32)
        for y in range(0, image.size[1], step):
            for x in range(0, image.size[0], step):
                if (x // step + y // step) % 2:
                    draw.rectangle([x, y, x + step - 1, y + step - 1], fill=(150, 150, 150, 255))
        board.alpha_composite(image)
        return board.convert("RGB")
    return image.convert("RGB")


def grid(out, cols, tile_w, items, title=None, label_h=26):
    """items: [(label, file or None)]. Each tile keeps its picture's aspect; rows are as tall as their tallest tile."""
    tiles = []
    for label, file in items:
        if file:
            image = on_dark(Image.open(file))
            h = round(image.size[1] * tile_w / image.size[0])
            tiles.append((label, image.resize((tile_w, h), Image.LANCZOS)))
        else:
            tiles.append((label, Image.new("RGB", (tile_w, round(tile_w * 9 / 16)), (40, 40, 40))))
    rows = [tiles[i:i + cols] for i in range(0, len(tiles), cols)]
    heights = [max(t[1].size[1] for t in row) + label_h for row in rows]
    top = 34 if title else 0
    sheet = Image.new("RGB", (cols * (tile_w + 6) + 6, top + sum(heights) + 6 * (len(rows) + 1)), (24, 24, 24))
    draw = ImageDraw.Draw(sheet)
    if title:
        draw.text((8, 6), title, fill=(235, 220, 180), font=font(18, True))
    y = top + 6
    for row, h in zip(rows, heights):
        for i, (label, image) in enumerate(row):
            x = 6 + i * (tile_w + 6)
            draw.text((x + 2, y + 3), label, fill=(230, 230, 230), font=font(15))
            sheet.paste(image, (x, y + label_h))
        y += h + 6
    sheet.save(out, quality=88)
    return out


# ---- the measure: crops round the sketch's points ------------------------------------------------------------------------
CROP = 0.15  # 3C's ruler crop: 48 art pixels of the 320-wide sketch = 15 % of the picture's width, centred on the point


def crop_at(image, x, y, side_frac=CROP, out=240):
    w, h = image.size
    side = round(side_frac * w)
    left, top = round(x * w - side / 2), round(y * h - side / 2)
    tile = Image.new("RGB", (side, side), (0, 0, 0))
    tile.paste(image.crop((max(0, left), max(0, top), min(w, left + side), min(h, top + side))), (max(0, -left), max(0, -top)))
    return tile.resize((out, out), Image.LANCZOS)


def gridded(tile, n=10):
    """A 10 × 10 grid (every line labelled 0–9 at the edges by its cell) and a crosshair at the centre."""
    tile = tile.copy()
    d = ImageDraw.Draw(tile, "RGBA")
    s = tile.size[0]
    for i in range(1, n):
        p = round(i * s / n)
        alpha = 150 if i == n // 2 else 70
        d.line([(p, 0), (p, s)], fill=(255, 255, 255, alpha), width=1)
        d.line([(0, p), (s, p)], fill=(255, 255, 255, alpha), width=1)
    c = s // 2
    d.line([(c - 8, c), (c + 8, c)], fill=(255, 40, 40, 255), width=2)
    d.line([(c, c - 8), (c, c + 8)], fill=(255, 40, 40, 255), width=2)
    f = font(10)
    for i in range(n):
        d.text((round((i + 0.35) * s / n), 1), str(i), fill=(255, 255, 0, 230), font=f)
        d.text((1, round((i + 0.25) * s / n)), str(i), fill=(255, 255, 0, 230), font=f)
    return tile


def points_on(image, things, width):
    im = image.convert("RGB").resize((width, round(image.size[1] * width / image.size[0])), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    for i, t in enumerate(things):
        px, py = t["x"] * im.size[0], t["y"] * im.size[1]
        d.ellipse([px - 5, py - 5, px + 5, py + 5], outline=(255, 40, 40), width=2)
        d.text((px + 6, py - 8), str(i + 1), fill=(255, 255, 0), font=font(14, True))
    return im


def crops_sheet(picture, sketch, things, out, title):
    """Top: the picture and the sketch with the numbered points. Below, per thing: the sketch's crop (small) over the
    picture's crop (gridded 10 × 10, crosshair = the sketch's point)."""
    pic, sk = Image.open(picture).convert("RGB"), Image.open(sketch).convert("RGB")
    a, b = points_on(pic, things, 560), points_on(sk, things, 560)
    tile, small = 230, 115
    cols = len(things)
    W = max(a.size[0] + b.size[0] + 18, cols * (tile + 8) + 8)
    H = 34 + max(a.size[1], b.size[1]) + 12 + 22 + small + 6 + tile + 40
    sheet = Image.new("RGB", (W, H), (24, 24, 24))
    d = ImageDraw.Draw(sheet)
    d.text((8, 6), title, fill=(235, 220, 180), font=font(17, True))
    sheet.paste(a, (6, 34)); sheet.paste(b, (12 + a.size[0], 34))
    y0 = 34 + max(a.size[1], b.size[1]) + 12
    for i, t in enumerate(things):
        x = 8 + i * (tile + 8)
        d.text((x, y0), f"{i + 1}. {t['label'][:28]}", fill=(230, 230, 230), font=font(13, True))
        sheet.paste(crop_at(sk, t["x"], t["y"], out=small), (x + (tile - small) // 2, y0 + 22))
        sheet.paste(gridded(crop_at(pic, t["x"], t["y"], out=tile)), (x, y0 + 22 + small + 6))
    sheet.save(out, quality=86)
    return out


def cmd_crops(args):
    """crops <prompts.json> <place> <out.jpg> <title> <picture>"""
    prompts, place, out, title, picture = args
    p = json.load(open(prompts))["places"][place]
    print(crops_sheet(picture, p["plainSketch"], p["things"], out, title))


# ---- Part B: the plan's boxes and the marks ------------------------------------------------------------------------------
def thing_boxes(sketch_file, things, is_map):
    """Each thing's box (fractions of the picture), from the sketch's own pixels: the flat colours that cover > 2.5 % of the
    sketch are ground, wall, sky, water, path; what is left are the drawn things. Each thing takes the drawn pixels of the
    connected shape at (or nearest) its point, split by the nearest point where two things touch; padded by 1 % of the width.
    A map's marks are small glyphs among streets and roofs: a fixed 7 % × 10 % box round the point."""
    from collections import Counter
    im = Image.open(sketch_file).convert("RGB")
    W, H = im.size
    if is_map:
        return {t["key"]: [max(0, t["x"] - 0.035), max(0, t["y"] - 0.05), min(1, t["x"] + 0.035), min(1, t["y"] + 0.05)] for t in things}
    small = im.resize((W // 4, H // 4), Image.NEAREST)
    w, h = small.size
    px = small.load()
    counts = Counter(small.get_flattened_data() if hasattr(small, "get_flattened_data") else small.getdata())
    ground = [c for c, n in counts.items() if n > 0.025 * w * h]
    near = lambda c: any(abs(c[0] - g[0]) + abs(c[1] - g[1]) + abs(c[2] - g[2]) <= 30 for g in ground)
    drawn = [[not near(px[x, y]) for x in range(w)] for y in range(h)]
    # the shapes are found on the drawn pixels grown by 2 (a ford's stepping stones, a rack's bars are one thing)
    mask = [[any(drawn[yy][xx] for yy in range(max(0, y - 2), min(h, y + 3)) for xx in range(max(0, x - 2), min(w, x + 3))) for x in range(w)] for y in range(h)]
    # connected shapes (8-connectivity) of the drawn pixels
    label = [[0] * w for _ in range(h)]
    shapes = {}
    n = 0
    for y in range(h):
        for x in range(w):
            if mask[y][x] and not label[y][x]:
                n += 1
                stack, cells = [(x, y)], []
                label[y][x] = n
                while stack:
                    cx, cy = stack.pop()
                    cells.append((cx, cy))
                    for dx in (-1, 0, 1):
                        for dy in (-1, 0, 1):
                            nx, ny = cx + dx, cy + dy
                            if 0 <= nx < w and 0 <= ny < h and mask[ny][nx] and not label[ny][nx]:
                                label[ny][nx] = n
                                stack.append((nx, ny))
                shapes[n] = [(cx, cy) for cx, cy in cells if drawn[cy][cx]]
    pts = {t["key"]: (t["x"] * w, t["y"] * h) for t in things}
    out = {}
    for t in things:
        tx, ty = pts[t["key"]]
        best, bd = None, 1e9
        for sid, cells in shapes.items():
            if len(cells) < 6:
                continue
            d = min((cx - tx) ** 2 + (cy - ty) ** 2 for cx, cy in cells)
            if d < bd:
                best, bd = sid, d
        if best is None or bd ** 0.5 > 0.05 * w:
            out[t["key"]] = [max(0, t["x"] - 0.04), max(0, t["y"] - 0.06), min(1, t["x"] + 0.04), min(1, t["y"] + 0.06)]
            continue
        others = [k for k in pts if k != t["key"]]
        # a shape that runs on (a skyline, a wall's edge) is cut to a window round the point
        mine = [(cx, cy) for cx, cy in shapes[best] if abs(cx - tx) <= 0.09 * w and abs(cy - ty) <= 0.16 * h
                and all((cx - tx) ** 2 + (cy - ty) ** 2 <= (cx - pts[k][0]) ** 2 + (cy - pts[k][1]) ** 2 for k in others)]
        mine = mine or shapes[best]
        xs, ys = [c[0] for c in mine], [c[1] for c in mine]
        pad = 0.01
        out[t["key"]] = [max(0, min(xs) / w - pad), max(0, min(ys) / h - pad * W / H), min(1, (max(xs) + 1) / w + pad), min(1, (max(ys) + 1) / h + pad * W / H)]
    return out


# Arrows where the sketch has a direction (fractions of the picture): the way a road runs, the way a river flows, the way out.
ARROWS = {
    "road": [((0.06, 0.95), (0.62, 0.42), "road"), ((0.10, 0.475), (0.32, 0.475), "river flows")],
    "town-reach": [((0.05, 0.875), (0.30, 0.875), "river flows"), ((0.70, 0.88), (0.95, 0.89), "river flows"), ((0.55, 0.45), (0.86, 0.19), "road to Greywater")],
}
WAY_ARROW = {"right": ((0.0, 0.0), (0.07, 0.0)), "left": ((0.0, 0.0), (-0.07, 0.0)), "down": ((0.0, 0.0), (0.0, 0.08)), "up": ((0.0, 0.0), (0.0, -0.08))}


def way_dir(t):
    """A way out points to the nearest edge of the picture."""
    d = {"left": t["x"], "right": 1 - t["x"], "up": t["y"], "down": 1 - t["y"]}
    return min(d, key=d.get)


def draw_arrow(d, a, b, W, H, colour, width=5):
    import math
    ax, ay, bx, by = a[0] * W, a[1] * H, b[0] * W, b[1] * H
    d.line([(ax, ay), (bx, by)], fill=colour, width=width)
    ang = math.atan2(by - ay, bx - ax)
    head = 18
    for s in (+0.45, -0.45):
        d.line([(bx, by), (bx - head * math.cos(ang + s), by - head * math.sin(ang + s))], fill=colour, width=width)


def markup_layer(size, things, boxes, place):
    """The marks on a transparent layer: a red box and the thing's name on each thing; arrows for directions."""
    W, H = size
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    red, yellow = (230, 20, 20, 255), (255, 214, 0, 255)
    f = font(20, True)
    for t in things:
        x0, y0, x1, y1 = boxes[t["key"]]
        d.rectangle([x0 * W, y0 * H, x1 * W, y1 * H], outline=red, width=4)
        name = t["label"]
        tw = d.textlength(name, font=f)
        lx = min(max(2, x0 * W), W - tw - 8)
        ly = y0 * H - 26 if y0 * H > 30 else y1 * H + 2
        d.rectangle([lx - 3, ly - 1, lx + tw + 3, ly + 24], fill=(255, 255, 255, 235))
        d.text((lx, ly), name, fill=(170, 0, 0, 255), font=f)
        if t.get("kind") == "exit":
            cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
            (_, _), (dx, dy) = WAY_ARROW[way_dir(t)]
            draw_arrow(d, (cx, cy), (min(0.99, max(0.01, cx + dx)), min(0.99, max(0.01, cy + dy))), W, H, yellow)
    for a, b, name in ARROWS.get(place, []):
        draw_arrow(d, a, b, W, H, yellow, 6)
        d.text((a[0] * W + 4, a[1] * H - 26), name, fill=yellow, font=font(18, True))
    return layer


def cmd_marks(args):
    """marks <prompts.json> <outdir>: per place the boxes (boxes.json), the transparent markup layer (GPT 2.6), the sketch
    with the marks drawn on it (Nano Banana 3), and a sheet of all six."""
    import os
    prompts, outdir = args
    P = json.load(open(prompts))["places"]
    os.makedirs(outdir, exist_ok=True)
    allboxes, tiles = {}, []
    for pid, p in P.items():
        sketch = Image.open(p["plainSketch"]).convert("RGB")
        boxes = thing_boxes(p["plainSketch"], p["things"], p["map"])
        allboxes[pid] = boxes
        layer = markup_layer(sketch.size, p["things"], boxes, pid)
        layer.save(f"{outdir}/{pid}-markup.png")
        marked = sketch.convert("RGBA")
        marked.alpha_composite(layer)
        marked.convert("RGB").save(f"{outdir}/{pid}-marked.png")
        tiles.append((pid, f"{outdir}/{pid}-marked.png"))
    json.dump(allboxes, open(f"{outdir}/boxes.json", "w"), indent=1)
    print(grid(f"{outdir}/marks-sheet.jpg", 3, 520, tiles, title="Part B — the marks: the sketch with a box and name per thing, arrows for directions"))


# ---- Part A / B: the contact sheets and the blind crop sheets --------------------------------------------------------------
LABEL = {"gpt25s": "GPT 2.5 Sunburst", "gpt26s": "GPT 2.6 Sunburst", "gpt26f": "GPT 2.6 Flare", "nano3": "Nano Banana 3", "seedream55": "Seedream 5.5", "flux3": "FLUX 3"}
MODEL_ORDER = ["gpt25s", "gpt26s", "gpt26f", "nano3", "seedream55", "flux3"]


def cmd_parta(args):
    """parta <prompts.json> <results.json> <outdir>: per place one contact sheet — the sketch, 3C's Sunburst 2.5 and Nano
    Banana Pro paintings, then each model's two pictures."""
    import os
    prompts, results, outdir = args
    P = json.load(open(prompts))["places"]
    R = json.load(open(results))
    os.makedirs(outdir, exist_ok=True)
    for pid, p in P.items():
        items = [("the sketch (3A)", p["sketch"]), ("3C · GPT 2.5 Sunburst", p["threeC"]["sunburst"]), ("3C/3A · Nano Banana Pro", p["threeC"]["nanoPro"]), ("", None)]
        for m in MODEL_ORDER:
            for seed in (1, 2):
                row = R.get(f"a-{m}-{pid}-s{seed}")
                items.append((f"{LABEL[m]} · run {seed}", row["files"][0]["file"] if row else None))
        grid(f"{outdir}/a-{pid}.jpg", 4, 400, items, title=f"Part A — {p['name']} ({pid}): the sketch as the reference, the place's prompt, 1K")
        print(f"{outdir}/a-{pid}.jpg")


def cmd_blind(args):
    """blind <prompts.json> <codes.json> <outdir> <tag=picture=place> ...: a crop sheet per picture under a code (the measurer
    sees the code, not the model); the code → tag map is kept in codes.json."""
    import os, random
    prompts, codes_file, outdir = args[:3]
    P = json.load(open(prompts))["places"]
    codes = json.load(open(codes_file)) if os.path.exists(codes_file) else {}
    taken = set(codes)
    by_tag = {v: k for k, v in codes.items()}
    os.makedirs(outdir, exist_ok=True)
    rng = random.Random(len(codes) + 2026)
    for arg in args[3:]:
        tag, picture, place = arg.split("=")
        code = by_tag.get(tag)
        if not code:
            while True:
                code = f"{place}-{rng.randrange(100, 999)}"
                if code not in taken:
                    break
            taken.add(code)
            codes[code] = tag
        crops_sheet(picture, P[place]["plainSketch"], P[place]["things"], f"{outdir}/{code}.jpg", f"picture {code} — place: {P[place]['name']}")
    json.dump(codes, open(codes_file, "w"), indent=1, sort_keys=True)
    print(len(codes), "codes")


# ---- Part D: the edit's markup, the diff masks, the cut-outs at 40 px ------------------------------------------------------
def cmd_editmark(args):
    """editmark <painting> <out.png> <x0> <y0> <x1> <y1>: a transparent layer the painting's size, a red box on the things to go
    and the instruction's words on it (GPT's markup)."""
    painting, out = args[:2]
    x0, y0, x1, y1 = map(float, args[2:6])
    W, H = Image.open(painting).size
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.rectangle([x0 * W, y0 * H, x1 * W, y1 * H], outline=(230, 20, 20, 255), width=5)
    f = font(24, True)
    text = "remove: scraped flagstones here"
    tw = d.textlength(text, font=f)
    d.rectangle([x0 * W, y0 * H - 34, x0 * W + tw + 10, y0 * H - 4], fill=(255, 255, 255, 235))
    d.text((x0 * W + 5, y0 * H - 32), text, fill=(170, 0, 0, 255), font=f)
    layer.save(out)
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).rectangle([x0 * W, y0 * H, x1 * W, y1 * H], fill=255)
    mask_out = out.replace("-markup.png", "-mask.png")
    mask.save(mask_out)
    print(out, mask_out)


def cmd_partb(args):
    """partb <prompts.json> <results.json> <out.jpg>: one row per place — the marked sketch, then each way's picture."""
    prompts, results, out = args
    P = json.load(open(prompts))["places"]
    R = json.load(open(results))
    ways = [("markup-sunburst", "GPT 2.6 Sunburst · markup"), ("markup-flare", "GPT 2.6 Flare · markup"), ("flux-boxes", "FLUX 3 · boxes"), ("nano-marks", "Nano Banana 3 · marked sketch")]
    items = []
    for pid, p in P.items():
        items.append((f"{p['name']}: the marks", f"docs/runs/image-models-probe-1/b/marks/{pid}-marked.png"))
        for way, label in ways:
            row = R.get(f"b-{way}-{pid}")
            items.append((label, row["files"][0]["file"] if row else None))
    grid(out, 5, 330, items, title="Part B — the prompt names the place; the marks carry the things (one run each, 1K)")
    print(out)


# ---- Part C: the layers against the sketch, MAPS_2's pins pass and 3C's ruler ----------------------------------------------
def checker(size, cell=16):
    im = Image.new("RGB", size, (200, 200, 200))
    d = ImageDraw.Draw(im)
    for y in range(0, size[1], cell):
        for x in range((y // cell) % 2 * cell, size[0], cell * 2):
            d.rectangle([x, y, x + cell - 1, y + cell - 1], fill=(150, 150, 150))
    return im


def cmd_layers(args):
    """layers <painting> <prompts.json> <place> <compare.json> <out-prefix> <layer.png> ...: per layer — RGBA or not, the
    share of clear / semi / opaque pixels, the alpha box and centroid; which thing each layer holds (by the names asked); the
    layers put back together against the painting; a sheet."""
    painting, prompts, place, compare, prefix = args[:5]
    files = args[5:]
    P = json.load(open(prompts))
    asked = P["c"][place]
    things = {t["key"]: t for t in P["places"][place]["things"]}
    C = json.load(open(compare))["things"]
    src = Image.open(painting).convert("RGB")
    layers = [Image.open(f) for f in files]
    W, H = layers[0].size
    src_r = src.resize((W, H), Image.LANCZOS)
    rows, fg = [], []
    for f, im in zip(files, layers):
        row = {"file": f, "size": list(im.size), "mode": im.mode}
        if im.mode == "RGBA":
            a = im.getchannel("A")
            h = a.histogram()
            row.update(clear=round(100 * sum(h[:9]) / (W * H), 2), semi=round(100 * sum(h[9:247]) / (W * H), 2), opaque=round(100 * sum(h[247:]) / (W * H), 2))
            bb = a.point(lambda v: 255 if v > 127 else 0).getbbox()
            px = a.load()
            sx = sy = sw = 0
            for y in range(0, H, 2):
                for x in range(0, W, 2):
                    v = px[x, y]
                    if v > 127:
                        sx += x; sy += y; sw += 1
            row["box"] = [round(bb[0] / W, 4), round(bb[1] / H, 4), round(bb[2] / W, 4), round(bb[3] / H, 4)] if bb else None
            row["centroid"] = [round(sx / sw / W, 4), round(sy / sw / H, 4)] if sw else None
            fg.append((f, im))
        rows.append(row)
    # which asked layer is which file: the foreground files in the order returned against asked[1:]
    names = asked[1:]
    keys = {"the ale barrels": "barrels", "the wheel chandelier with burning candles": "chandelier", "the table with a mug and a candle": "candle-table"}
    fg_rows = [r for r in rows if r["mode"] == "RGBA"]
    for name, r in zip(names, fg_rows):
        r["asked"] = name
        key = keys.get(name)
        r["thing"] = key
        if key and r["centroid"]:
            pt = things[key]
            c = C.get(key, {})
            def disp(q):
                return None if not q else round(100 * ((r["centroid"][0] - q["x"]) ** 2 + (r["centroid"][1] - q["y"]) ** 2) ** 0.5, 1)
            boxc = [(r["box"][0] + r["box"][2]) / 2, (r["box"][1] + r["box"][3]) / 2]
            r["vsSketch"] = disp({"x": pt["x"], "y": pt["y"]})
            r["boxCentreVsSketch"] = round(100 * ((boxc[0] - pt["x"]) ** 2 + (boxc[1] - pt["y"]) ** 2) ** 0.5, 1)
            r["sketchInBox"] = r["box"][0] <= pt["x"] <= r["box"][2] and r["box"][1] <= pt["y"] <= r["box"][3]
            r["vsMaps2"] = disp(c.get("maps2"))
            r["maps2InBox"] = bool(c.get("maps2")) and r["box"][0] <= c["maps2"]["x"] <= r["box"][2] and r["box"][1] <= c["maps2"]["y"] <= r["box"][3]
            r["vsRuler3C"] = disp(c.get("ruler3C"))
    bg = next((im for im in layers if im.mode != "RGBA"), None)
    comp = (bg.convert("RGB") if bg else Image.new("RGB", (W, H))).copy()
    for f, im in fg:
        comp.paste(im, (0, 0), im)
    import statistics
    diff = ImageChops.difference(comp, src_r).convert("L")
    over = sum(diff.point(lambda v: 255 if v > 24 else 0).histogram()[255:])
    summary = {"layers": rows, "recomposedVsPainting": {"meanAbs": round(statistics.mean(diff.get_flattened_data()), 2), "over24": round(100 * over / (W * H), 2)}}
    if bg is not None:
        bdiff = ImageChops.difference(bg.convert("RGB"), src_r).convert("L")
        summary["backgroundChanged"] = {}
        for r in fg_rows:
            if r.get("box"):
                x0, y0, x1, y1 = [round(v * s) for v, s in zip(r["box"], (W, H, W, H))]
                region = bdiff.crop((x0, y0, x1, y1))
                summary["backgroundChanged"][r.get("thing") or r["file"]] = round(100 * sum(region.point(lambda v: 255 if v > 24 else 0).histogram()[255:]) / max(1, (x1 - x0) * (y1 - y0)), 1)
    json.dump(summary, open(prefix + ".json", "w"), indent=1)
    # the sheet
    show = src_r.copy()
    d = ImageDraw.Draw(show)
    def dot(q, colour, r=7):
        x, y = q["x"] * W, q["y"] * H
        d.ellipse([x - r, y - r, x + r, y + r], outline=colour, width=3)
    for r in fg_rows:
        if r.get("box"):
            d.rectangle([r["box"][0] * W, r["box"][1] * H, r["box"][2] * W, r["box"][3] * H], outline=(60, 230, 90), width=3)
        if r.get("centroid"):
            x, y = r["centroid"][0] * W, r["centroid"][1] * H
            d.line([(x - 9, y), (x + 9, y)], fill=(60, 230, 90), width=3); d.line([(x, y - 9), (x, y + 9)], fill=(60, 230, 90), width=3)
        key = r.get("thing")
        if key:
            dot({"x": things[key]["x"], "y": things[key]["y"]}, (255, 40, 40))
            if C.get(key, {}).get("maps2"): dot(C[key]["maps2"], (70, 140, 255))
            if C.get(key, {}).get("ruler3C"): dot(C[key]["ruler3C"], (255, 220, 0), 4)
    items = [("3C painting · green: layer · red: sketch · blue: MAPS_2 · yellow: 3C", show)]
    if bg is not None:
        items.append(("layer: background (RGB, returned last)", bg.convert("RGB")))
    for f, im in fg:
        r = next(x for x in rows if x["file"] == f)
        tile = checker((W, H)); tile.paste(im, (0, 0), im)
        items.append((f"layer: {r.get('asked', '?')[:60]}", tile))
    items.append((f"the layers put back together (mean |diff| {summary['recomposedVsPainting']['meanAbs']})", comp))
    tmp = []
    for label, im in items:
        path = f"{prefix}-tile-{len(tmp)}.png"
        im.save(path); tmp.append((label, path))
    grid(prefix + "-sheet.jpg", 2, 640, tmp, title=f"Part C — Nano Banana 3 layer decomposition of 3C's {place} painting (named layers, 1K)")
    import os
    for _, path in tmp:
        os.remove(path)
    print(json.dumps(summary, indent=1))


# ---- Part D: the cut-outs (alpha, halo, 40 px) and the edit's diff masks ------------------------------------------------
def cut_stats(path):
    """Alpha shares; corners clear; stray bits; the fringe: in the soft edge (alpha 16–239) the colour against the opaque
    pixels just inside (a light halo or a dark rim shows as a gap in luminance); the band of edge pixels that are still the
    old background's colour (near white or near grey-checker) is counted too."""
    from PIL import ImageFilter
    im = Image.open(path)
    row = {"file": path, "size": list(im.size), "mode": im.mode}
    if "A" not in im.getbands():
        row["alpha"] = False
        return row
    im = im.convert("RGBA")
    W, H = im.size
    a = im.getchannel("A")
    h = a.histogram()
    n = W * H
    row.update(alpha=True, clear=round(100 * sum(h[:9]) / n, 1), semi=round(100 * sum(h[9:247]) / n, 2), opaque=round(100 * sum(h[247:]) / n, 1))
    c = 16
    row["cornersClear"] = all(max(a.crop(b).getdata()) < 9 for b in [(0, 0, c, c), (W - c, 0, W, c), (0, H - c, c, H), (W - c, H - c, W, H)])
    solid = a.point(lambda v: 255 if v > 127 else 0)
    bb = solid.getbbox()
    row["box"] = [round(bb[0] / W, 3), round(bb[1] / H, 3), round(bb[2] / W, 3), round(bb[3] / H, 3)] if bb else None
    # blobs: label the solid mask at 1/4 scale
    small = solid.resize((W // 4, H // 4), Image.NEAREST)
    px = small.load()
    w, hh = small.size
    seen = set()
    sizes = []
    for y in range(hh):
        for x in range(w):
            if px[x, y] and (x, y) not in seen:
                stack, k = [(x, y)], 0
                seen.add((x, y))
                while stack:
                    u, v = stack.pop(); k += 1
                    for du, dv in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        q = (u + du, v + dv)
                        if 0 <= q[0] < w and 0 <= q[1] < hh and q not in seen and px[q]:
                            seen.add(q); stack.append(q)
                sizes.append(k)
    sizes.sort(reverse=True)
    row["pieces"] = len([k for k in sizes if k >= 0.0005 * w * hh])
    row["strayPixels"] = round(100 * sum(sizes[1:]) / max(1, sum(sizes)), 2)
    # fringe: the soft edge's luminance against the solid band just inside it
    rgb = im.convert("RGB")
    lum = rgb.convert("L")
    soft = a.point(lambda v: 255 if 16 <= v <= 239 else 0)
    inner = solid.filter(ImageFilter.MinFilter(3))
    band = ImageChops.subtract(solid, inner)  # the outermost solid pixels
    edge = ImageChops.lighter(soft, band)
    L, S, B = lum.load(), soft.load(), band.load()
    soft_l, band_l, whiteish = [], [], 0
    for y in range(0, H):
        for x in range(0, W):
            if S[x, y]:
                soft_l.append(L[x, y])
                r, g, b = rgb.getpixel((x, y))
                if min(r, g, b) > 200 and max(r, g, b) - min(r, g, b) < 20:
                    whiteish += 1
            elif B[x, y]:
                band_l.append(L[x, y])
    row["softPixels"] = len(soft_l)
    row["fringeLum"] = round(sum(soft_l) / len(soft_l) - sum(band_l) / len(band_l), 1) if soft_l and band_l else None
    row["softWhiteish"] = round(100 * whiteish / len(soft_l), 1) if soft_l else None
    return row


def cmd_cutouts(args):
    """cutouts <out-prefix> <file> ...: stats per cut-out (JSON) and two sheets — each on dark, mid-green and light ground
    at 256 px, and each at 40 px (true size, then 4× nearest so the 40 px can be seen)."""
    import os
    prefix, files = args[0], args[1:]
    rows = [cut_stats(f) for f in files]
    json.dump(rows, open(prefix + ".json", "w"), indent=1)
    grounds = [(28, 28, 30), (84, 110, 60), (225, 220, 205)]
    items = []
    for f in files:
        im = Image.open(f).convert("RGBA")
        tiles = Image.new("RGB", (3 * 256 + 8, 256), (0, 0, 0))
        for i, g in enumerate(grounds):
            t = Image.new("RGB", (256, 256), g)
            s = im.resize((256, 256), Image.LANCZOS)
            t.paste(s, (0, 0), s)
            tiles.paste(t, (i * 260, 0))
        tmp = f"{prefix}-{os.path.basename(f)}.tmp.png"
        tiles.save(tmp)
        items.append((os.path.basename(f).replace("d-cut-", "").replace(".png", ""), tmp))
    grid(prefix + "-sheet.jpg", 3, 520, items, title="Part D — the cut-outs on dark, grass and parchment (256 px)")
    for _, tmp in items:
        os.remove(tmp)
    # 40 px: one row per model, true size and 4× nearest
    models = []
    for f in files:
        m = os.path.basename(f).split("-")[2]
        if m not in models:
            models.append(m)
    subjects = ["constable", "dock-hand", "wolf", "crate-stack", "boat"]
    cell = 40 * 4 + 40 + 24
    sheet = Image.new("RGB", (150 + len(subjects) * cell, 40 + len(models) * (40 * 4 + 30)), (84, 110, 60))
    d = ImageDraw.Draw(sheet)
    d.text((8, 8), "Part D — each cut-out at 40 px on grass: true size (left), then 4x nearest", fill=(250, 245, 230), font=font(16, True))
    for j, sub in enumerate(subjects):
        d.text((150 + j * cell, 24), sub, fill=(250, 245, 230), font=font(12, True))
    for i, m in enumerate(models):
        y = 40 + i * (40 * 4 + 30)
        d.text((8, y + 70), m, fill=(250, 245, 230), font=font(14, True))
        for j, sub in enumerate(subjects):
            f = next((x for x in files if f"-{m}-{sub}." in x), None)
            x = 150 + j * cell
            if not f:
                d.text((x, y + 70), "(not made)", fill=(250, 220, 200), font=font(12))
                continue
            im = Image.open(f).convert("RGBA")
            bb = im.getchannel("A").point(lambda v: 255 if v > 127 else 0).getbbox() or (0, 0, im.size[0], im.size[1])
            side = max(bb[2] - bb[0], bb[3] - bb[1])
            cx, cy = (bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2
            im = im.crop((round(cx - side / 2), round(cy - side / 2), round(cx + side / 2), round(cy + side / 2)))
            s40 = im.resize((40, 40), Image.LANCZOS)
            sheet.paste(s40, (x, y + 60), s40)
            big = s40.resize((160, 160), Image.NEAREST)
            sheet.paste(big, (x + 48, y), big)
    sheet.save(prefix + "-40px.jpg", quality=90)
    print(json.dumps(rows, indent=1))


def cmd_editdiff(args):
    """editdiff <painting> <x0> <y0> <x1> <y1> <out-prefix> <edited> ...: per edited picture — the painting scaled to its
    size; pixels whose largest channel moved more than 8/255 (raw, then after a 1.5 px blur of both), inside and outside
    the box; a before / after / mask sheet (mask: red = changed outside the box, green = changed inside)."""
    from PIL import ImageFilter
    import os
    painting = args[0]
    x0, y0, x1, y1 = map(float, args[1:5])
    prefix, files = args[5], args[6:]
    src = Image.open(painting).convert("RGB")
    rows, items = [], [("before (3C, GPT 2.5 Sunburst) · red box: the barrels", None)]
    show = src.copy()
    ImageDraw.Draw(show).rectangle([x0 * src.size[0], y0 * src.size[1], x1 * src.size[0], y1 * src.size[1]], outline=(255, 40, 40), width=5)
    tmp0 = prefix + "-before.tmp.png"; show.save(tmp0); items[0] = (items[0][0], tmp0)
    for f in files:
        out = Image.open(f).convert("RGB")
        W, H = out.size
        ref = src.resize((W, H), Image.LANCZOS)
        box = (round(x0 * W), round(y0 * H), round(x1 * W), round(y1 * H))
        def changed(a, b, t):
            dd = ImageChops.difference(a, b)
            r, g, bb = dd.split()
            m = ImageChops.lighter(ImageChops.lighter(r, g), bb).point(lambda v: 255 if v > t else 0)
            return m
        raw = changed(out, ref, 8)
        blur = changed(out.filter(ImageFilter.GaussianBlur(1.5)), ref.filter(ImageFilter.GaussianBlur(1.5)), 8)
        big = changed(out.filter(ImageFilter.GaussianBlur(1.5)), ref.filter(ImageFilter.GaussianBlur(1.5)), 24)
        inside_n = (box[2] - box[0]) * (box[3] - box[1])
        outside_n = W * H - inside_n
        def share(m):
            inside = sum(m.crop(box).histogram()[255:])
            total = sum(m.histogram()[255:])
            return round(100 * (total - inside) / outside_n, 1), round(100 * inside / inside_n, 1)
        o8, i8 = share(raw); ob, ib = share(blur); o24, i24 = share(big)
        rows.append({"file": f, "size": [W, H], "outsideOver8": o8, "insideOver8": i8, "outsideOver8Blurred": ob, "insideOver8Blurred": ib,
                     "outsideOver24Blurred": o24, "insideOver24Blurred": i24})
        mask = Image.new("RGB", (W, H), (0, 0, 0))
        red = Image.new("RGB", (W, H), (230, 40, 40)); green = Image.new("RGB", (W, H), (60, 220, 90))
        mask.paste(red, (0, 0), raw)
        inside_mask = Image.new("L", (W, H), 0); ImageDraw.Draw(inside_mask).rectangle(box, fill=255)
        mask.paste(green, (0, 0), ImageChops.multiply(raw, inside_mask))
        ImageDraw.Draw(mask).rectangle(box, outline=(255, 255, 255), width=2)
        name = os.path.basename(f).replace("d-edit-", "").replace(".jpg", "")
        a, b = prefix + f"-{name}-after.tmp.png", prefix + f"-{name}-diff.png"
        out.save(a); mask.save(b)
        items += [(f"after · {name} ({W}x{H})", a), (f"diff > 8/255 · {name}: outside the box {o8}% (blurred {ob}%)", b)]
    rows_out = {"painting": painting, "box": [x0, y0, x1, y1], "rows": rows}
    json.dump(rows_out, open(prefix + ".json", "w"), indent=1)
    items.insert(1, ("", None))
    grid(prefix + "-sheet.jpg", 2, 640, items, title="Part D — the one object edit: «the three barrels by the quay door are gone»")
    for _, t in items:
        if t and t.endswith(".tmp.png"):
            os.remove(t)
    print(json.dumps(rows_out, indent=1))


if __name__ == "__main__":
    command = sys.argv[1]
    if command == "grid":
        out, cols, tile_w = sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
        items = [tuple(arg.split("=", 1)) for arg in sys.argv[5:]]
        print(grid(out, cols, tile_w, items))
    elif command == "crops":
        cmd_crops(sys.argv[2:])
    elif command == "marks":
        cmd_marks(sys.argv[2:])
    elif command == "editmark":
        cmd_editmark(sys.argv[2:])
    elif command == "partb":
        cmd_partb(sys.argv[2:])
    elif command == "layers":
        cmd_layers(sys.argv[2:])
    elif command == "cutouts":
        cmd_cutouts(sys.argv[2:])
    elif command == "editdiff":
        cmd_editdiff(sys.argv[2:])
    elif command == "parta":
        cmd_parta(sys.argv[2:])
    elif command == "blind":
        cmd_blind(sys.argv[2:])
    else:
        raise SystemExit("unknown command " + command)
