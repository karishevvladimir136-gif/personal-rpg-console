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

## Part A — does it hold the plan?

- **The six places**: the five Greywater scenes of 3C (mine, village, road, inn, hall — 7 pins each) and Greywater's town map
  (3C Part 2 — 4 pins): the six of the stage's set that have **a sketch on record and both a Sunburst and a Nano Pro
  painting** to stand beside. MERGE_PLAY_2's seven walk scenes are paintings only (their sketches lived in the sandbox's
  database and were never saved to the repository), so they could not be painted from their plan here.
- **The input, exactly what the painter gets today**: the sketch as Image 1, the style picture as Image 2, 3C's Way B prompt
  (`promptB`: the 3A obedience prompt with the depth line); the map: the ticked sketch + the style picture + `paintPrompt3`
  (ticks). Nano 3 edit, 1K, 16:9, jpeg, thinking medium (the default), seeds 1 and 2. Prompts computed with no key
  (`scripts/eval/nano3/prompts.mjs` → `docs/runs/nano3-probe-1/prompts.json`).
- **#2–#13**: twelve pictures, all ok, 8.9–30.9 s, **$0.050–0.089 each** (the map's seed 1 thought longest: $0.089),
  **$0.683 for the twelve**.
- **The measure, by hand and eye** (`a/eye.json`, rule there): on each picture the ruler's square (15 % of the width) at every
  pin of the sketch; y = the named thing at the pin or touching it inside the square. The cell sheets
  `sheets/a-<place>-cells.jpg` (rows = painters, columns = pins) are what was judged; the row sheets `sheets/a-<place>.jpg`
  and `sheets/a-all.jpg` are the contact sheets.

| place | Sunburst (3C) | Nano Pro (3C / 3A map) | Nano 3 seed 1 | Nano 3 seed 2 |
|---|---|---|---|---|
| mine | 5/7 | 4/7 | 7/7 | 7/7 |
| village | 7/7 | 4/7 | 7/7 | 7/7 |
| road | 7/7 | 7/7 | 7/7 | 7/7 |
| inn | 7/7 | 3/7 | 7/7 | 7/7 |
| hall | 7/7 | 4/7 | 7/7 | 7/7 |
| town map | 4/4 | 4/4 | 4/4 | 4/4 |
| **all** | **37/39** | **26/39** | **39/39** | **39/39** |

  3C's own ruler (a vision model, scenes only) for the same Sunburst / Nano Pro paintings: 32/35 / 18/35; the eye here: 33/35
  / 22/35 — the eye was a little more generous on four pins (listed in `a/eye.json`: the ruler's «no» on Sunburst's inn
  hearth and road marker stone, Nano Pro's village house and inn counter, hall gate), the same rule applied to all four
  painters. By eye beyond the count: Nano 3's two seeds are almost the same picture, and it keeps the sketch's frontal staging
  (the village's houses a row of near-identical gables, as drawn); Sunburst gives more of a three-quarter view.

- **Step 4 — the mask.** The API's only structure-like input is `mask_image_url` on the edit endpoint (an inpainting mask on
  `image_urls[0]`, the BASE: white editable, black preserved); no sketch, depth or «keep layout» control. Nano 3 lost no pin,
  so there was nothing of its own to hold; the mask was run where the app would use it — **one masked Nano 3 edit over each
  painting of the comparison that lost things** (Sunburst's mine, Nano Pro's mine, village, inn, hall: five — no sixth
  picture had a lost pin), white at the lost things' squares, the sketch as Image 2, the things named
  (`scripts/eval/nano3/masks.mjs` → `a/masks.json`). **#14–#18: $0.079–0.131 each, $0.576** (the reply keeps the base's own
  size, 1536 × 864 / 1376 × 768, and thinks longer).

| painting + one masked Nano 3 edit | before | after | what happened |
|---|---|---|---|
| Sunburst mine | 5/7 | 6/7 | the fence painted into its square; the track's stayed grass |
| Nano Pro mine | 4/7 | 4/7 | the mine mouth's square overlaps the headframe: **the headframe erased**; a cart painted in the lamp shed's square |
| Nano Pro village | 4/7 | 7/7 | a second well beside the old one; the lantern and the platform at their pins |
| Nano Pro inn | 3/7 | 6/7 | the quay door and a second chandelier painted; the barrels' square kept its door |
| Nano Pro hall | 4/7 | 6/7 | brazier, torch, hatch painted; the hatch's square overlaps the rack's: **the spear rack erased** |
| **all five** | **20/35** | **29/35** | outside the white 0.2–2.7 % of pixels moved > 8/255 (`a/mask-diff.jsonl`) |

- **Part A's money: $1.259 — over its $1 line by $0.26** (the masked edits cost twice the plain ones; my estimate for the
  guard was the plain edit's). Ledger $1.313 of $3; Parts B and C keep their own lines ($0.8, $0.6), so the stage stays
  under $3.

## Part B — layers from 3C's Sunburst paintings ($0.719 of its $0.8)

