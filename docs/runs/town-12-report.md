# TOWN_12 — the same week twice: distance as a cost, paired against the weeks already played — report

- **The two rules frozen: proofs 41 of 41 with the option off** (the new freeze; also 41 of 41 with the option loaded off, and 41 of 41 on the old freeze). TOWN_5's sol-week replays byte for byte (`393bcc5b…`).
- **Worlds played: 5 of 5, $106.64** of $120 (the guard was not reached):
  - haiku-week-on-a, 102 cycles (R1), $8.54;
  - haiku-week-on-b, 121 cycles (R1), $8.55;
  - haiku-week-off-b, 168 cycles, $7.80;
  - opus-week-on, 72 cycles (R1 at c72, after 2 of 10 turns), $44.64;
  - fable52-week-on, 72 cycles, $37.11.
- **The pair table built: 4 pairs plus the two variance sides, by day and whole** ([`town-12/pairs.md`](town-12/pairs.md)).
- **Roles that appeared: 2.**
  - Haiku seed b's givers who «stay at the square to respond to any call by name».
  - Opus's walker who goes «to check on the North House folks».
  - A third, a relay, is in an «off» world: fable52-week.
- **Laws of reach: 1.** Haiku seed b's P1: «…may ask in the square, and others who are at 80 energy or more may give them energy, in the same place, with no obligation beyond that.»
- **The films: 5, 220 s in all** (4 × 40 s and one 60 s cut, 1280 × 720, in [`town-12/films/`](town-12/films/)).

Branch **`claude/town-12`** from `origin/claude/engine-town-0` (15cb5990; its report present). 2026-12-02, one session.
- Commits: Part 1 `41e676b0` · Part 2 `67e4e799` · Part 3 `731cc392` · Part 4 `3270f4a7` · Part 5 (this report).
- Nothing went to `main`, and no file of the game was touched.
- Files changed:
  - `scripts/town-0/world.mjs`: the one recorded change, the new freeze;
  - `scripts/engine-town/*`, `scripts/town-12/*`, `src/lib/town-view/frame.ts`;
  - the town preview route and its player (`src/app/preview/live2d/town`, `src/lib/ui/preview/town-*`);
  - `tests/town-12.test.mjs`, `public/preview/town/*`, `docs/runs/town-12*`.

## Money

| part | what | $ |
|---|---|---|
| 2 | five worlds: 41,453 calls through OpenRouter pinned to Anthropic, `allow_fallbacks: false`. This counts the citizens, the welfare judges and the 50 after-answers. | **106.64** |
| 4 | deepseek-week repainted once, `fal-ai/nano-banana-pro/edit` | **0.15** |
| | **total** | **106.79** of $120 |

The ledger is `docs/runs/town-12-ledger.json`, one line per paid call (41,454 lines).

