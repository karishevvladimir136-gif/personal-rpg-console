# ENGINE_2D_3A — obedience: the painting keeps every mark, and a fresh campaign proves it

Owner (2026-12-01 14:49 → 14:59 LA), after ENGINE_2D_2's rows: «прогресс сильный — это прям похоже на мир игры»; on the
town painting — «странное село выходит, с пятью дальними штуками вокруг»; and the standing rule: **«точно лучше позже, чем
хуёво»** — nothing is shown to colleagues until the owner has played a fresh campaign on the painted layer and nothing was
out of place. ENGINE_2D_2's measure (`docs/runs/engine-2d-2/paint/measure.md`): Nano Banana Pro keeps the sketch
(region max 5.4 % / median 3 % / 0 lost; mine 28 / 4 / 0) while FLUX.2 [pro] invents (region 34 / 34; mine 100 / 37.5 / 3
lost); the checker itself loses 1 of 7 on a bare sketch and reads no glyph as a place on two map sketches; the painter drew
the sketch's glyphs (■ ◆ ●) as objects (round enclosures, an orange square) and the town's known places sat at the rim
because the layout put them there. This stage makes the painting obey — then lets the owner play.

Runs **in parallel with ENGINE_2D_3B** (the battle painting and figures, on its own branch, its own files). Cloud session
(`docs/CLOUD.md`, environment `rpg-console`, **Opus 5.5**, ultracode off), branch **`claude/engine-2d-3a` from
`origin/claude/engine-2d-2`** at the commit that carries `docs/runs/engine-2d-2-report.md` (Part 6) — if that file is not
on the branch yet, stop and say so. Report `docs/runs/engine-2d-3a-report.md`; progress `-progress.md`; ledger
`-ledger.json`. English, briefly. Nothing to `main`. Money and rules as ENGINE_2D_2: fal only, `FAL_KEY` from the
environment, **ceiling $15**, guard at $13, every call in the ledger, licence line per model before its first call, NOTICE
beside generated files; `.env.local` never written; app processes with `APP_*` and `*_KEY` removed; synthetic fixtures;
nothing from any third-party engine or demo. **Files this stage owns:** `src/lib/live2d/engine/{scene-state,region-state}.ts`,
`src/lib/live2d-gl/{scene-*,region-*,sketch*}`, `scripts/engine/engine-2d-2-{sketches,paint,measure}.mjs` (extended, not
renamed), the sheet writer in `src/lib/live2d/scene.ts`, the wizard's style step. **Not touched here** (3B's): `battle-*`,
`figures.ts`, `shapes-glsl.ts`'s figure parts, `tiles*`.

## Part 1 — the ruler before the painter ($0.50)
1. **A coordinate check, not a search.** The measure asks the Vision model, per feature, «at (x, y) of this picture — is
   there a <shape word> <label>? yes / no / something else», with a 48 px crop around the point and the whole picture;
   a «no» is a loss, a «something else» is logged with what it saw. The old search check stays as a second column.
   Both run on the bare sketches first: the new check must find ≥ 95 % of the sketch's own features (the ruler's error),
   else fix the crop/prompt until it does. Then both on every ENGINE_2D_2 painting kept in `docs/runs/engine-2d-2/paint/`
   (no new painting yet) — the table re-done with the new ruler beside the old.

## Part 2 — marks as things, places inside ($2–4)
2. **Map sketches carry things, not glyphs:** a settlement as a cluster of roofs by its size, a mine as a headframe + spoil
   heap, a road as a signpost, an inn as a large roof with a yard, a hall as a walled house with a court, a temple with a
   tower, a bridge as a bridge over the river, `other` as a plain cairn; each at its exact spot, with a 1-px magenta
   corner tick outside the thing that the readback uses and the painter is told to ignore (or, if the painter paints the
   tick, a tick-free sketch is sent and the coordinates come from the sketch's own record — they are known by
   construction anyway).
3. **Town layout:** known places sit **inside** the built-up area at street nodes (the square first, then along the main
   streets by distance from the square as the prep's `where` words suggest), houses fill between them, the ways out leave
   from the rim; no known place at the rim unless its record says «gate», «bridge», «quay», «mill».
4. **The prompt:** the style words, the sheet or prep summary, the `never` list, «nothing moves, nothing is added, nothing
   is removed; these are buildings and things, not symbols; no text, no legend, no signature».
5. Paint the five scenes, the region and the two towns again on **Nano Banana Pro** and, as the third painter of
   ENGINE_2D_2 amendment 1, **`fal-ai/flux-pro/v1/canny`** (the sketch as `control_image_url`; first one call to learn
   whether our lines survive its edge extraction — render the sketch in high contrast if not) = 16 paintings; the new ruler
   on all; the rows re-made (old (a) · (b) · sketch · Nano · Canny). **Target recorded, not scored:** median ≤ 3 %, max ≤ 10 %,
   0 lost on scenes and maps with at least one painter.
6. **Detail pass:** on the two best town paintings, a second edit at 2048 px — «add detail inside the lines; move nothing»
   — measured again; kept only if the ruler stays within the target.

## Part 3 — any campaign, same package ($3–6)
7. **Place kinds 5 → ≈ 20** (`PLACE_KIND_WORDS`): mine, village, town, road, ford, bridge, inn, hall, temple, market, gate,
   tower, ruin, cave, forest, camp, farm, harbour, cemetery, dungeon, `other` — each with a theme (materials, palette,
   typical light) and a map-thing; the mapping from the prep's `role` words documented; unknown words → `other`
   (an honest grey theme, never a guess).
8. **The style reference at campaign creation:** the wizard's DM step gains «The look of this world» (the owner's words;
   three candidates on FLUX.2 [pro] at $0.03 each; the owner picks; stored with the campaign's media; editable later in
   Settings). The fixture path stays for tests.
