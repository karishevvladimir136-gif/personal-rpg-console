# Play 7 · acceptance of Second shift

**State** · Offline acceptance complete on `89ad8615`. [Run report and remaining risks](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/d0f3d34c9af7e4bb7c8304d2beb29c81d1066480/docs/runs/play-7-acceptance-report.md). The installed game is unchanged.

**Question** · Can the same party leave an unfinished job, follow a lead on its own terms, and return to a world that remembers the cost?

## Original revisions

- Candidate `astra/second-shift` at `3adece57ae0a75d261e1fcc4894783295c3d7fbd`. Resolve the tip before testing. Inspect changes since that checkpoint, including any planning pointers.
- App base `claude/fix-from-flags-1` at `c7e7dbff8b91e8f9e78f607058802efa15b3c04b`. Compare with the last documented play build `b7b5b24c` before proposing integration.
- Read the candidate's `AGENTS.md`, `CLAUDE.md`, `docs/SANDBOX.md` and [run report](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/3adece57ae0a75d261e1fcc4894783295c3d7fbd/docs/runs/second-shift-report.md). Keep the three forward migrations with their application code. Work in isolation on invented campaigns.

## First pass · reliability

Use a frozen checkout with history. Repeat the full tests, typecheck, lint, build and scripted solo and company runs. Record skips and the exact build path. Earlier checks overlapped changes. The prior offline build used webpack and cached fonts. The earlier browser captures used a substitute plan. Complete the authenticated fake-DM browser test and disposable Supabase checks when available. Keep the live installation and port 3000 out of testing.

| Trial | Observe and record |
|---|---|
| A save at the quay | Create a synthetic older save with an unfinished watch, a crate and two heroes. Upgrade in isolation. From the same save compare “I go to the mine” and “I go to the mine and descend.” With a clear route the first stops at the entrance, the second reaches the first floor. No repeated permission request. Reload and compare the crate, both heroes, clock, map and fog. |
| Fresh mine | Use the optional Second shift opening. Select the cart on both test paintings, switch to the real plan, inspect a person, insert a noun into a half-written sentence and undo. Repeat on a narrow viewport and at 2560 px. No inspection sends a move or queues a paid operation. |
| Interrupted turn | Pause at an open roll, reconnect from Classic, roll once, resume, save and restore. Force a stale response on the abandoned timeline. The stream, inventory, remaining loot and journal must agree. A private marker must never appear in the player view. |
| Back at the gate | Transfer a light, leave and return. Check the old visit for later knowledge. Compare the actual map, the account in the journal and the person who witnessed the handoff. |

## Second pass · adventure

Scripted runs prove mechanics. Establish dramatic quality separately in an authorized playtest. For any paid comparison agree the provider and spending limit first. Keep the initial save, rolls and player intentions paired between writer variants. Record the exact player-facing passages that support each judgment.

- Rescue quickly. The first rescue earns its promised reward. Saved time or fuel creates a real option.
- Guess the secret early. Let the player verify it through any viable route. No mandatory detour to preserve a twist.
- Fail a risky check. The changed situation must leave a plausible action. A failed check can have a real cost.
- Decline the next job. The world keeps the result. A quiet return should stay quiet unless events have given the player reason to expect change.

Give a reader just the public exchange at the first decision and on return. Ask what they care about, what they think happened, what they could test and what their choices changed. Compare with prep afterwards. Count unrequested actions, contradictions and dead ends. Record latency and actual cost separately. Avoid scoring a session by the number of twists.

## Decision

Write `docs/runs/play-7-acceptance-report.md` on the tested app branch. Include commit IDs, synthetic setup, checks, evidence, unknowns, the most important failure and a recommendation. A leaked secret, duplicated reward, wrong restore, or decision taken away from the player blocks promotion. Separate missing evidence from defects. Update [the plan](../../README.md) with the next action. Never overwrite a player's campaign to demonstrate a fix.

## Remaining work

Start at `astra/second-shift` revision `d0f3d34c9af7e4bb7c8304d2beb29c81d1066480`. The last code change is `89ad8615`. The later checkpoint adds a separate four-way trial and the evidence. Recheck the remote heads before working.

1. Use the [sandbox instructions](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/d0f3d34c9af7e4bb7c8304d2beb29c81d1066480/docs/SANDBOX.md) with Docker and Playwright. Apply all 126 migrations in a clean disposable database. Run the explicitly opted-in Supabase persistence suite. Keep owner data and keys out of the test.
2. Start the development sandbox with the stand-in on 127.0.0.1 port 3100. Confirm its health response identifies the trusted sandbox owner and stand-in before creating campaigns. Run the empty and wizard campaign screen check. Record time to a usable input after reopening. Check the unresolved roll line.
3. In the wizard select Second shift. Compare a turn in Story with the same pending roll in Classic. Leave a half-written sentence. Switch back after the roll. Restore while the DM records a different action. Reject an extra send, a second die, a duplicated item or a leaked private observation.
4. Reproduce the first break and fix it on the working branch. Keep the plan and branch heads current. A release recommendation requires separate evidence about unscripted play. No paid model calls or owner installation changes follow from this document.
