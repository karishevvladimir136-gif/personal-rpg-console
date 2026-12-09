# PLAY_4_LANDING_1 — report (`claude/play-4`)

1. **Branch** `claude/play-4`, continued from e43b4f8e (no new branch). The final code is `ccbd9cd8`; the commits after it change only this report, `DEV_STATUS.md` and the progress page.
2. **Parts:**
   - **Part 1 pass:** WORLD_1 merged; its two borrowings are imports; the join with TOWN_SEED_1; item 4a (the Library reads PDF, DOCX and EPUB, and an approved pack ends its job «completed»). WORLD_1's check 16/16 and tests 20/20 on the merge.
   - **Part 2 pass:** the load fault reproduced on PGlite and fixed in the restore. **play-3 has the same fault.**
   - **Part 3 pass:** the water is read by hue. Seedream's port now passes (0.435 → 0.984). No painting was needed.
   - **Part 4 pass:** (e adopted) on t5 and tc, scored, rows added to MERGE_ROUND_2's table.
   - **Part 5:** pass. Typecheck 0 errors, lint 0 problems, build OK, the full suite with no failures; `gl-check` gives the same pixels; WORLD_1's check 16/16; every stage check of MERGE_ROUND_2 Part 4 gives the same result as there (MERGE_PLAY_2B under SwiftShader as before). The checks ran on the build of dc04dcbb; ccbd9cd8 changes only two test files after it. The twelve migrations are listed below.
3. **Cost: $0.575974 of the $1.5 ceiling**, all in Part 4 (OpenRouter pinned to Anthropic, no fallbacks). Part 3: $0. Everything else: $0.
4. **Full suite:** 3,589 tests on ccbd9cd8: **3,561 passed, 0 failed**, 28 skipped (27 HTTP tests that need an isolated server's `PREVIEW_URL`, and 1 opt-in live Supabase check). The first run, on 50356cb0, had 3 failures in two tests whose pinned lists did not know this stage's lines: the startup gate's module stubs (the seed's world join) and the Library route's request limit. ccbd9cd8 fixes those two tests and nothing else.
5. **Model:** named in the session's chat reply (a session rule keeps model names out of files pushed to the repository).

Progress page: [`play-4-landing-1-progress.md`](play-4-landing-1-progress.md).

## Part 1 — WORLD_1 lands

**The merge (80cdef56).** `origin/claude/world-1` (c076e4db and three report commits after it). Fifteen files were changed on both sides. Every conflict kept both behaviours:

| File | What the merge does there |
|---|---|
| `dm-loop/tools.ts` | `world_page` stands beside `dungeon` (auto-merged). |
| `dm-loop/two-pass/runtime.ts` | The writer's tools: `roll`, `recall`, `dungeon` and `world_page`. |
| `dm-loop/execute.ts`, `context.ts`, `contracts.ts`, `roles.ts`, `roles-ru.ts` | WORLD_1's own lines only (auto-merged): `world_page` runs, the `world_` facts are the server's, the tool's name in the lists. |
| `adventure-bootstrap.ts` | Three hooks after the opening's commit: the town seed, the journal seed and the world job. |
| `live2d-screen.tsx` | The «World» crumb beside MAPS_2's and TOWN_SEED_1's tabs (auto-merged). |
| `wizard.tsx` | Both stages' changes. |
| `tests/integration-saves.test.mjs` | `202612101401_world_sheet.sql` tenth, in date order. |
| `tests/stage4-dossier.test.mjs` | 18 → 19 tools. The ceilings were re-measured: 17,027 and 15,654 tokens, ceilings 17,530 and 16,150 (the same ≈ 500 margin). |
| `tests/dm-arch-two-pass.test.mjs`, `tests/astra-first-creation-review.test.mjs` | Both stages' expectations. |
| `DEV_STATUS.md` | Both sections. |

The DM loop's files were touched only by WORLD_1's hook lines: +21 −7 lines across 8 files (with `presentation.ts`, which only WORLD_1 changed), all in the merge. Nothing after the merge touches them, so CHECK_TURN_1's edits meet only those lines.

**The two borrowings (a75a4894).**
- `world-passes.ts` imports `chainPlan` from SHADER_DIET_2's `passes.ts`.
- `scripts/world-1/paint.mjs` imports MAPS_2's pins pass from `src/lib/live2d/pins.ts`. It no longer reads `origin/claude/maps-2` at run time.

