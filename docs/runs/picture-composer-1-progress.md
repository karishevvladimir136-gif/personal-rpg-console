# PICTURE_COMPOSER_1 — progress

Stage file: `docs/stages/PICTURE_COMPOSER_1.md` (on `origin/claude/handoff`), with `PLAY_2_FIX_LIST.md` (E) and `docs/CLOUD.md`.
Read beside it: `docs/runs/views-1-report.md` (on `origin/claude/views-1`). `docs/runs/merge-round-1-report.md` did not exist on
`origin/claude/play-3` when this run read it.

Branch `claude/picture-composer-1` from `origin/claude/play-3` at 26d79826. MERGE_ROUND_1 kept running on that branch; its
later commits were not merged here (the planner merges after).

Every process ran with `APP_*`, `*_KEY` and the other credential names removed; the one paid script got `FAL_KEY` alone,
by name, through `scripts/engine-town/keyed.mjs`. `.env.local` was never read or written. Synthetic records only.

## Log (2026-12-08, UTC)

1. **Part 2 first in code, then Part 1 on top of it** (the panel needs the server's action; the parts land in order).
   - `src/lib/visual-frame/composer.ts`: the panel's rows, aspects, sizes, prices, the hand's choice, the brief.
   - `prompt-compiler.ts`: the records frame takes a director's note; without one every prompt is byte-for-byte as before.
   - `pictures-service.ts`: `pictures.compose` (`composeFrameWith`); «Redraw» of a composed frame keeps its choices.
   - `picture-job.ts`: a composed frame is drawn at its aspect.
   - Tests: `tests/picture-composer-1.test.mjs`. The PGlite integration runs in a child process
     (`tests/picture-composer-integration.mjs`) because the server modules need Node's type transform.
   - Commit eca14ba0.
2. **Part 1: the panel** (`src/components/registry/picture-composer.tsx`). Three openers: Classic's turn tools, the
   picture panel, Story's toolbar. In Story the picture opens over the story. Two older shape tests (a 13 px floor, the
   Story toolbar's line) were met by adjusting the new code, not the tests. Commit b61d453f.
3. **Part 3: the paid proof** (`scripts/picture-composer-1/proof.mjs`).
   - fal's pages were read before the first call: both klein 9B endpoints are commercial use. Text to image costs
     $0.006 per megapixel; the edit endpoint $0.011 per megapixel of input and output.
   - Four anchors drawn on klein through the app's anchor door: the clerk's portrait, the office, the quay, the ledger.
     This needed `requestAnchorWith`, split out of `requestAnchor` with no change in behaviour.
   - Then the two compositions. Ledger $0.102 for 6 pictures. Price shown $0.017 = the charge for both.
   - The script's first log counted 0 references for the compositions (it read them from the job's answer). The fal-page
     estimate in `proof.json` was recomputed from the stored references, and the script fixed. Commit ade883a7.
4. **Part 3: the headless check** (`scripts/picture-composer-1/check.mjs`). It ran on a `next build` + `next start`
   with `LIVE2D_ENGINE_PREVIEW=1` on port 3312, with no `.env.local`.
   - First run 22/24. One opener did not see the aspect and model chosen in another, so the panel now re-reads them as
     it opens. The music player's `/api/music` was not in the stand-in, so it was added.
   - Second run 23/24. A record with no description showed an empty line; it now reads «No description on record.».
   - Third run 24/24. Commit 2497cf7f.
5. **The gate on the code at 2497cf7f:** typecheck 0 errors; lint 0 warnings; build ok; full suite
   (`node --test --test-concurrency=2 tests/*.test.mjs`) 3,390 passed, 0 failed, 28 skipped (3,418 tests).
