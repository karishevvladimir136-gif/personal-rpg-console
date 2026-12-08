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
