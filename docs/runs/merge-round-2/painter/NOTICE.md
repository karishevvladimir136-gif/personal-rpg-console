# MERGE_ROUND_2 decisions 11/12 — the painter proofs: licences and inputs

Every picture in this folder was **generated** by an image model through fal.ai, by the app's own code
(`scripts/merge-round-2/painter-proof.mjs`), from **synthetic** inputs only — nothing of the owner's game.
Each model's licence line was read on its fal page and is quoted here **before** that model's first call.

## Where and when the lines were read

The fal model pages and fal's Terms of Service were read live from this session's network on
**2026-12-08T23:50:18Z** (UTC; the pages were saved in the session's scratch folder, not in the repository).
The lines below are copied verbatim from those pages.

## Seedream 5.5 edit — `bytedance/seedream/v5.5/edit` (the scene and the seeded town)

- Page badge: «Commercial use»
- The page's model record: `"licenseType":"commercial"`
- Price on the page: «Billing is calculated per output image, including an input-image fee for each output generated.
  Each output costs $0.03 at 1K or 1.5K, $0.0525 at 2K, or $0.1185 at 4K, plus $0.012 per input image per output. For
  custom dimensions, the output rate is $0.03 up to and including 2,601,123 pixels, $0.0525 up to and including
  4,624,220 pixels, and $0.1185 up to and including 8,294,400 pixels (3840×2160).»

## Nano Banana 3 edit — `google/nano-banana-3/edit` (the token cut-out)

- Page badge: «Commercial use» (the same badge on `google/nano-banana-3`)
- The page's model record: `"licenseType":"commercial"`
- Price on the page (edit): «Text/thinking tokens (per 1M): $1.764 input, $8.823 output. Image tokens (per 1M): $1.764
  input, $35.294 output.»
- Price on the page (`google/nano-banana-3`): «Billing is based on token usage at $1 per unit. Input text and image
  tokens cost $1.764 per million tokens; output text and reasoning tokens cost $8.823 per million tokens; output image
  tokens cost $35.294 per million tokens. Total cost varies with the input, resolution, reasoning, and generated
  cutouts.»

## fal's Terms of Service (Last Updated: September 8, 2026)

- «Subject to your payment of the required fees (or credits), Company grants you a limited, non-exclusive,
  non-transferable, revocable right to access and use the Sites and the Services in accordance with these Terms and
  applicable Documentation for your own personal or internal business use.»
- «Customer’s Confidential Information includes Customer Input and Output Content generated for Customer.»
- «Company does not represent, warrant, or covenant that any Output Content will be original, will not infringe rights
  of any third party (including intellectual property rights), or otherwise entitle Company to any intellectual property
  rights in any Output Content.»

## The synthetic inputs

| input | what | from |
|---|---|---|
| `docs/runs/engine-2d-3a/sketch/inn-sketch.png` | the synthetic Greywater inn's flat layout sketch (the GL sketch mode) | ENGINE_2D_3A |
| `docs/runs/engine-2d-3a/sketch/positions.json` (`inn`) | where the sketch put each thing | ENGINE_2D_3A |
| `public/preview/live2d/greywater/style.jpg` | the synthetic Greywater style picture | ENGINE_2D_2 (its own NOTICE beside it) |
| `public/preview/live2d/greywater/style-map.jpg` | its map twin | MERGE_PLAY_2 (its own NOTICE beside it) |
| `townSeedSnapshot("port")` | TOWN_SEED_1's synthetic river port, its plan rendered at 16 px a tile | `src/lib/ui/preview/town-seed-1-snapshot.ts` |
| a foe kind «canal wolf» | one invented line of description | this script |

## The pictures

The table of files, endpoints, sizes, references and dollars is `ledger.jsonl` (one line a call) and `proof.json`
(the results), both in this folder. No key and no URL is recorded in either.

## The results (2026-12-09, three calls, one attempt each, $0.159275 in all)

| proof | file | endpoint | size · refs | dollars | fal's billed units |
|---|---|---|---|---|---|
| scene (the inn sketch + the style picture) | `scene-inn-seedream.jpg` | `bytedance/seedream/v5.5/edit` | 1280×720 · 2 | $0.054 | 1.8 at the listed $0.03 a unit |
| seeded town (the port plan's render + the map style picture) | `town-port-seedream.jpg` (the plan: `town-port-plan.jpg`) | `bytedance/seedream/v5.5/edit` | 1280×768 · 2 | $0.054 | 1.8 at $0.03 a unit |
| token (a cut-out of «canal wolf» + the style picture) | `token-canal-wolf.png` (512 px here; drawn at 1024×1024) | `google/nano-banana-3/edit` | 1024×1024 · 1 | $0.051275 | 0.051275435 at $1 a unit |

The app's price for each call equals what fal billed: $0.03 + 2 × $0.012 for each Seedream picture, and the billed
units for Nano Banana 3.

**The town's drift check:**

- The check failed the painting, so the app would fail the row and keep the plan's render.
- No stop moved: 0 moved and 0 unclear out of 9 lots. The largest shift was 1.875 cells, for the inn.
- The water test failed: IoU 0.431 against the needed 0.6 (kept 0.737, extra 0.491).
- The painting puts the water where the plan has it. The test fails because it sorts each tile into water or land by
  colour, and the muted grey style paints the water close to the land's colour (contrast 27 here, 103 on the plan's
  own render). Measured from the saved JPEG:
  - river ≈ rgb(93,100,110) and basin ≈ rgb(91,101,111);
  - houses ≈ rgb(82,79,79), quays ≈ rgb(92,90,89) and land ≈ rgb(93,89,81).

**The token:** a PNG with an alpha channel. 52.7% of its pixels are fully clear and 6.7% are partly clear; all four
corners are clear.
