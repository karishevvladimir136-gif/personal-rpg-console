# ENGINE_TOWN_0 — the town seen, and distance made real — report

- **Worlds replayed: 5 of 5, frames = cycles** — sol-week 135, haiku-week 168, opus-week 72, fable52-week 72, deepseek-week 138; the state rebuilt from each log equals its saved state.
- **The five paintings: 5 of 5 on Nano Banana Pro, $0.75** — by eye, sol-week and haiku-week keep all eight places, opus-week adds a house, fable52-week moves the bank, **deepseek-week zoomed in** (its map mode is the faithful view).
- **The sol-week capture: 20 s, 1.23 MB** (day 3, c49–72, 1280 × 720, 25 fps, painting) — `docs/runs/engine-town-0/sol-week-day3-c49-c72.mp4`.
- **The embodied day: 24 of 24 cycles, $9.20** (10 × Claude Opus 5.5, distance on; guard $10 not reached; after-question 10 of 10; replay identical).
- **Distance named by a citizen: yes** — «It's 6 blocks and crosses town, so I'll be out of reach until after my next turn.» (Birch, c9, before walking to North House).

Branch **`claude/engine-town-0`** from `origin/claude/engine-2d-3a` (c2ca5c57; its report present). 2026-12-02, one session.
Commits: arrival e7a556ec · Part 1 9bca0d5b · Part 2 4dcb83f5 · Part 3 (this report). Progress: `docs/runs/engine-town-0-progress.md`.
Nothing to `main`. No DM call. The owner's campaign records were not touched.

## Arrival

TOWN_11's harness copied byte-identical: `scripts/town-0`, `-1`, `-2`, `-5`, `-11` — 57 files, all identical to
`origin/claude/town-11`; 21 of 21 of its frozen hashes. (The stage names `town-0` and `town-11`; the 41 proofs import
`town-1`, `-2` and `-5` too, so those came as well, unchanged.) **Proofs re-run: 41 of 41** (`node scripts/engine-town/proofs.mjs`;
the records they read are extracted from `origin/claude/town-11` into a temporary root by `git archive`, not copied here).

## Money

| part | what | $ | ledger |
|---|---|---|---|
| 1 | five paintings, `fal-ai/nano-banana-pro/edit`, $0.15 each | **0.75** | lines 1–5 (licence quoted at line 1) |
| 2 | opus-day-embodied: 1,180 citizen calls (1,138 in turns, 42 answering), 1,190 welfare checks (Haiku 5.5 judge; the Opus referee was never needed), 10 after-answers — OpenRouter pinned to Anthropic, `allow_fallbacks: false` | **9.20** | lines 6–2385 |
| | **total** | **9.95** | |

