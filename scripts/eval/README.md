# Evaluation bench

## `pnpm eval:dm` — the DM's regression check (DM_PROMPT_DIET_1)

One command, $1 cap, at the app's own defaults (the page and the layer the app plays with, the writer + bookkeeper
split, Opus 5.5 at high, OpenRouter pinned to Anthropic). It reads the credit free, plays MERGE_ROUND_1's four turns
(the writer real, the bookkeeper a stand-in) and the plateau stand's first three turns (the writer real, the bookkeeper a
stand-in; a turn is started only if it can finish under the cap), scores every
narration with Haiku (form, sentence shape, fragments, dialect, intensifiers, words, second person, told before the
roll, asked at the right moment, and the last column — what the DM did not know — against the plateau's truth file),
and writes `docs/runs/eval-dm/<date>.md` with the mass per call, the calls and cost per turn and the cache write/read,
compared with the previous file. Needs `OPENROUTER_API_KEY` (or `APP_OPENROUTER_API_KEY`) in the environment; every
child process runs with every other `APP_*` and `*_KEY` removed.

```sh
pnpm eval:dm            # paid, ≤ $1
pnpm eval:dm --cap 1.6  # room for the plateau's three turns too (≈ $1.5 in all)
pnpm eval:dm --dry      # the same steps with scripted stand-ins, $0
```

At $1 only MERGE_ROUND_1's four turns fit (≈ $0.45): the plateau's first turn costs ≈ $0.27 for its cold call, and the
door reserves its worst case (≈ $0.30) before the next call, so it is not started. The first run (2026-12-11) started it
and the door cut it after its first call (`docs/runs/eval-dm/2026-12-11-00-35.md`).

It replaces, as the routine check, the hand-run chain of the language measurement — `fix-play-1-language.mjs` (the
four turns), `fix-play-1-score.mjs` (the rubric), `merge-round-1-mass.mjs` (the mass) and `merge-round-1-table.mjs`
(the table) — and `check-turn-1-counts.mjs` (told before the roll). None of them is deleted: `eval:dm` calls the first
and imports the second's rubric, and the others stay for their stages' records.

Runs scripted play scenarios through the real turn path on a disposable PGlite
database and records per-turn metrics. Never touches the owner's database.

```sh
node scripts/eval/run.mjs --scenario all                 # all scenarios, fake provider
node scripts/eval/run.mjs --scenario 01-miller           # one scenario
node scripts/eval/run.mjs --scenario 01-miller,03-reward-once
node scripts/eval/run.mjs --scenario all --provider live --budget-usd 10   # paid, see docs/BASELINE.md
node scripts/eval/report.mjs <run-id>                    # table + medians for a finished run
node scripts/eval/run.mjs --runtime dm-loop-v1 --provider live --model opus --writer opus --bookkeeper sonnet \
  --bookkeeper-switch 11:medium --scenario 19-polish-ru-replay --max-steps 20 --budget-usd 6.5   # polish 3 §6: the split
node scripts/eval/first-word.mjs docs/runs/<run>.jsonl   # the first word split into queue, time to first token, uncached input
node scripts/eval/dm-arch/judge.mjs --ledger polish3 --budget-usd 1 --files docs/runs/<run>.jsonl   # the records judge
node scripts/eval/judge-summary.mjs docs/runs/<judge>.jsonl docs/runs/<run>.jsonl                    # its summary
node scripts/eval/voice-metrics.mjs docs/samples/real-replay/<dir> [docs/runs/<run>.jsonl] [--by voice|variant|file]   # voice stage §6: the voice metrics per variant
node scripts/eval/probe-models.mjs --dry-run             # live DmModel probe; paid without --dry-run:
node scripts/eval/probe-models.mjs --budget-usd 2 [--models opus,astra] [--efforts medium,high] [--runs 2]
```

`probe-models.mjs` talks to both DmModel adapters directly (no game state): a
stable ~3.5k-token prefix, one local `roll` tool, three Russian player lines,
each model/effort twice so the second run reads the cache. It records time to
first word, turn time, tokens and cost per request and per turn in
`scripts/eval/out/probe-<time>.jsonl`, and never sends a request whose worst
case could exceed `--budget-usd`.

- Each scenario starts from a freshly created campaign (World → character
  creation → opening → configuration → Astra takeover), the same preparation
  as `tests/astra-freedom-fixture.mjs` (`takenOver`), with all migrations.
- **fake** (default): only the HTTP answer from OpenAI is replaced. The real
  provider (`src/lib/server/dm/astra-primary-provider.ts`), schema, parsing,
  validators, ordered effects, commit and memory maintenance all run. Each
  scripted answer must satisfy the strict JSON schema of the actual request,
  so it can only say what the live model could say. Timings are server-side
  only; token counts are byte estimates.
- **`--runtime dm-loop-v1`** (Stage 2): the same scenarios on the new turn loop. A fresh
  campaign without takeover; the model is a scripted `DmModel` (`--provider fake`) that replays
  text deltas and tool calls, or the live adapters (`--provider live --model opus|astra
  [--effort E]`, keys `ANTHROPIC_API_KEY` / `OPENAI_API_KEY`). Scripts for the old scenarios
  live in `scenarios/loop/<name>.json` (`{ "<stepId>": { note, rounds: [{ text, toolCalls }] },
  "expect": { "<stepId>": [checks] } }`); scenarios with `"runtime": "dm-loop-v1"` (09–11) carry
  their `loop` scripts inline and are skipped by the old runtime. Extra checks: `rejectedCalls`,
  `toolAccepted`, `contextIncludes`, `characterModelExists`, `leakLogged`, `diagnostic`, `retried`;
  a step may set `companion` (a companion-mode turn) or `retryOnFailure`. The report adds the
  Stage 2 medians (first word, turn, cost, cache read share, rejected and failed shares, leaks).
  Stage 2b: a check with `"scripted": true` pins the scripted model's timing (which turn records
  what) and is skipped in live runs, where only outcome checks count; `npcExists` and friends match
  a character's name or, failing that, its public description; scenario 12 is the fluency set;
  `--continuation-effort E` runs the requests after the first of every turn at level E (Anthropic:
  top-level change, cache restarts; OpenAI: a `configuration_update` item); each turn record keeps the
  full narration, the accepted receipts' summaries and per-request tool lists (`calls[].tools`).
  `node scripts/eval/samples.mjs <run> --count 5 --out docs/samples/stage-2b/<model>.md` writes
  sample turns (player line, narration, accepted changes) for the owner.
  Stage 3: scenario 13 (`13-invariant-attack`) is a scripted model that tries double rewards,
  negative money, item duplication by split and transfer, HP overflow, a negative counter and
  writes to another campaign's IDs; every attempt must be rejected with a reason and the turn
  must commit with the state intact (check `heroHpWithinMax`). On an OpenAI pin a message of
  accepted bookkeeping that closes with time passing ends the turn without a `finish_turn` round
  (`implicit_finish` in the turn's diagnostics); a scripted round after such a message is never
  requested, so scripts put their closing line before the bookkeeping.
- **live**: real `gpt-6-astra` requests. `--budget-usd` is required; before
  every request the worst case is reserved and a request that could exceed the
  budget is never sent. Probe steps and scripted answers are skipped.
- Output: `scripts/eval/out/<run>.jsonl` (git-ignored): one `run` header, one
  line per turn/action, one `scenario` summary per scenario, one `end` line.

## Scenario format (`scenarios/*.json`)

```jsonc
{ "title": "...", "description": "...", "steps": [
  { "id": "accept", "say": "player input",
    "dice": [4],                          // optional forced d-values
    "probe": false,                       // probe = deliberate model misbehaviour (fake only)
    "model": { "note": "...", "plan": [ /* raw Astra decisions, in request order */ ],
               "narrate": { /* optional separate narrator answer */ } },
    "expect": [ { "npcExists": "miller" }, { "heroMoney": { "eq": 5 } } ] },
  { "id": "save", "action": "save", "name": "Before" },
  { "id": "load", "action": "load", "save": "Before" },
  { "id": "again", "action": "replay", "of": "accept" },
  { "id": "cm", "action": "characterModel", "model": { /* owner Character Model correction */ } }
] }
```

`model` may also be a list of candidates; the first whose placeholders resolve
is used. Placeholders: `{{hero}}`, `{{campaign}}`, `{{currentLocation}}`,
`{{npc:<regex>}}`, `{{entity:<regex>}}`, `{{location:<regex>}}`,
`{{quest:<regex>}}`, `{{heroItem:<regex>}}`, `{{npcItem:<regex>}}`,
`{{heroStorage}}`, `{{minutes}}`, `{{minutes+N}}`.

Checks (see `lib/state.mjs`): `outcome`, `responseMode`, `modelRequests`,
`npcExists`, `npcCount`, `npcCreatedThisTurn`, `sameNpcAs`, `questExists`,
`questCount`, `questCreatedThisTurn`, `heroMoney`, `heroMoneyDelta`,
`heroMoneySince`, `heroItem`, `heroItemDelta`, `heroItemCategory`,
`itemOwnedBy`, `effectsAccepted`, `narrationExcludes`, `noPublicLeak`,
`stateEquals`, `locationIs`, `heroHpWithinMax`.

A check may carry `"weakness": "W1"`: a known weakness from `docs/BASELINE.md`.
The report lists them separately as OPEN/CLOSED; they are expected to stay red
until the stage that closes them (W1 second payment via a gift — stage 3;
W2 paraphrased secret leak and W3 harmless private detail failing a turn — stage 2).
