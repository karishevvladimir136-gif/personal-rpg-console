# IMAGE_MODELS_PROBE_1 — which of this autumn's painters holds our plan, takes our marks, and cuts out our tokens?

This stage widens `NANO3_PROBE_1` (12-08 12:15) after the planner's scan of 12-08 15:1x. Since June four things shipped
that land on the maps problem we have been solving by hand (ENGINE_2D_3C: the engine plans, the painter colours; MAPS_2
Part 1: our cell→painting mapping, a vision pass for the pins):

- **GPT Image 2.6** (OpenAI, 2026-11-04): `gpt-image-2.6-flare` (fast) and `gpt-image-2.6-sunburst` (detail,
  consistency); a **markup layer** — boxes, arrows and labels drawn over the input picture tell the model where things
  go — replaces the mask; a `complexity` setting; 2.5 still served at the same token prices.
- **Nano Banana 3** (Google, 2026-12-08): layers out (background / objects / text), object edits by tap, doodle or
  prompt, transparent backgrounds, SVG; nothing announced about holding a sketch.
- **Seedream 5.5** (ByteDance, 2026-11-09): native RGBA (`background: "transparent"`, png), long edit chains; on fal
  as `bytedance/seedream/v5.5/text-to-image`, $0.03 a 1K picture (the planner read fal's page 12-08).
- **FLUX 3 Image** (Black Forest Labs, 2026-10-01): **bounding boxes on a 0–1000 grid**, each element named with an
  `<id>` in the prompt; up to 10 references; element edits that leave the rest of the frame untouched. Seen on
  Runware; **fal's listing not confirmed by the planner.**

The owner (12:30): «выглядит, что нужно тестить их все… либо стрелками, рамками и т. д., как в чате… может, мы зря
ебались с картами, а вот уже есть решение на стороне моделей». That is the question of this stage, in one line:
**can any model now take the engine's plan — as a sketch, as marks drawn on it, or as bounding boxes — and put every
thing where the plan says, so that the pins' positions are known by construction and no mapping or vision pass is
needed?** The bar is the one 3C measured: Sunburst 2.5 holds the sketch at a median 1.3 % displacement with 3 of 35
things lost. A model that loses nothing and stays under that median changes MAPS_2's path; one that merely matches it
does not. The stage measures; it changes no product code.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Fable 5.2 if the session offers it — else Opus 5.5, and
the report says which**; ultracode off; **set the autocompact threshold to the maximum before the first message**),
branch **`claude/image-models-probe-1` from `origin/claude/play-3`** — only `scripts/eval/image-models/`, the fixtures
it reads and `docs/runs/image-models-probe-1*`. Report `docs/runs/image-models-probe-1-report.md`; progress
`-progress.md`. English, briefly. Nothing to `main`; no force-push. **Ceiling $6**; a 402 stops the stage; refusals
verbatim; three failures of one kind stop that part.

**Keys and routes.** GPT Image 2.5 and 2.6 through OpenAI's own API with `APP_OPENAI_API_KEY`, as 3C's `openai-image.ts`
did (same adapter, the model id swapped) — that keeps the 2.5 baseline comparable and gives the markup layer as OpenAI
documents it. Seedream 5.5, FLUX 3 and Nano Banana 3 through **fal** with `APP_FAL_KEY` (passed as `FAL_KEY`) **if fal
lists them on the day** — check the catalogue through the fal client and write the ids found into the progress file;
Nano Banana 3 falls back to Google's Gemini API with `APP_GEMINI_KEY` if fal lacks it and the key is present; a model
that neither route offers is **reported absent and not sought elsewhere** — no other provider, no workaround. Keys
read by name, never printed, never logged, never committed; every process with `APP_*` and `*_KEY` removed except the
one that makes the calls; `.env.local` never written. **Before each model's first call, quote verbatim in the progress
file the licence line of its page (fal) or the terms that govern commercial use of outputs, provenance marking and
input-data use (OpenAI's Services Agreement 4.1 as 3C quoted it; Google's Gemini API terms)** — and if a model's terms
forbid our use (a private app, pictures kept in its records), skip that model and say so. Generated files get
`NOTICE.md` beside them naming the model and the terms. Synthetic fixtures only: the twelve places of ENGINE_2D_3C /
MERGE_PLAY_2 (sketches, prompts, the Sunburst and Nano Pro paintings), the Greywater set; nothing of the owner's
campaign. The «Needs the owner» list at the end is answered in the planner's room: write it and stop.

## Part 0 — the catalogue, the terms, one call each (≤ $0.4)
0. The list of candidates and where each was found on the day (id, endpoint, reference-image input yes/no, edit
   endpoint yes/no, price line): `gpt-image-2.5-sunburst` (baseline), `gpt-image-2.6-sunburst`, `gpt-image-2.6-flare`,
   Nano Banana 3 (fal id or Gemini), `bytedance/seedream/v5.5/*`, FLUX 3 Image (fal id if listed). The terms quoted.
