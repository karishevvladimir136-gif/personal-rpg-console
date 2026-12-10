# DM_PROMPT_DIET_1 — progress

- Branch `claude/dm-prompt-diet-1` from `origin/claude/play-5` (081e770e, MERGE_ROUND_3's final commit).
- Model: Claude Opus 5.5 (`get_session`: configured `claude-opus-5-5`, last served `claude-opus-5-5`; Fable 5.2 not offered).
- **Credit read before the first paid call** (free, `GET /api/v1/credits` through the door): 2026-12-10T22:11:02Z —
  total $2,700.00, used $2,487.025352, **remaining $212.974648**.
- Ceiling $14: Part A $0; Part B ≤ $4; Part C ≤ $7; Part D's live check ≤ $2.
- Every process but the paying one runs with `APP_*` and `*_KEY` removed; the paying one gets only `OPENROUTER_API_KEY`
  by name, `ANTHROPIC_PROVIDER=openrouter`, and the pinned door (`allow_fallbacks: false`). No `.env.local`.

## Log
- 22:11Z setup: install, typecheck 0, lint 0; credit read.
