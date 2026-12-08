# TOWN_SEED_1 — the town seed, the street plan, the painting over the plan — report

- **Branch** `claude/town-seed-1` from `origin/claude/play-3` at `26d79826`. MERGE_ROUND_1's later commits on play-3 are
  not merged, as asked; the planner merges after. **Code at `35d1b440`**; this report sits on top.
- **Parts:**
  - Part 1, the town seed: **pass**.
  - Part 2, the street plan: **pass**.
  - Part 3, the painting over the plan: **pass**.
  - Part 4, the proof: **partial**.
    - The real-DM opening wrote 8 «heard of» places. The plan, the painting, the hero's disc on the yard and the
      «heard of» hover all passed.
    - The turn about the lighthouse committed, but the lighthouse did **not** light as «named». The DM called it «the
      Rock», never «Gull Rock Lighthouse» (below).
- **Gates on the final code (`35d1b440`):**
  - typecheck: 0 errors;
  - lint: 0 warnings;
  - build: ok;
  - full suite (`--test-concurrency=2`): **3,403 passed, 0 failed, 28 skipped** of 3,431.
  - The suite found three lists that every stage extends: two module maps for Part 1's new imports, and the ordered
    migration list. Earlier stages extended them the same way; fixed in `62e416e8` and `35d1b440`.
  - Headless Town tab check: 37/37 on the four towns, with their paintings; 8/8 on the proof's opening; 6/7 on the
    proof's turn (the lighthouse line).
- **Cost: $0.546 of the $3 ceiling.** By part:
  - Part 1: $0.
  - Part 2: $0.
  - Part 3: $0.14, for 14 paintings at $0.01 (cap $2).
  - Part 4: $0.406 (cap $0.5): Opus opening $0.043, Haiku seed $0.0007, Opus turn $0.352, one painting $0.01.
  - The ledgers: [`town-seed-1-ledger.json`](town-seed-1-ledger.json) (fal, 15 calls) and
    [`town-seed-1/proof/dm-ledger.jsonl`](town-seed-1/proof/dm-ledger.jsonl) (3 OpenRouter calls).
  - Every process ran with `APP_*` and `*_KEY` removed. A paid process got exactly one key, mapped by name: `FAL_KEY`
    for the painter, `OPENROUTER_API_KEY` for the DM. The DM went through OpenRouter pinned to Anthropic, with no
    fallbacks. Fixtures are synthetic only.
- **Model:** Claude Opus 5.5 ran this session; Fable 5.2 was not offered. The proof's DM was Opus 5.5 at high effort;
  the seed was Haiku 5.5.

## The four towns

Four synthetic settlements, one per theme the stage asked to prove. Each is planned whole from its records: streets by
theme, districts where the seed put them, and one lot per place. Each was then painted over its plan at strength 0.5.
The pictures are 1440×900 at 2×. «Plan» is the Town tab with no painting; «painted» is the same tab with the
painting.

