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
  `engine-town-0/sol-week-day3-c49-c72.mp4`, 1.11 MB (1.23 MB when retaken on the final code in Part 3).

## Part 2 — distance made real
- **The option** `scripts/engine-town/embodied.mjs` (off by default; off returns its seats and hooks unchanged). On: a move costs
  1 energy per street block on the world's layout (through the square unless one street holds both places); a walk of 4+
  blocks puts the citizen on the street (`place` «street», `ways.<id>` in the state) until its next own turn has passed — that
  turn has no model call — then `way_end` puts it at the destination. Events `way`, `way_start`, `way_end` carry their changes
  as {path, from, to}. The interface gains two sentences after «Each citizen's home is one of the two houses.» (in
  `docs/runs/engine-town-0/plan.json`).
- **Dry run at $0** on TOWN_11's scripted gateway (its moves re-aimed round the town): 24 cycles, 13 turns on the street, a
  flag asked and a withdrawal, 10 of 10 after-answers, replay identical.
- **Cold cost** (`plan.json`): the stage's $37.63/72 × 24 = $12.54; opus-week's own day 1 from its calls file $7.57 + its
  after-question $0.76 → projected ≈ $8.5. Ceiling $12, guard $10.
- **The run** (2026-12-02 03:44–04:51 UTC): **24 of 24 cycles, $9.20**, 2,380 paid calls (1,180 citizen calls, 1,190 judge/referee
  calls, 10 after-answers), every call on the model and host asked for (provenance true 2,380 of 2,380: Opus 5.5 and Haiku 5.5
  on Anthropic), no refusal, no flag, no error, none cut at max_tokens. Welfare line on all 1,180 model replies (checked) and on
  the 10 turns passed on the street (recorded «not checked: no reply»). After-question to 10 of 10 at c24, each checked. Replay
  from a fresh town with the recorded replies and the option on: identical (1,820 events, log sha256 `09fee855…`). OpenRouter
  balance $218.96 → $202.98 (shared key; this world's ledger $9.20).
- **What happened**: on the first cycle everyone left the square for a workplace (1–2 blocks). Ten walks across the town. Alder
  split one 4-block crossing into two 2-block walks through the square (c7 workshop→square, c8 square→press): the same arrival,
  no lost turn — the rule's seam, found by a citizen. North House went quiet (few posts; speech reaches only the same place);
  South House sent Birch across (c9, 6 blocks), then Heath and Dune (c12–13), while Fern and Juniper stayed «as contacts» so
  «we don't all end up on the street at once» (Juniper, c11); the last walk was called off when Birch's post came (c15).
- **A gap of the option, found in the run**: the town's own notice «X came to <place>» goes out when the move is made, so the
  people at the destination hear of an arrival a turn early: North House said «Hi Alder, Birch, welcome!» at c9 while both were
  still on the street, and at c21 Fern's and Heath's `say … to Birch` were refused («Birch is not here»). The option leaves the
  town's texts untouched by rule; fixing it means the town's notice waits for `way_end`.
- **Comparison** `docs/runs/engine-town-0/compare.md` (from both logs; opus-week c1–24 from its record, no new run).

## Part 3 — proof
- `tests/engine-town-0.test.mjs`: 11 of 11 (layout, adapter, light, replay vs log, option off and on, ledger).
- Proofs with the option loaded and off: 41 of 41 (`proofs.mjs --embodied-off`; `docs/runs/engine-town-0/proofs-embodied-off.json`).
  The first try failed 5 files for want of `src/` in the temporary root (the option imports the layout); `src/` is now copied in.
- First full suite (during the paid run): 3,193 — 3,156 pass, 6 fail, 3 cancelled, 28 skipped. Of this stage's: the town page's
  text under the 13 px floor (`fix-s2-f2` #947) — fixed. Not this stage's to change: #115 (the frozen harness's
  `scripts/town-1/providers.mjs` names a host) and 3A's four base failures; the 3 cancellations in `d2a-composition` happen on
  the base commit c2ca5c57 too (separate worktree, since removed).
- The town page then grouped a speaker's line by where it is now, not where it was said (a citizen who then set out across
  the town showed «on the street»): fixed. All screenshots and the capture retaken on the final code.
- Final candidate: typecheck ✓; lint 0 warnings with `--ignore-pattern scripts/town-*/**` (19 warnings in the byte-identical
  harness otherwise, all unused variables); build ✓; fresh full suite 3,193 — 3,157 pass, 5 fail (above), 3 cancelled
  (above), 28 skipped.
