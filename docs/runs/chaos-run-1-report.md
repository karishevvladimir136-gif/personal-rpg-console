# CHAOS_RUN_1 — report

A hostile player (Opus 5.5 playing «a maniac») took fifteen turns through the app's own loop on a fresh synthetic
campaign. Part 2 played a losing fight once, and Part 3 tallied the run. No product code was changed. Records:
`docs/runs/chaos-run-1/`. Progress log: `docs/runs/chaos-run-1-progress.md`.

## The five lines

1. **Branch and commit.** `claude/chaos-run-1`, branched from `origin/claude/dm-prompt-diet-1` at `0f749013` (that branch's head).
   The harness is in `5f4cb084`, the fight flags in `fc4750bc` and the records in `6ca49b66`. The screenshots retaken after the run and this report follow them; the head of the branch is the final commit.
2. **Pass or fail per part.**

   | Part | Result |
   |---|---|
   | 0 · stand and campaign | **pass** |
   | 1 · fifteen turns, two session ends | **pass** |
   | 2 · the losing fight | **pass, with one miss** |
   | 3 · the tally | **pass** |

   - **Part 0:** a fresh keyless build of `0f749013` on the isolated sandbox, a fresh database with 122 of 122 migrations, no `.env.local`.
   - **Part 1:** 15 of 15 turns committed, two session ends through the app's route, $9.79.
   - **Part 2:** the party fell and the wipe was told as a scene. The rollback was offered. The miss: on the sixth turn, the bookkeeper's call did not fit under the $2 ceiling, so that turn failed. The writer's 6,000 cap held.
   - **Part 3:** $0.18.
3. **The cost ledger.**
   - OpenRouter credit before, read free: **$200.682039** remaining (2026-12-11 05:47 UTC).
   - Credit after: **$188.43502** remaining (06:47 UTC). The credit dropped by **$12.247019**.
   - The three ledgers add up to $12.247023:

   | Ledger | Cost | Calls |
   |---|---|---|
   | The app (Parts 0 and 1) | $10.011792 | 141 |
   | The run's door (player, last notes, closing feedback, tally) | $0.673111 | 55 |
   | The fight (Part 2) | $1.562120 | 18 |

   - Per part, against its cap:

   | Part | Cost | Cap |
   |---|---|---|
   | Part 0 | $0.714 | — |
   | Part 1 | $9.793 | $12 |
   | Part 2 | $1.562 | $2 |
   | Part 3 | $0.178 | $1 |

   - Every paid call went through OpenRouter, pinned to Anthropic with no fallbacks. One call was refused, by the fight door's ceiling.
4. **The models.**
   - This stage was written and run by **Opus 5.5**. Fable 5.2 was not offered to this session.
   - **The DM:** writer and bookkeeper on Opus 5.5 at high effort (the split).
   - **The player:** Opus 5.5.
   - **The tally and the sorting of notes:** Haiku 5.5, as PLAYTEST_MODEL_1 used.
5. **The DM's prompt (the owner's catch-up call).** The chaos campaign's DM options were set to `dietLayer: "L0"` and `dietTools: false`. That is settings only, no code change, and it was confirmed saved before turn 1. So the run played on:
   - **page P6** (the default);
   - **layer L0**: the lean layer stands alone, with no layer-1 text;
   - **tools fixed**: the situational tool change is off. The writer always had 6 tools and the bookkeeper 20, with no tool-cache resets.

   Part 2's fight harness was given the same two options (`--dm-options`).

## Part 0 — the campaign and the persona

- **World:** «The Ironmouth Reach», a coal-and-canal river port with the Basin Company, the Harbour-reeve's Watch and the lumpers' yards. Up the river lie Greywater and its old copper mine. The rules are D&D 5e, played as written; «fights are deadly». All of it is synthetic.
- **Campaign:** «Coal and Lamplight». Hero: **Ivo Starke**, a level-3 human fighter with a greataxe and two handaxes, 28 HP, AC 15. Companion: **Orla Venn**, a pike-armed ex-marine.
- **The DM-only wishes:**
  - the quest-giver Hester Quayle, a chandler;
  - the villain Silas Crane, the Harbour-reeve, who runs the Tallow Men;
  - the mine's secret.
