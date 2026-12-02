# ENGINE_2D_3B — the battle as a painting, and figures worth looking at — report

- **Battle painting works: 7/7 fights painted and drawn as the layer; by the ruler the chosen seven hold 64 things — median 0.7 %, max 11.1 %, 0 lost (Nano Banana Pro edit). But only 4/7 add nothing the field does not hold** (winter, mine, village, hall); the ford (a boulder added), the lair (the ledge painted larger) and the inn (a table added) are shown, marked «not accepted».
- **The layer keeps the formula's light and clicks: yes** — light, sight, fire, water's motion, the reach and the tokens are drawn from the state over the painting; headless check 12/12 on each of formula · tiles · painting · painting with tokens (a click on a legal cell gives its exact words; a click elsewhere, nothing). First failing step on the way: the grid switch on the painted look timed out under software GL — fixed in the renderer (below).
- **Figures twice the size: 1.93 × as tall (27 art pixels against 14), 1.5 × as wide in the body (12 against 8) and the full cell (16) with what it holds; 2.8 × the pixels (218 against 78).**
- **Portrait tokens: 8/8 made and drawn** (Ardal, Corwin, Bren; wolf, goblin, bandit, hedge witch, construct) on Nano Banana Pro edit; the procedural figure stays where a token has no picture. FLUX.2 [pro] edit failed the trial (front-view figurines, not top-down).

**Written by Claude Fable 5.2** (the cloud session's configured and last-served model, as the session itself reports),
the coder of this stage; one session, 2026-12-01 → 02. Branch **`claude/engine-2d-3b`** from `origin/claude/engine-2d-2`
(3b7e89e3, which carries `docs/runs/engine-2d-2-report.md`). Commits: Part 1 4a25ee0a · Part 2 2d9d147f · Part 3 (this
report). Progress log: `docs/runs/engine-2d-3b-progress.md`. Nothing to `main`. **No DM call, no video.** Synthetic
fixtures only. Nothing from any third-party engine, demo or asset pack. 3A's files (scene, region, sketch, the sheet
writer, the wizard) were not touched, with one addition: a three-line branch in `src/app/preview/live2d/sketch/page.tsx`
for `?kind=battle` (the stage names that route). `figures.ts`, `glsl.ts` and `shapes-glsl.ts` are unchanged.

## What the stage text assumed and the repository holds

- **«The seven ENGINE_2D_0 fights» are seven rounds of two fights** (ford 1–4, lair 1–3) — two fields. Five more
  synthetic fields were written so that seven different battlefields are sketched, painted and measured: a winter camp,
  a mine yard, a village green, an inn's common room, a hall's court. The preview holds twelve states.
- **«Bren» is not in the Greywater fixture** (hero Ardal, companion Corwin Hale). The new fights are fought by Ardal,
  Corwin and one invented companion named Bren.
- **The 3A ruler had not landed** on `claude/handoff`; the battle ruler was written here in the shape 3A Part 1 describes.
- **`FAL_KEY` is not set by that name**: the environment holds `APP_FAL_KEY`. The stage's fal scripts got it as `FAL_KEY`
  in their own process with every other `APP_*` / `*_KEY` removed; every app, build, test and browser process ran with
  all of them removed; `.env.local` was never written.

## Money — the ledger (`docs/runs/engine-2d-3b-ledger.json`, one line per paid call)

**Ledger total: $4.750862 of the $15 ceiling** (guard $13; no 402; 87 lines, all done). Costs are fal's own
(`usage.cost` in the Vision reply) or fal's listed price × units counted high.
**fal balance: before $47.94773166, after $38.14075766 — $9.8070 less.** ENGINE_2D_3A ran beside this stage on the same
key: this stage's ledger accounts for $4.75 of that; the rest is not this stage's and cannot be told apart from here.

| endpoint | calls | $ | what for |
|---|---|---|---|
| `fal-ai/nano-banana-pro/edit` | 26 | 3.90 | 18 battle paintings (7 × prompt 1, 7 × prompt 2, 4 × prompt 3) + 8 tokens |
| `fal-ai/flux-2/flash/edit` | 2 | 0.03 | the second painter on two fields (ford, winter), guidance 4 |
| `fal-ai/flux-2-pro/edit` | 2 | 0.12 | two trial tokens (dropped) |
| `openrouter/router/vision` (Claude Sonnet 5.5) | 57 | 0.70 | the ruler: 3 calls of v1 (an echo, discarded), 27 before long strips got their own window, 27 after |

