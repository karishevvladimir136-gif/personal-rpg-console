# AI DM Harness — Researcher Quick Start

An executable environment for studying language models acting as characters in a persistent world, alone or at a shared table. The harness runs the application's actual server logic and database migrations in a disposable local PGlite database. No owner account, saved campaign, Docker, Supabase service or browser is needed for this research path.

This handoff is based on research commit `9b8c82c796c9e51711e4d5d60f926d13dbc40ec2`, with a new offline launcher and documentation. Use the branch below; the repository's default branch does not contain this research setup.

## Run it

Prerequisites: Git, Node.js **24.22.3**, and pnpm **11.25.0** (the versions used for verification). Linux was tested; macOS and Windows through WSL are unverified.

```sh
git clone --depth 1 --single-branch --branch codex/researcher-harness-guide-2026-11-28 https://github.com/karishevvladimir136-gif/personal-rpg-console.git ai-dm-lab
cd ai-dm-lab
pnpm install --frozen-lockfile
node --experimental-transform-types scripts/researcher-smoke.mjs
```

This runs **three scripted players for six rounds** through the company-mode harness. It makes **no paid model calls**. It writes a new folder under `artifacts/researcher-smoke/` and prints its path. Read `verification.json`, then the `multi-hero-1-rounds.html` page and the per-player transcripts. Expect `status: "passed"`, `completedRounds: 6`, and `seats: 3`.

To check the original single-player path as well:

```sh
node --experimental-transform-types scripts/researcher-smoke.mjs --mode solo
```

This runs two scripted sessions of three turns each. Names such as Opus and Sol in these records identify the exercised API routes; they are **not real model participants** in the offline smoke. Internal dollar amounts are simulated meter values; actual provider charges are zero.

## If you received the researcher ZIP

**[Download the compact researcher kit](releases/researcher-kit/README.md)** - approximately 5.9 MB, including the guide, lab brief and scripted example.

Unzip it, open a terminal inside `AI_DM_Researcher_Kit`, and run the same `pnpm install` and smoke commands above. Git is not required for that path. `SOURCE_COMMIT.txt` identifies the source; `PACKAGE_MANIFEST.json` lists payload hashes. The supplied example is explicitly scripted and separate from your own new output.

To build a new kit from a committed checkout (Python 3 is needed only for packaging):

```sh
python3 scripts/package-researcher.py --output artifacts/AI_DM_Researcher_Kit.zip
```

The builder excludes installed dependencies, credentials, owner data, Git history and historical runs. It packages committed content, so commit intended source changes first. Optional `--example-dir` and `--brief` attach a verified scripted-company result folder and a lab-brief PDF, respectively.

## Go further

- [Full researcher guide](docs/researcher-guide/README.md): apparatus, installation, a separate live run, configuration, outputs, analysis and troubleshooting.
- [Experiment template](docs/researcher-guide/EXPERIMENT_TEMPLATE.md): a concrete protocol to complete before a new study.
- [Source and branch map](docs/researcher-guide/SOURCES.json): exact commits for the AI DM harness and its experimental variants.
- [Verification record](docs/researcher-guide/VERIFICATION.md): what was actually run for this handoff.

**First live run:** follow the guide's clean-export procedure. The original runners contain historical stage budgets and write to `docs/runs`; a new live experiment needs its own empty output directory and ledger. The documented company pilot has a **$5 OpenRouter stage ceiling**, with no OpenAI or direct Anthropic spending allowed by its meter. Live provider availability was not tested for this handoff.

The existing root README and owner startup documents describe the application and earlier development phases. They are not the researcher installation procedure.

По-русски: это точка входа для коллег. Команда выше проверяет реальную серверную механику на сценарных ответах бесплатно; запуск с моделями описан отдельно в полном руководстве.
