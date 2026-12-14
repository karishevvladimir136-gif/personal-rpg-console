# Second shift · implementation checkpoint

**Player walkthrough** · Use a disposable campaign on `astra/second-shift`. Apply the three migrations below with the code. In the wizard, leave both adventure fields empty, choose **Use the Second shift opening**, and read or edit the two fields. The button itself makes no provider request. It supplies an opening for six trapped miners. The private preparation adds independent leads, a useful object and a way for a quick rescue to matter. Editing away the preset or choosing pure simulation leaves the ordinary preparation path available.

In **Story**, select a name or an object in the illustration, switch to **Plan** with M, then return to **Scene**. The selection should follow. Put the caret in a sentence and choose **Insert in draft**. Undo immediately with the button, Ctrl+Z or Cmd+Z. Typing invalidates that undo. Try **Read** and **Memories** without sending anything. On a phone, open **Table tools** for the picture composer.

[Desktop](second-shift/desktop.png) · [Phone](second-shift/phone.png) · [Original review](astra-review-1.md) · [Codex instructions](../../AGENTS.md)

These are intermediate Edge captures of the actual Story components with invented records, existing repository artwork and test doubles for the shell, services and plan. They predate the undo button. They do not depict a live campaign.

## What changed and how to check it

| Slice | Why it matters | Implementation and evidence in `tests/` |
|---|---|---|
| Scene and plan | A cart no longer needs to lie under the same pixel in two different projections. | `IllustratedStage` uses picture anchors, explicit tab-local corrections and a keyboard list. The tactical view keeps sketch geometry. Shared selection, overlapping names, hidden objects and narrow screens are covered in `astra-stage`, `astra-scene`, `maps-2-tokens` and Edge. |
| Light, sound and travel | A carried lamp should follow its visible holder. A sound must not reveal a body. A late decode must not restart the previous track. | Public `inSight`, position and bearing checks, weather, cue animation and per-channel playback guards. See `astra-stage-light`, `maps-2-sight`, `astra-audio`. Edge exercised a lamp handoff, ambiguous people and loss of sight. |
| Reading and memory | Let people inspect evidence mid-sentence and compare an earlier visit to the same place. | Read-only committed game turns, earlier observed public sights, manual insert and one-step undo. Picture references and party positions are tab-local, scoped by campaign and timeline epoch, capped at 120. No reconstruction of an unseen old frame. See `astra-scene`, `views-1` and the Edge walkthrough. |
| Underground and world | A neutral person should not look hostile. A wider floor should not reveal unexplored cells. | Movement validates occupancy, approaches a free neighbour and plays the approved route. The camera has party focus, overview and manual controls. Stale art cannot replace a later floor. See `astra-dungeon` and `astra-dungeon-world`. Ambiguous old unplaced items stay hidden. |
| Adventure | A clever solution should give an answer and leave a world worth exploring. | Prep binds three observations to distinct sources. A disclosure needs a public quote and turn identity. Time budgets prompt review. Quiet and refusal have their own handling. See `astra-adventure`, `astra-second-shift`, `astra-adventure-reader`. |
| Time and intervention | Reconnecting should not accelerate a flood. A player waiting to hail a boat should get the opportunity. | Timed threats use `minutesPerSegment`. Untimed threats retain session beats. A plan may set a local `warningInMinutes` and a declared wait can use `waiting: true`. The actual test spends seven of fifty requested minutes. See `astra-fronts`, `astra-wait`. |
| Narration | Table rules should survive style changes. Stop at the player's next decision. | Both languages, actual tool lists, stable P6 defaults, personal corrections, voice controls, explicit costs and company rules. A full brief is the default. Try **Compact writer instructions** in split mode on a quiet solo P6/L0 scene. See `astra-writer`, `multi-hero-1-app`, `voice-stage`, `voice-en-1`. |
| Checks and disclosure | Do not ask for another action before reporting a discovery. | Terminal writer checks can pass structured private notes to the bookkeeper. Missing data retains the old fallback. Classic has a pending check control. The standalone closing question follows corrections and discoveries. See `astra-writer-handoff`, `astra-handoff`, `astra-flute`, `check-turn-1`. |
| Character knowledge | Recalling a name should survive a shortened scene. A promise belongs to its witnesses. | Separate prompt budgets, protected pins and owner corrections, source-linked beliefs and episode updates, public feedback context. See `astra-writer-memory`, `astra-witnesses` including save/load and 50 synthetic updates. |
| One turn | An inventory change and a discovery should survive together. Undo must report the actual outcome. | Shared `commitDmTurn`, transactional loot and dungeon updates, timeline-bound seeding, private replay and ledger filtering. See `astra-turn-reliability`, `integration-saves`, `merge-round-4-upgrade-path` and the split and single flute tests. |
| Combat and money | Healing must clear dying. Looking at money cannot spend it. | Shared health transitions, reachable XP ceiling, retreat receipts, target-specific search and payment intent. Party instant death is a separate opt-in. Rollback and foe rules stay independent. See `astra-cost-fight` and `fight-feel-1`. |
| World and costs | A price must match its subjects. A failed publication must not leave half a world. | Reconfirm a changed opening quote. Serialize local reservations. Fence publication by timeline, worker version and document revision. See `astra-cost-fight` and `astra-world-publish`. |
| Reads and session end | Opening Settings must not start a session job. The recap must agree with the notes. | Owner-scoped queries and explicit Game entry POST. Atomic digest, notes and clock updates with a durable receipt. See `astra-session-entry`, `astra-digest` including failure injection on the second batch and an intervening restore. |

