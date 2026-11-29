# Research Harnesses

Three independent research harnesses belong to this program. Each has its own environment, interaction loop, source references, setup and experimental records. Select the harness relevant to the research question.

| Harness | Environment and interaction | Main unit of observation | Researcher entry |
|---|---|---|---|
| **AI DM** | A model game master interprets player actions; application services validate and persist game state; a relay produces character-specific views at a shared table. | A player character, session or multi-player table | [AI DM: guide and runnable kit](RESEARCHER_START_HERE.md) |
| **OpenWorld** | A text adapter exposes a separate rule-based game engine to an agent. The engine executes actions and advances world time. | An agent episode in a formal game world | [OpenWorld: independent source and setup](docs/harnesses/openworld/README.md) |
| **TOWN** | A town environment gives multiple agents individual observations, actions and diaries across repeated cycles. | A citizen trajectory or a whole town | [TOWN: independent source and setup](docs/harnesses/town/README.md) |

## Which entry to send a colleague

For AI DM, send the **[quick start and downloadable kit](RESEARCHER_START_HERE.md)**. After installing Node/pnpm, `pnpm check:researcher` verifies the payload, tests and both offline smoke modes. OpenWorld and TOWN each use a separate checkout and the commands in their own guide.

The 28 November audit ran all three harnesses with scripted providers. These are verified local starting points. Live model calls require the researcher's keys, accessible model IDs and a deliberate experiment budget; exact historical world recovery can additionally require separately retained snapshots. Each harness has its own verification record below.

## Separate scope and provenance

- **AI DM:** [source map](docs/researcher-guide/SOURCES.json), [verification](docs/researcher-guide/VERIFICATION.md), [download](releases/researcher-kit/README.md).
- **OpenWorld:** [source map](docs/harnesses/openworld/SOURCES.json), [verification](docs/harnesses/openworld/VERIFICATION.md), external engine and adapter references in its own guide.
- **TOWN:** [source map](docs/harnesses/town/SOURCES.json), [verification](docs/harnesses/town/VERIFICATION.md), town engine, stage runners and archived evidence in its own guide.

The AI DM ZIP and lab brief cover AI DM alone. OpenWorld and TOWN are not modes of that package and do not inherit its installation procedure, budget or verification results. Their individual entry pages point to their own implementations and protocols.

This catalog separates the research apparatuses while preserving the existing implementation branches and historical evidence. A shared repository is a storage arrangement, not a claim that the three are one harness.
