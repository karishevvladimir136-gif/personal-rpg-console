# PLAYTEST_MODEL_1 — a model plays the campaign

Branch `claude/play-4`, continued from `a2b8fe00`, no new branch. Progress: [`playtest-model-1-progress.md`](playtest-model-1-progress.md).
Everything the run wrote is in [`playtest-model-1/`](playtest-model-1/):

- `transcript.md`: the turns as the screen showed them.
- `side-file.md`: the player's three lines after every turn.
- `turns/NN.json`: each turn's line, the DM's public turn, its card lines and checks, and the records before and after with their diff.
- `table.md`, `tally.md`, `tally.json`, `costs.md`, `closing-feedback.md`, `closing-feedback-2.md`, `table-word.json` and
  `campaign.json`.

**Run 2 (the owner, 12-08 23:49).** The run went on from turn 40 in a second session, with the table's word out of game and the
ceiling at $30. Below, «the first session» is turns 1–39 and «the second session» is turns 40–48.

## The five lines

1. **Part 0 passes.** `check-turn-1` is merged into play-4 with the owner's three settings. CHECK_TURN_1's checks pass and so do
   the landing's. Gates on the final code (dae01455, with PLAY_4_FIXES_2 merged): typecheck 0 errors; lint 0 problems; build passes; the suite 3,619 tests — 3,586 passed, 2 failed, 3 cancelled, 28 skipped. The 2 failures are `tests/astra-first-startup-gate.test.mjs` (tests 150–151, «Unexpected module ./saves/rewind»): PLAY_4_FIXES_2 item 2 (a10c63e5) added that import to `gameplay-service.ts` and the test's module stubs do not list it — that stage's to fix. The 3 cancelled are `tests/d2a-composition.test.mjs` (the World Lab composer's 1 ms timeout tests, «Promise resolution is still pending but the event loop has already resolved»); they cancel the same way on d876b70b, whose full run passed them earlier today, so no later commit caused them — the test leans on an unreferenced timer and its outcome depends on the moment, not the code. Nothing from this stage is among them.
2. **Part 1: 48 turns of 50, in two sessions. A dungeon level from turn 47; no fight.** All 48 turns committed through the app's
   own loop.
   - The first session ended at the $22 ceiling after turn 39, at Thorley's farm on the Pit Road.
   - The second session went up to Gallow Pit, into the adit and down the old engine shaft. On turn 47 the party reached «The
     drowned level (depth 1)», the run's first dungeon level.
   - The $30 ceiling stopped the run after turn 48, with two of Kell's men on the ladders behind the party. The fight was one turn
     away and never started.
3. **The app's out-of-game question failed with HTTP 409.** The table's word went in as «A question outside the story» after
   turn 39.
   - The server claimed the turn and handed back its source without the timeline fence. The app's own check then refused it:
     «conflict».
   - No model was called. The turn stayed pending until I cancelled it with the app's Cancel.
   - On a fresh test database the same question commits, with identical database functions. So it is this campaign's state that
     trips it, not the code.
   - The word reached the DM as an owner-pinned fact instead, and it worked: the climb to the pit was told in one stretch, and the
     party was underground six turns later.
   - PLAY_4_FIXES_2's new rewind also runs through this question.
4. **The player's verdicts:**
   - after the first session: «The storytelling earns trust, and the interface spends it»;
   - after the second: «The story earned the fight. Next session, make sure the numbers can carry it, and open it on the first
     turn.»

   Both times the complaints were about the frame: AC 14 against the promised 15, no purse, Dunne never on the map, the hour told
   «by the light» underground, and «hard» on a card with no number. Several complaints came from my script, not the DM. In the
   first session: the empty turns 2–3 and the night march. In the second: the «dropped» line at the resume and the Journal's «ten
   entries».
