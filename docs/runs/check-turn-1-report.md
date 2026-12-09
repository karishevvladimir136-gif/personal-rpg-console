# CHECK_TURN_1 — report (`claude/check-turn-1`)

1. **Branch** `claude/check-turn-1` from `origin/claude/play-4` at e43b4f8e. The final code is `70a39f60`; this report, the progress file and `DEV_STATUS.md` are in the commit after it.
2. **Parts:**
   - **Part 1 pass:** `ask_check` ends the turn on the hero's check; the Roll button rolls it on the server; the outcome is the next turn. Combat's own attack and damage are not on the button (see Part 1, item 3).
   - **Part 2 pass:** one SVG + CSS die for every shape, d100 as two d10s, the tumble, the 20 and the 1 with their own word and flash. 60 fps was not measured (headless here).
   - **Part 3 pass:** counted on the records, before and after. The walk's «after» was not played live (see Part 3).
   - **Part 4 pass with two misses:** t2 ended on its check in both runs, but **tc never did** (0 of 3 plays). The form held on the turns (e) adopted ran (5.50 = 5.50), but the four-turn mean is 5.00.
3. **Cost: $2.604520 of the $4 ceiling,** all of it Part 4, through OpenRouter pinned to Anthropic (`allow_fallbacks: false`).
   - DM turns: 23 calls, $2.586071.
   - Haiku scoring: 15 calls, $0.018449.
   - Everything else: $0.
4. **Full suite:** 3,546 passed, 0 failed, 28 skipped (3,574) on 70a39f60. The baseline on e43b4f8e was 3,526 / 0 / 28; the 20 more passing tests are this stage's.
5. **Model:** Opus 5.5 wrote the stage (Fable 5.2 was not offered).

## Part 1 — the turn ends on the check

1. **`ask_check` is a new tool beside `roll`, not a mode of it.** The name itself says nothing is rolled yet and the turn stops. `roll` keeps «rolled now, told now» for NPC and world rolls, damage and the fight. The fields are `roll`'s (reason, skill, difficulty in words, bonuses from the fiction, advantage and why), plus `kind: save`.
   - The DM narrates up to the moment, calls `ask_check` last, and the turn ends (`finish_turn` is implied).
   - A reply that goes on narrating after `ask_check` is refused once, with the reason. The text after the call is never kept or streamed.
   - One open check a turn. It is kept in the turn's records (migration `202612110101_check_turn_1_ask.sql`, additive) and a save carries it.
2. **The player rolls.** The Ask card in the ribbon shows who, what for, `d20 + 3` with each bonus and its source, the difficulty in words, advantage, and one **Roll** button.
   - The click sends the check's answer line as the next game turn. The server rolls it through the real `roll` (fair dice, a receipt, receipt 0 of the turn, never twice on a resume) and the DM's first message is the result.
   - The dice keep turning on the card while that turn is on its way; then the outcome card tumbles once and settles on the server's number.
   - **The player's window:** any other line instead of the click withdraws the check, and the DM is told so before the line.
   - Undo of the asking turn goes back to the open check: loading the save made after the asking turn returns to it.
   - The server's «told before the roll» refusal stays as the safety net.
3. **What stays with `roll`:** NPC and world rolls, damage, attacks.
   - **Combat:** the combat loop is not restructured. Where the campaign's interactive dice make the turn wait for the player (the existing «your roll» pause), the same die card and its click now draw the attack's d20 and the weapon's dice.
   - **What it could not reach:** the attack and the damage as two clicks. The battlefield resolves hit and damage in one `roll` call inside the DM's turn, so the damage cannot wait for a second click without changing the fight.
4. **The layer's lines** (lean layer, EN and RU) say: ask for the check and stop when the outcome is uncertain and failure would matter. The player rolls, and the outcome comes next turn. Keep turns short; a check cuts one into two short halves. They give the table's examples, say «what is certain, just say», and carry the owner's line: what is in view, say in things; what needs a roll, after the roll. DM_PROMPT_DIET_1's «no intensifiers» line comes with them.
   - The council (talking with a companion) got one line: when the talk leaves open something the hero could work out, end on `ask_check`.

## Part 2 — the die as an object

- **One component** (`src/components/dice/die-roll.tsx`), SVG + CSS, no library. Each die has its own shape (d4, d6, d8, d10, d12, d20); a d100 is two d10s (tens and units). The colours come from the campaign's palette.
- **The roll:** a tumble of 820 ms that settles on the record's number. Dice of one formula roll together and sum. A natural 20 glows.
- **The card** shows the number large, «20 + 3 = 23», the difficulty in its own block (the number only when the DM gave one), and the verdict across the card. A 20 and a 1 get their own word and a flash.
- **The same card stays in the Story** as the turn's record. Dice tumble only for a turn this page watched arrive; a reload shows them settled. Reduced motion shows the settled die at once.
- **`/preview/dice`** (behind `LIVE2D_ENGINE_PREVIEW=1`) shows every shape, the crit and fumble cards, and an attack with its damage.
- **Three fixes the screenshots showed:**
  - The Story card fits a narrow ribbon.
  - The verdict waits until the die has settled.
  - An attack's headline says «Hit» / «Miss», like its band.
  - The new labels keep the owner's 13 px floor (helper text 14 px).