9. **A fresh D&D campaign as the fixture** — written by the session from kinds only (not Greywater, not the owner's
   worlds): a different region (coast, a harbour town, a forest road, a ruin, a camp), six places, two towns, the sheets
   with shapes and weather; sketches, paintings on the best painter of Part 2, the ruler, the rows, the region and town
   maps. Report: which places fell to `other`, which sketches were thin, where the style drifted between pictures.
10. **The owner's play (not in this session):** `docs/PLAY_PAINTED_PROMPT.md` — a local-session prompt for the owner: on
    this branch, sandbox, a new campaign by the wizard with his own world words, the style pick, play to the first fight;
    what to screenshot (every scene on arrival, the region map, the town), where to write what was out of place.

## Part 4 — proof
11. Tests for the ruler, the thing-sketches, the kind map; headless checks of the three screens re-run; typecheck,
    zero-warning lint, build, the full suite; the ledger totalled; the balance before and after.

## What the report holds
Five lines at the top: ruler's error on sketches / best painter's median-max-lost on scenes / on maps / detail pass kept /
fresh campaign painted — each a number or the first failing step; the two tables (old ruler, new ruler); the rows; the kind
map; «Needs the owner»: the style step's wording; the fresh campaign's screenshots; anything that still moves.

## What we expect (recorded, not scored)
Planner: the new ruler cuts the «lost» column to near zero on the old paintings (most losses were the checker's); things
instead of glyphs remove the enclosures and the orange square; Nano stays the truer painter; Canny holds the maximum better
than Nano but drifts in style; the detail pass costs ≤ 2 % of displacement; two or three of the fresh campaign's places fall
to `other` and name the words the map must learn. Owner: by the rows and by his own play.

## Launch prompt
«Read `docs/stages/ENGINE_2D_3A.md` to the end (on `origin/claude/handoff`), `docs/runs/engine-2d-2-report.md` and
`docs/runs/engine-2d-2/paint/measure.md` on `origin/claude/engine-2d-2`, and that branch's `src/lib/live2d/engine/*`,
`src/lib/live2d-gl/*`, `scripts/engine/engine-2d-2-*.mjs`. Branch `claude/engine-2d-3a` from `origin/claude/engine-2d-2`
(stop if its report is missing). ENGINE_2D_3B runs in parallel on `claude/engine-2d-3b`: do not touch the battle, figure or
tile files. Do Parts 1–4 in order, commit and push after each; fal only with `FAL_KEY` from the environment, ceiling $15,
guard at $13, ledger per call, licence line per model first; no DM call, no video; synthetic fixtures; nothing from any
third-party engine or demo; app processes with `APP_*` and `*_KEY` removed; never write `.env.local`. Write
`docs/runs/engine-2d-3a-report.md` with the five lines at the top and `docs/PLAY_PAINTED_PROMPT.md`; push with all rows
and screenshots. Nothing to main. English, briefly.»

## Amendment 1 (2026-12-01 15:25 LA, the owner: «да, добавь») — GPT Image 2 as the fourth painter
Part 2, item 5 gains a fourth column: **GPT Image 2** through the app's own OpenAI door (`src/lib/visual-frame/openai-image.ts`,
`gpt-image-2`, up to 6 reference images: the sketch and the style reference; key `APP_OPENAI_API_KEY` from the cloud
environment, never printed). Arenas put OpenAI first on text-to-image (Artificial Analysis, June 2026: Elo 1338, ≈ 64 above
the next) and on image edit (arena.ai, 2026-03-02: 1406 ± 4 against Google's 1393–1396) — but an arena scores beauty by
prompt, not obedience to a sketch, so it enters the same ruler as the others. **Before the first call:** quote OpenAI's
price per image for this model and size and its usage terms line for generated images; if the price is not found, use
the API's returned usage and the published rate card, counted high. The same prompt and the same 16 pictures (five
scenes, the region, two towns, day/clear); its spend inside the stage's $15 (the OpenAI calls go on the same ledger,
marked by door). The report's painter table becomes Nano · Canny · GPT (FLUX.2 [pro] from ENGINE_2D_2 kept as the
reference row, not re-painted). If the OpenAI key is absent from the environment, the column says «not run».

## Amendment 2 (2026-12-01 16:36 LA, the owner: «следуй закону») — one row with an outside style reference
Part 2 gains one comparison row on the region sketch: the same sketch painted by the best painter twice — once with our
`style.jpg`, once with a published *Fabled Lands* map screenshot as the style reference (the owner's screenshot from the
session's scratch folder, or one fetched from the game's public store page; **kept outside the repository, deleted after;
never committed, never in a NOTICE**). Same ruler, same prompt; the report shows both paintings side by side and says, in
one line each, whether anything recognisable from the reference appeared in ours (it must not — if it did, the row is
reported and the painting discarded). The law is the line: style is not protected, their image and their recognisable
things are. The owner judges whether the outside reference adds anything over ours.
