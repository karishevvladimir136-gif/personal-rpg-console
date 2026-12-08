# MERGE_ROUND_2 — round 2 and the dungeon into one branch, the owner's nine decisions, the language adopted

Round 2 (2026-12-08 11:4x → 13:xx LA) closed six stages on branches from `claude/play-3` (at 26d79826, MERGE_ROUND_1
Part 1; play-3 itself went on to aa8ad1aa — code f214d0b1 — with Parts 2–4 of that merge): **WIZARD_POLISH_1**
(`claude/wizard-polish-1`, code c1e3f468), **MAPS_2** (`claude/maps-2`, code 58859b2b), **SHADER_DIET_2**
(`claude/shader-diet-2`, 3d60c448), **TOWN_SEED_1** (`claude/town-seed-1`, 1a5e8fb1),
**PICTURE_COMPOSER_1** (`claude/picture-composer-1`, fc273916) and **DUNGEON_1** (`claude/dungeon-1`, 1925f96a, from
play-3 at aa8ad1aa; the map on canvas, ten small hooks, one migration). Final commits as of 12-08 14:4x LA: wizard
df1119af · maps 44050075 · shader-diet-2 258c2b91 · town 1a5e8fb1 · composer fc273916 · dungeon 1925f96a; play-3 at
20230632. IMAGE_MODELS_PROBE_1 is a measuring stage with no product code and is **not** merged — but its findings are
decisions 11–12 below. **WORLD_1 is still running and is not in this merge**: it lands on play-4 afterwards in its own
short step (new files only); Part 1 item 6a is withdrawn. Read the six reports whole first (`docs/runs/<stage>-report.md` on
each branch, and `docs/runs/merge-round-1-report.md` on play-3), then `docs/stages/PLAY_2_FIX_LIST.md` §J–§K on
`origin/claude/handoff`. The owner answered every «Needs the owner» list in the planner's room on 12-08 13:00 («везде
да»); his decisions are Part 2 below. His game stops at turn 9 and resumes on this stage's branch; after it, a model
plays fifty turns (PLAYTEST_MODEL_1) and then the party goes down into the mines.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Fable 5.2 if the session offers it — else Opus 5.5, and
the report says which**; ultracode off; **set the autocompact threshold to the maximum before the first message**),
branch **`claude/play-4` from `origin/claude/play-3`** (f214d0b1 or later). Report `docs/runs/merge-round-2-report.md`;
progress `-progress.md`. English, briefly. Nothing to `main`; no force-push; no rewriting pushed commits. **Ceiling $5**
— $0 for Parts 1, 2 and the gates except decision 11's three proofs (≤ $0.5 on fal); Part 3 through **OpenRouter pinned** (`allow_fallbacks: false`), keys by name,
never printed; 402 stops the part; a refusal quoted verbatim; every app, build, test and browser process with `APP_*`
and `*_KEY` removed; `.env.local` never written; synthetic fixtures only. The «Needs the owner» list at the end is
answered in the planner's room: write it and stop.

## Part 1 — the merge ($0)
Merge in this order, each followed by typecheck and the merged stage's own check; resolve by keeping both behaviours.
1. `origin/claude/shader-diet-2` — the shader files, `passes.ts`, `gl-check.mjs`, tests. play-3 after 26d79826 did
   not touch the shaders; `DEV_STATUS.md` will conflict (keep both sections). Check: `tests/shader-diet-2.test.mjs`
   and `gl-check --compare origin/claude/play-3` read back the stored hashes, 0 pixels over 8/255.
2. `origin/claude/maps-2` — the pins pass, discs and kind tokens, things in sight, two migrations. Expected:
   `tests/stage4-dossier.test.mjs` size-ceiling lines (keep the higher of the two sides); item 12's layer-1 sentence
   is identical on both sides. Check: `scripts/maps-2/check.mjs` 24/24.
3. `origin/claude/wizard-polish-1` — the wizard, the sheet, the face chip, the journal seed, two migrations. Expected:
   the ordered-migrations test (four additive migrations now arrive — see Part 4 — in date order), source-pinning
   tests. Check: the three wizard-polish checks 27/27, 15/15, 17/17.
