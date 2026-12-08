# SHADER_DIET_2 — report

Written by **Opus 5.5** (the session did not offer Fable 5.2). Branch `claude/shader-diet-2` from `origin/claude/play-3`
at 26d79826 (the room patch applied); MERGE_ROUND_1's later commits on `claude/play-3` are not merged (the planner
merges after). **Ceiling $0: no paid call was made, $0 spent.** Every process ran with `APP_*` and `*_KEY` removed;
`.env.local` was never read or written. Nothing pushed to `main`; no force-push.

## In short

1. **Every view that was over the budget is now a chain of small programs (passes):** the composed scene and its
   sketch 13 passes, the battle 4, the battle room 3, the region and the town 4. The largest pass is 5.1k proxy tokens
   (the scene was one program of 28.9k, the battle 13.0k, the room 7.8k, the region/town 12.7k). By the recalibrated
   proxy every pass is **at most 1.8 s** on Direct3D 11 — an upper bound, not a measurement (see «The proxy»).
2. **No visual change in the container:** every program reads back bit for bit the stored hash (SwiftShader), and
   before (`origin/claude/play-3`) → after gives **0 pixels over 8/255** on every program's contact sheet (0 differ at
   all). The pass hand-over is exact: each pass passes the next its floats' own bits (RGBA32UI textures).
3. **The named cuts are in, bit-exact:** the burst's noise and lightning's jag in one octave loop (the battle and the
   room); the battle's boulder noise in the field's loop; the region's land, water, moor tone and town grain in one
   loop. Each removed one inlined noise from its pass.
4. **The proxy is recalibrated on the owner's D3D11 table** (battle, region, town before and after SHADER_DIET_1):
   within 1.37× of all six rows (0.73–1.13; the Part 2 commit message says 1.13×, which is the upper side only);
   2 s ≈ 5.9k tokens (it said 14.9k). It says «not modelled» (no number) for the scene and the two rooms the owner
   measured; none of this branch's programs or passes is flagged.
5. **`gl-check --png <folder>` makes a contact sheet per program** (before | after | diff mask per frame, then each
   pass) and counts the pixels over 8/255.
6. Typecheck, zero-warning lint, build: pass. Full suite on the final code: **3,398 passed, 0 failed, 28 skipped**
   (3,426). The first full run failed one check — this stage's own: the owner's exports folder written into gl-check's
   usage line and this report; both now say `<exports>`.
7. **Not yet proven: the D3D11 link times.** The stage closes on the owner's run (below, «Needs the owner»).

## The container's table (Chromium, ANGLE over SwiftShader)

`node scripts/gl-check.mjs --compare origin/claude/play-3 --png <folder>`. SwiftShader compiles lazily, so its «link»
is ~0 and says nothing about Direct3D 11; the proxy column is the D3D11 estimate (≤: an upper bound, see below).

| program | before (`play-3`): one program | after: passes, the largest | readback (after) | before → after | pixels over 8/255 |
|---|---|---|---|---|---|
| the composed scene (b) | 28.9k tok (not modelled) | 13 passes, max 5.1k (≤1.8 s) | 7d312edf = stored | same pixels | 0 of 245 760 |
| the sketch (b, flat) | 28.9k tok (not modelled) | 13 passes, max 5.1k (≤1.8 s) | 5d5fa1d6 = stored | same pixels | 0 of 61 440 |
| the battle top-down | 13.0k tok (~4.0 s) | 4 passes, max 4.6k (≤1.6 s) | d692d4e3 = stored | same pixels | 0 of 165 888 |
| the battle room | 7.8k tok (≤2.5 s) | 3 passes, max 4.4k (≤1.5 s) | 9a5eec59 = stored | same pixels | 0 of 122 880 |
| the region | 12.7k tok (~3.9 s) | 4 passes, max 4.7k (≤1.6 s) | 86678260 = stored | same pixels | 0 of 184 320 |
| the town | 12.7k tok (~3.9 s) | 4 passes, max 4.7k (≤1.6 s) | 043cb02f = stored | same pixels | 0 of 122 880 |
| the painted scene (a) | 2.3k tok (≤0.9 s) | one program, 2.4k (≤0.9 s) | bea5e412 = stored | same pixels | 0 of 115 200 |
| the map's painting pass | 0.7k tok (≤0.3 s) | one program, 0.7k (≤0.3 s) | c9d7634c = stored | same pixels | 0 of 61 440 |
| the blit | 0.2k tok (≤0.1 s) | one program, 0.2k (≤0.1 s) | c3c5d29f = stored | same pixels | 0 of 61 440 |

Every pass's own proxy is in the pass map below; no pass is «not modelled».

## The pass map

