# PLAYTEST_MODEL_1 — a model plays fifty turns on play-4 and says what it felt; CHECK_TURN_1 lands first

The owner (12-08 11:24): «отдельным тестом запустить туда модель как игрока и на ходах так 50, чтобы дал подробный
фидбек — как у нас в играх; оно часто интересные моменты находило, неочевидные». The branch is `claude/play-4` after
PLAY_4_LANDING_1 (WORLD_1 in, the save fault fixed, the water score fixed) with CHECK_TURN_1 (`claude/check-turn-1`,
code 9592e0a8, report 303c62cd) merged in by this stage's Part 0. Everything of rounds 1 and 2 is on it: the Story
layout, the pins, the seeded towns, the dungeon with its fog, the lean layer, the turn that ends on the check. The
player is a model with a persona and a goal, **not told what is being tested**; the feel sits beside a Haiku tally.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, Fable 5.2 if offered — else Opus 5.5, and the report says
which; ultracode off; autocompact threshold to the maximum before the first message), **on `claude/play-4` itself**
from PLAY_4_LANDING_1's report commit (the planner names it at launch). Report `docs/runs/playtest-model-1-report.md`;
progress `-progress.md`; the player's notes and the transcript under `docs/runs/playtest-model-1/`. English, briefly.
Nothing to `main`; no force-push; no rewriting pushed commits. **Ceiling $16** (Part 0 $0; Part 1 ≈ $13: 50 DM
turns on Opus 5.5 through OpenRouter pinned, `allow_fallbacks: false`, and 50 player turns; Part 2 ≈ $1 Haiku; the
pictures autopilot **off** — this is a text playtest; a 402 stops the stage; a refusal quoted verbatim). Keys by name,
never printed; every process with `APP_*` and `*_KEY` removed except the one that calls; `.env.local` never written;
synthetic fixtures only — nothing of the owner's campaign.

## Part 0 — CHECK_TURN_1 lands ($0)
1. Merge `origin/claude/check-turn-1` (9592e0a8 + its document commits) into play-4. Expected: `tools.ts` (`ask_check`
   beside `world_page` and `dungeon`), `loop.ts`, `two-pass/runtime.ts`, `context.ts` (the council line beside WORLD_1's
   `world_*` note line), `lean-layer.ts` (the check lines beside the landing's text), `integration-saves` (the
   migration `202612110101_check_turn_1_ask.sql` in date order — eleventh), `stage4-dossier` (the tool count 19 → 20;
   the ceilings re-measured, margin ≈ 500), `DEV_STATUS.md`. Then CHECK_TURN_1's checks (its screens script 10/10, its
   tests) and the landing's (world 16/16, saves, water) on the merge.
2. **Three settings from the owner's reading of CHECK_TURN_1's report (12-08 20:4x):** (i) the rule's example
   «finding who tied a knot» comes out of the layer's line — it pulled t1's check a turn early; the examples stay the
   table's plain ones (a lie to a guard, a climb in the rain, reading a stranger's face); (ii) **the outcome half is
   one or two paragraphs** — F&F's «Response Length» block, the owner's «ходы меньше»; the asking half already is;
   (iii) the Ask card follows the campaign's setting on hidden DCs (a number the DM gave is shown only where the
   setting shows DCs on roll lines). A council turn («what should we do next?») ending on a two-way choice is right
   — no push toward a check there.

## Part 1 — fifty turns (≈ $13)
3. **The campaign:** synthetic, shaped like the owner's — a river port town (TOWN_SEED_1's port theme; the world
   sheet built by the landing's job so the Map has three levels), a clerk, a companion with a sheet and a voice, a
   boat, a mine within a day's walk with a DUNGEON_1 level laid (the planner's seed: the thing the party wants is down
   there); the DM Opus 5.5 at the campaign's depth, the round-2 layer as it stands on play-4 after Part 0. The
   app's own loop through the sandbox (port 3100), not a harness that bypasses it — the player's lines go in as a
   player's do; `ask_check` answered by the script clicking Roll (the server rolls).
4. **The player:** Opus 5.5 with a persona (a name, a want, two habits) and one goal the DM does not know verbatim;
   told only: *play as a player would, one action or one line a turn; after every turn write three lines in a side
   file — what you noticed, what did not match what you were told before, what you would have wanted the DM to do
   differently — and say nothing of it in the game.* Not told the ten items of §J, not told the language lines. Fifty
   turns, at least one fight (the mine or the quay — the DM's call; if forty turns pass without one, the script's
   player heads for the mine) and at least one dungeon level walked with the fog.
5. **A second run with Astra** for the contrast — the planner's second voice, at the same persona and goal, **if the
   ceiling allows after run 1** (≈ $6 more at Opus prices; if not, say so and stop at one run).
6. Every turn's transcript, the player's side file, the card lines, the checks asked and rolled, the records' diffs,
   the cost per turn, in `docs/runs/playtest-model-1/`.

## Part 2 — the tally beside the feel (≈ $1)
7. Haiku 5.5, pass 3's rubric with the intensifier column, on every DM turn: the eight language lines; and the ten
   items of §J (the hero decided for; the record that moved without being told; the card line missing; the thing
   that appeared and acted; the roll told before its result; the companion's one voice; the chip; the journal's
   thread; the «named» place; the sound heard not seen) counted per turn from the transcript and the records. Then
   the **player's own closing feedback**, asked once at the end: *what was good, what was wrong, what would you change
   first; the five moments that stayed with you* — unprompted by the items.
8. The two side by side: where the player's notes and the tally agree, where the player felt something the tally has
   no column for (these are the owner's «неочевидные моменты» — list them first), where the tally counts something
   the player never noticed.

## Part 3 — the report
9. The five lines; Part 0's merge and the three settings; the campaign's shape and the player's persona; the
   fifty turns in a table (turn · what the player did · check asked? rolled? · fight? · level? · the player's note in
   one line · the tally's flags); the player's closing feedback whole; the tally's totals against MERGE_ROUND_2's
   rows; the moments with no column, first; the cost; «Needs the owner» — then stop.

## Launch prompt
(The planner fills the landing's report commit at launch.)
Read `docs/stages/PLAYTEST_MODEL_1.md` and `docs/CLOUD.md` on `origin/claude/handoff`; `docs/stages/PLAY_2_FIX_LIST.md`
§J and §L there; `docs/runs/play-4-landing-1-report.md` and `docs/runs/merge-round-2-report.md` on
`origin/claude/play-4` and `docs/runs/check-turn-1-report.md` on `origin/claude/check-turn-1`, whole. Work on
`claude/play-4` from `<commit>` — no new branch. Part 0 the merge of `origin/claude/check-turn-1` (9592e0a8) and the
three settings; Part 1 fifty turns through the app's own loop on the sandbox, the pictures autopilot off, the player
model told only to play and keep its side file; Part 2 the Haiku tally and the player's closing feedback; Part 3 the
report. Ceiling $16; OpenRouter pinned to Anthropic; keys by name, never printed; every other process with `APP_*`
and `*_KEY` removed; synthetic fixtures only; nothing to main, no force-push. Write
`docs/runs/playtest-model-1-report.md`; «Needs the owner» at the end — then stop.
