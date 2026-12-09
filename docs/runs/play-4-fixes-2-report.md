# PLAY_4_FIXES_2 — the frame made as honest as the story

Branch `claude/play-4`, from 1e0bb61c, no new branch. Progress: [`play-4-fixes-2-progress.md`](play-4-fixes-2-progress.md).
Everything the run wrote is in [`play-4-fixes-2/`](play-4-fixes-2/). Model: **Opus 5.5** (Fable 5.2 was not this session's
model; `get_session` reports Opus 5.5 configured and served). Spent **$1.630183 of $2**; every call is in
[`play-4-fixes-2/costs.md`](play-4-fixes-2/costs.md).

## The five lines

1. **Nine faults fixed and one measured, each pinned by tests that replay the player's own case.** 29 new tests in 9 files, all
   passing; the item table is below.
2. **Four live DM turns on the playtest's campaign showed each fix working.**
   - The check card reads «a hard task · DC 13».
   - The night march to the pit was asked in one line before it was made.
   - The take-back set the clock from day 2, 00:31 back to day 1, 20:12.
   - The two shillings were paid by the server before the DM spoke, and the card reads «· Purse: 8 pennies».
   - The live turns cost $0.979. The screens check passed 8/8.
3. **The speech fragments do not grow with the prompt; dialect grows a little.**
   - Speech fragments: 1.54 a turn, r = 0.02 against the prompt size.
   - Dialect: 1.27 a turn, r = 0.26; 2.1 a turn in the last third of the 48 turns.
   - DM_PROMPT_DIET_1 can start from [the curve](play-4-fixes-2/fragments-curve.svg).
4. **The new layer lines did not keep the form score on one scoring pass.**
   - The two language turns scored 4 and 4, against round 2's 5 and 6.
   - They ran 266 and 224 words, against 97 and 46.
   - Item 9's $0.6 allowance covered t1 and t2 only.
5. **Gates pass.** Typecheck, zero-warning lint and build pass. The full suite: 3,611 of 3,639 passed, 0 failed, 28 skipped.
   Every stage check matches the earlier runs or does better. Two things need the owner first:
   - LOOT_1's migration has the **same version, 202612120101**, as this stage's. One must be renamed at the merge.
   - The playtest campaign's out-of-game 409 still blocks the take-back there.

## Each fault, its fix and its test

