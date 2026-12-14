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

## Unscripted table · 14 December 2026 UTC

[Trial and next command](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/76e393c2e467480bdfdc5193b9f85dba193df47a/docs/runs/play-7-wire.md) · [Thirteen Russian turns](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/76e393c2e467480bdfdc5193b9f85dba193df47a/docs/runs/play-7/wire.md) · `76e393c2` on `astra/second-shift`.

The owner requested a live OpenRouter game. DNS failed and the Windows host disconnected. The first turn at `d0f3d34c` committed on disposable PGlite with an independent agent DM. The agents played turns 2–13 directly. No OpenRouter requests were sent. The gate solution is worth revisiting. Watch the position of the inscription and the player's ability to estimate the flood risk.

**Resume the requested trial first when connected.** Run the offline Node tests for the new opt-in table. Only the five isolated JavaScript guard cases have been exercised. The runner proposes Opus 5.5 and requires an explicit session estimate. Use a fresh mine and record the served model, usage and confirmed game state separately from the dialogue. Keep the sandbox work below open. No scheduled run or installation change.

## Play 7 · current decision

[Application evidence at d0f3d34c](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/d0f3d34c9af7e4bb7c8304d2beb29c81d1066480/docs/runs/play-7-acceptance-report.md) covers tested code `89ad8615` on `astra/second-shift`. All four upgrade migrations belong together. The offline run and HTTP follow-up passed 3,967 distinct tests. The production browser accepted and retained drafts. A development browser timeout and two opt-in checks remain open. Keep the standard writer as the default and leave the installed build untouched.

**Next assignment** · [Complete the sandbox check](docs/stages/PLAY_7_ACCEPTANCE.md#remaining-work). Use a clean checkout at the evidence commit, the disposable database and the stand-in. Resolve the active branch head before starting. Compare the earlier development timeout with the production result. Report the first failing step with the visible screen and saved state.

The four-way branch test covers what the foreman can remember when the player reports a name, only a count or nothing. It also checks walking away. The next creative test is whether a DM will respect the same distinction when the player changes the subject or invents a solution. Plan any paid trial with the owner first.

At the next checkpoint record the tested commit, results, remaining risks and one next action here. No release, paid run, merge or background job is scheduled by this plan.
