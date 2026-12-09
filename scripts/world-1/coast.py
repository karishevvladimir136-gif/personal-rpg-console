# WORLD_1 Part 4: does the painting keep the sketch's coastline? Both pictures are read at 320 x 180 and each pixel is
# called water (a blue hue) or land; the share of pixels the two agree on, and the land's overlap (intersection over
# union), are printed as JSON. No network; needs Pillow.
#   python3 -I scripts/world-1/coast.py <sketch.png> <painting.jpg> [...]
import colorsys, json, sys
from PIL import Image

def water(path):
    image = Image.open(path).convert("RGB").resize((320, 180), Image.BOX)
    out = []
    for r, g, b in image.getdata():
        h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
        out.append(0.52 <= h <= 0.72 and s >= 0.22)
    return out

sketch = water(sys.argv[1])
rows = []
for path in sys.argv[2:]:
    painted = water(path)
    same = sum(a == b for a, b in zip(sketch, painted))
    land_both = sum((not a) and (not b) for a, b in zip(sketch, painted))
    land_any = sum((not a) or (not b) for a, b in zip(sketch, painted))
    rows.append({"painting": path, "agree": round(same / len(sketch) * 100, 1), "landIoU": round(land_both / land_any * 100, 1),
                 "sketchLand": round(sketch.count(False) / len(sketch) * 100, 1), "paintedLand": round(painted.count(False) / len(painted) * 100, 1)})
print(json.dumps(rows, indent=1))
