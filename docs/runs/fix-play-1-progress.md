# FIX_PLAY_1 — progress

Branch `claude/fix-play-1` from `origin/claude/play-2b` (527cbc80). `origin/claude/play-2b-hotfix` exists but also
touches `src/components/live2d/engine/*`, not only live2d-gl and the place lifecycle — not merged (see the report).

## Part 1 — the roll's outcome is told ($0)
- `src/lib/gameplay/dm-loop/roll-outcome.ts`: the structural check (prose after the card that names the roll's
  subject or an outcome word), the retry message, the «Outcome:» mirror, the out-of-game extraction.
- Single loop and split writer: one retry with the reason; the retry's prose lands after the card; a second miss is
  accepted with the interface line «The DM did not say what came of this roll». Haiku is a recorded second opinion
  (`rolls_checked.disagreed`); only its «declared but not rolled» finding still sends a continuation.
- Public turn: `cardLines` (outcome / untold / ruling) and `outOfGame`, through the additive migration
  `202612090101_fix_play_1_card_lines.sql`; both game screens render them.
- Tests: `tests/fix-play-1.test.mjs`; four older tests updated to the new rule (structural first; the card's outcome line).

## Part 2 — rulings, threshold in time, out-of-game notes ($0)
- `roll.ruling {check, cost, ceiling}` on the card; `finish_turn.choice.ask` → a yes/no chip naming the action.
- Layer 1 (EN/RU): the ruling is applied in the same turn; a question only when the cost is a resource;
  the threshold rule holds in time (Amendment 16); out-of-game notes go on their own line and move under the story.

## Part 3 — language measured (cap $4; spent $4.08)
- Harness `scripts/eval/fix-play-1-language.mjs` (eval-only `promptVariant`, never stored) and scorer
  `scripts/eval/fix-play-1-score.mjs`; records under `docs/runs/fix-play-1/language/`.
- (a), (b), (c) ran on all four turns; (d) on t1 and t2. The guard stopped (d) t5 and tc: the call in flight crossed
  $4 by $0.08. The Haiku scoring pass did not run. The table is in the report, by own reading.
- Item 9 done: «terse is not elliptical», neutral English, «Period British» a separate switch (off by default), dialect
  voice samples only with the switch on.

## Part 4 — proof (cap $1; spent $0.72) and gates
- Turn 7 (partial: stopped at the boat but carried it one step on), turn 8 (15-cont pass), the retry path: before the
  change the real DM answered the outcome ask with a bare `finish_turn`; the retry is now a refused `finish_turn`, and
  after it the outcome was told. Records under `docs/runs/fix-play-1/proof/`.
- The answer to a refused `finish_turn` thinks at the turn's depth (fix run A3's rule kept; found by the full suite).
- The interface-line case: the stand-in DM's «[stand-in: untold roll by <name>]», a PGlite loop test, the opt-in
  Game-screen test (skips here: no Docker), and `scripts/engine/fix-play-1-check.mjs` on the synthetic turn preview.
- Gates on 096f6a74: typecheck pass; lint 0/0; full suite 3,343 pass, 0 fail, 28 skipped; build pass; headless 10/10.
- Stopped here, as the task says: the report is written; next is the owner's read and the «Needs the owner» answers.
