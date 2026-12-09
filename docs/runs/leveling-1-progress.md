# LEVELING_1 — progress

Branch `claude/leveling-1` from `origin/claude/play-4` at 1e0bb61c. Spec: `docs/stages/LEVELING_1.md` on `claude/handoff`.
Session model (`get_session`): configured `claude-opus-5-5`, last served `claude-opus-5-5` (Fable 5.2 not offered).

## Part 1 — what the app does today ($0)

**XP and levels in the records and on the sheet.**
- The level lives only on the sheet: `character_sheet.level` (`CharacterSheetV1` in `src/lib/adventures/bootstrap-contracts.ts`,
  `CharacterSheetV2` in `src/lib/inventory/sheet.ts`, 0–30). Nothing stores XP in the DM loop's records.
- The DM changes the hero's level only by `upsert_character ref=<hero> sheet:{level} reason` (`upsertCharacter` in
  `src/lib/gameplay/dm-loop/execute.ts`); the owner by «Изменить лист» (`SheetForm` in
  `src/components/registry/character-screen.tsx` → `planSheet` in `src/lib/inventory/owner-moves.ts`, an owner correction).
  Hit points at a level-up are whatever the DM writes through `resource`; nothing rolls them.
- The 5e rules module reads the level for the proficiency bonus only (`proficiencyOf` in `src/lib/live2d/battle/rules-5e.ts`).
- «XP» on screen exists only in two old mock components: `src/components/character.tsx` («Experience 1,250 / 2,000») and
  `src/components/game.tsx`. The DM's rules forbid the letters XP in player text (`roles.ts`: «не XP, а опыт»).
- The codex-era progression module (`src/lib/progression/`: owner-defined `classic_xp` / `milestone` tracks, rewards,
  advancement choices) belongs to the Astra / foundation-loop path; the DM loop (`dm-loop-v1`) never calls it.

**What the rules module knows of CR and monster stats.** Nothing. `src/lib/live2d/battle/rules.ts` (advantage, cover,
crits, resistances) and `rules-5e.ts` (AC, saves, attack, proficiency of the party) have no CR, no stat-block XP, no
«monster stats by CR» table. A foe's numbers exist only as the DM gives them at `combat start`: `hp` rows with `current`,
`max`, `ac`, resist / immune / vulnerable, `moveMaxFeet`, `kind` (`src/lib/gameplay/dm-loop/tools.ts`, combatant in
`src/lib/live2d/battle/contracts.ts`); an attack's bonus and damage come per `combat attack` call. An NPC's stat block is
private free text (`upsert_character statblock` → private fact `statblock_<id>`).

**How `combat start` takes a fight's difficulty.** It does not. `combatTool` → `action === "start"`
(`execute.ts`) places, orders by initiative, mirrors the foes' HP and AC — no CR, no XP total, no budget, no check
against the party. DUNGEON_1's hook gives the fight the dungeon level's grid (`dungeonFight`).

**Whether the DM is told the party's level.** Only indirectly: the current state lists the hero and the controlled
companions with their sheets (`currentState` in `src/lib/gameplay/dm-loop/context.ts` → `dmSheetView`), so `sheet.level`
is there; there is no party-level line, no XP, no pace and no place difficulty in the prompt.

**What LOOT_1 reads as «owed by XP».** Nothing yet: LOOT_1 is not merged (no `claude/loot-1` on the remote at the
start). Its spec (2b ii) wants the owed things to accrue by XP — «at 10.5 half of the eleventh level's things are owed» —
so it needs a fractional party level. That reader is defined here (`src/lib/leveling/progress.ts`, see Part 2).

**Places and depth that bands can build on.** DUNGEON_1: every dungeon level is a location of its own with `depth`, and
its graph's nodes carry a `beat` (`climax` among them) — `src/lib/live2d/dungeon/level.ts`. WORLD_1: realms carry a
`peril` (`calm` / `uneasy` / `dangerous`) and the map has a danger lens — `src/lib/world/sheet.ts`. The DM-only plan's
act plan (`act_plan`, `src/lib/gameplay/dm-loop/clock.ts`) counts DM turns per act.

**Where things can be stored without new machinery.** DM-private facts (`shadow.setPrivate("fact", …)`) commit
atomically with the turn and are replay-safe; server-kept keys are filtered out of the DM's notes in
`context.ts` (`serverKept`). The public turn carries what the server projects from `dmLoop.meta` (CHECK_TURN_1's
`askedCheck`, migration `202612110101_check_turn_1_ask.sql`). The Roll card's answer turn (`check-turn.ts`) runs a
server-made tool call as the turn's first receipt before the DM speaks.
