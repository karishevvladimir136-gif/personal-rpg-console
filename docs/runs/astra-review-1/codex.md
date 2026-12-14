# Codex handoff for Personal RPG Console

**Use the repository as memory.** Keep the planner on `claude/handoff`. Let Codex own one accepted stage from reproduction through verification on its own `astra/*` branch. Use chat for playing, describing what felt wrong and settling design decisions. Let the planner select commits in the next merge round. This file proposes a workflow. It does not authorize another stage or change the launch instructions.

## Paste into a new Codex session

> Work on karishevvladimir136-gif/personal-rpg-console. Find the latest owner-approved task in this conversation or its referenced handoff on claude/handoff. Read docs/ASTRA_REVIEW_1.md there for the review rules, the relevant stage, the latest applicable section of docs/stages/PLAY_2_FIX_LIST.md, and the last stage report on the named code branch. For a new stage apply the current owner brief first. Read CLAUDE.md, DEV_STATUS.md and docs/SANDBOX.md on that branch. Check for nearer instructions. Never infer the app branch from main or a stale play prompt.
>
> Begin by resolving the code base, planner revision and any existing work branch to full commit IDs. Inspect the actual diff and the last checkpoint. If resuming, continue the existing astra branch from its current head. Preserve any unrelated work. If starting, branch from the assigned app commit, in a separate clean checkout. Report conflicting instructions or a changed base. Do independent investigation while a real decision is open.
>
> Work through one approved stage yourself. State what the player should be able to do. Reproduce the failure with invented data, write a failing behavior test, make the smallest coherent change, and run the same case again. Exercise pause, retry, reload and rewind wherever relevant. Compare the public stream, saved story, next model input and actual state. Record surprises and give the planner evidence, including limits. Avoid changes to unrelated systems.
>
> Tests run with every APP_* and *_KEY removed, no local secrets, no provider calls and disposable databases only. For an app check use only the isolated fake sandbox on port 3100. Never touch port 3000, the owner's database, sessions, private files or campaign assets. No paid checks without a separately supplied key and explicit ceiling for this stage, then log each cost. No third-party code or borrowed setting text. Preserve records and old migrations.
>
> For code, run the focused checks and the final pnpm typecheck, pnpm lint, pnpm test and pnpm build on the actual final tree. Report real exit codes, skips and any untested surfaces. Update DEV_STATUS.md and the English stage report. Commit small steps only on the assigned astra branch, push normally, and verify the remote head and diff. Never push to main, force-push, rewrite a published commit, open a PR to main or merge. Stop at this stage boundary.
>
> After each meaningful milestone, update the same short checkpoint in docs/runs/<stage>-progress.md. Before a context reset leave the exact failing case, last known good result and next command. On return trust tracked files, actual tests and git history over chat recollection. Keep owner questions together at the end of the report.

## First candidate assignment

**Proposed only.** Fix checkpoint restoration in both DM loops. Start with [the replay example](verification.md#three-local-experiments). Use the planner's then-current integration base. Keep the first stage to that one defect. Exercise a cut after a private clock increment and an XP award, followed by another award. Compare against uninterrupted play. Existing operation IDs and dice receipts must survive exactly once. No changes to combat balance, prompts, saves schema or rendering.

## Checkpoint to overwrite in place

| Field | What the next session needs |
|---|---|
| Stage and authority | Approved objective, brief path, planner SHA and decisions still open |
| Code | Base branch and SHA, work branch, last tested code SHA, uncommitted changes if any |
| Player contract | One sentence describing what should happen and what must survive a reload |
| Reproduction | Synthetic fixture, test name, command, observed vs expected, result before and after |
| Verification | Commands, results, skipped checks and costs or ledger path |
| Resume | One exact next command and what would count as success |
| Handoff | Changed paths, risks and commits ready for the planner |

Use the branch head to find the newest checkpoint. A document cannot contain its own final commit hash. Keep the last **tested code** hash in it and the final **report** hash in the handoff message. Never paste a key, a real play transcript or a campaign screenshot into this file.
