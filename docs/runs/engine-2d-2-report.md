# ENGINE_2D_2 — the paint: style, sketch → painting, tiles, sounds — report

- **Shapes drawn: yes** — 24 shape words (`SheetFeature.shape`), each drawn by scene (b) from procedural parts; the headframe is a timber tower with its sheave wheel, the ford is water over stones with stakes; the 20 (b) states re-shot.
- **Style chosen: yes** — candidate a of three (FLUX.2 [pro]), `public/preview/live2d/greywater/style.jpg`; the owner may swap (below).
- **Sketch → painting, max displacement (median): Nano Banana Pro — scenes 28–100 % (1.7–22 %), region map 5.4 % (3.0 %); FLUX.2 [pro] — scenes 100 % everywhere (20–100 %), region 34 % (34 %).** A max of 100 means one feature lost; the planner's «< 5 % scenes, < 3 % maps» was not reached (the check's own error on a sketch is 0.2–5 %).
- **Inpaint patch kept the rest: yes once pasted back (0 % changed outside the patch); the model's own picture moved 1.1 % of the pixels outside it** (mean change 1.41 %; the planner's guess was within 1 %).
- **Tiles on: yes** — eight theme atlases (632 KB), the battle shader samples them; light, sight, fire, the lamp and water's motion stay procedural; the seven ENGINE_2D_0 rounds re-shot, formula vs tiles.
- **Sounds on: yes** — 15 clips (1.9 MB): a looping bed and two spots per place kind, volume by weather, a spot on hover, a mute button, nothing before a click; headless check 12/12.

Branch **`claude/engine-2d-2`** from `origin/claude/engine-2d-1` (94cdbd0c); 2026-12-01; one session. Commits: Part 1
cb0e09a2 · Part 2 c268f56c · Part 3 b403ad53 · Part 4 01052330 · Part 5 f154b860 · Part 6 (this report). Progress log:
`docs/runs/engine-2d-2-progress.md`. Nothing to `main`. **No DM call, no video.** Synthetic fixtures only (the
Greywater polygon). Nothing from any third-party engine, demo or asset/sound pack.

## Money — the ledger (`docs/runs/engine-2d-2-ledger.json`, one line per paid call)

