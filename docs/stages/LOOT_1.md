# LOOT_1 — the reward for the adventure: loot seeded ahead, a thing that changes something, measured

The owner, 12-08 22:27–22:39, on Friends & Fables' cellar (the room's screenshots 0039–0041): the party broke in under
the estate, killed three, passed Investigation twice, found a hidden lockbox under the forge — and got 15 silver, a
key, a letter, a crested dagger (evidence), a jug of the plot's fluid, 30 gold and a basic healing potion. «Нет тут
ничего такого, где ты такой — ебать… ни апгрейда, ни брони; это убивает кайф. Вот в чём прекрасен Baldur's Gate 3:
постоянно находишь какую-то странную прикольную хуйню.» «Люди любят лут. Это вопрос награды за приключения.» «Если
злодей хуярит вас мечом, у него есть меч — логично. В собаке меча не найти, кроме истории.» «Не каждый — мега-артефакт:
кольцо +2 к защите, сапоги с misty step, кольцо тёплое на ощупь, которое даёт +3 к атаке.» «Баланс: не меч-кладенец
на первом уровне и не амулет на бесконечные фаерболы — но и не кольца, которые светятся и ничего не меняют. Чем
дальше, тем сильнее — как акты BG3; часто за сайд-квест, загадку или просто скелет с кольцом.» «Изучи всё про лут —
и LOOT_1 до игры в шахте.»

## What the reading says (the planner, 12-08 22:4x; the session re-reads the primary pages before Part 2)
- **The budget exists and is a table.** The 2024 DMG has «Magic Items Awarded by Level» — how many items of each
  rarity a party should find per tier — and the 2024 game expects *more* items than 2014 did (rpgbot; the EN World
  thread quotes the table). Xanathar's older count, re-derived by Blog of Holding: by level 4 about 11 minor and 3
  major items, by level 10 about 31 minor and 14 major, roughly a hundred over twenty levels; minor = mostly
  consumables plus a few weak permanents, major = the swords, shields, stones. **The session reads the 2024 table's
  numbers from the published discussion and uses it as the budget; the planner did not verify the numbers himself.**
- **Hand-crafted beats random** (Larian, on BG3 and the next Divinity): random loot «is often confusing… did not save
  us much time»; every magic item in BG3 is placed by hand by staff who do only that.
- **Big, not small** (Larian's David Walgrave): a robe with +4.5 % fire damage is «not cool»; items jump by halves and
  doubles; an item found in act one pairs with an ability unlocked in act three; an item that grants a spell forces a
  trade-off with the current build; hundreds of items stay interesting without each being «cooler» than the last.
- **A story in a fragment** (Sly Flourish): give the item an origin and a previous owner, one small piece at a time,
  never a lecture; pick the fragment from the campaign's secrets when the item is handed over, not in advance;
  intelligent items are NPCs and need tracking.
- **The table's craft** (Wargamer): pool the bandits' coins into one hoard rather than a few coins each; arm the key
  foe with a *named* item with a backstory (a +1 sword called Backbiter, passed from chief to chief); make treasure a
  challenge (heavy, fragile, cursed, wanted by rivals); keep the flow steady at a rate the DM controls.
- **The psychology** (Game Developer on Destiny; Kurtz, Wilson & Gilbert 2007): anticipation is most of the pleasure —
  a reward whose nature is learned later makes people happier for longer; the cue («an elite», a locked box) is where
  the excitement is, so the drop must be *visible* as a cue before it is opened; random timing makes the loop
  habit-forming, which is why the owner's «люди любят всё обыскать» is true and why a searched room must never be
  empty of *something definite*.
- **Fallout's way** (PCGamesN on Fallout 4; Bethesda's «clutter team», Todd Howard: «interior decorators for
  treasure and stuff and trash»): the scene is the story and the player assembles it — a headless skeleton with a
  gun in its bleached hand, a locked terminal with a neighbour's murder planned on it, a house full of memorabilia
  for a sport that never existed; the objects are *arranged*, each one placed by someone whose job that is, so the
  room says what happened and the loot is the last line of that sentence. For us: the «odd thing» slot and the
  hidden place come with a scene — the skeleton, the note, the thing — laid on the node as three records, not one.
- **Two failure modes of AI RPGs** (the owner, 22:49): «я хочу мега-меч — вот тебе мега-меч» (the player writes
  the reward) and «пять часов квестов и боёв — в инвентаре та же хуйня» (no progression). The ledger's budget
  answers both: a thing comes from the seed or a budgeted call, never from the player's wish line, and the tier's
  count must be *spent* — a level or a settlement that ends under its budget is flagged in the ledger for the next.
