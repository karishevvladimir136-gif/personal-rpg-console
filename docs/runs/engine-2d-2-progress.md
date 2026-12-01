# ENGINE_2D_2 — progress log

Branch `claude/engine-2d-2` from `origin/claude/engine-2d-1` (94cdbd0c). 2026-12-01. Ledger: `docs/runs/engine-2d-2-ledger.json`.

## Session start

- `FAL_KEY` is not set in the cloud environment by that name; the environment `rpg-console` holds the fal key as
  `APP_FAL_KEY` (docs/CLOUD.md: keys carry an `APP_` prefix on purpose). The session's own fal scripts get it as
  `FAL_KEY` in their one process; no app process holds it (every app, build, test and browser process runs with all
  `APP_*` and `*_KEY` variables removed); `.env.local` is never written.
- fal balance before any call (fal's `billing/user_balance` for this key): **$51.39322366** (the owner's $51.39).
- Prices from fal's pricing API (`api.fal.ai/v1/models/pricing`, 2026-12-01): FLUX.2 [flash] edit $0.005 per processed
  megapixel; FLUX.2 [pro] edit $0.03 per processed megapixel; Nano Banana Pro edit $0.15 per image; Nano Banana 2 edit
  $0.08 per image; FLUX.2 [klein] 9B edit $0.011 per megapixel; OpenRouter [Vision] $0.01 per unit (the reply carries
  `usage.cost`); ElevenLabs Sound Effects v2/v3 $0.002 per second.
- fal has no FLUX.2 or Nano Banana inpaint endpoint (catalogue search «inpaint», «flux-2»: FLUX.2 [pro] has only
  `edit` and `outpaint`): Part 3 item 7 uses the brief's fallback (the edit endpoint with the mask baked as the reference).
- No FLUX.2 edit endpoint has a strength field (schemas of `flux-2/flash/edit`, `flux-2/edit`, `flux-2-pro/edit`): the
  sweep of item 5 is over `guidance_scale` on FLUX.2 [flash] edit (0–20).

## Part 1 — the shape word and the DM's weather ($0)

- `SheetFeature.shape?: FeatureShape` — 24 words (`FEATURE_SHAPES`, contracts.ts), exactly the brief's list. The
  parser keeps a shape only when it is one of them, or one of the documented Russian words (`SHAPE_WORDS_RU`) a sheet in
  Russian may use, mapped to the English word; anything else is dropped. `weather` the same (`WEATHER_WORDS_RU`).
- The sheet writer (`sheetRequest`) asks for `shape` per feature and `weather`, each one of its English words or null,
  with the nearest-silhouette hints (a headframe is a tower, a stall a counter, a fence a wall, stakes a post).
- **The owner's edit stays the higher authority.** A save by the owner marks (`SceneSheet.ownerSet`) the values it
  changed — the weather, a feature's shape, a feature's state — on top of the marks it already had (computed on the
  server; a client's marks are ignored). A later sheet from the model (`prepareScene`, `redrawScene`) keeps every marked
  value as the owner set it (`keepOwnerValues`); everything else is the model's. The marks ride in the sheet's JSON, so
  no migration.
- The sheet editor: a «shape» select beside the «state» select of each feature.
- The bookkeeper is not touched. What it would need (a later stage): three optional lines in its output for the place
  the scene is in — `weather: <one of the five>`, `state: <feature key>: <one of the six>`, `shape: <feature key>: <one of
  the 24>` — validated by the same parsers, written to the sheet as the model's (never over an `ownerSet` value), and
  the sheet's revision bumped so the scene state's key changes.
- Scene (b): every shape drawn from procedural parts (`src/lib/live2d-gl/shapes-glsl.ts`), each in its own box above a
  footprint on the floor (`shapeBox`); a hearth, stairs, a door or a rack stands against the back wall when its hotspot
  is near it; a wheel hangs inside (a chandelier); a ford lies on a stream across the floor; things are drawn back to
  front. The theme decides a tower's style (the mine: a timber headframe with its sheave wheel; elsewhere stone). A
  gallery of all 24 at `/preview/live2d/scene-gl?variant=b&set=shapes`.
- The Greywater fixture's features got shapes (the crier's platform and the ways out over the moor keep none: the
  generic platform and the cairns).
- Compile: the prop loop now calls `drawProp` from one site (the pixel, its four neighbours, the shadow), so the
  compiler inlines it once; under this container's software GL the first draw of (b) takes ≈ 8 s (ENGINE_2D_1: 4.3 s).

## Part 2 — one style ($0.21)

- Three candidates from the owner's style words (`scripts/engine/engine-2d-2-style.mjs`; prompt in
  `docs/runs/engine-2d-2/style/candidates.json`): a, b — FLUX.2 [pro] text-to-image, 768 × 512, seeds 1201 and 2402
  ($0.03 each); c — Nano Banana Pro, 1264 × 848 ($0.15). Sheet: `docs/runs/engine-2d-2/style/style-candidates.jpg`.
