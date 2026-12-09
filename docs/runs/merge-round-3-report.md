# MERGE_ROUND_3 — report

1. **Branch** `claude/play-5` from `origin/claude/play-4` (b4e47a66); final commit: the branch head (this report's own commit). The app code is final at **7cb0356d**; **7584f0ab** fixed one script.
2. **Parts:**
   - Part 1 (the merge): **pass**.
   - Part 2 (six seams, five decisions): **pass**.
   - Part 3 (live fights and language): **partial**. The scavenger and boss fights and the four language turns ran.
     The loss fight ran twice, and both times the fight ledger's $4 ceiling stopped it before the party fell.
   - Part 4 (the card): **pass**.
   - Part 5 (scripted and live proof): **pass**.
   - Part 6 (play prompt, upgrade path, DEV_STATUS): **pass**.
3. **Cost:** **$5.419424 billed** of the $12 ceiling (OpenRouter's credit read: $218.394072 remaining before the first paid
   call at 20:46 UTC, read free; $212.974648 after the last). Part 3: $4.37 in the ledgers (cap $5). Part 5: $0.89 (cap
   $4). Parts 1, 2, 4 and 6: $0. Another $0.17 was billed that no ledger row names (below).
4. **Suite:** 3,721 tests on 7cb0356d: 3,692 pass, **1 fail**, 28 skipped. The failure was mine: the providers guard
   caught the credit reader (`scripts/merge-round-3/credit.mjs`) naming OpenRouter's host and reading its key directly.
   Fixed in 7584f0ab (it now goes through the door); the guard's file then passed 11/11.
5. **Model:** Claude Opus 5.5 wrote this stage. The session showed `claude-opus-5-5` as both the configured and the
   served model; Fable 5.2 was not offered.

Every app, build, test and browser process ran with `APP_*` and `*_KEY` removed. The paid processes got only the
OpenRouter key, through the doors, pinned to Anthropic (`allow_fallbacks: false`). No `.env.local` was written. The
fixtures are synthetic. Nothing went to `main`, and nothing was force-pushed.

## Part 1 — the merge

| Step | Commit | Conflicts and how they were resolved | Check |
|---|---|---|---|
| 1.1 rename | e410c034 | LOOT_1's `202612120101_loot_1_ledger.sql` → `…0102…` (`git mv`, before the merge). The rewind keeps 101. | — |
| 1.1 merge `loot-1` (b2d5b940) | a6edb3cd | `DEV_STATUS.md`: both sections. The pinned migration lists: rewind 101, then the ledger 102. The projection test keeps play-4's «in the list» form. | typecheck 0; LOOT_1's walk 17 seeded / 17 found; focused 85/85 |
| 1.2 rename | 31280036 | LEVELING_1's `…0101_leveling_1_public_turn.sql` → `…0103…`. Each stage wraps `runtime_public_turn` under its own name, so 101 → 102 → 103 is safe. | — |
| 1.2 merge `leveling-1` (62793d4b) | 2848e8da | `tools.ts`: LOOT_TOOL, then LEVEL_TOOL. `execute.ts`: both the loot and the level cases. `context.ts`: lootPart, then levelingPart. `loop.ts` and `two-pass/runtime.ts`: the stated payment, the wizard's companion and the level-up card each come before the DM's first word. The schema compiler: the strict cap counts a tool strict on either provider. The pinned lists. `stage4-dossier`'s ceilings re-measured. | typecheck 0; `leveling-1-proof` 26 turns, the owed ladder 1 → 3.007 as on its branch; focused 106/106 |
| 1.3 merge `fight-feel-1` (02fff266) | 9efdfb80 | `tools.ts`: the hp row keeps FIGHT_FEEL_1's fields before `kind` and adds leveling's `homebrew`, `attack`, `dpr` after them, with one `cr` and one `deliberate`. `context.ts`: battlefield, fightPart, dungeonPart, lootPart, levelingPart. `lean-layer.ts`: the fight lines come between the check-turn lines and FIXES_2's two lines, which stay at the end. `execute.ts` merged cleanly: leveling's budget check runs inside `combat start`, then the fight's contour. | typecheck 0; the eight scripted fights give the same counts; `fight-feel-1-loop` 12/12; focused 157/157 |
| 4–5 | 1fa663f4 | **Tools: 22** (`loot` and `level` are new; 19 are strict, so the plan's cap of 20 strict tools holds). `stage4-dossier` re-measured on the merged toolset: 20,226 / 18,473 (ceilings 20,730 / 18,970). The migration versions are a test (`tests/merge-round-3-migrations.test.mjs`, 3 tests). | pass |
| 6 | — | The full suite, typecheck, lint, build and the stage checks, on the final code (below). | all 12 stage checks pass (below) |

## Part 2 — the seams and the decisions (each with its test)

| Item | Commit | What it does | Test |
|---|---|---|---|
| Seam 1: loot ← leveling | ec403676 | Loot's «owed» reads `lootOwedLevel()` wherever a 5e sheet has a level. | the owed ladder (1 → 1.08 → … → 3.007) drives LOOT_1's owed on the mine: the notes, the seeding and the tool read one number |
| Seam 2: fight ← leveling | ec403676 | `fightBand()` is filled from leveling's record (the place's band, the lock, the deadly factor, the rest's danger). It uses one rating, one refusal and one `deliberate`. | the port scuffle (low) and the ossuary (deadly, deliberate) rate the same through both. The rest's danger: a dungeon level and a wild band roll; a town does not |
| Seam 3: fight → loot | ec403676 | `blockWeapon()` is the one weapon reader for the stat block and the body's gear. | the crossbowman's crossbow |
| Seam 4: XP → bar → owed | ec403676 | XP counts from the earned level's floor. **A bug found and fixed:** a level-3 sheet's first fight did not move the bar. | one scripted fight moves all three numbers |
| Seam 5: saves carry the ledger | 2ba435ae | Migration **104**. **A bug found and fixed:** a take-back in the mine restored the dungeon one turn stale (the rewind point lacked the dungeon save). | seed → take → save → take another → load: the second thing is back. The take-back in the mine |
| Seam 6: old modules retired | b72a02c9 | READMEs in `progression/`, `adventure-loot/`, `commerce/`. The DM loop imports only `commerce/settlement-core.ts` directly. The others are reached **indirectly**: `dm-loop/shadow.ts` → `astra-ordered-effects.ts` → `astra-mechanics.ts` / `astra-settlement.ts` → the old modules. Nothing is deleted. | — (a note) |
| Decision 7 | 129bc179 | Cap 20. A level-up's hit die rerolls a 1 once (the second roll stands). The pace is as built. | the cap, the reroll on the receipt, the record and the player's line |
| Decision 8 | 129bc179, c2942bf1 | **The server searches before the DM writes**: a plain search, or the outcome turn of a search check, runs `loot search` first. The find goes into the turn's input («Found here: …»). The told guard stays. Part 5 found two more bugs, both fixed in c2942bf1: «with» in the line matched a body called «a scavenger with a crossbow», and a search in a passage covered the whole level. Now function words never match, and on a level the search keeps to the party's room. | 6 tests: the search words; what is searched; a plain search; ask_check → Roll → outcome; on the split |
| Decision 9 | fc7e6c00 | A companion's third failed death save writes «dead» through the combat tool itself. The defaults are pinned: Saves, the killing blow on, the deadly factor 1.5, the purse-wanters, the hiding DEX striker. | 2 tests |
| Decision 10 | 2dcbe65a | Migration **105**: a take-back leaves one line on the restored timeline, «Taken back: <the DM's own words>». The answer itself stays whole on the timeline the safety save keeps. | 2 tests (English and Russian; a second take-back keeps the first line) |
| Decision 11 | e900034e | **The 409 reproduced and fixed.** I rebuilt the case on the sandbox: a wizard campaign, 38 turns from the playtest's transcript by the scripted DM, a take-back and a dungeon level. The out-of-game question answered HTTP 409 twice. The cause: a wizard campaign has the World Logic takeover, and two older Astra claim wrappers swapped the fenced source for the stored, unstamped one (their test is null for an out-of-game turn). Migration **106** stamps the claim's source with the fence last. After the fix: **200, committed**, both times. The stand-in DM also now answers an out-of-game question in the right shape. | 2 tests; `dm-fake-model` +1; records in `docs/runs/merge-round-3/rebuild-409/` |

Every decision of Part 2 was applied; none is left for the owner.

## Part 3 — the live fights and the language, against the Beregost bar

The harness is FIGHT_FEEL_1's own (`scripts/fight/fight-feel-1-live.mjs`): Opus 5.5 writer + bookkeeper through
OpenRouter pinned, Saves mode, the killing blow on. The ledger is `docs/runs/merge-round-3/fight/ledger.jsonl`, with the
ceiling at $4. I added `--band N` for the place's band (seam 2). The door now writes each call's row when the stream
ends (`message_stop`), not when the connection closes. The first loss run lost two rows when its process exited first;
that cost ($0.167475) was taken from the credit read and added as a reconciled row.

| Fight | Turns | Rounds | Cost | Stopped by | Band source (seam 2) | Bodies (seam 3) |
|---|---|---|---|---|---|---|
| scavengers (`scavengers.json`) | 3 | 2 | $0.950 | its cap $1.2 | the party's level (run before `--band` existed) | Grub: scimitar, Snig: scimitar |
| boss, the Foreman (`boss.json`) | 4 | 3 | $1.350 | its cap $1.4 | **the place's own band** (min 3, locked 3) | Coll: crossbow, Brann: crossbow, Vane: dagger |
| loss, run 1 (`loss-run-1.json`) | 0 | — | $0.167 | the door refused the bookkeeper (the unledgered rows) | — | — |
| loss, run 2 (`loss-run-2.json`) | 2 | 1 | $0.961 | turn 3: the writer, at extra high, used 10,187 output tokens (9,261 thinking); the bookkeeper then did not fit under the $4 ceiling | **the place's own band** (the ossuary, 3) | — |

**The reading** (the counters are the scripted fights' own `countsOf`; the quotes are the narration):

| The bar (items 60–65) | Scavengers | Boss | Loss (run 2) |
|---|---|---|---|
| A plan with a backup | yes, 5 steps, e.g. «Two goblins down: the rest break and run into the side-drifts» | yes, 4 steps: «If Vane drops to half or loses both pit hands, he breaks for the kegs and the winze» · «Light the fuse and go down the winze». The card raised the due step on turn 3 | yes, 5 steps; «Ghast arrives from the south on round 2-3»; «Any ghoul below 5 HP flees into the niches» |
| Hit to kill, finish the fallen | — (no one fell) | Vane's visible intent after Rowan was bloodied: «Steps in close with the pick-axe raised to finish the bleeding sellsword». The targets moved from «the nearest» (turn 3) to «the wounded — Rowan» (turn 4) | **yes**: Tam dropped (6 → 0, dying), and «The ghoul crouches over Tam. Its head is already going down toward his neck, the same way it went down into the dead miner.» Turn 3's card: «Ghoul → finish the fallen — Tam» for all three |
| Withdraw when the odds turned | not reached (no foe hurt; 0 morale rolls) | not reached (Vane 65 → 57; 0 morale rolls) | not reached |
| Telegraph, pause answered | — | **0 telegraphs.** The DM never marked Vane a boss (his line reads «leads the band»), so no villain actions and no telegraph. It used three visible intents instead | — |
| Killing blow asked | 0 (no foe dropped) | on the card from turn 3 («if the hero's blow drops Garrick Vane, end the turn on «How do you want to do this?»»); not triggered | — |
| Death told as a scene | — | — | Tam's fall: «Its nails open his side, and he falls onto the bones without a sound. The lantern hits the floor beside him. The glass cracks, but the flame keeps burning low…» No death (turn 3 failed) |
| Contour taken or overruled | **taken**: Grub «has let his bow hang and has his scimitar half out. He is not shooting now. Snig is the one still shooting.» | **taken**: «Coll is still on one knee about fifteen feet away, and he is spanning the crossbow again»; «Brann comes round the end of the cart and swings low» | taken: the arch ghoul pins Rowan, the feeder goes for Tam |
| Wounds by hit points (item 61) | — | **in proportion**: 24 → 18, «punches through the mail at your left hip»; 18 → 7 (bloodied), «tears through the links and into the muscle… blood runs inside your sleeve» | Tam at 0: told as a fall, not a death |
| Every hero roll told (item 60) | the miss told («Your blade bites into the cart's iron rim») | **fails once**: turn 3's hit (16 vs AC 15, 8 damage, Vane 65 → 57) is told only as «cut at him with the longsword»; the hit is never shown | the miss is not told outright («cut down at the grey head behind the stone rim») |

Other observations:
- **The DM ends fight turns on a menu.** Scavengers turn 3: «Do you go for Snig and take the swing, or do you cut down
  Grub first?» Boss turn 4: «Which do you want: the sword cut, the shield shove, or both?», with four options, after the
  player had already said «shield first … drive him away from the powder».
- **Seam 3, seen live:** Brann fights with a pick in the story («the point of his pick gets in under your shield»), but
  his stat block and body hold a crossbow, because that is what the DM's own gear row gave him. The weapon reader is
  consistent (block = body); the DM's row and its story are not.
- **Refusals** (each one call, never the turn):
  - scavengers ×2: «damage needs an attack against a defence (dc) or a save against a difficulty»;
  - boss: «Garrick Vane's identity is established and does not change in play»; «Unknown content mark
    "disposition_garrick_vane"»; «attack needs Garrick Vane's armour class: ac here, or combat profile once»;
  - loss: three `dungeon` calls («The dungeon records are not available in this turn»: the fight harness gives no
    dungeon records) and one armour-class refusal.

**The four language turns** (variant `ea`, `scripts/eval/fix-play-1-language.mjs`, scored by `fix-play-1-score.mjs`;
`docs/runs/merge-round-3/language/`):

| Turn | Words | Form | Sentences, mean words, simple share | Fragments | Dialect | Second person | Notes |
|---|---|---|---|---|---|---|---|
| t1 | 10 | 4 | 1, 10, 1.0 | 0 | 0 | no «you» | It ends on an Investigation check after one line: «Mr Fenn lets go of the lantern and the ledger.» |
| t2 | 126 | 3 | 10, 12.6, 0.8 | 0 | 0 | 1 «you» | Mostly static description, no speech, then an Investigation check |
| t5 | 131 | 5 | 15, 8.7, 0.8 | 0 | 0 | 5 «you» | «You dance on the wet quay stones.» One figure: «its light jumps over the crates» |
| tc | 227 | 4 | 19, 11.9, 0.47 | 0 | 0 | 1 «you» | Long reasoned speeches; one idiom, «knows his count» |

Mean form **4.0**. No fragments, no dialect, no speech cut short (speechWhole 0 on all four). FIXES_2's single pass gave
4 and 4 on t1 and t2 at 266 and 224 words. Here t1 and t2 stop at their check, so they are short.
**The layer's mass:** 43,580 tokens (layer 1: 12,677; tools and campaign: 30,903; the whole request by Haiku's count:
48,246). MERGE_ROUND_2's `ea` was 37,488 (derived). The merged loot, level and fight tools and their lines are most of
the growth.

## Part 4 — the «this turn» card

`src/lib/gameplay/dm-loop/turn-card.ts`: one small assembler, no new agent.
- Each module hands in a line with a tier and an age: a deadline (a dated journal entry or an owner's pin), a portent,
  the fight's targets and killing-blow ask, loot owed, a held thing with story left, the level-up, a band's foreshadow,
  the oldest quiet thread, a due plan, a quotable flag, the variety counter.
- **Four tiers:**
  1. a promise breaks if unsaid;
  2. now (the fight);
  3. owed (loot, the level-up);
  4. the rest, by age.
- At most **three lines**, **≤ 120 tokens**, at the end of the system context. A line that waited three turns rises one
  tier, once. The queue's ages are the private fact `turn_card`.
- The modules' own hint lines are **gone** from their blocks. The fight's facts (positions, HP, a line per foe) stay
  where they were.
- Tests (`tests/merge-round-3-turn-card.test.mjs`, 7): the ranking; the cap; the ageing; no card on a quiet turn; the
  deadline window; each hint leaves its block; on the fight fixture, the card closes the context and no hint appears
  twice.

**The two numbers** (`docs/runs/merge-round-3/card/measure.json`):
- **The playtest's turn 39: 22,090 → 22,050 tokens** (−40).
- **The mine's first fight turn: 12,192 → 12,179** (−13).

The card costs about 45 tokens; the lines it replaced cost slightly more.

Fixes Part 5's live turns found, in `515b6279`:
- On the turn the player presses «Level up», the card no longer says the level-up «waits».
- The portent line is shorter, so the 120-token cap no longer cuts its instruction. With three lines on the card it can
  still be cut at «value…».

## Part 5 — proof

**Scripted** (`docs/runs/merge-round-3/card/replay-30-39.json`, $0): the playtest's turns 30–39, rebuilt on PGlite and
replayed with the scripted DM.
- The variety line shows on 30, 31, 34 and 38.
- **No card on the quiet turns** 32, 33, 35, 36, 37 and 39.
- The playtest's clock never came within a day of the mooring fee (due day 4 09:00) in turns 30–39. Two probes show the
  boundary: at day 3 08:30 (24.5 h left) there is no line; at day 3 09:30 (23.5 h left) the deadline is the card's top
  line (tier 1), above the variety line.

**Live** (`scripts/merge-round-3/card-live.mjs`; records in `docs/runs/merge-round-3/live/`): four turns in the
Greywater mine on PGlite.
- The cast: LOOT_1's Rowan and Corwin, DUNGEON_1's Upper Drift, leveling's bands (2 / 3 / 5).
- The setup: the ledger seeded (6 things placed; the hidden slot at the sump owed), D&D 5e, the owner's settings
  (Opus 5.5 writer + bookkeeper, Saves, the killing blow on).
- **$0.886815.**

| Turn | The card's lines | What the DM did | Context (provider input) | Cost |
|---|---|---|---|---|
| 1. The first fight turn: «I go for the one with the crossbow…» | 1. **Targets now**: Scavenger → the nearest, Rowan (40 ft); the crossbowman → the caster, Corwin. 2. Loot owed (the sump) | It placed the foes and set an intent, then **ended on a menu** (Dash / Action Surge / Close in) instead of charging. It used the targets: «The thin man with the knife stands near the brazier, 40 feet ahead, right in your path.» | 26,262 | $0.0745 |
| 2. **The search**: «With the two of them dead, I search the scavengers' camp…» | 1. Loot owed | The server's search of the gallery found **Undertow, The Scavengers' Take, a Potion of Healing, Hempen Rope**. **All four are told in the first paragraph**, as things rather than names: «Under the second one lies a longsword in no scabbard. Its blade is dark, stained black like wood left in a river. The hilt is wrapped in tarred eel-skin, and the pommel is a lump of lead cast in the shape of a fish's head. Beside the crates stands a lead-lined powder tin…». Undertow's name and story fragment come in Corwin's speech: «It passes from chief to chief of the river gang. No chief has ever given it up living.» The DM's own second search found «nothing seeded here», so it invented nothing. | 40,290 | $0.266 |
| 3. A rest, then «where does it go from here?» | 1. **A portent landed** (the rising water), turn 3 of 3. 2. Loot owed | **It acted on the top line**: «Near the door, the rails stand in water. The water is black, about a finger deep…» Corwin: «That wasn't here when we came in.» It marked it (`note_world` portent). It also reached the camp-cleared beat itself (`level reach`): level 4 earned. It did not seed the sump; the party is not there. | 45,513 | $0.422 |
| 4. **The level-up pressed**: «⬆ Level up: 4 · Ability Score Improvement: Strength +2» | 1. Loot owed. 2. Variety (**no level-up line**: the fix works) | The server took the level before the DM wrote: «Rowan takes level 4: hit points +2 (d10 rolled 2) … Strength +2». The DM told it in a line: «You flex your sword hand by the coals. The longsword feels lighter than it did on the road this morning.» It updated the sheet (Athletics +6, Longsword +6, 1d8+4). | 46,763 | $0.124 |

The answer to Part 5's question: **yes, on this run the DM told the find in the story, in the first paragraph**, as
things you can see. It did not name them there. LOOT_1's live runs had 0 of 3 searches told.

## The migrations, in order

The owner's sandbox is on play-2b's 103. `supabase migration up --local` lands these 19 in this order. Each is
additive. `tests/merge-round-3-upgrade-path.test.mjs` plays exactly this path on PGlite:
- play-2b's 103 migrations;
- a wizard-made campaign, its opening, a 2D scene sheet and a save;
- the 19 applied in file order;
- then a turn commits, the dungeon and the ledger read, the old save loads (it keeps today's 2D rows: saves from before
  202612101502 carry none), a new save restores the sheet, and the loaded timeline plays on.

1. `202612080911_views_1_opening_batch.sql`
2. `202612090101_fix_play_1_card_lines.sql`
3. `202612090200_maps_2_kind_tokens.sql`
4. `202612090201_wizard_polish_1_focus.sql`
5. `202612090202_wizard_polish_1_journal_seed.sql`
6. `202612090211_maps_2_things_in_sight.sql`
7. `202612090231_dungeon_1_levels.sql`
8. `202612100301_town_seed_1_opening_seed.sql`
9. `202612100401_merge_round_2_dungeon_saves.sql`
10. `202612101401_world_sheet.sql`
11. `202612101501_play_4_landing_1_library_formats.sql`
12. `202612101502_play_4_landing_1_live2d_saves.sql`
13. `202612110101_check_turn_1_ask.sql`
14. `202612120101_play_4_fixes_2_rewind.sql`
15. `202612120102_loot_1_ledger.sql` (renamed from 101)
16. `202612120103_leveling_1_public_turn.sql` (renamed from 101)
17. `202612120104_merge_round_3_loot_saves.sql` (seam 5)
18. `202612120105_merge_round_3_take_back_line.sql` (decision 10)
19. `202612120106_merge_round_3_claim_fence.sql` (decision 11)

## Part 6

- `docs/PLAY_PROMPT.md`, rewritten for `claude/play-5` and the mine. It covers:
  - the branch, and `sandbox-start.mjs` on the existing sandbox (no `--reset`; the 19 migrations land by themselves);
  - the DM settings, with the Russian labels: Opus 5.5 writer and bookkeeper; depth per scene «высокая» → «очень
    высокая»; Saves; the killing blow on; D&D 5e; DCs shown; the pace is generous by default;
  - entering the mine in the owner's own words, and the Map tab;
  - flagging a turn: «?» (Вопрос ведущему), then one line starting «FLAG:»;
  - the owner's notes file and its branch.
- I read «high → extra high» as the **depth per scene range**, from «высокая» to «очень высокая». In a writer +
  bookkeeper pair, the range steers the writer and the bookkeeper keeps its own effort, which I set to «высокая».
- The upgrade-path test: above. 1 test, pinned.
- `DEV_STATUS.md`: the play-5 section on top.

## Screenshots

All at 1440 × 900, device scale 2, $0. Made by `scripts/merge-round-3/screens.mjs` on a keyless preview server; 10/10
checks (`docs/runs/merge-round-3/screens/screens-check.json`).

The play-surface shots use VIEWS_1's preview campaign (Greywater; its hero Ardal stands in for Rowan; the place label
is the preview's). The Map tab draws the mine's Upper Drift from DUNGEON_1's walk, with the party in the gallery. The
turns are Part 5's live records. The level bar's numbers are the server's own, from the same script run with the
stand-in DM ($0).

| What | File |
|---|---|
| The card on a mine turn: the portent first, the loot owed second, beside the DM's answer (the portent paragraph marked) | ![](merge-round-3/screens/1-card-portent-turn.png) |
| The card on the first fight turn (targets now) | ![](merge-round-3/screens/1b-card-fight-turn.png) |
| A find told: the search turn's first paragraph, the mine on the Map tab | ![](merge-round-3/screens/2-find-told-1440.png) |
| The search turn's changes card: the three leads the DM opened (Old Wick, Undertow and the river gang's chief, the chalked «Haulage way») and the journal | ![](merge-round-3/screens/2b-search-changes.png) |
| A level-up in the mine: the «Level up» card waiting (level 4, the hit die, the Ability Score choice; the bar at 2,700 / 6,500) | ![](merge-round-3/screens/3-level-up-card-1440.png) |
| The level-up told after the press | ![](merge-round-3/screens/3b-level-up-told-1440.png) |

## Gates on the final code

All on 7cb0356d (the app code is final there; the later commits change one script and the docs), every process with
`APP_*` and `*_KEY` removed:

| Gate | Result |
|---|---|
| `pnpm typecheck` (`tsc --noEmit`) | pass (exit 0) |
| `pnpm lint` | pass (exit 0, no warnings) |
| `pnpm build` | pass (exit 0) |
| `pnpm test` (full suite) | 3,721 tests: 3,692 pass, 1 fail, 28 skipped (skipped: the HTTP tests with no `PREVIEW_URL`) |
| The failure | `tests/anthropic-providers-1.test.mjs` «no hard-coded endpoint»: `scripts/merge-round-3/credit.mjs` (Part 5's free credit read) named `openrouter.ai` and read `OPENROUTER_API_KEY` itself. Fixed in **7584f0ab**: the script takes the host and the key from `anthropicEndpoint` (provider openrouter). The file rerun: **11/11 pass**; `eslint` on the script: clean. The credit reads in this report were made before the fix and are unchanged by it. |

**The stage checks** (Part 1 item 6), against `next start` on 127.0.0.1:3417 with `LIVE2D_ENGINE_PREVIEW=1`, no
`.env.local`, no keys (`docs/runs/merge-round-3/stage-checks.json`):

| Check | Result |
|---|---|
| MAPS_2 (`scripts/maps-2/check.mjs`) | 24/24; tokens `--dry` ok |
| Wizard (`scripts/wizard-polish-1/wizard-check.mjs`) | 27/27 |
| Sheet (`scripts/wizard-polish-1/sheet-check.mjs`) | 15/15 |
| Face chip (`scripts/wizard-polish-1/face-chip-check.mjs`) | 17/17 |
| TOWN_SEED_1 (`scripts/town-seed-1/check.mjs`) | 29/29; painted 37/37 |
| Composer (`scripts/picture-composer-1/check.mjs`) | 24/24 |
| VIEWS_1 (`scripts/views-1/check.mjs`) | 46/46 |
| FIX_PLAY_1 (`scripts/engine/fix-play-1-check.mjs`) | 10/10 |
| MERGE_PLAY_2 town (`scripts/engine/merge-play-2-town-check.mjs`) | 11/11 |
| WORLD_1 (`scripts/world-1/check.mjs`) | 16/16 |
| CHECK_TURN_1 screens (`scripts/check-turn-1/screens.mjs`) | 10/10 |
| FIXES_2 screens (`scripts/play-4-fixes-2/screens.mjs`) | 8/8 |
| MERGE_ROUND_3 screens (`scripts/merge-round-3/screens.mjs`) | 10/10 |

## Cost ledger

All paid calls went through OpenRouter, pinned to Anthropic (`provider: {order: ["anthropic"], allow_fallbacks:
false}`). There was no 402 and no refusal by the model. Each ledger's per-call cost equals OpenRouter's own `usage.cost`
for that call.

| What | Ledger | Calls | Cost |
|---|---|---|---|
| Part 3: the scavengers | `merge-round-3/fight/ledger.jsonl` | 8 | $0.950131 |
| Part 3: the Foreman | same | 19 | $1.350116 |
| Part 3: the loss fight, run 1 (two calls with no row, reconciled from the credit read; one call the door refused, $0) | same | 1 row | $0.167475 |
| Part 3: the loss fight, run 2 (and one call the door refused, $0) | same | 11 | $0.960551 |
| Part 3: four language turns, Haiku scoring and the mass count | `merge-round-3/language/ledger.jsonl` | 17 | $0.937880 |
| Part 5: four live mine turns | `merge-round-3/live/ledger.jsonl` | 9 | $0.886815 |
| **The ledgers** | | | **$5.252968** |
| **Billed** (credit read before and after: $2,481.605928 → $2,487.025352 used) | | | **$5.419424** |
| Not named by any ledger row | | | $0.166456 |

The credit after the stage: **$212.97** remaining.

## Needs the owner

1. **Play the mine** with `docs/PLAY_PROMPT.md` on your sandbox: your campaigns stay, and the 19 migrations land by
   themselves. Before play-5 ever goes on your real database (not the sandbox), take a fresh full dump first.
2. **The losing fight was not seen live.** Both attempts stopped at the fight ledger's $4 ceiling before the party fell.
   The scripted wipe passes. Your choice: let your own play show it (Saves mode is on), or allow one more run of the
   loss fight alone, about $1.5.
3. **The hero's own hit can still go untold** (your item 60, on the boss's turn 3: 8 damage on the Foreman, told only
   as «cut at him»). The fix list says this check must be in code, before the turn ends. It is not in this stage's
   scope; I recommend it for the next fix stage.
4. **The DM often ends a fight turn on a menu** instead of playing your order: the mine's first fight turn (Dash /
   Action Surge / Close in), the scavengers' turn 3 and the Foreman's turn 4. Do you want that, or should a clear order
   be played out?
5. **The Foreman was never marked a boss**, so there were no villain actions and no telegraph. The DM called him «leads
   the band» and showed three intents instead. Should a high or deadly fight's leader be a boss by default, or should
   that stay the DM's call?
6. **How a find is told:** the four finds came first as things you see (the black blade, the lead tin), and the name
   «Undertow» and its story came through Corwin. The things stay where they lie until you say you take them. Say if you
   want it otherwise.
7. **«high → extra high»** I read as the **depth per scene** range: «высокая» for quiet scenes, «очень высокая» for
   tense scenes and fights. If you meant every turn at extra high, set «Глубина писателя» to «очень высокая» instead.
   That costs more on every turn; a fight turn at extra high used 10,187 output tokens here.
8. **A gap of $0.17 on the bill.** OpenRouter billed $5.42 and the ledgers name $5.25. The difference is calls that
   ended without a ledger row, most likely at the end of the second loss run. Both parts stay under their caps either
   way.
9. **The DM's gear row and its story can differ:** the pit hand Brann swings a pick in the story, but his body holds a
   crossbow, because that is what the DM's own row gave him. The body's loot follows the row. It is small; refusing a
   story weapon that the row does not hold would be a later change.
