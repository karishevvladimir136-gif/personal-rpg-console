# TWO_HANDS_1 — progress log

Branch `claude/two-hands-1` from `origin/claude/engine-2d-3a` (c2ca5c57; `docs/runs/engine-2d-3a-report.md` present).
Written by Claude Opus 5.5 (the session did not offer Fable 5.2).

## Setup (2026-12-02)

- Docker daemon started in the container; the sandbox database (`scripts/sandbox-start.mjs --no-app`) started with every
  `APP_*` and `*_KEY` variable removed (`clean.sh`), then the app on the stand-in DM (`--fake`, dev server, no key) for the
  $0 parts. `.env.local` never written.
- A $0 synthetic campaign for the headless checks: `scripts/engine/two-hands-1-seed.mjs` makes a world and a campaign over
  HTTP, then copies ENGINE_2D_3A's synthetic coast («the Saltreach»: places with their parents, atlas spots, the region
  prep with five routes, two scene sheets) into it with new ids — the sandbox's own disposable database only.

## Part 1 — the surface ($0)

- **The game route is the surface** (`src/components/play-surface/play-surface.tsx`, mounted by
  `src/app/campaigns/[campaignId]/[screen]/page.tsx` for `game`): the scene, the region or town map, or the battle — chosen
  by the records (`surface-states.ts` `defaultView`: a fight → battle; a settlement the party stands in → its town map; any
  other place → its scene; a region-level place or none → the region map) — through the existing GL hosts (`gl-scene`,
  `gl-region`, `gl-battle-map`, unchanged). The box is the same `GameplayComposer` as the text screen (same draft, same
  send, same turn), docked under the picture, one line that grows; Enter sends, Shift+Enter breaks the line. Journal and
  sheet are drawers (side on desktop, a sheet from below on the phone). «Text only» shows the classic screen
  (`RegistryGame`) and comes back; remembered on the device.