State between passes: four RGBA32UI textures per set holding the floats' own bits (`floatBitsToUint`, so the hand-over
is exact), three sets on three framebuffers. A pass reads the last pass's set (`uIn0–3`) and, once a `keep` pass has
run, the kept base (`uBase0–3`); passes of one group (the things) add to the last one's state (`uChain` 1). The last
pass draws the picture. Plan and wiring are `src/lib/live2d-gl/passes.ts` (`chainPlan`, `linkPasses`,
`stateTargets`), shared by the renderers and gl-check. All passes of a view are started together through the link
guard, so ANGLE may compile them in parallel; a view is drawn once every pass has linked.

| view | pass | draws | proxy | D3D11 est. | state: reads → writes |
|---|---|---|---|---|---|
| scene | ground | the base's ground: the floor's or wall's material, its noise | 2.7k | ≤1.0 s | — → 1 |
| scene | base | the base (floor, walls, water, sky) | 4.0k | ≤1.4 s | 1 → 0 (kept) |
| scene | props-openings | the things' own drawing: openings, gaps, waymarks | 4.5k | ≤1.6 s | 0 + base 0 → 1 |
| scene | props-objects | the things' own drawing: objects, features | 5.1k | ≤1.8 s | 1 + base 0 → 2, adds to the last |
| scene | props-1 | the shapes 2, 17, 23 | 4.8k | ≤1.7 s | 2 + base 0 → 1, adds to the last |
| scene | props-2 | the shapes 1, 6, 24 | 4.8k | ≤1.7 s | 1 + base 0 → 2, adds to the last |
| scene | props-3 | the shapes 9, 11, 12 | 4.9k | ≤1.7 s | 2 + base 0 → 1, adds to the last |
| scene | props-4 | the shapes 14, 15, 21 | 4.9k | ≤1.7 s | 1 + base 0 → 2, adds to the last |
| scene | props-5 | the shapes 10, 20, 22 | 4.8k | ≤1.7 s | 2 + base 0 → 1, adds to the last |
| scene | props-6 | the shapes 3, 4, 5, 7, 13, 19 | 4.8k | ≤1.7 s | 1 + base 0 → 2, adds to the last |
| scene | props-7 | the shapes 8, 16, 18 | 4.9k | ≤1.7 s | 2 + base 0 → 1, adds to the last |
| scene | figures | the things resolved, the figures | 3.5k | ≤1.3 s | 1 + base 0 → 2 |
| scene | light | the light, weather and palette | 1.9k | ≤0.7 s | 2 + base 0 → screen |
| battle | ground | the ground: the painting or the surface and feature, fire, lamp | 4.5k | ≤1.6 s | — → 1 |
| battle | light | the light, sight, grid, legal moves, templates, aim | 2.9k | ≤1.1 s | 1 → 2 |
| battle | tokens | the tokens | 3.7k | ≤1.3 s | 2 → 1 |
| battle | effects | the effects over the figures | 4.6k | ≤1.6 s | 1 → screen |
| room | effects-a | the effects 1–4 at each pixel | 4.4k | ≤1.5 s | — → 0 (kept) |
| room | effects-b | the effects 5–8 at each pixel | 4.4k | ≤1.5 s | 0 + base 0 → 1 |
| room | figures | the templates, the figures and the effects between them | 4.2k | ≤1.5 s | 1 + base 0 → screen |
| region | land | the land, river, coast, town, routes and fog | 4.6k | ≤1.6 s | — → 0 (kept) |
| region | things-1 | the places' things 0, 1, 2, 3, 4, 6, 7, 8, 9, 10 (the first three on a pixel) | 4.1k | ≤1.5 s | 0 + base 0 → 1 |
| region | things-2 | the places' things 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21 and any other (the first three on a pixel) | 4.7k | ≤1.6 s | 1 + base 0 → 2, adds to the last |
| region | marks | the marks, the party, the palette | 4.6k | ≤1.6 s | 2 + base 0 → screen |

The sketch is the scene's chain with `uSketch` 1; the town is the region's chain with `uScale` 1. The painted scene
(a), the map's painting pass and the blit stay one small program each (2.4k, 0.7k, 0.2k tokens).

## The proxy, recalibrated (`scripts/gl-check.mjs`)

- **The fit:** seconds ≈ e^−6.91 · tokens^0.876, least squares in log–log over the owner's six rows of the battle, the
  region and the town (hotfix f528635e and SHADER_DIET_1 4de588d6; the proxy counts their sources exactly as the
  owner's JSON recorded). 2 s ≈ **5.9k tokens**.
- **Below the fit's smallest program (12.7k tokens) the estimate is an upper bound («≤»):** the table's small programs
  took 4–11× less than the law (the painted scene 2.3–3.0k tokens: 0.1–0.2 s). The two painting rows contradict each
  other by 2×, so no smooth curve fits them within 1.5×; the passes (1.9–5.1k) live in that range.
- **«Not modelled»** instead of a number when a loop over a table (a constant bound longer than 6: the proxy counts its
  body once, FXC may unroll it) nests another loop around more than a 2 s program (≥ 5.9k tokens, calls inlined), or
  when a `break` sits in a nested loop. On the measured sources this flags exactly the outliers: the scene (16 props ×
  6 taps around 18.5k tokens; > 120 s for 28.9k counted), the room (16 figures × 8 effects around 6.4k; 13.4 s for
  21.6k, 2.2× the fit; the hotfix room 18.2k and a nested break). The modelled side's heaviest such nest is 4.4k (the
  region), the flagged side's lightest 6.4k. Every program and pass of this branch: heaviest 2.8k, none flagged.

