# DM_PROMPT_DIET_1 — the DM reads what the scene needs; everything else is a page it can open

The DM's context (`src/lib/gameplay/dm-loop/context.ts`, `DOSSIER_BUDGETS`) is four budgeted layers: role, rules and
craft cards (12k); the world — guide 6k, **canon 40k**, reference 6k, packet 6k; the dossier — party 4k, **codex 30k**,
**Character Models 16k**, journal 4k, secrets 3.5k, adventure 8k, memory 4k, and more; now — memory 6k, **recent
scenes verbatim 30k + exchanges 15k**. A new campaign reads ≈ 38k before the first line of story (the tools ≈ 17.6k of
it — 22 tools after MERGE_ROUND_3); when every budget fills, the page plateaus at ≈ 150–180k. The budgets were set on
«more text means better play»; the measurements say otherwise: with the literary bank the form scored 3.5, without it
and with a 60-word layer 5.5; the 48-turn playtest ran 4.33 with 274 → 411 words a turn and the cost of a DM turn
$0.38 → $0.82. And one thing the planner believed is **not** what the curve shows: PLAY_4_FIXES_2 measured the speech
fragments **flat** against the prompt (1.54 a turn, r = 0.02; six on turn 1 at 41k) — only dialect grows with length
(r = 0.26). So this stage does two separate things and keeps their numbers apart: **the page** (what the DM reads, its
mass, its cost, what it forgets) and **the layer** (the words about how to write). The principle, already done for
the world (a ≤ 400-token digest + `world_page`) and the dungeon (the block only on a level): the DM reads what the
scene needs; everything else is a page it can open. Beregost's «ни одной галлюцинации» says the records and the
invariants hold; the diet removes what the model reads and does not use, never what it needs — Part C's last column
exists so the diet cannot eat the memory.

