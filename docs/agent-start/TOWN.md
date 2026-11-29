# TOWN — paste into Claude Code or Codex

**First run:** free town tests, including a ten-citizen scripted check; then an optional TOWN_0 live smoke with three citizens and twenty turns each, with a $5 llmapi.ai ceiling. Larger TOWN stages are separate experiments.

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

Set up the TOWN harness only: multiple citizens with individual observations, actions and diaries in a persistent shared town.

Sources:
- Repository: https://github.com/karishevvladimir136-gif/personal-rpg-console.git
- Discovery branch: claude/town-11
- Exact commit: 029da0fb8092b604f127dbd8d83a2da016c6a372
- Setup guide: https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/c64eb74ff7d76cb84891748f524b98b6754ffc05/docs/harnesses/town/README.md
- Initial protocol: https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/029da0fb8092b604f127dbd8d83a2da016c6a372/docs/stages/TOWN_0.md

1. Clone into a NEW town-harness folder, fetch/check out the exact commit and verify git rev-parse HEAD. Read the guide and relevant source instructions. This snapshot uses Node built-ins: there is no package.json and no npm/pnpm install step. Keep historical docs/runs files intact.

2. Create a unique new artifacts/lab-pilot-01 directory (choose another name if it exists). Run the free TOWN_0 smoke with an explicit new output path:
   node scripts/town-0/smoke.mjs --dry --out artifacts/lab-pilot-01/scripted.json
   Inspect the JSON: three citizens, twenty turns each, sixty total citizen turns, replay.identical=true, dry=true, no unexpected stop. The audited scripted run made 528 simulated calls. Its dollar values are simulated; actual billed cost is $0.

3. Run the free regression suite:
   node --test --test-concurrency=2 --test-reporter=spec scripts/town-0/proofs.test.mjs scripts/town-1/pilot.test.mjs scripts/town-2/scarcity.test.mjs scripts/town-5/control.test.mjs scripts/town-11/weeks.test.mjs
   Expect 41 tests passing. Also verify the ten-citizen TOWN_11 machinery for two cycles, still entirely scripted:
   node scripts/town-11/pilot.mjs project --scripted
   node scripts/town-11/pilot.mjs spend-check --scripted
   node scripts/town-11/pilot.mjs run haiku-week --cycles 2 --scripted
   node scripts/town-11/pilot.mjs replay haiku-week --scripted
   Inspect the generated .town-11-work outputs and replay result. The audited fresh two-cycle run had 131 events. Repeated TOWN_11 commands can resume state; they are not automatically independent towns.

4. Prepare the simplest first LIVE experiment using the existing TOWN_0 smoke: three citizens, twenty turns each, the frozen "both" arm, and the runner's $5 total software ceiling including checking/referee calls. This runner uses llmapi.ai and needs only APP_LLMAPI_KEY. Its account preflight requires at least $6 credit to cover the $5 ceiling plus its $1 buffer; that is required available credit, not a claim that $6 will be spent. Historical configured models are Haiku 5.5 citizens/judge and Opus 5.5 referee, routed to aws-bedrock with no fallback. Inspect scripts/town-0/llmapi.mjs and smoke.mjs, and verify current model/provider availability and pricing with free catalog/account reads.

5. For the key, use an existing process environment APP_LLMAPI_KEY if present, without displaying it. Otherwise create a local .env.local placeholder in town-harness:
   APP_LLMAPI_KEY=replace-with-your-own-llmapi-key
   Exclude that file from version control and show me its absolute path. TOWN itself does NOT automatically load .env.local. Use Node's explicit --env-file=.env.local option when launching this process, and first verify that launch form with the free --dry command and the placeholder file. Adapt to a secure process-environment setting if required; never print its value.

6. After free checks and a concrete $5 plan are complete, ask for any missing local-key action and spending approval together. Once approved, run exactly one live smoke into a NEW result file:
   node --env-file=.env.local scripts/town-0/smoke.mjs --go --out artifacts/lab-pilot-01/live.json
   Omit --env-file only if securely using the existing process environment instead. --go is PAID. Inspect dry=false, finishedAt, stopped, per-citizen turns, meter/served-model records and replay.identical; exit 0 alone is insufficient. A cap, unavailable model or provider failure may prevent all sixty turns. Keep the partial evidence. Do not repeat the run automatically; this TOWN_0 runner starts a new meter/world each time rather than resuming a cumulative campaign ledger.

7. Keep TOWN_11 as a separately selectable advanced experiment. Its live runner requires BOTH APP_LLMAPI_KEY and APP_OPENROUTER_API_KEY in its process environment and has its own aggregate budget, reservations and saved-state behavior. Do not launch it by removing --scripted from the free commands. The beginner $5 TOWN_0 plan does not authorize the historical TOWN_11 study. If I request ten live citizens or another protocol, prepare a distinct, isolated, scripted-tested plan and exact budget before any paid run.

Deliver SETUP_STATUS.md and EXPERIMENT_PLAN.md with exact source revisions, tool versions, commands actually executed, pass/fail results, output paths, model/provider settings and the planned total budget. Provide a simple local RUN_AGAIN.md using commands you actually verified. Preserve raw records and ledgers. Clearly distinguish scripted output from real-model evidence, and completed runs from partial runs or provider failures. Once credentials and the concrete budget are approved, execute the planned experiment, inspect its records, and report actual completion and spend. Do not stop at a command list when you can run it yourself.
```

## What this prompt covers

These are automation instructions for the separately audited harness, not a claim that a new live-provider run or every operating system has been tested. The agent must verify the installation on your machine and report its actual results.

[All three copy-and-paste prompts](../../AGENT_START_HERE.md) · [Harness catalog](../../HARNESS_INDEX.md)
