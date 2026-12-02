# ENGINE_2D_3B — progress log

Branch `claude/engine-2d-3b` from `origin/claude/engine-2d-2` (3b7e89e3, which carries `docs/runs/engine-2d-2-report.md`).
2026-12-01 → 02. Ledger: `docs/runs/engine-2d-3b-ledger.json`. Written by Claude Fable 5.2 (the session's model).

## Session start

- `FAL_KEY` is not set by that name; the cloud environment holds the fal key as `APP_FAL_KEY` (docs/CLOUD.md). The
  stage's fal scripts get it as `FAL_KEY` in their own process with every other `APP_*` / `*_KEY` variable removed; every
  app, build, test and browser process runs with all of them removed; `.env.local` is never written.
- fal balance before any call (`billing/user_balance`): **$47.94773166**. ENGINE_2D_3A runs beside this stage on the
  same key, so the balance at the end holds both stages' spend; this stage's own count is its ledger.
- Licence lines re-read on the fal pages before the first call (Nano Banana Pro edit, FLUX.2 [flash] edit, FLUX.2 [pro]
  edit, Nano Banana Pro, OpenRouter [Vision]) — unchanged from ENGINE_2D_2's quotes. Prices from fal's pricing API:
  Nano Banana Pro (edit) $0.15 an image; FLUX.2 [flash] edit $0.005 / processed MP; FLUX.2 [pro] edit $0.03 / processed
  MP; OpenRouter [Vision] $0.01 a unit (the reply carries `usage.cost`).
- This stage has its own ledger module (`scripts/engine/engine-2d-3b-ledger.mjs`: ceiling $15, guard $13): ENGINE_2D_2's
  `fal-ledger.mjs` is shared with 3A and was not touched.

## What the stage text assumed and the repository holds

- **«The seven ENGINE_2D_0 fights»** are seven *rounds* of two fights (ford 1–4, lair 1–3): two fields. So that seven
  different battlefields are sketched, painted and measured (the stage names a winter fight, trees, snow), five more
  synthetic fields were written — one per place theme with a tile library: a winter camp, a mine yard, a village
  green, an inn's common room, a hall's court (`src/components/live2d/engine/gl-battle-states.ts`). The preview holds
  twelve states: ENGINE_2D_0's seven rounds and these five.
- **«Bren»** is not in the Greywater fixture: its hero is Ardal, its companion Corwin Hale. The five new fights are
  fought by Ardal, Corwin and one invented companion, named Bren after the stage text.
- **The 3A ruler** had not landed on `claude/handoff` (the stage text is there; no branch `claude/engine-2d-3a` yet when
  this stage began): the battle ruler was written here in the shape 3A Part 1 describes.

## Part 1 — the battlefield sketch and its painting

- **Sketch mode** (`src/lib/live2d-gl/battle-sketch.ts`, `battle-shapes.ts`): the field drawn on the CPU from the battle
  state in flat colours — the ground by material; 22 shapes read from the feature's own label and kind (boulder, crate,
  barrel, cart, tree, pillar, well, table, wall, building, fence, ledge, platform, stairs, rubble, debris, water, mud,
  snowdrift, ice, fire, lamp), a label with no known word falling back to the kind and the theme. No grid, tokens,
  labels or light; 64 px a cell (4 × the art cell). `/preview/live2d/sketch?kind=battle` exports each field as PNG with
  its things and **each feature's cell list read back from the PNG's own pixels** (7 of 7 fields: readback equal).
  A CPU rasteriser, not a shader flag: exact colours, the same pixels in a browser and in a test.
- **Slips on the way:** «sledge» read as a ledge (the stem now needs a word start); two burning cells drew two fires
  and the painter moved one off the cart (a block of burning cells is now one joined fire).
- **The ruler.** v1 gave the Vision model each thing's expected coordinates and got them back to three decimals — an
  echo, not a measure (3 calls, $0.033; kept as `rulingsV1`). v2: per thing a window of the picture shifted off the
  thing's centre by an amount the model is never told, no coordinates in the prompt; the answer is «in the window: yes /
  no / else» and the centre inside the window. v2 first called two painted walls lost (a strip nine cells long is a
  hairline in a window that long): long strips now get a window on their middle three cells and every picture was
  ruled again (the earlier answers kept as `rulingsV2`).
- **Two pixel measures were tried and dropped**: sliding each thing's sketch outline over the painting's edges, and
  over the painting's colours (inside against a ring). Neither was right on the sketches themselves often enough
  (4–10 % on things that had not moved), so neither is in the scripts.