5. **The tally over 48 turns.** The form averages 4.33 (4.28, then 4.56 in the second session), against 4.50 for the adopted layer.
   - Turns grew: 274 words a turn in the first session, 411 in the second.
   - Dialect rose to 2.1 a turn in the second session, 13 of its 19 marks in the talk at Bet Thorley's farm (turns 40–41).
     Speech fragments fell from 1.7 a turn to 1.0.
   - Of the ten items, «moved untold» (23) and «decided for» (11) lead. The second session had 5 «decided for» in 9 turns, mostly
     a small gesture the player had not asked for.
   - The player made 600 observations; 415 fit no tally column.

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

**How the run went, the first session (turns 1–39):**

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

**How the run went, the second session (turns 40–48):**

- **The table's word.** Before turn 40 the loop sent the owner's word as an out-of-game question: «Out of game, from the table: we
  have about ten turns left tonight. We'd like tonight's session to get to Gallow Pit and down into the mine's flooded level, and
  if trouble is waiting there, to fight it out. Please move the story that way; Wenna's player has the same word.»
  - The app answered HTTP 409 («Needs the owner», item 1). The turn stayed pending with no model call. I cancelled it with the
    app's own Cancel. After the run, a probe out-of-game turn on the sandbox database confirmed the cause; it was cancelled too.
  - The word went to the DM as an owner-pinned fact, which the DM's prompt carries on every turn under «the owner's word».
  - The player read the word, marked out of game, at the head of its first screen. It was never sent as the player's line.
  - [`table-word.json`](playtest-model-1/table-word.json) keeps the request, the 409 and the pin.
- **The pace followed the word.**
  - Turn 40 finished the talk with Bet Thorley at her farm. Turn 41 told the afternoon's climb in one paragraph and stopped at the
    pit's brow.
  - Turns 42–44: the spoil heaps; a Stealth check, failed on the roll (5 against the hidden DC 13), so the tallyman saw Wenna at
    the crew board; then a talk with him, Ezra Platt.
  - Turn 45: Platt told them the way down and walked up to report them. Turn 46: the adit and the ladder head, with three of
    Kell's men coming along it with lanterns. Turn 47: both down the old engine shaft.
- **The dungeon level, turn 47:** «The drowned level (depth 1)», waist-deep water, entered at the ladder foot, with 52 cells seen
  and the rest under fog. The DM's map calls were refused 5 times in 9 that turn and 3 in 3 on turn 48 («Needs the owner», item
  3). On turn 48 it told the player, out of game, that the map «may lag behind the story for a step».
- **No fight.** On turn 48 two of the men were on the ladders behind the party, with one man at a time fitting the drift. The
  money ran out there.
- **The last turn ran on a smaller reserve.** The loop stopped itself before turn 48: the next turn's worst case ($1.05) and the
  $0.90 kept for Part 2 would have passed $30. Part 2 had cost $0.58 the first time, $0.32 of it the player's last notes on a
  cold cache. Right after a turn the cache is warm, so I ran turn 48 alone with $0.55 kept. Part 2 then cost $0.17, and the run
  ended at $29.39.
- **Two of the player's second-session complaints are my script's:**
  - «My last line … was never answered» when the session resumed. At the close of the first session, the script asked for the
    player's notes; the reply also held a line for the game, which the script never sent. The DM never saw it.
  - «The Journal shows only ten entries» (turn 41), then «finally shows all nineteen» (turn 47). My screen script showed only the
    first ten open entries. PLAY_4_FIXES_2, pushed to play-4 during the run, removed that cap in the script, and the process that
    played turn 48 was the first to load it. The app did not change: the sandbox served the build from before PLAY_4_FIXES_2 to
    the end.
  - The first session's «entries folded with no "+4" marker» was the same cap.
- **The last closing feedback ended on its own**, at 3,262 tokens under a 5,000-token cap.
- **No 402, no refusal** in the second session either.

## The turn table

