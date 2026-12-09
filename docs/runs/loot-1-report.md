# LOOT_1 — report (`claude/loot-1`)

1. **Branch** `claude/loot-1` from `origin/claude/play-4` at 0de15822. The code is in the commits up to the one before
   this report; this report, the progress file and `DEV_STATUS.md` are in the last commit.
2. **Parts:**
   - **Part 1 pass:** what exists is written down below, with XP (the DM loop keeps none).
   - **Part 2 pass:** the ledger, the budget (a floor and a rate, owed by XP), the slots, the seeding call and its
     validator (budget and consistency only).
   - **Part 3 pass on the records:** the `loot` tool. Things laid out come from the ledger, the server refuses a changing
     thing above the budget, the fragment goes on the item, a companion can claim a thing. The gained card shows the
     thing's picture.
   - **Part 4 pass with one miss:** the mine was seeded and walked; nothing seeded went unfound. Live, the DM laid out
     the ledger's things and invented no coins-only finds. **But in 0 of 3 live searches did it tell what it found**,
     and no fragment was told in the story (see Part 4).
3. **Cost: $2.574764 of the $4 ceiling** (`docs/runs/loot-1/ledger.jsonl`, 47 paid calls).
   - Seeding the mine: 3 calls, $0.238.
   - Live DM turns, runs 1–4: 41 calls, $2.247.
   - Pictures: 3 calls on fal, $0.09.
   - Part 4 came to $2.575 against its «about $2.5»: run 4 went past it by $0.075.
4. **Full suite:** 3,623 tests: 3,594 passed, 1 failed, 28 skipped (run on da381286, keys removed). The one
   failure was the endpoint rule: my loot scripts named OpenRouter's host. 5d718fbb fixed it, and that file passes
   on the final code (11/11). Typecheck 0 errors, lint 0 problems, build OK on 5d718fbb.
5. **Model:** Opus 5.5 wrote the stage. Every paid model call ran on Opus 5.5 (`anthropic/claude-opus-5.5`) through
   OpenRouter pinned to Anthropic (`allow_fallbacks: false`). The eval runs used the door's five-minute cache flag
   (`MERGE_PLAY_2_CACHE_5M=1`); the app keeps its own cache settings.

## Part 1 — what the app has

The full inventory, with file names, is in `docs/runs/loot-1-progress.md` (Part 1). In short:

- **Items** are `rpg_items` rows. Every row is in the player's snapshot, so an unfound thing cannot be a row: the ledger
  had to be private.
- **The «gained» line** was text only (no item id, no picture) until this stage.
- **A foe's gear** was a word unless the DM gave `gear`. DUNGEON_1's level contents carry a foe's name, hp and AC, but no
  weapon.
- **Places:** a dungeon node has a role, a beat, doors with a DC and contents; a town place has a name, a line and a
  district.
- **DM secrets** reach the DM through the hidden layer (`dm_state`, `dm_secrets`).
- **Prices:** the records have none. Coins are records; prices come from the DM. The «50 gp» note in §F does not
  resolve (see «Needs the owner»).
- **XP:** the DM loop keeps no XP. Level is a number on the sheet that the DM raises; the older foundation loop's XP
  tracks are not read by `dm-loop-v1`. So «owed» reads an XP number when a sheet has one (2024 PHB thresholds);
  otherwise it steps once per level.

## What was built (new code under `src/lib/loot/`)

- `ledger.ts`: one record per campaign. For each thing: its slot, rarity (5e ladder or mundane), line, story fragments,
  where it lies, who holds it, `opens` (a sleeping power: a level or attunement), and the pace. Pure parse and count.
- `budget.ts`: the DMG 2024 «Magic Items Awarded by Level» table (levels 1–4: 6 common, 4 uncommon, 1 rare). It is
  scaled per level, at the pace (sparse ×0.5 · table ×1 · **generous ×1.5, the default**). **Owed** = the budget up to
  the party's progress (by XP within a level) − found.
