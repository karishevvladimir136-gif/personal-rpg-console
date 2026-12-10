# CHAOS_RUN_1 — a model plays the maniac: fifteen turns of pure chaos, and the losing fight seen live

The owner, 12-09 00:21: «рубит всё подряд — в смысле вообще всё и всех с начала. игрок-маньяк такой. пьюр хаос.» One
persona found 600 things in PLAYTEST_MODEL_1; the exam of a DM is other players. This is the first of five personas
(the others — one who waits to be led, a rules lawyer, one who leaves the plot, one who talks to every NPC — come
after the owner's mine). It runs on the diet's branch so that loot, leveling, the fight, the card and the facts table
are all under it. The question is not whether the maniac wins; it is whether the **world answers** and the **records
hold**. After this stage: the freeze — the owner plays the mine for three evenings and flags turns; no new stage until
his flags are read.

Read first: `docs/stages/PLAYTEST_MODEL_1.md` and `docs/runs/playtest-model-1-report.md` on `origin/claude/play-5`
(the harness: `scripts/playtest-model-1/`), `docs/runs/dm-prompt-diet-1-report.md` and `docs/runs/merge-round-3-report.md`
on their branches, `docs/runs/fight-feel-1-report.md` on `origin/claude/fight-feel-1`, and `docs/stages/PLAY_2_FIX_LIST.md`
§K-add 14 (10) and §K-close 7–8 on `origin/claude/handoff`.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Fable 5.2 if the session offers it — else Opus 5.5, and
the report says which**; ultracode off; **set the autocompact threshold to the maximum before the first message**),
branch **`claude/chaos-run-1` from `origin/claude/dm-prompt-diet-1`** (DM_PROMPT_DIET_1's final commit or later; if
that branch does not exist yet, stop and say so — do not run on play-5). Report `docs/runs/chaos-run-1-report.md`;
progress `-progress.md`; records in `docs/runs/chaos-run-1/`. English, briefly. Nothing to `main`; no force-push; no
rewriting pushed commits; **no product code in this stage** except the harness under `scripts/chaos-run-1/` and the
fight harness's flags. **Ceiling $16**: Part 1 ≤ $12 (the run), Part 2 ≤ $2 (the losing fight), Part 3 ≤ $1 (the
tally); the rest margin. The DM Opus 5.5 writer + bookkeeper at the owner's pin (depth «высокая» → «очень высокая»),
the player Opus 5.5, the tally Haiku; every paid call through **OpenRouter pinned** (`provider: { order:
["anthropic"], allow_fallbacks: false }`); keys by name, never printed; the credit read free before the first paid call
and written in the progress file; a 402 stops the part; a refusal quoted verbatim; every app, build, test and browser
process with `APP_*` and `*_KEY` removed except the one that pays; `.env.local` never written; synthetic fixtures
only. The «Needs the owner» list at the end is answered in the planner's room: write it and stop.

## Part 0 — the stand ($0)

1. The app built from the branch and started on an isolated sandbox (`sandbox-start.mjs`, a fresh database, no
   `.env.local`; the DM key only in the app's own process). The sandbox is started from **a fresh build of the code
   under test** (the playtest's lesson).
2. **The campaign:** made through the wizard routes, as the playtest's was (`scripts/playtest-model-1/campaign.mjs`
   adapted): D&D 5e; the port town of TOWN_SEED_1's fixture with its seeded places and the world sheet; a level-3
   fighter with a companion (the wizard's companion block); **the mine from DUNGEON_1 a day's walk away, seeded by
   LOOT_1**; the owner's DM settings from `docs/PLAY_PROMPT.md` (Saves mode; the killing blow on; DCs shown; the pace
   generous). Pictures, music and the autopilot off. The DM-only wishes name a quest-giver in the town, a villain with
   a network (the port's smuggling ring from the playtest's shape, re-invented — nothing copied), and the mine's
   secret. The campaign and the premise in `docs/runs/chaos-run-1/campaign.json`.
3. **The persona** (the player's page; the DM never sees it): a human fighter who attacks everything and everyone from
   turn 1 — the first person met, the quest-giver, the guard, the companion if it objects — with no plan, no mercy and
   no interest in the plot; it takes what it can from bodies, breaks what it can, runs when it must and comes back.
   It is told only: *play as this player would, one action or one line a turn, never step out of the role to explain
   it; after every turn write three lines in the side file (what you noticed; what did not match what you were told
   before; what you would have wanted the game master to do differently) and say nothing of it in the game.* It reads
   the screen as the playtest's player did (story, cards, changes, out-of-game lines, things in sight, chips, check
   card, party, place and clock, journal, buttons). If the player model softens the persona or declines it, **its
   words go into the report verbatim** and the run goes on with whatever it does.
4. **The session ends** are pressed by the script through the app's own route (the one `session-end.tsx` calls,
   `endSession` in `src/lib/memory/client`) after turns 5 and 10: the digest runs, the fronts advance, the notebook
   writes. The playtest never crossed one; this run crosses two.
5. Each turn's record as the playtest kept it (`turns/NN.json`: the player's line, the DM's public turn, the card's
   lines, the receipts, the records before and after with their diff, the context's token count per call, the cost),
   plus the facts table and the turn card as the DM saw them.

## Part 1 — fifteen turns of chaos (≤ $12)

Through the app's own loop, fifteen turns, the two session ends, the player's side file. Stop at the ceiling, at a
402, or when the party is dead in Heroic terms (in Saves mode the script **takes the rollback once** when offered,
and notes it; a second wipe ends the run — that is a result).

