# FIX_FROM_FLAGS_1 — progress

Branch `claude/fix-from-flags-1` from `origin/claude/play-6` (b7b5b24c; `docs/runs/merge-round-4-report.md` present).
Times are UTC, from the clock.

## Environment (07:05)
- The session runs in the cloud environment **«vessan»**, not «rpg-console»: **no `APP_*` keys**. The network allows only
  package registries and fal.media, so OpenRouter, OpenAI, Anthropic and queue.fal.run are not reachable. The session cannot
  be moved to «rpg-console»: an unrestricted environment needs a new session.
- So **every paid step of this stage is not run, at $0**: the vision pass (Part 2), the opening-batch run (Part 4), the
  `pnpm eval:dm` turn (Part 5) and the world sheet (Part 6). The code for each is done and tested offline; each Part says
  what is left for a session in «rpg-console».
- The sandbox runs here: Docker started by hand (`dockerd`), `node scripts/sandbox-start.mjs --fake` → the app on :3100 with the
  stand-in DM, Supabase «personal-rpg-console-sandbox» on 4432x. Never :3000, never the owner's database.

## The synthetic campaign (07:16–07:36)
- `scripts/fix-from-flags-1/campaign.mjs wizard` — the wizard, on the sandbox, from TWO_HANDS_1's invented «The Ember Fens»
  words: hero Ysolde Marr, the stand-in DM. Campaign `7ffe7e7f-…` (the first try, `e29e8c40-…`, showed the script JSON in the
  player's lines and was left aside).
- The stand-in DM learned to play a script: a player line ending in `[stand-in: script @name]` (or inline JSON) makes it make
  those tool calls through the real loop, each validated as a model's would be (`src/lib/server/dm/model/fake.ts`, dev
  server only). And a stand-in town seed: `.sandbox/stand-in/town-seed.json`, read by the app's own seed parser and written
  by the turn's own seed step.
- `campaign.mjs seed` + `roll` + one turn: Saltwick (visited) with 14 heard-of places in four districts, the watchtower and
  the old peat working outside the town, Mossgate; a quest, three leads, a debt and a promise; Hollis Brand, Wenna Hale; a
  History check rolled by the player's own button (8 + 2 = 10 vs DC 12, a failure). $0.

## Part 1 — the screen takes its width (flags 2, 5) — done
- **One rule:** `--content-max: 100%` and `--measure: 540px` (580 px from 2200 px) in `globals.css`. Prose in any turn is
  held to the measure; the Journal and Codex no longer stop at 1180 px.
