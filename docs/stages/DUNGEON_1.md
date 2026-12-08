# DUNGEON_1 — the party goes down: a dungeon seen only as far as the torch reaches

The owner (12-08 12:41): the dungeon is the classic of the table — the party goes down, moves cell by cell, meets
dangers, forks, puzzles, a boss; and the whole point is that **you see what the heroes see**: the first two cells of
their light, the rest under fog that lifts as they walk. Seeing the whole level at once «убивает всю интригу» (and
Friends & Fables shows the whole cave at once — «уёбищно»). The DM may lay the whole level at the first step or build it
as they go — both are fine; what is not fine is the map known before the walk. Light sources are the play: a torch
reaches so far, a dark room is dark, a foe out of the light is not on the map. The next game puts the two heroes into
the mines, so this stage is what that game runs on: dungeon, heroes, battle, all at once.

**What the app has (read on `origin/claude/play-3`, 12-08 12:4x):** the battle map on a 5-ft grid with features
(`wall`, `light`, `cover`, `difficult`, `burning`, `elevation`), **line of sight and light from the hero already
measured** (`src/lib/live2d/battle/geometry.ts`: `sight`, `lightAt`, `moveCost`), tokens, the hero's drag that
writes a move intent, the DM told what the picture shows and not ruled by it (`battlefield.ts`); the scene state with
exits to child / parent / neighbour locations (`scene-state.ts`); region-scale fog over what nobody has seen
(`region-shader.ts`); a `dungeon` scene kind with its palette (`scene-kinds.ts`); the room view (SHADER_DIET_1/2).
**What it lacks:** a *level* — several rooms and passages as one grid with doors and forks; **exploration fog** —
revealed / remembered / unseen cells kept in the records and drawn (the fog of what nobody has seen exists only at
region scale); cell-by-cell movement *outside* combat; a dungeon plan from the DM (whole or growing) with its rooms'
contents placed; the painter's battle-map style for a level; foes drawn only when in light and sight.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, Fable 5.2 if offered — else Opus 5.5, and the report says
which; ultracode off; autocompact threshold to the maximum before the first message), branch **`claude/dungeon-1` from
`origin/claude/play-3`** (launched 12-08 while round 2 runs, at the owner's word; MERGE_ROUND_2 takes it as its
sixth branch — so **new code lives in new files** under `src/lib/live2d/dungeon/` and `src/components/live2d/dungeon/`,
and a hook into an existing file is a few lines, named in the report, so that the merge stays light; MAPS_2 and
SHADER_DIET_2 are editing the engine's tokens and the room view at the same time). Report `docs/runs/dungeon-1-report.md`; progress
`-progress.md`. English, briefly. Nothing to `main`; no force-push. **Ceiling $6** (Part 3's paintings and Part 4's
model turns). Keys by name, never printed; every process with `APP_*` and `*_KEY` removed except the one that calls;
synthetic fixtures only; `.env.local` never written. Migrations only as the repository's convention; the owner's real
database never.

## Part 1 — the level ($0)
1. **A level record.** One grid (up to the battle map's 60 × 60, 5-ft cells) holding rooms, passages, doors (open /
   closed / locked / secret), stairs, the features the battle map already knows, light sources with their radius and
   a kind (torch, brazier, fungus glow, daylight from a shaft), and each room's *contents* as the DM lays them (foes
   with a `placed` flag, things, a hazard, the puzzle's parts) — none of it shown until seen. The level belongs to a
   location record (the mine's entrance leads to level 1; level 1's stairs lead to level 2 as a child location), so
   the scene / region / town views keep working around it.
2. **Exploration state in the records**: per cell `unseen` → `seen` (in light and sight now) → `remembered` (seen
   once, drawn dim, without what moves). The party's light (each hero's carried source, the room's fixed ones) and
   `sight` through walls and closed doors decide `seen` on every move; nothing a hero cannot see is sent to the client
   at all (the fog is not a client overlay over a known map — the unseen part is not in the payload).
3. **Moving cell by cell outside combat**: the hero's drag on the level map writes the walk intent as the battle map
   does; the DM narrates the walk; the records move the party; the fog lifts. The companions follow in marching order
   (the owner's two heroes). A door is opened by intent (and a locked one is a check — ROLL_CHECK's path); a secret
   one is found by a check or a hotspot. Entering a room with placed foes starts the encounter on the same grid —
   **no map switch**: the battle map *is* the level's grid around the party.

## Part 2 — the DM lays the dungeon ($0 + a few model turns)
4. **The graph whole, the rooms as reached — one mechanism, a dial.** Settled with the owner 12:54–12:56. At the first
   step down the DM emits the level's **graph**: the rooms as nodes (a name, a role, a rough size and bearing from
   the entrance), the passages between them with their loops and short cuts, doors with their state, the stairs and
   the way out, and where the story's beats sit (the guardian, the setback, the boss, the reward) — *what the story
   already knows and has promised*, which for the mines is already in the DM-only notes; the DM lays it out, it does
   not invent it. **What a room holds, who is in it now and its exact geometry are emitted when the party reaches it**,
   in the same DM turn that narrates the arrival — no extra call, no wait — so the level answers what the party does
   (they took the left drift, the encounter is there; they asked about the water, the flooded working is round the
   bend). Why not whole: one structured output of a whole level is tens of seconds at the first step and fixes rooms
   nobody will see. Why not growing alone: loops and short cuts cannot be planned locally (a passage can only return
   to a hall the graph already has), and a level improvised room by room forgets its own premise — a second boss, the
   thing they came for lost. **The dial is how much the story already knows**: a crypt under the churchyard (four
   chambers, a coffin, two skeletons) is a graph that *is* the whole dungeon and growing adds only the detail on
   entry; a goblin warren is a graph of six nodes (the gate and its guard, the fork, the chief's hall, the flooded way
   out, two loops) and twenty rooms that grow. The DM is free to say either — «this crypt is all of it» or «I know
   the gate and the chief; the rest as they go». Two promises the engine keeps for the DM: **what the DM has told the
   player becomes part of the graph** (a draught, a sound from the dark, light under a door — the consistency check
   sees that a room was promised there), and **what has been seen never changes**. The validator checks consistency
   only: every passage leads to a node, every door sits between two cells, stairs land on the next level, the party's
   room exists; a node reached without contents gets them from the DM, never from a generator.
