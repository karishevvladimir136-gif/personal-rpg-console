# Codex continuity for Personal RPG Console

Use this checkout as working memory. The owner names the task and may change its scope. Keep the player's words, the saved world and the visible consequences consistent.

## Resume

1. Resolve the current branch, its remote head, the assigned code revision and the planner revision. Inspect local changes and preserve unrelated work. Astra (Codex) is the lead planner. Start with [the current plan](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/astra/plan/README.md) on `astra/plan`. Check `claude/handoff` for historical decisions and later contributions. The application branch is named in the task. Do not infer it from `main`.
2. Read the relevant brief on the planner branch, then `CLAUDE.md`, `DEV_STATUS.md`, `docs/SANDBOX.md` and the current run report on the code branch. Check for nearer instructions. On astra/play-7 read [the chalk-line follow-up](docs/runs/play-7-chalk.md) before [the acceptance report](docs/runs/play-7-acceptance-report.md). Follow its links to the writer exercise, browser evidence, [earlier implementation](docs/runs/second-shift-report.md) and [original review](docs/runs/astra-review-1.md).
3. Resume the existing `astra/*` branch from its latest head. For new work branch from the assigned app revision. Work through reproduction, implementation and verification autonomously within the approved task. Coordinate the integration rounds described in the current plan. Never push to main, force push, rewrite published commits or open a PR to main.

## Test the player's experience

Use invented campaigns, disposable PGlite and scripted providers first. Keep model and database credentials out of the process, transcripts, console output and repository. For browser acceptance use the isolated fake sandbox on 127.0.0.1 port 3100. Do not start the owner's launcher, use port 3000, touch an owner database or send real provider requests as part of an offline review. Respect the repository's data and licensing rules. Keep the owner's campaigns, screenshots, books, voices and journal out of fixtures.

Exercise both runtime paths when changing a turn. Compare public streaming, saved narration, receipts, reload, restore and an interrupted retry. Assert what a bystander cannot know. A rendered line of prose is insufficient evidence for a changed balance, movement or other mechanical effect. Verify that UI inspection preserves a draft and cannot commit a move.

On Node 24 with the pinned package manager run `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm smoke:solo` and `pnpm smoke`. Some research fixtures compare historic commits, so use a checkout with history. Keep offline test results separate from live play and provider cost estimates.

## Checkpoint

Write code, comments, commits and repository reports in English. Keep UI text bilingual. At each useful stopping point commit a coherent unit with tests, publish to the assigned branch and verify its head. Update the top of `DEV_STATUS.md` and the run report. At a stage boundary, record the tested app commit, outcome and next action in `astra/plan` so a new session can resume from the evidence. Record the revision tested, commands and outcomes, any new migrations, unresolved risks, a short player walkthrough and the next reproducible check. Distinguish tests still in progress or unavailable. Record only decisions requiring the owner at the end. A checkpoint preserves context across chats. It does not automatically start another job.
