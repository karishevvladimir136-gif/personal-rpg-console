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
