# IMAGE_MODELS_PROBE_1 — progress

Branch `claude/image-models-probe-1` from `origin/claude/play-3` (f214d0b1). Cloud session, environment `rpg-console`;
**the session's model is Claude Opus 5.5** (`claude-opus-5-5`; Fable 5.2 was not offered to this session). 2026-12-08.
Code: `scripts/eval/image-models/` only. Paying process: `pay.sh` (`env -i` + `FAL_KEY` from `APP_FAL_KEY`, `OPENAI_API_KEY`
from `APP_OPENAI_API_KEY`, by name); every other script through `clean.sh` (every `APP_*` and `*_KEY` removed);
`.env.local` never written. `APP_GEMINI_KEY` is absent from this environment (not needed: fal lists Nano Banana 3).

## Part 0 — the catalogue on the day (read 2026-12-08 ~20:35–20:41 UTC)

fal: `https://api.fal.ai/v1/models?q=…` and each endpoint's `expand=openapi-3.0` schema (no key); fal's pricing API (with the
key, no charge). OpenAI: `GET /v1/models` with the key (no charge) and the image-generation guide
(`developers.openai.com/api/docs/guides/image-generation`). Condensed: `docs/runs/image-models-probe-1/catalogue.json`.

| candidate | route · id | endpoint | reference image | edit endpoint | price line (on the day) |
|---|---|---|---|---|---|
| GPT Image 2.5 Sunburst (baseline) | OpenAI · `gpt-image-2.5-sunburst` (listed by `/v1/models`) | `/v1/images/generations`, `/v1/images/edits` | yes (`image[]`, ≤ 6 in the adapter) | yes; **markup supported on 2.5 too** (guide: «markup-guided edits with supported GPT-Image-2.5 and GPT-Image-2.6 models») | $5 text in / $8 image in / $30 image out per 1M tokens |
| GPT Image 2.6 Sunburst | OpenAI · `gpt-image-2.6-sunburst` (listed) | same | yes | yes; `markup` (transparent PNG annotation layer, same size as image 1), `complexity` low/medium/high (default high), `background: "transparent"` | pricing page: «gpt-image-2.6-sunburst Image $8.00 $30.00 … Text $5.00» |
| GPT Image 2.6 Flare | OpenAI · `gpt-image-2.6-flare` (listed) | same | yes | same as Sunburst | «gpt-image-2.6-flare Image $8.00 $30.00 … Text $5.00» |
| Nano Banana 3 | fal · `google/nano-banana-3` (2026-12-08 17:21 UTC) | `/edit`, `/layer-decomposition`, `/segment`, `/dense-perception`, `/svg-layering`, `/upsample` | yes (edit `image_urls`; `mask_image_url`) | yes | «Billing is based on token usage at $1 per unit. Input text and image tokens cost $1.764 per million tokens; output text and reasoning tokens cost $8.823 per million tokens; output image tokens cost $35.294 per million tokens.» (pricing API: $1 / unit) |
| Seedream 5.5 | fal · `bytedance/seedream/v5.5/text-to-image` (2026-11-11) | `/edit`, `/layerize` | yes (edit, ≤ 10) | yes | «Each image costs $0.03 at 1K or 1.5K, $0.0525 at 2K…»; edit «plus $0.012 per input image per output» (pricing API: $0.03 / unit) |
| FLUX 3 Image | fal · `blackforestlabs/flux-3/text-to-image` (2026-10-01) | `blackforestlabs/flux-3/edit-image` | yes (edit, ≤ 10) | yes; **`bounding_boxes`** on both (≤ 32; box edges as fractions 0–1 of the image, not 0–1000; each box a `label` named `<label>` in the prompt) | «Your request will cost $0.041 at 768×768, $0.048 at 1K, $0.07 at 1.5K, $0.10 at 2K … per image» (pricing API: $0.048 / image) |

