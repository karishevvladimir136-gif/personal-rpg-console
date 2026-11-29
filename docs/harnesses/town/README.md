# TOWN Harness

## Easiest start: paste this into Claude Code or Codex

**[Open the complete TOWN setup prompt](../../agent-start/TOWN.md).** Copy its entire prompt block into your coding agent. It installs the source, runs free town/replay checks and prepares a live TOWN_0 smoke: three citizens, twenty turns each, with a $5 llmapi.ai ceiling, after your approval.

The free checks also cover a ten-citizen TOWN_11 town. Larger live stages have separate budgets and configuration. The prompt shows the correct local key setup for the selected stage. [All three prompts](../../../AGENT_START_HERE.md).

## Harness and manual instructions

**Independent harness:** persistent, multi-agent town simulations for observing individual behavior and social organization across repeated cycles.

Agents receive individual observations, choose actions and maintain diaries within a shared town. The town engine applies the environment's rules and preserves world state. Stage-specific protocols vary conditions, model families and time horizons. The citizen trajectory and the whole town are the relevant units of observation; a town cycle is not a round of the AI DM table.

This harness has its own engine, action interface, runners, provider configuration, budgets, saved states and analysis code.

## API keys for real citizens

The current **TOWN_11** runner reads **both** `APP_LLMAPI_KEY` and `APP_OPENROUTER_API_KEY` from its process environment. Set them in the same terminal that will launch the runner (macOS/Linux/WSL):

```sh
export APP_LLMAPI_KEY="replace-with-your-own-llmapi-key"
export APP_OPENROUTER_API_KEY="replace-with-your-own-openrouter-key"
```

This runner does not automatically load `.env.local`. The earlier TOWN_0 smoke requires only `APP_LLMAPI_KEY` when run live. Keep credentials local; never put them in scripts, commits or shared results.

All `--dry` / `--scripted` checks on this page still use scripted gateways, regardless of whether keys are set. Before starting real citizens, choose the stage and inspect [its live commands and budget](#choose-a-stage-before-live-execution); TOWN_11's existing account and spending gates still apply.

## Source and implementation

- [Pinned TOWN source](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/029da0fb8092b604f127dbd8d83a2da016c6a372/scripts): commit `029da0fb8092b604f127dbd8d83a2da016c6a372`, branch `claude/town-11`.
- [Core town engine](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/029da0fb8092b604f127dbd8d83a2da016c6a372/scripts/town-0).
- [Initial TOWN protocol](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/029da0fb8092b604f127dbd8d83a2da016c6a372/docs/stages/TOWN_0.md).
- [TOWN_11 frozen design](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/029da0fb8092b604f127dbd8d83a2da016c6a372/docs/runs/town-11-freeze.md) and [study report](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/029da0fb8092b604f127dbd8d83a2da016c6a372/docs/runs/town-11-report.md).
- [Source map](SOURCES.json).

| Location | Role |
|---|---|
| `scripts/town-0/world.mjs`, `rules.mjs`, `town.mjs` | Environment state, rules and simulation loop |
| `scripts/town-0/interface.mjs`, `seats.mjs` | Agent-facing interface and citizen configuration |
| `scripts/town-0/smoke.mjs` | Initial scripted/live smoke runner |
| `scripts/town-1/`, `town-2/`, `town-5/`, `town-11/` | Distinct experiment stages, configurations and analysis |
| `scripts/town-11/pilot.mjs` | Multi-day world runner, checks, resumption and replay |
| `docs/runs/town-*` | Stage evidence, diaries, frozen designs and derived reports |

## Start with a scripted town

Use Node.js 24.22.3 (the tested version) and a separate checkout. This source snapshot uses Node built-ins; there is no `npm install` step:

```sh
git clone --depth 1 --single-branch --branch claude/town-11 https://github.com/karishevvladimir136-gif/personal-rpg-console.git town-harness
cd town-harness
git fetch --depth 1 origin 029da0fb8092b604f127dbd8d83a2da016c6a372
git checkout --detach 029da0fb8092b604f127dbd8d83a2da016c6a372
node scripts/town-0/smoke.mjs --dry
```

The script's dry mode uses a scripted gateway, requires no live key and makes no paid model calls. Its fixed initial design uses three citizens over twenty turns per citizen. Inspect the returned record and printed output path. `--out FILE` can select a new result path; preserve existing records.

## Run the regression suite

```sh
node --test --test-concurrency=2 --test-reporter=spec scripts/town-0/proofs.test.mjs scripts/town-1/pilot.test.mjs scripts/town-2/scarcity.test.mjs scripts/town-5/control.test.mjs scripts/town-11/weeks.test.mjs
```

Verified from a fresh checkout on Linux, 28 November 2026 (PST): **41 passed, zero failed or skipped**. These cover the core mechanics, state conservation, diary persistence, replay, scarcity/control variants and TOWN_11 account gates. The TOWN_0 smoke completed 60 citizen turns and returned `replay identical: true`.

For a short TOWN_11 check:

```sh
node scripts/town-11/pilot.mjs project --scripted
node scripts/town-11/pilot.mjs spend-check --scripted
node scripts/town-11/pilot.mjs run haiku-week --cycles 2 --scripted
node scripts/town-11/pilot.mjs replay haiku-week --scripted
```

Scripted state and output go to `.town-11-work/`, apart from the historical `docs/runs` records. Repeating the command can resume that scripted state; use a new checkout for an independent initial state. All dollar figures in scripted output are simulated: **actual billed cost is $0**. See [audit evidence](VERIFICATION.md) for results. Live model access was not tested.

## Choose a stage before live execution

TOWN_11's CLI distinguishes `spend-check`, `check`, `project`, `seat`, `run`, `finish` and `replay`. Its `--scripted` option substitutes a scripted gateway and scratch outputs. World names and settings come from that stage's own source and frozen design.

Some commands call models even when their names sound like checks. The stage has its own provider identities, account reservations, per-world ceilings and cumulative ledger. A live run can resume an existing save, so choose its output/state scope deliberately. Follow the stage's exact key configuration and budget; the AI DM pilot's provider setup and $5 ceiling do not apply here.

Retain initial and checkpoint states, citizen identities, condition, cycle count, observations, raw actions, diaries, model/provider provenance, complete cost records and after-questions. Keep refusals, exhausted energy, waiting, transport failures and deliberate actions distinct in analysis. Analyze multiple independent towns when making population-level comparisons.

[All research harnesses](../../../HARNESS_INDEX.md)
