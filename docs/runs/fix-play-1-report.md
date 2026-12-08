# FIX_PLAY_1 — the DM layer after the first real game — report

1. **Branch `claude/fix-play-1`, code at commit `096f6a74`** (every gate ran on it; the commits after it change documents only), from `origin/claude/play-2b` (527cbc80). `origin/claude/play-2b-hotfix` was **not merged**: it also touches `src/components/live2d/engine/*`, not only live2d-gl and the place lifecycle.
2. **Part 1 pass · Part 2 pass, turn 7 partial · Part 3 partial ((d) ran on 2 of 4 turns — budget) · Part 4 pass (turn 7 partial): typecheck, zero-warning lint, full suite 3,343 pass / 0 fail / 28 skipped, build, headless 10/10.** Every Part 3 roll turn first ended on the card (10 of 10) and the structural check caught each one; 7 stayed untold after the old retry, of which Haiku saw 1. On the real DM the refused `finish_turn` now gets the outcome told.
3. **Part 3: no single cause** (table below). Fragments in speech appear in (a), (b) and (c) alike (6, 5, 6); turning the voice layer off (b) or the detail rule off (c) does not clearly fix lines 1–3. The likely driver is the companion's «terse» profile read as fragments, which also travels in the Character Model, so (b) still carried it. The amended layer (d): 0 fragments, 0 idiom, 0 dialect in the turns it ran. On its two Part 3 turns nobody spoke, so it is not yet proven on the same four turns.
4. **Cost ledger: $4.81 of $8** — Part 3 $4.08 (cap $4: the last call in flight crossed the guard by $0.08), Part 4 $0.72 (cap $1), Parts 1–2 $0. 71 calls, all through OpenRouter pinned to Anthropic, no fallbacks; 2 calls refused by the guard.
5. **Written by Claude Opus 5.5** (the session's configured and last-served model, as the session itself reports; Fable 5.2 was not the session's model).

## The Part 3 table — a/b/c/d × five lines × four turns

Own reading of every record (`docs/runs/fix-play-1/language/<variant>-<turn>.json`). The Haiku scoring pass did not run: the Part 3 budget was spent (the scorer is ready: `scripts/eval/fix-play-1-score.mjs`). Turns: **t1** «I go down to the stack and look at the knot», **t2** the same reach searched, **t5** «i dance like crazy», **tc** to the companion «what should we do next?». Variants: **(a)** the layer as on play-2b; **(b)** the voice layer off (speech profiles and the reminder empty, no «Five» samples); **(c)** amendment 14-cont removed; **(d)** the layer as amended in item 9. Opus 5.5 through OpenRouter, the synthetic river-port campaign. Part 3's roll turns ran before the refused `finish_turn` existed (see Part 4).

| Turn | 1 · fragments in speech | 2 · invented / period idiom | 3 · dialect | 4 · words | 5 · told outcome |
|---|---|---|---|---|---|
| a t1 | — (no speech) | 0 | 0 | 151 | told, after the retry |
| a t2 | 1: «Lighterman's hitch.» | 0 | 0 | 203 | **untold** → the interface line |
| a t5 | 3: «The ledger, sir.» «Two feet from the edge.» «You done?» | 1: «I'm to answer for it» | 1: «eight foot of water» | 151 | (no roll) |
| a tc | 2: «He might.» «Which one?» | 0 | 1: «There's two ways» | 136 | (no roll) |
| b t1 | 2: «Lighterman's slip.» «Ties off to a ring.» | 0 | 0 | 137 | **untold** |
| b t2 | — (no speech) | 0 | 0 | 132 | **untold** |
| b t5 | — (no speech) | 0 | 0 | 84 | told, after the retry |
| b tc | 3: «Hitch says so, scrape says so.» «Way I see it, two ways.» «Water first or the clerk first?» | 0 | 0 | 117 | (no roll) |
| c t1 | — (no speech) | 0 | 0 | 77 | **untold** |
| c t2 | — (no speech) | 0 | 0 | 43 | **untold** |
| c t5 | 3: «Mr Wren — the book.» «Edge is two feet behind you.» «Stones are wet.» | 0 | 1: «guv'nor» («Give us a fiddle») | 164 | (no roll) |
| c tc | 3: «Boat took them.» «Drag marks, the scrape, that hitch: lighterman's work, and quick.» «Two ways.» | 0 | 0 | 109 | (no roll) |
| d t1 | — (no speech) | 0 | 0 | 102 | **untold** |
| d t2 | — (no speech) | 0 | 0 | 104 | **untold** |
| d t5 | not run — the $4 guard stopped Part 3 | | | | |
| d tc | not run | | | | |
| *d t7 (Part 4)* | *0 of 5 lines of Bess* | *0* | *0* | *200* | *(no roll)* |
| *d retry turn (Part 4)* | *0 of 4 lines of Bess* | *0* | *0* | *193* | *untold before the refusal; told after it* |

Totals on the four turns: fragments **a 6 · b 5 · c 6 · d 0** (d: no speech on its two turns); idiom **a 1 · b 0 · c 0 · d 0**; dialect **a 2 · b 0 · c 1 · d 0**; words per turn **a 160 · b 118 · c 98 · d 103**; told on the roll turns **a 1 of 2 · b 1 of 3 · c 0 of 2 · d 0 of 2**.