- **Not measured:** 60 fps on the owner's GPU and on software GL. The tumble is CSS transforms on one SVG; the planner checks it on the owner's GPU.

## Part 3 — checks counted, before and after ($0)

`scripts/eval/check-turn-1-counts.mjs` → [`part3-counts.json`](check-turn-1/part3-counts.json). The rule is the Basic Rules': a check when the outcome is uncertain and failure would matter; what is certain is just said. Each «should» below is my reading of the turn, with the reason written in the script.

**MERGE_ROUND_1's four turns.** «Before» is every recorded run of MERGE_ROUND_1 and MERGE_ROUND_2 (32 runs). «After» is this stage's two runs (run 1, then run 2 after the «short halves» line).

| Turn | Should end on a check? | Before: rolled inside the turn | Before: told before the roll | Before: server pushback | After, run 1 | After, run 2 |
|---|---|---|---|---|---|---|
| t1 «go down and look at the knot and the gap» | no — what is in view is said in things | 8 of 8 | 4 | 8 | no check ✓ | **ended on a check** (a turn early) |
| t2 «what do the knot and the stack tell me?» | yes — Investigation | 8 of 8 (none ended on it) | 3 | 7 | **ended on the check** ✓ | **ended on the check** ✓ |
| t5 «i dance like crazy» | no (a check is defensible) | 4 of 8 | 0 | 3 | no check ✓ | no check ✓ |
| tc «what should we do next?» | yes — what the pair can work out | 0 of 7 | 0 | 0 | ended on a choice ✗ | ended on a choice ✗ |

- **Matches the rule:** 3 of 4 in run 1 and 2 of 4 in run 2. Before, none of the four turns ended on a check.
- **Rolls inside the DM's turn:** 0 of 8 after, against 20 of 32 before.
- **Told before the roll:** 7 of 20 roll turns before. After: none told the result. Twice the text said what the knot is *not* before the roll (Bess: «That's not a yard knot»); I count those as «partly».
- **Server pushback on a roll turn** (the outcome retry, a refused `finish_turn`, an `ask_check` refusal): 18 of 20 turns before; **0** after, in 8 measured turns and 3 outcome turns.
- **DUNGEON_1's walk:** 5 of its 20 turns should end on a check: 4 (pick the lock), 7 (stealth round the bend), 13 (perception in the stope), 16 (search the old gallery), 20 (the spoil heap). 0 did, and turns 4 and 20 were assumed without a roll.
  - **«After» was not played:** the walk is a scripted DM with no model in it. Twenty live turns cost about $4 (DUNGEON_1 paid $3.87 for 18) and do not fit beside Part 4.

## Part 4 — the proof ($2.60)

Records: [`check-turn-1/language/`](check-turn-1/language/) (run 2) and [`language/run1/`](check-turn-1/language/run1/).

1. **Run 1** (commit 143084ce):
   - t1: no check.
   - t2: ended on Investigation (normal). The outcome turn told the reading (12 vs 10) and ended on a choice.
   - t5: no check.
   - tc: ended on Bess's two-way choice, twice. The second play came after the council line was added.
   - The form fell to 3.50 and the turns ran 2–4 times longer than (e) adopted's.
2. **Run 2** (5db5971c, after the «short halves» line):
   - t1: ended on Investigation: «read the knot and the empty boards». That is a turn early. The roll failed (9 vs 10), and the outcome turn told it plainly: «He does not know the knot itself».
   - t2: ended on Investigation. Its outcome (11 vs 10) told the river hitch.
   - t5: no check.
   - tc: Bess's two-way choice again.
3. **The dance (t5):** the DM asked for no check either time. That is right by the rule: the dance itself is certain and nothing the player asked rides on it. The DM kept the risk in the fiction instead: Bess says «Mind the edge».
4. **The language,** scored as MERGE_ROUND_2 scored it (Haiku, pass 3's rubric, the owner's exemplar as the anchor), with the intensifier column added. Full table: [`check-turn-1/table.md`](check-turn-1/table.md).

| Variant | Turns | Mass before the story (tokens, derived) | Mean form | Form on t1 + t2 | Words / turn | Intensifiers | Ended on a check | Outcome turns (form) |
|---|---|---|---|---|---|---|---|---|
| **(e) adopted** (MERGE_ROUND_2) | 2 | 37,488 | **5.50** | **5.50** | 72 | 1 («very») | — | — |
| **(e) adopted + check-turn**, run 1 | 4 | 38,567 | **3.50** | 3.00 | 242 | 0 | t2 | t2: 4 |
| **(e) adopted + check-turn**, run 2 | 4 | 38,586 | **5.00** | **5.50** | 188 | 0 | t1, t2 | t1: 4, t2: 4 |

- **The form did not fall on the turns both rows share:** t1 + t2 is 5.50 in both. Run 2's four-turn mean is 5.00 (t1 7, t2 4, t5 6, tc 3), the same as (e) on four turns in MERGE_ROUND_1. Run 1 fell (3.50).
- **One form score per turn is noisy:** one line moved the mean from 3.50 to 5.00.
- **Intensifiers:** none in eleven turns of this stage.
- **Speech fragments** (my count): 2 in run 2 («Mr Wren.», «The ledger, please.»), 4 in run 1.
- **The halves are not yet short.** Run 2's t2 is 120 words, but its outcome is 318. (e) adopted's turns were 97 and 46 words, with the roll and its outcome inside one turn.

**Screenshots** ([`check-turn-1/screens/`](check-turn-1/screens/)). A synthetic Greywater campaign, with the app's API answered by the script (`scripts/check-turn-1/screens.mjs`, 10/10 checks):

1. The turn ending on the ask: [`1-turn-ends-on-the-ask-1440.png`](check-turn-1/screens/1-turn-ends-on-the-ask-1440.png)
2. The card before the roll: [`2-card-before-the-roll.png`](check-turn-1/screens/2-card-before-the-roll.png)
3. The tumble mid-way: [`3-tumble-mid-way.png`](check-turn-1/screens/3-tumble-mid-way.png). Also: [the dice turning while the turn runs](check-turn-1/screens/3a-rolling-while-the-turn-runs-1440.png) and [the Story card mid-tumble](check-turn-1/screens/3b-story-card-tumble-mid-way.png).
4. The settled 20 with its flash: [`4-settled-20-with-flash.png`](check-turn-1/screens/4-settled-20-with-flash.png). Also: [the card on the picture](check-turn-1/screens/4-settled-20-surface.png).
5. A d8 damage roll: [`5-d8-damage-roll.png`](check-turn-1/screens/5-d8-damage-roll.png)
6. The outcome turn: [`6-outcome-turn-1440.png`](check-turn-1/screens/6-outcome-turn-1440.png)

Also: [every shape](check-turn-1/screens/0-every-shape.png).

**Gates on 70a39f60:** typecheck passed. Lint passed with zero warnings. Build passed. Full suite: 3,546 passed, 0 failed, 28 skipped (3,574).

- **The first full run (on 9592e0a8) failed 5 of 3,574,** all from this stage. Each is fixed in 70a39f60:
  - Five new labels were under the owner's 13 px floor. The Ask card's note is helper text, now 14 px.
  - MERGE_ROUND_2's dungeon-saves test pinned its migration as the last one. It now applies the later migration after its own and checks that nothing after it touches the saves or the dungeon.
  - Two tests pinned the old DC line. The DC now sits in the difficulty block and still shows only when it is not null.

**The tool list's mass** (the dossier's estimate, `tests/stage4-dossier.test.mjs`):

