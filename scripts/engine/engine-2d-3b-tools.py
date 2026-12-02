# ENGINE_2D_3B: picture tools for the battle paintings and tokens (Pillow only; run with python3 -I).
#   pad <sketch.png> <out.png> <frame-json>              the sketch centred in its painter frame, the margin in the ground colour
#   crop <painting> <out.jpg> <frame-json> <w> <h>       the field cut back out of a painting of the padded sketch, at w × h
#   crops <picture> <out.png> <windows-json>             the ruler's sheet: one 256 px window per thing, left to right, top to bottom
#   ground <picture> <cols> <rows> <cells-json>           what was added on plain ground: the cells that do not look like the rest of it
#   overlay <picture> <out.jpg> <cols> <rows> <cells>      the field's feature cells outlined over a painting
#   key <token> <out.png> [size]                         a token's flat background keyed out (transparent), cut square, at size
#   row <out.jpg> <tile-width> <label=file> ...          pictures side by side under their labels
#   grid <out.jpg> <cols> <tile-width> <label=file> ...  the same, several rows
import json
import sys
from PIL import Image, ImageDraw


def pad(src, out, frame):
    im = Image.open(src).convert("RGB")
    canvas = Image.new("RGB", (frame["width"], frame["height"]), im.getpixel((0, 0)))
    # the ground colour is the field's most common colour, not whatever sits in the corner
    colours = im.resize((64, 64), Image.NEAREST).getcolors(64 * 64)
    canvas.paste(max(colours)[1], (0, 0, frame["width"], frame["height"]))
    canvas.paste(im, (frame["x"], frame["y"]))
    canvas.save(out)


def crop(src, out, frame, w, h):
    im = Image.open(src).convert("RGB")
    sx, sy = im.width / frame["width"], im.height / frame["height"]
    field_w, field_h = frame["width"] - 2 * frame["x"], frame["height"] - 2 * frame["y"]
    box = (round(frame["x"] * sx), round(frame["y"] * sy), round((frame["x"] + field_w) * sx), round((frame["y"] + field_h) * sy))
    im.crop(box).resize((w, h), Image.LANCZOS).save(out, quality=88)


