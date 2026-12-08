# SHADER_DIET_1 — progress

Branch `claude/shader-diet-1` from `origin/claude/play-2b-hotfix` (f528635e). Ceiling $0: every process ran with
`APP_*` and `*_KEY` removed; no `.env.local`; no paid call.

## Part 1 — the measure (done)

- `scripts/gl-check.mjs`: links every program in a real Chromium (Playwright; a full Chromium so `chrome://gpu` is
  served), checks the backend that actually ran (the `chrome://gpu` GL_RENDERER and Display type lines and the WebGL
  renderer string; WARP is refused when D3D11 is asked), times the link beside the page (KHR_parallel_shader_compile)
  and the first frame, reads back fixed synthetic frames (a hash over all frames, three samples of the first), and
  prints the expanded-size proxy. `--compare <ref>` runs a git ref's shaders beside the working tree's; `--png` saves
  the frames.
- The proxy, calibrated on the hotfix's D3D11 numbers: loops of ≤ 6 constant iterations unrolled, every call inlined;
  seconds ≈ e^-15.99 · tokens^1.736; **2 s ≈ 14.9k tokens**, target 10k (the fit scatters about ×3).
- Baseline (container, SwiftShader, before any change):

| program | source | proxy | link | first frame (SwiftShader's compile) | readback |
|---|---|---|---|---|---|
| composed scene (b) | 61.0 KB | 1931k tok (~9300 s) | 0.04 s | 10.8 s | 7d312edf |
| sketch (b) | same program | 1931k | 0.04 s | 7.3 s | 5d5fa1d6 |
| battle top-down | 37.3 KB | 60.4k (~23 s) | 0.02 s | 2.8 s | d692d4e3 |
| battle room | 21.7 KB | 45.3k (~14 s) | 0.01 s | 2.7 s | 9a5eec59 |
| region | 35.2 KB | 125.5k (~81 s) | 0.02 s | 3.8 s | 86678260 |
| town | same program | 125.5k | 0.02 s | 3.0 s | dd9c959f |
| painted scene (a) | same source | 3.0k (~0.1 s) | 0.01 s | 0.04 s | bea5e412 |
| map painting pass | 1.9 KB | 0.7k | 0.00 s | 0.03 s | c9d7634c |
| blit | 0.5 KB | 0.2k | 0.00 s | 0.04 s | c3c5d29f |

## Part 2 — the diet (done)

Every step kept the container's readback hash bit for bit (SwiftShader); the proxy after each:

- Shared (`glsl.ts`, `effects-glsl.ts`): `ROLL`, an opaque zero each program defines from a uniform, so a loop bounded by
  `N + ROLL` stays a loop; fbm's octaves, the burst's noise, lightning's jag, steel's sparks and a missile's trail
  noise in rolled loops; noise's four corner hashes in a loop; material()'s grain and hashes in short loops; `figure2Rolled` draws the 2× figure's outline in one loop of five; the effects' colours as
  tables (`FX_LIGHT`, `FX_MOTE`).
- Scene (b) and the sketch (`scene-shader.ts`, `shapes-glsl.ts`): a shape names its material (tM …) and the caller
  evaluates `material()` once after the outline taps; the flames are computed once (`flamesAt`) before the drawing;
  `drawProp` / `drawShape` one body each; the taps (6), the base fbm (3), the flames (2) and the shapes' short loops
  rolled; the base's noise and two shared hashes once; three nested breaks removed. 1931k → 28.9k tokens.
- Battle (`battle-shader.ts`): one `surface()` (a cell names its surface and factors), one `fxBurst`, one `fxLight`,
  the figure's outline in a loop, the field's noise in one loop of three, the light's corners and the outlines'
  neighbours and the rubble's hashes read once. 60.4k → 13.0k.
- Region and town (`region-shader.ts`): the outline taps rolled; the sketch and the live map share one marks loop, so
  `thing()` and `icon()` are each in the program once; a thing's houses are a table of twenty tested in one loop; the
  land and its sketch share one weighing and one fbm loop; the river, shore, town edge and fog share another; the party
  once. 125.5k → 12.7k.
- Room: its fragment is in `effects-room.ts`, outside this stage's files. The shared code took it 45.3k → 21.6k; the
  rest is `docs/runs/shader-diet-1-room.patch` (one `fxAt`, one `fxBurst`, the figure's outline rolled, no nested
  break): 7.8k, same pixels — not applied here.
- No passes: they are the renderers' work (VIEWS_1's files). See the report's «Needs the owner».
- `gl-check`: a farm joins the town's frames (its two houses were not covered; the hotfix and this branch both read
  043cb02f with it); `nestedBreaks()` and `callSites()` for the tests; a compile error shows the shader's own log.

## Part 3 — the check (done)

- `tests/shader-diet-1.test.mjs`: the budget by the proxy, rolled loops, no nested break, one call site, the house
  table. `tests/engine-2d-3b.test.mjs`: two assertions on the battle's text follow the diet.
- The before/after table, the suite, typecheck, lint and build: in the report.
