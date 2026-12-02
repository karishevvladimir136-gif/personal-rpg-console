# DM_LAYER_2 — progress

Branch `claude/dm-layer-2` from `origin/claude/engine-2d-2` (3b7e89e3). Stage text: `docs/stages/DM_LAYER_2.md` on `origin/claude/handoff`.

| Part | State | Notes |
|---|---|---|
| 1 — seeds by place | done | `seeds.ts`, `content-layer.ts`; prep names places + jobs, server draws kinds, second message fills the non-empty rows; door line in «now»; empty-seed flag after the turn; 7 tests |
| 2 — fronts, arcs, villain, dispositions | done | `fronts.ts` (re-exported by `clock.ts`), `arcs.ts`; the digest advances the fronts once a session, carries dispositions, and runs the arc prep once per arc end (`prepNextArc`); marks through `note_world kind content`; 5 tests |
| 3 — the content block | — | |
| 4 — the measure of sagging | — | |
| 5 — proof | — | |
| 6 — the short campaign, played | — | no paid call yet: $0 |
