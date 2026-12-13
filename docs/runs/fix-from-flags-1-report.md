# FIX_FROM_FLAGS_1 — report

Branch `claude/fix-from-flags-1` from `origin/claude/play-6` (b7b5b24c). Seven Parts, a commit after each:
Part 1 f85ae5be · Part 2 7642b54d · Part 3 55236b95 · Part 4 9e0719d0 · Part 5 1700121d · Part 6 c8bd4072 · Part 7 (this
report). Progress: `docs/runs/fix-from-flags-1-progress.md`. Ledger: `docs/runs/fix-from-flags-1-ledger.json`.
Screenshots: `docs/runs/fix-from-flags-1/`, named by flag.

**Money: $0 of $6.** This session ran in the cloud environment «vessan», not «rpg-console». It had no `APP_*` keys, and
its network could not reach OpenRouter, OpenAI, Anthropic or fal's queue. A running session cannot move to an unrestricted
environment, so every paid step below was not run. Each one's code is done and checked at $0.

**Gates on the final code:** typecheck 0, lint 0, build 0 (on the final code). Full suite on 11feae2d (`node --test --test-concurrency=2`, keys removed, 39 min): 3,840 tests — 3,811 pass, 1 fail, 28 skipped. The one failure was an older test pinning the settled die's label «Roll the die» (it is now the replay button, «Replay the roll»: flag 9). It was updated in the final commit, and its file passes 31 of 31.

Every check ran on the sandbox (`scripts/sandbox-start.mjs --fake`: the app on :3100, Supabase
«personal-rpg-console-sandbox» on 4432x, the stand-in DM). It never touched :3000 or the owner's database. Keys were empty
in every process. The synthetic campaign was made by the wizard from TWO_HANDS_1's invented «The Ember Fens» words (hero
Ysolde Marr), then filled through the real turn loop. For that, the stand-in DM learned to play a written script and a
written town seed: dev server only, `src/lib/server/dm/model/fake.ts`.

## Per flag — before → after

| flag | what changed | before / after |
|---|---|---|
| 2 Story narrow | The column takes the window minus the rail. From 1800 px a turn is two columns: picture and roll card \| prose at its measure (540 px; 580 from 2200 px). Below 1800 px it is one column, picture above prose. The box is docked at the prose's width. The rail is 480 px from 1800 px (thumbnail 2× the area). Classic splits the same way from 2200 px. | `f2-story-*-before/after.jpg`: at 2560 the prose went from 466 px in a 504 px column to 580 px in a 1940 px column |
| 5 Journal half-empty | Three columns from 1800 px: quests and goal · heard of (a two-column grid of name + one line) · leads as cards in a row. Codex lists fill the width. One rule for every page: `--content-max` spans, `--measure` holds only prose. | `f5-journal-*`: the page ended at ≈ 1530 px, now 2532 px |
| 6 2D pane a tile board | The place's painting is under the grid, cell for cell (its floor band, the renderer's painting layer). Brick walls, crate glyphs and green-brown cells are gone; the grid is quiet lines; names are plates. | `f6-place-*`: the Greywater mine with ENGINE_2D_3C's painting made over its own sketch |
| 8 Level: sentences on cells | The «level» was a place (the `dungeon` tool is off by default). Every sentence is now a plate of two words at most, with the full line on hover and in a «Here · N» list beside the map. Plate overlaps: 0. | owner's lines → «Onsetter's lamp», «Handcart tracks», «Huw Bevan», «Bell wire», «Tarred rope» (tested) |
| 1a orange dots | The scene's pins at rest are the thumbnail's gold rings (10–16 px with the picture), hidden until hover on a painting with more than eight. | `tests/fix-from-flags-1-maps` |
| 1b discs with «C» | The film's `cutFigure` moved into the app (`src/lib/pictures/cut-figure.ts`), pocket step included. A person with a cut-out stands on the painting (a ninth of its height) and on the place map, with a shadow and a name plate. Without one: the ring with the face, then initials. | `f6-place-2d-after.jpg` (two of the film's figures as the heroes); the film's 17 figures re-cut to themselves (≥ 99.5 % of pixels) |
| 7 Town tier a picture with a pin | The town tier is the town's plan (the play screen's own renderer), and the illustration is a vista beside it, never pins on a picture. With no plan: the vista and «No plan of <town> yet». `within: town \| region` comes from the DM's words («near Marrowgate» hangs under the region); old places are read the same way, with no migration. | `f7-map-*`: an empty tier with one pin → Saltwick's plan with its 14 places |
| 9 Plain die | A lit die (shaded body, rim, highlight, the number large and centred). The 20 and the 1 glow in their colours while on screen. The tumble is 1.7 s and plays on the card's first view on this device, not only on arrival. The die itself replays it. | `f9-f10-card-before/after.jpg`, `f9-card-tumbling-after.jpg` |
| 10 Strange card | «Natural 1» as the word, «total 10 vs DC 10» once, the chips once. There is no «Die: 1» and no «1 + 9 = 10» (it appeared twice per card before). The ruling folds under «how it was ruled», closed, labelled to the player. The «Outcome:» line left the card (it stays in the prose and on the record). «Void this roll» is a small link in owner mode only (a new device switch on the owner page, off by default). | same shots |
| 4 No item pictures | The game screen asks for the opening batch whenever the starting set is undrawn (it was: before the first committed turn). Character and Inventory show «Draw the starting set · N pictures · $x» while it is undrawn, the autopilot off included. A campaign made outside the wizard starts with the autopilot on; a copy takes its source's settings. | sandbox: an API-made campaign reads `autopilot.enabled: true`; the campaign with 6 committed turns queued 4 anchors on first open; the button read «Draw the starting set · 3 pictures · $0.13» |
| 3 DM's bracket | L0 and L1: «Take the hero where the player says, and no further; tell the cost in the story — what is left behind, who notices — never as a question out of game or a bracket; out of game, say only the rules» (in place of «ask in one line» before a long move). The eval counts «out-of-game bracket» with no model; the owner's own flag-3 turn counts 1. | not measured live (below) |
| World module | With a world sheet, the Map page's world › region › town are WORLD_1's one zoom, opened at the page's tier. Under the crumbs: «World: <name> · sheet built <date> · World Lab», or «Build the world sheet · ≈ $0.34». | `world-map-world/region/town-after.jpg`; zoom moves settle in 2.5–2.7 s (software renderer) |

