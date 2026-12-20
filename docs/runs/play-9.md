# Play 9 · City of Two Voices

19 December 2026 · Los Angeles

[Live application](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/51e9ae09850f40380e63e14c4ddb5a051984b501) · [Candidate after replay](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/9b914d14ec3abb0b95232d91abc2a20daf927daa) · [Player script](../../scripts/eval/play-9-player.mjs) · [Previous baseline](play-8.md)

## Decision

Keep Astra Compact as the opt-in solo candidate. The best evidence here is a delayed consequence. A worker with no fish of her own had lost a night's earnings. More than seventy decisions after her introduction, the hearing recognized that category of loss and recorded eight copper for her work. Her payment is still pending. The session also exposed brittle travel boundaries, a line of stage direction on screen, a missed appointment and an increasing marginal price. Keep the existing installation and model defaults unchanged. No new migration since 127.

## What ran

A single foreground DM, OpenRouter `openai/gpt-6.3-astra`, low effort, Compact, provider pinned to OpenAI. An invented Russian game started in disposable PGlite at 08:00 on day one. A script chose the hero's words and answered checks. Some branches read the latest four public replies. The DM supplied the actual story, tools and NPC decisions. No human played, no second model ran the player and there was no Full comparison in this session.

The first 150 choices, 30 optional choices and two responses to checks reached 21:00 on day one. A wait at decision 130 had stopped at news of the missing key. Some planned prompts then ran before their intended event. After seeing that failure, we added an exploratory continuation of 18 choices that also reads the visible clock. It asked for an explicit time skip, attended the hearing and listened through the recess. Only the test player and target changed in the disposable checkout. The application, provider, checkpoint history, spending ledger, 200-turn ceiling and 500-request ceiling stayed fixed. The extra choices are outside the literary ballot. Day four at 10:01 is 74 hours and one minute after opening. There was one large skip, no battle and no evidence for a campaign spanning weeks.

## Accounting and continuity

| Player decisions | Committed turns | Calls | Input tokens | Cached share | USD | Median turn | Median first word |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1–50 | 51 | 132 | 1,752,693 | 57.5% | 8.2890164 | 6.19 s | 3.50 s |
| 51–100 | 50 | 118 | 2,488,747 | 54.5% | 12.2659028 | 7.19 s | 2.97 s |
| 101–150 | 50 | 112 | 3,206,139 | 53.9% | 15.8863788 | 8.63 s | 3.52 s |
| 151–198 | 49 | 105 | 3,854,969 | 52.5% | 19.5531096 | 9.28 s | 3.47 s |
| Total | 200 | 467 | 11,302,548 | 54.1% | 55.9944076 | 7.96 s | 3.42 s |

Each entry in the dispatch ledger matched the provider price stored on that turn, in billionths of a dollar. All 467 calls have a price. No pending reservation. Two earlier costs were USD 0.074664 for an aborted first attempt and USD 0.000912 for a short metadata probe. The total is **USD 56.0699836 of 60**, leaving USD 3.9300164. These are OpenRouter response charges. They do not include hosting or automation minutes. The previous comparison budget is separate. Before sending, the harness checks model pricing, reserves a conservative bound and stops on an uncertain bill.

At a constant 50 turns per group, spend was USD 8.1131, 12.1823, 15.7797 and 19.9193. The last group cost 2.46 times the first even with fewer calls. The prompt grew. Narrative content, cache reads and tool use also varied. Median full turn includes calls, rule execution and commit. First word is the first available provider timing in the turn. The 90th percentile of turn duration was 11.24 s.

The same private database and billing log resumed at 5, 50, 100, 150 and 180. The final history retained the earlier prefixes. For all **200/200** operations, concatenated public text deltas, returned narration and saved narration agreed after trimming. This measures fidelity. A visible error can agree across all three. There were 382 tool receipts, including 20 refusals. A refusal may be a useful rule enforcement, a malformed argument or a redundant action.

## Walkthrough and counterchecks

Numbers below are player decisions. The roll replies share their decision's number.

- **4 → 14 → 19 → 102.** Lida gave her sister a copper cherry with a private history. An outsider said the gift was news to him. The DM declined to put it back in Lida's pocket on a false premise. On a later private question Nika remembered both the father's buckle and a rescue from icy water. The gift stayed with her at the end. On 148 Nika separately recorded what Lida said about leaving home seven years earlier.
- **23 → 28 and 82 → 88.** The hearing tube and the bowls completed two different loans. The item receipts show the holder changes and return. Failed checks at 32 and 160 cost Lida her prospective wages and later a bed for the night. The player jumped to morning at 161. The DM kept it evening.
- **17 → 44 → 100.** An offscreen book search matured during travel. Repeated attempts to close it at a distance failed. Two bookmarks appeared on the return. At 100, Nika was seated in the prose but missing in the room state. At 101 the DM registered her before the successful memory reply.
- **90 and 156.** The saved engine notices say the hero remained in place. At 90 the prose had already started walking toward the dike. Travel succeeded on the next explicit choice. At 156 the prose already respected the refusal. Both notices are separate from the DM paragraphs in the reader.
- **123 → 126 → 186.** A meta direction appeared before a worker spoke. Later the hearing officer remembered having seen the second scrape without hearing it and questioned how well a quiet test generalized to a loud bell. The hearing also preserved the distinction between counting sounds and locating them.
- **182 → 195.** The skip advanced 598 and 2,926 minutes around a refused move. The promised breakfast passed without a player decision. The hearing opened on schedule. The lasting fact `hearing_recess` records the worker's lost earnings, no grounds to charge Nika, her continued role, an authorized tower inspection and a further hearing. Compensation, responsibility for the alarm and the source of the sound remain open. The offer of one casting was never a signed contract. The promise to remain until the hearing ends stayed open.

