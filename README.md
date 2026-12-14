# Personal RPG Console · current plan

The owner appointed Astra (Codex) as lead planner on 13 December 2026, Los Angeles time. Astra owns priorities, stage briefs, implementation coordination, verification and the recommendation to promote a build. The owner sets the creative direction and retains decisions on spending and changes to the live installation.

**The goal is an adventure worth coming back to.** A good session gives the player something specific to care about, enough evidence to form a theory, a real chance to surprise the DM and a consequence they can recognize later. A quick solution earns its reward. Walking away is a valid ending.

## Start here

| Role | Source |
|---|---|
| Current plan and next assignment | This branch, `astra/plan`. Read [Play 7 acceptance](docs/stages/PLAY_7_ACCEPTANCE.md) first. |
| Current application candidate | [astra/second-shift](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/astra/second-shift) · [implementation and limits](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/3adece57ae0a75d261e1fcc4894783295c3d7fbd/docs/runs/second-shift-report.md) |
| Last documented player build | [claude/play-6](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/b7b5b24cd20bdbefea64df7a4a4f2dfb5667206e). Verify the installed revision before any deployment. |
| Existing decisions | [Owner flags, especially section N](docs/stages/PLAY_2_FIX_LIST.md), [review brief](docs/ASTRA_REVIEW_1.md), [previous roadmap](docs/REBUILD_PLAN.md) and [design references](design/canvas). Inherited from `claude/handoff` at `9e30b73d`. |

Keep this branch for planning documents. Code, tests and run evidence travel together on the assigned application branch. The original handoff remains available. If a later owner instruction changes the goal, record it here and carry it into the active brief. Check for newer work before choosing a base.

## Order of work

1. **Verify the candidate.** Prove that a restored campaign and a fresh one both work, with an uninterrupted turn loop and consistent maps. The candidate has not been promoted.
2. **Play a short adventure twice.** Follow a promising lead in one run. Take a clever shortcut or decline the second job in the other. Evaluate only what the player could see. Compare the standard and compact writer on the same situations before choosing a default.
3. **Fix the biggest break in play.** Prioritize lost agency, missing information, false state or a stalled adventure. Reproduce it, fix it and replay the exact scene. Keep a quiet interlude when the player wanted it.

After each stage, put the tested commit, results, remaining risks and one next action here. At the next session, resolve the live heads and continue the active assignment. No change of ownership by itself authorizes paid calls, deployment, a merge or a background job.