| the owner's row | tokens | measured | proxy says | ratio |
|---|---|---|---|---|
| the battle (hotfix) (fit) | 60.4k | 20.9 s | ~15.3 s | 0.73 |
| the battle (SHADER_DIET_1) (fit) | 13.0k | 3.54 s | ~3.98 s | 1.12 |
| the region (hotfix) (fit) | 125.5k | 26.4 s | ~29.0 s | 1.10 |
| the region (SHADER_DIET_1) (fit) | 12.7k | 3.88 s | ~3.90 s | 1.00 |
| the town (hotfix) (fit) | 125.5k | 25.8 s | ~29.0 s | 1.13 |
| the town (SHADER_DIET_1) (fit) | 12.7k | 3.98 s | ~3.90 s | 0.98 |
| the painted scene (hotfix) | 3.0k | 0.10 s | ≤1.09 s | 10.9 (bound) |
| the painted scene (SHADER_DIET_1) | 2.3k | 0.20 s | ≤0.88 s | 4.4 (bound) |
| the map's painting pass | 0.7k | 0.04 s | ≤0.32 s | 7.9 (bound) |
| the blit | 0.2k | 0.04 s | ≤0.08 s | 2.0 (bound) |
| the battle room (hotfix) | 45.3k | 19.8 s | not modelled | — |
| the battle room (SHADER_DIET_1) | 21.6k | 13.4 s | not modelled | — |
| the composed scene (SHADER_DIET_1) | 28.9k | > 120 s | not modelled | — |
| the composed scene (hotfix) | 1931.1k | > 120 s | not modelled | — |

## `--png`: the contact sheets

`--png <folder>` writes each frame of each run as a PNG (and each pass's first state texture), and per program
`sheet-<program>.png`: a row per frame — before | after | the diff mask (red: a channel off by more than 8/255, amber:
1–8, the after dimmed where equal) — then a row per pass with its state per frame (before | after | mask where both runs
have that pass; against `play-3` only the after has passes, so they are shown, not compared). Thin bars over the cells:
blue before, green after, red the mask, grey a pass. The counts are printed and listed in `<folder>/sheets.md`.

## Known limits

- **The region and the town:** where four or more places' icons overlap on one pixel, the fourth and later are not
  drawn on that pixel (the things passes hand the first three on); before, the later ones were drawn over. Icons are
  12–16 px boxes, so this needs four places within a few pixels; the test frames do not have it (same hash).
- The D3D11 estimates of the passes are upper bounds by the owner's small programs, not a fit through programs of
  their size. A view's first picture waits for all its passes: 13 for the scene. If D3D11 compiles them one after
  another, the scene's first picture is their sum.
- On the owner's run the before (`play-3`) scene and sketch will not link in 120 s (as on SHADER_DIET_1's run): their
  sheets show the after only, and those two minutes are part of the run's length.
- `DEV_STATUS.md` is not updated here: MERGE_ROUND_1 is still running on `claude/play-3` and edits the same top
  section; the planner's merge writes it.
- The older tests that read one program per view now read its passes (`hotfix-link-guard`, `merge-play-2-gl`,
  `shader-diet-1`, `merge-round-1`, `engine-2d-3b`); the stage's checks are `tests/shader-diet-2.test.mjs`.

## Commits

- `3953dd2d` Part 1: the composed scene and its sketch drawn in 13 small passes
- `6b4b09ab` Part 2: the battle, the room and the region/town drawn in passes
- `4107dd4c` Part 2: the named noise cuts — one noise in one octave loop
- `2bceabd0` Part 2: the proxy recalibrated on the owner's D3D11 table
- `49742169` Part 3: gl-check `--png` makes a contact sheet per program
- `20b4eaa9` and the last commit: progress, this report, gl-check's usage line with the `<exports>` placeholder

## Needs the owner — answered in the main room

1. **The D3D11 table and the PNG contact sheets from his machine** (the planner runs them, from this branch):
   `node scripts/gl-check.mjs --backend d3d11 --channel msedge --compare origin/claude/play-3 --png <exports>\gl-png`
   — the console table (every program and pass, under 2 s or not) and `<exports>\gl-png\sheets.md` with the
   `sheet-*.png` files. The stage closes on that table.
2. **Whether the show's launcher may set `--use-angle=vulkan` as the safety line regardless** (the hotfix: every
   program under 2 s on Vulkan).
