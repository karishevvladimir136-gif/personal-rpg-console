# ENGINE_2D_2 — the paint: style, sketch-to-painting, tiles, sounds (one cap)

Owner (2026-12-01 13:06 LA, «везде да… давай»; fal balance shown $51.39): the three answers — **(a) wherever a painting
exists, (b) as the sketch for a painting where none exists; `weather` set by the DM; a `shape` word per feature, set by the
DM.** The ENGINE_2D_1 verdict this stage answers: the procedural scene (b) draws a feature only from its kind and state, so a
headframe and a ford come out as slabs; a painting on its own puts the port where it likes. The fix is the order: **the
renderer draws the truth first (the sketch, with coordinates by construction); the image model paints over the sketch
and may not move anything; the renderer's light, weather, hotspots and figures go on top.** The same for the region and
town maps. Then tiles for the battle map and sounds for the five place kinds, all in one style.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Opus 5.5, ultracode off**), branch **`claude/engine-2d-2` from
`origin/claude/engine-2d-1`** (94cdbd0c). Report `docs/runs/engine-2d-2-report.md`; progress `docs/runs/engine-2d-2-progress.md`;
**ledger `docs/runs/engine-2d-2-ledger.json`, one line per paid call** (endpoint, input size, cost from fal's response or the
price page, running total). English, briefly. Nothing to `main`.

**Money.** Paid calls only to fal, only with `FAL_KEY` from the cloud environment (if it is absent, stop and say so; never
`.env.local`; every app process started with `APP_*` and `*_KEY` removed, the fal calls made by the session's scripts, not by
the app). **Ceiling $30 total**; a guard in the script stops at $28; a 402 stops everything. **No DM call, no Vision call
beyond the existing scene check, no video.** Synthetic fixtures only (the Greywater polygon of ENGINE_2D_1). fal's Terms
(2026-09-08, read 2026-12-01): the company does not claim IP in Output Content and does not warrant it original; the
Services are for «personal or internal business use»; no clause on redistribution. **Each model's own licence line on its fal
page is read and quoted before its first call** (FLUX.2 [pro] / [flash] / [klein], Nano Banana — whichever is used); a model
whose licence forbids commercial or redistributive use is not used for anything that enters the repository. Generated
files that enter the repository (style reference, tiles, fixture paintings, sounds) get `NOTICE.md` beside them: model,
date, «generated», the licence line quoted. Nothing from any third-party engine or demo.

## Part 1 — the `shape` word and the DM's `weather` ($0)
1. `SheetFeature.shape?: FeatureShape` — a closed vocabulary of ~20 words the renderer can draw: `tower | wheel | arch |
   door | gate | stairs | pit | fire | hearth | table | counter | barrel | crate | stone | post | well | bridge | ford | tree |
   wall | cart | rack | altar | bed`; optional, absent = null; the sheet editor gets a select; the sheet writer's prompt
   (`scene.ts` `sheetRequest`) asks for `shape` and `weather` from the DM in the sheet's language, validated against the
   enums, dropped if outside them. **The owner's edit stays the higher authority** (an owner-set value is not overwritten by
   a later sheet write). The bookkeeper is not touched here (that is a DM-loop change for a later stage; report what it
   would need).
2. Scene (b) draws each shape (procedural parts, no sprite file); the Greywater fixture's features get shapes; the 20
   (b) screenshots re-taken: the headframe is a tower with a wheel, the ford is water over stones with stakes.

## Part 2 — one style ($0.10–0.50)
3. **A style reference per campaign**: one small image (768 px) made once from a style prompt (the owner's words, fixture:
   «hand-painted fantasy map and scene art, muted northern palette, visible brushwork, no text») — three candidates, the
   session picks one for the fixture and shows all three in the report (the owner may swap). Stored with the campaign's
   media (fixture: `public/preview/live2d/greywater/style.jpg` + NOTICE). Every later generation in this stage passes it as a
   reference image.