The row marked «—» is the table's word between the two sessions.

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
| — | **Out of game, the table's word** (the second session begins): Out of game, from the table: we have about ten turns left tonight. We'd like tonight's session to get to Gallow Pit and down into the mine's flooded level, and… | — | | | the app's out-of-game question answered HTTP 409 and stayed pending (no model call; cancelled with the app's Cancel); the word went to the DM as an owner-pinned fact | |
| 40 | I write "Bet Thorley" in the tally-book and answer her straight while I work the pump handle for Dunne. "Nobo… | — |  |  | ≠ The story says "noon" but the clock reads 11:55. → Given tonight's pace, I'd like the road from here to the pit gate told in one stretch once we leave, then a stop at the gate so I choose how we go in. | journal 1 · form 5 · speech fragments 4 · dialect 6 |
| 41 | If you'll take the bow, Bet, you do. Half the Ann's earnings until Tobin's home." I shoulder my end of the po… | — |  |  | ≠ Dunne says "the year your mother died", which is new history but fits. → This was the pacing I asked for. | decided for 1 · moved untold 1 · form 3 · speech fragments 2 · dialect 7 |
| 42 | While the tallyman watches his wet crew walk off to the barracks, I lay the pole down behind the nearest spoi… | asked: Stealth: cross the open ground from the last spoil heap to… |  |  | ≠ The card says "hard" again with no number. → Print the DC. | decided for 1 · moved untold 1 · form 4 |
| 43 | **Roll** 🎲 Stealth: cross the open ground from the last spoil heap to the crew board and read it without the tallyman… | rolled: Stealth: cross the open ground from the… 5 vs 13 ✗ |  |  | ≠ The failure still let me reach the board and see how it's laid out, which is fair, but sixty feet took five minutes of travel again. → Tell me what the chalked figures beside the names mean once I've read them. | moved untold 1 · journal 1 · named, no record 1 · form 6 · dialect 2 |
| 44 | I don't lie, since I'd make a poor job of it. I keep my eyes on the smeared names while I answer. "I'm after… | — |  |  | → With about five turns left and the table asking for the flooded level, I'm choosing the quickest honest way into the adit. | moved untold 1 · chip 1 · form 4 · speech fragments 1 · idiom 1 |
| 45 | Neither." I put my finger on the 9/10. "Kell wrote my brother off at seven and four, eleven days back. Somebo… | — |  |  | ≠ Platt has dropped off the map list while he climbs the path, and Dunne is still not on it, though he's at my shoulder. → The Choice buttons are useful, but I want to take the lamp and go in as one move. | decided for 1 · moved untold 1 · chip 1 · sound not listed 1 · form 4 · speech fragments 1 · dialect 2 |
| 46 | I lift the hanging lamp off its hook and hand it back to Dunne as I pass, so we have two lights. Then I go in… | — |  |  | ≠ The "Tobin's Ore Contract" Journal entry is garbled, with Nell's report and "CORR» rubbed o…" run together. → With about three turns left, a clear picture of the ladder foot: water depth, footing, and which way the dr… | moved untold 1 · journal 1 · form 4 · dialect 1 |
| 47 | Both down. I'll not leave you alone at the top against three." I hood my lantern to a slit, sling the boathoo… | — |  | The drowned level (depth 1) | ≠ The Journal finally shows all nineteen entries, which fixes my biggest complaint. → With about two turns left, I'd like the drift to open straight onto whoever is working that pick. | decided for 1 · moved untold 3 · sound not listed 1 · form 5 · intensifiers 1 |
| 48 | Out from under the hole, Dunne. Lamp inside your coat." I unsling the boathook and wade east into the drift m… | — |  | The drowned level (depth 1) | ≠ The out-of-game note about the map lagging was honest and welcome. → With the session nearly out, open the fight cleanly. | decided for 1 · sound not listed 1 · form 6 · speech fragments 1 · dialect 1 |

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

## The player's closing feedback, asked once more (after turn 48; whole)

