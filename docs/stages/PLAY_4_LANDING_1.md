# PLAY_4_LANDING_1 — WORLD_1 lands on play-4; the save-load fault; the town's water check; the last two language turns

MERGE_ROUND_2 closed 12-08 18:5x LA (`claude/play-4`, code d1b31f86, report e43b4f8e; $1.66; 3,526 / 0 / 28). Its
«Needs the owner» list, answered by the planner's reading on 12-08 18:3x, leaves four things that must land on play-4
before the model's playtest and the owner's game, and WORLD_1 (`claude/world-1`, code c076e4db, report 405b79f1, from
play-3) is still outside. This stage does the five together, on play-4, in one session.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, Fable 5.2 if offered — else Opus 5.5, and the report says
which; ultracode off; autocompact threshold to the maximum before the first message), **on `claude/play-4` itself**
(the planner's word: this is the landing branch; no new branch), from e43b4f8e. Report
`docs/runs/play-4-landing-1-report.md`; progress `-progress.md`. English, briefly. Nothing to `main`; no force-push;
no rewriting pushed commits. **Ceiling $1.5** (Part 4's two turns ≈ $0.25 through OpenRouter pinned; Part 3's town
paintings ≤ $0.3 on fal); keys by name, never printed; every process with `APP_*` and `*_KEY` removed except the one
that calls; `.env.local` never written; synthetic fixtures only; migrations additive only. **CHECK_TURN_1 runs beside
this stage from the same commit and edits `dm-loop/tools.ts`, `execute.ts`, `loop.ts`, `lean-layer.ts` and the
surface cards — touch those files here only where WORLD_1's hooks need them (the `world_page` tool and its one line
in `execute.ts`, `contracts.ts`, `presentation.ts`, `two-pass/runtime.ts`, `context.ts`, `roles*.ts`), and keep
each hook to WORLD_1's own lines so that CHECK_TURN_1 merges clean.**

