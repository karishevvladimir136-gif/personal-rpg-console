# Play 7 follow-up · The chalk line

[Application change](https://github.com/karishevvladimir136-gif/personal-rpg-console/commit/4b61699e1baad614385749f856ea3b650e0b5991) · [Last full verification](play-7-acceptance-report.md) · [Clock tests](../../tests/play-7-deadline.test.mjs) · [Trial that raised the question](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/76e393c2e467480bdfdc5193b9f85dba193df47a/docs/runs/play-7-wire.md)

**Decision** · Keep this change on the trial branch. Use [da0f9dd8](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/da0f9dd89b1f11f72c8af490b0cdc6bbc3ebafd3) when a fully checked baseline is required. Its entire 7,150-file tree is identical to [d0f3d34c on Second shift](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/d0f3d34c9af7e4bb7c8304d2beb29c81d1066480). The application, four migrations, smoke tests, screenshots and acceptance evidence all travel together. The separate OpenRouter experiment on Second shift is outside this branch.

## What to try

Give a surveyor some chalk. Have her mark the rising water, wait one minute, and decide how long she can stay. Then let her persuade the foreman to run the pump briefly and take another reading. The interesting choice is what to do with the time she buys. A player should never need to know a private clock exists.

## Why a whole tick can be wrong

A six-segment threat with five minutes per segment reaches its outcome after thirty active world minutes. The DM could see the pace and completed segments. After four minutes the visible counter on that private page was still zero. Treating six full segments as the time remaining would overstate the safe interval by four minutes.

The per-turn DM page now derives a conditional estimate from the saved cursor. It subtracts elapsed minutes since the last complete segment from the remaining whole segments' duration. Time already bought by a completed hold is included in that cursor. A pending hold, future cursor, unknown start, dramatic threat or completed clock gets no estimate. The nearest deadlines come first. The guide never changes a save, advances the clock, reveals a missed warning or adds a player countdown. A separate prep edit asks for a consistent physical reference and the same first and last names on the memorial. That is a writing instruction. It cannot enforce the text of a generated inscription.

## Three-turn rehearsal

Two fresh agents played a short scene in Russian outside the application. The DM had a private scenario with a fixed tread 60 cm above the initial level, two centimetres of rise per minute and a pump that could hold the water steady. The player had chalk, a notebook and a reason to keep a name private. The setup fixed the measuring point and rate. The player chose to use the pump as a controlled experiment. No real model endpoint, campaign or in-game action was involved.

| World time | What was observable | Estimated time until the tread is under water |
|---|---|---:|
| 16:40 | Chalk line at the surface | 30 min |
| 16:41 | Water 2 cm above the line | 29 min |
| 16:43 | The player has climbed to the gate and told the foreman only the count. He asks about the number. | 27 min |
| 16:45 | Back below, 10 cm above the line | 25 min |
| 16:46 | Water reaches 12 cm, the player whistles for the pump | 24 min |
| 16:47 | The level holds at 12 cm throughout one minute of pumping | 24 min |
| 16:48 | Water reaches 14 cm, leaving 46 cm | 23 min |

At the same rate the tread would go under at 17:11. The two-minute walk back makes 17:09 the departure boundary. The clock predicts a world event. It does not choose when the player leaves. A pump is a hold in this fixture only if the game's action record credits the intervention for that minute. The code adds no automatic pump mechanics, dimensions or success rule.

## Evidence and limits

- The code change is confined to the private content block, the existing front calculation module and initial mine preparation. No UI, settings, migration or model calls were added.
- Seven test bodies passed in isolated V8 using the actual function bodies with their TypeScript annotations removed. The content-page check used substitutes for unrelated seed, character and journal helpers. Across 27,900 intermediate states, advancing one minute less than the projection left the threat open and advancing by the projection completed it. The sweep covers four to eight segments, one to thirty minutes per segment, every intermediate minute and the same cases after a three-minute hold.
- The original Windows environment disconnected. A separate broad rerun lost its remaining output. The earlier full results in the acceptance report belong to the baseline. They do not include this follow-up. No live installation, provider spend or owner data was involved.
- On the next connected checkout run `node --test tests/play-7-deadline.test.mjs tests/astra-fronts.test.mjs tests/astra-second-shift.test.mjs tests/play-7-writer.test.mjs` with Node 24, then the full type, lint, test and build checks. Verify that the player can see a physical reading where appropriate and never receives another location's hidden countdown. Continue the two sandbox checks in the acceptance report.

The standard writer remains the default. No deployment or paid trial is implied by this branch.
