# MERGE_PLAY_2 — progress log

Stage `docs/stages/MERGE_PLAY_2.md` (on `origin/claude/handoff`, amendments 1–10). Branch `claude/play-2` from
`origin/claude/engine-2d-3a` (c2ca5c57). Cloud session, Claude Opus 5.5. 2026-12-02.

## Arrival — the six reports (read whole)

| branch | tip | report | owns (code) |
|---|---|---|---|
| `engine-2d-3a` (base) | c2ca5c57 | ✓ | the ruler (`sketch-ruler.ts`), map things (`region-things.ts`, `region-shader.ts`), `townLayout` (`region-state.ts`), 21 kinds (`scene-state.ts`, `scene-kinds.ts`), the look step (`look-step.tsx`, `server/media/look.ts`, `api/visual-frame`), the coast fixture |
| `engine-2d-3b` | f286839e | ✓ | battle sketch/painting (`battle-shapes/sketch/labels/shader/renderer.ts`, `gl-battle-map.tsx`), `figures-2x.ts`, token portraits (`EngineToken.portrait`), the frame fence |
| `engine-2d-3c` | 5698d165 | ✓ | Way A/B/C scripts, `placedBy` / `rulerPlacedPois` (`scene-state.ts`), `overlayScene`, the rim list + coast edge (`region-state.ts`, `region-renderer/shader.ts`), the detail pass |
| `two-hands-1` | 5c1bdf8e | ✓ | the surface (`src/components/play-surface/*`), `intent-sentence.ts`, `lifecycle.ts`, `walk.ts`, `paint-place.ts`, `/api/place/[action]`, the game route |
| `engine-town-0` | 15cb5990 | ✓ (optional, amendment 2: present → merged) | `src/lib/town-view/layout.ts`, `scripts/engine-town/*`, the frozen TOWN harness `scripts/town-{0,1,2,5,11}`, `/preview/live2d/town` |
| `dm-layer-2` | 3a723ded | ✓ | `dm-loop/{seeds,fronts,arcs,content-layer}.ts`, edits to `hidden-layer.ts`, `clock.ts` (re-exports `Front`), `digest.ts`, `context.ts`, `tools.ts`…; `server/hidden-layer-prep.ts`, `session-digest.ts`; `scripts/eval/dm-layer-2/`, `content-metrics` |
| `effects-1` | 3ad67727 | **missing** (only `effects-1-progress.md`) | not merged (amendment 8); a later small merge brings it |

**Where two touch the same file** (from each branch's diff against its merge base):
- `scene-state.ts`, `region-state.ts`, `region-shader.ts`, `region-renderer.ts`, `scene-states.ts`, `fal-ledger.mjs`: 3A → 3C
  only (3C is built on 3A, so no conflict).
- `figures.ts`, `gl-host.tsx`: touched by no merged branch beyond 3A (3B left `figures.ts` unchanged; its figures are `figures-2x.ts`).
- `clock.ts`: DM_LAYER_2 only (the `Front` re-export); TWO_HANDS_1 does not read it.
- `src/lib/live2d/scene.ts`, `src/lib/live2d/server/scenes.ts`: ENGINE_2D_2's last commit 3b7e89e3 (the two `fix-s3-accept-b`
  texts), carried by 3B and DM_LAYER_2 but not by 3A — merged in cleanly with 3B.
- `src/app/preview/live2d/sketch/page.tsx`: 3A (`?set=3a|coast`) and 3B (`?kind=battle`) — auto-merged, both kept.
- `DEV_STATUS.md`: all four of 3A, 3B, 3C, DM_LAYER_2 add a top section; `docs/CLOUD.md`: DM_LAYER_2 adds a row.
- Not touched by any: `eslint.config.mjs` (amendment 10 adds the TOWN ignore), `tests/anthropic-providers-1.test.mjs`
  (amendment 10 adds the frozen-harness allow-line).

## Step 1 — the merge (in the stage's order)

| # | merged | conflicts | resolution |
|---|---|---|---|
| 1 | `engine-2d-3b` → bdf55929 | `DEV_STATUS.md` (both added a top section) | both sections kept, 3A then 3B |
| 2 | `engine-2d-3c` → cf66d481 | none | — |
| 3 | `two-hands-1` → f0a28a28 | none | — |
| 4 | `engine-town-0` → bf266488 | none (textual) | amendment 10 in the merge commit: `eslint.config.mjs` ignores `scripts/town-*/**`; `tests/anthropic-providers-1.test.mjs` allows `scripts/town-1/providers.mjs` (frozen, byte-identical to town-11) with a comment |
| 5 | `dm-layer-2` → 1c8a93e6 | `DEV_STATUS.md` (3C/3A/3B sections against DM_LAYER_2's) | both kept, DM_LAYER_2's after 3B |

After the merge, keys removed: typecheck ✓; zero-warning lint ✓ (whole repository); the stage files
`engine-2d-{0,1,2,3a,3b,3c}`, `two-hands-1`, `engine-town-0`, `dm-layer-2`, `anthropic-providers-1`: **110/110**. Pushed.

## Steps 2–3 and amendments — four workers

Split by file ownership, each in its own worktree from 1c8a93e6, no paid call, keys removed from every process; the lead
integrates: **dm** (step 3's six player's-notes fixes, amendment 10 (a)–(f), the wizard's «Loading Worlds…» hang), **gl**
(battle decisions 1–4 on the renderer side, amendment 1's layout lines, the grade, quiet hotspots, the region painting
layer), **pipeline** (the painter by task, the detail pass, the map twin, the palette words, maps in the lifecycle, the
state builders), **surface** (the ribbon and slider, the roll/damage cards and the turn toast, the hotspot and grade
settings). Shared names: `docs/runs/merge-play-2/contracts.md`.

## Step 5 — `docs/PLAY_PROMPT.md`

Written: one local-session prompt folding `PLAY_PAINTED_PROMPT.md` and `PLAY_CONTENT_PROMPT.md` (both kept, each with a
«superseded» line pointing at it). Screenshots go to a folder outside the repository; only `docs/runs/play-2-owner-notes.md`
(the owner's words about the game) is committed, on its own branch.

## Integration, checks, the paid walk-through, the chain

The four workers' branches merged without conflicts; the lead wired the contracts (the style look and grade into the state
builders, the maps in the lifecycle, the accent, the region prep call, the clock, the damage dice in the public line). Headless checks
of every route, the surface and the walk on the stand-in DM; the paid walk-through (12/12, $4.91 + $0.30 twins); found on the run and
fixed at the root: the region prep paid and lost (no map could paint); the full suite's three failures (two module-map stubs, one
helper rule). Final fresh chain on c0554395: 3,299 tests — 3,271 pass, 0 fail, 28 skipped; typecheck, lint, build,
`check:researcher` ✓. Everything in `docs/runs/merge-play-2-report.md`.