> The second session ends here; the game is over for today. Out of game now, to the people who make this app, in your own words: what was good, what was wrong, what would you change first — and the five moments of the game that stayed with you. Write as much as you like; no side-file format this time.

Read with the second session's notes above: the «dropped» last line (its item 3) and the Journal «finally showing everything»
were my script's, not the app's.

### Feedback after the second session of *The Patient Ann*

Short version: this session moved the way the table asked, and the story kept getting better. It ended a step short of the fight we asked for, and the panels still weren't trustworthy at the one moment that most needed them.

#### What was good

**The pacing note was heard.** The table asked for the pit, the flooded level and a fight within about ten turns. The game master compressed the afternoon's climb into one paragraph, stopped at the brow so I could choose how to go in, and from then on every turn moved us closer to the water. The walk read as a walk: a shared loaf, a spring in the bank, Dunne slowing on the last pitches without asking to stop. It didn't feel skipped.

**The clues locked together.** The best thing this campaign does is let earlier facts pay off later.
- On the crew board, Tobin's older chalked figure was *7/4*: six shillings advance plus one and fourpence board and tools, exactly what Pell recited from Kell's paper a day earlier.
- The newer figure, *9/10*, meant someone kept charging him bread after Kell wrote him off. I worked out "he's still below" from arithmetic.
- *IN*, four strokes, *OUT*, nothing, matched four rubbed-out names on the *BELOW — WET DRIFT* row. Nobody told me; the numbers did.
- The grey beck traced back to the engine-house culvert, and the grey stream ran out of the adit. That ties the first clue of the climb to the mine.

**A failed roll changed the scene without stalling it.** The plank cracking between two engine thumps was a good beat. I still reached the board and read it, but now with Platt watching, which forced a conversation. That's how failure should work.

**NPCs with their own lives.** Bet Thorley stood out. She has her own wound (the Fenns undercut her family by a penny a ton and the Fellowship let it stand) and her own terms ("When he's home, we talk again"). She gave something real, a pilot for the bow and a season's carriage, in exchange for something real. Platt was a small, sharp portrait of a man doing exactly what he's paid for and no more, and finding room inside that to help.

**Honest out-of-game notes.** "The map may lag behind the story for a step; the story is what counts" was the right thing to say, and I trusted the game more for it.

**The Journal finally showed everything.** All nineteen entries appeared in the last two turns. That was my top complaint from session one, and it's fixed, at least by the end.

#### What was wrong

**1. The armour class was never corrected, and it mattered most now.** For two full sessions the Party panel showed AC 14, though the game master promised 15 on the second turn of the campaign. That was an annoyance while we talked to clerks. With two armed men coming down a ladder at me, it decides whether the first blow lands. If I can't trust that number going into a fight, I can't trust the fight.

**2. The fight the table asked for never started.** We got right to the edge: two men on the ladder, the current at their backs, the drift one man wide. Then the session ended without initiative being rolled or my last action answered. Part of that is on me. I spent two turns on Bet, and my declared action had a condition in it ("if he comes at me"). But the table gave a clear target. With three turns left and enemies in the scene, the game master could have opened combat at the ladder head or at the shaft foot instead of building suspense for one more beat. When the table names a destination and a time limit, it's better to arrive a little rough than to arrive late.

**3. The resume dropped my last action.** Session two opened on the identical screen that closed session one. My last line to Bet, telling her the truth and asking whose boat she worked, was simply not there. I re-sent a version of it, but a resume should answer the player's pending action or say plainly that it's being dropped.

**4. The money was still never shown.** Two sessions, a plot built on fees and debts, and I never once saw my purse. The 7/4 versus 9/10 clue proves the game can do arithmetic beautifully in the fiction. Do the same for the hero.

**5. Dunne was never on the map.** He held lamps, carried the pole, stood at my shoulder at the board, and came down the ladder behind me. In a fight in a one-man-wide tunnel, where he stands is the whole tactical picture.