- **What a painter adds** is the real failure, not displacement: paintings register with their sketches to a few
  pixels (`paint/*-cells.jpg`: the field's cells drawn over each painting), but prompt 1 extended the ford's water to
  the edge, painted a second fire off the cart, a second market stall, extra crates. A check with no model
  (`tools.py ground`): every plain cell compared with the median plain cell in hue, lightness and busyness. Prompt 2
  adds an inventory («exactly these things and no others») and the footprint rule; prompt 3 the list of things that
  stand free of the picture's edge («the water is a pool, not a river»).
- 18 paintings on Nano Banana Pro edit (7 × prompt 1, 7 × prompt 2, 4 × prompt 3), 2 on FLUX.2 [flash] edit
  (guidance 4). The table: `docs/runs/engine-2d-3b/paint/measure.md`.
- **The renderer takes the painting as a layer**: `battlePainting` (url, size, the key of the field it was painted
  from — `battleFieldKey`: grid, materials, every feature's key, kind and cells) in the battle state, attached only when
  the key matches the field as it is now. The shader samples it as the ground and draws its own light, sight, fire and
  water motion, the reach and the tokens on top; while it loads, and if it never comes, the tiles (else the formula)
  are drawn and the state is still acknowledged. A painted map is drawn at 64 px a cell and scaled smoothly; the
  formula and the tiles at 32 (their 16-pixel art cell twice over), pixel for pixel.
- **The grid**: no lines by default but a thin outline round the hero's legal moves (one picture pixel; a line between
  two legal cells drawn once); a button (bottom left, `#`) shows the whole grid, faint.
- **Labels**: beside the feature's block of cells — above, below, right or left of it — never on its own cells, a
  token or another name (`battle-labels.ts`).
- **Chosen per fight** (`paint/measure.md`, `public/preview/live2d/battle/paintings.json`): ford — prompt 3, lair — prompt
  2, winter — prompt 3, mine, village, inn, hall — prompt 2. Four add nothing (winter, mine, village, hall); three are
  shown but marked not accepted: the ford (one boulder added), the lair (the ledge painted as a slab to the corner),
  the inn (a table added by the wall).
- Screenshots (production `next start`, headless Chromium, software GL): 12 states × formula · tiles · painting ×
  desktop / phone = 72, the painting drawn on 24 of 24 painted shots; `rows/battle-<state>-<device>.jpg`.
  A painted shot took about 25 s here: the painted map is drawn at 64 px a cell and this container draws in software.

## Part 2 — figures

- **Procedural figures at twice the size** (`src/lib/live2d-gl/figures-2x.ts`): one list of rectangles on a 16 × 28
  grid of art pixels (ENGINE_2D_1's body: 8 × 14) — as wide as the cell, 27 pixels tall, feet on the cell's lower edge;
  a head of 8 × 9 with eyes, a weapon two pixels thick from the class word (sword and shield, bow and quiver, staff,
  two daggers, mace, axe); the side's colour kept; the fallen lie across the cell, greyed; the hero's gold ring and the
  acting figure's ring of light under the feet; the shadow two pixels wider than the feet. The shader's function and
  the test's measurements are generated from the same list. Tokens are drawn back to front by row.
  `figures.ts` (shared with 3A) and `glsl.ts` are unchanged: the scene and the region keep ENGINE_2D_1's figure.
- **The two-letter mark** sits beside the figure at head height (right; left when a figure or a feature is there).
- **Token pictures**: eight on Nano Banana Pro edit with the style reference, on flat magenta keyed out locally
  (border flood + the key colour wherever it is + de-spill at the edge), 256 × 256 RGBA, named by cache key
  (`greywater-<entity or kind>-r1.png`). Two trial tokens on FLUX.2 [pro] edit came back as front-view figurines with
  cast shadows on a textured pink — not top-down, not keyable: dropped. The prompt is built from a closed table (a
  class's armour and weapon, or a foe kind, and the side's colour): no name can enter it.
  `EngineToken.portrait` (url, key); the renderer loads each picture once, draws them into one atlas and draws a
  pictured token in the figure's place (a cell and six tenths square) over the same shadow, rings and HP bar; a
  token with no picture, or whose picture fails, keeps its figure. With pictures the map is drawn at 64 px a cell.
- A slip: the construct came back on white with a magenta disc behind it; the keying now removes the key colour
  wherever it is, not only from the border.
- The gallery: `/preview/live2d/gl?set=figures` (two states: the figures; the tokens over their procedural twins).
- A frame-rate back-off in the battle map: where frames come late (software drawing), fewer are drawn. (Replaced in
  Part 3, below.)

## Part 3 — proof

- The headless battle check passed on the formula and the tiles (12/12 each) and stopped on the painting at its
  sixth step: a click on the grid switch timed out. Under software GL a painted frame (64 px a cell) takes longer
  than the 32 ms between frames, the frames queued up and the page stopped answering. Fixed in the renderer, not the
  check: a frame is issued only when the frame before it has finished (a WebGL2 sync fence), and a state is
  acknowledged when its frame has finished, not when it was sent. The rAF-gap back-off of Part 2 was removed.
  That alone did not help: one painted frame takes about 3.8 s here and the page waits for it (a probe: 3 animation
  frames in 7.5 s, a click on the button 37 s). So the renderer now also adapts: a machine that takes over 400 ms a
  frame gets the picture at half the resolution from then on (32 px a cell under a painting, 16 otherwise), and after
  any frame slower than 100 ms it rests three times that frame (4 s at most) before the next; a change of state, view,
  pointer or grid is always drawn at once. The same probe after: 302 animation frames in 6 s, the click 70 ms.
  The screenshots of Parts 1 and 2 were taken before this, at the full 64 px a cell.
- Headless battle check on production `next start` (`scripts/engine/engine-2d-3b-check.mjs`): formula 12/12, tiles
  12/12, painting 12/12, painting with token pictures 12/12; ENGINE_2D_0's own check 4/4; 0 off-site requests.
- `tests/engine-2d-3b.test.mjs` 10/10; typecheck, zero-warning lint, build green; the new routes 404 without the flag.
- Full suite, one run: 3,181 tests — 3,151 pass, 28 skip, 2 fail (both: git objects missing from the shallow cloud
  clone; 13/13 after `git fetch --unshallow`).
- Ledger total $4.750862 (87 lines). fal balance after: $38.14075766 (before: $47.94773166; 3A spent on the same key).