4. `origin/claude/town-seed-1` — the town seed, the plan, the painter. Expected: `gameplay-service.ts` hooks beside
   MAPS_2's and WIZARD_POLISH_1's; the Town tab's renderer beside MAPS_2's discs (a seeded town draws its plan *and*
   MAPS_2's discs, no walker). Check: `scripts/town-seed-1/check.mjs` 29/29 and the painted hover-and-look 37/37.
5. `origin/claude/picture-composer-1` — the composer panel. Check: its headless check 24/24.
6. `origin/claude/dungeon-1` — new files under `src/lib/live2d/dungeon/` and `src/components/live2d/dungeon/`, the
   few named hooks. Check: its Part 4 counts.
7. After all six: `scripts/views-1/check.mjs` 46/46, `scripts/engine/fix-play-1-check.mjs` 10/10, the
   MERGE_ROUND_1 tests, MERGE_PLAY_2 town 11/11; MERGE_PLAY_2B's two hover lines updated to expect the square (decision
   6). Then the full suite.

## Part 2 — the owner's decisions ($0, with tests)
Answered 12-08 13:00, all «yes»:
1. **The language: adopt (e).** The lean layer (`docs/runs/merge-round-1/language/` — the ≈ 60 words that replaced
   the register and voice blocks in variant e) becomes layer-1's text, EN and RU, in place of the register and voice
   blocks; **and speech is dropped from the Character Model** (b′'s finding: the fragments live in the profile's
   speech text). The owner's exemplar (FIX_PLAY_1 item 7) stays as the one example. Pin both with a test that reads
   the built prompt.
2. **«Roll first, then tell»** keeps the refusal as its mechanism for now; no change here (DM_PROMPT_DIET_1 takes the
   structural fix).
3. **A sound with a direction** stays on the things-in-sight list and the map, drawn as *heard* — a different mark
   (a sound glyph, no body, the bearing as a short arc), never as a seen thing; the DM's schema gains `kind: sound`.
4. **The journal seed pins all its entries** — as is.
5. **Kind tokens** only while the pictures autopilot is on with fal, $0.022 a kind — as is. The pins pass at $0.0004
   a painting after every painting and repaint — as is.
6. **MERGE_PLAY_2B's screen check** expects the hover square now (VIEWS_1 Part 5) — update its two lines.
7. **Names in prose link by any word of the name**, not the first only («Ilsa» links «Landlady Ilsa»; the face chip's
   rule already does this — use the same matcher). A test with the three cases of the report.
8. **«Combine»** in WIZARD_POLISH_1's synthetic Greywater fixture and its recorded runs is replaced by an invented
   word (the fixture, the two seed records, the lead-turn records, the screenshot's caption if it names it).
9. **The show's launcher** passes `--use-angle=vulkan` where the app is started for the show (if the repository has
   no launcher, write `docs/SHOW.md` with the one line and the reason: the hotfix's table, every program under 2 s on
   Vulkan).
10. **Eight migrations** travel with the branch, additive, in date order (Part 4 lists them).

