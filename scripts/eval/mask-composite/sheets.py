# MASK_COMPOSITE_1 Part 3 ($0): the fixtures, the probe-style measure and the contact sheets (PIL). Run through clean.sh
# with python3 -I. Commands:
#   prep <raw> <probe-mask.png>  the inn painting (JPEG) as a PNG, the probe's mask as a white/black RGBA PNG
#   edit <raw>                   per model: source / candidate / composite / diff, the seam cells circled, and a zoom on the
#                                mask's edge; the probe-style outside measure (largest channel > 8 outside the mask)
#   cuts <raw>                   the cut-outs: the model's PNG on three grounds, the 64-px token, the 40-px token old vs new
import json
import os
import sys

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

OUT = "docs/runs/mask-composite-1"
PAINTING = "docs/runs/engine-2d-3c/paint/inn-b-gpt.jpg"
BOX = (0.135, 0.47, 0.335, 0.73)
MODELS = ["nano3", "seedream55", "gpt26"]
LABEL = {"nano3": "Nano Banana 3 (mask)", "seedream55": "Seedream 5.5 (magenta guide)", "gpt26": "GPT Image 2.6 Sunburst (markup)"}


def results():
    path = f"{OUT}/results.json"
    return json.load(open(path)) if os.path.exists(path) else {}


def save_results(value):
    with open(f"{OUT}/results.json", "w") as f:
        json.dump(value, f, indent=1)
        f.write("\n")


def prep(raw, probe_mask):
    os.makedirs(f"{raw}/fixtures", exist_ok=True)
    src = Image.open(PAINTING).convert("RGBA")
    src.save(f"{raw}/fixtures/source.png", optimize=False)
    mask = Image.open(probe_mask).convert("L")
    assert mask.size == src.size, (mask.size, src.size)
    bw = mask.point(lambda v: 255 if v >= 128 else 0)
    Image.merge("RGBA", (bw, bw, bw, Image.new("L", bw.size, 255))).save(f"{raw}/fixtures/mask.png")
    w, h = src.size
    expect = (round(BOX[0] * w), round(BOX[1] * h), round(BOX[2] * w), round(BOX[3] * h))
    print(json.dumps({"source": src.size, "maskBox": bw.getbbox(), "boxFromFractions": expect, "maskPixels": sum(1 for v in bw.getdata() if v)}))


def outside_share(a, b, mask_l, threshold=8):
    """Share (%) of pixels outside the mask whose largest channel moved more than `threshold` (the probe's measure)."""
    diff = ImageChops.difference(a.convert("RGB"), b.convert("RGB"))
    big = Image.eval(diff, lambda v: 255 if v > threshold else 0)
    r, g, bl = big.split()
    moved = ImageChops.lighter(ImageChops.lighter(r, g), bl)
    outside = ImageOps.invert(mask_l)
    hit = ImageChops.multiply(moved, outside)
    n_out = sum(1 for v in outside.getdata() if v)
    n_hit = sum(1 for v in hit.getdata() if v)
    return round(100 * n_hit / max(1, n_out), 2)


def diff_view(a, b, mask_l):
    """|a − b| amplified ×4, the mask's outline in cyan."""
    d = ImageChops.difference(a.convert("RGB"), b.convert("RGB")).point(lambda v: min(255, v * 4))
    edge = mask_l.filter(ImageFilter.FIND_EDGES).point(lambda v: 255 if v else 0)
    d.paste((0, 220, 255), mask=edge)
    return d


def panel(img, title, width):
    img = img.convert("RGB")
    scale = width / img.width
    img = img.resize((width, round(img.height * scale)), Image.LANCZOS)
    canvas = Image.new("RGB", (width, img.height + 22), (24, 24, 24))
    canvas.paste(img, (0, 22))
    ImageDraw.Draw(canvas).text((6, 5), title, fill=(235, 235, 235))
    return canvas, scale


