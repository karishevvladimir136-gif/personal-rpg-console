# ENGINE_2D_3A — progress log

Branch `claude/engine-2d-3a` from `origin/claude/engine-2d-2` (ce66cce7, which carries `docs/runs/engine-2d-2-report.md`).
2026-12-01. Ledger: `docs/runs/engine-2d-3a-ledger.json` (ceiling $15, guard $13; `scripts/engine/engine-2d-3a-ledger.mjs`).

## Session start

- `FAL_KEY` is not set by that name; the cloud environment holds the fal key as `APP_FAL_KEY` (docs/CLOUD.md). The
  session's own fal scripts get it as `FAL_KEY` in their one process; every app, build, test and browser process runs
  with all `APP_*` and `*_KEY` variables removed; `.env.local` is never written.
- fal balance before any call (fal's `billing/user_balance` for this key): **$47.94773166**.
- **The third painter.** `fal-ai/flux-pro/v1/canny` (FLUX.1 [pro] Canny, ENGINE_2D_2 amendment 1) is registered at fal
  but has no model page (fal.ai/models/fal-ai/flux-pro/v1/canny: 404), no metadata and no listed price (pricing API:
  «Endpoint(s) not found»): no licence line can be quoted, so by the stage's rule it is not called. The live
  edge-controlled painters on fal: `fal-ai/flux-general` (FLUX.1 [dev] + ControlNet — needs a path to third-party weights
  on Hugging Face) and **`fal-ai/z-image/turbo/controlnet`** (Z-Image Turbo, fal's own canny preprocessing of the given
  picture, «License: Commercial use permitted», $0.0065 per megapixel) — the latter stands in as «Canny» below.

## Part 1 — the ruler before the painter

- `src/lib/live2d-gl/sketch-ruler.ts`: per thing, at the point the sketch put it — «is there a <outline word> <name>?
  yes / no / other» — the whole picture plus a square crop of 48 art pixels of the 320 × 192 sketch (15 % of the width)
  centred on the point (padded black past an edge, so the point is always the crop's centre), scaled to 256 px; one
  call per picture (Claude Sonnet 5.5 through fal's OpenRouter [Vision], temperature 0). «no» = lost (100); «other» =
  kept with what was seen (100, counted apart); «yes» gives the thing's centre in the crop → the displacement (same
  measure as ENGINE_2D_2's: hypot of the x and y differences as fractions of width and height, × 100). A «yes» can be at
  most ≈ 7.5 % off sideways and 13 % up or down (the crop); anything further is lost by construction.
- `scripts/engine/engine-2d-2-measure.mjs ruler|table3`, `scripts/engine/sketch-crops.py`, this stage's ledger
  (`scripts/engine/engine-2d-3a-ledger.mjs`; `fal-ledger.mjs` gained `configureLedger` and a 3-try price lookup — the
  pricing API answered without a row once between quick calls).
- **Fixing the crop and the prompt until the bare sketches pass** (each version run on all nine sketches; ledger lines):
  v1 — crops shifted inward at the edges (the point was not the centre there): the mine's exit missed. v2 — padded
  crops, an exit named as a way out: 52/54 then 48/53 run again (a single drawn rock refused as «boulders», a glyph
  refused as «a ford»). v3 — the outline word first («is there a <shape word> <label>»), old map marks named with the
  glyph the sketch drew: 53/54, run again 50/54 (a mound refused as «stone», marker stones refused as ways out). v4 —
  «other» only when a player would name a different thing; outline words as loose classes: 51/54 twice (the mine mouth,
  an entrance with an arch outline, got the way-out words). **v5 (final)** — an outline word wins over the way-out words;
  a way out is a marker stone on a patch of path wherever it stands: **53/54 (98.1 %) and, run again, 52/54 (96.3 %)**.
  The one steady miss: the road's east exit, which the old sketch draws as a marker stone standing in the water among
  the stakes (a thin sketch).
- The ruler (v5) on all 24 ENGINE_2D_2 paintings: `docs/runs/engine-2d-3a/ruler/table-2d2.md` (old search check
  beside the ruler), each picture's crops `ruler/crops/<tag>.jpg`, every answer `ruler/results.json`.
  Read: the ruler finds every map place on Nano Banana Pro's region and both towns (max 2 %), where the old check lost
  3 of 6 in Vell's Reach; it **loses more on some scenes** than the old check did, because a thing moved by more than
  the crop is now lost instead of «found 22 % away» — Nano's inn moved the door, the counter (down by ≈ 20 % of the
  height) and the stairs (5 of 7 off their points; the old check: 1 lost, median 22 %).
- Money after Part 1: ledger **$1.00** (98 calls: 60 on the sketches while fixing the ruler, 24 on the paintings, the
  rest earlier versions). fal balance $47.94773166 → $46.35452366 (−$1.59): **ENGINE_2D_3B spends from the same fal
  key in parallel**, so the balance is not this stage's alone; the vision calls are also billed in whole $0.01 units
  ($1.25 if every call is rounded up).

## Part 2 — marks as things, places inside

- **Kinds the thing list needs** (`PLACE_KIND_WORDS`): `town` (town, city, borough, город, городок), `temple` (temple,
  chapel, shrine, church, sanctuary, храм, часовня, святилище, церковь), `bridge` (bridge, мост); their scene themes in
  `src/lib/live2d-gl/scene-kinds.ts` (spread into `SCENE_THEMES`). Vell's Reach («river town») is now `town`, the Tide
  Temple `temple`, the Old Bridge `bridge`; ENGINE_2D_1's tests that pinned `other` for them now pin the new kinds.
- **Map things** (`src/lib/live2d-gl/region-things.ts` + `region-shader.ts` `thing()`): village = four cottage roofs,
  town = nine roofs, mine = headframe with its wheel over a dark mouth + spoil heap, road = two-armed signpost on stones,
  inn = a large house with a fenced yard, hall = a house in a walled court with a gate, temple = nave + pointed tower,
  bridge = a stone deck over a stretch of river, other = a plain cairn. Flat colours, outlined, drawn in the sketch; the
  live map draws the same thing for the kinds with no ENGINE_2D_1 icon (temple, bridge) and for `other` at region scale
  (it was a walled town — a guess; the town is now its own kind and keeps that icon).
- **Ticks:** each thing has a 1-px magenta L two pixels outside its box at the top-left (`uTicks`). The sketch export
  draws each map twice; the read-back finds the things from the ticks alone: **14 of 14 at 0 px** from the record
  (`sketch/readback.json`). The painter was told to ignore them; **no painter drew a magenta pixel** (all 16 checked),
  so the maps were sent with their ticks.
- **Town layout** (`townLayout`, region-state.ts): the places nobody placed sit at street nodes inside the built-up area
  — the square's own nodes first (where words: square, market, centre…), then along four or more main streets (towards
  each way out, then the widest gaps halved) at 30 / 50 / 68 px from the square; «far» words (edge, above, behind…) take
  the outer nodes, «above» the upper ones; river words the nodes nearest the river (never in it); a where word that
  names a way out puts the place on that street; only gate / bridge / quay / mill go to the rim — a bridge where the
  most downward street meets the river, a quay or mill beside the river. Streets now run straight from the square; houses
  fill the lots between streets near the square (ENGINE_2D_2's town was a star of streets with houses only along them).
- **The prompt** (item 4): the style words; the sheet's summary and each thing with its name, description and place in
  words (left/middle/right, back/front); the «never» list; «Nothing moves, nothing is added, nothing is removed. These
  are buildings and things, not symbols»; no people, text, legend, signature. Maps: the land's legend, each place's thing
  words + the prep's look words + where it is. Two map fixes after reading the pictures: v1.1 «seen from straight above
  like a map … not a landscape view, no horizon, no sky» (the first region came back as a landscape with a horizon —
  its places were still on their points: 4/4, max 1.4 %); v2 «keep the scale and the frame … do not zoom in» (Nano
  zoomed into Vell's Reach: 2/6 → 5/6).
- **The canny painter could not be run.** FLUX.1 [pro] Canny has no page, price or licence on fal (Part 1 note). The
  live fal-hosted canny endpoint, `fal-ai/z-image/turbo/controlnet`, **ignores its control image**: the mine sketch with
  fal's canny preprocessing (control 0.75 and 1.0), our own high-contrast edge map (the brief's fallback), and — the test
  — the mine's prompt over the *inn's* edge map, sent as a data URI and as a fal-storage URL, all gave the same picture
  (`paint/mine-canny*.jpg`, `paint/control-test-*.jpg`; five calls, $0.065). It also answers 1760 × 992 whatever size
  is asked (the first line under-counted one megapixel: a correction line follows it in the ledger). The other canny
  route on fal (`fal-ai/flux-general` + a ControlNet) needs third-party FLUX.1 [dev] weights named by a Hugging Face
  path — not taken under this stage's rules. **FLUX.2 [flash] edit at guidance 4 stands in as the second painter**
  (it kept the mine's layout in ENGINE_2D_2); it gets no «never» list difference, the same prompt as Nano.
- **16 paintings** (8 Nano Banana Pro + 8 FLUX.2 [flash]) + Vell's Reach v2 on Nano; the ruler (v5, map words «new»)
  on the 8 new sketches and all paintings: `paint/measure.md`; rows `rows/row-<place>.jpg`, `rows/maps-<map>.jpg`
  (each painting ringed at the sketch's points: green there, orange something else, red nothing), `rows/rows-all.jpg`.
  - Pooled, **Nano Banana Pro — scenes: max 100 / median 2 / 3 lost + 4 other of 35; maps (Vell's Reach v2): max 100 /
    median 1.3 / 0 lost + 1 other of 14** (2 of 3 maps within the target: the region, max 0.1 %; Greywater, max 2.7 %).
    FLUX.2 [flash] — scenes: 100 / 2.7 / 8 + 1 of 35 (the hall within the target: max 2.7 %); maps 100 / 1.3 / 0 + 4 of 14.
  - The target (median ≤ 3 %, max ≤ 10 %, 0 lost) is met on 2 of 3 maps by Nano, on the hall by FLUX.2 [flash], on no
    other scene by either painter. The new prompt moved Nano's scenes closer: its inn 2/7 → 6/7 found at the points (the
    ENGINE_2D_2 painting vs this one, the same ruler), the hall 5/7 → 6/7, the village 4/7 → 6/7; the mine 7/7 → 4/7.
  - By eye: FLUX.2 [flash] drew a woman behind the inn's counter and «NORTH TRAIL» lettering on the village's arch (the
    prompt says no people, no text), and rails at the mine; Nano drew a window where the inn's quay door is (the sheet's
    «never» list has «windows on the river»). Nano's region added two tracks and woods the sketch does not have (land,
    not places). The Mine Office in Greywater is painted as a headframe at the square: its role «mine office» reads as
    kind `mine` (the head noun «office» is unknown, so the next word decides) — Part 3's kind map fixes this.
- **Detail pass** (item 6) on the two best town paintings — Nano Banana Pro edit of the painting alone at 2K
  (2752 × 1536), «add detail inside the lines … move nothing»: **Greywater kept** (ruler 2.6 / 1.6 / 0 — base 2.7 / 1.5
  / 0; median +0.1 %; 4.8 % of pixels changed by > 32 levels at 344 px, mean 5.4 levels: roof texture, chimney smoke,
  gardens); **Vell's Reach v2 not kept** by the rule (max 100: the one miss of the base painting — the inn painted across
  the river — stays; median 1.3 → 1.4).

## Part 3 — any campaign, same package

- **Kinds 9 → 21** (`PLACE_KIND_WORDS`, documented with each kind's theme and map thing in
  `docs/runs/engine-2d-3a/kind-map.md`, written from the code by `scripts/engine/engine-2d-3a-kinds.mjs`): mine, village,
  town, road, ford, bridge, inn, hall, temple, market, gate, tower, ruin, cave, forest, camp, farm, harbour, cemetery,
  dungeon, `other`. Twelve new scene themes (`scene-kinds.ts`; the ford keeps the battle map's ford materials), twelve
  new map things (shader codes 9–20). **One rule fix:** a head noun that names a building of some trade («office»,
  «house», «shop», …) lets only a building kind decide from the other words — «mine office» was a `mine` (Greywater's
  Mine Office was painted as a headframe at the square in Part 2); now `other`; «manor house» stays `hall`.
- **The town layout's spacing**, found on the coast's Gullhaven (8 marks): things are up to 24 px wide, the layout kept
  18 px between centres and ignored the ways out; now 26 px from every place and every way out, and the next clear node
  is taken instead of rotating in place (rings 32 / 52 / 70 px). The shader skipped pixels farther than 14 px from a
  thing before drawing its tick (clipping the ticks of the gate, harbour and tower things): now 16. A way out sits 9 %
  from the map's edge (was 7 %), so a tall thing's tick stays on the picture. Read-back on the coast: **20 of 20 at
  0 px**. (Part 2's Greywater sketches and paintings were made with the earlier spacing; they are kept as made.)
- **«The look of this world»** (item 8): `src/lib/visual-frame/look.ts` (words check, prompt, label, fixture words),
  `src/lib/server/media/look.ts` (`pictures.look.candidates`: three FLUX.2 [pro] pictures with the server's `FAL_KEY`,
  stored at once as style references in the campaign's private media; `pictures.look.save`: the picked one becomes the
  campaign's active style, the owner's words its text — Settings → World style shows it as a version),
  `src/components/bootstrap/look-step.tsx` (in the wizard's DM step and in Settings → World style). Without `FAL_KEY`
  the step says pictures need it and the wizard goes on. The preview (and any test) shows the fixture's three pictures
  and sends nothing: `scripts/engine/check-look-step.mjs` **22/22** (desktop and phone; 0 requests sent, 0 off-site, 0
  errors), screenshots `docs/runs/engine-2d-3a/look/`.
  - **The prompt had to change.** FLUX.2 [pro]'s content checker refused (422, not billed) the first prompt — «A
    painting that sets the look of a fantasy role-playing world, as its owner describes it: «…»» — and every variant
    with «the words describe» / «as its owner describes it»; six test calls (one refused; $0.15 for the five that passed) found a
    form that passes: «A hand-painted landscape of a fantasy role-playing world: <words>.» + the subject + «No text…».
    The server makes one plain re-submit («A hand-painted landscape: <words>.») after a refusal, never a loop.
- **The fresh campaign** (item 9): `src/lib/ui/preview/coast-fixture.ts` — «the Saltreach», written from kinds only: six
  places (Gullhaven, a harbour town; Brine Hollow, a fishing village; the Pinewood Road; the Old Watch, a ruined
  watchtower; the Smugglers' Camp; the Drowned Bells, a sea cave), ten places inside the two settlements, five routes,
  six scene sheets with shapes, states, weather and time of day. The roles were written as a DM would, before checking
  them against the kind map.
  - **The look:** three candidates from `LOOK_FIXTURE_WORDS` through the wizard's own prompt
    (`scripts/engine/engine-2d-3a-coast.mjs`; `public/preview/live2d/coast/look-{a,b,c}.jpg`); the session picked **a**
    (a watercolour plate; b drew an old-book paper border with a signature, c is greyer and signed), cropped above its
    faux signature → `style.jpg`.
  - **Painted on Nano Banana Pro** (Part 2's truer painter): 6 scenes + the region + 2 towns; the prompt now carries each
    sheet's light, time of day and weather. Ruler: `docs/runs/engine-2d-3a/coast/paint/measure.md`; rows
    `coast/rows/`; the previews `?set=coast` on scene-gl (a: over the paintings, hotspots at the sketch's points; b:
    composed) and region-gl, screenshots `coast/screens/`.
  - **Fell to `other`:** 4 of 16 roles — «harbourmaster's house» (a building noun), «net loft», «smokehouse», «boat
    slipway»: the words the map must learn (loft, smokehouse, slipway; a house of a trade). «ruined watchtower» is a
    `tower` (the head noun): the map draws a whole tower; Nano painted it ruined from the look words — the ruler then
    counts «other». Likewise Nano painted the harbourmaster's house as a tall house with a weather vane (its look words),
    not the `other` cairn.
  - **Thin sketches:** the renderer has no sea — the coast region's terrain words (bay, shore, cove, dunes, marsh) map to
    nothing, so the region sketch is green land with a river (Nano painted a coastline from the words anyway); the harbour
    street has no water in its sketch (Nano painted the quay's water below the steps); the upturned boat has no shape
    word and is drawn as a small crate; the well and the net rack read as a box and a fence to the ruler; the bell frame
    is drawn as a tower; the beacon basket as a stool. The ruler finds 31 of 37 things on the six scene sketches
    themselves (all 20 on the maps).
  - **Style drift:** one consistent grey watercolour across the nine; the cave came back with a paper border like a book
    plate (the words say «plates in an old travel book»); the maps run warmer (tan, yellow) than the grey scenes.
- `docs/PLAY_PAINTED_PROMPT.md` (item 10): the owner's local-session prompt — this branch, the sandbox with the real DM,
  a new campaign with his own world words, the look picked in the wizard, play to the end of the first fight, every
  scene on arrival, the region map and a town map; the previews of the coast campaign's painted layer; what was out of
  place written in `docs/runs/engine-2d-3a-play/notes.md` on a new branch. It says plainly that the obedient painted
  layer is not in the game yet (preview pages only).
- Ledger after Part 3: **$5.09** (190 lines).

## Part 4 — proof

- `tests/engine-2d-3a.test.mjs` (11): the ruler's crop, words, reply and summary, its ≥ 95 % on record; the map things
  (codes, shader branches, boxes, the tick's inverse), the read-back on record; the town layout (inside, 26 px apart, the
  square, the bridge on the river, the ways at the edge, a placed place kept, pure); the kind map (21 kinds, words,
  themes, the building-noun rule, the ford agreeing with the battle map); the look step's pure parts and wiring; the coast
  campaign through the app's builders; this stage's ledger. ENGINE_2D_1/2 tests updated where they pinned the old kinds,
  the glyph and the 7 % edge. 11/11 and 26/26.
- `pnpm typecheck` ✓, `pnpm lint --max-warnings 0` ✓, `pnpm build` ✓ (keys removed).
- **The region map's first draw** on `next start` went from 1.94 s (ENGINE_2D_2) to 6.4–6.9 s: the 21 things were
  inlined about ten times into the shader and software GL compiled them slowly. The thing and its four neighbours (its
  outline) are now drawn in one loop bounded by a uniform (`uTaps`): **2.6–2.8 s**; the coast sketches drawn after the
  change are pixel-identical to the committed ones (12 of 12) and read back the same.
- Headless on `next start` (`docs/runs/engine-2d-3a/checks/`): scene (a) 9/9, scene (b) 9/9, region 10/10, battle 9/9,
  scene over the paintings 9/9, battle with tiles 9/9, the scene sound 12/12; the look step 22/22. Without the preview
  flag every preview route is 404 (the first try of this check hit a leftover `next-server` started with the flag —
  its process title no longer matched `next start`; stopped, redone); the look actions answer `not_configured` before
  any paid call when there is no owner session or database.
- fal balance after: $38.14075766 (before $47.94773166; ENGINE_2D_3B spends from the same key).
- Full suite, first run (keys removed): 3,182 tests — 3,149 passed, 5 failed, 28 skipped. Mine: the look step's client
  error text named the key variable, which `tests/wave1-qa-boundaries.test.mjs` forbids in client code — reworded
  («the fal key»). Four failures (`fix-s3-accept-b` Б2/Б3, `mega-dm-bakeoff-completion`, `mega-dm-living-smoke`) are the
  same on the base commit ce66cce7 (run there in a separate worktree). Build, zero-warning lint and typecheck re-run ✓;
  a fresh full run follows.
- Full suite, fresh run on the final code: **3,182 tests — 3,150 passed, 4 failed (the four that fail on the base commit),
  28 skipped**.