- **Hover and click**: hover names the thing (the GL hosts' own tips); a click on a scene hotspot opens the verbs that fit
  its kind (`intent-sentence.ts` `verbsFor`); a verb writes the sentence into the box (`intentSentence`, EN/RU; talk is a
  half sentence: «I talk to the hostess: » / «Хозяйка, — говорю я. — »); a map mark writes «We go to …» at once; a battle
  cell writes its legal move. Every click passes `acceptIntent` first (the state's own words only).
- A scene whose hotspots are not on record yet is drawn as the sketch from the sheet: the sheet's first layout
  (`lifecycle.ts` `sheetLayout`: ways out on the edges, features along the back, objects on the floor), snapped by the
  composer — the same points Part 2 posts as the hotspots' records.
- **Headless check** (`scripts/engine/two-hands-1-check.mjs`, sandbox on the stand-in DM, no model): **26/26**, desktop and
  phone — the surface mounts the scene, the region map, a town map (from a mark) and the battle with the docked box; a
  hotspot click → «look · use» → «I examine Pines.»; a mark → «We go to Brine Hollow.»; text only and back; the journal
  drawer; 0 page errors, 0 off-site requests. **The battle**: the stand-in DM cannot start a fight (a mechanic
  `encounter.start` turn failed validation on the stand-in), so the check injects ENGINE_2D_0's synthetic ford fight into
  the page's own read of `/play` (client-side, nothing written) — 106 legal moves drawn. Screenshots `docs/runs/two-hands-1/part1/`.
- A wrong first choice found by the check: the «Map» tab took the region-level place (it has places inside) for a town;
  fixed by reading the hierarchy's own levels (`live2dCrumbs`). The F2 font floor test caught a 12 px badge (now 13 px).
- Tests: `tests/two-hands-1.test.mjs` 3/3 (verbs by kind, sentences EN/RU, the bridge rule); the nine test files that read
  the game route or the old game screen: 109/109 after the font fix. Typecheck ✓, lint (new files) ✓.

## Part 2 — the place lifecycle with look-ahead

- **`src/lib/live2d/engine/lifecycle.ts`**: the stage of a place read from its records — `unvisited` (no sheet) →
  `prepared` (scene row, `draft`) → `sketched` (the sketch's own hotspots on record; `drawing` = painting asked; `failed`
  = painting failed, it stays a sketch) → `painted` (picture + `checked`) → `visited` (the location's status) → `changed`
  (a new sheet revision after a painting: the store puts it back to `draft` and keeps the picture). `nextStep`,
  `lookAheadTargets` (heading somewhere: the destination, its places inside, its route neighbours; standing somewhere:
  the place, its places inside, its route neighbours, the street of a building, the places beside it; never a rumour),
  `startNow` (3 in flight, nothing new while the DM's turn is open), `placePaintPrompt` (3A's obedience prompt from the
  sheet), `lifecycleKey`.
- **`src/lib/server/media/paint-place.ts`** + **`/api/place/{prepare,sketch,settle}`** (POST) and `GET /api/place/picture`:
  `prepare` writes a known place's sheet with the existing sheet writer (`sheetSourceOf` → `buildSheet` → `fallbackSheet`
  when the model is unavailable; one in flight per place); `sketch` takes the client's PNG and the points of its things,
  writes the hotspots as records (`poi.replace`, source `sheet`; an owner's spot is kept by the store), keeps the sketch in
  the campaign's media (`<campaign>/sketches/<place>-r<rev>.png`, never overwritten) and asks for the painting; `paint`
  (after the response, 3 at once) sends the sketch + the active style reference to **Nano Banana Pro edit** through the
  app's own `generateFalImage` with the server's `FAL_KEY`, stores it as a `scene` picture of the place (cost on the row,
  the daily cap counts it) and marks the scene `checked` only if the sheet is still that revision.
- **Client** (`use-place-lifecycle.ts`): targets = the place on screen + the look-ahead; the queue as above; the sketch is
  drawn offscreen when the screen is idle (sketch mode 320 × 192, scaled ×4 nearest to 1280 × 720) and posted; the board is
  read again every 3 s while a painting is on its way; every step is stamped on `window.__twoHands.timeline` (the
  stopwatch). The painting fades in over the sketch (≈ 1 s, CSS; reduced motion = cut); a «painting…» badge while asked,
  nothing on failure. «Paint the places» in the sheet drawer (off = quiet: sketches only).
- **Found and fixed on the sandbox**: (1) the queue started before the board loaded and asked a step again while the board
  re-read was pending → it waits for the first read and remembers what it asked per record state; (2) **the painting drew
  black**: the app's picture URL redirects to the storage host, which taints a WebGL texture (`SecurityError` on
  `texImage2D`) → the surface reads paintings through `GET /api/place/picture` (same origin).
- **The server process that pays** (`scripts/engine/two-hands-1-door.mjs`, loaded with `--import` into the sandbox app
  only): pins every OpenRouter messages call to Anthropic (`provider: { order: ["anthropic"], allow_fallbacks: false }`),
  writes one ledger line per paid call (OpenRouter usage priced at list, or OpenRouter's own cost when named; fal submits
  at list), refuses every paid call with a 402 once the ledger reaches $10 or after any provider 402, and refuses the
  Anthropic, OpenAI and Bedrock hosts outright. Started with `env -i` and only: the system basics, the proxy, the sandbox's
  own Supabase values, `ANTHROPIC_PROVIDER=openrouter`, `OPENROUTER_API_KEY` (from `APP_OPENROUTER_API_KEY`), `FAL_KEY`
  (from `APP_FAL_KEY`). Checked in `/proc/<pid>/environ`: no `APP_*` name.
- **Paid trial** on the synthetic Gullhaven campaign (its six fallback sheets reset to `draft`): six sketches posted, six
  paintings landed in **17.4–22.6 s** (fal 17.2–22.5 s), $0.90; plus two Opus calls ($0.35) that were the app's own
  hidden-layer prep on the campaign's first `/play` read (the ledger's price matches the app's own `costUsd`). Ledger so
  far **$1.25** (`docs/runs/two-hands-1/ledger-part2.jsonl`). Screenshot: `docs/runs/two-hands-1/part2/desktop-painted-gullhaven.jpg`.
- Tests: `tests/two-hands-1.test.mjs` 9/9 (Part 2 adds 6: stages, next steps, look-ahead order, the queue, the layout,
  the prompt); with `engine-2d-3a` and `fix-s2-f2`: 31/31. Typecheck ✓, lint ✓.

## Part 3 — the walk ($0)

- **`src/lib/live2d/engine/walk.ts`**: `startWalk`, `walkAt` (walking → waiting with a small idle → arrived; returning →
  back), `refuseWalk` (back from where it was, as long as it had walked), `walkDuration` (region 3 s whatever the days,
  town 1.5 s, battle 0.25 s a cell; reduced motion 0), `regionTravel` (the renderer's own route bend), `townTravel` (via
  the square: the state's route always starts at the settlement itself; a place-to-place walk is two legs),
  `gridPath` (A*, 8 ways, never through a wall or another token, no corner cutting), `battleWalkCells`, `battleCellAt`.
- **The surface** (`use-walk.ts`): a «go» sentence the surface wrote, when sent (Enter or Send), sets the figure out at
  once on the map that holds both places; the records decide — the party there → the walk finishes and the place opens;
  a new turn committed and the party still here (4 s grace for the records) → the figure walks back. A move the records
  make without a click walks too, then the place opens. In a fight the hero's token walks its path cell by cell to the
  recorded cell. While a walk runs the map is the view; `data-walk`, `data-walk-share` for the checks.
- **Found on the sandbox**: the stand-in's turn commits faster than the page sees it open, so a walk keyed on «the turn
  opened» never started → it starts on send and settles on a new committed turn. A turn this page did not watch open (a
  mechanic step, another tab) did not refresh the records → the surface reads the records again on every new committed turn.
- **Headless check** (`scripts/engine/two-hands-1-walkcheck.mjs`, stand-in DM, $0): **10/10** — mark → «We go to Brine
  Hollow.» → Enter → walking → waiting → returning → back (the stand-in moves nobody); a record move (`location.move`
  mechanic turn) → walking 3.5 s → arrived → Brine Hollow's town map opens; reduced motion → no walk, the place opens at
  once; 0 page errors. In headless software GL the page draws few frames during the walk (the check samples 1–3); the
  share only grows. Screenshots `docs/runs/two-hands-1/part3/`.
- Tests: `tests/two-hands-1.test.mjs` 13/13 (Part 3 adds 4: speeds and reduced motion, the arrival rule, the walk back,
  the three paths). Typecheck ✓, lint ✓.

## Part 4 — the repaint rule ($0)

- **`repaintPolicy(diff)`** (`lifecycle.ts`), one pure function: light / weather / time of day → the renderer's layers,
  no repaint; a figure moved, arrived, left or changed state → the figure layer, no repaint; a feature that changed state
  or outline, appeared or went away → one patch round all of them; a new place → the full chain; anything else — a
  request in words included (`request`) — nothing. **`sheetDiff(before, after)`** names what the rule reads from two sheets.
- **Wired to the `changed` stage**: the painting's own record now keeps the sheet it was made from (`shot.twoHands.sheet`);
  `/api/place/settle` diffs it against the new revision and decides — `none` → the painting stands for the new revision
  (`checked`); `full` → the picture is let go and the chain runs again; `patch` → the client draws the new revision's
  sketch, `/api/place/patch` paints the changed things on the old painting (Nano Banana Pro edit: the old painting + the
  new sketch, «repaint only that thing … leave everything else exactly as it is»), and the client pastes only the box
  round them back into the old painting (feathered edge; outside the box the old pixels, JPEG re-encoding aside) and
  `/api/place/adopt` makes that the place's painting. A painting from before this stage has no sheet on record: its diff
  is unknown, nothing is repainted.
- **What reaches `changed` today**: only a sheet saved again by the model (the old 2D screen's redraw). The DM loop never
  writes a sheet, and an owner's sheet edit keeps the painted status (the store's rule) — so in play no turn can reach a
  repaint at all; the bookkeeper's record diff naming a feature is listed for the owner (report, «what the DM loop would need»).
- Tests: 5 for the rule (layers, figures, patch and full, the DM cannot order a repaint, the sheet diff); the file 18/18.
  Typecheck ✓, lint ✓.

## Part 5 — the stopwatch and proof

- The paying server: `env -i` with only the system basics, the proxy, the sandbox's own values, `ANTHROPIC_PROVIDER=openrouter`,
  `OPENROUTER_API_KEY`, `FAL_KEY` and the door preload (OpenRouter pinned, the ledger, the $10 guard). The production build
  was tried first: the wizard's world step stayed on «Loading Worlds…» (a race in the library screen when «New campaign» is
  pressed before its world list arrives; it happened every time on `next start` here) → the walk-through ran on the dev
  server; `next dev` after `next build` in the same checkout gave «Unexpected end of JSON input» until `.next` was removed.
- The wizard (`two-hands-1-walk.mjs wizard`): «The Ember Fens», Ysolde Marr, Claude Opus 5.5 medium/high, three looks (the
  first picked), the opening, Play. The first paid try stopped at the look pick (my script; $0.19 for a hero and three looks).
- Twelve steps (`two-hands-1-walk.mjs play`): 12/12 committed; 11 clicks + 1 typed (into Saltwick — the records held only the
  tollgate and Hill Road); no «talk» (no person on record as present). Fixed on the way: the composer holds the finished
  turn's attempt a few seconds after the record says «committed» (the script waits for a free box); the surface looked the
  painting up in the pictures board, which refreshes on its own schedule (now the scene record's picture id is enough); the
  script's arrival mark (step 4 was taken while the old scene was on screen — its times come from the lifecycle timeline).
- The patch on the real painter (synthetic «benches → broken» saved through the store's `scene.save`): settle → patch → Nano
  edit 18 s → paste-back → adopted.
- Ledger **$5.23** (55 calls, 0 refused, 0 stops): `docs/runs/two-hands-1-ledger.json`; stopwatch `walk/stopwatch.md`.