## Integration

The code descends from `claude/fix-from-flags-1` at `c7e7dbff`, through the review at `64389c44`. The planning reference was `claude/handoff` at `9e30b73d`. Application checkpoint `f95eda38`. Keep the migrations and application in the same merge round.

1. `202612130101_astra_turn_loot.sql` updates turn persistence and seed receipts.
2. `202612130102_astra_world_publish.sql` replaces sheet-only publication with the guarded transaction.
3. `202612130103_astra_digest.sql` commits a session digest and private updates together.

Disposable PGlite covered fresh creation, upgrade, failure and replay. The branch does not migrate or start the owner's app. The sandbox launcher, stand-in DM and researcher commands keep their existing roles. The stand-in cannot demonstrate the dramatic quality of a real DM.

## Verification

The broad `node --test --test-concurrency=3 tests/*.test.mjs` run overlapped implementation. Its first result was **3,808 passed, 22 failed, 31 skipped** out of 3,861. All 22 cases subsequently passed in targeted reruns. This is not a single green full run on a frozen checkout. The runs below overlap.

| Check | Outcome |
|---|---|
| New tests on the application checkpoint | 104 passed across 22 new test files. |
| Changed suites and nearby regression cases during development | 361 passed. Fixed stale tests for the common commit path, hidden prep guards, screen modes, mocks and Windows paths. The company-language regression needed a code fix. |
| Previously skipped HTTP checks | The isolated Next production server on 127.0.0.1 port 3100 passed all 29 tests across four HTTP/preview files, including 26 that required the URL. No configured database. |
| History-dependent tests | The two initial failures and three previously skipped comparisons passed with the required local Git objects. |
| Remaining skips | The authenticated headless campaign creation test and opt-in disposable Supabase integration. The Docker daemon was unavailable. The isolated workspace also lacked Playwright. |
| Build and static checks | Next route type generation, TypeScript with no emit and ESLint passed. The production build succeeded with `next build --webpack` and local cached copies of the three project fonts supplied through Next's font test hook. Default Turbopack could not reach Google Fonts. No project font or build configuration was changed. |
| Scripted smoke | Both `node --experimental-transform-types scripts/researcher-smoke.mjs --mode solo` and `--mode company` passed. No provider calls or charges. |
| Browser interaction | Edge at 1440×900, 390×844 and 360×740. A cart, portrait and noun reached the same inspector. Checked draft insertion, immediate undo, invalidation by edits, selection on switching projection, narrow controls and scrolling. The plan was a test double here. Dungeon and world rendering still need a real sandbox walk. |

## How to continue

Use a clean checkout of the branch with Node 24 and the pinned pnpm version. Run the package checks in [AGENTS.md](../../AGENTS.md). For a disposable playthrough follow [the sandbox guide](../SANDBOX.md) on this branch with `node scripts/sandbox-start.mjs --fake`. Keep the owner's installation separate. Use [the original acceptance story](astra-review-1/adventure.md) for the next authorized comparison. Record a quick rescue, an early correct guess, an explicit refusal and a quiet return. From an invented public journal, `node scripts/eval/adventure-reader.mjs journal.json --through 10` emits the blind reader packet. Read the prep only after scoring what the player could actually know.

**Limits.** A script cannot judge whether an actual DM makes the second rescue moving or fun. A clue receipt verifies a public quotation. It cannot certify the player's inference, the truth of a witness's claim or the quality of a newly invented lead. Scheduled interruptions require a marked local warning and an intentional wait. Older unsourced memories stay uncertain. The private handoff saved one writer call in a scripted comparison only. Standalone closing prompts are recognized in Russian and English, without rewriting NPC dialogue. Journal images are limited to observed illustrated visits in that tab. A moved lamp can carry light, but pixels baked into a background remain there. Opening image prices remain estimates. Local reservations cannot coordinate separate servers, and two simultaneous digest workers can both reach a provider before one wins publication.

No live owner campaign, migration on an owner database, paid run, production deployment, PR or merge was performed. The earlier questions remain [in one place](astra-review-1.md#questions-for-the-owner). The party defaults to death saves pending a table preference.
