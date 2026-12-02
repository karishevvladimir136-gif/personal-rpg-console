# DM_LAYER_2 — the content layer: seeds by place, fronts and arcs, the measure of a campaign that does not sag

Owner (2026-12-01 15:52 → 16:20 LA): «у нас сильная форма — а щас мы сделаем оч крутое содержание»; «тайный слой можно
сделать ещё лучше… как сделать разъёбную кампанию, причём она может быть оч долгой — см. Critical Role — и не
провисать»; «ДМ-слой, ДМ-правила, ДМ-скил — и мы сегодня это всё вольём и затестим на короткой кампании». The record this
builds on: session 2 (2026-10-19, Beregost) — a strong simulation and an honest, mundane story, because the app gave the DM
no hidden layer and the wizard forbade one (key finding 2, `docs/runs/session2-owner-notes.md`); fixed 2026-10-20 by
FIX_S2 B1 (`src/lib/gameplay/dm-loop/hidden-layer.ts`: the truth, factions' hidden aims, 5–10 secrets not tied to a place,
2–3 clocks, a wonder, three clues, a false lead, the ban test, the act plan, voices). What the layer still lacks is in
`docs/DESIGN_LITERATURE.md` (read 2026-12-01): **seeds by place** with a pre-committed distribution, **a job per place**,
**intermittent reward at the door**, **fronts** that advance between sessions and **arcs** born from consequences, a
**villain with a long reveal**, **NPC disposition** that lives across sessions, and **a measure of sagging**.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Opus 5.5**, ultracode off), branch **`claude/dm-layer-2` from
`origin/claude/engine-2d-2`** (3b7e89e3 — the same base as ENGINE_2D_3A/3B, which run in parallel on `live2d*` files;
**this stage owns `src/lib/gameplay/dm-loop/*`, `src/lib/server/dm/*` prompts, `scripts/eval/*`, `tests/*` it adds, and
touches no `live2d`, `live2d-gl`, wizard or sketch file**). Report `docs/runs/dm-layer-2-report.md`; progress
`-progress.md`; ledger `-ledger.json`. English, briefly. Nothing to `main`. **Paid calls only in Part 6**, Anthropic
models **only through OpenRouter pinned** (`ANTHROPIC_PROVIDER=openrouter`, `allow_fallbacks: false`), keys from the cloud
environment, never printed, `.env.local` never written; every app process with `APP_*` and `*_KEY` removed except the
Part 6 runner, which reads the OpenRouter key by name; **ceiling $40**, guard at $36, 402 stops. Synthetic campaigns only;
no owner campaign, no campaign dialogue of his in the repository.

**The rule over everything:** the DM decides at prep, reads at the door. What a place holds is written before the hero
looks, and a rolled «empty» stays empty however the hero asks. The player never sees the layer; the owner sees it only
after opting in (as today).

## Part 1 — seeds by place
1. **`SeedTable`** in the hidden layer (`hidden-layer.ts` prep JSON gains `seeds`): for every place the region prep
   knows (and every place the DM later adds), one row — `kind: empty | small | thread | big`, `job` (one line: what this
   place does for the hero's story; «nothing — a place that is a place» is a valid job for `empty`), `what` (the thing
   found, for small/thread/big), `tiedTo` (a hero hook, a faction, a front, or null), `state: unvisited | visited |
   returned`. **The kinds are rolled by the server, not chosen by the model**: the prep asks for the places and their
   jobs; the server draws each kind from the campaign's distribution (default from the owner's words: empty ½, small ¼,
   thread ⅛+, big rare — ≥ 1 and ≤ 2 big per region) with the seeded dice already in the loop, then asks the model to fill
   `what` for the non-empty rows only. Seeds tied to a hero hook are the `big` ones first (Mulligan).
2. **Two kinds of secret** (Shea): the existing 5–10 «secrets not tied to a place» are **floating** — the layer caps how
   many may be revealed per session (default 3) and counts; placed seeds are the table above.
3. **At the door**: the turn context shows the DM the seed row of any place the hero is at or acts on («this house: empty;
   job: a place that is a place»); the DM's instructions get the rule in one paragraph — read the row; an empty place is
   told well (dust, who was here, the weather in it) and holds nothing; never upgrade; a `small` is a small; a `thread`
   leads to its `tiedTo`. A guard in `execute.ts`: a turn whose committed records add an item, a clue or a person to a
   place whose seed is `empty` is flagged in the ledger (not blocked — logged, for the measure).
