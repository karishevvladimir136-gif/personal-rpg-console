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
- Baseline suite (before any change, keys removed): 3,721 tests, 3,693 pass, 0 fail, 28 skipped (38 min).
- Part A committed: blocks per turn, calls by kind, module health, layer 1 by class, fragments by speaker ($0).
- Part B stand built ($0): `scripts/diet/plateau-state.mjs` (+ `plateau-data.mjs`), 101 people (20 with models), 60 journal
  entries (15 open), canon ≈40k tokens, 40 scenes × 2 exchanges, 6 closed sessions, 30 secrets, 6 plans, 3 fronts. Dry run of
  the ten turns and two session ends passes ($0). P0 page: writer ≈110k tokens by the app's estimate, bookkeeper ≈37k.
- The door (FIGHT_FEEL_1's) gets two opt-in eval settings: the five-minute cache (MERGE_ROUND_1's rule) and a stated
  bytes-per-token bound (2.4) for its worst-case reservation.
- 22:55Z credit read again before Part B (free): total $2,700, used $2,487.025352, remaining $212.974648.

## Part B — live on P0 (23:03Z)
- Ran `scripts/diet/plateau-live.mjs --cap 4` on P0 (Opus 5.5 writer + bookkeeper, high, OpenRouter pinned, 5-minute cache).
- 3 of 10 turns played (walk, search-1, check), all committed, 0 refused turns. Spent **$3.218525** (17 requests).
  Stopped by the cap: the next turn was projected at $1.02 and would have crossed $4.
- No session end ran (they come after turns 4 and 8). The ten turns and both session ends move to Part C's P6 run.
- The P0 writer page is **≈176k real tokens** (app estimate ≈110k); the bookkeeper ≈94k real (app ≈38k).
- Turn 2 took 9 writer calls: 8 `dungeon` calls were refused and retried.