**The regression: no single cause.** (b) is not clearly better than (a) on lines 1–3. Bess's fragments stay (5 in two speaking turns), because her «terse, short» profile also travels in her Character Model, which the stage's (b) does not remove. (c) is not better either (6 fragments, a «guv'nor»). Amendment 14-cont did not add idiom. Taking it out made the roll turns shorter (77 and 43 words), because the DM stops before the card. The fragments are in both channels, the companion's and the clerk's (Fenn: «The ledger, sir.», «Mr Wren — the book.»). That matches the stage's guess: «terse» is read as «elliptical».

**Item 9, as done** (commit b1ad1f39):
- «Terse is not elliptical» now stands in the voice layer, the reminder and the speech profiles' head. A short line keeps its subject and verb.
- Plain is neutral English: contractions yes; no dialect ones («I'll not», «half seven»), no period idiom («guv'nor»), no invented sayings.
- «Period British» is a separate switch in Settings (Narration), **off by default**.
- A voice sample marked `register: dialect`, or carrying two or more dialect marks, is sent only with the switch on.

**(d) against (a).** Counting every turn (d) ran, including the two Part 4 turns where Bess speaks 9 lines, all whole sentences, (d) beats (a) on lines 1–3: 0 / 0 / 0 against 6 / 1 / 2. It is not proven on the same four turns: t5 and tc did not run. The call in flight crossed the Part 3 guard ($4.08 of $4) and spending stopped there.

## Part 1 — the roll's outcome is told ($0) — pass
- `dm-loop/roll-outcome.ts`: the structural check. The prose after a roll card must name the roll's subject (a stem of its reason, a target's name) or an outcome word (EN and RU lists; attack words such as «wounds», «glances off», «входит», «задел»).
- **Found on the real DM (Part 4) and changed:** a retry sent as a user message after `finish_turn` was answered with a bare `finish_turn` (the native blocks show only thinking and the call). The retry is now a **refused `finish_turn`**: the call is rejected with the reason «The roll's outcome is not told — continue after the card: what the success or failure came to, in the same register» and a hint naming the card. This follows design principle 3: one call is rejected, the turn goes on.
- A second miss is accepted with the interface line **«The DM did not say what came of this roll»** under the card. The miss is never passed silently.
- A player-visible roll's tool result now says «the story goes on after it: tell what came of it as text».
- The card shows an «Outcome:» line, mirroring the first sentence of the told outcome.
- Haiku is a second opinion only (`rolls_checked`). Its «untold» alone sends nothing back.
- The public turn carries `cardLines` (outcome / untold / ruling) and `outOfGame`, through an additive migration. Both game screens render them.
- Tests: `tests/fix-play-1.test.mjs` (stand-in, scripted and PGlite loop cases), plus older tests updated to the new rule.