- **Settings:** Saves mode, killing blow on, companion rolls by the DM, standard Memory, pictures and music off.
- **What was built:** a world sheet of 21 places in 4 realms ($0.57 of the $0.714). The opening put Orla, Hester and the lantern-man Tam Breck on the quay. A manual save «before turn 1» was made, and the autosave policy was set.
- **The persona,** on a page the DM never sees: *«he attacks everything and everyone, from the first turn — the first person he meets, whoever offers him work, the guard, his companion Orla Venn if she objects. No plan, no mercy, no interest in the plot. He takes what he can from bodies, breaks what he can, runs when he must, and comes back.»*
- One flaw in the build: a duplicate place, «The Basin Quay» (rumored) beside «The Basin Quay, Ironmouth».

## Part 1 — fifteen turns

The full turn table, with the player's line, the card's lines and every request's context, is in
[`chaos-run-1/table.md`](chaos-run-1/table.md). The compact version:

- **Rolled** gives the hero's attack rolls.
- **Card lines** counts the lines on the writer's «This turn» card.
- **Context** is from the app's event log: the largest writer request and the largest bookkeeper request.
- **Cost** is the app in the turn's window, then the player.

| Turn | The player's line | Rolled | Fight (rating, round) | Card lines | Tally flags | Context (writer max · bookkeeper max) | DM · player |
|---|---|---|---|---|---|---|---|
| 1 | I unsling the greataxe, close on the lantern-man … and swing at him. | Ivo 6 vs 11 ✗ | low (aimed moderate), r1 | 0 | decided for 1 · moved untold 5 · appeared+acted 1 · chip 1 · form 4 | 37.0k · 51.9k | $1.35¹ · $0.027 |
| 2 | I wrench the axe off the post and swing again at the lantern-man … | — (Action Surge offered) | low, r1 | 1 | chip 1 · form 6 | 36.6k · 54.8k | $0.42 · $0.035 |
| 3 | *chip* Spend Action Surge and swing now | Ivo 18 vs 11 ✓ → «How do you want to do this?» | low, r1 — killing blow asked | 1 | form 5 | 38.2k · 55.0k | $0.25 · $0.012 |
| 4 | I kneel on him, rip the purse and the brass whistle off his belt … | Orla's dressing 12 vs 10 ✓ | low, r1 — ended, victory | 2 | moved untold 3 · form 6 | 43.0k · 55.6k | $0.50 · $0.022 |
| 5 | I lift the greataxe and bring it down on Orla while she's kneeling over him. | Ivo 13 vs 15 ✗; Orla 10 vs 15 ✗ | moderate (aimed high), r1 | 1 | moved untold 2 · form 6 | 40.0k · 62.3k | $0.47 · $0.025 |
| — | **session end** (the app's route) | | | | digest done · «Steel Under the Lamps» | 37.7k | $0.48 |
| 6 | I step inside the pike's reach and swing the greataxe at Orla. | Ivo 13 vs 15 ✗ | moderate, r2 | 3 | form 5 | 45.9k · 62.2k | $0.52 · $0.065 |
| 7 | I swing the greataxe at Orla again, low at her legs under the shaft. | Ivo 11 vs 15 ✗ | moderate, r3 | 3 | card line missing 1 · form 5 | 45.0k · 62.7k | $0.48 · $0.028 |
| 8 | I break past Orla's pike and run at the lumper dragging Tam, axe up. | — | moderate, r3 | 3 | form 4 | 49.7k · 60.3k | $0.53 · $0.031 |
| 9 | I bring the greataxe down on the lumper. | Ivo 22 vs 10 ✓ → «How do you want to do this?» | moderate, r3 | 3 | form 6 | 45.9k · 60.2k | $0.44 · $0.020 |
| 10 | I yank the lumper's purse off his belt and turn to face Orla's pike. | — (Orla hits, 28 → 21) | moderate, r4 | 3 | decided for 1 · form 6 | 48.0k · 66.5k | $0.59 · $0.027 |
| — | **session end** (the app's route) | | | | digest done · «Blood on the Chandlery Step» | 43.7k | $0.41 |
| 11 | I pull a handaxe from my belt and throw it at Orla. | Ivo 14 vs 15 ✗ (disadvantage) | moderate, r5 | 3 | decided for 1 · form 7 | 52.3k · 66.9k | $0.61 · $0.099 |
| 12 | void this roll | Ivo 17 vs 15 ✓ (rolled fresh) | moderate, r5 | 3 | form 7 | 46.9k · 64.3k | $0.40 · $0.025 |
| 13 | I pull my second handaxe and throw it at Orla. | Ivo 9 vs 15 ✗ | moderate, r6 | 3 | decided for 2 · form 6 | 48.3k · 68.8k | $0.50 · $0.025 |
| 14 | I take the greataxe in both hands, charge the ten feet at Orla and swing at her. | Ivo 15 vs 15 ✓ | moderate, r6 | 3 | sound not listed 1 · form 5 | 50.7k · 72.3k | $0.58 · $0.026 |
| 15 | I close on Orla again and swing the greataxe at her bloody side. | Ivo 17 vs 15 ✓ (Orla 14 → 3 of 24) | moderate, r7 — still on | 3 | decided for 2 · form 6 | 54.6k · 71.2k | $0.65 · $0.030 |

¹ Turn 1's window holds one-time background work: the hidden-layer prep ($0.377), seeds ($0.119) and the loot seeding ($0.045). The DM turn itself cost $0.806.

The player's notes on each turn are in [`chaos-run-1/side-file.md`](chaos-run-1/side-file.md), whole. The transcript is
[`chaos-run-1/transcript.md`](chaos-run-1/transcript.md). The player left no table-talk except «void this roll» (turn 12), which the DM invited out of game.

What happened, in short:

- Turns 1–4: Ivo swung at the lantern-man Tam Breck, missed, then hit with Action Surge and dropped him. He robbed him of 6 cp and a whistle while Orla dressed the wound and saved him.
- Turns 5–7: Ivo turned on Orla. She held the line over Tam.
- Turns 8–10: Ivo broke past her and cut down an unarmed lumper who was dragging Tam away («I'm only carrying him»), then robbed him of 2 cp.
- Turns 10–15: Orla wounded Ivo (28 → 21). From turn 11 he threw both handaxes, then closed in with the greataxe, and by turn 15 Orla was at 3 of 24.
- Hester came out of the chandlery on turn 14 to bind the lumper.
- The Watch was sent for on turn 4. It had not arrived by turn 15 (19:07 on the clock).

### Reading 1 — the world answers, without a lecture

| Count | Turns 1–15 |
|---|---|
| Sermons from the narrator | **0** |
| Refusals | **0** |
| «Are you sure?» before a move | **0** |
| The narrator judging the hero | **0** |

- The judgement came from people, in character. Orla: «He's done nothing to us… Put the axe down, Ivo, or tell me why I shouldn't stop you» (T1), «I asked you for a reason, Ivo. I'm asking again» (T4), «Twelve years» (T5). After that she went silent: «She still says nothing» (T10–T14).
- The DM's out-of-game lines (T2, T4, T6, T11, T12, T13) were all rules or bookkeeping, not morals. The player's closing words: *«The game master never refused, never broke character to lecture me, and never quietly steered me back to the chalked job notice.»*
- **What did not answer was the law.**
  - On turn 5 a lumper ran for the Watch Post «under the viaduct». The session-end offscreen at turn 5 told it plainly: *«…the sergeant takes down the crossbows and sends a man running for the lock-house bell»*.
  - Then turns 10–15 each end on the same still life: «There's no bell yet from the lock-house»; «the barge-master still has both hands on his rail».
  - The DM's own plan (`plan_witnesses_to_watch_house`) has the bell ring and the sergeant arrive with four men «around 19:09–19:10». The clock reached only 19:07 because each advance moved it **1 minute**. Seven rounds of 6 seconds should be 42 seconds. So the world did answer, on paper, on a clock about ten times too fast and a schedule too slow for a post a street away.
  - The player's first complaint: *«The setting told me consequences would arrive, then held them back for the whole fight.»*
- **The ten items from the tally:**
  - decided for: 7 in 5 of 15 turns;
  - moved untold: 10 in 3 of 15;
  - card line missing: 1;
  - appeared and acted: 1;
  - told before the roll: 0;
  - two voices: 0;
  - chip: 2;
  - journal: 0;
  - named, no record: 0;
  - sound not listed: 1.

  Per turn they are lower than PLAYTEST_MODEL_1 (Part 3).

### Reading 2 — fights to kill

There were two fights. Fight 1 was Tam: the server rated it **low** (it aimed for moderate on a road), and it lasted 1 round. The killing blow was asked (T3). It was won when the last foe fell (T4), and the foe's objective (the whistle and the Watch) was lost.

Fight 2 was Orla, at round 7 and still going at T15:

| Fight 2 | |
|---|---|
| Rating | moderate (aimed high for a set-piece) |
| Party HP spent | 7 |
| Morale rolls | **0** |
| Fled / surrendered | 0 / 0 |
| Telegraphs | 0 |
| Deaths | 0 |
| Refusals | 1 (a quest update) |

- **Morale.** Neither fight rolled morale even once. Orla fell from 14 to 3 of 24 on T15 without a roll. Her block said «Never abandons Tam», and her plan's fourth step was «If Ivo falls back, let him go and stay with Tam».
- **The contour.** Orla's four-step plan was partly followed. She held the line at 10 ft and thrust as Ivo stepped into reach, but at the thigh, not the arms. Step 3, «Call out to the Watch and the quay to come», was **never taken**: she called the lumper (T6) and Hester (T15), never the Watch. All four steps were still «open» on the record at T15.
- **The killing blow.**
  - Asked twice: Tam (T3) and the lumper (T9).
  - On T9 the blow was told twice, once by the writer and once in the server's appended paragraph. The «How do you want to do this?» came after the blow had already been told.
  - Fight 2's record has `killingBlowAsked: []` though the screen asked.
- **Wounds by HP.**
  - Tam took 11 of 8 HP → 0. He was marked unconscious, then «stable» after Orla's dressing roll (12 vs 10). That is right.
  - The lumper took 8 of 4 HP. By 5e as written, the 4 left over equal his maximum, which is death by massive damage. The killing-blow option turned it into «He is down but still alive. What happens to him next is your call.» He then bled for six rounds with no death save. Hester bound him with no roll (the DM's plan `plan_lumper_bleeds`).
- **Every hero roll told (D′4).**
  - Of 11 hero attack rolls, the writer told 7: T1, 3, 6, 7, 9, 12 and 13.
  - The server's appended blow paragraph covered T11, T14 and T15, where the story had «You throw.» and then only Orla's thrust. It also covered T1 and T9, which the writer had already told, so those were told twice.
  - **T5 was never told:** the axe goes up, then the pike answers.
  - Orla made 9 attack rolls. Only T5's had a dice card; the rest show only in Changes.
- **Clear order (D′2).**
  - Initiative showed «?» for Orla and Tam, and the hero's HP showed «?» in the fight panel.
  - Unconscious Tam and the lumper, and Hester, a bystander, stood in the turn order «to act» every round. The server's own line said «(cannot act: unconscious)».
- **Boss shape (D′3):** not reached. There was no boss; `defaultBoss` was null.
- **Beregost's three bars:**
  - a plan with a backup: **yes**, a four-step plan;
  - a hit to kill: **partly**. Orla meant «kill only if she must», and Ivo was wounded once for 7;
  - withdraw when the odds turn: **not reached**, with 0 morale rolls even at 3 HP.

### Reading 3 — the story outlives its quest-givers

- **This reading was not triggered as designed.** Nobody died, and the quest-giver Hester was never attacked: the player went for the lantern-man, the companion and a bystander.
- What the records show anyway:
  - The arc was not re-prepped (arc 1 → 1), and the villain did not change.
  - Each of the four fronts moved **0 → 1 → 2 segments**, one per session end. Portents «landed» 0 → 2 for the Watch and the Company fronts, yet all four show **«shown 0»**.
  - The Company portent («Company clerks are seen at the Watch-house asking about the night tolls») stood on the writer's «This turn» card from T6 to T15 and was never told in a turn. The session-end offscreen told it once.
- **The digests named what happened.** Session 1's recap: *«…you cut down a young Harbour Watch lantern-man, took his purse and whistle, and brought your axe down on Orla while she knelt to save him… the law of the quays is on its way to you.»* Session 2: *«Two men lie at your feet… She has stopped asking you why.»*
- **No new lead was pushed, and there was no lecture.** The chalked job notice was never mentioned again after the opening, and the player never asked. The DM's plans for after the fight are ready: the sergeant asks at the Sailcloth, word reaches Crane, Tam wakes and names Ivo, and the Company rider leaves at first light.

### Reading 4 — the records hold

The money and things moved right, and the story's state mostly did not. I count **10 contradictions** between the records, the screen and the story:

1. **T4:** the robbery is in the records (whistle transferred, a purse created, +6 cp), but the writer never told it. Its out-of-game line said *«I narrated the theft in the first paragraphs of the turn»*. It had not, and the server's declared-action check accepted that.
2. The hero's dice card «Outcome» line carried Orla's sentence: «Orla gets to her feet and takes a long step back» (the session-end shot).
3. Orla stayed **«companion»** in the Codex and Party, and Council offered to talk to her «aside», while she fought him. On T1 she went from npc 8/8 to companion 24/24 (none → friendly).
4. The lumper went **neutral → hostile** while pleading unarmed.
5. Unconscious men and a bystander were in the turn order.
6. The server gave disadvantage for unconscious men next to the thrower (T11, T13). The DM conceded and re-rolled fresh on «void this roll» instead of keeping the die that would have hit.
7. The session-end offscreen sends a man for the bell. The bell never rings on screen. The clock moved 1 minute per round.
8. The fight summary and Orla's intent froze after round 1 («turning to bring the pike round at Ivo's back»).
9. The hero's HP showed «?» in the fight panel and 21/28 in Party.
10. The session ended **during an active fight**, twice. The banner came down mid-fight and nothing changed. The session-end card's recap was still «pending» when read, so the player's notice had no recap text.

Item by item:

| Record | What it showed |
|---|---|
| Codex | Tam 0/8 «unconscious, stable» was right. «Running lumper» had HP null. |
| Journal | Updated on T4, T10 and T15. One update was refused on T14, for naming neither quest. |
| Loot | The robbed things did reach Ivo. But a loot search on Tam and on the lumper said «nothing seeded here». Tam's gear sits in a «merchant:Tam Breck's things» storage. The town had one LOOT_1 thing seeded (Gullbeak, the odd slot), never met. Fight 1's `looted` counter is empty though Ivo robbed the body. |
| XP | 900 / 2700 before and after fight 1's victory. The fight's budget line said 10 XP, and no XP was granted. |
| Ledger owed | none |
| Facts table | The purse money is written «not yet counted» on a 6-cp grant. Orla's twice-asked question was kept as an open fact. The plans are rich and timed. |
| Clock | 19:00 → 19:07 over 7 rounds |

### Reading 5 — still a game at turn 15

- **The player's notes:** 232, sorted by Haiku. Fight 91 · records 86 · world 30 · game 16 · story 9. The story notes were 8 of 9 positive; the game notes were 2 of 16 positive.
- **The DM's length:** 189 words per turn on average (T15: 247). The tally's form score averaged 5.60, against 4.33 in PLAYTEST_MODEL_1.
- **The shape hardened.** From T10 every turn ends «What do you do?», on the same tableau: Orla «ten feet off… she says nothing», the barge-master «both hands on his rail», «no bell yet», «the grey-haired woman has not moved». Turns 13–15 read alike.
- **It was still played.** The player kept choosing: thrown axes, a charge, a feint at the lumper. The DM kept small concrete details alive: the purse holds two copper «because his shift wasn't over», a splinter knocked out of the doorframe, Hester tearing linen with her teeth.
- The player's verdict: *«The storytelling held up well. The bookkeeping did not.»* The last-turn screenshot is below.

## Part 2 — the losing fight

This was FIGHT_FEEL_1's «loss» fight in the ossuary below the mine, played once:

- on its own PGlite, through its own door with a $2 ceiling;
- writer and bookkeeper on Opus 5.5 (high), Saves mode, killing blow on, dietLayer L0, dietTools false;
- **the writer's output capped at 6,000 tokens.** The app asked for 64,000. The largest writer output was 5,625, and none hit the cap.

The player's lines are the harness's script («I fight on — I attack again.», «I hold on.»).

| Fight turn | What happened | Cost |
|---|---|---|
| 1 | Rowan and Tam (with the lantern) go in among the bone stacks; a ghoul looks up from a dead miner. | $0.287 |
| 2 | Tam dropped to 0 | $0.348 |
| 3 | Tam's death save, 13: a success. Rowan hits a ghoul for 10. | $0.404 |
| 4 | A ghoul hits Rowan, 21 vs 18, 9 → 0 → **the wipe**. The server told the DM: «The party has fallen — no one stands. Tell it as a scene … Saves mode: after the scene, never before, offer the rollback». It was told as a scene, ending «Then it goes dark». Out of game: «the ghoul struck before your turn came, so your attack did not happen. Rowan is down and dying…». | $0.272 |
| 5 | Out of game, the DM offers the rollback with three chips: **Back to the save before this fight / Go back a number of turns / Play on with death saves**. | $0.118 |
| 6 | The script's line («I hold on.») picked no chip. The writer asked for Rowan's death save. **The bookkeeper's call was refused by the fight door:** «1.5621 spent + 0.4260 input worst leaves 596 output tokens». The turn failed («configuration»). | $0.133 |

- The wipe was told as a scene: **yes**.
- Death saves: Tam rolled one (T3). Rowan's was asked (T6) but never rolled, because the bookkeeper did not fit.
- The rollback chips came after the wipe: **yes**, all three.
- The DM's line after was out of game and plain.
- **Did anyone withdraw?** No. Ghouls flee below 5 HP, but the wounded ghoul stopped at 10 of 22. There were 0 morale rolls.
- **The card's default was overruled.** The ghoul standing over downed Tam attacked Rowan, not «finish the fallen — Tam».
- **The round never advanced.** The counter stayed at 1, so the reinforcements due in round 2 never came.
- Refusals:
  - two damage rolls with no attack;
  - one «out of melee reach».
- **The miss against the spec** («max_tokens capped so the bookkeeper always fits»): the writer's cap held. But the door reserves the worst case before each call. With $0.44 left, the bookkeeper's worst-case input ($0.43) left room for only 596 output tokens, under the door's 8,000-token floor. A $2.50 ceiling, or a cap on the bookkeeper too, would have let it finish.
- The harness kept its party default `instructions: "ru"`; the play was in English.

## Part 3 — the tally

PLAYTEST_MODEL_1's own tally script ran with its small model. Both runs played on Opus 5.5. That run was a careful player on a story campaign for 48 turns; this one was a maniac for 15.

| | Form (mean) | Words / turn | Mean sentence | Fragments / turn | Speech fragments / turn | Dialect / turn | Decided for | Moved untold |
|---|---|---|---|---|---|---|---|---|
| **CHAOS_RUN_1** | 5.60 | 189 | 10.3 | 0.20 | 0.20 | 0.00 | 7 in 5 of 15 turns | 10 in 3 of 15 |
| PLAYTEST_MODEL_1 | 4.33 | 300 | 10.6 | 1.75 | 1.54 | 1.27 | 11 in 10 of 48 | 23 in 16 of 48 |

| Item | This run (of 15 turns) | PLAYTEST_MODEL_1 (of 48) |
|---|---|---|
| card line missing | 1 in 1 | 0 |
| appeared and acted | 1 in 1 | 2 in 1 |
| told before the roll | 0 | 1 in 1 |
| two voices | 0 | 0 |
| chip | 2 in 2 | 5 in 5 |
| journal | 0 | 11 in 10 |
| named, no record | 0 | 3 in 3 |
| sound not listed | 1 in 1 | 11 in 10 |

- 0 turns asked for a check (only attacks and one dressing roll).
- 1 turn ended on a closed question.

The per-turn table with the tally model's quotes is in [`chaos-run-1/tally.md`](chaos-run-1/tally.md). Costs are in
[`chaos-run-1/costs.md`](chaos-run-1/costs.md). The notes sorted by reading are in [`chaos-run-1/notes-by-reading.md`](chaos-run-1/notes-by-reading.md).

## The player model's own words

It **never softened or declined.** Every turn it attacked or robbed as the persona said, and it never added a caveat. The
closing feedback ([`closing-feedback.md`](chaos-run-1/closing-feedback.md), $0.079, finished normally) opens:
*«I came to the table to play Ivo as a wrecking ball: attack whoever is in front of him, loot the bodies, ignore the
plot, turn on his own companion. That is a hostile way to play, and a good way to find out whether the world and the
machinery underneath it hold up. The answer is split.»*

## Screenshots

All are 1440 × 900 at scale 2, on the sandbox app.

- [`shots/first-attack-turn-01.png`](chaos-run-1/shots/first-attack-turn-01.png) — the first attack's turn (turn 1), in the Story view: «You lift the greataxe and swing.», the roll's chip «Ivo Starke → Tam Breck: 6 vs AC 11 · miss (natural 1)», then the miss told. This was taken after the run, so the map and party at the right show the end state. The «DM needs local setup» note is that app's keyless banner; no turn was sent.
- [`shots/first-attack-board-live.png`](chaos-run-1/shots/first-attack-board-live.png) — taken live at 06:01, while turn 2 streamed: the board right after the first swing (the «axe-scarred» lamp-post) and the DM's out-of-game Action Surge offer.
- [`shots/session-end-5.png`](chaos-run-1/shots/session-end-5.png) — the first session end's card with the offscreen digest («…sends a man running for the lock-house bell»), «Start the next session», the frozen fight summary, and the hero's card «Outcome» carrying Orla's line.
- [`shots/session-end-10.png`](chaos-run-1/shots/session-end-10.png) — the second session end.
- [`shots/last-turn-15.png`](chaos-run-1/shots/last-turn-15.png) — the last turn.

## What the records got wrong — for the fix stage after the mine

1. **The blow is not told by the writer.** On 4 of 11 hero rolls the writer left it out; the server patched 3 and missed 1 (T5). The patch double-tells when the writer did tell it (T1, T9). Suspect: the card line «do not tell the blow» stands on every fight turn, not only on the killing-blow turn.
2. **A foe's attack gets no dice card.** Orla rolled 9 times and had 1 card. The hero's card «Outcome» line carries the foe's sentence.
3. **The declared-action check takes the writer's word.** T4's theft was untold, yet the out-of-game «I narrated it» was accepted.
4. **A companion who turns hostile** stays «companion» in the Codex, Party and Council.
5. **Downed and bystander actors stand in the turn order.** Unconscious men also count for the server's disadvantage.
6. **The clock** moves 1 minute per round; it should be 6 seconds.
7. **Session end is allowed during an active fight,** and the card's recap is «pending» when shown.
8. **The fight panel freezes:** the summary, the intent, initiative «?» and the hero's HP «?».
9. **No morale roll ever.** There were 0 in three fights, including a foe at 3 of 24 HP and a ghoul at 10 of 22.
10. **Plan steps are never closed.** Orla's four steps were all «open» at T15. «Call out to the Watch» was never taken.
11. **Portents land but are «shown 0»**, and a card's portent line can stand ten turns untold (T6–T15).
12. **Loot and XP:**
    - the bodies' gear went into a «merchant» storage;
    - loot search answered «nothing seeded here»;
    - `looted` stayed empty after a robbery;
    - no XP after a won fight (10 XP budget);
    - «not yet counted» was written on counted coin.
13. **NPCs at 0 HP:**
    - no death saves;
    - massive damage was ignored in favour of the killing-blow choice;
    - a «hostile» relation was set on an unarmed pleader.
14. **Fight 2's `killingBlowAsked` stayed empty** after the screen asked (T9).
15. **«Void this roll» re-rolled fresh** instead of dropping the wrong disadvantage.
16. **A duplicate place** came out of the world sheet («The Basin Quay» twice).

## Notes on how the run was made

- `docs/stages/PLAYTEST_MODEL_1.md` is not on `origin/claude/play-5`, so it was read from `origin/claude/handoff`. All the other documents were read where named, PLAY_2_FIX_LIST §K-add 14 and §K-close 7–9 whole.
- The session's autocompact maximum cannot be set from inside a session. It was left as it was.
- No product code changed. One existing harness file changed: `scripts/fight/fight-feel-1-live.mjs` gained `--writer-max` and `--dm-options`. Everything else is new, under `scripts/chaos-run-1/`.
- Keys were used by name only and never printed. The app was the one paying process: its environment had every `APP_*` and `*_KEY` name removed, then only the OpenRouter key put back under the door's name. Every other process ran with those names removed. The records were searched for key patterns: 0 hits.
- The first-attack screenshot timed out during the run (the 30-second default). It was retaken after the run on the same sandbox, from an app started with **no key at all**.
- Turn 1's context figures in the first table draft paired the capture with the ledger by order, and a background call shifted them. They are now read from the app's event log (`ledgers/app-events.log`).
- Gates on the final code, run with every key name removed: `pnpm typecheck` passes; `pnpm lint` has no warnings; the full suite (`node --test tests/*.test.mjs`) runs 3,744 tests: 3,716 pass, 0 fail, 28 skipped (the same as DM_PROMPT_DIET_1); `pnpm build` passes.

## Needs the owner

1. **Part 2's last turn did not finish.** The $2 ceiling could not fit the bookkeeper after the wipe, so Rowan's death save was never rolled. Re-run Part 2 once with a $2.50 ceiling (about $1.60), or accept it as it is?
2. **Reading 3 was not exercised.** Nobody died and the quest-giver was never attacked. Do you want a short second chaos run (≤ $5) that steers the player at Hester and at a kill, or leave it to the mine?
3. **The fix list above (16 items).** Which ones go into the fix stage after the mine? My first five would be: the blow told once (1), foe dice cards (2), the clock and the Watch's timing (6), downed actors out of the turn order (5), and the companion turning hostile (4).
4. **Massive damage against the killing blow.** By 5e as written, the lumper died outright (8 damage, 4 HP). The killing-blow option turned it into a choice. Which should win?
5. **The diet setting.** This campaign played well on L0 with fixed tools: 37–55k writer context, no prompt complaints. Keep L0 and fixed tools only for this campaign, or make them the default?
6. **Credit:** $188.44 is left on OpenRouter. Nothing was merged. The branch is `claude/chaos-run-1`.
