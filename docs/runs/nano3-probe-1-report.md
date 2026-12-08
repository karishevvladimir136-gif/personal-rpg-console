# NANO3_PROBE_1 — does Google's Nano Banana 3 hold our plan, give us our pins, and cut out our tokens? — report

- **Route: fal.** On 2026-12-08 fal lists `google/nano-banana-3` with `/edit`, `/layer-decomposition`, `/segment`,
  `/dense-perception` and `/svg-layering`. Every call went through fal's queue. Google's own Gemini API was not used.
- **Key and terms.** `APP_FAL_KEY` is present. It was read by name and passed as `FAL_KEY` to the one process that pays
  (`scripts/eval/nano3/run.mjs`), and was never printed, logged or committed. Every other process ran with every `APP_*`
  and `*_KEY` removed. `APP_GEMINI_KEY` is absent and was not needed. Before the first call, the progress file quoted
  verbatim fal's licence line («Commercial use»), its price line and fal's Terms (2026-09-08) on outputs, input data and
  confidentiality. fal's Nano Banana 3 pages say nothing about SynthID or C2PA.
- **Pass / fail:**
  - **Part 0: pass.** One 1K picture was billed $0.054.
  - **Part A: pass.** Nano 3 kept **39/39** sketch pins on both seeds. On the same places Sunburst kept 37/39 and Nano Pro
    26/39. The mask pass repaired 20/35 → 29/35 on the five pictures that had lost things, but erased two things.
  - **Part B: partly.** Only 2 of 6 paintings were decomposed, because one call costs $0.34–0.38 and the line is $0.8.
    - 9/10 things came back as a layer on their pin; 6/10 were one clean thing.
    - The layers agree with MAPS_2's vision pass within 5 % on 7/10.
  - **Part C: pass.**
    - Cut-outs: 5/5 true RGBA with no stray pixels, and all read at 40 px.
    - Edit: one call removed the crates cleanly. Outside the crates' box, 2.9 % of pixels moved above the resize floor.
- **Cost: $2.364 of the $3 ceiling, 26 calls.** Each cost is fal's `x-fal-billable-units` (token billing).
  - By part:
    - Part 0: $0.054 of $0.04 — **over by $0.014**.
    - Part A: $1.259 of $1 — **over by $0.259**, because of the masked pass.
    - Part B: $0.719 of $0.8.
    - Part C: $0.333 of $0.6.
  - A 1K Nano 3 edit from a sketch cost **$0.050–0.089, mean $0.057**. Compare:
    - Google's announced $0.034 list price. fal also bills the thinking tokens.
    - Sunburst on 3C's ledger: $0.039–0.144, mean $0.057.
    - Nano Pro on fal: $0.15.
  - Other calls:
    - A masked edit cost $0.079–0.131.
    - A cut-out cost $0.048–0.062. 3B's keyed Nano Pro token cost $0.15.
    - The object edit cost $0.054.
    - A five-thing layer split cost $0.34–0.38. MAPS_2's Haiku pins pass costs $0.0004 a painting.
- **Model:** this stage was written by **Opus 5.5** (`get_session`: `claude-opus-5-5`). Fable 5.2 was not offered.

## The contact sheets

**Part A — the plan held.**
- Each of the six places: the sketch, Sunburst, Nano Pro, and Nano 3's seed 1 and seed 2.
- The numbered squares are the ruler's 15 % squares around the sketch's pins.

![All six places, five pictures each](nano3-probe-1/sheets/a-all.jpg)

