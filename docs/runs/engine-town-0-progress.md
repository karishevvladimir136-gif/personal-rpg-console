# ENGINE_TOWN_0 — progress

Branch `claude/engine-town-0` from `origin/claude/engine-2d-3a` (c2ca5c57; its report `docs/runs/engine-2d-3a-report.md` present).

## Arrival (2026-12-02)
- Harness copied from `origin/claude/town-11` byte-identical: `scripts/town-0`, `-1`, `-2`, `-5`, `-11` (57 files; the 41 proofs import
  town-1/2/5 as well as town-0/11, so all five folders came). 57 of 57 identical to the ref; 21 of 21 of TOWN_11's frozen hashes.
- Proofs re-run (`node scripts/engine-town/proofs.mjs`): **41 of 41**, 57 s, `APP_*` and `*_KEY` removed. The records the proofs read
  (TOWN_0–11's docs under `docs/runs/town-*`, TOWN_5's sol-week) are extracted from the ref into a temporary root by `git archive`,
  not copied into this branch. Result: `docs/runs/engine-town-0/proofs-arrival.json`.
