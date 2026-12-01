# ENGINE_2D_1 — the three screens on our own renderer

Owner (2026-11-30 22:41 LA, «Да. Погнали», after the ENGINE_2D_0 screenshots): the 2D layer moves to **our WebGL2 renderer
(Part C of ENGINE_2D_0)** — 6.6 KB gzip, first state in ≈ 2 s, the same JSON-in / intent-out contract as the Godot column,
no third-party licence or data question. Plain Godot (A) stays as the fallback on `claude/engine-2d-0-abc`; Summer is
closed (no Linux engine, JS bridge compiled out of its web runtime, Runtime License tied to its editor); the Emberwick demo
is read for form only until its engine is published with a LICENSE file. The planner's three proposals, taken by the owner's «Погнали» (he did not decide them one by one): **pixel art** (the
renderer already is); **the battle map first, then the scene and the region map**; **Greywater as the polygon** — five
place kinds: mine, village, road, inn, lord's hall.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Opus 5.5, ultracode off**), branch **`claude/engine-2d-1` from
`origin/claude/engine-2d-0-abc`** (82f85a3c). Report `docs/runs/engine-2d-1-report.md`; progress in
`docs/runs/engine-2d-1-progress.md`. English, briefly. Nothing to `main`. **No paid call of any kind** (no model, no
picture, no sound — fal sounds are the next stage with a cap). Every app or sandbox process started with `APP_*` and
`*_KEY` removed; `.env.local` never written. Fixtures synthetic: the five Greywater places are written by the session from
their *kinds* (a mine mouth, a mining village, a moor road, a river-quay inn, a baron's hall) — no campaign dialogue,
no owner material. Third-party code: none enters the repository.

**The rule over everything** (LIVE2D_1): the DM and the rules decide what happened; the records remember it; the renderer
only shows it and turns clicks into intents. A renderer **draws and picks; it never composes words and never invents a
record** — what it invents (texture, the land between places, a lamp's flicker) is unlabelled and unclickable.

## Part 1 — the scene contract: `EngineSceneState`
1. One JSON for a place, built server-side from what already exists — `SceneSheet` (summary, features 5–8 with kind and
   `mustShow`, people with `at`, `light`, `timeOfDay`, `never`, `crowded`), the place's `Poi` rows (kind, label, note,
   normalised x/y, hidden), the location record (kind, parent, known exits) — in `src/lib/live2d/engine/scene-state.ts`,
   beside `battle-state.ts`, same shape of head: `kind: "scene"`, `version`, `key`, `language`, `title`.
2. New fields, filled **only from the records, else null**: `placeKind` (one of the five Greywater kinds plus `other`,
   derived from the location record's kind/tags by a documented map — never guessed from prose); `timeOfDay`
   (`dawn | day | dusk | night | null`, from the sheet's `timeOfDay`); `weather` (`clear | overcast | rain | snow | fog |
   null` — read from the campaign snapshot if a field exists; if none exists, add an optional `weather` to the scene sheet
   that the DM may set and the owner may edit, default null, and say so in the report); per feature an optional `state`
   (`open | closed | lit | unlit | burning | broken | null`) read from the sheet when the sheet holds it — this stage adds
   the field to `SheetFeature` and the sheet editor, default null; **no inference from descriptions**.
3. Intents: a POI click → the existing `poiIntent` words (`src/lib/live2d/intents.ts`); an exit → the existing travel
   intent; nothing else is clickable. `acceptIntent` as in ENGINE_2D_0: a click lands in the action box only if its text is
   one of the state's own intents.
4. The theme map `placeKind → EngineTheme` extends ENGINE_2D_0's `THEMES` with the five kinds (materials, palette, light
   sources typical of the kind); it is the renderer's invention and lives in `src/lib/live2d-gl/themes.ts`.

## Part 2 — the scene screen, two ways, side by side (the owner picks by screenshot)
5. **(a) Painting + GL layer.** The place's painted illustration stays (pictures kept for scenes, LIVE2D_1); the renderer
   draws over it: the POI hotspots at their normalised positions (glow, outline, hover note), a light/time-of-day grade
   from `timeOfDay` and the sheet's `light`, weather as a particle layer (rain, snow, fog) from `weather`, a flicker where a
   feature's `state` is `lit` or `burning`. No procedural objects.
6. **(b) Fully procedural scene.** No picture: the renderer composes the place from the contract — a ground plane and
   walls by theme, the features laid out from their kinds and the POI positions (an entrance at an edge, objects where
   their POI sits), people as small pixel figures at their `at` feature, light sources by theme and `state`, time of day
   and weather as in (a). The style is the one of ENGINE_2D_0 Part C: 16 art pixels per cell, a 32–64-colour palette per
   theme, no sprites, no fonts in the canvas (labels are DOM).
7. Both at `/preview/live2d/scene-gl?variant=a|b`, behind `LIVE2D_ENGINE_PREVIEW=1`, for the five Greywater fixtures ×
   two times of day (day, night) × two weathers (clear, rain) — **screenshots of all twenty for each variant**, desktop
   and phone. The report says, per place, which variant the session would keep and why; the owner decides.

## Part 3 — the region map on the renderer
8. `EngineRegionState` from the region records: places with kind, knowledge (known / visited / rumoured), the prep's
   routes with their way and days, the party's position or route. Marks and routes are records; **the land between is
   invention** — seeded by the region id, terrain by the prep's `where`/`look` words mapped to a small vocabulary
   (moor, hills, river, forest, road), fog over the unknown. The invention draws **no road, place or point the records do
   not hold**. Clicks only on marks → the existing place intent. Route at `/preview/live2d/region-gl`.
9. The Greywater region as a fixture: Vell's Reach, Greywater, the mine, the moor road — four marks, two routes.

## Part 4 — figures instead of letters
10. On the battle map and in scene (b): tokens become small pixel figures — hero, companion, foe — distinguished by
    side colour and a two-letter mark, with the HP bar, the «down» pose and the active ring as today. Procedural, from a
    handful of parts (body, head, weapon hint by class word if the record holds one), **never a sprite file**.

## Part 5 — a phone can use it
11. Pinch-zoom and pan on all three screens; the 13 px label floor holds at 390 px; labels never cover a token.

## Part 6 — proof
12. Tests for the contract builders (scene, region) with synthetic sheets; the headless checks of ENGINE_2D_0 extended to
    the two new routes (state in → `drawn` key back → a click → the intent in the action box); typecheck, zero-warning
    lint, build, the full suite; cold-load measures as in ENGINE_2D_0 for each route.

## What the report holds
Five lines at the top: scene (a) works / scene (b) works / region works / figures / phone — yes or the first failing
step; then the contract (the three JSON shapes printed in full); the theme table (five kinds × materials, palette,
lights); the screenshots table; measures; «Needs the owner»: which scene variant per place; whether `weather` should be
set by the DM or only by the owner; what the next stage needs from the DM loop (a `weather` and a feature `state` line in
the bookkeeper's output — not built here); the sound list per place kind for the fal stage (named, not generated).

## What we expect (recorded, not scored)
Planner: (a) wins on inns and halls (the paintings carry faces and furniture), (b) wins on mine, road and night scenes
(light is the renderer's strength, the paintings' weakness); the region map is the easiest part; figures are the part the
owner edits first. Owner: by screenshot.

## Launch prompt
«Read `docs/stages/ENGINE_2D_1.md` to the end (on `origin/claude/handoff`), `docs/runs/engine-2d-0-report.md` and
`src/lib/live2d/engine/*`, `src/lib/live2d-gl/*`, `src/lib/live2d/contracts.ts`, `src/lib/live2d/scene.ts` on
`origin/claude/engine-2d-0-abc`. Branch `claude/engine-2d-1` from `origin/claude/engine-2d-0-abc`. Do Parts 1–6 in order,
commit and push after each part; no paid call of any kind; synthetic fixtures only; nothing from any third-party engine
or demo in the repository; start every app process with `APP_*` and `*_KEY` removed; never write `.env.local`. Write
`docs/runs/engine-2d-1-report.md` with the five lines at the top and the three contracts printed in full; push with all
screenshots. Nothing to main. English, briefly.»

## Amendment 1 (2026-11-30 23:04 LA, the owner: «Да. Именно… когда приходит в город — такая же карта города, села»)
- **A layout reference, not a source:** before Part 3, look at the public store screenshots of *Fabled Lands* (Prime Games,
  Steam 1299620) for the **composition** — the map as the main screen between scenes, the party figure on it, text first on
  arrival, combat as its own screen one click away. Look, describe in the report in a few lines, take nothing: no image, no
  asset, no copied layout file; our map is drawn by our renderer from our records.
- **The town scale is the same renderer:** Part 3's region map gains a second scale — a settlement opened from its mark
  shows its own map at town scale (the hierarchy of LIVE2D_1 item 4: world → region → town → district → scene): the
  settlement's known places as marks (inn, hall, chapel, mine office, gate), streets and squares as invention between them,
  the party figure where the records put it, a breadcrumb back to the region. Same state shape (`EngineRegionState` with a
  `scale` field), same rule: marks and routes are records, the rest is unlabelled invention. The Greywater fixture gains the
  two settlements at town scale (Vell's Reach: hall, counting house, temple, inn, bridge; Greywater: office, chapel, mine
  mouth). Screenshots of both.
