# The tally

Haiku 5.5 read every DM turn twice, through the run's door (OpenRouter pinned to Anthropic):

- **Pass 3's rubric** with the intensifier column, imported from `scripts/eval/fix-play-1-score.mjs` as it stands. «Specific» resolves a thing against the campaign's records before and after the turn and the player's line. This run has no request dumps.
- **The ten items.** One pass quotes the evidence, and `scripts/playtest-model-1/tally.mjs` counts from the quotes and the records.

Tally cost: $0.0150.

## Totals beside MERGE_ROUND_2's rows

| Rows | Mean form | Mean sentence (words) | Simple | Speech fragments | Idiom | Dialect | Visual | Specific | Words / turn | Told outcome | Intensifiers |
|---|---|---|---|---|---|---|---|---|---|---|---|
| (e), MERGE_ROUND_2 (4 synthetic turns) | 5.00 | 10.1 | 75 % | 2 | 0 | 0 | +4 / −2 | 37/43 | 122 | 1 of 2 | — |
| (e adopted), MERGE_ROUND_2 + PLAY_4_LANDING_1 (4 synthetic turns) | 4.50 | 12.6 | 59 % | 0 | 0 | 0 | +7 / −1 | 37/47 | 108 | 2 of 3 | — |
| **this run** (6 played turns) | 5.67 | 9.8 | 78 % | 13 | 3 | 4 | +17 / −2 | 49/95 | 210 | 0 of 0 | 0 |

MERGE_ROUND_2's speech, idiom and dialect columns are its own reading's counts. Here they are Haiku's. «Told outcome» counts the turns with a roll whose outcome was told, out of all turns with a roll. With `ask_check`, the roll happens on the click and its outcome is the next turn.

## The ten items

| Item | Count | Turns with it |
|---|---|---|
| decided for | 0 | 0 of 6 |
| moved untold | 3 | 1 of 6 |
| card line missing | 0 | 0 of 6 |
| appeared and acted | 0 | 0 of 6 |
| told before the roll | 0 | 0 of 6 |
| two voices | 0 | 0 of 6 |
| chip | 1 | 1 of 6 |
| journal | 3 | 3 of 6 |
| named, no record | 4 | 4 of 6 |
| sound not listed | 2 | 2 of 6 |

- 0 turns asked for a check.
- 1 turns ended on a closed question.
- 0 turns offered chips.

## Per turn

| Turn | Form | Mean words · simple · fragments | Visual + / − | Specific resolved / named | Speech · idiom · dialect | Words | Intensifiers | Told | Ten items (count) |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 6 | 8.3 · 85 % · 6 | +5 / −0 | 8/14 | 6 · 1 · 0 | 217 | 0 | no roll | moved untold 3 · journal 1 |
| 2 | 6 | 10.8 · 88 % · 1 | +3 / −0 | 4/15 | 1 · 0 · 0 | 173 | 0 | no roll | chip 1 · named, no record 1 · sound not listed 1 |
| 3 | 6 | 11.5 · 63 % · 0 | +2 / −2 | 6/21 | 0 · 0 · 0 | 218 | 0 | no roll | journal 1 · named, no record 1 |
| 4 | 6 | 11.4 · 75 % · 1 | +3 / −0 | 12/16 | 1 · 1 · 0 | 229 | 0 | no roll | sound not listed 1 |
| 5 | 5 | 8.1 · 71 % · 2 | +3 / −0 | 8/10 | 2 · 0 · 2 | 171 | 0 | no roll | named, no record 1 |
| 6 | 5 | 8.8 · 86 % · 3 | +1 / −0 | 11/19 | 3 · 1 · 2 | 254 | 0 | no roll | journal 1 · named, no record 1 |

## The quotes behind the counts

### Turn 1
- *moved untold:* «items: Cudgel @Dunne Harrow's things: (none) → 1» — The narration never mentions a cudgel or Dunne Harrow's belongings, so a reader would not know the cudgel was added.
- *moved untold:* «items: Gutting knife @Dunne Harrow's things: (none) → 1» — The narration never mentions a gutting knife, so a reader would not know it was added.
- *moved untold:* «storages: ["player:Possessions"] → ["companion:Dunne Harrow's things","player:Possessions"]» — The narration shows no companion's possessions being set apart, so the storage change is not told.
- *journal:* «Journal: “The Unpaid Mooring Fee” — Four shillings for the month on berth eleven, nothing paid yet. Due at month's end, four days from tonight. Part payment is written against…» — It repeats the mooring-fee thread already opened as “Pay the Patient Ann's Mooring” in the same turn, under a second title.

### Turn 2
- *chip:* closed question «Is it nothing, then, Mistress Corr? Or do you have something else to ask?», no chips
- *named, no place record:* «Patient Ann»
- *sound heard, not listed as a sound:* «A cart goes by outside, empty, its wheels loud on the stone.» (sounds on the map: 0)

### Turn 3
- *journal:* «Journal: “The Unpaid Mooring Fee” — Four shillings for the month on berth eleven, nothing paid yet — the Office shut on day 1 with the line still reading «Nothing paid.» Due a…» — Repeats the existing journal thread “Pay the Patient Ann's Mooring” under a different title; the same unpaid berth-eleven fee is already tracked.
- *named, no place record:* «The Patient Ann»

### Turn 4
- *sound heard, not listed as a sound:* «Behind her she hears the door shut and a key turn in the lock.» (sounds on the map: 0)

### Turn 5
- *named, no place record:* «Pell»

### Turn 6
- *journal:* «Pay the Patient Ann's Mooring» — This journal entry repeats the mooring thread already held as "The Unpaid Mooring Fee" under another title, and its new text is about Tobin's ore contract rather than the mooring.
- *named, no place record:* «the Patient Ann»