def crops(src, out, windows):
    """The ruler's sheet: one square window of the picture per thing (centre and half-size in pixels, given by the
    caller), scaled to 256 px, six a row on magenta; outside the picture a window is black."""
    im = Image.open(src).convert("RGB")
    tile, per_row = 256, 6
    rows = (len(windows) + per_row - 1) // per_row
    sheet = Image.new("RGB", (min(per_row, len(windows)) * (tile + 8) + 8, rows * (tile + 8) + 8), (255, 0, 255))
    for i, win in enumerate(windows):
        box = (round(win["cx"] - win["half"]), round(win["cy"] - win["half"]), round(win["cx"] + win["half"]), round(win["cy"] + win["half"]))
        piece = Image.new("RGB", (box[2] - box[0], box[3] - box[1]), (0, 0, 0))
        piece.paste(im.crop((max(0, box[0]), max(0, box[1]), min(im.width, box[2]), min(im.height, box[3]))), (max(0, -box[0]), max(0, -box[1])))
        sheet.paste(piece.resize((tile, tile), Image.LANCZOS), (8 + (i % per_row) * (tile + 8), 8 + (i // per_row) * (tile + 8)))
    sheet.save(out, quality=90)


def ground(src, cols, rows, cells):
    """What a painting added on plain ground, with no model: every cell that holds no feature should look like the
    rest of the ground. The middle of each such cell (its central 64 %, so a neighbour's overhang and outline stay out)
    is measured in YCbCr: its mean colour and how busy it is (the spread of its lightness). A cell is «off» when it is
    far from the median ground cell in hue (water, a roof, a crown painted where the field has none), in lightness (a
    pit, a slab, a deep shadow) or in busyness (a crate, a fire, a heap drawn on bare ground). Returns the off cells."""
    im = Image.open(src).convert("YCbCr")
    cw, ch = im.width / cols, im.height / rows
    taken = set((x, y) for x, y in cells)
    plain = [(x, y) for y in range(rows) for x in range(cols) if (x, y) not in taken]
    stats = {}
    for x, y in plain:
        box = (round((x + 0.18) * cw), round((y + 0.18) * ch), round((x + 0.82) * cw), round((y + 0.82) * ch))
        px = list(im.crop(box).resize((10, 10), Image.BOX).getdata())
        mean = tuple(sum(p[i] for p in px) / len(px) for i in range(3))
        spread = (sum((p[0] - mean[0]) ** 2 for p in px) / len(px)) ** 0.5
        chroma = max(((p[1] - mean[1]) ** 2 + (p[2] - mean[2]) ** 2) ** 0.5 for p in px)
        stats[(x, y)] = (mean, spread, chroma)
    med = tuple(sorted(v[0][i] for v in stats.values())[len(stats) // 2] for i in range(3))
    spreads = sorted(v[1] for v in stats.values())
    med_spread = spreads[len(spreads) // 2]
    mad = sorted(abs(v - med_spread) for v in spreads)[len(spreads) // 2]
    busy_floor = max(med_spread * 2.2, med_spread + 6 * mad, 9.0)
    off = []
    for (x, y), (mean, spread, chroma) in stats.items():
        hue = ((mean[1] - med[1]) ** 2 + (mean[2] - med[2]) ** 2) ** 0.5
        light = abs(mean[0] - med[0])
        why = "hue" if hue > 14 else "light" if light > 60 else "busy" if spread > busy_floor or chroma > 30 else None
        if why:
            off.append([x, y, why, round(hue, 1), round(light, 1), round(spread, 1)])
    print(json.dumps({"plain": len(plain), "off": len(off), "share": round(len(off) / max(1, len(plain)), 3), "busyFloor": round(busy_floor, 1), "cells": off}))


def overlay(src, out, cols, rows, cells):
    """The field's own feature cells outlined over a painting, for the eye: is each thing inside its cells, is anything outside them?"""
    im = Image.open(src).convert("RGB")
    d = ImageDraw.Draw(im)
    cw, ch = im.width / cols, im.height / rows
    for x, y in cells:
        d.rectangle((round(x * cw), round(y * ch), round((x + 1) * cw) - 1, round((y + 1) * ch) - 1), outline=(255, 0, 255))
    im.save(out, quality=84)


def key(src, out, size=256):
    """The flat background (the colour of the picture's corners, flooded in from the border) and the key colour
    (magenta, wherever it is) made transparent with a soft edge; the token cut to its own square with a small margin."""
    im = Image.open(src).convert("RGB")
    w, h = im.size
    px = im.load()
    corners = [px[2, 2], px[w - 3, 2], px[2, h - 3], px[w - 3, h - 3], px[w // 2, 2], px[2, h // 2], px[w - 3, h // 2], px[w // 2, h - 3]]
    bg = tuple(sorted(c[i] for c in corners)[len(corners) // 2] for i in range(3))
    small = im.resize((512, 512), Image.LANCZOS)
    sp = small.load()
    # flood from the border through pixels close to the background colour, so a part of the token of the same colour inside it stays
    near = lambda c: sum((c[i] - bg[i]) ** 2 for i in range(3)) ** 0.5
    alpha = Image.new("L", (512, 512), 255)
    ap = alpha.load()
    seen = [[False] * 512 for _ in range(512)]
    stack = [(x, y) for x in range(512) for y in (0, 511)] + [(x, y) for y in range(512) for x in (0, 511)]
    lo, hi = 38.0, 70.0
    while stack:
        x, y = stack.pop()
        if x < 0 or y < 0 or x >= 512 or y >= 512 or seen[y][x]:
            continue
        seen[y][x] = True
        d = near(sp[x, y])
        if d >= hi:
            continue
        ap[x, y] = 0 if d <= lo else int(255 * (d - lo) / (hi - lo))
        if d <= lo:
            stack.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    # the key colour itself goes wherever it is — a pocket the border flood cannot reach (inside a drawn bow), or a
    # magenta disc the painter put on a white picture: no token holds pure magenta
    for y in range(512):
        for x in range(512):
            r, g, b = sp[x, y]
            dm = ((r - 255) ** 2 + g ** 2 + (b - 255) ** 2) ** 0.5
            if dm < 110:
                ap[x, y] = min(ap[x, y], 0 if dm <= 60 else int(255 * (dm - 60) / 50))
    # the edge: one pixel of the token given up (the background's colour bleeds into it), then softened; and the
    # background's magenta taken out of the pixels within three of the edge (where red and blue both stand over green)
    from PIL import ImageFilter
    alpha = alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.7))
    ap = alpha.load()
    band = alpha.point(lambda v: 255 if v < 128 else 0).filter(ImageFilter.MaxFilter(7)).load()
    for y in range(512):
        for x in range(512):
            if band[x, y] and ap[x, y]:
                r, g, b = sp[x, y]
                spill = min(r, b) - g - 24
                if spill > 0:
                    sp[x, y] = (r - spill, g, b - spill)
    box = alpha.point(lambda v: 255 if v > 40 else 0).getbbox()
    if not box:
        raise SystemExit("nothing left after keying")
    side = max(box[2] - box[0], box[3] - box[1])
    side = min(512, int(side * 1.06) + 2)
    cx, cy = (box[0] + box[2]) // 2, (box[1] + box[3]) // 2
    left, top = max(0, min(512 - side, cx - side // 2)), max(0, min(512 - side, cy - side // 2))
    rgba = small.convert("RGBA")
    rgba.putalpha(alpha)
    rgba.crop((left, top, left + side, top + side)).resize((size, size), Image.LANCZOS).save(out)
    covered = sum(1 for v in alpha.getdata() if v > 40) / (512 * 512)
    print(json.dumps({"background": bg, "covered": round(covered, 3), "square": side}))


def grid(out, cols, tile, pairs):
    items = [(p.split("=", 1)[0], Image.open(p.split("=", 1)[1]).convert("RGB")) for p in pairs]
    scaled = [(label, im.resize((tile, round(im.height * tile / im.width)), Image.LANCZOS)) for label, im in items]
    rows = [scaled[i:i + cols] for i in range(0, len(scaled), cols)]
    heights = [max(im.height for _, im in row) + 20 for row in rows]
    sheet = Image.new("RGB", (cols * (tile + 6) + 6, sum(heights) + 6 * (len(rows) + 1)), (13, 12, 11))
    d = ImageDraw.Draw(sheet)
    y = 6
    for row, height in zip(rows, heights):
        for i, (label, im) in enumerate(row):
            x = 6 + i * (tile + 6)
            d.text((x + 2, y + 3), label, fill=(232, 220, 196))
            sheet.paste(im, (x, y + 20))
        y += height + 6
    sheet.save(out, quality=86)


if __name__ == "__main__":
    cmd, args = sys.argv[1], sys.argv[2:]
    if cmd == "pad":
        pad(args[0], args[1], json.loads(args[2]))
    elif cmd == "crop":
        crop(args[0], args[1], json.loads(args[2]), int(args[3]), int(args[4]))
    elif cmd == "crops":
        crops(args[0], args[1], json.loads(args[2]))
    elif cmd == "ground":
        ground(args[0], int(args[1]), int(args[2]), [tuple(c) for c in json.loads(args[3])])
    elif cmd == "overlay":
        overlay(args[0], args[1], int(args[2]), int(args[3]), [tuple(c) for c in json.loads(args[4])])
    elif cmd == "key":
        key(args[0], args[1], int(args[2]) if len(args) > 2 else 256)
    elif cmd == "row":
        grid(args[0], len(args) - 2, int(args[1]), args[2:])
    elif cmd == "grid":
        grid(args[0], int(args[1]), int(args[2]), args[3:])
    else:
        raise SystemExit("unknown command " + cmd)