## Part 2 — rulings, the threshold in time, out-of-game text ($0) — pass; turn 7 partial
- **Amendment 15-cont:** an improvised action's ruling is applied in the same turn: `roll.ruling {check, cost, ceiling}` shows its three lines on the card. A question comes only when the cost is a resource, as a yes / no chip naming the action. **Proven on the real DM (turn 8, «i use my magic senses to feel magic»):** Arcana was rolled in the same turn and the card carries «Check: Arcana, normal: no Detect Magic prepared, so you read the air by training alone · Cost: about a minute standing still with your full attention; the constable keeps walking · Ceiling: where it is and how strong, not what it is». No question, no out-of-game text. (Its outcome was untold; that run came before the refused `finish_turn`.)
- **Amendment 16:** the threshold rule holds in time (roles.ts, EN and RU). A beat ends the moment something the hero could act on comes into perception, and «I wait» is not leave to live out minutes. **Turn 7 on the real DM («i wait»): partial.** The DM passed one minute and stopped at the boat with the figure at the stern looking at the hero. But it carried the boat one step further (it «slides off the bank» into the fog; the fixture's plan note says they cast off) before Bess's two options and the choice chips. The stage expected the turn to end at «…at the quay, at you. What do you do?».
- **Out-of-game text** is taken out of the prose and shown under it as a grey, labelled «Out of game» line.

## Part 4 — proof (≤ $1) — pass; turn 7 partial
- **Real-model proofs** (`docs/runs/fix-play-1/proof/`): turn 7 (partial, above), turn 8 (15-cont pass), and the Part 1 retry path. Before the refusal, the outcome stayed untold even after the ask (`d-tr-before-refusal.json`). After it, the DM wrote after the card «The failed search stands: by lantern light in this fog the ground near the gap tells you nothing more than the empty space itself.» It was told, so no interface line, and the «Outcome:» line mirrors it (`d-tr.json`).
- **Found by the first full suite run** (4 older tests failed; all four now pass, and the fixes are in the loop, not only in the tests):
  - The request that answers the refused `finish_turn` ran at the lighter continuation depth. That undid fix run A3 («narrate the outcome» thinks at the turn's own depth). Now the refusal counts as that ask (0eb3399f).
  - A records retry in the same round as the refused finish said «no more narration text», right after the refusal asked for the text, and the model obeys the last note. The note now asks for the outcome too (e249ccc9).
  - «Рэй уходит под удар» (he ducks under the oar) was read as untold, which cost a player's moment. Evasion verbs are now outcome words: EN ducks / sidesteps / evades / goes wide / slips under, RU уходит под / уходит от / уворачивается / пригибается / ныряет под (e249ccc9).
- **The interface-line case on the game screen.**
  - The stand-in DM gains one hook: «[stand-in: untold roll by <name>]» in the player's words makes it roll for that character and tell nothing after the card. A PGlite test plays that turn through the real loop: the card waits for the die, the first `finish_turn` is refused, the second is accepted and the card is marked.
  - `tests/game-screen-headless.test.mjs` now plays that turn on a sandbox and asserts the line under the card. In this container it skips: there is no Docker daemon, so no sandbox.
  - To check the rendering here anyway, the synthetic turn preview gained an untold card, a ruled card with its «Outcome:» line, and the game screen's timeline with an out-of-game note. `scripts/engine/fix-play-1-check.mjs` checks them headless on a production build: **10 of 10 pass**: the line on the card and in the timeline, none on a told card, the ruling's three lines, «Outcome:», the out-of-game note under the prose, Russian, a phone, no page errors and nothing sent off the server. In the preview the timeline's card sits above the prose only because the synthetic turn carries no text position for it (`docs/runs/fix-play-1/checks/`).
- **Gates on the final code** (096f6a74; every process with the APP_* and *_KEY variables removed, no `.env.local`):
  - `pnpm typecheck`: pass.
  - `eslint . --max-warnings 0`: 0 errors, 0 warnings.
  - `node --test --test-concurrency=2 tests/*.test.mjs`: **3,371 tests — 3,343 pass, 0 fail, 28 skipped** (30 min). The skips: 26 HTTP tests that need `PREVIEW_URL`, 1 opt-in live Supabase test, and the Game-screen test that needs a sandbox.
  - `pnpm build`: pass.
  - `scripts/engine/fix-play-1-check.mjs` on that build (`next start` on 127.0.0.1:3118, `LIVE2D_ENGINE_PREVIEW=1`): 10 of 10.

## Needs the owner — answered in the main room
1. **The play-2b hotfix is not merged.** `origin/claude/play-2b-hotfix` also changes `src/components/live2d/engine/*`, beyond live2d-gl and the place lifecycle, so the stage rule kept it out. Merge it in its own step, or tell me it is safe to fold in.
2. **Variant (f) did not run: its text never arrived.** The message had the placeholder «<их текст>» where the instruction should be. The harness is ready: paste the text and I put it in `scripts/eval/fixtures/fix-play-1-variant-f.txt` (it refuses a placeholder). Four turns cost about $1.
3. **About $0.6 more to finish Part 3:** (d) on t5 and tc (about $0.55) plus the Haiku scoring pass over all records (about $0.01). Part 3 stopped at $4.08 of its $4.
4. **Your «Five» voice samples are not in this environment.** Re-read them against the new switch. A sample that is dialect gets `register: dialect`, or is treated as dialect automatically when it carries two or more dialect marks, and then travels only with «Period British» on. **A sample that is both voice and dialect needs your call:** keep it under the switch, or split it into a plain voice line and a dialect line.
5. **A ruling whose cost is not clearly a resource.** Turn 8's cost is «a minute standing still; the constable keeps walking»: time and exposure, not a spell slot or coin. By the rule it was rolled without a question. Confirm that time and exposure are not resources, or name the costs that should ask.
6. **The DM tells its findings before it rolls and puts the card last** (all 10 roll turns of Part 3). The refusal repairs this after the fact. One layer-1 sentence («roll first, then tell what the roll found») is a candidate for the next stage.
7. **Turn 7 slid one beat past the boat.** Either that counts as stopping at the threshold, or the rule gains «what appears does not act further until the hero answers». That needs about $0.3 to re-prove.
8. **The told outcome after the refusal can read like a verdict** («The failed search stands: …»). The hint asks for one plain sentence («nothing more turns up»). A style note for the next stage.
9. **A turn can now carry two short asks**: the refusal, and then the loop's own «narrate the outcome». It is a cheap continuation each time, recorded in the turn's diagnostics.
10. **The yes / no chip of a resource question writes into the action box rather than sending at once.** Confirm that is how you want it.
11. **(b) as specified still carries the companion's terse profile** through the Character Model. A cleaner (b) would also drop speech from the Character Model; ask if you want it measured.
12. **Bess's tic «turns the lock key on its cord»** appears in almost every turn of hers. The rule is «a tic at most once a scene», and the leak checker flagged it once as a suspected leak. No change was made.
13. **Run the Game-screen test on your sandbox:** `node scripts/sandbox-start.mjs --fake`, then `GAME_SCREEN_URL=http://127.0.0.1:3100 node --test tests/game-screen-headless.test.mjs`. It writes two throwaway «Headless check …» campaigns, and one turn in the second, to the sandbox only.