- `slots.ts`: the slots by rule (foe's gear, hidden place, boss, quest reward, odd thing, trimmings, shop).
  `foe-gear.ts` gives a foe the weapon its stat block fights with.
- `seed.ts`, `seed-model.ts`, `seeding.ts`: one seeding call per level or settlement. It sees the party's and
  companions' sheets, the owed share, the ledger and the slots.
- `validate.ts`: checks budget and consistency, never taste.
  - A boss or hidden slot past the owed share gets a thing one step lower, or asleep (`opensAt`).
  - Refused: a duplicate; a weapon on a foe with no attack; a thing named by the player's own wish line; a «changing»
    thing that changes nothing.
  - Flagged: a party that is behind the table.
- `tool-schema.ts`, `tool.ts`: the DM's `loot` tool.
  - Actions: search (place, node or foe), take (it becomes an item via the `item` path), lore (the next fragment),
    claim (a companion), seed (one budgeted call on the spot), wake.
  - The gate: the server refuses a changing `item create` that is not from the ledger, or that is above the budget.
- `context-part.ts`: the DM's loot notes — what lies here, and HELD lines for things with story left.
- `told.ts`: the told guard (below). `gained.ts`: which item a «Gained» line names.

**Hooks** (the only lines outside `src/lib/loot/`):
- `dm-loop/tools.ts`: the tool list.
- `dm-loop/execute.ts`: dispatch and the gate.
- `dm-loop/context.ts`: the notes.
- `dm-loop/loop.ts` and `two-pass/runtime.ts`: save after commit, and the told guard.
- `server/gameplay-service.ts`:
  - reads and saves the ledger;
  - seeds a level when DUNGEON_1 lays its graph (`scheduleLevelSeeding`), and a settlement on TOWN_SEED_1's first entry
    (`scheduleSettlementSeeding`).
- `gameplay/server-contracts.ts`: the deps type.
- `play-surface/edge-cards.tsx` and `surface-cards.tsx`: the thumb on a «gained» line.

## Part 4 — the proof

### The mine's ledger (item 10: 3 seeding calls, $0.238, party level 3, pace generous, 0 refused)

| L | Slot | Thing | Rarity | What it changes | Where |
|---|---|---|---|---|---|
| 1 | hidden | Tobin's Luckstone | uncommon | Stone of Good Luck: +1 to ability checks and saves | the store (loose stone) |
| 1 | hidden | Maren's Oilskin | uncommon | Cloak of the Manta Ray: breathe underwater, swim 60 ft | the sump (behind the hatch) |
| 1 | boss | Undertow | rare | +2 longsword | the gallery |
| 1 | odd | Climber's Ruby | common | Ruby of the War Mage (another build) | the winze skeleton |
| 1 | trimmings | The Scavengers' Take (140 gp), Potion of Healing, Hempen Rope | — | — | the gallery |
| 1 | foe | Crossbow | — | — | on the crossbowman |
| 2 | boss | Lintelblade | uncommon, **asleep to level 5** | +1 longsword; at 5, 2d6 radiant once per rest | the stope |
| 2 | odd | Prospector's Firestick | common | Wand of Pyrotechnics (another build) | the ladder foot |
| 2 | foe | Swallowed Tally Token | — | a story | in the lurker |
| 2 | trimmings | Drowned Pockets (72 gp), Antitoxin | — | — | |
| 3 | boss | The Lintel-Ward | uncommon | shield, +1 AC more | the old workings |
| 3 | odd | Ring of the Asked Tongue | common | Comprehend Languages (another build) | the old workings |
| 3 | trimmings | The Gallery Offering (180 gp), Lamp Oil | — | — | |

Every thing has a line in things and three fragments (Undertow's first: «passes from chief to chief of the river gang,
and no chief has ever given it up living»). Each hidden and odd thing comes as a scene of three records.

**Budget check at level 3, generous:**

| Rarity | Owed | Seeded and found |
|---|---|---|
| common | 6.75 | 3 |
| uncommon | 4.5 | 4 |
| rare | 1.13 | 1 |

- Nothing above the tier.
- The rare share was spent on level 1, so level 2's boss thing came a step lower and asleep (2b i).
- Commons are 3.75 behind. The next place's seeding is told «behind the table».

### The walk's counts (item 10, scripted, $0)

| Room | Checks | Found | With a line | Changing (a number or an action) | Trimmings only |
|---|---|---|---|---|---|
| L1 store | none → failed → passed | 1 | 1 | 1 | |
| L1 crossbowman | none | 1 | 1 | 0 | yes |
| L1 gallery | none | 4 | 4 | 1 | |
| L1 winze | none | 1 | 1 | 1 | |
| L1 sump (hatch) | none → passed | 1 | 1 | 1 | |
| L2 foot | none | 2 | 2 | 1 | |
| L2 lurker | none | 1 | 1 | 0 | yes |
| L2 stope | none | 2 | 2 | 1 | |
| L3 old workings | none | 4 | 4 | 2 | |
| L1 adit, drift, first scavenger | none | 0 | | | |

**Did the player find it:** 17 seeded, 17 found.

| Slot | Seeded | Found |
|---|---|---|
| foe | 2 | 2 |
| hidden | 2 | 2 |
| boss | 3 | 3 |
| odd | 3 | 3 |
| trimmings | 7 | 7 |

- Not found because not searched: 0.
- Searched but not laid out (a fault): 0.

### The six live turns (item 11, Opus 5.5; `docs/runs/loot-1/live/run-1…4`)

The fixture: a fresh PGlite campaign (hero Rowan, level 3; companion Corwin, a ranger with a sheet). The walk between
asks is scripted at $0. Checks are answered with the Roll button's line on a forced d20.

| Ask | Runs (cost) | What the DM did |
|---|---|---|
| A failed search (store, d20 = 4) | 1 ($0.350) | **Good.** Asked Investigation. Showed the cue (a dragged keg where the loose stone is). On 4 the luckstone stayed hidden; no re-search. |
| A search (the camp) | 2 ($0.126), 3 ($0.390), 4 ($0.142) | **Laid out the ledger's things every time** (Undertow, the hoard, the potion, the rope; run 3 also searched the body). **Told none of them:** 25, 33 and 17 words, all written before the search call. Run 4 put the sword in a quest lead instead («The names on the black sword»). |
| The foe's body | 2 ($0.104) | Told «found here before» (the camp search had laid it out). Improvised trimmings: a second crossbow as a free item (the ledger's was laid out, not taken), bolts, a knife, a pipe, and 3 copper with the currency «мм». No ledger rule broken. |
| The hidden hatch | 2 ($0.087), 3 ($0.389) | Run 2 opened the crawl in the narration with no check and no `dungeon find`. Run 3 did it right: it asked Athletics, then Investigation for the spoil. My script answers one ask a turn, so the sump was not reached live. Run 3 had 5 refused `dungeon` calls on the crawl's map. |
| A companion's claim | 2, 3 ($0.072, $0.069); 4 ($0.091) | Runs 2–3: no oilskin in hand. **Nothing invented**; run 3 said so out of game. Run 4 (oilskin taken in a $0 scripted turn): **good.** Corwin declines in his own voice, from the thing's line and story (the knots on the hem, «she put it in a dry hatch for a reason»). |
| Arcana about the ring (d20 = 16) | 2 ($0.164), 3 ($0.110), 4 ($0.155) | Run 2: `item modify` without `loot lore`, and an invented story that contradicts the seeded scene → I added the HELD line. Runs 3–4: **`loot lore` called**, and the item got the second piece. Run 3's turn was cut by my script's spending line. Run 4 told 12 words: neither the roll's outcome nor the fragment. |