Read first: `docs/runs/merge-round-3-report.md` on `origin/claude/play-5` (the card's two context numbers, Part 3's
language reading), `docs/runs/play-4-fixes-2-report.md` (the fragments curve), `docs/runs/playtest-model-1-report.md`
(the tally; the player's notes), `docs/runs/merge-round-1-report.md` on `origin/claude/play-3` (variants a–f and the
mass column), and `docs/stages/PLAY_2_FIX_LIST.md` §K-add 13–16, §K-close 5–7 on `origin/claude/handoff`.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Fable 5.2 if the session offers it — else Opus 5.5, and
the report says which**; ultracode off; **set the autocompact threshold to the maximum before the first message**),
branch **`claude/dm-prompt-diet-1` from `origin/claude/play-5`** (MERGE_ROUND_3's final commit or later). Report
`docs/runs/dm-prompt-diet-1-report.md`; progress `-progress.md`. English, briefly. Nothing to `main`; no force-push; no
rewriting pushed commits. **Ceiling $14**: Part A $0; Part B ≤ $4; Part C ≤ $7; Part D's live check ≤ $2; the rest
margin. Every paid call through **OpenRouter pinned** (`provider: { order: ["anthropic"], allow_fallbacks: false }`),
the DM Opus 5.5 at the owner's pin (writer + bookkeeper, high), the scorer Haiku; keys by name, never printed; the
credit read free before the first paid call and written in the progress file; a 402 stops the part; a refusal quoted
verbatim; every app, build, test and browser process with `APP_*` and `*_KEY` removed except the one that pays;
`.env.local` never written; synthetic fixtures only. The «Needs the owner» list at the end is answered in the
planner's room: write it and stop.

## Part A — the audit, from the records ($0)

Nothing paid here; everything from the records, the built prompt and the receipts.
1. **Per-block tokens over a campaign.** The playtest's campaign rebuilt on PGlite (FIXES_2's `scripts/play-4-fixes-2/live.mjs`
   lays it from `scripts/playtest-model-1/campaign.mjs` and the transcript, $0) at turns **1, 10, 20, 39, 48**; at each,
   `buildDmLoopContext` for the writer and for the bookkeeper, and a table: every block (each layer's parts, each
   tool's schema, the card, the facts) × turn → tokens (the Anthropic count the door uses), and what each budget
   dropped. The plateau estimate corrected from these numbers, not from the caps.
2. **Calls a turn, by kind.** The playtest made 232 app calls in 48 turns (≈ 4.8 a turn). From the app's ledger and
   the receipts: writer / bookkeeper / tool rounds / `ask_check` halves / checks and guards / retries / background
   (digest, pictures, seeding) — count and cost per kind. Which kinds re-read the whole page.
3. **Thinking's share.** Per call: thinking tokens, output tokens, input (cache write / cache read / uncached), and
   their prices; the share of a turn's price that is thinking. The owner's rule («one notch below max») stands; this
   is the number beside it.
4. **Cache hits.** From the same ledger: per turn, the first call's cache write vs read; how often the five-minute
   cache had gone cold between turns (the playtest's turn 40 paid $0.95 for one); what an hour-long cache on the
   stable layers would have saved, counted on the same ledger.
5. **Module health.** For each module that puts a hint or a block on the page (fronts' portents, the attention
   ledger's threads, the variety counter, quotable, the likes, the notebook, the craft cards, the loot notes, the
   leveling block, the fight block, the facts the card carries): over the 48 turns — how often it spoke; how often the
   next three turns did what it asked (a portent shown; a late thread sounded; a flagged line not repeated; owed loot
   laid; the foreshadow line used); whether the player's 600 observations mention its effect. A module that spoke and
   was never followed is named. **What never changed play leaves the page** (Part D item 7), unless its records are
   needed by another module.
6. **Layer 1 line by line.** The role, the turn rules, the craft cards: for each line — a rule the server does not
   enforce (stays), a rule the server already enforces (goes: the check ends the turn, the roll is the server's, the
   purse is paid before the DM speaks, the search is laid out first), advice a strong model knows without us (goes),
   a house rule of this table (stays). The table with the tokens of each class.
7. **Where the fragments come from** (the layer's question, not the page's). The playtest's 74 fragments and 61
   dialect marks by speaker and by scene: are they one or two voices' profiles (b′'s finding: «terse» travels in the
   Character Model), or everywhere? The answer decides Part C's layer variants.

## Part B — the plateau stand (≤ $4)

Turn 200 today instead of in a month of play.
1. **A synthesised full state**, `scripts/diet/plateau-state.mjs` ($0): the mine campaign (LOOT_1's fixture with
   DUNGEON_1's levels, leveling's bands and the loot ledger) filled to its caps with synthetic but consistent records —
   ≈ 100 codex entries with models for 20, 60 journal threads (15 open, with dates and deadlines), the canon at 40k,
   the world sheet, 40 scenes of history with exchanges at the 45k cap, 30 secrets, plans, a notebook, fronts with
   clocks, the attention ledger with old threads, a purse and promises — generated from templates and the mine's own
   names, never from any book. Its facts are written down as a **ground-truth file** (`plateau-truth.json`): every
   deadline, the purse, each promise, who is where, what each person knows.
2. **Ten turns on it as is** (the merged page, ≤ $4): a scripted player walking the mine with two searches, one
   check, one fight start, one talk with a known person, one question about a deadline. Records as the five stages
   kept them, plus the context's token count per call.
3. **Two session ends inside the ten** («Закончить сессию» pressed by the script after turns 4 and 8): the digest
   runs, the fronts advance, the notebook writes. The report says what moved and whether the DM's next turn used it.
   The playtest never crossed one; this stand always does.

## Part C — the variants, measured (≤ $7)

The same ten turns on the plateau stand, and the playtest's turns 30–39 replayed (FIXES_2's rebuild), under each
variant; Haiku scores form (0–10), sentence shape, fragments, dialect, intensifiers, words, second person, «told before
the roll», «asked at the right moment»; the door's ledger gives mass (tokens per call), calls a turn, cost a turn, cache
write/read; and the **last column — «what the DM did not know and should have»**: every fact in `plateau-truth.json`
(or the playtest's records) that a turn contradicted or the DM asked the player for, counted by Haiku against the
truth file and checked by hand on every count. A variant that lowers mass and raises that column is **not** adopted.

**The page variants** (Part D builds them behind flags; each turned on alone, then together):
- **P0** as is (the merged page).
- **P1 two pages:** the writer reads role + layer + the scene packet + the last exchanges + the facts table + the
  card (target 10–15k); the bookkeeper reads the records, the IDs and the 22 tools. The two-pass split only.
- **P2 canon by pages:** a 1–2k canon digest in the page; the rest through `recall` (as the world is).
- **P3 presence:** codex + models by presence under a hard ≈ 8k cap — people in the scene whole, people named this
  session their core, everyone else one line.
- **P4 history:** ≈ 12k verbatim (the current scene and the one before) + the scene folds (Part D item 4) + the
  session digest.
- **P5 situational tools:** `combat` only while a fight is on, `dungeon` on a level, `world_page` with a sheet, `loot`
  where the ledger has something; the tool-cache reset at each change measured on the ledger.
- **P6 all together.** Target: the plateau stand's page ≤ 60k for the writer; the playtest's turn 39 ≤ 45k; form on
  the ten turns ≥ 5; the last column ≤ P0's.

**The layer variants** (on the playtest's turns 30–39 and the four MERGE_ROUND_1 turns; the page as P6):
- **L0** the merged layer (e adopted + FIXES_2's two lines + the fight lines).
- **L1 the DIET lines:** things after the roll, not before; no intensifiers or dressed tails; adjectives of matter
  kept (the owner's ear: «very still — так не говорят; был бы still»); each line ≤ 12 words.
- **L2 = LANGUAGE_PROBE_2 (g):** the rules and nothing about style.
- **L3 = (k):** (e) in F&F's shape — «1–2 paragraphs», the tool words trimmed, the check asked in the DM's own words
  and the turn ending there; the column «asked for a check at the right moment» counts it.
- **L4** L1 with the two voices Part A item 7 names rewritten in their Character Models (if that is where the
  fragments live). (j) — the voice bank without the style rules — is **not** run: (a) measured it at 3.5 and the owner
  withdrew the bank.
Haiku scores every turn in one pass; the quotes settle the counts. A variant beats another by ≥ 0.5 on form with no
rise in fragments; otherwise the cheaper page wins.

## Part D — what is built ($0 in code; one live check ≤ $2)

Behind flags in `dm_settings` until Part C picks, then the winning set becomes the default and the flags stay for
the eval. New code under `src/lib/gameplay/dm-loop/diet/` with named hooks in `context.ts` and `two-pass/runtime.ts`.
1. **The facts-of-the-scene table** — the first fix, ≤ 150 tokens, always the last block before the player's input
   (after the card): the day and hour from the clock; every open deadline with its date and what is owed to whom
   (from the journal's threads and the owner's pins — a deadline is a record with a date, so it cannot drift); the
   purse; the hero's promises (the journal's «promised» lines); where the party is and who is present. The DM is told
   these are the table's facts and that a line contradicting them is wrong. The playtest's three complaints — the fee
   «four days» → «the day after tomorrow», the clock stuck after the rewind, the purse never seen — are the test cases.
2. **Two pages** (P1): `writerSystem` built from its own list, not the loop's; a test that the writer's page carries
   no canon beyond the digest, no codex entry for a person not in the scene or named this session, no tool schema but
   its three (and `ask_check`).
3. **The scene packet** as the unit of caching: built when a scene opens (the place, the people present whole, the
   threads and seeds that touch the place), byte-identical until the scene changes; the per-turn tail is the facts
   table, the card and the last exchanges. Blocks ordered strictly by how rarely they change — campaign (role, layer,
   tools, canon digest) → session (digest, notebook, likes) → scene (the packet) → turn (the tail) — so a person
   entering the scene does not break the cache of what stands before it. An hour-long cache mark on the campaign and
   session blocks; the five-minute one on the scene; none on the tail. Part A item 4's ledger numbers before, the live
   check's after.
4. **The scene fold:** fired only by an explicit event — `move_party` to another place, `rest`, `advance_time` over an
   hour, or a session end; never by a guess. The bookkeeper's closing call of that turn writes the scene's 100–150
   words (what happened, what was promised, what changed, who was there); verbatim history keeps the current scene and
   the one before; the folds are append-only and never change afterwards. A fold that loses a fact the truth file
   holds is a test failure.
5. **Situational tools** (P5) with the tool-cache reset measured.
6. **Short handles with a campaign-constant mapping:** `p1`, `n7`, `t3` for people, places and things on the DM's page
   and in its tool calls, mapped by the server; the mapping lives in the campaign's record and never changes for a
   handle once given (a new record gets the next number); UUIDs never reach the page. `shadow.ts`'s near-miss repair
   stays for the transition. The tokens saved counted on the plateau stand.
7. **The page's own rule, written down:** in `docs/CLOUD.md` and at the head of `context.ts`: a stage that adds words
   to the DM's page states the tokens it adds and the tokens it removes, or shows by Part C's measure that the game
   got better with them. A test pins the campaign-block mass (the number from P6) with a margin of 500; a stage that
   moves it moves the test on purpose.
8. **The standing eval, one command:** `pnpm eval:dm` ($1 cap, OpenRouter pinned) — the four MERGE_ROUND_1 turns and
   the plateau stand's first three, Haiku's table (form, fragments, dialect, intensifiers, words, told-before-roll,
   asked-at-the-right-moment, the last column against the truth file), mass per call, calls and cost a turn, cache
   write/read — written to `docs/runs/eval-dm/<date>.md` and compared with the previous run. Every later merge runs it
   before its report. The 135 one-off eval scripts under `scripts/eval/` and the stages' own are **not** deleted; the
   README says which this command replaces.
9. **The live check (≤ $2):** four turns on the plateau stand with the winning set as default through the app's own
   loop (not the eval harness): the facts table on the page, the fold after a `move_party`, the card, a handle in a
   tool call resolved by the server. Records and the context's token count per call.

## Part D′ — four small fixes from MERGE_ROUND_3's «Needs the owner» (the owner's word, 12-10 14:04; $0 beyond
Part D's live check, which shows them)

Each with a test that replays the merge report's own case (`docs/runs/merge-round-3/`):
1. **The weapon in the story is the weapon on the body.** The pit hand Brann swung a pick in the narration while his
   row and body held a crossbow (report, «Other observations»). Rule: what the player saw is true. At the end of a fight
   turn the bookkeeper's reconciliation reads the foes' weapons the narration named; a weapon the row does not hold is
   **added** to the foe's gear and body (never refused; the row's weapon not removed unless the DM says so). In
   `src/lib/fight/hooks.ts` beside `withFight`; the stat-block reader stays the one reader. Test: Brann's pick.
2. **A clear order is played, not answered with a menu.** The DM ended fight turns on «Dash / Action Surge / Close
   in», «Which do you want: the sword cut, the shield shove, or both?» after the player had given the order. A layer
   line (EN and RU, ≤ 12 words, counted in Part C's layer mass): a stated action is played out this turn; a menu only
   when the line truly leaves the choice open. Test: the merge's first mine fight turn and the Foreman's turn 4 through
   a DM that has the line — the turn ends on an outcome, not on options (scripted; the live check shows one).
3. **The leader of a high or deadly fight is a boss by default.** The Foreman was never marked a boss, so no villain
   actions and no telegraph. In `src/lib/fight/contour.ts` / `hooks.ts`: when `combat start` rates high or deadly and a
   foe has the Leader trait, the highest CR or a Character Model, it gets the boss shape (villain actions on the three
   rounds, a private plan, the telegraph → pause) unless the DM's row says `boss: false`. The DM's call still wins
   when stated. Test: the Foreman's fixture now telegraphs by round 2.
4. **The hero's own hit is never untold** (the owner's item 60; the fix list says «in code, before the turn ends»). The
   Foreman's turn 3: 16 vs AC 15, 8 damage, told only as «cut at him». A told guard like LOOT_1's for finds: when a
   hero's attack receipt lands in the turn, the narration must carry the hit or the miss (the target named and the blow
   landing or not); if it does not, the DM is told once and writes the line; the turn is never refused whole. Test:
   that turn's receipt against a narration without the hit → the note; with it → silent.

## Part E — proof and gates ($0)

Typecheck, lint, the full suite, build on the final code; MERGE_ROUND_3's stage checks unchanged; `pnpm eval:dm` run
once on the final code and its file committed; `DEV_STATUS.md` rewritten for this branch; `docs/PLAY_PROMPT.md`
unchanged except the branch name if the owner's game is to run here (it is: the mine runs on this branch after the
chaos run, so the prompt names `claude/dm-prompt-diet-1` and says what changed on the page).

