# DM_PROMPT_DIET_1 Part A item 7 — where the fragments come from

Built by `scripts/diet/fragments-by-speaker.mjs` ($0, no model call) from PLAYTEST_MODEL_1's tally (74 speech fragments, 61 dialect marks, as Haiku quoted them per turn) and the 48 narrations. Each quote is found in its turn's narration and given to the person whose speech line holds it (the tag after or before the line, else the paragraph's action beat, a pronoun resolved to the last person of that gender named), to «narrator» outside speech, «unplaced» when not found. «Turns spoke» counts the turns in which the person has any speech line; «lines» counts their speech lines (a quoted stretch) over all 48 turns. Every mark with how it was attributed: `fragments-by-speaker.json`.

«Read aloud»: a fragment inside a line the narration says is a written record read out («He reads the line out exactly as it is written», «Then he reads it aloud, word for word», «reads it from memory»), or *in italics* inside speech — ledger and receipt text, not the speaker's own words. «Own words» = fragments minus those.

## By speaker

| speaker | fragments | share | read aloud | own words | share | dialect | share | turns spoke | speech lines | own-words fragments per speaking turn | dialect per speaking turn |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Osric Pell | 31 | 42% | 20 | 11 | 20% | 8 | 13% | 11 | 51 | 1.00 | 0.73 |
| Dunne Harrow | 20 | 27% | 0 | 20 | 37% | 13 | 21% | 19 | 63 | 1.05 | 0.68 |
| Bet Thorley | 9 | 12% | 0 | 9 | 17% | 13 | 21% | 3 | 18 | 3.00 | 4.33 |
| Nell Ashby | 9 | 12% | 0 | 9 | 17% | 6 | 10% | 6 | 24 | 1.50 | 1.00 |
| Wat Hebden | 3 | 4% | 0 | 3 | 6% | 8 | 13% | 2 | 10 | 1.50 | 4.00 |
| narrator | 0 | 0% | 0 | 0 | 0% | 11 | 18% | 0 | 0 | — | — |
| Ezra Platt | 2 | 3% | 0 | 2 | 4% | 2 | 3% | 3 | 15 | 0.67 | 0.67 |
| **all** | 74 | 100% | 20 | 54 | 100% | 61 | 100% |  |  |  |  |

## By place (where the turn began)

| place | turns | fragments | dialect | per turn (both) |
|---|---:|---:|---:|---:|
| Berth Eleven, main wharf | 19 | 21 | 20 | 2.2 |
| The Staithe Office, main wharf of Hollin Staithe | 10 | 31 | 9 | 4.0 |
| Pit Road | 6 | 11 | 13 | 4.0 |
| Thorley's farm | 2 | 6 | 13 | 9.5 |
| The lower dump | 3 | 2 | 3 | 1.7 |
| The Office Steps | 4 | 2 | 0 | 0.5 |
| Gallow Pit | 2 | 0 | 2 | 1.0 |
| The drowned level | 1 | 1 | 1 | 2.0 |
| The old engine shaft | 1 | 0 | 0 | 0.0 |

Haiku also quoted 10 narration fragments (outside the 74): narrator 10.

## Hand-check

15 marks drawn with seed 4242; each paragraph read by hand («read by hand» is who says it). Right: **15 of 15**.

| # | turn | kind | quote | attributed to | read by hand | how |
|---:|---:|---|---|---|---|---|
| 1 | 6 | fragment | Loaded, low in the water, after dark. | Nell Ashby | Nell Ashby | exact; action beat: «He» → last man named |
| 2 | 44 | fragment | Shillings and pence. | Ezra Platt | Ezra Platt | exact; action beat: «He» → last man named; The tallyman at the adit = Ezra Platt (names themself) |
| 3 | 1 | fragment | Due at month's end, which is four days from tonight. | Osric Pell | Osric Pell | exact; action beat: «He» → last turn's male speaker |
| 4 | 40 | dialect | ten nights back | Bet Thorley | Bet Thorley | exact; action beat («Bet says.») |
| 5 | 21 | dialect | I'll not | Dunne Harrow | Dunne Harrow | exact; inherited (no tag, no beat) |
| 6 | 29 | dialect | month's end | Osric Pell | Osric Pell | exact, 2 of 2; action beat: «He» → last man named |
| 7 | 41 | dialect | I'll not say a word against that | Dunne Harrow | Dunne Harrow | exact; inherited (no tag, no beat) |
| 8 | 40 | fragment | Twelve years of it. | Bet Thorley | Bet Thorley | exact; action beat: «She» → last woman named |
| 9 | 26 | fragment | Patient Ann. | Osric Pell | Osric Pell | exact; action beat: «He» → last man named |
| 10 | 24 | dialect | I'll not | Dunne Harrow | Dunne Harrow | exact; action beat: «He» → last man named |
| 11 | 32 | dialect | eleven days back | narrator | narrator | exact; outside speech |
| 12 | 21 | fragment | Sit and watch her out, or sleep and be at Pell's counter at the bell? | Dunne Harrow | Dunne Harrow | exact; inherited (no tag, no beat) |
| 13 | 36 | fragment | Short of men? | Wat Hebden | Wat Hebden | exact; action beat: «He» → last man named |
| 14 | 41 | fragment | Half the earnings until your brother's home. | Bet Thorley | Bet Thorley | exact; tag after: «She» → last woman named |
| 15 | 40 | dialect | didn't look round | Bet Thorley | Bet Thorley | exact; action beat («Bet says.») |

Seed 4242 was drawn after the last rule change and read once. Two earlier draws were read while the rules were built, and each miss changed a rule: seed 7 on the first rules, 13 of 15 (t5 «A penny a day.» went to Pell — «The boy» opening a sentence was not recognised as Nell; t10 «"Office man,"» went to «the man» — «Beside her, Dunne breathes out» was not read as Dunne acting); seed 2026 next, 14 of 15 (t26 «Berth eleven.» was placed in the narration's «berth eleven», not in Pell's read-out line; a speech mark now takes the occurrence inside speech). On the final rules all 42 distinct hand-read marks of the three draws agree: 42 of 42.

## Answer: one or two voices, or everywhere?

- **Fragments, as tallied: two voices.** Osric Pell 42% and Dunne Harrow 27% carry 69% of the 74; Bet Thorley and Nell Ashby 12% each.
- **But 20 of Pell's 31 are ledger and receipt lines he reads out** (t1, t2, t26, t28) — document text, clipped because the record is. In their own words the fragments spread over every main voice: Dunne 37%, Pell 20%, Bet 17%, Nell 17%, at about one per speaking turn each (Dunne 1.05, Pell 1.00, Nell 1.50; Bet 3.00 over only 3 turns).
- **Dialect: everywhere.** Dunne 21%, Bet 21% (4.33 per speaking turn, the densest), Pell 13%, Wat Hebden 13%, Nell 10%, and the narrator 18% (time told as «By the stars», «half past seven», «near eight»).
- So the clipped speech is the game master's house voice for everyone, not one character's profile: a «terse» line in one Character Model's speech profile (MERGE_ROUND_1 (b′)) would cover Dunne's share at most. (Speech profiles are also off in Character Models under the lean layer — `characterSpeechOff`, MERGE_ROUND_2 decision 1.)

