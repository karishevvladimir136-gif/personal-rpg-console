# MERGE_ROUND_3 — loot, leveling and the fight into one branch; the seams joined; the «this turn» card; the owner's decisions

Round 3 (2026-12-08 23:5x → 12-09 03:02 LA) closed three stages on branches from `claude/play-4` and two on play-4
itself: **LOOT_1** (`claude/loot-1`, from 0de15822; final b2d5b940), **LEVELING_1** (`claude/leveling-1`, from
1e0bb61c; final 62793d4b), **FIGHT_FEEL_1** (`claude/fight-feel-1`, from 1e0bb61c; final 02fff266), and on play-4
**PLAYTEST_MODEL_1** (48 turns, dae01455) and **PLAY_4_FIXES_2** (b4e47a66, play-4's head). Read the five reports whole
first (`docs/runs/<stage>-report.md` on each branch; the playtest's and FIXES_2's on play-4), then
`docs/stages/PLAY_2_FIX_LIST.md` §K-add 10–16 and §K-close 5–7 on `origin/claude/handoff`. The owner's decisions on
the five «Needs the owner» lists are Part 2. After this branch: DM_PROMPT_DIET_1 and the chaos run on it; then the
owner's own game — the two heroes go into the mine.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Fable 5.2 if the session offers it — else Opus 5.5, and
the report says which**; ultracode off; **set the autocompact threshold to the maximum before the first message**),
branch **`claude/play-5` from `origin/claude/play-4`** (b4e47a66 or later). Report `docs/runs/merge-round-3-report.md`;
progress `-progress.md`. English, briefly. Nothing to `main`; no force-push; no rewriting pushed commits. **Ceiling
$12**: Parts 1, 2, 4 and 6 at $0; Part 3 (the live fights and the language turns FIGHT_FEEL_1 could not play) ≤ $5;
Part 5 (the card and the search, live) ≤ $4; the rest is margin. Every paid call through **OpenRouter pinned**
(`provider: { order: ["anthropic"], allow_fallbacks: false }`), keys by name, never printed; the OpenRouter credit was
topped up on 12-09 11:06 — read it free before the first paid call and write the number in the progress file; a 402
stops the part; a refusal quoted verbatim; every app, build, test and browser process with `APP_*` and `*_KEY`
removed except the one that pays; `.env.local` never written; synthetic fixtures only. The «Needs the owner» list at
the end is answered in the planner's room: write it and stop.

## Part 1 — the merge ($0)

Merge in this order, each followed by typecheck and the merged stage's own check; resolve by keeping both behaviours.