| | Tools | OpenAI | Anthropic |
|---|---|---|---|
| Before (e43b4f8e) | 18 | 16,916 | 15,543 |
| After | 19 | 17,493 | 16,065 |
| Difference | +1 | +577 | +522 |

- `ask_check`: 72 words of description and 83 words in its fields, plus one sentence added to `roll`'s description.
- The ceilings are now 18,000 / 16,600, keeping the margin of about 500.
- The ordered-migrations test lists the new migration.

**Paid calls** (ledger kept outside the repo):

| Model | Calls | Input | Cache write | Cache read | Output | Cost |
|---|---|---|---|---|---|---|
| Opus 5.5 | 23 | 90 | 225,382 | 710,008 | 65,840 | $2.586071 |
| Haiku 5.5 | 15 | 27,410 | — | — | 31,412 | $0.018449 |

## Needs the owner

1. **tc (Bess's council) never ends on a check.** In all three plays the DM ended «what should we do next?» on a two-way choice. Is a choice a right ending for a planning question, or should the layer push harder toward a check (the hero's read of the docks)?
2. **Run 2 asked t1's check a turn early** («read the knot» when the player only went to look). The rule's own example, «finding who tied a knot», may pull it forward. Twice the text said what the knot is *not* before the roll. Do you want that example kept?
3. **The halves are not short yet:** 120 + 318 words for t2 and its outcome. Do you want a word limit for the outcome half, or try it in play first?
4. **The form:** it holds on t1 + t2 (5.50 = 5.50) but the four-turn mean is 5.00. Each turn has one Haiku score, so the numbers are noisy. Your reading of the turns in [`check-turn-1/language/`](check-turn-1/language/) settles it.
5. **The migration** `202612110101_check_turn_1_ask.sql` (additive) is for your database. Apply it only after a fresh full dump.
6. **A DC the campaign hides:** if the DM gives a number on `ask_check`, the Ask card shows it, as the stage asks («the number only if the DM gave one»). That is true even in a campaign whose setting hides DCs on the roll lines. Should the card follow that setting instead?
7. **Combat:** the attack and the damage are not two clicks of the player's. That needs the fight to pause between hit and damage, which is COMBAT's loop, not this stage.
8. **60 fps** on your GPU and on software GL is for the planner to check.
9. **Merging with PLAY_4_LANDING_1:** this stage touched `loop.ts`, the two-pass runtime and `context.ts` (the council line) for the check path. If WORLD_1's hook lines landed near them, the merge needs a look there.
