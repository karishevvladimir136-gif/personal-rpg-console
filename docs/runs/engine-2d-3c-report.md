# ENGINE_2D_3C — beauty back: three ways to paint a scene, GPT as a painter, towns laid out by the water — report

- **Way A (free painting) found / lost per scene — Nano · GPT 2.5:** mine 7/7 · 7/7, village 7/7 · 7/7, road 7/7 · 7/7,
  inn 7/7 · 7/7 (GPT Image 2 also 7/7), hall **6/7 · 7/7** (Nano lost the spear rack and the guard hatch; one repaint found
  the hatch, **the spear rack stays lost**). Pooled: Nano 34/35, GPT 35/35 (the search ruler).
- **Way B (the sketch with depth) median / max / lost — Nano: 8.9 % / 100 % / 11 lost + 6 other of 35** (only the road
  held: 1.3 / 8.9 / 0); **GPT 2.5: 1.3 % / 100 % / 3 lost + 0 other of 35** — village 1.3 / 5.4 / 0 and hall 0 / 2.7 / 0
  within 3A's target; mine, road and inn lose one each (an exit at the edge twice, the inn's hearth).
- **GPT 2.5 on the maps, median / max:** region 0.5 / 1.4 %, Vell's Reach 0.5 / 1.3 % (6/6), Greywater 0.7 / 1.3 % —
  every place found, all three within the target (3A's Nano: 2 of 3); GPT Image 2 on the region 2.1 / 2.7 %.
- **Gullhaven, rim fix + detail pass, ruler before / after:** the lighthouse from a street node by the square **to the
  shore** (with the quay, the harbourmaster's house and the sea gate; the tavern and the market keep the square); 3A's
  painting 5/8 found, 3 other, median 3.3 % → **now 6/8, 2 other, median 1.6 %** → after the pass 5/8, 1 lost + 2 other,
  median 1.9 % — so the pass is not kept (the base is).
- **GPT price per picture as billed** (the reply's own usage × $5 / $8 / $30 per million tokens): **GPT Image 2.5
  Sunburst $0.039** (1536 × 864, high, the style picture as the one reference) **– $0.047** (the sketch + the style);
  **GPT Image 2 $0.136 – $0.144** (4× the output tokens, 1.3–2.4× the wait).

Branch **`claude/engine-2d-3c`** from `origin/claude/engine-2d-3a` (c2ca5c57, which carries
`docs/runs/engine-2d-3a-report.md`); 2026-12-02; one session. Commits: Part 1 076f19ad · Part 2 6d7cf61e · Part 3
bc8964aa · Part 4 (this report). Progress log: `docs/runs/engine-2d-3c-progress.md`. Nothing to `main`. **No DM call, no
video.** Synthetic fixtures only (Greywater, the Saltreach). Nothing from any third-party engine, demo or asset pack. No
`dm-loop`, `server/dm`, `scripts/eval`, battle, figure or tile file touched.

## Money — the ledger (`docs/runs/engine-2d-3c-ledger.json`, one line per paid call, each marked by its door)

**Ledger total: $3.512017 of the $8 ceiling** (guard $7; no 402, no quota refusal). 67 lines, all done, none refused.

| door | model / endpoint | calls | $ | what for |
|---|---|---|---|---|
| `openai-image.ts` | `gpt-image-2.5-sunburst` (`/v1/images/edits`) | 13 | 0.573 | Way A ×5, Way B ×5, the three maps |
| `openai-image.ts` | `gpt-image-2` (`/v1/images/edits`) | 2 | 0.280 | the inn (Way A), the region |
| fal | `fal-ai/nano-banana-pro` (text-to-image) | 6 | 0.900 | Way A ×5 + the hall's repaint |
| fal | `fal-ai/nano-banana-pro/edit` | 9 | 1.350 | Way B ×5, two towns + their two detail passes |
| fal | `openrouter/router/vision` (Claude Sonnet 5.5) | 37 | 0.409 | the rulers: search ×16, coordinate ×21 |

By door: **OpenAI $0.852775 · fal $2.659242.** By part: Part 1 $2.52 · Part 2 $0.32 · Part 3 $0.67.
**Balances as the providers report them:** fal (`billing/user_balance`) **$38.14075766 before, $34.73151566 after
(−$3.41)** — more than the ledger's fal door ($2.66): the key is shared with the sessions running in parallel, so the
balance is not this stage's alone. **OpenAI: not reported for this key** — both balance endpoints answer 403 to a project
key, before and after; the OpenAI spend is the ledger's, each line from its reply's own usage.

`FAL_KEY` came from the environment's `APP_FAL_KEY` into the session's own script processes only; `APP_OPENAI_API_KEY` was
read by the same scripts and passed to `openai-image.ts` (pure; one request per picture, no retry). Every install, app,
build, test and browser process ran with all `APP_*` and `*_KEY` removed; `.env.local` was never written.

## Licence lines (quoted before each model's first call; in the ledger at that call)

| model | the line (read 2026-12-02) |
|---|---|
| Nano Banana Pro (`fal-ai/nano-banana-pro`) | «License: Commercial use enabled through fal.ai»; «SynthID digital watermarking on all outputs»; $0.15 per image |
| Nano Banana Pro edit (`fal-ai/nano-banana-pro/edit`) | «License: Commercial use permitted»; «SynthID digital watermarking on all outputs»; $0.15 per edit |
| OpenRouter [Vision] (`openrouter/router/vision`) | «Commercial use» (page badge); billed at the provider's token price |
| OpenAI (GPT Image 2.5 Sunburst, GPT Image 2), once | Services Agreement (APIs, effective 2026-01-01) 4.1: «Customer: (a) retains all ownership rights in Input; and (b) owns all Output. OpenAI hereby assigns to Customer all OpenAI's right, title, and interest, if any, in and to Output.» |

NOTICE beside the generated files: `docs/runs/engine-2d-3c/paint/NOTICE.md`, `public/preview/live2d/greywater/3c/NOTICE.md`.

## Part 1 — three ways for a scene (Greywater, day / clear)

- **Way A**: no sketch. The style (Nano: words, its endpoint takes no picture; GPT: the style picture) + the sheet's summary
  + every thing with its shape word and state + the light + «eye level, a painter's perspective with depth; the light
  from the sources named» + the «never» list. **The search ruler** (3A's old column: the app's scene check, every thing
  asked) gives each thing's (x, y); a lost thing gets one repaint naming it.
- **Way B**: 3A's sketch and obedience prompt with its flat line replaced by «the camera at eye level, a three-quarter
  view; depth and perspective; the light from the sources in the sketch; every thing stays where the sketch puts it».
  **The coordinate ruler** as in 3A.
- **Way C**: 3A's obedient Nano paintings and 3A's ruler answers, not repainted.

| scene | (a) ENGINE_2D_1 old | A · Nano | A · GPT 2.5 | B · Nano | B · GPT 2.5 | C · 3A Nano |
|---|---|---|---|---|---|---|
| mine | 7/7 | 7/7 | 7/7 | 4/7 · 1 lost + 2 other · 4.1 / 100 | 6/7 · 1 lost · 2.1 / 100 | 4/7 · 1 + 2 · 4 / 100 |
| village | 6/7 (reeve's house) | 7/7 | 7/7 | 2/7 · 5 lost · 100 / 100 | **7/7 · 1.3 / 5.4** | 6/7 · 1 lost · 2.7 / 100 |
| road | 7/7 | 7/7 | 7/7 | **7/7 · 1.3 / 8.9** | 6/7 · 1 lost · 2.7 / 100 | 6/7 · 1 lost · 1.5 / 100 |
| inn | 7/7 | 7/7 | 7/7 (GPT Image 2: 7/7) | 2/7 · 4 lost + 1 other · 100 / 100 | 6/7 · 1 lost · 3.3 / 100 | 6/7 · 1 other · 2 / 100 |
| hall | 6/7 (guard hatch) | 6/7 after one repaint (spear rack) | 7/7 | 3/7 · 1 lost + 3 other · 100 / 100 | **7/7 · 0 / 2.7** | 6/7 · 1 other · 0.8 / 100 |

Cells: found / of; for B and C also median / max displacement in %. Full table: `docs/runs/engine-2d-3c/measure-scenes.md`.

- **Recorded, not scored — the planner expected** A to win the eye on inn / hall / mine, B between, GPT to tie Nano on
  beauty and lose on obedience. **What the numbers say:** GPT is the most obedient painter of the stage on Way B (32/35;
  Nano 18/35 once asked for depth — it re-stages the room: the inn's door, counter, chandelier and stairs all moved). On
  Way A the search ruler finds nearly everything on every picture (69 of 70): it answers «is it anywhere?», not «is it
  where it should be», so a free painting always «passes» it — the hotspots then go where it points. By eye A-GPT and
  B-GPT have the depth, eye-level perspective and firelight the old paintings had; A-Nano's kept hall came back framed on
  cream paper like a book plate; C is the flat side view. The eye is the owner's.
- **The scene as it will be played.** `placedBy` per feature (`"ruler" | "sheet" | null`) and `rulerPlacedPois`
  (`scene-state.ts`): a found thing's hotspot moves to where the ruler found it (A: the search point; B, C: the measured
  centre); a lost thing keeps the sheet's point and **the (b) layer draws it on top of the painting**, centred on its
  hotspot (`overlayScene`, a second pass of the (b) program; graded and lit with the painting); a person moves with the
  thing they stand at; the light follows a found hearth. Preview: `/preview/live2d/scene-gl?variant=a&set=3c`.

## The rows and screenshots (`docs/runs/engine-2d-3c/`)

| what | files |
|---|---|
| **Per scene: (a) old · A-Nano · A-GPT (· GPT Image 2 on the inn) · B-Nano · B-GPT · C**, each marked by its ruler (search: green ring where found, red cross at the sheet's point when lost; coordinate: green there, orange something else, red nothing) | **`rows/row-<mine\|village\|road\|inn\|hall>.jpg`**, all five `rows/rows-all.jpg` |
| **The same candidates with the scene (a) layer on** (hotspots, light, people's marks; lost things drawn by (b)), desktop and phone | **`screens/row-<place>-desktop.jpg`**, `screens/row-<place>-phone.jpg`; each shot `screens/scene3c-<place>-<candidate>-<desktop\|phone>.jpg` |
| Maps: the sketch · 3A's Nano · GPT 2.5 (· GPT Image 2 on the region) | `rows/maps-<region\|town-reach\|town-greywater>.jpg`, table `measure-maps.md` |
| Towns: 3A's · the new sketch · now (house words) · now + detail pass | `rows/town-<gullhaven\|hollow>.jpg`, table `measure-towns.md` |
| The live coast town maps (the sea along the bottom), desktop and phone | `coast/screens/coast-map-*` |
| The ruler's crops and every answer | `ruler/crops/`, `ruler/results.json` (coordinate), `ruler/search.json` (search) |
| Headless checks | `checks/*-check.json` and their screenshots |

## Part 2 — GPT on the maps

| map | the sketch (3A) | Nano Banana Pro (3A) | FLUX.2 [flash] (3A) | **GPT Image 2.5 Sunburst** | GPT Image 2 |
|---|---|---|---|---|---|
| region | 0.6 / 0.2 / 0 + 0 ✓ | 0.1 / 0 / 0 + 0 ✓ | 1.4 / 0 / 0 + 0 ✓ | **1.4 / 0.5 / 0 + 0 ✓** | 2.7 / 2.1 / 0 + 0 ✓ |
| Vell's Reach | 1.4 / 0.3 / 0 + 0 ✓ | 100 / 1.3 / 0 + 1 (v2) | 100 / 1.3 / 0 + 2 | **1.3 / 0.5 / 0 + 0 ✓** | — |
| Greywater | 1.6 / 1.4 / 0 + 0 ✓ | 2.7 / 1.5 / 0 + 0 ✓ | 100 / 100 / 0 + 2 | **1.3 / 0.7 / 0 + 0 ✓** | — |

Cells: max / median % / lost + other. The sketch route of 3A Part 2 (ticked sketch + style picture, `paintPrompt3`). By eye:
GPT's maps are darker and keep the sketch's grid of lots as tiny roofs; Nano's read more as painted maps but add tracks.
No GPT map has a magenta pixel.

## Part 3 — towns by the water

- **The rim list** (`region-state.ts` `TOWN_WORDS.water`): lighthouse, harbour, quay, dock, pier, beach, shore, ferry,
  mill (+ harbor, wharf, jetty, shingle, slipway, plurals, Russian words). A place whose role's head noun or where words
  name one sits at the rim **on the water's side** — the shore cells, a row just above the river or the sea, the middle
  first, 30 px apart; never at the square. The square keeps hall, market, temple and inn («harbour tavern» is an inn).
- **The coast edge** (new): `Terrain` gains `coast` (sea, bay, cove, shore, beach, shingle …); a coast town's map has the
  sea along the bottom with a pale shore (it takes the river's place at town scale). The region map does not draw the sea
  yet. Greywater names no coast; its maps are unchanged.
- **The detail pass is the default town step** (`townStep`: paint → ruler → the 2K pass → ruler; kept unless it loses or
  changes a place). It ran on both towns and **was not kept on either**: Gullhaven 6/8 → 5/8 (the quay's boat gone),
  Hollow 5/6 → 4/6.

| town | 3A | the new sketch | now (house words) | now + detail pass |
|---|---|---|---|---|
| Gullhaven | 100 / 3.3 / 0 + 3 of 8 | 1.3 / 0.1 / 0 + 0 ✓ | **100 / 1.6 / 0 + 2** | 100 / 1.9 / 1 + 2 |
| Hollow | 100 / 0 / 0 + 1 of 6 | 0.9 / 0.6 / 0 + 0 ✓ | **100 / 1.3 / 0 + 1** | 100 / 2.1 / 0 + 2 |

Gullhaven's two «other»: the painter swapped the lighthouse and the harbourmaster's house — both on the shore, side by
side — by their look words (3A's «the look words beat the map thing»). Hollow's: the smokehouse (a kind with no map thing,
sketched as a cairn) painted as a smokehouse. **The house words:** the boxes went away with the words alone — both base
paintings show separate cottages with yards under timber, thatch and slate; the pass added gardens and texture and moved a
thing in each town. Nano painted some magenta ticks on Hollow (the pass removed them).

## Needs the owner

1. **The way per scene** — by eye, on `rows/row-<place>.jpg` and the played screens `screens/row-<place>-desktop.jpg`: (a)
   the old painting, A (free, Nano or GPT), B (the sketch with depth, Nano or GPT) or C (3A). Numbers above: GPT keeps
   positions best on B; A keeps everything in the picture but not where the sketch put it (the hotspots follow the ruler).
2. **GPT Image 2 against 2.5** on the two pictures: the inn (Way A, `rows/row-inn.jpg`, fourth tile) and the region
   (`rows/maps-region.jpg`, last tile). Both 2s held every thing; the region's 2 is a little less exact (max 2.7 % against
   1.4 %); each cost about 3× and took longer (71 / 94 s against 29–60 s for 2.5). Whether it looks better is yours to say.
3. **The house words** («houses as roofs of timber and thatch and slate seen from above, each with its yard; never a row of
   identical boxes») — in every town prompt now; read `rows/town-gullhaven.jpg` and `rows/town-hollow.jpg`.
4. Whether the detail pass stays the default town step though the ruler kept neither town's pass.

## Measures (production `next start`, headless Chromium, software GL in this container)

| route | cold, to first drawn state (2 runs) | on the wire | headless check |
|---|---|---|---|
| scene (a) | 0.69 / 0.74 s | 0.86 MB, 44 req | 9/9 |
| scene (b) | 6.93 / 7.61 s | 0.69 MB, 43 req | 9/9 |
| region map | 2.96 / 2.90 s | 0.68 MB, 42 req | 10/10 |
| scene (a) over 3A's paintings | 0.76 / 0.68 s | 0.83 MB, 44 req | 9/9 |
| **scene (a) over every 3C candidate** (`?set=3c`) | 0.80 / 0.84 s | 0.96 MB, 44 req | 9/9 |

## Verification

- `pnpm typecheck` ✓ · `pnpm lint --max-warnings 0` ✓ · `pnpm build` ✓ — on the final code, keys removed.
- `tests/engine-2d-3c.test.mjs` **8/8**; `tests/engine-2d-{1,2,3a}.test.mjs` **32/32** after Part 3's layout change.
- Headless on `next start`: scene (a) 9/9, scene (b) 9/9, region 10/10, scene over 3A's paintings 9/9, **scene over every
  3C candidate 9/9** — 0 page errors, 0 off-site requests (the check's phone fix: Recorded slips).
- Without `LIVE2D_ENGINE_PREVIEW=1` every preview route answers 404, `?set=3c` and `?set=coast` included.
- Full suite (`node --test --test-concurrency=2 tests/*.test.mjs`, one fresh run, keys removed): **3,190 tests — 3,155 passed, 4 failed, 3 cancelled, 28 skipped.** The four failures are exactly 3A's four
  (`fix-s3-accept-b` Б2 and Б3, `mega-dm-bakeoff-completion`, `mega-dm-living-smoke`; they fail on the base commit too).
  The three cancelled are `tests/d2a-composition.test.mjs` (timeout / pending-request / oversized-context: «Promise
  resolution is still pending but the event loop has already resolved»); run alone they cancel the same way **on the base
  commit c2ca5c57** (in a separate worktree), and this stage touched none of their files — not this stage's (3A's run had
  them passing: something in the environment or the date, not investigated further here).
- Not verified: a real phone or GPU; the painted layer in play (preview pages only); how the candidates read to the owner.

## Recorded slips

- The first overlay was drawn upside down (the art framebuffer's rows run bottom-up); fixed before any screenshot was kept.
- The first run of the new `scene-3c` headless check failed its three phone gestures: with 31 states listed, the stage's
  middle lay below the phone's first screen and the touches reached nothing. Root cause in the check (it never scrolled
  the stage into view); `check-gl-screens.mjs` now scrolls it to the middle before the gestures; all routes re-run 9/9.
- A first build after Part 3's code failed typecheck (a `readonly` word list's `includes` with a plain string); fixed
  before any picture was made from it.
- Way A on Nano had to take its style as words: the text-to-image endpoint the brief names takes no picture, so A-Nano and
  A-GPT were not given the same style input.

## What was built where

- **Part 1:** `scripts/engine/engine-2d-3c.mjs` (the prompts, the painters on both doors, the search ruler, the ways,
  placements, tables, rows), `scripts/engine/engine-2d-3c-ledger.mjs` (the ledger with the OpenAI door),
  `scripts/engine/engine-2d-3c-rows.py`; `fal-ledger.mjs` (`configureLedger({ lock })`, `door`), `engine-2d-2-measure.mjs`
  (`ruler(… { dir })`); `src/lib/live2d/engine/scene-state.ts` (`placedBy`, `rulerPlacedPois`),
  `src/lib/live2d-gl/scene-compose.ts` (`overlayScene`), `scene-renderer.ts` and `scene-shader.ts` (the overlay pass),
  `src/components/live2d/engine/scene-states.ts` (`threeCSceneStates`), `src/app/preview/live2d/scene-gl/page.tsx`
  (`?set=3c`); `public/preview/live2d/greywater/3c/` (the candidates and `placements.json`).
- **Part 2:** `engine-2d-3c.mjs` `map`, `table2`.
- **Part 3:** `src/lib/live2d/engine/region-state.ts` (`TOWN_WORDS.water`, the shore cells, `coast`, `townCoastY`,
  `townWaterOf`), `src/lib/live2d-gl/region-renderer.ts` and `region-shader.ts` (the sea), `engine-2d-2-paint.mjs`
  (`DETAIL_PROMPT`, `land` / `houses` options), `engine-2d-3c.mjs` `town`, `table3`; the new coast sketches
  `docs/runs/engine-2d-3c/coast/sketch/`.
- **Part 4:** `tests/engine-2d-3c.test.mjs` (8); `scripts/engine/check-gl-screens.mjs` (the `scene-3c` route; the stage
  scrolled into view before the phone gestures).
