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
