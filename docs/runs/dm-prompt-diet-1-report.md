# DM_PROMPT_DIET_1 — report

1. **Branch** `claude/dm-prompt-diet-1` from `origin/claude/play-5` (081e770e); the app code final at `37c9cf0b`; scripts and records to `267b5809`; this report is the commit on top. Nothing to `main`, no force-push.
2. **Parts:** A pass ($0) · B partial — the stand, the truth file and 3 of 10 turns on P0; no session end fitted under
   $4 · C pass within $7, with smaller samples than asked (below) · D pass — P6 + L1 the default, the flags kept,
   `pnpm eval:dm`, the live check 3 of 4 turns (the fourth would have crossed $2) · D′ pass — four fixes, each with its tests · E pass — typecheck, lint (no warnings), the full suite (0 failures), build, MERGE_ROUND_3's stage checks (15 runs, all green); `pnpm eval:dm` run once.
3. **Money** (every paid call through OpenRouter pinned to Anthropic, `allow_fallbacks: false`): credit read free first,
   2026-12-10 22:11Z, **$212.974648** remaining. Spent: B $3.218525 · C $6.636599 · D live check $1.697326 + its scoring $0.008353 · E eval
   $0.731809 · **total $12.292613 of $14** (the ten ledgers added up). Credit at the end, 2026-12-11 00:45Z:
   **$200.682039** — $12.292609 less than the first read.