![Mine](nano3-probe-1/sheets/a-mine.jpg)
![Village](nano3-probe-1/sheets/a-village.jpg)
![Road](nano3-probe-1/sheets/a-road.jpg)
![Inn](nano3-probe-1/sheets/a-inn.jpg)
![Hall](nano3-probe-1/sheets/a-hall.jpg)
![Greywater's town map](nano3-probe-1/sheets/a-town-greywater.jpg)

- **What was judged.** The pins were judged on the cell sheets: rows are painters, columns are pins, and each crop is
  twice the square.
  - The sheets are `nano3-probe-1/sheets/a-<place>-cells.jpg`.
  - The letters are in `nano3-probe-1/a/eye.json`.
- **The masked pass.** The cell sheets show the painting before and after one masked Nano 3 edit, and the mask:
  `a-mask-{mine,village,inn,hall}-cells.jpg`.

**Part B — layers.**
- The sheets show each layer on a checkerboard with its alpha box, its centre and the sketch's pins.
- The opaque background is the last layer.

![Inn, five named layers and the background](nano3-probe-1/sheets/b-inn-named.jpg)
![Road, five named layers and the background](nano3-probe-1/sheets/b-road-named.jpg)

**Part C — cut-outs.**
- The sheet shows each cut-out large on a checkerboard, then at 40 px and 80 px on 3B's top-down ford.
- 3B's keyed Nano Pro wolf is last, for comparison.

![Five cut-outs and 3B's wolf](nano3-probe-1/sheets/c-cutouts.jpg)

**Part C — the edit.** The sheet shows before, after, and the pixels that moved more than 8/255. The yellow box is the
crates.

![The crate edit](nano3-probe-1/sheets/c-edit.jpg)

## The planner's questions

- **Hold the plan: better than Sunburst.**
  - 39/39 pins on both seeds, against Sunburst's 37/39 (Sunburst lost the mine's fence and track).
  - The two seeds come out almost the same picture.
  - Nano 3 keeps the sketch's frontal staging, while Sunburst paints a three-quarter view.
  - The API has no sketch, depth or keep-layout control. The only structure input is an inpainting mask.
- **Pins from layers: partly.**
  - **How it works.** Name up to five things in `layers`. The reply has no names, so the asked order is the only label.
    The opaque background comes last. The centre of each layer's largest alpha blob is the pin.
  - **Where it works.** Separate objects: door, counter, barrels, chandelier, signpost.
  - **Where it fails.** Parts of the land: the ford came back as the whole river; «boulders» came back as every stone.
  - **Against MAPS_2.** At $0.36 a call it costs about 900× MAPS_2's vision pass, which agrees with it on 7/10 things.
- **Cut-outs: usable.**
  - True alpha: 0.3–0.6 % of pixels half-clear, a 1.2–1.9 px soft edge, no stray pixels.
  - All five read at 40 px. The constable is a steep three-quarter view, not straight down.
  - About $0.055 each.
- **The edit: clean.**
  - The three crates are gone and scraped squares sit where they stood.
  - The barrels, tarp, poles, fire and lean-to all stay. Nothing was added or lost.
  - Outside the box, 4.7 % of pixels moved more than 8/255. Resizing alone moves 2.1 %, so 2.9 % is the edit's own.

## What else to know

- **The twelve places.** These are 3C's five Greywater scenes plus MERGE_PLAY_2's seven walk scenes.
  - The walk scenes have no sketch in the repository; they lived in that stage's sandbox database.
  - So Part A's six places are the five scenes plus Greywater's town map: the six with a sketch, a Sunburst and a Nano Pro
    painting on record.
- **The measure.** It is 3C's rule, read by eye on the cell sheets: is the named thing at the pin, or touching it inside
  the 15 % square?
  - The same eye read all four painters.
  - 3C's own vision ruler on the same Sunburst / Nano Pro paintings gives 32/35 and 18/35. The eye gives 33/35 and 22/35.
- **Part A step 4 ran five masked edits, not six.**
  - Nano 3 lost nothing, so there was nothing of its own to hold.
  - Only five pictures of the comparison had lost pins, and each got one masked Nano 3 edit.
  - Where a lost thing's square overlapped a kept thing, the kept thing was erased: Nano Pro's headframe and spear rack.
- **Part B covers 2 of the 6 paintings.** One call costs $0.34–0.38, so the $0.8 line paid for the inn and the road, the
  two places 3C's ruler found hardest.
  - MAPS_2's last commit is from 20:47, after Part B's calls; the branch was not on the remote when Part B started.
  - The comparison with its vision pass was made afterwards, on the same two paintings (`nano3-probe-1/b/b-vs-maps2.json`).
- **The edit's painting** is 3A's coast camp (Nano Pro), not a Greywater picture. It is the only picture in the synthetic
  fixtures with three crates by the water. They sit under a tarp with the sea behind, close to the stage's «at the water's
  edge».
- **The edit's size.** The edit came back at 1318 × 736 against the painting's 1376 × 768. For the diff it was scaled to
  the painting's size, and the floor that scaling alone makes was measured the same way.
- **The balance does not move within 8 s,** and the key is shared with other sessions. So every cost is fal's billed
  units from the response header, not a balance delta. Every call has a line in `nano3-probe-1-ledger.json`.
- **NOTICE.md** files sit beside every generated picture (`part0/`, `a/`, `b/`, `c/`) and name the model and the terms.
- **Code and files.**
  - No product code was changed. This stage's code is all in `scripts/eval/nano3/` (`ledger.mjs`, `run.mjs`, `prompts.mjs`,
    `masks.mjs`, `sheets.py`, `pins.py`, `vs_maps2.py`).
  - `DEV_STATUS.md` was left alone, because the stage limits changes to `scripts/eval/nano3/` and `docs/runs/nano3-probe-1*`.
- **Checks on the final code** (run with keys removed):
  - `pnpm typecheck`: pass.
  - `pnpm lint`: pass.
  - `pnpm build`: pass.
  - `pnpm test`: 3388 pass, 30 skipped, **2 fail**. Both failures are about git history this cloud clone lacks, so per
    `docs/CLOUD.md` they are environment-specific. Neither touches this stage's files.
    - `tests/mega-dm-living-smoke.test.mjs:23`: `bad object 33c61631…`.
    - `tests/mega-dm-bakeoff-completion.test.mjs:100`: `git show b39c929d:test-fixtures/mega-dm/living-smoke-v1.mjs` —
      «exists on disk, but not in» that commit.

## Needs the owner

1. **The budget.** Part A went over its $1 line by $0.26, because the masked pass cost twice a plain edit. Part 0 went over
   its $0.04 by $0.014, because fal bills Nano 3's thinking tokens. The stage spent $2.36 of $3. Is that accepted?
2. **The painter, by look.** Nano 3 holds the plan (39/39). But it paints the sketch's frontal staging, and its seeds are
   near-twins (`a-all.jpg`). Should Nano 3 replace Sunburst as the painter of «the engine plans, the painter colours», at
   about the same price ($0.057 a picture)?
3. **Pins.** Should pins keep MAPS_2's Haiku pass ($0.0004 a painting) rather than Nano 3's layers ($0.36 for five things)?
4. **Tokens as cut-outs.** Should foe and prop tokens become true cut-outs on the map, at about $0.055 each in the
   campaign's style, instead of pictures on discs?
5. **A lasting change of a place.** Should «a lasting change of a place» be one Nano 3 edit of the current painting
   ($0.054, clean here), rather than a repaint from the sketch?
6. **Marking.** fal's Nano 3 pages say nothing about SynthID or C2PA. Is it OK to keep such pictures in the campaign's
   records without knowing whether they carry Google's marks?
7. **The route.** Should the owner set `APP_GEMINI_KEY` for Google's direct route? It would let a later stage compare
   Google's $0.034 list price with fal's token bill. fal worked without it.
