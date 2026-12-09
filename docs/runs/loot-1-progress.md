# LOOT_1 — progress

Branch `claude/loot-1` from `origin/claude/play-4` at 0de15822. Spec: `docs/stages/LOOT_1.md` on `claude/handoff`
(f278d187; 179982f7: Fallout's arranged scene, the two failure modes, level-gated things; 75135a78: the budget per
character level with «owed», generous by default, builds and merchants, «did the player find it»; 4cf7192c: the budget a
floor and a rate, owed by XP, a trimming defined, Part 1 writes down XP).

## Part 1 — what the app has ($0) — done

**Items in the records.**
- `public.rpg_items` (migration `202609170001_phase1_persistence.sql`): name, category, quantity, description,
  mechanics, owner / storage / equipped; `rarity` (common · relic · magic · story) from `202610160055_stage4_dossier.sql`;
  `detail` jsonb from `202610170057_polish_records.sql`. Type `Item` in `src/lib/persistence/contracts.ts`.
- No picture field on an item. **Every item row is in the player's snapshot** (and the picture autopilot's), so an unfound
  thing cannot be an item row: the ledger must be private.
- The DM's `item` tool (`dm-loop/tools.ts`, `itemTool` in `execute.ts`): create · transfer · consume · equip · lose ·
  modify · pledge · lend · split; `bonuses` (to, value), `rule` (bonus, damage, damageType, property), `attunement`,
  `charges`. Mechanics model: `src/lib/inventory/model.ts` (`ITEM_KINDS`, `ItemRule`, `ATTUNEMENT_LIMIT`, `coins5e`).
- **The «gained» card line:** the receipt's `player` chip (`receipt-text.ts`, `chip.itemGained` «Gained:» / «Получено:»,
  «X now has:»; `itemGiven` for a hand-over) → the public turn's `changes` (SQL `polish_records`) → `turn-cards.ts`
  (`ChangeCardData`, tone by the GAINED regex) → `ChangeCard` in `surface-cards.tsx`. Text only: no item id, no thumb.
- **The items autopilot:** `visual-autopilot.tsx` → `pictures.autopilot` → `pictures-service.ts` (`queueAnchor`, item
  branch) → one picture per item type in the snapshot (`anchorSet`, `itemTypeKey`), at most 2 a turn, 60 a day; off by
  default; ~$0.04 a picture on the default model.
- **The item's own line:** `inventory-grid.tsx` (`ItemCell` with the picture, `ItemCard`: description, mechanics in
  italics, facts); `hero-sheet.tsx` (`firstLine`).

**A foe's gear.** `Combatant` (`live2d/battle/contracts.ts`): `known` (what the hero has learned), `attacks?` (the
fight's attack memory). The weapon an attack names is resolved by `namedAttack` (execute.ts: sheet attacks → a carried
item's mechanics → fight memory). `upsert_character.statblock` is private text; `gear` (via `giveGear`) is the only
way a foe's weapon becomes a record. Otherwise the weapon is a word. DUNGEON_1's level `contents` carry a foe's name,
hp, ac and a DM note — no attack, no gear.

**What a place can carry.** DUNGEON_1 (`src/lib/live2d/dungeon/level.ts`): nodes (role, beat: entrance · guardian ·
puzzle · setback · climax · reward, DM note), links (passage · door · secret · …, door state open · closed · locked ·
secret), doors with a DC, contents (foe · thing · hazard · puzzle · person). TOWN_SEED_1 (`town-seed.ts`,
`town-detail.ts`): a settlement's theme, districts and 6–10 places (name, line, district, kind, basis landmark · story,
«heard of» → «named» → visited); `narrationNamesPlace` / `lightNamedPlaces` light a place the narration names.

**The hidden layer.** `rpg_private.dm_state` (fact · clock · npc · consequence) and `rpg_private.dm_secrets`
(`server/dm-secrets.ts`); built by `hidden-layer.ts` / `server/hidden-layer-prep.ts`; read into the DM's context by
`context.ts` (`privateSecrets`, `tailParts`) only outside the feedback, ooc and companion modes; the seed table in
`seeds.ts`. The council (companion mode) has no private state and no `item` / `money` tool.

