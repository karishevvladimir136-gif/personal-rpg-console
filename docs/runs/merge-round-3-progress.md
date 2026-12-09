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

## Part 4 — the «this turn» card ($0) — code and tests done

- `src/lib/gameplay/dm-loop/turn-card.ts`: the queue, four tiers, the cap of three within 120 tokens, the ageing (three
  turns waiting raise a line one tier, once), the queue's ages kept as the server's private fact `turn_card`.
- The modules hand their lines (`fightHint`, `lootHints`, `levelingHints`, `portentHint`, `quotableHint`; the deadline,
  the quiet thread, the due plan and the variety counter in the card module); their own blocks no longer carry them.
- Tests: `tests/merge-round-3-turn-card.test.mjs` (7 pass).
- Context before → after (`docs/runs/merge-round-3/card/measure.json`): the playtest's turn 39 22,090 → 22,050 tokens;
  the mine's first fight turn 12,192 → 12,179.
- Scripted replay of turns 30–39 (`docs/runs/merge-round-3/card/replay-30-39.json`, Part 5 item 1): the variety line on
  30, 31, 34, 38; no card on 32, 33, 35, 36, 37, 39; the mooring deadline first on the card at day 3 09:30 (23.5 h left).

## Part 3 — live fights and language turns — done, partial

- Scavengers 3 turns $0.950 (its cap); the Foreman 4 turns $1.350 (its cap; the band from the place). The loss fight
  twice: run 1 lost two rows when its process exited (reconciled $0.167475; the door now writes at `message_stop`); run
  2 played two turns and stopped on turn 3 when the bookkeeper did not fit under the fight ledger's $4 ceiling.
- The four language turns (ea): forms 4 / 3 / 5 / 4, no fragments, no dialect; the layer 43,580 tokens.
- Commit 6522ac4a. The reading against items 60–65 is in the report.

## Part 5 — proof — done

- Scripted replay of turns 30–39 (above). Live: four mine turns, $0.886815 (dd3ae534): the card's targets on the fight
  turn; the find told in the first paragraph (all four, as things); the portent shown and marked; the level-up taken
  before the DM wrote. Two fixes found and made: c2942bf1 (what is searched), 515b6279 (the card on the press turn, the
  portent wording).

## Part 6 — done

- `docs/PLAY_PROMPT.md`, the upgrade-path test, the shared migration list (3d6d17df); `DEV_STATUS.md` on top.

## Part 7 — done: screenshots (7cb0356d, 10/10), the gates, the report

- Gates on 7cb0356d: typecheck, lint, build pass; the suite 3,721 tests, 3,692 pass, 1 fail, 28 skipped. The failure:
  the providers guard caught `scripts/merge-round-3/credit.mjs` naming OpenRouter's host; fixed in 7584f0ab, the file
  then 11/11. The twelve stage checks pass (`docs/runs/merge-round-3/stage-checks.json`).
- The report: `docs/runs/merge-round-3-report.md`, «Needs the owner» last.

## Credit and spend

- OpenRouter credit read before the first paid call (free, `scripts/merge-round-3/credit.mjs`, 2026-12-09 20:46 UTC):
  total $2,700.00, used $2,481.605928, **remaining $218.394072**.
- After the last paid call (21:21:39 UTC): used $2,487.025352, remaining $212.974648 — **$5.419424 billed**.
- The ledgers: fights $3.428273 (with the reconciled $0.167475), language $0.937880, Part 5 $0.886815 = $5.252968;
  $0.166456 billed that no ledger row names.
