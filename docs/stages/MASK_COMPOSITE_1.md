# MASK_COMPOSITE_1 — a picture edited by mask keeps every byte outside it; the token's edge cut by the measured key

The 2D layer's promise is a picture that changes with the player's acts — the barrels gone, the grove burnt, the door
open — and otherwise **stays the same**: a picture that does not match the words is worse than no picture, and a
picture that drifts between turns is the same fault in time. IMAGE_MODELS_PROBE_1 (its report, `origin/claude/image-models-probe-1`,
Part D's edit) measured what an edit does to the rest of the frame: Nano Banana 3 with a mask changed **1.0 %** of the
pixels outside the box, Seedream 5.5 by words 8.6 %, GPT Image 2.6 by markup **43.7 %** — it re-renders the frame.
The remedy is not a better model but a line of code: **copy the model's answer only inside the mask, byte for byte,
and keep the source everywhere else** — then the outside is 0 by construction for any model, and a second number says
whether the model repainted the protected area anyway (a seam at the mask's edge). The owner found this in Pixel Studio
(`github.com/alanfrigo/pixel-studio`, MIT © 2026 Alan Frigo, read on 12-10; `python/pixel_pipeline/operations.py`
`composite_protected` and `_key_mask`): their table reads 0 pixels outside for GPT Image 2.6 Flare and Gemini 3.1
Flash with 99 % and 96 % agreement. **Nothing is copied from that repository**: the three ideas are re-done in our
TypeScript on our own PNG codec, with an attribution line naming the project and its licence at the head of the file.

Read first: `docs/runs/image-models-probe-1-report.md` and `scripts/eval/image-models/` (`run.mjs`, `steps.mjs`,
`measure.py`) on `origin/claude/image-models-probe-1`; `src/lib/visual-frame/fal-image.ts` (the model table, the token
cutter `TOKEN_CUTTER_MODEL`, `transparent`), `src/lib/visual-frame/picture-job.ts`, `src/lib/live2d/dungeon/server/png.ts`
(our `decodePng` / `encodePng`), `src/lib/live2d/dungeon/server/paint.ts` (`cutPainting`, the one way pixels reach a
client), `src/lib/live2d/engine/town-plan-paint.ts` (Seedream's edit endpoint over the plan), and the fix list
§K-add 17 on `origin/claude/handoff`.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, Fable 5.2 if offered — else Opus 5.5, the report says which;
ultracode off; **set the autocompact threshold to the maximum before the first message**), branch
**`claude/mask-composite-1` from `origin/claude/play-5`** (new files and the two named wiring points only; nothing in
`dm-loop/`, `fight/`, `loot/`, `leveling/` — the DM's page is the diet's). Report `docs/runs/mask-composite-1-report.md`;
progress `-progress.md`; pictures under `docs/runs/mask-composite-1/` with a `NOTICE.md` (each fal model's licence line
quoted before its first call, as the probe did). English, briefly. Nothing to `main`; no force-push. **Ceiling $3**:
Parts 1–2 $0; Part 3 ≤ $2.5 (the probe's edit re-run on three models and the cut-outs); the rest margin. `FAL_KEY` by
name, never printed; every other process with `APP_*` and `*_KEY` removed; no `api.anthropic.com`; a 402 stops the part;
a refusal quoted verbatim. The «Needs the owner» list at the end is answered in the planner's room: write it and stop.

## Part 1 — the library, `src/lib/pictures/composite.ts` ($0, pure functions on `Rgba`, tests on synthetic PNGs)

1. **`compositeProtected(source, candidate, mask)`** → `{ image, report }`. The mask is binarised first (≥ 128 → 255);
   `out[p] = candidate[p] where mask[p] = 255 else source[p]`, all four bytes, RGB under alpha 0 included. Then the
   self-check: every protected pixel of `out` equals `source` byte for byte, else throw — the function cannot return a
   picture that broke the promise. The report: `editedPixels`, `protectedPixels`, `emptyMask`, `fullMask`, and
   **`candidateAgreement`** — the share of protected pixels where the candidate differs from the source by ≤ 32/255 on
   every channel; below **0.6** a warning «the model repainted the protected area; a seam at the mask's edge is likely».
   A size mismatch (the model answered off the grid) throws `geometry_mismatch` with both sizes; the caller rescales
   by an integer factor only (item 4) or rejects the candidate.
2. **`keyMask(image, { hueToleranceDeg = 12, minSaturation, minValue })`** → the background mask by the **measured key**:
   the key hue is the median hue of the saturated border pixels (all four edges); fewer than half the border saturated →
   «no dominant key» (null); a pixel is background when its hue is within the tolerance (circular) and its saturation and
   value pass the floors. Then **`cutByKey`**: the flood from the border through the key mask (so a keyed colour *inside*
   the figure survives), alpha set to 0 there, and the edge cleaned of the key's fringe (the one-pixel ring whose hue is
   within 2× tolerance gets alpha by distance).
3. **`binarizeAlpha(image, threshold = 128)`** and **`fitInteger(image, logicalW, logicalH)`**: alpha fully on or off;
   scaling only by whole factors (nearest neighbour), then crop-and-fit to the logical size with the content centred —
   never a fractional resample. For the 5-ft grid's tokens (40 px, 64 px) and for a candidate that came back at an
   integer multiple of the source.
4. Tests (`tests/mask-composite-1.test.mjs`): a 64×64 source with hidden RGB under alpha 0, a candidate that changed
   every pixel, a 20×20 mask → outside identical byte for byte, `editedPixels` 400, agreement 0 and the warning; the
   same candidate equal to the source outside → agreement 1.0, no warning; an off-grid candidate → `geometry_mismatch`;
   an empty mask → identical output and the `emptyMask` warning; a keyed picture (magenta border, magenta patch inside
   a figure) → the patch survives, the border goes; a 2× candidate fits back by `fitInteger` with no resample.

## Part 2 — two wiring points ($0 in code)

1. **Every mask edit in the app goes through the composite.** Today no app path edits by mask (the probe's edit was a
   script); the token cutter and the plan painter call the models whole. Add one server function,
   `editPictureByMask(pictureId, maskPng, words)` in `src/lib/visual-frame/picture-edit.ts`: the model's edit endpoint
   from the table (Nano Banana 3 `mask_image_url`; Seedream 5.5 `edit` with the source and a **guide** — the source with
   the mask region flat magenta — as references; GPT 2.6 by markup) → the candidate → `fitInteger` if off by a whole
   factor → `compositeProtected` → the new picture row (a revision of the old, never overwriting it; the old stays
   loadable) with the report in its JSON. The agreement warning is kept on the row and shown as a small line under the
   picture («the edge may show a seam — redo?»). No new screen: the edit is called by the existing scene and plan paths
   where a region changes (the town plan's drift after a fire or a build, `town-plan-drift.ts`, is the first caller;
   the moment picture is a later stage).
2. **The token cutter's edge.** `picture-job.ts`'s token path: after Nano Banana 3's transparent PNG, `binarizeAlpha` →
   `fitInteger` to the token's size; and for a model without native alpha (Seedream on a keyed ground), `cutByKey` first.
   The probe's 256-px cut-outs on three grounds are the fixture; the old path stays behind a flag for the comparison.

## Part 3 — proof on the probe's own cases (≤ $2.5)

1. **The edit, re-run.** The probe's inn painting and its one edit («the three barrels by the quay door are gone»), the
   same box, on the three models through `editPictureByMask`: the outside-the-box diff before the composite (the
   probe's number, as a check that the harness matches: ≈ 1 % / 8.6 % / 43.7 %) and **after** (must be 0 for all three,
   by the self-check), plus `candidateAgreement` per model, and the contact sheet source / candidate / composite / diff
   with the seam, if any, circled by the measure. ≈ $0.20 a model.
2. **The cut-outs.** The probe's Part D kinds at 256 px: Nano 3's transparent PNG through `binarizeAlpha` + `fitInteger`
   (edge pixels with partial alpha before → 0 after; the 40-px token on the 5-ft grid side by side with the old path), and
   Seedream 5.5 on a magenta ground through `cutByKey` (the key hue measured, the fringe count, a keyed patch inside the
   figure kept). ≈ $0.30.
3. **The seam question answered with a number:** for the model with the lowest agreement, is the seam visible at the
   mask's edge on the sheet? If yes, the stage proposes (does not build) the one-pixel feather at the mask's edge as a
   setting, with the cost in the report.

## Part 4 — gates and the report

Typecheck, lint, the full suite, build; the attribution line in `composite.ts` and a line in `docs/THIRD_PARTY.md` (new
if absent: project, URL, licence, what was learned — not copied); `DEV_STATUS.md` updated. The report: the five lines
(branch and final commit; pass/fail per part; the cost ledger; the suite count; the model that wrote the stage); Part 1's
tests; Part 2's two wiring points with the first caller; Part 3's two tables and sheets; the seam answer; «Needs the
owner» — then stop.

## Launch prompt
Read `docs/stages/MASK_COMPOSITE_1.md` and `docs/CLOUD.md` on `origin/claude/handoff`, then
`docs/runs/image-models-probe-1-report.md` and `scripts/eval/image-models/` on `origin/claude/image-models-probe-1`,
`src/lib/visual-frame/fal-image.ts`, `src/lib/visual-frame/picture-job.ts`, `src/lib/live2d/dungeon/server/png.ts`,
`src/lib/live2d/dungeon/server/paint.ts` and `src/lib/live2d/engine/town-plan-paint.ts` on `origin/claude/play-5`, and
`docs/stages/PLAY_2_FIX_LIST.md` §K-add 17 on `origin/claude/handoff`. Branch `claude/mask-composite-1` from
`origin/claude/play-5`. Part 1's library with tests at $0; Part 2's two wiring points; Part 3's proof on the probe's
cases, ≤ $2.5, each fal model's licence line quoted before its first call; nothing copied from any repository — the
attribution line and `docs/THIRD_PARTY.md`; `FAL_KEY` by name, never printed; every other process with `APP_*` and
`*_KEY` removed; nothing in `dm-loop/`, `fight/`, `loot/`, `leveling/`; nothing to main, no force-push. Write
`docs/runs/mask-composite-1-report.md`; «Needs the owner» at the end — then stop.
