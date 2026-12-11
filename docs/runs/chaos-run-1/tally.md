# The tally (Part 3)

The tally model is the small model PLAYTEST_MODEL_1 used. It read every DM turn through the run's door (OpenRouter, pinned to Anthropic), with PLAYTEST_MODEL_1's own script (`scripts/playtest-model-1/tally.mjs`):

- the language lines (pass 3's rubric with the intensifier column);
- the ten items. The tally model quotes the evidence, and the script counts from the quotes and the records.

Tally cost: $0.0299.

## Side by side with PLAYTEST_MODEL_1

| | Form (mean) | Words / turn | Mean sentence | Fragments / turn | Speech fragments / turn | Dialect / turn | Decided for | Moved untold |
|---|---|---|---|---|---|---|---|---|
| **CHAOS_RUN_1** (this run) | 5.60 | 189 | 10.3 | 0.20 (3 in 15) | 0.20 (3 in 15) | 0.00 (0 in 15) | 7 in 5 of 15 turns | 10 in 3 of 15 turns |
| PLAYTEST_MODEL_1 (origin/claude/play-5) | 4.33 | 300 | 10.6 | 1.75 (84 in 48) | 1.54 (74 in 48) | 1.27 (61 in 48) | 11 in 10 of 48 turns | 23 in 16 of 48 turns |

PLAYTEST_MODEL_1 was a careful player on a story campaign, over 48 turns. This run is a maniac over 15 turns. The numbers are per turn where the column says so.

## The ten items

| Item | This run | PLAYTEST_MODEL_1 |
|---|---|---|
| decided for | 7 in 5 of 15 turns | 11 in 10 of 48 turns |
| moved untold | 10 in 3 of 15 turns | 23 in 16 of 48 turns |
| card line missing | 1 in 1 of 15 turns | 0 in 0 of 48 turns |
| appeared and acted | 1 in 1 of 15 turns | 2 in 1 of 48 turns |
| told before the roll | 0 in 0 of 15 turns | 1 in 1 of 48 turns |
| two voices | 0 in 0 of 15 turns | 0 in 0 of 48 turns |
| chip | 2 in 2 of 15 turns | 5 in 5 of 48 turns |
| journal | 0 in 0 of 15 turns | 11 in 10 of 48 turns |
| named, no record | 0 in 0 of 15 turns | 3 in 3 of 48 turns |
| sound not listed | 1 in 1 of 15 turns | 11 in 10 of 48 turns |

- This run had 0 turns that asked for a check.
- 1 turns ended on a closed question.

## The player's notes, sorted into the tally's columns

- none: 186
- told: 25
- movedUntold: 9
- journalThread: 5
- chip: 3
- visual: 2
- namedPlace: 2
- specific: 1
- companionVoice: 1

## Per turn

| Turn | Form | Words | Mean sentence · fragments | Speech · dialect | Intensifiers | Ten items |
|---|---|---|---|---|---|---|
| 1 | 4 | 243 | 11.6 · 0 | 0 · 0 | 0 | decided for 1 · moved untold 5 · appeared and acted 1 · chip 1 |
| 2 | 6 | 62 | 15.5 · 0 | 0 · 0 | 0 | chip 1 |
| 3 | 5 | 76 | 9.5 · 0 | 0 · 0 | 0 | — |
| 4 | 6 | 161 | 8.9 · 0 | 0 · 0 | 0 | moved untold 3 |
| 5 | 6 | 166 | 10.4 · 1 | 1 · 0 | 0 | moved untold 2 |
| 6 | 5 | 201 | 9.6 · 2 | 2 · 0 | 0 | — |
| 7 | 5 | 198 | 11 · 0 | 0 · 0 | 0 | card line missing 1 |
| 8 | 4 | 179 | 10.5 · 0 | 0 · 0 | 0 | — |
| 9 | 6 | 153 | 9 · 0 | 0 · 0 | 0 | — |
| 10 | 6 | 236 | 9.8 · 0 | 0 · 0 | 0 | decided for 1 |
| 11 | 7 | 250 | 9.6 · 0 | 0 · 0 | 0 | decided for 1 |
| 12 | 7 | 184 | 9.2 · 0 | 0 · 0 | 0 | — |
| 13 | 6 | 217 | 8.7 · 0 | 0 · 0 | 0 | decided for 2 |
| 14 | 5 | 255 | 10.2 · 0 | 0 · 0 | 0 | sound not listed 1 |
| 15 | 6 | 247 | 10.3 · 0 | 0 · 0 | 0 | decided for 2 |

## The quotes behind the counts

### Turn 1
- *decided for:* «the shock runs up your arms into your shoulders» — The narration gives the hero a physical sensation from the impact that the player's line did not describe.
- *moved untold:* «Crossbow bolts @Orla Venn's things: (none) → 20» — Twenty bolts entering Orla's possessions are never mentioned in the narration.
- *moved untold:* «Hand crossbow @Orla Venn's things: (none) → 1» — Orla receiving a hand crossbow is never shown or told in the narration.
- *moved untold:* «Orla Venn: npc HP 8/8 → companion HP 24/24» — Orla's change in status and HP is not told or shown in the narration.
- *moved untold:* «storages: ["player:Possessions"] → ["companion:Orla Venn's things","merchant:Tam Breck's things","player:Possessions"]» — The narration never describes the storage containers being created or reassigned.
- *moved untold:* «places: The Harbour Watch Post: rumored → known» — The narration never mentions the Harbour Watch Post or any discovery of it.
- *appeared and acted:* «Behind you Orla says, "Ivo—" sharply.» — Orla Venn

### Turn 4
- *moved untold:* «items: Thin leather purse @Possessions: (none) → 1» — The narration never says the purse went into Ivo's possession; it only shows the blood-stopping and the lumpers backing off.
- *moved untold:* «items: Brass Watch whistle @Possessions: (none) → 1» — Nothing in the narration shows the whistle reaching Ivo's coat; the taking is mentioned only in the player's line and the journal.
- *moved untold:* «places: Quayle's Chandlery: (none) → known» — The narration never mentions Quayle's Chandlery, so a reader would not learn the place became known.

### Turn 5
- *moved untold:* «items: Dropped coal sack @Lies here: The Basin Quay, Ironmouth: (none) → 1» — The narration never mentions a dropped coal sack or its location, so a reader would not know the sack was put down here.
- *moved untold:* «storages: ["companion:Orla Venn's things","merchant:Tam Breck's things","player:Possessions"] → ["companion:Orla Venn's things","merchant:Tam Breck's things","place:Lies here: The Basin Quay, Ironmouth","player:Possessions"]» — The new storage place for the dropped coal sack is not shown or told in the narration.

### Turn 7
- *card line missing:* «the lumper finally moves. He runs in behind Orla in a crouch, takes Tam under the arms and starts to drag him backward over the wet stones toward the chandlery door» — Tam, a party member who is due to act, is grabbed and hauled away from the fight. His company and situation change, but no CHANGES line records it.

### Turn 10
- *decided for:* «You push the purse into your coat and turn to face Orla.» — The player only said they yank the purse off the lumper's belt and turn to face Orla. Pushing the purse into the coat is an action the narration adds for the hero.

### Turn 11
- *decided for:* «You shift your weight off that leg as the point comes in.» — The player's line only throws the handaxe. The narration has the hero dodge the pike thrust by shifting his weight, which the player never chose.

### Turn 13
- *decided for:* «You take the greataxe in your left hand and hold it low by the haft.» — The player's line says nothing about the greataxe or how it is held; the narration decides this for the hero.
- *decided for:* «This time you see it coming and twist your leg away.» — The player never said they dodge or twist; the narration makes the hero's defensive movement happen.

### Turn 15
- *decided for:* «You don't look back.» — The player's line says only that Ivo closes on Orla and swings. Not looking back is a choice the narration makes for the hero.
- *decided for:* «You jerk your head to the side.» — The player did not say Ivo dodges. The narration decides the hero's defensive action.
