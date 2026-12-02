# ENGINE_2D_3C — beauty back: three ways to paint a scene, GPT as a painter, towns laid out by the water

Owner (2026-12-01 18:11 → 18:20 LA), reading ENGINE_2D_3A/3B on the page: **«в трактире лучшая картинка — олд пейнтинг; в зале
самая красивая тоже слева, но прям сильно лучше»** (the old free paintings of ENGINE_2D_1 beat the sketch-painted ones by
far: depth, perspective, light from the hearth; the obedient Nano paintings are flat because the (b) sketch is a flat side
view and the painter paints what it is given); **«Велл-Рич прям оч хорошо»** (the town that had the detail pass);
**«Галлхейвен чуть хуже — странно выглядит, и маяк посередине»** (a lighthouse at the square, red-box roofs: no detail pass,
and the layout rule put a water thing at a street node); **«GPT Image 2 я считаю надо потестить»** (3A amendment 1 was not
read by that session: no column, no «not run» line — the planner's timing); on figures: **«ряд сверху сильно более
симпатичный»** (portrait tokens win — that goes to the merge, not here). The planner's reading: obedience was bought with
beauty; for a **map** the position is the truth (the hero travels by it); for a **scene** the position of a thing is
decoration — the hotspot must sit on the hearth, and where the hearth stands the painter may decide, as long as every thing
of the sheet is there. This stage tries the three ways side by side and lets the owner choose by eye.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Opus 5.5**, ultracode off), branch **`claude/engine-2d-3c` from
`origin/claude/engine-2d-3a`** (815d124f, which carries `docs/runs/engine-2d-3a-report.md`; stop if it is missing). Report
`docs/runs/engine-2d-3c-report.md`; progress `-progress.md`; ledger `-ledger.json` (the 3A ledger script, extended).
English, briefly. Nothing to `main`. DM_LAYER_2 runs in parallel on its own branch and files; ENGINE_2D_3B is finished —
touch no battle, figure or tile file here either. **Money:** fal with `FAL_KEY` (the environment holds it as `APP_FAL_KEY`;
the session's own scripts pass it as `FAL_KEY` to their one process, as 3A did) and OpenAI with `APP_OPENAI_API_KEY` through
the app's own door `src/lib/visual-frame/openai-image.ts` (pure; the caller passes the key; no retry); **ceiling $8**, guard
at $7, every call in the ledger marked by door, 402 stops; licence line per model before its first call (fal's per model;
OpenAI's usage terms line for generated images once); NOTICE beside generated files; `.env.local` never written; every app,
build, test and browser process with `APP_*` and `*_KEY` removed; synthetic fixtures (Greywater, the Saltreach coast);
nothing from any third-party engine or demo. **Files this stage owns:** the 3A set (`scene-state`, `region-state`,
`scene-*`, `region-*`, `sketch*`, the sheet writer, the look step, `scripts/engine/engine-2d-2-*.mjs` and `-3a-*`).

## The painters
- **Nano Banana Pro** (`fal-ai/nano-banana-pro/edit` for the sketch ways, the text-to-image endpoint of the same model for the
  free way) — the truer painter by 2D_2 and 3A.
- **GPT** through `openai-image.ts`: the column is **`gpt-image-2.5-sunburst`** (the app's own record of 2026-10-17: «best
  likeness and adherence in the owner's blind picks», three times cheaper and four times faster than `gpt-image-2`); on
  **two** pictures (the inn, the region) also `gpt-image-2` itself, as the owner named it, to show whether it differs.
  Up to 6 reference images: the sketch (where there is one) and the style reference. **Before the first call:** the exact
  price comes from the response's own usage × `OPENAI_IMAGE_PRICE` (text $5 / image input $8 / image output $30 per million
  tokens); quote one picture's cost in the progress log before the batch; count high. If the key is absent from the
  environment, the GPT columns say «not run» and the stage goes on.
- FLUX.2 [flash] and canny are **not** painted again (3A's verdict stands: flash adds people and lettering; canny is not
  callable). FLUX.2 [pro] from 2D_2 stays as the reference row where it exists.

## Part 1 — three ways for a scene ($3–4)
The five Greywater scenes (mine, village, road, inn, hall), day/clear, each by:
1. **Way A — free painting, truth from the painting.** No sketch. Prompt = the style reference + the sheet's `summary` +
   the list of the sheet's things with their `shape` words («a stone hearth with a fire; a long counter; a stair up; four
   barrels; a barred window…») + the `never` list + «eye level, a painter's perspective, light from the sources named».
   Then the **ruler in search mode** (3A Part 1's old column) finds every thing and gives its (x, y); **hotspots are placed
   where the ruler found them** (`EngineSceneState` gains `placedBy: "sheet" | "ruler"` per feature; the sheet's own
   coordinates are kept as the fallback when the ruler says «not found» — the feature is then drawn by the (b) layer on
   top, not lost). A thing the ruler cannot find after one repaint is reported. Nano and GPT.
2. **Way B — the sketch, with depth.** The 3A sketch and the 3A obedience prompt, with the flatness taken out: «the camera
   at eye level, a three-quarter view; depth and perspective; the light from the sources in the sketch (the hearth, the
   window, the lamp); every thing stays where the sketch puts it». The coordinate ruler as in 3A (displacement). Nano and
   GPT.
3. **Way C — 3A as it stands** (the obedient Nano painting already on the branch): the reference row, not repainted.
4. **The rows:** per scene one row — (a) ENGINE_2D_1's old painting · A-Nano · A-GPT · B-Nano · B-GPT · C. Under each:
   found / lost (all ways) and median / max displacement (B and C only — A claims no positions). A `rows-all.jpg`. Then the
   scene (a) layer on top of every candidate (hotspots, light, weather, figures) — screenshots desktop and phone, because
   the owner judges the scene as it will be played, not the bare painting.
5. **Recorded, not scored:** the planner expects A to win the eye on inn/hall/mine, B to land between, GPT to tie Nano on
   beauty and lose on obedience; the owner decides per scene on the rows.

## Part 2 — GPT on the maps ($1)
6. The region, Vell's Reach and Greywater village by the sketch route (3A Part 2's prompt) on `gpt-image-2.5-sunburst`
   (and `gpt-image-2` on the region); the coordinate ruler; a column beside Nano in the 3A map table. The map's truth is
   its positions, so here obedience decides, not the eye.

## Part 3 — towns by the water, the detail pass for every town ($1–2)
7. **The rim list** (`region-state.ts` `townLayout`): a known place whose kind or `where` words say **lighthouse,
   harbour, quay, dock, pier, beach, shore, ferry, mill** joins gate and bridge at the rim — on the water's side (the
   town's river or coast edge), never at the square; the square keeps hall, market, temple, inn. Test: a coast town with a
   lighthouse puts it on the shore cell.
8. **The detail pass on every town** (3A Part 2 item 6, kept on Greywater: the second edit at 2752 × 1536 «add detail
   inside the lines; move nothing») becomes the default town step; Gullhaven and Hollow re-painted with the rim fix and the
   pass; ruler before and after; rows (3A's Gullhaven · now).
9. The prompt's house words: «houses as roofs of timber and thatch and slate seen from above, each with its yard; never a
   row of identical boxes» — recorded whether the boxes go away or the pass alone does it.

## Part 4 — proof
10. Tests for `placedBy`, the ruler-placed hotspot path (a found thing moves the hotspot; a lost thing keeps the sheet's
    point), the rim list; the headless scene/region checks re-run; typecheck, zero-warning lint, build, the full suite; the
    ledger totalled by door; fal and OpenAI balances before and after as the providers report them.

## What the report holds
Five lines at the top: Way A found/lost per scene (Nano, GPT) · Way B median/max/lost (Nano, GPT) · GPT on maps
median/max · Gullhaven rim fix + detail pass ruler before/after · GPT price per picture as billed — each a number or the
first failing step; the rows; the screenshots with the layer on; «Needs the owner»: **the way per scene** (his eye, the
rows), whether `gpt-image-2` differed from 2.5 on the two pictures, and the house words.

## Launch prompt
«Read `docs/stages/ENGINE_2D_3C.md` to the end (on `origin/claude/handoff`), `docs/runs/engine-2d-3a-report.md` and
`-progress.md` on `origin/claude/engine-2d-3a`, that branch's `src/lib/live2d/engine/*`, `src/lib/live2d-gl/{scene-*,region-*,sketch*}`,
`scripts/engine/engine-2d-2-*.mjs`, `scripts/engine/engine-2d-3a-*.mjs`, and `src/lib/visual-frame/openai-image.ts`. Branch
`claude/engine-2d-3c` from `origin/claude/engine-2d-3a` (stop if its report is missing). DM_LAYER_2 runs in parallel on its
own branch: touch no `dm-loop`, `server/dm` or `scripts/eval` file; touch no battle, figure or tile file. Do Parts 1–4 in
order, commit and push after each; paid calls to fal with `FAL_KEY` (from `APP_FAL_KEY`, passed only to your own script's
process) and to OpenAI through `openai-image.ts` with `APP_OPENAI_API_KEY` from the environment (if absent, the GPT columns
say «not run»); ceiling $8, guard at $7, every call in the ledger marked by door, each model's licence line before its
first call, one GPT picture's billed price quoted before the batch; no DM call, no video; synthetic fixtures only; nothing
from any third-party engine or demo; app processes with `APP_*` and `*_KEY` removed; never write `.env.local`. Write
`docs/runs/engine-2d-3c-report.md` with the five lines at the top; push with all rows and screenshots. Nothing to main.
English, briefly.»
