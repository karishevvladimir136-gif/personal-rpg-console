# DUNGEON_1 — report

Branch `claude/dungeon-1` from `origin/claude/play-3` (aa8ad1aa). Spec: `docs/stages/DUNGEON_1.md` on `claude/handoff`.
Progress log: `docs/runs/dungeon-1-progress.md`.

1. A mine, cave or crypt is now a **level on a 5-ft grid** that the party explores cell by cell. The player sees only what the torch has lit. The level is kept in the records and survives going down and back up.
2. The DM builds the level through **one new tool, `dungeon`**. It lays out the whole map of rooms and ways at the first step, and fills in each room on the turn the party reaches it. The server only checks that the level is consistent (for example, that what was seen never changes); the design is the DM's.
3. **Entering a room with foes starts the fight on the same grid**, with the party and the foes on their cells. After the fight the walk goes on from where everyone ended up.
4. A level can be **painted from our own sketch**. The server cuts the painting down to the cells the party knows before anything leaves it. Light is drawn as light on top. In play the painting is off until the owner switches it on; without it, the map is drawn on the canvas.
5. Cost **$4.32 of the $6 ceiling**. Final checks on the final code (keys removed from every process):
   - typecheck: pass;
   - lint: pass;
   - tests: **3,415 passed, 0 failed, 28 skipped** (3,443 in all; the skipped ones need an isolated `PREVIEW_URL` or similar, as before this stage);
   - build: pass.

   The first full run found 3 failures in two existing tests that did not know the new hooks. They were fixed, and the full suite was run again, green.

## What was built (new files) and what was found (reused)

**Built:**

- **The level record and the walk** (`src/lib/live2d/dungeon/`):
  - `level.ts`: the record;
  - `sight.ts`: light, sight and cells;
  - `explore.ts`: seen → remembered, the walk, doors, marching order;
  - `plan.ts`: the graph, rooms, and the consistency check;
  - `view.ts`: the player's payload — no unseen cell, no foe out of the light;
  - `words.ts`: the DM's lean block.
- **The tool:**
  - `tool.ts` / `tool-schema.ts`: the `dungeon` tool, actions plan, room, enter, walk, door, light, promise and place;
  - `fight.ts`: the fight on the level's grid;
  - `context-part.ts`: the block in the DM's context.
- **Storage:**
  - `records.ts` and `server/store.ts`;
  - the migration `202612090231_dungeon_1_levels.sql` (additive): levels, append-only level versions, explorations, and per-operation saves through `public.rpg_dungeon`.
- **Painting:**
  - `sketch.ts`: our own sketch, the painter's prompt, and the fog-cut;
  - `server/png.ts`: PNG read/write;
  - `server/paint.ts` and `server/painting.ts`, plus the routes `/api/campaigns/{id}/dungeon` (the view) and `/api/campaigns/{id}/dungeon/painting`.
- **The map on the Map tab** (`src/components/live2d/dungeon/`):
  - `dungeon-map.tsx` and `draw.ts`: a canvas, not GL, so it doesn't collide with MAPS_2 or SHADER_DIET_2;
  - `use-dungeon-view.ts`.
  - A click, or dragging the leader, writes the walk into the action box. A door, a stair or a thing writes its own words.
- **The synthetic mine:**
  - `mine-fixture.ts`: three levels on Greywater's seed;
  - `mine-walk.ts`: the 20-turn scripted walk;
  - the preview `/preview/live2d/dungeon` (`src/app/preview/live2d/dungeon/`, `dungeon-preview.tsx`).
- **Scripts** (`scripts/dungeon/`):
  - `dungeon-1-live.mjs`: the paid DM turns;
  - `dungeon-1-paint.mjs`: the paid paintings;
  - `dungeon-1-shots.mjs`: the screenshots, run only against an isolated `PREVIEW_URL`;
  - `dungeon-1-walk.mjs`: the counts.
