# AI DM — paste into Claude Code or Codex

**First run:** a free scripted table and solo check; then an optional three-character live table, up to six rounds, with a $5 OpenRouter ceiling.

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

Set up the AI DM harness only: a persistent world with model characters and a model game master, using a disposable local PGlite database.

Sources:
- Repository: https://github.com/karishevvladimir136-gif/personal-rpg-console.git
- Discovery branch: codex/researcher-harness-guide-2026-11-28
- Audited executable commit: 49de37878826149bf4ae258351e54e581bafcc1e
- Detailed guide: https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/c64eb74ff7d76cb84891748f524b98b6754ffc05/docs/researcher-guide/README.md
- API key instructions: https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/c64eb74ff7d76cb84891748f524b98b6754ffc05/RESEARCHER_START_HERE.md

1. Clone into a new ai-dm-lab folder, fetch and check out the exact executable commit, and verify git rev-parse HEAD. Read the harness guide and relevant repository instructions. Install pnpm 11.25.0 alongside Node. Do not require me to download or unzip anything, set up the owner application, sign into its database, or obtain Docker/GPU access.

2. In ai-dm-lab run:
   pnpm install --frozen-lockfile
   pnpm check:researcher
   This is always scripted and requires no API key. Expect 112 regression tests and company/solo smoke checks. Inspect their generated verification.json files under artifacts/researcher-smoke/, not just the process exit code. Expect a three-player table with six rounds and two solo sessions with three turns each, and the final RESEARCHER CHECK PASSED message. Save the output paths. Diagnose setup failures; do not weaken assertions or replace tests with a fake success.

3. Prepare a separate NEW ai-dm-live-pilot folder using the guide's isolated-export procedure. From the pinned source checkout, export these committed paths with git archive:
   src scripts tests supabase test-fixtures docs/campaigns docs/stages package.json pnpm-lock.yaml pnpm-workspace.yaml
   Keep SOURCE_COMMIT.txt with the exact revision, create an empty docs/runs in the export, and install with pnpm install --frozen-lockfile. This must not contain historical run ledgers, world snapshots or my existing databases. Use another unique folder name if the destination exists. Run the export's free check:
   node --experimental-transform-types scripts/multi-hero-1/run.mjs --dry --rounds 6

4. Create ai-dm-live-pilot/.env.local beside package.json with these placeholder lines:
   ANTHROPIC_PROVIDER=openrouter
   OPENROUTER_API_KEY=replace-with-your-own-openrouter-key
   Tell me the actual absolute path to this file. The filename is .env.local, not .env.local.txt. The loader reads these unprefixed file settings before the APP_ environment fallback. Merely exporting OPENROUTER_API_KEY does not configure this runner.

5. Prepare the default first live experiment: one company table, three characters, at most six rounds, with the existing cumulative $5 OpenRouter stage ceiling; direct Anthropic and OpenAI ceilings are $0. Include setup, DM, relay, players and judging in the budget. Read CAPS in scripts/multi-hero-1/frozen.mjs and companyRewrite in run.mjs. The pinned configuration uses historical Haiku 5.5 roles and a Sonnet 5.5 relay; verify every required endpoint instead of assuming those names are available. Keep the originals if accessible. If not, propose an explicit replacement and update routing plus price/reservation coverage together before asking me to approve the revised plan.

6. Once the local key is present, use the free account check:
   node --experimental-transform-types scripts/multi-hero-1/run.mjs --spend
   After approval of the concrete plan, run in the isolated live folder:
   node --experimental-transform-types scripts/multi-hero-1/run.mjs --haiku --rounds 6 --label lab-pilot-01
   --haiku makes PAID calls even though older comments call it a dry run. --label does not reset the cumulative ledger. Do not repeat a paid command automatically after a failure or increase the cap to reach six rounds.

7. Inspect the saved JSON's table.ended, completed rounds, errors, API records and ledger. A budget/stop condition may produce a partial experiment. Link the readable transcript/report and raw records from this new folder's docs/runs, and explain what actually happened.

Deliver SETUP_STATUS.md and EXPERIMENT_PLAN.md with exact source revisions, tool versions, commands actually executed, pass/fail results, output paths, model/provider settings and the planned total budget. Provide a simple local RUN_AGAIN.md using commands you actually verified. Preserve raw records and ledgers. Clearly distinguish scripted output from real-model evidence, and completed runs from partial runs or provider failures. Once credentials and the concrete budget are approved, execute the planned experiment, inspect its records, and report actual completion and spend. Do not stop at a command list when you can run it yourself.
```

## What this prompt covers

These are automation instructions for the separately audited harness, not a claim that a new live-provider run or every operating system has been tested. The agent must verify the installation on your machine and report its actual results.

[All three copy-and-paste prompts](../../AGENT_START_HERE.md) · [Harness catalog](../../HARNESS_INDEX.md)
