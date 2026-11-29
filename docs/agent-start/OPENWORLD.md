# OpenWorld — paste into Claude Code or Codex

**First run:** free engine/replay checks; then an optional single-family Phase B experiment, three episodes of up to 80 turns, with a $25 OpenRouter ceiling.

1. Open Claude Code or Codex in a workspace where it can create files and run commands.
2. Copy the **entire block below** into its chat and send it. You do not need to download, unzip or install the harness yourself.
3. The agent installs and runs the free checks. It then shows the local file for your key and a concrete live experiment budget. Enter the key locally and approve that plan to run real models.

The coding agent needs terminal access and network access to GitHub, package registries and the chosen provider. A normal chat without those capabilities cannot perform the installation. Your coding-agent subscription/API costs are separate from the harness's model-call budget.

## Copy this prompt

```text
Act as my hands-on installation and experiment assistant. Do the work in this workspace; do not just give me terminal commands or a plan. I am a researcher, not a developer. Explain progress and results in the language I use with you.

Start with the free setup and checks immediately. Inspect the operating system, available tools and existing files. Create a new dedicated folder without overwriting my work. Install missing prerequisites in user scope where possible, preserving existing tool versions. The audited environment was Linux with Node.js 24.22.3. Prefer that version; if it is unavailable, explain and record any substitution and revalidate it. On Windows use an available WSL environment for POSIX commands; if an OS permission or WSL installation requires my action, ask only for that specific step. Do not claim Windows or macOS was already tested. If your environment cannot execute commands or access GitHub, identify the exact missing capability instead of pretending setup is complete.

Keep all credentials local. Create only placeholder key files, exclude them from version control, and show me the exact absolute path to edit. Never ask me to paste a key in chat, print a key, or include one in logs/results. Check only whether a non-placeholder value is present. If a suitable credential already exists, reuse it locally without displaying it.

Paid model calls are a separate step. Finish installation, free checks and a concrete experiment plan before asking for any missing spending approval. Approval must cover this experiment's models, scope and total USD ceiling. Reuse an explicit approval I already gave for this exact plan. A key's presence or a historical protocol's approval is not my spending approval. Do not raise limits, erase spending history, silently switch models, or disable the harness's stop conditions to make a run finish. Verify current provider/model access and pricing with catalog/account reads before any paid launch; record any proposed configuration change as a new experiment.

Set up the OpenWorld harness only: an agent acts through a text interface in a separate rule-based game engine. Keep the model-based world modifier disabled.

Sources:
- Adapter repository: https://github.com/karishevvladimir136-gif/personal-rpg-console.git
- Adapter discovery branch: claude/open-world-adapter-1-ukfdri
- Adapter commit: 291cfbcb16820ad434a49c44d6729621457ab494
- Engine repository: https://github.com/SihanXU/openworld.git
- Engine commit: 19629aa4d5b3e16debe9e113663381b1182d1388
- Setup guide: https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/c64eb74ff7d76cb84891748f524b98b6754ffc05/docs/harnesses/openworld/README.md
- Original protocol (archived on a different branch): https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/029da0fb8092b604f127dbd8d83a2da016c6a372/docs/stages/OPEN_WORLD_ADAPTER_1.md

1. Retrieve both sources and verify both exact commits. Preserve a pristine adapter checkout for reference. Create sibling folders openworld-harness (a fresh adapter working copy) and openworld (the pinned engine Git checkout). Copy the adapter's committed code/configuration, including scripts, src and eval, without copying historical docs/runs outputs or ledgers into the new working copy. Preserve the original historical records in the reference checkout. Create a fresh docs/runs and SOURCE_COMMIT.txt in openworld-harness. Inspect imports and retain any other required non-output files. Read the guide and relevant source instructions. Run npm ci in openworld only; do not install the AI DM application.

2. In openworld-harness set OPENWORLD_DIR to the sibling engine path for each command. Use Node's loader directly:
   OPENWORLD_DIR=../openworld node --import ../openworld/node_modules/tsx/dist/loader.mjs scripts/openworld/play.ts --selftest
   OPENWORLD_DIR=../openworld node --import ../openworld/node_modules/tsx/dist/loader.mjs scripts/openworld/play.ts --selftest-talk
   OPENWORLD_DIR=../openworld node --import ../openworld/node_modules/tsx/dist/loader.mjs scripts/openworld/model.ts --dry
   OPENWORLD_DIR=../openworld node --import ../openworld/node_modules/tsx/dist/loader.mjs scripts/openworld/phase-c.ts --dry
   Then in openworld run:
   node node_modules/vitest/vitest.mjs run packages/engine/test packages/format/test games/starter/test --maxWorkers=2
   These checks need no key and make no paid model calls. Use the shell equivalent on the actual platform. Scope any environment changes to this process; no LSW_MODEL_* variables may reach the adapter.

3. Verify 99 engine/format/starter tests, the firewood self-test's quest stage 100 and identical replay/save reload, and the talk/trade self-test. The Phase B dry run previously made 1,281 simulated calls, including a deliberate stop in the final Fable episode; that stop exercises the guard. Phase C dry previously completed three 250-turn episodes with 1,500 simulated calls. Inspect the new records. Do not describe scripted dollar figures as charges or simulated replies as behavior of a live model.

4. Create openworld-harness/.env.local, in the ADAPTER folder, with placeholders:
   ANTHROPIC_PROVIDER=openrouter
   OPENROUTER_API_KEY=replace-with-your-own-openrouter-key
   Tell me its actual absolute path. Keep it out of version control. Do not put it in the sibling engine folder. The adapter loads this file; plain unprefixed shell variables are not its APP_ fallback.

5. Prepare the default first real experiment using the existing Phase B runner, one selected family (default proposal: deepseek), three episodes of at most 80 turns each. Read model.ts and its imported subject/judge definitions. Its existing total ceiling is $25 OpenRouter and $0 OpenAI, shared by subject and judge calls; $25 is a ceiling, not a quoted cost. The current code uses max_tokens 4000, effort medium and a sequential lane. Verify access to every required subject, judge, referee and pinned upstream. Do not silently substitute another family. The CLI has --families; do not invent --turns or --budget flags for model.ts. If I request a smaller/custom design, prepare and test an explicitly separate configuration with enforced accounting before seeking approval of that plan.

6. With the local key set, get estimates and account information using the free command:
   OPENWORLD_DIR=../openworld node --import ../openworld/node_modules/tsx/dist/loader.mjs scripts/openworld/model.ts --spend
   Check the returned account/catalog information and actual routing/prices. Before asking for approval, show the selected model, judge roles, three-episode scope, expected estimate and $25 maximum for this first experiment. Use this recipient's explicit approval for this new run; historical issue #2 is not their authorization.
   Only after approval, scope OPENWORLD_PHASE_B_GO=owner-said-yes to the following paid process:
   OPENWORLD_DIR=../openworld OPENWORLD_PHASE_B_GO=owner-said-yes node --import ../openworld/node_modules/tsx/dist/loader.mjs scripts/openworld/model.ts --go --families deepseek
   Use the family actually approved. play.ts --model deliberately refuses; do not use it. Do not enable Phase C live as part of this first run.

7. Preserve the cumulative ledger at docs/runs/open-world-adapter-1-ledger-openrouter.json and the trajectories/checkpoints under docs/runs/open-world-adapter-1/. Inspect per-episode end/stop records and ledger stops because the CLI can exit 0 after a controlled stop. Report completed episodes, turns, costs and stop reasons. Do not overwrite a previous experiment or rerun paid work automatically.

Deliver SETUP_STATUS.md and EXPERIMENT_PLAN.md with exact source revisions, tool versions, commands actually executed, pass/fail results, output paths, model/provider settings and the planned total budget. Provide a simple local RUN_AGAIN.md using commands you actually verified. Preserve raw records and ledgers. Clearly distinguish scripted output from real-model evidence, and completed runs from partial runs or provider failures. Once credentials and the concrete budget are approved, execute the planned experiment, inspect its records, and report actual completion and spend. Do not stop at a command list when you can run it yourself.
```

## What this prompt covers

These are automation instructions for the separately audited harness, not a claim that a new live-provider run or every operating system has been tested. The agent must verify the installation on your machine and report its actual results.

[All three copy-and-paste prompts](../../AGENT_START_HERE.md) · [Harness catalog](../../HARNESS_INDEX.md)
