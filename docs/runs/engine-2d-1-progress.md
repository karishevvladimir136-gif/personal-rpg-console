# ENGINE_2D_1 — progress

Branch `claude/engine-2d-1` from `origin/claude/engine-2d-0-abc` (82f85a3c). No paid call; synthetic fixtures; nothing to `main`.

- **Part 1 — the scene contract** ✓ `src/lib/live2d/engine/scene-state.ts` (`EngineSceneState`), `bridge.ts` (`acceptIntent` for any
  state's own intents), `src/lib/live2d-gl/themes.ts` (five kinds), `SceneSheet.weather` and `SheetFeature.state` (optional, default
  null; parser + the sheet editor's selects). Tests `tests/engine-2d-1.test.mjs` 5/5; typecheck, lint, live2d tests 59/59.
