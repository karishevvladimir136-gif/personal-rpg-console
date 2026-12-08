"""IMAGE_MODELS_PROBE_1: contact sheets, measure crops, marks, alpha and diff checks. No key, no network (run via clean.sh).

  python3 -I sheets.py grid <out.jpg> <cols> <tile_w> <label=file> ...   a labelled grid of pictures
"""
import json
import sys
from PIL import Image, ImageDraw, ImageFont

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


if __name__ == "__main__":
    command = sys.argv[1]
    if command == "grid":
        out, cols, tile_w = sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
        items = [tuple(arg.split("=", 1)) for arg in sys.argv[5:]]
        print(grid(out, cols, tile_w, items))
    else:
        raise SystemExit("unknown command " + command)
