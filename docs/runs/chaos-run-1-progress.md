# CHAOS_RUN_1 — progress

Branch `claude/chaos-run-1` from `origin/claude/dm-prompt-diet-1` at `0f749013` (that branch's head).
Session model: Opus 5.5 (Fable 5.2 was not offered to this session).

## Before the first paid call

- **OpenRouter credit, read free** (GET credits, no model call), 2026-12-11 05:47 UTC:
  total 2,700.00 · used 2,499.317961 · **remaining 200.682039 USD**.
- Stand: a fresh production build of `0f749013` (`pnpm build`, keyless process: exit 0); the sandbox's own Supabase
  (project `personal-rpg-console-sandbox`), a fresh database, 122 of 122 migrations applied; no `.env.local`.
- The app (port 3100) is the one paying process: its environment has every `APP_*`, `*_KEY` and provider name removed,
  then only the OpenRouter key put back by name (`OPENROUTER_API_KEY`, `ANTHROPIC_PROVIDER=openrouter`); every call
  goes through the door preload (`scripts/engine/merge-play-2-door.mjs`: pinned to Anthropic, no fallbacks, its own
  ledger, a guard). The player's calls go through `scripts/playtest-model-1/door.mjs` (pinned, the run's ledger).
  Every other process (build, sandbox, psql, screenshots, the campaign builder) runs with those names removed.
- Ceiling $16: Part 1 ≤ $12, Part 2 ≤ $2, Part 3 ≤ $1.

## Log
- 05:47 credit read; nothing paid yet.
- 05:53 Part 0: campaign built (cid 6f5d3e0e…); the app's ledger $0.714 (hero draft, opening, two small checks, world sheet). DM options saved: dietLayer L0, dietTools false.
- 06:01 Part 1 running (turn 3 next; app $2.60 + player $0.06 after turn 2). Part 2 started alongside: the fight harness on its own PGlite, its own door and ledger (ceiling $2), the writer capped at 6,000 output tokens, DM options dietLayer L0 + dietTools false added to the harness's Saves + killing blow.
- 06:37 Part 1 done: 15 turns committed, two session ends (after 5 and 10), no wipe; app $10.0118 + player $0.4955 = $10.5073 (with Part 0's build). Part 2 done: $1.5621 of $2 (the party fell on the fight's 4th turn; the 6th turn's bookkeeper call refused by the fight door's ceiling reservation). Part 3 next, ceiling 11.51 across the app and run ledgers.
- 06:47 Part 3 done: last notes $0.0327, closing feedback $0.0795, tally and the notes' sorting $0.0654 (Haiku). The app stopped.
- 06:47 Credit after, read free: used 2,511.56498 · **remaining 188.43502 USD** → the run used **$12.247019**; the three ledgers sum to $12.247023.
- After: the turn table's context figures read from the app's event log (turn 1 had been paired by order and shifted); the first-attack screenshot retaken from a keyless app on the same sandbox; the gates run on the final code; the report written.
- 07:29 Gates on the final code: typecheck exit 0, lint exit 0, the full suite 3,744 tests (3,716 pass, 0 fail, 28 skipped), build exit 0. The report written; the sandbox stopped.