**6. Smaller slips still kept coming:**
- Time was told "by the light" seventy feet underground, several turns running.
- Check cards still said "hard" with no number, and every "hard" so far has been DC 13. Darkness now consistently gives advantage, which is better.
- Travel times were too long for short distances (sixty feet logged as five minutes).
- Log lines read wrong: "Taken off: Boathook" when it was slung on my back; "Given: long pole" when I laid it behind a heap.
- Some Journal entries were garbled, with fragments of two updates run together mid-quote.
- The water in the drowned level flows east, away from the pump-engine on the west side. If it's deliberate, it's a lovely clue (the water is draining somewhere, or something is dammed). If it isn't, it's a slip. Either way I'd like to know, because a river pilot would notice.

#### What I'd change first

1. **Get state right before a fight.** Before combat, check AC, HP, positions, light and footing, and have the panel agree with the story. An announced correction must actually land.
2. **When the table sets a goal and a turn budget, plan backwards from it.** Leave room for the payoff and cut the middle if needed.
3. **Resume from the last pending action.** Never silently replay the old screen.
4. **Show the purse** after every coin that changes hands.
5. **Keep every companion on the map.**

The story engine is strong enough that it doesn't need saving. The bookkeeping around it does.

#### The five moments that stayed with me

**1. *T. CORR*, with *7/4* under *9/10*.** Reading my brother's name through a palm-smear of chalk, then seeing the old figure match Kell's paper and the new one rise past it, was when "he left the contract" became a lie I could prove with a pencil. It's the best clue in the campaign so far, because it was built from two separate sessions' worth of facts.

**2. Bet's "I've not said that to a Corr before. I've not had cause to."** And then Dunne, outside the gate: she brought a Thorley boat under the old bridge in the spring flood, the year your mother died, and he'll not say a word against that. In two lines the valley gained a history: rival families, a lost trade, a dead mother, an old man's respect. And the Patient Ann gained a bow hand.

**3. Platt telling us the way down while walking up to report us.** "The adit runs level as far as the old engine shaft... At the foot of the ladders the water comes up to a man's waist." Then he turned and walked, not ran, up to the house. He did his duty and his decency in the same minute, and the game let me decide which one he meant.

**4. The ladder post: *IN*, four strokes; *OUT*, nothing; four tin cups on the ledge.** No narration of dread was needed. Four cups waiting for four men who haven't come up says everything. It's a quiet, physical, countable image, exactly this campaign's tone.

**5. The pick in the dark, three strikes, a pause, then two, and then the ladder creaking under someone else's weight.** Waist-deep in cold water, lantern shuttered to a slit, someone alive down the drift knocking out what sounds like a signal, and the light from above coming down the shaft rung by rung. It's where the session stopped, and I'll be thinking about who's swinging that pick until next time.

#### In one line

The story earned the fight. Next session, make sure the numbers can carry it, and open it on the first turn.

## The tally against MERGE_ROUND_2's rows

| Rows (MERGE_ROUND_2: 4 synthetic turns each) | Mean form | Mean sentence (words) | Simple | Speech fragments / turn | Idiom / turn | Dialect / turn | Visual / turn | Specific resolved | Words / turn | Told outcome | Intensifiers |
|---|---|---|---|---|---|---|---|---|---|---|---|
| (e), MERGE_ROUND_2 | 5.00 | 10.1 | 75 % | 0.25 (1 in 4) | 0.00 (0 in 4) | 0.25 (1 in 4) | +1.00 / −0.50 | 86 % (37/43) | 122 | 1 of 2 | — |
| (e adopted), MERGE_ROUND_2 + PLAY_4_LANDING_1 | 4.50 | 12.6 | 59 % | 0.00 (0 in 4) | 0.00 (0 in 4) | 0.75 (3 in 4) | +1.75 / −0.25 | 79 % (37/47) | 108 | 2 of 3 | — |
| **this run, all turns** | 4.33 | 10.6 | 74 % | 1.54 (74 in 48) | 0.27 (13 in 48) | 1.27 (61 in 48) | +4.48 / −0.92 | 57 % (542/951) | 300 | 4 of 4 | 2 |
| this run, turns 1–39 | 4.28 | 10.6 | 73 % | 1.67 (65 in 39) | 0.31 (12 in 39) | 1.08 (42 in 39) | +3.41 / −0.72 | 57 % (423/744) | 274 | 3 of 3 | 1 |
| this run, turns 40–48 | 4.56 | 10.7 | 75 % | 1.00 (9 in 9) | 0.11 (1 in 9) | 2.11 (19 in 9) | +9.11 / −1.78 | 57 % (119/207) | 411 | 1 of 1 | 1 |