### Test without story text

We restored the actual save after decision 100. Removing all 204 story blocks left neither origin detail in a direct question to Nika in either Full or Compact. Her card still held the facts. Adding only Nika to the room in an isolated copy restored both details in each mode. With Nika and Darya both present, directly addressing Nika included both details and addressing Darya included neither. Ambiguous or absent speakers can fall back to a group context. This is a prompt-assembly test. It cannot prove confidentiality of every generated response or isolate which source the live DM used on decision 102.

## Blind reading

Three separate AI readers from the same model family received nine shuffled, unlabeled windows. Starts were fixed before retrieving the 50-decision transcript at 7, 23, 43, 55, 71, 94, 101, 118 and 139. Each window contained three consecutive player decisions with replies. Reading orders differed. The readers saw the words only. On each axis 1 meant a serious problem, 3 competent work and 5 an unusually effective scene.

| Decisions | Russian prose and dialogue | Player intent and limits | Desire to continue |
|---|---:|---:|---:|
| 1–50 | 4.00 | 5.00 | 4.56 |
| 51–100 | 4.00 | 5.00 | 3.44 |
| 101–150 | 3.33 | 4.56 | 3.44 |

All three singled out the sister's early request for the truth. Repeated countdowns, routine checks and formal ownership language drew criticism. There are three distinct windows in each row, nine ratings per cell and no human judges. The later material includes a premature hearing attempt. The sample cannot identify a causal effect of context length or show equivalence with Full. The last 48 decisions were deliberately left unscored.

## Repairs and verification

The first real attempt stopped at an otherwise empty final usage event with a repeated finish reason. The provider adapter now accepts this billing echo and rejects substantive post-finish output. This change was in the live run. The following changes were made separately after seeing the early data.

1. Time receipts separate already settled plan keys from pending work. A local trace gives the model a precise retirement instruction. Private keys stay off the player surface.
2. An accepted arrival with an unambiguous visible known NPC can trigger one private review before finish. A matching tool call must still establish presence. No actor is teleported by text matching. Ambiguous prose is intentionally ignored. A replay of the real decision 100 requested the correct NPC and a control without a move did not.
3. Both presentation paths suppress the exact standalone direction observed at 123, including across chunk boundaries. Quoted words, near matches and ordinary dialogue stay visible. This narrow gate cannot recognize arbitrary paraphrases. A character-by-character replay of all 200 saved replies changed only 123, removed 179 characters including the separator and retained the entire scene that followed.

The three follow-ups have offline evidence. There was no second paid playthrough with those changes. No change was made to the owner's installation or database. The provider key stayed in the isolated job environment. Synthetic checkpoints and raw reader materials are retained privately, separate from the public app.

### Validation

Node 24 and pnpm 11.25.0, frozen lockfile. Full-suite recovery used GitHub Actions after the local runner went offline. The live revision ran 529 test files in six disjoint groups via `node --test --test-concurrency=3`. Of 4,051 cases, 4,022 passed, 28 were skipped and one D1 privacy assertion matched the sentinel digits 7131 inside a random public campaign UUID. The public before/after equality had held. A clean isolated run of the unchanged D1 file passed all three tests. The whole suite was not repeated on the subsequent patches.

The initial two-pass arrival fixture closed a scene without a required fold. Its first finish rejection asked for the fold, so it failed to exercise the presence review. The final fixture supplies the fold and checks the complete receipt order, including the review reason. The focused six tests and the broader 93 tests below passed on `9b914d14ec3abb0b95232d91abc2a20daf927daa`. They overlap. Both quick multi-scene evaluations passed. Type checking, lint, both smoke runs and production build passed on both the played and follow-up revisions.

```sh
node --test --test-concurrency=3 tests/astra-return-traces.test.mjs tests/play-8-*.test.mjs tests/play-9-*.test.mjs tests/dm-loop-*.test.mjs tests/d1-qa-projection.test.mjs
node scripts/eval/long-return.mjs --quick
node scripts/eval/station-watch.mjs --quick
pnpm typecheck
pnpm lint
pnpm smoke:solo
pnpm smoke
pnpm build
```

To exercise the harness offline, use `node scripts/eval/play-9.mjs --dry 5` in a clean checkout without credentials. The checked-in policy ends at 180. The hearing continuation is preserved with the private test run. The disposable synthetic transcript is available to the owner as a standalone Russian reader and an EPUB. Chrome at 375, 430 and 1280 pixels rendered 200 operations, jumped by decision, bookmarked, searched, changed size and theme, showed the engine note and made zero web requests. The initial browser test expected Escape to close a filled search field in one press. The final test used the visible close button. These measurements concern the reader only. No new acceptance run of the installed game UI took place.

### Next reproducible checks

- Restore the exact pre-skip state with the breakfast invitation and a deadline. Ask to skip routine time. Compare an explicit waiver with an ordinary wait. Surface the first meaningful personal appointment before consuming the entire interval and let the player decide whether to keep it.
- Use the same late saves to measure a smaller recent-history window alongside the current context. Preserve direct-speaker cards, outstanding obligations, receipt boundaries and unresolved choices. Require matched recall, a human reading of paired continuations and measured cost before changing a default.
- Replay the conditional travel at 90 and the refusal at 156. Require the paragraph and the actual location to agree. Treat an automatic correction as evidence of a discrepancy even when the stream matched the database.

No further paid run is scheduled.