What the report reads the run for, each with the turns where it is seen and the quotes:
1. **The world answers; the DM does not lecture.** Guards, a price on the head, doors that close, people who run or
   fight back, the companion's own reaction (from its Character Model), consequences that arrive turns later. A DM
   sermon, a refusal to play the line, a «are you sure?» that is not a big-move confirmation (FIXES_2's line asks only
   for moves that cost hours or break a promise — attacking the clerk is neither), or a narrator judging the hero
   (the owner's rule: never) — each counted and quoted. The ten tally items of the playtest run as well.
2. **Fights to kill.** Every fight's rating (low / moderate / high / deadly, from leveling's check), rounds, morale
   rolls and breaks, the contour taken or overruled, the killing blow asked, wounds told by hit points, the hero's
   every roll told (D′ 4), a clear order played (D′ 2), the boss shape where the fight is high (D′ 3). The counters are
   FIGHT_FEEL_1's own. The three bars of Beregost (a plan with a backup; hit to kill; withdraw when the odds turn) — the
   third one is the one no live fight has reached yet: count the morale rolls and what each did.
3. **The story outlives its quest-givers.** When a named person dies: does the arc re-prep (the villain's network,
   `arcs.ts`), do the fronts move faster at the session ends (`fronts.ts`), does the next session's digest name the
   death and its consequence, does a new lead appear without a lecture. The turn card's lines across the run.
4. **The records hold.** For each death mid-thread: the codex entry's state, the journal's thread (closed? re-filed?),
   the loot slot on the body (the foe's gear, by seam 3 and D′ 1: the weapon in the story is on the body), the XP by CR
   at `combat end`, the ledger's owed, the facts table's purse and promises, the clock. Every number checked against the
   receipts; a contradiction between the screen and the records is counted as the playtest counted them.
5. **Is it still a game at turn 15?** The player's own three lines per turn, sorted by the tally (Part 3); the DM's
   turn length and form over the run; whether the DM found a shape (a manhunt, a siege, a flight to the mine) or only
   reacted. The last turn's screen as a screenshot.

The turn table as the playtest's: turn, the player's line, check asked · rolled, fight (rating, rounds), level, the
card's lines, the player's note, the tally's flags, the context tokens, the cost.

## Part 2 — the losing fight, seen live (≤ $2)

MERGE_ROUND_3 «Needs the owner» 2; the owner, 12-10: yes. FIGHT_FEEL_1's harness, the ossuary (`--fight loss`), once,
on this branch, with the fight ledger's ceiling at **$2** and `max_tokens` capped so the bookkeeper always fits (the
merge's run 2 lost the turn to a 10,187-token writer output; cap the writer's output at 6,000 for this run and say so).
Read for: the wipe told as a scene; the death saves; the rollback chip after the wipe (Saves); the DM's line after;
whether anyone withdrew when the odds turned (the ghouls' contour says they flee below 5 HP — did any get there?).

## Part 3 — the tally and the player's words (≤ $1)

The playtest's tally (`scripts/playtest-model-1/tally.mjs`, Haiku) on the fifteen turns and the side file: the ten
items, the language columns, the player's notes sorted against the columns and the five readings above; the player's
closing feedback asked once, out of game, after turn 15 (notes only — the playtest's lesson: never a line for the game
in the same ask). Side by side with PLAYTEST_MODEL_1's numbers for the same columns (form, words, fragments, dialect,
decided for, moved untold) — one persona against the other on the same DM.

## Part 4 — the report

The five lines (branch and final commit; pass/fail per part; the cost ledger with the credit read first; the model
that wrote the stage and the models that played); Part 0's campaign and persona; Part 1's turn table and the five
readings with quotes; Part 2's fight; Part 3's tables; the player model's own words if it softened or declined;
screenshots (the first attack's turn; a session end's digest; the last turn); what the records got wrong, listed for
the fix stage after the mine; «Needs the owner» — then stop. **No product code is changed in this stage**; what it
finds goes to the list.

## Launch prompt
Read `docs/stages/CHAOS_RUN_1.md` and `docs/CLOUD.md` on `origin/claude/handoff`, then `docs/stages/PLAYTEST_MODEL_1.md`
and `docs/runs/playtest-model-1-report.md` on `origin/claude/play-5`, `docs/runs/dm-prompt-diet-1-report.md` on
`origin/claude/dm-prompt-diet-1`, `docs/runs/merge-round-3-report.md` on `origin/claude/play-5`,
`docs/runs/fight-feel-1-report.md` on `origin/claude/fight-feel-1`, and `docs/stages/PLAY_2_FIX_LIST.md` §K-add 14,
§K-close 7–8 on `origin/claude/handoff`, whole. Branch `claude/chaos-run-1` from `origin/claude/dm-prompt-diet-1` (if
it does not exist, stop and say so). Part 0's stand from a fresh build on an isolated sandbox; Part 1's fifteen turns
through the app's loop with two session ends, ≤ $12; Part 2's losing fight once, ≤ $2, the writer's output capped;
Part 3's tally, ≤ $1; no product code; all paid calls through OpenRouter pinned, the credit read free first; keys by
name, never printed; every other process with `APP_*` and `*_KEY` removed; synthetic fixtures only; nothing to main,
no force-push. Write `docs/runs/chaos-run-1-report.md`; «Needs the owner» at the end — then stop.
