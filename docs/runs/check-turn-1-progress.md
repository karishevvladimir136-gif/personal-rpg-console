# CHECK_TURN_1 — progress

Branch `claude/check-turn-1` from `origin/claude/play-4` (e43b4f8e). Ceiling $4; spent $2.604520. Report: `docs/runs/check-turn-1-report.md`.

| Step | State | Commit |
|---|---|---|
| Baseline on e43b4f8e: typecheck, lint, build, suite (3,526 passed, 0 failed, 28 skipped) | done | — |
| Part 1: `ask_check` ends the turn; the Roll line rolls on the server as receipt 0; migration 202612110101 (additive) | done | 05cc5bd8 |
| Part 2: the die as an object; the Ask card; `/preview/dice` | done | c34ce5f8 |
| Part 3: the counts, before and after (`scripts/eval/check-turn-1-counts.mjs`) | done | b4380e6c |
| Part 4 run 1 ($1.37): t2 asked; tc a choice; form 3.50 | done | 5e45abf5, 143084ce |
| Part 4: the layer's «short halves» line | done | 5db5971c |
| Part 4 run 2 ($1.23): t1 and t2 asked; tc a choice; form 5.00 (t1 + t2 5.50) | done | b4380e6c |
| Part 4: six screenshots (10/10 checks); three fixes they showed | done | b4380e6c, 9592e0a8 |
| Gates on 9592e0a8: typecheck, lint, build passed; the full suite failed 5 (labels under 13 px, two pinned tests) | fixed | 70a39f60 |
| Gates on 70a39f60: typecheck, zero-warning lint, build, full suite | done | — |
| Part 5: the report | done | this commit |
