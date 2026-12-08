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

## Part 3 — the same effects in the room (done)
- `src/lib/live2d-gl/effects-room.ts`: the floor projection (the grid laid on the painting's floor), `roomFrame` (pure:
  figures walked, lunging, falling, ringed; missiles from chest to chest, smaller toward the back; bursts at the target;
  an area's cells laid on the floor and its burst lying on it; each effect drawn at its depth among the people; lights),
  the room's WebGL2 layer over the scene's canvas, and a colour-dodge light layer (a fireball lights the counter and the
  faces). `scene-*` untouched; the scene renderer is used through its exports.
- `gl-battle-room.tsx` (the scene renderer + the room layer + names and marks), `gl-battle-views.tsx` (`V` and a button
  flip top-down ↔ room; a corner card over 1200 px with both playing; none on a phone).
- `gl-battle-inn.ts`: the Greywater inn sheet with eight synthetic guests (two drunk by record), the party, the
  landlady; four commits — magic missile at Tam (falls), fireball at the hearth corner (Brask and Lisle burning), Ardal
  steps and lunges at Ottie, a heal on Brask. Guests 8 → 8, one down.
- Route `/preview/live2d/effects?set=inn&view=grid|room`. Screenshots `docs/runs/effects-1/inn/` (production build,
  headless Chromium, software GL, the effects' clock held): both views at each step, desktop and phone, plus reduced
  motion, Russian, the cast aim.

## Part 4 — proof (done)
- `tests/effects-1.test.mjs` 13/13; the headless check with effects on (`scripts/engine/effects-1-check.mjs`) 18/18 on
  the production build; 3B's battle check (formula) 12/12; the route 404 without the flag.
- Found by the check and fixed: a turn's effects now begin when its state is on screen (the slow first frame no longer
  eats them); the room layer draws without resting while effects play; each view counts the effects it has begun.
- The report: `docs/runs/effects-1-report.md`.
