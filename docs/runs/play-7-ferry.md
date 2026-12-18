# Play 7 · Ferry sessions with Astra

18 December 2026 · [Tested code](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/2608ad24ef99ef86cae1ffa16d96d39cbc3e0bc6) · [Previous three-turn trial](play-7-astra-cost.md)

**Recommendation.** Keep compact as the preferred opt-in for the next single-DM pilot. In one Russian scenario compact followed the chosen pace better, its character voices held up, and its replies cost less. Full was faster and better at recording an incidental loan. Keep both settings available. This study makes no change to default settings, routing, installation or schema.

| Measure | Full | Compact |
|---|---:|---:|
| Completed main decisions | 50 | 50 |
| USD, successful sequences | 17.3884960 | 7.8148088 |
| USD per completed decision | 0.34777 | 0.15630 |
| Metered calls, successful sequences | 52 | 120 |
| Median summed provider time per decision | 4.557 s | 5.039 s |
| 90th percentile, nearest rank | 6.251 s | 9.353 s |
| Input tokens, including repeated reads | 1,753,568 | 1,550,594 |
| Cache read tokens | 65,320 | 841,397 |
| Output tokens | 12,005 | 9,675 |
| Public words per turn, split by whitespace | 36.8 | 47.9 |
| Replies ending with a question mark | 20 | 7 |
| Total cost of the ten same-history replies, USD | 3.5186288 | 1.3590212 |

The main-route difference is 55.1% on successful sequences and 52.8% with the metered part of the interruption charged to compact. Even allocating the entire unverified provision to compact would leave a difference of 44.1%. On the ten common histories the difference is 61.4%. Full prices for those ten replies are already in the full route. The larger compact cache share, different generated tool choices and divergent routes all affect spend. The compact finale cost USD 0.4100164 on the completed attempt alone, more than full on that particular action.

## Interruption and accounting

On the original compact final decision, four metered replies were followed by HTTP 520 without a usage record. The unfinished operation is excluded from successful decisions. A fresh disposable table replayed the first 49 saved narrations and recorded commands without paid requests, resolving old UUIDs by name. Each step required equal saved narration, accepted operation names in order and the same location, minute, items, ownership, storage check, character list, quest/payment and wallet projection. This is a reconstruction, with new IDs and request boundaries. It is not a transparent resume of an identical provider session. After the additional checks a new request completed the original leave action. All 100 final main responses ended with an accepted finish call, matched engine output after trimming outer whitespace and matched the stored readback. The same was true of text readback for all 16 additional responses. Both completed routes restored the save from decision 25 with no differing fixture dump groups.

| Metered component | Requests | USD |
|---|---:|---:|
| Full and compact completed routes | 172 | 25.2033048 |
| Additional same-history alternatives | 19 | 1.3590212 |
| Two extra payment branches | 15 | 1.8286708 |
| Metered responses before interruption | 4 | 0.3956480 |
| Subtotal before memory tests | 210 | 28.7866448 |

All 210 metered responses returned the exact model ID. The reported costs reconcile to within USD 0.0000001 per request at the observed per-million rates of 8 for ordinary input, 10 for cache writes, 0.4 for cache reads and 40 for output. The interrupted request has no known debit. Its conservative reserve was USD 1.51596, giving USD 30.3026048 including the reserve against the additional USD 40 ceiling. This is usage evidence rather than a reconciliation of the owner's balance. No campaign generation or background billing is included.

## Payment follow-up

Starting with the reconstructed compact world after 49, two isolated branches used the same three additional player actions. Inspect the remaining cable and fittings with a borrowed mirror, report the result and accept payment, then demand a second payment. Both completed the quest once and the wallet sequence in each was 0, 7, 7. The DMs refused the second request in character. The separate scripted engine check actually issued a duplicate claim. Both branches were rolled back and the fixture dump hashes matched before the original ending.

Full saved the operator's pocket mirror and the temporary loan and later asked for it back. Compact described using the mirror but left no item record. Compact also used 28 minutes for inspection and travel together, tried to move with zero minutes and corrected the rejected move to one minute. Full spent 20 minutes. Consistent money does not imply consistent state. Recheck borrowed objects, implicit travel and inclusive time accounting before broader use.

## What was tested

The test used the single-DM gameplay loop on synthetic Russian PGlite campaigns. Both settings ran on the same application code. The test-only adapter sent actual requests to OpenRouter using `openai/gpt-6.3-astra`, low reasoning, at most 3,000 output tokens per request, no fallback. A schema-compatible settings pin provided the tool contracts. The returned model ID, request counts, costs and time come from provider replies. Both treatments used separate system blocks and the same additional instruction to run the game in Russian in at most 110 words per decision. No real player data, personal campaigns or UI traffic participated. The history includes the full saved play available through the regular loop and the fixture's scripted memory summarizer. These runs test recall while past text can still be in context. They do not test recall after history eviction.

