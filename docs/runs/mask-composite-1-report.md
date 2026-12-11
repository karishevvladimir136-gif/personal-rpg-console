# MASK_COMPOSITE_1 — report

- **Branch:** `claude/mask-composite-1` from `origin/claude/play-5` (081e770e). Final code commit bc4f1640; this report,
  `docs/THIRD_PARTY.md` and `DEV_STATUS.md` are the two commits after it (docs only).
- **Parts:** 1 pass · 2 pass · 3 pass · 4 pass (typecheck, lint with 0 warnings, build; the suite below).
- **Cost:** **$0.396184** of the $3 ceiling (Part 3's cap $2.5; Parts 1, 2 and 4 $0). Ledger:
  `docs/runs/mask-composite-1-ledger.json`. fal's balance moved $0.352480 over the seven fal calls; their ledger lines sum to
  $0.352481. No 402, no refusal, no failed call.
- **Suite (final code, no keys):** 3,740 tests, 3,712 pass, **0 fail**, 28 skipped
  (`node --test --test-concurrency=2 tests/*.test.mjs`); at the stage's start, before its test files: 3,721 / 3,693 / 0 / 28.
- **Written by:** Opus 5.5 (Fable 5.2 was not offered to this session).

Progress: `docs/runs/mask-composite-1-progress.md`. Pictures: `docs/runs/mask-composite-1/` (NOTICE.md there).

## Part 1 — the library (`src/lib/pictures/composite.ts`, $0)

The attribution line is at the head of the file; `docs/THIRD_PARTY.md` names Pixel Studio (MIT © 2026 Alan Frigo) and
what was learned. Nothing was copied: the session never fetched Pixel Studio's code.

- `compositeProtected(source, candidate, mask)`: the mask binarised at 128; inside → the candidate, outside → the
  source, all four bytes; a self-check throws if one protected byte moved. Report: edited / protected pixels, empty or
  full mask, `candidateAgreement` (protected pixels within 32/255 on every channel), the warning under 0.6. Another size →
  `geometry_mismatch` with both sizes.
- `keyMask` / `cutByKey`: the key hue measured on the border (circular median; under half the border saturated → no key);
  a flood from the border; the fringe ring within 2× the tolerance gets alpha by hue distance; a key-coloured patch inside
  the figure stays.
- `binarizeAlpha(image, 128)`; `fitInteger(image, W, H)`: whole factors only, content centred.
- Also: the guide (mask area flat magenta), the markup (red outline), `changedShare`, `seamReport`, `exactFactor`.

Tests `tests/mask-composite-1.test.mjs` — 12, all pass:

| Test | |
|---|---|
| a candidate that changed every pixel: outside identical byte for byte (hidden RGB too), 400 edited, agreement 0 and the warning | pass |
| a candidate equal outside: agreement 1.0, no warning; small noise outside still agrees | pass |
| off-grid → `geometry_mismatch` with both sizes; a mask of another size → `mask_mismatch` | pass |
| empty mask → the source, with its warning; full mask → the candidate, agreement null | pass |
| mask binarised at 128 (grey, white on transparent); the self-check throws on a moved protected pixel | pass |
| keyed picture: hue measured on the border, the border goes, a magenta patch inside stays; the fringe | pass |
| no dominant key → null; the key hue round red is a circular median | pass |
| `binarizeAlpha`: partial alpha before, none after, RGB unchanged | pass |
| a 2× candidate fits back byte for byte; up by replication | pass |
| a cut-out to the token: content by alpha, smallest whole factor, centred, every pixel one of the input's | pass |
| (Part 3) the token's block-mean sampling: pixel art exact, a block's mean, alpha on or off | pass |
| the guide, the markup, the measures | pass |

## Part 2 — the two wiring points ($0)

**1. `editPictureByMask(ctx, pictureId, maskPng, words, options)`** — `src/lib/visual-frame/picture-edit.ts`.
Each model aims its own way:
- Nano Banana 3: `mask_image_url`.
- Seedream 5.5 edit: the source plus a magenta guide, at a whole multiple of the source's size.
- GPT Image 2.6 Sunburst: the markup file, through our own multipart call.

The answer is then scaled back by a whole factor (anything else fails the row as `geometry_mismatch`) and composited. The
result is a **new** picture row: a `redraw`, a revision whose `referenceIds` name the old row, and the old row stays
loadable. The report (agreement, outside before and after, the seam measure) is on the new row's private shot. Cost is
kept on a failed row. An empty mask makes no call and no row. A JPEG source or a mask of another size is refused before
any row.

The seam warning travels as `shot.edit.seam` → `MapRecord.seam` → the map painting. The play surface then shows the small
line «на краю может быть шов — перерисовать?» / «the edge may show a seam — redo?».

**First caller: the town plan's change** (`editPlanMap` in `src/lib/server/media/paint-place.ts`; the mask from
`src/lib/live2d/engine/town-plan-edit.ts`). When a town's plan changes in a part, the mask is:
- the changed tiles, plus one tile round them;
- every plot added, removed or changed in kind, as its whole rect.