Licence lines, read on each model's fal page on 2026-12-01 before its first call here (unchanged from ENGINE_2D_2's):
Nano Banana Pro edit — «License: Commercial use permitted», «SynthID digital watermarking on all outputs»; FLUX.2
[flash] edit and FLUX.2 [pro] edit — «Commercial use» (page badge; licenseType "commercial"); OpenRouter [Vision] —
«Commercial use», billed at the provider's token price. fal's Terms (2026-09-08): no IP claimed in Output Content, not
warranted original; «personal or internal business use». A `NOTICE.md` sits beside the generated files
(`public/preview/live2d/battle/`, `public/preview/live2d/tokens/`).

## Screenshots and sheets (`docs/runs/engine-2d-3b/`)

| what | files |
|---|---|
| **Per state, a row: formula · tiles · painting** (12 states × desktop / phone) | **`rows/battle-<state>-<device>.jpg`**; singles `battle-<look>-<state>-<device>.jpg`; sheets `battle-<look>-sheet-<device>.jpg` |
| The seven sketches | `rows/sketches.jpg`; `sketch/<fight>-sketch.png` (64 px a cell), `-sketch-padded.png` (what Nano Banana Pro was sent), `sketch/fields.json` (things, each feature's cells read back) |
| The chosen painting per fight | `rows/paintings-chosen.jpg` |
| The painters and prompts on one field | `rows/painters-ford.jpg`, `rows/painters-winter.jpg` |
| The field's own cells drawn over every painting (for the eye) | `paint/<fight>-<painter>-cells.jpg` |
| All paintings as returned, the prompts, the ruler's answers and windows | `paint/<fight>-<painter>-raw.jpg`, `paint/results.json`, `paint/*-windows.jpg`, **`paint/measure.md`** |
| The figure gallery (`?set=figures`), English and Russian | `figures-figures-<device>.jpg`, `figures-tokens-<device>.jpg`, `figures-ru-*` |
| **Both figure ways side by side on four fights** | **`rows/ways-<winter-1\|hall-1\|ford-2\|inn-1>-<device>.jpg`** |
| ENGINE_2D_1's figure · twice the size · token pictures | `rows/figures-size-winter-desktop.jpg`, `rows/figures-before-after-<device>.jpg` |
| The eight tokens, as returned and keyed; Nano Banana Pro against FLUX.2 [pro] | `rows/tokens.jpg`, `rows/tokens-nano-vs-flux.jpg`; `tokens/` |
| Token pictures over the formula | `way-tokens-formula-winter-1-<device>.jpg` |
| Headless checks | `checks/battle-<look>-check.json`, `checks/check-battle-*.jpg`, `checks/engine-2d-0-gl/` |

All Part 1 and Part 2 screenshots were taken before Part 3's slow-machine fallback, at the full 64 px a cell under a
painting. Part 1's rows show ENGINE_2D_1's small figure; Part 2's show the new one.

## Part 1 — what was measured

Each cell: max / median displacement in % of the picture / things lost, of the things measured (a thing is one connected
block of a feature's cells) · **added**: plain-ground cells that do not look like the rest of the ground (no model).

| fight | the sketch itself (the ruler's own error) | Nano Banana Pro, prompt 1 | prompt 2 (inventory) | prompt 3 (+ free-standing) | FLUX.2 [flash] edit, g4 |
|---|---|---|---|---|---|
| ford | 3.2 / 2.4 / 0 of 3 | 13.4 / 1.4 / 0 · 35 of 227 | 3 / 1 / 0 · 39 of 227 | **4.1 / 2.7 / 0 · 14 of 227** | 6.6 / 4.5 / 0 · 21 of 227 |
| lair | 4.2 / 0.9 / 0 of 6 | 11.5 / 2.3 / 0 · 39 of 263 | **11.1 / 2.1 / 0 · 13 of 263** | 100 / 3.8 / 1 · 34 of 263 | — |
| winter | 9.9 / 0.2 / 0 of 13 | 5.3 / 0.6 / 0 · 30 of 209 | 9.9 / 3.6 / 0 · 22 of 209 | **3.4 / 0.5 / 0 · 4 of 209** | 100 / 4.4 / 2 (5 else) · 73 of 209 |
| mine | 0.3 / 0.2 / 0 of 10 | 10.2 / 5.2 / 0 · 5 of 198 | **2.2 / 0.3 / 0 · 1 of 198** | — | — |
| village | 10.5 / 4.3 / 0 of 8 | 4.5 / 0.9 / 0 · 19 of 212 | **1 / 0.3 / 0 · 7 of 212** | — | — |
| inn | 19.3 / 0.2 / 0 of 12 | 18.9 / 9 / 0 · 20 of 216 | **6.9 / 1.8 / 0 · 14 of 216** | 6.1 / 3.2 / 0 · 21 of 216 | — |
| hall | 0.9 / 0.1 / 0 of 12 | 5.6 / 2.5 / 0 · 2 of 206 | **2.1 / 0.9 / 0 · 4 of 206** | — | — |

Bold: the painting chosen for the renderer. All sketches: 64 things, median 0.2, max 19.3, 0 lost. Nano Banana Pro,
prompt 1: median 2.1, max 18.9, 0 lost; prompt 2: median 1, max 11.1, 0 lost. FLUX.2 [flash] (2 fields, 16 things):
median 4.5, 2 lost, 5 «something else». **The chosen seven: median 0.7, max 11.1, 0 lost; accepted 4 of 7.**

- **Read with care — the ruler.** It is a coordinate check in 3A's shape: per thing a window of the picture and «is it
  in the window: yes / no / else», plus the centre inside the window. v1 gave the model the expected coordinates and got
  them back to three decimals — an echo (discarded). v2 shifts every window off the truth by an amount the prompt never
  holds, so the centre is read, not echoed. Its own error on the bare sketches is small in the median (0.1–4.3 %) but
  single things are misplaced by up to 19 % (the inn's bench wreckage), and it changes from run to run (the winter
  sketch: max 0.9 in one run, 9.9 in the next). **Its «lost» count is the solid part** (64 of 64 found on the sketches
  and on prompts 1 and 2); a max under ~10 % on a painting is within its noise.
- **Displacement is not the failure; additions are.** Drawn over each other, sketch and painting agree to a few pixels
  (`paint/*-cells.jpg`). What Nano Banana Pro did with prompt 1 was add: the ford's water run on to the edge, a second
  fire beside the burning cart, a second market stall, two more crates, the gap of the hall's gate filled in. Prompt 2 (an
  inventory — «exactly these things and no others» — and a footprint rule) removed most of it: mine, village and hall
  came back exact. Prompt 3 (the things that stand free of the edge: «the water is a pool, not a river») fixed the
  winter camp and the ford's water, and moved the lair's fire off the cart (not chosen).
- **The additions check** has no model: every plain cell is compared with the median plain cell in hue, lightness and
  busyness. It caught the ford's river (35 cells) and the lair's second fire; it also flags a tree crown's overhang, a
  cast shadow and a fire's glow (the village: 7 flagged, nothing added by eye), so it is a pointer for the eye, not a
  gate. The verdict «accepted» in `paintings.json` is the session's, cell sheet in hand.
- **Two pixel measures were tried and dropped** (sliding each thing's sketch outline over the painting's edges; over
  its colours): neither was right on the sketches themselves (4–10 % on things that had not moved).
- **FLUX.2 [flash] edit** reinvents the field: the ford became a winding river with a stone bridge and a dozen rocks.
- **Sketch mode**: a CPU rasteriser from the battle state (`battle-sketch.ts`), not a shader flag — exact flat colours,
  the same pixels in a browser and in a test. 22 shapes read from the feature's own label and kind; a label with no
  known word falls back to the kind and the theme. Each feature's cell list is read back from the exported PNG's
  pixels: 7 of 7 fields equal. Two slips caught there: «sledge» read as a ledge; two burning cells drawn as two fires.

## Part 2 — figures

- **Procedural** (`figures-2x.ts`): one list of 52 rectangles on a 16 × 28 grid of art pixels, from which both the
  shader's function and the test's measurements are made. Head 8 × 9 with eyes; sword and shield, bow and quiver,
  staff, two daggers, mace, axe from the class word; the side's colour; standing, down (lying across the cell, greyed),
  acting (a ring of light), the hero (a gold ring); the mark beside the figure at head height. Drawn back to front.
- **Token pictures**: the prompt is built from a closed table — a class's armour and weapon, or a foe kind, and the
  side's colour. A fighter's name never enters it and there is no field a likeness could travel in; an unknown subject
  is refused (tested). Flat magenta keyed out locally. The renderer draws a pictured token in the figure's place
  (1.6 cells square) over the same shadow, rings and HP bar.
- **What the pictures show** (the session's view; the owner's is by screenshot): on desktop over a painting the tokens
  are the better look for the party and for beasts (`rows/ways-hall-1-desktop.jpg`, `rows/ways-winter-1-desktop.jpg`);
  at phone width the procedural figures read better — a head, a weapon, a side colour — while a top-down token is a
  dark blot and the wolf a sliver (`rows/ways-winter-1-phone.jpg`). The 13 px marks are large beside figures on a
  phone. The procedural figure of a wolf is a person in red: body plans by kind were not in this stage.

## Part 3 — proof (production `next start`, headless Chromium, this container — software GL)

| look | headless check | cold, to first drawn state (2 runs) | on the wire (cold) |
|---|---|---|---|
| formula | **12/12** | 2.69 / 3.02 s | 0.68 MB, 41 req |
| tiles | **12/12** | 3.36 / 3.46 s | 0.76 MB, 42 req |
| painting | **12/12** | 7.73 / 7.87 s | 0.91 MB, 43 req |
| painting + token pictures | **12/12** | 6.36 / 6.51 s | 1.18 MB, 47 req |

The twelve steps: the state goes in and comes back drawn; the look asked for is the look drawn (and the tokens
pictured); another state redraws; a click on a legal cell puts its exact words in the action box; a click elsewhere
writes nothing; the grid is round the legal moves until the switch is pressed; phone: every label ≥ 13 px and off every
figure and mark; every mark beside its figure; a pinch zooms; zoomed labels hold; a tap still picks; a drag pans and
writes nothing. 0 off-site requests, 0 page errors. ENGINE_2D_0's own battle check: 4/4.

- **The first failing step and its fix.** The painted look passed five steps and timed out on the sixth (a click on the
  grid switch). One painted frame (64 px a cell) takes about 3.8 s in this container's software GL and the page waits
  for it. The renderer now (a) sends a frame only when the one before it has finished (a WebGL2 sync fence) and
  acknowledges a state when its frame has finished, not when it was sent; (b) on a machine that takes over 400 ms a
  frame, draws at half the resolution from then on and rests between frames; a change of state, view, pointer or grid
  is always drawn at once. A probe before / after: 3 animation frames in 7.5 s and a button click 37 s → 302 frames in
  6 s and 70 ms. The numbers above are with the fallback on (it engages on this machine).
- **Slower than ENGINE_2D_2 here**: the battle map's cold draw was 1.4 s; it is 2.7–3.5 s (formula, tiles) and 6–8 s
  (painted). The map is now drawn at 32 px a cell (was 16) and the figure's function is larger; the cause was not
  separated further. Renderer chunk: 51.4 KB raw / 18.8 KB gzip (was 32.3 / 12.1).
- `pnpm typecheck` ✓ · `pnpm lint --max-warnings 0` ✓ · `pnpm build` ✓ (the new routes — `gl?look=painting`,
  `gl?figures=tokens`, `gl?set=figures`, `sketch?kind=battle` — **404 without `LIVE2D_ENGINE_PREVIEW=1`**, checked).
- `tests/engine-2d-3b.test.mjs` **10/10** (shapes, the sketch and its readback, the painting layer and the field key,
  the shader's pass order and grid, labels, the ruler's arithmetic, the figure's size and weapons, tokens and the
  closed vocabulary, the generated files, the ledger); `engine-2d-0/1/2` 26/26.
- Full suite (`node --test --test-concurrency=2 tests/*.test.mjs`, one fresh run, keys removed): **3,181 tests — 3,151 pass, 28 skip, 2 fail, 0 cancelled.** Both fails are `git diff` against commits this cloud clone did not hold (a shallow clone: `fatal: bad object`), in `tests/mega-dm-living-smoke.test.mjs` and `tests/mega-dm-bakeoff-completion.test.mjs` — the two history fails ENGINE_2D_1 recorded; after `git fetch --unshallow` those two files ran **13/13**. The full suite was not run a second time.
- **Not verified:** a real phone or a real GPU (everything above is headless Chromium with software GL); the painted
  look at full resolution in the headless check (the fallback halves it here; the screenshots are at full); the
  battle map inside the live game screen (preview routes only — no app screen was wired to `battlePainting` or
  `portrait`).

## What was expected (recorded, not scored)

- «The top-down painting obeys better than scenes — median ≤ 3 %»: by the ruler, yes (median 0.7 % on the chosen
  seven; scenes were 1.7–22 %), with the ruler's own noise at that scale. The honest finding is elsewhere: it adds.
- «The ford and the winter fight gain most, the lair least»: winter and the village gain most; the ford is the hardest
  to paint truly (a strip of water in dry ground wants to be a river); the lair gains as much as any.
- «Portrait tokens beat procedural for the hero and companions and tie for foes»: on desktop, yes, and they win for
  the wolf; on a phone the procedural figures read better.
- «The thin in-reach grid is the change the owner notices first»: for the owner to say.

## Needs the owner

1. **Which figure way per campaign.** The session's suggestion: token pictures where the campaign has them, procedural
   as the fallback, and procedural on narrow screens until tokens are made bolder (a rim, a lighter palette).
2. **Should the grid ever be fully shown?** Now: lines only round the legal moves; a `#` button shows the whole grid,
   faint. Over a painting with no legal move on screen there is no grid at all.
3. **The token prompt wording** (`scripts/engine/engine-2d-3b-tokens.mjs`): «One game token for a top-down battle map:
   ‹class or kind look›, with a cloak or cloth of ‹side colour›. Seen from directly above — a bird's-eye view … the
   whole figure inside the picture, centred, heading towards the top … Painted in the style of the reference image …
   The background is one flat, plain, pure magenta …». Party verdigris green, foes rust red — keep, or the campaign's
   own colours?
4. **The three paintings that add** (`rows/paintings-chosen.jpg`): keep them out (tiles until a true one is made),
   paint again, or accept a boulder, a larger ledge and a table as decoration? The rule of the stage says out.
5. **Formula against tiles against painting** per fight (`rows/battle-<state>-desktop.jpg`).

## What a later stage must add

- The app does not make these pictures: the sketch → painting → check → `battlePainting` path and the token path are
  the session's scripts. A server path needs the acceptance step decided (item 4) and storage keyed by `battleFieldKey`
  and by (campaign, entity, revision).
- A feature's shape is read from its label; a `shape` word on the battlefield feature (as the scene sheet has) would
  be surer.
- Body plans by foe kind for the procedural figure (a wolf, a construct).

## What was built where

- **Part 1:** `src/lib/live2d/engine/battle-state.ts` (`BattlePainting`, `battleFieldKey`, `withBattlePainting`),
  `src/lib/live2d-gl/battle-shapes.ts`, `battle-sketch.ts`, `battle-labels.ts`, `battle-shader.ts` (the painting, the
  grid), `battle-renderer.ts` (picture layers, the art resolution, `setGrid`, `look`), `gl-battle-map.tsx`,
  `gl-battle-sketch.tsx`, `gl-battle-states.ts`, the two preview pages; `scripts/engine/engine-2d-3b-{ledger,sketches,
  paint,shoot}.mjs`, `engine-2d-3b-tools.py`; `public/preview/live2d/battle/`.
- **Part 2:** `src/lib/live2d-gl/figures-2x.ts`, `EngineToken.portrait` + `withTokenPortraits`, the token atlas and the
  back-to-front order in the renderer, the marks, `figureGalleryStates`; `scripts/engine/engine-2d-3b-tokens.mjs`;
  `public/preview/live2d/tokens/`.
- **Part 3:** `tests/engine-2d-3b.test.mjs`, `scripts/engine/engine-2d-3b-check.mjs`, the frame fence and the
  slow-machine fallback in `battle-renderer.ts`.

## Recorded slips

- The ruler's first version echoed the coordinates it was given (3 calls, $0.03).
- The ruler's second version called two painted walls lost; every picture was ruled again with a window on a long
  strip's middle (27 calls, $0.34).
- A background loop of the ruler was first started without the retry on fal's pricing call; four of seven calls
  stopped with «no listed price» (not sent, not billed) and were run again.
- Part 2's first cure for slow frames (fewer frames when they come late) was replaced in Part 3.
- The Part 1 commit's ledger file already held Part 2's ten token calls (they ran while Part 1's screenshots were shot).
