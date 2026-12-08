**Budget: every GL program links in under 2 s on Direct3D 11 on the owner's RTX 5070 (Edge) — not met.** The owner's run (the planner's, on 2026-12-08, at 4de588d6) is under «The owner's run»; the planner closes the stage as «measured, partial».

1. **The budget is not met.** On the owner's RTX 5070 the battle went 20.9 → 3.54 s, the region 26.4 → 3.88 s, the town 25.8 → 3.98 s — 6–7× faster, still about twice the 2 s; the battle room 19.8 → 13.4 s (its patch not applied); the composed scene and its sketch still do not link in 120 s. Only the painted scene, the map's painting pass and the blit are under 2 s.
2. The size proxy was too kind: it said ~1.5 s where the GPU took 3.5–4 s, and ~6.3 s for the scene, which did not link at all. On the owner's table link time grows about in step with the counted size (0.2–0.35 s per 1k tokens), so 2 s means about 6–7k tokens, not 15k.
3. Pixels: in the container every program reads back the hotfix's frames bit for bit. On the GPU the room, the town and the three small programs read the same; the battle's and the region's frame hashes differ, though their three sample pixels are identical before and after. A PNG comparison on the GPU is owed before «no visual change» holds there.
4. The room patch (`docs/runs/shader-diet-1-room.patch`) is ready, not applied; at the battle's and the region's rate its 7.8k tokens are ~2.1–2.4 s (more at the room's own), not the ~0.6 s I estimated. No passes were wired; the scene and the sketch need them. Next, by the planner's decision: SHADER_DIET_2 after VIEWS_1 merges.
5. Written by Opus 5.5 (Fable 5.2 was not offered). $0: no paid call; every process ran with `APP_*` and `*_KEY` removed; no `.env.local`. Checks: suite 3363 tests, 3335 pass, 0 fail, 28 skipped; typecheck pass; lint 0 warnings; build pass.

# SHADER_DIET_1 — report

Branch `claude/shader-diet-1` from `origin/claude/play-2b-hotfix` (f528635e). Files: the `*-shader.ts` files, `glsl.ts`,
`shapes-glsl.ts`, `effects-glsl.ts`, their tests, `scripts/gl-check.mjs`, and this report, the progress file and the
room patch under `docs/runs/`. `DEV_STATUS.md` is left for the merge with VIEWS_1 (it edits the same top section).

## The owner's run (Direct3D 11, RTX 5070 Laptop GPU, Edge)

From `docs/runs/shader-diet-1/owner-d3d11.md` on `origin/claude/handoff` (6631f51f), raw JSON beside it
(`gl-check-d3d11-rtx5070.json`). Run by the planner on the owner's machine, 2026-12-08 01:34 → 01:44 LA, a git worktree
of `claude/shader-diet-1` at 4de588d6, `playwright-core` 1.65.2, Node 24.22.1:
`node scripts/gl-check.mjs --backend d3d11 --channel msedge --compare origin/claude/play-2b-hotfix`, timeout 120 s per
program. chrome://gpu: `ANGLE_D3D11 · NVIDIA GeForce RTX 5070 Laptop GPU (0x00002D58) Direct3D11 vs_5_0 ps_5_0,
D3D11-32.0.15.7290`.

| program | hotfix (f528635e) | diet (4de588d6) | proxy said | under 2 s? | readback before → after |
|---|---|---|---|---|---|
| the composed scene (b) | > 120 s | **> 120 s** | ~6.3 s | no | — |
| the sketch (b, flat) | > 120 s | **> 120 s** | ~6.3 s | no | — |
| the battle top-down | 20.9 s | **3.54 s** | ~1.6 s | no (×5.9) | pixels differ (samples ≈ stored, 8/255) |
| the battle room | 19.8 s | 13.4 s | ~3.8 s | no (room patch not applied) | same pixels |
| the region | 26.4 s | **3.88 s** | ~1.5 s | no (×6.8) | pixels differ (samples ≈ stored, 8/255) |
| the town | 25.8 s | **3.98 s** | ~1.5 s | no (×6.5) | same pixels |
| the painted scene (a) | 0.10 s | 0.20 s | ~0.1 s | yes | same pixels |
| the map's painting pass | 0.04 s | 0.04 s | ~0.0 s | yes | same pixels |
| the blit | 0.04 s | 0.04 s | ~0.0 s | yes | same pixels |

**The budget is not met:** six of nine programs are over 2 s on the owner's GPU, two of them still past 120 s.

What the raw JSON adds to the planner's reading:

- **The pixels that differ are not the sampled ones.** For the battle and the region the three sample pixels are the
  same numbers before and after; only the whole-frame hash moved. (The «≈ stored (8/255)» verdict compares each run
  with the container's stored values, and every program that linked got it.) Where the frames differ, and by how much, only the
  PNGs (`--png <folder>`) will show.
- **Link time follows the counted size about linearly, not on the proxy's curve.** Seconds per 1k counted tokens,
  hotfix → diet: battle 0.35 → 0.27, region 0.21 → 0.31, town 0.21 → 0.31, room 0.44 → 0.62 (the room still has its
  nested break). The proxy's power curve (×1.74) made a 4.6–9.9× smaller program look 14–54× faster; the GPU gave
  6–7×. At ~0.3 s per 1k tokens the 2 s budget is ~6–7k tokens, so the battle, the region and the town must roughly halve again (13k → 6–7k tokens).
- **ANGLE's HLSL got longer while the link got faster** (the translated source: battle 141k → 156k characters, region
  141k → 146k, room 90k → 96k): FXC's time follows what it inlines and unrolls, not the length it is handed.
- **The scene is not explained by its counted size:** 28.9k tokens at that rate are ~8–9 s, not > 120 s. A lead, not
  checked: its props loop (`i < 16`) and figures loop (`i < 12`) keep constant bounds; the proxy counts them as loops,
  and if FXC unrolls them the program is many times what was counted. Bounding them with `+ ROLL` is a one-line
  experiment for SHADER_DIET_2.

The planner's decisions (recorded in that file): SHADER_DIET_1 closes as «measured, partial» and is still worth
merging; SHADER_DIET_2 after VIEWS_1 merges (passes for the scene and the sketch, the room patch applied, a second cut
for the battle and the region, PNGs before/after on the GPU for every program, the proxy recalibrated on this table);
for the show, Edge with `--use-angle=vulkan` until Direct3D 11 is within budget.

## Before → after (container: Chromium, ANGLE over SwiftShader)

Proxy = tokens of `main()` with every call inlined and every loop of ≤ 6 constant iterations unrolled (what FXC
compiles), with the D3D11 seconds the hotfix's own measurements fit — estimates the owner's run above replaces. SwiftShader links lazily, so its «link» is ~0 and
«first frame» is its compile; neither is the D3D11 time. Readback = FNV hash over all fixed synthetic frames.

| program | source | proxy (D3D11 est.) | SwiftShader link / first frame | readback (hash) |
|---|---|---|---|---|
| composed scene (b) | 61.0 → 66.0 KB | 1931k (~9300 s) → **28.9k (~6.3 s)** | 0.03 / 6.59 s → 0.06 / 6.77 s | 7d312edf = 7d312edf |
| sketch (b, flat; the same program, uSketch 1) | 61.0 → 66.0 KB | 1931k (~9300 s) → **28.9k (~6.3 s)** | 0.08 / 7.95 s → 0.04 / 5.02 s | 5d5fa1d6 = 5d5fa1d6 |
| battle top-down | 37.3 → 40.4 KB | 60.4k (~23 s) → **13.0k (~1.6 s)** | 0.04 / 3.48 s → 0.03 / 1.39 s | d692d4e3 = d692d4e3 |
| battle room | 21.7 → 23.1 KB | 45.3k (~14 s) → **21.6k (~3.8 s)** | 0.01 / 2.65 s → 0.02 / 2.78 s | 9a5eec59 = 9a5eec59 |
| battle room + `shader-diet-1-room.patch` | 23.5 KB | **7.8k (~0.6 s)** | 0.02 / 0.72 s | 9a5eec59 |
| region | 35.2 → 37.4 KB | 125.5k (~81 s) → **12.7k (~1.5 s)** | 0.02 / 3.84 s → 0.02 / 1.41 s | 86678260 = 86678260 |
| town (the region program, uScale 1) | 35.2 → 37.4 KB | 125.5k (~81 s) → **12.7k (~1.5 s)** | 0.02 / 4.89 s → 0.03 / 2.13 s | 043cb02f = 043cb02f |
| painted scene (a) | 61.0 → 66.0 KB | 3.0k → 2.3k (~0.1 s) | 0.01 / 0.07 s → 0.07 / 0.06 s | bea5e412 = bea5e412 |
| map's painting pass | 1.9 KB | 0.7k (~0.0 s) | 0.00 / 0.03 s → 0.04 / 0.03 s | c9d7634c = c9d7634c |
| blit | 0.5 KB | 0.2k (~0.0 s) | 0.00 / 0.03 s → 0.00 / 0.02 s | c3c5d29f = c3c5d29f |

`gl-check --compare origin/claude/play-2b-hotfix`: «same pixels» for all nine. The first-frame times moved with the
container's load (the suite ran beside it); the hashes do not.

Written before the owner's run, kept as it was: the fit scatters: the hotfix's programs took 0.45–2.8× what it predicts. With each program's own hotfix ratio the
estimates are: region/town ~0.8 s, battle ~2.3 s (it took 1.47× the fit), scene/sketch 2.8–7.7 s, room ~11 s as is
(its nested break: ANGLE asks FXC for its slowest optimisation — likely why it took 2.8×), ~0.7–1.8 s with the patch.

## What became data, what is drawn once, what stayed a loop

- **Everywhere** (`glsl.ts`, `effects-glsl.ts`): `ROLL` — 0 at run time, a uniform's `min(u, 0)` to the compiler — keeps
  a loop bounded by `N + ROLL` a loop, so its body is compiled once. In loops: fbm's octaves, noise's four corner
  hashes, `material()`'s grain and hashes, a burst's noise and hashes, lightning's jag, steel's sparks, a missile's
  trail. As data: the effects' light colours (`FX_LIGHT`) and mote colours (`FX_MOTE`). `figure2Rolled()` draws the
  2× figure's outline in one loop of five (`figures-2x.ts` itself unchanged).
- **Scene (b) and the sketch** (`scene-shader.ts`, `shapes-glsl.ts`): a shape names its material (`tM`, `tG`, `tL`,
  `tCell`, the factors `tK`, a last mix `tX`) and the caller evaluates `material()` once after the outline taps; the
  flames are computed once (`flamesAt`) before the drawing; `drawProp` and `drawShape` are one body each; the uProp and
  uFig loops keep their constant bounds; the taps (6), the base's fbm (3), the flames (2) and the shapes' short loops are
  rolled; the three nested breaks are gone.
- **Battle** (`battle-shader.ts`): a cell names its surface and factors, one `surface()`; one `fxBurst`, one
  `fxLight`; the field's noise in one loop of three; the light's corners, the outlines' neighbours, the neighbours'
  kinds and the rubble's hashes read once.
- **Region and town** (`region-shader.ts`): a thing's houses are a table of twenty (`HOUSE`, `HOUSE_B`) tested in one
  loop; the sketch and the live map share one marks loop, so `thing()` and `icon()` are each in the program once (the
  outline taps and the icon's outline rolled); the land and its sketch share one weighing and one fbm loop; the river,
  the shore, the town's edge and the fog share another; the party is read once.
- **Passes: none.** Wiring a pass (a framebuffer, a second program, its texture) is renderer code. See below.

## Checks

- `tests/shader-diet-1.test.mjs` (new): battle, region, town and the small passes under the budget by the proxy; the
  scene and the room capped where they are; no `break` in a nested loop; `ROLL` from a uniform before `NOISE`; the big
  functions each called from one place; `figure2Rolled`; the house table. `tests/engine-2d-3b.test.mjs`: two assertions
  on the battle's text follow the diet (the water named before the noise loop; `feature()` evaluates `surface()` once).
- `gl-check` (Part 1) gained `nestedBreaks()` and `callSites()`, shows a compile error's own log, and a farm in the
  town's frames (its two houses were not covered; the hotfix and this branch both read `043cb02f` with it).
- Suite (`node --test --test-concurrency=2 tests/*.test.mjs`, on the final code, `APP_*` and `*_KEY` removed): 3363 tests, 3335 pass, 0 fail, 0 cancelled, 28 skipped, in 30 min 48 s. The 28 skips need a server or service this run does not start: 26 HTTP tests wait for `PREVIEW_URL`, 1 Game-screen test for `GAME_SCREEN_URL`, 1 live Supabase check is opt-in. Typecheck: pass. Lint (`eslint . --max-warnings 0`): pass. Build (`next build`): pass, no warnings.

## Notes

- `origin/claude/play-2-owner-notes` does not exist, so there was no Bug 6 notes line to read.
- No Direct3D compiler runs in this Linux container; an attempt to run Microsoft's FXC under Wine was stopped by the
  session's safety check and not retried. The proxy's D3D11 numbers were estimates; the owner's table replaces them.
- VIEWS_1 has its own GL check (`npm run gl:check`, `scripts/views-1/gl-check.mjs`: link times through the app's
  renderers); this stage's `scripts/gl-check.mjs` is the before/after table with the proxy and the readback. No file
  overlaps; VIEWS_1's test only checks that this stage's shader files exist.
- After VIEWS_1 a painted place shows a still image; the composed program is still linked for the sketch, and the
  sketch draws every prop's outline through `drawShape`, so a sketch-only build would carry most of its size.

## Needs the owner — answered in the main room

Answered by the owner's run and the planner's decisions (2026-12-08):

1. ~~The D3D11 table from your machine.~~ Received — «The owner's run» above. The budget is not met.
2. ~~The composed scene and its sketch: passes, where?~~ SHADER_DIET_2, after VIEWS_1 merges.
3. ~~The battle room's patch: here or after VIEWS_1?~~ Applied in SHADER_DIET_2. At the battle's and the region's rate it is
   ~2.1–2.4 s on its own, so the room may need a further cut there too.
4. ~~The battle, if over 2 s.~~ It is (3.54 s), and so are the region and the town: their second cut is in SHADER_DIET_2.

Still yours:

5. **Merging this branch.** The planner calls it worth merging as «measured, partial» (6–7× on three programs). I do
   not merge; say when, and into which branch.
6. **The show's safety line** — Edge started with `--use-angle=vulkan` — goes in the launcher you use for the show.
   That launcher is outside this stage's files; nothing here sets it.