1. One 1K picture from a text prompt per model to prove the key, the endpoint and the price on the bill. Time per
   picture recorded from here on for every call.

## Part A — does it hold the sketch? (≤ $2.2)
2. Six of the twelve places, the sketch as the reference image with the place's prompt, 1K, two seeds — **12 pictures
   per model** — for every model that takes a reference image: 2.5 Sunburst (re-run, so the baseline is from the same
   day and hand), 2.6 Sunburst, 2.6 Flare, Nano 3, Seedream 5.5, FLUX 3. Beside them 3C's paintings of the same places.
3. The measure, 3C's: each hotspot's thing found on a contact sheet by hand and eye; displacement of its centre from
   the sketch's cell as a fraction of the picture's width; **found / of**, median and worst per model. One table.
4. The line that answers the owner: *which models lose nothing and stay at or under Sunburst 2.5's median?*

## Part B — does it take our marks? (≤ $1.8)
This is the new part and the one that matters. Three ways of telling a model where things go, each on the same six
places, one seed:
5. **GPT Image 2.6 markup**: the sketch with boxes and labels drawn on it by our script (one box per hotspot, the
   thing's name on it, an arrow where the sketch has a direction — the road's run, the river's flow) as OpenAI's docs
   describe the markup layer; the prompt names the place only. Sunburst and Flare both.
6. **FLUX 3 bounding boxes**: the plan converted to the 0–1000 grid, one `<id>` per thing in the prompt, the sketch as
   a reference if the endpoint allows it alongside boxes — else boxes alone, and the report says so.
7. **Nano Banana 3 doodle / object placement**: the sketch plus the same marks as (5), through whatever the API offers
   (a doodled input, a per-object edit, or plain prompt with coordinates named — read the docs on the day, write what
   was used).
8. The same measure as Part A on the results. The question in one line: *does any way of marking put every thing where
   the plan says — nothing lost, median under 1.3 %?* If one does, MAPS_2's cell→painting mapping and vision pass become
   a check rather than the source, and the report says what the engine would have to emit (boxes? a marked sketch?).

## Part C — positions out: layers (≤ $0.5)
9. For 3C's six Sunburst paintings, ask Nano Banana 3 for its **object layers**: how many, named or not, bounds or
   alpha; is each hotspot's thing a layer with a position; those positions against the sketch's cells and against
   MAPS_2 Part 1's vision pass where that branch has results. The question: *can layers give the pins without a vision
   pass, and how exactly?*

## Part D — cut-outs and one edit (≤ $0.9)
10. Five **cut-outs** on a transparent background — a constable, a dock hand, a wolf (MAPS_2's foe kinds), a crate
    stack, a boat — from a record line and the campaign's style, on **Seedream 5.5 and Nano Banana 3** (and 2.6 if it
    offers transparency on the day): do the alphas come clean (no halo, no grey fringe at the edge), do they read at
    40 px on the top-down; a contact sheet of all at 40 px; price per cut-out.
11. One **object edit** on a 3C painting — «the three crates at the water's edge are gone; scraped squares where they
    stood» — on 2.6 (markup: a box on the crates, the instruction on it), Nano 3 (object edit), Seedream 5.5 (if an
    edit endpoint is listed): before/after side by side and a diff mask (pixels over 8/255 outside the box). The
    question: *which edit leaves the rest of the picture alone?*

## Part E — the report
12. The five lines at the top: which keys and routes ran; which candidates were absent and where looked; pass / fail
    per part with the counts; the cost ledger per model (fal's per-megapixel pricing for references where fal bills
    so); the model that wrote the stage. Then **one table, a row per model**: holds the sketch (found/of, median,
    worst) · takes marks (same three, and which way) · layers out · cut-outs (clean / not) · edit (clean / not) ·
    seconds a picture · price a picture · terms (ok / not). Then the contact sheets. Then the planner's three questions
    in one line each: *the painter for maps* (the best row by marks, then by sketch), *the painter for scenes* (by
    sketch and consistency with 3C's style set), *the cutter for tokens* (by alpha and price). Then «Needs the owner».

## Launch prompt
Read `docs/stages/IMAGE_MODELS_PROBE_1.md` and `docs/CLOUD.md` on `origin/claude/handoff`;
`docs/runs/engine-2d-3c-report.md` on `origin/claude/engine-2d-3c` and `docs/runs/merge-play-2-report.md` on its branch
for the twelve places, the sketches and the measure; `docs/stages/MAPS_2.md` Part 1 for what the pins need. Branch
`claude/image-models-probe-1` from `origin/claude/play-3`. Part 0 first: the catalogue on the day, the terms quoted
before each model's first call, a model neither route offers reported absent. Parts A–E in order; ceiling $6; keys by
name, never printed; every other process with `APP_*` and `*_KEY` removed; synthetic fixtures only; no product code
changed. Write `docs/runs/image-models-probe-1-report.md` with the five lines, the one table and the contact sheets;
the «Needs the owner» list at the end — then stop.
