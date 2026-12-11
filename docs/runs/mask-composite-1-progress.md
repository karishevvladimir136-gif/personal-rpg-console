# MASK_COMPOSITE_1 — progress

Branch `claude/mask-composite-1` from `origin/claude/play-5` (081e770e). Session model: Opus 5.5;
Fable 5.2 was not offered to this session. Autocompact: the session reports the model default (threshold 901,600 of
980,000), not a raised maximum — that setting is the owner's, before the first message.

## Setup (2026-12-10)

- Node 24 (`/opt/node24`), `pnpm install --frozen-lockfile`. `git fetch --unshallow` done.
- Every process that does not pay runs through `scripts/eval/mask-composite/clean.sh` (every `APP_*` and `*_KEY` removed;
  checked: 0 such names inside it). The one paying process is `scripts/eval/mask-composite/pay.sh` (`env -i`: the system
  basics, the proxy and its CA, `FAL_KEY` from `APP_FAL_KEY` and `OPENAI_API_KEY` from `APP_OPENAI_API_KEY`, by name). No
  key value is printed or written anywhere.
- Pixel Studio was **not** opened or fetched by this session: the three ideas were re-done from the stage's own description
  (`docs/stages/MASK_COMPOSITE_1.md`, fix list §K-add 17). Nothing was copied from any repository.

## Parts 1–2 ($0)

- Part 1: `src/lib/pictures/composite.ts`, 11 tests in `tests/mask-composite-1.test.mjs` — pass. Commit f54c9e23.
- Part 2: `src/lib/visual-frame/picture-edit.ts`, `src/lib/live2d/engine/town-plan-edit.ts`, `src/lib/pictures/token-edge.ts`;
  the wiring in `paint-place.ts` (the town plan's first caller), `picture-job.ts` + `pictures-service.ts` (the token edge),
  the seam line (`lifecycle.ts` MapRecord, `use-place-lifecycle.ts`, `surface-states.ts`, `play-surface.tsx`); 7 tests in
  `tests/mask-composite-1-wiring.test.mjs` — pass. Commit e3eee477.

## Terms, read 2026-12-10 before each model's first call

- **Nano Banana 3** (Google, fal `google/nano-banana-3/edit`) and **Seedream 5.5** (ByteDance, fal
  `bytedance/seedream/v5.5/edit`):
  - fal's model API (`api.fal.ai/v1/models?endpoint_id=…`, no key): `"license_type": "commercial"`, `"status": "active"` for both
    endpoints (and for `google/nano-banana-3`).
  - each fal model page (`fal.ai/models/<endpoint>`): the badge «Commercial use».
  - Seedream 5.5's page: «Each output costs **$0.03** at **1K** or **1.5K** … plus **$0.012 per input image per output**. For
    custom dimensions, the output rate is **$0.03** up to and including **2,601,123 pixels** …».
  - Nano Banana 3's page: billing `"billing_unit": "units"`, `"price": 1` (fal bills its units at $1).
  - fal Terms of Service (`fal.ai/legal/terms-of-service`, «Last Updated: September 8, 2026»): «… a limited, non-exclusive,
    non-transferable, revocable right to access and use the Sites and the Services in accordance with these Terms and
    applicable Documentation for your own personal or internal business use.»; «Customer’s Confidential Information
    includes Customer Input and Output Content generated for Customer.»
- **GPT Image 2.6 Sunburst** (OpenAI, `api.openai.com/v1/images/edits`): OpenAI Services Agreement (page «Updated: December
  1, 2025», «Effective: January 1, 2026») 4.1: «Customer: (a) retains all ownership rights in Input; and (b) owns all
  Output. OpenAI hereby assigns to Customer all OpenAI’s right, title, and interest, if any, in and to Output.» 4.2: «OpenAI
  will not use Customer Content to develop or improve the Services, unless Customer explicitly agrees to such use.»
  Prices as the app counts them (`openai-image.ts`): text input $5, image input $8, image output $30 per million tokens.

## Part 3 — the log (ledger: `docs/runs/mask-composite-1-ledger.json`; numbers: `docs/runs/mask-composite-1/results.json`)

- $0 first: the probe's five Nano Banana 3 cut-outs through the token edge. The 40/64-px tokens by the block's centre pixel
  (the spec's «nearest») read as speckle on painted art (k = 14…25). `fitInteger` gained `sample: "box"` (each block's mean
  over its solid pixels, alpha on or off; pixel art still exact; one more test), and the token edge uses it. Commit 8fc8e9bc.
- 23:55 #1 Seedream 5.5 edit (guide) — ready, $0.054, 18 s. Outside the mask: 45.9 % of pixels moved > 8 in the model's
  answer, 0 bytes in the composite. Agreement 0.945.
- 23:55 #2 Nano Banana 3 edit (mask) — ready, $0.069811 (fal's billed units), 13 s. Outside 0.9 % → 0. Agreement 0.999.
- 23:56 #3 GPT Image 2.6 Sunburst edit (markup) — ready, $0.043703 (usage: 1,296 image + 199 text in, 1,078 out), 28 s.
  Outside 41.6 % → 0. Agreement 0.981. All three answers came at 1536 × 864, the source's size: no fitting needed.
- The seam: no model went under the 0.6 floor, so no row carries the warning. At 4× the GPT 2.6 floor shows a straight
  seam on the mask's lower and left edges (its seam measure: 138 of 1,066 edge pairs; Nano 40, Seedream 41).
- 23:57 #4–5 Nano Banana 3 tokens through `runPictureJob` (constable, wolf) — ready, $0.052647 + $0.050023; the model's PNGs
  had 8,469 and 22,436 soft-alpha pixels, the stored 64-px tokens 0 (the stored bytes are the token edge's own output).
- 23:57–23:58 #6–8 Seedream 5.5 on flat magenta (constable, crate stack, a dock hand with a magenta scarf) — $0.042 each.
  Key hue measured 306.6°, 306.1°, 323.0° (all 4,092 border pixels keyed); fringe 2,565 / 1,207 / 2,780 px; kept keyed
  1,556 / 0 / 24,238 px — the scarf kept, but also magenta pockets the figure encloses (between arm and coat).
- fal's balance: 20.217375 before #1, 19.864894 after #8: $0.352480 — the ledger's seven fal lines sum to $0.352481.
  OpenAI has no balance to read; its line is the reply's usage × the listed prices.
- Total: **$0.396184** of Part 3's $2.5 (the stage's $3). No 402, no refusal, no failure.

## Part 4 ($0)

- `docs/THIRD_PARTY.md` (new): Pixel Studio, its URL and licence (MIT © 2026 Alan Frigo), the three ideas learned, nothing
  copied. The attribution line is at the head of `src/lib/pictures/composite.ts`.
- Gates on the final code (bc4f1640), every command through `clean.sh` (no `APP_*`, no `*_KEY`): `pnpm typecheck` pass;
  `pnpm lint --max-warnings 0` pass; `pnpm build` pass; the full suite (`node --test --test-concurrency=2 tests/*.test.mjs`):
  3,740 tests, 3,712 pass, 0 fail, 28 skipped (the same command at the stage's start, before its test files existed: 3,721 tests, 3,693 pass, 0 fail,
  28 skipped).
- `DEV_STATUS.md` updated; the report `docs/runs/mask-composite-1-report.md`.
- Nothing under `dm-loop/`, `fight/`, `loot/`, `leveling/` or `supabase/` changed; no migration; no key value in any file
  (checked by value, printing only a count).
