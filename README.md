# Personal RPG Console

A private, single-player role-playing game with an AI game master. You create a world and a hero, and the game
master runs long campaigns with you: it narrates, rolls real server-side dice, keeps the character sheet,
inventory, journal and saves, and remembers what happened in earlier sessions. It runs on your own computer, for
one player; it is not a hosted service.

> **Researchers:** start with [AI DM Harness — Researcher Quick Start](RESEARCHER_START_HERE.md) for a verified,
> isolated headless run, then the [full guide](docs/researcher-guide/README.md).

## First run

Follow **[docs/SANDBOX.md](docs/SANDBOX.md)**. In short, with Docker, Node.js 24 and pnpm installed:

```sh
git clone --branch claude/play-package-1 https://github.com/karishevvladimir136-gif/personal-rpg-console.git
cd personal-rpg-console
pnpm install
node scripts/sandbox-start.mjs --fake
```

The browser opens at `http://127.0.0.1:3100/campaigns`, already signed in. `--fake` plays on a free stand-in game
master with no key; to play with a real AI game master, add your own key as SANDBOX.md describes. Each real turn is
a paid call on your account.

## What is in the game

- **Worlds and campaigns.** World → Campaign → Session → Scene. A new campaign is made by a short wizard: world,
  hero, what you want to play, who runs the game, and a proposed first scene.
- **Game screen.** The story in the middle, your action box at the bottom; dice results come from the server, not
  from the model's imagination.
- **Character, Party, Inventory, Journal, Map, Library, Sessions.** The game master keeps them through validated
  tool calls; your own manual corrections always win.
- **Saves and timelines.** Save, load and branch a campaign.
- **Game master choice.** Claude Opus 5.5 by default (through Anthropic, Amazon Bedrock or OpenRouter), or GPT-6
  Astra through OpenAI. Campaign *Settings → Game master* changes it between turns.
- **Pictures (optional).** With a fal key: scene frames, portraits and places. Without it the game plays on.
- **English and Russian** interface.

The account-free visual demonstration is at `http://127.0.0.1:3100/preview` while the sandbox runs (or
`/preview` on any running copy of the app). It never saves anything.

## For development

Node.js 24 and pnpm; the exact dependency tree is in `pnpm-lock.yaml`.

```sh
pnpm install
pnpm typecheck
pnpm lint
pnpm test        # node --test tests/*.test.mjs; on a 4-CPU machine add --test-concurrency=2
pnpm build
```

HTTP tests skip unless `PREVIEW_URL` points at an isolated running server (`tests/preview-target.mjs`). The headless
Game-screen test (`tests/game-screen-headless.test.mjs`) runs against a sandbox started with `--fake` when
`GAME_SCREEN_URL=http://127.0.0.1:3100` is set; it adds two throwaway campaigns there and skips otherwise. Routes and
styles live in `src/app`, server-only code in `src/lib/server`, the turn loop in `src/lib/gameplay/dm-loop/`, and
database migrations in `supabase/migrations`. Rules for coding agents are in [CLAUDE.md](CLAUDE.md); the current
state of work is in [DEV_STATUS.md](DEV_STATUS.md).

## The owner's own setup

The owner runs a long-lived local database with real campaigns through **Start RPG Console.cmd** (Windows; see
[LOCAL_OWNER_STARTUP.md](LOCAL_OWNER_STARTUP.md)). The manual route — your own Supabase project, set up by hand — is
[SUPABASE_SETUP.md](SUPABASE_SETUP.md). Neither is needed to play: the sandbox above does all of it for you.
