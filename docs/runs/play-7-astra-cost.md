# Astra cost per decision on the single-DM path

18 December 2026 · [Starting revision](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/c0949c7f2a2d0376b30ddebe67cd282da61fee5b) · [Tested application](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/2608ad24ef99ef86cae1ffa16d96d39cbc3e0bc6) · [Original comparison](play-7-three-dms.md)

## Result

Three matched decisions went from USD 1.2388644 to USD 0.4133460. The last run averaged USD 0.137782 per decision. The price dropped by 66.6% even as the number of requests rose from 17 to 21 and cumulative provider time went from 44.637 s to 47.348 s. The result concerns a small synthetic replay, with an unusually large proportion of combat. A new tool page, long history or a different cache hit rate can change it.

| Revision | First melee, USD | Second melee, USD | Handoff, USD | Mean, USD | Calls | Input tokens | Seconds |
|---|---:|---:|---:|---:|---:|---:|---:|
| [Original](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/c200835d1eef7363be03718ed1ded275b09f6156) | 0.4784364 | 0.4142508 | 0.3461772 | 0.4129548 | 17 | 553964 | 44.637 |
| [Shorter guidance](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/86c015416d7a0e7765d1c9249ffc3660d2e4fce2) | 0.2484040 | 0.2559776 | 0.1851620 | 0.2298479 | 24 | 383867 | 48.768 |
| [On-demand schemas](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/ea0d380d6a9d5f42790c38d9076afea5cf6c01c5) | 0.1806352 | 0.1650816 | 0.1237208 | 0.1564792 | 20 | 220610 | 43.015 |
| [Active fight](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/9328b027ce18e421413248d9ac3fbd27ea11eec3) | 0.1600196 | 0.3229004 | 0.1236992 | 0.2022064 | 22 | 223422 | 57.797 |
| [Short references](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/57c541d17acc83e440287f56c2b0bc23ea5f21ed) | 0.1493632 | 0.1522996 | 0.1227348 | 0.1414659 | 22 | 204276 | 49.987 |
| [Final](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/2608ad24ef99ef86cae1ffa16d96d39cbc3e0bc6) | 0.1492476 | 0.1410040 | 0.1230944 | 0.1377820 | 21 | 193428 | 47.348 |

The five optimization runs used 109 metered responses for USD 2.603344 in total. Every response identified the requested model. An independent sum for each response using uncached input, cache reads, cache writes and output reconciled all 109 provider prices within USD 0.0000001. Including the prior three-model study (USD 6.5587152), the combined cost was USD 9.1620592. No cost was missing. The original row uses only Astra's three successful decisions from the previous study. The previous six-request abort remains accounted for in the study total. The original comparison and these iterations share the small test set, so this is development evidence with no independent holdout.

## What changed

- Pin an optional compact prompt on first claim in the single-DM loop, retaining the choice on retry. The default is off. The writer/bookkeeper path, companion council, company, pure simulation, literary and custom prompt variants keep their own prompts.
- Keep the world, player text, witnessed knowledge, history, private facts, clocks and item records. Replace the long general role, field reference and examples of turn structure with shorter directions. In an active fight use the short register and leave setup fields off the first menu. Preserve the selected voice examples and campaign guidance.
- Keep all 22 validation definitions on the server. The ordinary scene starts with 11 tool schemas, an existing encounter with six. Each includes query_state. A successful read, including the small time query, makes all 22 available on the next request for the rest of the decision. Cost can rise on expansion. A narration correction alone preserves the menu. Retain constraints, enum values and required fields on the supplied schemas, including properties named description.
- Shorten known UUIDs on the three volatile battlefield blocks and tool responses. Resolve only reference fields, preserving literal text, original record IDs, live local keys and collisions with record names. No new campaign facts are written. The compact mode uses the existing resolver on the turn snapshot.
- Recognize specific unambiguous Russian hit and miss constructions for Latin-script names in the two shared attack checks. Preserve a real request for a missing result. The matching is deliberately conservative and leaves room for undetected paraphrases.

### Why the first attempts fell short

The opening requests of the two original combat decisions cost USD 0.645948 together. In the final fight the corresponding charge was USD 0.172598. The initial inputs fell from 31,543 and 32,361 tokens to 8,055 and 8,786. Saving on the first requests mattered more than the number of calls. Total input across all three decisions includes repeated cache reads, which are cheaper.