**The join with TOWN_SEED_1 (3c9752cf).**
- When the party heads for a capital or town of the world sheet, by the click's travel intent or by the DM's `move_party`, TOWN_SEED_1's seed request is told that this place is the world's settlement. The settlement record gets the seed on first entry, as any settlement does.
- Only the public line goes in; a rumoured place's secret stays out.
- If the seed comes back without the settlement it was told about, it is refused; the place keeps waiting for its seed, so the next turn there asks again.
- `tests/play-4-landing-1-join.test.mjs` (3 tests): the world's capital clicked → «We go to …» → a scripted DM turn moves the party there → the seed (Haiku stub) → the Town tab draws the plan. The zoom then has its third level.

**Item 4a, the Library's gaps (c46679f0).**
- **(i)** Approving a pack now moves its compile job from `awaiting_review` to `completed`, in the same operation.
- **(ii)** PDF, DOCX and EPUB sources are read on the server.
  - PDF: `unpdf` 3.0.0 (MIT, no dependencies, 2.5 MB). It is the lightest choice: `pdf-parse`, `mammoth` and an EPUB reader were not in `node_modules`.
  - DOCX and EPUB: read with Node's own zlib (their XML text); no new dependency.
  - Pictures stay out.
  - One new migration lets the compiler accept the three formats: `202612101501_play_4_landing_1_library_formats.sql`.
  - The Library page has a file picker for the three formats, up to 25 MB a file.
- **Tests** (`tests/play-4-landing-1-library.test.mjs`, 5): the synthetic five-file world saved as PDF, as EPUB and as DOCX compiles to the same pack as the Markdown; an approved pack ends `completed`. `tests/world-1-library.test.mjs` now expects `completed`.
- **(iii) The campaign's binding to its world's packs is not done.** It is not a few lines: it is a fenced change of the campaign's foundation, with its own timeline entry. WORLD_1's world build already reads the world's packs.

**WORLD_1's checks on the merge:**
- `scripts/world-1/check.mjs`: **16/16** on the final build (record: [`play-4-landing-1/world/check.json`](play-4-landing-1/world/check.json)). The three passes are at 1,234 / 921 / 742 of the 5,917-token bar.
- `tests/world-1-*.test.mjs`: **20/20**.
- `/preview/live2d/world` at the three levels, 1440 × 900 at 2×:

| | |
|---|---|
| World, with fog over the unknown and the party's region in the inset | ![](play-4-landing-1/world/level-world.png) |
| Region, with the world in the inset | ![](play-4-landing-1/world/level-region.png) |
| Town, with the region in the inset | ![](play-4-landing-1/world/level-town.png) |

## Part 2 — the save-load fault

**Cause.** A load, or a switch of timeline, deletes every place record of the campaign and writes the save's back. The 2D tables (scene sheets, points of interest, battle maps; from October, `202610210200` and `202610210201`) hold a foreign key to the place records. So the delete failed: «violates foreign key constraint live2d_scenes_campaign_id_location_id_fkey». The whole load was refused and nothing changed.

**Reproduced** on PGlite in `tests/play-4-landing-1-saves.test.mjs`: before the fix, its first test failed with exactly that error.

