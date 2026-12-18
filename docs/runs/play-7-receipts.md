# Play 7 · The key and the gallery

**Candidate only, 17 December 2026, Los Angeles.** The mine key survived restore and the boss took damage on a closing strike. A coherent complete fight is still open. [Current verification](#current-candidate) · [Walkthrough](#walkthrough-and-next-check).

## Evidence from the three original scenes

[The trial](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50242274868) pinned `9616486dc4a7a7d41e95173f0fdf485069a26b63`. Each of the 21 saved turns matched its public readback. Several events described in that prose did not reach the game state. These disposable single-runtime campaigns used 134 verified OpenRouter responses with USD 0 reported.

| Scene | Served model | Requests | Saved turns | Accepted / rejected tools | Observations |
|---|---|---:|---:|---:|---|
| [Mine](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50242274868/job/154957447110) | Nemotron 3 Ultra 550B A55B free | 72 | 7 | 51 / 3 | The gate led to the ventilation shaft at minute 1008, then the old intake at 1016. By 1028 the rescue was still underway. The turn-two save restored exactly. The ceiling interrupted turn eight. |
| [Scavengers](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50242274868/job/154957447467) | Nemotron 3.5 Super VL free | 20 | 4 | 18 / 9 | Three arrows missed AC 18. A melee strike failed at 20 ft. The DM reduced Rowan from 24 to 22 HP via a direct resource write and ended round one as objective-completion with no recorded objective. |
| [Foreman](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50242274868/job/154957447568) | Nemotron 3.5 Super VL free | 42 | 10 | 22 / 15 | Ten melee attempts were refused at 35 ft. The player repeatedly asked to close. No movement or initiative advance was recorded. The prose reached round two while the server stayed in round one. |

The two fights had zero unsupported combat.weapon or combat.ammunitionRef calls and one repeat start. Different actions and scenes prevent a causal comparison. On turn five in the mine, Lada put a key into Mokey's hand and he used it. The DM recorded neither loan nor transfer. The key stayed in Lada's inventory through turn seven. Some Russian lines also contained fragments in other languages.

## Repairs

[First repair](https://github.com/karishevvladimir136-gif/personal-rpg-console/commit/92a2103eda668236adada8f1b6f64ed3b4fda7ab) on `astra/second-shift`

- Validate the objective before writing encounter outcome or XP. A hold objective counts full elapsed rounds. The objective must be recorded as met. Escape, negotiation, surrender and ordinary victory retain their existing rules.
- Refuse manual HP loss against the same target after a rejected or server-resolved attack in the active fight. A separate effect such as falling stone can use `independentDamage` with a reason. Healing is unaffected. The resource tool cannot verify the fiction behind that explanation.
- Distinguish `roll.dc` from `combat.ac`. A range error can include a straight approach measured against terrain, budget, elevation, sight, occupied cells and reactions. No automatic movement or attacks.
- Ask for one private review of a missing approach or handoff. A transfer changes title. A loan changes custody. The cues are language-dependent and the model may ignore a review. No migrations.

[First checks](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50246323672) passed 62 targeted cases, lint and both offline smoke commands. TypeScript and the build rejected the inferred empty-array type in the text matcher. [Controlled replays](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50246547500) fixed the opening and player actions and used real model responses. The first approach moved 30 ft, the next action hit Garrick for 8 HP and passed initiative to him. The writer incorrectly said movement had consumed the action. The first handoff replay missed the change in Russian case between “Мокею” and “Мокей”. The scavenger replay moved 15 ft and rolled one miss. Its second turn failed after ten model requests. The first turn remained intact.

[Second repair](https://github.com/karishevvladimir136-gif/personal-rpg-console/commit/871a20a1f87794e7dd8ed04fa048daa66e1b7d0f) typed the word list explicitly, matched the recipient across grammatical cases and added separate movement and action fields to the receipt. A legal declared strike can follow a move in the same turn.

## Controlled replay results

[On 871a20a1](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50247131049) the fixed actions were played again. The scripted start used a clear gallery with the hero first in initiative, and a separate gate with a single brass key and a willing recipient. Each table used its earlier free model, with paid fallback disabled.

- [Key](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50247131049/job/154973358890) · The DM called item transfer itself on turn one. The key was recorded once under Mokey, with matching storage, and was still his on turn two. Loading the first save restored both the public text and the item owner. This confirms that particular exchange. It does not prove the private reminder was responsible. There were eight requests, including one HTTP 502, and seven verified responses.
- [Garrick](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50247131049/job/154973358554) · In the first decision the engine rejected the out-of-range attack, accepted movement from (1,2) to (7,2) and resolved the strike at five feet. Movement left was zero and the action remained available. The hit was 17 against 15. Garrick fell from 65 HP to 60. The next turn reached round two. Garrick dropped to 50 HP, his counterattack rolled 10 against 18 and the hero stayed at 24/24. The model wrote a conflicting line about losing 6 HP, then described the miss. The engine rejected the unsupported HP write. Ten responses were verified. The encounter stayed active. Some of the prose repeated actions and confused the initial distance with the distance moved.

[Build and replay checks](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50247131099) for 871a20a1 passed typecheck, lint, the default Next build, both offline smoke runs and 63 targeted tests.

[Follow-up](https://github.com/karishevvladimir136-gif/personal-rpg-console/commit/6383fbb8ebf5581b4663a5c3d64b9ce2d63be1b4) added an interface note with the hero's own final HP after conflicting manual damage. It never names a hidden actor and does not rewrite streamed narration. Both runtimes now review implicit endings after bookkeeping when the request budget permits. The approach hint is suppressed outside the actor's initiative and after the action was spent.

[Third verification](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50247855297) passed 66 targeted tests, including both implicit endings, a public HP check and an interrupted attack. [Scavenger replay](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50247855357) committed both turns for nine verified free responses. The first turn closed the gap and resolved four attacks. Grub hit Rowan for 5. In the second turn the model used an unknown identifier twice. The public text described damage without a roll. The recorded HP stayed at 19/24 and 7/7 for Rowan and Rikka respectively, and the encounter stayed active in round one.

[Fourth repair](https://github.com/karishevvladimir136-gif/personal-rpg-console/commit/05f12a5baf387d648494ce338c9bac3f3359b555) returns a private list of current combatants on a missing attack reference. It does not guess a target from a similar UUID. If the hero has no accepted attack, it can ask once for a correction and explicitly mark an unresolved hero attack. The public note includes no unknown identifier, hidden name or rejected call text. Recorded rolls are never replayed by the reminder.

[Fourth replay](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50248284252) saved the first turn after a bad reference was corrected. The prose exposed a synthetic actor ID. A second turn reached the commit RPC, which rejected it with SQLSTATE `23514`. The failed turn is excluded from all saved-turn counts. The log did not name the constraint. The [offline checks](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50248284241) passed 67 targeted cases.

[The next revision](https://github.com/karishevvladimir136-gif/personal-rpg-console/commit/8268a1a13794da14f1f9ffb9e0292bb56afebd1c) kept just names in the correction list, along with the regression repairs below. The [last live gallery replay](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50248795616/job/154978836069) used 13 verified responses and saved both turns. No constraint failure recurred. The exact cause of the prior failure is still unknown.

- Rowan started 20 ft from Rikka. A refused melee attempt was followed by 15 ft of movement and one rolled miss. The two accepted enemy rolls were Rikka's 13 and 17 against AC 18. One preceded the initiative change to Rikka and one followed it. The record does not establish a separate trigger for a second shot.
- The second decision produced one hit of 19 against AC 15. Rikka went from 7/7 to 0/7. Grub and Snig were still at 7/7, Rowan at 24/24 and Tam at 20/20. The encounter remained active in round one, minute 15. Five calls were rejected across both turns, including three range errors, one missing ammunition reference and one request to close before describing the roll.
- The prose repeated a kill and listed actors and grid cells. There is no evidence of a second damage application. The two shots, a return to the hero before the round wrapped and the exposed bookkeeping make this a poor player experience even with correct readback.

[Initiative follow-up](https://github.com/karishevvladimir136-gif/personal-rpg-console/commit/1c15da8e8e3ecc1336b309cc655345397da2a50e) marks an off-turn attack in the private tool result. When that actor comes up later in the same operation and round, the DM gets a reminder to distinguish the previous action from a separate reaction. This adds no roll, action charge, forced skip or extra request. It cannot enforce turn order across separate player decisions. Existing opportunity attacks and extra actions must continue to work. This change has only offline evidence.

## What the numbers measure

| Series | Requests | Verified responses | Saved decisions | Matching public readbacks | Accepted / rejected calls on saved turns |
|---|---:|---:|---:|---:|---:|
| Three original scenes on 9616486d | 134 | 134 | 21 | 21 | 91 / 27 |
| Eight controlled replays, several revisions | 78 | 77 | 14 | 14 | 49 / 19 |
| Total | 212 | 211 | 35 | 35 | 140 / 46 |

All 211 usage records reported USD 0. The one failed HTTP request had no usage record. The verified free model IDs are `nvidia/nemotron-3-ultra-550b-a55b:free` for the mine and `nvidia/nemotron-3.5-super-vl:free` for the fights. The first series included 19 model-player responses. The controlled replays fixed player actions and used a live DM. Readback equality compares the public narration with the saved text. It says nothing about whether every sentence describes the actual state. The 35 turns span eleven independent tables. No complete rescue or defensible fight victory was observed.

The controlled key exchange ended at the mine gate at minute 1002 with no quest attached. The controlled foreman fight stayed in the old gallery at minute 20 and the scavenger fights in their own gallery at minute 15. A round is shorter than a minute. The live scenes used the standard writer. Both runtime paths have scripted coverage.

## Offline verification

[The first suite](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50247131147) ran 516 test files on 871a20a1 in seven disjoint groups with repository history available. It found 3,954 passing cases, 30 skipped and five failing. All five original assertions were retained.

| Earlier failure | Correction |
|---|---|
| `fix-s2-b` | Preserve a player-owned finishing blow when the flag is nested on the damage result. |
| `fix-s3-pre-1` | Treat the Russian attribution “хрипит Тобин” after dialogue as speech so it cannot stand in for a hit. |
| `merge-round-4-fight-turns` | Keep the specific reminder for a missed party blow when the scene described another attacker. Avoid a second generic reminder. |
| `stage4-dossier` | Shorten repeated reference descriptions to fit the existing tool-schema limits. |
| `anthropic-providers-1` | [Route the evaluation script](https://github.com/karishevvladimir136-gif/personal-rpg-console/commit/50a68361b8b56dea3ce553cea6c3c46b2b2ef8a5) through the shared endpoint helper. |

[The first expanded check](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50248795592) lacked a historical fixture in its sparse checkout. The [corrected checkout](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50248958765) included it, passed all five original failures separately and passed 18 focused plus 105 integration cases on 50a68361. The five are a subset of that selection. Typecheck, lint, build and both smoke commands also passed.

## Current candidate

[Application code 1c15da8e](https://github.com/karishevvladimir136-gif/personal-rpg-console/commit/1c15da8e8e3ecc1336b309cc655345397da2a50e) and [test-only correction 42ad2098](https://github.com/karishevvladimir136-gif/personal-rpg-console/commit/42ad2098df31e87e619967952e0f5239beaff8ea) on `astra/second-shift`. The [build job](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50249557690/job/154981341968) passed `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm smoke:solo` and `pnpm smoke` on Node 24 with pnpm 11.25.0. Both smoke tests used synthetic fixtures and no real providers.

The [14-group run](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50249557515) split the package test command by sorted filename and used `node --test --test-concurrency=3 --test-reporter=spec` on each disjoint group. The application passed the initiative and privacy behavior, but the new assertion required an empty array where the game omits the optional note field. Group 9 failed on that assertion, as did [the focused test job](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50249557690/job/154981341744). All 105 integration cases in that job passed. The correction explicitly requires the field to be absent.

The [repeat of group 9](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50250244923) asserted that only `tests/play-7-receipt-loop.test.mjs` changed, verified its membership in the original 37-file group and ran all 37 files again in three disjoint parts. [The focused repeat](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50250245061) passed all 19 cases. Across the 13 unchanged groups and the replacement for group 9, **3,994 tests in 516 files, 3,964 passed, 30 skipped, 0 failed and 0 cancelled**. Focused and earlier runs are excluded from this total. The original failed run stays visible in history. The skipped cases and the browser and disposable Supabase gates remain outside this result.

## Walkthrough and next check

Each scene starts on a fresh disposable table. Compare the public text, the recorded actions and the state after reload.

1. At the mine gate give Mokey the only brass key and tell him to keep it. Ask him to show it, then load the first save. Inspect ownership, storage and the number of copies. Repeat with a loan, a refusal and a question about a possible loan.
2. In the old gallery start 35 ft from Garrick, on the hero's initiative with a clear path. Say “I move forward to close with Garrick and strike him with my longsword.” Check the final distance, remaining action, one attack result and the HP delta. Replay a miss followed by an unsupported manual HP write.
3. In the scavengers' gallery close on Rikka while shielding Tam. Compare the shooter, target and initiative before and after each shot. Change initiative after an off-turn attack. Confirm the reminder reaches only the DM, the next round clears it and a legitimate reaction leaves the ordinary action available.

For a quick offline reproduction on Node 24 after a frozen install, run `node --experimental-transform-types --test tests/play-7-receipt-loop.test.mjs tests/play-7-receipt-guards.test.mjs tests/play-7-outcome-closure.test.mjs`. The [original playtest](play-7-grounding.md) and [sandbox checklist](play-7-acceptance-report.md#next-check) give the earlier baselines.

The next diagnostic is a deterministic replay of the failed gallery commit with a disposable database and sanitized constraint names. Preserve the legal reaction scenario and compare the duplicate-shot case separately. Collect a complete, coherent fight and rescue before promotion. Rerun the browser and disposable Supabase gates in the [sandbox](../SANDBOX.md), including draft preservation, restore while bookkeeping is pending and Classic-to-Story continuity.

No migration, live database, installed game, default writer, main branch or release changed. The four earlier migrations still apply. No paid calls or repeat jobs are scheduled.