- **Level-gated things** (the owner's idea): a thing may be found early and *open* later — 5e's attunement and
  «requires attunement by a …», or a thing that wakes at a tier (BG3's act-one item meeting an act-three ability):
  the ledger carries `opensAt`, the sheet shows the thing as held and its power as sleeping, the DM gets a line
  when it wakes. A family dagger in the lockbox — +1 and poison on a hit from level 5 — is the example.
- **F&F's failure, named:** nothing is seeded; the DM invents on the turn; a model inventing on the turn returns the
  average (coins, a key, a note, a basic potion); the hidden slot — the strongest cue — is spent on evidence.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, Fable 5.2 if offered — else Opus 5.5, and the report says
which; ultracode off; autocompact threshold to the maximum before the first message), branch **`claude/loot-1` from
`origin/claude/play-4` at 0de15822** (PLAYTEST_MODEL_1's Part 0 — CHECK_TURN_1 is in; the playtest runs on play-4
itself beside this stage and commits only run records, so the merge after it is clean). Report
`docs/runs/loot-1-report.md`; progress `-progress.md`. English, briefly. Nothing to `main`; no force-push. **Ceiling
$4** (Part 2's seeding calls and Part 4's live turns through OpenRouter pinned, `allow_fallbacks: false`; the items'
pictures ≤ $0.5 on fal); keys by name, never printed; every process with `APP_*` and `*_KEY` removed except the one
that calls; `.env.local` never written; synthetic fixtures only; migrations additive only. New code in new files
under `src/lib/loot/` with named hooks into the dungeon plan, the town seed, the stat blocks and the DM loop.

## Part 1 — what the app has ($0)
1. Read and write down, with file names: how items live in the records (the inventory, the «gained» card line, the
   items autopilot's drawing, the item's own line); what a stat block holds about a foe's gear (`known`, the attack's
   weapon); what DUNGEON_1's node contents and TOWN_SEED_1's places can carry; how the DM-only secrets reach the DM
   (the hidden layer); the campaign's economy as the records state it (the owner's «50 gp» note in §F: prices and
   coins in the records versus what the DM says).

## Part 2 — loot seeded ahead ($≈ 1)
2. **The loot ledger** — one record a campaign (additive migration): every seeded or found thing with its slot, its
   rarity on the campaign system's ladder (5e: common / uncommon / rare / very rare / legendary), its line, its story
   fragment, who holds it, and the running count against the tier's budget. The budget is the DMG 2024 table scaled
   to the party's level and the campaign's pace (the owner may set «sparse / table / generous» in Settings; «table»
   is the default).