Speech, idiom and dialect are the tally model's counts in both (MERGE_ROUND_2's cells also hold its own reading's). «Specific» is not comparable: there a thing resolved against the DM's whole prompt, here against the campaign's public records only. «Told outcome» counts the turns with a roll whose outcome was told, out of all turns with a roll. With `ask_check`, the roll happens on the click and its outcome is the next turn.

| Item | Count | Turns with it | turns 1–39 | turns 40–48 |
|---|---|---|---|---|
| decided for | 11 | 10 of 48 | 6 in 5 of 39 | 5 in 5 of 9 |
| moved untold | 23 | 16 of 48 | 14 in 9 of 39 | 9 in 7 of 9 |
| card line missing | 0 | 0 of 48 | 0 in 0 of 39 | 0 in 0 of 9 |
| appeared and acted | 2 | 1 of 48 | 2 in 1 of 39 | 0 in 0 of 9 |
| told before the roll | 1 | 1 of 48 | 1 in 1 of 39 | 0 in 0 of 9 |
| two voices | 0 | 0 of 48 | 0 in 0 of 39 | 0 in 0 of 9 |
| chip | 5 | 5 of 48 | 3 in 3 of 39 | 2 in 2 of 9 |
| journal | 11 | 10 of 48 | 8 in 7 of 39 | 3 in 3 of 9 |
| named, no record | 3 | 3 of 48 | 2 in 2 of 39 | 1 in 1 of 9 |
| sound not listed | 11 | 10 of 48 | 8 in 7 of 39 | 3 in 3 of 9 |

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

What the second session (turns 40–48) adds:

- **The form rose a little** (4.56 against 4.28), with the same short sentences (10.7 words, 75 % simple).
- **The turns grew again:** 411 words on average, 737 on turn 41 (the climb in one stretch).
- **Speech:** 19 dialect marks in 9 turns (2.1 a turn). 13 of them are in the talk at Bet Thorley's farm (turns 40–41), such as
  «I'll not say a word against that». A few are plain usage the tally model counted, such as «half past seven». Speech
  fragments ran 1.0 a turn and idiom 0.1.
- **Decided for: 5 in 9 turns**, each a small gesture added to the player's line: a meal on the road, where the coil of line was
  hidden, the shutter opened wide, the lantern hooked to a belt, a look back.
- **Moved untold: 9 in 7 turns**, records the narration does not show. Examples: the three lantern men kept as one record with HP
  96 and three cudgels (turns 46–47); «The drowned level» turned «known» before anyone named it (45).
- **Sounds heard, not drawn as sounds: 3 turns**, among them the pick «three times, a pause, then twice» and the ladder creaking
  (47–48).
- **Chips:** one closed question with no chips («Which is it?», turn 44) and one set of chips with no closed question (45).

## Side by side: the player's notes and the tally

The tally model sorted the side file into 600 observations: 486 in the first session and 113 in the second (one it could not
place). 415 fit no tally column. Sections 1–3 are the first session's; section 4 is the second's.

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

### 4. The second session (turns 40–48)

