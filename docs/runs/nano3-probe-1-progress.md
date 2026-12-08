# NANO3_PROBE_1 — progress

Branch `claude/nano3-probe-1` from `origin/claude/play-3` (b369db31). Cloud session, environment `rpg-console`; **the session's
model is Claude Opus 5.5** (`claude-opus-5-5`; Fable 5.2 was not offered to this session). 2026-12-08.

## Part 0 — the route

- **fal's catalogue, read 2026-12-08 ~20:25 UTC** (`https://api.fal.ai/v1/models?q=nano-banana-3`, no key; and
  `https://fal.ai/explore/google`): **fal lists Nano Banana 3** — `google/nano-banana-3` (text-to-image, 17:21 UTC),
  `google/nano-banana-3/edit` (17:24), `/layer-decomposition`, `/segment`, `/dense-perception`, `/svg-layering`, `/upsample`,
  `/video-to-image` — every one `status: active`, `license_type: commercial`. The full list: `docs/runs/nano3-probe-1/catalogue.json`.
- **The route: fal**, through `APP_FAL_KEY` passed by name as `FAL_KEY` to the one process that pays
  (`scripts/eval/nano3/run.mjs`). `APP_GEMINI_KEY` is not needed (and is absent from this environment). Every other process
  runs with every `APP_*` and `*_KEY` removed; `.env.local` is never written.
- Each endpoint's input schema read from fal's model API (`expand=openapi-3.0`) on the day. What matters for this stage:
  `edit` takes `image_urls`, `seed`, `resolution` (1K / 2K / 4K / 8K), `aspect_ratio`, `thinking_level` (minimal / medium /
  high, default medium), `background` (auto / transparent / opaque; transparent needs png) and **`mask_image_url`** («Optional
  lossless binary PNG mask matching the EXIF-oriented dimensions of `image_urls[0]`. White pixels (>127) are editable; black
  pixels (<=127) remain preserved.») — the only structure-like input; **no sketch / depth / «keep layout» control**.
  `layer-decomposition` takes `image_url`, `num_layers` (3–6) or `layers` («Optional ordered layer descriptions (3 to 6 items),
  starting with Layer 0 (the clean inpainted background) followed by each transparent foreground layer»), `resolution`
  (default 2K), `thinking_level` (default high); it returns «Full-canvas registered PNG layers in z-order (index 0 =
  inpainted background; 1..N = transparent RGBA foreground layers)» — no names, no bounds in the reply's schema.
  `segment` takes `objects` (descriptions) and `placement` (original / centered) and returns transparent cut-outs.

## The terms — quoted verbatim before the first call (fal route)

**fal's licence line for the model** (every Nano Banana 3 page, read 2026-12-08): the page badge **«Commercial use»** (beside
«Partner»), on `https://fal.ai/models/google/nano-banana-3`, `/edit`, `/layer-decomposition`, `/segment`,
`/dense-perception`, `/svg-layering`; the model API gives `"license_type": "commercial"` for each. Unlike the Nano Banana Pro
pages (3C: «License: Commercial use enabled through fal.ai»; «SynthID digital watermarking on all outputs»), **the Nano Banana 3
pages carry no «License:» table line and no line on SynthID, C2PA or watermarking** — none of «synthid», «c2pa», «watermark»
occurs in the six pages' HTML.

**The price line** (the model page and its `llms.txt`): «Billing is based on token usage at $1 per unit. Input text and image
tokens cost $1.764 per million tokens; output text and reasoning tokens cost $8.823 per million tokens; output image tokens cost
$35.294 per million tokens. Total cost varies with the input, resolution, reasoning, and generated cutouts.» (the edit and
the other endpoints: «Text/thinking tokens (per 1M): $1.764 input, $8.823 output. Image tokens (per 1M): $1.764 input, $35.294
output. Changing the resolution parameter significantly affects cost; by default we use 1K.»). fal's pricing API:
`unit_price 1, unit "units"` for every Nano Banana 3 endpoint.

