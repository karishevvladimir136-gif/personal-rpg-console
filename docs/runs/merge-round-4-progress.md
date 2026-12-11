# MERGE_ROUND_4 — progress

Branch `claude/play-6` from `origin/claude/dm-prompt-diet-1` (0f749013). Written by Opus 5.5 (Fable 5.2 not offered).
Every process runs with `APP_*` and `*_KEY` removed except the one that pays; no `.env.local`.

## Part 1 — the merge ($0)
- 1.1 `origin/claude/mask-composite-1` (52ce0992) merged: f894945b. One conflict, `DEV_STATUS.md` (both sections kept).
  `docs/PLAY_PROMPT.md` and the pinned test lists did not conflict (the mask branch did not touch them).
- 1.2 `origin/claude/chaos-run-1` (74659f67) merged: 1b5e64bf. Files: `scripts/chaos-run-1/`, `scripts/fight/fight-feel-1-live.mjs`
  (`--writer-max`, `--dm-options`), `docs/runs/chaos-run-1*`. Nothing under `src/`. Its `DEV_STATUS.md` section not taken
  (the stage names only those paths; Part 6 rewrites DEV_STATUS).
- 1.3 gates on 1b5e64bf (keys removed): typecheck exit 0; lint exit 0, no warnings; the full suite 3,763 tests — 3,735 pass,
  0 fail, 28 skipped (exit 0); `pnpm build` exit 0 (in a separate checkout of 1b5e64bf).
