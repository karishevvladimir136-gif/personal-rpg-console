"""MERGE_PLAY_2 amendments 3–4: «Style drift» — for each saved painting, the mean HSV saturation and value against the
campaign's style reference (|Δsat|, |Δval|; target ≤ 0.10 each, recorded, not scored), and the strip: the region map and
the town (Nano) beside two scenes (Sunburst), one row at desktop width. Pure local files; no network.
  python3 -I scripts/engine/merge-play-2-drift.py <walkDir>"""
import json, sys, colorsys
from pathlib import Path
from PIL import Image

walk = Path(sys.argv[1]); d = walk / "drift"
rows = json.loads((d / "pictures.json").read_text())
def stats(path):
    im = Image.open(path).convert("RGB"); im.thumbnail((256, 256))
    # the same thumbnail as raw RGBA for the «as shown» numbers (merge-play-2-drift-graded.mjs: the renderer's own grade)
    Path(str(path) + ".rgba").write_bytes(im.convert("RGBA").tobytes()); Path(str(path) + ".size").write_text(f"{im.width} {im.height}")
    px = list(im.get_flattened_data()) if hasattr(im, "get_flattened_data") else list(im.getdata()); s = v = 0.0
    for r, g, b in px:
        _, ss, vv = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255); s += ss; v += vv
    return s / len(px), v / len(px)
ref = next((row for row in rows if row["role"] == "reference"), None)
rs, rv = stats(d / ref["file"]) if ref else (None, None)
table = []
for row in rows:
    s, v = stats(d / row["file"])
    row.update(sat=round(s, 3), val=round(v, 3))
    if ref and row is not ref: row.update(dsat=round(abs(s - rs), 3), dval=round(abs(v - rv), 3))
    table.append(row)
(d / "measure.json").write_text(json.dumps(table, indent=1))
lines = ["| picture | painter | place | sat | val | abs dsat | abs dval |", "|---|---|---|---|---|---|---|"]
for row in table:
    lines.append(f"| {row['role']}{' (detail)' if row.get('detail') else ''} | {row.get('model') or '—'} | {row.get('place') or '—'} | {row['sat']} | {row['val']} | {row.get('dsat', '—')} | {row.get('dval', '—')} |")
(d / "measure.md").write_text("\n".join(lines) + "\n")
print("\n".join(lines))
# the strip: the region, a town, two scenes — each 480 px wide, one row
pick = [r for r in table if r["role"] == "region" and (r.get("map") or {}).get("scale") == "region"][:1]
pick += [r for r in table if r["role"] == "region" and (r.get("map") or {}).get("scale") == "town"][-1:]
if not pick:
    # the public board does not name a map's scale: a town map has two pictures (the base and the detail pass) on one
    # subject, the region map one
    maps = [r for r in table if r["role"] == "region"]
    by = {}
    for r in maps: by.setdefault(r.get("place"), []).append(r)
    pick = [rows[0] for rows in by.values() if len(rows) == 1][:1] + [rows[-1] for rows in by.values() if len(rows) > 1][:1]
pick += [r for r in table if r["role"] == "scene"][:2]
if pick:
    tiles = [Image.open(d / r["file"]).convert("RGB") for r in pick]
    tiles = [t.resize((480, round(480 * t.height / t.width))) for t in tiles]
    h = max(t.height for t in tiles); strip = Image.new("RGB", (480 * len(tiles) + 8 * (len(tiles) - 1), h), (13, 12, 11))
    for i, t in enumerate(tiles): strip.paste(t, (i * 488, 0))
    strip.save(walk / "style-strip.jpg", quality=86)
    print("strip:", [f"{r['role']} {r.get('place')}" for r in pick])
