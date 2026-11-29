# AI DM Researcher Kit

**Want the simplest setup? [Paste the AI DM prompt into Claude Code or Codex](../../docs/agent-start/AI_DM.md).** The agent retrieves and installs the source, performs the free checks and prepares your first experiment. You can skip downloading and unzipping this archive. [OpenWorld and TOWN prompts](../../AGENT_START_HERE.md) are separate.

The manual archive route remains below. The verified ZIP is unchanged; the agent prompts are maintained on GitHub.

**[Download AI_DM_Researcher_Kit.zip](https://raw.githubusercontent.com/karishevvladimir136-gif/personal-rpg-console/85fa641e089dc070efda8b6715a337968e0226d5/releases/researcher-kit/AI_DM_Researcher_Kit.zip)** — 7,001,743 bytes (about 7 MB).

This is the independently runnable **AI DM** source kit. [OpenWorld and TOWN have separate entry points](../../HARNESS_INDEX.md).

Unzip, install Node.js 24.22.3 and pnpm 11.25.0, then open a terminal inside `AI_DM_Researcher_Kit`:

```sh
pnpm install --frozen-lockfile
pnpm check:researcher
```

Expect `RESEARCHER CHECK PASSED`. This checks 1,617 payload files, runs 112 regression tests and executes both company and solo smoke through the real server/database path with scripted model replies. No Git, API keys, GPU, owner account or paid calls are needed for this archive route. Internet access is needed for dependency installation. On the tested Linux host the combined check took about two minutes.

## Where to add your API key

The commands above are free scripted checks. **For real models, follow [API key setup and the live launch command](../../RESEARCHER_START_HERE.md#api-key-where-to-put-it).** After preparing the separate live working copy, put your OpenRouter key in `ai-dm-live-pilot/.env.local` beside `package.json`:

```dotenv
ANTHROPIC_PROVIDER=openrouter
OPENROUTER_API_KEY=replace-with-your-own-openrouter-key
```

The live-copy preparation starts from a Git checkout, as explained in the linked instructions. Keep the key file local. `pnpm check:researcher` remains scripted even when a key exists; the live company command is `--haiku`, with the documented $5 stage ceiling.

## Source and integrity

- Exported source: [`49de37878826149bf4ae258351e54e581bafcc1e`](https://github.com/karishevvladimir136-gif/personal-rpg-console/commit/49de37878826149bf4ae258351e54e581bafcc1e).
- ZIP SHA-256: `09ed76858160eb308d8951b4387ed322917d231de93a37db791aa037c74285e9`.
- [SHA256SUMS](SHA256SUMS), [quick start](../../RESEARCHER_START_HERE.md), [latest verification record](../../docs/researcher-guide/VERIFICATION.md).
- 1,618 files total, including `PACKAGE_MANIFEST.json`. It hashes all other files and identifies generated extras. The runtime verifies these hashes before the suite.

The archive includes the guide, English lab brief, a clearly labeled scripted example and the three committed historical records needed by replication regression tests. Its root README and package scripts are adapted for a researcher; the original app versions are retained under `docs/researcher-guide/`. Installed dependencies, credentials, owner databases, graphical assets, Git history and the rest of the historical corpus are excluded.

The archive was extracted into a new directory, installed with the frozen lockfile, and passed the complete command above. The [release evidence](../../docs/researcher-guide/verification/portable-check.txt) and [company](../../docs/researcher-guide/verification/portable-company.json)/[solo](../../docs/researcher-guide/verification/portable-solo.json) manifests record the actual run. Live providers and browser behavior are outside that verification.
