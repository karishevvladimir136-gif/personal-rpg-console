# LEVELING_1 — the level that is honest: milestones shown as a bar, bands instead of scaling, fights built on a budget

The owner, 12-08 23:14: «у всех AI RPG полная жопа с экспой и левелингом… если лут привязан к уровню, можно быстро
добежать до 20 и пизда — но тогда и энкаунтеры должны левелиться; как в Skyrim автолевелинг? но крысы в обсидиановой
броне выглядят странненько… оно всё сразу: дизайн персонажей, HP противников, урон… у Мерсера кампания 200 часов —
и нормально; изучи, как народ решает». LOOT_1 ties loot to the level (owed by XP), so the level has to be foreseeable
and the world has to stay honest when the party grows.

## What the reading says (the planner, 12-08 23:2x; the session re-reads before Part 2)
- **The table's pace**: DMs report a level every **2–4 sessions** after the first two levels, which come in one or
  two sessions each (D&D Beyond forum); Colville and others argue adventures should be short enough that a level
  lands inside them. Critical Role runs on milestones (levels at the story's beats, not by counting), and on
  campaign 4 Mulligan lets **each player choose the moment** the level-up happens in play — the hit points rolled
  ahead, the moment theirs (PC Gamer).
- **Fights are built on an XP budget, not on the party's level alone**: the 2024 DMG gives a budget *per character*
  by level for Low / Moderate / High difficulty (750 XP a character at level 5, Moderate — D&D Beyond's example;
  multiply by the party), spent on monsters by their stat block's XP (a skeleton 50 XP, a wraith 1,800), as close to
  the budget as it goes without going over; the 2014 «adventuring day» is gone (EN World). The planner did not
  verify the whole table; the session takes it from the published discussion.
- **Scaling the world to the player was a mistake** — Bruce Nesmith, who designed it for Oblivion, says so plainly;
  Skyrim stopped the dungeon levelling with the player and gave places their own challenge, so a level-up means
  something (GamesRadar). BG3 does the same with acts: each act is a level band and the fights in it are placed by
  hand. The rats stay rats.
- So: **the level is earned at beats and shown as a bar; places have bands; fights are built on the budget of the
  band; the party can outgrow a place or walk into one too deep, and the fiction says so.**

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, Fable 5.2 if offered — else Opus 5.5, and the report says
which; ultracode off; autocompact threshold to the maximum before the first message), branch **`claude/leveling-1`
from `origin/claude/play-4` at 1e0bb61c** (launched 12-08 23:5x beside LOOT_1, FIGHT_FEEL_1 and PLAY_4_FIXES_2: LOOT_1's
«owed by XP» is not merged yet — define the XP progress reader in `src/lib/leveling/` and name the seam LOOT_1 will
read; the merge after joins them). Report
`docs/runs/leveling-1-report.md`; progress `-progress.md`. English, briefly. Nothing to `main`; no force-push.
**Ceiling $3** (Part 4's live turns through OpenRouter pinned, `allow_fallbacks: false`); keys by name, never printed;
every process with `APP_*` and `*_KEY` removed except the one that calls; synthetic fixtures only; migrations
additive only; new code in new files under `src/lib/leveling/`, hooks named.

## Part 1 — what the app does today ($0)
1. Write down with file names: how XP and levels live in the records and on the sheet; what the rules module knows of
   CR, a monster's XP and the «monster stats by CR» numbers (HP, AC, attack, damage by CR); how `combat start` takes
   a fight's difficulty today; whether the DM is told the party's level; what LOOT_1 reads as «owed by XP».

## Part 2 — the level ($0)
2. **Milestones decide; XP shows.** The DM-only plan marks the beats (a level's climax, a closed quest, a realm's
   turn — DUNGEON_1's graph already names the climax; WORLD_1's sheet names what the party came for); a beat reached
   grants the level. Between beats the bar fills by XP from fights (the stat blocks' XP, by the rules module) and
   small awards the DM may give by tool (a puzzle, a talk that mattered — capped per turn), so LOOT_1's «owed»
   accrues smoothly and the player sees progress. The bar's rate is set so that the beats land at the table's pace:
   a level every 60–100 DM turns at the first tier (≈ 2–4 sessions of the owner's play), longer later; the campaign
   may be capped (the owner's choice: a campaign to level 12, as BG3 is) — the plan spreads the beats to the cap.
3. **The player chooses the moment** (Mulligan): a «Level up» card appears when the level is earned and waits like
   the Roll button — on a rest, at a dramatic beat, when the player wants it; the hit points roll on the card; the
   sheet's new features are picked there. Not in the middle of a DM turn.

## Part 3 — bands and budgets ($0)
4. **Places have bands, the world does not scale.** A region, a settlement, a dungeon level gets a band when it is
   planned — WORLD_1's realm peril and the danger lens, the DM-only plan's distances («harder farther»), the
   dungeon's depth (level 3 of the mine deeper than level 1). **The band is the place's own, never the party's level
   at the visit** (the owner, 23:53: «если он пришёл к замку злодея на третьем уровне — замок не должен стать замком
   третьего уровня»): the villain's keep is a level-10 place whoever knocks, and a level-3 party that walks in is
   beaten and comes back at 10 — «ладно, прокачаюсь, вернусь, дам пизды» — which is the point. Skyrim's lock on first
   visit applies only where the plan gave a *range* (a nameless cave 2–5): the first visit picks the number inside
   it and it stays. The rats stay rats; a level-2 place at level 8 is easy, and that is the reward too.
5. **Fights are built on the band's budget.** `combat start` is checked against the 2024 DMG budget: the band's
   level × the party's size for Low / Moderate / High; the fight's XP total (the stat blocks) is **reported** to the
   DM as low / moderate / high / deadly and **refused only when deadly beyond the band's High by more than a factor
   the owner sets** (default ×1.5) — the DM may still run a deadly fight by saying so (`deliberate: true`, the story
   wants it: the dragon the rumours warned of). A homebrew foe's HP, AC, attack and damage are checked against the
   «monster stats by CR» band for its CR and the DM is told where it strays (never refused: a glass cannon is a
   design).
6. **The fiction says the band**: a place above the party's level is foreshadowed — rumours, the danger lens, a
   companion's line («that's a mine for a bigger crew»), bodies at the door; a place below it is said to be easy.
   One line in the DM's layer; the plan carries the band's word.

## Part 4 — the proof (≤ $3)
7. The synthetic mine and port: the beats marked, the bands set (the port 1–3, the mine's levels 2 / 3 / 5), the
   budget check on DUNGEON_1's scripted fights (reported low/moderate/high), one fight laid above the band's High
   (refused with the reason; then `deliberate: true` passes), one homebrew foe strayed from its CR (reported);
   XP accrual over DUNGEON_1's twenty-turn walk and LOOT_1's owed moving with it; the beat reached → the «Level up»
   card → the player's click → the sheet; the band locked on first visit, the same place at a higher level easy.
8. Four live DM turns (≈ $1.5): the foreshadowing line before a deep level; a fight the DM builds within budget;
   a small XP award by tool; the level-up moment narrated after the click.

## Part 5 — the report
9. The five lines; Part 1's inventory; the pace numbers chosen and why; Part 4's counts; the mass of the new tool
   words; «Needs the owner» (the cap, the pace, the deadly factor) — then stop.

## Launch prompt
Read `docs/stages/LEVELING_1.md` and `docs/CLOUD.md` on `origin/claude/handoff`; `docs/runs/loot-1-report.md`,
`docs/runs/dungeon-1-report.md` and `docs/runs/world-1-report.md` on their branches; the rules module, the combat
tool and the sheet on `origin/claude/play-4` for what exists. Branch `claude/leveling-1` from `origin/claude/play-4`
at 1e0bb61c; new code in new files under `src/lib/leveling/`, hooks named. Re-read the pages named in the reading
and take the 2024 DMG XP budget and «monster stats by CR» numbers from the published discussion. Parts 1–5 in order;
ceiling $3; keys by name, never printed; every other process with `APP_*` and `*_KEY` removed; synthetic fixtures
only; the budget check reports and refuses only the deadly-beyond-factor case; nothing to main, no force-push. Write
`docs/runs/leveling-1-report.md`; «Needs the owner» at the end — then stop.