## Part 3 — sketch → painting ($2–6)
4. **The sketch** is scene (b) rendered headless at 1024 px with labels off and a flat palette (a `sketch` flag on the
   renderer: no light, no weather, no figures, each feature in its shape, a distinct flat colour per kind).
5. **The painting**: the sketch and the style reference go to an image-edit endpoint the app already knows
   (`fal-image.ts`: FLUX.2 edit endpoints take `image_urls`; Nano Banana edit likewise) with a prompt of style words plus
   the sheet's `summary`, and the instruction that nothing moves. Try **two models** (one FLUX.2, one Nano Banana) × the five
   places by day, clear = 10 paintings. **Measure**: the existing scene check (`SceneCheck`: visible, x, y, confidence) on
   each painting against the sketch's known positions — per feature the displacement in % of the picture; per painting the
   max; a feature lost = 100. Also one strength sweep on one place (three values) to show where fidelity breaks.
6. The same for the **region map and the town** (`region-gl` sketch mode: land classes flat, marks as plain glyphs, routes as
   lines): one painting each for the Greywater region, Vell's Reach, Greywater village = 3–6 paintings; marks' displacement
   measured the same way.
7. **Adding a place without a redraw**: on the painted region, add a fifth mark to the sketch, mask a patch around it, and
   regenerate only the patch (an inpaint endpoint if the chosen model has one on fal; else the edit endpoint with the mask
   baked as the reference) — one case; report whether the rest of the map stayed byte-close (pixel diff outside the patch).
8. Scene (a) then runs on the new paintings: the hotspots at the sketch's coordinates (no locator call needed — the
   coordinates are known by construction), light, weather, figures on top. Screenshots: per place a row of four — (a) old
   painting · (b) with shapes · the sketch · (b)→painting with the (a) layer.

## Part 4 — tiles for the battle map ($1–3)
9. A **tile library** per theme (ENGINE_2D_1 `themes.ts`: mine, village, road, inn, hall + ford, lair, winter): for each
   material (ground, wall, cover, difficult, water, elevation) 2–4 seamless 64×64 variants, generated with the style
   reference on the cheapest model whose licence allows it (FLUX.2 [flash] is $0.005/MP), tiled into one atlas per theme
   (`public/preview/live2d/tiles/<theme>.png` + NOTICE; the whole library ≤ 2 MB). The battle shader samples the atlas where
   a tile exists and keeps the formula otherwise; **light, sight, fire, water animation, rain stay procedural**.
   Screenshots: the seven ENGINE_2D_0 fights, formula vs tiles, desktop and phone.

