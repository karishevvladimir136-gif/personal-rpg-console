# MERGE_ROUND_4 — progress

Branch `claude/play-6` from `origin/claude/dm-prompt-diet-1` (0f749013). Written by Opus 5.5 (Fable 5.2 not offered).
Every process runs with `APP_*` and `*_KEY` removed except the one that pays; no `.env.local`.

## Part 1 — the merge ($0)
- 1.1 `origin/claude/mask-composite-1` (52ce0992) merged: f894945b. One conflict, `DEV_STATUS.md` (both sections kept).
  `docs/PLAY_PROMPT.md` and the pinned test lists did not conflict (the mask branch did not touch them).
- 1.2 `origin/claude/chaos-run-1` (74659f67) merged: 1b5e64bf. Files: `scripts/chaos-run-1/`, `scripts/fight/fight-feel-1-live.mjs`
  (`--writer-max`, `--dm-options`), `docs/runs/chaos-run-1*`. Nothing under `src/`. Its `DEV_STATUS.md` section not taken
  (the stage names only those paths; Part 6 rewrites DEV_STATUS).
- 1.3 gates on 1b5e64bf (keys removed): typecheck exit 0; lint exit 0, no warnings; the suite and build: below.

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
