# Second Shift · A player tries the wire

[Read the thirteen turns](play-7/wire.md) · [Earlier acceptance evidence](play-7-acceptance-report.md) · [Starting position](../../scripts/eval/brass-gate.mjs)

**One committed game turn. Twelve more turns by direct exchange. Zero paid requests.** The scene worked well enough to justify a second playthrough. The trial leaves OpenRouter, persistence after a disconnect and the quality of a full session in the app unverified.

## What happened

Lada asked two people to lift a sagging iron gate together so she could slide the bolt. Neither man knew who was on the other side. Once through, the younger-looking man asked the foreman if he had seen his six-year-old son. The foreman answered “Dad, I'm here.” The player's next move was to take the weight of the gate so he could let go.

The family connection and the different passage of time belonged to the authored premise. The sagging gate, the way the pair opened it, the red hat, the scar and the player's decision to free the foreman's hands arose during play. That distinction matters when judging the DM.

| Turns | What the player learned or did | What the trial tells us |
|---|---|---|
| 1–3 | Sent two tugs, paused and sent three. Someone repeated the timing. Marked a way out in chalk. | A small experiment gave the player a reason to question the foreman's account. The first repeat came through the game. |
| 4–7 | Used a lamp to signal the current shift, read a ventilation plan and repurposed a removable panel as a bridge for the stretcher. | The DM let the party bypass the pump. The old shift and the present six remained distinct. |
| 8–9 | Checked the draught with a candle and asked the stranger to push a copper tube through the bars. | A visible change in speed gave the player evidence before anyone stepped through. The borrowed lamp went out when its owner reached safety. |
| 10–11 | The DM rolled a 3 against 10 outside the app. A minute passed. The player relieved pressure on the hinge instead of attempting the same roll again. | The setback gave the player a mechanical problem with a different solution. The foreman learned the stranger's identity in person. |
| 12–13 | Sent the evacuees toward the original chalk mark and called both rolls. | The two groups accounted for 6 + 23 people. The foreman offered 6 × 8 coins. The player never collected them. No inventory or reward write is implied. |

## What to challenge next

1. **Keep the inscription stable.** Turn 7 puts Daro in the first row. Turn 13 reads his name at the final line. Preserve the name's position and let the player distinguish the weathered memorial from the six current lamps at first sight. Keep the raw dialogue intact.
2. **Make the water legible.** The player could see the water rising but could not estimate the risk of pausing. On the next run, let the player compare a repeatable mark and elapsed time with the height of the exit. Do not reveal the hidden clock.
3. **Test the foreman's reaction.** He barely questioned the unexpected signal. He eventually met Daro at the gate. That ending cannot establish whether he would keep an unheard name private. In a fresh trial, report only the count, ask what he heard and check the public record before revealing any name.
4. **Keep the easy exit.** Try the pump before descending. Check whether the original reward can be claimed exactly once without accepting any further work.

## Scope and evidence

The application revision was [d0f3d34c](https://github.com/karishevvladimir136-gif/personal-rpg-console/commit/d0f3d34c9af7e4bb7c8304d2beb29c81d1066480). Two independent ChatGPT agents played in Russian. Only the DM had the private situation. The synthetic opening and preparation were written before play. Neither agent had a sequence of future actions.

A temporary local adapter relayed the first request from `runDmLoopTurn` to the DM using the Anthropic tool schema. The adapter's provider labels identify the schema only. The public relay forwarded narration only after commit and creation of a manual save on disposable PGlite. The player received the first answer, with no roll, and the DM received the next context with the intake known and the signal thread open. DNS lookup for `openrouter.ai` failed before any authenticated call. The local Windows session then disconnected before the second answer could be confirmed. The dialogue was recovered from the participants. The original database was in memory. No restore, browser session, independent raw trace comparison or later game writes were verified. No migrations or changes to the installed game.

## Repeat with OpenRouter

The new [command-line trial](../../scripts/eval/openrouter-table.mjs) creates a fresh disposable mine. It uses the app's single-narrator DM loop. The proposed writer is Claude Opus 5.5 via OpenRouter with Anthropic routing and no provider fallback. The earlier agent dialogue is never included in the model context.

From a separate checkout of this branch with Node 24 and the pinned dependencies, first run the offline tests.

```sh
node --experimental-transform-types --test tests/openrouter-table.test.mjs
```

For a paid session only, the following example uses an estimated USD 3 session limit. The file argument points to an existing local file with an OpenRouter key. Omit it when the key is already in the process environment. Do not copy a key into the checkout or command line.

```sh
node --experimental-transform-types scripts/eval/openrouter-table.mjs --go --cap 3 --env-file /path/to/existing/.env.local
```

Enter one action per line. Use `/roll` for a requested check, `/continue` to acknowledge a recorded roll, and `/quit` to end the session. The world disappears on exit. The session limit applies to one process. The guard reserves each request using local price assumptions, 8,192 output tokens at most and a conservative input estimate. It stops before a request that does not fit. It also stops on unresolved usage, a wrong model or a transport error. A large prompt can exhaust a small allowance before the first call. The displayed estimate includes outstanding reservations. Only the provider can enforce the actual bill.

**Verification of this addition.** The starting campaign ran in the first turn. Five offline guard cases passed in an isolated JavaScript runtime with substitutes for Node and HTTP primitives. They cover opt-in, key selection with synthetic values, reservations, route rejection and failure handling. The sixth case exercises the game in Node. The disconnected host prevented running the Node test suite, lint, build, smoke tests and a provider session on this addition. The earlier acceptance counts apply only to their recorded revision. Run the offline command above first when the host returns.
