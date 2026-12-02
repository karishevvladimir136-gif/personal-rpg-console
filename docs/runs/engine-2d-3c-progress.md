# ENGINE_2D_3C — progress log

Branch `claude/engine-2d-3c` from `origin/claude/engine-2d-3a` (c2ca5c57; `docs/runs/engine-2d-3a-report.md` is there).
2026-12-02. Ledger: `docs/runs/engine-2d-3c-ledger.json` (ceiling $8, guard $7; `scripts/engine/engine-2d-3c-ledger.mjs`,
every line marked by its door: `fal` or `openai-image.ts`).

## Session start

- Keys: the environment holds `APP_FAL_KEY` and `APP_OPENAI_API_KEY`. The session's own scripts get the fal key as
  `FAL_KEY` in their one process and read `APP_OPENAI_API_KEY` to pass it to `openai-image.ts` (pure; the caller passes the
  key). Every install, app, build, test and browser process runs with all `APP_*` and `*_KEY` variables removed;
  `.env.local` is never written.
- **Balances before any call:** fal (`billing/user_balance`) **$38.14075766** (2026-12-02 02:34 UTC; the same as at the
  end of ENGINE_2D_3A). OpenAI: **not reported for this key** — `dashboard/billing/credit_grants` and
  `organization/costs` both answer 403 (a project key reads no balance); the OpenAI spend is the ledger's, from each
  reply's own usage.