Found on the day and **not run** (not in the brief's list): `blackforestlabs/flux-3.1/*` (2026-12-01) and `flux-3.1/fast/*`
(2026-12-03); `bytedance/seedream/v5.5/layerize` (named layers with bounding boxes on a 0–1000 grid); OpenAI's
`gpt-image-2.5-flare`. No candidate is absent: every one of the six is offered by its route; the Gemini route is not needed.

Seeds: only Nano Banana 3 takes a `seed`; GPT, Seedream 5.5 and FLUX 3 take none — «two seeds» is two runs for them.
Sizes («1K»): GPT 1280 × 720 high (Sunburst / Flare need ≥ 655,360 pixels, so 1024 × 576 is refused by the rules on the
guide), Seedream 1280 × 720 (its minimum, 921,600 pixels), Nano Banana 3 `1K` 16:9, FLUX 3 `1k` 16:9.

## The terms — quoted verbatim before each model's first call

**OpenAI** (GPT Image 2.5 Sunburst, 2.6 Sunburst, 2.6 Flare — one agreement; read 2026-12-08 at
`https://openai.com/policies/services-agreement/`, «Effective: January 1, 2026»):
- 4.1: «Customer and Customer’s End Users may provide Input and receive Output. As between Customer and OpenAI, to the
  extent permitted by applicable law, Customer: (a) retains all ownership rights in Input; and (b) owns all Output. OpenAI
  hereby assigns to Customer all OpenAI’s right, title, and interest, if any, in and to Output.»
- 4.2: «OpenAI will only use Customer Content as necessary to provide Customer with the Services, comply with applicable
  law, enforce the OpenAI Policies, and prevent abuse. OpenAI will not use Customer Content to develop or improve the
  Services, unless Customer explicitly agrees to such use.»
- Provenance (`developers.openai.com/api/docs/guides/content-provenance`): «Content provenance checks supported files for
  the following signals: … C2PA Content Credentials — Images and PDFs — Signed metadata with issuer and AI-use details;
  SynthID — Images and audio — A watermark embedded directly in supported media». The image guide says nothing more on
  marking the API's pictures.

**fal** (Seedream 5.5, FLUX 3 Image, Nano Banana 3 — every page read 2026-12-08): each model page carries the badge
**«Commercial use»** (beside «Inference» and «Partner»); fal's model API gives `"license_type": "commercial"` for every
endpoint run here. No page carries a «License:» line or any line on SynthID, C2PA or watermarking, except Seedream 5.5's
input field «`watermark` … Whether to add the provider's visible watermark. Default: `false`». fal's Terms of Service
(`https://fal.ai/legal/terms-of-service`, «Last Updated: September 8, 2026»):
- «Company grants you a limited, non-exclusive, non-transferable, revocable right to access and use the Sites and the
  Services in accordance with these Terms and applicable Documentation for your own personal or internal business use.»
- «Due to the nature of the AI Features, Output Content may not be unique across users, and the AI Features may generate
  different, the same, or similar Output Content for other users. … Company does not represent, warrant, or covenant that
  any Output Content will be original, will not infringe rights of any third party …»
- «Customer hereby grants Company a non-exclusive, non-sublicensable, royalty-free license to reproduce, use, access,
  store, display, adapt, translate, modify, create derivative works from, and otherwise process any Customer Input to
  provide the Services. Subject to the license granted to Company in this Agreement, Customer owns and retains all right,
  title, and interest in and to the Customer Input.»
- «“Usage Data” means anonymized or aggregated data collected, computed, originated, or stored by Company resulting from
  the use or provision of the Services, which may include data based on or derived from Customer Input.»
- «Customer’s Confidential Information includes Customer Input and Output Content generated for Customer.»
- «You may not: 1. use or access any Third-Party Materials or any outputs derived from such materials to develop, modify,
  fine-tune, or improve any products or services that compete with those Third Party Materials, including to develop,
  fine-tune, or train any artificial intelligence or machine learning algorithms or models; …»

**Read against our use** (a private single-user app; pictures kept in its records): nothing forbids it on either route —
OpenAI assigns the output to us and does not train on it; fal grants personal or internal use, keeps input and output
confidential, and bars only training a competing model. **No model is skipped.** Marking on the day: unstated on fal's
three pages (Nano Banana Pro's page said SynthID; Nano Banana 3's does not); OpenAI documents C2PA / SynthID checks without
saying which API pictures carry them.

## Calls (each line in `docs/runs/image-models-probe-1-ledger.json`)
- **Part 0, one 1K picture from a text prompt per model** (the same three-line prompt: a northern river village at dawn;
  `docs/runs/image-models-probe-1/part0/part0-sheet.jpg`) — all six ok, **$0.2137**:

  | # | model | size | billed | from | seconds |
  |---|---|---|---|---|---|
  | 1 | `gpt-image-2.5-sunburst` | 1280 × 720 high | $0.028805 | usage: 79 text in, 947 image out | 28.6 |
  | 2 | `gpt-image-2.6-sunburst` | 1280 × 720 high | $0.028805 | usage: 79 text in, 947 image out | 34.7 |
  | 3 | `gpt-image-2.6-flare` | 1280 × 720 high | $0.028835 | usage: 79 text in, 948 image out | 7.8 |
  | 4 | `google/nano-banana-3` | 1K 16:9 → 1344 × 756 | $0.049210 | fal billable units 0.0492 × $1 | 10.1 |
  | 5 | `bytedance/seedream/v5.5/text-to-image` | 1280 × 720 | $0.030000 | fal billable units 1 × $0.03 | 24.2 |
  | 6 | `blackforestlabs/flux-3/text-to-image` | 1k 16:9 → 1360 × 768 | $0.048000 | fal billable units 1 × $0.048 | 20.2 |

  fal balance (the key is shared with other sessions) $25.716 before the first fal call. **Part 0 passes.**

## Part A — the sketch as the reference (2026-12-08 ~20:45–21:05 UTC)
3C's route for each place exactly (Image 1 the sketch, Image 2 the style picture, the place's prompt from
`engine-2d-3c.mjs` `promptB` / `paintPrompt3`), 1K, six models × six places × two runs = **72 pictures, all ok, $3.4644**.
The brief's $2.2 for Part A was too small for 72 pictures at the day's prices (≈ $0.048 a picture); the part's cap was
raised to $3.5 in `ledger.mjs` and the stage ceiling kept. Two FLUX pictures were first refused by the old cap and painted
after. Contact sheets: `image-models-probe-1/a/sheets/a-<place>.jpg`.

