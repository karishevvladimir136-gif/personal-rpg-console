# MAPS_2 — pins where the things are, portrait tokens everywhere, and the things in sight on the map

Round 2. The owner's principle (PLAY_2_FIX_LIST §0 and its addendum, 2026-12-07 23:48): *the engine plans, the painter
colours, and nothing on a map comes from anywhere but the plan*; a map is exact when everything visible on it came
from the plan; events live on the top-down, the painting is the state of the place. VIEWS_1 built the three views and
discs for everyone present. Three things are still missing, all seen in his game: the Map page's pins on the wrong
objects of the painting (the office pin in the canal, the stack pin on the viaduct — 22:53); the town-map walker and
the initial discs where faces should be; and the boat two hundred feet up the canal that was told in prose and
appeared nowhere (23:27).

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Fable 5.2 if the session offers it — else Opus 5.5, and the
report says which**; ultracode off; **set the autocompact threshold to the maximum before the first message**), branch
**`claude/maps-2` from `origin/claude/play-3`**. Report `docs/runs/maps-2-report.md`; progress `-progress.md`. English,
briefly. Nothing to `main`; no force-push; no rewriting pushed commits. **Ceiling $4** — Part 1 ≤ $1 (Haiku vision), Part 2
≤ $1.5 (token pictures at the cheap model; the fal licence line quoted before the first call, NOTICE.md beside the
files), Part 3 ≤ $1.5 (real-DM proofs); OpenRouter pinned, keys by name, never printed; every process with `APP_*` and
`*_KEY` removed; `.env.local` never written; synthetic fixtures only; nothing from any third-party engine. The «Needs
the owner» list is answered in the planner's room: write it and stop.

## Part 1 — PINS: the pins by the painting (≤ $1)
0. **First, the mapping, not the painter.** ENGINE_2D_3C measured GPT Image 2.5 Sunburst holding the sketch at a median
   displacement of 1.3 % (3 of 35 things lost) against Nano Banana Pro's 8.9 % (11 lost) — so a pin in the canal where the
   office is painted on the bank (the owner's game, 22:53) is more likely **our sketch-cell → painting-point mapping**
   (the grid's perspective, the painting's crop or aspect) than the painter. Before any vision pass: on 3C's twelve
   fixtures, whose measure gives each thing's found point, compare the pin the app would place with the measured point;
   if the error is systematic (a scale, an offset, a perspective term), fix the mapping and re-measure — the vision pass
   then corrects only the remainder. The report says which it was.
1. After a painting lands, **a vision pass** (Haiku with the image; one call per painting) locates each hotspot by its
   name and record line in the painting — «where is the tally office?» → a normalised point and a confidence — and
   moves the pin; a pin the pass cannot find stays on the sketch cell and is marked «approx.» in its card. The same
   pass moves the Scene tab's rings and the Story rail's thumbnail markers.
2. Proven on the twelve paintings of ENGINE_2D_3C / MERGE_PLAY_2 already in the repository's fixtures plus the
   synthetic Greywater set: for each, the pins before and after on one contact sheet, and the pass's own confidence;
   the report counts how many moved and how many stayed «approx.». ≈ $0.15 for 15 paintings.
3. The pass runs once per painting version and is stored with it; a repaint re-runs it.

## Part 2 — TOKENS: faces on the discs, everywhere (≤ $1.5)
4. **The hero's and the companions' discs carry their portraits** on every map (the place from above, the fight, the
   Town tab, the Story rail) — VIEWS_1 did this where a portrait existed; here the portrait is drawn on demand for a
   companion or NPC present who has none (the autopilot's anchor, the opening batch's order), so the initial disc is the
   state for a turn or two, not for the game.
5. **Foes by kind**: a token picture per foe kind (a kind = the stat block's name: constable, dock hand, cutthroat,
   wolf), drawn once per campaign at the cheap model from the kind's record line in the campaign's style, cached by
   kind; an individual foe named by the DM gets the kind's token until a portrait is drawn. ≈ $0.04 a kind.
6. **The town map's walker is gone**: the hero's and companions' discs stand on the current stop; the TOWN walker's
   pixel figure is not drawn when a disc is.
7. Size rules: 32 px discs on the Town tab, 40 px on the place from above, the fight's as it is; a disc's ring in the
   side's colour; the hero's ring gold.

## Part 3 — SCENE_THINGS: the things in sight, with a position (≤ $1.5)
8. The DM layer gains one output on the turn record: **things in sight** — `{ name, kind (boat | cart | animal |
   person | object | light), bearing (where in the place: a cell, or a direction and distance from the hero), moving? }`
   for each thing the narration puts in the hero's perception that is not already a record. The threshold rule's
   «what appears» is exactly this list.
9. The composition takes them: a thing in sight becomes a **transient prop or token on the place's top-down** (a boat
   on the water cells two hundred feet up the canal; a figure at its stern) for as long as the records keep it in
   sight; it leaves when the narration says it left or the beat ends without it. Effects on the top-down (EFFECTS_1)
   already cover a fireball; the boat was the missing half.
10. Proven on the real DM with the game's turn 7 as the fixture (≈ $0.3 a call, 3 calls): «i wait» → the boat appears
    in the list with a bearing, the top-down shows it on the water, the turn stops with the figure looking at the hero
    (FIX_PLAY_1's amendment 16 and MERGE_ROUND_1's item 12 in force). And one turn where a thing leaves.

## Part 4 — proof ($0)
11. Tests per part; the headless check of the game screen gains: pins moved by the pass (a fixture painting with a
    known answer), portrait discs on all four maps, a foe-kind token, the town walker absent, a thing in sight drawn
    on the top-down and gone after the beat; typecheck, zero-warning lint, the full suite, build; screenshots.

## Launch prompt
Read `docs/stages/MAPS_2.md`, `docs/stages/PLAY_2_FIX_LIST.md` (§0 with its addendum, C, E) and `docs/CLOUD.md` on
`origin/claude/handoff`; `docs/runs/views-1-report.md` and `docs/runs/merge-round-1-report.md` on their branches.
Branch `claude/maps-2` from `origin/claude/play-3`. Parts 1–4 in order; ceiling $4 through OpenRouter pinned and fal,
keys by name, never printed; every process with `APP_*` and `*_KEY` removed; synthetic fixtures only. Write
`docs/runs/maps-2-report.md` with the five lines at the top and the pins' contact sheet; the «Needs the owner» list at
the end — then stop.