- **Licence lines, read before the first call** (in the ledger at each model's first line):
  - `fal-ai/nano-banana-pro` (Way A, text-to-image): «License: Commercial use enabled through fal.ai»; «SynthID digital
    watermarking on all outputs»; «$0.15 per image».
  - `fal-ai/nano-banana-pro/edit` (Way B, maps, detail pass): «License: Commercial use permitted»; «SynthID digital
    watermarking on all outputs»; «$0.15 per edit».
  - `openrouter/router/vision` (both rulers): «Commercial use» (page badge); powered by OpenRouter, billed at the
    provider's token price.
  - OpenAI, once for generated images (the API is under the Services Agreement, effective 2026-01-01), 4.1: «Customer:
    (a) retains all ownership rights in Input; and (b) owns all Output. OpenAI hereby assigns to Customer all OpenAI's
    right, title, and interest, if any, in and to Output.»
- One shared fal ledger module had to change: `configureLedger({ lock })` — 3C's ledger locks it, so the 3A ruler and
  painter code this stage reuses (which imports 3A's ledger module) cannot switch a paid call into 3A's ledger. fal lines
  now carry `door: "fal"`.

## Part 1 — three ways for a scene
- **One GPT picture's billed price, before the batch** (ledger line 1): the inn, Way A, `gpt-image-2.5-sunburst`,
  1536 × 864, quality high, one reference (the style picture), through `openai-image.ts` `/v1/images/edits` — usage
  280 text + 672 image-input + 1,078 output tokens → 280 × $5 + 672 × $8 + 1,078 × $30 per million = **$0.039116**
  (53.5 s). The guard reserves the door's own `openAIImageReserveUsdMicros` ($0.22 for this picture) before each call.
  Counted high for the plan: 2.5 ≈ $0.04–0.05 a picture with two references; `gpt-image-2` about four times the output.
- **The prompts** (`scripts/engine/engine-2d-3c.mjs`; print with `prompt a|b <place>`, no call):
  - **Way A** (no sketch): «A finished painting of one place … in the style of the reference image (style words)» (Nano:
    the text-to-image endpoint, so the style is given in words only; GPT: the style picture as its one reference) + the
    sheet's summary + «Every one of these things is in the picture, each clearly visible where a player could point at
    it: <label> (<shape word>, <state>): <what it is>; …» + the sheet's light + «Eye level, a painter's perspective with
    depth; the light comes from the sources named» + the «never» list + no people / text / frame.
  - **Way B**: 3A's obedience prompt (`paintPrompt3`) with its flat line («Keep the same viewpoint, horizon, walls and
    floor lines; every thing at the same position, size and outline») replaced by «The camera at eye level, a
    three-quarter view; depth and perspective; the light from the sources in the sketch (<the sheet's light>); every
    thing stays where the sketch puts it». The 3A sketch is Image 1, the style picture Image 2.
- **The rulers.** Way A and the old paintings: the search ruler (3A's old column — the app's scene check, every thing
  asked for, Claude Sonnet 5.5 through fal's OpenRouter [Vision]); found → its (x, y), not found → lost; a lost thing gets
  one repaint whose prompt names it («Make sure these are clearly in the picture: …»), the picture losing fewer is kept.
  Way B: 3A's coordinate ruler (v5, map words «new»), results in `docs/runs/engine-2d-3c/ruler/results.json`. C: 3A's own
  ruler answers on its obedient Nano paintings (not repainted, not re-measured).
- **Results** (`docs/runs/engine-2d-3c/measure-scenes.md`; rows `docs/runs/engine-2d-3c/rows/row-<place>.jpg`):
  - Way A: **Nano 34/35 found** (the hall lost the spear rack and the guard hatch; one repaint found the hatch, the spear
    rack stays lost — reported), **GPT 2.5 35/35**, GPT Image 2 on the inn 7/7. The old ENGINE_2D_1 paintings: 33/35 (the
    village's reeve's house, the hall's guard hatch).
  - Way B: **Nano 18/35 found, 11 lost + 6 other** — the three-quarter view made Nano re-stage the room (the village
    5 lost, the inn 4 + 1, the hall 1 + 3); only the road held (7/7, max 8.9 %). **GPT 2.5: 32/35, 3 lost, median 1.3 %**
    — the village (max 5.4 %) and the hall (max 2.7 %, median 0) within 3A's target; mine, road and inn lose one each.
  - C (3A): 28/35, 3 lost + 4 other, median 2 %.
  - Against the planner's expectation: GPT did not lose on obedience — on Way B it is the most obedient painter of the
    stage (and of 3A); Nano lost most when asked for depth.
  - The search ruler is lenient: it found 69 of 70 things on the ten Way A pictures. It answers «is it anywhere?», not
    «is it where the hotspot says?» — so on Way A the hotspot goes where it says the thing is.
  - By eye (the owner decides): A-GPT and B-GPT have depth, eye-level perspective and warm light from the sources; A-Nano's
    kept hall picture (the repaint) came back framed like a book plate, on cream paper; B-Nano has depth but moved
    things; C is the flat obedient side view the owner called flat.
- **The scene as it will be played.** `EngineSceneFeature.placedBy` (`"sheet" | "ruler" | null`) and
  `rulerPlacedPois` (scene-state.ts): a found thing's hotspot moves to where the ruler found it (Way A: the search
  ruler's point; B and C: the coordinate ruler's measured centre); a lost thing keeps the sheet's point (the sketch's) and
  `overlayScene` (scene-compose.ts) draws it with the (b) layer on top of the painting, centred on its hotspot (a second
  pass of the (b) program into the art buffer with `uOverlay`, read by the (a) pass as `uOver`; graded and lit with the
  painting); a person's hotspot moves with the thing they stand at. Preview `?set=3c` on scene-gl (every candidate, (a) on
  top). First try drew the overlay upside down (GL's framebuffer rows run bottom-up) — fixed by sampling at 1 − y.
- Money after Part 1: ledger **$2.52** (49 lines: 10 GPT pictures at $0.039–0.047, the inn on `gpt-image-2` $0.136, 11 Nano
  pictures at $0.15, 26 ruler calls at $0.007–0.018).

## Part 2 — GPT on the maps

- The region, Vell's Reach and Greywater by 3A Part 2's sketch route (the ticked sketch as Image 1, the style picture as
  Image 2, `paintPrompt3` with the ticks line) on `gpt-image-2.5-sunburst`, and the region also on `gpt-image-2`; 3A's
  coordinate ruler with the map words; table `docs/runs/engine-2d-3c/measure-maps.md`, rows
  `docs/runs/engine-2d-3c/rows/maps-<map>.jpg` (the sketch · 3A's Nano · GPT 2.5 · GPT Image 2).
- **GPT 2.5: every place found on all three maps — region max 1.4 / median 0.5 %, Vell's Reach 1.3 / 0.5 % (6/6; 3A's
  Nano v2 had one «other»), Greywater 1.3 / 0.7 %; all three within 3A's target** (Nano: 2 of 3). GPT Image 2 on the
  region: 2.7 / 2.1 %, 4/4. GPT Image 2 cost $0.144 against 2.5's $0.047 for the same map.
- By eye: GPT's maps are darker and grittier, keep the sketch's grid of house lots as tiny roofs and draw no extra tracks
  or woods' edges where the sketch has none; Nano's (3A) read more as a painted map (roofs, fields, light) but added
  tracks and moved one inn. No GPT map has a magenta pixel (the ticks were ignored).
- Money after Part 2: ledger $2.84 (57 lines).

## Part 3 — towns by the water; the detail pass for every town

- **The rim list** (`region-state.ts`, `TOWN_WORDS.water`): lighthouse, harbour/harbor, quay(s), wharf, jetty, dock(s),
  pier(s), beach, shore, shingle, slipway, ferry, mill (+ Russian: маяк, гавань, пристань, причал, пляж, берег, паром,
  переправа, мельница). A place whose role's head noun or whose where words name one joins gate and bridge at the rim, on
  the water's side — the **shore cells**: a row 16 art px above the town's water, the middle first, then 30 px steps
  outward, each clear of the others (26 px). The square keeps hall, market, temple and inn: a role like «harbour tavern»
  (head noun: tavern → inn) does not send it to the rim; only its where words could. Added beyond the brief's list:
  wharf, jetty, shingle, slipway (water-edge words of the same class; the Saltreach's slipway says «on the shingle»).
- **The coast edge.** The town's own words had no sea (3A: «no sea anywhere»). `Terrain` gains `coast` (sea, bay, coast,
  cove, shore, beach, shingle …); at town scale a coast town gets the sea along the bottom of its map (`townCoastY`, the
  shore uneven, a pale strip above it; region-shader `uCoast`), and it takes the river's place (Gullhaven's words name both
  — «at the river mouth, on the shore of the bay»). The region scale does not draw the sea yet (recorded, not done).
  Greywater's words name no coast: its maps are unchanged.
- **Gullhaven, before → after** (the layout, `docs/runs/engine-2d-3c/coast/sketch`; read-back 8/8 and 6/6 at 0 px): the
  Lantern Tower (lighthouse) from the square's street node to the shore; the Fish Quay, the Harbourmaster's House («above
  the quay») and the Sea Gate («in the wall by the quay») on the shore too; the Gull and Anchor and the Saltmarket at the
  square. Hollow: the Slipway («on the shingle») on the shore; the rest as before.
- **The detail pass is the default town step** (`townStep`, engine-2d-3c.mjs: paint → ruler → the pass at 2752 × 1536 with
  3A's words, now `DETAIL_PROMPT` → ruler; the pass is kept unless it loses or changes a place the base had).
  `docs/runs/engine-2d-3c/measure-towns.md`, rows `docs/runs/engine-2d-3c/rows/town-<gullhaven|hollow>.jpg`:
  - Gullhaven: 3A (no rim fix, no pass) 5/8 found, 3 other, median 3.3 % → **now 6/8, 2 other, median 1.6 %** → with the
    pass 5/8, 1 lost + 2 other, median 1.9 % (it lost the Fish Quay's boat). **Kept: the base.** The two «other»: the
    painter swapped the lighthouse and the harbourmaster's house — both on the shore, next to each other (the white
    lighthouse drawn at the house's cell, a tall house with a weather vane at the tower's) — the look words winning over
    the map thing, as in 3A.
  - Hollow: 3A 5/6, 1 other → now 5/6, 1 other (the smokehouse, a kind with no map thing: drawn as a cairn, painted as a
    smokehouse) → with the pass 4/6, 2 other. **Kept: the base.** Nano painted some of the magenta ticks this time
    (208 magenta pixels on Hollow's base painting, 0 after its detail pass; 0 on Gullhaven's, on 3A's Hollow and on the four GPT maps).
- **The house words** («houses as roofs of timber and thatch and slate seen from above, each with its yard; never a row of
  identical boxes»): **the boxes went away with the words alone** — both towns' base paintings show separate cottages
  with yards and mixed roofs where 3A's Gullhaven was rows of red boxes; the pass then added gardens, fields' texture and
  chimneys, and moved a thing on both towns.
- The live town maps (our renderer, `?set=coast`): `docs/runs/engine-2d-3c/coast/screens/coast-map-*` — the sea along the
  bottom, the water things on its shore.
- Money after Part 3: ledger $3.51 (67 lines).

## Part 4 — proof

- `tests/engine-2d-3c.test.mjs` (8): `placedBy` (null when the builder is told nothing; part of the state's key); the
  ruler-placed path (a found thing moves its hotspot, a lost one keeps the sheet's point, a point off the picture is not a
  find, a person follows their thing, pure; the hearth's light follows the found hearth); the (b) overlay (only the lost
  thing, centred on its hotspot, no people or lights; none when nothing is lost; the shader reads it bottom-up); the 3C
  placements agree with the rulers; the two ways' prompts; the rim list (a coast town's lighthouse on the middle shore
  cell, a pier beside it, «harbour tavern» at the square, a mill on the river bank, a ferry with no water at a street's
  end); Gullhaven through the app's builder (the sea, the four water things on the shore, the tavern and market at the
  square, 26 px apart; Greywater still a river town); the ledger by door (licences at first calls, each OpenAI line's price
  equal to its usage × the price, no key in it, NOTICE files). 8/8; ENGINE_2D_1/2/3A tests 32/32 after Part 3's change.
- Headless on `next start` (`docs/runs/engine-2d-3c/checks/`): scene (a) 9/9, scene (b) 9/9, region 10/10, scene over
  3A's paintings 9/9, **scene over every 3C candidate (`?set=3c`, new route) 9/9** — 0 page errors, 0 off-site requests.
  The new route's first run failed its three phone gestures: 31 state buttons push the stage's middle below a phone's
  first screen (stage 750–992 px on an 844 px screen) and the touches reached nothing. The check now scrolls the stage
  into view before the gestures (root cause in the check, not the page); scene (a) and `scene-3c` re-run 9/9.
- Without `LIVE2D_ENGINE_PREVIEW=1`: `scene-gl?set=3c`, `scene-gl`, `region-gl?set=coast`, `sketch?set=coast`,
  `scene-gl?set=painted` all answer 404.
- `pnpm typecheck` ✓, `pnpm lint --max-warnings 0` ✓, `pnpm build` ✓ on the final code (keys removed).
- fal balance after: **$34.73151566** (before $38.14075766; −$3.41 against the ledger's fal door $2.66 — the key is
  shared with the sessions running in parallel). OpenAI: no balance readable for this key (403, before and after).
- Full suite, one fresh run on the final code (keys removed): **3,190 tests — 3,155 passed, 4 failed, 3 cancelled, 28 skipped.** The four failures are exactly 3A's four
  (`fix-s3-accept-b` Б2 and Б3, `mega-dm-bakeoff-completion`, `mega-dm-living-smoke`; they fail on the base commit too).
  The three cancelled are `tests/d2a-composition.test.mjs` (timeout / pending-request / oversized-context: «Promise
  resolution is still pending but the event loop has already resolved»); run alone they cancel the same way **on the base
  commit c2ca5c57** (in a separate worktree), and this stage touched none of their files — not this stage's (3A's run had
  them passing: something in the environment or the date, not investigated further here).