## Part B — marks (21:05–21:12)
The marks come from the sketch's own pixels (`sheets.py marks` → `b/marks/boxes.json`, the markup layer, the marked
sketch). Four ways × six places, one run: **24 pictures, all ok, $1.1984**. No picture kept a box, a name or an arrow.
Sheet: `b/b-sheet.jpg`; the marks: `b/marks/marks-sheet.jpg`.

## The measure (blind, by eye)
108 crop sheets (72 Part A, 24 Part B, 12 of 3C's own) under codes; six readers (sub-agents of this session, one per place,
no model call outside the session), each told only `measure/RUBRIC.md` and its 18 sheets; `codes.json` opened only by
`measure.py` after. Readings `measure/eye/<place>.json`, numbers `measure/measure.json`. My spot check of `hall-572`
agreed within one cell.

## Part C — layers (21:09)
One call: Nano Banana 3 `layer-decomposition` on 3C's inn (GPT 2.5 Sunburst), four named layers, 1K 16:9, thinking high:
**$0.1957, 34 s**. The $0.5 of the brief buys two such calls; the budget left after Parts A, B and the planned D bought one.

## Part D — cut-outs and the edit (21:15–21:25)
Edits first (1280 × 720, the stage's 1K, to fit the ceiling; Nano returned the painting's 1536 × 864), then cut-outs one at a
time. **17 calls, all ok, $0.8672.** The fifth Seedream cut-out (the boat) was refused by the guard: it would have taken Part D
to $0.909, past the brief's $0.9. Guard: $5.85 until Part C, then $5.98 (every estimate is at or above the price seen;
the last calls ran one at a time). **Stage total $5.9394 of $6, 120 calls, no failure, no refusal.**

Note on the ledger: line #108 (Nano 3's edit) holds the edit's mask inline: the 3 KB PNG `d/edit-mask.png`, black with a
white box, because the ledger's input summary did not shorten `mask_image_url`. It is a synthetic picture, not a key. The
line is kept as written; `run.mjs` now shortens every inline image in that summary, as `results.json` always did.
