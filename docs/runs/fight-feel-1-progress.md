# FIGHT_FEEL_1 — progress

Branch `claude/fight-feel-1` from `origin/claude/play-4` at 1e0bb61c. Spec: `docs/stages/FIGHT_FEEL_1.md` on `claude/handoff`.

## Session start
- Node v24.22.3 (`/opt/node24`), pnpm install (keys removed from the process).
- Environment variables present by name: `APP_ANTHROPIC_API_KEY`, `APP_ANTHROPIC_PROVIDER`, `APP_OPENROUTER_API_KEY`,
  `APP_BEDROCK_API_KEY`, `APP_AWS_REGION`, `APP_OPENAI_API_KEY`, `APP_FAL_KEY` (values never read outside the one
  calling process, never printed). `.env.local` is not written.
- Every process but the paid one runs through a wrapper that removes `APP_*`, `*_KEY`, `*SECRET*`, `*TOKEN*`.

## Part 1 — what the app does today (play-4 at 1e0bb61c)

1. **A stat block** has no single home.
   - The record (`entities`): `hp`, `max_hp`, `stats` (numbers under names the DM picks), `character_sheet` (schema 2:
     role, level, armorClass, speed, skills, saves, attacks, abilities = traits as lines, spells). The six ability
     scores (`character_sheet.attributes`) exist only for the hero and companions made by the wizard;
     `upsert_character`'s sheet has no field for them (`src/lib/gameplay/dm-loop/tools.ts` 94–140).
   - The DM's free text: `upsert_character.statblock` → the private note `npc.statblock_<id>`
     (`execute.ts` 999, 1045), shown back to the DM as «Stat blocks (private)» (`context.ts` 336–340).
   - At `combat start` the hp rows carry current/max HP, AC, resist/immune/vulnerable, speed and the public `kind`
     (`execute.ts` combatTool, start). **No XP, no CR, no scores, no traits reach the fight.**
2. **`combat start`** (`execute.ts` `combatTool`, `tools.ts` `combat`): the party joins by itself; placements with each
   one's rolled initiative total (from the DM), grid (or the dungeon level's grid, DUNGEON_1 `dungeonFight`),
   ambient light, surprised refs, the planned opening (the owner's house rule: the party's declared opening before
   initiative), the rules module on/off. State lives in the encounter rows: `public_field` (grid, features, light,
   active fighter, pending reaction, log) and per participant `public_resources` / `public_position`
   (`src/lib/live2d/battle/contracts.ts`). All of it is public (the play projection carries it to the client).
3. **What the DM is told each round:** the battlefield block in the context tail
   (`dm-loop/battlefield.ts` → `live2d/battle/battlefield.ts` `battlefieldText`): the round and who acts; for each
   party member every foe's distance, zone, sight/cover, height; each foe's light, fire, conditions, HP; the
   features; the party's spent action/bonus/reaction and death saves; a pending reaction; the ambush line. And the
   `next_turn` receipt («Round 2: X acts»). **Nothing about how a foe fights, whom it wants, or when it breaks.**
4. **NPC wants** live in the private Character Model (`note_character` identity.wants, current.goal;
   `src/lib/gameplay/character-model.ts`, shown by `context.ts` `peopleModels`). **The fight never reads them**:
   no foe in the battlefield block carries a want.
5. **The reaction pause:** `combat reaction` (trigger, options) sets `field.pendingReaction` for a party member with
   a reaction left; the DM ends its turn; the player chooses; `reaction resolved: true` clears it
   (`execute.ts` combatTool). CHECK_TURN_1: under interactive dice the same die card draws the attack's d20.
6. **How a fight ends:** `combat end` with an outcome from `ENCOUNTER_OUTCOMES` = victory, escape, surrender,
   negotiation, objective-completion (no «defeat»), and a summary; the server adds the fight's card
   (`battlefield.ts` `fightCard`: rounds, damage dealt/taken, hits, misses, crits, close calls, the fallen foes).
   **Nothing says whether an objective was met or why the fight ended.**
7. **Death saves and the reroll:** `combat condition` with `deathSave: success|fail|reset` keeps the pips and adds
   «dying» (`execute.ts`); a foe at 0 HP gets «unconscious» (a coup de grâce on the helpless kills, Fix S3).
   The reroll: `src/lib/gameplay/reroll-allowance.ts` — the campaign's `difficulty.rerolls` (unlimited / limited N
   per session / off) and the hero's Heroic Inspiration; the «Дальше» pause waits on the hero's shown roll only
   while one is left. **No party wipe is detected, and nothing offers a save after one.**
8. **Rests:** `rest` (`execute.ts` `restTool`): the DM's `safe` decides recovery; no server roll interrupts a rest.
   Potions are counted items; slots are counters (honest already).
9. **Morale, contour, target choice, telegraph, objective, clocks, reinforcements, villain actions:** none exist.
   A foe that leaves the grid is «fled» (`combat move` past the edge).

