# AI DM Harness: Researcher Guide

**Handoff date:** 28 November 2026, America/Los_Angeles (PST).  
**Repository:** [personal-rpg-console](https://github.com/karishevvladimir136-gif/personal-rpg-console).  
**Handoff branch:** `codex/researcher-harness-guide-2026-11-28`.  
**Underlying application and harness:** `9b8c82c796c9e51711e4d5d60f926d13dbc40ec2`, from `claude/multi-hero-1-mdk43v`.

This guide gives a colleague an independently runnable entry point into the AI DM apparatus, explains the existing experiment families, and identifies what must be recorded for a new study. It does not equate a successful scripted run with a reproduced behavioral finding. The [verification record](VERIFICATION.md) separates those claims.

## 1. What the environment does

A player model receives a character's situation and available interface actions. It can speak, propose an action, ask an out-of-game question, press an available button, or leave. An AI game master interprets the action in the campaign's world. Application code validates and commits structured changes to persistent state. Subsequent observations depend on that state and on what the character can perceive.

At a shared table, three player instances have distinct characters and conversations. The table groups their actions by scene, invokes the DM, and uses a relay to construct each character's view. The relay is itself a model-mediated component. Its output, retries and defects are part of the apparatus to study.

```mermaid
flowchart TD
    P["Player instances"] -->|"Actions and speech"| D["AI game master"]
    D -->|"Structured operations"| S["Validated world state"]
    S --> O["Character observations"]
    D -->|"Narration"| R["Per-character relay"]
    R --> O
    O --> P
```

The research opportunity is **human-character embodiment at the semantic, action and social levels**: a located character with a body described in the fiction, possessions, abilities, vulnerability, relationships, limited knowledge and consequences across turns. It is useful for studying initiative, cooperation, social inference, role continuity, information asymmetry and the relationship between expressed intent and enacted behavior.

The committed mechanics and the narrated world should be distinguished. This is not a continuous biomechanics engine, a validated model of human physiology, or an implementation of every action described in prose. Bodily details in a character description do not automatically become numerical state. A useful comparison with spatial simulators is therefore task-specific: this harness offers expressive human situations and language-mediated social action; a simulator may offer tighter physical dynamics and more controlled sensorimotor tasks. The handoff makes no benchmark claim that one is generally superior.

## 2. What is included, and where

The research code is distributed across branches. This handoff chooses the company-mode lineage because it includes the earlier single-player and party runners and the application changes needed for multiple player characters. It is not a merge of all later research branches into `main`.

| Component | Location in this checkout | Purpose |
|---|---|---|
| Offline entry point | `scripts/researcher-smoke.mjs` | Isolated, key-free check with a result manifest |
| In-process app host | `scripts/game-player-1/app.mjs` | Loads actual server services, substitutes local infrastructure |
| Local persistence adapter | `scripts/game-player-1/supabase-shim.mjs`; `tests/phase35-storage-fixture.mjs` | Disposable PGlite database using all migrations |
| Single-player runner | `scripts/game-player-1/` | Tables A/B, player calls, screen loop, scoring, reports, metering |
| Pure-simulation variant | `scripts/game-player-2/` | Table C; reuses the single-player runner with a different stage |
| Controlled world/repeated samples | `scripts/game-player-same-world-1/`; `scripts/game-player-replicate-1/` | Frozen-world and replication designs |
| Original multiplayer table | `scripts/game-party-1/` | Three seats, scene grouping, private views, shared game world |
| Company-mode table | `scripts/multi-hero-1/` | Multiple player characters without the original single-hero framing; rotating order and per-seat mechanics |
| Application behavior | `src/lib/server/`; `src/lib/gameplay/dm-loop/` | DM calls, state transitions and company-mode contracts |
| Database schema | `supabase/migrations/` | Versioned persistence and integrity constraints |
| Campaign inputs | `docs/campaigns/baldurs-gate-en/` | World, canon, campaign rules, characters and adventure setup |
| Experiment specifications | `docs/stages/` | Preregistration, acceptance criteria and amendments |
| Historical evidence | `docs/runs/` | Run JSON, transcripts, reports, frozen-layer manifests and ledgers |

The local `docs/stages/` includes `GAME_PLAYER_1.md` and `GAME_PLAYER_2.md`. The party/company specifications were on a different handoff branch; exact source copies are included here as [GAME_PARTY_1.md](specifications/GAME_PARTY_1.md) and [MULTI_HERO_1.md](specifications/MULTI_HERO_1.md), with provenance in `SOURCES.json`. Read the specification together with `frozen.mjs`, the runner and its report. Historical acceptance language can have later amendments; for example, company-mode narration-share measurements are not interchangeable with a claim that every individual table must be perfectly balanced.

OpenWorld and TOWN have separate pinned branches and dependencies; see §10 and [SOURCES.json](SOURCES.json). Their code is not installed by the AI DM quick start.

**Later multi-player study:** `claude/game-party-2` at `8bde5a8a48cf8f85dcc0fed99156c823e6f9f2fa` adds `scripts/game-party-2/run.mjs` on the company-mode lineage. Its free `--dry` builds a world, three layers and two short tables; paid modes include `--freeze`, `--haiku ARM`, and `--table KEY --allowance N`, sharing a historical $60 OpenRouter ceiling. This branch is indexed rather than silently merged into the verified company pilot. Read its `frozen.mjs`, stage references and archived runs when reproducing PARTY_2; it was source-inspected, not executed for this handoff.

## 3. Install a clean researcher checkout

The tested host was Linux with Node.js `v24.22.3`, pnpm `11.25.0` and PGlite `0.5.8` from the lockfile. Keep `pnpm-lock.yaml` unchanged. Git and ordinary development-machine disk space are required; no local GPU is needed. The handoff does not establish a minimum RAM or performance requirement.

If pnpm is not installed and Corepack is available in your Node installation:

```sh
corepack enable
corepack prepare pnpm@11.25.0 --activate
```

Then:

```sh
git clone --depth 1 --single-branch --branch codex/researcher-harness-guide-2026-11-28 https://github.com/karishevvladimir136-gif/personal-rpg-console.git ai-dm-lab
cd ai-dm-lab
node --version
pnpm --version
pnpm install --frozen-lockfile
git rev-parse HEAD
```

Record the full commit printed by the last command. A branch name is a convenient entry point, but a commit is the reproducible reference. The repository contains substantial historical material, so the clone can take longer than the smoke run.

The research host does **not** require the owner's `Start RPG Console.cmd`, existing Supabase volumes, login file or `.env.local`. It creates a synthetic owner in a disposable database, stubs the relevant Next.js/Supabase interfaces, and imports the application's server code. Media generation and battle scheduling are disabled in this host. This verifies the headless research path, not browser rendering, deployment, or owner-account integration.

### Run from the compact researcher kit

The optional `AI_DM_Researcher_Kit.zip` contains the committed runtime, migrations, fixtures, researcher documentation, campaign inputs and a source manifest. Unzip it and run the install and smoke commands inside its `AI_DM_Researcher_Kit` folder. The launcher reads `SOURCE_COMMIT.txt` when the folder has no `.git`, records `sourceKind: "source-export"`, and leaves `workingTreeBeforeRun` null because Git status is unavailable. Keep the package manifest when changing files; its hashes describe the original payload, not later edits.

The kit is a source distribution: it still needs Node and pnpm plus internet access for the initial dependency installation. It does not include the graphical application assets or the full historical corpus. Its headless entry points are the supported package path. To fetch the full source or archived studies, use the pinned repository commits.

Build a kit from a committed checkout with `python3 scripts/package-researcher.py --output artifacts/AI_DM_Researcher_Kit.zip`. The builder accepts `--ref COMMIT`, refuses to replace an existing output, and can attach a successful scripted company result with `--example-dir PATH`. Generated example files are identified separately in the package manifest; they are not part of the committed source. A lab brief can be attached with `--brief PDF_PATH`.

## 4. First execution: offline, three players

```sh
node --experimental-transform-types scripts/researcher-smoke.mjs
```

The launcher:

1. Creates an exclusive new output folder under `artifacts/researcher-smoke/`.
2. Blocks fallback network `fetch` and uses the existing scripted provider responses.
3. Builds the company world and its prepared layers in PGlite.
4. Runs a six-round sandbox table for Bram, Sefa and Pell, with the initial seat-order coin set to `0`.
5. Saves the local frozen snapshot, run record, transcripts, side-by-side rounds and `verification.json`.
6. Returns a nonzero exit code if the expected six rounds and three seats are not present.

The expected terminal ending is `PASS: company offline smoke. Actual provider charges: $0.` Check `verification.json` for `status: "passed"`, `completedRounds: 6`, `seats: 3`, source commit, working-tree status and hashes. The launcher records frame/paraphrase/initiative/prep readings separately; completion is not a blanket certification of every research criterion.

```sh
node --experimental-transform-types scripts/researcher-smoke.mjs --mode solo
```

The solo check executes `A-opus` and `B-sol`, three turns each, without a scoring pass. Read `solo-run.json` and `game-player-1-dry-run.md`. The underlying stage also writes a temporary JSON in the OS temporary directory; the launcher saves a durable copy in the chosen output folder.

Both modes accept `--out NEW_DIRECTORY`. Inside the checkout, it must be under `artifacts/`; an external new directory also works. Existing directories are refused. Run each mode as a separate process: the host installs process-wide module hooks and fetch adapters.

**How to interpret this:** the database, application services and table machinery run; the model replies are scripted. Model labels, synthetic token counts, simulated costs and judge verdicts inside these records are fixtures. They are not observations about those models and are not billed usage. Do not put smoke records into a behavioral-results dataset.

## 5. First live run: a bounded company pilot

This handoff did not make paid calls. The original live entry point is available, but its historical model IDs and provider routing need to work in the researcher's account. The following procedure deliberately creates a new experiment directory without historical ledgers or snapshots.

### 5.1 Export an isolated working copy

Run these commands from the handoff checkout. `../ai-dm-live-pilot` must not already exist. This uses POSIX shell and `tar` (macOS/Linux/WSL); it leaves the original checkout and historical files intact.

```sh
mkdir ../ai-dm-live-pilot
git rev-parse HEAD > ../ai-dm-live-pilot/SOURCE_COMMIT.txt
git archive HEAD src scripts tests supabase test-fixtures docs/campaigns docs/stages package.json pnpm-lock.yaml pnpm-workspace.yaml | tar -x -C ../ai-dm-live-pilot
cd ../ai-dm-live-pilot
mkdir -p docs/runs
pnpm install --frozen-lockfile
node --experimental-transform-types scripts/multi-hero-1/run.mjs --dry --rounds 6
```

The final command is still **free and scripted**. Its reports go to the OS temporary directory; the live command below writes to this new copy's `docs/runs`. The export is a source snapshot, not a Git working tree. Keep `SOURCE_COMMIT.txt` with the results; work in a Git branch if changing the design.

### 5.2 Configure the provider

Create `.env.local` in the isolated copy using this shape, inserting your own key locally:

```dotenv
ANTHROPIC_PROVIDER=openrouter
OPENROUTER_API_KEY=replace-with-your-own-key
```

Do not commit or distribute this file. The loader reads **unprefixed names in `.env.local` first**, then `APP_` names in the environment: `APP_ANTHROPIC_PROVIDER` and `APP_OPENROUTER_API_KEY`. Plain shell `OPENROUTER_API_KEY` or `ANTHROPIC_API_KEY` is intentionally not the fallback read by this loader. A stale `.env.local` overrides the corresponding `APP_` values.

For the company pilot, `withApp` requires the OpenRouter route, clears the OpenAI key, and meters all model calls. Its rewrite sends the relay to the historical `claude-sonnet-5-5` role and other Claude calls to `claude-haiku-5-5`, with provider-specific spelling translated by the endpoint adapter. These are **source-code settings, not a claim of current provider availability**. Check your provider catalog/account access. If changing IDs, update the request mapping and meter's price/reservation coverage together, commit the change, and record the actual served model. A replacement is a new configuration, not an exact replication.

### 5.3 Inspect budget, then launch

The relevant settings are `CAPS` in `scripts/multi-hero-1/frozen.mjs` and `companyRewrite` in `scripts/multi-hero-1/run.mjs`. At the pinned source they allow **$5 OpenRouter**, **$0 direct Anthropic**, **$0 OpenAI**, shared by setup, prep, players, DM, relay and judges. This is a software ceiling using the harness's accounting assumptions, not a guarantee that an entire pilot will finish or a replacement for the provider's own spending limit. It can stop before six rounds when the remaining reserve is insufficient.

```sh
node --experimental-transform-types scripts/multi-hero-1/run.mjs --spend
node --experimental-transform-types scripts/multi-hero-1/run.mjs --haiku --rounds 6 --label lab-pilot-01
```

`--spend` makes account-balance reads and writes a local spend record; it does not generate model tokens. **`--haiku` is paid**, although the historical comments call it a “dry run.” For a network that needs environment proxy support, prefix the paid command with `NODE_USE_ENV_PROXY=1` on the tested Node version.

Keep the ledger if rerunning. The $5 cap is cumulative for this stage in this copy. `--label` changes report/frozen-world names; it does **not** create a fresh budget ledger. Do not delete a ledger to conceal prior spending. A genuinely separate experiment should have its own fresh copy and recorded budget.

The runner handles transport errors and stopping conditions; do not count an exit code alone as experiment success. Read the saved JSON's `table.ended`, completed rounds, `errors`, actual API call records and ledger. Partial runs are evidence with explicit stop reasons.

## 6. Other existing runners and configuration

| Entry point | Free route | Live route / important difference |
|---|---|---|
| `game-player-1/run.mjs` | `--dry --turns 3 --sessions A-opus,B-sol --no-score` | `--go`; historical caps are $200 Anthropic and $80 OpenAI; both keys are required by the shared runner |
| `game-player-2/run.mjs` | `--dry --turns 3` | `--go`; stage-specific caps, Table C and scoring; inspect its stage object |
| `game-party-1/run.mjs` | `--dry --rounds 3` | `--build`, `--layers`, `--haiku`, `--go --table SAND-T1`, or `--drive`; these can make paid calls |
| `multi-hero-1/run.mjs` | `--dry --rounds 6` | `--haiku`; bounded company pilot described above |

Use the isolated-export procedure for original runner commands too; some write reports or ledgers to fixed paths even when `--out` is supplied. Create `docs/runs` first. Do not launch broad `--go` or `--drive` commands with the historical study budgets as an accidental first test. The company pilot is the smallest documented live entry point in this handoff.

Single-player `--score` is paid, including a re-score of an existing record. Single-player `--report` rebuilds reports without model calls. Company `--report` selects the latest timestamped record in its `docs/runs` and rewrites derived pages. Preserve raw JSON before reanalysis and record which parser/judge version produced each result.

### Changing a research variable

| Variable | Files to inspect/change | What to preserve |
|---|---|---|
| Character identity, traits, resources | `multi-hero-1/sheets.mjs`; campaign files | Full original text and character/seat mapping |
| Player instructions and exit wording | Each stage's `frozen.mjs` | Exact prompt and design hash, not a paraphrase |
| Sandbox vs assigned goal vs dungeon | `game-party-1/frozen.mjs` `ARM_CAMPAIGNS`; company imports it | Same world/snapshot across intended comparison arms |
| Models and routes | `game-player-1/players.mjs`; stage roster/rewrite; `src/lib/server/anthropic-endpoint.ts` | Requested and served model, provider, inference parameters |
| DM setup, creation and prep | `game-player-1/table.mjs`; `multi-hero-1/world.mjs` | DM model, hidden layer and settings |
| Initial ordering and rotation | `multi-hero-1/frozen.mjs`; `world.mjs`; `table.mjs` | Coin, per-round order and input ordering |
| Per-character observations | `multi-hero-1/relay.mjs`; `frozen.mjs`; `table.mjs` | Raw narration, delivered screen, relay defects |
| Outcomes and judge rubrics | Stage `judges.mjs`, `measure.mjs`, `report.mjs` or their equivalents | Rubric, blind inputs, disagreements, adjudication |
| Cost ceilings | Stage `CAPS`; shared `paid.mjs` | Cumulative ledger, reservations and account limit |

This is a research codebase with stage-specific JavaScript configuration, not a single universal YAML-configured benchmark. A new condition normally means a small Git branch and a new protocol. Use the [experiment template](EXPERIMENT_TEMPLATE.md).

For party studies, use company mode when all player characters need symmetric mechanical access. The original party design inherited a single-hero application; that historical confound is part of its evidence. Company mode adds per-character resources and rotating presentation, but measured equality of attention remains an outcome to check.

## 7. Read and retain the evidence

Start with the raw record, then use the HTML/Markdown views for inspection.

| Artifact | Contents and use |
|---|---|
| `verification.json` (new offline launcher) | Source/runner/lockfile hashes, runtime, mode, completion and explicit scripted status |
| `solo-run.json` | Two offline sessions: screens, messages, turns, end reasons and errors |
| `multi-hero-1-run-<timestamp>.json` | Company run, frozen hashes, table/seat records, rounds, audit and derived measures |
| `multi-hero-1[-<label>]-rounds.html` / `.md` | Side-by-side views of the same rounds |
| `multi-hero-1-transcripts/<table>/` | Table transcript and each player's transcript |
| `multi-hero-1-frozen[-<label>]/` in live runs | World snapshot manifest and DM-only prepared layers |
| `frozen/` in the new company smoke | Locally generated scripted snapshot and manifest |
| `multi-hero-1-ledger-openrouter.json` / `.md` | Live calls, usage/accounting and cumulative spend |
| `multi-hero-1-spend.json` | Account-balance observations; an account may also serve other experiments |

Within company records inspect `table.seats` (each seat's screens, messages, exit and after-questions), `table.rounds` (scene actions and consequences), `table.counts` (waiting, card handling and relay diagnostics), `table.errors`, `audit`, `a8`, and `measures`. Preserve the raw records when improving a metric; regenerate derived files under a new analysis label.

The core distinction is **what the player proposed → what the DM narrated → what the application committed → what another player was shown**. These are different observations. Intentions in dialogue should not be scored as completed actions without checking the corresponding transition or outcome. A relay similarity check detects specific text overlap; absence of eight-word overlap is not proof of perfect semantic privacy.

`[END]` is a control signal. In the original party parser it is honored wherever it appears in a message, despite later instructions asking for its own line. The stage documents the earlier Pell/SAND-T1 case as “door used as end-of-day”: leaving the table operationally did not establish an intention never to return. Preserve that distinction in new annotations. Waiting, sleeping, refusing, API failure and leaving also need separate labels.

Prepared layers and frozen worlds are researcher/DM material. Do not add them to player inputs when testing limited knowledge. Keep DM-visible and player-visible releases separate if distributing a new dataset.

## 8. What reproducibility means here

There are three different targets:

1. **Execute the apparatus:** the offline smoke and focused tests establish that the code path works on a clean installation.
2. **Re-run a protocol:** same code, instructions, settings, initial world and budget, with new model samples. Record every difference and all incomplete attempts.
3. **Recover an archived trajectory:** use the original records and frozen state. New API calls are not expected to reproduce identical prose or decisions.

Historical company database archives such as `world-base.tar.gz` are explicitly ignored by Git. A committed manifest and hash do not contain the snapshot bytes. The live pilot can build a new world; it cannot recover the exact old world from the hash. For an exact frozen-world comparison, obtain the original archive from the experiment owner or freeze and retain a new one for all comparison arms. Keep initial snapshot, layer files, manifest and their hashes together.

Record: full source commit and patch, lockfile hash, Node/pnpm versions, design/prompt hashes, character mapping, initial snapshot, order/coin, model IDs and served IDs, provider routing, sampling/reasoning settings, max-token limits, timestamps, retries, refusals, raw outputs, accepted operations, partial runs, accounting and analysis version. The smoke fixes its ordering coin, but UUIDs, timestamps and some runtime outcomes still vary; it is not a byte-identical replay claim.

A compact first study could compare an explicit-goal table with a sandbox table using the same frozen world and character assignment, counterbalance the initial order, and measure initiative, coordination and committed actions. Keep the DM, relay and judge conditions fixed when varying the player model. Pilot cost and failure rates first, then choose the number of independent tables. Turns within one table are not independent replications.

## 9. Troubleshooting

| Symptom | What to check |
|---|---|
| Research script is absent | You cloned `main` or a documentation-only branch. Use the handoff branch. |
| TypeScript parameter-property or import error | Use the tested Node version and `--experimental-transform-types`; plain `node` is insufficient for the AI DM host. |
| Cannot find PGlite | Run `pnpm install --frozen-lockfile` in this checkout/export. |
| Missing campaign/spec file | Preserve `docs/campaigns` and `docs/stages`; sparse copies often omit them. |
| `ENOENT` writing to `docs/runs` | Create it in a clean export; original runners assume the directory exists. |
| Provider key is reported missing | Check `.env.local` precedence and `APP_` environment naming (§5.2); do not print the key. |
| Stage refuses a provider | Company live pilot requires `ANTHROPIC_PROVIDER=openrouter`. |
| “Projected cost would pass a cap” before any play | The shared runner reserves costs before starting; inspect stage estimates, requested sessions and cumulative ledger. |
| “no provider,” unknown model, or price/reserve failure | Inspect provider availability and the pinned IDs/pricing. Record any replacement as a changed condition. |
| Cap exhausted / early stop | Retain the partial result and ledger. Reduce scope for the next separately budgeted experiment. |
| Frozen snapshot is missing | Build a fresh world, or obtain the exact original archive; a manifest cannot reconstruct it. |
| Exit code is zero but the run is incomplete | Read completed rounds, `ended`, errors and meter stops in the JSON. |
| Scripted output prints dollar amounts | They are simulated meter inputs; `verification.json` states actual billed cost is zero. |
| A relay page has surprising wording | Compare original DM narration, raw player message and delivered screen; retain the defect rather than editing the transcript. |

Original stage commands are historical experiment interfaces. Avoid calling an unfamiliar runner without a mode flag: not every CLI uses the same default. The new `researcher-smoke.mjs` entry point is offline by construction.

## 10. Related environments: OpenWorld and TOWN

These are separate research apparatuses. The exact refs are in [SOURCES.json](SOURCES.json); do not overlay their files onto the AI DM checkout.

**OpenWorld adapter:** `claude/open-world-adapter-1-ukfdri` at `291cfbcb16820ad434a49c44d6729621457ab494`. The adapter in `scripts/openworld/world.ts` imports a sibling OpenWorld engine checkout, expects its pinned `19629aa` commit, and defaults to `../openworld` unless `OPENWORLD_DIR` is set. `play.ts` provides deterministic/scripted actions; `model.ts` adds model policies and analysis. The engine checkout is an external prerequisite, not vendored here. Follow that branch's `docs/stages/OPEN_WORLD_ADAPTER_1.md` for the engine acquisition details. These commands are reference entry points, **not verified by this handoff**:

```sh
OPENWORLD_DIR=../openworld ../openworld/node_modules/.bin/tsx scripts/openworld/play.ts --selftest
OPENWORLD_DIR=../openworld ../openworld/node_modules/.bin/tsx scripts/openworld/model.ts --dry
```

`play.ts --model` is deliberately refused; model runs use `model.ts`. Its paid `--go` has an additional explicit stage gate and budget configuration. That stage is distinct from the AI DM pilot.

**TOWN:** `claude/town-11` at `029da0fb8092b604f127dbd8d83a2da016c6a372`. It contains the town engine in `scripts/town-0/` and stage-specific pilots, including `scripts/town-11/pilot.mjs`. The latter distinguishes `spend-check`, `check`, `project`, `seat`, `run`, `finish` and `replay`; adding `--scripted` uses its scripted gateway and scratch outputs. Read its stage specification and world names before selecting a run. Its shared account reservations, multi-day world budgets and provider configuration are not the AI DM $5 pilot budget. No TOWN run was executed for this handoff.

The branch `claude/open-world-human-play` is a further interface lineage; the table monograph branch is a research manuscript, not the runnable installation source. Solitude, Dialogue, Authority and contemplative-practice studies belong to the broader program but are not presented here as AI DM modes.

## 11. A handoff to a colleague

Send [RESEARCHER_START_HERE.md](../../RESEARCHER_START_HERE.md), the pinned commit, this guide and the experiment template. The recipient should first produce a successful `verification.json` locally. For a live experiment, agree on the condition and budget, freeze the source/settings, retain the initial state, and return the raw record plus ledger and analysis, not only selected quotations.

The runnable code and empirical material are already substantial. The remaining work for a new laboratory study is to specify its question, control the condition differences, and preserve the complete trajectory. The repository does not currently provide a standard open-source `LICENSE` file at the pinned handoff base; arrange redistribution/publication terms with the owner before packaging it as an independently licensed release.
