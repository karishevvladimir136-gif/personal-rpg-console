# TOWN_SEED_2 — streets that grew, not streets drawn with a ruler

TOWN_SEED_1 plans a settlement whole from its seed and the painter colours it; the contact sheet of 12-08 (four themes:
the ring village, the market town, the port, the industrial town) holds the sketch to within the pins. The owner, seeing
it (12-08 12:33): «уже сильно более прикольно… но слегка дженерик. Порт, военная база — да, прямые линии, там машины
ездят. Реальный город или село — дороги под углом, не под линейку; хаотичнее и живее. Фэнтези живёт по законам мира.
Посмотри реальные карты городов и посёлков — их в интернете до жопы — и смешай». That is the stage: the plan keeps
everything TOWN_SEED_1 gives it (districts from the seed, lots for every heard-of place, the walker's streets, the pins)
and changes **how the streets are laid**: a grid only where a grid belongs; everywhere else a network that grew.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, Fable 5.2 if offered — else Opus 5.5, and the report says
which; ultracode off; autocompact threshold to the maximum before the first message), branch **`claude/town-seed-2`
from the round-2 merge branch the planner names at launch** (TOWN_SEED_1 must be in it). Report
`docs/runs/town-seed-2-report.md`; progress `-progress.md`. English, briefly. Nothing to `main`; no force-push.
**Ceiling $4** (the paintings of Part 3 only; Parts 1–2 are $0). Keys by name, never printed; every process with
`APP_*` and `*_KEY` removed except the painter's; synthetic fixtures only.

## Part 1 — what real towns do ($0)
1. **Look at real plans, take rules, not pictures.** Twelve settlements, read from maps that may be looked at and, where
   the map itself is free, kept: pre-1929 published maps are public domain in the US (the Library of Congress's Sanborn
   and county atlases; old Ordnance Survey sheets, Crown copyright long expired) — those may be saved into
   `scripts/eval/fixtures/town-seed-2/real/` with a `NOTICE.md` naming each sheet and its source; OpenStreetMap may be
   looked at and measured but **nothing of it is copied into the repository** (ODbL). Four kinds, three each: a
   village on one road (the road bends with the valley, houses along it, the church and the green where the road
   forks); a market town (a market street or wedge-shaped square at the crossing of two old roads, lanes off it at
   odd angles, blocks irregular, the oldest part a tangle, the newer streets straighter); a river or sea port (the
   quay straight, warehouses in rows behind it — here the ruler is right — and the town behind them crooked); a
   planned town (a grid, a fort, a company town — the ruler is right everywhere, and the report says so).
2. **Write the rules** as `docs/runs/town-seed-2/morphology.md`: for each kind, in numbers — the share of street
   junctions that are three-way (real towns: most), the spread of angles at junctions (not 90°), how often a street
   bends and how much, block size spread, where the square sits (off-centre, at the crossing, on the one road) and its
   shape (wedge, triangle, a widened street — not a rectangle in the middle), how the edge of the town frays into
   lanes and fields rather than stopping at a line. Baldur's Gate's city in Baldur's Gate 3 and the maps of other
   games may be *looked at* for the feel (the owner named it) — not copied, not referenced by name in the product.

## Part 2 — the plan grows ($0)
3. **Road-first growth.** `town-plan.ts` gains a second layout: start from the one or two roads the seed gives (the
   ford, the gate, the quay), bend them with the land (the river, the hill the seed knows), grow lanes off them at
   the angles Part 1 measured, close blocks where lanes meet, put the square where the roads cross or the main street
   widens, put the seed's districts on the blocks they would take (the church on the rise, the mill by the water, the
   inn at the crossing), and fray the edge. Seeded and deterministic, as TOWN_SEED_1's plan is: the same records give
   the same town. The grid layout stays for the port's quay rows, the industrial town's works, the planned town — the
   theme chooses, and a port is *both*: ruler at the water, grown behind.
4. Everything TOWN_SEED_1 promised still holds and is tested: a lot for every heard-of place, the walker's path on
   streets only, pins on the lots, the hover; `tests/town-seed-1-plan.test.mjs` green, plus `tests/town-seed-2.test.mjs`
   checking the measured rules on twenty seeded towns (three-way share, angle spread, bend count, square off-centre)
   against Part 1's numbers with a tolerance the report states.
5. The sketch raster (`town-plan-raster.ts`) draws bent streets and odd blocks without artefacts at the 80 × 48 tile
   plan — if the tile grid fights the curves, say so and propose the resolution for round 4 rather than forcing it.

## Part 3 — the painter on the grown plan (≤ $4)
6. The same four themes, grown, through the current painter (the one TOWN_SEED_1 / MAPS_2 settled on), the contact
   sheet beside TOWN_SEED_1's four: sketch left, painting right, pins checked — the same measure (found / of, median
   displacement). The question: does the painter hold a crooked plan as well as a grid? (3C's places were mostly
   grids; a bent street is a new test of the sketch-holding.)
7. Screenshots of the Town tab for the four, headless, into `docs/runs/town-seed-2/`.

## Part 4 — the report
8. The five lines; Part 1's twelve maps and their sources; the rules table; Part 2's twenty-town check; Part 3's
   contact sheet with the counts; the cost ledger; «Needs the owner» — then stop.

## Launch prompt
(The planner writes the final line with the branch name when round 2 has merged.)
Read `docs/stages/TOWN_SEED_2.md`, `docs/stages/TOWN_SEED_1.md` and `docs/CLOUD.md` on `origin/claude/handoff`, and
`docs/runs/town-seed-1-report.md` on its branch. Branch `claude/town-seed-2` from `<round-2 merge branch>`. Part 1
first: real plans looked at, rules written in numbers, only public-domain sheets saved and each named in `NOTICE.md`,
nothing from OpenStreetMap or any game copied. Parts 2–4 in order; ceiling $4; keys by name, never printed; every other
process with `APP_*` and `*_KEY` removed. Write `docs/runs/town-seed-2-report.md`; «Needs the owner» at the end — then
stop.
