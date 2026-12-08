# WORLD_1 — the world built behind the game: continent, realms, capitals, the party's region in it; zoom out and see it

The owner (12-08 13:23): «world building — на то и world». A frontier model with a huge window should, when a campaign
starts in a new world, invent the world — a continent at least: realms, their capitals, the peoples, the gods and
legends in broad strokes — and the engine should draw it: the village where the party is, the region it sits in, the
world map it sits in, one zoom-out after another, one style throughout. **Not everything at once** — not eighteen
thousand towns; the seed of everything, the detail where the party is, more detail as they travel («за счёт сидов и
общей подложки мы можем каждый раз дорисовать»). **In parallel with play**: the world may take two, three, five minutes
to build; the game does not wait for it, and the DM reads what has landed. The show: «создать мир» → a minute later
the continent, the capital, our village on it, zoom out — «система логически сгенерировала весь мир». And a world the
owner brings himself (Мир Шва's documents) is loaded, not invented.

**What the app has (read on `origin/claude/play-3`, 12-08 13:3x):** the hierarchy world → region → town → district →
scene (`src/lib/live2d/hierarchy.ts`: «a level exists when the records give it content; nothing here is generated»);
the atlas with a `world` level of pins over placements (`src/lib/map/atlas-view.ts`, `atlas-map.tsx` — the old pin map,
not the engine); the engine's region renderer at region and town scales with seeded land and fog over what nobody
has seen (`region-state.ts`, `region-shader.ts`, in passes since SHADER_DIET_2); the wizard's world step that writes
the world's text; the World Library (`src/lib/world-library/`: sources → compiler → a pack of claims and entities with
geography and locations — the owner's documents path, not checked end to end); the town seed at the opening (TOWN_SEED_1: heard-of places, districts, a plan); the opening batch
and the pictures autopilot as the pattern for background work. **What it lacks:** a world-building pass after the
campaign is created, running beside the game; a world sheet in the records (realms, capitals, peoples, faiths,
legends, the map's geography) that the DM reads as a digest, not whole; the region's place in the world (which realm,
what lies a day's ride in each direction); the engine's **world scale** (coast, mountains, rivers, realms, capitals,
roads) drawn from the sheet in the same style as the region, and painted; lazy detail — a realm's capital gets a town
seed only when the party heads there; loading a world from the owner's own documents.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, Fable 5.2 if offered — else Opus 5.5, and the report says
which; ultracode off; autocompact threshold to the maximum before the first message), branch **`claude/world-1` from
`origin/claude/play-3`** (launched 12-08 beside DUNGEON_1; MERGE_ROUND_2 takes it as its seventh branch — so **new
code in new files** under `src/lib/world/`, `src/lib/live2d-gl/world-*`, `src/components/live2d/world/`; hooks into
existing files a few lines each, named in the report; the region renderer is being edited by MAPS_2 and SHADER_DIET_2 —
do not restructure it, add a world chain beside it with `passes.ts`'s plan). Report `docs/runs/world-1-report.md`;
progress `-progress.md`. English, briefly. Nothing to `main`; no force-push. **Ceiling $6** (Part 2's model calls
through OpenRouter pinned, `allow_fallbacks: false`; Part 4's paintings on fal with the licence line quoted). Keys by
name, never printed; every process with `APP_*` and `*_KEY` removed except the one that calls; synthetic fixtures
only; `.env.local` never written; migrations additive only.

**Other people's worlds — the owner's line (13:46): the app is private and non-commercial; a fan campaign in a known
setting is fine, as Friends & Fables' fan Forgotten Realms game is, as the owner's own campaign already is.** So: a
world the owner names in the wizard (Forgotten Realms, Exandria, any setting the model knows) is built by the model
from its own knowledge, like any fan game; the wizard shows one line in the spirit of F&F's disclaimer («a fan
setting; not affiliated with or endorsed by its owner; non-commercial») when a known setting is named. What stays out
is the **repository**: no text, maps or fixtures of anyone's setting are committed, tests and fixtures use invented
worlds only, and the product ships no bundled third-party lore. Published fantasy maps are looked at for conventions
(Part 1), never copied.

## Part 1 — how fantasy world and region maps are drawn ($0)
1. Look at published RPG world and region maps (the planner did not pick them; the session finds a dozen, lists
   them by title and source in the report, keeps none): what every one does — the coast first, mountain ranges as
   the spine, rivers from the mountains to the sea, realms as regions bounded by those, capitals on rivers and coasts,
   roads between capitals, the party's region a small box on the world and the world a small inset on the region;
   lettering sizes by rank (realm > capital > town); the parchment and the compass rose as convention. Write the
   conventions in `docs/runs/world-1/conventions.md` — the engine draws from them, the painter is told them.
2. **Karpathy's `usaciv`** (2026-11: a Civilization-style map of the US on a 25 km hex grid, 31 public data sources,
   19 lenses, a city view for 524 metros, built by Claude in ~7 hours; it skipped a few states) is the owner's
   pointer: real data, not generation — but the shape is ours to take: **one grid, many lenses** (terrain, realms,
   roads, faiths, danger), a city view per settlement, and a coverage check so nothing is skipped. Read his write-up
   and take the structure, not the code (no LICENSE seen by the planner → take nothing).

## Part 2 — the world built behind the game (≤ $3)
3. **The world sheet.** A record (`world_sheet`, additive migration) the model fills in broad strokes after the
   campaign is created, in a background job of the opening-batch pattern: the continent's shape as a coarse grid
   (say 96 × 54 cells: sea / land / mountain / forest / desert / marsh, rivers as cell paths), 3–7 realms with
   borders on that grid, each with a capital, a people, a faith, a way of living, one thing it is known for and one
   thing it fears; the gods or powers in a paragraph each; three legends; the roads between capitals; **where the
   party's region is** on the grid and what lies a day's ride in each direction. The model: the campaign's DM model
   (Opus 5.5 by default; the owner may point it at Fable) through OpenRouter pinned. Output as structured JSON
   validated for consistency only (a capital is on land, a river runs downhill to the sea or a lake, the party's
   region is inside a realm) — **never for taste**; the sheet is the DM's design.
4. **From the wizard's words, or from the owner's documents — through the World Library.** The app already has the
   mechanism (`src/lib/world-library/`: sources txt / md / pdf / docx / epub / images → the compiler job extracting →
   indexing → auditing → awaiting_review → completed → a pack of claims — description, premise, rule, relationship,
   **geography**, timeline — and entities — person, group, faction, **location**, object, institution — with
   contradictions, coverage and unknowns for the owner's review; «Мир из источников» in the campaigns shell). The
   planner did not check that it runs end to end today or that its pack reaches the DM as STAGE_4's layer 2 promised:
   **first, run the synthetic five-file world through it on this branch and write what works and what does not.**
   Then the world sheet is **built from the pack** — its geography claims and location entities keep their names and
   relations, the model fills only what the pack leaves open and marks it «invented» — not from a second loader. The
   owner's case: three or eight books of a setting uploaded as sources → the pack → the sheet → the DM plays in that
   world, with the disclaimer line. A test proves a named capital in the sources ends up on the sheet with the
   source's name, and that a contradiction between two sources is shown to the owner, not resolved silently.
5. **In parallel.** The job starts at «Play» and runs 1–5 minutes; the game runs; the DM's context gets a
   **digest** (≤ 400 tokens: the realm the party is in, its neighbours, the capital, the faith, what everyone knows)
   once the sheet lands — never the whole sheet (MERGE_ROUND_1's mass lesson); the DM may ask for a realm's page by
   tool when a turn needs it. Until the sheet lands the DM plays as today. The owner's existing campaign gets the job
   on demand («Build the world» in the campaign's settings), never automatically.
6. **Lazy detail.** A realm's capital or any named place on the sheet is a `rumoured` location in the hierarchy with
   its world-grid cell; it gets a region prep and a town seed (TOWN_SEED_1's path) only when the party heads there or
   the DM moves the story there. Nothing else is built ahead.

## Part 3 — the world drawn ($0)
7. **The world scale in the engine**: a `world` chain beside the region's (new files; `passes.ts`'s plan; every pass
   under SHADER_DIET_2's bar) that draws the sheet's grid as the region renderer draws its land — coast, mountains,
   rivers, forests, realms as tinted regions with their borders, capitals and named places as marks by rank, roads,
   the party's region as a box, fog over what nobody knows (the sheet's «everyone knows» places are known; the rest
   rumoured) — in the campaign's palette, one style with the region and the town.
8. **Zoom.** The Map page's levels world → region → town become one continuous zoom (world → the region's box →
   the town's lot), the inset in the corner at every level (the world on the region, the region on the town). The
   atlas's old world pin map is replaced by the engine's world at that level; the placements it held feed the sheet's
   grid (a placed region keeps its spot).
9. Headless check at 1440 × 900 on synthetic records: the three levels, the inset, a rumoured capital clicked
   writes the travel intent, fog over the unknown, the proxy budget per pass.

## Part 4 — the world painted (≤ $3)
10. The world sketch (the engine's flat render) through the current painter at world scale, two seeds, with the
    conventions of Part 1 in the prompt; MAPS_2's pins pass on the painting for the capitals' positions; the same
    measure as 3C (found / of, median displacement) — does the painter hold a coastline and a mountain spine? If it
    strays, the engine's own drawing stays and the report says so.
11. The show's path, proven headless and timed: a synthetic campaign created → «Play» → the job runs → the world
    lands → zoom out from the village to the continent, screenshots at each level, the time from «Play» to the
    world's first picture.

## Part 5 — the report
12. The five lines; Part 1's conventions and the maps looked at; the sheet of the synthetic world (realms, capitals,
    legends in one table); the time the job took and its cost; the three levels' screenshots; Part 4's measure;
    «Needs the owner» — then stop.

## Launch prompt
Read `docs/stages/WORLD_1.md` and `docs/CLOUD.md` on `origin/claude/handoff`; `src/lib/live2d/hierarchy.ts`,
`src/lib/map/atlas-view.ts`, `src/lib/live2d/engine/region-state.ts` and `docs/stages/TOWN_SEED_1.md` for what
exists. Branch `claude/world-1` from `origin/claude/play-3`; new code in new files under `src/lib/world/`,
`src/lib/live2d-gl/world-*` and `src/components/live2d/world/`, hooks into existing files a few lines each and named in
the report; the region renderer not restructured. Parts 1–5 in order; ceiling $6; keys by name, never printed; every
other process with `APP_*` and `*_KEY` removed; synthetic fixtures only; nothing of anyone's setting committed;
published maps looked at, never copied; fixtures invented worlds only. Write `docs/runs/world-1-report.md`; «Needs the owner» at the end — then stop.
