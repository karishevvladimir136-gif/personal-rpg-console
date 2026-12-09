# MERGE_ROUND_2 — report (`claude/play-4`)

1. **Branch** `claude/play-4` from `origin/claude/play-3` (20230632). The final code is `d1b31f86`; this report and `DEV_STATUS.md` are in the commit after it. WORLD_1 is not in this branch.
2. **Parts:**
   - **Part 1 pass:** six merges in order, each followed by its stage's check. The exceptions are MERGE_PLAY_2B's SwiftShader timeouts (see Part 4).
   - **Part 2 pass:** all sixteen decisions. The town painter's proof fails its own water check (see «Needs the owner»).
   - **Part 3 pass within the cap:** (f) on its three turns. (e) as adopted on two of its four turns; the cap cut t5 and tc.
   - **Part 4 pass.**
3. **Cost: $1.657479 of the $5 ceiling.**
   - Painter proofs (fal): $0.159275 of $0.50.
   - Part 3 (OpenRouter pinned to Anthropic, no fallbacks): $1.498204 of $1.50.
   - Everything else: $0.
4. **Full suite:** 3,526 passed, 0 failed, 28 skipped (3,554) on d1b31f86.
5. **Model:** Opus 5.5 wrote the stage (Fable 5.2 was not offered).

## Part 1 — the merges and their conflicts

Every conflict was resolved by keeping both behaviours. Where both sides edited one line, the merged line does both.

| # | Merge | Conflicts and how each was resolved | Its check on the merge |
|---|---|---|---|
| 1 | SHADER_DIET_2 (258c2b91) | None. | `tests/shader-diet-2.test.mjs` 15/15; gl-check vs play-3: same pixels |
| 2 | MAPS_2 (44050075) | **DEV_STATUS:** both sections kept.<br>**`roles.ts` / `roles-ru.ts`:** MAPS_2's things-in-sight line added beside play-3's map-records line, which is identical on both sides.<br>**`region-renderer.ts`:** SHADER_DIET_2's passes and `put()` setter kept; MAPS_2's «figure» flag (no town walker) carried into the setter. The walker pin in `tests/maps-2-tokens.test.mjs` now reads the setter (a276dc42). | `scripts/maps-2/check.mjs` 24/24 |
| 3 | WIZARD_POLISH_1 (df1119af) | **DEV_STATUS, `roles.ts` / `roles-ru.ts`:** both sides kept.<br>**`tests/integration-saves.test.mjs`:** both stages' migrations in date order. | wizard 27/27, sheet 15/15, face chip 17/17 |
| 4 | TOWN_SEED_1 (1a5e8fb1) | **`bootstrap-service.ts`, `adventure-bootstrap.ts`:** the opening's town seed hook beside the wizard's journal seed hook.<br>**`region-renderer.ts`:** a seeded town draws its plan *and* MAPS_2's discs, in SHADER_DIET_2's passes.<br>**`paint-place.ts`:** both sides' imports.<br>**`astra-first-creation-review` test:** its module map stubs both seeds.<br>**`integration-saves`:** the migration list. | `scripts/town-seed-1/check.mjs` 29/29; painted 37/37 |
| 5 | PICTURE_COMPOSER_1 (fc273916) | **DEV_STATUS:** both sections kept.<br>**`visual-frame` route:** both new actions imported (compose, kind tokens).<br>**`story-rail.tsx`:** Story's tools carry MERGE_ROUND_1's save control *and* «Compose a picture».<br>**`play-surface.tsx`, `game-screen.tsx`:** both sides kept. | composer check 24/24 |
| 6 | DUNGEON_1 (1925f96a) | **`play-surface.tsx`:** the dungeon map when the party stands on a level; otherwise MAPS_2's place map with things in sight.<br>**`execute.ts`:** the fight takes the level's grid beside MAPS_2's stat-block kind.<br>**`loop.ts`:** TOWN_SEED_1's and DUNGEON_1's hooks both.<br>**`tools.ts`:** both imports.<br>**`integration-saves`:** the migration list.<br>**`stage4-dossier`:** the tool-schema ceilings. Both stages add schema, so «keep the higher side» was not enough: together they measure 16,902 / 15,529 tokens, and the ceilings are now 17,400 / 16,050 (margin ≈ 500, as before). | the dungeon tests pass (63/63); the 20-turn walk matches its report |
| 7 | After all six | **The views-1 check** counts the composed scene's off-page links per pass chain (13 passes are 13 links; 38b2488f).<br>**MERGE_PLAY_2B's two hover lines** expect the square (decision 6, 85cb34f9). | views-1 46/46, fix-play-1 10/10, MERGE_PLAY_2 town 11/11, the MERGE_ROUND_1 tests pass |

