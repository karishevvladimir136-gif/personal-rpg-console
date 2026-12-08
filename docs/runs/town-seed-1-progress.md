# TOWN_SEED_1 — progress log

Branch `claude/town-seed-1` from `origin/claude/play-3` at `26d79826`. Model: Opus 5.5 (Fable 5.2 was not offered).
Every process runs with `APP_*` and `*_KEY` removed; synthetic fixtures only.

- Setup: `pnpm install --frozen-lockfile`; baseline `pnpm typecheck` and `pnpm lint --max-warnings 0` green.
- Part 1 (town seed): done, $0 so far. `src/lib/gameplay/dm-loop/town-seed.ts` (+ `town-detail.ts`, `town-seed-model.ts`),
  hooks in both turn loops, the opening's seed through migration `202612100301_town_seed_1_opening_seed.sql`, journal and
  Codex labels. Tests: `tests/town-seed-1.test.mjs` (8 pass); bootstrap and loop neighbours 107/107.
- Part 2 (street plan): done, $0. `src/lib/live2d/engine/town-plan.ts` plans a seeded settlement whole (80 × 48 tiles under
  the 20 × 12 rulers; five themes), `town-plan-records.ts` builds it from the records (not stored: the same records give the
  same plan), `town-plan-raster.ts` draws it. The Town tab's map draws a seeded settlement from its plan (stops on their
  lots, the hero on the current place, the walker on the streets, the hover with the square and «heard of»/«named»);
  other towns keep the old layout and shader. Heard-of places stay out of the paid region prep. Tests:
  `tests/town-seed-1-plan.test.mjs` (7 pass); the headless check `scripts/town-seed-1/check.mjs` 29/29 on the four
  towns (`docs/runs/town-seed-1/check.json`, screenshots beside it); map neighbours 310/311 then 311/311 after keeping
  a VIEWS_1 attribute order.
- Part 3 (painting over the plan), before the first paid call — the painter `fal-ai/z-image/turbo/image-to-image`, its fal
  page read 2026-12-08: «License | Commercial use enabled» (page table; licenseType "commercial"; meta: «Transform images
  with Z-Image Turbo, Tongyi-MAI's fast 6B model. Text + image editing, commercial use. $0.005/MP. Free preview.»).
  Ledger `docs/runs/town-seed-1-ledger.json`, guard $2. FAL_KEY is mapped by name into the one paint process only.
- Part 3 (painting over the plan): done, **$0.14** (14 paintings at $0.01, counted high; ≤ $2).
  - The painter is Z-Image Turbo image-to-image. The structure image is the plan's render (16 px a tile, 1280 × 768).
  - The prompt is `planPaintPrompt`: the theme and the places by kind and spot, never a name or a place's own things.
  - Strength: 0.55 moved a stop more than two squares (the village's mill, the port's office), so the strength went
    up. On this painter that means down: at 0.5 all four towns kept every stop and their water.
  - The check is `scripts/town-seed-1/drift.mjs`: per-lot edge match, ±10 tiles, and water IoU.
  - Hover-and-look over the chosen paintings: `check.mjs --paintings=docs/runs/town-seed-1/paintings --painted=-s0.5-v2`,
    37/37.
  - App: `sketchMap` paints a seeded settlement over its plan when FAL_KEY is set. `plan-painter.ts` renders the plan
    from the records and makes one queue call (fal's queue code is now shared as `runFalQueue`). The result is stored
    as the map's base row, with no detail pass.
  - Tests: `tests/town-seed-1-paint.test.mjs`, 5 pass.
  - Found by the map/media neighbours (541/543): Part 1's new import in `gameplay-service.ts` needed a stub in the
    Astra startup-gate test's module map. MERGE_PLAY_2 did the same for thing-schedule. Now 6/6.
  - Files: `docs/runs/town-seed-1/paintings/` (NOTICE.md, results.json, contact sheets).
- Part 4 (proof): **partial, $0.406** (≤ $0.5).
  - `scripts/town-seed-1/proof.mjs`: on PGlite, the real-DM opening (Opus 5.5 through the app's bootstrap provider;
    OpenRouter pinned to Anthropic) wrote the opening, and the app's seed hook (Haiku) wrote 8 «heard of» places in a
    river port.
  - The plan and painting (`paint.mjs --records`, 9 stops kept), the disc on the yard and the «heard of» hover all
    pass: `check.mjs --records`, 8/8.
  - The turn naming the lighthouse committed, but the DM called it «the Rock», so it stayed «heard of» (6/7).
  - No retry: what is left of the Part 4 cap would not pay for one. The $0 stand-in run shows the naming path
    (`proof/dry/`).
- Gates on `35d1b440`: typecheck 0, lint 0 warnings, build ok, full suite 3,403 passed / 0 failed / 28 skipped.
  - The first full run had 2 failures: two lists every stage extends (the migration order, the bootstrap module map).
    Both were fixed, and the rerun is clean.
- Report: `docs/runs/town-seed-1-report.md`. Stage total **$0.546** of $3. Stopped here.