4. **Returned seeds** (Mercer's buffalo): leaving a region marks its unvisited `thread` and `big` seeds `returned`; the
   next region's prep receives them as material to re-skin.

## Part 2 — fronts, arcs, the villain, dispositions
5. **Fronts** (`clock.ts` gains `Front`): 3–5 per campaign, each with `threat`, `impendingDoom` (what happens if nobody
   acts), a clock, `grimPortents` (3–4 steps, each a visible sign in the world), and the people behind it. The clocks of
   fronts advance **between sessions** by the digest (one segment per session by default, two if the hero ignored it;
   none while the hero is acting against it) — the world moves while the hero sleeps (Iyengar's «here's what you don't
   see», AW's «think off-screen too»). A portent that lands is a line the DM must show within the next three turns.
6. **Arcs**: the act plan (FIX_S4) becomes one arc; **an arc's end is an event** — when the act plan completes or the
   hero gives the account, the digest runs the prep **again** with: the consequences on record, the fronts' state, the
   returned seeds, the hooks not yet bitten — and writes the next arc's truth, errand and acts **connected to the
   campaign's truth** (Mercer: «pulling in the consequences for what has already transpired»). The campaign truth is
   fixed; arcs are born from it and from play.
7. **Spotlight**: each arc's prep names the hero hook it is for (company: each character in turn, MULTI_HERO A8); the
   layer keeps a count per hook; the next arc prefers the least-served.
8. **The villain**: one per campaign with an archetype (Mercer's five: schemer, tyrant, sophisticate, misguided fool,
   monster), a network (two or three named people), a `reveal` with 3–4 clues to pepper across arcs, and an honest
   disposition («not all villains think they're villains»). Lives across arcs; may die when the dice say.
9. **Disposition**: every named NPC on record gets `disposition: hostile | wary | indifferent | friendly | devoted`
   with a reason line; the bookkeeper updates it from the turn (a line in its output); the DM's turn context shows it
   for everyone present; the digest keeps it across sessions (Mercer: «note what their disposition is towards the
   players… for future use»).

## Part 3 — the DM's instructions, the content block ($0)
10. One block beside the voice layer (`CONTENT_LAYER_RU` / `_EN`, ≤ 500 tokens, prose not list): read the seed at the
    door; intermittent reward; every place has a job; a front's portent is shown, not told; downtime is a scene (Howard);
    three clues to any truth (Alexander); «not written — did not happen» (Mercer); tone as physics — the one line from the
    setting package or the owner's «what I like» that says what happens when the hero takes a risk. Printed in full in the
    report for the owner's wording.

## Part 4 — the measure of sagging ($0)
11. `scripts/eval/lib/content-metrics.mjs` over any campaign's journal: hooks per turn (a turn with no new question, lead,
    threat or price = no hook; the 10-29 rule «one turn in three without a hook»); clock segments advanced per session;
    threads opened / closed per session and the open count (the rule «no new thread while more than two hang»); turns
    since the last consequence on record; scene repetition (same place, same people, same want twice in a row); empty-seed
    violations (Part 1's flag); floating-secret reveals per session against the cap; spotlight balance per hook;
    disposition changes per session. One table per session, one per campaign; a «sag index» is **not** invented — the
    columns are reported, the owner reads.

## Part 5 — proof ($0)
12. Tests: seed drawing matches the distribution over 1,000 draws; empty stays empty through a prep rebuild; a front
    advances only between sessions; an arc end triggers exactly one prep; disposition parses and survives the digest;
    the metrics on a fixture journal give known numbers. Typecheck, zero-warning lint, build, the full suite.

## Part 6 — the short campaign, played (≤ $40)
13. **The player agent plays it.** GAME_PLAYER's harness (`docs/stages/GAME_PLAYER_1.md`; the runner in `scripts/eval/`
    as it stands on this base) with Opus 5.5 as the player and Opus 5.5 as the DM, both through OpenRouter pinned: a
    synthetic fantasy campaign written by the session (not Greywater, not any owner world; one hero with two hooks in the
    backstory), **three sessions of ≈ 12 turns**, the digest between them, one arc end inside. Record the prep (seeds,
    fronts, villain), every turn, the ledger. Then Part 4's metrics per session, and three checks by hand in the report:
    did an empty seed stay empty when the player broke in (quote the turn); did a front's portent appear in play; did the
    second arc's truth come from the first's consequences (quote both). Cost, cold, before the run: ≈ 36 DM turns + 36
    player turns + 2 preps + 3 digests at the recorded per-turn prices — stop at the guard.
14. **The owner plays it** (not in this session): `docs/PLAY_CONTENT_PROMPT.md` — a local-session prompt: on the merged
    branch (after 3A/3B/this), the wizard, his own world words, a short campaign to its first arc end; what to look at:
    break into three doors and say what was there; wait a session and see what moved; where it sagged.

## What the report holds
Six lines at the top: seeds drawn and read at the door (violations / doors) · fronts advanced between sessions · an arc
end wrote the next arc · villain and dispositions on record · metrics table built · the three-session run played
(cost) — each a number or the first failing step; the content block in full; the metrics tables; the three hand checks
with quotes; «Needs the owner»: the distribution defaults; the block's wording; the hooks the run did not bite.

## What we expect (recorded, not scored)
Planner: the empty-seed rule is the one the model breaks first (it will want to put something behind the door — the
flag count tells us how often); fronts give the clearest change in the hooks-per-turn column; the second arc's truth is
the hardest part to make come from consequences rather than from the model's taste; the player agent breaks into doors
less than the owner would. Owner: by the quotes and by his own short campaign.

## Launch prompt
«Read `docs/stages/DM_LAYER_2.md` to the end (on `origin/claude/handoff`), `docs/DESIGN_LITERATURE.md`, and on
`origin/claude/engine-2d-2`: `src/lib/gameplay/dm-loop/{hidden-layer,clock,digest,private-notes,execute,voice}.ts`,
`docs/stages/GAME_PLAYER_1.md` and the player runner under `scripts/eval/`. Branch `claude/dm-layer-2` from
`origin/claude/engine-2d-2`. ENGINE_2D_3A and 3B run in parallel on their own branches: touch no `live2d`, `live2d-gl`,
wizard or sketch file. Do Parts 1–6 in order, commit and push after each; paid calls only in Part 6, Anthropic via
OpenRouter pinned, keys from the environment by name, never `.env.local`, ceiling $40 with a guard at $36, every call in
the ledger; synthetic campaigns only. Write `docs/runs/dm-layer-2-report.md` with the six lines at the top, the content
block in full, and `docs/PLAY_CONTENT_PROMPT.md`; push. Nothing to main. English, briefly.»