## Part 2 — the owner's sixteen decisions

| # | Decision | What changed (commit) | Test |
|---|---|---|---|
| 1 | Adopt (e); speech out of the Character Model | The lean layer (≈ 60 words, English byte for byte as measured, plus a Russian twin) replaces the register and voice blocks in layer 1. Character Models carry no speech. The «literary» switch still turns the register. The old layer can be reached only by the measurement harness (48b6dc3f). | `tests/merge-round-2.test.mjs` reads the built prompt |
| 2 | Roll first, then tell | No change. | — |
| 3 | A sound with a direction | `kind: sound` in the DM's schema and both prompt lines. On the map it is drawn as *heard*: open arcs turned toward the bearing, no body, «heard» on hover (235ec5fc). | `merge-round-2`, `maps-2-sight` |
| 4, 5 | Journal seed pins; kind tokens and pins pass | No change. | — |
| 6 | MERGE_PLAY_2B hover lines expect the square | Two lines (85cb34f9). | the check |
| 7 | Names link by any word of the name | One matcher in `link-names.ts`, shared with the face chip. For people only: «Ilsa» links «Landlady Ilsa», and a word two people share links neither (26556c9c). | the report's three cases |
| 8 | «Combine» → «Brassward» | The fixture, the preview sheet, the wizard check, the two seed records, the report quote. The three wizard and journal screenshots are re-shot (c0b98da5, 25500b00). | wizard and sheet checks |
| 9 | The show on Vulkan | `Start RPG Console.cmd` opens Edge with `--use-angle=vulkan` in its own profile; without Edge it opens the default browser as before (bd8a3943). | `tests/local-start.test.mjs` 8/8 |
| 10 | The migrations | Listed below. | the ordered-migrations test |
| 11 | The painters | Scenes, maps and patches are painted by Seedream 5.5 edit (the sketch, then the style picture); GPT Image 2.5 Sunburst is the fallback.<br>The seeded town is painted by Seedream under the drift check, now in the app.<br>Kind tokens are cut by Nano Banana 3 as transparent PNGs.<br>The ledger and the composer's label price references as fal bills them (73109d1b, f22dafaa, 955a2334). | `tests/merge-round-2-painter.test.mjs` 7/7 |
| 12 | The dungeon painted in play | On by default when the fal key is set (`RPG_DUNGEON_PAINT=0` turns it off). About $0.042 a level painting, counted in the daily pictures cap; a spent cap refuses it. | painter test (PGlite) |
| 13 | Saves carry the dungeon | A save names each level's version and exploration version. Load and timeline switch write them back, so a load in a mine restores its fog. This also fixes loads that failed in any campaign with a level since `dungeon_1_levels` (a235eb00). | `tests/merge-round-2-dungeon-saves.test.mjs` 4/4 |
| 14 | «Named» on a unique short name | The kind word is not needed («Gull Rock» names «Gull Rock Lighthouse»). A capitalised short form that names one place of the town lights it («the Rock»). Sentence-start capitals do not count (1e727499). | the proof's three lines plus negatives |
| 15 | Heard-of places drawn at once | No change. | — |
| 16 | The viaduct | `viaduct` is a place kind and takes the rail crossing's lot (38848967). | `merge-round-2` |

**The painter proofs (decision 11), $0.159275 of $0.50.** Inputs are synthetic; fal's licence lines are quoted before each first call in [`painter/NOTICE.md`](merge-round-2/painter/NOTICE.md).

