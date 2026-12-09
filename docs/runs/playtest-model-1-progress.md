# PLAYTEST_MODEL_1 — progress

Branch `claude/play-4`, from `a2b8fe00`. The report is [`playtest-model-1-report.md`](playtest-model-1-report.md).

## Part 0 — done
- `184e307a`: merge of `origin/claude/check-turn-1` (9592e0a8 and its document commits). Conflicts in `two-pass/runtime.ts`,
  `dm-arch-two-pass`, `integration-saves`, `merge-round-2-dungeon-saves`, `stage4-dossier` and `DEV_STATUS.md`, all resolved by
  keeping both sides.
- `0de15822`: the three settings. The knot example is out; the outcome half is «one or two paragraphs»; the Ask card follows the
  hidden-DC setting. A new test covers the third.
- Checks on the merge:
  - CHECK_TURN_1 screens 10/10; `check-turn-1` 15/15.
  - Focused tests 134/134 (saves, dungeon saves, world, the dossier, the two-pass runtime, the landing's suites).
  - WORLD_1 check 16/16; the water rescore gives the landing's table.
  - Typecheck, lint and build pass.

## Part 1 — running
- Sandbox: its own Supabase project on ports 44320–44327; the app on :3100 as a production build.
  - The app's own door preload pins OpenRouter to Anthropic, with no fallbacks.
  - The pictures autopilot and music are off, and dungeon painting is off.
- The campaign «The Patient Ann» (synthetic): `docs/runs/playtest-model-1/campaign.json`.
- Turns 2 and 3 went in as «I wait and watch.» This was the script's fault, not the player's: its reply was capped at 700 tokens
  and lost its `<play>` line. Fixed after turn 3 (2,000 tokens, and a cut reply is asked once more). Both turns are marked in the
  transcript and the records.
- Money: a DM turn costs about $0.33–0.55. Fifty turns would cost about $20, over the $16 ceiling.
  - The app's guard was raised from $13.2 to $14.2 so the ceiling is used, with about $1 kept for Part 2.
  - The loop stops before a turn could cross either guard.
  - The mine nudge moved from turn 40 to turn 18, so a fight and a dungeon level fit in the turns the money buys.

- **The owner raised the ceiling to $22 (12-08 21:57).** All fifty turns are to run, with about $1 kept for Part 2. The nudge stays
  at turn 18, and there is no Astra run in this session.
  - The loop will stop itself at its $16 guards; nothing is killed mid-turn.
  - Then the app restarts with its guard raised and the loop resumes at a $22 ceiling.
  - Part 2 costs about $0.45 in practice, so $0.8 is kept for it.
  - The next turn's worst case is now the dearest of the last ten turns, with a $0.60 floor.

## Part 2 — script ready
- `scripts/playtest-model-1/tally.mjs`: pass 3's rubric (imported as it stands) plus one Haiku pass quoting the ten items. Every
  count can be traced to a quote. The side file's lines are sorted into the tally's columns.
- Cost on turn 1: $0.003.

## Part 3 — not started