## Part 1 — WORLD_1 lands ($0)
1. Merge `origin/claude/world-1` (c076e4db) into play-4. Expected: `tools.ts` (the `world_page` tool beside the
   `dungeon` tool), `integration-saves` (the migration `202612101401_world_sheet.sql` in date order — tenth),
   `stage4-dossier` (the tool count 18 → 19, the ceilings re-measured with the same ≈ 500 margin), `DEV_STATUS.md`
   (both), `live2d-screen.tsx` (the «World» crumb beside MAPS_2's and TOWN_SEED_1's tabs), `adventure-bootstrap.ts`
   (the world job beside the town seed and the journal seed hooks — three hooks after the opening's commit).
2. **WORLD_1's two borrowings are replaced by imports** (its report, item 8): `chainPlan` in `world-passes.ts` is
   SHADER_DIET_2's — import it; the pins pass read from `origin/claude/maps-2` at run time — import MAPS_2's module on
   play-4.
3. **The join with TOWN_SEED_1** (WORLD_1 report, «Needs the owner» 4): a capital or named place on the world sheet
   that the party heads for (the click's travel intent, or the DM's `move_party` to a place by that name) becomes a
   settlement record and gets TOWN_SEED_1's seed on first entry, as any settlement does — so the show's zoom has its
   third level once the party reaches a town. One test: the synthetic world's capital clicked → the intent → a
   scripted DM turn moves the party there → the seed runs (Haiku stub) → the Town tab draws the plan.
4a. **The World Library's two gaps** (WORLD_1 report, Part 2 and «Needs the owner» 5), so that «three books of a
   setting» can be loaded as the owner means it: (i) the compile job reaches `completed` when the owner approves the
   pack (today it stays `awaiting_review` for ever); (ii) **PDF, DOCX and EPUB sources are read** — the schema already
   names them; extract their text on the server with what the repository has (`pdf-parse` / `mammoth` / an epub
   reader if present in `node_modules`, else the lightest dependency the lockfile allows — say which), images stay
   out. Tests: the synthetic five-file world saved once as PDF and once as EPUB compiles to the same pack as the
   Markdown; an approved pack ends `completed`. A campaign made in a world with packs gets its binding (gap iii) if it
   is a few lines; else say so.
4. WORLD_1's checks on the merge: `scripts/world-1/check.mjs` every point; `tests/world-1-*.test.mjs` 20/20; the
   preview `/preview/live2d/world` at the three levels, screenshots.

## Part 2 — the save-load fault ($0)
5. MERGE_ROUND_2's finding (its «Needs the owner» 2): **loading a save fails once a campaign has a 2D scene sheet** —
   the live2d tables (scenes, points of interest, battle maps; `202610210200_live2d.sql`) hold a foreign key to the
   place records, so the restore cannot clear the places. Reproduce on PGlite (the merge says it did), then fix as
   the save/restore already handles the dungeon's versions (decision 13): the restore clears or re-points the live2d
   rows in the same transaction, in dependency order, and a save of a 2D campaign carries what those rows need to
   come back. Check whether play-3 has the fault too and say so (the owner's 2D campaigns load today or not). Tests:
   save → play on → load, on a campaign with a scene sheet, points of interest and a battle map; and the dungeon
   saves test still 4/4.

## Part 3 — the town's water check (≤ $0.3)
6. MERGE_ROUND_2's finding 3: Seedream's port painting passes the stops (worst 1.9 cells) but fails the water floor
   (IoU 0.43 against 0.6) — and TOWN_SEED_1's own report says the check scores the *plan against itself* at only
   0.85–0.88 because dark roofs read as water. So the check is the suspect, not the painting. Look at the painting
   beside its plan by eye first and write what you see. Then fix the check, not the floor: score water by hue (blue
   against the plan's water mask), not by darkness; re-score TOWN_SEED_1's four Z-Image paintings and the Seedream
   port with the new score; if Seedream's water is truly off, say so and tune the town prompt (one or two paintings,
   ≤ $0.3), under the same stop check. The app's gate uses the fixed score.
7. «The Combine Office» in TOWN_SEED_1's four synthetic towns and its proof becomes «Brassward Office» (the owner's
   decision 8 read as the planner reads it: the word, wherever it is in the repository's fixtures).

## Part 4 — the last two language turns (≈ $0.25)
8. (e adopted) on t5 and tc on play-4 (before CHECK_TURN_1 lands — this is the baseline it compares to), scored as
   MERGE_ROUND_2 Part 3 scored, the rows added to `docs/runs/merge-round-2/table.md`: the two turns with speech, so
   that b′'s finding (speech out of the Character Model → fragments gone) is answered on four turns.

## Part 5 — gates and the report
9. Typecheck, zero-warning lint, build, the full suite; every stage check of MERGE_ROUND_2 Part 4 on the final
   commit; the ten migrations listed in order; `DEV_STATUS.md` for play-4 with the world. The five lines; what
   WORLD_1's merge touched; the save fault's cause and fix and whether play-3 has it; the water score before/after;
   the two language rows; «Needs the owner» — then stop.

## Launch prompt
Read `docs/stages/PLAY_4_LANDING_1.md` and `docs/CLOUD.md` on `origin/claude/handoff`; `docs/runs/merge-round-2-report.md`
on `origin/claude/play-4` and `docs/runs/world-1-report.md` on `origin/claude/world-1`, whole. Work on `claude/play-4`
from e43b4f8e — no new branch. Part 1 the merge of `origin/claude/world-1` (c076e4db) with the two borrowings replaced
by imports and the join with TOWN_SEED_1; Part 2 the save-load fault reproduced on PGlite and fixed in the restore;
Part 3 the water score fixed before the floor is touched; Part 4 the two turns ≈ $0.25 through OpenRouter pinned;
Part 5 the gates. Ceiling $1.5; keys by name, never printed; every other process with `APP_*` and `*_KEY` removed;
synthetic fixtures only; touch the DM loop's files only where WORLD_1's hooks need them (CHECK_TURN_1 edits them
beside you). Write `docs/runs/play-4-landing-1-report.md`; «Needs the owner» at the end — then stop.
