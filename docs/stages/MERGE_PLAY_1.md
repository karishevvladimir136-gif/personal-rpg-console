# MERGE_PLAY_1 — one branch for the game: the audit fix, the package and the English voice

Owner (2026-11-28 → 29): three branches now carry the game, all from `origin/claude/app-audit-1b` (6aeec95c: the research-era
base plus the Game-screen hang fix 5c5fe637): **`claude/play-package-1`** (dafcf94e — the stranger's route: SANDBOX.md,
stand-in finishes the wizard, one DM default, the launcher's allowlist, the headless Game-screen test, Part 4's paid turn
$0.367) and **`claude/voice-en-1`** (03259b49 — the English voice layer, register tags, grates never quoted, English speech
profiles and quotable check, English metrics, replay `--lang`). The owner plays on `voice-en-1` this morning; colleagues
need both. This stage makes **`claude/play-1`** — the one branch `docs/SANDBOX.md` and the Codespaces button will point at.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Opus 5.5, ultracode off**). Report
`docs/runs/merge-play-1-report.md`. English, briefly. Nothing to `main`. **No paid call.** `.env.local` never written; every
app or sandbox process started with `APP_*` and `*_KEY` removed. The researcher kit untouched.

## Steps
1. `git checkout -b claude/play-1 origin/claude/play-package-1`; `git merge origin/claude/voice-en-1`. Resolve conflicts
   by hand, never by taking one side whole; the expected places: `src/lib/gameplay/dm-loop/voice.ts` (the package's stand-in
   / default changes vs the voice stage's EN layer), `src/lib/gameplay/dm-loop/registry.ts` (the Opus default), the settings
   screen's «Voice samples» copy, `DEV_STATUS.md`, `docs/CLOUD.md`'s table. List every conflict and its resolution in the report.
2. The stage's own tests on both sides green after the merge: `tests/voice-en-1.test.mjs` (19), the headless Game-screen
   test (opt-in URL, stand-in only), the launcher tests, the two dm-loop default tests.
3. Full chain: `pnpm install`, typecheck, zero-warning lint, build, `pnpm test` (expect ≈ 3,140; name the exact count),
   `pnpm check:researcher`.
4. The stranger's route once more from a fresh clone on the stand-in (`docs/SANDBOX.md` as written): New campaign → Game →
   one turn on the stand-in, **in an English campaign**, and confirm in the app log that the English layer and reminder
   were in the prompt (the replay's `--voice` diagnostics or the dossier line), no provider-host requests.
5. `docs/CLOUD.md`: a row for `claude/play-1` in «Where the application lives». Push `claude/play-1`.

## What the report holds
Three lines at the top: merged cleanly / with N conflicts (listed); suite count; the stranger's English turn on the stand-in
(yes / where it stopped). Then the conflicts and resolutions, the chain, the fresh-clone log.

## Launch prompt
«Read `docs/stages/MERGE_PLAY_1.md` to the end (on `origin/claude/handoff`), `docs/runs/play-package-1-report.md` and
`docs/runs/voice-en-1-report.md`. Make `claude/play-1` as the stage says: merge by hand, both stages' tests green, the full
chain, the fresh-clone English turn on the stand-in, the CLOUD.md row. No paid call; `APP_*` and `*_KEY` removed from every
app process; never `.env.local`; the kit untouched. Write `docs/runs/merge-play-1-report.md`; push `claude/play-1`. Nothing
to main. English, briefly.»

## Amendment 1 (2026-11-29 23:3x LA; from the morning wake-up's correction of 09:43) — two code changes left behind on 2026-11-09
`claude/intelligent-einstein-p2rs50` (3b93575a, 2026-11-09; the branch where PARTY_2 finished) carries two `src/` changes that
none of the three branches has: `company.ts` COMPANY_CLOSE (A7 by harness, 036cef52) and `turn-engine.ts` — the table fact
pinned **after** the turn's commit (663de660; before it, the out-of-game fact question failed with «conflict»). Verified by the
planner: `git diff 8bde5a8a 3b93575a -- src/` is two files, +17 −6, and applies cleanly to voice-en-1 (`git apply --check`);
their tests are `tests/game-party-2-table-fact.test.mjs` and `tests/game-party-2.test.mjs` on that branch. **Step 1b:** after the
merge, apply that diff (`git diff 8bde5a8a 3b93575a -- src/ | git apply`), bring the two test files over, run them; one commit
naming both source commits. Add the branch to CLOUD.md's table as the 11-09 row it should have had.
