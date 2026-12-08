**Budget: every GL program links in under 2 s on Direct3D 11 on the owner's RTX 5070 (Edge).** The owner runs `node scripts/gl-check.mjs --backend d3d11 --channel msedge --compare origin/claude/play-2b-hotfix` and sends the table to the planner's room; that table closes the stage.

1. By the size proxy (no Direct3D here): region and town 125k → 12.7k tokens (~1.5 s), battle 60k → 13.0k (~1.6 s) — under; composed scene and its sketch 1.93M → 28.9k (~6.3 s) and battle room 45k → 21.6k (~3.8 s) — over.
2. No visual change: every program's readback in the container is the hotfix's, bit for bit (SwiftShader, same frames).
3. The room's own fragment is in `effects-room.ts`, outside this stage's files: `docs/runs/shader-diet-1-room.patch` (tested: 7.8k, ~0.6 s, same pixels, applies cleanly on VIEWS_1 too) is ready, not applied.
4. No passes: the scene still needs them, and they are the renderers' work (VIEWS_1's files) — see «Needs the owner».
5. Written by Opus 5.5 (Fable 5.2 was not offered). $0: no paid call; every process ran with `APP_*` and `*_KEY` removed; no `.env.local`. Checks: suite 3363 tests, 3335 pass, 0 fail, 28 skipped; typecheck pass; lint 0 warnings; build pass.

# SHADER_DIET_1 — report

Branch `claude/shader-diet-1` from `origin/claude/play-2b-hotfix` (f528635e). Files: the `*-shader.ts` files, `glsl.ts`,
`shapes-glsl.ts`, `effects-glsl.ts`, their tests, `scripts/gl-check.mjs`, and this report, the progress file and the
room patch under `docs/runs/`. `DEV_STATUS.md` is left for the merge with VIEWS_1 (it edits the same top section).

## Before → after (container: Chromium, ANGLE over SwiftShader)

Proxy = tokens of `main()` with every call inlined and every loop of ≤ 6 constant iterations unrolled (what FXC
compiles), with the D3D11 seconds the hotfix's own measurements fit. SwiftShader links lazily, so its «link» is ~0 and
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

The fit scatters: the hotfix's programs took 0.45–2.8× what it predicts. With each program's own hotfix ratio the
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
  session's safety check and not retried. The D3D11 numbers above are estimates until the owner's table.
- VIEWS_1 has its own GL check (`npm run gl:check`, `scripts/views-1/gl-check.mjs`: link times through the app's
  renderers); this stage's `scripts/gl-check.mjs` is the before/after table with the proxy and the readback. No file
  overlaps; VIEWS_1's test only checks that this stage's shader files exist.
- After VIEWS_1 a painted place shows a still image; the composed program is still linked for the sketch, and the
  sketch draws every prop's outline through `drawShape`, so a sketch-only build would carry most of its size.

## Needs the owner — answered in the main room

1. **The D3D11 table from your machine.** In the repository folder on the RTX 5070 PC, on this branch:
   `node scripts/gl-check.mjs --backend d3d11 --channel msedge --compare origin/claude/play-2b-hotfix` — then paste the
   two tables into the planner's room. That closes the stage.
2. **The composed scene and its sketch are over the budget by the proxy (~6 s; 2.8–7.7 s by the hotfix's ratios).**
   The props alone (`drawProp` with `drawShape`, ~18k tokens) exceed it, so the cure is passes: the base to a texture, the
   props in two passes split by shape family, the light/weather/grade in a third — renderer work in
   `scene-renderer.ts`. Decide: VIEWS_1, after its merge, or a SHADER_DIET_2.
3. **The battle room is over (~3.8 s; ~11 s by its hotfix ratio).** Its fragment is in `effects-room.ts` (VIEWS_1's
   renderers). `git apply docs/runs/shader-diet-1-room.patch` brings it to 7.8k tokens (~0.6 s), same pixels, and
   removes its nested break. Decide: apply it here, or after VIEWS_1 merges.
4. **The battle is under by the fit (~1.6 s) but took 1.47× the fit at the hotfix (~2.3 s).** If your table shows it
   over 2 s, the next cuts are known (the burst's fbm and lightning's noise in one octave loop, the feature's boulder
   noise into the field's noise loop) — a small follow-up.