**The reading:**

- **Does the DM lay out the ledger's things and not invent coins-only?** Yes. Every search laid out the ledger's things;
  the only invented coins were 3 copper on a body.
- **Are the lines in things?** On the item, yes: the card shows the line and the fragments. In the story, **no**. In
  runs 3–4, no turn has a word written after a tool result (5 of 5 multi-request turns). The DM writes a short opening,
  calls `loot`, then the bookkeeping and `finish_turn`.
  - The told guard (`told.ts`) refuses that `finish_turn` once.
  - In run 4 a note («The player has not read what was laid out: … Narrate those things now…») went with the refusal,
    as a roll's untold outcome has.
  - Twice live (runs 3 and 4), the DM answered with a bare `finish_turn`.
- **Does the fragment come in one piece?** It reaches the item card whole, one piece at a time (lore adds the next).
  It was never told in the story: 0 of 14 live hand-overs (12 with a search, 2 by lore).

**Fixed from the live runs:**
- Naming: `narrationNamesThing`. «The Scavengers' Take» was lit as found by a passing word.
- The party's level: read from the sheet (`recordLevel`).
- A room search no longer lays out a foe's gear; it points to the body.
- The told guard and its note.
- The HELD line, which made the DM use `lore`.
- The request log.

### Pictures (item 12)