1. **`origin/claude/loot-1`.** Before the merge commit, **rename its migration** `202612120101_loot_1_ledger.sql` →
   `202612120102_loot_1_ledger.sql` (`git mv`; the rewind's `202612120101` is already applied in the sandbox and stays).
   Expected conflicts: `DEV_STATUS.md` (keep both sections), the pinned migration lists (`tests/check-turn-1.test.mjs`,
   `tests/integration-saves.test.mjs`), `stage4-dossier`'s tool count and ceilings. Check: LOOT_1's walk (17 seeded,
   17 found) and `tests/loot-1*.test.mjs`.
2. **`origin/claude/leveling-1`.** Rename its migration `202612120101_leveling_1_public_turn.sql` →
   `202612120103_leveling_1_public_turn.sql`. Each stage wraps `runtime_public_turn` under its own name, so the order
   101 → 102 → 103 is safe. Expected: `tools.ts` (combat's hp rows gain `cr`, `homebrew`, `attack`, `dpr`, `deliberate`),
   `execute.ts` (the `level` case, the budget check at `combat start`, XP at `combat end`), `loop.ts` and
   `two-pass/runtime.ts` (the card's answer before the DM speaks; the bar at turn end), `context.ts`, the public-turn
   contracts. Check: `scripts/leveling/leveling-1-proof.mjs` (26 turns) and its tests.
3. **`origin/claude/fight-feel-1`.** Expected: `execute.ts` (the four tools wrapped in `withFight` beside leveling's
   combat hooks — **both run**: leveling's budget check first, then the fight's contour), `tools.ts` (the hp row's
   fields from both stages; FIGHT_FEEL_1 moved its new fields before `kind` — keep that order and add leveling's after),
   `lean-layer.ts` (the fight lines beside FIXES_2's two lines), `context.ts` (`fightPart` beside the leveling block
   and the loot notes), `options.ts`. Check: `scripts/fight/fight-feel-1-scripted.mjs` (eight fights, the same counts)
   and `tests/fight-feel-1-loop.test.mjs` (12).
4. **The pinned numbers**, once, after all three: the tool count (20 → **22**: `loot` and `level`; the plan's cap of 20
   counts *strict* tools, and neither is strict — note the number in the report), `stage4-dossier`'s ceilings
   re-measured on the merged toolset, the ordered-migrations list (fourteen on play-4 + 102 + 103 = **sixteen** since
   the play-3 base), `dm-arch-two-pass`'s writer tools.
5. **The migration versions, as a test:** no two files share a version; none is below play-2b's last
   (`202612080901_merge_play_2b_choice.sql`, the owner's last play branch); the list the test pins is the list on disk.
6. After all three: the full suite, typecheck, lint, build; then PLAY_4_LANDING_1 Part 5's table of stage checks
   (MAPS_2 24/24, wizard 27/27, sheet 15/15, face chip 17/17, TOWN_SEED_1 29/29 and 37/37, composer 24/24, VIEWS_1
   46/46, FIX_PLAY_1 10/10, MERGE_PLAY_2 town 11/11, WORLD_1 16/16, CHECK_TURN_1 screens 10/10, FIXES_2 screens 8/8).

## Part 2 — the seams and the owner's decisions ($0, with tests)

**The seams** (each stage left one function for the other):
1. **Loot ← leveling.** `src/lib/loot/budget.ts`'s «owed by XP» reads `lootOwedLevel(source)` from
   `src/lib/leveling/progress.ts` (10.5 = halfway from 10 to 11) wherever a 5e sheet has a level; the per-level step
   stays the fallback for other systems. Test: the proof's owed ladder (1 → 1.08 → … → 3.007) now drives LOOT_1's
   «owed» on the mine.
2. **Fight ← leveling.** `fightBand(...)` in `src/lib/fight/band.ts` is filled from `src/lib/leveling/bands.ts`: the
   place's own band (the villain's keep stays level 10), the first-visit lock for a planned range, the deadly factor
   from `lv_state`, and the rest's danger from the band (a dungeon level rolls; a wild band rolls; a town does not).
   LEVELING_1's own check at `combat start` and FIGHT_FEEL_1's refusal are **one check**: one rating, one refusal, one
   `deliberate`. Test: the ossuary fight (deadly, `deliberate`) and the port scuffle (low) rate the same through both.
3. **Fight → loot.** A foe's gear (`src/lib/loot/foe-gear.ts`) and the fight's stat block (`src/lib/fight/stat-block.ts`)
   read the same block: the weapon the contour fights with is the weapon on the body. Test: the crossbowman's crossbow.
4. **Leveling → fight XP → loot owed.** `combat end` gives the fight's XP (leveling), the bar moves, loot's owed share
   moves with it on the next seeding. One scripted fight shows all three numbers moving.
5. **Saves carry the loot ledger** (LOOT_1 «Needs the owner» 3): a small additive migration like
   `202612100401_merge_round_2_dungeon_saves.sql`, version `202612120104_merge_round_3_loot_saves.sql`; loading a save
   restores the ledger as it was. Test: seed → take a thing → save → take another → load → the second is back in place.
6. **The old modules named and retired** (K-add 15): `src/lib/progression/`, `src/lib/adventure-loot/` and
   `src/lib/commerce/` belong to the older Astra loop (LEVELING_1 Part 1 says so for progression). Nothing is deleted;
   a line at the head of each README says the DM loop's loot and leveling are `src/lib/loot/` and `src/lib/leveling/`,
   and `DEV_STATUS.md` says the same. If the DM loop still imports anything from them beyond `settlement-core`, the
   report names it.

**The owner's decisions** (12-09 11:09, «поддерживаю везде» on the planner's recommendations; items 7–10 are his word):
7. **Leveling:** the cap **20** (the owner, 12-09 11:09: a cap is a number in the record; the DM's budget and the
   bands hold the balance, not a ceiling); the pace **as built** (30 / 40 / 70 / 80, then 100, 120 past 10); hit points
   at a level-up **rolled on the card, a 1 rerolled once**; `level` accepted as a tool (see Part 1 item 4).
8. **Loot — the find is laid out before the DM writes** (LOOT_1's (c)). When the player's line is a search (the
   `ask_check` → Roll → outcome path, or a plain search with no check), the server runs `loot search` for the place,
   node or foe **before the DM's first word** and hands the result into the outcome turn's input, the way CHECK_TURN_1
   hands the roll: «Found here: Undertow, a longsword; a hoard; …». The told guard then has something to check against
   the narration and stays; the «Narrate those things now» note stays for the case the DM still writes past it. The
   pace stays **generous**; no Settings control yet.
9. **Fight:** **Saves** by default, Heroic by choice; the wipe chip as built (it may show while a lone hero's death
   saves still run); deadly factor **1.5**; the killing blow asked **only on a significant foe**; goblins, kobolds,
   bandits, thieves **want the purse** by default; a DEX-led melee creature **strikes from hiding** (Ammann); a
   companion's third failed death save writes «dead» **everywhere the combat tool is called**, not only inside a fight
   hook; a rest's danger outside a dungeon comes from the band (seam 2) — no flat 1-in-6.
10. **FIXES_2:** the DC number shown on the card in 5e campaigns (built); the purse on the panel and on every money
    line (built); **after a take-back the DM's out-of-game answer is carried over** as one line on the restored
    timeline («Taken back: the night march up the Pit Road» — the DM's own words), so the feed shows what was undone.
11. **The 409** on the playtest's campaign (the out-of-game question; the take-back and «Agreed at the table» run
    through it). The sandbox that held that campaign is gone with its container. Rebuild the case: a campaign made
    through the wizard routes, 20+ turns, one rewind, one dungeon level entered (`scripts/playtest-model-1/campaign.mjs`
    and the transcript lay it at $0 with the scripted DM), then the out-of-game question. If it answers 409, fix the
    claim (`requireClaimTimeline` / `requireSourceTimeline` in `runTurn`: the claim of an out-of-game turn must return
    its source with the timeline fence) and pin it. If it does not reproduce, say so with the exact steps tried; the
    owner's game will tell.

## Part 3 — FIGHT_FEEL_1's live fights and language turns (≤ $5)

What FIGHT_FEEL_1 built and could not play (its «Needs the owner» 1; the credit is topped up):
1. The three live fights on the merged branch, Opus 5.5 writer + bookkeeper through OpenRouter pinned, with the
   stage's own harness and door: `scripts/fight/fight-feel-1-live.mjs` — `--fight scavengers --cap 1.2`, `--fight boss
   --cap 1.4`, `--fight loss --cap 1.1`, each in its own process with `FIGHT_FEEL_1_LEDGER=docs/runs/merge-round-3/fight/ledger.jsonl`,
   `FIGHT_FEEL_1_CEILING_USD=4`. Now with leveling merged, the band comes from the place (seam 2) and the loot on the
   bodies from the ledger (seam 3) — note both in the records.
2. **The reading against the Beregost exemplar** (`docs/runs/session2-owner-notes.md` items 60–65; FIGHT_FEEL_1's
   report names the bar): per fight — did a foe with a plan keep a backup; did it hit to kill and finish the fallen;
   did it withdraw when the odds turned; did the boss's telegraph land and the pause get answered; was the killing
   blow asked; was a death told as a scene; did the DM take the contour's line or overrule it with a reason. The
   counts from the same counters as the scripted fights, and the narration quoted where it shows the line taken or
   not.
3. The four language turns (t1 / t2 / t5 / tc, variant `ea`, `scripts/eval/fix-play-1-language.mjs`, scored by
   `fix-play-1-score.mjs`, ≈ $1) on the merged layer — FIXES_2's two lines and FIGHT_FEEL_1's fight lines together.
   FIXES_2's one pass gave 4 and 4 on t1/t2 at 266 and 224 words; this is the four-turn reading. Form, words, fragments,
   dialect, second person; the mass of the layer in tokens beside it.

## Part 4 — the «this turn» card ($0 in code; its live turns are Part 5)

Today each module puts its hint in its own block, and the DM reads them at equal weight; this round adds three more
(loot owed, the level-up moment, the fight's contour). One small deterministic assembler, no new agent:
1. **A hint queue** in `src/lib/gameplay/dm-loop/turn-card.ts`: every module that wants the DM's attention this turn
   hands one line with a **priority** and an **age** (turns waiting). Sources now: a deadline running out (the facts
   the journal and the owner's pins hold with a date), a portent already due (`fronts.ts`), the fight's contour while a
   fight is on (`fight/context-part.ts`), loot owed and a HELD thing with story left (`loot/context-part.ts`), the
   level-up moment and a band's foreshadow line (`leveling/context-part.ts`), the attention ledger's oldest thread,
   the variety counter, a quotable flag, a due plan.
2. **Four tiers, top down:** (1) what breaks a promise if unsaid — a deadline today, a portent late; (2) what is
   happening now — the fight's contour; (3) what the player is owed — loot owed, the level-up; (4) the rest, by age.
   Within a tier, the older first. **At most three lines a turn**; what did not fit waits and ages, and age raises it
   one tier after three turns waiting.
3. **One card at the tail of the context**, last before the player's input, headed «This turn», three lines at most,
   ≤ 120 tokens; the modules' own blocks for those hints are **removed** from the context (each module keeps its
   records and its tool; only its hint moves to the card). The fight block's *facts* (positions, HP, the one line per
   foe) stay where they are — the card carries the contour's one-line hint, not the table. Measure the context before
   and after on the playtest's turn 39 and on the mine's first fight turn; the report gives both numbers.
4. Tests: the ranking (a deadline beats a contour beats owed loot beats a thread), the cap of three, the ageing, a
   turn with nothing to say (no card), and that no module's hint reaches the context twice.

## Part 5 — live proof of the card and the search ($0 scripted; ≤ $4 live)

1. **Scripted, $0:** the playtest's campaign rebuilt on PGlite (FIXES_2's way), turns 30–39 replayed with the scripted
   DM: the card's lines per turn, which tier won, what waited. Expected: the mooring deadline on the card from the
   turn it is within a day; nothing on quiet turns.
2. **Live, ≤ $4, Opus 5.5 writer + bookkeeper, OpenRouter pinned:** four turns on the mine fixture (LOOT_1's Rowan and
   Corwin, DUNGEON_1's levels, leveling's bands): a search whose find is laid out before the DM writes (Part 2 item 8 —
   **does the DM now tell what was found, in the story, in its first paragraph?**); a turn with the card carrying a
   portent and loot owed (does the DM act on the top line?); the first fight turn with the contour on the card; a
   level-up card pressed in the mine. Records as the five stages kept them: narration, receipts, the card's lines, the
   context's token count, cost.

## Part 6 — the owner's path to the mine ($0)

1. **`docs/PLAY_PROMPT.md` rewritten in place** for `claude/play-5` and the mine: the branch, `sandbox-start.mjs` on
   the existing sandbox (its data kept; `supabase migration up --local` lands the pending migrations by itself), the
   DM settings for his game (Opus 5.5 writer + bookkeeper, high → extra high; Saves mode; the killing blow on; DCs
   shown; the pace generous), what to click to enter the mine, and the one line about flagging a turn (a note in the
   out-of-game question for now; the flag button is a later stage).
2. **The upgrade path tested exactly as his:** a PGlite database at play-2b's 103 migrations with a wizard-made campaign,
   a save and a 2D scene; then every later migration in file order (sixteen, plus Part 2 item 5's); then the campaign
   opens, the save loads, the dungeon and the ledger are there. One test, pinned.
3. `DEV_STATUS.md` rewritten for play-5: what the branch holds, the migrations in order, the two numbers from Part 4
   item 3, the show line. The report's «Needs the owner» lists any decision of Part 2 the session could not apply.

## Part 7 — the report

The five lines (branch and final commit; pass/fail per part; the cost ledger with the credit read before the first
paid call; the suite count; the model that wrote the stage), the merge's conflicts and how each was resolved, the
seams' tests, Part 3's reading against the Beregost bar with the quotes, Part 4's two context numbers, Part 5's four
turns, the migrations in order, the screenshots (the card on a mine turn; a find told; a level-up in the mine), «Needs
the owner» — then stop.

## Launch prompt
Read `docs/stages/MERGE_ROUND_3.md` and `docs/CLOUD.md` on `origin/claude/handoff`, then the five reports whole
(`docs/runs/loot-1-report.md` on `origin/claude/loot-1` b2d5b940, `docs/runs/leveling-1-report.md` on
`origin/claude/leveling-1` 62793d4b, `docs/runs/fight-feel-1-report.md` on `origin/claude/fight-feel-1` 02fff266,
`docs/runs/playtest-model-1-report.md` and `docs/runs/play-4-fixes-2-report.md` on `origin/claude/play-4` b4e47a66),
and `docs/stages/PLAY_2_FIX_LIST.md` §K-add 10–16, §K-close 5–7 on `origin/claude/handoff`. Branch `claude/play-5`
from `origin/claude/play-4`. Part 1 in the order written with the two migration renames before their merge commits;
Part 2's seams and the eleven decisions with tests; Part 3 through OpenRouter pinned, ≤ $5, the credit read free
first; Part 4's card; Part 5's scripted and live proof, ≤ $4; Part 6's play prompt and the upgrade-path test; keys by
name, never printed; every other process with `APP_*` and `*_KEY` removed; synthetic fixtures only; nothing to main,
no force-push. Write `docs/runs/merge-round-3-report.md`; «Needs the owner» at the end — then stop.
