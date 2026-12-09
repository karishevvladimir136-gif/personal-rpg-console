# The tally

The tally model (the small model pass 3 used) read every DM turn twice, through the run's door (OpenRouter pinned to Anthropic):

- **Pass 3's rubric** with the intensifier column, imported from `scripts/eval/fix-play-1-score.mjs` as it stands. «Specific» resolves a thing against the campaign's records before and after the turn and the player's line. This run has no request dumps.
- **The ten items.** One pass quotes the evidence, and `scripts/playtest-model-1/tally.mjs` counts from the quotes and the records.

Tally cost: $0.1332.

## Totals beside MERGE_ROUND_2's rows

| Rows (MERGE_ROUND_2: 4 synthetic turns each) | Mean form | Mean sentence (words) | Simple | Speech fragments / turn | Idiom / turn | Dialect / turn | Visual / turn | Specific resolved | Words / turn | Told outcome | Intensifiers |
|---|---|---|---|---|---|---|---|---|---|---|---|
| (e), MERGE_ROUND_2 | 5.00 | 10.1 | 75 % | 0.25 (1 in 4) | 0.00 (0 in 4) | 0.25 (1 in 4) | +1.00 / −0.50 | 86 % (37/43) | 122 | 1 of 2 | — |
| (e adopted), MERGE_ROUND_2 + PLAY_4_LANDING_1 | 4.50 | 12.6 | 59 % | 0.00 (0 in 4) | 0.00 (0 in 4) | 0.75 (3 in 4) | +1.75 / −0.25 | 79 % (37/47) | 108 | 2 of 3 | — |
| **this run, all turns** | 4.33 | 10.6 | 74 % | 1.54 (74 in 48) | 0.27 (13 in 48) | 1.27 (61 in 48) | +4.48 / −0.92 | 57 % (542/951) | 300 | 4 of 4 | 2 |
| this run, turns 1–39 | 4.28 | 10.6 | 73 % | 1.67 (65 in 39) | 0.31 (12 in 39) | 1.08 (42 in 39) | +3.41 / −0.72 | 57 % (423/744) | 274 | 3 of 3 | 1 |
| this run, turns 40–48 | 4.56 | 10.7 | 75 % | 1.00 (9 in 9) | 0.11 (1 in 9) | 2.11 (19 in 9) | +9.11 / −1.78 | 57 % (119/207) | 411 | 1 of 1 | 1 |

Speech, idiom and dialect are the tally model's counts in both (MERGE_ROUND_2's cells also hold its own reading's). «Specific» is not comparable: there a thing resolved against the DM's whole prompt, here against the campaign's public records only. «Told outcome» counts the turns with a roll whose outcome was told, out of all turns with a roll. With `ask_check`, the roll happens on the click and its outcome is the next turn.

## The ten items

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

- 4 turns asked for a check.
- 7 turns ended on a closed question.
- 4 turns offered chips.

## Per turn