## The reading, re-read before Part 2 (12-09)
Primary pages opened in this session (quotes checked against the page unless marked «via summary»):
- Ammann, *goblin tactics* (themonstersknow.com/goblin-tactics/): «attack from hiding as much as possible»; «Attack
  (action), move, Hide (bonus action)»; «a goblin reduced to just 1 or 2 hp will flee the scene»; «a captured goblin
  will always surrender immediately and grovel»; «the greedy goblin will first rifle the body of its victim».
- Ammann, *why these tactics* (themonstersknow.com/why-these-tactics/): «High-Strength, high-Constitution,
  low-Dexterity creatures are brutes»; «high-Dexterity, high-Constitution creatures are scrappy» (skirmishers, in his
  comments); «high-Dexterity, low-Constitution creatures will snipe at range»; «Intelligence of 7 or less operates
  purely from instinct»; «Wisdom of 12 or higher will choose targets carefully»; seriously wounded = 40 % of max HP.
  Fights: «three rounds, with two to five being typical» (duergar tactics). No primary line on scripting 3–5 moves
  ahead was found; the stage's «3–5 moves» stays the planner's reading.
- Sly Flourish, *action-oriented monsters* (slyflourish.com/action_oriented_monsters.html): «First round, move into an
  effective position. Second round, get out of a bad position… Third round… Explode.»; «Double or triple the hit points».
- The Angry GM, *The Flesh Golem is Willing, But the Spirit Failed its Morale Saving Throw*: «Morale: Wisdom save DC 17
  or Panic»; the keywords «Panic, Rout, Retreat, Surrender, Rage, or Betray»; «narrating a morale check. And
  telegraphing the monster's next intentions».
- Colville, «Why Are We Fighting?» — the video was not reachable; an EN World write-up of it: «simply wiping out all
  the enemies on the map is an inherently boring goal» (second-hand).
- Mercer: TheGamer on «How do you want to do this?» (via summary): the player describes the final blow on a monster;
  used for significant foes. The origin was not verified.
- Nerdist, dynamic encounters (via summary): «it sets a timer on the fight»; «try bringing the building down».
- GitP's contour thread: Cloudflare refused it (403); not read.

What changes in the design from the re-read: the contours take Ammann's exact pattern (brute = STR + CON, skirmisher =
DEX + CON, sniper = DEX with low CON; INT ≤ 7 instinct); morale stays by event as the stage says (Ammann's 40 % is
used only for *how* a broken foe goes, not *whether*); the morale result takes the Angry GM's keywords (flee, withdraw,
surrender, call for help, hide); the boss's villain actions keep Sly Flourish's round-1/2/3 shape; the killing-blow
ask is for a significant foe (the boss, a person with a Character Model, the last foe standing).

## Parts 2–3 (12-09)
- Built under `src/lib/fight/` with named hooks into the loop (`execute.ts`, `tools.ts`, `context.ts`,
  `lean-layer.ts`, `options.ts`, the settings screen). Committed in de34a001 and 5282f182.
- The party's level band is one function, `fightBand` in `src/lib/fight/band.ts`: the seam LEVELING_1 fills.
- No migration: the two settings (fight mode, killing blow) live in the DM options row (migration 73).
- Fixes found by the scripted fights: the unknown sniper's range line; the killing-blow line in the fight block;
  a third failed death save now writes «dead» to the public record.

## Part 4 (12-09)
- Item 17: eight scripted fights on PGlite with a scripted DM; counts in `docs/runs/fight-feel-1/scripted.{json,md}`.
- Item 18: the three live fights were **not played**. The session's safety check refused the paid start; it was not
  retried. The harness (`scripts/fight/fight-feel-1-live.mjs` with the pinned door `fight-feel-1-door.mjs`) is ready.
  Two free OpenRouter reads: key limit none, credit $20.06 left.
- Item 19: six screenshots from the battle preview (`/preview/live2d/battle?fight=ff1-…`), checks in
  `docs/runs/fight-feel-1/screens/checks.json`, all pass.
- Part 3 item 16 (the four language turns) was not measured, for the same reason. The layer's mass is counted offline.
- Spent: **$0.00** of the $5 ceiling.

## Part 5 (12-09)
- Report: `docs/runs/fight-feel-1-report.md`. DEV_STATUS.md top section updated.
- The first full suite: 3,633 tests, 3,601 passed, 4 failed, 28 skipped. The four were this stage's: the rest's danger
  roll on every road (now a dungeon level only), the wipe's refusal (removed: a death still ends the turn), and two
  older tests whose heavy blows now roll morale (their dice pinned). Also the hp row's field order in `tools.ts`.
  Fixed in 925a34c7.
- Gates on 925a34c7: typecheck 0 errors; lint 0 problems; build OK; full suite 3,633 tests, 3,605 passed, 0 failed,
  28 skipped. Stopped there.