- **Tests:**
  - `dungeon-1.test.mjs`: 12;
  - `dungeon-1-sql.test.mjs`: 1;
  - `dungeon-1-loop.test.mjs`: 1 — scripted DM turns on PGlite, end to end;
  - `dungeon-1-walk.test.mjs`: 7;
  - `dungeon-1-paint.test.mjs`: 2.

**Found and reused, not rebuilt:**

- the battle contracts and the combat start on a field (`src/lib/live2d/battle/`, `execute.ts`);
- `gridPath` (`engine/walk.ts`);
- the DM loop's one-call rejection (`ToolReject`);
- the loop fixture on PGlite;
- the fal adapter (`generateFalImage`, Nano Banana Pro at $0.15);
- the pictures storage and daily cap (`picturesContext`, `capRemaining`, `styleTextFor`);
- the Anthropic door for scripts (`scripts/eval/lib`);
- the DM model prices;
- Greywater's seed ids;
- the preview gate (`LIVE2D_ENGINE_PREVIEW=1`);
- the `PREVIEW_URL` guard.

**Not found:**

- The PLAYTEST_MODEL_1 harness, so Part 4's 20-turn walk is scripted, as the spec allows.
- Fable 5.2 was not offered on the door, so the DM turns ran on Opus 5.5.

**Hooks into existing files** (+56 −14 lines across 12 files):

| File | Lines | What |
|---|---|---|
| `src/lib/gameplay/dm-loop/tools.ts` | +3 | the `dungeon` tool in the toolset, before `finish_turn` |
| `src/lib/gameplay/dm-loop/execute.ts` | +10 −1 | `ToolContext.dungeon`; at combat start, the level's grid, known walls and lamps; placing on the level's cells; `case "dungeon"` |
| `src/lib/gameplay/dm-loop/loop.ts` | +9 −2 | load the records after the claim (not in companion mode); `afterCommit` carries the save |
| `src/lib/gameplay/dm-loop/two-pass/runtime.ts` | +7 −3 | the same for the writer + bookkeeper split; the writer may call `dungeon` |
| `src/lib/gameplay/dm-loop/context.ts` | +2 −1 | the dungeon block appended to the tail |
| `src/lib/gameplay/server-contracts.ts` | +2 | `RuntimeSource.dungeon?` |
| `src/lib/server/gameplay-service.ts` | +6 −1 | read the records; save after the commit (a failure is logged as `dungeon_save_failed`) |
| `src/components/play-surface/play-surface.tsx` | +7 −1 | the dungeon map on the Map tab when the party stands on a level; its painting URL |
| `tests/stage4-dossier.test.mjs` | +6 −4 | 18 tools; size ceilings 17,000 / 15,650 |
| `tests/integration-saves.test.mjs` | +1 | the new migration's name |
| `tests/astra-first-startup-gate.test.mjs` | +1 | the dungeon store among the stubbed modules |
| `tests/dm-arch-two-pass.test.mjs` | +2 −1 | the writer's tools are roll, recall and dungeon |

## Part 2 — the DM laying the level (5 live runs, 18 DM turns, Opus 5.5)

| Run | What happened | What changed after it |
|---|---|---|
| 1 ($1.18) | Turn 2: the graph whole at the first step (6 nodes, 6 ways), two rooms laid, the party entered and walked. But the DM entered the level **without moving the party there**. On turn 3 the block was gone, and the DM went back to plain places. | `enter`, `walk`, `door` and `light` are refused until `move_party` puts the party at the level's place. Only the place a level's way down leads to is treated as the next level. |
| 2 ($0.89) | The DM moved there correctly, but its graph was refused: a stair's cell was named **before its room was laid**. That is the natural order, and the rule was wrong. | A way's cell may come with the graph; it must stand on floor once its room is laid. |
| 3 ($0.31) | The DM kept the player in the starting square (story variance; no dungeon call). | The first player line now clearly takes the job. |
| 4 ($0.67) | The party reached "first level", but the DM narrated four turns **without the map**: the tool never said *when* to use it. | One line in the tool's description: use it for every place explored room by room; each level is a place of its own. |
| 5 ($0.82) | On arrival: the graph whole (7 nodes, 7 ways, dial «whole»), two rooms laid, `move_party`, `enter`, a walk refused (an unseen cell), a walk of 40 ft, and a promise recorded. The block on the next turn was 466 tokens. | The level's «reason» is now cut at a word. |