| town | theme · size | districts | places (stop cells) | painting check |
|---|---|---|---|---|
| **Hobb's Green** | village · small | The Green, Mill Lane, Church End | 7: The Plough (10,6, the party's), The Green, St Ebba's Chapel, Hobb's Mill, The Smithy, Brook Bridge, The Moor Track | 0 moved, water IoU 0.84 |
| **Kettleby** | market town · medium | Market Ward, Tanners' Row, Abbey Side, Bridge End | 8: The Wheatsheaf (9,6, the party's), Market Square, The Guildhall, Kettleby Abbey, The Tannery, Corn Exchange, Wool Bridge, The North Road | 0 moved, water IoU 0.74 |
| **Ironmouth Basin** | river port · medium | The Quays, Yard Row, Market Ward, Chapel Hill | 9: Number Four Yard (3,6, the party's), The Combine Office, The Canal Basin, Gull Rock Lighthouse, The Iron Bridge, The Lamp and Anchor, Coal Market, Bargemen's Guild Hall, The Mines Road | 0 moved, water IoU 0.81 |
| **Cindersby** | industrial town · large | Furnace Row, The Terraces, Station Quarter, Town Centre | 9: Pit Lane Lodgings (4,0, the party's), Cindersby Ironworks, Cindersby Station, The Company Office, Miners' Institute, The Red Lion, Bethel Chapel, The Coal Staithes, Pit Road | 0 moved (no water) |

In each town every place but the party's own shows «heard of» on hover, with its cell. The hero's disc stands on the
party's stop, about 41 px from its centre. Halfway to another stop, the walker stands on a street tile of the plan.

**Hobb's Green** (village): a ring of cottages round the green, the mill out on the west lane, the brook bridge south.

![Hobb's Green, plan](town-seed-1/town-village.jpg)
![Hobb's Green, painted](town-seed-1/town-village-painted.jpg)

**Kettleby** (market town): a street grid round the market square, the abbey north, tannery east, two river
crossings.

![Kettleby, plan](town-seed-1/town-market.jpg)
![Kettleby, painted](town-seed-1/town-market-painted.jpg)

**Ironmouth Basin** (river port): quays along the river, the walled canal basin, the rail line and viaduct, the
bridge, and the lighthouse on its rock. Second picture: hovering the lighthouse over the painting.

![Ironmouth Basin, plan](town-seed-1/town-port.jpg)
![Ironmouth Basin, painted, the lighthouse hovered](town-seed-1/town-port-painted-hover.jpg)

**Cindersby** (industrial town): a terrace grid, the station square, coal staithes and sheds along the railway.

![Cindersby, plan](town-seed-1/town-industrial.jpg)
![Cindersby, painted](town-seed-1/town-industrial-painted.jpg)

More pictures beside them in [`town-seed-1/`](town-seed-1/):
- `-hover` is a stop hovered;
- `-walk` is the walker halfway;
- [`paintings/`](town-seed-1/paintings/) has every painting, the plan renders, the contact sheets and the NOTICE.

## What changed, part by part

**Part 1 — the seed ($0).**
- **When the seed runs.** On the party's first entry into a settlement, the opening included, one Haiku call writes
  the settlement's theme, size and named districts. It also writes 6–10 places as «heard of», each with a district,
  a kind and one line.
  - The opening's seed is written in the opening's own transaction, through an additive SQL wrapper (migration
    `202612100301`); a replay writes nothing.
  - In a turn, both the single loop and the writer + bookkeeper split ask for the seed.
- **How a place lights up.** A visit lights a place. The DM naming it in narration lights it as «named»; this needs
  every distinctive word of the name.
- **What stays off the town map.** A place's own hotspots never rise to the town tier.
- **Where it shows.** The journal and the Codex show «heard of» and «named».
- **Code:** `src/lib/gameplay/dm-loop/town-seed.ts`, `town-detail.ts`, `town-seed-model.ts`.
- **Tests:** `tests/town-seed-1.test.mjs`, 8 pass.

**Part 2 — the plan ($0).**
- **The plan.** `town-plan.ts` plans a seeded settlement whole on 80 × 48 tiles under the 20 × 12 rulers. Five themes:
  - village: a green with a ring road;
  - market town: a square and streets;
  - river port: a basin, quays, rail, a viaduct, a bridge;
  - industrial town: a grid with sheds and rail;
  - walled city: a wall, gates, a castle hill.
  Districts sit where the seed put them, each place gets its own lot, and a place's «near» is honoured.
- **Not stored.** The plan is deterministic and built from the records (`town-plan-records.ts`): the same records
  always give the same plan. A place the DM adds later gets a lot after the seeded ones.
- **On the Town tab.** It draws a seeded settlement from its plan:
  - stops on their lots;
  - the hero's disc on the party's stop;
  - the walker on the plan's streets;
  - the VIEWS_1 rulers on the plan's grid;
  - the hover giving the square and «heard of» / «named».
  Towns without a seed keep the old layout.
- **Paid map prep.** «Heard of» places stay out of the paid region prep.
- **Tests:** `tests/town-seed-1-plan.test.mjs`, 7 pass.

**Part 3 — the painting ($0.14).**
- **What the painter gets.** The structure image is the plan's own render at 16 px a tile. The prompt names the theme
  and the places by kind and position, never by name and never with a place's own things. The painter is fal's
  Z-Image Turbo image-to-image.
- **Strength.**
  - At 0.55 two stops moved more than two squares: the village's mill was painted over as field, and the port's
    office drifted. So the strength «went up».
  - On this painter that means **down**: a lower strength keeps more of the plan. At 0.5 all four towns kept every
    stop and their water.
- **The check.** `scripts/town-seed-1/drift.mjs` looks for each lot in the painting by edge matching within ±10
  tiles; a stop moved more than 2 cells fails. It also scores the water's overlap. MAPS_2's vision pass is not on
  this branch, so the hover-and-look check over the paintings stands beside it.
- **Two prompt lessons.** Names in the prompt came back as painted letters and a doubled lighthouse. The prompt now
  uses kinds and positions only, and the plan render draws the lighthouse as a tower on its rock.
- **In the app.**
  - When `FAL_KEY` is set, a seeded town's map painting is one call over the plan. The server rebuilds the plan from
    the records, never taking it from the browser (`src/lib/server/media/plan-painter.ts`).
  - The result is stored as the map's base picture, with no 2K detail pass.
  - fal's queue code is now shared (`runFalQueue`).
  - Without the fal key, a town keeps the painters it had.
- **Tests:** `tests/town-seed-1-paint.test.mjs`, 5 pass.
- **Records:** 14 paintings in [`paintings/NOTICE.md`](town-seed-1/paintings/NOTICE.md), with the licence line
  quoted before the first call.

**Part 4 — the proof ($0.406).**
- **The setup.** One synthetic river-port campaign on throwaway PGlite (`scripts/town-seed-1/proof.mjs`): the hero
  is a barge-hand looking for crew work at Number Four Yard. The record is in
  [`proof/proof.json`](town-seed-1/proof/proof.json).
- **The opening.** Opus 5.5 wrote the opening through the app's own bootstrap provider. The location it chose was
  «Number Four Yard, Ironmouth Canal Basin», with the lamp on Gull Rock coming on at dusk.
- **The seed.** The app's seed hook asked Haiku once (1,910 tokens in, 944 out, $0.0007). The settlement «Ironmouth»
  became a river port with 5 districts and **8 «heard of» places**, all of the «landmark» kind:
  - Coal Exchange
  - Gull Rock Lighthouse
  - Ironmouth Lock
  - Ironmouth Market Square
  - Ironmouth Railway Viaduct
  - Ironmouth Road
  - St Cuthbert's Church
  - The Anchor Inn
- **Plan, painting, disc, hover.** The plan and painting were made from those records: 9 stops kept, water IoU 0.83.
  On the Town tab the hero's disc is on the yard, and the hover says «heard of» for all eight, over the painting too.

  ![The proof town after the opening, painted, the lighthouse hovered: «heard of»](town-seed-1/proof/town-proof-painted-hover.jpg)
- **The turn.** The player's line:
  > I look past the cranes toward Gull Rock Lighthouse and ask the foreman whether the lights there mean anything for
  > the crews tonight.

  The turn committed: 8 tool calls, all accepted. The DM answered through the tally clerk: «The Rock's lit, so the
  tide's coming in.» It never said the lighthouse's name, so the lighthouse stayed «heard of». See
  [`proof/town-proof-turn-hover.jpg`](town-seed-1/proof/town-proof-turn-hover.jpg).
- **Why no retry.** A second try needs a new opening and turn, about $0.17–0.40, and only about $0.09 of Part 4's cap
  was left. The naming path itself is shown by the $0 stand-in run of the same script
  ([`proof/dry/`](town-seed-1/proof/dry/)): the stand-in DM says the name, and the lighthouse shows «named» on hover.
  It is also covered by Part 1's tests.

## Known limits

- **The water score.** The check scores the plan against itself at 0.85–0.88, not 1.0: some dark roofs read as
  water. A pass needs 0.6, and the chosen paintings score 0.74–0.84.
- **Small painted marks.** The painter adds a few small marks that look like letters, mostly on the industrial town
  and the proof town. There are no legible words or labels.
- **The proof's viaduct.** The seed called «Ironmouth Railway Viaduct» a bridge. The plan put its lot at the north
  road's end, not on the drawn viaduct. Fix: a viaduct kind that takes the rail crossing's lot (small, not done here).
- **A long name.** The DM's opening named the place «Number Four Yard, Ironmouth Canal Basin». It shows whole on the
  map.
- **Not tested here.** Real-GPU timing and the owner's Windows machine were not touched.
- **`DEV_STATUS.md`.** Left untouched: MERGE_ROUND_1 is editing it on the same base, and the planner merges after.

## Needs the owner

1. **Drawing «heard of» places before the hero hears of them in play** (the planner's question).
   - The seed asks Haiku only for landmarks and public places that any resident would know, plus places the story
     itself names. Each place is tagged «landmark» or «story».
   - In the proof, all 8 were landmarks. Under the planner's reading («yes for what any resident knows») every
     seeded place may be drawn, so no code change was needed.
   - Confirm that reading, or say which kinds should stay hidden until heard of in play.
2. **The lighthouse that was called «the Rock».** The DM speaks of places by short names: «the lamp on Gull Rock»,
   «the Rock». The rule needs every distinctive word of a name, so a short name never lights anything. Choose one:
   - **(a) Keep the strict rule.** Optionally spend about $0.2–0.4 to re-run the proof with a line more likely to
     make the DM say the full name. It is not guaranteed.
   - **(b) Drop the kind word.** Stop requiring a name's kind word («Lighthouse», «Inn», «Bridge»…), so «Gull Rock»
     names «Gull Rock Lighthouse». This is small and $0, but it still would not catch «the Rock».
   - **(c) Accept a short name when it is unique.** Light a place when a capitalised short form names exactly one
     place of the town. This would catch «the Rock»; it carries a small risk of false lights.
3. **The town painter.** A seeded town is now painted by Z-Image Turbo over its plan: one $0.01 call, kept at the
   plan.
   - Before, Nano Banana Pro painted a base and then a 2K detail pass: two calls, $0.30 or more, and it strays.
   - The new look is cleaner but plainer, closer to a coloured plan than a painted map.
   - Say whether to keep it alone, or later add a gentle detail pass that must pass the same drift check.