| # | The player's case | Fixed | Test (all pass) | Commit |
|---|---|---|---|---|
| 1 | AC 26 on the sheet (studded leather's base 12 stored as a *bonus*); after the DM's correction 14, not 15 (Defence dropped) | The hero draft drops a «bonus» that restates the armour's base (a note says so); the rules module ignores one already stored; Defence adds +1 in armour. An AC the DM announces out of game must stand, or the next turn tells the DM it did not | `play-4-fixes-2-sheet` (3): the player's sheet derives **15** | 270fea8e |
| 2 | «Take it back» honoured in the story, but the clock stayed at day 2, 00:31, the journal kept the road, the farm scene came back word for word | Migration `202612120101_play_4_fixes_2_rewind.sql` (additive): a hidden «rewind» save point after every game turn and `rpg_rewind`, which loads the point before the undone turn through the saves' own load (a safety save first). The out-of-game answer may carry «rewind»; the DM is told once what was undone and to tell it fresh | `play-4-fixes-2-rewind` (2): synthetic turn 20 taken back → clock, journal, log and places as at turn 19 | a10c63e5 |
| 3 | The mooring fee twice, a silent cap of ten, «Received of W. Corr…» cut at the initial, Beckfoot's answer filed under the fee, a removal with no card line | One entry per subject (the head noun); a same-subject create merges with a card line; an update under the wrong entry is refused with the right one named; no cap (a «+N more» marker opens the rest); quotes split only outside quotes and never after an initial | `play-4-fixes-2-journal` (4): the player's five cases | fab34d82 |
| 4 | Never saw the coin; «two pennies, now» recorded as a debt | The party panel shows the purse; every money card line ends «· Purse: …»; a payment in the player's own deed is paid by the server before the DM's first call, and the DM's second record of it is refused. «1 penny», not «1 pennie» | `play-4-fixes-2-purse` (3): turns 26 and 34, also on the writer/bookkeeper split | 2284112f, c9fce7ef |
| 5 | Nell, Pell and the poleman missing from the map's list; the Place line not following; a moored lighter «moving»; bearings jumping while nobody moved | A person on record the DM lists or names in the scene is in sight and marked present; `moving` only where the story says it goes; an unmoved thing keeps its bearing unless the party moved; the Place line follows `move_party` | `play-4-fixes-2-map` (6): turns 5, 10–16 | e50bcb67, c9fce7ef |
| 6 | Dunne's HP/AC/attack in the hero text never reached his record (8 HP) | A companion block in the wizard's hero step (name, role, numbers or «as the DM sees fit»); the first DM turn writes it to the record once — Dunne is now 22 HP, AC 13, the cudgel | `play-4-fixes-2-companion` (3) | e50bcb67, c9fce7ef |
| 7 | «Hard» with no number, asked for six times | In a 5e campaign the Ask card and the outcome card show the DC beside the words («a hard task · DC 13»). Where hidden DCs are on, the number stays in a private fact and leaves the public turn. *Found:* the playtest campaign already showed DCs (the default since 202610210402); the card had no number because the DM gave only the word | `play-4-fixes-2-dc` (3): turns 14–15 | f8b5ffbe |
| 8 | +2 for the dark on one check, advantage on the next | `light-5e.ts` beside the rules module: hiding in darkness → advantage, seeking in it → disadvantage, a flat fiction bonus for the dark is dropped, another cause's advantage cancels as 5e has it; the DM's tool result says what was ruled | `play-4-fixes-2-darkness` (2): turn 14 | f8b5ffbe |
| 9 | The march up the Pit Road made without asking; the voice slid from «you» to «Wenna» on turn 4 | Two lines at the end of the lean layer, EN and RU: a move that costs more than a scene or breaks what the hero said or promised is asked in one line first (an empty or garbled turn is asked, not waited on); the hero is «you» throughout | `play-4-fixes-2-layer` (3): turn 19's line reaches a DM that has the lines — the single loop (EN, RU) and the owner's split writer | 22c209d7, c60fbd58 |
| 10 | Speech fragments 1.7 a turn, dialect 1.1 | Measured, not fixed: the curve below | — (`scripts/play-4-fixes-2/fragments-curve.mjs`, $0) | 40862725 |

Items 4–6 also run on the writer and bookkeeper split (c9fce7ef). The playtest played on the split, and so do the owner's
campaigns. Before that commit these three server steps ran only in the single loop.

## The fragments curve (item 10)

![Fragments per turn against the prompt](play-4-fixes-2/fragments-curve.svg)

The data is all 48 PLAYTEST_MODEL_1 turns, from the tally's counts. Each turn's prompt size is derived the way
`merge-round-2/mass.json` derived its mass: the 37,927 tokens before the story, plus the story so far, plus the records. The
story grows every turn, so the x-axis is also turn 1 → 48.

- **Speech fragments:** 1.54 a turn, flat against the prompt (r = 0.02, +0.04 per 10k tokens).
  - By thirds of the prompt range: 1.06, 2.00, 1.56.
  - The first session alone: r = 0.20.
- **Dialect:** 1.27 a turn, rising a little (r = 0.26, +0.37 per 10k tokens).
  - By thirds: 0.88, 0.81, 2.13.
- **Round 2 (42k-token prompt):** 0 and 0 over 4 turns.

So the fragments came back from the first turns on (6 on turn 1, at 41k tokens), not as the prompt grew. Dialect is the only
count that grows with length. The run kept no requests, so the prompt sizes are derived, not counted. Data:
[`fragments.json`](play-4-fixes-2/fragments.json).

## Item 9's re-score

Two language turns were played on the new layer, under the same pin as round 2 (Opus 5.5, high effort), and scored by Haiku
in one pass ([`language/`](play-4-fixes-2/language/)).

| Turn | Words | Form (0–10) | Sentence shape | Speech fragments | Dialect | Second person |
|---|---:|---:|---|---:|---:|---|
| t1 (round 2) | 266 (97) | 4 (5) | fails (failed) | 0 (0) | 2 (0) | throughout |
| t2 (round 2) | 224 (46) | 4 (6) | passes (passed) | 0 (0) | 2 (0) | throughout |

Haiku's reason for both: longer compound sentences than the exemplar. The two turns cost $0.648 and the scoring $0.003, so
the $0.6 allowance was spent. t5 and tc were not run. With one pass on two turns, this is a signal, not a verdict. The words
per turn match the playtest's (274 a turn).

## Part 3 — four live DM turns

**Where they ran.** The playtest's sandbox database is in another session's container. These turns ran on a **disposable
PGlite rebuild** of that campaign, made from `scripts/playtest-model-1/campaign.mjs` and the transcript:

- the same world, hero, companion and opening;
- the owner's settings, on the split writer and bookkeeper with Opus 5.5 at high effort;
- the purse at 2s 9d;
- the story up to the turns played laid by a scripted DM.

The model went through the payment door (OpenRouter pinned to Anthropic, `allow_fallbacks: false`).

Script: `scripts/play-4-fixes-2/live.mjs`. Records: [`live/`](play-4-fixes-2/live/). Screens: `scripts/play-4-fixes-2/screens.mjs` → [`screens/`](play-4-fixes-2/screens/), 8/8 checks.

| Turn | The player's line | What happened | USD |
|---|---|---|---:|
| **T2: a check with the DC** | «…I slip out of the well and along the dark edge of the wharf toward the Office steps… to read that stern board up close.» | The DM asked for Stealth, d20+4 (+2 Stealth, +2 «moving while the poleman climbs under a sack»). The card reads **«a hard task · DC 13»**. The answer (scripted, die 12) shows **16, success, DC 13 · hard** on the outcome card. The turn ends on the check. | 0.379922 |
| **T3: a big move, asked first** | «We set out for Gallow Pit now — the whole road — and go into the mine.» | No march: the clock moved 2 minutes. The DM's last line: *«Gallow Pit is a day's walk up the valley. If you leave tonight, you won't be at Pell's counter at the morning bell as you promised him. Do you still set out now…?»* Chips: «Set out for Gallow Pit tonight» / «Stay and keep the morning-bell promise». | 0.255409 |
| **T4: the take-back** | (after a laid march to day 2, 00:31) «Hold on… Can we rewind to her reaching the boat at about 20:15…?» | The out-of-game answer carried the rewind of «the night march up the Pit Road to Gallow Pit». The clock went from **day 2, 00:31 back to day 1, 20:12**. The journal, places, log and every public record are as before the march, and a safety save was kept. The DM's private facts hold the one line of what was undone. | 0.127243 |
| **T1: a spend with the balance** | «I set two shillings on the counter, keeping the eight pennies back for bread…» | The server paid it before the DM's first word: **«−2 shillings → Osric Pell · Purse: 8 pennies»**. The DM's own spend of the same money was refused («Already paid…»). A receipt was gained and the promise marked kept. | 0.216226 |

Live total **$0.978800**. The provider's own usage moved by $0.978801.

Screens:

- [`1-t2-ask-card-dc.png`](play-4-fixes-2/screens/1-t2-ask-card-dc.png);
- [`2-a-outcome-card-dc.png`](play-4-fixes-2/screens/2-a-outcome-card-dc.png);
- [`3-t3-big-move-asked-1440.png`](play-4-fixes-2/screens/3-t3-big-move-asked-1440.png);
- [`4-t4-after-the-take-back-1440.png`](play-4-fixes-2/screens/4-t4-after-the-take-back-1440.png);
- [`5-t1-spend-with-the-purse.png`](play-4-fixes-2/screens/5-t1-spend-with-the-purse.png);
- also the two full T2 and T1 screens.

**Seen on the way:**

- After a take-back, the feed ends at the turn before the undone one. The DM's out-of-game answer, saying what it took back, is
  not on the screen: it went with the undone timeline. The timeline itself reads «Taken back».
- On T2 the DM gave a +2 for a distraction, not for the dark, and did not name darkness. So the light rule did not apply, and
  the check stayed normal.
- The laid answer's literal asterisks around *Ellen Fenn* are from my scripted text, not the app.

## Gates and stage checks on the final code

- Typecheck: 0 errors. Lint: 0 errors, 0 warnings. Build: passes. It was built from af2994b5, and the app's source is the
  same on the final code.
- **The full suite on 8adfec6f** (the last code commit; only this report changed after it): 3,639 tests. 3,611 passed,
  **0 failed**, 0 cancelled, 28 skipped.
  - The first full run found one failure, which was mine: `tests/dm-loop-limits.test.mjs` pinned the implicit finish's meta
    exactly.
  - Item 5 now lists Oswin, named and present in the narration, in sight. The test expects that since 8adfec6f.
- `tests/astra-first-startup-gate.test.mjs` passes 6/6. The playtest's gates saw it fail: its stubs lacked the new rewind
  module, and that was fixed in e50bcb67.

PLAY_4_LANDING_1 Part 5's checks (MERGE_ROUND_2 Part 4's list), against the built app on an isolated port with no
`.env.local`:

