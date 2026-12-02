# ENGINE_2D_3A — obedience: the painting keeps every mark, and a fresh campaign proves it — report

- **Ruler's error on sketches: 98.1 % and, run again, 96.3 % of the sketches' own things found** (53 and 52 of 54 on ENGINE_2D_2's nine sketches; the target was ≥ 95 %). On this stage's sketches: 47 of 49 (Greywater), 51 of 57 (the fresh coast campaign: maps 20/20, scenes 31/37 — the thin ones, below).
- **Best painter (Nano Banana Pro) on scenes: median 2 %, max 100 %, 3 lost + 4 something-else of 35 things** (Greywater; 0 of 5 scenes within the target); fresh coast: median 2.8 %, 4 lost + 5 other of 37 (2 of 6 within). **The canny painter could not be run**: FLUX.1 [pro] Canny is gone from fal and fal's live canny endpoint ignores its control image — FLUX.2 [flash] edit stood in.
- **On maps: median 1.3 %, max 100 %, 0 lost + 1 other of 14** (Greywater; the region max 0.1 % and Greywater max 2.7 % within the target, Vell's Reach one thing off); fresh coast: median 1.4 %, 0 lost + 4 other of 20 (the region within the target, max 2.7 %).
- **Detail pass kept: yes on Greywater** (2752 × 1536; max 2.6 %, median 1.6 %, 0 lost — median +0.1 %); **not on Vell's Reach** (the base painting's one miss stays, so max 100).
- **Fresh campaign painted: yes** — «the Saltreach» (coast): its look picked from three, 6 scenes + the region + 2 towns on Nano Banana Pro under the ruler; 4 of its 16 roles fell to `other`.

Branch **`claude/engine-2d-3a`** from `origin/claude/engine-2d-2` (ce66cce7, which carries `docs/runs/engine-2d-2-report.md`);
2026-12-01/02; one session. Commits: Part 1 b7e336d6 · Part 2 ef3daf82 · Part 3 34d98e4e · Part 4 (this report). Progress
log with every step and finding: `docs/runs/engine-2d-3a-progress.md`. Nothing to `main`. **No DM call, no video.**
Synthetic fixtures only (Greywater; the new coast campaign). Nothing from any third-party engine, demo or asset pack.
ENGINE_2D_3B's files (battle, figures, tiles) were not touched.

## Money — the ledger (`docs/runs/engine-2d-3a-ledger.json`, one line per paid call)

**Ledger total: $5.086112 of the $15 ceiling** (guard $13; no 402). 190 lines: 186 calls done, 3 refused by FLUX.2 [pro]'s
content checker at no charge, 1 correction line. Costs are fal's own (`usage.cost` in the vision reply) or fal's listed
price × units counted high. By part (line ranges): Part 1 $1.00 (lines 1–98) · Part 2 $2.31 (99–152) · Part 3 $1.78
(153–190). **fal balance for this key: $47.94773166 before, $38.14075766 after (−$9.81)** — ENGINE_2D_3B spends from the
same key in parallel, so the balance is not this stage's alone (and fal bills the vision calls in whole $0.01 units).

| endpoint | calls | $ | what for |
|---|---|---|---|
| `openrouter/router/vision` (Claude Sonnet 5.5) | 144 | 1.511 | the ruler — Part 1: 98 (five versions on the bare sketches, two repeat passes, the 24 old paintings); Part 2: 28; Part 3: 18 |
| `fal-ai/nano-banana-pro/edit` | 21 | 3.150 | 8 Greywater pictures + the tick test + Vell's Reach v2 + 2 detail passes + 9 coast pictures |
| `fal-ai/flux-2/flash/edit` | 8 | 0.120 | the second painter, 8 Greywater pictures |
| `fal-ai/flux-2-pro` | 11 (3 refused) | 0.240 | the look prompt's tests (5 passed), the coast's three looks |
| `fal-ai/z-image/turbo/controlnet` | 5 + 1 correction | 0.065 | the canny painter's tests (it ignores its control image) |

`FAL_KEY` is held by the cloud environment as `APP_FAL_KEY`; the session's fal scripts got it as `FAL_KEY` in their own
process; every app, build, test and browser process ran with all `APP_*` and `*_KEY` removed; `.env.local` was never written.

## Licence lines (quoted before each model's first call; in the ledger at that call)

| model (fal endpoint) | the line |
|---|---|
| OpenRouter [Vision] (`openrouter/router/vision`) | «Commercial use» (page badge); billed by fal at the provider's token price |
| Nano Banana Pro edit (`fal-ai/nano-banana-pro/edit`) | «License: Commercial use permitted»; «SynthID digital watermarking on all outputs» |
| FLUX.2 [flash] edit (`fal-ai/flux-2/flash/edit`) | «Commercial use» (page badge; licenseType "commercial") |
| FLUX.2 [pro] (`fal-ai/flux-2-pro`) | «Commercial use» (page badge) |
| Z-Image Turbo ControlNet (`fal-ai/z-image/turbo/controlnet`) | «License: Commercial use permitted»; «$0.0065 per megapixel» (read 2026-12-01) |
| FLUX.1 [pro] Canny (`fal-ai/flux-pro/v1/canny`) | **none: no page (404), no metadata, no listed price — not called** |

NOTICE beside every generated file: `docs/runs/engine-2d-3a/paint/NOTICE.md`, `docs/runs/engine-2d-3a/coast/paint/NOTICE.md`,
`public/preview/live2d/coast/NOTICE.md`.

## Part 1 — the ruler (`src/lib/live2d-gl/sketch-ruler.ts`)

Per thing, at the point the sketch put it: «is there a <outline word> <name>? yes / no / other», the whole picture plus a
crop of 48 art pixels (15 % of the width) centred on the point; one call per picture. A «yes» also says where in the crop
the thing's centre is (the displacement); a «no» is lost; «other» is logged with what was seen. Five prompt/crop versions
were needed before both passes cleared 95 % (progress log). **Table: the old search check beside the ruler**, every
ENGINE_2D_2 picture — `docs/runs/engine-2d-3a/ruler/table-2d2.md` (in full there); the gist:

| picture | old search check: max / median / lost | ruler: max / median / lost + other |
|---|---|---|
| the bare sketches | 18 of 49 lost on the 8 it measured (the checker's own error) | **53 of 54 found on 9, max 4 % but for the road's east exit** |
| region — Nano Banana Pro | 5.4 / 3 / 0 of 4 | 2 / 0.1 / 0 + 0 of 4 |
| Vell's Reach — Nano Banana Pro | 100 / 100 / 3 of 6 | 1.4 / 0.5 / 0 + 0 of 6 |
| Greywater — Nano Banana Pro | 36 / 1 / 0 of 4 | 1.9 / 1.3 / 0 + 0 of 4 |
| mine — Nano Banana Pro | 28.3 / 4 / 0 of 7 | 5.4 / 1.3 / 0 + 0 of 7 |
| inn — Nano Banana Pro | 100 / 22.4 / 1 of 7 | 100 / 100 / 3 + 2 of 7 |
| town maps — FLUX.2 [pro] | 75.7–79.8 / 41.5–72 / 0 | 100 / 1.3–100 / 0–1 + 0–3 |

Read: the ruler cut the «lost» column on the maps to zero where the old checker could not tell a painted map's places
apart; on some scenes it loses *more*, because a thing moved farther than the crop is now lost instead of «found 22 %
away» (Nano's inn moved the door, the counter and the stairs).

## Part 2 — things, not glyphs; places inside; the obedience prompt

- **Map things** (`region-things.ts` + `region-shader.ts`): roofs by size, headframe + heap, signpost, inn with its yard,
  walled court, temple with its tower, bridge over water, cairn — and from Part 3 twelve more. Each has a 1-px magenta
  corner tick for the read-back: **all 34 things on the six maps drawn read back at 0 px**; **no painter drew a tick**.
- **Town layout** (`townLayout`, `region-state.ts`): places at street nodes inside the built-up area, the square first,
  by the prep's where words; only gate / bridge / quay / mill at the rim; 26 px apart and clear of the ways out.
- **The prompt**: style words, the sheet (or each map place's look words) with each thing's place in words, the «never»
  list, «Nothing moves, nothing is added, nothing is removed. These are buildings and things, not symbols», no
  text/legend/signature; maps «seen from straight above … no horizon» and «keep the scale and the frame».
- **Second table: the new sketches under the ruler** (`docs/runs/engine-2d-3a/paint/measure.md`):

| picture | the sketch itself | Nano Banana Pro | FLUX.2 [flash] edit g4 |
|---|---|---|---|
| mine | 4 / 2.7 / 0 + 0 of 7 ✓ | 100 / 4 / 1 + 2 of 7 | 100 / 3.2 / 1 + 0 of 7 |
| village | 2.7 / 1.3 / 0 + 0 of 7 ✓ | 100 / 2.7 / 1 + 0 of 7 | 100 / 1.3 / 1 + 1 of 7 |
| road | 100 / 2.7 / 0 + 2 of 7 | 100 / 1.5 / 1 + 0 of 7 | 100 / 2.7 / 2 + 0 of 7 |
| inn | 2.7 / 0.8 / 0 + 0 of 7 ✓ | 100 / 2 / 0 + 1 of 7 | 100 / 100 / 4 + 0 of 7 |
| hall | 1.6 / 0 / 0 + 0 of 7 ✓ | 100 / 0.8 / 0 + 1 of 7 | 2.7 / 1.3 / 0 + 0 of 7 ✓ |
| region (map) | 0.6 / 0.2 / 0 + 0 of 4 ✓ | **0.1 / 0 / 0 + 0 of 4 ✓** | 1.4 / 0 / 0 + 0 of 4 ✓ |
| Vell's Reach (map) | 1.4 / 0.3 / 0 + 0 of 6 ✓ | 100 / 100 / 0 + 4 of 6 → **v2: 100 / 1.3 / 0 + 1 of 6** | 100 / 1.3 / 0 + 2 of 6 |
| Greywater (map) | 1.6 / 1.4 / 0 + 0 of 4 ✓ | **2.7 / 1.5 / 0 + 0 of 4 ✓** → detail 2.6 / 1.6 / 0 ✓ | 100 / 100 / 0 + 2 of 4 |

Cells: max / median displacement in % / lost + other, of the things; ✓ = within the recorded target (max ≤ 10 %, median ≤ 3 %, nothing lost or other).

- **The third painter.** `fal-ai/flux-pro/v1/canny` has no page, metadata or price on fal (404), so by the licence rule it
  was not called. The live fal-hosted canny painter, `fal-ai/z-image/turbo/controlnet`, **ignores its control image**:
  with fal's canny preprocessing (control 0.75 and 1.0), with our own high-contrast edge map (the brief's fallback), and
  with the *inn's* edge map under the *mine's* prompt (as a data URI and as a fal-storage URL) it painted the same picture
  (`paint/mine-canny*.jpg`, `paint/control-test-*.jpg`). The remaining canny route on fal needs third-party FLUX.1 [dev]
  ControlNet weights named by a Hugging Face path — not taken. **FLUX.2 [flash] edit (guidance 4) stood in**: it holds
  the hall and the maps' frame but drew a woman behind the inn's counter, «NORTH TRAIL» lettering and rails.

## Part 3 — any campaign, same package

- **The kind map** — 21 kinds, each with record words, a scene theme and a map thing: `docs/runs/engine-2d-3a/kind-map.md`
  (written from the code). The head noun decides; a trade-building head noun («office», «house», …) lets only a building
  kind decide («mine office» → other, «manor house» → hall); unknown words → `other` (grey theme, a cairn).
- **«The look of this world»** in the wizard's DM step and in Settings → World style: the owner's words → three FLUX.2
  [pro] pictures (server-side `FAL_KEY`, stored in the campaign's media) → the pick becomes the campaign's active style.
  The preview check (no request sent): **22/22**, `docs/runs/engine-2d-3a/look/`.
- **The fresh campaign** «the Saltreach» (`src/lib/ui/preview/coast-fixture.ts`): a harbour town, a fishing village in a
  cove, a forest road, a ruined watchtower, a smugglers' camp, a sea cave; ten places inside the two settlements. Its
  look: `public/preview/live2d/coast/look-candidates.jpg` (the session picked **a**). Measure:
  `docs/runs/engine-2d-3a/coast/paint/measure.md`.
  - **Fell to `other`:** «harbourmaster's house», «net loft», «smokehouse», «boat slipway» — the words the map must learn.
    «ruined watchtower» is a `tower`: the map draws a whole tower (Nano painted it ruined from the look words).
  - **Thin sketches:** no sea anywhere — the renderer's terrain words (moor, hills, river, forest, road) have no coast,
    bay, shore, dunes or marsh, so the coast region is green land with a river; the harbour street has no water; an
    upturned boat (no shape word) is a small crate; a well, a net rack, a bell frame and a beacon read as a box, a fence,
    a tower and a stool. The ruler finds 31 of 37 things on the six scene sketches themselves.
  - **Style drift:** one grey watercolour across all nine; the cave came back framed like a book plate (the words say
    «plates in an old travel book»); the maps run warmer than the scenes.

## The rows and screenshots (`docs/runs/engine-2d-3a/`)

| what | files |
|---|---|
| **Per place: (a) old painting · (b) · the sketch · Nano Banana Pro · FLUX.2 [flash] (+ the canny attempt on the mine), each painting ringed at the sketch's points (green there, orange something else, red nothing)** | **`rows/row-<place>.jpg`**, all five `rows/rows-all.jpg` |
| Maps: old sketch · old Nano · new sketch · Nano · FLUX.2 [flash] (+ v2, detail) | **`rows/maps-<region\|town-reach\|town-greywater>.jpg`** |
| The fresh campaign: sketch · Nano per place and map | **`coast/rows/row-<id>.jpg`**, `coast/rows/rows-all.jpg` |
| The fresh campaign live in our renderer: scenes (a) over the paintings, (b) composed; region and towns; desktop and phone | `coast/screens/*` (sheets `coast-scene-a-sheet-*`, `coast-scene-b-sheet-*`, `coast-map-sheet-*`) |
| The look step (wizard preview), desktop and phone | `look/look-step-*.jpg` |
| The ruler's crops per picture | `ruler/crops/<tag>.jpg`; every answer `ruler/results.json` |
| Sketches with ticks and the read-back | `sketch/`, `coast/sketch/` (`*-ticks-320.png`, `readback.json`) |
| Headless checks | `checks/*-check.json` and their screenshots |

## Needs the owner

1. **The painted layer is not in the game yet.** The sketch → painting → ruler chain runs on the preview pages only
   (synthetic campaigns). Your play on this branch (`docs/PLAY_PAINTED_PROMPT.md`) shows the new look step and every
   picture in the look you pick; step 6 of that prompt shows the obedient layer on the coast campaign beside it. Wiring it
   into play is the next stage's work.
2. **The look step's wording** (wizard step 4 and Settings): heading «The look of this world» / «Облик этого мира»; «Say in
   your own words how this world looks: the land, the light, the weather, the manner of painting. Three pictures are drawn
   from the words (about $0.09); pick the one that fits — every picture of this campaign follows it. You can change it
   later in Settings → World style.»; buttons «Draw three looks», «Use this look». Change any word you like.
3. **The fresh campaign's pictures** (`coast/rows/rows-all.jpg`, `coast/screens/`) and the coast's look pick (a).
4. **The second painter**: accept FLUX.2 [flash] as the cheap second painter, or name another canny route (the FLUX.1
   [dev] ControlNet on fal needs third-party weights).

## What still moves (not solved here)

- Nano Banana Pro still moves single things in rooms (the inn's door to a window, the mine's mouth and cart) and adds
  land (tracks, woods, a coastline); the maps hold, the scenes mostly do not reach the target.
- The ruler is literal and varies run to run (52–53 of 54 on the same sketches); things the sketch draws thinly (exits as
  marker stones, a boat as a crate) are where it and the painter disagree.
- The map thing loses to the look words when they disagree (a harbourmaster's house painted as a house, not a cairn).

## What was built where

- **Part 1:** `src/lib/live2d-gl/sketch-ruler.ts`; `scripts/engine/engine-2d-2-measure.mjs` (`ruler`, `table3`, `table4`),
  `scripts/engine/sketch-crops.py`, `scripts/engine/engine-2d-3a-ledger.mjs`, `fal-ledger.mjs` (`configureLedger`, price retry).
- **Part 2:** `src/lib/live2d-gl/region-things.ts`, `region-shader.ts` (`thing`, `thingOrEdge`, ticks, straight town
  streets, houses filling the lots), `region-renderer.ts`, `src/lib/live2d/engine/region-state.ts` (`townLayout`,
  `townRiverY`, `landSeed`, the 9 % edge), `sketch-export.tsx` (ticked copy + read-back), the sketch page `?set=3a`,
  `scripts/engine/engine-2d-2-{sketches,paint}.mjs` (`paint3`, `detail`, `prompt3`), `scripts/engine/engine-2d-3a-rows.py`.
- **Part 3:** `src/lib/live2d/engine/scene-state.ts` (21 kinds, `BUILDING_NOUNS`), `src/lib/live2d-gl/scene-kinds.ts`
  (15 themes), `themes.ts` (spread), `gl-host.tsx` (Russian kind names); `src/lib/visual-frame/look.ts`,
  `src/lib/server/media/look.ts`, `src/app/api/visual-frame/route.ts` (two actions), `src/lib/ui/pictures-client.ts`,
  `src/components/bootstrap/look-step.tsx`, `wizard.tsx`, `settings-screen.tsx`; `src/lib/ui/preview/coast-fixture.ts`,
  `scene-states.ts` / `region-states.ts` (`coast…`), previews `?set=coast` (scene-gl, region-gl, sketch);
  `scripts/engine/engine-2d-3a-{coast,kinds,sheets}.mjs`, `check-look-step.mjs`; `docs/PLAY_PAINTED_PROMPT.md`.
- **Part 4:** `tests/engine-2d-3a.test.mjs` (11); ENGINE_2D_1/2 tests updated where they pinned the old kinds, the glyph and
  the 7 % edge.

## Measures (production `next start`, headless Chromium, software GL in this container)

| route | cold, to first drawn state (2 runs) | on the wire | headless check |
|---|---|---|---|
| scene (a) | 0.92 / 0.67 s | 0.86 MB, 44 req | 9/9 |
| scene (b) | 6.80 / 6.93 s | 0.69 MB, 43 req | 9/9 |
| region map | **2.60 / 2.78 s** (ENGINE_2D_2: 1.94; 6.4–6.9 before the fix below) | 0.68 MB, 42 req | 10/10 |
| battle map | 1.21 / 1.24 s | 0.66 MB, 41 req | 9/9 |
| scene (a) over the paintings | 0.91 / 0.68 s | 0.83 MB, 44 req | 9/9 |
| battle map with tiles | 1.44 / 1.29 s | 0.74 MB, 42 req | 9/9 |

The region shader grew with 21 things; software GL compiled the inlined copies slowly (first draw 6.4–6.9 s). Drawing the
thing and its outline in one loop bounded by a uniform brought it to 2.6–2.8 s; the sketches drawn after the change are
pixel-identical to the committed ones (all twelve coast sketches compared). A real GPU compiles this in milliseconds; no
real phone or GPU was available.

## Verification

- `pnpm typecheck` ✓ · `pnpm lint --max-warnings 0` ✓ · `pnpm build` ✓ — on the final code.
- `tests/engine-2d-3a.test.mjs` **11/11**; `tests/engine-2d-{0,1,2}.test.mjs` **26/26**.
- Headless on `next start`: scene (a) 9/9, scene (b) 9/9, region 10/10, battle 9/9, scene over the paintings 9/9, battle with
  tiles 9/9, the scene sound 12/12, the look step 22/22 — 0 page errors, 0 off-site requests.
- Without `LIVE2D_ENGINE_PREVIEW=1` every preview route answers 404, the new `?set=coast` / `?set=3a` included; the two look
  actions refuse before any paid call when the server has no owner session or database (`not_configured`).
- Full suite (`node --test --test-concurrency=2 tests/*.test.mjs`, one fresh run, keys removed): first run on the Part 4 code — **3,182 tests: 3,149 passed, 5 failed, 28 skipped**. One failure was this stage's: the
  QA boundary test (`wave1-qa-boundaries`) forbids the literal key name in client code, and the look step's error text said
  «Pictures need a FAL_KEY…»; it now says «the fal key» (fixed, that test and this stage's 14/14). The other four
  (`fix-s3-accept-b` Б2 and Б3, `mega-dm-bakeoff-completion`, `mega-dm-living-smoke`) fail identically on the base commit
  ce66cce7 — not this stage's. A fresh full run on the final code: **3,182 tests — 3,150 passed, 4 failed (exactly those four, failing on the base too), 28 skipped**.
- Not verified: a real phone or GPU; the look step against a real database and fal from the app (the server path is
  covered by typecheck and the request checks above; the paid path ran only through the session's scripts with the same
  prompt); how the coast pictures read to the owner.

## Recorded slips

- The coast's paintings and ruler calls carry the default labels «Part 2 painting» / «Part 1 ruler» in the ledger's
  `purpose` (they are lines 153–190, Part 3).
- The canny painter's first ledger line counted one megapixel for a 1760 × 992 picture; a correction line follows it.
- The ruler's outline-word phrasing writes «a arch» for the arch shape (measured as written; not changed afterwards).
- Part 2's Greywater sketches and paintings were made with the town layout's first spacing (18 px); Part 3 widened it to
  26 px after the coast's Gullhaven showed things overlapping. The committed files are kept as they were made.