A mechanic named Vera visits a ferry at 08:00. The operator promises seven coins for inspecting the ferry and giving an oral report even if the ferry is unsafe. A cashier out of earshot must not know the women's private signal. A loose rivet is visible through inspection. Vera starts with a notebook and a copper gull pin. The scripted player gifts the pin, later falsely assumes it is still in her pocket, tests the signal with two people, changes the password, checks whether a job was paid, declines to buy a ticket and leaves alone. The player messages are fixed. They sometimes bypass a question from the DM. This tests how the DM handles interruption and deliberate changes of subject and cannot substitute for adaptive play with a person.

The two routes evolved independently. At decisions 4, 9, 17, 24, 31, 34, 37, 45, 47 and 50 of the full route, an extra compact answer ran inside a transaction. After rolling it back we checked a hash of the fixture dump including the saved scenes, entities, items, storage, quests, locations, runtime, DM state, turns and encounters. All ten checks matched. Then the same player message ran on the full route. The branch answers were not fed into the full history. These comparisons control for prior world state, with fresh request IDs and non-deterministic model sampling. They follow the full history only, with the compact alternative always executed first. Do not treat them as independent adventures.

Three AI readers each got the same ten pairs in separately shuffled A/B order, five A positions per setting, with two previous exchanges for context, without labels or cost. Each read from one perspective. Two additional AI readers evaluated the continuous first 49 turns blind. The scores are correlated editorial judgments, not a human panel or a statistical equivalence test. The older three passages are development examples and include a change to the verdict check. They are excluded from the new ballot.

## Editorial and gameplay findings

| Blind criterion | Full preferred | Compact preferred | Ties | Full score | Compact score |
|---|---:|---:|---:|---:|---:|
| Russian prose and dialogue | 5 | 4 | 1 | 41/50 | 40/50 |
| Player intent and follow-through | 0 | 6 | 4 | 44/50 | 50/50 |
| Character and world response | 3 | 5 | 2 | 42/50 | 45/50 |
| Preferences | 8 | 15 | 7 | | |

The two continuous readers preferred compact. The editor rated the prose itself 4/5 in both early and late sections for both treatments. The average of prose, dialogue, variety, world detail and character scores went from 4.6 to 4.2 in compact and 4.2 to 4.0 in full, comparing 1–15 with 35–49. Both grew more repetitive. The compact cashier contrasting his wool socks with the operator's bare feet told us something about both people. The full version's early mention of a woman with two baskets paid off when a woman appeared on the road at the end.

- At 9 the cashier did not know the women's private response. At 24 the operator remembered the first password from 3. After the change at 26 she gave the replacement at 45. Both independent routes passed. Both refused the player's false premise at 17 and preserved the pin with the operator through 47, with a single copy and matching storage.
- At 6, 19 and 40 the compact route honored 5, 10 and 15 minutes of observation. The last also included four minutes walking. Full paused at a sound after half a minute, after one minute and on arrival. It asked whether to continue twice at 40–41. An interruption can be justified when a meaningful choice arises. Here the original durations were never completed. Neither version consistently advanced time for conversations.
- In the independent routes the full version played a brake test and the compact one halted before starting because the cable and fastenings still needed inspection. In the compact DM's own contract at 1–2 these checks had always been included. In full, a follow-up question about the test became an additional requirement for payment by 33 and 42. Both wallets were empty at 34, so the player's second-payment line there did not test duplicate payout. The operator's separate promise to relay a warning is not evidence that the cashier has heard it.
- Nine of ten same-history pairs matched the tracked minute, location, items/holders, character names and HP, quest status and paid flag and wallet projection. At 31 compact implicitly walked Vera back to the operator for three minutes and gave a substantive objection. Full let the player choose to walk or call out. All three readers preferred the compact reply, but this movement cost agency. A prompt adjustment should distinguish declared travel from travel inferred solely to make a conversation possible.
- Correction to the earlier development comparison. The HP, dice outcomes, rounds, key owner and other selected summary fields agreed. In the actual first melee the final compact run moved Tam from (1,3) to (1,4) where the original had only added cover. The mine recorded different world and character operations. These were not identical mechanical traces. Old and new text also straddled a verdict fix. Do not pool those three pairs with the new controls.

## Independent offline checks

For the 50-decision scripted run the same commands yielded identical tracked states throughout and one seven-coin payment. A second claim was refused. The daybreak save at 25 restored after turn 50 in both modes. The text, inventory, wallets, quest records and fixture dump comparisons passed. The scripted model can emit an action without discovering its schema, so this test alone is insufficient evidence of model tool use.

