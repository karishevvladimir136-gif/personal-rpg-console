"""ENGINE_2D_3C: the rows — per place, the candidate paintings side by side, each marked with its ruler's verdict:
search mode (Way A and the old painting: a green ring where each thing was found, a red cross at the sheet's point of a
thing not found) or coordinate mode (Way B and C: at each sketch point a green ring — there, orange — something else,
red — nothing). Under each: found / lost, and for the coordinate ruler max / median displacement. Local files only.

    python3 -I scripts/engine/engine-2d-3c-rows.py <out.jpg> <tile-width> <file>=<caption>@<search|coord|coord3a>:<tag>[:<place>] ...
"""
import json
import sys
from PIL import Image, ImageDraw, ImageFont

SEARCH = json.load(open("docs/runs/engine-2d-3c/ruler/search.json"))
COORD = json.load(open("docs/runs/engine-2d-3c/ruler/results.json"))
COORD3A = json.load(open("docs/runs/engine-2d-3a/ruler/results.json"))
POSITIONS = json.load(open("docs/runs/engine-2d-3a/sketch/positions.json"))
GREEN, ORANGE, RED = (90, 220, 110), (255, 160, 40), (240, 60, 60)


def ring(draw, x, y, r, colour):
    draw.ellipse((x - r, y - r, x + r, y + r), outline=colour, width=3)


def cross(draw, x, y, r, colour):
    draw.line((x - r, y - r, x + r, y + r), fill=colour, width=3)
    draw.line((x - r, y + r, x + r, y - r), fill=colour, width=3)


def tile(item, width):
    spec, _, mark = item.partition("@")
    path, _, caption = spec.partition("=")
    image = Image.open(path).convert("RGB")
    image = image.resize((width, round(image.height * width / image.width)), Image.LANCZOS)
    draw = ImageDraw.Draw(image)
    r = max(6, width // 60)
    lines = [caption]
    if mark:
        mode, _, rest = mark.partition(":")
        tag, _, place = rest.partition(":")
        if mode == "search":
            row = SEARCH[tag]
            points = POSITIONS[place or row["id"]]["positions"]
            for it in row["items"]:
                if it["found"]:
                    ring(draw, it["x"] * image.width, it["y"] * image.height, r, GREEN)
                elif it["key"] in points:
                    p = points[it["key"]]
                    cross(draw, p["x"] * image.width, p["y"] * image.height, r, RED)
            lines.append(f"found {row['found']}/{row['n']} · lost {len(row['lost'])}" + (f": {', '.join(row['lost'])}" if row["lost"] else ""))
        else:
            row = (COORD if mode == "coord" else COORD3A)[tag]
            colour = {"yes": GREEN, "other": ORANGE, "no": RED}
            for p in row["rows"]:
                ring(draw, p["point"]["x"] * image.width, p["point"]["y"] * image.height, r, colour[p["answer"]])
            lines.append(f"found {row['found']}/{row['n']} · lost {row['lost']} + {row['other']} other · max {row['max']} / median {row['median']} %")
    return image, lines


def main(argv):
    out, width, items = argv[0], int(argv[1]), argv[2:]
    font = ImageFont.load_default(size=15)
    tiles = [tile(item, width) for item in items]
    gap, cap = 6, 44
    height = max(image.height for image, _ in tiles)
    sheet = Image.new("RGB", (len(tiles) * (width + gap) + gap, height + cap + 2 * gap), (13, 12, 11))
    draw = ImageDraw.Draw(sheet)
    for i, (image, lines) in enumerate(tiles):
        x = gap + i * (width + gap)
        sheet.paste(image, (x, gap))
        for j, line in enumerate(lines):
            draw.text((x + 2, gap + height + 3 + j * 19), line, fill=(232, 220, 196) if j == 0 else (200, 190, 170), font=font)
    sheet.save(out, quality=85)


if __name__ == "__main__":
    main(sys.argv[1:])
