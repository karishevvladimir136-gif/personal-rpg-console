# TOWN_SEED_1 — the town planned whole: places «heard of», a street plan with the port's themes, the painting over the plan

Round 2. The owner, on the Town tab's ring village for a river port and its painted square with the yard's crates
on it (PLAY_2_FIX_LIST C, 22:58–23:42; §0's addendum): «а что мы собственно тут видим то? точек мало» — «у нас движок
должен планировать город целиком, потом раскрашивать». Today the TOWN generator (TOWN_1–12) draws a ring of houses
round a plaza for any settlement, the known places are the only stops, and the detail pass is prompted with the stops'
names, so a place's things get painted on the town tier.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Fable 5.2 if the session offers it — else Opus 5.5, and the
report says which**; ultracode off; **set the autocompact threshold to the maximum before the first message**), branch
**`claude/town-seed-1` from `origin/claude/play-3`**. Report `docs/runs/town-seed-1-report.md`; progress
`-progress.md`. English, briefly. Nothing to `main`; no force-push; no rewriting pushed commits. **Ceiling $3** — the
seed's Haiku calls ≤ $0.2, the detail passes ≤ $2 (the fal licence line quoted before the first call, NOTICE.md beside
the files), one real-DM proof ≤ $0.5; OpenRouter pinned, keys by name, never printed; every process with `APP_*` and
`*_KEY` removed; `.env.local` never written; synthetic fixtures only; nothing from any third-party engine or map. The
«Needs the owner» list is answered in the planner's room: write it and stop.

## Part 1 — the town seed (≤ $0.2)
1. On the party's **first entry into a settlement** (the opening counts), the DM layer writes **6–10 place records**
   from the world document and the opening text — a combine's office, a guild hall, the canal basin, the mines road,
   a lighthouse, a bridge, an inn, a market — each as **«heard of»**: a name, one line, a district or a side of town,
   no detail, nothing the hero could not have heard. A visit lights it (amendment 5 and the law of reach kept); the
   current place is the stop the hero's disc stands on; a place's own hotspots never rise to the town tier.
2. A settlement gets **a theme** from its record and the world — village, market town, river port, industrial town,
   walled city — and a size; the seed names districts to match (the quays, the works, the old town).
3. The journal and the Codex show «heard of» places as such; the DM may name one in prose and it lights as «named».

## Part 2 — the street plan with themes ($0)
4. The TOWN generator takes the theme and the seeded places and **plans the town whole before anything is drawn**:
   a street network to the theme (a ring and a plaza for a village; a grid for an industrial town; quays, a basin, a
   railway line and sidings, a viaduct for a river port — the owner's Marrowgate), the districts laid out, each seeded
   place given a lot on a street that fits it (the office by the yard by the basin; the inn on the square; the mines
   road leaving uphill), the current place among them.
5. The plan is the record: every stop's cell is on it; the walker of TOWN_12 walks its streets; the rulers (VIEWS_1
   Part 5) read its grid.
6. Proven on four synthetic settlements (a village, a market town, a river port shaped like the owner's, an industrial
   town): the plan's picture, the places on their lots, the hover naming each.

## Part 3 — the painting over the plan (≤ $2)
7. The detail pass paints **over the plan**, not over a sketch of a generic town: the structure image is the plan's
   render, the prompt names the theme and **the town's places only** (never a place's own props), and the strength is
   set so the painter keeps the streets and lots (the 3C finding: Sunburst strays — the check below says how much).
8. Check: for each of the four settlements, the painted map against the plan — the stops' cells still on their lots
   (the vision pass of MAPS_2 Part 1 can be reused where its branch is merged; otherwise a hover-and-look contact
   sheet), the river/basin where the plan put it; a pass that moved a stop more than two cells is a fail and the
   strength goes up. ≈ 8 paintings at the cheap model.

## Part 4 — proof (≤ $0.5)
9. One real-DM opening on the river-port fixture: the seed's six to ten places, the plan, the painting, the hero's disc
   on the yard, the Town tab's hover naming «heard of» places; then one turn that names the lighthouse → it lights as
   «named». Tests per part; the headless check of the Town tab; typecheck, zero-warning lint, the full suite, build;
   the four towns' screenshots.

## Needs the owner — answered in the main room
Whether a «heard of» place may be drawn on the map before the hero has heard of it in play (the seed reads the world
document, which the hero's record may not); the planner's reading is yes for places any resident would know (a
lighthouse, a bridge, the square) and no for the rest.

## Launch prompt
Read `docs/stages/TOWN_SEED_1.md`, `docs/stages/PLAY_2_FIX_LIST.md` (§0 with its addendum, C) and `docs/CLOUD.md` on
`origin/claude/handoff`; `docs/runs/town-12-report.md` and `docs/runs/views-1-report.md` on their branches;
`docs/runs/merge-round-1-report.md` on `origin/claude/play-3`. Branch `claude/town-seed-1` from `origin/claude/play-3`.
Parts 1–4 in order; ceiling $3; every process with `APP_*` and `*_KEY` removed; synthetic fixtures only. Write
`docs/runs/town-seed-1-report.md` with the five lines at the top and the four towns; the «Needs the owner» list at the
end — then stop.
