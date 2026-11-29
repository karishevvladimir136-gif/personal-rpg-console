# AI DM Harness — Researcher Quick Start

Run language models as characters in a persistent world: individually or at a shared table. The headless harness uses the application's server logic and migrations in a disposable local database. No owner account, Docker, Supabase server or browser setup is needed.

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
