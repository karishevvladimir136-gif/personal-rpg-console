"""IMAGE_MODELS_PROBE_1: the measure, from the by-eye readings of the blind crop sheets (measure/eye/<place>.json).

No key, no call: run through clean.sh.  python3 -I measure.py
Opens codes.json only here, after every sheet was read. Displacement exactly as 3C's rulerRows: the crop is a square of
round(0.15 · W) pixels centred on the sketch's point; the reader's (cx, cy) in it → the picture; hypot(Δx / W, Δy / H) · 100,
rounded to 0.1; «no» and «other» count 100. Median as 3C's rulerSummary: the sorted values' element at ⌊n/2⌋.
"""
import json
import math
import os

from PIL import Image

OUT = "docs/runs/image-models-probe-1"
P = json.load(open(f"{OUT}/prompts.json"))["places"]
R = json.load(open(f"{OUT}/results.json"))
codes = json.load(open(f"{OUT}/measure/codes.json"))
eye = {}
for place in P:
    path = f"{OUT}/measure/eye/{place}.json"
    if os.path.exists(path):
        eye.update(json.load(open(path))["sheets"])

LABEL = {"gpt25s": "GPT 2.5 Sunburst", "gpt26s": "GPT 2.6 Sunburst", "gpt26f": "GPT 2.6 Flare", "nano3": "Nano Banana 3",
         "seedream55": "Seedream 5.5", "flux3": "FLUX 3"}
WAYS = {"markup-sunburst": "GPT 2.6 Sunburst · markup", "markup-flare": "GPT 2.6 Flare · markup", "flux-boxes": "FLUX 3 · boxes",
        "nano-marks": "Nano Banana 3 · marked sketch"}


def picture_of(tag):
    if tag.startswith("3c-"):
        _, who, place = tag.split("-", 2)
        return P[place]["threeC"]["sunburst" if who == "sunburst" else "nanoPro"], place
    row = R[tag]
    place = next(pid for pid in P if tag.endswith(f"-{pid}") or tag.endswith(f"-{pid}-s1") or tag.endswith(f"-{pid}-s2"))
    return row["files"][0]["file"], place


def rows_for(code, tag):
    picture, place = picture_of(tag)
    W, H = Image.open(picture).size
    side = round(0.15 * W)
    things = P[place]["things"]
    out = []
    for item in eye[code]:
        t = things[item["n"] - 1]
        if item["answer"] != "yes":
            d = 100.0
        else:
            cx = 0.5 if item.get("cx") is None else min(1, max(0, item["cx"]))
            cy = 0.5 if item.get("cy") is None else min(1, max(0, item["cy"]))
            left, top = round(t["x"] * W - side / 2), round(t["y"] * H - side / 2)
            x, y = (left + cx * side) / W, (top + cy * side) / H
            d = round(math.hypot(x - t["x"], y - t["y"]) * 100, 1)
        out.append({"key": t["key"], "label": t["label"], "answer": item["answer"], "cx": item.get("cx"), "cy": item.get("cy"),
                    "saw": item.get("saw", ""), "displacement": d})
    return {"code": code, "tag": tag, "picture": picture, "place": place, "size": [W, H], "rows": out}


def summary(rows):
    values = sorted(r["displacement"] for r in rows)
    found = [r for r in rows if r["answer"] == "yes"]
    return {"n": len(rows), "found": len(found), "lost": sum(r["answer"] == "no" for r in rows),
            "other": sum(r["answer"] == "other" for r in rows),
            "median": values[len(values) // 2] if values else None, "max": values[-1] if values else None,
            # the worst among the things found: how far a found thing strays
            "worstFound": max((r["displacement"] for r in found), default=None),
            "medianFound": sorted(r["displacement"] for r in found)[len(found) // 2] if found else None}


sheets = {code: rows_for(code, tag) for code, tag in codes.items() if code in eye}
missing = sorted(set(codes) - set(eye))

groups = {}
for code, s in sheets.items():
    tag = s["tag"]
    if tag.startswith("3c-"):
        key = "3C · GPT 2.5 Sunburst (3C's Way B)" if "-sunburst-" in tag else "3C/3A · Nano Banana Pro"
        part = "3C"
    elif tag.startswith("a-"):
        key, part = LABEL[tag.split("-")[1]], "A"
    else:
        key, part = WAYS["-".join(tag.split("-")[1:3])], "B"
    groups.setdefault((part, key), []).append(s)

result = {"how": __doc__.strip(), "missingSheets": missing, "groups": {}, "perPlace": {}, "sheets": sheets}
for (part, key), ss in sorted(groups.items()):
    rows = [r for s in ss for r in s["rows"]]
    scenes = [r for s in ss if s["place"] != "town-reach" for r in s["rows"]]
    lost_things = sorted({f"{s['place']}:{r['key'] if not r['key'].startswith('6e6e') else r['label']}" for s in ss for r in s["rows"] if r["answer"] != "yes"})
    result["groups"][f"{part} · {key}"] = {"part": part, "who": key, "pictures": len(ss), **summary(rows), "fiveScenes": summary(scenes),
                                          "notFound": lost_things}
    for s in ss:
        result["perPlace"].setdefault(f"{part} · {key}", {}).setdefault(s["place"], []).append({"tag": s["tag"], **summary(s["rows"])})

# calibration: the reading of 3C's own paintings against 3C's ruler (the five scenes; Sonnet 5.5 at the time)
try:
    import subprocess
    ruler = json.loads(subprocess.run(["git", "show", "origin/claude/engine-2d-3c:docs/runs/engine-2d-3c/ruler/results.json"],
                                      capture_output=True, text=True, check=True).stdout)
    cal = {}
    for code, s in sheets.items():
        if not s["tag"].startswith("3c-") or s["place"] == "town-reach":
            continue
        rid = f"{s['place']}-b-{'gpt' if '-sunburst-' in s['tag'] else 'nano'}"
        if rid not in ruler:
            continue
        theirs = {r["key"]: r for r in ruler[rid]["rows"]}
        pairs = [{"key": r["key"], "eye": r["answer"], "ruler": theirs[r["key"]]["answer"], "eyeD": r["displacement"],
                  "rulerD": theirs[r["key"]]["displacement"]} for r in s["rows"]]
        cal[rid] = {"eye": summary(s["rows"]), "ruler": {k: ruler[rid][k] for k in ("found", "lost", "other", "median", "max")},
                    "agree": sum(p["eye"] == p["ruler"] for p in pairs), "n": len(pairs), "pairs": pairs}
    result["calibration"] = cal
except Exception as error:  # the branch may be missing in a fresh clone
    result["calibration"] = {"error": str(error)}

json.dump(result, open(f"{OUT}/measure/measure.json", "w"), indent=1)
print("missing sheets:", missing)
print(f"{'group':52} pics found/of lost other median max | five scenes found/of median | worst found")
for name, g in result["groups"].items():
    f5 = g["fiveScenes"]
    print(f"{name:52} {g['pictures']:3} {g['found']:3}/{g['n']:<3} {g['lost']:3} {g['other']:3} {g['median']:6} {g['max']:6} | {f5['found']:3}/{f5['n']:<3} {f5['median']:6} | {g['worstFound']}")
print()
for rid, c in result.get("calibration", {}).items():
    if isinstance(c, dict) and "eye" in c:
        print(f"calibration {rid:14} eye {c['eye']['found']}/{c['eye']['n']} med {c['eye']['median']:5} | 3C ruler {c['ruler']['found']}/7 med {c['ruler']['median']} | same answer {c['agree']}/{c['n']}")
