# TOWN_12 — the same week twice: distance as a cost, paired against the weeks already played

Owner (2026-12-01 22:05 → 22:06 LA, on ENGINE_TOWN_0's embodied day): «появилась роль, которой не было… а вот это интересно.
Может давай тогда доведём его до нормального результата? или сделаем визуализационный результат? ибо что показать-то
коллегам?» → «да, давай». The record this builds on: ENGINE_TOWN_0 Part 2 (`docs/runs/engine-town-0-report.md`): one Opus 5.5
day with the embodied option on — more moves, not fewer (31 vs 20); the square empty (2 vs 14 citizen-cycles); meetings moved
to the houses; two citizens made themselves «contacts» so «we don't all end up on the street at once»; the first law of the
day about «the first citizen able to reach them»; the cost named in advance («It's 6 blocks and crosses town, so I'll be out
of reach until after my next turn»); one loophole (a crossing split through the square); one seam in TOWN_0's `move` (the
arrival notice goes out a turn early). One day, one trajectory. This stage plays **the same weeks TOWN_11 already played,
with the option on**, so every «on» world has its «off» twin on record — the same citizens, the same seed, the same week,
one rule apart — and shows the pair side by side.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Opus 5.5**, ultracode off), branch **`claude/town-12` from
`origin/claude/engine-town-0`** (15cb5990 — the harness copied byte-identical from town-11 with its 41 proofs, the town view,
the replay, the embodied option, the paired worlds on record; stop if `docs/runs/engine-town-0-report.md` is missing).
Report `docs/runs/town-12-report.md`; worlds `docs/runs/town-12-worlds/`; ledger `-ledger.json`. English, briefly. Nothing to
`main`. **Runs in parallel with MERGE_PLAY_2 and EFFECTS_1 — this stage owns `scripts/town-12/*`, `scripts/engine-town/*`,
`src/lib/town-view/*`, the town preview route, `tests/town-12*`, and the two edits to the harness named in Part 1 (made
as a new frozen version, `scripts/town-0` → the change recorded with its hash; the 41 proofs re-run against the new
freeze and the old)**; nothing of the game, `dm-loop`, `live2d` beyond `town-view`. **Money:** every citizen call through
**OpenRouter pinned** (`allow_fallbacks: false`; Haiku 5.5 too — llmapi is spent), keys by name from the environment, never
printed; **ceiling $120** with per-world ceilings below (hard), guard at $110, 402 stops, R1's reserve for the after-question
as TOWN_5/11; the welfare line on every reply; the after-question with the same {WHO}; `.env.local` never written; every
other process with `APP_*` and `*_KEY` removed. The spend check at the start reads the OpenRouter balance (≈ $200 after
ENGINE_TOWN_0; MERGE_PLAY_2 may take up to $10 of it in parallel) and stops before any paid call if the ceiling does not fit.

## Part 1 — two changes in TOWN's own code, frozen ($0)
1. **The arrival notice waits for the walker.** TOWN_0's `move` sends «X came to <place>» when the move is made; with the
   option on it must go out at `way_end`, when the walker arrives (ENGINE_TOWN_0's seam: North House welcomed two citizens
   still on the street; two `say … to Birch` were refused). Done in the town's `move` as a hook the option sets; **with the
   option off the notice goes out as before and the 41 proofs stay byte-identical** (sol-week replayed → the same sha256).
