"""ENGINE_2D_3A: the rows — per place or map, pictures side by side, each painting marked with the ruler's verdict at
every point the sketch put a thing (a green ring: the thing is there; orange: something else is there; red: nothing),
the cell's numbers under it. Local files only; nothing is sent.

    python3 -I scripts/engine/engine-2d-3a-rows.py <out.jpg> <tile-width> <file>[=caption][@ruler-tag] ...

`@ruler-tag` names the ruler result (docs/runs/engine-2d-3a/ruler/results.json) whose points and answers are drawn.
"""
import json
import sys
from PIL import Image, ImageDraw, ImageFont

RULER = json.load(open("docs/runs/engine-2d-3a/ruler/results.json"))
COLOUR = {"yes": (90, 220, 110), "other": (255, 160, 40), "no": (240, 60, 60)}


def tile(item, width, font):
    spec, _, tag = item.partition("@")
    path, _, caption = spec.partition("=")
    image = Image.open(path).convert("RGB")
    image = image.resize((width, round(image.height * width / image.width)), Image.LANCZOS)
    note = ""
    if tag:
        row = RULER[tag]
        draw = ImageDraw.Draw(image)
        for point in row["rows"]:
            x, y = point["point"]["x"] * image.width, point["point"]["y"] * image.height
            r = max(6, width // 60)
            draw.ellipse((x - r, y - r, x + r, y + r), outline=COLOUR[point["answer"]], width=3)
        note = f"  ruler {row['max']} / {row['median']} / {row['lost']} lost + {row['other']} other, of {row['n']}"
    return image, (caption or path.rsplit("/", 1)[-1]) + note


def main(argv):
    out, width, items = argv[0], int(argv[1]), argv[2:]
    font = ImageFont.load_default(size=14)
    tiles = [tile(item, width, font) for item in items]
    gap, cap = 6, 22
    height = max(image.height for image, _ in tiles)
    sheet = Image.new("RGB", (len(tiles) * (width + gap) + gap, height + cap + 2 * gap), (13, 12, 11))
    draw = ImageDraw.Draw(sheet)
    for i, (image, caption) in enumerate(tiles):
        x = gap + i * (width + gap)
        sheet.paste(image, (x, gap))
        draw.text((x + 2, gap + height + 3), caption, fill=(232, 220, 196), font=font)
    sheet.save(out, quality=85)


if __name__ == "__main__":
    main(sys.argv[1:])
