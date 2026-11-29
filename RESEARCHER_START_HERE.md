# AI DM Harness — Researcher Quick Start

## Easiest start: let your coding agent install it

**[Copy the AI DM setup prompt](docs/agent-start/AI_DM.md)** into Claude Code or Codex with terminal/network access. The agent installs dependencies, runs the free checks, prepares a local key file and presents a six-round live pilot with a $5 ceiling. It starts real models after your key and approval are ready.

No manual download or unzipping is needed for this route. [Choose OpenWorld or TOWN instead](AGENT_START_HERE.md).

## Manual setup and details

Run language models as characters in a persistent world: individually or at a shared table. The headless harness uses the application's server logic and migrations in a disposable local database. No owner account, Docker, Supabase server or browser setup is needed.

## API key: where to put it

**For the free installation check below, no API key is needed.** To use real models, first prepare the separate `ai-dm-live-pilot` folder using [the live setup instructions](docs/researcher-guide/README.md#51-export-an-isolated-working-copy). That preparation starts from a Git checkout; ZIP recipients should follow the guide's checkout step first.

Create a plain-text file named **`.env.local`** inside `ai-dm-live-pilot`, next to `package.json`. Paste these two lines and replace the placeholder with **your own OpenRouter API key**:

```dotenv
ANTHROPIC_PROVIDER=openrouter
OPENROUTER_API_KEY=replace-with-your-own-openrouter-key
```

The full location is `ai-dm-live-pilot/.env.local`. Keep the exact filename, including the initial dot; do not save it as `.env.local.txt`. Keep this file on your own computer and out of GitHub and shared archives. Calls use your provider account.

From that prepared folder, check the account balance, then start the real-model company pilot:

```sh
node --experimental-transform-types scripts/multi-hero-1/run.mjs --spend
node --experimental-transform-types scripts/multi-hero-1/run.mjs --haiku --rounds 6 --label lab-pilot-01
```

`--spend` reads the balance without generating model tokens. **`--haiku` makes paid model calls** and uses this pilot's cumulative $5 OpenRouter stage ceiling. The cap can stop a partial run; see [the budget and output instructions](docs/researcher-guide/README.md#53-inspect-budget-then-launch). The configured models must be available to your provider account; live provider access was not checked in the handoff.

Adding a key does **not** turn `pnpm check:researcher` into a live run: that command always uses scripted replies.

## Two commands to verify your installation

1. **[Download the researcher ZIP](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/codex/researcher-harness-guide-2026-11-28/releases/researcher-kit/README.md)** and unzip it.
2. Install **Node.js 24.22.3** and **pnpm 11.25.0**, the tested versions. If pnpm is missing: `npm install --global pnpm@11.25.0`.
3. Open a terminal inside `AI_DM_Researcher_Kit` and run:

```sh
pnpm install --frozen-lockfile
pnpm check:researcher
```

The second command checks the archive's file hashes, runs the harness regression suite, then runs a three-player table for six rounds and two solo sessions for three turns each. Allow a few minutes after installation. Its final line must be:

```text
RESEARCHER CHECK PASSED: regression suite + company + solo. Actual provider charges: $0.
```

**No keys or paid calls are involved.** Model responses are scripted. Names and dollar estimates in the underlying records are fixtures, not actual model results or charges. The check stops with a nonzero exit code on failure.

Each smoke creates a new folder under `artifacts/researcher-smoke/`. Open `verification.json` first, then `multi-hero-1-rounds.html` and the player transcripts for company mode, or `solo-run.json` for solo mode. The kit's `examples/` folder shows the same format before you run it.

Optional commands: `pnpm doctor` checks installation and archive integrity; `pnpm smoke` runs only the company; `pnpm smoke:solo` runs only the solo sessions. In the ZIP, `pnpm test` is an alias for the complete researcher check. In the source repository, `pnpm test` still means the broader application suite; use `pnpm check:researcher` for the handoff.

## Prefer a Git checkout?

```sh
git clone --depth 1 --single-branch --branch codex/researcher-harness-guide-2026-11-28 https://github.com/karishevvladimir136-gif/personal-rpg-console.git ai-dm-lab
cd ai-dm-lab
pnpm install --frozen-lockfile
pnpm check:researcher
git rev-parse HEAD
```

Record the printed commit. The default branch does not contain this research setup. Git is unnecessary for the ZIP route: `SOURCE_COMMIT.txt` identifies the exported source and `PACKAGE_MANIFEST.json` describes every supplied file. Integrity verification detects edits to packaged files; use a Git checkout for development.

## What you can run

| Path | What this handoff establishes |
|---|---|
| AI DM solo, pure-simulation, same-world, replication, party and company interfaces | Scripted integration and regression tests through real application services |
| Company + solo first-run commands | Fresh local worlds, complete records, strict completion checks |
| Live company pilot | Separate documented setup with your provider key and a $5 stage ceiling; live provider access was not tested |
| Exact old experiments | Historical protocols and source references; some original database archives must be obtained separately |

This package covers **AI DM**. The separate [OpenWorld and TOWN entry points](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/codex/researcher-harness-guide-2026-11-28/HARNESS_INDEX.md) have their own installations and verification. The ZIP is a headless source distribution; it does not ship the browser app or the full research archive.

## Read next

- [Complete guide](docs/researcher-guide/README.md): mechanics, live setup, configuration, outputs and troubleshooting.
- [Verification record](docs/researcher-guide/VERIFICATION.md): executed checks and known limits.
- [Experiment template](docs/researcher-guide/EXPERIMENT_TEMPLATE.md): prepare a new study.
- [AI DM source map](docs/researcher-guide/SOURCES.json): exact revisions and experiment variants.

To build a source ZIP from a committed checkout: `python3 scripts/package-researcher.py --output artifacts/AI_DM_Researcher_Kit.zip`. Python is needed only for packaging, not running the kit. The builder exports committed content, includes three historical regression records, and excludes credentials, owner databases, installed dependencies and the rest of the historical corpus.
