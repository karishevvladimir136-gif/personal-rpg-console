# EFFECTS_1 — progress

Branch `claude/effects-1` from `origin/claude/engine-2d-3b` (f286839e; `docs/runs/engine-2d-3b-report.md` present).
No paid call; every process with `APP_*` and `*_KEY` removed; `.env.local` never written.

## Part 1 — the effect record and the table (done)
- `src/lib/live2d/engine/effects.ts`: `EffectRecord`, the SRD spell table (`SPELLS`), `effectsOf`, `effectsOfTurn`,
  the bridge `turnActions` / `turnEffectQueue` (from the turn's committed records: log lines, conditions, HP, cells),
  the queue (`pushEffects`, `EFFECT_QUEUE_MAX` 24), timing (`effectPhase`, `scheduleEffects`, reduced motion),
  `areaCells`, the marks (`markOf`, `marksOf`).
- `battle-state.ts` (additive): `EngineBattleState.effects`, `.order`; `EngineToken.entityId`, `.marks`;
  `engineBattleState({ effects })`, `withEffects`.
- `gl-battle-fields.ts`: 3B's five fields moved out of `gl-battle-states.ts` unchanged (relative imports, so Node can
  build them); `gl-battle-effects.ts`: the seven fights replayed (ford 1→4, lair 1→3 from their rounds; one written
  round for winter, mine, village, inn, hall).
- `tests/effects-1.test.mjs` 8/8; engine-2d-0/1/2/3b + stage-v-engine 39/39; typecheck ✓; lint (changed areas) ✓.

## Part 2 — the effects drawn top-down (done)
- `src/lib/live2d-gl/effects-glsl.ts`: the elements as formulas (fire, cold, lightning, acid, force, radiant, necrotic,
  poison, thunder, steel, none), the missile, the ring pulse, each element's light — one GLSL source for both views.
- `battle-shader.ts` / `battle-renderer.ts` (additive): the effects pass (missiles, bursts, an area's template then its
  burst inside its cells), the bursts' light added into the light pass, the fall tween, the glow ring, the lunge and walk
  tweens, the hovered range ring and template; `fxFrame` (pure) turns the queue's phases into what is drawn; reduced
  motion draws final frames; `setEffectClock` holds the clock for screenshots.
- `effects-glyphs.ts` + `gl-battle-glyph.tsx`: the five marks as procedural glyphs; `gl-battle-map.tsx` (additive): the
  glyphs under the initials while on record, hover/pick/aim hooks, `data-grid-box`.
- `gl-battle-screen.tsx`: turn order along the top, the action bar (move · attack · cast · item · end) on the hero's
  turn, the hovered name, the range ring and the area template while aiming; a click while aiming writes a draft.
- Route `/preview/live2d/effects` (new file; behind `LIVE2D_ENGINE_PREVIEW=1`): every replayed turn of the seven fights.
- Screenshots `docs/runs/effects-1/top-down/` (dev server, headless Chromium, software GL, the effects' clock held).
- Tests: effects-1 8/8 + engine-2d-0/1/2/3b + stage-v-engine 47/47; typecheck ✓; lint (changed areas) ✓. One 3B test
  pins the shader's figure line by its text; the fall tween keeps that line.
