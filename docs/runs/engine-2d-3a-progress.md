# ENGINE_2D_3A — progress log

Branch `claude/engine-2d-3a` from `origin/claude/engine-2d-2` (ce66cce7, which carries `docs/runs/engine-2d-2-report.md`).
2026-12-01. Ledger: `docs/runs/engine-2d-3a-ledger.json` (ceiling $15, guard $13; `scripts/engine/engine-2d-3a-ledger.mjs`).

## Session start

- `FAL_KEY` is not set by that name; the cloud environment holds the fal key as `APP_FAL_KEY` (docs/CLOUD.md). The
  session's own fal scripts get it as `FAL_KEY` in their one process; every app, build, test and browser process runs
  with all `APP_*` and `*_KEY` variables removed; `.env.local` is never written.
- fal balance before any call (fal's `billing/user_balance` for this key): **$47.94773166**.
- **The third painter.** `fal-ai/flux-pro/v1/canny` (FLUX.1 [pro] Canny, ENGINE_2D_2 amendment 1) is registered at fal
  but has no model page (fal.ai/models/fal-ai/flux-pro/v1/canny: 404), no metadata and no listed price (pricing API:
  «Endpoint(s) not found»): no licence line can be quoted, so by the stage's rule it is not called. The live
  edge-controlled painters on fal: `fal-ai/flux-general` (FLUX.1 [dev] + ControlNet — needs a path to third-party weights
  on Hugging Face) and **`fal-ai/z-image/turbo/controlnet`** (Z-Image Turbo, fal's own canny preprocessing of the given
  picture, «License: Commercial use permitted», $0.0065 per megapixel) — the latter stands in as «Canny» below.

## Part 1 — the ruler before the painter

- `src/lib/live2d-gl/sketch-ruler.ts`: per thing, at the point the sketch put it — «is there a <outline word> <name>?
  yes / no / other» — the whole picture plus a square crop of 48 art pixels of the 320 × 192 sketch (15 % of the width)
  centred on the point (padded black past an edge, so the point is always the crop's centre), scaled to 256 px; one
  call per picture (Claude Sonnet 5.5 through fal's OpenRouter [Vision], temperature 0). «no» = lost (100); «other» =
  kept with what was seen (100, counted apart); «yes» gives the thing's centre in the crop → the displacement (same
  measure as ENGINE_2D_2's: hypot of the x and y differences as fractions of width and height, × 100). A «yes» can be at
  most ≈ 7.5 % off sideways and 13 % up or down (the crop); anything further is lost by construction.
- `scripts/engine/engine-2d-2-measure.mjs ruler|table3`, `scripts/engine/sketch-crops.py`, this stage's ledger
  (`scripts/engine/engine-2d-3a-ledger.mjs`; `fal-ledger.mjs` gained `configureLedger` and a 3-try price lookup — the
  pricing API answered without a row once between quick calls).
- **Fixing the crop and the prompt until the bare sketches pass** (each version run on all nine sketches; ledger lines):
  v1 — crops shifted inward at the edges (the point was not the centre there): the mine's exit missed. v2 — padded
  crops, an exit named as a way out: 52/54 then 48/53 run again (a single drawn rock refused as «boulders», a glyph
  refused as «a ford»). v3 — the outline word first («is there a <shape word> <label>»), old map marks named with the
  glyph the sketch drew: 53/54, run again 50/54 (a mound refused as «stone», marker stones refused as ways out). v4 —
  «other» only when a player would name a different thing; outline words as loose classes: 51/54 twice (the mine mouth,
  an entrance with an arch outline, got the way-out words). **v5 (final)** — an outline word wins over the way-out words;
  a way out is a marker stone on a patch of path wherever it stands: **53/54 (98.1 %) and, run again, 52/54 (96.3 %)**.
  The one steady miss: the road's east exit, which the old sketch draws as a marker stone standing in the water among
  the stakes (a thin sketch).
- The ruler (v5) on all 24 ENGINE_2D_2 paintings: `docs/runs/engine-2d-3a/ruler/table-2d2.md` (old search check
  beside the ruler), each picture's crops `ruler/crops/<tag>.jpg`, every answer `ruler/results.json`.
  Read: the ruler finds every map place on Nano Banana Pro's region and both towns (max 2 %), where the old check lost
  3 of 6 in Vell's Reach; it **loses more on some scenes** than the old check did, because a thing moved by more than
  the crop is now lost instead of «found 22 % away» — Nano's inn moved the door, the counter (down by ≈ 20 % of the
  height) and the stairs (5 of 7 off their points; the old check: 1 lost, median 22 %).
- Money after Part 1: ledger **$1.00** (98 calls: 60 on the sketches while fixing the ruler, 24 on the paintings, the
  rest earlier versions). fal balance $47.94773166 → $46.35452366 (−$1.59): **ENGINE_2D_3B spends from the same fal
  key in parallel**, so the balance is not this stage's alone; the vision calls are also billed in whole $0.01 units
  ($1.25 if every call is rounded up).