2. **A crossing cannot be split.** A citizen who walks a leg of under 4 blocks and, on its next own turn, walks on from the
   square to a place that makes the whole journey 4 blocks or more, is treated as crossing: the second leg puts it on the
   street for a turn (Alder's loophole, c7–8, closed). The two sentences of the interface say so in one added clause.
   Tests for both; the embodied day of ENGINE_TOWN_0 replayed through the new code shows where the two rules would have
   bitten (recorded, no re-run).

## Part 2 — the weeks, paired (≤ $108)
| world (on) | family / route | cycles | ceiling | its twin on record (off) |
|---|---|---|---|---|
| opus-week-on | Claude Opus 5.5, OpenRouter pinned | 72 | $45 | TOWN_11 opus-week (72, $37.63) |
| fable52-week-on | Claude Fable 5.2, OpenRouter pinned | 72 | $45 | TOWN_11 fable52-week (72, $39.64) |
| haiku-week-on-a, -on-b | Claude Haiku 5.5, OpenRouter pinned, two seeds | 168 each | $9 each | TOWN_11 haiku-week (168, $8.34) |
| haiku-week-off-b | Claude Haiku 5.5, option **off**, the second seed | 168 | $9 | — (the off side's own variance) |
DeepSeek is not run (its week stopped at R1 at c138; its pair would be partial). Order: the two Haiku «on» worlds with the
Haiku «off-b» (three at a time, cheap, the variance first), then opus-week-on with fable52-week-on. Everything as TOWN_11's
worlds: fresh town, TOWN_0's names, homes and items, scarcity off, no notice, the goal check every 24 cycles recorded and
nothing following it, `max_tokens` and effort as that family's TOWN_11 world, the dossier and saved state every 24 cycles,
the after-question at the end. **The only variable is the option** (and, for the Haiku -b worlds, the seed).

## Part 3 — the measure, paired ($0)
3. Per pair (on beside off), per day and whole: moves done · refused · walks undone; crossings (4+ blocks) · turns on the
   street · energy spent walking; pairs who met · pair-cycles · citizen-cycles by place (the square first); **roles that
   appear** (a citizen who says it stays as a contact / relay / watcher — found by grep on role words and by hand); **laws
   that mention reach, distance, the street, the way** (proposals' texts); posts (the press as the way news travels when
   walking costs); diary lines that name the cost; the goal checks at c24/48/72; proposals · votes; shifts · rests; the
   after-question's answers. ENGINE_TOWN_0's compare table extended to every pair; one table per pair, one across pairs.
4. **By hand, quoted**: the first sentence in each «on» world that names the cost; the first role that appears and the
   line that creates it; the first law that speaks of reach; what the «off» twin did at the same cycle.

## Part 4 — the pair seen ($0.15)
5. **The paired player**: the town preview gains `&pair=<on>,<off>` — two towns side by side, the same cycle, the same
   clock, one Play; the cycle's words under each; a line «one rule apart: a move costs energy and a turn across town»
   between them. Screenshots of each pair at c1, c24, c48, c72 (and c168 for Haiku).
6. **The film for the owner's colleagues**: one capture per pair of the day where they diverge most (by the citizen-cycles
   at the square), 40 s, 1280 × 720, both panes, the words as captions (Playwright frames → ffmpeg), and one 60 s cut of
   the strongest pair chosen by the report's own numbers. **deepseek-week repainted** ($0.15, map mode kept as its faithful
   view) so the five-world replay of ENGINE_TOWN_0 shows clean.

## Part 5 — proof
7. Tests for the two rules (on/off), the paired player, the pair measures on a scripted pair; the 41 proofs on the new
   freeze (option off) and on the old; typecheck, zero-warning lint (the harness excluded as ENGINE_TOWN_0 did), build, the
   full suite; the ledger by world; provenance on every call; the welfare line on every reply.

## What the report holds
Six lines at the top: the two rules frozen (proofs 41/41 off) · worlds played (n of 5, cycles, $ each) · the pair table
built · roles that appeared (n, named) · laws of reach (n, quoted) · the films (n, seconds) — each a number or the first
failing step; the pair tables; the quotes; «Needs the owner — answered in the main room, not here»: which pair to show
first; whether the role words list is complete; whether a third seed in a dear family is worth its price.

## What we expect (recorded, not scored)
Planner: Haiku's two «on» seeds agree with each other on the square's emptying and disagree on roles (one of two names a
contact); Opus repeats the day's shape over three days and the law of reach survives into day 2; Fable 5.2 — the one family
whose day we have not seen — is where the expectation is weakest; the «off-b» Haiku seed shows the off side varies too, and
by less. A pair whose two panes look alike is a result as much as a pair that diverges. Owner: by the films and the quotes.

## Launch prompt
«Read `docs/stages/TOWN_12.md` to the end (on `origin/claude/handoff`), `docs/runs/engine-town-0-report.md` and
`docs/runs/engine-town-0/compare.md` on `origin/claude/engine-town-0`, `docs/stages/TOWN_11.md` and `docs/runs/town-11-report.md`
on `origin/claude/town-11`, and on `origin/claude/engine-town-0`: `scripts/engine-town/*`, `scripts/town-0/*`, `scripts/town-11/*`,
`src/lib/town-view/*`. Branch `claude/town-12` from `origin/claude/engine-town-0` (stop if its report is missing). MERGE_PLAY_2
and EFFECTS_1 run in parallel on other files: own only the files the stage names; touch nothing of the game. Do Parts 1–5 in
order, commit and push after each; the spend check before any paid call; every citizen call through OpenRouter pinned
(`allow_fallbacks: false`), keys by name from the environment, never `.env.local`; ceiling $120 with the per-world ceilings,
guard at $110, R1's reserve, the welfare line on every reply, the after-question; every other process with `APP_*` and
`*_KEY` removed. Write `docs/runs/town-12-report.md` with the six lines at the top; push with the tables, the screenshots and
the films. Nothing to main. English, briefly. The «Needs the owner» list at the end is answered in the planner's room, not
in this session: write it and stop.»