- **Input.** 3C's Way B Sunburst painting of the place (`public/preview/live2d/greywater/3c/<id>-B-gpt.jpg`), `resolution`
  1K, 16:9, and `layers` = the clean background + the first five things of the place by name («<label> — only this one thing,
  everything else transparent»; the endpoint's limit is 6 layers, so 5 things a call). Inn and road — the two places 3C's
  ruler found hardest. MAPS_2 is not on the remote (no `origin/claude/maps-2*`), so the comparison is 3C's own ruler point.
- **#19 inn $0.377 (102 s), #20 road $0.341 (81 s)** — `x-fal-billable-units`. Six full-canvas RGBA PNGs each; the reply
  carries **no names** (the only label is the order asked), and **the opaque background comes last**, not first as the
  schema says. Measured by `scripts/eval/nano3/pins.py` (box, centre, largest blob, distance to the sketch pin in % of the
  width, inside = within the ruler's 15 % square); sheets `sheets/b-inn-named.jpg`, `sheets/b-road-named.jpg`.

| place · thing | layer | blob → pin | inside the square | what came back |
|---|---|---|---|---|
| inn · quay door | L0 | 5.3 | yes | the door alone, clean |
| inn · counter | L1 | 8.4 | yes | the counter alone, clean |
| inn · barrels | L2 | 1.5 | yes | two barrels, clean |
| inn · hearth | L3 | 9.4 | centre no, the layer touches the square | the whole hearth and chimney — **3C's ruler lost this one** |
| inn · wheel chandelier | L4 | 1.3 | yes | the chandelier, clean |
| road · signpost | L0 | 3.4 | yes | clean |
| road · ford | L1 | 17.4 | no | **the whole river** — the background came back without water |
| road · stakes | L2 | 3.2 | yes | stakes plus stray posts (largest blob 20 % of the layer) |
| road · old piles | L3 | 7.9 (centre 1.0) | centre yes | the piles in two clumps |
| road · boulders | L4 | 3.8 | yes | every stone of the picture in one layer |

- **Reading:** 9/10 things come back as a layer that sits on its pin; 6/10 are one clean thing. A thing that is a part of
  the land (a ford, «boulders», «stakes») comes back as every instance or as the whole river. **Pins from layers: partly.**
  Cost $0.34–0.38 a call for five things (3C's vision ruler: ~$0.011 a picture); no names in the reply.

## Part C — cut-outs and one edit ($0.333 of its $0.6)

- **Five cut-outs, #21–#25: $0.048–0.062 each, $0.279.** `edit` with the style picture as the only image, `background:
  "transparent"`, png, 1K 1:1, seed 1; the prompt = the record line + «seen from directly above» + the style's words + «a
  transparent background: nothing around it» (`prompts.json` → `c`). 1024 × 1024 RGBA each.
- **Alphas** (`sheets.py alpha` → `c/c-alpha.json`): true RGBA, not a keyed colour — 0.3–0.6 % of pixels half-clear, an edge
  1.2–1.9 px soft, **no stray opaque pixels** away from the thing. 3B's keyed wolf (Nano Pro on flat magenta, $0.15):
  1.3 % half-clear, 1.45 px. **Clean.**
- **At 40 px on 3B's top-down ford** (`sheets/c-cutouts.jpg`, 40 px and 80 px = 40 px at 2×, 3B's wolf last): the boat, the
  crates, the wolf and the dock hand read straight down; the constable is a steep three-quarter view (cap, shoulders and
  boots), still a man with a lantern at 40 px. The wolf's front paws show their pads — a small anatomy slip, invisible at
  40 px. All five read as what they are. **Usable.**
- **The edit, #26: $0.054, 17 s.** Painting: 3A's coast camp (Nano Pro) — the only picture in the synthetic fixtures with
  crates by the water (three crates under a tarp, the sea behind; Greywater has none). Prompt, the stage's words alone:
  «the three crates at the water's edge are gone; scraped squares where they stood»; `aspect_ratio: "auto"`. The reply came
  back at 1318 × 736 (the painting is 1376 × 768) — taken back to the painting's size for the diff, and the floor that
  resize alone makes measured the same way (`sheets.py diff` → `c/c-edit-diff.json`, `sheets/c-edit.jpg`).

| measure (> 8/255 in any channel) | value |
|---|---|
| inside the crates' box (20 % × 24 % of the picture) | 64.8 % moved |
| outside the box | 4.7 % moved — the resize alone moves 2.1 %; **2.9 % above that floor** |
| whole picture, mean absolute difference | 4.0 / 255 |

  By eye: the three crates are gone and three scraped, darker squares sit where they stood; the five barrels, the tarp, its
  poles, the fire and the lean-to stay; what moved outside the box is fine line work (twigs, grass, the tarp's edge), no
  object added or lost. **The edit: clean.**

## Part B, a correction — MAPS_2 is on the remote now

- `origin/claude/maps-2`'s last commit is 20:47 UTC, two minutes after Part B's last call; when Part B started the branch was not on the remote.
  Its Part 1 vision pass (one Haiku 5.5 call a painting, $0.0004) ran on the same two Sunburst paintings. Its two rows are
  copied verbatim into `b/maps-2-rows.json`; `scripts/eval/nano3/vs_maps2.py` → `b/b-vs-maps2.json`:
  **the layer and the vision pass agree within 5 % of the width on 7/10 things** (counter 1.1, chandelier 2.0, stakes 2.2,
  signpost 3.6, boulders 3.8, quay door 4.2, barrels 4.5). They part on the hearth (9.4: the pass was unsure, 0.40, and kept
  the sketch's point on the chimney breast; the layer holds the whole fireplace and chimney), the old piles (7.7: two clumps
  in the layer) and the ford (11.5: the layer is the whole river). MAPS_2's eye counts both paintings 7/7 after its pass.