**The economy.** Coins are records (`money` tool; wallets as `currency_*` resources or a storage's wallet; `coins5e`
pp 1000 · gp 100 · ep 50 · sp 10 · cp 1). **There is no price table in the records**: prices come from the DM's own
knowledge and the canon files; the older `src/lib/commerce/trade.ts` is not wired into the DM loop. The «50 gp» note in
§F does not resolve: `PLAY_2_FIX_LIST.md` §F (the DM layer) has no price text; «50 gp» appears only as REPLICATE_1's
measure of real money spent (C-deepseek-2's 50 gp horse, `FACTS_TABLE.md`). The ledger therefore prices things in the
system's own coin (5e gp) as the seeding call states them.

**XP today (4cf7192c's Part 1 item).** The DM loop (`dm-loop-v1`) keeps **no XP at all**: no tool writes it, no context
line reads it. The hero's level is a number on the sheet (`stats.level`, `character_sheet.level`) that the DM raises
through `upsert_character sheet` with a reason («level up»; `tools.ts` line 96) — milestone in practice, at the DM's
judgement, unannounced. The older foundation loop has progression tracks (`src/lib/foundation-loop/contracts.ts`:
`classic_xp` · `milestone` · `generic` with thresholds; `src/lib/progression/*`: rewards by quest, thread or event,
«milestones count approved achievements, without inventing an XP table»; on or off per campaign), but dm-loop-v1 never
reads or writes them. The «1,250 / 2,000 XP» meters in `src/components/character.tsx` and `src/components/game.tsx` are
mock screens. So LOOT_1's «owed by XP» reads an XP number when a sheet carries one (`stats.xp`, against the 2024 PHB
thresholds) and otherwise accrues from the level's start: owed steps once per level until LEVELING_1 decides.

**The tool list:** 20 tools (`tools.ts`), dispatch in `executeDmLoopTool`; pinned by `tests/stage4-dossier.test.mjs`
(count, token ceilings 18,100 / 16,680), `tests/check-turn-1.test.mjs` (20 names, the last migration),
`tests/integration-saves.test.mjs` (the ordered migrations).

## The reading, re-read before Part 2

- DMG 2024 «Magic Items Awarded by Level» (p. 218), per party, per tier, consumables included — as Roll20's compendium
  reproduces it; the EN World thread's quoted endpoints agree (by level 10: 1 very rare, 7 rare, 30+ common and
  uncommon; at 20: 11 legendary, 19 very rare, 23 rare):

  | Levels | Common | Uncommon | Rare | Very rare | Legendary | All |
  |---|---|---|---|---|---|---|
  | 1–4 | 6 | 4 | 1 | 0 | 0 | 11 |
  | 5–10 | 10 | 17 | 6 | 1 | 0 | 34 |
  | 11–16 | 3 | 7 | 11 | 7 | 2 | 30 |
  | 17–20 | 0 | 0 | 5 | 11 | 9 | 25 |

  An adventure may stock 25 % more than the table (round up): levels 1–4, fourteen rather than eleven.
- Blog of Holding (Xanathar's, re-derived): by level 4 about 11 minor and 3 major; by 10, 31.4 and 14.1; ~102 over 20.
- Game Developer (Walgrave): «We don't do math. We go for 50 [percent] or 100 [percent]»; act-one items pair with
  act-three abilities; a spell on an item forces a trade-off. GamesRadar / PC Gamer (Pechenin's AMA): random loot «is
  frequently confusing and didn't save us much time» (headline read; PC Gamer's body did not load).
- Sly Flourish, «The Stories of Magic Items»: one fragment of the history at a time, picked when the loot is given;
  «Magic items act like any other NPC».
- Wargamer, «make loot matter»: pool the bandits' wealth into one hoard; the captain's +1 sword named and given a
  history, passed from chief to chief.
- Game Developer, «Psychology and Destiny's loot system», citing Kurtz, Wilson & Gilbert (2007): the unknown prize
  makes people happier for longer — the cue before the reveal.
- Fallout 4's arranged scene and the two failure modes: from the stage text (179982f7); not fetched separately.

## Parts 2–5 — done

- Parts 2–3: the ledger, the budget, the slots, the seeding call, the validator, the `loot` tool (commits 14c6acbf,
  fc14ff30, 266c13fa).
- Part 4:
  - item 10: the mine was seeded in 3 calls ($0.238), and the scripted walk found 17 of 17.
  - item 11: live runs 1–4 ($2.247); what they showed was fixed, apart from the untold finds.
  - item 12: three fal pictures ($0.09) and the screens.
- Part 5: `docs/runs/loot-1-report.md`. Every paid call is in `docs/runs/loot-1/ledger.jsonl` ($2.574764).