Summary:

- The graph is laid whole at the first step, and a room on arrival. Seen in runs 1 and 5.
- The validator refused only consistency. Every refusal said what to fix.
- No content came from a generator: every node's contents were the DM's.
- A refused call never failed a turn: all 18 turns committed.

**Measured words:**

- The tool schema is 1,698 tokens (Anthropic) / 1,978 (OpenAI), cached with the toolset. The whole toolset is 15,175 / 16,546 for 18 tools.
- The field sheet's line is 115 tokens.
- The block on a level was 466 tokens (run 5).
- The empty-level notes appear only at a level's way down.

## Part 3 — the painting

- **The sketch is our own.** It draws flat tones for rock, floor, passage, water and rubble; wooden door bars; striped stairs; a black shaft; boulders; brown blocks for furniture; iron rings for fixtures; and green specks for fungus.
  - It never draws a foe, a person, a hazard, a secret door (drawn as rock), or any glow.
  - The painter (Nano Banana Pro edit) gets only that sketch and a prompt: flat even light, no people or creatures, no grid, no text.
  - No published battle map was downloaded, sent or used as a reference. The style words follow the usual conventions of top-down battle maps (crisp dark wall edges, painted stone and timber texture, even light).
- **Three paintings, one call each, no retry: $0.45.**
  - Each is fitted back onto the grid at 24 px per cell.
  - **The fog-cut runs on the server:** every cell the party has never seen loses its colour and alpha. A test checks that no pixel of an unseen cell leaves.
  - The painter kept the walls, doors, stairs, pool and props within about a cell. It also added dressing of its own (extra crates, barrels, moss) — decoration only, with no occupants.
  - Files: `docs/runs/dungeon-1/paint/` (the sketch, the painting and the cut of each level).
- **On the canvas:**
  - Light is drawn as light: dim cells darker, warm (or fungus-green) pools around the flames, clipped to the cells seen now.
  - A foe appears only in a cell seen now.
  - A remembered room shows its furniture under a cold wash, with no occupants and no light.
  - Without a painting (or if the painter fails), the same map is drawn in ink on the canvas. The same six shots were checked in ink before the paintings (not committed).

## Part 4 — the synthetic three-level mine (20 turns, scripted, $0)

Screenshots (`docs/runs/dungeon-1/shots/`, painted and fog-cut on the server):

- `1-adit-torchlight.png`: turn 1, the adit in the torch's light; the rest of level 1 is not in the payload.
- `2-locked-store.png`: turn 3, the store door is locked and the room behind it is not in the payload.
- `3-foes-in-brazier-light.png`: turn 7, a scavenger in the brazier's light. The walk stopped, and the fight is on the level's 40 × 30 grid.
- `4-level-1-remembered.png`: turn 12, on level 2 with level 1's tab open, remembered: furniture, no occupants, no light.
- `5-level-3-fungus.png`: turn 16, the old gallery in fungus glow.
- `6-back-on-level-1.png`: turn 20, back on level 1; the hatch by the spoil heap is found.

Checks (`tests/dungeon-1-walk.test.mjs`, all pass):

- Fog lifts only in light. Every seen cell is lit, and a dark room is not known before the light reaches it.
- A closed door hides its room.
- A foe out of the light is not in the payload.
- The encounter starts on the same grid (turns 7 and 13: the fight grid is the level grid).
- The stairs lead to the next level.
- Level 1's remembered map survives going down and back: 370 known cells before and after.

Counts per turn (`docs/runs/dungeon-1/walk.json`):

