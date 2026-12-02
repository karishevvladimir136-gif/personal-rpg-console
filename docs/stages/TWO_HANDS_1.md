# TWO_HANDS_1 — the play surface: click = turn, the place lifecycle with look-ahead, the walk, the repaint rule

Owner (2026-12-01 18:28 → 18:43 LA): «два типа управления, между которыми можно переключаться: полностью текстовый — и
карта, где герой заходит в таверну, прорисовывается вся таверна, и можно кликнуть на объект или написать «я общаюсь с
хозяйкой»»; «генерация — вместо загрузки»; «плавная анимация передвижения по карте»; «давай несколькими агентами
параллельно — и затестим сразу со всем». The architecture is `docs/TWO_HANDS.md` (read it first, whole); this stage builds
its items **1, 2, 3, 4, 9, 10** — the surface, click = turn, the lifecycle with look-ahead, the walk, the repaint rule, the
stopwatch. Items 5–8 (views, the dungeon, rumoured marks, likeness) are VIEWS_1 and ENGINE_2D_4, not here.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Fable 5.2 if the session offers it — else Opus 5.5, and the
report says which**; ultracode off), branch **`claude/two-hands-1` from `origin/claude/engine-2d-3a`** (815d124f — the
branch with the sketch → painting chain, the look step and the 21 kinds; stop if `docs/runs/engine-2d-3a-report.md` is
missing). Report `docs/runs/two-hands-1-report.md`; progress `-progress.md`; ledger `-ledger.json`. English, briefly.
Nothing to `main`. **Runs in parallel with ENGINE_2D_3C (same base, owns the scene/region/sketch files), DM_LAYER_2
(`dm-loop`, `server/dm`, `scripts/eval`) and ENGINE_TOWN_0 — so this stage owns only new files and the play screen:**
`src/components/play-surface/*`, `src/lib/live2d/engine/{lifecycle,walk,intent-sentence}.ts`,
`src/lib/server/media/paint-place.ts`, `src/app/api/place/*`, the play screen route and its host component, `tests/two-hands-1*`,
`scripts/engine/two-hands-1-*.mjs`. Existing engine files are changed **additively only** (new exports, no renames, no
moved code); the sheet writer and the DM loop are called, not edited — what they would need is listed in the report.
**Money:** the sheet writer and the bookkeeper through the app's own door (Anthropic **only via OpenRouter pinned**,
`allow_fallbacks: false`, keys from the environment by name, never printed), paintings on fal with `FAL_KEY` (from
`APP_FAL_KEY`, passed only to the one server process of the sandbox app, started with every other `APP_*` and `*_KEY`
removed); **ceiling $12**, guard at $10, every call in the ledger, 402 stops; `.env.local` never written; synthetic
campaigns only (the Saltreach coast fixture of 3A and a fresh one the wizard makes); nothing from any third-party engine
or demo.

## The one rule (from TWO_HANDS.md §1)
One loop, two hands. A click is a sentence that enters the same turn as typed text; the records change only through the
turn and its bookkeeper; the renderer draws the records. No state lives in the surface that is not on record.

## Part 1 — the surface ($0)
1. **The play screen becomes the surface.** Desktop: the map / scene / battle fills the screen, the text box docked at the
   bottom of the picture (one line, grows), the journal and the sheet as drawers at the side; phone: the picture on top,
   the box below, drawers as sheets. The three screens (region/town map, scene, battle) are the existing GL hosts, mounted
   by the campaign's state (where the party is, whether a fight is on). A «text only» toggle shows the classic screen; the
   same box, the same turn.
2. **Hover and click.** Hover names a thing (the hotspot's word, the mark's name, the figure's name). A click on a thing
   opens a small action row — *look · take · use · talk · go* (only the verbs that fit its kind) — and fills the box with the
   half-sentence («I talk to the hostess: », «I take the lantern», «We go to the Cairn»); Enter sends it as the turn. A
   click on a battle cell is the legal move it already is. `intent-sentence.ts`: thing + verb → the sentence in the
   campaign's language (EN/RU), tested.

## Part 2 — the place lifecycle with look-ahead ($4–6)
3. **`lifecycle.ts`**: a place is `unvisited → prepared → sketched → painted → visited → changed`, keyed by (campaign,
   place, revision). `prepared` = the sheet written by the existing sheet writer (3A's `scene.ts` `sheetRequest`, shapes and
   weather from the DM); `sketched` = the client rendered the sketch (the GL sketch mode, labels off) and posted it as a PNG
   to `/api/place/sketch`; `painted` = `paint-place.ts` sent the sketch + the campaign's style reference to Nano Banana
   Pro edit with 3A's obedience prompt (and, where 3C has landed a better way by then, that way) and stored the painting
   with the campaign's media; `changed` = a patch (ENGINE_2D_2's method) round the feature the bookkeeper's record diff
   names. Nothing is painted twice for the same revision.