2a. **Open-ended play: the budget is per character level, never per place** (the owner's question, 22:55 — «количество
   предметов на уровень игрока или на уровень шахты?»). The DMG table is already per level gained, whatever the
   number of places. The ledger keeps **owed = the budget up to the party's level − found**; a level or a settlement,
   when planned, takes **a share of what is owed**, never a fixed count. So: places skipped make the next richer
   (the owner's «заброшенный дом — там, возможно, что-то есть»); a party that strips everything keeps finding
   trimmings and definite things while the changing things thin until the level rises; a rarity above the tier does
   not exist in the budget, so no legendary at level 2 by construction. **The pace knob defaults to «generous»**
   (×1.5 the table; BG3-like — the owner: «перебор прикольных предметов лучше, чем недобор, но не засыпать
   легендарками»), with «table» and «sparse» beside it. **Builds:** the seeding call knows the party's and the
   companions' sheets; of three seeded things one is for a build not at the table (a choice between rings, a trade,
   a companion's claim). **Merchants:** a settlement's shop is seeded from the owed share too — one or two things at
   the records' prices; buying is a way to get.
2b. **The budget is a floor and a rate, never a ceiling** (the owner, 22:59: «лимит достигнут — и ты понимаешь, что
   дальше ничего интересного не будет; это жестко»). Three rules: (i) **the slot beats the budget** — the boss's
   room and the hidden place always give a changing thing; the budget decides only its rarity, and when the owed
   share is spent the thing comes a step lower on the ladder or comes **asleep** (`opensAt` a level or two ahead —
   found at 10, wakes at 12; a gift, not a refusal; a boss without a thing is impossible by construction); (ii)
   **owed accrues by XP, not by the level's step** — at 10.5 half of the eleventh level's things are owed, so a long
   level still drips; (iii) **a trimming is only what changes nothing** — coins, a basic potion, a torch, rope; a
   +1 ring is a changing thing of the lowest step and counts in the budget; the line: a number on the sheet moved
   or an action appeared → a thing; else a trimming. **Leveling:** loot tied to level needs a level that is honest
   and foreseeable; 5e's milestone advancement (a level for the beats — the boss, the cleared level, the closed
   quest — which the DM-only plan knows ahead) fits; Part 1 writes down what the app does with XP today, and
   LEVELING_1 after the mine decides (the owner: F&F's leveling «вообще жопа»).
3. **The slots** — where a thing is seeded, by rule, when the place or level is planned (DUNGEON_1's graph at the
   first step down; TOWN_SEED_1's seed on first entry; a foe's stat block when the fight is laid):
   - **the foe's gear**: a foe who fights with a thing *has* that thing and it can be taken — the weapon in the
     stat block is a record line, not a word; a named foe's thing is named (Backbiter); a beast carries a story at
     most;
   - **the hidden place**: a secret room, a locked box, a loose stone, a hollow beam — **always holds a thing that
     changes something** (a number the hero did not have: +1 to +3 on the ladder; or a new ability — misty step on
     boots, a ring warm to the touch that gives +3 to hit; or a thing with a secret and a history; or the only one
     of its kind), the clue beside it, never instead of it;
   - **the boss's thing**: the climax node of a level carries its item, bigger than the level's others;
   - **the quest's reward**: what the story promised;
   - **the odd thing**: once a level or a region, a skeleton with a ring, a drowned chest, a thing that asks a
     question — not tied to anything;
   - **trimmings**: coins pooled into one hoard per place (not a few coins a bandit), a consumable or two, priced by
     the records' economy — a trimming is never the reward.
4. **The seeding call**: one request to the campaign's DM model per level or settlement (through OpenRouter pinned),
   given the DM-only secrets, the tier's budget, the ledger (no repeats), the slots to fill and the rule of Part 2
   item 3; it returns the things with their lines and story fragments, placed on the nodes / places / stat blocks.
   **Validated for budget and consistency only** — rarity within the tier's budget, no duplicate, a weapon on a foe
   that has an attack — never for taste; the DM's design stands. Big, not small: within the system's bounds a seeded
   thing moves a number by a step the hero feels or opens an ability, as Larian says; a thing that «glows and does
   nothing» is refused by the rule, not by a judge.

## Part 3 — in play ($0)
5. **The search**: on a passed check (CHECK_TURN_1's `ask_check` → the outcome turn) in a place with seeded things,
   the DM **lays out what is seeded** through a `loot` tool that reads the ledger for that place / node / foe; the DM
   narrates the finding in things (the line, the material, the mark); the thing goes to the inventory and the
   «gained» card with its thumb (the items autopilot draws it; MAPS_2's cutter for the token if a cut-out is wanted).
   A failed check finds the trimmings or nothing — the thing stays for a second try with a cost, or for the rival.
6. **The DM may improvise trimmings freely; a changing thing only from the ledger**, or by one budgeted seeding call
   on the spot when the story turned somewhere unplanned (the tool asks the ledger first). The server refuses an
   item above the tier's budget with the reason (the net, as the roll refusal is).
7. **The story fragment** comes with the thing on first touch, one piece; more pieces on the hero's later asks or on
   an Arcana / History check (the DM's `recall` reads the ledger's fragment).
8. **Loot is social**: a companion with a sheet may ask for or claim a found thing (the council's one voice) — «toss
   me that, I'm bleeding» — and the hand-over is a card line.
9. The owner's «named» and «heard of» rules apply to things as to places: a thing the DM names in narration that is
   on the ledger lights as found.

## Part 4 — the proof (≤ $2.5)
10. **DUNGEON_1's synthetic mine, three levels**: the seeding call lays the ledger (the table per level: slot · thing ·
    rarity · line · fragment · where); the budget check against the tier; a scripted walk (DUNGEON_1's harness) that
    searches rooms with passed and failed checks, kills the scavenger (its weapon lootable), opens the hidden hatch —
    **the counts: things found · of them named with a line · of them changing something · trimmings only**, by room.
    **And «did the player find it»:** seeded N by slot; the scripted player searches by the rule; found / seeded by
    slot, and apart — not found because not searched, against searched and not laid out (the second is a fault).
11. **Six live DM turns** (≈ $1.5, Opus 5.5 pinned) on that mine: a search, a failed search, the foe's body, the
    hidden hatch, a companion's claim, an Arcana ask about the ring — does the DM lay out the ledger's things and not
    invent coins-only; are the lines in things; does the fragment come in one piece.
12. Pictures: the «gained» card with the thumb for three found things (fal, ≤ $0.5); screenshots of the search turn,
    the card, the sheet with the thing and its fragment.

## Part 5 — the report
13. The five lines; Part 1's inventory of what exists; the ledger of the mine; Part 4's counts and the six turns'
    reading; the mass of the new tool's words; the migration; «Needs the owner» — then stop.

## Launch prompt
Read `docs/stages/LOOT_1.md` and `docs/CLOUD.md` on `origin/claude/handoff`; `docs/runs/dungeon-1-report.md`,
`docs/runs/check-turn-1-report.md` and `docs/runs/town-seed-1-report.md` on their branches; `src/lib/live2d/dungeon/`,
`src/lib/gameplay/dm-loop/town-seed.ts` and the inventory and card-line code on `origin/claude/play-4` for what
exists. Branch `claude/loot-1` from `origin/claude/play-4` at 0de15822; new code in new files under `src/lib/loot/`,
hooks named in the report. Re-read the primary pages named in the reading before Part 2 and take the DMG 2024
«Magic Items Awarded by Level» numbers from the published discussion as the budget. Parts 1–5 in order; ceiling $4;
keys by name, never printed; every other process with `APP_*` and `*_KEY` removed; synthetic fixtures only; the
validator checks budget and consistency, never taste; nothing to main, no force-push. Write
`docs/runs/loot-1-report.md`; «Needs the owner» at the end — then stop.
