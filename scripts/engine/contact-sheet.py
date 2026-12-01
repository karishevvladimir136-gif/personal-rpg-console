"""ENGINE_2D_2: a contact sheet of screenshots for side-by-side reading (JPEG).

    python3 -I scripts/engine/contact-sheet.py <out.jpg> <tile-width> <columns> <file>[=caption] ...

Each tile is scaled to the tile width; its caption (the file name without extension when none is given) is written
under it. Local files only; nothing is sent.
"""
import sys
from PIL import Image, ImageDraw, ImageFont


def main(argv):
    out, tile, cols, files = argv[0], int(argv[1]), int(argv[2]), argv[3:]
    rows = []
    for item in files:
        path, _, caption = item.partition("=")
        image = Image.open(path).convert("RGB")
        scale = tile / image.width
        rows.append((image.resize((tile, max(1, round(image.height * scale))), Image.LANCZOS), caption or path.rsplit("/", 1)[-1].rsplit(".", 1)[0]))
    font = ImageFont.load_default(size=14)
    cap = 22
    heights = [max(image.height for image, _ in rows[i:i + cols]) for i in range(0, len(rows), cols)]
    gap = 6
    sheet = Image.new("RGB", (cols * (tile + gap) + gap, sum(h + cap + gap for h in heights) + gap), (13, 12, 11))
    draw = ImageDraw.Draw(sheet)
    y = gap
    for r, height in enumerate(heights):
        for c, (image, caption) in enumerate(rows[r * cols:(r + 1) * cols]):
            x = gap + c * (tile + gap)
            sheet.paste(image, (x, y))
            draw.text((x + 2, y + image.height + 3), caption, fill=(232, 220, 196), font=font)
        y += height + cap + gap
    sheet.save(out, quality=85)


if __name__ == "__main__":
    main(sys.argv[1:])