## Not done, with the reason
1. **The vision pass** (Part 2, paid): no fal key. The plates and pins sit on the sketch's cells, so some sit a cell or two
   off their object in the painting.
2. **A level's corridors past the grid's edge** (Part 2, flag 8c): not drawn. The place renderer still draws its openings
   as gaps in the wall. The other three parts of flag 8 are in.
3. **Cut-outs for the hero and companions** (Part 2, flag 1b): their figures are painted on a dark backdrop, which the cut
   cannot key. Cut-outs show today for anyone with a drawn token picture (a stranger gets their kind's token). Giving the
   party one needs the figure painted on a flat key ground (one prompt line and the cut on save), checked with a paid
   painting.
4. **The paid draws** (Part 4), **`pnpm eval:dm --cap 1.6`** (Part 5) and **a real world sheet** (Part 6): no keys. The
   eval's plateau turn is not compared.

## Needs the owner (defaults held)
1. Story two columns from 1800 px: kept. 2. The 2D grid's lines faint over the painting: kept. 3. «How it was ruled»
shown to the player, closed: kept.
4. New: the cut-outs for the party need their figures painted on a flat key ground. Yes or no, for the next round.
5. To run the paid checks of this stage, start one session in «rpg-console» on this branch:
   `NODE_USE_ENV_PROXY=1 pnpm eval:dm --cap 1.6`, plus a «Build the world sheet» and the opening batch on the sandbox (≈ $1.5
   in all).

## For the owner — what to try
- **Story:** open the game, pick «Story» on a wide screen. The prose sits at a reading width on the right; the picture
  and the roll cards are beside it.
- **Journal:** three columns. **Map:** the town's plan, and the world one zoom above it (if the campaign has a sheet;
  otherwise the «Build the world sheet» button).
- **A roll:** the card tumbles the first time you see it. Click the die to replay. A 1 or a 20 keeps glowing.
- **Character / Inventory:** «Draw the starting set · N · $x» if anything is undrawn.
- **Owner page:** «Owner mode» switches «Void this roll» on the cards.

Next stage: MERGE_ROUND_5 → `play-7` (not this one).
