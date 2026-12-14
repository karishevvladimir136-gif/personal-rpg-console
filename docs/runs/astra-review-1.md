# Astra review 1 · The mine

## Implementation follow-up

The original review below describes the reviewed build. On `astra/second-shift` the [implementation register and checks](second-shift-report.md) track what changed, why, evidence and limits. See [Story on desktop](second-shift/desktop.png) and [on a phone](second-shift/phone.png) using synthetic data.

| Changes in this branch | Why | Evidence |
|---|---|---|
| Shared commit, checkpoint, disclosure, undo, guarded entry, world and digest transactions | Keep records and the visible outcome in agreement | PGlite conflict, rollback, interrupted response, restored seed, flute and stale job tests |
| Actor memory, timed threats, action windows, adventure sources, optional Second shift opening | Preserve earned answers, witnesses and the player's next choice | Scripted role requests, an early intervention at the quay, adventure receipts and a saved promise |
| Writer controls, terminal checks and company wording | Reduce unnecessary instructions and prevent a premature handoff | Scripted split and single requests, private sentinel checks and public replay |
| Story, visit journal, carried light, camera, combat, payments and estimates | Make a selection safe and consequences legible | Edge fixtures, movement, recovery, draft, queue and price tests |

## Findings

**Fix what survives a turn first.** In a scripted game I picked up one brass tag. It appeared in my inventory and remained available in the room. The best part of this project is that I can reason about a world that keeps its own records. I need to trust them.

