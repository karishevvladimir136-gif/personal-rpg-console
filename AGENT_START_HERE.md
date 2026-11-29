# Run a harness with Claude Code or Codex

**Choose one prompt, paste it into your coding agent, and let the agent do the setup.** You do not need to download an archive, unzip it, install dependencies or type the harness commands yourself.

1. Open **Claude Code or Codex** in a workspace with terminal and internet access.
2. Open one link below and copy its entire prompt block into the agent's chat.
3. The agent installs the selected harness and verifies it with free scripted runs. For a real-model experiment, it shows where to enter your API key locally and asks you to approve the exact experiment and budget.

| Choose your environment | Copy-and-paste prompt | Proposed first live run |
|---|---|---|
| **AI DM:** model characters and a game master in a persistent world | [AI DM prompt](docs/agent-start/AI_DM.md) | Three characters, up to six rounds; $5 OpenRouter ceiling |
| **OpenWorld:** an agent acts in a rule-based game engine | [OpenWorld prompt](docs/agent-start/OPENWORLD.md) | One family, three episodes of up to 80 turns; $25 OpenRouter ceiling |
| **TOWN:** citizens act, interact and keep diaries in a shared town | [TOWN prompt](docs/agent-start/TOWN.md) | TOWN_0: three citizens, twenty turns each; $5 llmapi.ai ceiling |

All three prompts first run without live-model keys or paid model calls. The agent prepares the files and commands; you only handle any unavoidable computer permission, enter your key locally, and approve the live plan. Existing approval for that exact plan can be reused. You can also stop after the free demonstration.

The stated amounts are existing software ceilings, not quoted prices or a promise that every planned turn will finish. The TOWN_0 account check additionally requires at least $6 available credit. Larger TOWN studies, additional model families and other AI DM variants use their own designs and budgets. The coding agent's own subscription/API charges are separate.

## What you receive

- A separate working folder with exact source revisions and installed prerequisites.
- Executed setup checks with readable results and links to the generated transcripts/records.
- A prepared key file or process-environment setup, with its exact local location.
- A concrete experiment plan, and execution after the required key/budget are ready.
- `SETUP_STATUS.md`, `EXPERIMENT_PLAN.md` and `RUN_AGAIN.md` for your own workspace.

These prompts automate the documented procedures. The pinned harnesses were tested with scripted providers on Linux; the coding agent checks your actual machine and provider access. Keep the API key on your machine, outside chat and GitHub.

**Looking for manual instructions or the full research apparatus?** [Harness catalog](HARNESS_INDEX.md) · [AI DM guide](RESEARCHER_START_HERE.md) · [OpenWorld guide](docs/harnesses/openworld/README.md) · [TOWN guide](docs/harnesses/town/README.md)
