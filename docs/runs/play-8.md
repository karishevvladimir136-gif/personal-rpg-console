# Play 8 · What changed while you were away

[Tested application](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/e2d4c18f667dc3459715454309255381b6ee79c4) on `astra/second-shift`. [Previous ferry trial](play-7-ferry.md) · [New profile and failures](../../tests/play-8-profile.test.mjs) · [Three returns](../../scripts/eval/long-return.mjs) · [Two station campaigns](../../scripts/eval/station-watch.mjs)

## What a player can notice

In the ferry test, asking for a second opinion now leaves you where you stood. A loan gives the borrower temporary custody. An old gift can prompt its recipient to recall something you said when you gave it. If someone else was away, asking that person for the same story should give a different conversation. A courier can finish work while you are up the river. Returning to a familiar landing may tell you which crew came through before you ask anyone.

## Evidence from the test campaigns

| Exercise | What was varied | What survived |
|---|---|---|
| [River survey](play-8/river.json), Russian | One real save after nine decisions. Change only the dispatch order on decision ten. Leave on eleven and return on one hundred. | Three different public arrivals. The ferry operator still owns exactly one copper gull. Every clock reads 944 minutes. Both layouts recover what she heard even with story blocks removed. |
| [Beacon mystery and ice-tug salvage](play-8/station.json), English | A Full and a Compact single DM, 100 decisions each. Restore after returning and read each campaign through both layouts without story blocks. | In all four writer and reader pairs, the listener's card supplies the token's origin and the bystander's does not. A guarded relationship, a duty and a tentative inference remain distinct. |
| [Player decisions](../../tests/dm-loop-player-agency.test.mjs) | Reproduce the travel error at the ferry, interrupt a wait and retry, refuse a job or a payment. | The player stays put in single and split turns. A ten-minute wait interrupted after three leaves seven minutes to decide about. Taking the quay watch is distinguished from watching the quay. |
| [Combat](../../tests/play-8-combat-pages.test.mjs) | Movement, transfer, a reaction and a dropped connection. | The scripted fight closes in nine responses under a ten-response limit. A pending player reaction survives replay. |

Five paths reach decision 100. They share the first nine river decisions, so the counted exercises commit 9 + 3 × 91 + 2 × 100 = 482 player operations. The two station missions use the same timing harness. These are deliberately controlled histories with repeated observations. All campaign choices, tools and text come from fixtures. No live providers, player data or owner installation were involved.

### Could a reader reconstruct decision ten?

One fresh AI reader had no project history or access to the answer key. It received a list of possible dispatch orders and three permuted, saved arrival texts. Repeated answers and uncertainty were allowed. The second scripted response on arrival composes public prose from the first movement receipt's visible signs. It reads neither the answer nor the remembered order. The fixture checks this prose against the actual stream, returned result and stored narration.

| Label | Public evidence at the landing | Reader inferred | Actual order | Confidence |
|---|---|---|---|---|
| Omega | Blue postal jackets drying behind the fence | Divert gardeners | Divert gardeners | Medium |
| Lyra | Pears in crates, wasps | Divert postal crew | Divert postal crew | Low |
| Cedar | Jackets and pears | Keep both routes | Keep both routes | Medium |

The reader matched all three on its first attempt. It rightly questioned whether the pears belonged to these gardeners and whether an unseen crew might also have arrived. Treat this as a small test of whether a consequence is legible. A stronger future version could tie the crates to an earlier, distinctive grower’s mark and compare with an unchanged landing. Live prose, recall by a human and subtle consequences remain open.

## Try it on a disposable campaign

1. Use Node 24, pnpm 11.25.0, the frozen lockfile and a separate database. The new forward migration is [202612190101_astra_compact_pin.sql](../../supabase/migrations/202612190101_astra_compact_pin.sql) after the 126 files in Play 7. It allows a low-effort execution pin without changing old turns, saves, campaign selections or role permissions.
2. For a free exercise run the two scripts below. For a UI walkthrough with a stand-in, use the [sandbox](../SANDBOX.md) on port 3100. Existing tables keep their DM. The standard writer and its bookkeeper still work. Compact prompts alone are available through `RPG_DM_COMPACT_SINGLE=1`.
3. For an explicitly funded, isolated live pilot, configure the server's `OPENROUTER_API_KEY` and put one existing single-DM `dm-loop-v1` campaign UUID into `RPG_DM_ASTRA_COMPACT_CAMPAIGN`. Use the server environment, never a client variable. Restart the test server. Only that table's foreground DM is routed to `openai/gpt-6.3-astra` through OpenRouter, with low reasoning and a 3,000-token limit per response. The companion council keeps its own prompt. Split turns, the previous runtime, preparation, session summaries, feedback, pictures and other background services keep their own routing and may require separate keys. The pilot is off by default. Finish any outstanding decision before removing the campaign UUID. A disabled route will refuse a pending pilot call instead of silently changing providers.
4. Give a present NPC a token and tell them its origin in one directly addressed line. Move away, speak to a stranger, save and return. Ask both people about it. Ask for an objection from someone out of earshot. Confirm the party stays still. Try explicitly walking back. Ask for ten minutes of watching and distinguish a harmless sound from a warning inviting a decision.
5. In the owner panel inspect the turn prices, request count, duration and cache share. The table covers up to twenty committed game or companion turns. Each share is the fraction of input tokens read from cache across that entire turn. A dash represents missing data. A nonzero amount smaller than a cent is visible. The sum covers the displayed turns with recorded prices. Check the account separately. Failed attempts without a usage response, pre-game generation and separate jobs may be absent.