If that mask is at most 20 % of the plan, the last painting (a ready PNG from the plan painter, with the plan on its row)
is edited by Seedream 5.5 with the new plan's render as image 3. The plan's drift check is the gate on the composite. A
plan with no change, or a bigger one, is painted whole as before.

Test coverage: the mask is tested on a real town («port» with an added smithy). The call inside `paint-place.ts` is
checked line by line in the test, not run end to end; it needs the server.

**2. The token cutter's edge** — `src/lib/pictures/token-edge.ts`, called in `picture-job.ts` for token cut-outs:
- alpha binarised; a picture with no alpha is first cut by its measured key;
- then a whole-factor fit to 64 × 64 px.

The old path (the model's PNG as it came) stays behind `RPG_TOKEN_EDGE=model`.

Tests `tests/mask-composite-1-wiring.test.mjs` — 7, all pass (request shapes; new row and old untouched; seam warning,
off-grid failure with cost, empty mask, JPEG and mask refusals; GPT markup and no key in an error; the first caller's
mask; the token edge; the job's default and the flag).

## Part 3 — the proof on the probe's cases ($0.396184)

### The edit: 3C's inn, «The three barrels by the quay door are gone; scraped flagstones where they stood.»

Source: `docs/runs/engine-2d-3c/paint/inn-b-gpt.jpg` (1536 × 864) converted to PNG. The edit accepts PNG only; the app's GPT
pictures are JPEG (see «Needs the owner»). The probe's mask: box [0.135, 0.47, 0.335, 0.73] = 308 × 225 px = 69,300 px.
All three answers came at 1536 × 864, so no fitting was needed.

| Model (aim) | Outside moved > 8, model's answer | Outside, composite | Agreement | Seam pairs / 1,066 | Cost | Time |
|---|---|---|---|---|---|---|
| Nano Banana 3 (mask) | 0.9 % | **0 bytes** | 0.999 | 40 | $0.069811 | 13 s |
| Seedream 5.5 (magenta guide) | 45.9 % | **0 bytes** | 0.945 | 41 | $0.054 | 18 s |
| GPT Image 2.6 Sunburst (markup) | 41.6 % | **0 bytes** | 0.981 | 138 | $0.043703 | 28 s |

The probe measured 1.0 % / 8.6 % / 43.7 %, but on JPEG answers at 1280 × 720 against a scaled source. Here the answers
are PNG at the source's size. Seedream 5.5 shifts the whole picture's tone a little: 46 % of pixels moved more than 8/255,
but 94.5 % stay within 32/255.

"0 bytes" was counted three times:
- by the composite's own self-check;
- by the proof script, outside the app's code;
- again in PIL.

Each composite's pixels inside the mask are the answer's. The sha256 of the source, each answer and each composite is in
`results.json`.

Sheets in `docs/runs/mask-composite-1/edit/`:
- `<model>-sheet.jpg`: source / answer / composite / diff, the seam cells circled on the composite;
- `<model>-edge-zoom.jpg`: 2×, the mask ± 48 px;
- `seam-crops.jpg`: the two worst seam cells of each model at 4×, source above composite.

### The cut-outs

Nano Banana 3, live through `runPictureJob` (the app's token job, default path). Sheet: `cuts/nano3-live-sheet.jpg`.

| Subject | Soft-alpha px in the model's PNG | Stored token | Soft px, 40-px old path (smoothed) | Soft px, 40-px new | Cost |
|---|---|---|---|---|---|
| constable | 8,469 | 64 × 64, 0 soft (factor 15) | 378 | 0 | $0.052647 |
| wolf | 22,436 | 64 × 64, 0 soft (factor 14) | 378 | 0 | $0.050023 |

The stored bytes are byte for byte the token edge's own output.

The probe's five Nano Banana 3 cut-outs, at $0 (sheet: `cuts/probe-nano3-sheet.jpg`): 5,923–21,748 soft px before, 0
after, at 40 and 64 px. In the old path smoothed to 40 px, 272–383 soft px remain.

**Changed after seeing it:** shrinking a painted figure 14–25× by taking each block's centre pixel (the spec's «nearest»)
gave crisp edges but a speckled inside (the sheet's middle 40-px column). The token now takes each block's **mean** over
its solid pixels: still whole factors and hard alpha, and pixel art is still exact. It is the last column, and it reads
cleanly. Nearest stays the default everywhere else.

Seedream 5.5 on flat magenta, cut by the measured key (sheet: `cuts/seedream55-keyed-sheet.jpg`), $0.042 each:

| Subject | Key hue measured | Border keyed | Removed | Fringe (alpha by distance) | Kept key-coloured |
|---|---|---|---|---|---|
| constable | 306.6° | 4,092 / 4,092 | 735,892 | 2,565 | 1,556 |
| crate stack | 306.1° | 4,092 / 4,092 | 552,464 | 1,207 | 0 |
| dock hand, magenta scarf | 323.0° | 4,092 / 4,092 | 681,308 | 2,780 | 24,238 (the scarf) |

The key is measured, not assumed: Seedream's «magenta» came at 306°–323°, not 300°. The scarf survives. **The limit:**
magenta pockets enclosed by the figure (between arm and coat) are also kept, so they stay pink. The flood from the border
cannot tell an enclosed pocket from a scarf. The app's token cutter is still Nano Banana 3 with real alpha, so this only
matters for a model without alpha.

## The seam

- **Lowest agreement: Seedream 5.5 (0.945).** Its seam is faint: at 4× the flagstone joints step slightly at the mask's
  lower-left corner; at 1× it is hard to see.
- **Visible: GPT Image 2.6 (agreement 0.981).** Its floor inside the mask has its own joints and a warmer tone, so a
  straight horizontal seam shows on the mask's lower edge, and a vertical one on its left (`seam-crops.jpg`, right half).
  Agreement looks outside the mask, so it did not catch this; the seam measure did (138 of 1,066 edge pairs, against
  Nano's 40 and Seedream's 41).
- No model went under the 0.6 floor, so no row carries the warning.

**Proposal (not built): a one-pixel feather.**
- A setting `feather: 0 | 1` on `compositeProtected`. At 1, the mask's inner edge ring (1,062 px here, 1.5 % of the mask)
  takes the mean of the answer and the source.
- The outside stays byte-exact, so the self-check is unchanged.
- Cost: $0, about 1 ms per edit, about 20 lines and two tests.
- It softens a one-step jump in tone. It will **not** join GPT's misaligned floor joints; a wider feather would ghost them.
- For that case, the measured cure is cheaper: also show «redo?» when seam pairs pass 10 % of the edge. That would flag
  GPT's 13 % and not Nano's or Seedream's 4 %.

## Needs the owner

1. **The token's look.** Tokens are now stored at 64 px with a hard edge, shrunk by block mean. The old path is still
   there behind `RPG_TOKEN_EDGE=model`. Compare the last three columns of `cuts/nano3-live-sheet.jpg`. Keep the new
   default?
2. **One change against the spec's words.** The token shrink is block mean, not nearest (Part 3, above). Accept it?
3. **The seam line.** It did not show for GPT 2.6's visible seam. Choose one:
   - add the seam measure as a second trigger ($0);
   - the one-pixel feather;
   - both;
   - neither.
4. **«redo?» has no button.** The line shows; redoing needs a small server action. Build it in a later stage?
5. **Which model edits the town plan.** I wired Seedream 5.5 (the plan painter's own brush). Nano Banana 3 had the
   cleanest edge here (agreement 0.999, fewest seam pairs) at $0.07 against $0.054. Switch?
6. **JPEG pictures.** The edit takes PNG sources only; the app's GPT paintings are JPEG. Before any caller beyond the town
   plan (which is PNG), either add a JPEG decoder or have those painters return PNG. Which?
7. **A failed plan edit** leaves that key's town on its plan render. It does not fall back to a whole repaint, to avoid
   paying twice. Fine?
8. **The keyed cut's limit.** Enclosed key-coloured pockets stay. Nano Banana 3 remains the token cutter, so the keyed
   path is only a fallback. Fine?
9. **Session setting.** The autocompact threshold was the model's default, not the maximum the stage asked for; that is
   set before the first message.
10. **Merging.** This branch is play-5 plus this stage; nothing went to `main`.