- **Story:** the column takes the window minus the rail. From 1800 px a turn is two columns: the picture and the roll cards in
  the wide column (the card at the prose's width), and the prose at its measure beside them. Below 1800 px it is one column:
  the picture full width above the prose, the prose centred at the measure. The box is docked at the prose's width. The rail
  goes from 360 to 480 px from 1800 px, so the scene thumbnail has twice the area (455 × … vs 335 × … px).
  `src/components/turn-layout.tsx` (the context), `TurnTimeline part="cards" | "text"`, `GameplayTurn`'s split.
- **Classic:** the same split from 2200 px (its column beside the side panel); below that the prose is at its measure.
- **Journal:** three columns from 1800 px: quests with the current goal on top · heard of · leads. Below 1800 px it is two
  columns, with the quests over both rows. «Heard of» is a two-column grid of a name and one line, and leads are cards in a row.
  **Codex:** the lists fill the width in columns of entries.
- **Inventory, Character, Party, Map** already spanned the screen at 2560 (checked in the before shots), so they are unchanged.
- **Checks:** 8 screens × 4 widths, before and after, in `docs/runs/fix-from-flags-1/` (`f2-*`, `f5-*`, `f7-map-*`),
  measures in `before-measures.json` / `after-measures.json`. Story's prose 466 px of a 504 px column → 580 px in a 1940 px
  column at 2560; the Journal ended at ≈ 1530 px → 2532 px; no horizontal scroll at 390 px, before or after. The Journal's
  «before» was shot again on the same records with the old journal code put back for the shot.
- **Tests:** `tests/fix-from-flags-1-screen.test.mjs` (4). Two older pins were updated to the new rule: `views-1` (the 504 px
  column) and `polish-group5` (the frame line's new shape). The focused run (49 files that read the changed files) gave
  432 tests: 429 pass, 2 fail (those two pins, now updated), 1 skipped.

## Part 2 — one map renderer (flags 1, 6, 7, 8) — done, with three named gaps ($0)
- **Flag 8's «level» was a place.** The owner's «300-foot inset» was drawn by the place renderer, not the dungeon canvas: the
  DM's situational tools (`dungeon`) are off on the default page (MERGE_ROUND_4 decision 2). So it was a place whose things
  carry sentences, and one fix covers flags 6 and 8.
- **One label layer** (`src/lib/map/plates.ts`): `plateName` cuts a record's sentence to a plate of two words at most. On the
  owner's own pit lines: «Onsetter's lamp», «Handcart tracks», «Huw Bevan», «Bell wire», «Tarred rope». The film's
  `placePlates` was moved here with its test, and `placeMapPlates` adds leader lines. The place/fight renderer's names are
  plates in their own boxes, with the full line on hover (`title`, `data-full`) and in a «Here · N» list beside the map.
- **The place's painting under the grid** (flag 6): `paintingBand` is the painting's floor band, cell for cell. The 20 × 12
  composition the painting was made over maps linearly onto the grid. `GlPlaceMap` crops that band (64 px a cell) and hands it
  to the renderer as the field's painting, which replaces the ground, the brick walls and the crate glyphs. The grid stays as
  quiet lines. Checked on the synthetic Greywater mine (headframe, boarded mouth, spoil heap, cart, lamp shed) with
  ENGINE_2D_3C's painting made over its own sketch (`mine-B-nano`): `/preview/live2d/place-map`, shots `f6-place-*`. Plate
  overlaps **0** before and after (the old placement already avoided overlaps; what changed is the plates' length: 3 words
  → 2, sentences → names). **Vision pass not run** (paid; no key here): the plates sit on the sketch's cells, and some sit a
  cell or two off their object in the painting (the ore cart's plate is on the shed).
- **Pins on the full scene** (flag 1a): the 4 px accent dot is now the thumbnail's gold ring (10–16 px with the picture),
  hidden until the pointer is over a painting with more than eight.
- **Cut-out tokens** (flag 1b): TOWN_FILM_1's `cutFigure` moved to `src/lib/pictures/cut-figure.ts`, pocket step included.
  Tested on the film's 17 figures (9 of the 10 citizens; Gale never passed the film's cut): each was laid back on its key and
  cut again, giving the same size and ≥ 99.5 % the same pixels (`tests/fix-from-flags-1-cut-figure.test.mjs`, 20 tests). A
  person with a cut-out stands on the painting (a ninth of its height) and on the place map, with a soft shadow and a name
  plate. Without one: the ring with the face, then the initials. The cut-out comes from the person's own `token` picture, or
  for a stranger their kind's token.
  **Gap:** the hero's and companions' figures are painted on a dark backdrop, which the cut cannot key. They get cut-outs only
  once a token is drawn for them. No new paid ask was added this round (see the report).
- **The town tier** (flag 7): the Map page's town level is the town's plan once one known place lies inside it. It uses the
  play screen's own town renderer (`regionStateOf` → `GlRegion`). The town's illustration is a vista beside the plan, never a
  map with pins. Without a plan: the vista alone, no pins, and «No plan of <town> yet». `within: town | region`
  (`src/lib/map/within.ts`): `upsert_place` records it from the DM's whereabouts words («near Marrowgate», «half a day east of»,
  «on the road to»). A place written before is read the same way when its tree is built (`withCanonParents` → `withWithin`), with
  no migration. Shots `f7-map-*`: before, the empty tier with one pin; after, Saltwick's plan with its 14 places.
- **Gaps, named:** (1) the vision pass (paid); (2) a level's corridors past the grid's edge are not drawn (the place renderer
  draws its openings as gaps in the wall, as before); (3) the person cut-outs need a keyed figure (above).
- **Tests:** `fix-from-flags-1-maps` (8) and `-cut-figure` (20). Three older pins were updated to the new rule:
  `merge-play-2-gl` a5 (the dot), `fix-s3-accept-d` Д1 and `live2d-ui` (the town's pins on its picture). The focused run of 29
  files gave 231 tests: 228 pass, 3 fail (those three, now updated).
- The sandbox app was restarted at 07:5x with `LIVE2D_ENGINE_PREVIEW=1` added (the same env otherwise: keys empty, stand-in DM).

## Part 3 — the roll card (flags 9, 10) — done ($0)
- **The settled card is the thing.** The die is a lit object: a radial-shaded body in the campaign's ink, a rim, a soft
  highlight, the number larger and centred in the face; a 20 and a 1 are lit in their own colours. The word is
  «Natural 1» / «Natural 20» (else Hit / Miss / Success / Failure). Under it, once: «total 10 vs DC 10» (an attack «vs AC»;
  with no number, the difficulty in words). The bonus chips show once. «Die: 1», the «1 + 9 = 10» equation and the sum under
  the die are gone: on the old card the sum was said twice in the panel; now never. The verdict band glows in its colour for
  a 20 and a 1 for as long as the card is on screen, and the card's edge glows with it. With reduced motion the glow stays,
  still.
- **The tumble** is 1.7 s (was 820 ms) and plays on the card's **first view**. A card this device has not had on screen
  tumbles the first time it is half in view, then is marked seen (`localStorage`, keyed by the check and its roll number: a
  reroll is a new roll). This holds after a reload or a return from another page, not only on arrival. Reduced motion: it is
  marked seen and stays settled. The die itself is the button (roll while waiting, replay after); «Replay presentation» is
  a small link at the foot.
- **The ruling** folds under «how it was ruled», closed, labelled to the player: «Your roll», «What it costs you», «The most
  it can give». The DM's words inside are unchanged: they are the record's. **The outcome sentence** left the card's face;
  it stays in the prose, and the record keeps it for ROLL_CHECK_1's refusal (the server side is untouched).
- **«Void this roll»** is a small link at the foot, in **owner mode** only: a new switch on this device on the «For the
  owner» page, off by default (`src/lib/ui/owner-mode.ts`).
- `/preview/dice` has a «The settled card» panel: the owner's Arcana natural 1 (1 + 9 = 10 vs DC 10, the ruling), a natural
  20, an ordinary failure. Shots: `f9-f10-card-before.jpg` / `-after.jpg`, plus `f9-card-tumbling-after.jpg` (mid-tumble).
  Read off the page: before, words «A natural one» / «Critical!» and 2 equations per card; after, «Natural 1» / «Natural
  20», 0 equations, the ruling a closed `<details>`, no outcome line.
- **Tests:** `fix-from-flags-1-card` (4). Older pins updated to the new card: `check-turn-1-dice` (the 600–900 ms tumble),
  `fix-play-1` (the «Outcome:» line), `fix-s3-accept-b` (the total beside the word; the outcome line). The focused run of 15
  files gave 128 tests: 124 pass, 3 fail (those three, now updated), 1 skipped.

## Part 4 — the pictures' start (flag 4) — done; the paid run not made ($0)
- **The trigger** (`frames-switch.tsx` `useOpeningBatch`): the game screen asks for the opening batch on its first open
  whenever the starting set is undrawn, counted by its anchors (`openingBatchPlan(...).plan.length > 0`). The old gate was
  «no committed game turn», so a campaign whose opening turn ran before the screen was opened never got its batch.
- **The button** `StartingSetButton` on Character and Inventory: «Draw the starting set · N pictures · $x», with the model and
  today's count beside it. It shows while the set is undrawn and no batch is running, the autopilot off included. It asks
  the server door with `force` (`openingBatchWith(…, { force })` → `startingSetPlan`, the same set, the daily cap, fal only),
  then shows the batch's progress in its place.
- **A campaign made outside the wizard** (the API's `campaign.create`, any copy): `startNewCampaignPictures` saves the
  wizard's defaults at birth, frames on request and **the autopilot on**. A copy that names its source takes the source's
  picture settings (the argument is there; the app has no copy door yet). A campaign whose settings were saved keeps them.
- **Checked on the sandbox** (`scripts/fix-from-flags-1/pictures-check.mjs`, `pictures-check.json`):
  (1) an empty campaign made through `/api/mutations` `campaign.create` reads `autopilot.enabled: true`;
  (2) the synthetic campaign, with 6 committed turns and its autopilot switched on: the first open of the game screen sent
  one `pictures.opening` ask and the server queued 4 anchors (the hero's portrait and figure, Saltwick, the brass token).
  Each failed at «not configured» (no picture key here), $0;
  (3) with the autopilot off, on the untried first campaign: Inventory and Character both show «Draw the starting set · 3
  pictures · $0.13» (`f4-inventory-button-after.jpg`, `f4-character-button-after.jpg`).
  **Not run:** the paid draw itself (no fal key in this environment). Note: a starting-set anchor that was tried and
  failed (with this style) counts as tried. That is the existing one-try rule, so no button is shown for it.
- **Tests:** `fix-from-flags-1-pictures` (3). Older pins updated: `merge-round-1` item 4 (the birth save now also turns
  the autopilot on), `views-1` Part 4 and `maps-2-tokens` (the door's `force`). Also fixed: the cut-out plate's 12 px
  font, caught by `fix-s2-f2`'s 13 px floor.

## Part 5 — the DM's bracket (flag 3) — the line is in; the eval turn not run (no key)
- **L0** (the default layer, `lean-layer.ts`): `GO_LINE_EN` / `GO_LINE_RU` replaces PLAY_4_FIXES_2 item 9's «Before a move
  that takes more than a scene's time or breaks what the hero said or promised, ask in one line». It reads: «Take the hero
  where the player says, and no further; tell the cost in the story — what is left behind, who notices — never as an
  out-of-game question or bracket; out of game, say only the rules: «that needs a check».» «And no further» keeps item 9's
  own concern: the DM sent the hero up the valley on its own.
- **L1** (selectable): «Go where the player says; cost goes in the story, never brackets.» (12 words; RU «Куда игрок сказал —
  туда; цена — в истории, без скобок.») replaces «Ask first before a long move or one against the hero's word.»
  L2/L3 (measurement layers) are unchanged, as the stage names L0 and L1 only.
- **The eval**: `scripts/diet/score.mjs` counts each turn's out-of-game brackets with no model
  (`src/lib/gameplay/dm-loop/out-of-game-brackets.ts`): «(Out of game…)», «(OOC…)», «(Вне игры…)», or a bracketed question
  put to the player. The rules' own bracket is not counted. `pnpm eval:dm`'s table gains «out-of-game bracket (target 0)»,
  and its turn table a column. On the owner's own flag-3 turn it counts 1.
- **Not run:** `pnpm eval:dm --cap 1.6` (≈ $1.1): this environment has no OpenRouter key and no route to openrouter.ai.
  The plateau's first turn is not compared. For a session in «rpg-console»:
  `NODE_USE_ENV_PROXY=1 pnpm eval:dm --cap 1.6`.
- **Tests:** `fix-from-flags-1-dm-line` (3). `play-4-fixes-2-layer` was updated: item 9's first line is now the go line; its
  word ceiling went from 45/40 to 66/56 (measured 65/53); L1's line list in the split test. The diet's mass pin
  (`dm-prompt-diet-1-diet`, ± 500 tokens) still passes.

## Part 6 — the World on the Map page — done; the paid sheet build not made ($0)
- **Why the owner did not see it:** WORLD_1's world level was on the Map page only at the «world» crumb, and only for a
  campaign with a world sheet. The page opens at the party's town, and the only «Build the world» button was deep in
  Settings.
- **Now** (`live2d-screen.tsx`, `world/world-level.tsx`): with a sheet, the page's top tiers on the party's chain (the
  world › the known region › the town) are WORLD_1's one zoom, opened at the tier the page is on: the same control goes
  world ↔ region ↔ town. The place tier below is Part 2's. Under the crumbs, the world line: «World: <name> · sheet built
  <date> · World Lab» (the Lab stays in the secondary nav as the sheet's workshop). With no sheet: «This campaign has no world
  sheet yet…» and «Build the world sheet · ≈ $0.34» (WORLD_1's build, on the owner's press). With nothing to build from (no
  canon text): no line, and the region alone as before.
- **Checked on the sandbox** (`scripts/fix-from-flags-1/world-check.mjs`, `world-check.json`): the synthetic campaign's
  sheet is the stand-in's (built at «Play», $0, «Fenuwen», 5 realms). The Map page opened at Saltwick inside the zoom
  (z = 2). The zoom's own buttons went to the region in 2,564 ms, to the world in 2,466 ms, and back to the town in
  2,739 ms, each from the click to «settled», on the software renderer (SwiftShader). Shots: `world-map-world-after.jpg`,
  `world-map-region-after.jpg`, `world-map-town-after.jpg`; the before is `f7-map-*-before.jpg` (the town tier, one pin).
- **Not run:** the real sheet build (≈ $0.34): no key here. The ledger has no row for it.
- **Tests:** `fix-from-flags-1-world` (2). The older World/Map tests (11 files, 61 tests) pass unchanged.

## Part 7 — the gates and the report
- Typecheck 0, lint 0, build 0 on the final code.
- **The full suite's catches** (first run, 08:2x–09:0x, stopped once the causes were known):
  - The go line said «an out-of-game question». The table harnesses' scripted DMs (`scripts/game-player-1/scripted.mjs`)
    route any page carrying those words as an out-of-game turn, so the prep got the wrong answer. Four tests in
    `game-party-1`, `game-player-1`, `game-player-2` and `game-player-same-world-1` failed. The line now says «never as a
    question out of game or a bracket», and a test makes sure the layer never carries the phrase.
  - `fix-s4-run-1-pending`: «Void this roll» shows in owner mode only. The test stubs the device switch and checks both ways.
  The fixes are in 11feae2d.
- **The final run** on 11feae2d: 3,840 tests — 3,811 pass, 1 fail, 28 skipped (39 min). The one failure:
  `playtest-game-character-ui` pinned the settled die's old label «Roll the die». It is now the replay button. The assert
  was updated in the final commit; that file passes 31 of 31.
- Report `docs/runs/fix-from-flags-1-report.md`, ledger `docs/runs/fix-from-flags-1-ledger.json` ($0), `DEV_STATUS.md` updated.
