"""ENGINE_2D_3A Part 1: the ruler's crops — square crops of a picture, each centred on a point (as the ruler module
computes them), scaled to 256 px, written as JPEG data URIs (one JSON list on stdout); and the whole picture, scaled to
at most 1280 px wide, first. Local files only; nothing is sent.

    python3 -I scripts/engine/sketch-crops.py <picture> '<json [{"left":..,"top":..,"side":..}, ...]>' [sheet.jpg]

With a third argument, also writes a contact sheet of the crops (for reading the ruler's answers by eye).
"""
import base64
import io
import json
import sys
from PIL import Image, ImageDraw


def uri(image, quality=90):
    out = io.BytesIO()
    image.save(out, "JPEG", quality=quality)
    return "data:image/jpeg;base64," + base64.b64encode(out.getvalue()).decode()


def main(argv):
    picture = Image.open(argv[0]).convert("RGB")
    crops = json.loads(argv[1])
    whole = picture if picture.width <= 1280 else picture.resize((1280, round(picture.height * 1280 / picture.width)), Image.LANCZOS)
    tiles = [picture.crop((c["left"], c["top"], c["left"] + c["side"], c["top"] + c["side"])).resize((256, 256), Image.LANCZOS) for c in crops]
    print(json.dumps({"width": picture.width, "height": picture.height, "whole": uri(whole, 88), "crops": [uri(t) for t in tiles]}))
    if len(argv) > 2:
        sheet = Image.new("RGB", (len(tiles) * 262 + 6, 268), (13, 12, 11))
        draw = ImageDraw.Draw(sheet)
        for i, t in enumerate(tiles):
            sheet.paste(t, (6 + i * 262, 6))
            draw.text((10 + i * 262, 8), str(i + 2), fill=(255, 230, 120))
        sheet.save(argv[2], quality=85)


if __name__ == "__main__":
    main(sys.argv[1:])
