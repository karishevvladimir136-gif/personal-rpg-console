"""ENGINE_2D_3A Part 1: the ruler's crops — square crops of a picture, each centred on a point (as the ruler module
computes them), scaled to 256 px, written as JPEG data URIs (one JSON list on stdout); and the whole picture, scaled to
at most 1280 px wide, first. Local files only; nothing is sent.

    python3 -I scripts/engine/sketch-crops.py <picture> '<json [{"left":..,"top":..,"side":..}, ...]>' [sheet.jpg]
    python3 -I scripts/engine/sketch-crops.py edges <sketch-320.png> <edges-1280.png>   (the canny painter's high-contrast sketch)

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


def edges(small_path, out_path):
    """ENGINE_2D_3A Part 2: the sketch in high contrast for the canny painter — white where two flat colours meet (any
    channel differing by more than 12 levels from the right or lower neighbour), black elsewhere, at the art resolution,
    then scaled up pixel for pixel to 1280 × 720 (the lines 4 px wide)."""
    im = Image.open(small_path).convert("RGB")
    w, h = im.size
    px = im.load()
    out = Image.new("L", (w, h), 0)
    o = out.load()
    for y in range(h):
        for x in range(w):
            a = px[x, y]
            for nx, ny in ((x + 1, y), (x, y + 1)):
                if nx < w and ny < h and max(abs(a[i] - px[nx, ny][i]) for i in range(3)) > 12:
                    o[x, y] = 255
    out.resize((w * 4, h * 4), Image.NEAREST).resize((1280, 720), Image.NEAREST).convert("RGB").save(out_path)


if __name__ == "__main__":
    if sys.argv[1] == "edges":
        edges(sys.argv[2], sys.argv[3])
    else:
        main(sys.argv[1:])
