# DM_PROMPT_DIET_1 Part A item 6 — layer 1 by class

Built by `scripts/diet/layer1-audit.mjs` ($0, no model call) on a disposable PGlite campaign (the loop fixture, English, the approved craft active, the owner's split: claude-opus-5-5 writes, claude-opus-5-5 records, the playtest's DM options). The writer's and the single loop's layer 1 are `parts.howToDm`; the bookkeeper's is its own role block (`bookkeeperSystem(...)[0]`). A line is a sentence (a bullet is split into its sentences), a DM Style or tool-field line, or a turn-shape example with its ledger. «est.» is `estimateTokens` (chars/4 for ASCII); «cal.» is chars / 3.08 (MERGE_ROUND_3: 39,093 chars → 12,677 tokens by Haiku's count). Every line, its class and the reason: `layer1-lines.json`; the texts as built: `layer1-<role>.txt`.

## writer — 30,010 chars, 7,536 tokens est. (9,744 cal.)

| class | lines | tokens est. | tokens cal. | share of layer 1 |
|---|---:|---:|---:|---:|
| server-enforced (goes) | 11 | 486 | 625 | 6.5% |
| rule not enforced (stays) | 73 | 3,266 | 4,185 | 43.4% |
| advice a strong model knows (goes) | 12 | 270 | 345 | 3.6% |
| house rule of this table (stays) | 111 | 3,514 | 4,488 | 46.5% |
| **goes (enforced + advice)** | 23 | 756 | 970 | 10.1% |
| all lines | 207 | 7,536 | 9,643 | 100% |

Trim candidates among the lines that stay (not counted as «goes»; a line may be in two rows):

