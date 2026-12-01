# ENGINE_2D_1 — progress

Branch `claude/engine-2d-1` from `origin/claude/engine-2d-0-abc` (82f85a3c). No paid call; synthetic fixtures; nothing to `main`.

- **Part 1 — the scene contract** ✓ `src/lib/live2d/engine/scene-state.ts` (`EngineSceneState`), `bridge.ts` (`acceptIntent` for any
  state's own intents), `src/lib/live2d-gl/themes.ts` (five kinds), `SceneSheet.weather` and `SheetFeature.state` (optional, default
  null; parser + the sheet editor's selects). Tests `tests/engine-2d-1.test.mjs` 5/5; typecheck, lint, live2d tests 59/59.
- **Part 2 — the scene screen, two ways** ✓ `/preview/live2d/scene-gl?variant=a|b` (behind `LIVE2D_ENGINE_PREVIEW=1`):
  `src/lib/live2d-gl/{scene-shader,scene-renderer,scene-compose,glsl,view,figures}.ts`, `src/components/live2d/engine/{gl-host,gl-scene,scene-states}`,
  the Greywater fixture `src/lib/ui/preview/greywater-fixture.ts` (five places from their kinds; stand-in paintings = the
  synthetic LIVE2D_1 probe pictures, copied to `public/preview/live2d/greywater/`). 20 states × 2 variants × desktop/phone
  in `docs/runs/engine-2d-1/scene-{a,b}-*.jpg`, contact sheets `scene-{a,b}-sheet-{desktop,phone}.jpg`.
  (b) draws at its art resolution (320 × 192) and is scaled up; (a) no finer than its painting.
- Amendment 1 (owner, 23:04 LA) taken in: Fabled Lands' store screenshots looked at (composition only, nothing kept); the
  town scale goes into Part 3.
- **Amendment 1, the look at Fabled Lands** (Steam 1299620, 14 public store screenshots viewed in the session's scratch
  folder, deleted after; nothing in the repository): the painted map is the home screen between everything; the party is
  one standing figure on it with a ring at its feet; place names on small banner labels; arriving opens a two-page book
  over the map — text first, the place's options or a settlement's schematic of clickable buildings; combat is its own
  full screen (hex grid, figures, turn order, action bar); trade and quests are panels over the map.
- **Part 3 — the region map, and the town scale (Amendment 1)** ✓ `/preview/live2d/region-gl`: `src/lib/live2d/engine/region-state.ts`
  (`EngineRegionState`, `scale: "region" | "town"`; marks from the hierarchy's layout of the atlas placements, kinds from the
  prep's role, routes from the prep, ways out at a town's edge), `src/lib/live2d-gl/{region-shader,region-renderer}.ts`,
  `src/components/live2d/engine/{gl-region,region-states}`; the fixture gains the world/region placements, Vell's Reach's hall,
  counting house, temple, inn, bridge and Greywater's office and chapel (the mine mouth is its way out). A settlement's map
  opens from its clicked mark («Карта поселения»); the breadcrumb leads back. Screenshots `region-*` (4 states × 2 devices).
  Tests 8/8 in `tests/engine-2d-1.test.mjs`; typecheck, lint clean.
- **Part 4 — figures instead of letters** ✓ battle map and scene (b): a pixel figure from a handful of parts (head, hair, body
  in the side's colour, arms, legs, belt; weapon hint from the record's class word — `figures.ts`, never a sprite file), the
  hero's gold belt and ring, the active ring, the «down» pose (lying on its side), foes' HP bar under the feet; the
  two-letter mark (first two letters of a one-word name) above the head. `EngineToken.role` added. The ENGINE_2D_0 fights'
  records hold no class word: the preview gives their synthetic fighters one (`preview-states.ts`). Shots `battle-*`.
- **Part 5 — a phone can use it** ✓ on all three screens: two-finger pinch (about the fingers' midpoint), one-finger drag
  once zoomed, the wheel, and − / + / ⟲ buttons (`use-pan-zoom.ts`, `zoom-controls.tsx`, `view.ts`); a drag or pinch is never a
  click. Labels are DOM at the 13 px floor, placed above/below/beside their point where they cover no token, no other mark
  and no label (`labels.ts`); one with no such spot is left to the hover/tap note. The battle map now draws at its art
  resolution and is scaled up like the others (same pixels; a zoom only moves the rectangle). Checked headless at 390 px
  on the dev server (`scripts/engine/check-gl-screens.mjs`): pinch, tap-when-zoomed, drag-pans-not-writes, labels ≥ 13 px
  and off every token — all four routes.
- **Part 6 — proof** ✓ tests 12/12 (+ ENGINE_2D_0's 5/5); headless checks on `next start`: battle 9/9, scene (a) 9/9,
  scene (b) 9/9, region 10/10, ENGINE_2D_0's battle check 4/4; cold loads (three each); typecheck, zero-warning lint,
  build; full suite 3,162 (3 fails + 3 cancellations: one ours, fixed; the rest pre-existing). The scene shader is now two
  programs from one source ((a) no longer compiles (b)'s code: first draw 6.3 s → 0.9 s under software GL). All
  screenshots re-taken on the final build. Report: `docs/runs/engine-2d-1-report.md`.