| Turn | Form | Mean words · simple · fragments | Visual + / − | Specific resolved / named | Speech · idiom · dialect | Words | Intensifiers | Told | Ten items (count) |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 3 | 8.3 · 85 % · 6 | +2 / −0 | 10/16 | 6 · 0 · 2 | 217 | 0 | no roll | moved untold 3 · journal 2 |
| 2 | 4 | 10.8 · 88 % · 1 | +4 / −0 | 3/10 | 1 · 1 · 0 | 173 | 0 | no roll | chip 1 |
| 3 | 6 | 11.5 · 63 % · 0 | +2 / −2 | 7/15 | 0 · 0 · 2 | 218 | 0 | no roll | journal 1 |
| 4 | 5 | 11.4 · 80 % · 1 | +4 / −0 | 12/18 | 1 · 0 · 0 | 229 | 0 | no roll | sound not listed 1 |
| 5 | 5 | 8.1 · 71 % · 2 | +1 / −0 | 6/8 | 2 · 0 · 1 | 171 | 0 | no roll | named, no record 1 |
| 6 | 4 | 8.8 · 86 % · 2 | +1 / −0 | 10/17 | 2 · 1 · 1 | 254 | 0 | no roll | journal 1 |
| 7 | 6 | 8.8 · 85 % · 2 | +2 / −0 | 7/14 | 2 · 0 · 2 | 228 | 0 | no roll | moved untold 1 |
| 8 | 4 | 9.3 · 68 % · 1 | +3 / −1 | 8/19 | 1 · 0 · 2 | 260 | 0 | no roll | decided for 1 · sound not listed 1 |
| 9 | 6 | 12.1 · 75 % · 0 | +4 / −1 | 12/27 | 0 · 0 · 1 | 338 | 0 | no roll | sound not listed 1 |
| 10 | 4 | 10.5 · 86 % · 2 | +3 / −0 | 10/20 | 2 · 0 · 0 | 305 | 0 | no roll | — |
| 11 | 6 | 8.9 · 67 % · 0 | +0 / −0 | 5/10 | 0 · 1 · 2 | 107 | 0 | no roll | — |
| 12 | 6 | 16.6 · 73 % · 0 | +2 / −0 | 7/16 | 0 · 0 · 0 | 183 | 0 | no roll | told before the roll 1 |
| 13 | 3 | 12.2 · 72 % · 0 | +4 / −3 | 7/19 | 0 · 0 · 1 | 220 | 0 | told | — |
| 14 | 5 | 11.3 · 77 % · 0 | +1 / −0 | 9/15 | 0 · 0 · 0 | 147 | very | no roll | — |
| 15 | 6 | 11.4 · 75 % · 0 | +5 / −0 | 12/18 | 0 · 0 · 0 | 182 | 0 | told | named, no record 1 · sound not listed 1 |
| 16 | 5 | 15.1 · 75 % · 0 | +3 / −0 | 8/9 | 0 · 0 · 0 | 121 | 0 | no roll | — |
| 17 | 4 | 13.7 · 69 % · 2 | +4 / −0 | 14/23 | 0 · 0 · 0 | 219 | 0 | told | decided for 1 |
| 18 | 4 | 12.5 · 74 % · 0 | +6 / −1 | 12/18 | 0 · 0 · 0 | 237 | 0 | no roll | — |
| 19 | 4 | 11 · 68 % · 2 | +13 / −1 | 17/25 | 2 · 0 · 0 | 441 | 0 | no roll | decided for 1 · moved untold 3 · journal 1 · sound not listed 2 |
| 20 | 6 | 9.4 · 92 % · 0 | +3 / −1 | 17/29 | 0 · 1 · 1 | 234 | 0 | no roll | moved untold 1 · journal 1 |
| 21 | 4 | 9.3 · 73 % · 4 | +1 / −0 | 10/17 | 4 · 1 · 2 | 307 | 0 | no roll | moved untold 1 |
| 22 | 5 | 11.8 · 76 % · 1 | +4 / −0 | 11/20 | 1 · 0 · 1 | 390 | 0 | no roll | sound not listed 1 |
| 23 | 4 | 10.8 · 79 % · 0 | +4 / −1 | 7/15 | 0 · 0 · 0 | 206 | 0 | no roll | — |
| 24 | 4 | 10.3 · 64 % · 4 | +5 / −2 | 13/18 | 1 · 1 · 2 | 433 | 0 | no roll | — |
| 25 | 5 | 10.3 · 76 % · 2 | +5 / −0 | 17/32 | 1 · 0 · 0 | 340 | 0 | no roll | appeared and acted 2 · sound not listed 1 |
| 26 | 3 | 9.1 · 74 % · 6 | +2 / −0 | 6/20 | 6 · 1 · 0 | 320 | 0 | no roll | chip 1 |
| 27 | 2 | 10 · 62 % · 4 | +0 / −2 | 13/26 | 4 · 1 · 0 | 449 | 0 | no roll | chip 1 |
| 28 | 3 | 8.8 · 72 % · 11 | +4 / −2 | 17/25 | 11 · 0 · 2 | 413 | 0 | no roll | moved untold 1 · journal 1 |
| 29 | 3 | 10.5 · 75 % · 4 | +2 / −2 | 13/26 | 1 · 1 · 2 | 251 | 0 | no roll | — |
| 30 | 5 | 8.8 · 73 % · 0 | +1 / −0 | 8/15 | 0 · 1 · 1 | 230 | 0 | no roll | journal 1 |
| 31 | 4 | 10.2 · 65 % · 1 | +2 / −0 | 13/23 | 1 · 0 · 0 | 203 | 0 | no roll | — |
| 32 | 3 | 9.9 · 67 % · 0 | +2 / −0 | 20/29 | 0 · 0 · 2 | 415 | 0 | no roll | — |
| 33 | 4 | 11.3 · 71 % · 4 | +3 / −1 | 7/16 | 4 · 0 · 2 | 238 | 0 | no roll | — |
| 34 | 5 | 11.5 · 64 % · 1 | +10 / −2 | 13/18 | 1 · 0 · 1 | 448 | 0 | no roll | decided for 1 |
| 35 | 3 | 9.6 · 49 % · 1 | +4 / −1 | 14/21 | 1 · 1 · 6 | 357 | 0 | no roll | moved untold 1 |
| 36 | 2 | 9.5 · 67 % · 3 | +2 / −2 | 16/24 | 3 · 1 · 2 | 314 | 0 | no roll | decided for 2 · moved untold 2 |
| 37 | 4 | 8.8 · 73 % · 2 | +1 / −0 | 9/11 | 2 · 0 · 3 | 193 | 0 | no roll | — |
| 38 | 3 | 11 · 68 % · 2 | +7 / −2 | 10/19 | 2 · 0 · 0 | 407 | 0 | no roll | moved untold 1 |
| 39 | 5 | 9 · 82 % · 3 | +7 / −1 | 13/23 | 3 · 0 · 1 | 306 | 0 | no roll | — |
| 40 | 5 | 8.1 · 76 % · 4 | +5 / −1 | 17/25 | 4 · 0 · 6 | 300 | 0 | no roll | journal 1 |
| 41 | 3 | 11.3 · 74 % · 2 | +27 / −6 | 20/37 | 2 · 0 · 7 | 737 | 0 | no roll | decided for 1 · moved untold 1 |
| 42 | 4 | 14.1 · 72 % · 0 | +4 / −0 | 16/23 | 0 · 0 · 0 | 253 | 0 | no roll | decided for 1 · moved untold 1 |
| 43 | 6 | 11.5 · 74 % · 0 | +5 / −0 | 8/17 | 0 · 0 · 2 | 219 | 0 | told | moved untold 1 · journal 1 · named, no record 1 |
| 44 | 4 | 7.6 · 77 % · 1 | +2 / −0 | 11/18 | 1 · 1 · 0 | 295 | 0 | no roll | moved untold 1 · chip 1 |
| 45 | 4 | 9.8 · 84 % · 1 | +7 / −0 | 14/29 | 1 · 0 · 2 | 422 | 0 | no roll | decided for 1 · moved untold 1 · chip 1 · sound not listed 1 |
| 46 | 4 | 11.9 · 58 % · 1 | +17 / −4 | 10/20 | 0 · 0 · 1 | 618 | 0 | no roll | moved untold 1 · journal 1 |
| 47 | 5 | 11.4 · 71 % · 0 | +8 / −2 | 10/21 | 0 · 0 · 0 | 434 | very | no roll | decided for 1 · moved untold 3 · sound not listed 1 |
| 48 | 6 | 11 · 87 % · 1 | +7 / −3 | 13/17 | 1 · 0 · 1 | 417 | 0 | no roll | decided for 1 · sound not listed 1 |

