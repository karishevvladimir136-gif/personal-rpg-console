# PLAY_PACKAGE_1 — the game a stranger can run

Owner (2026-11-28 20:04 → 22:56 LA): colleagues asked to play the original game; «лучше показать позже, чем хуёво»; after
APP_AUDIT_1 (Part 0 on `main`, `claude/app-audit-1`) and APP_AUDIT_1b (the research-era base, `claude/app-audit-1b`,
report 6aeec95c) he took the planner's recommendations on the eight decisions as his own («погнали 1»). This stage turns
them into one branch a stranger can clone and play from, with the free stand-in DM and no key, and with their own key
for a real DM. Nothing is shown to anyone until the owner has played a session on it himself.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Opus 5.5, ultracode off**), branch **`claude/play-package-1`
from `origin/claude/app-audit-1b`** (6aeec95c: the base plus the Game-screen hang fix 5c5fe637). Report
`docs/runs/play-package-1-report.md`. English, briefly. Nothing to `main`. **No paid call** except the single verification
turn in Part 4, and only on the owner's word in the session. `.env.local` is never written by the session; every app or
sandbox process is started with `APP_*` and `*_KEY` removed from its environment (the APP_AUDIT_1b slip, §«One slip»).
The owner's database and machine are unreachable and not to be imitated. The researcher kit (`releases/`,
`scripts/package-researcher.py`, `scripts/researcher-*.mjs`, `docs/researcher-guide/`, `HARNESS_INDEX.md`,
`AGENT_START_HERE.md`, `docs/agent-start/`, `docs/harnesses/`) is the owner's and Codex's: **not touched here**; the two
kit findings of APP_AUDIT_1b (the `APP_*` fallback that would bill without `.env.local`; Bedrock keys not blanked) go to
the report's «for Codex» list.

## Part 1 — the entry (decisions 1, 5, 8)
1. **`docs/SANDBOX.md`** is the documented first run, any OS: Docker, Node 24, pnpm (the repo pins 11.25.0 and switches
   itself), `node scripts/sandbox-start.mjs --fake` → the Game screen with the stand-in DM and no key; then the same with
   a key for a real DM. Written for a stranger: no owner paths, no `Ask Codex`, no Windows-only step as the only step.
   Every command in it is run by the session as written, from a fresh clone, and the run recorded.
2. **README** retitled and rewritten for the stranger: what this is, the sandbox as the first run, the manual Supabase
   route as the owner's (SUPABASE_SETUP fixed in place: `SUPABASE_SERVICE_ROLE_KEY` required, Studio port 34323;
   `/setup` screen lists the same names as the docs; `.env.example` with names only, never values).
3. **Launcher:** `scripts/sandbox-start.mjs` prints usage on an unknown flag and `--help` instead of starting; the app's
   environment is built from an allowlist (what the app reads) rather than the whole shell — `APP_*` never passes.
4. **Links:** the 92 broken links left by the `docs/archive` move repaired or removed; `CLAUDE.md`'s turn-path map
   updated to `dm-loop`.

## Part 2 — the play loop for a stranger (decisions 2, 3, 7)
5. **The wizard finishes on the stand-in:** «Propose the first scene» routes through the stand-in when `--fake` is on
   (the bootstrap provider gets the same stand-in branch as `createDmModel`); the stand-in counts as «configured» so the
   Game screen does not say «The DM needs local setup» while it answers.
6. **One DM default:** Opus 5.5 everywhere (the wizard already; `registry.ts:174`'s unset-profile default changed to
   match). Loading a save restores that save's DM choice (today it never does) — the setting travels with the timeline
   manifest, read-only on load, unless that breaks the manifest's privacy rule, in which case report and leave it.
7. **Bundle:** `tests/wave4-ui-fixtures.mjs` moved under `src/` (or the `/preview/live-ui` route dropped if nothing
   needs it); the dead modules of the APP_AUDIT_1b list deleted, one commit, each named.

## Part 3 — the proof that was missing
8. **A headless Game-screen test** in the suite: start the dev server with the stand-in, create an empty campaign and a
   wizard campaign, open Game, and assert the composer is visible and enabled within 5 s — the test that would have caught
   the 2026-10-20 hang. Runs in `pnpm test` when a server is up; skips with a clear message otherwise.
9. The full suite, typecheck, zero-warning lint, build; `pnpm check:researcher` still passes (the kit untouched).

## Part 4 — one real turn (the owner's word)
10. When the owner says so in the session: with his key from the cloud environment, through the sandbox, one campaign by
    the wizard, DM Opus 5.5 via the OpenRouter door, **one turn**, ceiling **$2**; the turn's first word time, cost and the
    composer's state recorded. Nothing else paid.

## What the report holds
Three lines at the top: a stranger's path from clone to a played turn on the stand-in (yes / the first step that fails);
suite count; the one paid turn (done / not asked). Then each decision with its commit; the «for Codex» list; the «for the
owner» list (decision 6 — repo weight: 24 MB PostgreSQL directories, 83 MB mp3, transcripts — is his, untouched here);
screenshots in `docs/runs/play-package-1/`.

## What we expect (recorded, not scored)
Planner: the stand-in route reaches a played turn with no key; the save-restores-DM change meets the manifest's privacy
rule and may have to be reported instead of made; the headless test is the hardest part. The owner's own session on this
branch comes before anyone else sees it.

## Launch prompt
«Read `docs/stages/PLAY_PACKAGE_1.md` to the end (on `origin/claude/handoff`), `docs/runs/app-audit-1b-report.md` and
`docs/CLOUD.md`. Branch `claude/play-package-1` from `origin/claude/app-audit-1b`. Do Parts 1–3 in order, one commit per
decision, every command in `docs/SANDBOX.md` run as written from a fresh clone; start every app or sandbox process with
`APP_*` and `*_KEY` removed; never write `.env.local`; do not touch the researcher kit. Part 4 only on my word in this
session. Write `docs/runs/play-package-1-report.md` with the three lines at the top; push with the screenshots. Nothing to
main. English, briefly.»