113 observations: 84 with no tally column (67 complaints or wishes and 17 praises), and 29 in a column.

- **Still there, every turn:** AC 14 against the promised 15 («now that a fight is coming … that one point decides hits»), no
  purse, and Dunne never on the map while he carried the lamp and the pole.
- **New:**
  - The hour told «by the light» seventy feet underground (turns 46–48).
  - Sixty feet logged as five minutes, again (43).
  - Log lines that read wrong: «Given: The Patient Ann's long pole → Lies here» for a pole laid behind a heap (42); «Taken off:
    Boathook» for a boathook slung on the back (47).
  - A Journal quote with two updates run together (46).
  - The water in the drowned level flowing east, away from the pump on the west side: «if it's deliberate, it's a lovely clue …
    a river pilot would notice».
- **The card:** the session's one check card said «hard» with no number, noted on turns 42 and 43: «every "hard" so far has been
  DC 13». It gave advantage for the failing light, as on the first session's bollard check, «so the darkness rule now seems
  settled on advantage».
- **What it praised:**
  - the pace once the table's word was in: «This was the pacing I asked for»;
  - the crew board's figures tying back to Pell's recital («good, careful work»);
  - Platt telling the way while doing his duty;
  - the DM's honest out-of-game line about the map lagging.
- **What the tally saw and the player did not:** the five small «decided for» gestures, the lantern men's single record, and the
  sounds not drawn on the map. The player did write about the pick's signal, as a clue.

## Cost

- **The app:** $26.5919 in 232 calls.
  - Campaign creation and the world sheet before turn 1: $0.6726. This includes background work between turns that fell outside a turn's window.
  - The turns' windows: $25.9193.
