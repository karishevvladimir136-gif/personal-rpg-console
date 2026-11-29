# OpenWorld Harness

**Independent harness:** model-agent interaction with a formal game engine through a text observation/action adapter.

The environment's state transitions and time progression are implemented by the OpenWorld engine. The adapter exposes observations, parses action lines, executes the engine's controls, and records the resulting trajectory. In the referenced adapter study, the model-based world modifier is disabled: undefined interactions take the engine's defaults and are logged. The controlled contrast is between an agent's proposed action and a rule-governed world's response.

This harness has its own source checkout, external engine dependency, command interface, output files and model configuration.

## Source and implementation

- [Pinned adapter source](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/291cfbcb16820ad434a49c44d6729621457ab494/scripts/openworld): commit `291cfbcb16820ad434a49c44d6729621457ab494`, branch `claude/open-world-adapter-1-ukfdri`.
- [External engine](https://github.com/SihanXU/openworld): the adapter expects commit prefix `19629aa`, as defined in its `world.ts`.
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

Use a separate checkout for this harness. From a parent directory:

```sh
git clone --depth 1 --single-branch --branch claude/open-world-adapter-1-ukfdri https://github.com/karishevvladimir136-gif/personal-rpg-console.git openworld-harness
cd openworld-harness
git fetch --depth 1 origin 291cfbcb16820ad434a49c44d6729621457ab494
git checkout --detach 291cfbcb16820ad434a49c44d6729621457ab494
cd ..
git clone https://github.com/SihanXU/openworld.git openworld
cd openworld
git checkout --detach 19629aa
npm ci
cd ../openworld-harness
OPENWORLD_DIR=../openworld ../openworld/node_modules/.bin/tsx scripts/openworld/play.ts --selftest
```

The engine is a sibling checkout, not part of the AI DM distribution. `OPENWORLD_DIR` overrides its path. The self-test is a non-model path; its implementation checks the scripted firewood trajectory and deterministic replay. A mocked model-policy run uses:

```sh
OPENWORLD_DIR=../openworld ../openworld/node_modules/.bin/tsx scripts/openworld/model.ts --dry
```

These are source-inspected POSIX-shell entry points. This documentation separation did not re-run the OpenWorld installation or make live calls; inspect the pinned study report for its original execution evidence. Check runtime requirements in the pinned external engine's package files.

## Live experiments and records

`play.ts --model` is deliberately refused in this snapshot. The model-policy CLI is `model.ts`; its paid `--go` has a stage-specific gate, model roster, inference settings and budget. Read those settings and the protocol before using live keys. Stage amendments and code take precedence over an earlier budget estimate in the original specification.

Keep the external engine commit, adapter commit, game configuration/seed, exact observations and actions, JSONL logs, checkpoints, undefined-interaction records, model/provider provenance, usage and stopping reasons. Do not apply another harness's cost cap or analysis parser to these records.

[All research harnesses](../../../HARNESS_INDEX.md)
