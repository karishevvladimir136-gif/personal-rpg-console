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

## Part 5 — the fixes shown live (≤ $3)
- `scripts/merge-round-4/live-turns.mjs` through the door (ledger `docs/runs/merge-round-4/part-5/ledger.jsonl`, ceiling $3),
  the chaos campaign rebuilt on PGlite, the owner's DM settings as CHAOS_RUN_1 recorded them. Record `part-5.json`.
- Four turns, **$1.207726**: (1) the killing blow told; «XP: 10 for the fight, 5 each … the bar 905/2700»; `loot search`
  «4 on the body» (Watch coat, Brass Watch whistle, Cudgel, 6 cp); the DM's advance_time in the fight refused once.
  (2) the handaxe at Pell: one d20, no rule (no disadvantage) with the lumper down at Ivo's feet; the ribbon Ivo, Pell, Orla;
  Pell's shot its own card. The DM had Orla lay down her pike and surrender to the Watch. (3) the DM refused the line's
  premise («Orla is not at your arm» — she stood 15 ft off): no blow. (4) Pell's shot its own card; the clock had moved
  19:02:00 → 19:02:06 with round 2 (turn 2); turn 4 stayed in round 2.
- Turn 3 again, alone (`--turn3-again`, record `part-5-turn3-again.json`, **$0.268207**): Orla beside Ivo, «I turn on Orla
  and swing the greataxe at her» — 12 vs AC 15, a miss; «Orla Venn has turned: out of the party, relation foe, on the foes'
  side»; controlled: Ivo only; the council: no one; the Codex: «turned». No morale roll: the miss left her HP as it was.
- Part 5 in all: **$1.475933**.
- Part 2 item 3 live (`docs/runs/merge-round-4/part-5/cache.json`): a warm writer turn's first request — before (CHAOS_RUN_1,
  14 turns) write median 22,485 / read 19,768 (everything after the 1-hour prefix rewritten each turn); after (Part 5
  turns 2–4) write 6,089 / 7,635 / 6,685, read 18,153 / 18,153 / 19,273. Turn 4 read 1,120 past the prefix (the scene
  tier held); turns 2 and 3 followed a scene change. The pages differ (≈37–48k before, ≈24–26k here).

## The full suite's catch, and Part 6
- The full suite on f045e432 + bd02b821 (keys removed) failed two tests, both mine: `fix-s2-e` E (item 75) pins
  `partyOf`'s filter text (item 5 added «not turned»; widened, bd02b821) and `live2d-fights` «the ford ambush» (item 3's
  round guard moved round 1 after an ambush's opening blow and the DM's first next_turn; 0f8b823d clears the mark on any
  next_turn, with a replay case that fails without it). That run was stopped (its code had moved) and run again whole.
- `pnpm eval:dm --cap 1.6` (paying wrapper): $1.084705; the credit before it $184.979972 (= the first read − Parts 4 and 5);
  MERGE_ROUND_1's four turns and the plateau's turn 1; turn 2 cut by the door at the cap. File
  `docs/runs/eval-dm/2026-12-11-17-36.md`.
- On 0f8b823d: typecheck 0; lint 0 (no warnings); build 0 (separate checkout); the 15 stage checks 15 of 15 ok (VIEWS_1
  46/46 — 45/46 once on the earlier build while the suite and the eval ran beside it; nothing it reads changed since Part 1).
- The credit after the last paid call (free): **$183.895267** (17:56 UTC) — $4.539753 billed; the ledgers $4.539752.
- PLAY_PROMPT for play-6; the upgrade path (`tests/merge-round-4-upgrade-path.test.mjs`); DEV_STATUS.
- The full suite on the final code (272301f9 = 0f8b823d's app code + the eval records; keys removed): 3,796 tests —
  3,768 pass, 0 fail, 28 skipped; exit 0. Report written: `docs/runs/merge-round-4-report.md`.
