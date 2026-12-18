# Personal RPG Console · current plan

The owner appointed Astra (Codex) as lead planner on 13 December 2026, Los Angeles time. Astra owns priorities, stage briefs, implementation coordination, verification and the recommendation to promote a build. The owner sets the creative direction and retains decisions on spending and changes to the live installation.

**The goal is an adventure worth coming back to.** A good session gives the player something specific to care about, enough evidence to form a theory, a real chance to surprise the DM and a consequence they can recognize later. A quick solution earns its reward. Walking away is a valid ending.

## Start here

| Role | Source |
|---|---|
| Current plan and next assignment | This branch, `astra/plan`. Read [Play 7 acceptance](docs/stages/PLAY_7_ACCEPTANCE.md) first. |
| Current application candidate | [astra/second-shift](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/astra/second-shift) · [Play 7 results and limits](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/d0f3d34c9af7e4bb7c8304d2beb29c81d1066480/docs/runs/play-7-acceptance-report.md) |
| Last documented player build | [claude/play-6](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/b7b5b24cd20bdbefea64df7a4a4f2dfb5667206e). Verify the installed revision before any deployment. |
| Existing decisions | [Owner flags, especially section N](docs/stages/PLAY_2_FIX_LIST.md), [review brief](docs/ASTRA_REVIEW_1.md), [previous roadmap](docs/REBUILD_PLAN.md) and [design references](design/canvas). Inherited from `claude/handoff` at `9e30b73d`. |

Keep this branch for planning documents. Code, tests and run evidence travel together on the assigned application branch. The original handoff remains available. If a later owner instruction changes the goal, record it here and carry it into the active brief. Check for newer work before choosing a base.

## Play 7 grounding follow-up · 17 December 2026 PST

[Candidate 9616486d](https://github.com/karishevvladimir136-gif/personal-rpg-console/commit/9616486dc4a7a7d41e95173f0fdf485069a26b63) on `astra/second-shift` · [Evidence and remaining work](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/9616486dc4a7a7d41e95173f0fdf485069a26b63/docs/runs/play-7-grounding.md) · [Disposable offline integration](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50241805553).

The owner asked to continue the live game and combat review. The recent two bounded free OpenRouter runs have 25 committed turns in total; the mine stayed open and both fights remained active at the ceilings. Combat's actual rejection reasons revealed incompatible tool descriptions: 13 attempts to pass `combat.weapon`, two for `combat.ammunitionRef`, and repeated start calls. The candidate reconciles the tool guidance, requires a real attack outcome for the card's told verdict, fixes the target-name matcher, and sharpens receipt-based closure. Five focused tests passed locally on Node 24 and failed on the original files. The connected offline CI passed 54 targeted checks (5 new + 49 existing), with zero failures and no skips. A [bounded free-route live retest](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50242274868) is underway in three isolated campaigns on the same code revision. Full release gates remain open; the candidate is not accepted for promotion.

Next: inspect the three live retest results, fix any remaining regression and run full release gates. Any further paid trial requires an explicitly approved budget. Record the actual model, refusals with reasons, committed world time/location, quest closure and fight outcome. Preserve all four migrations and existing sandbox assignments; keep the standard writer and installed game unchanged.

## Parallel Play 7 check · the chalk line

[Trial and exact limits](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/6c7a282c28a6a5d02a6abd14877dd1c58df1e79c/docs/runs/play-7-chalk.md) · [Trial branch](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/astra/play-7) · [Identical baseline tree](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/da0f9dd89b1f11f72c8af490b0cdc6bbc3ebafd3)

The DM's current page on `astra/play-7` now accounts for elapsed minutes inside an unfinished clock segment. Mine preparation asks for a stable mark and inscription order. A separate rehearsal let the player measure a one-minute pump intervention. Seven JavaScript checks passed in isolation. The disconnected host prevented a Node or application build on this last change. This branch has the same baseline as `d0f3d34c`. The subsequent OpenRouter runner stays on `astra/second-shift`.

When checking the timing change, start with [the clock tests](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/6c7a282c28a6a5d02a6abd14877dd1c58df1e79c/tests/play-7-deadline.test.mjs) in a connected Node 24 checkout. Compare the committed world clock with the player's measurements. Verify that neither other locations' clocks nor unobserved names appear in player text. Keep the standard writer, the release decision and the existing assignments below unchanged. Reconcile just the [timing commit](https://github.com/karishevvladimir136-gif/personal-rpg-console/commit/4b61699e1baad614385749f856ea3b650e0b5991) after validation. The two branches already share the earlier game changes.

## Unscripted table · 14 December 2026 UTC

[Trial and next command](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/76e393c2e467480bdfdc5193b9f85dba193df47a/docs/runs/play-7-wire.md) · [Thirteen Russian turns](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/76e393c2e467480bdfdc5193b9f85dba193df47a/docs/runs/play-7/wire.md) · `76e393c2` on `astra/second-shift`.

The owner requested a live OpenRouter game. DNS failed and the Windows host disconnected. The first turn at `d0f3d34c` committed on disposable PGlite with an independent agent DM. The agents played turns 2–13 directly. No OpenRouter requests were sent. The gate solution is worth revisiting. Watch the position of the inscription and the player's ability to estimate the flood risk.

**Resume the requested trial first when connected.** Run the offline Node tests for the new opt-in table. Only the five isolated JavaScript guard cases have been exercised. The runner proposes Opus 5.5 and requires an explicit session estimate. Use a fresh mine and record the served model, usage and confirmed game state separately from the dialogue. Keep the sandbox work below open. No scheduled run or installation change.

## Play 7 · current decision

[Application evidence at d0f3d34c](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/d0f3d34c9af7e4bb7c8304d2beb29c81d1066480/docs/runs/play-7-acceptance-report.md) covers tested code `89ad8615` on `astra/second-shift`. All four upgrade migrations belong together. The offline run and HTTP follow-up passed 3,967 distinct tests. The production browser accepted and retained drafts. A development browser timeout and two opt-in checks remain open. Keep the standard writer as the default and leave the installed build untouched.

**Next assignment** · [Complete the sandbox check](docs/stages/PLAY_7_ACCEPTANCE.md#remaining-work). Use a clean checkout at the evidence commit, the disposable database and the stand-in. Resolve the active branch head before starting. Compare the earlier development timeout with the production result. Report the first failing step with the visible screen and saved state.

The four-way branch test covers what the foreman can remember when the player reports a name, only a count or nothing. It also checks walking away. The next creative test is whether a DM will respect the same distinction when the player changes the subject or invents a solution. Plan any paid trial with the owner first.

At the next checkpoint record the tested commit, results, remaining risks and one next action here. No release, paid run, merge or background job is scheduled by this plan.
