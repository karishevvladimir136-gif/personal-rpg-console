# MERGE_ROUND_1 — progress

Session on Claude Opus 5.5 (configured and last-served). Branch `claude/play-3` from `origin/claude/views-1` (817f2e2c).
Every app, build, test and browser process ran with `APP_*` and `*_KEY` removed. The paying processes got
`OPENROUTER_API_KEY` from `APP_OPENROUTER_API_KEY` by name, and nothing else. No `.env.local`. Synthetic fixtures only.

## 2026-12-08 (UTC)

- **19:12–19:14 — Part 1.**
  - fix-play-1 merged: 291324c7, 2 conflicts resolved by hand (`DEV_STATUS.md`, `tests/integration-saves.test.mjs`).
  - shader-diet-1 merged clean: 3bd8304c.
  - Room patch applied: 26d79826.
  - Gates on 26d79826 (pushed): typecheck, zero-warning lint and build pass; views-1 46/46; fix-play-1 10/10; gl proxy the same as SHADER_DIET_1's «after».
  - Full suite 3,383 pass / 0 fail / 28 skipped (finished 20:03).
- **19:15–19:58 — Part 2**, written while the Part 1 suite ran.
  - Items 4–12 written, with 9 tests in `tests/merge-round-1.test.mjs`.
  - The focused run found 3 older source-pinning tests on the moved frame button (`polish-group5` 1, `views-1` 2), plus 2 that pin `adventure-bootstrap.ts`'s imports. The hook moved to the creation route instead.
  - Committed in 5 commits (cb6871b5 … 99c52696).
- **19:58 — Part 3 harness** (b369db31): variants b′, e, f; request dumps; the eight-line scorer with the form score.
- **19:59–20:24 — Part 3, paid** (one ledger, guard $2.80 for turns):
  - (e) ×4: $1.00.
  - (d) t5 and tc: $0.55.
  - (b′) ×4: $0.95. The door's eval-only five-minute cache switch was in use from here on.
  - Scoring: pass 1 discarded (quoted every sentence as «not simple»); pass 2 discarded (two records unanswered); pass 3 with adaptive thinking scored all.
  - Mass: 8 dumps, old ones re-dumped at $0 in worktrees of cca57f49 and b1ad1f39. Haiku's count matches the Opus usage to one token.
  - (f) tc: $0.11. The rest of (f) did not fit the $3 cap.
  - **Part 3 total $2.71.** Committed: ddb401b8, bb1a659a.
- **20:25–20:28 — Part 4, paid** (guard $0.95):
  - Turn 7 passes.
  - The roll turn tells after the card but needs the refusal (item 11 not proven).
  - $0.24. Committed: ffb17519.
- **20:28 — final gates on ffb17519.** Typecheck pass; lint failed on one warning in the mass script, fixed in f214d0b1 (typecheck and lint pass there); build pass; views-1 check 46/46; fix-play-1 check 10/10; GL proxy pass; full suite 3,392 of 3,420 pass, 0 fail, 28 skipped (35 min).