- **Chosen: a.** The most visible brushwork and the northern palette (heather, slate, grey water), the moor, cottages,
  a ford and a headframe all in one; a faux signature in its lower-left corner was cropped away (local crop, 768 × 501).
  b is a close second (softer, more photographic). c drew a «style sheet» with captions («STYLE EXAMPLE», «MAP
  CONCEPT») and people round a fire — text and figures, so not usable as a reference as it stands (its map panel alone
  could be cropped if the owner wants that look).
- Stored: `public/preview/live2d/greywater/style.jpg` + `NOTICE.md`. Every later generation of this stage passes it as
  a reference image.
- fal balance after the three calls: $51.33322366 (−$0.06 so far; the Nano Banana call had not reached the balance
  yet when read). Ledger total: $0.21.

## Part 3 — sketch → painting

- **The sketch** (item 4): a `sketch` flag on the scene renderer and on the region renderer. Scene: flat colours (one per
  shape, material-like so a painter reads timber, stone, water; one per part of the place), the thing's dark parts one
  shade darker, flames orange; no light, weather, shadow, figures, hotspot marks or palette snap. Region and towns: land
  classes flat (grass, moor, hills, woods), the river flat, streets and roofs flat, every mark a plain glyph per kind
  (mine ▲, village ■, road ◆, inn ⌂, hall ▮, other ●) at its exact spot, routes as plain lines, no fog, party or vignette.
  Exported at the art resolution (320 × 192) by `/preview/live2d/sketch` (behind the preview flag), read back with the
  positions of its things (the centre of each thing's box; a mark's spot), scaled to 1280 × 720 for the models
  (`scripts/engine/engine-2d-2-sketches.mjs`; `docs/runs/engine-2d-2/sketch/`).
- **The painting** (item 5): sketch + `style.jpg` → FLUX.2 [pro] edit and Nano Banana Pro edit; prompt = the style words,
  the sheet's summary, «nothing moves, nothing is added, nothing is removed», the sheet's «never» list, no people, no text
  (`scripts/engine/engine-2d-2-paint.mjs`). The first FLUX painting of the mine was made without the «never» list and
  drew rails: kept as `mine-flux-v0`, and «never» + «no signature» added for all ten.
- **The measure**: the existing scene check (`checkRequest` / `parseCheckReply`, every feature asked for), Claude Sonnet 5.5
  through fal's OpenRouter [Vision] endpoint (reasoning is mandatory there). Run on each sketch too: the check's own
  error. On scene sketches it finds 6 of 7 things within 0.2–5 % (it misses the way-out cairns, the village's flat
  stalls and well, the inn's barrel, the hall's chest); on two of the three map sketches it recognises no glyph as a
  named place (a painted map has no names; same-kind marks are matched to known places so the total distance is least —
  `scripts/engine/engine-2d-2-measure.mjs`, no call). Tables: `docs/runs/engine-2d-2/paint/measure.md`.
- **Strength sweep**: no FLUX.2 edit endpoint has a strength field; `guidance_scale` on FLUX.2 [flash] edit, mine: 1 → max
  44.5 / median 4.2 % / 0 lost; 4 → 31.1 / 4.3 / 0; 10 → 100 / 32.1 / 2 lost. Fidelity breaks between 4 and 10.
- **Maps** (item 6): region, Vell's Reach, Greywater × FLUX.2 [pro], Nano Banana Pro, FLUX.2 [flash] g4 (9 paintings).
- **Adding a place without a redraw** (item 7): fal has no FLUX.2 or Nano Banana inpaint endpoint, so the brief's
  fallback: the painted region (Nano Banana Pro) with the patch round a fifth mark («the Cairn», synthetic) replaced by the
  same patch of the sketch that has it, outlined in magenta (the mask baked into the picture), sent to the same edit
  endpoint with «repaint only inside the rectangle». The model painted a cairn there; outside the patch (6 px margin)
  **1.1 % of pixels changed by more than 16 levels; mean change 1.41 %**. Pasting the model's patch back into the
  untouched painting (soft 3 px edge) keeps the rest byte-identical (0 %).
- **Scene (a) on the new paintings** (item 8): `/preview/live2d/scene-gl?variant=a&set=painted&model=nano|flux`: the
  painting, the hotspots at the sketch's coordinates (the composition of scene (b), so no locator call), light, weather and
  the people's marks on top. Screenshots: `painted-nano-*` (all 20 states, desktop and phone), `painted-flux-*` (day,
  clear); rows of five per place in `docs/runs/engine-2d-2/rows/`.

## Part 4 — tiles for the battle map

- Source: one 512 × 512 seamless top-down texture per theme (mine, village, road, inn, hall, ford, lair, winter) and
  material (ground, wall, cover, difficult, water, elevation) = 48, on FLUX.2 [flash] edit ($0.005 per processed
  megapixel; $0.01 a texture counted high) with the style reference (`scripts/engine/engine-2d-2-tiles.mjs`).
  v1 (6 textures of the ford) passed the whole style picture: its river leaked into most textures and «wall» came out
  as an enclosure. v2 passes a swatch of the style picture's foreground (palette and brushwork, no scene) and material
  words; the ford's water still drew a river with banks («river water») and was asked again as «… water surface».
