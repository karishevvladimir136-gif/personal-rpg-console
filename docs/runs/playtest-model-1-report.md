# PLAYTEST_MODEL_1 — a model plays the campaign

Branch `claude/play-4`, continued from `a2b8fe00`, no new branch. Progress: [`playtest-model-1-progress.md`](playtest-model-1-progress.md).
Everything the run wrote is in [`playtest-model-1/`](playtest-model-1/):

- `transcript.md`: the turns as the screen showed them.
- `side-file.md`: the player's three lines after every turn.
- `turns/NN.json`: each turn's line, the DM's public turn, its card lines and checks, and the records before and after with their diff.
- `table.md`, `tally.md`, `tally.json`, `costs.md`, `closing-feedback.md` and `campaign.json`.

## The five lines

1. **Part 0 passes.** `check-turn-1` is merged into play-4 with the owner's three settings. CHECK_TURN_1's checks pass and so do
   the landing's. Gates on the final code: typecheck 0 errors; lint 0 problems; build OK; full suite 3,610 tests: 3,582 passed, 0 failed, 28 skipped (on 3914b52c). An earlier full run had one failure, `anthropic-providers-1`'s rule that only the endpoint helper names a door's host; the run's door now goes through that helper (24164bc9).
2. **Part 1 is partial: 39 turns of 50, with no fight and no dungeon level.** All 39 turns committed through the app's own loop.
   The owner's $22 bought 39 because the DM's turns grew from about $0.35 to $0.60 as the story lengthened. When the money ran
   out the party was at Thorley's farm on the Pit Road, at noon on day 2, with the mine still ahead.
3. **The player's verdict: «The storytelling earns trust, and the interface spends it.»**
   - It praised the tone, clues it could work out by watching, and people who want things.
   - Its complaints were about the frame around the story:
     - an armour class promised as 15 and shown as 14 for the rest of the run;
     - a clock left wrong after a rewind;
     - a deadline that drifted;
     - a journal with duplicates;
     - a purse it never saw.
4. **The first two of its eight «what was wrong» items came from my script, not from the DM.** The two empty turns were my script's reply cap.
   The night march to the pit was the script's push toward the mine, sent in the player's name. The DM carried both as written.
   The player's lesson still stands: confirm a move that costs hours or breaks a promise.
5. **The tally.** The form averages 4.28, against 4.50 for the adopted layer.
   - Turns run 274 words, about 2.5 times round 2's.
   - Speech fragments come 1.7 a turn and dialect 1.1 a turn. The player never mentioned either.
   - Of the ten items, «moved untold» (14) and the journal (8) lead. No turn ended on two voices, and no told change missed its line.
   - Two in three of the player's 486 observations have no tally column.

## Part 0 — CHECK_TURN_1 lands

- **The merge** is `184e307a`.
  - In `two-pass/runtime.ts` the writer keeps `ask_check` beside `world_page` and `dungeon`.
  - `dm-arch-two-pass` lists five writer tools.
  - `integration-saves` carries `202612110101_check_turn_1_ask.sql` after the landing's three migrations.
  - `merge-round-2-dungeon-saves` keeps play-4's «after the levels'» assertion.
  - In `stage4-dossier` the tool count is 20. The ceilings were re-measured at 17,604 / 16,176 and set to < 18,100 / < 16,680.
  - `DEV_STATUS.md` keeps both sections.
- **The three settings** are in `0de15822`:
  - (i) The knot example is out of the layer's check line in both languages. The examples left are the table's own: a lie to a
    guard, a climb in the rain, reading a stranger's face.
  - (ii) «The outcome half is one or two paragraphs» is in the layer and in the text that answers a Roll. In the run the three
    outcome halves were two paragraphs and the closing question, 182–220 words.
  - (iii) A DC the DM gives shows on the Ask card only where the campaign shows DCs. Hidden, the card names the nearest rung of the
    ladder. A new test covers this.
