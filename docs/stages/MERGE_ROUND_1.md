# MERGE_ROUND_1 — the three branches of round 1 into one, the owner's eight decisions, and the language finished

Round 1 (2026-12-07 23:5x → 12-08 02:3x LA) closed three stages on three branches from `claude/play-2b`:
**VIEWS_1** (`claude/views-1`, code ba226921, docs 817f2e2c; the play-2b hotfix f528635e inside it as a fast-forward),
**FIX_PLAY_1** (`claude/fix-play-1`, code 096f6a74, docs c9dc9610; the hotfix *not* merged there) and
**SHADER_DIET_1** (`claude/shader-diet-1`, e622bd48, from the hotfix; shader files, `glsl.ts`, `shapes-glsl.ts`,
`effects-glsl.ts`, `scripts/gl-check.mjs`, their tests, the report, and `docs/runs/shader-diet-1-room.patch` not
applied). Read the three reports whole first (`docs/runs/<stage>-report.md` on each branch), then
`docs/stages/PLAY_2_FIX_LIST.md` §H–§J on `origin/claude/handoff` — the owner's game stops at turn 9 and resumes on
this stage's branch. The owner answered the three «Needs the owner» lists in the planner's room on 12-08 11:06; his
decisions are Part 2 below, verbatim in effect.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Fable 5.2 if the session offers it — else Opus 5.5, and the
report says which**; ultracode off; **set the autocompact threshold to the maximum before the first message**), branch
**`claude/play-3` from `origin/claude/views-1`** (817f2e2c). Report `docs/runs/merge-round-1-report.md`; progress
`-progress.md`. English, briefly. Nothing to `main`; no force-push; no rewriting pushed commits. **Ceiling $5** — $0 for
Parts 1, 2 and 4's checks; Part 3 and Part 4's real-DM proofs through **OpenRouter pinned** (`allow_fallbacks: false`),
keys by name from the environment, never printed; 402 stops the part; a refusal is quoted verbatim; every app, build,
test and browser process with `APP_*` and `*_KEY` removed; `.env.local` never written; synthetic fixtures only — the
owner's campaign is not here. The «Needs the owner» list at the end is answered in the planner's room: write it and stop.

## Part 1 — the merge ($0)
1. `git merge origin/claude/fix-play-1` onto `claude/play-3`. Expected conflicts: the game screens (FIX_PLAY_1 renders
   `cardLines` and the out-of-game line on both; VIEWS_1 rebuilt the ribbon, the Story layout and the surface),
   `DEV_STATUS.md`, the ordered-migrations test (two additive migrations arrive: `202612080911_views_1_opening_batch.sql`
   and `202612090101_fix_play_1_card_lines.sql` — both stay, in date order), and tests both stages updated. Resolve by
   keeping both behaviours; where a component was rewritten by VIEWS_1, carry FIX_PLAY_1's lines into the rewrite.