| candidate | lines | tokens est. |
|---|---:|---:|
| partly enforced | 24 | 1273 |
| dup (said elsewhere in layer 1) | 12 | 347 |
| off-role (the writer cannot act on it) | 4 | 250 |
| stale | 1 | 94 |
| campaign-specific (another campaign's hero) | 7 | 249 |
| any of these | 45 | 1994 |

Blocks:

| block | chars | tokens est. | tokens cal. | goes (est.) |
|---|---:|---:|---:|---:|
| role:frame | 1,067 | 268 | 346 | 14 |
| role:howThisGameWorks | 9,401 | 2,358 | 3,052 | 558 |
| role:tableRules | 4,820 | 1,211 | 1,565 | 20 |
| role:playersRules | 9,463 | 2,381 | 3,072 | 65 |
| turnShape | 1,562 | 395 | 507 | 0 |
| language | 119 | 30 | 39 | 0 |
| doctrine | 1,529 | 383 | 496 | 73 |
| style | 597 | 150 | 194 | 0 |
| lean:plain | 314 | 79 | 102 | 0 |
| lean:checkTurn | 536 | 134 | 174 | 17 |
| lean:fight | 375 | 94 | 122 | 9 |
| lean:player | 214 | 54 | 69 | 0 |

The 10 largest «goes» lines:

| # | block | class | tokens est. | line (start) | why |
|---:|---|---|---:|---|---|
| 1 | role:howThisGameWorks | enforced | 127 | In a fight every attack — the hero's, a companion's, an enemy's — is one roll with kind attack: actorRef (neve… | execute.ts: attacker, target, damage required; the server resolves AC, cover, HP |
| 2 | role:howThisGameWorks | enforced | 95 | Bundle the dice: independent rolls travel in one message (a round's attacks on different targets, the enemies'… | execute.ts rolls a paired damage on a hit; an open fight requires it |
| 3 | role:howThisGameWorks | enforced | 92 | The sheet gives bonuses: a skill, trade or trait the sheet names (skill: the sheet's own words — the server re… | execute.ts resolves skill bonuses, rejects unknown skills, caps fiction bonuses |
| 4 | doctrine | advice | 48 | Honour what was established and let supported choices leave durable fingerprints: consequences on several hori… | generic campaign craft: continuity, waves of tension |
| 5 | role:howThisGameWorks | enforced | 41 | A hero's check is always the player's (card, reason, bonus, difficulty in words); an NPC's or the world's roll… | execute.ts sets visibility by the actor; NPC rolls stay private |
| 6 | role:howThisGameWorks | advice | 33 | The current state in the last block carries the party, HP and counters, money, inventories, who is present, pl… | the state block labels itself (context.ts) |
| 7 | role:howThisGameWorks | enforced | 32 | You have two tools: roll, the dice, and recall, a search of your private notes, open and closed (read-only; it… | the writer's toolset and descriptions go with the request (two-pass/runtime.ts) |
| 8 | role:howThisGameWorks | advice | 31 | The reason names the skill or approach and the stakes in the campaign language; it is the title of the player'… | the roll tool's reason field says it (tools.ts) |
| 9 | role:howThisGameWorks | advice | 30 | Dice: use roll for meaningful uncertainty only — never for conversation, remembering facts or looking at exact… | generic GM advice |
| 10 | role:howThisGameWorks | enforced | 26 | A player-visible check may pause the turn for the player's dice; the result arrives in the tool result.… | the pause is the server's (loop.ts awaiting_confirmation) |

## dm — 39,093 chars, 9,807 tokens est. (12,693 cal.)

| class | lines | tokens est. | tokens cal. | share of layer 1 |
|---|---:|---:|---:|---:|
| server-enforced (goes) | 38 | 1,908 | 2,458 | 19.6% |
| rule not enforced (stays) | 91 | 3,952 | 5,061 | 40.3% |
| advice a strong model knows (goes) | 15 | 376 | 481 | 3.8% |
| house rule of this table (stays) | 112 | 3,580 | 4,572 | 36.4% |
| **goes (enforced + advice)** | 53 | 2,284 | 2,939 | 23.4% |
| all lines | 256 | 9,816 | 12,573 | 100% |

Trim candidates among the lines that stay (not counted as «goes»; a line may be in two rows):

| candidate | lines | tokens est. |
|---|---:|---:|
| partly enforced | 28 | 1667 |
| dup (said elsewhere in layer 1) | 13 | 373 |
| stale | 1 | 100 |
| campaign-specific (another campaign's hero) | 7 | 249 |
| any of these | 48 | 2334 |

Blocks:

| block | chars | tokens est. | tokens cal. | goes (est.) |
|---|---:|---:|---:|---:|
| role:frame | 1,067 | 268 | 346 | 14 |
| role:howThisGameWorks | 13,238 | 3,318 | 4,298 | 757 |
| role:tableRules | 4,820 | 1,211 | 1,565 | 20 |
| role:playersRules | 9,465 | 2,382 | 3,073 | 65 |
| role:toolFields | 5,300 | 1,326 | 1,721 | 1329 |
| turnShape | 1,506 | 380 | 489 | 0 |
| language | 119 | 30 | 39 | 0 |
| doctrine | 1,529 | 383 | 496 | 73 |
| style | 597 | 150 | 194 | 0 |
| lean:plain | 314 | 79 | 102 | 0 |
| lean:checkTurn | 536 | 134 | 174 | 17 |
| lean:fight | 375 | 94 | 122 | 9 |
| lean:player | 214 | 54 | 69 | 0 |

The 10 largest «goes» lines:

| # | block | class | tokens est. | line (start) | why |
|---:|---|---|---:|---|---|
| 1 | role:toolFields | enforced | 267 | - combat: action (start / place / move / next_turn / attack / condition / hp / profile / feature / known / int… | the tool schemas go with every request (tools.ts); execute.ts rejects unknown fields |
| 2 | role:toolFields | enforced | 144 | Common mistakes, rejected by the server: a field the schema does not name (upsert_character has no «details» —… | execute.ts rejects each with its reason |
| 3 | role:howThisGameWorks | enforced | 124 | Bundle the dice: rolls that do not depend on each other's result travel in ONE message (a round's attacks on d… | execute.ts rolls a paired damage on a hit; an open fight requires it |
| 4 | role:toolFields | enforced | 115 | - dungeon: action (plan / room / enter / walk / door / light / promise / place); optional: levelRef, name, rea… | the tool schemas go with every request (tools.ts); execute.ts rejects unknown fields |
| 5 | role:toolFields | enforced | 104 | - item: action (create / transfer / consume / equip / unequip / split / lose / modify / pledge / lend); option… | the tool schemas go with every request (tools.ts); execute.ts rejects unknown fields |
| 6 | role:toolFields | enforced | 95 | - roll: formula, reason, actorRef, visibility (player / private); optional: dc, difficulty (easy / normal / ha… | the tool schemas go with every request (tools.ts); execute.ts rejects unknown fields |
| 7 | role:howThisGameWorks | enforced | 92 | The sheet gives bonuses: a skill, trade or trait the sheet names (skill: the sheet's own words — the server re… | execute.ts resolves skill bonuses, rejects unknown skills, caps fiction bonuses |
| 8 | role:howThisGameWorks | advice | 78 | Items: consume means used up; taking off is unequip; a thing that is gone is lose (with what happened); a thin… | the item tool's description says it (tools.ts) |
| 9 | role:howThisGameWorks | enforced | 60 | Tools available: roll, query_state, recall, world_page, upsert_character, upsert_place, move_party, item, mone… | the toolset goes with the request; an unknown tool is refused (execute.ts) |
| 10 | role:toolFields | enforced | 58 | - upsert_character: —; optional: ref, localKey, name, kind (npc / companion / faction), description, present, … | the tool schemas go with every request (tools.ts); execute.ts rejects unknown fields |

## bookkeeper — 13,908 chars, 3,488 tokens est. (4,516 cal.)

| class | lines | tokens est. | tokens cal. | share of layer 1 |
|---|---:|---:|---:|---:|
| server-enforced (goes) | 29 | 1,448 | 1,866 | 41.6% |
| rule not enforced (stays) | 38 | 1,880 | 2,412 | 53.8% |
| advice a strong model knows (goes) | 8 | 162 | 205 | 4.6% |
| house rule of this table (stays) | 0 | 0 | 0 | 0.0% |
| **goes (enforced + advice)** | 37 | 1,610 | 2,071 | 46.2% |
| all lines | 75 | 3,490 | 4,483 | 100% |

Trim candidates among the lines that stay (not counted as «goes»; a line may be in two rows):

| candidate | lines | tokens est. |
|---|---:|---:|
| partly enforced | 6 | 394 |
| any of these | 6 | 394 |

Blocks:

| block | chars | tokens est. | tokens cal. | goes (est.) |
|---|---:|---:|---:|---:|
| role:frame | 321 | 81 | 104 | 0 |
| role:howThisWorks | 8,485 | 2,131 | 2,755 | 376 |
| role:toolFields | 4,920 | 1,231 | 1,597 | 1234 |
| language | 180 | 45 | 58 | 0 |

The 10 largest «goes» lines:

| # | block | class | tokens est. | line (start) | why |
|---:|---|---|---:|---|---|
| 1 | role:toolFields | enforced | 267 | - combat: action (start / place / move / next_turn / attack / condition / hp / profile / feature / known / int… | the tool schemas go with every request (tools.ts); execute.ts rejects unknown fields |
| 2 | role:toolFields | enforced | 144 | Common mistakes, rejected by the server: a field the schema does not name (upsert_character has no «details» —… | execute.ts rejects each with its reason |
| 3 | role:toolFields | enforced | 115 | - dungeon: action (plan / room / enter / walk / door / light / promise / place); optional: levelRef, name, rea… | the tool schemas go with every request (tools.ts); execute.ts rejects unknown fields |
| 4 | role:toolFields | enforced | 104 | - item: action (create / transfer / consume / equip / unequip / split / lose / modify / pledge / lend); option… | the tool schemas go with every request (tools.ts); execute.ts rejects unknown fields |
| 5 | role:toolFields | enforced | 58 | - upsert_character: —; optional: ref, localKey, name, kind (npc / companion / faction), description, present, … | the tool schemas go with every request (tools.ts); execute.ts rejects unknown fields |
| 6 | role:toolFields | enforced | 58 | - quest: action (create / update / complete / fail / claim_reward); optional: questRef, localKey, kind (quest … | the tool schemas go with every request (tools.ts); execute.ts rejects unknown fields |
| 7 | role:toolFields | enforced | 58 | - ask_check: reason, actorRef; optional: skill, difficulty (easy / normal / hard / very_hard / nearly_impossib… | the tool schemas go with every request (tools.ts); execute.ts rejects unknown fields |
| 8 | role:howThisWorks | enforced | 56 | Tools available: query_state, recall, world_page, upsert_character, upsert_place, move_party, item, money, res… | the toolset goes with the request; an unknown tool is refused (execute.ts) |
| 9 | role:howThisWorks | enforced | 55 | A rejected call returns a reason: fix the call as the reason says (another reference, the right currency or na… | the runtime sends rejected calls back with the fix (rejectedCallsMessage) |
| 10 | role:toolFields | enforced | 54 | - note_world: kind (fact / clock / faction / consequence / content), key, operation (set / advance / close); o… | the tool schemas go with every request (tools.ts); execute.ts rejects unknown fields |

## Conditional: the content layer (writer and single loop, once the hidden-layer prep has run)

Not in the fixture's layer 1 (no seed table yet); in the owner's campaign it stands after the turn shape once prep has written the seed table. 14 lines, 396 tokens est. (507 cal.):

| class | lines | tokens est. |
|---|---:|---:|
| rule not enforced (stays) | 8 | 224 |
| advice a strong model knows (goes) | 4 | 89 |
| house rule of this table (stays) | 2 | 83 |

## Flags (every one, with its lines' tokens per role)

| flag | roles: tokens est. | first line (start) |
|---|---|---|
| dup: the campaign-language line | writer: 8, dm: 8 | Write in the campaign language.… |
| dup: table rule «The narration never accepts…» | writer: 15, dm: 15 | Never write the player's own words, thoughts or decisions.… |
| inaccurate: the writer also has ask_check, loot, dungeon, world_page | writer: 32 | You have two tools: roll, the dice, and recall, a search of your priva… |
| dup: lean «When the outcome is uncertain…» | writer: 30, dm: 30 | Dice: use roll for meaningful uncertainty only — never for conversatio… |
| dup: «The ladder: …», «Difficulty by competence» | writer: 55, dm: 55 | Difficulty follows the ladder — easy 8, normal 10, hard 13, very_hard … |
| dup: doctrine «Run a sovereign world» | writer: 6, dm: 6 | The world is sovereign.… |
| dup: doctrine «Challenge is honest…», «Growth is earned…» | writer: 81, dm: 81 | Intent does not dictate outcome; NPCs may refuse; failure is canon; lu… |
| dup: doctrine «Avoid: … pressure the real owner» | writer: 18, dm: 18 | The world moves for game time only, never for the player's real absenc… |
| stale: speech profiles are off the Character Models (lean-layer.ts); ты/вы moot in English | writer: 94, dm: 100 | Speech: every line of a person comes from their speech profile (regist… |
| dup: «Speech ends on the thought», lean «no idioms» | writer: 22, dm: 22 | No aphorisms in every mouth, no invented idioms, no running image that… |
| inaccurate: the writer also has ask_check, loot, dungeon | writer: 58 | There are no other tools but recall: never write bookkeeping into the … |
| off-role: the writer has no rest or resource tool | writer: 26 | A rest is one rest call — it restores every rest-based resource — neve… |
| dup: Speech «a tic sounds at most once a scene» | writer: 17, dm: 17 | A person's signature gesture or word appears at most once a scene.… |
| off-role: bookkeeping tools the writer cannot call | writer: 138 | Things are records, once: what a person from a stat block carries is t… |
| dup: lean «Numbers go on the card» | writer: 11, dm: 11 | Outcomes in the story, numbers on the cards.… |
| campaign-specific: another campaign's gambler hero | writer: 106, dm: 106 | The hero's weakness is a price, not a fragility.… |
| dup: table rule «never spends the hero's … money» | writer: 71, dm: 71 | Money, spell slots, spells, actions and memories are the player's: you… |
| campaign-specific: a hero with a familiar | writer: 86, dm: 86 | The familiar earns what it knows.… |
| campaign-specific: a warlock's patron | writer: 57, dm: 57 | The patron is present.… |
| off-role: finish_turn is the bookkeeper's | writer: 25 | Name the options in the question (finish_turn choice carries them as c… |
| off-role: finish_turn choice is the bookkeeper's | writer: 61 | Ask first only when the cost is a resource — a spell slot, a daily use… |
| dup: the Dice bullet | writer: 26, dm: 26 | The ladder: very easy — no roll at all; easy 8, normal 10, hard 13, ve… |
| dup: «The hero's will is the player's», «The world is sovereign» | writer: 15, dm: 15 | The player owns intent; the established world owns outcome.… |
| dup: the Secrets bullet, order of work | writer: 28, dm: 28 | Narrate what the hero perceives, never the hidden layer; decide outcom… |
| dup: the Dice bullet, the ladder's «very easy» | writer: 17, dm: 17 | What is certain, just say: an unlocked door, a walk across a yard.… |
| dup: «Bundle the dice» | dm: 20 | Independent calls always travel together in one message, never one per… |
| dup: «New records get a localKey» | dm: 26 | A record a call needs may be created in the same message just before i… |
| the example passes dc 11 though an open fight takes the AC | dm: 95 | 4. A combat round in one message. Text: "Bram levels his crossbow at t… |
| Russian coin codes in an English layer | bookkeeper: 107 | Things are records, once: a person from a stat block gets gear (weapon… |
| off-role: ask_check is not in the bookkeeper's toolset | bookkeeper: 58 | - ask_check: reason, actorRef; optional: skill, difficulty (easy / nor… |

