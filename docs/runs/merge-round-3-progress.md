# MERGE_ROUND_3 — progress

Branch `claude/play-5` from `origin/claude/play-4` (b4e47a66). Written by Claude Opus 5.5 (the session showed configured
and served `claude-opus-5-5`; Fable 5.2 was not offered). Every app, build, test and browser process ran with `APP_*` and
`*_KEY` removed; no `.env.local` was written.

## Part 1 — the merge ($0) — done, except item 6's stage-check table (at the end, on the final code)

- e410c034 rename LOOT_1's migration 101 → 102; a6edb3cd merge `origin/claude/loot-1` (b2d5b940).
- 31280036 rename LEVELING_1's migration 101 → 103; 2848e8da merge `origin/claude/leveling-1` (62793d4b).
- 9efdfb80 merge `origin/claude/fight-feel-1` (02fff266).
- 1fa663f4 items 4–5: the pinned numbers (tools 22), the migration versions as a test.
- A first full suite on the merge (code still moving under it): 3,693 tests, 3,665 pass, 0 fail, 28 skipped (the HTTP
  preview tests, no isolated server). The full gates run again on the final code.

## Part 2 — seams and decisions ($0) — done

- ec403676 seams 1–4 · 2ba435ae seam 5 (migration 104) · b72a02c9 seam 6 · 129bc179 decisions 7–8 · fc7e6c00 decision 9 ·
  2dcbe65a decision 10 (migration 105) · e900034e decision 11 (migration 106).
- Two real bugs found by the seam tests and fixed: XP was not counted from the sheet's floor; a take-back in the mine
  wiped the level (the rewind point was not completed by the dungeon save).
- Decision 11: **reproduced and fixed.** The sandbox (Docker Supabase, `sandbox-start.mjs --fake`, no key in the app) ran
  `scripts/merge-round-3/rebuild-409.mjs`: a campaign through the wizard's routes, turn 1 over HTTP, turns 2–39 laid by the
  scripted DM from the playtest's transcript, the take-back of turn 19's march, a dungeon level. Before the fix: the
  out-of-game question answered **HTTP 409**, pending, leased, no model call (twice), and the take-back threw
  «conflict». Cause: wizard campaigns have the World Logic takeover; two older Astra claim wrappers test
  `runtime_identity<>'astra-primary-v1' or not takeover`, which is null for an out-of-game turn, so they swapped in the
  unstamped stored source. After migration 106: **200, committed**, both times; the take-back committed («Taken back:
  the night march up the Pit Road»). Records: `docs/runs/merge-round-3/rebuild-409/`.

## Part 4 — the «this turn» card — next

## Credit and spend

- OpenRouter credit read before the first paid call: (not yet read)
- Spend so far: $0.
