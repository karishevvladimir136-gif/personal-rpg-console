# DUNGEON_1 — progress log

Branch `claude/dungeon-1` from `origin/claude/play-3` (aa8ad1aa). Report: `docs/runs/dungeon-1-report.md`.

- **Baseline** (keys stripped): typecheck 0, lint 0, the suite and build green before any change.
- **Part 1** ($0):
  - The level record, sight and light, fog in the records, the walk outside combat, doors, marching order, and the payload (`src/lib/live2d/dungeon/`).
  - The migration `202612090231_dungeon_1_levels.sql` and the `rpg_dungeon` RPC.
  - The `dungeon` tool hooked into the DM loop.
  - The fight on the level's own grid.
  - The canvas map on the Map tab.
  - Tests: `dungeon-1`, `dungeon-1-sql`, `dungeon-1-loop`.
- **Part 2** (5 live runs, 18 DM turns, Opus 5.5, $3.869). Each run found one fault, which was fixed and tested at $0 before the next run:
  - Run 1: the party could enter a level without moving there, and any place under a level was taken as the next level.
  - Run 2: a stair's cell was refused when named before its room.
  - Run 3: story variance; the DM never left the town.
  - Run 4: the tool never said when to use it.
  - Run 5: the graph whole at the first step, rooms on arrival, enter/walk/promise. The block was 466 tokens.
- **Part 3** ($0.45):
  - Our own sketch → three Nano Banana Pro paintings → fitted to the grid → fog-cut on the server.
  - The painting route is opt-in in play (`RPG_DUNGEON_PAINT=1`).
  - Test: `dungeon-1-paint`.
- **Part 4** ($0):
  - The 20-turn scripted walk of the synthetic three-level mine; its checks (`dungeon-1-walk`); per-turn counts (`walk.json`).
  - The preview `/preview/live2d/dungeon`.
  - Six screenshots (painted, fog-cut), taken against an isolated dev server on port 3417 with no keys.
- **Part 5**: the report, the top of `DEV_STATUS.md`, and the final checks on the final code.
  - Typecheck, lint and build pass.
  - The first full suite run found 3 failures in two existing tests that did not know the hooks; after the fix: 3,415 passed, 0 failed, 28 skipped.

Total spent: $4.32 of the $6 ceiling (`docs/runs/dungeon-1/ledger.jsonl`).