**fal's Terms of Service** (`https://fal.ai/legal/terms-of-service`, «Last Updated: September 8, 2026») — the lines on outputs,
input data and third-party models:

- Use of the Services: «Company grants you a limited, non-exclusive, non-transferable, revocable right to access and use the
  Sites and the Services in accordance with these Terms and applicable Documentation for your own personal or internal business
  use.»
- Outputs: «The AI Features may allow the submission of Customer Input as prompts and generate Output Content based on those
  prompts. Customer must use the AI Features and the Output Content only (i) in a lawful manner and in compliance with all
  applicable laws, rules, and regulations and (ii) in a manner (including with respect to any Output Content) that does not
  infringe or attempt to infringe, misappropriate, or otherwise violate any rights of Company or any third party. […] Due to
  the nature of the AI Features, Output Content may not be unique across users, and the AI Features may generate different, the
  same, or similar Output Content for other users. […] Company does not represent, warrant, or covenant that any Output Content
  will be original, will not infringe rights of any third party (including intellectual property rights), or otherwise entitle
  Company to any intellectual property rights in any Output Content. Customers’ use of the AI Features is at their own risk.»
- Input data (6. Customer Input and Use of the Services): «Customer hereby grants Company a non-exclusive, non-sublicensable,
  royalty-free license to reproduce, use, access, store, display, adapt, translate, modify, create derivative works from, and
  otherwise process any Customer Input to provide the Services.» — «Subject to the license granted to Company in this Agreement,
  Customer owns and retains all right, title, and interest in and to the Customer Input.» — «Company may generate, collect,
  store, use, transfer, and/or disclose to third parties Usage Data […] Usage Data […] may include data based on or derived from
  Customer Input.» (Usage Data is defined as «anonymized or aggregated data […] resulting from the use or provision of the
  Services, which may include data based on or derived from Customer Input.»)
- Confidentiality: «Customer’s Confidential Information includes Customer Input and Output Content generated for Customer.»
- Third-party models (14. Third-Party Content): «Your access to and use of such Third-Party Materials may be subject to
  additional terms, conditions, and policies (including terms of service or privacy policies of the providers of such
  Third-Party Materials).» — «You may not: 1. use or access any Third-Party Materials or any outputs derived from such materials
  to develop, modify, fine-tune, or improve any products or services that compete with those Third Party Materials, including to
  develop, fine-tune, or train any artificial intelligence or machine learning algorithms or models; […] 3. generate or use
  content in a way that replicates or closely mimics the original assets used to train any AI incorporated into Third Party
  Materials.»

**Read against our use** (a private single-user app; pictures kept in its records): nothing here forbids it — the page marks
commercial use, the Terms grant «personal or internal business use», the input stays ours, outputs are confidential to us,
and the only use barred (training a competing model, mimicking training assets) is not ours. **No marking line was found
for Nano Banana 3 on fal**: whether its outputs carry SynthID / C2PA is not stated on the day (Nano Banana Pro's fal page
says SynthID on all outputs; Google's announcement was not checked here — the Gemini route did not run). Recorded for the
owner, not a stop.

## Calls
- **#1 Part 0** (`google/nano-banana-3`, text-to-image, 1K 16:9 jpeg, seed 1, thinking medium by default): ok in 18.8 s, a
  1344 × 756 picture (`docs/runs/nano3-probe-1/part0/part0-t2i-1k.jpg`; a river village, no text). **Billed $0.054045** —
  fal's reply carries `x-fal-billable-units: 0.054044834` (× $1 a unit), so every later line counts fal's own billed units.
  The balance read 8 s after did not move yet ($27.09939066 before and after: fal updates it later). Google's list price for a
  1K picture is $0.034; on fal the same picture with its thinking tokens bills $0.054. **Part 0 passes.**