- Atlases (`scripts/engine/engine-2d-2-tiles.py`): each texture eased to 128 × 128 and cut in four 64 × 64 variants, each
  made seamless (cross-fade with itself rolled by half, across then down), tiles darker than a floor of mean brightness
  lifted (the lair's), 4 variants × 6 rows = 256 × 384, 256 colours: `public/preview/live2d/tiles/<theme>.png` + NOTICE,
  **632 KB for all eight** (≤ 2 MB). Sheet: `docs/runs/engine-2d-2/tiles/atlases.jpg`.
- The battle shader samples the atlas where a tile exists (`surface()` in place of `material()`): a tile spans 4 × 4
  cells pixel for pixel; each 4 × 4 block picks a variant, so a seam between variants falls on a grid line; walls keep
  their bricks or logs, cover its crate or boulder, ledges their bevels — drawn over the tile. Light, sight, fire, the
  lamp and the legal-move marks stay procedural; water keeps the formula's moving light over its tile. The state names
  its library (`EngineBattleState.tiles`, optional; absent = the formula); until the atlas has loaded the formula is
  drawn and the frame is not acknowledged. Preview: `/preview/live2d/gl?tiles=1`.
- Screenshots: `battle-formula-*` and `battle-tiles-*` — the seven rounds of the two ENGINE_2D_0 fights, desktop and
  phone; side by side: `docs/runs/engine-2d-2/rows/battle-formula-vs-tiles-<device>.jpg`.

## Part 5 — sounds for the five places ($0.32)

- Model: ElevenLabs Sound Effects **v3** on fal (`elevenlabs/sound-effects/v3`, $0.002 per second, licence line
  «Commercial use»). The app's ambient layer uses v2 (`fal-ai/elevenlabs/sound-effects/v2`, same price), but its fal
  page says «This model will be removed on February 1, 2027. Migrate to ElevenLabs Sound Effects V3»: v3 is the same
  vendor's successor, with looping.
- 15 clips from ENGINE_2D_1's list: per kind a 24 s bed (`loop: true`) and two 4 s spots; mp3 96 kbps, **1.9 MB** in the
  repository (`public/preview/live2d/sounds/` + NOTICE; ≤ 3 MB). 160 s asked for = $0.32. Words:
  `docs/runs/engine-2d-2/sounds.json`; spectrograms: `docs/runs/engine-2d-2/sounds/spectrograms.jpg`.
- Levels measured (ffmpeg volumedetect): beds −32 … −41 dB mean, spots −1 … −23 dB peak; each clip gets a gain at play
  (`src/lib/live2d-gl/sounds.ts`: a bed to −34 dB mean, a spot to −6 dB peak); the files are kept as generated.
- Played by the scene screens (`scene-sound.tsx` in the scene host): the bed by place kind in a gapless loop (the
  decoder's silent lead-in and tail cut from the loop), its volume by the weather (rain 0.9 against 0.6 clear, with a rain
  hiss drawn from noise — no file — low-passed indoors), a spot sound when a hotspot is pointed at (the place's two in
  turn, at most one a second and a half), a «Sound: off · turn on» button that mutes it again. Nothing is made or
  fetched before the click: the AudioContext is created inside it.
- Headless check (`scripts/engine/check-scene-sound.mjs`, `docs/runs/engine-2d-2/sound-check.json`): **12/12** — off,
  no context and no fetch before a gesture; on after the click and running; the road's bed; a spot on hover; the inn's
  bed after moving there; rain louder; muted again. Not verified: how they sound (no ear here) — the owner's.

## Part 6 — proof

- `tests/engine-2d-2.test.mjs` 9/9: shape and weather parsing (enum, Russian words, dropped otherwise), the sheet writer's
  prompt, the owner's authority over a later model sheet, shapes in the composition and the shader, the sketch mode and
  its known positions (agreeing with the exported `positions.json`), the tile shader and the atlases (size, ≤ 2 MB), the
  sounds (≤ 3 MB, volume by weather), the ledger (under the guard, a licence line at each model's first call).
- Headless checks on `next start` (`docs/runs/engine-2d-2/checks/`): scene (a) 9/9, scene (b) 9/9, region 10/10, battle
  9/9, **scene (a) over the paintings 9/9**, **battle with tiles 9/9**; ENGINE_2D_0's own check of the battle map 4/4;
  the sound check 12/12. The new routes are 404 without `LIVE2D_ENGINE_PREVIEW=1`.
- `pnpm typecheck` ✓ · `pnpm lint --max-warnings 0` ✓ · `pnpm build` ✓ · the full suite: 3,171 — 3,141 pass, 28 skip,
  2 fail (`fix-s3-accept-b`: two texts Part 1 changed; fixed in the code, that file re-run green with the engine and
  live2d tests, 69/69).
- Ledger total $3.715492; fal balance $51.39322366 → $47.94773166.