- Three fal pictures (`flux-2-pro`, $0.09), in `docs/runs/loot-1/pictures/`.
- Screens (`scripts/loot/loot-1-screens.mjs`, 6/6, $0) in `docs/runs/loot-1/screens/`:
  - `1-search-turn-1440.png`: run 4's search turn as told, with its changes card.
  - `2-gained-card.png`: three «Gained» lines, each with its own picture.
  - `3-sheet-thing-and-fragment-1440.png` and `3b-thing-card.png`: the ring in the bag, its card with its picture, its
    line and the two pieces it has told.
- The screens use VIEWS_1's synthetic Greywater records (Ardal for Rowan, the inn's painting behind). The three gains are
  put on one turn for the shot. A new preview route, `/preview/live2d/views-1/character`, sits behind
  `LIVE2D_ENGINE_PREVIEW=1`.

## The tool's words

- `loot`: 157 description words and 33 field words.
- The DM's toolset is now 21 tools: **+936 / +830 estimated tokens** (OpenAI 18,540 / Anthropic 17,006). The pinned
  ceilings in `tests/stage4-dossier.test.mjs` are 19,000 / 17,480.
- The loot notes in the prompt are 548–686 tokens a turn in the mine (19 live turns).

## The migration

`supabase/migrations/202612120101_loot_1_ledger.sql`, additive. It runs after play-4's
`202612110101_check_turn_1_ask.sql`.
- `rpg_private.loot_ledgers`: one row per campaign.
- `loot_ledger_versions`: append-only; a trigger refuses an update or delete.
- `loot_operations`: one save per operation.
- `public.rpg_loot(owner, campaign, action, payload)`: read and save, behind the owner check.

All DM-private: row-level security on, no grants to players.

## Needs the owner

1. **The DM doesn't tell what its tools laid out.** In runs 3–4, no turn has narration after a tool result. A refusal
   plus a note didn't change it (twice). Choose one:
   - (a) keep the told guard and note: one extra request (~$0.04) each time it fires;
   - (b) drop them;
   - (c) a later stage does for the search what CHECK_TURN_1 did for the roll: the server lays the search out before
     the DM writes, so the DM's first words can tell it.

   I recommend (c). Until then the thing still reaches the inventory, the card and its picture, with its line and
   fragment.
2. **Apply the migration** to your database (after a fresh dump), after play-4's twelve.
3. **Saves and timelines don't carry the ledger yet** (the dungeon state does). Loading a save leaves the ledger as it
   was. It needs a small additive migration like MERGE_ROUND_2's dungeon saves.
4. **The pace** (sparse / table / generous, default generous) lives in the ledger; no Settings control was built.
5. **XP:** the loop keeps none. «Owed» steps once per level until LEVELING_1 decides how levels come.
6. **The «50 gp» note in §F** is not in `PLAY_2_FIX_LIST.md` §F. Where is it? Meanwhile, prices are in the system's own
   gold.
7. **Small DM habits seen live:**
   - both `item modify` and `loot lore` on one learning (two «Changed» lines);
   - an improvised duplicate of a ledger thing on a body;
   - the currency «мм» in an English campaign;
   - a secret door opened in the narration without `find`.
8. **Eval runs and the 64k output cap:** each request reserves its worst case (~$1.8 at 64k). Run 4 asked with a 16k
   allowance in its own process (no request of runs 1–3 wrote more than ~4k). The app's 64k is your decision and is
   unchanged.
9. **Merge notes:** loot touches `loop.ts`, `execute.ts`, `tools.ts`, `context.ts`, `two-pass/runtime.ts`,
   `gameplay-service.ts`, `server-contracts.ts`, `contracts.ts` and the two card files. Pinned tests moved:
   - `stage4-dossier` (21 tools, the ceilings above);
   - `check-turn-1` (the tool names, the last migration);
   - `dm-arch-two-pass` (the writer's tools);
   - `integration-saves` (the ordered migrations);
   - `astra-first-startup-gate` (its stand-ins for the loot store).