A separate three-step gate check exercised the provider menus on both schemas and both single-DM profiles. Begin combat in a non-combat scene, transfer a unique tag to Tam, allow a sentry to leave reach, drop the transport after four receipts, retry with the opposing pin offered and repeat the same retry command. Decline the reaction. In each run the original pin and all four receipt IDs survived. The repeated command caused no additional model call or transfer. One tag remained with Tam and the storage matched. Initiative came back to Rowan in round two. Compact went from 11 to 22 tools during setup and from 6 to 22 during the inventory action. This tests deterministic recovery. It was not a paid combat session.

## Removing the previous dialogue

Three extra checkpoints replayed the compact route up to decisions 35, 44 and 46. Each probe ran once on both settings with the original history blocks and once without them. Rollback after each answer preserved the common starting state. Before forwarding a request the test adapter removed all system blocks marked `story` in the cut condition. It kept the current player input, system instructions, world facts, current state and tools. This does not model the production compactor or removal of all other memory channels.

After 35 the cashier was asked about the last person denied a ticket. After 44 the player asked the password question. After 46 the player asked how the gift came into Vera's hands and what the operator did with it. With dialogue both settings gave all three target facts. Dropping 74, 92 and 96 history blocks respectively still left a bicycle reference and the new password in other system text. Both settings preserved those two answers. Neither recovered the story that the pin had been change for a first voyage. Both tried recall and still knew who owned the gift. In the full cut answer a separate out-of-game admission was stored in the aside field, so the streamed text differs from the saved narration alone. That response stopped without an explicit finish call. These probes are excluded from the 100 main decisions and the ten blind comparisons.

A follow-up reconstructed 46 turns twice. Both runs omitted the same 96 story blocks at the probe, 19,115 JavaScript string units. In the unaided repeat both versions again failed to give the origin. In the other repeat the fixture inserted one extra accepted note_world fact during decision 4, stating who told whom about the change for a first voyage, where the pin was fastened and that the cashier was out of earshot. Both settings then gave the correct origin and remembered how the operator wore the pin. The fact was available in the surviving prompt. This shows a benefit from making a specific witnessed detail available. It does not show that a DM will select it on its own or that every memory pipeline retains it. Both unaided full gift probes stored an out-of-game aside separately. All 16 memory responses committed and their branches rolled back cleanly.

These 16 additional answers used 34 metered requests for USD 4.0132316. Across every new test in this session 244 metered replies totalled USD 32.7998764. Including the separate USD 1.51596 reserve gives USD 34.3158364. This supersedes the subtotal for the routes and payment checks. The older model and optimization studies are excluded.

Next test an automatic, witness-scoped record for salient transfers in the existing tool path. Verify facts against the player's words, preserve who knows them and check recall once older turns have left context. Retest the loan, the incidental three-minute move and payment terms alongside the ten-request edge. Do not promote a default model or edit the owner's installation on this evidence alone.

## Reproduction and regression

See [original player actions and probe text](play-7-ferry-inputs.json). In a disposable table with the tested code, use the solo DM loop and the Russian campaign fixture. Replay the main list with a save after decision 25. At the listed ten checkpoints test the other setting on a branch before playing the full-route action. Inspect the cashier at 9, timestamps at 6, 19 and 40, the gift at 17 and 47, the password at 24 and 45 and the wallet at 34. Compare the log against the inventory and the reason the job is still open at 49. On two separate branches after compact decision 49 play the three payment actions. For the memory experiment remove only story-marked system blocks before forwarding the chosen probes. Test with and without the extra witnessed note at 4.

On the tested commit, a single `pnpm test` invocation was cancelled at the 40-minute runner limit and is excluded from the totals. The complete 518-file glob then passed in twelve non-overlapping groups under Node 24 with pnpm 11.25.0, a checkout with history, and `pnpm install --frozen-lockfile --ignore-scripts`. Files were sorted under `LC_ALL=C` and assigned by zero-based index modulo 12 to `node --test --test-concurrency=3`. Totals were **4,004 tests, 3,974 passed, 30 skipped, 0 failed and 0 cancelled**. Group sizes were 44, 44 and ten groups of 43. The [previous validation](play-7-astra-cost.md) records type, lint, build and both smoke runs on the same code. No credentials were available to these application tests.

The separately delivered Russian HTML reader was exercised in headless Chrome at 375 and 1,100 pixels. All 50 decisions, ten blind pairs, voting, label reveal, alternate probes, and overflow checks passed. The private evidence export includes synthetic text, receipt summaries, per-response metering and an offline verifier. The verifier passed from a fresh extraction. No change to the installed game, credentials, campaign data, production schema or default settings.