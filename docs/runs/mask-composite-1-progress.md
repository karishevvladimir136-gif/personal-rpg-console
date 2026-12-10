# MASK_COMPOSITE_1 — progress

Branch `claude/mask-composite-1` from `origin/claude/play-5` (081e770e). Session model: Claude Opus 5.5 (`claude-opus-5-5`);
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

## Part 3 (paid) — the log

(filled in as the calls run; the ledger is `docs/runs/mask-composite-1-ledger.json`)