Paths below refer to [app c7e7dbff](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/c7e7dbff8b91e8f9e78f607058802efa15b3c04b). I used [planner 9e30b73d](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/9e30b73d8aa2f47fb06257204465e522109f6025/docs/stages/PLAY_2_FIX_LIST.md#L1096-L1216), especially the ten flags in §N. `loop/` below means `src/lib/gameplay/dm-loop/`. [Reproductions and three tested proposals](astra-review-1/verification.md) cover the details.

| Priority | Player consequence and evidence | Change |
|---|---|---|
| 1 | **A resumed turn forgets its own work.** 300 XP + 10, resume, + 5 gave **305**. The pending clock increment also vanished from reads. `loop/shadow.ts:81–82,344–364` | Reapply private patches in order to the original claim exactly once. Start here. |
| 1 | **A successful turn can lose its loot update.** Forcing a concurrent ledger revision left my tag in inventory and still seeded. Loading a pre-seed save and seeding the same place again produced an empty ledger. `loop/two-pass/runtime.ts:851–873`, `src/lib/server/gameplay-service.ts:180–191`, `src/lib/loot/server/schedule.ts:29–36` | Commit inventory, loot, dungeon and rewind point together. Scope seed receipts to the restored timeline. |
| 1 | **A secret can flash on screen and vanish from history.** A cut inside the writer's ledger leaked its continuation live. A second ledger in one response survived into saved prose. `loop/two-pass/runtime.ts:413,441–458,570–582,653–655`, `loop/two-pass/prompts.ts:53–84` | Share one parser across stream, retry and save. Test both public outputs. |
| 1 | **Undo can report success without undoing anything.** After the first turn, the reply said the wait never happened. Five minutes remained on the clock. `loop/feedback.ts:30,115`, `src/lib/gameplay/turn-engine.ts:160–180` | Let the restore result supply the only success message. Show the reason on failure. |
| 1 | **The game declared a false party wipe.** Three successful death saves and healing to 6 HP left the hero dying. Dropping the ally triggered a wipe. `loop/execute.ts:2203–2209,2804–2815`, `src/lib/fight/hooks.ts:66,344–352` | Share one transition for stabilization, healing and death before checking defeat. |
| 2 | **The DM can forget an exact match.** Both DM prompts lost a retrieved name in a long scene. Only six of twelve long pins survived a separate test. The writer reported no drops. `loop/context.ts:501–505,982–984,1052–1053`, `loop/diet/page.ts:26–28` | Protect owner corrections, deduplicate only what is actually present, and carry the true drop list. |
| 2 | **A foe's hit unlocked my failed search.** Counting money also produced a spend command. XP stopped one point below the final level. `src/lib/loot/tool.ts:115,163–164`, `loop/stated-payment.ts:45–65`, `src/lib/leveling/tool.ts:89` and `src/lib/leveling/fight.ts:77` | Bind the search to its own roll and target. Require clear payment intent. Allow XP to reach the cap. |
| 2 | **Widening the mine revealed an unseen door.** Known cells jumped from 80 to 151 without a step. `src/lib/live2d/dungeon/tool.ts:121`, `src/lib/live2d/dungeon/explore.ts:75` | Repack the explored cells by coordinate before remembering the new view. |
| 2 | **Classic has no pending Roll control** in the render path I traced. Typing “I roll” instead withdraws the check. `src/components/play-surface/play-surface.tsx:105–113,420–424`, `src/lib/gameplay/asked-check.ts:44–50` | Mount the same pending controls in every layout. Reload and roll once on the same ask. |
| 2 | **The picture button can underquote.** One present NPC changed the estimate from two images at $0.09 to three at $0.13. `src/components/registry/frames-switch.tsx:146–147`, `src/lib/server/media/pictures-service.ts:691–700` | Quote and queue the same subjects. Ask again if the set grows. |

[Architecture follow-up](astra-review-1/architecture.md) · The same search in both DM modes, what Marta remembers after loading, and the order I would change the code.

[The mine should answer the player](astra-review-1/scene.md) · Where clicks land, what the party sees underground and a scene you can revisit from the journal.

[Would the smart hero still get an adventure?](astra-review-1/adventure.md) · Three ways clues and endings can slip through the harness, a rescue to replay and what I would keep compulsory.

[DM design](astra-review-1/dm-design.md) · What the writer actually reads, what the harness should take over and [a bilingual trial with six scenes](astra-review-1/writer-trial.md).

## The one change I would play first

**Let me change my mind before the die falls, then let me see what I changed.** The engine already supports interrupting an asked check with a different action. Make that freedom visible.

> I ease the cart forward.  
> The bell wire tightens around the axle. One more inch will pull it.

The wire glints once on the plan. The card says **Roll to free the cart**. My cursor stays in the ordinary text box. I can write *I lift the wire off the axle while my partner holds the wheel.* That replaces the attempt. No old roll, no automatic bell. If I roll and fail, the cart jolts, a bell answers from the east and its sound arc appears on the map. A few turns later the person who heard it can act on that knowledge. I still decide what to do next.

**Estimate 3–5 engineering days with no additional model request.** Use one observable stake on `ask_check` (`loop/tools.ts:437–452`), one known object and the existing sound bearing (`src/lib/gameplay/things-in-sight.ts:9–21`). Play the consequence once from a committed event. Replaying the die must never ring the bell again. Test both choices from the same save, then leave, return and rewind.

## What I would keep and build next

| Change | Estimated effort | What the player gets |
|---|---|---|
| Keep Story's reading width, the lit die and folded ruling. Put the current object in the empty media column on wide screens and above the input on phones. Keep the plan authoritative, attach labels to verified art anchors and show off-grid passages as cut edges. | 2–3 days, existing art | The plan stays usable when a painting drifts. In the [mine image](fix-from-flags-1/f6-place-2d-after.jpg) the cart label sits over the shed. Test a manual anchor before buying vision calls. |
| Keep the writer, bookkeeper, L0 and a stable tool list. Give the writer current corrections and visible changes. Replay the same saves in pairs. | 2–3 days offline, live comparison separately budgeted | Fewer actions taken on my behalf. Count unasked decisions, changes I never saw, and time until I can act again. The chaos tally flagged seven decisions in five of fifteen turns (`docs/runs/chaos-run-1-report.md:262–280`). Different scenarios cannot settle which prompt caused them. |
| Keep shared XP and party death saves by default. Make instant death opt-in, separate from rollback. Test retreat with the same carrier, first with the way out open, then blocked. | 1–2 days scripted | A chance to intercept someone carrying the prize or stay with a fallen ally. Count an escape only when it happens (`src/lib/fight/hooks.ts:435–442,622`). A scripted wipe exists. Tactical withdrawal and a full wipe still need live observation. |
| Extract one shared end-of-turn path from `loop/loop.ts:1131–1154` and `loop/two-pass/runtime.ts:851–873` after the atomic save fix. Move combat transitions out of `loop/execute.ts:2537` behind the existing dispatcher. | 4–7 days including failure tests | Both DM modes resume and save the same way. Keep the existing renderer, server dice, receipts and research harness. Remove duplicate paths only once their replay results agree. |

Try this replacement for the movement line in `loop/lean-layer.ts:34` within the same prompt budget.

> Carry out the declared action up to the first real uncertainty. Show what the hero can perceive and what changed. Leave the next voluntary act to the player.

Score “go to the mine” as a failure if the DM asks permission again, keeps the party at the old job without an obstacle, or takes them below ground unasked. Keep the scene opening stable for caching. Put changes in the turn block and check the bookkeeper's accepted results against the public text.

**Before the next descent**, verify the actual dungeon tool list. Default P6 offered it to both roles. Explicitly selecting P6 hid it from both at a fresh mine (`loop/diet/flags.ts:36,54`, `loop/diet/tools.ts:21,31,40`). Require a real level, both heroes and the same fog after reload. A painted room alone cannot pass this test.

**Scope.** 493 selected tests passed on the reviewed source, plus solo and company offline runs. Three local experiments passed 48 relevant tests. No paid calls, live browser play, full suite or release build. This branch contains documents only. [Codex continuation prompt and checkpoint](astra-review-1/codex.md).

## Questions for the owner

1. Should the risk be visible only in the scene, or also in one short line on the Roll card?
2. Should a massive hit ever kill a party member outright, or should the party always get death saves?
3. When a companion acts during a crisis, which decisions should always wait for you?
