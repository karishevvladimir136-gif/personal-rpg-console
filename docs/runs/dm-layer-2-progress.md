# DM_LAYER_2 — progress

Branch `claude/dm-layer-2` from `origin/claude/engine-2d-2` (3b7e89e3). Stage text: `docs/stages/DM_LAYER_2.md` on `origin/claude/handoff`.

| Part | State | Notes |
|---|---|---|
| 1 — seeds by place | done | `seeds.ts`, `content-layer.ts`; prep names places + jobs, server draws kinds, second message fills the non-empty rows; door line in «now»; empty-seed flag after the turn; 7 tests |
| 2 — fronts, arcs, villain, dispositions | done | `fronts.ts` (re-exported by `clock.ts`), `arcs.ts`; the digest advances the fronts once a session, carries dispositions, and runs the arc prep once per arc end (`prepNextArc`); marks through `note_world kind content`; 5 tests |
| 3 — the content block | done | `CONTENT_LAYER_EN` (396 tokens by the app's estimate) and `CONTENT_LAYER_RU` (494) in `content-layer.ts`; layer 1, right after the voice layer, only for a campaign whose prep wrote the layer; 1 test |
| 4 — the measure of sagging | done | `scripts/eval/lib/content-metrics.mjs` (rules in its header), CLI `scripts/eval/content-metrics.mjs <journal.json>`; fixture `tests/fixtures/dm-layer-2-journal.json` with hand-counted numbers; no index computed; 1 test |
| 5 — proof | in progress | typecheck and zero-warning lint clean; `tests/dm-layer-2.test.mjs` 15 pass; the full suite is running (one failure so far — `fix-s2-b` B1, an older-shape prep wrote one extra fact — fixed in `contentPrepWrites`, that file re-run green); build after it |
| 6 — the short campaign, played | runner ready, not started | `scripts/eval/dm-layer-2/` (world, run, journal, report, scripted); the scripted dry run plays three sessions, the digests, the fronts and an arc end at $0; no paid call yet: $0 |
