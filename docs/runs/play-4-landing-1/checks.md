# PLAY_4_LANDING_1 Part 5 — the stage checks on the final build

The server: `pnpm build`, then `next start -p 3100 -H 127.0.0.1` with `LIVE2D_ENGINE_PREVIEW=1`, no `.env.local`, every
`APP_*` and `*_KEY` removed. Each check ran with the same environment, `PREVIEW_URL=http://127.0.0.1:3100`. $0.

| Check | Command | Result |
|---|---|---|
| WORLD_1 | `node scripts/world-1/check.mjs --shots 2` | 16/16 (`world/check.json`) |
| MAPS_2 | `node --experimental-transform-types scripts/maps-2/check.mjs` | 24/24 |
| MAPS_2 tokens (dry) | `node --experimental-transform-types --no-warnings scripts/maps-2/tokens-check.mjs --dry` | OK |
| Wizard | `node --experimental-transform-types scripts/wizard-polish-1/wizard-check.mjs` | 27/27 |
| Sheet | `node scripts/wizard-polish-1/sheet-check.mjs` | 15/15 |
| Face chip | `node --experimental-transform-types scripts/wizard-polish-1/face-chip-check.mjs` | 17/17 |
| TOWN_SEED_1 | `node scripts/town-seed-1/check.mjs` | 29/29 |
| TOWN_SEED_1, painted | `node scripts/town-seed-1/check.mjs --paintings=docs/runs/town-seed-1/paintings --painted=-s0.5-v2` | 37/37 |
| Composer | `node --experimental-transform-types --no-warnings scripts/picture-composer-1/check.mjs` | 24/24 |
| VIEWS_1 | `node --experimental-transform-types scripts/views-1/check.mjs` | 46/46 |
| FIX_PLAY_1 | `node scripts/engine/fix-play-1-check.mjs <base> <out>` | 10/10 |
| MERGE_PLAY_2 town | `node scripts/engine/merge-play-2-town-check.mjs <base> <out>` | 11/11 |
| MERGE_PLAY_2B | `node scripts/engine/merge-play-2b-check.mjs <base> <out> --part 1|2|3` | Part 3 20/21 (the split's sentence after the 5 s wait); Parts 1–2 time out on a click — as on MERGE_ROUND_2 and play-3 under SwiftShader |
| gl-check | `node scripts/gl-check.mjs --compare e43b4f8e` | all 9 programs same pixels; longest 5.1k tokens on the D3D11 proxy |