## Mechanisms and boundaries

- Compact joins Full in providing immediate access to beliefs, current concerns, obligations, relationships and cue-linked episodes during ordinary play. Compact keeps deep edits behind a state query. The accepted item transfer and the witness memory share a transaction. In solo play the recipient can hear a short, unambiguous quote at handoff. An absent bystander and the DM's private reason are excluded. Unclear speech is left for explicit recording. A crowded card can require folding. Accepted custody is never undone to free a memory slot. Loans are checked against the narration once, and returning the item restores custody.
- The DM can act on gratitude, a hurt, an obligation or a changed belief. Personal cues rank the person's own evidence and keep heard, seen and inferred evidence distinct. A direct question narrows the private cards. Council history requires a shared audience. Ordinary refereeing retains world facts and public narration, so this is not a proof against arbitrary disclosure by a model.
- Local plans can carry a short visible `returnSign` for a predictable independent step. A valid, uncontested deadline crossed while away records a completed step. The person can change their mind or have the plan cancelled before it lands. On return at most three local signs appear for the DM. A used sign can be retired. This neither creates a public discovery nor moves property or money. The fourth or later sign can surface once space opens. At most four automatic steps settle on one time receipt. A missed, disputed or simultaneous deadline stays with the referee.
- English and Russian guards reject specific unauthorized movement, charges, time, item actions and commitments. The guards use the player’s literal input and accepted evidence. Dialogue generated by the DM cannot grant consent. They do not classify all language. Rejected records do not invalidate unrelated accepted operations. A separate correction can clarify a conflicting claim already streamed. Pending combat reactions block the remainder of a batch and its retry from choosing an answer. Explicit opening and handoff cues load the relevant battle tools earlier.
- The router requests a single upstream and disables fallback and automatic network retries. The operation keeps its profile across a lost first answer. A model session uses a campaign-scoped opaque key. Repeated leading instructions, definitions and a stepped block of history can be reused. Dynamic information stays after that block. The router adapter uses the reported charge, including a true zero. It rejects a missing charge before accepting new model tools. Cache hits, real price and latency require provider measurements.

## How to reproduce

```sh
pnpm install --frozen-lockfile
node --test --test-concurrency=2 tests/play-8-*.test.mjs tests/dm-loop-player-agency.test.mjs tests/astra-return-traces.test.mjs
node scripts/eval/long-return.mjs
node scripts/eval/station-watch.mjs
```

Both long exercises accept `--quick` for a shorter wiring check. The long runs use invented material and scripted providers. The fixture compares the stream, returned or stored narration, accepted receipts, private state, ownership, elapsed time and restored context. The two layouts are inspected with story blocks excluded. Neither script calls a paid service. These are controlled endurance checks. Repeated surveying and instrument readings deliberately stress persistence and time. They cannot evaluate dramatic variety, actual tool selection by a live model or human enjoyment.

## Why revisit the gift

The original ablation gave both readers the compact save. In its own campaign the full DM had recorded an explicit heard episode on decision four. The compact DM had retained the transfer and an incomplete reason. Their failures on the compact save did not establish that the full reader would have failed on its own save. The new station test checks both readers on each type of save. Prior evidence on real prose, cost and latency belongs to the earlier revision.

## Verification and next step

- Node 24.24.0, pnpm 11.25.0, checkout with history and `pnpm install --frozen-lockfile`. Type checking, ESLint, the production Next.js build and the solo and company researcher smoke runs passed. Each smoke run used its own offline stand-in.
- The initial `pnpm test` ran during development. It reported 3,920 passes, 23 failures over 20 files and 30 skips. Several workers exited under memory pressure. Other failures exposed obsolete service stubs and source checks, an old migration count and the ambiguous English word “watch”. All failing files were included in a lower-concurrency rerun. The split-writer test then exposed another old source check, replaced with a routing assertion and actual split and single selections. The final [28-file list](play-8/recheck.txt) includes every previously failing file and all new test files. Run `node --test --test-concurrency=3 $(cat docs/runs/play-8/recheck.txt)` to reproduce it. All 168 tests in this batch passed. An overlapping seven-file check of the turn loop, rolls, transport and split campaign path passed all 56 tests. These runs overlap. The whole suite did not run cleanly in a single invocation on the final commit.
- A headless Chromium check of the actual turn-cost component rendered with synthetic data passed in English and Russian at 375 and 1,200 pixels. It checked missing and small prices, cache and page overflow. The full authenticated console was outside this check. After fetching the two historical town refs, the 11 tests in `tests/engine-town-0.test.mjs` passed, covering two earlier skips. Docker was unavailable for the isolated server. The remaining 28 skips need a preview server, the full game screen or disposable Supabase credentials.
- Two intercepted requests had 32,068 identical UTF-8 bytes across their tools and first three system messages. This measures prefix stability only. The adapter verifies the model, upstream provider and usage. A dropped connection after a validated usage record preserves the cost. A manual retry resumes the same pending answer after a missing key or HTTP 402. In the fixture, two billed responses and one confirmed die survived failure and recovery exactly once. A missing usage response still leaves an unknown amount. A refusal or malformed response cannot execute that response’s tools.
- Next, run the two long scripts again after changing memory or pin behavior. On a separately funded live disposable table, verify the upstream stream format, reported cache hits and charges, first-word latency, unprompted recording of a loan, observer knowledge and the original gift without story blocks. Compare prose and pacing blind with a human reader before expanding the optional route. The earlier budget covered Play 7. This stage made no paid provider requests and left default model selections alone.
