# MERGE_PLAY_2 — the pipeline worker's notes

Branch: this worktree's branch from `claude/play-2` @ 1c8a93e6. Three commits (pipeline 1/3 server + pure modules,
2/3 client + tests, 3/3 the fixture script + these notes). No paid call of any kind; every process with `APP_*` and
`*_KEY` removed; `.env.local` never written. No migration, no bucket change.

## What changed

| file | what |
|---|---|
| `src/lib/visual-frame/place-painters.ts` (new) | a1: the painter by task — `paintersFor(view, keys)`: from above Nano → Sunburst, at eye level Sunburst → Nano, a painter without its key dropped; `paintersForPatch` (the painting's own painter first); `painterOfModel` |
| `src/lib/visual-frame/palette.ts` (new) | a4.3: `kmeansPalette` (8 swatches, deterministic), `referenceStats` (mean HSV saturation/value — the same math as contract 1's `meanSatVal`), `paletteWords` / `paletteMood` / `colourName`, `sideColorsOf` (owner decision 3), `parsePalette` |
| `src/lib/visual-frame/palette-card.ts` (new) | the palette + stats kept as a 9 × 2 PNG beside the style picture (`styles/<id>/palette.png`; the media bucket accepts pictures only) |
| `src/lib/visual-frame/look.ts` | a4.2: `styleMapPath` / `stylePalettePath`, `lookMapPrompt` (+ plain fallback), `MAP_TWIN_MODEL` (Nano Banana Pro edit), `MAP_TWIN_PRICE_USD_MICROS` |
| `src/lib/visual-frame/fal-image.ts` | `resolution?: "1K" \| "2K"` for Nano Banana only (the town detail pass; same price) |
| `src/lib/live2d/engine/lifecycle.ts` | `placePaintPrompt` gains `depth` (3C Way B's line) and `palette`; a6 map lifecycle: `mapKey`, `mapPictureId`, `MapRecord`, `mapStage`, `mapNextStep`, `mapLookAhead`, `queueOrder`, `mapPaintPrompt`, `mapLegend`, `HOUSE_WORDS`, `WAY_OUT_THING`, `MAP_DETAIL_PROMPT`. `sheetLayout` untouched (the DM worker's) |
| `src/lib/server/media/paint-place.ts` | scenes and patches by painter (`paintWith`: one call per painter, the next only on failure; the row's `model` is the painter that made it, `shot.twoHands.painters` the order planned); a6: `mapStatus`, `sketchMap`, `paintMap`, `detailPass`; `placePicture` also serves «region» paintings |
| `src/lib/server/media/style-look.ts` (new) | `readStyleLook`, `saveStyleLook` (lazy palette), `storePaletteCard`, `activeStyleReference`, `mapTwinOf`, `makeMapTwin` |
| `src/lib/server/media/look.ts` | `saveLook(…, schedule)`: keeps the palette card posted with the pick, schedules the twin after the response (only with the server's fal key) |
| `src/app/api/place/[action]/route.ts` | POST `map`, `map-sketch`, `look`; GET `look` (numbers only), `style` (the reference's pixels, same origin) |
| `src/app/api/visual-frame/route.ts` | `pictures.look.save` gets `schedule` (one line) |
| `src/components/play-surface/surface-states.ts` | contract 5 (below); `regionBaseOf`, `mapReady`, `mapSketchOf`, `townOf`, `gradeOf`, `SurfaceGrade`/`SurfaceLook`/`SurfacePainting`/`SurfaceRegionState`/`SurfaceBattleState` |
| `src/components/play-surface/use-place-lifecycle.ts` | maps in the same queue; `drawMapSketch`; returns `mapStages`, `mapPaintingOf` |
| `src/components/play-surface/use-style-look.ts` (new) | `useStyleLook(campaignId, styleKey?)` — the look for the builders; computes a missing palette once |
| `src/lib/ui/pictures-client.ts` | `lookFromImage` (canvas → palette + stats), `readStyleLook`, `computeStyleLook` |
| `src/components/bootstrap/look-step.tsx` | the pick sends the palette + stats; the eight swatches shown after saving (RU/EN, 28 px swatches, text in the step's own help class) |
| `scripts/engine/map-twin.mjs` (new) | the fixtures' palette cards ($0) and twins (`--paid --ledger` only) |
| `public/preview/live2d/{greywater,coast}/style-palette.json` (new) | the two fixtures' palettes, stats, words and side colours ($0, PIL decode at 512 px) |
| `tests/merge-play-2-pipeline.test.mjs` (new) | 15 tests |

## The packet, item by item

1. **Painter by task — done.** Scenes: Sunburst (`gpt-image-2.5-sunburst`, 1536 × 864, high, the sketch + the style
   picture, the depth line) first, Nano edit the fallback (with 3A's flat line: the prompt Nano held positions on).
   Maps: Nano first (the sketch + the map twin, else the landscape), Sunburst the fallback. Battlefield: `PAINT_VIEW.battle`
   is «above», but the app has no battle-painting path (3B's are scripts) — nothing to switch. Keys read by name on the
   server only (`FAL_KEY`, `OPENAI_API_KEY`). The picture row's `model` (visible on the pictures board) records who painted.
2. **Rim list and detail pass — done.** The rim list is already in `region-state.ts` (3C, on); every town map painting is
   followed by the 2K detail pass (Nano 2K, Sunburst 2048 × 1152 as fallback), its result kept, the base on record —
   to revert, hide the detail picture (Pictures → hide): `map` then answers with the base.
3. **Map twin — done (code); the fixture twins are the lead's paid call.** The pick keeps the palette card and makes the
   twin after the response (Nano edit, the landscape as the one reference, $0.15 once per style; one plain re-submit after
   a content refusal; a failure leaves the landscape as the map reference, silently). I chose Nano over FLUX.2 [pro]: 3B's
   FLUX.2 [pro] edit drew top-down tokens as front-view figurines; Nano held every map of 3A–3C from above.
4. **Palette in words — done.** Computed in the browser on the pick (no image library on the server; a style without a
   card — uploaded in Settings or older — is computed once lazily from the same-origin `GET /api/place/style` and posted
   to `POST /api/place/look`). Both painters' prompts carry «Only this palette: …; <mood>; <no bright …>». The mood is
   read from the swatches: Greywater → «muted, dim, overcast; no bright greens, no bright blues, no bright reds»;
   the Saltreach → «muted, overcast; …». Stats stored the same way (Greywater s 0.143 / v 0.445; Saltreach 0.085 / 0.573).
5. **Contract 5 — done.** `sceneStateOf` / `regionStateOf` / `battleStateOf` take `look?: SurfaceLook` and
   `gradeStrength?: number` and fill `grade` = `{ saturation, value, strength }` (strength clamped 0–1, default 0.6);
   absent (not set) when there are no stats, on the scene's sketch, and on a map without a painting. `battleStateOf`
   fills `sideColors` (rule: the party takes the palette's most saturated cool swatch, the foes its most saturated warm
   one ≥ 90° of hue away; a swatch is a colour from 15 % saturation; a side with no such colour keeps today's hue —
   verdigris 172°, rust 18°; both lifted to ≥ 3.2 : 1 on the charcoal, saturation 0.45–0.8; tested on six palettes) and
   token portraits from `tokens?: Record<entityId, TokenPortrait>` (procedural otherwise). The app has no token-picture
   path today (3B's tokens are preview files), so in play every figure is procedural until one exists.
6. **Maps in the lifecycle — done (code), not browser-verified.** The region state carries
   **`painting?: { url: string; width: number; height: number } | null`** (agreed name) and `grade` with it. Stages:
   unknown → (ask `map`) → unpainted → (post `map-sketch`: the region renderer's sketch mode, 320 × 192 → 1280 × 720, party
   and walk taken out) → painting → painted → (towns) detailed; failed / cap / quiet leave the (b) render and say nothing.
   The key (`mapKey`) is what the sketch draws: marks (place, spot, kind, way out), routes, land words, scale, anchor,
   seed — not the party, the walk, the language or knowledge; a new place = a new key = the full chain. A map's records are
   two picture rows with ids from (campaign, map, key, part) (`mapPictureId`), so nothing is painted twice for one key.
   Look-ahead: the map on screen, the region the party is in (from the campaign's start), the town it heads for, the town
   it stands in — one queue with the places (screen first, then maps, then places; 3 at a time; nothing new while the
   DM's turn is open). A map waits for its region's prep (`mapReady`) so its painting is not redone when the prep lands.
   Paintings are read through `/api/place/picture` (same origin).

## What the lead must wire (play-surface.tsx — not my file)

1. `const look = useStyleLook(campaignId, activeStyleId)` (from `./use-style-look`; `activeStyleId` e.g.
   `activeStyle(pictures.board)?.id` so a new pick re-reads) and `gradeStrength` from `useWorldStylePrefs(campaignId)`
   (contract 4); pass `{ look, gradeStrength }` to `sceneStateOf`, `regionStateOf`, `battleStateOf`.
2. `usePlaceLifecycle({ …, placements, mapOnScreen: view.kind === "map" ? { scale: view.scale, anchorId: view.anchorId } : null })`,
   and move the `region` useMemo below that call so it can pass `paintingOf: lifecycle.mapPaintingOf`.
3. The map painting's fade over the (b) render: the GL worker's painting layer (or a crossfade like the scene's).
4. Optional: `referenceStats` (palette.ts) and `meanSatVal` (grade.ts) are the same math — keep one if you like.
5. The sandbox server process needs `OPENAI_API_KEY` (from `APP_OPENAI_API_KEY`) for Sunburst; without it Nano paints the
   scenes too. Costs per place: scene $0.04–0.05 (Sunburst) / $0.15 (Nano); region map $0.15; town map $0.30 (painting
   + detail pass); the twin $0.15 once per campaign at the look pick.

**Fixture twins (paid, the lead's):** `node scripts/engine/map-twin.mjs all` first ($0: palettes, prompts, plan), then
`FAL_KEY=… node scripts/engine/map-twin.mjs all --paid --ledger docs/runs/merge-play-2-twins-ledger.json` — **2 calls ×
$0.15 = $0.30**, writes `public/preview/live2d/{greywater,coast}/style-map.jpg`, a ledger line per call (fal-ledger:
licence line, guard — default ceiling $10 / guard $8 over that ledger's total; `--ceiling`/`--guard` to change), a NOTICE
row each. A separate ledger file is advised (fal-ledger's line format). It refuses `--paid` without `--ledger`.

## Tests and checks

- `tests/merge-play-2-pipeline.test.mjs` **15/15**: painter choice and fallback; the scene prompt (depth line vs flat
  line, palette words); the map prompt (bird's-eye, legends, house words, signpost, twin, palette) and the twin's words;
  k-means determinism; reference stats; palette words and mood; the palette card round trip; side colours (6 palettes:
  deterministic, ≥ 3 : 1, ≥ 89° apart, today's hues where the palette has no colour); map key invariants; map picture
  ids; map stages; map look-ahead and the one queue; contract 5 for the scene, the region and the battle.
- Stage files run with it: `two-hands-1`, `engine-2d-3a`, `engine-2d-3c`, `picture-models`, `stage-v-fal`, `stage5-ui`,
  `wave1-qa-boundaries`, `fix-s2-f2` — **81/81**.
- `pnpm typecheck` ✓; `eslint --max-warnings 0` on every changed file ✓.
- Not verified: no browser (the map sketch through the GL sketch mode, the look step's canvas, the lazy palette), no
  server against a database (the new RPC payloads use existing actions only: `picture.create/update/private`, storage
  `put/get/list`), no paid call.

## Notes for the lead

- `sideColorsOf` of both fixtures: the party verdigris (`#59b3a7`, no cool colour in either palette), the foes a tan
  (`#b38762`, Greywater's brown) / rust (`#bf6f4d`, the Saltreach). A palette with a real cool or warm colour moves them.
- A failed painting (scene or map) is not retried for the same key/revision (as TWO_HANDS_1); a stuck row (server
  restart mid-call) reads as failed after 10 minutes.
- Inside `after()` the fallback can add a second provider call (OpenAI timeout set to 150 s; fal's own 180 s); on Vercel's
  240 s limit a slow first painter could cut the fallback — locally no limit.
