# WORLD_1 — the world: a sheet built behind «Play», the engine's world scale, one zoom down to the town — report

1. **Branch `claude/world-1`** from `origin/claude/play-3` (20230632). The final code is commit `c076e4db`; the commits after it change documents only.
2. **Part 1 pass** (fifteen published maps looked at and listed, none kept). **Part 2 pass** (the five-file world through the World Library end to end, what works and what does not; the world sheet, its job, digest, tool). **Part 3 pass** (a world chain beside the region's, three passes at 1 234 / 921 / 742 of the 5 917-token bar; one zoom world → region → town with the corner inset; the headless check at 1440 × 900 passes on every point). **Part 4 pass, with one gap**: the painter holds the coastline and the ranges but changes what stands on the land, so the engine's own drawing stays; the show's path ran from «Play» to the world's picture in **155 s**, but a brand-new campaign has no town level yet, so that run shows two levels, not three. **Gates:** on `c076e4db`: typecheck pass, lint pass (zero warnings), the full suite **3 410 of 3 440 pass, 0 fail, 30 skipped**, build pass. The world check (16 of 16 points) ran on the commit before it, `60067928`; `c076e4db` changes one script and three tests, no world code. Two old tests read commits from the project's early history that this session's shallow copy did not have; they pass once those four commits are fetched (read-only).
3. **What was learned.** A whole world can be made in the background for about **$0.34 and 2½ minutes** on the campaign's own DM model, and the game never waits for it. The world is one small grid (96 × 54 cells) — everything on screen is a view of it, so the world costs the picture almost nothing (three small passes). The painter is not ready for the world scale: it keeps the land's outline to 98 % but swaps a lake for a city and adds rivers. The World Library reads the owner's files correctly, but before this stage nothing it produced ever reached the DM.
4. **Cost ledger: $1.84 of $6.** Part 2: $0.64 of it. Part 4: $1.20 of $3. Parts 1, 3 and 5: $0. Eleven calls, every model call through OpenRouter pinned to Anthropic (`allow_fallbacks: false`, provider «Anthropic» on every line); two paintings through fal. No 402, no refusal, the guard ($5.50) never stopped a call. Line by line: `docs/runs/world-1-ledger.json`.
5. **The model: Fable 5.2.** The session's own record (`get_session`) says: configured `claude-opus-5-5`; switched to and set to run `claude-fable-5-2`; last served `claude-fable-5-2`.

Everything below is on invented worlds only: «Orrowen» (five invented source files, `tests/fixtures/world-1/`), «Oloray» (the show's campaign, made by the wizard from invented words) and a generated stand-in world for the preview. Nothing of anyone's setting is in the repository.

## Part 1 — how published fantasy maps are drawn

Fifteen published maps were looked at on 2026-12-08, viewed and deleted; none is kept or copied. The list (with where each was seen) and the full notes are in `docs/runs/world-1/conventions.md`:

| # | Map | By |
|---|---|---|
| 1 | The Sword Coast and the North (2015), whole and one detail | Mike Schley, Wizards of the Coast |
| 2–4 | The Inner Sea region (2019); the Inner Sea Poster Map Folio's cover (2011); Golarion, the world | Paizo (3: Rob Lazzaretti) |
| 5 | Tal'Dorei (2018) | Deven Rue |
| 6 | The City of Whitestone (2022) | Andy Law, Darrington Press |
| 7 | Dolmenwood, the players' map | Necrotic Gnome |
| 8 | Narnia and the surrounding countries (1972 poster) | Pauline Baynes |
| 9 | The Hyborian Age (the 1950 edition's map) | Gnome Press |
| 10–15 | Six of the author's own maps (the world as a diagram, Wilderland, a draft of the Shire, two working maps on squared paper, a pencil Mordor) | J.R.R. Tolkien |

The conventions, in our own words, and whether the engine's world draws them:

| Convention | In the engine's world |
|---|---|
| The coast is drawn first and darkest, with a pale shelf of shallow water along it | yes |
| Mountains come in chains of side-on peaks, foothills at their sides | yes (rows of peaks on the grid's mountain cells; hills beside them) |
| Rivers run from the mountains to the sea or a lake, thin, widening to the mouth | yes |
| Forest, desert and marsh are masses with their own texture | yes, but the edge follows the grid, not a drawn scallop |
| A realm is land bounded by rivers, ridges and coast; faintly its own colour | yes (a faint tint and a dashed border) |
| Capitals stand on water; a few great roads between cities, in another colour than the rivers | yes (the roads are red-brown, the rivers blue) |
| Marks and lettering by rank: realm > capital > town; each name on a halo | yes; seas are not named |
| The unknown is fainter and says so | yes (paper fog over what nobody in the party knows; a rumoured name ends in «?») |
| The author decides the geography on a grid; the art comes after | yes — this is the sheet |
| A frame line, a compass rose, a title cartouche | **no** — not drawn |
| The edge names what lies beyond | only at town scale, as before this stage |
| A locator inset | none of the fifteen has one; it is ours — the screen has no endpaper |

The pointer `usaciv` was read for its structure only (one grid, many lenses over it, a city view per settlement, a corner minimap, a source named for every figure, a coverage count); no code, data or art was taken.

## Part 2 — the world sheet

### First: the five-file world through the existing World Library

The repository had no synthetic five-file world, so one was invented for this stage: «Orrowen» (`tests/fixtures/world-1/` — geography, realms, faiths, history, roads; two of the files disagree on purpose about one realm's capital).

| Step | Result |
|---|---|
| Five sources saved | works |
| The compile job: queued → extracting → indexing → auditing → awaiting review | works |
| The draft pack | 28 entities, 123 claims, every line of every source covered |
| The contradiction (Hallowmere or Greyhaven as Kestrelmark's capital) | found, left unresolved for the owner — correct |
| The owner approves the pack | works |
| The job ends as «completed» | **no** — it stays «awaiting review» for ever; nothing sets it |
| PDF, Word, EPUB, images | **no** — in the schema only; plain text and Markdown are read |
| The approved pack's facts reach the DM | **no** — before this stage nothing read them during play |
| A campaign made in a world that has packs | gets no pack binding of its own |

Proved twice: in tests (`tests/world-1-library.test.mjs`, 6 of 6) and on the running sandbox through the Library's own API (`scripts/world-1/library-run.mjs` → `docs/runs/world-1/library-run.json`). This stage adds one reader: the world's build takes the approved packs of the campaign's world (and of the campaign) as fixed facts.

### What was built

- **The sheet** — one record a campaign: a 96 × 54 grid (terrain and realm per cell), realms (people, faith, living, what it is known for, its peril, its fears), places with their cell and whether they are known or only rumoured, rivers, roads and sea lanes, powers, legends, the party's region as a box on the grid, what lies in each direction, the disputes the owner must settle, and a coverage count.
- **Consistency only, never taste.** The draft is checked for: the grid is whole; every capital is on land in its own realm; rivers run downhill to water; the party's region is inside a realm; the owner's sources and placements are kept. What fails goes back to the model as a list of points (twice at most). Nothing judges whether the world is good.
- **The job** runs after «Play» (the opening's commit) for a new campaign, or from «Build the world» in Settings for a campaign already in play — never by itself for an old campaign. One request to the campaign's own DM model at medium effort. The game does not wait.
- **To the DM:** a digest of at most 400 tokens (tested on thirty generated worlds in both languages) kept as a canon document — the owner can read and correct it in the Library; and the tool `world_page`, which opens one page (a realm with its fears, a place, the powers, the legends). The pages are DM-private notes and are never loaded into a turn by themselves.
- **To the player:** only a projection — no realm's fears, no line about a place that is only rumoured.
- **Storage:** one additive migration, `202612101401_world_sheet.sql` (one build in flight; a finished build never changes; a rebuild is a new version).
- **A fan setting:** when the world's words name a published setting, the wizard shows one line saying it is played as a fan setting. Names only are in the code, to recognise the case.

### The synthetic world's sheet — «Orrowen», built from the pack by the app's own job

One continent split down the middle by the Tallow Mountains. Built by Opus 5.5 through OpenRouter (pinned): **268 s, $0.638** for two requests — the first reply was cut at the 16 000-token output limit and its $0.335 was lost; the limit is now 40 000 and a cut reply says it was cut. A build that holds on the first request costs about **$0.30–0.34 and takes 2–2½ minutes** (Oloray below: 151 s, $0.335).

| Realm | Capital | Known for | Peril | From |
|---|---|---|---|---|
| Kestrelmark | Hallowmere (the sources also say Greyhaven — on the sheet as a dispute for the owner) | The Hallowmere river fair, which runs a full week | calm | the pack |
| Brinehold | Saltgate | Bell-towers that ring the turning of the tide | uneasy | the pack |
| Varrowdeep | Thornwick | Forest roads that are never in the same place twice | dangerous | the pack |
| Sundrift | Amberwell | Amber glass that no other realm can copy | uneasy | the pack |

| Also on the sheet | |
|---|---|
| Legends | The Crown under Tallow · The Year the Senn Ran Backward · The Ninth Bell |
| Powers | Ysmene the Lamp-Bearer (the hearth, oaths, the dead) · Old Marrow (the deep wood, hunger, bargains) · the Grey Lender (the sea, debts, drowning) |
| Places | 14: the 4 capitals, 5 towns, 5 lone sites; 7 by the sources' names, 7 invented by the model; 4 only rumoured |
| Rivers, roads | 4 rivers; 8 roads; every capital has a road |
| Coverage | 3 144 land cells: 2 754 in a realm, 390 wild; 11 of 14 places inside a realm |

Record: `docs/runs/world-1/orrowen-build.json`.

The show's world, «Oloray», built from the wizard's words alone (no pack): Hallowmere — capital Merrowgate; Dun Varrick — capital Karn Varrick; the Sarn Isles — capital Sarnhaven; 13 places; legends The Ferryman's Debt · The Shutting of the Deepgate · The Last King of the Middle Lands. The model kept every name the words gave (the three realms, Pennow Ford, Greave) and invented the rest. Record: `docs/runs/world-1/show/oloray-world.json`.

### Lazy detail — not as the stage wrote it

The stage asks for each place on the sheet to become a `rumoured` location that gets a region prep and a town seed «through TOWN_SEED_1's path» when the party heads there. **TOWN_SEED_1 is not in this branch** — it is a parallel stage and its code does not exist on `play-3`. What is built instead: the sheet's places are marks on the world; a click writes the travel intent («We go to …»); when the DM records a place by that name, the mark becomes that record (visited, known). No location rows are written ahead and no town is planned ahead. The join with TOWN_SEED_1 is one call when the two branches meet.

## Part 3 — the engine's world and the zoom

- **A world chain beside the region's**, in new files only; the region renderer is not touched. The grid is turned into three small textures on the processor; three passes draw it on SHADER_DIET_2's plan (the land kept as the base, the realms over it, the marks draw the picture).

| Pass | Proxy tokens | SHADER_DIET_2's bar |
|---|---|---|
| world-land | 1 234 | 5 917 |
| world-realms | 921 | 5 917 |
| world-marks | 742 | 5 917 |

- **One zoom, one number**: world → the party's region grows out of its box → the town grows out of its lot. Wheel, pinch, the +/− buttons and the level chips all move it; it rests on whole levels.
- **The inset** in the corner at every level: on the world, the party's region; on the region, the world with the region's box; on the town, the region with the town's lot. A click on it goes up a level. It moves to another corner when it would cover marks.
- **Three lenses** on the world: land, realms, danger.
- **The Map page**: with a sheet, the campaign gets a «World» crumb, and that level is the engine's world with the zoom (it replaces the old pin map at that level). Without a sheet the page is as it was.
- **Clicks**: a mark writes its travel intent into the game's input; the party's box zooms in.

The headless check at 1440 × 900 on synthetic records (`scripts/world-1/check.mjs`, record `docs/runs/world-1/check.json`) — every point passes on the final code:

| Check | Result |
|---|---|
| Each pass under the bar | 1 234 / 921 / 742 of 5 917 |
| The world is drawn | first picture 1.0–1.7 s after the page opens (software GL) |
| Fog over the unknown, none over the known | paper grey against plain green, measured from the pixels |
| A rumoured capital clicked | writes «We go to Quenoustead.» |
| The zoom is continuous | in-between zoom values seen on the way |
| Region and town drawn; each level's inset is the right map; the inset leads up; the wheel zooms out | pass |
| Page errors | none |

The three levels (synthetic records, 1440 × 900):

| World | Region | Town |
|---|---|---|
| ![world](world-1/level-world.png) | ![region](world-1/level-region.png) | ![town](world-1/level-town.png) |

Tests: `tests/world-1-engine.test.mjs` (5), `tests/world-1-sheet.test.mjs` (9), `tests/world-1-library.test.mjs` (6).

## Part 4 — the painter at world scale, and the show's path

### The painter (two paintings, $0.30; two pins passes, $0.0014)

fal's licence line was read and written into the progress page before the first painting. The model's page (fal-ai/nano-banana-pro/edit) prints: «**License** | Commercial use permitted»; «**Watermarking** | SynthID digital watermarking on all outputs»; «Your request will cost **$0.15** per image.»

The engine's flat world (`docs/runs/world-1/paint/sketch.png`) went through the app's current map painter with Part 1's conventions in the prompt (`paint/prompt.txt`), two seeds. MAPS_2's pins pass (Haiku 5.5, one call a painting) then said where each painting shows the four capitals and four towns.

| | Seed 1 | Seed 2 |
|---|---|---|
| Painting | `paint/world-seed1.jpg` (19 s) | `paint/world-seed2.jpg` (36 s) |
| **Coastline**: pixels where sketch and painting agree on land or water | 97.7 % | 98.2 % |
| Land overlap | 95.3 % | 96.2 % |
| Mountain spine (by eye) | held | held, closer to the sketch |
| **Capitals found / of** (3C's measure; MAPS_2's trust line 0.6) | 4 / 4 | 2 / 4 |
| Median displacement of the capitals, % of the picture | 0.4 | 100 (two not trusted count 100) |
| Largest | 43.2 — one capital answered at a city the painter invented | 100 |
| Capitals within 3 % of their spot, any confidence | 3 / 4 | 4 / 4 |
| Capitals and towns found / of | 4 / 8 | 2 / 8 |
| Capitals and towns within 3 %, any confidence | 5 / 8 | 6 / 8 |

**The answer to the stage's question: the painter holds the coastline and the mountain spine, and it strays in what stands on the land.** Seed 1 painted a walled city where the sketch has a lake; seed 2 added river branches. Where the pins pass answers, a capital stands within 0.2–0.6 % of its spot, so positions are kept — but the pass trusts itself on only half of the capitals in seed 2, and two towns whose description is «in the middle of the map» are answered far off in both. So **the engine's own drawing stays as the world's picture**; the painting is not shown anywhere in the app. Records: `docs/runs/world-1/paint/` (`measure.json`, `coast.json`, `pins-seed*.json`).

### The show's path, timed (`scripts/world-1/show.mjs`, record `docs/runs/world-1/show/show.json`)

A campaign made by the wizard, as the owner makes one, from invented words: the world «Oloray» (three realms round a cold inner sea; the story starts in the village of Pennow Ford), the hero Oswin Tarrow, the DM Claude Opus 5.5 at medium depth. Headless browser, 1440 × 900, software GL.

| Moment | Time |
|---|---|
| The wizard, from «New campaign» to the opening ready (hero 29 s, opening 25 s) | 64 s |
| **«Play» pressed** | 0 |
| The game page is open and playable | 9 s |
| The world's build is seen running | 35 s (first look) |
| The world is ready (the job itself: 151 s, **$0.335**) | 154 s |
| **The world's first picture on the Map page** | **155 s** |
| Each further level, chip pressed to picture at rest | about 2 s |

The Map page was open the whole time and the «World» level appeared on it by itself (the page asks again while the build runs).

| The region (the deepest level this campaign has) | The world |
|---|---|
| ![region](world-1/show/level-region.png) | ![world](world-1/show/level-world.png) |

**The gap: two levels, not three.** A campaign one minute old has one recorded place («The ferry landing at Pennow Ford») and no settlement with places inside it, so there is no town level to zoom from; its region is a plain green patch, because the region has no prep yet. The village-to-continent zoom with all three levels is proven on the synthetic records (Part 3), not on this campaign.

What «Play» costs in the background on a new campaign, measured in this run: the world's build $0.335 (new), and the app's own hidden-layer prep $0.344 and seeds $0.106 (both existed before this stage). The wizard itself: hero $0.069, opening $0.045.

## Hooks into existing files

New code is in new files: `src/lib/world/` (sheet, assemble, build, prompt, source, pack-facts, digest, sheet-public, synthetic, known-setting, paint, client, `server/`), `src/lib/live2d-gl/world-*` (passes, shader, raster, renderer, zoom), `src/components/live2d/world/`, the route `src/app/api/campaigns/[campaignId]/world/route.ts`, the preview page `src/app/preview/live2d/world/page.tsx`, the migration, `scripts/world-1/`, three test files and the fixtures.

| Existing file | Lines | What |
|---|---|---|
| `src/lib/gameplay/dm-loop/tools.ts` | +6 | the `world_page` tool's definition |
| `src/lib/gameplay/dm-loop/execute.ts` | +8 | runs `world_page` (read-only) |
| `src/lib/gameplay/dm-loop/contracts.ts` | 1 changed | the tool counts as a lookup |
| `src/lib/gameplay/dm-loop/presentation.ts` | 1 changed | the tool's name in the list of tool names |
| `src/lib/gameplay/dm-loop/two-pass/runtime.ts` | 1 changed | the writer may call it |
| `src/lib/gameplay/dm-loop/context.ts` | 1 changed | `world_*` notes are kept out of the per-turn notes |
| `src/lib/gameplay/dm-loop/roles.ts`, `roles-ru.ts` | 1 changed each | one sentence: «When the canon holds the world's sheet, world_page opens one of its pages the same way.» |
| `src/lib/server/adventure-bootstrap.ts` | +3 −1 | «Play» also starts the world's build, after the opening's own work |
| `src/components/registry/settings-screen.tsx` | +3 | the «Build the world» panel |
| `src/components/bootstrap/wizard.tsx` | +3 | the fan-setting line |
| `src/components/live2d/live2d-screen.tsx` | +6 −2 | reads the sheet, adds the «World» crumb, shows the world level |
| `tests/stage4-dossier.test.mjs` | +3 −2 | the tool count it pins: seventeen → eighteen |
| `tests/astra-first-creation-review.test.mjs` | +1 | its list of the bootstrap file's imports learns the world job |
| `tests/dm-arch-two-pass.test.mjs` | +2 −1 | the writer's tools it pins: roll, recall → roll, recall, world_page |
| `tests/integration-saves.test.mjs` | +2 | the ordered list of migrations it pins gains this stage's |

## Mistakes and things not as asked

1. The first commit of Part 2 overwrote an existing file, `src/lib/world/public.ts`. Found, restored byte for byte in the next commit; the sheet's projection lives in `sheet-public.ts`.
2. The first paid build was cut at the output limit and its $0.335 bought nothing. The limit was raised and a cut reply is now reported as cut.
3. Lazy detail is not wired to TOWN_SEED_1 (that code is not on this branch) — see Part 2.
4. The show's run has two levels, not three — see Part 4.
5. The full suite, run only at the end, found four failures of mine, all fixed before the final run: the painting script named the provider's host itself (it now goes through the app's own door helper, the same request); one test's list of the bootstrap file's imports did not know the new world job; one test pinned the writer's two tools and now pins three; the ordered list of migrations did not have this stage's. I should have run the full suite after Part 2.
6. The first version of the conventions page claimed a frame line, a compass rose and edge names in the engine's world. They are not drawn; the page now says so.
7. `chainPlan` is a word-for-word copy of SHADER_DIET_2's in `world-passes.ts`, and the pins pass is read from `origin/claude/maps-2` at run time, because neither branch is merged here.
8. Two processes paid in Part 4 instead of one: the app's server and the painting script. Both ran with only their keys, through the same pinned door, ledger and guard.
9. The zoom follows one path (world → the party's region → its town). There is no free pan and no zoom into another realm.
10. The world's «danger» and «realms» lenses and the fog use the region's map palette; the world has no palette of its own.
11. The `world_page` tool is offered on every campaign, also one with no sheet (there it answers «No such world page»). It adds about 110 tokens to every turn's tool list.

## Needs the owner

1. **Look at the world** — `/preview/live2d/world` (synthetic; add `?level=town` or `?lang=ru`), or make a new campaign and open Map → the «World» crumb two to three minutes after «Play». Is the drawing good enough to be the world's picture, as it is now?
2. **The painter at world scale: leave it off?** It keeps the coast but invents cities and rivers. My recommendation: keep the engine's drawing, and come back to painting only with a painter that can be held to the marks.
3. **$0.34 for every new campaign, automatically at «Play»** — on top of the hidden layer's $0.45 that already runs there. Keep it automatic, or make it a button only («Build the world» in Settings already exists)?
4. **The town level on a new campaign** needs TOWN_SEED_1. When that stage is accepted, the two branches should meet so that a capital clicked on the world gets its town planned.
5. **The World Library's gaps**, found in Part 2 and not fixed here (outside this stage): the compile job never reaches «completed»; only text and Markdown files are read; a campaign made in a world with packs gets no binding of its own.
6. **The dispute on the sheet** (two capitals for one realm in the sources) is shown to the owner in Settings («Hallowmere» on the map, or «Greyhaven»), but there is no button to settle it; the build uses one and names the other.
7. **A frame, a compass rose and names for the seas** are the conventions the engine's world does not draw. Say if they are wanted.
8. **Merge order**: this branch copies one function from SHADER_DIET_2 and reads one file from MAPS_2. Whichever is accepted first, the copy should be replaced by the import when they meet.