**Fix** (`202612101502_play_4_landing_1_live2d_saves.sql`, additive, the same pattern as MERGE_ROUND_2's dungeon saves):
- A save now carries the 2D rows: the scene sheets, points of interest, battle maps and the DM's seeds, as pointers into an append-only history of the rows.
- During a load, the 2D rows step aside first. After the place records are back, the save's rows are written back in the same transaction, in dependency order: scenes, battle maps, points of interest, seeds.
- A picture drawn after the save for the same sheet is kept. A drawing that was in progress at the save comes back «failed», never stuck.
- A save made before this migration has no 2D rows: the current rows of the places that come back are kept.

**Tests:** `tests/play-4-landing-1-saves.test.mjs` 3/3 (save → play on → load with a scene sheet, points of interest, a battle map and a seed; the switch back to the played-on line; pictures; an old save). The dungeon saves test is **4/4**. Its pin «the migration sorts last» now says «after the levels' migration», since later migrations exist.

**play-3 has the fault too.** The same test, run on play-3 (20230632, its own 105 migrations), fails with the same error. On the owner's app today, a campaign where a 2D scene was prepared cannot load a save or switch timeline; the load is refused and nothing is lost. Campaigns without 2D rows load.

## Part 3 — the town's water check

**By eye.** Seedream's port painting keeps the plan's water where the plan has it: the square basin, the river across the town, the bay on the east with its lighthouse on the rock. Its colours are muted: the water is a grey-blue, the roofs are slate grey and the streets grey cobbles. That is why the old score failed it.

**The old score** put each tile in «water» or «land» by the nearer of two mean colours. That is mostly darkness, so grey cobbles and dark roofs read as water: the plan against itself scored only 0.85–0.88.

**The new score** (`src/lib/live2d/engine/town-plan-drift.ts`): a tile is water when its colour leans blue. Its blue must stand above the average of its red and green, at a cyan-to-blue hue, by at least half of what the plan's own water tiles lean in that painting (never less than 6). Brightness does not enter it. The floor (IoU ≥ 0.6) is unchanged. The app's painter gate reads this check.

**Before and after** (`scripts/play-4-landing-1/water-rescore.mjs`; all rows in [`water/rescore.md`](play-4-landing-1/water/rescore.md)):

| Painting | Water IoU before → after | Verdict before → after |
|---|---|---|
| Each plan against itself (port, village, market) | 0.848 / 0.882 / 0.876 → **1.000** | — |
| Z-Image, port (TOWN_SEED_1's final) | 0.812 → 0.979 | pass → pass |
| Z-Image, village | 0.838 → 0.982 | pass → pass |
| Z-Image, market | 0.737 → 0.949 | pass → pass |
| Z-Image, industrial (no water) | — | pass → pass |
| **Seedream 5.5, port (MERGE_ROUND_2)** | **0.435 → 0.984** | **FAIL → pass** |

TOWN_SEED_1's earlier paintings that failed still fail, on moved stops, not on water.

Where each score finds the Seedream port's water (blue: agrees with the plan; red: missed; yellow: found where the plan has land). Before on the left, after on the right:

![](play-4-landing-1/water/seedream-port-water-before-after.jpg)

**Item 7.** «The Combine Office» is «Brassward Office» in the four synthetic towns, their two tests and the proof script. Its line is now «Where the Brassward pays its crews.» The four plans are byte-for-byte the same after the rename. Earlier run records in `docs/runs` keep the name they were made with.

## Part 4 — the last two language turns

(e adopted) on t5 and tc, on f711b456 (play-4 with the world merged, before CHECK_TURN_1). Through OpenRouter pinned to Anthropic, no fallbacks; scored by Haiku with pass 3's rubric, as MERGE_ROUND_2 Part 3. The rows are in [`merge-round-2/table.md`](merge-round-2/table.md):

| Turn | Sentence: mean words · simple · fragments | Visual + / − | Specific | Speech fragments: Haiku · own | Idiom | Dialect: Haiku · own | Words | Told | Form |
|---|---|---|---|---|---|---|---|---|---|
| ea t5 («i dance like crazy») | 13.8 · 25 % · 0 | +1 / −0 | 7/7 | — (no speech) | 0 · 0 | 0 · 0 | 55 | told after the retry | **4** (e: 6) |
| ea tc («what should we do next?») | 11.2 · 52 % · 0 | +0 / −0 | 15/20 | 0 · 0 | 0 · 0 | 3 · 0 | 233 | no roll | **3** (e: 5) |

(e adopted) on all four turns: mean form **4.50**; (e) 5.00, (f) 4.75, b′ 3.75.

**The reading:**
1. **b′'s finding holds on four turns:** no fragments in speech, by Haiku and by this reading. But only tc has speech: in t5 nobody speaks, where (e)'s t5 had speech with one or two fragments.
2. In tc, Bess answers in whole sentences, but long ones: 233 words, half the sentences not simple. Haiku counts «downwater», «upwater» and «lighterman» as dialect. This reading counts them as trade words, not dialect.
3. t5 is short and plain (55 words); it told the failed roll only after the server's retry.
4. Both turns scored lower than (e)'s same turns, so (e adopted)'s mean falls from 5.50 on two turns to 4.50 on four.
5. **The mass**, measured by Haiku counts: 37,927 tokens before the story (layer 1: 11,921). MERGE_ROUND_2's derived figure was 37,488; the 439 more are the world's tool and lines. This is the baseline CHECK_TURN_1 compares to.

**Paid calls** ([`play-4-landing-1-ledger-part4.json`](play-4-landing-1-ledger-part4.json), costs as OpenRouter billed them):
- The two turns: $0.563227 (five Opus calls). Each turn's first call writes the ~42k-token prompt cache: $0.245 and $0.128.
- Haiku scoring: $0.002465.
- The mass counts: $0.010282.
- **Total: $0.575974.** The stage's estimate was ≈ $0.25; the cache writes are why it is more. The spend check passed before the run: the OpenRouter key has no limit set.

## Part 5 — gates on the final code

| Gate | Result |
|---|---|
| `pnpm typecheck` | 0 errors |
| `pnpm lint` | 0 problems (zero warnings) |
| `pnpm build` | OK |
| `pnpm test` | 3,589 tests: 3,561 pass, 0 fail, 28 skipped (27 need `PREVIEW_URL`; 1 opt-in live Supabase). The first run's 3 failures were two pinned tests, fixed in ccbd9cd8 |
| `gl-check --compare e43b4f8e` (SwiftShader) | All 9 programs **same pixels**: every hash read back as stored. Longest program on the D3D11 proxy: 5.1k tokens, under 2 s. WORLD_1's three passes: 1,234 / 921 / 742 of the 5,917-token bar. |
| WORLD_1's check | 16/16 |
| Stage checks (the final build; isolated port, no `.env.local`, no keys) | MAPS_2 24/24 · MAPS_2 tokens (dry) OK · wizard 27/27 · sheet 15/15 · face chip 17/17 · TOWN_SEED_1 29/29 and painted 37/37 · composer 24/24 · views-1 46/46 · fix-play-1 10/10 · MERGE_PLAY_2 town 11/11 · MERGE_PLAY_2B: as on MERGE_ROUND_2, see below |

**MERGE_PLAY_2B under SwiftShader**, the same as MERGE_ROUND_2 found:
- **Part 3 is 20/21 as written.** The one miss is the same: the grid split's Enter sends the sentence later than the check's 5 s wait.
- **Parts 1–2** time out on a click (Part 1 after 6 passes, Part 2 after 1), as on play-3 and on MERGE_ROUND_2.

TOWN_SEED_1's check now walks to «Brassward Office».

**The migrations for the owner's database.** They run in this order; each is additive. `tests/integration-saves.test.mjs` pins the list. The plan named ten; this stage adds two (11 and 12).
1. `202612080911_views_1_opening_batch.sql` (already on play-3)
2. `202612090101_fix_play_1_card_lines.sql` (already on play-3)
3. `202612090201_maps_2_kind_tokens.sql`
4. `202612090201_wizard_polish_1_focus.sql`
5. `202612090202_wizard_polish_1_journal_seed.sql`
6. `202612090211_maps_2_things_in_sight.sql`
7. `202612090231_dungeon_1_levels.sql`
8. `202612100301_town_seed_1_opening_seed.sql`
9. `202612100401_merge_round_2_dungeon_saves.sql`
10. `202612101401_world_sheet.sql` (WORLD_1)
11. `202612101501_play_4_landing_1_library_formats.sql` (item 4a)
12. `202612101502_play_4_landing_1_live2d_saves.sql` (Part 2)

## Needs the owner

1. **The migrations.** Before play-4 runs on your database, take a fresh full dump. Then the twelve migrations of Part 5 apply in order. Numbers 7 and 9 must still land together (the dungeon). Number 12 fixes loading in a campaign with a 2D scene.
2. **Your 2D campaigns on play-3 cannot load a save today.** In a campaign where a 2D scene was prepared (a scene sheet, points of interest or a battle map), a load or a timeline switch is refused. Nothing is lost; the load just does not happen. It works once play-4 and migration 12 are on your database. A save made before migration 12 carries no 2D rows: loading it keeps the 2D rows the places have now.
3. **Seeded towns will now be painted and shown.** With the water read by hue, Seedream's town passes the check. When the fal key is set, each seeded town is painted once, at about $0.054, counted in the daily cap. Before, the painting was paid for and then refused. Say if you want it off.
4. **The Library reads up to 250,000 characters a source** (about 45,000 words), the same limit as typed text. A longer book is kept in part, with a note saying where it stopped. One compile reads at most 8 sources and 500,000 characters in all, so three whole rulebooks will not compile at once. Split a long book into parts, or ask for bigger limits; that is its own change. A scanned PDF (pictures of pages) gives no text. Files go up to 25 MB.
5. **A campaign is not yet bound to its world's packs** (gap iii). It is a change of the campaign's foundation with its own timeline entry, not a few lines. WORLD_1's world build already reads the world's packs.
6. **The language, now on four turns:** (e adopted)'s mean form is 4.50 against (e)'s 5.00. t5 scored 4 and tc 3, against 6 and 5 for (e). Speech has no fragments. tc is long (233 words) and Bess's sentences are long. CHECK_TURN_1 compares against these rows.
7. **Part 4 cost $0.576**, not the estimated ≈ $0.25: each turn's first call writes the 42k-token prompt cache. It is inside the $1.5 ceiling.
8. **The Library's file picker** has two new Russian lines I wrote: «Или файл PDF, DOCX или EPUB (текст прочитает сервер; картинки не читаются)» and «Выберите файл PDF, DOCX или EPUB до 25 МБ.». Say if they read wrong.
9. **MERGE_PLAY_2B's screen check still can't be read under SwiftShader** (Parts 1–2 time out on clicks; Part 3 is 20/21 for want of a longer wait), the same as on MERGE_ROUND_2 and on play-3. A glance at the fight on your GPU would settle it.