Answered 12-08 14:4x on the three reports of the afternoon (IMAGE_MODELS_PROBE_1, DUNGEON_1, TOWN_SEED_1 — read
whole on their branches first):
11. **The painter changes.** Scenes and maps: **Seedream 5.5 over the sketch** (fal `bytedance/seedream/v5.5/edit`
    with the sketch and the style picture as references — the probe's Part A recipe, `scripts/eval/image-models/` on
    its branch), in place of GPT 2.5 Sunburst, which stays as the fallback when fal is off; the seeded town's painting
    (TOWN_SEED_1 Part 3) the same model over the plan, under the same drift check (a stop moved > 2 cells fails) in
    place of Z-Image Turbo; the token cutter (MAPS_2 kind tokens, PICTURE_COMPOSER cut-outs where it cuts) **Nano
    Banana 3** (`google/nano-banana-3`, transparent) in place of FLUX.2 klein. fal's licence line quoted before the
    first call of each; the ledger prices references per megapixel as fal bills (PICTURE_COMPOSER_1's ask). One
    paid proof per path, ≤ $0.5 in all: a scene, a town, a token — the pictures in the report.
12. **The dungeon is painted in play** with that painter (Seedream over DUNGEON_1's own sketch, ~$0.03 a room in
    place of Nano Pro's $0.15), on by default, and **its cost counts toward the daily pictures cap** (DUNGEON_1's
    known limit).
13. **Saves and timelines carry the dungeon state** (levels, exploration, the party's level) — DUNGEON_1's first
    known limit; loading a save in a mine restores its fog. If this is more than a day's work, do the save side and
    report the rest.
14. **A place lights as «named» on a unique short name**: TOWN_SEED_1's (b) + (c) — the kind word is not required
    («Gull Rock» names «Gull Rock Lighthouse»), and a capitalised short form that names exactly one place of the town
    lights it («the Rock»). A test with the proof's three lines.
15. **Seeded «heard of» places are drawn at once** (what any resident knows) — as TOWN_SEED_1 read it; no change.
16. **The viaduct kind** takes the rail crossing's lot (TOWN_SEED_1's small fix).

## Part 3 — the language finished (≤ $1.5)
11. **(f) on t1, t2 and t5** (the three turns the cap cut), same harness, same Haiku scoring (`fix-play-1-score.mjs`,
    pass 3's rubric), rows added to MERGE_ROUND_1's table so (e) and (f) stand on four turns each. ≈ $0.8.
12. **(e) as adopted, on the merged branch**: t1, t2, t5 and tc once more on play-4 with speech out of the Character
    Model — the row that the game will actually run on. ≈ $0.6. The table's reading in six lines: does the adopted
    layer hold (e)'s numbers with b′'s fragments gone?

## Part 4 — proof and gates ($0)
13. Typecheck, zero-warning lint, build, the full suite (count), every stage check listed in Part 1 on the final
    commit; `gl-check --compare origin/claude/play-3` on the final commit (hashes stored, 0 over 8/255).
14. Screenshots at 1440 × 900 on the final commit: the Map tab with pins and things in sight, the Town tab of a
    seeded town with discs, the Scene tab, the Story layout with face chips, the wizard's hero step, the fight, the
    dungeon level with its fog. `docs/runs/merge-round-2/screens/`.
15. **The migrations for the owner's database**, in order, each additive:
    `202612080911_views_1_opening_batch.sql`, `202612090101_fix_play_1_card_lines.sql`,
    `202612090201_maps_2_kind_tokens.sql`, `202612090201_wizard_polish_1_focus.sql`,
    `202612090202_wizard_polish_1_journal_seed.sql`, `202612090211_maps_2_things_in_sight.sql`,
    `202612090231_dungeon_1_levels.sql`, `202612100301_town_seed_1_opening_seed.sql`, plus any decision 13 adds —
    the report lists the final set and the ordered-migrations test pins it.
16. `DEV_STATUS.md` rewritten for play-4: what the branch holds, the six migrations, the show line.

## Part 5 — the report
The five lines (branch and final commit; pass/fail per part; the cost ledger; the suite count; the model that wrote
the stage), the merge's conflicts and how each was resolved, Part 3's table and reading, the screenshots, «Needs the
owner» — the migrations and anything left unreconciled — then stop.

## Launch prompt
Read `docs/stages/MERGE_ROUND_2.md` and `docs/CLOUD.md` on `origin/claude/handoff`, then the six reports on their
branches (`docs/runs/<stage>-report.md`: wizard-polish-1 df1119af, maps-2 44050075, shader-diet-2 258c2b91,
town-seed-1 1a5e8fb1, picture-composer-1 fc273916, dungeon-1 1925f96a), `docs/runs/merge-round-1-report.md` on
`origin/claude/play-3` and `docs/runs/image-models-probe-1-report.md` on `origin/claude/image-models-probe-1`, whole.
Branch `claude/play-4` from `origin/claude/play-3`. Part 1 in the order written, each merge followed by its stage's
check; Part 2's sixteen decisions with tests (the painter change with its three paid proofs ≤ $0.5); Part 3 through
OpenRouter pinned, ≤ $1.5; Part 4's gates, screenshots and the migrations list on the final commit; keys by name,
never printed; every other process with `APP_*` and `*_KEY` removed; synthetic fixtures only; nothing to main, no
force-push. WORLD_1 is not in this merge. Write `docs/runs/merge-round-2-report.md`; «Needs the owner» at the end —
then stop.
