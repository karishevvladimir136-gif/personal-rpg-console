# Play 7 · What the mine remembers

**Decision** · Keep [89ad8615](https://github.com/karishevvladimir136-gif/personal-rpg-console/commit/89ad8615049334841227236c73edd933b442b408) on the candidate branch. Use the isolated sandbox for the next playtest. Leave the installed game alone. The standard writer remains the default.

**Revisions** · [Assignment on astra/plan](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/885839df8c80e54afd0571e3f92ab021af269386/docs/stages/PLAY_7_ACCEPTANCE.md) · [Previous implementation](second-shift-report.md) · [First review](astra-review-1.md) · [Browser evidence](play-7/browser.md) · [Writer exercise](play-7/writer.md). The starting head was `9e5d2dba`, one instructions commit after `3adece57`. Its history contained all of the documented Play 6 build `b7b5b24c` and all of `claude/fix-from-flags-1` at `c7e7dbff`. The planning handoff was `9e30b73d`.

## Try the opening

Choose **Use the Second shift opening** in an empty adventure form. Read the two editable fields before accepting. In Story, select a cart in the picture, press M to see it on the plan, then return to the scene. Insert the name in the middle of a sentence and undo. Keep a draft while answering a check. In **Memories**, find an earlier visit, bookmark a detail and write what you think it means. Try a search for the name after leaving and returning. The notes belong to this browser tab and timeline. Copy them before restoring a save.

A player who solves the mystery immediately should get the answer. Try examining the memorial before accepting the rescue. At the gate, decide what to tell the foreman. You can turn down the job.

## What failed and what changed

| Player risk | Repair | Reproduction in the application checkout |
|---|---|---|
| The server could acknowledge taking an item while losing the pending inventory update after a dropped response. | The receipt and pending state now land in one transaction. Repeating an old response cannot rewind newer work. | [Interrupted roll and loot](../../tests/play-7-interrupted.test.mjs) drops acknowledgments after the die and the item. Both turn engines recover the same 18 with a single roll. Reloading the pending branch leaves one accepted take. Late results cannot schedule work on the restored timeline. |
| An action typed during bookkeeping could appear or be sent in a different game after loading. | Bind the queued text to the original operation, campaign, timeline, mode and addressee. Release a requested send only on commit while the same draft is current. | [Composer callbacks](../../tests/playtest-game-character-ui.test.mjs) exercise restore before reply, restore after commit, edits, failed turns and explicit send. [Roll draft](../../tests/play-7-pending-roll.test.mjs) checks the exact text on reload. |
| A different player could appear first in an aside during the same round. | Keep the current round's order in the roster, party status and council. Use the opening draw until there is a round. | [Company pages](../../tests/multi-hero-1-app.test.mjs) deliberately shuffle the underlying records. The six-round table starts with Pell and gives each of three seats two first turns. |
| A zoom control intercepted the cart. A figure hid its map cell. A banner could call attention to a person outside the view. | Restore pointer selection, prioritize encounters inside the camera and clear a stale floor choice when changing floors. | [Isolated Edge walkthrough](play-7/browser.md) includes 33 checks for each painting at each width, plus the dungeon and journal. |
| The storyteller could ask for a decision before giving the player a discovery. | Hold a standalone closing question until the result is ready. Keep genuine dialogue and story quantities. The roll card carries the mechanical breakdown. | [Writer comparisons](../../tests/play-7-writer.test.mjs) cover Russian and English. One failing text check in an earlier snapshot still expected the old English instruction. |

## Returning to the same world

**The quay.** [A two-hero save](../../tests/play-7-quay.test.mjs) was created at migration 122, upgraded and restored for each of four trials. The two scripted approaches used identical intentions in single and split mode. Starting at minute 5, going to the mine stopped at the entrance at minute 13 with no dungeon cells exposed. Adding the descent reached floor one at minute 16 with 80 cells known. The crate, unfinished watch, party, clock, map and fog survived another save and load. The scripts specify the requested tool calls. Free-form interpretation still needs live play.

**The torch.** [At the gate](../../tests/play-7-return.test.mjs), Orla received the only torch. Marta witnessed it, absent Nia did not. A blue ribbon appeared on the return. The old visit still lacked it. Taking back the torch on another branch and restoring returned the light, map, journal and Marta's account to the right moment. A private marker stayed out of the public views.

**The rescue.** [Seven scripted turns](play-7/paired.json) ran twice from the same save. A quick rescue earned eight coins once, even on replay. Following the wire let the party test its guess early. The failed pull cost four minutes and one tin. The intake stayed shut. Giving the foreman the final tin left it in his inventory through a quiet return. His estimate of remaining pump time is still dialogue. The run stops before that prediction comes due.

**The choice to speak.** [An alternate route](../../scripts/eval/second-shift-choice.mjs) starts with the roll call before the rescue. The same save branches at the gate. The scenario deliberately attempts to give a distant NPC personal knowledge of the call. The application refuses it. After a second save in the hut and a trip back, a scripted reader selects a line using only the foreman's character card. See the [four outcomes](play-7/choices.json).

| What the player reports | What the foreman can recall | Coins earned | Tins left | Added minutes |
|---|---|---:|---:|---:|
| The name and the message | His father's words as reported by the player | 8 | 1 | 4 |
| Only the headcount | Twenty-three replies, no name | 8 | 1 | 4 |
| Nothing | Only the earlier agreement | 8 | 1 | 4 |
| Nothing and declines the rescue | Only the earlier agreement, job still open | 0 | 2 | 2 |

The DM still has the public transcript. This test establishes the contents of the individual record and its source. It cannot guarantee that an improvising model will respect the distinction. The [writer exercise](play-7/writer.md) also left one English cable question unanswered in compact mode. The shorter system text saved an estimated 72.4% in Russian and 70.7% in English on this one fixture. No provider bill or latency advantage was measured.

## Verification record

The candidate ran on Windows with Node 24.24.0 and the source export's installed dependencies. Historical comparisons used the existing Git objects read-only. Before and after the full run, a sorted manifest of SHA-256 hashes for 2,306 files in `src`, `tests`, `supabase` and `scripts` had digest `887732bbc879ed289832d1e8afaf75594fd6ef80a035d39d27d1845b8d4de369`. The four-way choice script and its JSON were verified separately after this freeze.

| Check | Evidence |
|---|---|
| Full suite | `node --test --test-concurrency=6 --test-reporter=spec "tests/*.test.mjs"` ran 3,969 cases in 1,108 s. 3,941 passed, zero failed or cancelled, 28 skipped. Includes the 200-turn replay. |
| HTTP follow-up | The built application on 127.0.0.1 port 3100 passed all 29 cases in d1-http, persistence-http, phase2-http and preview. These cover 26 of the skips. Three had already run. Across both runs, 3,967 distinct cases passed and two remain open. |
| Build | Next route type generation, `tsc --noEmit`, ESLint over application, scripts, tests and Next config, and `next build --webpack` passed. The font loader used cached project fonts via the Next test hook. 24 static pages built. Default Turbopack was not verified. |
| Offline tables | `node --experimental-transform-types scripts/researcher-smoke.mjs --mode solo` completed two sessions of three turns. The company command with `--mode company` completed six rounds with three seats. Both reported zero billed USD. |
| Additional trials | Run `node --experimental-transform-types scripts/eval/second-shift-paired.mjs` and [the choice script](../../scripts/eval/second-shift-choice.mjs). For a blind reading, run the paired script with `--reader first`, ask what matters, then use `--reader return`. |

### Through the server and the browser

A temporary test adapter connected the application to the migrated in-memory database. It simulated a local identity and the required REST transport. It used synthetic data, ephemeral test credentials and no provider keys. It did not exercise Supabase Auth or PostgREST.

- On the development server with the stand-in DM, the workspace listed an empty campaign after creation. In a fresh campaign with an opening, a repeated HTTP submission produced exactly one saved turn. A separate roll paused for confirmation. Reading its operation, continuing and reloading kept one die with the same value.
- In this setup the development browser did not reach an enabled composer before timeout. The production build in a clean, headless Edge profile did. Browser requests were fulfilled through the isolated local test adapter. The production test allowed reads and session entry, blocked model and media operations, and typed without sending. The expected missing-DM notice stayed visible. After going back to Campaigns and re-entering Game, the text survived for both the populated and the empty campaign. The observed times to an enabled field on those two returns were 620 ms and 1,150 ms. Each is one observation on this machine.
- These are separate checks. The authenticated wizard through the first roll, and the disposable Supabase persistence test, remain open. Docker was unavailable and the checkout had no Playwright installation. This evidence does not establish live DM quality, pricing or a release candidate ready for the owner's game.

## Next check

Keep all four forward migrations after the 122-file baseline. The first three are listed in the [integration notes](second-shift-report.md). Apply [the fourth](../../supabase/migrations/202612140101_play_7_tool_checkpoint.sql) with the current runtime. Verify a fresh sandbox before considering any change to a live game.

1. Follow [SANDBOX](../SANDBOX.md) in a clean checkout with Docker, Playwright and the stand-in model. Run [Game screen](../../tests/game-screen-headless.test.mjs) against 127.0.0.1 port 3100 and [persistence](../../tests/persistence-database-supabase.test.mjs) against an explicitly disposable database. Compare the development timeout with the working production read.
2. Repeat the queued send with a restore during bookkeeping. Confirm the other branch receives no action. Open a roll from Classic, answer once and check the exact draft in Story.
3. In an authorized live trial, let the player choose an unexpected approach to the wire. Ask what the foreman heard before reading any private material. Record a contradiction if he quotes information that never reached him. A live run needs its own model choice and budget.
