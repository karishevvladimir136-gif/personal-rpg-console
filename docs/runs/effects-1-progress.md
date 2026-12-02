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