def edit(raw):
    data = results()
    src = Image.open(f"{raw}/fixtures/source.png").convert("RGBA")
    mask = Image.open(f"{raw}/fixtures/mask.png").convert("L")
    bbox = mask.getbbox()
    for model in MODELS:
        row = data.get("edit", {}).get(model)
        cand_path = f"{raw}/edit-{model}-candidate.png"
        if not row or not os.path.exists(cand_path):
            continue
        cand = Image.open(cand_path).convert("RGBA")
        if cand.size != src.size:  # measured at the source's size, as the composite sees it (whole factor, nearest)
            cand = cand.resize(src.size, Image.NEAREST)
        comp_path = f"{raw}/edit-{model}-composite.png"
        comp = Image.open(comp_path).convert("RGBA") if os.path.exists(comp_path) else None
        measure = {"outsideOver8Before": outside_share(src, cand, mask)}
        if comp:
            measure["outsideOver8After"] = outside_share(src, comp, mask)
            measure["outsideBytesDifferPIL"] = sum(1 for (p, m) in zip(ImageChops.difference(src, comp).getdata(), mask.getdata()) if not m and any(p))
        # the candidate's JPEG view (for the eye; the PNG's sha256 is in results.json)
        os.makedirs(f"{OUT}/edit", exist_ok=True)
        cand.convert("RGB").save(f"{OUT}/edit/{model}-candidate.jpg", quality=88)
        if comp:
            comp.convert("RGB").save(f"{OUT}/edit/{model}-composite.jpg", quality=88)
        # the sheet: source / candidate / composite / diff (candidate vs source), the seam cells circled on the composite
        width = 768
        cells = [panel(src, "source (3C's inn)", width), panel(cand, f"candidate: {LABEL[model]}", width)]
        comp_panel = panel(comp if comp else Image.new("RGB", src.size, (60, 0, 0)), "composite (outside = source, byte-exact)" if comp else "composite: none (failed)", width)
        cells.append(comp_panel)
        cells.append(panel(diff_view(src, cand, mask), "diff |candidate - source| x4, mask edge cyan", width))
        sheet = Image.new("RGB", (width * 2 + 6, (cells[0][0].height) * 2 + 6), (10, 10, 10))
        for i, (img, _) in enumerate(cells):
            sheet.paste(img, ((i % 2) * (width + 6), (i // 2) * (cells[0][0].height + 6)))
        boxes = (row.get("report") or {}).get("seam", {}).get("boxes", [])
        if comp:
            scale = comp_panel[1]
            ox, oy = 0, cells[0][0].height + 6 + 22
            d = ImageDraw.Draw(sheet)
            for b in boxes:
                x0, y0 = ox + b["x"] * scale, oy + b["y"] * scale
                x1, y1 = ox + (b["x"] + b["w"]) * scale, oy + (b["y"] + b["h"]) * scale
                d.ellipse((x0 - 6, y0 - 6, x1 + 6, y1 + 6), outline=(255, 40, 40), width=3)
        sheet.save(f"{OUT}/edit/{model}-sheet.jpg", quality=86)
        # the zoom on the mask's edge: source / candidate / composite at 2×, the box ± 48 px; seam cells circled
        pad = 48
        x0, y0, x1, y1 = max(0, bbox[0] - pad), max(0, bbox[1] - pad), min(src.width, bbox[2] + pad), min(src.height, bbox[3] + pad)
        crops = [src.crop((x0, y0, x1, y1)), cand.crop((x0, y0, x1, y1))] + ([comp.crop((x0, y0, x1, y1))] if comp else [])
        zw, zh = (x1 - x0) * 2, (y1 - y0) * 2
        zoom = Image.new("RGB", (len(crops) * (zw + 6), zh + 22), (10, 10, 10))
        d = ImageDraw.Draw(zoom)
        for i, (crop, title) in enumerate(zip(crops, ["source", "candidate", "composite"])):
            zoom.paste(crop.convert("RGB").resize((zw, zh), Image.NEAREST), (i * (zw + 6), 22))
            d.text((i * (zw + 6) + 6, 5), f"{title} (2x, the mask +/- {pad} px)", fill=(235, 235, 235))
        if comp:
            ox = 2 * (zw + 6)
            for b in boxes:
                bx0, by0 = ox + (b["x"] - x0) * 2, 22 + (b["y"] - y0) * 2
                d.ellipse((bx0 - 8, by0 - 8, bx0 + b["w"] * 2 + 8, by0 + b["h"] * 2 + 8), outline=(255, 40, 40), width=3)
        # the mask's outline on the composite's crop, thin, so the eye knows where the edge is
        edge = mask.crop((x0, y0, x1, y1)).filter(ImageFilter.FIND_EDGES).point(lambda v: 255 if v else 0).resize((zw, zh), Image.NEAREST)
        outline = Image.new("RGB", (zw, zh), (0, 220, 255))
        if comp:
            region = zoom.crop((2 * (zw + 6), 22, 2 * (zw + 6) + zw, 22 + zh))
            region_lined = region.copy()
            region_lined.paste(outline, mask=edge)
            zoom.paste(Image.blend(region, region_lined, 0.35), (2 * (zw + 6), 22))
        zoom.save(f"{OUT}/edit/{model}-edge-zoom.jpg", quality=90)
        row["pilMeasure"] = measure
        print(json.dumps({"model": model, **measure, "seamBoxes": len(boxes)}))
    save_results(data)


def seams(raw):
    """The two worst seam cells of each model at 4x, the cell +/- 32 px: source above, composite below, the mask edge marked."""
    data = results()
    src = Image.open(f"{raw}/fixtures/source.png").convert("RGB")
    mask = Image.open(f"{raw}/fixtures/mask.png").convert("L")
    edge = mask.filter(ImageFilter.FIND_EDGES).point(lambda v: 255 if v else 0)
    tiles = []
    for model in MODELS:
        row = data.get("edit", {}).get(model)
        comp_path = f"{raw}/edit-{model}-composite.png"
        if not row or not os.path.exists(comp_path):
            continue
        comp = Image.open(comp_path).convert("RGB")
        for b in (row.get("report") or {}).get("seam", {}).get("boxes", [])[:2]:
            pad = 32
            box = (max(0, b["x"] - pad), max(0, b["y"] - pad), min(src.width, b["x"] + b["w"] + pad), min(src.height, b["y"] + b["h"] + pad))
            size = ((box[2] - box[0]) * 4, (box[3] - box[1]) * 4)
            e = edge.crop(box).resize(size, Image.NEAREST)
            pair = []
            for img in (src, comp):
                crop = img.crop(box).resize(size, Image.NEAREST)
                marked = crop.copy()
                marked.paste((0, 220, 255), mask=e)
                pair.append(Image.blend(crop, marked, 0.25))
            tile = Image.new("RGB", (size[0], size[1] * 2 + 44), (16, 16, 16))
            d = ImageDraw.Draw(tile)
            d.text((4, 4), f"{model}: source (cell {b['x']},{b['y']}, {b['pairs']} seam pairs)", fill=(235, 235, 235))
            tile.paste(pair[0], (0, 22))
            d.text((4, size[1] + 26), f"{model}: composite", fill=(235, 235, 235))
            tile.paste(pair[1], (0, size[1] + 44))
            tiles.append(tile)
    if not tiles:
        return
    width = sum(t.width for t in tiles) + 6 * (len(tiles) - 1)
    sheet = Image.new("RGB", (width, max(t.height for t in tiles)), (10, 10, 10))
    x = 0
    for t in tiles:
        sheet.paste(t, (x, 0))
        x += t.width + 6
    sheet.save(f"{OUT}/edit/seam-crops.jpg", quality=90)
    print(json.dumps({"seamCrops": len(tiles), "size": sheet.size}))


def checker(size, cell=16):
    img = Image.new("RGB", size, (200, 200, 200))
    d = ImageDraw.Draw(img)
    for y in range(0, size[1], cell):
        for x in range(0, size[0], cell):
            if (x // cell + y // cell) % 2:
                d.rectangle((x, y, x + cell - 1, y + cell - 1), fill=(150, 150, 150))
    return img


def on_grounds(rgba, side):
    img = rgba.resize((side, side), Image.LANCZOS) if rgba.size != (side, side) else rgba
    grounds = [checker((side, side)), Image.new("RGB", (side, side), (30, 32, 36)), Image.new("RGB", (side, side), (236, 230, 214))]
    out = Image.new("RGB", (side * 3 + 12, side), (10, 10, 10))
    for i, g in enumerate(grounds):
        g = g.copy()
        g.paste(img, (0, 0), img)
        out.paste(g, (i * (side + 6), 0))
    return out


def soft_token(rgba, px):
    """The old path at a token's size: the model's PNG as it came, smoothed down (as a browser draws it)."""
    return rgba.resize((px, px), Image.LANCZOS)


def partial(img):
    return sum(1 for a in img.getchannel("A").getdata() if 0 < a < 255)


def cuts(raw):
    data = results()
    rows = []
    for section, prefix in (("cutNano", "nano3"), ("cutSeedream", "seedream55"), ("probeCuts", None)):
        for name, row in (data.get(section) or {}).items():
            label = f"{prefix}-{name}" if prefix else name
            rawfile = f"{raw}/cut-{label}.png" if prefix else f"{raw}/probe/{row['file']}"
            if not os.path.exists(rawfile):
                continue
            model_png = Image.open(rawfile).convert("RGBA")
            keyed_file = f"{raw}/cut-{label}-keyed.png"
            cut = Image.open(keyed_file).convert("RGBA") if section == "cutSeedream" and os.path.exists(keyed_file) else model_png
            t40 = f"{OUT}/tokens/{label}-40.png"
            t64 = f"{OUT}/tokens/{label}-64.png"
            if not os.path.exists(t40):
                continue
            new40, new64 = Image.open(t40).convert("RGBA"), Image.open(t64).convert("RGBA")
            near40 = Image.open(f"{OUT}/tokens/{label}-40-nearest.png").convert("RGBA")
            old40 = soft_token(cut, 40)
            row["oldPath40Partial"] = partial(old40)
            row["newPath40Partial"] = partial(new40)
            rows.append((label, section, model_png, cut, old40, near40, new40, new64))
    # one sheet per group: the model's PNG on three grounds (256 px), the 64-px token ×4, the 40-px token old vs new ×6
    for group, sections in (("nano3-live", {"cutNano"}), ("seedream55-keyed", {"cutSeedream"}), ("probe-nano3", {"probeCuts"})):
        chosen = [r for r in rows if r[1] in sections and (group != "probe-nano3" or "nano3" in r[0])]
        if not chosen:
            continue
        line_h = 256 + 26
        sheet = Image.new("RGB", (256 * 3 + 12 + 6 + 256 + 6 + 246 * 3 + (256 + 6 if group == "seedream55-keyed" else 0), line_h * len(chosen)), (16, 16, 16))
        d = ImageDraw.Draw(sheet)
        for i, (label, section, model_png, cut, old40, near40, new40, new64) in enumerate(chosen):
            y = i * line_h
            x = 0
            if group == "seedream55-keyed":
                sheet.paste(model_png.convert("RGB").resize((256, 256), Image.LANCZOS), (0, y + 24))
                d.text((4, y + 6), f"{label}: as it came (magenta)", fill=(235, 235, 235))
                x = 262
            sheet.paste(on_grounds(cut, 256), (x, y + 24))
            d.text((x + 4, y + 6), f"{label}: {'cut by the measured key' if section == 'cutSeedream' else 'the model PNG'} on three grounds", fill=(235, 235, 235))
            x += 256 * 3 + 12 + 6
            check = checker((256, 256), 32)
            check.paste(new64.resize((256, 256), Image.NEAREST), (0, 0), new64.resize((256, 256), Image.NEAREST))
            sheet.paste(check, (x, y + 24))
            d.text((x + 4, y + 6), "64-px token (stored) x4", fill=(235, 235, 235))
            x += 256 + 6
            for j, (tok, title) in enumerate(((old40, f"40 px old (smoothed): {partial(old40)} soft px"), (near40, f"40 px centre pixel: {partial(near40)} soft"),
                                              (new40, f"40 px new (block mean): {partial(new40)} soft"))):
                g = checker((240, 240), 24)
                big = tok.resize((240, 240), Image.NEAREST)
                g.paste(big, (0, 0), big)
                sheet.paste(g, (x + j * 246, y + 24))
                d.text((x + j * 246 + 4, y + 6), title, fill=(235, 235, 235))
        os.makedirs(f"{OUT}/cuts", exist_ok=True)
        sheet.save(f"{OUT}/cuts/{group}-sheet.jpg", quality=88)
        print(json.dumps({"sheet": group, "rows": [r[0] for r in chosen]}))
    save_results(data)


if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "prep":
        prep(sys.argv[2], sys.argv[3])
    elif cmd == "edit":
        edit(sys.argv[2])
    elif cmd == "seams":
        seams(sys.argv[2])
    elif cmd == "cuts":
        cuts(sys.argv[2])
    else:
        raise SystemExit("commands: prep <raw> <probe-mask> | edit <raw> | cuts <raw>")
