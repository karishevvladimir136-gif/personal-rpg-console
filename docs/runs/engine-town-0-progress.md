# ENGINE_TOWN_0 — progress

Branch `claude/engine-town-0` from `origin/claude/engine-2d-3a` (c2ca5c57; its report `docs/runs/engine-2d-3a-report.md` present).

## Arrival (2026-12-02)
- Harness copied from `origin/claude/town-11` byte-identical: `scripts/town-0`, `-1`, `-2`, `-5`, `-11` (57 files; the 41 proofs import
  town-1/2/5 as well as town-0/11, so all five folders came). 57 of 57 identical to the ref; 21 of 21 of TOWN_11's frozen hashes.
- Proofs re-run (`node scripts/engine-town/proofs.mjs`): **41 of 41**, 57 s, `APP_*` and `*_KEY` removed. The records the proofs read
  (TOWN_0–11's docs under `docs/runs/town-*`, TOWN_5's sol-week) are extracted from the ref into a temporary root by `git archive`,
  not copied into this branch. Result: `docs/runs/engine-town-0/proofs-arrival.json`.

## Part 1 — the town seen
- **Layout** (`src/lib/town-view/layout.ts`): TOWN_0's eight places (the record has two houses, five citizens each — not ten
  homes) laid out by 3A's `townLayout` (imported, unchanged), seeded by the world's name; words = each place's own name, plus
  one rule: North House «edge above», South House «edge». The square is the map's middle. Things: the hall a temple with its
  tower, the bank a walled court, the market stalls, the workshop and the press a large house with a yard, each house a row of
  cottage roofs. Same topology in every world: hall and bank 1 block from the square, workshop and press 2, the houses 3.
- **Replay** (`scripts/engine-town/replay.mjs`): the world file's log applied change by change from TOWN_0's own fresh
  `initialState`; at the end the rebuilt state equals the saved state in all five worlds. Frames = cycles: sol-week 135 (the
  last partial, its R1 stop), haiku-week 168, opus-week 72, fable52-week 72, deepseek-week 138 (partial). Lines (say, post,
  propose, amend, object, verbatim): 1102, 441, 158, 212, 1341. Moves: 269, 119, 22, 93, 222. The money by cycle from each
  calls file (a «cN …» call opens cycle N; welfare checks counted in it; the after-question after the last cycle) — totals
  equal each world's ledger ($36.91, $8.34, $37.63, $39.64, $59.59). Files `public/preview/town/<world>.json` (100–435 kB).
- **Preview** `/preview/live2d/town?set=town&world=<name>` (a new route file; the region page is a region file this stage may
  not edit): the region renderer at town scale (map, sketch) or the painting, the figure layer, the cycle's words in a
  column each side of the town with a leader to the place (by line or in full), the light by hour (hour 0 read as the
  morning, as the citizens read it: «Good morning, everyone», Alder, c1), the ledger in the corner; play (a cycle a second),
  pause, step, scrub, speed. TWO_HANDS_1's walk has not landed (no branch): a straight tween.
- **Sketches → paintings**: the bare town at 320 × 192 → 1280 × 720 (3A's way) → Nano Banana Pro edit with the project's
  style reference (`public/preview/live2d/greywater/style.jpg`) and 3A's map prompt + «a small northern town, timber and slate,
  one square, a hall, a bank». **5 paintings, $0.75** (ledger lines 1–5; licence line quoted at line 1). fal balance
  $35.98 → $35.04 (the key is shared with the parallel stages).
- **By eye** (`engine-town-0/paint-check/all-check.jpg`, the layout's points ringed on each painting; not the ruler — it costs
  money and Part 1 is $0 but the paintings): sol-week and haiku-week keep all eight places; opus-week keeps them and adds one
  large house east of the market; fable52-week moves the bank's walled court to the upper right and draws a second tower;
  **deepseek-week zoomed in** (3A's Vell's Reach v1 failure): most places are off their points — its map mode is the faithful view.
- **Screenshots** (`engine-town-0/screens/`, desktop 1440 × 900 at 2×, painting mode): five towns at c1, c24, c72 and the last
  cycle; sol-week's gathering (c5, the square) and café (c27, c30); a phone at c27; deepseek-week again in map mode.
- **Capture**: sol-week day 3 (c49–c72), 20 s, 25 fps, 1280 × 720, painting mode, frames by seek → ffmpeg:
  `engine-town-0/sol-week-day3-c49-c72.mp4`, 1.11 MB.
