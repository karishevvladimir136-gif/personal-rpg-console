# DM_LAYER_2 — progress

Branch `claude/dm-layer-2` from `origin/claude/engine-2d-2` (3b7e89e3). Stage text: `docs/stages/DM_LAYER_2.md` on `origin/claude/handoff`.

| Part | State | Notes |
|---|---|---|
| 1 — seeds by place | done | `seeds.ts`, `content-layer.ts`; prep names places + jobs, server draws kinds, second message fills the non-empty rows; door line in «now»; empty-seed flag after the turn; 7 tests |
| 2 — fronts, arcs, villain, dispositions | done | `fronts.ts` (re-exported by `clock.ts`), `arcs.ts`; the digest advances the fronts once a session, carries dispositions, and runs the arc prep once per arc end (`prepNextArc`); marks through `note_world kind content`; 5 tests |
| 3 — the content block | done | `CONTENT_LAYER_EN` (396 tokens by the app's estimate) and `CONTENT_LAYER_RU` (494) in `content-layer.ts`; layer 1, right after the voice layer, only for a campaign whose prep wrote the layer; 1 test |
| 4 — the measure of sagging | done | `scripts/eval/lib/content-metrics.mjs` (rules in its header), CLI `scripts/eval/content-metrics.mjs <journal.json>`; fixture `tests/fixtures/dm-layer-2-journal.json` with hand-counted numbers; no index computed; 1 test |
| 5 — proof | done | typecheck, zero-warning lint and the production build pass; `tests/dm-layer-2.test.mjs` 15 pass; **the full suite on the final candidate: 3,186 tests — 3,158 pass, 0 fail, 28 skipped** (the first run had 4 fails, all from this stage's changes: an older-shape prep wrote one extra fact; a company table's second prep message said «hero» and the audit counted one message a prep; a test pinned `note_world`'s kinds — fixed, then the whole suite run again) |
| 6 — the short campaign, played | done | 3 sessions × 12 turns, 1 arc end, $29.42 (guard $36, ceiling $40), 353 calls in `dm-layer-2-ledger.json`; report `dm-layer-2-report.md`; transcript, journal, metrics, prep and final layer beside it; `docs/PLAY_CONTENT_PROMPT.md` for the owner's own run |