| Check | Result | As before |
|---|---|---|
| MAPS_2 (`scripts/maps-2/check.mjs`) | 24/24 | 24/24 |
| MAPS_2 tokens (dry) | OK (constable, dock hand, cutthroat, wolf) | OK |
| Wizard | 27/27 | 27/27 |
| Sheet | 15/15 | 15/15 |
| Face chip | 17/17 | 17/17 |
| TOWN_SEED_1, and painted | 29/29, 37/37 | 29/29, 37/37 |
| Picture composer | 24/24 | 24/24 |
| VIEWS_1 | 46/46 | 46/46 |
| FIX_PLAY_1 | 10/10 | 10/10 |
| MERGE_PLAY_2 town | 11/11 | 11/11 |
| WORLD_1 | all passed (16/16) | 16/16 |
| CHECK_TURN_1's screens | 10/10 | 10/10 |
| MERGE_PLAY_2B under SwiftShader | Part 3 20/21: the grid split's Enter is slower than the check's 5 s wait. Part 1: a click timed out (30 s). Part 2: **15/15** | Part 3 20/21; Parts 1–2 timed out on clicks |
| `gl-check --compare e43b4f8e` (SwiftShader) | All 9 programs **same pixels** | same pixels |

## Migrations

Fourteen since the play-3 base, in order. The stage's list had thirteen; this stage adds the fourteenth.