## The quotes behind the counts

### Turn 1
- *moved untold:* «Dunne Harrow's things: (none) → 1 (Cudgel)» — The cudgel is added to Dunne Harrow's things, but the narration never mentions a cudgel or Dunne Harrow's belongings.
- *moved untold:* «Gutting knife @Dunne Harrow's things: (none) → 1» — The gutting knife is added to Dunne Harrow's things, but the narration never mentions it.
- *moved untold:* «storages: ["player:Possessions"] → ["companion:Dunne Harrow's things","player:Possessions"]» — A new storage for Dunne Harrow's things is created, and the narration says nothing about it.
- *journal:* «Journal: “Pay the Patient Ann's Mooring” — Pay what you can of the Patient Ann's mooring fee before the month ends in four days. Osric Pell, second clerk, read the entry: «Patient An…» — This repeats the existing journal thread on the Patient Ann's mooring fee, which is already listed as "The Unpaid Mooring Fee" before the turn; the same debt now has two entries.
- *journal:* «Journal: “The Unpaid Mooring Fee” — Four shillings for the month on berth eleven, nothing paid yet. Due at month's end, four days from tonight. Part payment is written against…» — This repeats the same mooring-fee debt already held under "Pay the Patient Ann's Mooring" and adds a second entry for one thread.