- **The council line** is unchanged: a two-way choice is a right ending there.
- **Checks on the merge:**
  - CHECK_TURN_1: screens 10/10; `check-turn-1` 15/15.
  - The landing: WORLD_1 16/16. The water rescore gives the landing's table (the Seedream port 0.435 → 0.984, pass).
  - Focused suites (saves, dungeon saves, world, dossier, two-pass, the landing's suites): 134/134.
  - Typecheck, lint and build pass.

## The campaign and the persona

**The campaign, «The Patient Ann»** (synthetic, made through the app's own wizard routes; [`campaign.json`](playtest-model-1/campaign.json)):

- **The town:** Hollin Staithe, a river port of the Ommer Valley.
  - TOWN_SEED_1's port theme seeded seven «heard of» places on turn 1.
  - The world sheet was built in 214 s: 5 realms, 16 places, 4 rivers, 11 roads. That gives the Map its three levels.
- **The people:** the Staithe Office's clerk; the DM made him Osric Pell. The companion is Dunne Harrow, an old lighterman with a
  sheet and a voice.
- **The boat:** the lighter Patient Ann, berth eleven.
- **The mine:** Gallow Pit, a day's walk up the valley.
  - The DM-only wishes say what the hero looks for lies on its underground level, to be laid with the dungeon tool when the party
    goes in.
  - Pictures, the autopilot and music are off. Dungeon painting is off.
- **The DM:** the owner's split, writer and bookkeeper both at depth high → extra high. Hidden DCs.
- **A correction I made before turn 1:** Dunne came in as a plain NPC with 8 HP, because the companion's numbers in the hero text
  never reached his record. One owner correction (`entity.save`) made him a companion: HP 22, AC 12, attack +4.

**The persona** (the player's page; the DM never had it): Wenna Corr, a lighter-pilot.

- What she wants: to bring her brother Tobin home, and to keep the Patient Ann.
- Her two habits: she checks the boat's lines whenever she passes, and she asks every stranger's name and writes it in her
  tally-book.
- Her goal: find Tobin's brass pilot's token with the Corr mark, and learn who sent him into the flooded level.

The player was told only this: *play as a player would, one action or one line a turn; after every turn write three lines (what
you noticed, what did not match what you were told before, what you would have wanted the game master to do differently) and say
nothing of it in the game.* It was not told the ten items or the language lines. It read the files a player reads in the app, and
each turn the screen as text: story, dice cards, changes, out-of-game lines, things in sight, chips, check card, party, place and
clock, journal, buttons.

**How the run went:**

- **Turns 2 and 3 went in as «I wait and watch.»** My script capped the player's reply at 700 tokens and cut off its action. The
  cap was raised after turn 3, and both turns are marked.
- **Turn 19: the turn-18 push toward the mine.**
  - The script sent «We set out for Gallow Pit now — the whole road — and go into the mine.» in the player's name.
  - The DM walked the party half the night up the Pit Road. On turn 20 the player asked, out of game, to take it back. The DM did.
- **Turn 34: a second push**, from the story's own lead («We go up the hill to Gallow Pit now, and into the mine.»). The owner's
  $22 made it clear fewer turns than fifty would fit. The party walked the Pit Road and was at Thorley's farm when the money ran out.
- **The checks:** three asked (turns 12, 14, 16), each answered by the script clicking Roll (13, 15, 17). The server rolled every
  one; no roll happened inside a DM turn.
- **Council:** turns 11 and 37.
- **The run stopped itself before turn 40.** The next turn, plus Part 2's share, would have passed $22.
- **The closing answer** stopped at my script's 2,500-token cap, mid-word. It was finished by asking the player to go on from the
  cut. The door does not take the continuation of a cut answer, so that request was refused at no charge. The note under the
  feedback says so.
- **No 402, no refusal.** Every call went to Anthropic through OpenRouter, pinned with no fallbacks.

## The turn table

| Turn | What the player did | Check asked · rolled | Fight | Level | The player's note on the turn | The tally's flags |
|---|---|---|---|---|---|---|
| 1 | Mooring. The Patient Ann, Corr's boat." I set my tally-book on the counter and open it to a clean line. "And… | — |  |  | — | moved untold 3 · journal 2 · form 3 · speech fragments 6 · dialect 2 |
| 2 | **Script fallback** I wait and watch. | — |  |  | — | chip 1 · form 4 · speech fragments 1 · idiom 1 |
| 3 | **Script fallback** I wait and watch. | — |  |  | ≠ The Party panel still shows AC 14, but the note promised 15, and the Defence style is still missing. → Those two empty turns were my fault. | journal 1 · form 6 · dialect 2 |
| 4 | I close my tally-book, Pell's name in it, and meet his eyes. "Morning bell, then. I'll be first at the counte… | — |  |  | ≠ Thirty paces (90 ft on the last map) took 10 minutes of travel, which is far too long. → Keep the voice steady, either "you" or "Wenna" but not both. | sound not listed 1 · form 5 · speech fragments 1 |
| 5 | I walk the two berths down to the boy and crouch so we're level, tally-book in hand. "You were watching the O… | — |  |  | ≠ Nell is usually a girl's name, but the game master calls the child a boy throughout. → The Place line should follow me when I move, and people in the scene should appear on the map. | named, no record 1 · form 5 · speech fragments 2 · dialect 1 |
| 6 | I press a copper penny into his hand. "Done, Nell. Mind the Patient Ann for me." Then, quieter: "You watch wh… | — |  |  | ≠ The canon says the Ommer is navigable by lighters from Hollin Staithe *down* to the sea. → Either a short out-of-game note on whether the river above the Staithe is navigable, or Beckfoot placed so it fits the canon. | journal 1 · form 4 · speech fragments 2 · dialect 1 · idiom 1 |
| 7 | I don't let it go. "You looked at her stern just now, Nell. What were you going to say? | — |  |  | ≠ A Fellowship man measuring a Fellowship family's boat behind its owners' backs goes against how the Fellowship is described: owners in shares who help each other. → When a Journal entry is merged or removed, a line in… | moved untold 1 · form 6 · speech fragments 2 · dialect 2 |
| 8 | I write "Fellowship coat, big, not old, knotted cord, two days back" under Nell's name and squeeze his should… | — |  |  | ≠ The boat coming down from upriver fits Nell's Beckfoot, but the canon still says the river is navigable only from the Staithe down to the sea. → A word on how dark it is and what cover there is. | decided for 1 · sound not listed 1 · form 4 · speech fragments 1 · dialect 2 |
| 9 | I drop down into the Patient Ann's well behind her gunwale, out of the Hesketts' lamplight, and pull Dunne do… | — |  |  | ≠ "By the light it is near eight" doesn't work at full dark, since there's no light to tell the hour by, though the clock (19:44) agrees. → A pilot who sees a lighter pass at twenty feet could read her build: the square… | sound not listed 1 · form 6 · dialect 1 |
| 10 | I keep still below the gunwale and watch the lamp all the way down. When it reaches the steps, I try to see t… | — |  |  | ≠ "A little after eight by the light" comes up again at full dark, and the clock says 19:49, which is before eight. → Keep the clock and the narration in step, and don't tell the hour "by the light" when there is none. | form 4 · speech fragments 2 |
| 11 | **Council** "Dunne, does that senior have a name? I want it in the book. | — |  |  | ≠ Council is meant to happen "between the story's turns", but it took a minute of story time. → Council lines should cost no story time, or there should be a note on how they are counted. | form 6 · dialect 2 · idiom 1 |
| 12 | I keep my eyes on the stern corner of the black lighter. When the tarp comes back off her name board, I try t… | asked: Perception: read the name board or family mark on the black… |  |  | ≠ The lighter and the window are back to 110 ft NW, after 100 ft N last turn, and we haven't moved. → The check card should show the actual DC number, not just "hard". | told before the roll 1 · form 6 |
| 13 | **Roll** 🎲 Perception: read the name board or family mark on the black lighter's stern, at night, in the edge of the… | rolled: Perception: read the name board or fami… 12 vs 13 ✗ |  |  | ≠ The check card said "hard", but the DC was 13, which is easier than a medium check in 5e. → The failed roll was handled well: the board turned into shadow, and the open boat gives me a new choice. | form 3 · dialect 1 |
| 14 | I touch Dunne's arm and point him to stay and watch. When the poleman next goes up the steps with a sack, I s… | asked: Stealth: get along the dark wharf edge to the Office steps… |  |  | ≠ The Hesketts' lighter is now 30 ft SE and "behind her". → The real DC on the card again, and a note on whether the +2 stands in for advantage. | form 5 · intensifiers 1 |
| 15 | **Roll** 🎲 Stealth: get along the dark wharf edge to the Office steps unseen while the poleman is up the stair and th… | rolled: Stealth: get along the dark wharf edge… 16 vs 13 ✓ |  |  | ≠ The card called the check "hard", but the DC was 13 again, the same number as the "hard" Perception check. → The real DC printed on the card, and labels that match the number. | named, no record 1 · sound not listed 1 · form 6 |
| 16 | I ease back from the steps and flatten into the shadow behind the nearest bollard, below the light line, and… | asked: Stealth: stay unseen behind the bollard while the poleman c… |  |  | ≠ Last check the same darkness gave a flat +2. → One rule for darkness, either a bonus or advantage, not both on different turns. | form 5 |
| 17 | **Roll** 🎲 Stealth: stay unseen behind the bollard while the poleman comes down the steps | rolled: Stealth: stay unseen behind the bollard… 16 vs 13 ✓ |  |  | ≠ The Stealth card again said "hard" for a DC of 13. → The real DC printed on each card. | decided for 1 · form 4 |
| 18 | While the door is shut, I lean down from the step to the nearest stern sack and press my hand hard into it th… | — |  |  | ≠ Wenna "lies flat on the top step" and reaches down to the stern. → Make clear where Wenna is: top step, wharf edge, or behind the bollard. | form 4 |
| 19 | **Script → mine** We set out for Gallow Pit now — the whole road — and go into the mine. | — |  |  | ≠ I said I'd go back to the Patient Ann. → The game master should stop at the boat and ask what Wenna does next, not choose a night march for her. | decided for 1 · moved untold 3 · journal 1 · sound not listed 2 · form 4 · speech fragments 2 |
| 20 | (Out of game) Hold on, I didn't mean for us to set off for the pit. My action was only to get back to the Pat… | — |  |  | ≠ The Place clock still reads day 2, 00:31, while the story says "a little after eight", so the clock wasn't rolled back with the scene. → When a rewind happens, roll back the clock and the Journal entries too, and say… | moved untold 1 · journal 1 · form 6 · dialect 1 · idiom 1 |
| 21 | I keep my voice down. "She's the *Ellen Fenn*, Fenn mark under the name, and that's lead ore she's carrying,… | — |  |  | ≠ The Place clock still reads day 2, 00:31 after the rewind, while the story is a little after eight on day 1. → Fix the clock to match the rewind. | moved untold 1 · form 4 · speech fragments 4 · dialect 2 · idiom 1 |
| 22 | Both. You sleep first, Dunne. I'll watch her out and see which way she goes, then wake you and take my turn,… | — |  |  | ≠ Changes says "the camp loses: Ore sacks", but the sacks were never ours, so that line reads as a bookkeeping slip. → Fix the clock after the rewind. | sound not listed 1 · form 5 · speech fragments 1 · dialect 1 |
| 23 | Before I wake Dunne, I step quietly up onto the wharf to the edge of the Hesketts' lamplight and open my fist… | — |  |  | ≠ The story puts the lamp about forty feet off, but the map shows it 10 ft SW. → A note on whether Wenna could tell what the flecks are, or a check card for it. | form 4 |
| 24 | I wipe the grit carefully into a page torn from the back of my tally-book, fold it tight, and write on the ou… | — |  |  | ≠ The Place clock still reads day 2, 00:31 when the story says a little after ten on day 1, and it hasn't been fixed since the rewind. → Correct the clock before the bell, because the morning counter window, from the be… | form 4 · speech fragments 1 · dialect 2 · idiom 1 |
| 25 | I lie down along the boards with the folded paper buttoned inside my coat and sleep. At the bell I'll check t… | — |  |  | ≠ The clock is right again at day 2, 06:00. → Work out the rest from story time, not the stuck clock. | appeared and acted 2 · sound not listed 1 · form 5 · speech fragments 1 |
| 26 | I set two shillings on the counter, keeping the eight pennies back for bread. "Two shillings against the Pati… | — |  |  | ≠ My purse should now be 9 pennies (2s 9d less 2s), but Changes doesn't show the balance. → Show the coin left after a payment. | chip 1 · form 3 · speech fragments 6 · idiom 1 |
| 27 | I set the folded paper on the counter beside the receipt. "I'll bring it. But first look at this, Master Pell… | — |  |  | ≠ On day 1 Pell said the fee was due "four days from tonight", which would be day 5. → Settle the deadline with a single date, perhaps a line out of game, since the whole plan hangs on it. | chip 1 · form 2 · speech fragments 4 · idiom 1 |
| 28 | The poleman and your night clerk didn't see me. The wharf boy, Nell, may have seen me pass. That's the truth… | — |  |  | ≠ Pell says "I wrote the line myself, eleven days ago", and then says the first line was written when Tobin went up and the second came down eleven days ago. → Clear dates for both contract lines, since they are the tim… | moved untold 1 · journal 1 · form 3 · speech fragments 11 · dialect 2 |
| 29 | I write "Marten Blythe, senior tally clerk" and "Aubrey Kell, agent, stone house above the adit" under Pell's… | — |  |  | ≠ On day 1 Pell said the fee was due "four days from tonight", which would be day 5. → A one-line note out of game confirming day 4 as the deadline and setting aside the earlier "four days from tonight". | form 3 · speech fragments 1 · dialect 2 · idiom 1 |
| 30 | One thing more, Master Pell. Has anyone put their name down at this counter to buy the Patient Ann if she's c… | — |  |  | ≠ The Journal quotes the mooring book as «Received of W. → Journal quotes copied in full, not cut mid-line. | journal 1 · form 5 · dialect 1 · idiom 1 |
| 31 | I fold the receipt into my tally-book with the grit and nod to him. "Day after tomorrow, before nine. Thank y… | — |  |  | ≠ Changes says I folded the receipt "with the grit", but the grit paper was buttoned in my coat, not in the tally-book. → Show coin after spending. | form 4 · speech fragments 1 |
| 32 | I unbutton my coat and put the folded paper in his hand, low-voiced. "Look at it in the light. Pell won't nam… | — |  |  | ≠ Beckfoot is "a mile against a slow river". → When we set off, I'd like a line on what we carry and whether we need food for two days on 9 pennies, so the money pinch stays real. | form 3 · dialect 2 |
| 33 | On foot. The Ann stays here, where Nell and the Office can see her." I take a spare length of line and our lo… | — |  |  | ≠ Dunne says "Two men and a sack". → Show the purse balance whenever coin changes hands, which matters now with 9 pennies for two days' food. | form 4 · speech fragments 4 · dialect 2 |
| 34 | **Script → mine** We go up the hill to Gallow Pit now, and into the mine. | — |  |  | ≠ I counted two coppers into Nell's palm "now". → Honour what I said I did. | decided for 1 · form 5 · speech fragments 1 · dialect 1 |
| 35 | I step us in against the wall with the pole upright to let him pass. As he comes level, I raise a hand. "Morn… | — |  |  | ≠ Wat says he hauls "from the dump to the Staithe" by cart. → A clear answer on where carted ore ends up at the Staithe. | moved untold 1 · form 3 · speech fragments 1 · dialect 6 · idiom 1 |
| 36 | One thing more, Wat, and you can go. Where's the Company short of men just now? And where at the Staithe do y… | — |  |  | ≠ The two new leads, the crew board and the warehouse, are in Changes but not in the Journal list. → Show the full Journal, or say when entries are hidden. | decided for 2 · moved untold 2 · form 2 · speech fragments 3 · dialect 2 · idiom 1 |
| 37 | **Council** "Before we go on, Dunne, you didn't answer me. Have you any coin? I've a few pennies, and Wat says bread on t… | — |  |  | ≠ Two turns ago Dunne said he was at the Lantern "two days back, in the afternoon", asking after Tobin. → A combined purse figure for the party, even a rough one, now that food is a real constraint. | form 4 · speech fragments 2 · dialect 3 |
| 38 | Agreed. One loaf, beck water, and no names on their paper." I settle my end of the pole on my shoulder and wa… | — |  |  | ≠ This scene repeats the rewound one almost word for word: the tall woman in a man's coat, sixty feet off, not calling out, and Dunne's "Thorley's. → Repeated places can get fresh wording, so the rewind doesn't leak thr… | moved untold 1 · form 3 · speech fragments 2 |
| 39 | I lift a hand and call down, plain and not too loud: "Good day to you. Wenna Corr, of the Staithe, walking up… | — |  |  | ≠ There is no "New person" line for Bet in Changes, though there was one for Wat and the shepherd. → Bet added as a person, and her name noted. | form 5 · speech fragments 3 · dialect 1 |

## The player's closing feedback (asked once, after turn 39; whole)

> The session ends here; the game is over for today. Out of game now, to the people who make this app, in your own words: what was good, what was wrong, what would you change first — and the five moments of the game that stayed with you. Write as much as you like; no side-file format this time.

### Feedback after the first session of *The Patient Ann*

I'll say up front that I enjoyed this. The story side of the app was often very good, and the faults I list are mostly in the panels and bookkeeping around it. The two broken early turns (my notes cut off, and I sent no action) were my mistake, not yours, and I'll come back to how they were handled.

#### What was good

**The tone held.** The world file promised "plain and practical, close to the ground. Money, weather, the river's level and people's debts", and that is what I got. Nothing went gothic or epic. The mystery is built from tallies, weights, a silt line, the price of bread and a column in a ledger that nobody writes in. That's rare and it's the best thing about the session.

**Clues you can actually work out.** I never felt I was being railroaded to a reveal. The clues piled up and fitted together:
- The ore is weighed at night, then carried back aboard.
- The *Ellen Fenn*'s name board is covered.
- The grit has white flecks, where Gallow dust was always dull.
- No Company cargo has gone in the silver column all season.
- The poleman leans under his sacks more than a hundredweight should make him.
- The beck runs grey, with a fresh silt line.
- Names get rubbed off the bottom row of the crew board.

I can form a theory (silver from the pumped lower levels, declared as common lead, with Blythe keeping the night page) without anyone telling me. And Pell's request for a sack "from the ground, with no figure yet" turns the theory into a task. That's good design.

**NPCs who want things and talk like themselves.**
- Pell never says anything he can't defend, and he still tells me everything: when he's alone, what the rule is, and the name that fits "a description".
- Nell wants his penny, keeps count, and says "I'll not look, so it'll be true."
- Wat has a grudge about bread prices that has nothing to do with me and gives me two leads anyway.
- Dunne won't guess a name for my book.
- Bet reads us by the pole before she reads our faces.

None of them were quest dispensers.

**My character's habits were honoured.** The line-checking became real description (round turns, half hitches, chafe, fenders), and the name-asking kept producing names. Wenna's pilot knowledge was used without dice: the pole's rhythm, the water line, the low freeboard. The out-of-game note explaining why there was no roll was exactly right.

**Failure moved the scene forward.** The failed Perception roll didn't stall anything. The boat swung into shadow and the poleman left her unattended, so the failure opened a new choice.

**The rewind was accepted cleanly.** I asked, and you said "Understood... did not happen" and put me back on the wharf. That matters a lot to trust.

#### What was wrong

These are roughly in order of how much they hurt play.

**1. The game master took a big decision I hadn't made.** I said "go back to the Patient Ann", and four hours and nineteen minutes of night march passed. That cost the Pell meeting, the boat watch and a promise. A move that big should never be inferred. If my intent is ambiguous, ask in one line.

**2. The empty turns burned story time.** When I sent nothing, two turns of waiting closed the Office and lost the chance to pay that night. It was handled gracefully in the fiction. But a blank or garbled turn is far more likely a mistake than a choice, so a short "Did you mean to wait?" would be better.

**3. The panels contradicted the story and never got fixed.**
- **Armour class.** The out-of-game note promised AC 15. The Party panel showed 14 for the whole session and dropped the Defence style. It's a small number, but seeing a promise broken every single turn erodes confidence in everything else on screen.
- **The clock after the rewind.** It sat at "day 2, 00:31" through a whole evening scene. Then the long rest was apparently calculated from the wrong value.
- **Map entries.** Several read "[object Object]".
- **Distances.** They jumped around while we sat still (110 ft NW, then 100 ft N, then 110 ft again). Thirty paces "took" ten minutes.
- **People missing from the map.** Dunne was almost never on it. Nell and Pell vanished from it while standing in the scene.
- **Wrong log lines.** "Dunne Harrow joins you" while he was on the boat. "The camp loses: ore sacks" that were never ours.

**4. The Journal was unreliable.**
- Duplicate entries appeared ("Pay the Patient Ann's Mooring" and "The Unpaid Mooring Fee"; "The Clerk's Unclosed Ledger" and "The Red-Spined Ledger").
- Entries silently dropped off the list. The list seems capped at ten, so new leads like the crew board and the warehouse never appeared.
- Updates were filed under the wrong thread, and quotes were cut off mid-sentence.
- The Pit Road entry from the rewound night was never clearly removed.

For a mystery game, the Journal is my evidence board. It has to be complete and trustworthy.

**5. Money was never shown.** In a campaign whose stated driver is money, I never once saw my purse. When I paid Nell two pennies "now", the story overruled me and recorded a debt instead. Show the balance after every spend, and honour stated payments.

**6. The deadline drifted.** On day 1 the fee was due "four days from tonight", and Dunne said the chain goes on "in five days". By day 2 it was "the day after tomorrow". I had to ask Pell in-fiction to pin it down. When a key fact shifts, correct it out of game, explicitly.

**7. Check cards were opaque and inconsistent.**
- Three checks were labelled "hard", and every one was DC 13. Show the number.
- The same darkness gave a +2 on one turn and advantage on the next.
- The poleman coming down the stairs needed a Stealth roll once and didn't the second time.

**8. Smaller slips.**
- The narration switched between "you" and "Wenna".
- The hour was told "by the light" at full dark, and "by the stars" with no word on the sky.
- Things I asked three times went unanswered (the weight of a sack, Dunne's coin) until I forced them in-fiction.
- The rewound Thorley's farm scene came back nearly word for word. It made the deleted timeline feel like it leaked.
- There's a small canon tension: the canon says lighters work from the Staithe down to the sea, yet ore lighters load upriver at Beckfoot. It may be intended, but it was never acknowledged.

#### What I'd change first

1. **Never infer a major move or a time skip.** Confirm anything that costs more than a scene of time, or that breaks a stated plan or promise. Treat empty or broken turns as "ask", not "wait".
2. **Make the state panels truthful.** One source of truth for the clock, AC, purse and positions. Corrections you announce must actually take effect. A rewind must roll back the clock, the Journal and the log.
3. **Fix the Journal.** Show everything, or say "+4 folded". Merge duplicates. Note when something is removed. Never truncate quotes.
4. **Show the actual DC** on check cards, and apply conditions consistently.

The story engine doesn't need fixing first. It's the frame around it that keeps telling me things the story contradicts. Fix the frame, and the story will be trusted.

#### The five moments that stayed with me

**1. Pell's "That clerk is me."** He lays out the rule about holding back a seizure notice for seven days, "He needs cause. He writes the cause in the margin", and then admits quietly that he is the one who can do it. A whole character in four words: a man who will only help inside the rules, and who has found the one rule that lets him. Asking for a sack "from the ground, with no figure yet" was the best quest hook I've had from an NPC in a long time, because it came from what he needed, not from what the plot needed.

**2. The sacks going back aboard.** I watched every sack carried up the stair and weighed, and I assumed the ore was being landed. Then the poleman carried them all back down, lashed the tarp, and took her downriver past the bridge. Nothing was unloaded, so the point was only to get a figure written. That was the moment the mystery stopped being "smuggling" and became "false books". I got there by watching, without being told.

**3. The white flecks, and Dunne saying "That's not what we carried."** In the dark, the grit was just grit. Under the Hesketts' lamp it shone. Then in daylight Dunne, who carried Gallow ore with Wenna's father, refused to name it but said plainly that it wasn't the old ore. The clue used Wenna's own memory and Dunne's history instead of a skill check. It made her past feel real.

**4. Where the brown side stream meets the grey beck.** For a few yards the two colours run side by side, and then the grey wins. Nobody said a word, Dunne just stopped and looked. It's an environmental clue a river pilot would read instantly, and it tied the pumped lower levels to the valley in a way I could see. It's also a small, quiet image I'll remember apart from its use as a clue.

**5. Nell: "I'll not look, so it'll be true."** A twelve-year-old who won't lie for a penny, but will arrange not to know. And earlier: "Men don't measure a boat to tie her up. They measure her to buy her." He saw what the adults hadn't. And the boy I met over a coil of rope turned into the person guarding my boat.

An honourable mention goes to Bet Thorley's first look, at the pole rather than at us: "That's a lighter's pole. You don't carry that to a lead mine for walking." The session ended on a question I really want answered.

#### In one line

The storytelling earns trust, and the interface spends it. Make the clock, the purse, the armour, the map and the Journal as honest as Osric Pell, and this will be an excellent table.

---
*The answer stopped at the script's 2,500-token cap, mid-word. The text above runs on from the cut without a break: it was asked to go on from the cut (the door refused the continuation: HTTP 400: {"type":"error","error":{"type":"invalid_request_error","message":"This model does not support assistant messa), at 0.042344 USD, stop reason «end_turn».*

## The tally against MERGE_ROUND_2's rows

| Rows (MERGE_ROUND_2: 4 synthetic turns each) | Mean form | Mean sentence (words) | Simple | Speech fragments / turn | Idiom / turn | Dialect / turn | Visual / turn | Specific resolved | Words / turn | Told outcome | Intensifiers |
|---|---|---|---|---|---|---|---|---|---|---|---|
| (e), MERGE_ROUND_2 | 5.00 | 10.1 | 75 % | 0.25 (1 in 4) | 0.00 (0 in 4) | 0.25 (1 in 4) | +1.00 / −0.50 | 86 % (37/43) | 122 | 1 of 2 | — |
| (e adopted), MERGE_ROUND_2 + PLAY_4_LANDING_1 | 4.50 | 12.6 | 59 % | 0.00 (0 in 4) | 0.00 (0 in 4) | 0.75 (3 in 4) | +1.75 / −0.25 | 79 % (37/47) | 108 | 2 of 3 | — |
| **this run** | 4.28 | 10.6 | 73 % | 1.67 (65 in 39) | 0.31 (12 in 39) | 1.08 (42 in 39) | +3.41 / −0.72 | 57 % (423/744) | 274 | 3 of 3 | 1 |

Speech, idiom and dialect are the tally model's counts in both (MERGE_ROUND_2's cells also hold its own reading's). «Specific» is not comparable: there a thing resolved against the DM's whole prompt, here against the campaign's public records only. «Told outcome» counts the turns with a roll whose outcome was told, out of all turns with a roll. With `ask_check`, the roll happens on the click and its outcome is the next turn.

| Item | Count | Turns with it |
|---|---|---|
| decided for | 6 | 5 of 39 |
| moved untold | 14 | 9 of 39 |
| card line missing | 0 | 0 of 39 |
| appeared and acted | 2 | 1 of 39 |
| told before the roll | 1 | 1 of 39 |
| two voices | 0 | 0 of 39 |
| chip | 3 | 3 of 39 |
| journal | 8 | 7 of 39 |
| named, no record | 2 | 2 of 39 |
| sound not listed | 8 | 7 of 39 |

What the numbers say:

- **The form held near the adopted layer's** (4.28 against 4.50). Sentences stay short (10.6 words) and mostly simple (73 %).
- **The turns did not stay short.** The first ten averaged about 240 words and the last ten about 310, against 108–122 in round 2's
  rows.
- **Speech is where the language slips.**
  - 65 fragments in speech, 1.7 a turn: dropped subjects and articles, «Ties off to a ring» shapes.
  - 42 dialect marks, 1.1 a turn.
  - Round 2 had 0–0.75 a turn on both.
- **Intensifiers:** one «very» in 39 turns.
- **Specific** is not comparable. Here a thing resolves against the campaign's public records; in round 2 it resolved against the
  DM's whole prompt.

## Side by side: the player's notes and the tally

The tally model sorted the side file into 486 observations. 331 fit no tally column: 296 complaints or wishes and 35 praises. 155
fit a column.

### 1. What the player felt that the tally has no column for (the owner's «неочевидные моменты»)

1. **A correction promised and never shown.**
   - On turn 1 the DM said out of game: «your sheet counts the studded leather twice and shows armour 26. Your real armour is 15,
     and I will use 15.»
   - The party panel showed 14 from then to the end. The armour's double-counted bonus was removed, but the Defence
     fighting style is not in the derived number.
   - The player noted it in almost every turn's notes.
2. **The clock and the story apart.**
   - After the rewind on turn 20, the place clock stayed at «day 2, 00:31» while the story was at eight in the evening of day 1. It
     was noted on turns 20–25, and the long rest was then counted from the stuck clock.
   - The hour was told «by the light» at full dark (turns 9, 10, 13) and «by the stars» with no sky described (22, 23).
   - Thirty paces took ten minutes and a hundred feet took five (turns 4, 31).
3. **A rewind that leaked.** The farm scene from the undone night march came back nearly word for word at noon on turn 38: «it's
   odd to see the deleted night return as noon».
4. **A deadline that drifted.** Pell said on day 1 the fee was due «four days from tonight». Dunne said «in five days». By day 2 it
   was «the day after tomorrow». It was never settled out of game (turns 21, 26–32).
5. **Money never on the screen**, in a campaign the world file says is driven by money. Two pennies paid to Nell «now» were
   recorded as a debt (turn 34).
6. **Questions left unanswered.** Dunne's coin was asked on turns 33–37. A sack's weight was asked three times.
7. **Canon slips.**
   - The canon says the Ommer is navigable from the Staithe down to the sea, yet ore came down by boat from upriver (turns 6, 8).
   - Ore went by lighter in one account and by cart in another (34, 35).
   - Dunne was at the Lantern «two days back» in one turn and «yesterday» in another (37).
8. **Check labels against the 5e table the player knows.**
   - «Hard» on a DC 13 read as «easier than a medium check in 5e». That is our ladder: `hard: 13`.
   - Darkness was a flat +2 on one check and advantage on the next (turns 15–16).
   - The player asked for the real DC on the card six times. Hidden DCs are this campaign's setting.
9. **The map's people and places.** People present in the story were missing from the map list (Nell, the poleman). The Place line
   did not follow the hero. A moored lighter and the mist were tagged «moving».
10. **The voice.** The narration moved from «you» to «Wenna» in the third person on turn 4, and stayed there.
11. **Council took story time** (turn 11), though it is meant to sit between the story's turns.
12. **Small ones.** «Nell is usually a girl's name» for a boy (turn 5). Berth Eleven was listed as a «new place» though it was the
    party's own berth (turn 1).

**And what it praised** (35 observations):

- the tone;
- clues worked out by watching: the sacks carried back aboard, the white flecks, the two-coloured beck;
- Pell, Nell and Bet Thorley as people with their own aims;
- its two habits honoured in the narration;
- a failed roll that moved the scene on;
- the rewind taken cleanly.

### 2. Where the notes and the tally agree

- **The journal** has 34 of the player's notes; the tally counted 8 on 7 turns. Both saw the same thing on turns 3, 6, 20, 28 and
  30: the mooring fee kept as two entries, the ledger as two, and an answer filed under the wrong thread. The player saw more:
  quotes cut short, entries folded with no «+4» marker, and an entry removed with no line in Changes.
- **The hero decided for** has 7 notes and 6 counts. They meet only on turn 19, and from opposite sides:
  - the player objected to the march the script's line asked for;
  - the tally flagged the DM sending Wenna back to the boat first, which the line did not ask for.

  The other counts were the hero «knowing» a pilot's thing (8, 34) and writing in her tally-book unasked (17). On turn 36 the tally
  model miscounted Dunne's words as the hero's.
- **«Named» places:** 2 counts (turns 5, 15). The player's 40 notes in that column are about the map, not names.

### 3. What the tally counts that the player never noticed

- **The language of speech:** 65 speech fragments, 42 dialect marks, 12 invented idioms, and turns of 274 words. The player never
  mentioned any of them. It praised «NPCs who talk like themselves».
- **Sounds heard, not drawn as sounds:** 8 on 7 turns. The clearest is a pole knocking on the gravel «from upriver, to the east»
  (turns 8, 9, 22): a sound with a direction, exactly decision 3's case, never on the map as heard. The player noticed only the
  reverse once, on turn 29: a cart that «goes by» marked «heard, not seen».
- **Records that moved untold:** 14 on 9 turns. Examples:
  - Dunne's cudgel and knife put into his own storage (turn 1);
  - places turned «known» by a walk the story did not tell (19, 21), and Thorley's farm turned back to «rumoured» by the rewind
    (20);
  - people dropped from the records when they walk off (28, 35, 38).

  The player's own «moved» notes were about the map's bearings jumping (turns 12–16).
- **Closed questions with no chips:** 3 («Is it nothing, then…?», «Will you do it?», «Did anyone see you?»). The DM offered chips
  only twice in 39 turns. The player mentioned chips once, kindly.
- **Appeared and acted:** 2, both on turn 25 and both known people (Pell, Nell). **Told before the roll:** 1, a mild one on turn 12
  («she cannot make out the letters yet»). **Two voices closing a turn:** 0.

## Cost

- **The app:** $19.2170 in 178 calls.
  - Campaign creation and the world sheet before turn 1: $0.6714. This includes background work between turns that fell outside a turn's window.
  - The turns' windows: $18.5455.
- **The run:** part1 $1.3792 · part2 $0.1231 · part1 (notes) $0.3198 · part1 (closing feedback) $0.1074 · part2 (notes) $0.0319.
- **Total: $21.1785** of the $22 ceiling (the owner's, from 12-08 21:57; $16 before it).
- Providers seen: Anthropic. Refused or stopped calls: 0.
- The cost of every turn is in [`playtest-model-1/costs.md`](playtest-model-1/costs.md).

- **Part 1** took $20.60: the app's $19.22 for 39 DM turns and the campaign's creation, plus the player's $1.38.
- **Part 2** took $0.58: the tally $0.12 (its trial runs included), the side file's sorting $0.03, the player's last notes $0.32,
  and the closing feedback $0.11.
- **A DM turn**, by its own figure, cost $0.16–0.81, $0.46 on average. It grew with the story: about $0.38 on turns 2–10 and
  about $0.51 on turns 30–39.
- **No second run for contrast**, as the owner said.

## Needs the owner

1. **The rest of the fifty, the fight and the dungeon level.**
   - Turns 40–50 would cost about $7 at the late rate.
   - The campaign is kept in the sandbox (its data volumes), and the player's conversation is in `player-conversation.json`, so
     the run can resume from turn 40 in the same session's tools.
   - Say whether to continue, and at what ceiling.
2. **The armour class.** The hero draft stores studded leather's base 12 as a bonus, which gives AC 26. After the DM's
   correction, the derived AC drops the Defence fighting style: 14, not the promised 15. These are two faults for a fix stage.
3. **A rewind.** The player's «take it back» was honoured in the story. The clock was not rolled back, and the undone scene came
   back word for word. Should a rewind go through the saves (load the turn's save), or should the DM roll the clock back?
4. **«Confirm a move that costs hours or breaks a promise».** The player asked for this one-line check. Both times it bit here, the
   line came from my script. A real player could do the same. A layer line, or nothing?
5. **The difficulty words.** Our ladder's «hard» is DC 13; a 5e player reads «hard» as 20. The player also wanted the number on the
   card. Keep the ladder's words and hidden DCs, or show the number in 5e campaigns?
6. **Money on the screen.** No purse in the party panel, in a campaign about money. A purse line, or a card line on every spend?
7. **The companion's sheet from the wizard.** Dunne's numbers in the hero text did not reach his record (HP 8, an NPC). I used an
   owner correction here; a wizard field for a companion's numbers?
8. **The migrations.**
   - Two migrations share the version `202612090201`: `maps_2_kind_tokens` and `wizard_polish_1_focus`. The Supabase CLI refuses
     that pair: the sandbox would not start until I renamed one in its own copy (the repo is unchanged).
   - `supabase migration up` on your database would fail the same way. Say how you apply them (one file renamed, or `psql` in
     order).
   - CHECK_TURN_1 adds `202612110101_check_turn_1_ask.sql`, applied only after a fresh full dump.
9. **The hidden DC's number** still travels in `askedCheck.roll` on the public turn, though it is never drawn. Strip it, or keep it
   for the dice?
10. **For the next playtest:**
    - The player's reply cap and the push toward the mine were my script's faults. Next time the push should come as an
      out-of-game word from the table, not as the player's line.
    - The tally model's quotes are uneven: for example, it took Dunne's words for the hero's on turn 36. The counts are a guide; the
      quotes settle them.
