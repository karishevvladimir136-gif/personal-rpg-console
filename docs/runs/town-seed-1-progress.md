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
