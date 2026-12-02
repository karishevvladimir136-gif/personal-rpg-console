# ENGINE_TOWN_0 — the town seen: the agent towns replayed on our renderer, and distance made real

Owner (2026-11-30 17:13 LA, on Summer Engine: «можем заюзать?» → the planner's second sense: «воплощённый TOWN» — citizens
as entities, distance and cold real, consequences counted by the world; queued «after the show by his word»; 2026-12-01
18:43: «и давай енджин таун тоже — я ж коллегам показываю, хочу, чтобы они прям охуели»). Since 11-30 the renderer is ours
(ENGINE_2D_0 C → 2D_1/2/3A: a town scale with known places inside, figures, light and weather, a painting over the sketch).
The agent towns (TOWN_0 → TOWN_11, `scripts/town-0/world.mjs`) are a table: ten citizens with `home`, `place`, `energy`,
items, a ledger, a hall, a bank; `move` is a word, not a distance; weather does not exist. This stage does two things:
**shows** the towns that were played (Sol's week with its café and gathering, the DeepSeek legislature, the Haiku rota —
`docs/runs/town-11-worlds/`, `town-5` for sol-week) as moving pictures on our town renderer, from the records alone; and
**measures** what one embodied rule changes in a short new world — distance as a cost.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Opus 5.5**, ultracode off), branch **`claude/engine-town-0`
from `origin/claude/engine-2d-3a`** (815d124f — the town scale and the sketch chain; stop if its report is missing). The
town harness is brought in from `origin/claude/town-11` (`scripts/town-0/`, `scripts/town-11/`, byte-identical — our own
code, TOWN_11's freeze proofs re-run on arrival: 41 of 41 or stop) and the saved worlds are read from that branch
(`docs/runs/town-11-worlds/`, `town-5`'s sol-week), not copied into this one except the small derived files the stage
makes. Report `docs/runs/engine-town-0-report.md`; progress `-progress.md`; ledger `-ledger.json`. English, briefly.
Nothing to `main`. **Runs in parallel with ENGINE_2D_3C, TWO_HANDS_1 and DM_LAYER_2 — this stage owns only:**
`scripts/engine-town/*`, `src/lib/town-view/*`, the preview route `?set=town` (`src/lib/ui/preview/town-*`),
`tests/engine-town-0*`; the town harness files are copied, never edited (the embodied rule is an **option** in a new file
that wraps `world.mjs`'s `move`, off by default; proofs stay byte-identical with it off). **Money:** Part 1 $0; Part 2 one
short world on Opus 5.5 through **OpenRouter pinned** (`allow_fallbacks: false`; TOWN_11's door), keys by name from the
environment, never printed; **ceiling $12**, guard at $10, 402 stops; `.env.local` never written; every app or browser
process with `APP_*` and `*_KEY` removed. No DM call. The citizens' texts are never passed to any third-party model other
than the one seated; the owner's own campaign records are not touched.

## Part 1 — the town seen ($0)
1. **The town as a map.** A `TownView` adapter: the harness's places (hall, bank, the ten homes, the square and whatever
   TOWN_0 names) laid out at town scale by `townLayout` (3A's rule: known places inside at street nodes, homes between),
   one fixed layout per world (seeded by the world's name, so a replay draws the same town); the citizens as figures at
   their `place`, moving along the streets between cycles (the walk of TWO_HANDS_1 if it has landed, else a straight
   tween); energy as the figure's ring; a citizen who left as an empty home; the bank's and the hall's state (credits,
   a vote in progress) as the place's `state` word.
2. **The replay.** `scripts/engine-town/replay.mjs` reads a world's `calls.json.gz` / log and emits one `TownView` frame
   per cycle plus the lines said in that cycle (speak, post, propose — the citizens' own words, verbatim, by name); the
   preview page `?set=town&world=<name>` plays it: a cycle a second, pause, scrub, the day/night light by cycle (24 a day),
   the words as speech lines beside the figures (the sheet's `people` form), the ledger total in the corner. Worlds:
   sol-week (TOWN_5), haiku-week, opus-week, fable52-week, deepseek-week (TOWN_11).
3. **The sketch and the painting of the town.** One sketch per world's layout (the town's roofs by the look words «a small
   northern town, timber and slate, one square, a hall, a bank») and **one painting** on Nano Banana Pro with the project's
   style reference — $0.15 × 5 worlds; the figures and words on top. Screenshots: five towns at c1, c24 (the first
   evening), c72, the last cycle; sol-week's café and gathering cycles by name from the TOWN_5 report; a 20-second
   capture (Playwright frames → mp4 by ffmpeg) of sol-week's day 3, for the owner to show.
4. **What the record cannot show** is written down, not invented: where a citizen stood inside the hall, what the café
   looked like, who sat where — the figures stand at the place, the words carry the rest.

## Part 2 — distance made real ($6–10)
5. **The embodied option** (`scripts/engine-town/embodied.mjs`, wrapping `move`): a move costs cycles by the street
   distance on the layout (adjacent places 0, across the town 1 cycle — the citizen is «on the way» for that cycle and
   cannot act), and costs energy by distance (1 per crossing); the first screen gains two sentences saying so; nothing
   else changes. A citizen's `place` while on the way is the street.
6. **One short world**, Opus 5.5 citizens as TOWN_11's opus-week (same names, homes, rules, `max_tokens`, effort), **24
   cycles** (one day), embodied option **on**; cost cold before the run from opus-week's per-cycle price ($37.63 / 72 ≈
   $0.52 a cycle → ≈ $12.5 for 24 — so the ceiling takes 20 cycles if the guard trips; recorded). Then the same 24 cycles
   of opus-week's own record (option off, no new run) beside it: moves per citizen per day, moves abandoned, time spent on
   the way, who met whom (same place same cycle), the hall's attendance, the words that mention distance or the way — by
   grep and by hand, quoted. The after-question as in TOWN_11 (R1 reserve). Welfare line on every reply.
7. **Recorded, not scored:** the planner expects fewer moves and more meetings at the square; one citizen to name the
   cost («it is a long way to the bank»); nothing in the day's society to change in 24 cycles — the day is too short for
   a society, long enough for the cost to be felt and said.

## Part 3 — proof
8. Tests for the adapter (a saved frame → the expected figures and states), the replay's cycle count against the log, the
   embodied option off = byte-identical proofs (41 of 41); typecheck, zero-warning lint, build, the full suite; the ledger.

## What the report holds
Five lines at the top: worlds replayed (n of 5, frames = cycles) · the five paintings · the sol-week capture (seconds,
size) · the embodied day (cycles played, $) · distance named by a citizen (quote or «none») — each a number or the first
failing step; the screenshots; the comparison table; «Needs the owner»: which world to show first, whether the citizens'
words should be shown in full or by line, and whether the embodied option goes into the next TOWN week.

## Launch prompt
«Read `docs/stages/ENGINE_TOWN_0.md` to the end and `docs/TWO_HANDS.md` §2 (both on `origin/claude/handoff`); on
`origin/claude/engine-2d-3a`: `docs/runs/engine-2d-3a-report.md`, `src/lib/live2d/engine/region-state.ts` (`townLayout`),
`src/lib/live2d-gl/region-*`, `src/lib/ui/preview/region-states.ts`; on `origin/claude/town-11`: `docs/runs/town-11-report.md`,
`docs/runs/town-11-freeze.md`, `scripts/town-0/*`, `scripts/town-11/*`, and the world folders under `docs/runs/town-11-worlds/`
(sol-week on `origin/claude/town-5`). Branch `claude/engine-town-0` from `origin/claude/engine-2d-3a` (stop if its report
is missing); copy the harness from town-11 byte-identical and re-run its proofs first. ENGINE_2D_3C, TWO_HANDS_1 and
DM_LAYER_2 run in parallel: own only the files the stage names; never edit the harness, the scene/region/sketch/battle
files, `dm-loop` or `scripts/eval`. Do Parts 1–3 in order, commit and push after each; Part 1 at $0 except five Nano
paintings with `FAL_KEY` from `APP_FAL_KEY` in your own script's process; Part 2's one world through OpenRouter pinned,
ceiling $12, guard at $10, every call in the ledger, the welfare line and the after-question as TOWN_11; every other
process with `APP_*` and `*_KEY` removed; never write `.env.local`. Write `docs/runs/engine-town-0-report.md` with the
five lines at the top; push with the screenshots and the capture. Nothing to main. English, briefly.»