4a. **The map follows the DM's design, never the other way round.** The owner (12:50): «карта данжена следует из
   замысла DM, а не наоборот… чтобы мы не упёрлись в deterministic engine» — a model in a bare chat harness ran him a
   good dungeon with no engine at all; the engine's job is to carry that onto the grid, not to fence it. So: the
   room-and-passage grammar is a *vocabulary* the DM writes in, as free as its narration; the **validator checks only
   that the level is consistent** (a passage leads to a room, a door sits between two cells, stairs land on the next
   level, the party's room exists) and **never rejects a design** for its shape; the craft below goes into the DM's
   dungeon layer as a few lean lines of *how a good DM thinks about a place* — never as rules that score or refuse
   the plan. Mercer's stance, read 12-08: prepare from where the last session left off and where the players' choices
   could lead, and be reluctant to take control from the table — the level has to stay open to what the party does.
   **The craft, as notes for the DM's layer and the report's eye, not as checks.** The planner read the design
   literature on 12-08 (the Alexandrian's «Jaquaying the dungeon», Sly Flourish's short checklist, the five-room
   formula) and these are what the layer's lines point the DM at: (i) *non-linear* — loops, more than one
   path from entrance to climax, at least one short cut or secret way that skips or loops back, a second entrance
   where the story allows (a flooded shaft, a collapsed gallery that can be dug); (ii) *five beats, not five rooms* —
   entrance and guardian (why the place is still dangerous), a puzzle or talk (another pace), a setback (a choice, a
   clock), the climax (the boss, with more than one way to win), the reward or the turn (what this changes upstairs);
   the beats are placed on the graph, the DM improvises the rest; (iii) *a reason for the shape* — a mine is galleries
   off a main drift with the works where the ore was, a crypt is a plan, a cave is water's work; the DM names the
   reason and the layout follows it; (iv) *landmarks* — a room the party will recognise coming back (the remembered
   map needs it); (v) *level connections* — stairs, a shaft, a chimney, not always where the party arrived; the next
   level is a child location. The map's own conventions at 5 ft: doors drawn with their state, stairs with up/down,
   what is not needed left out (the one thing every map-maker in the threads agrees on).
5. The DM's prompt layer for dungeons stays lean (the terse rule): what the party sees in the light, the sounds from
   the dark, the fork; the map's words come from `battlefield.ts`-style measurement («the passage runs 30 ft north
   then turns; a door on the east wall; light under it»), not from the model's imagination of the grid.

## Part 3 — the picture (≤ $3)
6. **The painter's level style**: the same path as the town — a sketch of the level (walls, floor, doors, water,
   rubble, light) rendered by us, painted by the current painter as a top-down battle map; **published battle maps
   (there are thousands) are looked at for the style — stone, torchlight, the way doors and rubble read at 5 ft — and
   none is copied, traced or kept**; the painting is cut by the fog exactly as the sketch is (the unseen part never
   leaves the server). The owner offered to buy battle-map packs: not needed for this — a bought pack licenses *use*
   at his table, not a copy in the repository, and the painter paints from our plan. If the painter cannot hold a
   level sketch, the level is drawn by the engine's shader (the dungeon palette exists) and the report says so.
7. Light drawn as light: the torch's circle bright, the dim ring, the dark; a brazier's glow in a far room seen
   through an open door before the room is. Foes' tokens appear only in `seen` cells; a remembered room shows its
   furniture, not who is in it now.

## Part 4 — the proof (≤ $3)
8. A synthetic mine of three levels in the fixtures (Greywater's seed, not the owner's campaign): walk it headless
   with a model as the player for twenty turns (the PLAYTEST_MODEL_1 harness if it is on the branch; else a short
   scripted walk): fog lifts only where the light reaches; a closed door hides the room behind it; a foe out of the
   light is not in the payload; an encounter starts on the same grid; stairs lead to the next level; the remembered
   map of level 1 survives going down and coming back. Screenshots of six moments; the counts.

## Part 5 — the report
9. The five lines; what was built and what was found already there; Part 4's counts and screenshots; the cost; the
   decisions left to the owner («Needs the owner») — then stop.

## Launch prompt
Read `docs/stages/DUNGEON_1.md` and `docs/CLOUD.md` on `origin/claude/handoff`; `src/lib/live2d/battle/` and
`src/lib/live2d/engine/scene-state.ts` on `origin/claude/play-3` for what exists. Branch `claude/dungeon-1` from
`origin/claude/play-3`; new code in new files under `src/lib/live2d/dungeon/` and `src/components/live2d/dungeon/`,
hooks into existing files a few lines each and named in the report. Parts 1–5 in order; ceiling $6; keys by name, never printed; every other process with
`APP_*` and `*_KEY` removed; synthetic fixtures only; published battle maps looked at, never copied. Write
`docs/runs/dungeon-1-report.md`; «Needs the owner» at the end — then stop.
