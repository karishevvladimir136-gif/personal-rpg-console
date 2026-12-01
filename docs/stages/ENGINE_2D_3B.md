# ENGINE_2D_3B — the battle as a painting, and figures worth looking at

Owner (2026-12-01 14:54 → 14:59 LA), on the battle map after ENGINE_2D_2's tiles («formula vs tiles»): «вот эту часть
тоже можно посимпатичнее», «фигурки всех посимпатичнее… и фигуры крупнее». The record: the tiles of ENGINE_2D_2 Part 4 did
not add much (the ford's water went grey, the lair's masonry uniform); what made the scenes look like a world was the
sketch painted by a model with the renderer's truth on top. A battlefield is a scene seen from above with a grid: the
same method applies. This stage runs **in parallel with ENGINE_2D_3A** (obedience of scene and map paintings, its own
branch and files) and is the owner's chosen trial of **Fable 5.2 as the coder** beside Opus 5.5 on 3A.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Fable 5.2** if the session offers it — else Opus 5.5, and the
report says which; ultracode off), branch **`claude/engine-2d-3b` from `origin/claude/engine-2d-2`** at the commit that
carries `docs/runs/engine-2d-2-report.md` (Part 6) — if that file is not on the branch yet, stop and say so. Report
`docs/runs/engine-2d-3b-report.md`; progress `-progress.md`; ledger `-ledger.json`. English, briefly. Nothing to `main`.
Money and rules as ENGINE_2D_2: fal only, `FAL_KEY` from the environment, **ceiling $15**, guard at $13, every call in the
ledger, licence line per model before its first call, NOTICE beside generated files; `.env.local` never written; app
processes with `APP_*` and `*_KEY` removed; synthetic fixtures (the seven ENGINE_2D_0 fights, the Greywater fixture);
nothing from any third-party engine or demo. **Files this stage owns:** `src/lib/live2d/engine/battle-state.ts`,
`src/lib/live2d-gl/{battle-*,figures*,tiles*}`, the figure parts of `shapes-glsl.ts`, `src/components/live2d/engine/gl-battle*`,
`scripts/engine/engine-2d-3b-*.mjs`. **Not touched here** (3A's): `scene-state`, `region-state`, `scene-*`, `region-*`,
`sketch*`, the sheet writer, the wizard.

## The rule over everything (LIVE2D_1, unchanged)
The DM and the rules decide; the records remember; the renderer shows. The painting is decoration under the truth: the
grid, the legal moves, sight, light, fire and water's motion, the tokens and every click come from `EngineBattleState`,
drawn by us on top at the state's own coordinates. A painting may never add a wall, a pit or a door the field does not
hold; what it adds is texture.

## Part 1 — the battlefield sketch and its painting ($2–4)
1. **A sketch mode for the battle map** (as ENGINE_2D_2's scene sketch): flat colours per material (earth, stone, wood,
   water, snow, rubble), every feature in a plain top-down shape (a boulder, a cart, a wall segment, a ledge as a shaded
   edge, a fire as an orange disc, a tree as a crown), **no grid, no tokens, no labels, no light** — exported at 4× the
   art resolution (`/preview/live2d/sketch?kind=battle`, behind the preview flag) with each feature's cell list read back.
2. **The painting:** sketch + the campaign's style reference (`public/preview/live2d/greywater/style.jpg`) → **Nano Banana
   Pro edit** (the truer painter by ENGINE_2D_2's measure) with «a top-down battle map, nothing moves, nothing added, no
   text, no grid lines, no figures» and the field's ambient words (lair: torchlit cave; ford: a river crossing at dusk;
   winter: snow). One painting per fight for the seven fights = 7; a second painter (FLUX.2 [flash] edit, guidance 4) on
   two of them for the comparison.
3. **The measure:** per feature, a coordinate check on the painting (the 3A ruler if it has landed on handoff by then —
   read `docs/stages/ENGINE_2D_3A.md` Part 1 for its shape and write a battle-sized twin; else the ENGINE_2D_2 search
   check): is the boulder where the field says? Table per fight: max / median / lost.
4. **The renderer takes the painting as a layer:** `battlePainting` (url, size, a key tied to the field's revision) in the
   battle state; the shader samples it under its own light/sight/fire/water pass, keeps the formula where the painting is
   absent or still being made, and keeps the tiles as the interim look; the grid drawn **thin and only on cells in reach**
   (the hero's legal moves) plus a faint whole-grid toggle; labels off cells, placed beside their feature as in the scene.
   Screenshots: the seven fights × (formula · tiles · painting) × desktop/phone.

## Part 2 — figures ($1–3)
5. **Procedural figures, twice the size** (a token spans the cell with a 2-px shadow; the head and weapon readable at
   phone width), the side colour kept, a pose by state (standing, down, active with a ring), the weapon from the class
   word, a two-letter mark **beside** the figure not above it; a gallery at `/preview/live2d/gl?set=figures`.
6. **Portrait tokens, the owner's second way:** one small top-down token per **named** fighter from the record's words
   (class, weapon, armour, a colour), on Nano Banana Pro or FLUX.2 [pro] with the style reference, 256 × 256 with a
   transparent or flat-colour background keyed out, cached by (campaign, entity, revision) — the hero and companions of the
   Greywater fixture (Bren and two synthetic companions) and one token per **foe kind** (goblin, wolf, bandit, construct,
   the fixture's) = ≈ 8 tokens; the renderer draws the token where the procedural figure would be, same ring, shadow,
   HP bar; the procedural figure stays the fallback. **Decline list:** no token is drawn from a real person's likeness or
   name; foes are kinds, not individuals. Screenshots of both ways side by side on two fights.
7. **Figures in scene (b)** keep the procedural way (3A owns the scene files; only `figures.ts` is shared — change it
   additively, exported names kept).

## Part 3 — proof
8. Tests for the battle sketch readback and the painting layer; the headless battle check re-run (state in → `drawn` →
   click → intent) on formula, tiles and painting; typecheck, zero-warning lint, build, the full suite; the ledger
   totalled; the balance before and after.

## What the report holds
Four lines at the top: battle painting works (7/7 fights, best painter's median-max-lost) / the layer keeps the formula's
light and clicks / figures twice the size / portrait tokens — each a number or the first failing step; the screenshot
table; the model that wrote this stage; «Needs the owner»: which figure way per campaign; whether the grid should ever be
fully shown; the token prompt wording.

## What we expect (recorded, not scored)
Planner: the top-down painting obeys better than scenes (fewer occlusions, flat geometry) — median ≤ 3 %; the ford and the
winter fight gain most, the lair least (it was already the formula's best); portrait tokens beat procedural figures for the
hero and companions and tie for foes; the thin in-reach grid is the change the owner notices first. Owner: by screenshot.

## Launch prompt
«Read `docs/stages/ENGINE_2D_3B.md` to the end (on `origin/claude/handoff`), `docs/runs/engine-2d-2-report.md` on
`origin/claude/engine-2d-2`, and that branch's `src/lib/live2d/engine/battle-state.ts`, `src/lib/live2d-gl/*`,
`scripts/engine/engine-2d-2-paint.mjs`. Branch `claude/engine-2d-3b` from `origin/claude/engine-2d-2` (stop if its report
is missing). ENGINE_2D_3A runs in parallel on `claude/engine-2d-3a`: do not touch the scene, region, sketch, sheet-writer
or wizard files; change `figures.ts` only additively. Do Parts 1–3 in order, commit and push after each; fal only with
`FAL_KEY` from the environment, ceiling $15, guard at $13, ledger per call, licence line per model first; no DM call, no
video; synthetic fixtures; nothing from any third-party engine or demo; app processes with `APP_*` and `*_KEY` removed;
never write `.env.local`. Write `docs/runs/engine-2d-3b-report.md` with the four lines at the top and the model that wrote
it; push with all screenshots. Nothing to main. English, briefly.»