2. `git merge origin/claude/shader-diet-1`. It changes only the shader files, `scripts/gl-check.mjs` and tests; VIEWS_1
   did not edit the shader files, so this should be clean. Then **apply `docs/runs/shader-diet-1-room.patch`** (the
   room's fragment is `effects-room.ts`, now in the same tree): `git apply --check` first; its tests and the readback
   must hold (the report: 7.8k tokens, the same pixels).
3. Gates on the merged code: typecheck, zero-warning lint, the full suite, `next build`, **both headless checks** —
   `scripts/views-1/check.mjs` (46) and `scripts/engine/fix-play-1-check.mjs` (10) — on one production build, and
   `scripts/gl-check.mjs --proxy-only` (the table must match SHADER_DIET_1's «after»).

## Part 2 — the owner's decisions ($0; the one layer-1 sentence proven in Part 4)
Each is one change with a test; the owner's words are in PLAY_2_FIX_LIST §J.
4. **Frames:** the «Frames: every turn / on request» setting applies in every layout (today only Classic draws per
   turn); **a new campaign starts on «on request»**; the button draws one frame everywhere.
5. **The opening batch stays on by default**, and the panel's line shows the count and the cost before it runs:
   «drawing the starting set: N pictures ≈ $X at <model>, M of the daily cap».
6. **Town «fit» shows the whole map**, bands and all; the filled view is a zoom step above it, never the minimum.
7. **Story drops the shell's header**: the breadcrumb goes to the rail's top, the model and save controls into the
   input card's toolbar (the model chip is there already). Nothing above the story column.
8. **The yes / no chip of a resource question sends at once** — one click, no text in the box.
9. **Time and exposure are not resources.** The ruling rule (roles.ts, EN and RU) says so in one line: a resource is a
   thing that counts down on the sheet — a slot, a charge, coin, hit points; a minute of attention or being seen is a
   cost that is named, never asked.
10. **The repaint rule gains its third trigger**: a lasting change of the place written to its record (crates gone, a
    scorch on the stones, a door broken) repaints the place; the hour band and the weather stay; a turn alone never.
11. **«Roll first, then tell what the roll found»** — one sentence in layer-1 (EN and RU): when a check is called for,
    the card comes before the findings, and the prose after it tells what the roll came to. (FIX_PLAY_1 found all 10 of
    10 roll turns putting the card last; the refusal repairs it after the fact — this removes the cause.)
12. **The threshold rule gains**: *what appears does not act further until the hero answers* (turn 7's boat slid one
    beat past the stop).

## Part 3 — the language, finished (≤ $3)
13. **(d) on t5 and tc** (FIX_PLAY_1's fixtures and harness, `scripts/eval/`), so (d) stands on the same four turns as
    (a), (b), (c) — ≈ $0.6.
14. **The Haiku scoring pass** over every record of Part 3 (`scripts/eval/fix-play-1-score.mjs` is ready): the eight
    lines and the form score against the owner's exemplar — ≈ $0.05. The table in the report gets its scored column.
15. **(b′)** — the cleaner (b): the voice layer off *and* speech dropped from the Character Model — on the four turns,
    ≈ $0.6. It answers whether the fragments live in the profile text or in the model's reading of «terse».
15a. **(e) — the lean layer, never run** (FIX_PLAY_1 launched on the stage file of 23:41; the (e) variant, the
    instruction-mass column, the exemplar anchor and the eight scoring lines were added to that file 23:59–00:33 and
    did not reach the session): the register block and the voice layer replaced by one instruction of ≈ 60 words in
    our own words — plain, clear language anyone can follow; no metaphors, idioms or flourishes; direct statements of
    what the hero sees, hears and does; short sentences; speech in whole sentences; numbers on the card, never in the
    prose; everything else of the layer stays. On the four turns, ≈ $0.9. **This is the owner's hypothesis** («может,
    мы просто перегружаем DM-модель»), and its row is the one the table is for. Every variant's row carries **the
    instruction mass in tokens** (the system blocks before the story, measured), and the report plots readability
    against mass. The scoring (item 14) uses FIX_PLAY_1.md's eight lines and the owner's exemplar of form as the
    rubric's anchor (that file on `origin/claude/handoff`, Part 3 items 7–9 as they stand now, not as the session
    read them).
16. **(f)** — the competitor's plain-language instruction **verbatim**, in place of the register and voice blocks,
    on the four turns, scored like the rest: the text is `scripts/eval/fixtures/fix-play-1-variant-f.txt` on
    `origin/claude/handoff` (356 characters, the owner's paste of 12-08 00:02 as read from his screen; his call that it
    may be committed). Copy it into the branch's fixtures and run; ≈ $1. (e) against (f) says whether the words matter
    or only the brevity.

## Part 4 — proof (≤ $1)
17. Turn 7 re-proven with item 12 on the real DM (≈ $0.3): the right answer ends with the figure at the stern looking
    at the hero and the question. One roll turn with item 11 (≈ $0.3): the card before the findings, the outcome after
    it, no refusal needed (the diagnostics show none).
18. Typecheck, zero-warning lint, the full suite, build, both headless checks again on the final code; the three tabs
    and Story screenshotted at 1440×900 after items 4–7.

## What the report holds
The five lines at the top: the branch and commit; pass/fail per part with the merge's conflicts listed by file; the
Part 3 table completed (a/b/b′/c/d[/f] × eight lines + form score × four turns, with the instruction mass per variant);
the cost ledger; the model. Then «Needs the owner — answered in the main room»: the two migrations to apply to his
database (the exact files), anything the merge could not reconcile, and the GL check to run on his GPU
(`node scripts/gl-check.mjs --backend d3d11 --channel msedge` — the planner runs it from the owner's machine as before).

## Launch prompt
Read `docs/stages/MERGE_ROUND_1.md`, `docs/stages/PLAY_2_FIX_LIST.md` (§H–§J) and `docs/CLOUD.md` on
`origin/claude/handoff`; `docs/runs/views-1-report.md`, `docs/runs/fix-play-1-report.md` and
`docs/runs/shader-diet-1-report.md` on their branches, whole. Branch `claude/play-3` from `origin/claude/views-1`.
Parts 1–4 in order; ceiling $5 through OpenRouter pinned, keys by name, never printed; every process with `APP_*` and
`*_KEY` removed; synthetic fixtures only. Write `docs/runs/merge-round-1-report.md` with the five lines at the top and
the completed Part 3 table; the «Needs the owner» list at the end — then stop.