| Turn | Level | Seen | Remembered | Foes in payload | Doors | Fight | Known L1/L2/L3 |
|---|---|---|---|---|---|---|---|
| 1 | 1 | 80 | 0 | 0 | 0 |  | 80/0/0 |
| 3 | 1 | 63 | 59 | 0 | 2 |  | 122/0/0 |
| 7 | 1 | 97 | 162 | 1 | 3 | 40×30 = level | 259/0/0 |
| 10 | 1 | 89 | 281 | 0 | 3 |  | 370/0/0 |
| 11 | 2 | 70 | 0 | 0 | 0 |  | 370/70/0 |
| 13 | 2 | 137 | 60 | 1 | 0 | 30×24 = level | 370/197/0 |
| 15 | 3 | 128 | 0 | 0 | 0 |  | 370/201/128 |
| 16 | 3 | 138 | 2 | 0 | 0 |  | 370/201/140 |
| 19 | 1 | 142 | 228 | 0 | 3 |  | 370/201/140 |
| 20 | 1 | 74 | 296 | 0 | 4 |  | 370/201/140 |

All 20 turns, 39 dungeon calls, 0 refused (the full table is in `walk.json`).

## Cost

| Part | What | Cost |
|---|---|---|
| 2 | 5 live runs, 18 DM turns (Opus 5.5 through the OpenRouter door) | $3.869 |
| 3 | 3 paintings (Nano Banana Pro edit, fal) | $0.450 |
| 1, 4, 5 | — | $0 |
| **Total** | 21 ledger lines in `docs/runs/dungeon-1/ledger.jsonl` | **$4.32 of $6** |

- Part 2 ran more turns than "a few": each run found a real fault, which I fixed and tested at $0 before the next run.
- Keys were read by name only, in the one process that made the call. Every other process (tests, typecheck, build, the preview server, screenshots) ran with every `APP_*`, `*_KEY`, secret and token variable removed.
- `.env.local` was never written. The owner's database and port 3000 were never touched. Fixtures are synthetic only.

## Which model ran

- The DM turns: **Opus 5.5** (`anthropic/claude-opus-5-5` through the OpenRouter door). Fable 5.2 was not offered.
- The painter: **Nano Banana Pro** (`fal-ai/nano-banana-pro`, edit).
- This session's own model (from `get_session`): configured `claude-opus-5-5`, last served `claude-opus-5-5`.

## Known limits

- **Saves and timelines don't include dungeon state yet.** Loading an older save keeps the levels and fog as they are now.
- **The dungeon save runs after the turn's commit, not inside it.** A failed save is logged (`dungeon_save_failed`) and that turn's map change is lost. A replayed turn does not save twice.
- **The torch is a circle; battle distance counts diagonals as 5 ft.** At the edge of the light the two can differ by a cell.
- **The DM lays a passage's visible part together with a room.** A passage it forgets stays rock.
- **The Map tab shows the dungeon only while the party stands on a level.** Earlier levels are tabs on it, read only.
- **Painting in play is off by default.**
  - When on, each change to a level's sketch (a new room) is one painting, about $0.15.
  - The daily pictures cap is checked before painting, but the painting's cost is only logged; it is not added to the cap's count.
  - The painter adds dressing beyond the sketch.
- The DM's use of the tool depends on its description. In 2 of 5 runs it went without the map, before the description said when to use it.

## Needs the owner

1. **Accept or reject the stage.** Try it:
   - Open `/preview/live2d/dungeon?turn=1` … `?turn=20` (`&paint=1` for the paintings) on a server started with `LIVE2D_ENGINE_PREVIEW=1`.
   - Or, in a campaign, go down into a mine. The Map tab shows the level as soon as the DM lays it.
2. **Painting in play: yes or no.** Set `RPG_DUNGEON_PAINT=1` on the server to have the levels painted (about $0.15 per new room laid; the daily pictures cap is checked but does not count it). Leave it unset to keep the canvas map at $0.
3. **Saves/timelines for dungeon state.** Needed before a save is loaded in a dungeon: should a later stage add it?
4. **MERGE_ROUND_2.**
   - The hooks are the 12 files above (8 source files, 4 tests).
   - Everything else is new files.
   - Only one migration, `202612090231_dungeon_1_levels.sql`, is added.
   - The map is canvas 2D, so it doesn't touch the engine's tokens or the room view that MAPS_2 and SHADER_DIET_2 are editing.
