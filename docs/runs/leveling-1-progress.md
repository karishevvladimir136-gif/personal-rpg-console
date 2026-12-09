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

## The reading, re-read (before Part 2)

The numbers in `src/lib/leveling/tables.ts`, each checked against a published source on 2026-12-09:
- **XP budget per character (2024), Low / Moderate / High, levels 1–20** — SRD 5.2 (CC, Wizards) p. 202, «Combat Encounters»
  (media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.pdf); the same table on Roll20's 2024 DMG «Plan Encounters»
  and in the EN World thread «New DMG encounter building math vs 2014». D&D Beyond's «Creating combat encounters…» post:
  750 XP per level-5 character at Moderate; a Skeleton 50 XP, a Wraith 1,800. Spend: multiply by the characters,
  subtract each stat block's XP, as close as possible without going over; **no multiplier for the number of monsters**
  (EN World, «D&D has done away with the adventuring day», 2024-10-16: the 2014 adventuring day is gone).
- **XP by CR, 0–30** — SRD 5.2 p. 253 (and the 2014 Basic Rules). CR 0 is 0 or 10 (the stat block says; the default here is 10).
- **XP to reach each level, proficiency by level** — SRD 5.2 p. 23.
- **«Monster statistics by CR»** — the 2024 DMG prints no such table (Alphastream, 2025-03-26; the SRD 5.2 has none);
  the 2014 DMG pp. 274–275 table as reproduced in the published discussion (Loreify's CR calculator; spot-checked
  against others) is used. Sly Flourish's Lazy GM table (CC BY 4.0) was read as the alternative and not used.
- **The pace** — D&D Beyond forum «How many sessions to UP one level?» (2022): the most common answer 3 sessions a level,
  then 4; the 2014 DMG quoted there: level 2 after the first session, 3 after another, 4 after two more, then two or three
  sessions a level. «Level Up Frequency» (2022): fast to 3, then every 2–4 sessions.
- **The player's moment** — PC Gamer's headline on Critical Role campaign 4 (the body did not load); Nerdist
  (2025-12-16): players pre-roll hit points, pick their options, and choose when in the narrative to take the level.
- **Scaling was a mistake** — GamesRadar's and VideoGamer's pieces on Bruce Nesmith (2025): «the world levelling with you
  was a mistake», Skyrim's way «much, much better». The lock on first visit is Skyrim's encounter zones (UESP: a zone's
  level is set at the first visit within its min/max and then stays) — not in the interview itself.
- **BG3's acts as bands** — no official Larian table; the guides: cap 12, Act 1 about levels 1–5, Act 2 5–9, Act 3 8–12.

## Parts 2–5 — log

- **Parts 2–3** (1abceb11): `src/lib/leveling/` — the tables, the record `lv_state`, the pace, the progress reader and
  the LOOT_1 seam (`lootOwedLevel`), the budget check, the bands, the `level` tool, the card's server step, the bar and
  the card. Hooks named in the report. The 20-tool cap: the compiler now counts strict tools (the plan's words);
  `level` is strict on neither provider — the owner decides (report, «Needs the owner» 4).
- **Part 4** (256fc20a): the proof (26 scripted turns on the port and the mine) found one bug, fixed: a beat reached
  through its closed quest now lifts the stored XP. Live: two runs, 8 turns, 17 requests, $1.42 at list. Run 1's
  fight turn became a stealth check and its level-up turn was stopped by the guard's worst case at the 64 000-token
  ceiling; run 2 put the level-up first and capped `max_tokens` at 12 000 in the harness.
- **Part 5**: `docs/runs/leveling-1-report.md`; gates in the report; `DEV_STATUS.md` top section.