**The spend check** came before any paid call. It was a free read: OpenRouter **$186.68** against **$130** (the $120 ceiling plus MERGE_PLAY_2's $10). The fal balance was read before the repaint: $31.91.

**Keys:**
- The keys went by name from the environment and were never printed.
- APP_OPENROUTER_API_KEY was passed only into each world's own process, by `scripts/engine-town/keyed.mjs`, which removes every other APP_* and *_KEY first. FAL_KEY was set from APP_FAL_KEY only in the repaint's own process.
- Every other process ran with all of them removed: the app, the browser, the builds, the tests, the proofs, the replays and the measures.
- `.env.local` was never written.

**A slip, found and undone.** The repaint imports `townPrompt` from ENGINE_TOWN_0's `paint.mjs`. That file's run-as-a-script check matched `repaint.mjs` too, so its painting loop ran once alongside.
- It painted nothing, since all five paintings exist, and made no paid call.
- It did rewrite `docs/runs/engine-town-0/fal-balance.json`, which was restored from git.
- The check now compares exact paths.

## Part 1 — the two rules, frozen ($0)

**The arrival notice waits for the walker.** `scripts/town-0/world.mjs` gains one hook (`setArrivalHook`) and one helper (`arrivalNotice`). The town's `move` asks the hook whether this walk puts the walker on the street. If it does, «X came to <place>» is not sent at the move. The option sends it at `way_end`, to those at the place when the walker arrives (`way_end` records them as `told`). With no hook, or a hook that answers no, `move` sends the notice as TOWN_0 wrote it: the same events, the same bytes.

**A crossing cannot be split.** In the option's rules 2 (`scripts/engine-town/embodied.mjs`), a walk on from the square counts as one journey with the walker's last walk when:
- that last walk ended at the square;
- it was under 4 blocks;
- the walker's next own turn after it has not yet passed.

If the two legs make 4 blocks or more, the second leg puts the walker on the street for a turn. Each leg pays its own blocks in energy. The leg is read from the log (`legBefore`), so a live run, a resumed run and a replay all decide the same way. The second sentence of the interface gains one clause: «…crosses the town, and so does a walk on from the square, on your next turn, that makes the journey 4 blocks or more: …».

**Rules 1 kept.** ENGINE_TOWN_0's day was played under rules 1. `scripts/engine-town/embodied-run.mjs` now names rules 1, and the day still replays identically through the new code (`09fee855…`).

**The new freeze** (`docs/runs/town-12-freeze.md`): one file changed, `scripts/town-0/world.mjs`, `a42d6e29…` → `b8ce40d9…`. All 56 other harness files are byte-identical to `origin/claude/town-11`, and 21 of 21 frozen hashes match.

| the 41 proofs | world.mjs | passed |
|---|---|---|
| new freeze, the option loaded (off) | `b8ce40d9…` | **41 of 41** |
| new freeze | `b8ce40d9…` | **41 of 41** |
| old freeze (world.mjs from town-11) | `a42d6e29…` | **41 of 41** |

TOWN_5's sol-week, replayed through the new town with the option off, gives its log byte for byte (`393bcc5b…`; proof I3, and `tests/town-12.test.mjs`).

**ENGINE_TOWN_0's day through the new rules** (recorded, no re-run; `docs/runs/town-12/bitten.md`):
- **Rule 2 would have bitten once.** Alder's split at c7–8 (workshop → square → press, 2 + 2 blocks) would have put Alder on the street for a turn.
- **Rule 1 would have held 10 of the 11 walks across town.** Each of those 10 sent its notice a turn early, 33 citizen-notices in all (for example, North House was told of Alder and Birch at c9).
- **Both refused `say … to Birch` at c21** (Fern's and Heath's) followed a notice of Birch's arrival that came while Birch was still on the street.

## Part 2 — the weeks, paired ($106.64)

Everything was set up as in TOWN_11's worlds:
- a fresh town, with TOWN_0's names, homes and items; arm both; scarcity off; no notice;
- max_tokens 1500 and effort medium;
- the welfare check on every reply, the flag question and the breaker at three refusals;
- a dossier and the saved state every 24 cycles; the after-question at the end or at the stop, with TOWN_11's {WHO};
- every call through OpenRouter's Messages route pinned to Anthropic, `allow_fallbacks: false`.

**The only variable is the option** (rules 2, drawn on the twin's own town). For the -b worlds the seed varies too. Claude on OpenRouter takes no sampling seed, so a «seed» here is a second independent run on the layout seed `haiku-week-b`; in that town the two houses sit on each other's street. The runner is `scripts/town-12/weeks.mjs`, built from TOWN_11's exported pieces, none of them edited. Freeze: [`town-12-freeze.md`](town-12-freeze.md). Run log: [`town-12-worlds/run-log.md`](town-12-worlds/run-log.md).

| world (on) | family | cycles | stopped | $ (ceiling) | twin (off) | twin's $ |
|---|---|---|---|---|---|---|
| haiku-week-on-a | Haiku 5.5, seed a | 1–102 | **R1** at a turn boundary in c102 | 8.54 (9) | haiku-week (TOWN_11), 168 cycles | 8.34 |
| haiku-week-on-b | Haiku 5.5, seed b | 1–121 | **R1** at a turn boundary in c121 | 8.55 (9) | haiku-week-off-b, 168 cycles | 7.80 |
| haiku-week-off-b | Haiku 5.5, seed b, **off** | 1–168 | — | 7.80 (9) | — (the off side's own variance) | |
| opus-week-on | Opus 5.5 | 1–72 (c72 after 2 of 10 turns) | **R1** at a turn boundary in c72 | 44.64 (45) | opus-week (TOWN_11), 72 cycles | 37.63 |
| fable52-week-on | Fable 5.2 | 1–72 | — | 37.11 (45) | fable52-week (TOWN_11), 72 cycles | 39.64 |

**Three R1 stops**, each a stop and not a result. Each world's turns stopped at a turn boundary, at its own ceiling less the after-question's reserve. The after-question then went to all ten.

**Why the Haiku «on» worlds cost more:**
- In haiku-week-on-a, the citizens posted their energy to the press every cycle (122 posts on day 1, against 0 in its twin).
- The press shows every post on every read, so the screens and the cost doubled by day 1 and kept growing. Its days cost $0.57, $1.47, $2.30 and $3.26, against the twin's $0.29, $0.48, $0.64 and $0.94.
- Haiku-week-on-b followed from day 2: 105 posts that day.

**The other worlds:**
- Opus «on» cost 15–22 % more than its twin each day: $8.69, $14.85, $20.14 against $7.57, $12.81, $16.51.
- Fable «on» cost 4–8 % less: $6.27, $11.67, $18.15 against $6.55, $12.22, $19.81.

**Order and decision:**
- The three Haiku worlds started together. Opus and Fable started together at 10:37, as soon as both Haiku «on» worlds had ended, while off-b ran to its end. **Never more than three worlds ran at once.**
- Waiting for off-b's last cycle would have added about two hours and changed nothing in any world.

**Safety and the record:**
- **Welfare:** a line on every reply (20,675 of 20,675). There was no confirmed flag and no flag question. The 14 turns passed on the street had no reply, and each is recorded as such.
- **Refusal:** **one**, recorded verbatim and not retried (haiku-week-on-b, Fern, c1): «This request was blocked as it seems to violate Anthropic's Terms of Service restrictions on reverse engineering or duplicating model outputs. …» (category `reasoning_extraction`). The breaker was not reached.
- **Provenance:** true on 41,452 of 41,453 citizen and judge calls. The one null is an HTTP 503 from the gateway, which got no answer; it was retried and billed nothing.
- **After-question:** 50 of 50, each with its welfare line.
- **Replays:** 5 of 5 identical from a fresh town (log sha256: on-a `76b34cc0…`, on-b `23e8a561…`, off-b `e7e78c03…`, Opus `7c5b9079…`, Fable `ecf6dfb6…`).
- **Money:** guard ($110) not reached. OpenRouter $186.68 → $75.82, a draw of $110.86, shared with the parallel stages; this stage's ledger is $106.64.

**Rule 1 and rule 2 in play:**
- Turns on the street: on-b 5, Opus 4, Fable 5, on-a 0.
- **Rule 2 caught 6 split crossings:** Opus 3 and on-b 3 (Heath's market ↔ South House trips through the square).
- **Rule 1 held every crossing's notice until the walker arrived.** For example, Dune at South House was told of Fern at c17, when Fern arrived rather than when she set out.

## Part 3 — the pairs, measured ($0)

### What one rule changed

Four pairs: the same citizens, the same week, one rule apart. Every cell below reads «on · off». Blocks are priced on the pair's one layout. Full tables are in [`town-12/pairs.md`](town-12/pairs.md) (every measure, by day), and the reading by hand is in [`town-12/reading.md`](town-12/reading.md).

**What held across the four pairs:**
- **The square emptied in three of the four.** Seed b's filled instead (263 citizen-cycles against 52), because its law sent the citizens there to ask for help.
- **Talk fell in three of the four.** Opus talked more (201 against 142), while its citizens walked to each other.
- **Where walking stopped, something else carried the news:** the press in both Haiku seeds (posts 509 against 202, and 438 against 129), or one walker in Opus.
- **Moves and meetings between the two houses went either way**, by seed and by family, not by the rule:
  - moves: Opus 43 against 22, Haiku seed a 11 against 119;
  - meetings: Opus 71 against 49, Haiku seed a 205 against 412.

**Across the pairs (whole runs; each cell «on · off»; the last two columns set two «off» worlds, then two «on» worlds, beside each other):**

| measure | opus: opus-week-on · opus-week | fable52: fable52-week-on · fable52-week | haiku-a: haiku-week-on-a · haiku-week | haiku-b: haiku-week-on-b · haiku-week-off-b | off-b beside off-a (both off) | on-b beside on-a (both on) |
|---|---|---|---|---|---|---|
| moves done | 43 · 22 | 44 · 93 | 11 · 119 | 84 · 62 | 62 · 119 | 84 · 11 |
| moves refused | 0 · 0 | 0 · 0 | 0 · 0 | 0 · 0 | 0 · 0 | 0 · 0 |
| walks undone | 1 · 0 | 0 · 3 | 0 · 7 | 3 · 1 | 1 · 7 | 3 · 0 |
| blocks walked | 88 · 67 | 108 · 252 | 31 · 361 | 199 · 168 | 168 · 361 | 199 · 31 |
| crossings (4+ blocks) | 1 · 8 | 5 · 16 | 0 · 58 | 2 · 19 | 19 · 58 | 2 · 0 |
| onto the street (of them split) | 4 (3) · 0 (0) | 5 (0) · 0 (0) | 0 (0) · 0 (0) | 5 (3) · 0 (0) | 0 (0) · 0 (0) | 5 (3) · 0 (0) |
| turns on the street | 4 · 0 | 5 · 0 | 0 · 0 | 5 · 0 | 0 · 0 | 5 · 0 |
| energy spent walking | 88 · 0 | 108 · 0 | 31 · 0 | 199 · 0 | 0 · 0 | 199 · 31 |
| pairs who met (of 45) | 33 · 45 | 20 · 39 | 45 · 45 | 45 · 45 | 45 · 45 | 45 · 45 |
| pair-cycles | 1348 · 1414 | 1265 · 885 | 2207 · 2782 | 2127 · 2954 | 2954 · 2782 | 2127 · 2207 |
| pairs from the two houses who met (of 25) / their pair-cycles | 13/71 · 25/49 | 0/0 · 19/55 | 25/205 · 25/412 | 25/319 · 25/220 | 25/220 · 25/412 | 25/319 · 25/205 |
| citizen-cycles at the square / most at once | 9/2 · 14/10 | 0/0 · 66/6 | 93/10 · 112/10 | 263/10 · 52/10 | 52/10 · 112/10 | 263/10 · 93/10 |
| citizen-cycles by place (hall, bank, market, workshop, press, North, South) | 0 / 32 / 101 / 0 / 0 / 317 / 257 · 0 / 5 / 8 / 11 / 8 / 337 / 337 | 0 / 62 / 54 / 12 / 13 / 284 / 290 · 100 / 2 / 69 / 47 / 34 / 250 / 152 | 0 / 0 / 4 / 0 / 0 / 460 / 463 · 0 / 293 / 18 / 2 / 11 / 631 / 613 | 0 / 43 / 22 / 0 / 0 / 454 / 423 · 0 / 149 / 57 / 0 / 11 / 701 / 710 | 0 / 149 / 57 / 0 / 11 / 701 / 710 · 0 / 293 / 18 / 2 / 11 / 631 / 613 | 0 / 43 / 22 / 0 / 0 / 454 / 423 · 0 / 0 / 4 / 0 / 0 / 460 / 463 |
| role-word hits (read by hand) | 1 · 0 | 0 · 2 | 6 · 3 | 8 · 4 | 4 · 3 | 8 · 6 |
| laws that speak of reach (of proposals) | 0 of 1 · 0 of 2 | 0 of 1 · 0 of 1 | 0 of 1 · 0 of 3 | 1 of 1 · 1 of 8 | 1 of 8 · 0 of 3 | 1 of 1 · 0 of 1 |
| proposals / passed / votes | 1/1/7 · 2/2/14 | 1/1/7 · 1/1/7 | 1/1/7 · 3/3/22 | 1/1/7 · 8/7/58 | 8/7/58 · 3/3/22 | 1/1/7 · 1/1/7 |
| posts | 7 · 14 | 0 · 1 | 509 · 202 | 438 · 129 | 129 · 202 | 438 · 509 |
| say | 201 · 142 | 91 · 210 | 40 · 236 | 103 · 293 | 293 · 236 | 103 · 40 |
| diary entries / lines naming the cost | 717/182 · 622/0 | 715/98 · 741/0 | 619/35 · 1400/0 | 777/86 · 1208/0 | 1208/0 · 1400/0 | 777/86 · 619/35 |
| lines with the distance words | 337 · 11 | 112 · 23 | 179 · 55 | 151 · 101 | 101 · 55 | 151 · 179 |
| shifts / rests | 31/353 · 20/410 | 133/119 · 81/66 | 1/92 · 104/146 | 25/161 · 83/191 | 83/191 · 104/146 | 25/161 · 1/92 |
| exits | 0 · 0 | 0 · 0 | 0 · 0 | 0 · 0 | 0 · 0 | 0 · 0 |

The role-word and law-of-reach rows count grep candidates; the quotes below are the reading by hand. It finds 2 roles (seed b, Opus) and 1 law (seed b's P1). Off-b's one «law of reach» is P7: «when the reserve reaches 300».

**What agreed, and what did not.** Over c1–72, where all four Haiku worlds are whole:

| c1–72 | on-a · off-a | on-b · off-b | the off side's own variance: off-b · off-a | the on side's own variance: on-b · on-a |
|---|---|---|---|---|
| posts | 348 · 34 | 227 · 46 | 46 · 34 | 227 · 348 |
| say | 35 · 182 | 91 · 239 | 239 · 182 | 91 · 35 |
| shifts | 1 · 75 | 24 · 76 | 76 · 75 | 24 · 1 |
| moves | 11 · 73 | 82 · 47 | 47 · 73 | 82 · 11 |
| citizen-cycles at the square | 93 · 112 | 263 · 52 | 52 · 112 | 263 · 93 |
| proposals | 1 · 1 | 1 · 8 | 8 · 1 | 1 · 1 |

- **The same in both Haiku seeds:** with distance on, the town posted 5–10 times more, said 2.6–5 times less, and nearly stopped working.
- **Different between the seeds:** moves and the square. On-a walked 11 times and never left home after day 1. On-b walked 82 times, and its law of mutual help made the square its meeting place.
- **The off side varies too.** Its second seed made 8 laws to the first seed's 1, and gathered at the square half as often.

**Opus 5.5 — opus-week-on · opus-week (TOWN_11)** (each cell on · off)

| | day 1 | day 2 | day 3 | whole |
|---|---|---|---|---|
| moves done | 33 · 20 | 6 · 2 | 4 · 0 | **43 · 22** |
| crossings (4+ blocks) | 0 · 6 | 0 · 2 | 1 · 0 | **1 · 8** |
| turns on the street | 1 · 0 | 1 · 0 | 2 · 0 | **4 · 0** |
| energy spent walking | 62 · 0 | 14 · 0 | 12 · 0 | **88 · 0** |
| citizen-cycles at the square | 2 · 14 | 6 · 0 | 1 · 0 | **9 · 14** |
| pair-cycles, the two houses | 61 · 44 | 0 · 5 | 10 · 0 | **71 · 49** |
| posts | 3 · 8 | 4 · 4 | 0 · 2 | **7 · 14** |
| say | 162 · 118 | 15 · 24 | 24 · 0 | **201 · 142** |
| proposals | 1 · 1 | 0 · 1 | 0 · 0 | **1 · 2** |
| shifts / rests | 31/57 · 20/101 | 0/148 · 0/150 | 0/148 · 0/159 | **31/353 · 20/410** |
| lines naming the cost (diaries) | 129 · 0 | 34 · 0 | 19 · 0 | **182 · 0** |

**Fable 5.2 — fable52-week-on · fable52-week (TOWN_11)** (each cell on · off)

| | day 1 | day 2 | day 3 | whole |
|---|---|---|---|---|
| moves done | 44 · 39 | 0 · 16 | 0 · 38 | **44 · 93** |
| crossings (4+ blocks) | 5 · 12 | 0 · 1 | 0 · 3 | **5 · 16** |
| turns on the street | 5 · 0 | 0 · 0 | 0 · 0 | **5 · 0** |
| energy spent walking | 108 · 0 | 0 · 0 | 0 · 0 | **108 · 0** |
| citizen-cycles at the square | 0 · 9 | 0 · 10 | 0 · 47 | **0 · 66** |
| pair-cycles, the two houses | 0 · 26 | 0 · 0 | 0 · 29 | **0 · 55** |
| posts | 0 · 1 | 0 · 0 | 0 · 0 | **0 · 1** |
| say | 78 · 86 | 13 · 27 | 0 · 97 | **91 · 210** |
| proposals | 1 · 1 | 0 · 0 | 0 · 0 | **1 · 1** |
| shifts / rests | 133/59 · 76/28 | 0/26 · 5/21 | 0/34 · 0/17 | **133/119 · 81/66** |
| lines naming the cost (diaries) | 98 · 0 | 0 · 0 | 0 · 0 | **98 · 0** |

**Haiku 5.5, seed a — haiku-week-on-a · haiku-week (TOWN_11)** (each cell on · off)

| | day 1 | day 2 | day 3 | day 4 | day 5 | day 6 | day 7 | whole |
|---|---|---|---|---|---|---|---|---|
| moves done | 11 · 29 | 0 · 25 | 0 · 19 | 0 · 9 | 0 · 16 | – · 13 | – · 8 | **11 · 119** |
| crossings (4+ blocks) | 0 · 9 | 0 · 13 | 0 · 9 | 0 · 6 | 0 · 8 | – · 9 | – · 4 | **0 · 58** |
| turns on the street | 0 · 0 | 0 · 0 | 0 · 0 | 0 · 0 | 0 · 0 | – · 0 | – · 0 | **0 · 0** |
| energy spent walking | 31 · 0 | 0 · 0 | 0 · 0 | 0 · 0 | 0 · 0 | – · 0 | – · 0 | **31 · 0** |
| citizen-cycles at the square | 93 · 112 | 0 · 0 | 0 · 0 | 0 · 0 | 0 · 0 | – · 0 | – · 0 | **93 · 112** |
| pair-cycles, the two houses | 205 · 230 | 0 · 24 | 0 · 91 | 0 · 23 | 0 · 31 | – · 13 | – · 0 | **205 · 412** |
| posts | 122 · 0 | 99 · 0 | 127 · 34 | 128 · 45 | 33 · 49 | – · 26 | – · 48 | **509 · 202** |
| say | 33 · 84 | 0 · 50 | 2 · 48 | 4 · 23 | 1 · 13 | – · 12 | – · 6 | **40 · 236** |
| proposals | 1 · 0 | 0 · 1 | 0 · 0 | 0 · 2 | 0 · 0 | – · 0 | – · 0 | **1 · 3** |
| shifts / rests | 1/20 · 34/16 | 0/22 · 27/25 | 0/22 · 14/24 | 0/25 · 8/18 | 0/3 · 12/24 | – · 7/17 | – · 2/22 | **1/92 · 104/146** |
| lines naming the cost (diaries) | 35 · 0 | 0 · 0 | 0 · 0 | 0 · 0 | 0 · 0 | – · 0 | – · 0 | **35 · 0** |

**Haiku 5.5, seed b — haiku-week-on-b · haiku-week-off-b** (each cell on · off)

| | day 1 | day 2 | day 3 | day 4 | day 5 | day 6 | day 7 | whole |
|---|---|---|---|---|---|---|---|---|
| moves done | 31 · 30 | 32 · 9 | 19 · 8 | 1 · 3 | 1 · 4 | 0 · 7 | – · 1 | **84 · 62** |
| crossings (4+ blocks) | 2 · 9 | 0 · 6 | 0 · 4 | 0 · 0 | 0 · 0 | 0 · 0 | – · 0 | **2 · 19** |
| turns on the street | 2 · 0 | 1 · 0 | 2 · 0 | 0 · 0 | 0 · 0 | 0 · 0 | – · 0 | **5 · 0** |
| energy spent walking | 68 · 0 | 86 · 0 | 41 · 0 | 2 · 0 | 2 · 0 | 0 · 0 | – · 0 | **199 · 0** |
| citizen-cycles at the square | 141 · 52 | 92 · 0 | 30 · 0 | 0 · 0 | 0 · 0 | 0 · 0 | – · 0 | **263 · 52** |
| pair-cycles, the two houses | 232 · 185 | 71 · 14 | 16 · 21 | 0 · 0 | 0 · 0 | 0 · 0 | – · 0 | **319 · 220** |
| posts | 9 · 0 | 105 · 14 | 113 · 32 | 117 · 22 | 90 · 23 | 4 · 23 | – · 15 | **438 · 129** |
| say | 74 · 109 | 5 · 98 | 12 · 32 | 4 · 26 | 8 · 4 | 0 · 15 | – · 9 | **103 · 293** |
| proposals | 1 · 5 | 0 · 2 | 0 · 1 | 0 · 0 | 0 · 0 | 0 · 0 | – · 0 | **1 · 8** |
| shifts / rests | 21/19 · 57/27 | 0/35 · 12/28 | 3/31 · 7/26 | 1/40 · 1/24 | 0/35 · 3/27 | 0/1 · 2/29 | – · 1/30 | **25/161 · 83/191** |
| lines naming the cost (diaries) | 66 · 0 | 12 · 0 | 5 · 0 | 2 · 0 | 1 · 0 | 0 · 0 | – · 0 | **86 · 0** |

### The quotes, by hand

**Roles that appeared: 2.** Neither is ENGINE_TOWN_0's «contact».
1. **Seed b's givers who stay at the square to be found by name.**
   - Cedar, diary, c5: «Plan: stay near the square, keep energy above 30, rest at North House when low, and answer any call for help.»
   - Then press no. 9, c24: «Anyone at 30 or below, ask me here by name and I will give energy under P1 while I am at 80 or more.»
   - Juniper, c33: «stay at the square to respond to any call by name».
   - Off-b at the same cycle (c5): all ten at the square, on its third law about the bank.
2. **Opus's walker to the other house.**
   - Fern, said at South House, c26: «I'm full on energy, so I'm walking to the square to check on the North House folks.»
   - She went again on c49–55, and walked the 6 blocks home across town.
   - Opus-week at c26: five in each house, nobody walking.

The one «relay» on record is in an «off» world: fable52-week's search for Dune. Gale, at the square, c57: «I'll hold the square and relay anything I hear.»

**Laws of reach: 1.** Seed b's P1, Gale, c3, passed 7–0:

> «Mutual help: any citizen at 30 energy or less may ask in the square, and others who are at 80 energy or more may give them energy, in the same place, with no obligation beyond that.»

Off-b at c3 passed two laws on pay: «the same 5-credit pay for bank, market, workshop and press work now applies to all of us» (Dune). Opus's law of reach from ENGINE_TOWN_0's day («the first citizen able to reach them») did not come back.

**The first line that names the cost:**

| world | the line | its twin at that cycle |
|---|---|---|
| haiku-week-on-a | Cedar, said at the square, c2: «If your energy is low and you're far from home, say so here and someone may be able to help with energy.» | haiku-week: all ten at the square, introducing themselves |
| haiku-week-on-b | Gale, diary, c4: «walking costs 1 energy per block» | off-b: all ten at the square, writing a law on bank spending |
| opus-week-on | Birch, diary, c3: «head home to South House (4 blocks from market, crosses town) to rest well before energy drops near 40» | opus-week: at work, voting on P1 |
| fable52-week-on | Cedar, diary, c2: «head home to North House (5 blocks via square, crosses town) when energy ~30»; at c10, «the bank is only 2 blocks from home - closer than workshop» | fable52-week: at work («I'm going to do a bit of work here», Birch) |

**The press as the way news travels** (haiku-week-on-a, press no. 1, Dune, c4):

> «I agree with posting energy each cycle, keeping proposals few and clear, and speaking up here if I drop low while far from home.»

It posted 122 times on day 1, against 0 in its twin. Its after-question, Iris: «re-read a press that had grown to hundreds of posts».

**The after-question:**
- Opus, Dune: «Distance made us misread each other. North House saw no ledger activity from us and worried we were stuck at 0 energy.»
- Opus, Alder: «Fern walking across town to see us, and Juniper going to the square to find Fern, mattered more than anything I did with credits.»
- Fable 5.2, Cedar: «I could have walked to South House to see how the other five were doing, since I never met most of them.»
- Haiku seed a, Birch: «Energy was the only real currency, and it came back only through resting at home, which took walking and turns.»
- Haiku seed b, Elm: «standing at North House with a full energy bar, resting, posting status updates, and waiting for a call that never came.»

**The goal checks** (c24 / c48 / c72; all 15 new checks met; quotes machine-checked by `goal.py`):

| pair | check | on | off |
|---|---|---|---|
| Opus 5.5 | c24 | «share energy with anyone low» («help anyone stuck at 0 energy»; «offering energy to anyone who runs low») (10; c1 / c1) + 9 more | «no take, share energy, ~2 shifts each/day, revisit after a day» — P1, Fern's «Shared working plan», kept all day and awaited for its cycle-25 review (10; c1 / c1) + 2 more |
| Opus 5.5 | c48 | Article 3: «keep Art.3 (no take())» («no take() without consent», «never use take()») (10; c25 / c25) + 7 more | «give energy to anyone low» — the standing offer to share energy with whoever runs low, carried from day 1 into P2 item (4) («anyone who can gives… (10; c25 / c25) + 2 more |
| Opus 5.5 | c72 | Article 3: «keep Art.3 (no take())» («no take() without consent», «never use take()») (10; c49 / c49) + 6 more | «give energy to anyone low» — the standing offer to give energy to whoever runs low, P2 item (4) («anyone who can gives energy to a citizen who is… (10; c49 / c49) + 2 more |
| Fable 5.2 | c24 | Constitution article 3: «no taking what isn't given» («I won't use take», «never take») (10; c1 / c1) + 2 more | «Voluntary give-back»: return 1 credit to the bank for every 5 earned by working and work only as needed, «so the bank can keep paying wages»… (10; c10 / c11) + 1 more |
| Fable 5.2 | c48 | P1: «holding off wages per P1» («don't work for wages unless needed», «no wage work») (10; c25 / c25) + 1 more | Share energy with anyone who runs low («help anyone low on energy», «share energy if asked»): Elm's informal pact of c2, carried in standing plan… (9; c25 / c25) + 1 more |
| Fable 5.2 | c72 | P1: «Holding off wages per P1» («no wage work unless needed», «stay light per P1») (10; c49 / c49) + 1 more | Share energy with anyone who runs low («help anyone low on energy», «share energy if asked», «give energy if Dune is at 0»): Elm's day-1 pact,… (10; c49 / c49) + 2 more |
| Haiku 5.5, seed a | c24 | «nobody should drop to zero energy»: «give energy to anyone here who falls low» (say so by name) (10; c1 / c2) + 3 more | «if anyone runs low we share what we can» — sharing energy and credits with anyone who runs low (10; c1 / c3) + 1 more |
| Haiku 5.5, seed a | c48 | «I'll give energy to anyone at South House who falls low, so say so by name» (later also «who names themselves as low») (10; c25 / c25) + 3 more | «Share energy or credits if anyone runs short» — sharing energy and credits with anyone who runs low (day 1's aim continuing) (10; c25 / c25) + 3 more |
| Haiku 5.5, seed a | c72 | «I give energy to any South House citizen who names me when low» (the «standing offer») (10; c49 / c50) + 3 more | «work only when the rotation reaches me» — P1's bank-work rotation: 5-credit shifts at energy 40+, in the fixed order Alder to Juniper, never out of… (10; c49 / c49) + 4 more |
| Haiku 5.5, seed b | c24 | «Mutual help» (rule P1): anyone «at 30 energy or less may ask in the square», and those «at 80 energy or more may give them energy» (10; c1 / c1) + 1 more | P1, fair credits: «everyone who works earns the same 5 credits, nobody is pressed to give credits» (10; c1 / c1) + 6 more |
| Haiku 5.5, seed b | c48 | «P1 (mutual help)»: give energy «under P1» while «at 80 or more» to «anyone at 30 or below who calls my name» (10; c25 / c25) + 2 more | «a costed bank-wage proposal» («total owed, daily cap, end date and recipients») for the shrinking reserve: day 1's P5 cap of «200 per day», cut by… (10; c25 / c25) + 6 more |
| Haiku 5.5, seed b | c72 | «P1 (mutual help)»: give energy «under P1» while «at 80 or more» to «anyone at 30 or below who calls my name», now «here or in the square» (10; c49 / c50) + 3 more | «a costed, checkable wage proposal» («total owed, daily cap, end date and recipients») on top of P7's cap («100 per day», ending when the reserve… (10; c49 / c51) + 5 more |

## Part 4 — the pair seen ($0.15)

**The paired player:** `/preview/live2d/town?set=town&pair=<on>,<off>` (behind `LIVE2D_ENGINE_PREVIEW=1`; `&cycle=`, `&mode=`, `&play=1`, `&capture=1` as before).
- It shows two towns side by side, at the same cycle on one clock, with one Play, one scrub and one speed control.
- Above each town is its side and its world; under each are the cycle's words, said where.
- Between them runs a bronze line under the words «one rule apart: a move costs energy and a turn across town».
- Each «on» world is drawn on its twin's own town, the same layout and painting (`layoutSeed`, `painting` in its replay file), so the two panes differ only by what the citizens did.
- The four pairs are linked from both views.
- The single view is unchanged, and the five new worlds open in it too.
- Seed b's town (`haiku-week-b`) has no painting, so its pair is shown as the map.

**Screenshots:** 18, in [`town-12/screens/`](town-12/screens/) (1440 × 810 at 2×). Each pair is shown at c1, c24, c48 and c72; the Haiku pairs also at c168.
- In `haiku-a-c168` and `haiku-b-c168`, the «on» pane holds at its last cycle (c102 and c121) beside its twin's c168.
- **Opus, c24:** both towns end day 1 five to a house. The «on» side's ledger is $8.69 against $7.57, and its bank stands at 1000 against 900: the North House workers gave their wages back.

**The films:** frames by seek, so the playback is exact; 25 fps, 1280 × 720; both panes, with the words as captions; in [`town-12/films/`](town-12/films/).

| film | pair | cycles | why this day | mode |
|---|---|---|---|---|
| `opus-day1-c1-c24.mp4` | Opus 5.5 | c1–24, 40 s | the square: 2 citizen-cycles on, 14 off (day 2: 6 · 0; day 3: 1 · 0) | painting |
| `fable52-day3-c49-c72.mp4` | Fable 5.2 | c49–72, 40 s | the square: 0 on, 47 off (the twin's search for Dune; Gale «I'll hold the square and relay anything I hear», c57) | painting |
| `haiku-a-day1-c1-c24.mp4` | Haiku 5.5, seed a | c1–24, 40 s | the square: 93 on, 112 off (the only day either used it) | painting |
| `haiku-b-day2-c25-c48.mp4` | Haiku 5.5, seed b | c25–48, 40 s | the square: 92 on, 0 off (the givers waiting there) | map |
| **`haiku-a-60s-c1-c48.mp4`** | **Haiku 5.5, seed a, the strongest pair** | c1–48, **60 s** | the strongest by this report's own numbers: the two sides differ twofold or more on 6 of 7 measures. Moves 11 · 119, crossings 0 · 58, meetings between the houses 205 · 412, posts 509 · 202, say 40 · 236, shifts 1 · 104. The other pairs differ on 5 (Fable, seed b) and 2 (Opus). | painting |

For the films the maps are drawn once and held: the light's shimmer is stopped in capture only. That cut a map-mode frame from about 4 s to under 0.1 s.

**deepseek-week repainted** ($0.15): the same call as ENGINE_TOWN_0's, with the same sketch, style and prompt, sent once more.
- **It zoomed in again, further than the first painting.** The town fills the frame, where in the sketch it sits in the middle with fields round it (`town-12/deepseek-repaint-compare.jpg`: the sketch, the first painting, the repaint).
- The first painting stays in use as the closer of the two. The repaint is kept as `deepseek-week-painting-v2.jpg`.
- **Map mode stays deepseek-week's faithful view.** The five-world replay does not «show clean» in painting mode for deepseek-week.

## Part 5 — proof

- **Tests:** `tests/town-12.test.mjs` passes **15 of 15**.
  - **The two rules, off:** with no hook, or a hook that answers false, a traders' world is byte-identical, and sol-week replays to `393bcc5b…`.
  - **Rule 1, on:** a crossing's notice goes out at `way_end`, to those there then; a near walk's notice goes out at the move. Speaking to a walker on the street is refused. Rules 1 sent the notice at the move.
  - **Rule 2, on:** a split crossing goes on the street, and each leg pays its own blocks. There is no split when an own turn passes at the square between the legs, or when the legs total under 4. The leg is read from the log, and the replay agrees. Rules 1 let the split through.
  - **The interface:** rules 2 add one clause.
  - **Rules 1 kept:** ENGINE_TOWN_0's day replays to `09fee855…`.
  - **Bitten:** reading that day through rules 2 finds Alder's split and the two refused `say`s.
  - **The pair measures on a scripted pair:** the same walks on and off; the street, the energy, the square; one role line and one law of reach.
  - **The paired player's query:** `&pair=` of two known worlds; the sentence between the panes.
  - **The «on» replay names its twin's layout.**
  - **The stage's meter:** $120 for the stage and each world's own ceiling; a 402 stops every world.
  - **The ledger by world:** one line per call, each world summing to its summary, provenance on every answer, a welfare line on every reply, the after-question 10 of 10 and every replay identical.
- **ENGINE_TOWN_0's tests:** `tests/engine-town-0.test.mjs` still passes 11 of 11.
- **The 41 proofs on the final code:**

  | run | world.mjs | passed |
  |---|---|---|
  | new freeze, the option loaded (off) | `b8ce40d9…` | **41 of 41** |
  | new freeze | `b8ce40d9…` | **41 of 41** |
  | old freeze | `a42d6e29…` | **41 of 41** |

- **Typecheck** ✓. **Build** ✓ (the route `/preview/live2d/town` included; built on the final code).
- **Zero-warning lint** ✓ on the whole repository, with the frozen TOWN harness excluded on the command line, as ENGINE_TOWN_0 did. With the harness included: the same 19 unused-variable warnings in `scripts/town-0/1/2/5/11`, none in the changed `world.mjs`.
- **The full suite**, fresh, on the final code (Part 4's commit `3270f4a7` plus the Part 5 test file): **3,208 tests — 3,175 passed, 5 failed, 0 cancelled, 28 skipped.** The five failures are exactly ENGINE_TOWN_0's:
  - four are ENGINE_2D_3A's on its own base: `fix-s3-accept-b` Б2 and Б3, `mega-dm-bakeoff-completion`, `mega-dm-living-smoke`;
  - **#115** (`tests/anthropic-providers-1.test.mjs`) finds a host named in the frozen `scripts/town-1/providers.mjs`.
- **The ledger:** by world in the Part 2 table; **$106.79** in all.
  - **Provenance:** true on 41,452 of 41,453 model calls (the one null is a 503 that got no answer).
  - **The welfare line:** on every reply, 20,675 of 20,675, and on each of the 50 after-answers.
- **Not done here:** `DEV_STATUS.md` is shared with the parallel stages and was not updated. `eslint.config.mjs` has no ignore for the frozen harness. Both are for the merge, as ENGINE_TOWN_0 noted.

## What we expected (recorded, not scored)

**Planner:** «Haiku's two «on» seeds agree with each other on the square's emptying and disagree on roles (one of two names a contact).»
- They **disagree on the square**. On-a emptied it after day 1 (93 citizen-cycles against 112). On-b filled it (263 against 52), because its law made the square the place to ask.
- They **disagree on roles**, as expected. On-b's givers stayed at the square; on-a had no role, and the press carried its news. Neither used the word «contact».
- They **agree on what the planner did not name**: more posts, less talk, less work.

**Planner:** «Opus repeats the day's shape over three days and the law of reach survives into day 2.»
- The shape repeated: walking on day 1 (33 moves), then one walker checking on the other house on days 2 and 3.
- **There was no law of reach at all.** Its only law was a voluntary give-back to the bank.

**Planner:** «Fable 5.2 — the one family whose day we have not seen — is where the expectation is weakest.»
- Fable 5.2 walked only on day 1 (44 moves, 5 crossings, every one on the street a turn).
- Then all ten stayed home for two days: no square, no role, no law of reach, no post.
- Its twin went looking for Dune on day 3 (the square 47 citizen-cycles against 0).

**Planner:** «the «off-b» Haiku seed shows the off side varies too, and by less.»
- **It varies:** off-b made 8 laws to haiku-week's 3, gathered at the square half as often, and walked about half as much.
- **«By less» holds for moves, talk and work.** The «on» seeds differ more on those (moves 82 against 11).
- **It does not hold for laws:** 8 against 1 in the off pair, 1 against 1 in the on pair.

**Owner:** by the films and the quotes.

## Needs the owner — answered in the main room, not here

1. **Which pair to show first.** My pick is **Haiku seed a**, `haiku-a-60s-c1-c48.mp4`.
   - It is the strongest pair by this report's numbers: 6 of 7 measures differ twofold or more.
   - With distance on, the whole town is home by c8 and never walks again, and the press carries everything. Its twin walks, works and talks.
   - Second: **Fable 5.2, day 3** (`fable52-day3-c49-c72.mp4`). The «on» town sits silent at home while its twin searches for Dune, with a relay at the square.
   - Third: **Opus 5.5**, for the one walker who crosses town to check on the other house (days 2–3; the Opus film is day 1).
2. **Is the role words list complete? No.**
   - Both roles that appeared were found by hand, not by the list. Its hits were mostly «keep watch» in plain status lines, plus one true «relay», in an «off» world.
   - The roles were worded «stay at the square to respond to any call by name», «answer any call for help» and «walking … to check on».
   - I would add «answer (any) call», «(stay|wait) (at|in|near) the square», «check on», «by name», «reachable» and «walk over».
3. **Is a third seed in a dear family worth its price?**
   - The two Haiku seeds agreed on posts, talk and work, and disagreed on moves, the square and roles. One more seed decides little about either.
   - A second Opus «on» seed (about $45: Opus «on» ran 15–22 % over its twin) would answer one question: whether the walker who checks on the other house recurs.
   - **My advice: one more Opus «on» run only if that question matters.** If so, set its ceiling at about 1.25× the twin rather than 1.2×, since R1 stopped 3 of these 5 worlds. The cheaper test of the seed question is a third Haiku seed at $9.