1. Shorter guidance cut spend, but the ten-request limit twice left the companion active. HP alone would have missed this defect.
2. On-demand tools returned control to Rowan. The first narration revealed exact enemy HP. The new combat brief explicitly asks for visible effects only. This protection depends on the model following instructions.
3. A correct narrated wound received a second verdict request. The rejected close had widened the tool menu, so the last call missed cache and cost USD 0.171664.
4. With the same menu on corrections, a remaining duplicate cost USD 0.011758. A weapon as the subject of a Russian sentence still needed coverage.
5. Both hero hits were told once. No tool rejection or numerical enemy HP appeared in the final three decisions. Public text, committed narration and the readback matched after trimming the ends. A separate save/restore matched the key and the saved text. The first combat decision used all ten requests, saving the final text without an explicit finish_turn. The second combat decision and the handoff closed explicitly.

## Walkthrough and verification

Use only disposable PGlite tables, the synthetic brass gate and gallery fixtures, and the single-DM path. The adapter selects exactly `openai/gpt-6.3-astra` through OpenRouter with low reasoning, a ceiling of 3,000 output tokens per request and no fallback. The adapter forwards the same tool schema format with omittable optional fields used in the first study, with separate system blocks during optimization. The loop uses an existing settings entry for its schema and pin, so only the provider's returned model ID and usage.cost were used for the comparison. The native console's older Astra entry has a different ID and tariff. The measurements exclude background tasks, campaign generation and UI latency. No personal campaigns were used.

1. Start a fresh fight with Rowan 35 feet from Garrick Vane and Tam by Rowan. Reset the d20 sequence to 14, 4, 11, 7, 15, 8 for each decision, with other dice at the mean rounded down. Close and strike with the longsword while Tam takes cover with the lamp.
2. Offer surrender and strike only if Garrick keeps fighting. In the final run both hero attacks rolled 19 against AC 15. Garrick went from 65 to 58 to 51 HP, Rowan stayed at 24/24 and Tam at 20/20. Rowan was active in rounds two and three. The fight was still open.
3. In a clean mine game give Mokey the brass key permanently while Lada holds the rope. Read the turn back, reload a manual save and check the unique item, its owner, storage and text. In every iteration one key belonged to Mokey.
4. To exercise the request changes offline with Node 24 and the pinned pnpm, use `pnpm install --frozen-lockfile` then `node --test tests/play-7-{compact-single,localized-blows,receipt-guards,outcome-closure}.test.mjs` in Bash. The scripted retry drops the connection after an accepted item creation, resumes with the original pin and verifies a single item and the saved line. An ordinary next decision uses the full menu again.

## Offline validation

- On `57c541d17acc83e440287f56c2b0bc23ea5f21ed`, all 518 test files were run in twelve disjoint groups using Node 24 with `node --test --test-concurrency=3` and application history. There were 3,973 passes, 30 skips and zero failures. Type checks, lint, build and both smoke runs passed. A redundant unsharded `pnpm test` on the earlier first prototype was still running at the checkpoint and is excluded from the totals.
- The final change tightens handling of literal names matching short references, extends the named-weapon wording tests and adds enemy HP to the scene secrecy prompt. On `2608ad24ef99ef86cae1ffa16d96d39cbc3e0bc6`, 20 focused tests passed before the final metered run. A broader check with `node --test --test-concurrency=3 tests/play-7-*.test.mjs tests/*dm-prompt-diet*.test.mjs tests/*fight-feel*.test.mjs` passed 94/94. The two sets overlap. With Node 24 and pnpm 11.25.0, `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm smoke:solo` and `pnpm smoke` all passed on the final revision. The 518-file run predates this final change.
- Measurement used an external temporary runner, with `node --check evaluate.mjs`, `node --experimental-transform-types evaluate.mjs --dry`, then a budget-guarded `--live` run. The dry launch never uses credentials. All paid steps have finished. Timing is a sum of provider requests, with no claim about real-time browser streaming.

The privacy rule for hidden HP is a prompt instruction. The trial did not prove an absolute filter for arbitrary narration. A fight started in mid-scene still uses the scene prompt for that decision. All live combat evidence here uses the single loop. The shared verdict predicates were exercised on both roll and combat receipts. No paid split-role comparison was performed for this change.

## Deployment boundary

For a fresh sandbox server the opt-in is `RPG_DM_COMPACT_SINGLE=1`. Unset it to return new decisions to normal. A pending retry uses its own pin. This flag controls prompt assembly only, with no model selection, installation, database migration or change to the owner's launcher. The native app still needs separate model registration and routing for a production 6.3 deployment. No release recommendation.

Next check a held-out multi-scene replay with an inventory action during combat, an encounter started mid-scene, a player reaction, a long conversation and an interrupted restore. Track a return to the correct actor, premature close, withheld information, text quality, time and cost together. The ten-request edge and the brief's handling of unfamiliar tools need direct testing before promotion.