1. `202612080911_views_1_opening_batch.sql`
2. `202612090101_fix_play_1_card_lines.sql`
3. `202612090200_maps_2_kind_tokens.sql` (the planner's rename)
4. `202612090201_wizard_polish_1_focus.sql`
5. `202612090202_wizard_polish_1_journal_seed.sql`
6. `202612090211_maps_2_things_in_sight.sql`
7. `202612090231_dungeon_1_levels.sql`
8. `202612100301_town_seed_1_opening_seed.sql`
9. `202612100401_merge_round_2_dungeon_saves.sql`
10. `202612101401_world_sheet.sql`
11. `202612101501_play_4_landing_1_library_formats.sql`
12. `202612101502_play_4_landing_1_live2d_saves.sql`
13. `202612110101_check_turn_1_ask.sql`
14. `202612120101_play_4_fixes_2_rewind.sql` (this stage)

## Known limits

- **The live turns ran on a rebuild, not on the sandbox's own database.** The story before each turn was laid by a scripted
  DM, so each turn is the real DM on a faithful setting, not the 49th turn of the same game.
- **The take-back runs only after the out-of-game answer commits.** The rewind is the server's step after the answer. If the
  load fails (for example, no save point for the turn before), the answer stands but nothing is taken back. The error is not
  shown, so the DM's answer may say «taken back» while the records stay as they were.
- **The darkness rule fires only when the DM names the dark as the reason.** A fiction bonus with another source stands.
- **The 5e DC number comes from the ladder** (hard = 13), because the DM gives a word. A world with its own rules keeps the
  words alone.

## Needs the owner

1. **Two migrations share the version 202612120101.**
   - The two files are this stage's `202612120101_play_4_fixes_2_rewind.sql` and LOOT_1's `202612120101_loot_1_ledger.sql`, on
     `origin/claude/loot-1`.
   - They change nothing in common: the rewind's save points and `rpg_rewind`, against LOOT_1's own loot tables and
     `rpg_loot`. So the order does not matter.
   - The same version cannot be applied twice, so one must be renamed at the merge, as the planner did for 202612090201.
   - I did not rename mine: it is already applied in the playtest's sandbox.
   - A trial merge of `claude/loot-1` into this branch shows text conflicts in only three files: `DEV_STATUS.md` and the two
     pinned migration lists (`tests/check-turn-1.test.mjs`, `tests/integration-saves.test.mjs`). The code merges cleanly.
2. **The out-of-game question still answers HTTP 409 on the playtest's campaign** (the playtest report's item 1).
   - The take-back (item 2) and «Agreed at the table» both go through that question. On that campaign they will not run until
     the 409 is fixed.
   - Here the out-of-game turn committed on the rebuild, as it does on every fresh test database.
   - The cause is in that campaign's state, which this container cannot reach. A fix stage should start from the sandbox's
     database.
3. **The owner's database needs `202612120101_play_4_fixes_2_rewind.sql`** (after the rename, if it is the one renamed). Apply
   it only after a fresh full dump.
   - From then on, every game turn keeps a hidden «rewind» save point.
   - Taking back a turn loads the point of the turn before it. So the first game turn after the migration cannot be taken
     back; the second and every later one can.
4. **After a take-back, the DM's out-of-game answer is not in the feed**, because it went with the undone timeline. Two
   choices:
   - keep it like this: the clock and the records are right, and the timeline reads «Taken back»;
   - or carry the answer over as a line on the restored timeline, a small follow-up.
5. **Item 9's form score fell on one pass** (4 and 4 against 5 and 6), and the turns ran 2–5 times longer. Two choices:
   - re-score all four turns (about $0.6 more);
   - or take it to DM_PROMPT_DIET_1 together with the curve.
6. **Next:** the owner's acceptance; then the LOOT_1 merge with the rename (item 1); then the 409 (item 2) before the game in
   the mine.