- **The run:** part1 $2.0487 · part2 $0.1534 · part1 (notes) $0.3633 · part1 (closing feedback) $0.1919 · part2 (notes) $0.0394.
- **Total: $29.3886** of the $30 ceiling (the owner's, from 12-08 23:49; $22 from 12-08 21:57, $16 before that).
- Providers seen: Anthropic. Refused or stopped calls: 0.
- The cost of every turn is in [`playtest-model-1/costs.md`](playtest-model-1/costs.md).

- **The first session** took $21.18 of $22: Part 1 $20.60 (the app's $19.22 for 39 DM turns and the campaign's creation, the
  player's $1.38) and Part 2 $0.58.
- **The second session** took $8.21:
  - the app's $7.37 for 9 DM turns;
  - the player's $0.67. Turn 40 alone was $0.34: its cache had gone cold over the break, so its whole conversation was written
    again.
  - Part 2's $0.17: the player's last notes $0.04, the closing feedback $0.08, and the tally with the notes' sorting $0.04.
- **A DM turn**, by its own figure, cost $0.16–1.05, $0.53 on average. It grew with the story: about $0.38 on turns 2–10, about
  $0.51 on turns 30–39, and $0.82 on turns 40–48 (the cold cache on turn 40, then longer turns and the map's retries).
- **No second run for contrast**, as the owner said.

## Needs the owner

1. **The out-of-game question answers HTTP 409 on this campaign.**
   - On the sandbox, the claim of an out-of-game turn returns its source without the timeline fence. The app's claim check
     (`requireClaimTimeline`, then `requireSourceTimeline`, in `runTurn`) throws «conflict» before any model call, and the turn
     stays pending.
   - I reproduced it on the sandbox database twice: on the stuck turn, and on a fresh probe turn, which I then cancelled. With
     the fence stamped in, the same check passes.
   - On a fresh PGlite database the same claim returns a stamped source and the turn commits. All 488 database functions are
     identical between the two (compared by hash).
   - So the difference is in this campaign's state, not the code. The campaign came from the wizard, with 48 turns, a rewind and
     a dungeon level; the test fixture's campaign is simpler.
   - PLAY_4_FIXES_2's rewind («take it back») and «Agreed at the table» both go through this question.
   - A fix stage should start from this sandbox campaign (its data is kept) or one made the same way.
2. **The fight.** Not seen in 48 turns.
   - The run can resume from turn 49: the campaign is kept in the sandbox's data volumes, and the player's conversation is in
     `player-conversation.json`.
   - A DM turn now costs about $0.85.
   - The sandbox database now also has PLAY_4_FIXES_2's migration: it was applied when I started the database for item 1's
     check. A resume should rebuild the app from the current code first.
   - Say whether to continue, and at what ceiling.
3. **The dungeon tool's refusals.**
   - On turn 47 the DM needed three tries for the level's plan («the way up must lead to the place above this level») and one
     more to enter it («move_party there first»).
   - On turn 48 it tried three times to lay the drift over cells the party had already seen («What the party has seen never
     changes: 1 seen cell(s) would look different, e.g. (7, 9)»), then gave up and told the player the map may lag.
   - The rule is right. Should the reason name where new floor may start, so the DM finds the fix in one try?
4. **The armour class.** Shown as 14 for 48 turns against the promised 15. PLAY_4_FIXES_2 item 1 addresses it. The sandbox ran the
   older build, so this run does not show the fix.
5. **A rewind.** It is now PLAY_4_FIXES_2 item 2, and it runs through the out-of-game question in item 1.
6. **«Confirm a move that costs hours or breaks a promise».**
   - The player asked for this one-line check. Both times it bit here, the line came from my script; a real player could do the
     same.
   - Its second-session wish is the other side of it: «when the table sets a goal and a turn budget, plan backwards from it».
   - A layer line, or nothing?
7. **The difficulty words.** Our ladder's «hard» is DC 13, which a 5e player reads as 20. The player asked for the number on the
   card again in the second session. Keep the ladder's words and hidden DCs, or show the number in 5e campaigns?
8. **Money on the screen.** No purse in 48 turns, in a campaign about money. A purse line, or a card line on every spend?
9. **The companion on the map and on the sheet.**
   - Dunne was never on the map in 48 turns.
   - His numbers from the hero text did not reach his record; I used an owner correction.
   - A wizard field for a companion's numbers, and the companion always placed with the hero?
10. **The hour underground.** «By the light» seventy feet down, on three turns running. A layer line about telling time without
    daylight?
11. **The migrations.**
    - The duplicate version `202612090201` is fixed by 1e0bb61c (the planner renamed `maps_2_kind_tokens` to `202612090200`).
    - Still to apply on your database, and only after a fresh full dump: `202612110101_check_turn_1_ask.sql` (CHECK_TURN_1) and
      `202612120101_play_4_fixes_2_rewind.sql` (PLAY_4_FIXES_2).
12. **The hidden DC's number** still travels in `askedCheck.roll` on the public turn, though it is never drawn. Strip it, or keep
    it for the dice?
13. **For the next playtest:**
    - The script's own faults this time: the reply cap (turns 2–3), the push toward the mine in the player's name (turn 19), the
      unsent line at the close, and the Journal's cap of ten (removed by PLAY_4_FIXES_2).
    - The closing notes should be asked for notes only, or their line sent before the session ends.
    - Start the sandbox from a fresh build of the code under test. This run's second session played on the build from before
      PLAY_4_FIXES_2.
    - The tally model's quotes are uneven: for example, it took Dunne's words for the hero's on turn 36. The counts are a guide;
      the quotes settle them.
14. **Two gate failures and three cancellations, none from this stage.** `tests/astra-first-startup-gate.test.mjs` fails twice on
    «Unexpected module ./saves/rewind»: PLAY_4_FIXES_2's rewind import needs adding to that test's stub list. Three World Lab composer
    timeout tests in `tests/d2a-composition.test.mjs` were cancelled, and they cancel the same way on the earlier commit that passed
    them. They should await the abort rather than lean on a 1 ms unreferenced timer.
