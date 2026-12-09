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

## Part 1 — done: 39 turns of 50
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
  at turn 18, and there is no second run for contrast in this session.
  - The loop will stop itself at its $16 guards; nothing is killed mid-turn.
  - Then the app restarts with its guard raised and the loop resumes at a $22 ceiling.
  - Part 2 costs about $0.45 in practice, so $0.8 is kept for it.
  - The next turn's worst case is now the dearest of the last ten turns, with a $0.60 floor.

- **What happened under $22:** the loop stopped itself after turn 28 at its old guard. The app restarted with its guard at $19.9,
  and the loop resumed with $0.8 kept for Part 2.
  - DM turns had grown to $0.50–0.65, so the loop stopped again before turn 40.
  - All 39 turns committed.
  - Turn 19 was the first push toward the mine; on turn 20 the player took it back out of game.
  - Turn 34 was a second push, from the story's own lead. The party was on the Pit Road at noon on day 2 when the money ran out:
    **no fight and no dungeon level.**
- The sandbox app and database are stopped. Their data is kept.

## Part 2 — done
- The tally covers all 39 turns ($0.10) and sorts the side file into 486 observations ($0.03).
- The player's last notes and its closing feedback were asked once. The answer stopped at the script's 2,500-token cap and was
  finished by asking it to go on from the cut.

## Part 3 — done
- The report: `docs/runs/playtest-model-1-report.md`. The tables: `playtest-model-1/table.md`, `tally.md` and `costs.md`.
- DEV_STATUS has a section at the top.
- Spent $21.18 of $22.

## Run 2 — turns 40–48 (the owner, 12-08 23:49) — done
- The ceiling is $30 in all. The push toward the mine is to come as an out-of-game word from the table, not as the player's
  line. Pulled 1e0bb61c first; the sandbox's own copy maps the renamed migration back, so its history still matches.
- **The table's word** went in as the composer's out-of-game question. It answered HTTP 409 and stayed pending, with no model
  call. I cancelled it with the app's Cancel and pinned the word for the DM instead; the player read it at the head of its
  screen.
- **Turns 40–47** ran on the $0.90 reserve for Part 2. Turn 47 reached «The drowned level (depth 1)». The loop stopped itself
  before turn 48.
- **Turn 48** ran alone, with $0.55 kept: Part 2 had cost $0.58 the first time, $0.32 of it the last notes on a cold cache,
  and the cache is warm right after a turn. No fight.
- **During the run** another session pushed PLAY_4_FIXES_2 to play-4. My push was rejected once; I merged without force. The
  sandbox kept serving the older build to the end.
- **Part 2:**
  - the closing feedback asked once more, whole ($0.08);
  - the tally of turns 40–48 and the second session's notes ($0.04);
  - the tables rebuilt, split by session.
- **After the run:**
  - probes on the sandbox database and on PGlite found the 409's mechanism: the claim's source has no timeline fence on this
    campaign only;
  - one probe out-of-game turn was begun and cancelled on the sandbox;
  - the sandbox is stopped, its data kept.
- Spent $29.39 of $30.