| Path | Model | Cost | Result |
|---|---|---|---|
| Scene (the inn sketch) | Seedream 5.5 edit | $0.054 | [scene-inn-seedream.jpg](merge-round-2/painter/scene-inn-seedream.jpg) |
| Seeded town (the port's plan) | Seedream 5.5 edit | $0.054 | [town-port-seedream.jpg](merge-round-2/painter/town-port-seedream.jpg) over [its plan](merge-round-2/painter/town-port-plan.jpg). **The drift check fails it:** no stop moved (worst 1.9 cells), but water IoU is 0.431, under 0.6. The app would refuse this painting and keep the plan. |
| Token (a canal wolf) | Nano Banana 3 edit | $0.051275 | [token-canal-wolf.png](merge-round-2/painter/token-canal-wolf.png), transparent PNG |

## Part 3 — the language, finished

(f) on t1, t2 and t5 was run on play-3 (where (f) was measured). (e) as adopted was run on play-4. Both were scored by Haiku with pass 3's rubric. The rows are added to MERGE_ROUND_1's table: [`table.md`](merge-round-2/table.md), [`readability-vs-mass.svg`](merge-round-2/readability-vs-mass.svg). The guard stopped (e adopted) t5 and tc at the $1.5 cap.

| Variant | Turns | Mass before the story (tokens) | Layer 1 | Mean form 0–10 | Mean sentence | Simple | Speech fragments own (Haiku) | Visual + / − | Words / turn | Told on roll turns |
|---|---|---|---|---|---|---|---|---|---|---|
| **e** (MERGE_ROUND_1) | 4 | 33,579 | 11,355 | **5.00** | 10.1 | 75 % | 2 (1) | +4 / −2 | 122 | 1 of 2 |
| **f** (now on four turns) | 4 | 33,590 | 11,366 | **4.75** | 10.9 | 73 % | 4 (4) | +15 / −5 | 215 | 2 of 3 |
| **e adopted** (play-4) | 2 | 37,488 (derived) | 11,884 | **5.50** | 12.7 | 78 % | 0 (0) | +6 / −1 | 72 | 1 of 2 |

Per turn:
- **f:** t1 6, t2 3, t5 4, tc 6. t2 ran to 438 words in headed sections, with 6 fragments.
- **e adopted:** t1 5 (e: 4), t2 6 (e: 5).

**The reading:**
1. (f) scores about the same as (e) at the same mass (4.75 against 5.00). It writes almost twice the words and the most imagery; its t2 is a 438-word report with headed sections.
2. On the two turns it ran, the adopted layer scored a point above (e) on the same turns (5 and 6 against 4 and 5). So far it holds (e)'s numbers.
3. b′'s fragments could not be tested: t1 and t2 have no speech in either (e) or (e adopted). The answer needs t5 and tc, which the cap cut (≈ $0.25 more).
4. The mass rose by about 3.9k tokens (33.6k → 37.5k). Almost all of it is the merged stages' tools: the dungeon tool, things in sight, the stat-block kind. Layer 1 grew by about 0.5k, from the stages' own lines; the lean layer itself is the same 60 words.
5. ea t2 never told a successful roll in its prose, the same «interface line» miss as e t2. Decision 2 keeps the refusal as the mechanism, so this stays until DM_PROMPT_DIET_1.
6. ea's mass is derived at $0 from (e)'s measured tokens per character, because the cap left nothing for a count. The derived whole is 42,363 against the 42,345 Opus counted on that call ([`mass.json`](merge-round-2/mass.json)).

**Paid calls** ([`merge-round-2-ledger-part3.json`](merge-round-2-ledger-part3.json), costs as OpenRouter billed them):
- **Opus 5.5:** 18 calls; 58 input, 134,930 cache-write, 657,110 cache-read and 34,243 output tokens; $1.491163.
- **Haiku 5.5:** 10 scoring calls; 13,218 input and 11,441 output tokens; $0.007041.
- **Refused by the guard:** 2 calls, $0.

## Part 4 — gates on the final code

| Gate | Result |
|---|---|
| `pnpm typecheck` | 0 errors |
| `pnpm lint` | 0 problems (zero warnings) |
| `pnpm build` | OK |
| `pnpm test` | 3,526 passed, 0 failed, 28 skipped (3,554) on d1b31f86. An earlier run on 955a2334 failed one test: the tracked-path scan found decision 9's sample path under `C:\Users`. d1b31f86 fixes it. |
| `gl-check --compare origin/claude/play-3` (SwiftShader) | All 9 programs **same pixels**: hashes read back as stored, 0 pixels over 8/255. Longest program on the D3D11 proxy: 5.1k tokens, under 2 s. |
| Stage checks (preview built from 955a2334, whose app source differs from the final code by one comment; isolated port, no `.env.local`, no keys) | MAPS_2 24/24 · MAPS_2 tokens (dry) OK · wizard 27/27 · sheet 15/15 · face chip 17/17 · TOWN_SEED_1 29/29 and painted 37/37 · composer 24/24 · views-1 46/46 · fix-play-1 10/10 · MERGE_PLAY_2 town 11/11 · MERGE_PLAY_2B: see below |

**MERGE_PLAY_2B under SwiftShader:**
- **Part 3 is 20/21 as written.** The grid split's Enter does send the sentence, but later than the check's 5 s wait. Play-3 is 21/21 as written; play-4 is 21/21 with a 90 s wait (scratch run, check unchanged).
- **Why:** SHADER_DIET_2's passes make each frame slower in software. The battle page's screenshot took 16 s on play-4 against 3 s on play-3.
- **Parts 1–2** time out on a click, **the same on play-3** (a 61 s click).

Two checks needed one line each on the final build (25500b00):
- The MAPS_2 and composer stand-ins now answer DUNGEON_1's new view request.
- The composer's price line now expects decision 11's klein price: $0.044 with three references, $0.017 before.

**Screenshots at 1440 × 900** ([`merge-round-2/screens/`](merge-round-2/screens/)):

| | |
|---|---|
| Map tab, pins and things in sight | ![](merge-round-2/screens/1-map-pins-in-sight-1440.png) |
| Town tab, a seeded town (the port's plan) with the hero's disc | ![](merge-round-2/screens/2-town-seeded-discs-1440.png) |
| Town tab, a painted town with the party's discs | ![](merge-round-2/screens/2b-town-painted-discs-1440.png) |
| Scene tab | ![](merge-round-2/screens/3-scene-1440.png) |
| Story layout with face chips | ![](merge-round-2/screens/4-story-face-chips-1440.png) |
| Wizard, the hero step | ![](merge-round-2/screens/5-wizard-hero-step-1440.png) |
| The fight | ![](merge-round-2/screens/6-fight-1440.png) |
| Dungeon level with its fog (lit, remembered, unknown) | ![](merge-round-2/screens/7-dungeon-fog-1440.png) |

**The migrations for the owner's database.** They run in this order; each is additive. `tests/integration-saves.test.mjs` pins the list.
1. `202612080911_views_1_opening_batch.sql` (already on play-3)
2. `202612090101_fix_play_1_card_lines.sql` (already on play-3)
3. `202612090201_maps_2_kind_tokens.sql`
4. `202612090201_wizard_polish_1_focus.sql`
5. `202612090202_wizard_polish_1_journal_seed.sql`
6. `202612090211_maps_2_things_in_sight.sql`
7. `202612090231_dungeon_1_levels.sql`
8. `202612100301_town_seed_1_opening_seed.sql`
9. `202612100401_merge_round_2_dungeon_saves.sql` (decision 13)

## Needs the owner

1. **The migrations.** Before play-4 runs on your database, take a fresh full dump; then the nine migrations above apply in order. Numbers 7 and 9 must land together: with 7 alone, loading a save fails in any campaign that has a dungeon level.
2. **Loading a save fails once a campaign has a 2D scene sheet.** The live2d scene tables (scenes, points of interest, battle maps) hold a foreign key to the place records, so the restore cannot clear the places. This was confirmed on PGlite on this branch and is not fixed here; it needs its own small stage. The key dates from October (`202610210200_live2d.sql`), so it is older than this branch. I did not check play-3; if it fails there too, loads in your 2D campaigns fail today.
3. **The town painter's water check** fails Seedream's town (water overlap 0.43 against the 0.6 floor; no stop moved). With the check as it is, every seeded town would keep its plan unpainted. Choose: loosen the water floor for Seedream, change the town prompt, or keep the plan.
4. **The dungeon is painted by default** whenever the fal key is set: about $0.042 per painting, counted in the daily cap. Say if you want it off by default.
5. **Part 3 is unfinished by $0.25:** (e adopted) on t5 and tc, the two turns with speech, would settle whether the fragments stay gone.
6. **How decision 1 was read:**
   - Your exemplar is the form scorer's anchor, not text in the prompt; the lean layer has no example, as (e) was measured.
   - The «literary» switch still turns the register.
   - The speech profiles block is off with the rest of the voice layer.
   - Speech is left out when the prompt is built, not when it is written. The DM's `note_character` still accepts a speech field and the database keeps it; the DM just never sees it again.
   - Private memory rows that quote a Character Model note carry its speech word for word, so they are left out of the prompt too. Anything else those rows held goes with them.
7. **Decision 7 links people only.** Places still link by their whole name.
8. **Decision 14 can light the wrong place:** a capitalised short form that one place happens to own («the Rock») lights it, even when the DM meant something else.
9. **Decision 16:** a town that has a viaduct place now puts it on the rail crossing, which can move a neighbouring lot.
10. **The show browser:** Edge opens in its own profile folder so that the Vulkan flag holds. The first time, sign in to anything you need there once.
11. **TOWN_SEED_1's «The Combine Office»** (in the four synthetic towns and their proof) was left as it is; decision 8 named WIZARD_POLISH_1's fixture only. Say if it should become «Brassward» too.
12. **Painter prices are partly guesses.**
    - fal's klein and flash pages say nothing about rounding megapixels, so they are counted high.
    - Nano Banana 3 bills by tokens, so its price before a call is an estimate. The ledger then records fal's billed units ($0.051275 for the token proof).
13. **MERGE_PLAY_2B's screen check can't be read under SwiftShader.**
    - Parts 1–2 time out on clicks, the same as on play-3.
    - Part 3 misses its 5 s window for the split's sentence (21/21 with a longer wait).
    - The software renderer draws play-4's battle about 5× slower than play-3's (16 s against 3 s per screenshot). On your GPU this should not show; a glance at the fight's smoothness on Vulkan would confirm it.
