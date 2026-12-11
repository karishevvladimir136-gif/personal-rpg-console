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

## Part C — page and layer variants (2026-12-10 23:37Z → 2026-12-11)
- 23:37Z credit read (free): remaining $209.756124 (used +$3.218524 since 22:55Z = Part B to the cent).
- P6 live on the plateau (`part-c/plateau-p6/`): 4 turns + the session end after turn 4, all committed, **$3.620129**. Stopped
  by the cap before turn 5. Writer ≈48.5–52k real tokens a call (P0 ≈176k); bookkeeper ≈76–82k (P0 ≈94k).
- Layers on MERGE_ROUND_1's four turns, P6 page, writer real (`part-c/mr1/`): 16 records, $0.887934 + $0.654184
  (L2/L3 rerun on a second ledger after the first hit its own ceiling). Playtest turn 30 × L0–L3 + L0 on turn 33
  (`part-c/layers/`): **$1.148702** — stopped there, the rest would not fit Part C's $7.
- Haiku scoring of every narration (`part-c/score/ledger.jsonl`): $0.065337. Real-token count of the P0/P1/P6 requests
  (`part-c/masses/ledger.jsonl`): $0.260314. **Part C total: $6.636** (≤ $7).
- Found: the council line to a companion (MERGE_ROUND_1's tc) runs the single loop on a split campaign, so no page or
  layer variant reaches it; tc is left out of the layer comparison.
- Found: the plateau stand's 5 closed quests merged into open entries of the same subject (PLAY_4_FIXES_2's twin rule)
  and closed them — 10 open entries instead of 15, the mine's deadline missing. The stand now opens a twin apart (the
  app's own «create again in this turn»); 15 open, page check 23/23 on every variant. Parts B and C's live turns ran on
  the old stand (both P0 and P6 the same, so the comparison stands).
- Decisions by the stage's rule: page **P6** (form 5.75 over 4 turns vs P0's 4.33 over 3; fragments 7 vs 8; last column
  0 vs 0 by hand). Layer **L1** (L0 4.75 / fragments 2, L1 4.25 / 1, L2 2.75 / 3, L3 4.0 / 3 over t1, t2, t5, t30:
  L0 beats L2 and L3, not L1 — L1 has fewer fragments — so the cheaper L1 wins). L1's dialect rose (8 vs 0): for the owner.
- Default set to P6 + L1 (`diet/flags.ts`). L1's order line is now Part D′ fix 2's line word for word.

## Part D — the live check (2026-12-11, `part-d/live-check/`)
- Credit read first (free): remaining **$203.119525** (= the first read minus Parts B and C, $9.855123).
- `plateau-live.mjs --script check` on the fixed stand at the app's default (P6 + L1), Opus 5.5 writer + bookkeeper,
  high, OpenRouter pinned, 5-minute cache, cap $2: **3 of 4 turns, $1.697326**, all committed; turn 4 (the plan)
  projected at $0.64 and would have crossed $2.
- Shown: the facts table (turn 1: the DM answered day 23, about nine, the willowbark due tomorrow evening — as the table
  says); a scene fold after `move_party` (turn 2: «Scene fold 1 written (151 words)»; the server takes 60–220); the card
  on every turn; handles resolved (`p84`, `p90`, `n7`, `n23`, `t12`, `t43`, `t48`, `t56` → their records).
- Turn 3 cost $0.64: leaving the dungeon dropped `dungeon` from the writer's tools and changed the bookkeeper's list, so
  both passes restarted the cache (writer wrote 44,190 / read 0; bookkeeper 69,973 / 0).
- Haiku on the three turns ($0.008353): form 4, 3, 4; fragments 1, 0, 2; dialect 0; last column 1 (doubtful by hand).
- A first start of this run was stopped by me before any paid call (it had loaded L1's text before the long-move line
  was fixed); no ledger row.

## Part E — `pnpm eval:dm`, once (2026-12-11 00:35Z, `docs/runs/eval-dm/2026-12-11-00-35.md`)
- $0.731809 of its $1 cap. MERGE_ROUND_1's four turns, all committed (form 4, 4, 6, 4; fragments 2; dialect 4; last
  column 0). The plateau's first turn: its first writer call ran ($0.269406), then the door refused the next call — its
  worst case ($0.30 for the cached input) no longer fitted under $1 — and the turn failed («configuration»). The file
  says «the plateau 1 of 3» for that failed turn; the script now counts committed turns only and does not start a turn
  that cannot finish under the cap, so at $1 the eval plays MERGE_ROUND_1 only (`--cap 1.6` fits the plateau too).

## Part E — the gates (2026-12-11 00:32–01:30Z, keys removed)
- Typecheck pass; build pass (at `37c9cf0b`, the app code final).
- Lint: 0 errors, 37 warnings on the final code — all unused names in this stage's `scripts/diet/` files. Removed in
  `267b5809`; lint now has no warnings. The stand rebuilt three times after: the same truth file but for the «present»
  list's order, which differs from run to run.
- The full suite (`--test-concurrency=2`, started at `37c9cf0b`): **3,744 tests, 3,716 pass, 0 fail, 28 skipped**.
- MERGE_ROUND_3's stage checks on `next start` :3417 (LIVE2D_ENGINE_PREVIEW=1, no `.env.local`, no keys): all pass;
  VIEWS_1 45/46 in the sequence while the suite ran beside it (the register chip's save not seen within 10 s), 46/46 on a
  rerun alone. `part-e/stage-checks.json`. The server stopped after.
- Credit at the end (free read, 00:45:29Z): **$200.682039**; the ten ledgers add up to $12.292613.