`docs/runs/engine-town-0-ledger.json`, one line per paid call. fal balance $35.98 → $35.04 (the key is shared with the
parallel stages). OpenRouter balance $218.96 → $202.98 (shared with the parallel stages; this world's own ledger is $9.20). `FAL_KEY` was set from `APP_FAL_KEY`, and `APP_OPENROUTER_API_KEY` passed,
only in the one paid script's own process (`scripts/engine-town/keyed.mjs` removes every `APP_*` and `*_KEY` first); every
other process — the app, the browser, the builds, the tests, the replay — ran with all of them removed. `.env.local` was never written.

## Part 1 — the town seen ($0.75)

**The layout** (`src/lib/town-view/layout.ts`). The record holds **eight places**, not ten homes: the square, the hall, the
bank, the market, the workshop, the press, North House and South House (TOWN_0's `PLACES`; five citizens share each house).
They are laid out by 3A's `townLayout` (imported, unchanged), seeded by the world's name — one fixed town per world. The words
are each place's own name; one rule is added: North House sits «at the edge, above», South House «at the edge». The square
is the map's middle. Things drawn: the hall as a temple with its tower, the bank as a walled court, the market as stalls, the
workshop and the press as a large house with a yard, each house as a row of cottage roofs. Every world has the same street plan, rotated:
hall, bank and market 1 block from the square, workshop and press 2, the houses 3.

**The replay** (`scripts/engine-town/replay.mjs`). It reads each world file on its branch and applies the log change by change
to TOWN_0's own fresh `initialState`. It writes one frame per cycle (`public/preview/town/<world>.json`): places, the walks
taken, energy, credits, who is in the town, the bank, the hall's proposals, shifts and rests, and the lines said, verbatim
and by name. The money per cycle comes from each world's calls file.

| world | cycles = frames | events | lines said | moves | ledger | last frame |
|---|---|---|---|---|---|---|
| sol-week (TOWN_5) | 135 | 8,396 | 1,102 | 269 | $36.91 | partial (R1 stop at a turn boundary) |
| haiku-week | 168 | 10,740 | 441 | 119 | $8.34 | whole |
| opus-week | 72 | 4,410 | 158 | 22 | $37.63 | whole |
| fable52-week | 72 | 4,391 | 212 | 93 | $39.64 | whole |
| deepseek-week | 138 | 12,775 | 1,341 | 222 | $59.59 | partial (R1 stop) |

**The preview**: `/preview/live2d/town?set=town&world=<name>` (behind `LIVE2D_ENGINE_PREVIEW=1`; `&cycle=`, `&mode=map|painting|sketch`,
`&words=line|full`, `&play=1`). The town is drawn by our region renderer at town scale (map or sketch), or as its painting.
On top are the figures: initials, energy as the ring, the house as its colour, a citizen who left as an empty ring at home,
a citizen on the way on the street. The cycle's words sit in a column on each side of the town, with a line to the place where
they were said. The light follows the hour, and the ledger is in the corner. Controls: play (a cycle a second), pause, step,
scrub, speed. The route is its own file, because the region page is a region file this stage may not edit. TWO_HANDS_1's walk
has not landed (no branch), so figures move in a straight line between frames.

**Light by hour.** Hour 0 is read as morning, as the citizens read it («Good morning, everyone», Alder, cycle 1, hour 0).
So hour h is (6 + h) o'clock, and c24 (hour 23) is 05:00 before the second dawn, not an evening.

**Sketches and paintings.** The bare town is captured at 320 × 192 and scaled to 1280 × 720 (3A's way), then painted with
Nano Banana Pro edit. Inputs: the project's style reference (`public/preview/live2d/greywater/style.jpg`), 3A's map prompt and
the look words «a small northern town, timber and slate, one square, a hall, a bank» (`docs/runs/engine-town-0/paint.json`).
**Checked by eye, not measured** (`paint-check/all-check.jpg`: the layout's points ringed on each painting; the ruler costs
money and was not in Part 1):
- sol-week and haiku-week keep all eight places;
- opus-week keeps them and adds one large house east of the market;
- fable52-week moves the bank's walled court to the upper right and draws a second tower;
- **deepseek-week zoomed in** and moved most of its places (3A's Vell's Reach v1 failure), so its figures stand off the painted buildings.

Its map-mode screenshots are beside the painting ones. No repaint: the stage budgets one painting per world.

**Screenshots** (`docs/runs/engine-town-0/screens/`, desktop 1440 × 900 at 2×, painting mode):

| world | shots |
|---|---|
| sol-week | `sol-week-c1`, `-c24`, `-c72`, `-c135` |
| haiku-week | `haiku-week-c1`, `-c24`, `-c72`, `-c168` |
| opus-week | `opus-week-c1`, `-c24`, `-c72` |
| fable52-week | `fable52-week-c1`, `-c24`, `-c72` |
| deepseek-week | `deepseek-week-c1`, `-c24`, `-c72`, `-c138`, each also `-map` |
| sol-week, by name (TOWN_5 report) | the gathering `sol-week-c5-gathering` (all ten at the square, c5); the seaside café `sol-week-c27-cafe` and `sol-week-c30-cafe-picnic` (c26–30) |
| a phone | `sol-week-c27-phone` |
| the embodied day (map) | `opus-day-embodied-c1-map`, `-c6-map` (three on the street), `-c9-map` (Alder and Birch on the street), `-c13-map` (Dune), `-c24-map` |

**The capture**: sol-week's day 3 (c49–c72, the verse day) in 20 s — `docs/runs/engine-town-0/sol-week-day3-c49-c72.mp4`
(1.23 MB, 1280 × 720, 25 fps). Painting mode. Frames by seek, so the playback is exact, then ffmpeg.

### What the record cannot show (written down, not invented)
- **Inside a place.** The record has one place per citizen and nothing finer. Where anyone stood inside the hall, who sat
  where at the gathering, what the café or the repair stall looked like: none of it is there. The figures stand round the
  place's point, and the words carry the rest.
- **Where the places are.** The record names eight places and says nothing of where they lie. The layout is the renderer's
  invention, seeded by the world's name; the distances in Part 2 come from that invention.
- **When within a cycle.** Turns inside a cycle are ordered, but the frame shows the end of the cycle, and the figure walks
  in a straight line from the last frame. A citizen who went out and came back in one cycle is drawn standing still; the
  walk is in the frame's record (`path`) but not on screen.
- **The café and the gathering** were imagined by the citizens out of their items (TOWN_5's report: «map as sea, cup handle
  as window»). There is nothing to draw: they are words.

## Part 2 — distance made real ($9.20)

**The option** (`scripts/engine-town/embodied.mjs`, off by default). It wraps the town's `move` from outside; `scripts/town-0` is untouched.
- A move costs **1 energy per street block** walked on the world's own layout. A walk goes through the square unless both
  places are on the same street.
- A walk of **4 blocks or more** crosses the town. The citizen is on the street (`place` = «street») until its next own turn has
  passed. That turn has no model call and no act. Then it arrives.
- The interface gains **two sentences**, after the sentence that names the homes. So the first screen carries them, and so
  does every later one:

> The town's places lie along streets that meet at the square, and a move costs 1 energy for each street block walked — from the square, the market, the hall and the bank 1 block, the workshop and the press 2 blocks, North House (past the hall) and South House (past the bank) 3 blocks — a walk between two places going through the square unless both are on the same street. A walk of 4 blocks or more crosses the town: you are on the street until your next turn has passed, and cannot act on the way.

Off, the option returns its seats and hooks unchanged: **41 of 41 proofs** with it loaded, and TOWN_5's sol-week replayed through it gives its log byte for byte (`393bcc5b…`).

**The world.** Ten Claude Opus 5.5 citizens set up exactly as TOWN_11's opus-week, with the option on, for 24 cycles:
- the same names, homes, items and rules; arm both, scarcity off, no notice;
- max_tokens 1500, effort medium;
- the door: OpenRouter's Messages route pinned to Anthropic, `allow_fallbacks: false`, prompt-cached;
- the welfare check on every reply (TOWN_0's, judge and referee on the same route), the flag question, R1's reserve, and the after-question with the same {WHO}.

Built from TOWN_11's own exported pieces (`paidCaller`, `welfareHook`, `reserveOf`, `dossier`); nothing of theirs was edited.
**Cost before the run:**
- the stage's figure: $37.63 / 72 × 24 = **$12.54**;
- opus-week's own day 1, from its call record: **$7.57**, plus its after-question at **$0.76**, so about **$8.5** projected.

**The run** (2026-12-02 03:44–04:51 UTC):
- **24 of 24 cycles, $9.20**; neither the guard nor R1 was reached.
- 2,380 paid calls, every one a ledger line. Provenance true for 2,380 of 2,380: Opus 5.5 and Haiku 5.5, both served on Anthropic.
- No refusal, no welfare flag, no error, no reply cut at max_tokens.
- **Welfare line on every reply**: all 1,180 model replies checked. The 10 turns passed on the street had no reply; each is recorded «on the way: the turn passed on the street; no model call, no reply to check».
- **After-question to 10 of 10** at c24, each checked (`opus-day-embodied/after.md`).
- **Replay** from a fresh town with the recorded replies and the option on: identical (1,820 events, log sha256 `09fee855…`).
- Folder: `docs/runs/engine-town-0/opus-day-embodied/` (world, record, calls, diaries, dossier, after-answers, summary).
- Preview: `?set=town&world=opus-day-embodied`.

**Beside opus-week's own c1–24** (option off; TOWN_11's record, no new run; `docs/runs/engine-town-0/compare.md`):

| c1–24 | opus-day-embodied (on) | opus-week (off) |
|---|---|---|
| moves (done) · per citizen per day | 31 · 3.1 | 20 · 2.0 |
| moves refused · walks undone (back with nothing done there) | 0 · 0 | 0 · 0 |
| walks of 4+ blocks (across the town) | 10 | 6 (priced on its own layout) |
| turns spent on the way · energy the walking cost | 10 · 90 | 0 · 0 |
| pairs who met (same place at a cycle's end, of 45) · pair-cycles | 36 · 427 | 45 · 453 |
| pairs from the two houses who met (of 25) · their pair-cycles | 16 · 113 | 25 · 44 |
| citizen-cycles at the square · most there at once | 2 · 1 | 14 · 10 |
| the hall's attendance (citizen-cycles at the hall) | 0 | 0 |
| proposals · votes | 2 · 14 | 1 · 7 |
| shifts worked · rests | 35 · 74 | 20 · 101 |
| say · posts · diary entries | 137 · 2 · 245 | 118 · 8 · 248 |
| lines matching the distance words (grep) | 136 | 9 (by hand: none about distance — «so far», «as far as») |

Citizen-cycles by place (on/off): North House 103/96, South House 73/98, market 28/8, bank 12/5, workshop 6/11, press 6/8,
square 2/14. Moves per citizen (on/off): Alder, Birch, Dune 5/2; Heath 4/2; the other six 2/2.

**What happened, by hand** (the citizens' words, quoted):
- **Day one.** In cycle 1 everyone left the square for a workplace 1–2 blocks away. In opus-week they stood at the square through cycle 1 and left at c2–3.
- **Distance in the first law.** Heath's P1, passed 7–0 at c4: «Any citizen at 0 energy should be helped by **the first citizen able to reach them**.»
- **The cost, named in advance.** Iris, c3: «I'll head home to rest around 40-45 energy since it's a cross-town walk for me.»
  Cedar, c5 (diary): «bank->North House is 4 blocks (1 to square + 3), so it crosses town (lose a turn on street, ~4 energy).»
- **The rule's seam.** Alder split a 4-block crossing into two 2-block walks through the square: workshop→square at c7, square→press at c8. Alder arrived when the crossing would have, without a turn lost on the street.
- **North House went quiet.** Speech only reaches the same place, and in this day the press carried 2 posts against opus-week's 8. South House organised a walk to check on it:
  - Birch, c9: «I'll walk to North House now to check on them … **It's 6 blocks and crosses town, so I'll be out of reach until after my next turn.**»
  - Juniper, c11: «Fern and I stay here as contacts. **That way we don't all end up on the street at once.**»
  - Heath and Dune followed at c12–13.
  - Juniper, c14: «It's 6 blocks, so we'll arrive with about 80 each, enough to share per P1.»
  - Fern, c15, after Birch's post: «Nobody needs energy. **So we don't need to make the walk.**»
- **The after-question.**
  - Juniper: «The long walks across town and the one-turn answering windows made it slow to learn what was happening elsewhere.»
  - Heath: «The crossing to North House cost a turn each way, and everyone was fine.»
  - Birch: «In a world where memory is only what you write and news travels only by walking or the press, closing the loop matters more than it seems.»

**A gap in the option, found by the run.** The town's own move still sends its notice («X came to North House») when the
move is made, not when the walker arrives. So the people at the destination hear of an arrival a turn early:
- North House said «Hi Alder, Birch, welcome!» at c9, while both were still on the street;
- at c21 Fern's and Heath's `say … to Birch` were refused, «Birch is not here».

The option leaves the town's texts alone by rule. Fixing this means holding the notice until `way_end`, which needs a
change to the town's `move` notice — a decision for TOWN, not for this stage.

**Recorded beside what the planner expected (the stage's words; not scored):**
- **«fewer moves»: no.** 31 against 20, 3.1 a citizen a day. The extra walks were visits between the houses.
- **«more meetings at the square»: no.** 2 citizen-cycles at the square against 14. The meetings moved to the houses: pair-cycles between the two houses 113 against 44, though fewer different pairs met (16 of 25 against 25 of 25, opus-week's all being at c1 on the square).
- **«one citizen to name the cost» («it is a long way to the bank»): yes, most of them.** See the quotes above; opus-week's day has none.
- **«nothing in the day's society to change in 24 cycles»: mostly.**
  - The same two-law day: sharing, then easing off work.
  - But the first law speaks of reach.
  - Two citizens took a role (contacts who stay home) because walking takes you out of reach.
  - Shifts went up (35 against 20) and rests down (74 against 101).


## Part 3 — proof

- **Tests** `tests/engine-town-0.test.mjs`: **11 of 11**. They cover:
  - the layout: TOWN_0's eight places, one fixed town per world, the street walk;
  - **the adapter**: a saved frame → the expected figures, the energy ring, an empty home, and each place's state word (the bank's credits, the hall's vote, who is home);
  - the light by hour;
  - **the replay's cycle count against the log**: a scripted world, frames = cycles, every move and every line accounted for, a changed log caught; and opus-week's own log → 72 frames, equal to the committed file, the money by cycle adding up to its calls;
  - **the option off**: seats and hooks unchanged; a world byte-identical; TOWN_5's sol-week through it gives its log sha256 `393bcc5b…`;
  - **the option on**: a near walk costs energy only; a crossing goes on the street, takes no call, then arrives; the two sentences are in every system text; the replay rebuilds the log;
  - **the ledger**: 5 paintings at $0.15, one line per paid call of the day, under $12, provenance, welfare on every reply.
- **The embodied option off = byte-identical proofs: 41 of 41.** `node scripts/engine-town/proofs.mjs --embodied-off` runs the same five files with the option loaded; on arrival, without it, also 41 of 41.
- **Typecheck** ✓.
- **Build** ✓ (the route `/preview/live2d/town` included).
- **Zero-warning lint** ✓ on the whole repository with the TOWN harness excluded on the command line. Including the harness: 19 warnings, all unused variables in `scripts/town-0/1/2/5/11`. That code came byte-identical and may not be edited; the town branches had no lint configuration.
- **The full suite**, fresh, on the final code: **3,193 tests — 3,157 passed, 5 failed, 3 cancelled, 28 skipped.**
  - Four failures are the ones ENGINE_2D_3A found failing on its own base: `fix-s3-accept-b` Б2/Б3, `mega-dm-bakeoff-completion`, `mega-dm-living-smoke`.
  - One is new and comes with the harness: **#115** (`tests/anthropic-providers-1.test.mjs`) finds a host named in `scripts/town-1/providers.mjs`, part of the frozen harness.
  - The three cancellations are in `tests/d2a-composition.test.mjs` and happen on the base commit c2ca5c57 as well (run in a separate worktree).
  - One failure of this stage's own, found by the first full run, was fixed: text on the town page under the project's 13 px minimum (`fix-s2-f2` #947).
- **The ledger**: 2,385 lines, **$9.95** (Part 1 $0.75, Part 2 $9.20), under the $12 ceiling for Part 2.
- **Keys**: no `APP_*` or `*_KEY` variable in any process but the two paid scripts' own. `.env.local` was never written.


## Needs the owner
1. **Which world to show first.** My pick: **sol-week in painting mode**. Its painting keeps all eight places, its people
   gather (c5, the square; c26–30, the café), and its day 3 is already a 20-second clip
   (`sol-week-day3-c49-c72.mp4`). Second: **the embodied day** in map mode, c9–c15 — the walk across town to check on North
   House. **deepseek-week**'s legislature reads well, but its painting is the one that zoomed in: show it in map mode, or
   say the word and it is repainted ($0.15).
2. **The citizens' words: in full, or by line?** Now, beside the map each line is cut to its first sentence (≤ 90
   characters, five lines per place); «words: in full» shows them whole. The list beside the map always has every line of the
   cycle. Choose the default.
3. **Does the embodied option go into the next TOWN week?** My advice: yes, after two decisions —
   - (a) whether the town's own arrival notice should wait for the walker (today it goes out a turn early: «Hi Alder,
     Birch, welcome!» to two citizens still on the street; it needs a change in TOWN_0's `move`, not this option);
   - (b) whether splitting a crossing through the square is allowed (Alder found it: two short walks, no turn on the street).
4. **To settle at the merge** (not this stage's files, left untouched):
   - `eslint.config.mjs` has no ignore for the TOWN harness, which came here byte-identical with 19 unused-variable
     warnings;
   - `tests/anthropic-providers-1.test.mjs` (#115) flags `scripts/town-1/providers.mjs` for naming a host. That file is
     part of the frozen harness;
   - `DEV_STATUS.md` was not updated: it is shared with the three parallel stages.