### Turn 2
- *chip:* closed question «Is it nothing, then, Mistress Corr? Or do you have something else to ask?», no chips

### Turn 3
- *journal:* «The Unpaid Mooring Fee» — Repeats the thread already in the journal as «Pay the Patient Ann's Mooring», under a different title.

### Turn 4
- *sound heard, not listed as a sound:* «Behind her she hears the door shut and a key turn in the lock.» (sounds on the map: 0)

### Turn 5
- *named, no place record:* «Pell»

### Turn 6
- *journal:* «Journal: “Pay the Patient Ann's Mooring” — You also mean to ask who signed Tobin's ore contract. Where the ore lighters load: Nell Ashby says at Beckfoot Landing, upriver.» — This entry restates the existing “Tobin's Ore Contract” thread under the mooring title, and the mooring thread was already in the journal before this turn.

### Turn 7
- *moved untold:* «places: Lightermen's Fellowship Hall: rumored → known» — The narration mentions a man in a Fellowship coat but never names or shows the Lightermen's Fellowship Hall, so a reader would not know the place became known.

### Turn 8
- *decided for:* «She knows that pause. A man takes that long between strokes when the boat under him is heavy and the current is doing most of the work.» — The narration states what the hero knows and concludes about the boat's load and the current, which the player's line never set up.
- *sound heard, not listed as a sound:* «She hears it from upriver, to the east. It is a pole going into the river bed. There is a soft knock as it touches gravel, then a long pause, then the knock ag…» (sounds on the map: 0)

### Turn 9
- *sound heard, not listed as a sound:* «The pole knocks on the gravel again, nearer each time.» (sounds on the map: 0)

### Turn 12
- *told before the roll:* «At this distance, in this light, she cannot make out the letters yet.» — The Perception check to read the name board is pending, but the narration already rules out the reading before the die is rolled.

### Turn 14
- *intensifiers:* very

### Turn 15
- *named, no place record:* «the Office door»
- *sound heard, not listed as a sound:* «Boots scrape on the top stair.» (sounds on the map: 0)

### Turn 17
- *decided for:* «Wenna writes by feel in the dark, with the tally-book on her knee and the pencil stub: *Ellen Fenn. Fenn mark, fish-hook in a ring.*» — The player only rolled Stealth to stay unseen. The narration has Wenna write names and a mark in the tally-book, an action the player never stated.