4. **Look-ahead on approach.** When the party takes a route, the lifecycle prepares the destination and its route-neighbours
   (sheet → the client draws the sketch when the screen is next idle → painting), in the background, while the walk is
   drawn; when the party enters a town, the known places of that town are prepared; when the party enters a building, its
   sheet should already exist — the stopwatch says whether it did. A queue with a cap (3 in flight), the DM's own turn
   always first.
5. **The sketch is the first frame.** On arrival the sketch shows at once with hotspots live (truth below); the painting
   fades in over it when it lands (≈ 1 s cross-fade; reduced-motion = cut); light, weather, figures stay on top throughout.
   A place whose painting failed stays a sketch and says nothing about it.

## Part 3 — the walk ($0)
6. **`walk.ts`**: the party's figure moves along the route polyline (region), the street graph (town), the A* path over
   legal cells (battle); a tween at a speed by scale (region: a route in ≈ 3 s whatever its `days`; town: ≈ 1.5 s; battle:
   0.25 s a cell); arrival is when the record says so — if the turn lands first, the figure finishes its walk and the place
   opens; if the walk ends first, the figure waits at the mark with a small idle. Reduced-motion honoured. A rejected move
   (the DM says the road is blocked) walks the figure back.

## Part 4 — the repaint rule ($0)
7. **`repaintPolicy(diff)`** — one pure function, tested: light / weather / time of day → the renderer's layers, no
   repaint; a figure's position or state → the figure layer, no repaint; a feature's `state` or presence changed → a patch
   round it; a new place → the full chain; anything else → nothing. The DM's turn cannot order a repaint; only the diff can.

## Part 5 — the stopwatch and proof ($2–4)
8. **A scripted walk-through** on the sandbox app (`scripts/engine/two-hands-1-walk.mjs`, Playwright, the app started with
   keys removed except the server's own fal and OpenRouter names): a fresh campaign by the wizard (synthetic world words,
   the look step), then: click a mark → the sentence → the turn → the walk → arrival → the sketch at once → the painting
   lands; enter the town → a known place → a building; one «talk» click; one «take». Per step the stopwatch: time to the
   sketch, time to the painting, whether the look-ahead had the sheet before the click (yes/no per place), the DM's turn
   time. Twelve turns, screenshots desktop and phone at every step, the ledger.
9. Tests for `intent-sentence`, `lifecycle` transitions, `repaintPolicy`, the walk's arrival rule; the headless checks of
   the three screens re-run through the surface; typecheck, zero-warning lint, build, the full suite.

## What the report holds
Six lines at the top: the surface mounts all three screens with the docked box (yes/no) · click → sentence → turn (12/12
or the first failing step) · look-ahead had the sheet before the click (n of m places) · time to sketch / to painting
(median, max, seconds) · the walk (yes/no, reduced-motion yes/no) · repaint rule tests (n/n) and the ledger; the model that
wrote the stage; «Needs the owner»: the verbs' wording, the docked box's place on the phone, the speeds, whether a place
whose painting failed should say so, and what the sheet writer and the DM loop would need changed (listed, not done).

## What we expect (recorded, not scored)
Planner: the look-ahead has the sheet before the click in most places on the region but not inside a town the party
enters for the first time (too many known places at once); the painting lands in 20–40 s and the sketch is playable from
the first second; the walk is what the owner notices first; the rule a DM session breaks first is the repaint rule — it
will want a new picture when a figure moved. Owner: by the walk-through's screenshots and by his own play after the merge.

## Launch prompt
«Read `docs/TWO_HANDS.md` whole and `docs/stages/TWO_HANDS_1.md` to the end (both on `origin/claude/handoff`), then on
`origin/claude/engine-2d-3a`: `docs/runs/engine-2d-3a-report.md`, `src/lib/live2d/engine/*` (`bridge.ts`'s `acceptIntent`
first), `src/lib/live2d-gl/sketch*`, `src/lib/live2d/scene.ts` (the sheet writer), `src/lib/server/media/{look,pictures-service}.ts`,
`scripts/engine/engine-2d-2-paint.mjs`, and the play screen's route and host. Branch `claude/two-hands-1` from
`origin/claude/engine-2d-3a` (stop if its report is missing). ENGINE_2D_3C, DM_LAYER_2 and ENGINE_TOWN_0 run in parallel:
own only the files the stage names; change existing engine files additively; do not edit the sheet writer, `dm-loop`,
`server/dm`, `scripts/eval`, or any battle, figure, tile, scene-state, region-state or sketch file beyond a new export. Do
Parts 1–5 in order, commit and push after each; paid calls only through the app's own doors (Anthropic via OpenRouter
pinned; fal with the key from `APP_FAL_KEY` passed to the one server process), ceiling $12, guard at $10, every call in
the ledger; synthetic campaigns only; nothing from any third-party engine or demo; every other process with `APP_*` and
`*_KEY` removed; never write `.env.local`. Write `docs/runs/two-hands-1-report.md` with the six lines at the top and the
model that wrote it; push with all screenshots and the ledger. Nothing to main. English, briefly.»
