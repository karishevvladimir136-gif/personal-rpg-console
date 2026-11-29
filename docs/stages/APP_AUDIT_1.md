# APP_AUDIT_1 — the application, read and run from a fresh clone

Owner (2026-11-28 20:04 LA): colleagues who saw the research asked whether the original game can be played. His order:
first a full code audit of what is written «чтобы оно все работало, чтобы все чистенько»; then he plays a session himself on
his own machine; only then a package for others (PLAY_PACKAGE_1: a stranger's README, `setup-fresh`, Codespaces, maybe
hosting). «Лучше показать позже, чем хуёво.» This stage is the first step: **nothing is shown to anyone yet; nothing is
packaged; the question is whether the app on `main` installs, builds, tests and runs for someone who is not the owner.**

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Opus 5.5, ultracode off**), branch **`claude/app-audit-1`
from `origin/main`** (the app lives on `main`; the research branches are not in scope). Report
`docs/runs/app-audit-1-report.md`. English, briefly. Nothing to `main`. **No paid call of any kind: no model request, no
media request.** `.env.local` is not written. The owner's database, his `test-results/LOCAL_TEST_LOGIN.txt`, his
`C:/Users/karis/...` backups and port 3000 on his machine are unreachable from the session and are not to be imitated.

## Part 1 — does it run? (recorded as it happens, each command with its result)
1. Fresh clone of `main`; `pnpm install` from the lockfile (record Node and pnpm versions; record anything that needed
   a workaround — a workaround is a finding, not a fix).
2. `pnpm typecheck`, `pnpm lint`, `pnpm test` (the full suite; DEV_STATUS records 2,362/2,363 with one opt-in live skip —
   report the actual count, every failure verbatim), `pnpm build`.
3. `pnpm dev` and open `http://127.0.0.1:3000/preview` and `/preview/campaigns/long-road-west/game` headless (Playwright
   from `PLAYWRIGHT_MODULE`): page loads, no console exceptions, a screenshot of each saved beside the report.
4. The real app path **as far as it goes without the owner**: if Docker is available in the VM, `supabase start` on a
   throwaway project from the repo's config, migrations 1–51 applied in order (record each), a new owner created by the
   repo's own documented procedure (SUPABASE_SETUP / PHASE*_SETUP — follow them literally and record every place they
   assume the owner's machine), sign in through the normal login, reach `/campaigns`, create a campaign, open Game: the
   composer is visible and enabled; **do not send a turn** (that is a model call). If Docker is not available, say so and
   stop Part 1 there; that is a finding about the package, not a failure of the stage.

## Part 2 — what is it, read whole
Read the app end to end (`app/`, `lib/`, `scripts/`, `tests/`, the migrations, the root `*.md`) and report, with file
paths:
- **owner-bound**: every path, port, account id, hostname or file that assumes the owner's machine or account
  (`RPG_OWNER_USER_ID`, `RPG_TRUSTED_LOCAL_OWNER`, `LOCAL_TEST_LOGIN.txt`, Windows paths, the 34321 port range, the
  `.cmd` launchers);
- **env surface**: every `process.env.*` read by the app at runtime (not by scripts), each with where it is read and
  whether it is required, optional or dead — the basis of a future `.env.example` (names only, never values);
- **dead or stale**: code and documents that nothing reaches (the ~80 root `*.md` gate reports; scripts with no caller;
  features marked deferred that never came); do not delete anything — list, and propose a `docs/history/` move;
- **the play loop**: from the composer to the committed turn — which model, which route, which env, what one turn costs
  by the last recorded smoke (P0: ≈ $0.15–0.19 per turn at `gpt-6-astra`), what a stranger must have (a key of which
  provider; a database; an account);
- **the setup a stranger would need**, step by step, as the documents stand today — and every step where the documents
  would send them wrong.

## Fixes
Only what is plainly broken and plainly fixable without a design choice (a failing test whose cause is a path or a
version; a lint error; a build error). Each fix its own commit with the failure quoted. Anything that needs a decision —
which provider, which auth mode for others, what to do with the root documents — goes in the report under «needs the
owner's word», not in code.

## What the report holds
Part 1 as a table (step / command / result / time); Part 2 under its five headings; the fixes list with commits; three
lines at the top: **does it install and build from a fresh clone (yes/no); does the suite pass (n/N); can a stranger reach
the Game composer with the repo as it stands (yes / no, and the first step at which they stop)**. Then «needs the owner's
word». Screenshots in `docs/runs/app-audit-1/`.

## What we expect (recorded, not scored)
Planner: install, typecheck, lint and build pass; the suite passes at or near the recorded count; a stranger stops at the
first setup document (the owner account and the trusted-local gate are the two places built for one person); the root
holds more gate reports than code paths. Whether Docker is in the VM: we do not know.

## Launch prompt
«Read `docs/stages/APP_AUDIT_1.md` to the end and `docs/CLOUD.md`. Branch `claude/app-audit-1` from `origin/main`. Do
Part 1 exactly in order, recording each command and result; do Part 2 by reading the whole app; fix only what the stage
allows, one commit each. No paid call of any kind — no model or media request; do not write `.env.local`. Write
`docs/runs/app-audit-1-report.md` with the three lines at the top; push the branch with the screenshots. Nothing to main.
English, briefly.»