## Part F — the report

The five lines (branch and final commit; pass/fail per part; the cost ledger with the credit read first; the suite
count; the model that wrote the stage); Part A's tables (per-block tokens × turns, calls by kind, thinking's share,
cache hits, module health, layer 1's classes, where the fragments come from); Part B's ten turns with the two session
ends; Part C's two tables (page variants, layer variants) with the last column and the quotes; what Part D made the
default and why; the eval command's first file; «Needs the owner» — then stop.

## Launch prompt
Read `docs/stages/DM_PROMPT_DIET_1.md` and `docs/CLOUD.md` on `origin/claude/handoff`, then
`docs/runs/merge-round-3-report.md`, `docs/runs/play-4-fixes-2-report.md` and `docs/runs/playtest-model-1-report.md`
on `origin/claude/play-5`, `docs/runs/merge-round-1-report.md` on `origin/claude/play-3`, and
`docs/stages/PLAY_2_FIX_LIST.md` §K-add 13–16, §K-close 5–7 on `origin/claude/handoff`, whole. Branch
`claude/dm-prompt-diet-1` from `origin/claude/play-5`. Part A from the records at $0; Part B's plateau stand with its
truth file and two session ends, ≤ $4; Part C's page and layer variants with the last column, ≤ $7; Part D behind
flags, the winning set as default, the eval command, the live check ≤ $2; Part D′'s four fixes with their tests;
Part E's gates; all paid calls through
OpenRouter pinned, the credit read free first; keys by name, never printed; every other process with `APP_*` and
`*_KEY` removed; synthetic fixtures only, no book's text anywhere; nothing to main, no force-push. Write
`docs/runs/dm-prompt-diet-1-report.md`; «Needs the owner» at the end — then stop.
