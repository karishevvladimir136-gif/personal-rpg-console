# NANO3_PROBE_1 — does Google's Nano Banana 3 hold our plan, give us our pins, and cut out our tokens?

> **Superseded 12-08 12:4x by `IMAGE_MODELS_PROBE_1.md`**, which keeps every part of this stage and adds GPT Image 2.6
> (markup layer), Seedream 5.5 (native RGBA) and FLUX 3 Image (bounding boxes) on the same measure. Do not launch this
> file; launch that one.

Google released **Nano Banana 3** on 2026-12-08 (API id `gemini-nano-banana-3`; 1K $0.034, 2K $0.050 a picture, batch
half; layers — background / objects / text with the hidden parts filled; object-level edits by tap, doodle or prompt;
recolour by hex; transparent backgrounds; consistency across several references and across edits; SVG out). The
announcements say nothing about structure control (a sketch or a depth map held while painting), which is what our
«the engine plans, the painter colours» path needs most (ENGINE_2D_3C: Sunburst holds the sketch at a median 1.3 %
displacement, Nano Banana Pro at 8.9 % — the bar Nano 3 has to clear is Sunburst's, not Nano Pro's). Three of its
features land on our open problems anyway: layers could give **where the things are in a painting** (PINS without a
vision pass), transparent backgrounds give **cut-out tokens and props**, an object edit gives **a lasting change of a
place** for one edit's price. The owner (12:15): «поддерживаю». This stage measures; it changes no product code.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Fable 5.2 if the session offers it — else Opus 5.5, and the
report says which**; ultracode off; **set the autocompact threshold to the maximum before the first message**), branch
**`claude/nano3-probe-1` from `origin/claude/play-3`** — only `scripts/eval/nano3/`, the fixtures it reads and
`docs/runs/nano3-probe-1*`. Report `docs/runs/nano3-probe-1-report.md`; progress `-progress.md`. English, briefly.
Nothing to `main`; no force-push. **Ceiling $3.** The key is **`APP_GEMINI_KEY`** in the cloud environment (the owner
sets it; if it is absent, the stage stops at Part 0 and says so — no other provider, no workaround); every call
through Google's own Gemini API; the key read by name, never printed, never logged, never committed; every process
with `APP_*` and `*_KEY` removed except the one that makes the calls; `.env.local` never written. **Before the first
call, quote verbatim in the progress file the lines of Google's Gemini API terms and the model's page that govern
commercial use of outputs, the SynthID / C2PA marking, and input-data use** — and if those terms forbid our use (a
private app, pictures kept in its records), stop there and say so. Generated files get `NOTICE.md` beside them naming
the model and the terms. Synthetic fixtures only: the twelve paintings and their sketches of ENGINE_2D_3C /
MERGE_PLAY_2 in the repository's fixtures, the Greywater set; nothing of the owner's campaign. The «Needs the owner»
list at the end is answered in the planner's room: write it and stop.

## Part 0 — the route, the terms and one call ($0.04)
0. **Two routes; fal first.** Check fal's catalogue on the day (`fal.ai/explore/google`, the model list through the fal
   client): if a `nano-banana-3` model is listed (`fal-ai/nano-banana-3`, `google/nano-banana-3` or the like, with its
   edit endpoint), use it through the existing `APP_FAL_KEY` (passed as `FAL_KEY` as the other stages do), quote
   **fal's licence line for that model** before the first call as every fal stage does, and `APP_GEMINI_KEY` is not
   needed. If fal does not list it, use Google's Gemini API with `APP_GEMINI_KEY` as below. The report's first line
   says which route ran. (The planner could not confirm fal's listing on 12-08 12:2x: the pages it reached were cached
   copies; fal shipped Nano Banana Pro, 2 and 2.1 on their launch days.)
1. The terms quoted (above, for the route taken). One 1K picture from a text prompt to prove the key, the endpoint and
   the price on the bill.

## Part A — does it hold the plan? (≤ $1)
2. For six of the twelve places: the sketch (the plan's render, exactly what the painter gets today) as the reference
   image with the place's prompt, 1K, two seeds each — **12 pictures**. Beside them the existing Sunburst and Nano Pro
   paintings of the same places from 3C.
3. The measure, the same as 3C's: the pins' cells against the painting — each hotspot found by hand-and-eye on a contact
   sheet (and by Part B's layers where they work): how many of the sketch's things are where the sketch put them; a
   count per picture and a mean per model. The question in one line: *does Nano 3 keep the plan at least as well as Sunburst (median ≤ 1.3 %, nothing lost)?*
4. If the API offers any structure, mask or «keep layout» parameter (read the docs on the day; the announcements name
   masks as an input), run six of the twelve with it and report separately.

## Part B — layers for pins (≤ $0.8)
5. For the six paintings we have (3C's Sunburst set), ask for the **object layers**: what comes back (how many layers,
   named or not, with bounds or alpha), and whether each hotspot's thing is a layer with a position. Compare those
   positions with the sketch's cells and with the vision pass of MAPS_2 Part 1 where that branch has results.
6. The question in one line: *can layers give the pins' positions without a vision pass, and how exactly?*

## Part C — cut-outs and one edit (≤ $0.6)
7. Three **token cut-outs** on a transparent background from a record line and the campaign's style (a constable, a
   dock hand, a wolf) — the same three as MAPS_2's foe kinds — and two **prop cut-outs** (a crate stack, a boat):
   do the alphas come clean, do they read at 40 px on the top-down.
8. One **object edit** on a painting: «the three crates at the water's edge are gone; scraped squares where they stood»
   — one call, before/after side by side; does the rest of the picture stay the same (a diff mask, pixels over 8/255).

## Part D — the report
9. The five lines at the top: the key present and the terms quoted; pass / fail per part with the counts; the cost
   ledger against fal's prices for the same pictures; the model that wrote the stage. Then the contact sheets. Then the
   planner's questions answered in one line each: hold the plan — better / same / worse than Sunburst; pins from
   layers — yes / partly / no; cut-outs — usable / not; the edit — clean / not. Then «Needs the owner».

## Launch prompt
Read `docs/stages/NANO3_PROBE_1.md` and `docs/CLOUD.md` on `origin/claude/handoff`; `docs/runs/engine-2d-3c-report.md`
and `docs/runs/merge-play-2-report.md` on their branches for the twelve places and their measure. Branch
`claude/nano3-probe-1` from `origin/claude/play-3`. Part 0 first: if `APP_GEMINI_KEY` is absent, write that and stop;
quote the terms before the first call. Parts A–D in order; ceiling $3; the key by name, never printed; every other
process with `APP_*` and `*_KEY` removed; synthetic fixtures only; no product code changed. Write
`docs/runs/nano3-probe-1-report.md` with the five lines at the top and the contact sheets; the «Needs the owner» list
at the end — then stop.