**Ledger total: $3.715492 of the $30 ceiling** (guard $28; no 402). 130 lines: 128 calls done, 2 refused by fal at
submit ($0: the vision endpoint requires reasoning on — fixed). Costs are fal's own (`usage.cost` in the vision reply)
or fal's listed price × units counted high (each picture in and out rounded up to whole megapixels).
**fal balance (fal's `billing/user_balance` for this key): before $51.39322366, after $47.94773166 — $3.4455 spent**,
under the ledger's high count.

| endpoint | calls | $ | what for |
|---|---|---|---|
| `fal-ai/flux-2-pro` | 2 | 0.06 | style candidates a, b |
| `fal-ai/nano-banana-pro` | 1 | 0.15 | style candidate c |
| `fal-ai/flux-2-pro/edit` | 9 | 0.81 | 5 places + v0 of the mine + 3 maps |
| `fal-ai/nano-banana-pro/edit` | 9 | 1.35 | 5 places + 3 maps + the inpaint patch |
| `fal-ai/flux-2/flash/edit` | 61 | 0.64 | the guidance sweep (3), maps at g4 (3), tile textures (6 v1 + 49 v2) |
| `openrouter/router/vision` (Claude Sonnet 5.5) | 33 (31 done) | 0.39 | the scene check: 8 sketches + 23 paintings |
| `elevenlabs/sound-effects/v3` | 15 | 0.32 | 5 beds × 24 s + 10 spots × 4 s |

`FAL_KEY` is not set by that name here: the cloud environment holds the fal key as `APP_FAL_KEY` (docs/CLOUD.md). The
session's fal scripts got it as `FAL_KEY` in their own process; every app, build, test and browser process ran with all
`APP_*` and `*_KEY` removed; `.env.local` was never written.

## Licence lines (read on each model's fal page and quoted before its first call)

fal's Terms (2026-09-08, read 2026-12-01): no IP claimed in Output Content, not warranted original; «personal or
internal business use»; no clause on redistribution. Every generated file in the repository has a `NOTICE.md` beside it.

| model (fal endpoint) | the line |
|---|---|
| FLUX.2 [pro] (`fal-ai/flux-2-pro`) | «Commercial use» (page badge); «production-optimized pipeline, commercial use. $0.03/MP» |
| FLUX.2 [pro] edit (`fal-ai/flux-2-pro/edit`) | «Commercial use» (badge); «Production-grade editing without configuration. $0.03/first megapixel. Commercial use.» |
| FLUX.2 [flash] edit (`fal-ai/flux-2/flash/edit`) | «Commercial use» (badge; licenseType "commercial") |
| Nano Banana Pro (`fal-ai/nano-banana-pro`) | «License: Commercial use enabled through fal.ai» |
| Nano Banana Pro edit (`fal-ai/nano-banana-pro/edit`) | «License: Commercial use permitted»; «SynthID digital watermarking on all outputs» |
| OpenRouter [Vision] (`openrouter/router/vision`) | «Commercial use» (badge); billed by fal at the provider's token price |
| ElevenLabs Sound Effects v3 (`elevenlabs/sound-effects/v3`) | «Commercial use» (badge); «…with optional seamless looping» |

## Screenshots and sheets (`docs/runs/engine-2d-2/`)

| what | files |
|---|---|
| **Per place, a row: (a) old painting · (b) with shapes · the sketch · (b)→painting + (a) layer (Nano Banana Pro) · the same (FLUX.2 [pro])** | **`rows/row-<place>.jpg`**, all five: **`rows/rows-all.jpg`** |
| Scene (b) with shapes, 20 states, desktop and phone | `scene-b-<place>-<time>-<weather>-<device>.jpg`; `scene-b-sheet-<device>.jpg` |
| All 24 shapes (gallery, `?set=shapes`) | `shapes-shapes-<yard\|inside\|open>-<device>.jpg`; `shapes-sheet-<device>.jpg` |
| Style candidates | `style/style-candidates.jpg` (a, b, c raw beside it) |
| The sketches (5 places, 3 maps, the region with a fifth mark) | `sketch/*-sketch.png` (1280 × 720 sent), `*-sketch-320.png`, `positions.json`, `marks.json` |
| All paintings, the measure | `paint/*.jpg`, `paint/measure.md`, `paint/results.json` (each check's items) |
| Maps: sketch · FLUX.2 [pro] · Nano Banana Pro · FLUX.2 [flash] g4 | `rows/maps-<region\|town-reach\|town-greywater>.jpg` |
| The guidance sweep | `rows/sweep-mine.jpg` |
| The inpaint case | `rows/inpaint.jpg`, `paint/inpaint-region-nano-nano-{input.png,diff.png,composite.jpg}` |
| Scene (a) over the paintings, 20 states (Nano Banana Pro) and 5 (FLUX.2 [pro]), desktop and phone | `painted-nano-*`, `painted-flux-*`, their sheets |
| Battle map, the seven rounds, formula vs tiles, desktop and phone | `battle-formula-*`, `battle-tiles-*`; **`rows/battle-formula-vs-tiles-<device>.jpg`**; atlases: `tiles/atlases.jpg` |
| Sounds | `sounds/spectrograms.jpg`; `sound-check.json` / `.jpg` |
| Headless checks | `checks/<route>-check.json`, `checks/engine-2d-0-gl/` |

## What was measured (Part 3)

The measure is the existing scene check (`checkRequest` / `parseCheckReply`, every feature asked for) on Claude Sonnet
5.5 through fal: per feature the distance between where the check finds it and where the sketch put it (known by
construction), in % of the picture; a feature it does not find counts 100. Run on each sketch too — the instrument's own
error. Each cell: max / median / lost.

| place | the sketch itself | FLUX.2 [pro] edit | Nano Banana Pro edit | FLUX.2 [flash] edit, g4 |
|---|---|---|---|---|
| mine | 100 / 3.5 / 1 of 7 | 100 / 37.5 / 3 | **28.3 / 4.0 / 0** | 31.1 / 4.3 / 0 |
| village | 100 / 100 / 4 of 7 | 100 / 43.7 / 2 | 100 / 20.8 / 2 | — |
| road | 100 / 3.4 / 1 of 7 | 100 / 32.6 / 1 | **33.6 / 10.5 / 0** | — |
| inn | 100 / 2.7 / 1 of 7 | 100 / 20.4 / 1 | 100 / 22.4 / 1 | — |
| hall | 100 / 0.7 / 1 of 7 | 100 / 100 / 4 | **100 / 1.7 / 1** | — |
| region map | 100 / 100 / 4 of 4 | 34 / 33.6 / 0 | **5.4 / 3.0 / 0** | 100 / 31.4 / 1 |
| Vell's Reach (town) | 100 / 100 / 6 of 6 | 79.8 / 41.5 / 0 | 100 / 100 / 3 | 100 / 50.1 / 1 |
| Greywater (town) | 0.3 / 0.1 / 0 of 4 | 75.7 / 72.0 / 0 | 36.0 / 1.0 / 0 | 100 / 79.7 / 1 |

- **Strength sweep** (no FLUX.2 edit endpoint has a strength field; `guidance_scale` on FLUX.2 [flash] edit, the mine):
  1 → 44.5 / 4.2 / 0 lost; 4 → 31.1 / 4.3 / 0; 10 → 100 / 32.1 / 2 lost. Fidelity breaks between 4 and 10.
- **Read with care.** On scene sketches the check finds 6 of 7 things within 0.2–5 %, but it misses the moor's cairns,
  the village's flat stalls and well, a barrel, a chest — so some «lost» on paintings is the check's. On two of three map
  sketches it recognised no glyph as a named place (a painted map carries no names; same-kind marks are matched to the
  known places for the least total distance — no call): the town numbers say little.
- What the pictures show (rows): Nano Banana Pro keeps the layout — the road's ford, stakes and charred piles, the hall's
  gate, stair, rack, brazier and chest land where the sketch put them; it leaves the mine's rock-face band unpainted
  (flat grey) and adds stalls in the village. FLUX.2 [pro] reframes and adds: rails at the mine (the sheet's «never»),
  fake lettering on the hall wall, a letterboxed inn. FLUX.2 [flash] (cheaper, $0.015) keeps the mine's things at
  guidance ≤ 4 but also drew rails.
- **Adding a place without a redraw**: fal has no FLUX.2 or Nano Banana inpaint endpoint, so the brief's fallback — the
  painted region with the patch round a fifth mark («the Cairn») replaced by the sketch's patch and outlined (the mask
  baked in), on the edit endpoint. A cairn was painted in place; outside the patch 1.1 % of pixels changed by > 16
  levels (mean 1.41 %); the patch pasted back into the untouched painting leaves the rest byte-identical.
- **Scene (a) over the paintings**: the hotspots at the sketch's coordinates (no locator call), light, weather, the
  people's marks on top — `?set=painted&model=nano|flux`; the check 9/9.

## Needs the owner

1. **The style pick** (`style/style-candidates.jpg`): the session chose **a** (brushwork, heather palette, moor, ford,
   headframe; a faux signature cropped). b is softer and more photographic; c is a captioned «style sheet» with people —
   usable only cropped to its map panel.
2. **Which model paints truer: Nano Banana Pro** — by the measure and by eye (and on the region map: 5.4 % max). It costs
   $0.15 a picture against $0.09 (FLUX.2 [pro]) or $0.015 (FLUX.2 [flash], which kept the mine's layout at guidance ≤ 4
   but adds what it likes). Its outputs carry Google's SynthID watermark (invisible).
3. **Does the painted (b) beat the old (a), per place** (`rows/row-<place>.jpg`) — the session's view:
   - **Road — painted (b), narrowly.** Both have the ford, the stakes and the charred piles; the painted one is the moor
     of the records (heather, a peaty stream, the road over it) with each thing at the sketch's spot, the old one a broad
     sunny river with trees.
   - **Hall — painted (b) for truth, old (a) for drama.** Every thing in its place, a courtyard from above; the old gate
     view is the better picture.
   - **Mine — painted (b), once redone.** Headframe, mouth, heap, cart, shed and fence in place, but the rock-face band was
     left as the flat sketch and a second mouth was painted: one more call with «paint the hillside behind» would do.
   - **Inn — even.** The painted room is tidy and true (counter, hearth, stairs, chandelier); the old one is warmer.
   - **Village — old (a).** The old market is alive; the painted one added stalls and lost the reeve's door in the check.
4. **The bookkeeper lines a later stage must add** (the bookkeeper was not touched): for the place the scene is in,
   `weather: <clear|overcast|rain|snow|fog>`, `state: <feature key>: <open|closed|lit|unlit|burning|broken>`,
   `shape: <feature key>: <one of the 24>` — parsed by the same parsers (Russian words map to the enum, anything else is
   dropped), written to the sheet as the model's, never over a value the owner set (`ownerSet`), bumping the sheet's
   revision so the scene state's key changes.
5. **By ear**: the 15 sounds (`public/preview/live2d/sounds/`) — not heard here; levels evened by measurement only.
6. The tiles: the ford's ground tile reads paler and plainer than the formula; the lair's cave stone reads as painted
   rock (`rows/battle-formula-vs-tiles-desktop.jpg`) — keep, or ask for darker/varied ground?

## What was built where

- **Part 1:** `src/lib/live2d/contracts.ts` (`FeatureShape`, `FEATURE_SHAPES`, `featureShapeOf`, `sceneWeatherOf`, the
  Russian word maps, `SheetOwnerSet`), `src/lib/live2d/scene.ts` (the sheet writer asks for `shape` and `weather`;
  `ownerMarks`, `ownerSheet`, `keepOwnerValues`), `src/lib/live2d/server/scenes.ts` (the owner's save marks its values; a
  model's later sheet keeps them), the sheet editor's shape select (`live2d-screen.tsx`), `EngineSceneFeature.shape`,
  `src/lib/live2d-gl/shapes-glsl.ts` (the 24 drawings), `scene-compose.ts` (`shapeBox`, the ford's stream, back to
  front), `themes.ts` (`tower` style), the fixture's shapes, the gallery `?set=shapes`.
- **Part 2:** `scripts/engine/fal-ledger.mjs` (every paid call: key, licence gate, guard, ledger, 402 stop, balance),
  `scripts/engine/engine-2d-2-style.mjs`.
- **Part 3:** the `sketch` flag (`scene-shader.ts`, `scene-renderer.ts` `sketchPositions`, `region-shader.ts`,
  `region-renderer.ts`), `/preview/live2d/sketch` + `sketch-export.tsx`, `scripts/engine/engine-2d-2-{sketches,paint,
  measure}.mjs`, `patch-tools.py`, `paintedSceneStates` + `?set=painted`.
- **Part 4:** `scripts/engine/engine-2d-2-tiles.{mjs,py}`, `public/preview/live2d/tiles/`, `battle-shader.ts`
  (`surface()`), `battle-renderer.ts` (the atlas on unit 1, `tileAtlasUrl`), `EngineBattleState.tiles` (optional),
  `/preview/live2d/gl?tiles=1`.
- **Part 5:** `scripts/engine/engine-2d-2-sounds.mjs`, `public/preview/live2d/sounds/`, `src/lib/live2d-gl/sounds.ts`,
  `src/components/live2d/engine/scene-sound.tsx` (in the scene host), `scripts/engine/check-scene-sound.mjs`.
- **Part 6:** `tests/engine-2d-2.test.mjs` (9), the two new routes in `scripts/engine/check-gl-screens.mjs`.

## Measures (production `next start`, headless Chromium, this container — software GL)

| route | cold, to first drawn state (2 runs) | on the wire (cold) | headless check |
|---|---|---|---|
| scene (a) | 0.74 / 0.75 s | 0.86 MB, 44 req | 9/9 |
| scene (b) | 8.68 / 9.23 s | 0.69 MB, 43 req | 9/9 |
| region map | 1.94 / 1.94 s | 0.67 MB, 42 req | 10/10 |
| battle map | 1.41 / 1.38 s | 0.66 MB, 41 req | 9/9 |
| **scene (a) over the paintings** (new) | 0.81 / 0.75 s | 0.83 MB, 44 req | 9/9 |
| **battle map with tiles** (new) | 1.40 / 1.60 s | 0.74 MB, 42 req (the 79 KB atlas) | 9/9 |

**Scene (b)'s first draw doubled** under software GL (ENGINE_2D_1: 4.3–4.5 s): the 24 shapes make its fragment shader
larger, and software GL compiles it on the first draw (compile + link alone: 46 ms; the first draw ≈ 3 s on a tiny
canvas). A real GPU compiles it in milliseconds; a real phone was not available. Renderer chunks (production build,
gzip -9): scene **62.4 KB raw / 18.1 KB gzip** (was 48.2 / 16.3), region **39.3 / 14.0** (was 35.6 / 13.1), battle **32.3 /
12.1** (was 30.1 / 11.3); the scene host with the sound player 39.0 / 14.0. 0 off-site requests on every route.

## Verification

- `pnpm typecheck` ✓ · `pnpm lint --max-warnings 0` ✓ · `pnpm build` ✓ (the new routes `sketch`, `scene-gl?set=painted`,
  `gl?tiles=1`: **404 without `LIVE2D_ENGINE_PREVIEW=1`**, checked on `next start`).
- `tests/engine-2d-2.test.mjs` **9/9** (parsing of `shape` and `weather`, the owner's authority, shapes in the composition
  and the shader, the sketch mode and its positions, the tile shader and atlases, the sounds, the ledger) ·
  `tests/engine-2d-1.test.mjs` 12/12 · `tests/engine-2d-0.test.mjs` 5/5 · the live2d and scene tests 70/70 (Part 1).
- Headless checks on `next start` (`checks/*-check.json`): scene (a) **9/9**, scene (b) **9/9**, region **10/10**,
  battle **9/9**, scene (a) over the paintings **9/9**, battle with tiles **9/9**; ENGINE_2D_0's own battle check **4/4**;
  the sound check **12/12**. 0 off-site requests, 0 page errors.
- Full suite (`node --test --test-concurrency=2 tests/*.test.mjs`, one fresh run, keys removed): **3,171 tests — 3,141
  pass, 28 skip, 2 fail, 0 cancelled.** Both fails were this stage's, in `tests/fix-s3-accept-b.test.mjs`, which pins two
  texts Part 1 had changed: the sheet prompt's language sentence (the shape/weather clause had been appended to it; now
  its own sentence) and the redraw's save line (`sheet: written.sheet`; the owner's values are now merged into
  `written.sheet` the line before). Fixed in the code, not the test; that file with the engine and live2d tests re-ran
  **69/69**, typecheck, zero-warning lint and the build green. The full suite was not run a second time. ENGINE_2D_1's
  two git-history fails and three cancellations did not recur here (the clone has its full history).
- Not verified: a real phone or a real GPU (all of the above is headless Chromium with software GL here); the sheet
  editor's shape select in the live game screen (typecheck and lint only); how the sounds sound.

## Recorded slips

- The Part 3 commit message says «ledger: $3.37 so far»; it was $2.85 at that commit (the ledger file is right).
- The first FLUX painting of the mine was made with a prompt without the sheet's «never» list (it drew rails): kept as
  `paint/mine-flux-v0.jpg`; the «never» list and «no signature» were added for all ten.
- Tile textures v1 (6, the ford) passed the whole style picture and painted its river into them; kept in `tiles/raw/`;
  v2 used a swatch of it. One v2 water tile (the ford's) drew a river again and was asked again («… water surface»).
- While writing Part 4, a stray `import()` of the tile script re-ran it in a shell without `FAL_KEY`: every texture was
  on disk, so it made no call (the ledger is unchanged: 115 lines before and after).