- 1.4 the 15 stage checks against `next start` of that build on 127.0.0.1:3417 (`LIVE2D_ENGINE_PREVIEW=1`, no `.env.local`,
  keys removed), run by `scripts/merge-round-4/stage-checks.mjs` (each check's screenshots into its own scratch folder):
  **15 of 15 ok** — MAPS_2 24/24; tokens --dry exit 0; wizard 27/27; sheet 15/15; face chip 17/17; TOWN_SEED_1 29/29;
  painted 37/37; composer 24/24; VIEWS_1 46/46; FIX_PLAY_1 10/10; MERGE_PLAY_2 town 11/11; WORLD_1 exit 0;
  CHECK_TURN_1 screens 10/10; FIXES_2 screens exit 0; MERGE_ROUND_3 screens 10/10. Server stopped after.

## Part 2 — decisions ($0)
- 1. L0 is the default layer (`DIET_DEFAULT_LAYER = "L0"`); L1 stays selectable (`dietLayer: "L1"`). The older tests that pin
  P0+L0 are unchanged; `play-4-fixes-2-layer` item 9 pinned L1 as the default — now it checks L0's long lines by default and
  L1's short lines with `dietLayer: "L1"`.
- 2. Situational tools off by default: `DIET_DEFAULT_OVERRIDES = { tools: false }` applies when no page is named; a named page
  is the variant as measured; `dietTools: true` turns them back on.
- 3. The scene tier read from the cache (`diet/scene-base.ts`): a baseline of the scene (who is in it and named this session,
  each with a fingerprint of what the page shows of them) is one private fact `diet_scene_base`, written at the end of the
  turn that opens a scene (key: session | place | last scene fold). The scene tier renders the baseline's people whose
  fingerprint holds, at the baseline's tiers, tic counts left out; the turn tier carries the party's wounds and things, the
  people changed or come in since the scene opened (and anyone the player's line names) at their live tier, the tic counts,
  who left, the open journal, secrets, seeds, plans and ledger. Test: `tests/merge-round-4-scene-cache.test.mjs`.
  Offline measurement (`scripts/merge-round-4/scene-tier-measure.mjs`, six scripted turns in one scene, the bookkeeper writing
  a thing, a thread, a Character Model, a wound; files `docs/runs/merge-round-4/scene-tier-{before,after}.json`):
  before — the scene tier rewritten on 5 of 5 warm turns; after — once (the turn after the bookkeeper changed Hedda's model).
  Warm turns' cache write / read (estimated tokens): before 382/7677, 493/7677, 636/7677, 646/7677, 636/7677; after
  0/8032, 0/8032, 326/7677, 0/8003, 0/8003. The synthetic scene is small (≈ 350 tokens); the live one is ≈ 8k (Part 5).

## Part 3 — the ten fixes ($0)
- Item 9 (no session end mid-fight): c2af00d3, `tests/merge-round-4-session-end.test.mjs`.
- Items 1–5, 10 and Part 2 item 8: 6c310a75, `tests/merge-round-4-fixes.test.mjs` (9 tests, on CHAOS_RUN_1's records' shapes,
  `tests/merge-round-4-fixture.mjs`). The related files (63, 314 tests) pass.
  - item 1: Tam Breck (CR 0) is 10 XP; the party is two, LEVELING_1 shares per character: 5 each, the bar 905 (the stage
    wrote 910 — see «Needs the owner»).
  - item 3's round: first built as a once-refusal; three older tests (fix-s3-pre-1 ×2, merge-round-3-turn-card) showed the
    ordinary DM habit (an attack every turn, no next_turn) — so the server now moves the round itself and says so.
- Items 6–8: f045e432 (a worker's 2389c0fa, cherry-picked clean), `tests/merge-round-4-fight-turns.test.mjs` (8 tests).
  Four older asserts changed with the fixes they pinned the opposite of: fight-feel-1-loop and merge-round-3-turn-card (the
  pre-emptive «do not tell the blow» line is gone from ordinary fight turns), fix-s3-pre-1 (a foe's attack has a card now),
  dm-prompt-diet-1-blow-told («Клинок входит ему в бок» counts as told). With 1–5, 10: the merge-round-4 files and the
  fight files 68/68, typecheck 0.
- Part 2 items 4–7 (5f117cec, worker A): tokens both stored; the seam's second trigger over 10%; painters PNG.

## Harnesses (34410d7c, e5d4c801)
- `fight-feel-1-live.mjs --bookkeeper-max N`; `scripts/merge-round-4/stage-checks.mjs`; `scripts/merge-round-4/live-turns.mjs`
  (Part 5; `--dry` played for $0: four setups, no refusal; four stand-in turns committed).
- Part 6's upgrade path: `tests/merge-round-4-upgrade-path.test.mjs` (play-6 adds no migration; 1 test, pass).

## Money
- Credit read free before the first paid call: **$188.43502** remaining (2026-12-11 16:57 UTC; CHAOS_RUN_1 ended at $188.44).

## Part 4 — the losing fight, once (≤ $2.5)
- `fight-feel-1-live.mjs --fight loss --writer-max 6000 --bookkeeper-max 8000 --dm-options '{"dietLayer":"L0","dietTools":false}'`
  through the door (ledger `docs/runs/merge-round-4/part-4/ledger.jsonl`, ceiling $2.50), on f045e432's code.
- Spent **$1.979114** (27 calls; one refused by the door's ceiling, $0). Five turns; turn 5 failed («configuration»): its
  writer hit the 6,000 cap (cut, continued), then the bookkeeper's next call was refused — $1.9791 spent + $0.4979 input
  worst case left 1,146 output tokens. Not a 402; not run again (the stage: once).
- The five questions: the death save — asked as Rowan's roll when he fell (T4), rolled 6, a failure (T5, not kept); no wipe.
  The round — the server moved round 1 on (T3), the DM ran 2 → 3; reinforcements «2 — in round 4», never reached. Morale —
  the ghoul at 7/22: «WIS 14 vs DC 10 — holds» (T4). The fallen — Rowan (Tam was paralysed at 2 HP, not down); the card
  «finish the fallen — Rowan» for both ghouls; the DM dragged him off to eat (the ghouls' want) instead (T5, not kept).
  The wipe and its chips — not reached.
