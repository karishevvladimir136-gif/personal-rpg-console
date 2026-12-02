# Generated files in this folder (ENGINE_2D_3B Part 1)

`<fight>-<painter>.jpg` (ford, lair, winter, mine, village, inn, hall): a top-down painting of a synthetic battlefield,
cut to the field (64 px a cell: 1280 × 768, the lair 1280 × 896). Each was **generated** on 2026-12-01/02 from this
project's own flat sketch of the field (`docs/runs/engine-2d-3b/sketch/`, drawn by `src/lib/live2d-gl/battle-sketch.ts`)
and the campaign's style reference (`../greywater/style.jpg`):

- `-nano`, `-nano2`, `-nano3` — Nano Banana Pro edit (`fal-ai/nano-banana-pro/edit`), prompts 1, 2 (inventory), 3
  (inventory + free-standing things). Its outputs carry Google's SynthID watermark (invisible).
- `-flash` — FLUX.2 [flash] edit (`fal-ai/flux-2/flash/edit`), guidance 4 (two fields, for the comparison).

`paintings.json`: per fight and painter the file, its size and the key of the field it was painted from; `best` — the
one the session chose; `accepted` — whether that one adds nothing the field does not hold (by the session's eye; three
are kept and marked «no»). The prompts, the raw pictures as returned and the measures: `docs/runs/engine-2d-3b/paint/`.
Nothing from a third-party engine, demo or asset pack.

Licence lines on the models' fal pages (read on 2026-12-01, before each model's first call in this stage): Nano Banana
Pro edit — «License: Commercial use permitted», «SynthID digital watermarking on all outputs»; FLUX.2 [flash] edit —
«Commercial use» (page badge; licenseType "commercial"). fal's Terms (2026-09-08, read 2026-12-01): fal does not claim
IP in Output Content and does not warrant it original; the Services are for «personal or internal business use».