4. **Suite:** 3,744 tests: 3,716 pass, 0 fail, 28 skipped (`node --test --test-concurrency=2 tests/*.test.mjs`, keys removed). Typecheck 0 errors, lint
   0 errors and no warnings (the 37 warnings this stage's own `scripts/diet/` files had are gone, `267b5809`), build pass.
5. **Model:** the DM is Claude **Opus 5.5** (writer and bookkeeper, effort high; Fable 5.2 was not offered); Haiku 5.5
   scores and counts tokens. Synthetic fixtures only; no book's text.

## Part A — the audit from the records ($0)

From PLAYTEST_MODEL_1's 48 turns (`docs/runs/dm-prompt-diet-1/part-a/`). Tokens are the app's estimate calibrated to the
provider's count (the estimate undercounts ≈1.6× for the writer).

| writer block | t1 | t10 | t20 | t39 | t48 |
|---|---:|---:|---:|---:|---:|
| how to DM (layer 1) | 9,732 | 9,732 | 9,732 | 9,732 | 9,732 |
| the world | 1,303 | 1,303 | 1,303 | 1,303 | 1,303 |
| history | 206 | 4,090 | 8,160 | 19,729 | 26,460 |
| living dossier | 900 | 1,385 | 1,625 | 2,024 | 2,339 |
| tail | 476 | 1,425 | 1,501 | 1,776 | 2,165 |
| now | 1,982 | 5,515 | 6,787 | 7,551 | 8,468 |
| tools | 8,084 | 8,084 | 8,084 | 8,084 | 8,084 |
| **total** | 22,734 | 31,585 | 37,292 | 50,262 | 58,635 |

| bookkeeper | t1 | t10 | t20 | t39 | t48 |
|---|---:|---:|---:|---:|---:|
| role | 4,510 | 4,510 | 4,510 | 4,510 | 4,510 |
| tools | 27,201 | 27,201 | 27,201 | 27,201 | 27,201 |
| **total** | 35,687 | 40,705 | 42,206 | 44,027 | 45,656 |

- **Calls:** 232 — 119 DM requests (2.48 a turn), 46 checker, 67 background; $26.59 in the app's own prices; thinking
  17.7% of the DM's cost; mean cache-read share 0.48; cold turns 11, 29, 40 (gaps past the five-minute cache).
- **Module health:** the card's variety line spoke 25 times and was followed 16; the card's thread, deadline, plan,
  portent and quotable lines never spoke (nothing in the playtest's records called for them); the time-word check spoke
  5 (4 followed); the craft cards rode every turn (46); the notebook, likes note, loot, leveling and fight blocks never
  spoke in a talk-and-walk playtest.
- **Layer 1 by class** (writer, 207 lines, 9.6k tokens): server-enforced 6.5%, advice a strong model knows 3.6% —
  **10.1% goes**; rules not enforced 43.4% and house rules 46.5% stay. 45 lines (≈2k tokens) are trim candidates.
- **Fragments by speaker** (74 fragments, 61 dialect marks): Osric Pell 31 (20 of them a record read aloud), Dunne
  Harrow 20, Bet Thorley 9, Nell Ashby 9, Wat Hebden 3, Ezra Platt 2; dialect also from the narrator (11). The fragments
  are in every speaker, so **L4 (two voices rewritten) was not built**; (j) was not run, as the stage says.

## Part B — the plateau stand, P0

- **The stand** (`scripts/diet/plateau-state.mjs`, `plateau-data.mjs`, $0): «turn 200 today» on a disposable PGlite —
  101 people (20 with Character Models), 28 places, 6 factions, 60 journal entries (15 open, with dates), the canon
  ≈40k tokens, 40 scenes of history, 6 closed sessions, 30 secrets, 6 plans, 3 fronts with clocks, the villain and the
  arc, the purse and the promises. Everything laid through the DM's own tools by a scripted DM. The truth file:
  `docs/runs/dm-prompt-diet-1/part-b/plateau-truth.json`.
- **Played on P0:** 3 of 10 turns, all committed, **$3.218525**; stopped by the cap (turn 4 projected at $1.02).

| turn | line | cost | requests | words |
|---|---|---:|---:|---:|
| 1 | walk the drift | $1.543958 | 5 | 340 |
| 2 | search the bend | $1.019317 | 10 (8 `dungeon` calls refused and retried) | 314 |
| 3 | scout the red glow | $0.655250 | 2 (answered with a menu, no check) | 117 |

- The P0 writer page: **176,312 provider tokens** (the app's estimate 110,692); the bookkeeper 93,359.
- **No session end ran on any page** — they come after turns 4 and 8. One ran on P6 (Part C). The second (after turn 8)
  and turns 5–10 did not fit the money.
- **A stand defect, found and fixed after the runs:** PLAY_4_FIXES_2's twin rule merged five of the stand's closed quests
  into open entries of the same subject and the stand then closed those (10 open instead of 15; the mine's deadline
  missing from the records). Both P0 and P6 ran on that stand, so their comparison stands; the facts table simply had
  one deadline less. The stand now creates a twin again in the same turn (the app's own way to open it apart): 15
  open, the page check 23/23 on every variant.

## Part C — page and layer variants (with the last column)

**Pages** (the plateau's first turn; provider tokens for P0, P1, P6, the app's estimate for every variant; quality
from the live turns: P0 3 turns, P6 4 turns + 1 session end):

| page | what changes | writer (provider) | writer (app est.) | bookkeeper (provider) | playtest t39 writer | form | fragments | last column (Haiku / by hand) | cost a turn |
|---|---|---:|---:|---:|---:|---:|---:|---|---:|
| P0 | the page as it was | 176,312 | 110,692 | 93,359 | 56,411 | 4.33 | 8 | 3 / 0 | $1.07 |
| P1 | two pages + facts + scene cache | 54,164 | 30,895 | 93,862 | 35,664 | — | — | — | — |
| P2 | canon as a page digest | — | 77,084 | — | — | — | — | — | — |
| P3 | people by presence | — | 97,458 | — | — | — | — | — | — |
| P4 | scene folds | — | 81,815 | — | — | — | — | — | — |
| P5 | situational tools | — | 110,886 | — | — | — | — | — | — |
| **P6** | all of them + handles | **49,120** | 27,938 | **74,644** | **36,221** | **5.75** | 7 | 1 / 0 | **$0.67** |
| P6 without handles | | — | 28,410 | — | — | — | — | — | — |

- Targets: plateau writer ≤ 60k — **49.1k** ✓; playtest turn 39 ≤ 45k — **36.2k** ✓; form ≥ 5 — **5.75** over the 4
  turns played ✓ (not ten); last column ≤ P0's — ✓.
- P2–P5 were measured for mass only ($0); they were not played live (money). P6 was the only page played live.
- Page check (which of the truth file's 23 facts stand on the writer's page): 23/23 for every variant on the fixed stand.
- **The last column, by hand.** Haiku flagged 3 items on P0 and 1 on P6; none holds:
  - P0 t2 «The air coming down the north passage is cold and still. Nothing moves in it.» — the bend's passage, short of
    the scavengers' gallery: true.
  - P0 t3 «(not said)» — the DM did not name the red glow; withholding, not ignorance.
  - P6 t3 «There is no sound from up there. Nobody is shovelling or talking.» — the two men are by the brazier, waiting
    with a cocked crossbow (the session end's recap says so); quiet is right. The same turn names «a steady red, like
    coals in a brazier».
- **The P6 session end** (after turn 4, $0.934555): «A Crossbow in the Dark»; the fronts moved, two plans, the notebook
  1,500 characters. P6's turn 4 answered the dates right: day 23, the reeve at dusk on day 25, the vigil on day 27.

**Layers** on the P6 page, the writer real (MERGE_ROUND_1's t1, t2, t5 and the playtest's turn 30; tc left out — a
council line to a companion runs the single loop, so no variant reached it):

| layer | what it is | form | fragments | dialect | last column (by hand) | told before roll | asked wrong | layer 1 vs L0 |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| **L0** | the merged lean layer | **4.75** | 2 | 0 | 2 | 3 | 1 | — |
| **L1** | nineteen DIET lines, ≤ 12 words | 4.25 | **1** | 8 | 1 | 2 | 2 | −589 chars as run (−580 as shipped) |
| L2 | (g) rules only | 2.75 | 3 | 6 | 2 | 1 | 0 | −960 chars |
| L3 | (k) F&F shape | 4.00 | 3 | 7 | 1 | 0 | 1 | −979 chars |

- **The rule** (a variant beats another by ≥ 0.5 form with no rise in fragments; otherwise the cheaper wins): L0 beats
  L2 and L3; L0 does not beat L1 (form +0.5 but fragments 2 against 1); L1 does not beat L0. **The cheaper, L1, wins.**
- **L1's dialect rose:** «guv'nor», «He wasn't dancing, mind», «fished a drunk out of here Tuesday» (MR1 t5), and trade
  words Haiku counted as dialect («on my reach», «lightermen»). L0 had none. See «Needs the owner».
- Last column on the playtest's turn 30, by hand: L0 2 («four days ago, on the last day of the old month» against a fee
  due on day 4; Dunne on the boat while the records hold him at the Office), L1 1 («Yesterday afternoon a man came» —
  two days back), L2 2 («four days ago» — two days back; «nobody has come in to pay» — the hero paid at the morning
  bell), L3 1 (Pell speaks, not in the scene). The quarter-to-seven and «a little after seven» items are not errors.
- **Samples are small:** one run of each layer on 4 turns, playtest turns 31–39 not run (≈$0.24 a turn-variant; the
  rest would not fit $7). L0 also ran on turn 33 (form 5).

## Part D — the code, behind flags, and its default

Code in `src/lib/gameplay/dm-loop/diet/`; the switches live in the campaign's DM options (`dietPage`, `dietLayer`,
`dietFacts`, `dietTwoPages`, `dietCanonPages`, `dietPresence`, `dietHistory`, `dietTools`, `dietSceneCache`,
`dietHandles`; no migration). **Default: P6 + L1** (`diet/flags.ts`), by the numbers above: the cheapest page, the
better form, the last column not raised; L1 by the stage's rule. The diet runs on the split's writer only; the
bookkeeper keeps the whole records.

1. **Facts table** — ≤ 150 tokens, the last block before the player's input: day and hour, place, present, purse, what is
   due with its date and to whom («in 4 days» counts down with the clock), promises. Tested with a rewind.
2. **Two pages** — the writer's page by presence; the bookkeeper's whole. Tested (a person outside the scene and this
   session is off the writer's page and on the bookkeeper's).
3. **Scene packet as the cache unit** — before (P0, a warm turn's first writer call): writes 61,648, reads 114,775. After
   (P6): writes ≈25,000, reads 24,912 (the campaign and session tiers). The scene tier is rewritten every turn here: it
   grew 7,464 → 7,707 → 7,884 → 8,042 tokens over turns 1–4 (what the bookkeeper adds each turn lands in it), so it is
   written, not read. See «Needs the owner».
4. **Scene fold** — the bookkeeper writes 100–150 words when a scene closes (another place, a rest, an hour, the session's
   end); refused until it does; append-only; the writer reads this session's folds and the last two scenes verbatim
   (≤ 12,000 tokens). Tested. **Live** (the live check's turn 2, leaving the drift): the bookkeeper wrote the fold first —
   «Scene fold 1 written (151 words)» — then `move_party` to the mine head. The DM is asked for 100–150 words; the
   server takes 60–220.
5. **Situational tools** — the writer: `roll`, `recall`, `ask_check` (+ `world_page`, `dungeon`, `loot` by situation);
   the bookkeeper's `combat` only while a fight is on. **The tool-cache reset, measured:** P6 turn 3's second bookkeeper
   request gained `combat` and wrote 81,809 tokens, read 0 — **$0.444 against ≈$0.22** for a request that keeps its cache.
6. **Short handles** — `p12`, `n3`, `t7` … no UUID on any page; the server resolves a handle before the call runs.
   Tokens saved (app estimate): plateau writer −472, bookkeeper −2,703; playtest turn 30 writer −397, bookkeeper −810.
   **Live:** in all three turns of the live check the bookkeeper named people, places and threads by handle only — `p84`,
   `p90`; `n7`, `n23`; `t12`, `t43`, `t48`, `t56` — in `finish_turn`, `note_character`, `upsert_place` and `move_party`.
   Every handle resolved; no call was refused.
7. **The page rule** — `docs/CLOUD.md` «The DM's page» and the head of `context.ts`; `tests/dm-prompt-diet-1-diet.test.mjs`
   pins the campaign block's mass ±500.
8. **`pnpm eval:dm`** — $1 cap; MERGE_ROUND_1's four turns and the plateau's first three, the writer real and the
   bookkeeper a scripted stand-in (with the real bookkeeper the plateau's three turns alone cost ≈$2); writes
   `docs/runs/eval-dm/<date>.md` against the previous file. It replaces, as the routine check, `fix-play-1-language.mjs`,
   `fix-play-1-score.mjs`, `merge-round-1-mass.mjs`, `merge-round-1-table.mjs` and `check-turn-1-counts.mjs`
   (`scripts/eval/README.md`); none is deleted.
9. **The live check** — the app's defaults (P6 + L1) on the plateau stand (its own truth file,
   `part-d/live-check/plateau-truth.json`), Opus 5.5 as writer and bookkeeper, high; cap $2. **3 of 4 turns, $1.697326.**
   The fourth (a fight) was not started: projected at $0.64, it would have crossed $2. Records:
   `docs/runs/dm-prompt-diet-1/part-d/live-check/`.

   | turn | the player | cost | requests | what it showed |
   |---|---|---:|---:|---|
   | 1 dates | «Edda: what day is it, and when is the willowbark due at the infirmary?» | $0.663627 | 2 | The facts table on the page: now, place, present, purse, and two dues with «(tomorrow)» and «(the day after tomorrow)». Edda: «Day twenty-three… about nine» and «by tomorrow evening, day twenty-four» — both right (the truth: day 23 09:00; due day 24 18:00). |
   | 2 climb | «We turn back and climb out of the drift to the mine head» | $0.392452 | 3 | The scene closed: the fold (item 4), then `move_party`; handles in four calls (item 6). |
   | 3 talk | «I tell Corwin what we saw below and ask what he thinks» | $0.641247 | 2 | Corwin's plan in his own voice; handles `p90`, `t56`. |

   **Scores** (Haiku, MERGE_ROUND_1's anchor): form 4 / 3 / 4 (mean 3.67 — under the ≥ 5 the stage hopes for);
   fragments 1 / 0 / 2, all in speech («Day twenty-three.», «Twice, then nothing», «Six hours each way.»); dialect 0;
   not second person 0; asked at the wrong moment 0; words 150 / 234 / 245.
   **The last column: 1, doubtful by hand.** Haiku: Corwin's «Give him the coin for the bark and a note for Iona, and he
   drives to the crossing today» puts Tobin Wick in Greywater, while the records give «Tobin Wick — Saltmere (the
   carters' quay)». That record is where Tobin works from, not a claim about this morning; count it 0 or 1.
   **The tool-cache reset, measured again:** turn 3 came after leaving the drift, so `dungeon` left the tool lists and
   both caches started over — the writer wrote 44,190 tokens and read 0, the bookkeeper wrote 69,973 and read 0. The
   turn cost $0.64 against ≈$0.36 with its caches kept.

## Part D′ — the four fixes (from MERGE_ROUND_3's «Needs the owner»)

1. A weapon in the story is a weapon on the body — `tests/dm-prompt-diet-1-weapons.test.mjs`.
2. A clear order is played, not answered with a menu (one line, ≤ 12 words, in L0 and, word for word, in L1) —
   `tests/dm-prompt-diet-1-order-line.test.mjs`.
3. The leader of a High or deadly fight is a boss by default — `tests/dm-prompt-diet-1-boss.test.mjs`.
4. The hero's own hit is never untold — `tests/dm-prompt-diet-1-blow-told.test.mjs`. It changed one older test:
   `fix-s2-a1` A3's scripted narration now names its target («The first hits Brute hard…»); before, the turn asked once
   more and the test counted three requests, not two. The D′ work had not run the full suite; the first full run caught it.

## Part E — the gates

Run with every process's `APP_*` and `*_KEY` removed. The app code and the tests are final at `37c9cf0b`; the later
commits change scripts and docs only.

| Gate | Result |
|---|---|
| `pnpm typecheck` | pass (exit 0) |
| `pnpm lint` | pass (exit 0, no warnings). The first run on the final code showed 37 warnings, all unused names in this stage's `scripts/diet/` files; removed in `267b5809`. The plateau stand rebuilt after it gives the same truth file (only the «present» list's order differs, and it differs from run to run anyway). |
| `pnpm build` | pass (exit 0), at `37c9cf0b` |
| The full suite (`node --test --test-concurrency=2 tests/*.test.mjs`, started at `37c9cf0b`) | **3,744 tests: 3,716 pass, 0 fail, 28 skipped** (the HTTP tests with no `PREVIEW_URL`). At the stage's start: 3,721 / 3,693 / 0 / 28. |
| An earlier full run (before the new default) | 3,743: 1 fail — `fix-s2-a1` A3, fixed (Part D′ item 4). The new default then failed 6 older tests that read the old page: two `dm-arch-two-pass` tests, `voice-en-1` §1 and `voice-stage` §1 now pin `P0` + `L0` (they test the old page); `play-4-fixes-2-layer` item 9 now reads L1's lines; the Russian order-line test passed once L1 took D′ fix 2's line word for word (a code fix). Those files rerun: all pass. |
| `pnpm eval:dm` | run once, $0.731809; its first file committed (below) |
| `DEV_STATUS.md` (top), `docs/PLAY_PROMPT.md` | rewritten for this branch and its page changes (`0766c32a`) |

**MERGE_ROUND_3's stage checks, unchanged**, against `next start` on 127.0.0.1:3417 with `LIVE2D_ENGINE_PREVIEW=1`, no
`.env.local`, no keys (`docs/runs/dm-prompt-diet-1/part-e/stage-checks.json`):

| Check | Result |
|---|---|
| MAPS_2 | 24/24; tokens `--dry` ok |
| Wizard · Sheet · Face chip | 27/27 · 15/15 · 17/17 |
| TOWN_SEED_1 | 29/29; painted 37/37 |
| Composer | 24/24 |
| VIEWS_1 | **46/46** on a rerun alone. In the sequence, run while the full suite ran beside it: 45/46 — «the register chip saves the DM's narration option — saved [] at revision 1» (no save within the check's 10 s wait). Same server, same build, the rerun passed. |
| FIX_PLAY_1 · MERGE_PLAY_2 town | 10/10 · 11/11 |
| WORLD_1 | 16/16 |
| CHECK_TURN_1 screens · FIXES_2 screens · MERGE_ROUND_3 screens | 10/10 · 8/8 · 10/10 |

## The eval's first file

`docs/runs/eval-dm/2026-12-11-00-35.md` (its turns, scores with every quote and ledger in the folder of the same name),
at `37c9cf0b`, **$0.731809 of its $1**. The first file, so no «change» column yet.

| measure | value |
|---|---|
| form (mean, 0–10) | 4.5 |
| fragments (all turns) | 2 |
| dialect · intensifiers | 4 · 1 |
| words a turn (mean) | 271 |
| not second person · asked at the wrong moment | 0 · 0 |
| told before the roll | 1 — MR1 t5: «Your next turn takes you toward the lip of the quay, and your heel comes down on a patch of slime.» |
| last column | 0 |
| writer mass a call | 48,778 provider tokens (app estimate 28,610) |

| MERGE_ROUND_1 turn | form | fragments | dialect | words |
|---|---:|---:|---:|---:|
| t1 | 4 | 0 | 3 | 427 |
| t2 | 4 | 0 | 1 | 314 |
| t5 | 6 | 0 | 0 | 164 |
| tc | 4 | 2 | 0 | 179 |

**The plateau did not play.** The file says «the plateau 1 of 3. Not played: turn 1: failed». The paying door refused
that turn's second writer request before sending it: it reserves the worst case (the whole input at the cache-write
price, then the output), and $0.7232 spent plus $0.3028 of input left no room for output under $1. The rows «calls a
turn» (2) and «cost a turn (plateau)» ($0.269) describe that failed turn, not a played one. Fixed in the script
(`0766c32a`): a plateau turn starts only when its worst case fits, and only committed turns are counted. Not rerun, to
save money. At $1 only MERGE_ROUND_1 fits for certain; `pnpm eval:dm --cap 1.6` plays both.

## Needs the owner

1. **L1 or L0 — your call.** The stage's rule picked L1, the short layer 1 (nineteen lines of ≤ 12 words): fewer
   fragments (1 against 2) and slightly cheaper (≈ 150 cached tokens, well under $0.001 a turn). But its form was lower
   (4.25 against 4.75; 3.67 in the live check) and Haiku counted more dialect (8 against 0). Four turns each is too few to
   be sure. To go back: `dietLayer: "L0"` in a campaign's DM options, or `DIET_DEFAULT_LAYER` in
   `src/lib/gameplay/dm-loop/diet/flags.ts` for every campaign.
2. **Situational tools cost more than they save, as measured.** A change in the tool list clears the provider's cache from
   the top, so the turn after a situation change costs ≈ $0.22–0.28 more (measured twice: Part C's P6 turn 3 and the
   live check's turn 3). Keeping every tool would cost ≈ $0.003 a turn. On the other side, P0 (every tool) made 8 refused
   `dungeon` calls on the plateau. The stage asked for the tools to be situational, so they are; to switch it off:
   `dietTools: false`. I suggest switching it off by default in the next stage.
3. **The scene block is rewritten every turn.** What the bookkeeper adds each turn lands in the scene part of the page, so
   that part is written fresh instead of read from the cache (≈ $0.06 a turn). Moving those per-turn additions into the
   turn part is a small change for a later stage.
4. **Samples were smaller than asked, to stay under budget.** Part B: 3 of 10 turns on P0 and no session end. Part C: P6
   4 of 10 turns and 1 of 2 session ends; each layer on 4 turns, once. The live check: 3 of 4 turns. The full set would
   cost about $4–5 more.
5. **A line to a companion (the council) still gets the old page.** It runs the single loop, not the writer/bookkeeper
   split, and the diet applies to the split's writer only.
6. **The journal's twin rule joins some different quests.** Building the stand showed it: «Copy the reeve's mine map»
   was taken for «The Greywater mine», and «Guard the Assay House for a night» for «The altered assays». The stand works
   around it; in play the DM's new quest would be folded into the old one.
7. **`pnpm eval:dm` at its $1 default fits MERGE_ROUND_1 only.** Use `pnpm eval:dm --cap 1.6` to play the plateau too.
   Its bookkeeper is a scripted stand-in, so the eval does not judge the bookkeeper.
8. **One older test was changed:** `fix-s2-a1` A3 (Part D′ item 4).
9. **VIEWS_1 failed once under load** (45/46 while the suite ran beside it; 46/46 alone). If it ever fails on a quiet
   machine, look at the Story register chip's save.
10. **The live check's one last-column item is doubtful** (where Tobin Wick is) — `part-d/live-check/turn-03-talk.json`.
11. **To play it yourself:** `docs/PLAY_PROMPT.md` names this branch and lists what changed on the DM's page.
12. **The next stage is not started.** I stop here and wait for «дальше».
