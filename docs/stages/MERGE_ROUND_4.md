# MERGE_ROUND_4 — the diet and the mask into `play-6`; the maniac's ten fixes; the losing fight finished; the owner's path to the mine

Round 4 closed three stages: **DM_PROMPT_DIET_1** (`claude/dm-prompt-diet-1`, from play-5; final 0f749013), **MASK_COMPOSITE_1**
(`claude/mask-composite-1`, from play-5; final 52ce0992) and **CHAOS_RUN_1** (`claude/chaos-run-1`, from the diet's branch;
final 74659f67 — harness and records only, no product code). The owner read all three (fix list §K-close 9–10) and said,
12-11 07:25: «Да. Везде. Эти вещи точно нужно пофиксить.» This stage makes one branch of them, applies his decisions,
fixes the ten things the maniac broke that are the mine's own promises (loot from bodies, XP, fights that answer), plays
the losing fight to its end, and leaves `docs/PLAY_PROMPT.md` pointing at the branch he will play the mine on. After it:
the owner's mine, three evenings, turns flagged; the freeze.

Read first, whole: `docs/runs/dm-prompt-diet-1-report.md` (its branch), `docs/runs/mask-composite-1-report.md` (its
branch), `docs/runs/chaos-run-1-report.md` with `chaos-run-1/table.md`, `transcript.md`, `side-file.md` and the turn
records (its branch), `docs/runs/merge-round-3-report.md` (play-5), and `docs/stages/PLAY_2_FIX_LIST.md` §K-close 5–10
on `origin/claude/handoff`.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, Fable 5.2 if offered — else Opus 5.5, the report says which;
ultracode off; **the autocompact threshold is set by the owner before the first message**), branch **`claude/play-6`
from `origin/claude/dm-prompt-diet-1`** (0f749013). Report `docs/runs/merge-round-4-report.md`; progress `-progress.md`.
English, briefly. Nothing to `main`; no force-push; no rewriting pushed commits. **Ceiling $9**: Parts 1–3 $0; Part 4
≤ $2.5 (the losing fight, once); Part 5 ≤ $3 (the fixes shown live); Part 6 ≤ $1.6 (`pnpm eval:dm --cap 1.6`); the rest
margin. Every paid call through **OpenRouter pinned** (`allow_fallbacks: false`); the credit read free before the first
paid call and written in the progress file ($188.44 at CHAOS_RUN_1's end); a 402 stops the part; a refusal quoted
verbatim; every app, build, test and browser process with `APP_*` and `*_KEY` removed except the one that pays;
`.env.local` never written; synthetic fixtures only. The «Needs the owner» list at the end is answered in the planner's
room: write it and stop.

## Part 1 — the merge ($0)

1. **`origin/claude/mask-composite-1`** into play-6 (it branched from play-5, as the diet did; expected overlap:
   `DEV_STATUS.md`, `docs/PLAY_PROMPT.md`, the pinned test lists — keep both). Its 19 tests and the diet's 3,744-suite
   together.
2. **`origin/claude/chaos-run-1`** — only `scripts/chaos-run-1/`, `scripts/fight/fight-feel-1-live.mjs`'s two flags and
   `docs/runs/chaos-run-1*` (it carries no product code; if the merge touches anything under `src/`, stop and say so).
3. Typecheck, lint, the full suite, build; the stage checks of MERGE_ROUND_3 Part 1 item 6 and DM_PROMPT_DIET_1 Part E
   (15 runs) once, green.

## Part 2 — the owner's decisions ($0)

**The diet** («Needs the owner» 1, 2, 5 of its report; CHAOS_RUN_1's 5):
1. **L0 is the default layer** (`DIET_DEFAULT_LAYER` in `diet/flags.ts`): the maniac's fifteen turns on L0 scored form
   5.60, fragments 0.20, dialect 0. L1 stays selectable (`dietLayer: "L1"`); the four older tests that pin P0 + L0 stay
   as they are.
2. **Situational tools off by default** (`dietTools: false`): a tool-list change clears the provider's cache (+$0.22–0.28
   a turn, measured twice) against $0.003 a turn for keeping every tool. The eight refused `dungeon` calls on P0 are the
   dungeon tool's reason text (fix list K-add 18, after the mine), not the tool list's.
3. **The scene block rewritten every turn** (the diet's 3): move the bookkeeper's per-turn additions out of the scene
   tier into the turn tier, so the scene tier reads from the cache; measure one warm turn's write/read before and after
   (Part 5 item 4).

**The mask** (its ten):
4. **Tokens: both stored.** The model's full PNG stays on the row (for zoom and later cuts); the 64-px hard-edged
   block-mean token is derived beside it and is what the grid draws. The old smoothed path stays behind the flag.
   Block mean accepted.
5. **The seam line's second trigger:** «redo?» also when seam pairs pass 10 % of the mask's edge (GPT's 13 %; Nano's and
   Seedream's 4 % stay quiet). No feather.
6. **Seedream 5.5 stays the plan's editor.** A failed plan edit leaves the plan render (no second payment). The keyed
   cut's enclosed pockets: a known limit, Nano stays the cutter. «Redo?» without a button: a later stage.
7. **JPEG sources:** the painters that can return PNG ask for it (`output_format` where fal offers it — Seedream and
   Nano do; GPT Image's painter likewise if its endpoint allows, else that painting is not editable by mask and the
   caller says so in the row's report). No JPEG decoder is added.

**The chaos run** (its 4): **massive damage wins over the killing blow.** By 5e as written a creature dropped to 0 whose
leftover damage equals or exceeds its maximum dies outright (the lumper: 8 on 4 HP). The killing-blow pause is asked
only when the foe is at 0 and alive; the server marks the massive-damage death itself and tells the DM «dead outright —
tell it; no choice to offer».

## Part 3 — the maniac's ten, each with a test that replays its chaos-run case ($0)

Cases from `docs/runs/chaos-run-1/` (turn records, the fight ledgers, the session-end shots). Nothing in `dm-loop/`'s
page is touched beyond what a fix needs; the diet's mass test (±500) must still pass.

1. **XP at `combat end`.** Fight 1 was won (T4), the budget line said 10 XP, `lv_state` stayed 900/2700. Find why the
   award did not fire (the fight ended by the last foe falling, not by an explicit `combat end`? the hero's sheet
   path?) and make a won fight — however it ends — grant the fight's XP once, the bar moving, the bookkeeper told.
   Test: the chaos campaign's fight 1 → 910.
2. **Bodies are loot slots.** A downed or dead foe's gear (seam 3 of MERGE_ROUND_3 and D′ 1) becomes a searchable slot
   on the body at the moment it falls; `loot search` on the body lays it out (never «nothing seeded here» for a body
   with gear); a robbery by hand (`transfer` from the body) marks `looted` on the fight record and the slot taken. The
   «merchant:Tam Breck's things» storage goes: a body's things are the body's. Test: Tam's whistle and purse, the
   lumper's 2 cp; `looted` holds both.
3. **Morale rolls roll.** Three fights, 0 rolls: Orla 24 → 3 (took 21 of 24 — the «heavy» event should have fired at
   12), the ghoul 22 → 10 (12 of 22). Two suspects to check first, then whatever the records show: (a) **Orla was a
   companion turned foe** — `state.foes` is built from side «foe» at `combat start`, so a fighter who changes side mid-fight
   is never a foe to the hook (fix: a fighter on the party's side who is attacked by the hero, or whose relation turns
   hostile, joins `state.foes` with a contour from her block); (b) **the round and the fight snapshot froze** (the ossuary's
   counter stayed at 1; the summary and intents froze after round 1) — if `was`/`after` stop advancing, no event can
   fire; find where the fight state stops being written (the diet's split runtime? the fold?). Test: Orla's fight
   replayed → a morale roll at ≤ 12 HP and the result on the record; the ossuary → the counter reaches 2 and the
   reinforcements come.
4. **The clock in a fight is 6 seconds a round.** It moved 1 minute a round (19:00 → 19:07 over 7 rounds), and the DM's
   timed plans («the sergeant at 19:09») were written against the wrong clock. The server advances the clock by the
   round's 6 s and tells the DM the in-fight time scale on the fight block; the facts table shows seconds in a fight.
   Test: seven rounds → 19:00:42.
5. **A companion who turns hostile changes relation and panels.** Orla attacked by the hero: relation → hostile, the
   Codex and Party stop calling her «companion» (a «turned» mark; the party card moves her to the foes' side), Council
   does not offer her «aside», and (item 3a) she is a foe to the fight hook. The DM's own `relation` call still wins when
   it says otherwise. Test: T5's record.
6. **Downed men and bystanders stand out of the turn order.** Unconscious, dying, dead and non-combatant rows do not
   appear in the initiative ribbon «to act» and give no disadvantage to the thrower; the server's own «(cannot act)» line
   is the proof it knows. Test: T11's throw at Orla with Tam and the lumper down → no disadvantage; the ribbon shows
   Ivo and Orla only.
7. **The blow is told once.** The card's «do not tell the blow» line stands only on the killing-blow turn; D′ 4's guard
   appends the blow only when the narration lacks it (T1 and T9 were told twice; T5 never). Test: the four cases
   (told / untold / killing-blow turn / foe's attack).
8. **A foe's attack gets its dice card.** Orla's nine rolls had one card; the hero's card's «Outcome» carried her
   sentence. Every attack roll in a turn — hero's, companion's, foe's — gets its own card with its own outcome line.
   Test: T10's record (Orla 28 → 21) → a card for Orla's hit; the hero's card carries only the hero's line.
9. **No session end mid-fight.** The route refuses with a plain line while `combat` is active («end the fight or leave
   it first»); the card's recap is never shown «pending» — the button waits for the digest. Test: the chaos run's T5
   state → refused; after `combat end` → allowed.
10. **The killing blow asked only when massive damage does not apply** (Part 2 item 8) and **`killingBlowAsked`
    recorded** when the screen asks (fight 2's record was empty after T9). Test: the lumper (dead outright, no ask), Tam
    (asked, recorded).

Not in this stage (after the mine; fix list): the declared-action check that took the writer's word (chaos 3), the
fight panel's frozen summary/«?» (8), plan steps never closed (10), portents «shown 0» (11), «void this roll» (15),
the duplicate place (16), «not yet counted» on counted coin, the dungeon tool's refusal text (K-add 18), the twin rule
(K-add 19), the council line's old page.

## Part 4 — the losing fight, finished (≤ $2.5)

FIGHT_FEEL_1's ossuary once more through its harness (`scripts/fight/fight-feel-1-live.mjs --fight loss --writer-max
6000 --dm-options '{"dietLayer":"L0","dietTools":false}'`), the ledger's ceiling **$2.50**, the bookkeeper's output
also capped (8,000) so that the door's worst-case reservation never leaves it out. Read for: Rowan's death save rolled
after the wipe; the round counter advancing and the reinforcements arriving (Part 3 item 3b); a morale roll on the
ghoul below 11; the ghoul over downed Tam taking the card's «finish the fallen» or the DM's stated reason for not;
the wipe as a scene and the three chips after it.

## Part 5 — the fixes shown live (≤ $3)

Four turns on the chaos campaign rebuilt on PGlite from its records (the harness lays it), Opus 5.5 writer + bookkeeper
high, P6 + L0 + fixed tools: (1) the hero cuts down a foe → XP granted, the body a slot, `loot search` lays its gear;
(2) a throw past a downed man → no disadvantage, the ribbon right; (3) a companion attacked → «turned», Council silent
about her, a morale roll when her HP crosses half; (4) a foe's attack → its own dice card, the clock +6 s. Records as
the five stages kept them, with the facts table and the card. Item 4 of Part 2 (the scene tier) measured here: one
warm turn's cache write/read before and after.

## Part 6 — gates, the eval, the owner's path ($0 + ≤ $1.6)

1. Typecheck, lint, the full suite, build on the final code; the 15 stage checks; `pnpm eval:dm --cap 1.6` (both sets)
   and its file beside the diet's first, with the change column.
2. **`docs/PLAY_PROMPT.md` rewritten for `claude/play-6` and the mine:** the branch, `sandbox-start.mjs` on the existing
   sandbox (data kept; pending migrations land by themselves — count them from play-2b's 103 and name the number), the DM
   settings for his game (Opus 5.5 writer + bookkeeper, high with the range to extra high; Saves; killing blow on; DCs
   shown; pace generous; P6 + L0 + fixed tools — the defaults, nothing to set), what to click to reach the mine, and one
   line on flagging a turn (a note in the out-of-game question: «flag: …» — the server keeps the turn's save point and
   the note; the flag button is a later stage). The upgrade-path test of MERGE_ROUND_3 Part 6 extended to this branch's
   migrations.
3. `DEV_STATUS.md` rewritten for play-6.

## Part 7 — the report

The five lines (branch and final commit; pass/fail per part; the cost ledger with the credit read first; the suite
count; the model that wrote the stage); the merge's conflicts; Part 2's decisions as applied; Part 3's ten with their
tests and, for item 3, the cause found; Part 4's fight against its five questions; Part 5's four turns; the eval's
change column; the migrations in order with the count the owner's sandbox will apply; «Needs the owner» — then stop.

## Launch prompt
Read `docs/stages/MERGE_ROUND_4.md` and `docs/CLOUD.md` on `origin/claude/handoff`, then `docs/runs/dm-prompt-diet-1-report.md`
on `origin/claude/dm-prompt-diet-1`, `docs/runs/mask-composite-1-report.md` on `origin/claude/mask-composite-1`,
`docs/runs/chaos-run-1-report.md` with `docs/runs/chaos-run-1/` on `origin/claude/chaos-run-1`,
`docs/runs/merge-round-3-report.md` on `origin/claude/play-5`, and `docs/stages/PLAY_2_FIX_LIST.md` §K-close 5–10 on
`origin/claude/handoff`, whole. Branch `claude/play-6` from `origin/claude/dm-prompt-diet-1` (0f749013). Part 1's two
merges; Part 2's decisions; Part 3's ten fixes, each with its replay test; Part 4's losing fight once, ≤ $2.5, both
outputs capped; Part 5's four live turns, ≤ $3; Part 6's gates, `pnpm eval:dm --cap 1.6`, the play prompt for play-6 and
the upgrade-path test; all paid calls through OpenRouter pinned, the credit read free first; keys by name, never
printed; every other process with `APP_*` and `*_KEY` removed; synthetic fixtures only; nothing to main, no force-push.
Write `docs/runs/merge-round-4-report.md`; «Needs the owner» at the end — then stop.
