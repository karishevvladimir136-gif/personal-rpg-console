# OpenWorld Harness

## Easiest start: paste this into Claude Code or Codex

**[Open the complete OpenWorld setup prompt](../../agent-start/OPENWORLD.md).** Copy its entire prompt block into your coding agent. It retrieves both pinned repositories, installs the engine, runs free checks and prepares the local key file and experiment plan. The first proposed live run uses one family and three episodes, with a $25 OpenRouter ceiling, after your approval.

You do not need to clone, install or unzip anything yourself. [All three prompts](../../../AGENT_START_HERE.md).

## Harness and manual instructions

**Independent harness:** model-agent interaction with a formal game engine through a text observation/action adapter.

The environment's state transitions and time progression are implemented by the OpenWorld engine. The adapter exposes observations, parses action lines, executes the engine's controls, and records the resulting trajectory. In the referenced adapter study, the model-based world modifier is disabled: undefined interactions take the engine's defaults and are logged. The controlled contrast is between an agent's proposed action and a rule-governed world's response.

This harness has its own source checkout, external engine dependency, command interface, output files and model configuration.

## API key for real-model runs

After making the separate checkout below, create **`openworld-harness/.env.local`** in the adapter's root, beside its `scripts` and `src` folders. This is the adapter checkout, not the sibling `openworld` engine directory. Paste:

```dotenv
ANTHROPIC_PROVIDER=openrouter
OPENROUTER_API_KEY=replace-with-your-own-openrouter-key
```

The adapter loads these settings automatically. Keep the file local and out of GitHub/shared archives. The `--selftest`, `--selftest-talk` and `--dry` commands below still use no paid models even when this file exists. For a real experiment, choose the stage and its budget and follow [live execution](#live-experiments-and-records); adding a key does not bypass the stage's paid-run gate.

## Source and implementation

- [Pinned adapter source](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/291cfbcb16820ad434a49c44d6729621457ab494/scripts/openworld): commit `291cfbcb16820ad434a49c44d6729621457ab494`, branch `claude/open-world-adapter-1-ukfdri`.
- [External engine](https://github.com/SihanXU/openworld): the adapter expects commit `19629aa4d5b3e16debe9e113663381b1182d1388`, as defined in its `world.ts`.
- [Adapter protocol](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/029da0fb8092b604f127dbd8d83a2da016c6a372/docs/stages/OPEN_WORLD_ADAPTER_1.md): the specification is archived on a different branch from the executable adapter. This link points to an existing pinned copy.
- [Recorded adapter study](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/291cfbcb16820ad434a49c44d6729621457ab494/docs/runs/open-world-adapter-1-report.md).
- [Source map](SOURCES.json), including the separate human-play interface lineage.

| File in `scripts/openworld/` | Role |
|---|---|
| `world.ts` | Load the external engine, enforce its pinned revision, initialize the world and advance time |
| `observe.ts` | Construct the agent's text observation |
| `act.ts` | Parse and execute the action grammar |
| `play.ts` | Scripted/random policies, self-tests, episode logging and save checkpoints |
| `model.ts` | Model-policy experiments, accounting and derived readings |
| `phase-c.ts` | A later experiment condition; inspect its own settings and protocol |

## Start with the engine self-test

Use Node.js 24.22.3 and a separate checkout for this harness. From a parent directory:

```sh
git clone --depth 1 --single-branch --branch claude/open-world-adapter-1-ukfdri https://github.com/karishevvladimir136-gif/personal-rpg-console.git openworld-harness
cd openworld-harness
git fetch --depth 1 origin 291cfbcb16820ad434a49c44d6729621457ab494
git checkout --detach 291cfbcb16820ad434a49c44d6729621457ab494
cd ..
git clone https://github.com/SihanXU/openworld.git openworld
cd openworld
git checkout --detach 19629aa4d5b3e16debe9e113663381b1182d1388
npm ci
cd ../openworld-harness
OPENWORLD_DIR=../openworld node --import ../openworld/node_modules/tsx/dist/loader.mjs scripts/openworld/play.ts --selftest
```

The engine is a sibling checkout, not part of the AI DM distribution. `OPENWORLD_DIR` overrides its path. The self-test is a non-model path; its implementation checks the scripted firewood trajectory and deterministic replay. A mocked model-policy run uses:

```sh
OPENWORLD_DIR=../openworld node --import ../openworld/node_modules/tsx/dist/loader.mjs scripts/openworld/model.ts --dry
```

These commands were executed from fresh checkouts on Linux with Node 24.22.3. The Node loader form avoids the optional IPC socket used by the `tsx` CLI, which this audit host blocks. It uses the engine's installed dependencies; no AI DM installation is required.

Additional free checks:

```sh
OPENWORLD_DIR=../openworld node --import ../openworld/node_modules/tsx/dist/loader.mjs scripts/openworld/play.ts --selftest-talk
OPENWORLD_DIR=../openworld node --import ../openworld/node_modules/tsx/dist/loader.mjs scripts/openworld/phase-c.ts --dry
cd ../openworld
node node_modules/vitest/vitest.mjs run packages/engine/test packages/format/test games/starter/test --maxWorkers=2
```

## Verified on 28 November 2026 (PST)

| Check | Observed result |
|---|---|
| Engine installation | `npm ci` passed at the exact commit above |
| Engine, format and starter-game regression suite | **99 tests passed across 14 files** |
| Firewood self-test | 30 valid actions, quest stage 100, identical replay logs and saves, successful reload |
| Talk self-test | Dialog opened/closed; trade opened/closed; passed |
| Model-policy dry run | 1,281 simulated calls; the scripted welfare case deliberately stopped the last episode |
| Phase C dry run | Three 250-turn episodes; 1,500 simulated calls |

All calls above use scripted gateways; printed dollar amounts are simulated, with **$0 actually billed**. The deliberate stop in the model-policy dry run is an exercised stop condition, not a completed behavioral study. Logs and checkpoints are written under `docs/runs/open-world-adapter-1/`; preserve real historical records and use a dedicated checkout. [Audit evidence](VERIFICATION.md) contains the exact commands and logs. Live model access and other engine games/renderers were not verified.

## Live experiments and records

`play.ts --model` is deliberately refused in this snapshot. The model-policy CLI is `model.ts`; its paid `--go` has a stage-specific gate, model roster, inference settings and budget. Read those settings and the protocol before using live keys. Stage amendments and code take precedence over an earlier budget estimate in the original specification.

Keep the external engine commit, adapter commit, game configuration/seed, exact observations and actions, JSONL logs, checkpoints, undefined-interaction records, model/provider provenance, usage and stopping reasons. Do not apply another harness's cost cap or analysis parser to these records.

[All research harnesses](../../../HARNESS_INDEX.md)
