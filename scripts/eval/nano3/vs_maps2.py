"""Part B against MAPS_2 Part 1: where a named layer of Nano 3 puts a thing, and where MAPS_2's vision pass (one Haiku call a
painting) put the same thing on the same 3C Sunburst painting. Reads b/maps-2-rows.json (copied from origin/claude/maps-2)
and b/b-<place>-named-pins.json; writes b/b-vs-maps2.json. Distances in % of the picture's width, y scaled by H/W.

  python3 -I scripts/eval/nano3/vs_maps2.py
"""
import json
import math

OUT = "docs/runs/nano3-probe-1/b"
maps2 = json.load(open(f"{OUT}/maps-2-rows.json"))
result = {"maps2": maps2["source"], "rows": []}
for row in maps2["rows"]:
    place = row["id"].split("-")[0]
    ours = json.load(open(f"{OUT}/b-{place}-named-pins.json"))
    things = {t["key"]: t for t in row["things"]}
    aspect = row["height"] / row["width"]

    def dist(p, q):
        return round(100 * math.hypot(p[0] - q[0], (p[1] - q[1]) * aspect), 1)

    for r in ours["rows"]:
        t = things.get(r["key"])
        if t is None or r.get("blob") is None:
            continue
        found = [t["after"]["x"], t["after"]["y"]]
        result["rows"].append({
            "painting": row["id"], "key": r["key"], "label": r["label"],
            "layerBlob": r["blob"], "maps2After": found, "maps2Outcome": t["outcome"], "maps2Confidence": t.get("confidence"),
            "apart": dist(r["blob"], found), "layerToPin": dist(r["blob"], r["pin"]), "maps2ToPin": dist(found, r["pin"]),
        })
rows = result["rows"]
result["within5"] = sum(1 for r in rows if r["apart"] <= 5)
result["count"] = len(rows)
json.dump(result, open(f"{OUT}/b-vs-maps2.json", "w"), indent=1, ensure_ascii=False)
for r in rows:
    print(f"{r['painting']:11} {r['key']:11} apart {r['apart']:5} | MAPS_2 {r['maps2Outcome']} {r['maps2Confidence']}")
print(f"within 5 %: {result['within5']}/{result['count']}")