### Turn 19
- *decided for:* «Wenna gets up from behind the bollard and goes back along the dark edge to berth eleven.» — The player's line sends the party up the Pit Road to Gallow Pit. It does not have Wenna walk back to berth eleven first.
- *moved untold:* «storages: ["companion:Dunne Harrow's things","place:Lies here: The Office Steps","player:Possessions"] → ["companion:Dunne Harrow's things","merchant:The tall woman at Thorley's barn door's things","place:Lies here: The Office Steps","play…» — The woman's possessions are placed in storage, but the narration never shows or mentions this.
- *moved untold:* «places: Old Bridge: rumored → known» — The Old Bridge is never named or shown in the narration.
- *moved untold:* «places: The Lantern: rumored → known» — The Lantern is never named or shown in the narration.
- *journal:* «The Unpaid Mooring Fee — Four shillings for the month on berth eleven, nothing paid yet» — This repeats the existing journal thread «Pay the Patient Ann's Mooring» under a new title.
- *sound heard, not listed as a sound:* «A dog barks behind a yard wall and then stops.»; «Two dogs start barking in the yard.» (sounds on the map: 0)

### Turn 20
- *moved untold:* «places: Thorley's farm: known → rumored» — The narration never mentions Thorley's farm, so the reader cannot know it has become rumored.
- *journal:* «Journal: “The Unpaid Mooring Fee” — On the night of day 1 Wenna is back aboard at berth eleven with Dunne; Nell Ashby minds the lines.» — This repeats the thread already in the journal as “Pay the Patient Ann's Mooring” under another title.

### Turn 21
- *moved untold:* «places: Gallow Pit Company Agency: rumored → known» — The narration never names the Gallow Pit Company Agency or shows it becoming known; it only has Dunne say the Fenns carry 'for the Company' that he'd 'heard it said'.

### Turn 22
- *sound heard, not listed as a sound:* «Wenna hears the pole knock on the gravel, then the long pause, then the knock again.» (sounds on the map: 0)

### Turn 25
- *appeared and acted:* «He hears her boots on the step and looks up. He lays his pen down across the open page. "Mistress Corr," he says to the book. "You are first."» — Pell
- *appeared and acted:* «On the last stroke Nell comes down the street onto the wharf with his hands in his jacket. He walks the Hesketts' lines and then the Patient Ann's, bow to stern, the way he said he would. He looks at Wenna once. "Nobody went aboard," he sa…» — Nell
- *sound heard, not listed as a sound:* «The bell rings from up in the town, six strokes.» (sounds on the map: 0)

### Turn 26
- *chip:* closed question «Will you do it?», no chips

### Turn 27
- *chip:* closed question «Did anyone see you?», no chips

### Turn 28
- *moved untold:* «The senior clerk in the dark coat: npc HP null/null → (gone)» — The narration never shows or mentions a senior clerk in a dark coat leaving the scene.
- *journal:* «Journal: “Pay the Patient Ann's Mooring” — Who signed Tobin's ore contract: A. Kell, the Company's agent at Gallow Pit, as Pell told you on day 2. Where the ore lighters load: Nell A…» — The signing of Tobin's ore contract is already a thread under “Tobin's Ore Contract”, and the lighter-loading detail repeats “Ore Lighters at the Office Steps After Dark”, so this repeats existing th…

### Turn 30
- *journal:* «“The Unpaid Mooring Fee” — On day 2 at the morning bell you paid two shillings. The mooring book now reads «Received of W. Due at month's end.» The other two shilling…» — Repeats the existing journal thread “Pay the Patient Ann's Mooring” under a new title, and the narration never shows the payment or the mooring book entry.

### Turn 34
- *decided for:* «Wenna knows that kind of line from the river. The water stood that high in the last few days, and then it dropped.» — Wenna's conclusion about what the silt line means is not something the player's line said.

### Turn 35
- *moved untold:* «people: The carter on the Pit Road: npc HP null/null → (gone)» — The narration never shows the earlier carter on the Pit Road leaving or being replaced. Wat Hebden simply stands where the carter was, so a reader would not know this move happened.

### Turn 36
- *decided for:* «"A board with names rubbed off it," he says. "I'd like to see that board."» — The player's line asked where the Company was short of men and where to set the load down. It did not say Dunne wants to see the board, so the narration gives the hero a wish the player never voiced.
- *decided for:* «"And a stone warehouse with a new lock. That's two places now that ore goes where a clerk can't see it."» — This is Dunne reaching a conclusion about the ore and the clerks that the player did not state.
- *moved untold:* «journal: The Warehouse with the New Lock: (none) → open» — The narration never shows the warehouse lead being written into the journal; it only reports Wat's words about the warehouse.
- *moved untold:* «journal: The Crew Board at the Lower Dump: (none) → open» — The narration never shows the crew board lead being written into the journal; it only reports Wat's description of the board.

### Turn 38
- *moved untold:* «people: The tall woman at Thorley's barn door: npc HP null/null → (gone)» — The narration never shows the woman at the barn door leaving. It only says she stops, puts the buckets down, looks up and waits, and then she is still in the yard.

### Turn 40
- *journal:* «“The Grey Beck” — At noon Bet Thorley said the beck ran brown all her life and has run grey since the spring; the ewes won't drink from it, so the farm pumps.» — A journal entry titled "The Grey Beck" is already in the journal before the turn, so this change repeats that thread under the same title.

### Turn 41
- *decided for:* «They eat half the loaf and some of the cheese sitting on a stone by the road, and they drink from a clear spring that runs out of the bank.» — The player's line says nothing about stopping to eat or drink, yet the narration has Wenna eat and drink.
- *moved untold:* «journal: Bet Thorley Takes the Bow: (none) → open» — The narration shows Bet agreeing to the bow but never shows a journal entry being opened.

### Turn 42
- *decided for:* «Wenna lays the long pole and the coil of line flat in the lee of the nearest spoil heap, where the grey stone hides them from the road.» — The player only said she lays the pole down. The coil of line is never mentioned in her line, and the narration also decides where it goes and that the stone hides it.
- *moved untold:* «storages: ["companion:Dunne Harrow's things","merchant:The carter on the Pit Road's things","merchant:The tall woman at Thorley's barn door's things","place:Lies here: The Office Steps","player:Possessions"] → ["companion:Dunne Harrow's th…» — A new storage place, "Lies here: Gallow Pit", is added. The narration shows the pole and line set down by the heap but never names this stash or Gallow Pit, so a reader would not know the storage cha…

### Turn 43
- *moved untold:* «places: The lower dump: known → visited» — The record marks the lower dump as visited, but the narration never shows or tells that this place was recorded.
- *journal:* «“The Crew Board at the Lower Dump” — A little after seven you crossed the open ground to it; a loose plank cracked under your boot and the tallyman at the adit saw you.» — The journal already holds an entry titled “The Crew Board at the Lower Dump” before this turn, so this change repeats that existing thread under the same title.
- *named, no place record:* «WET DRIFT»

### Turn 44
- *moved untold:* «The tallyman at the adit: npc HP null/null → (gone)» — The narration keeps the tallyman in view and then names him as Ezra Platt. It never shows the tallyman leaving or being replaced, so a reader alone would not know that record entry was removed.
- *chip:* closed question «"Which is it?"», no chips

### Turn 45
- *decided for:* «She opens the shutter to its widest.» — The player only said she lit the lantern. Opening the shutter fully is an extra action the narration gives her.
- *moved untold:* «The drowned level: (none) → known» — The narration never names or shows the drowned level. Platt refers only to the wet drift and the water at the foot of the ladders.
- *chip:* chips [Go into the adit now, Dunne behind] [Take the hanging lamp too] [Wait and watch the path to the house] with no closed question
- *sound heard, not listed as a sound:* «Behind her there is a crunch of gravel.»; «Through the rock under her feet she can feel the pump-engine's thump.» (sounds on the map: 1)

### Turn 46
- *moved untold:* «items: Cudgel @The three lantern men from the house's things: (none) → 3» — The narration shows the three men only as lanterns coming along the rails. It never shows them carrying cudgels, so a reader would not know they were armed with them.
- *journal:* «Journal: “Tobin's Ore Contract” — Nell Ashby saw him go about three weeks back: off the Patient Ann at the morning bell with a canvas bag, up the wharf alone. CORR» rubbed o…» — This entry updates a thread already in the journal, and the narration does not raise Tobin, Nell Ashby, the Patient Ann or the canvas bag at any point this turn.

### Turn 47
- *decided for:* «She slings the boathook across her back and hooks the lantern's handle onto her belt.» — The player said she hoods the lantern and slings the boathook, but not that she hooks the lantern to her belt. That is a new action the narration assigns to her.
- *moved untold:* «people: The three lantern men from the house: npc HP null/null → npc HP 96/96» — The narration never mentions the lantern men's health or any change to them.
- *moved untold:* «places: The drowned level: known → visited» — The narration never says the drowned level has been recorded or visited; it only describes Wenna going down the shaft.
- *moved untold:* «dungeon: [] → ["The drowned level (depth 1)"]» — The narration never tells the reader that a dungeon with a depth-1 level has been entered in the records.
- *sound heard, not listed as a sound:* «The engine's thump comes through the ladder into her hands.»; «From somewhere down the drift, a long way off, comes the sound of a pick on rock.» (sounds on the map: 1)
- *intensifiers:* very

### Turn 48
- *decided for:* «Wenna looks back past his shoulder.» — The player's line has Wenna go on east toward the pick. Turning to look back over Dunne's shoulder is an action the narration gives her that the player did not choose.
- *sound heard, not listed as a sound:* «Then the ladder creaks behind them.»; «She hears boots on wet rungs, slow and careful, and a second creak higher up, under a second man.»; «Ahead the pick strikes again, three times, a pause, then twice.» (sounds on the map: 2)