## Part 5 — sounds for the five places ($2–5)
10. From the report's list («Needs the owner» 4 of ENGINE_2D_1): per place kind one ambient bed (20–30 s, loopable) and
    two spot sounds, on a fal audio endpoint (the session picks from fal's catalogue, quotes the price and the licence line;
    the one the app's music already uses is the first candidate). 15 clips, mp3/ogg, **≤ 3 MB total in the repository**
    (`public/preview/live2d/sounds/` + NOTICE) — else gitignored with the generating script committed. Played by the scene
    screens: bed by place kind, volume by weather (rain louder), spot sounds on a hotspot hover; a mute button; nothing
    autoplays before a user gesture.

## Part 6 — proof and the ledger
11. Tests for `shape`/`weather` parsing and the sketch mode; the headless checks of ENGINE_2D_1 re-run on the new routes
    and the tile shader; typecheck, zero-warning lint, build, the full suite; the ledger totalled and quoted in the report;
    the balance before and after as fal reports it.

## What the report holds
Six lines at the top: shapes drawn / style chosen / sketch→painting max displacement per model (scene, region) / inpaint
patch kept the rest / tiles on / sounds on — each yes or the first failing step; the ledger total of $30; the licence lines
quoted per model; the screenshot rows; «Needs the owner»: the style pick; which model paints truer; whether the painted
(b) now beats the old (a) paintings per place; the bookkeeper lines a later stage must add (`weather`, `state`, `shape`).

## What we expect (recorded, not scored)
Planner: with a sketch and a style reference the max displacement stays under 5 % on scenes and under 3 % on maps for
at least one model; the inpaint keeps the rest of the map within a 1 % pixel diff; tiles make the battle map read as the
same world as the painted scenes; sounds are the cheapest part and the one the owner notices first. Owner: by screenshot
and by ear.

## Launch prompt
«Read `docs/stages/ENGINE_2D_2.md` to the end (on `origin/claude/handoff`), `docs/runs/engine-2d-1-report.md`, and on
`origin/claude/engine-2d-1`: `src/lib/live2d/engine/*`, `src/lib/live2d-gl/*`, `src/lib/live2d/scene.ts`,
`src/lib/visual-frame/fal-image.ts`, `src/lib/server/media/pictures-service.ts` (the fal calls and the scene check). Branch
`claude/engine-2d-2` from `origin/claude/engine-2d-1`. Do Parts 1–6 in order, commit and push after each; paid calls only to
fal with `FAL_KEY` from the environment, ceiling $30 with a guard at $28, every call in the ledger, each model's licence
line quoted before its first call; no DM call, no video; synthetic fixtures only; nothing from any third-party engine or
demo; start every app process with `APP_*` and `*_KEY` removed; never write `.env.local`. Write
`docs/runs/engine-2d-2-report.md` with the six lines at the top; push with all screenshots and the ledger. Nothing to
main. English, briefly.»

## Amendment 1 (2026-12-01 13:20 LA, the owner: «да в обоих случаях. и ретро глянь») — three more columns, nothing else moved
- **Part 3, a third painter:** beside the FLUX.2 edit and Nano Banana edit endpoints, **`fal-ai/flux-pro/v1/canny`** ($0.05/MP;
  `control_image_url` + prompt + `guidance_scale`) and, if cheaper for the sweep, `fal-ai/flux-control-lora-canny` /
  `-depth` (FLUX.1 dev — its licence line quoted first; dev weights carry a non-commercial licence upstream, so a dev-based
  result enters the repository only if fal's page for that endpoint allows it). The sketch is the control image. **Open
  question the session answers first with one call:** whether a pre-drawn edge map can be passed as the control image
  directly (the page says the endpoint «generates the Canny edge map from» the image) — if the endpoint re-extracts edges,
  render the sketch in high contrast so the extraction reproduces our lines. Same displacement measure.
- **Part 4, a CC0 column:** Kenney's Roguelike/RPG pack (16×16, ≈1,700 tiles; licence to be read on **kenney.nl**, not
  OpenGameArt, and quoted) as a second tile source for the battle map — one theme (lair or ford) mapped onto it, screenshots
  beside the generated tiles. Taken into the repository only if the quoted licence is CC0; credit line regardless.
- **Part 4, Retro Diffusion (optional, the owner's key):** pixel-art model with a tileset style (`rd_tile__tileset`, from
  $0.06; seamless `tile_x`/`tile_y`; a locked palette; up to 9 reference images; API `api.retrodiffusion.ai/v2`,
  `X-RD-Token`; legal entity Astropulse, LLC). Its FAQ: «You own your outputs and can use them in personal and commercial
  projects alike»; its Terms page did not render for the planner (JS), training use **not found** — the session opens
  `retrodiffusion.ai/terms` in the headless browser and quotes the output and training clauses into the report before the
  first call. Only if the owner has put `RD_API_KEY` in the cloud environment; ceiling **$5** of his RD balance inside the
  stage's $30; one theme's tileset with the campaign palette, compared beside fal's tiles and Kenney's. No key → the
  column says «not run».
- **Queued as ENGINE_2D_3 (not here):** relief, rivers and coast on the region sketch after Azgaar's Fantasy Map Generator
  (MIT, «Copyright 2017-2024 Max Haniyeu»; algorithms carried over with attribution, the app itself cloned pinned beside
  the repo, never in it); normal maps from the paintings so the renderer's light has surface relief (normalmap.js, MIT, as
  the reference); watabou's generators as composition only (code closed by the author's FAQ).
