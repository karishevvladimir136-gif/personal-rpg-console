# First run: the sandbox

The sandbox is the way to run Personal RPG Console on your own computer: one command starts a private local
database in Docker, creates a sign-in for you, and opens the game in your browser. It works the same on
Windows, macOS and Linux.

You can play two ways:

- **Free, no key:** `--fake` answers every turn with a built-in stand-in game master. Nothing is sent to any AI
  service and nothing is paid. Good for seeing the whole game work.
- **A real AI game master:** add your own API key (below). Each turn is a paid call on your account
  (roughly $0.30–0.50 a turn with Claude Opus 5.5, plus about $0.75 of preparation before the first turn).

## What you need

- **Docker** running (Docker Desktop on Windows and macOS; Docker Engine on Linux, usable without `sudo`).
- **Node.js 24** (`node -v` prints `v24.…`).
- **pnpm.** Any recent pnpm works: this repository pins pnpm 11.25.0 and pnpm switches to it by itself.
  If you do not have pnpm: `npm install -g pnpm`.
- **Git**, and about 3 GB of free disk for the Docker images.

## Play free on the stand-in game master

```sh
git clone --branch astra/second-shift https://github.com/karishevvladimir136-gif/personal-rpg-console.git
cd personal-rpg-console
pnpm install
node scripts/sandbox-start.mjs --fake
```

The first start downloads Docker images and takes a few minutes; later starts take about half a minute. When it
prints `The sandbox is open at http://127.0.0.1:3100/campaigns`, the browser opens there and you are already
signed in. (If no browser opens, open that address yourself.)

For the prepared D&D 5e party, choose **New campaign → Ready party · The Ebb Key** on the World step. Create Windharbor if asked, continue, build and approve Leven, and keep the prepared adventure and companions. Leave the optional single companion blank. Review the DM and opening, then enter play. The three companions receive their sheets on the first game turn. The unedited hero and opening drafts use no model. Background preparation and play can cost money with real credentials. The free stand-in checks the controls and records only.

For a live Astra Compact trial on one campaign, set `RPG_DM_ASTRA_COMPACT_CAMPAIGN` to the UUID from that campaign's URL in the local `.env.local` and restart the sandbox with your own `OPENROUTER_API_KEY`. Use a single DM. A split configuration keeps its writer and recorder. The selector affects foreground play only. Preparation and other background tasks keep their existing provider configuration. Remove the selector and restart to return to your saved DM setting. Fake mode always clears the selector and paid keys.

For a custom campaign, in the browser:

1. **New campaign.** Step *World*: **Create World**, give it a name and a few lines of description, **Create World**,
   then **Next →**. Step *Hero*: a name and a few words about the hero, **Build the hero**, then **Approve the hero**.
   Step *Adventure*: **Next →** (or write what you want to play first). Step *DM*: **Next →**. Step *First scene*:
   **Propose the first scene**, tick *I have read the opening — ready to play.*, then **Play**. (The wizard calls the
   hero and the first scene paid requests; on `--fake` they are answered by the stand-in and cost nothing. The hero
   sheet is a plain sample you can edit.)
2. The **Game** screen opens with the first scene and the action box (*What do you do next?*) at the bottom. Type what
   your hero does and press **Send**. The stand-in answers with a short, plain reply that repeats your action: it is
   not a story teller, it proves that the turn, the dice, the save and the journal all work.

A quicker way to an empty game: on the campaign list, **More → Advanced creation → Create empty campaign**.

## Play with a real AI game master

1. Stop the free sandbox: `node scripts/sandbox-start.mjs --stop`.
2. Make your own settings file from the template and put **one** key in it (the file is ignored by Git; never
   share it):

   ```sh
   cp .env.example .env.local
   ```

   Open `.env.local` in a text editor and fill in one of:
   - `ANTHROPIC_API_KEY=` — a key from console.anthropic.com (Claude, the default game master), or
   - `ANTHROPIC_PROVIDER=openrouter` and `OPENROUTER_API_KEY=` — an OpenRouter key, or
   - `OPENAI_API_KEY=` — an OpenAI key, if you choose GPT-6 Astra as the game master in step 4 of the wizard.

   `FAL_KEY` is optional: it turns on pictures. Without it the game plays on and the picture panel says the key
   is missing.
3. Start without `--fake`:

   ```sh
   node scripts/sandbox-start.mjs
   ```

The launcher reads only the names the app knows (the ones in `.env.example`) from `.env.local` or your shell.
Anything else in your shell — other tools' keys included — is not passed to the app. With `--fake` no key is
passed at all, even one in `.env.local`, so a free run stays free.

## Start, stop, delete

| What | Command |
| --- | --- |
| Show the options | `node scripts/sandbox-start.mjs --help` |
| Start (or reuse) and open the browser | `node scripts/sandbox-start.mjs` |
| Start on the free stand-in game master | `node scripts/sandbox-start.mjs --fake` |
| Stop (your campaigns are kept) | `node scripts/sandbox-start.mjs --stop` |
| Delete the sandbox and everything in it | `node scripts/sandbox-start.mjs --reset` |

Other options: `--no-browser` (do not open a browser), `--no-app` (database only), `--prod` (a production build:
less memory and no compile pauses; not with `--fake`), `--no-build` (with `--prod`, reuse the last build).
On Windows you can also double-click **Start Sandbox.cmd** / **Stop Sandbox.cmd**; they run the same script.

A second start while the sandbox runs just opens the browser again. Stopping keeps every campaign; the next start
continues them and applies any database change added to the branch since.

## What the launcher does

1. Writes `.sandbox/supabase/config.toml` (the committed config with its own project name and ports) and copies
   the committed migrations next to it. `.sandbox/` is ignored by Git.
2. Runs the Supabase command-line tool (`supabase start`) in that folder. It uses `test-results/supabase-cli/`, a
   `supabase` on your PATH, or downloads a pinned version through `npx` on first use. A new sandbox gets every
   migration; an existing one gets the pending ones.
3. Creates the sandbox owner `owner@sandbox.local` (the password is generated once and kept in
   `.sandbox/owner-login.txt`) and registers it as the app's one owner.
4. Starts the app (`next dev`) on port 3100 with the sandbox's database values and the local sign-in switched on.
   The app's environment is built from a fixed list of names: the system basics (PATH, home and temp folders,
   proxy and certificate settings), the AI and picture settings listed in `.env.example`, and the sandbox's own
   values. Database or owner values in `.env.local` are ignored, so the sandbox can never reach another database.
5. Writes `.sandbox/.env.sandbox` (the sandbox's addresses and keys) for scripts and tests.

Addresses: app `http://127.0.0.1:3100`, API/Auth `127.0.0.1:44321`, Postgres `127.0.0.1:44322`, Supabase Studio
`http://127.0.0.1:44323` (to look at the tables), test mail `44324`. The Docker project is named
`personal-rpg-console-sandbox`.

## The stand-in game master (`--fake`)

With `--fake` the app answers every game-master request with a built-in stand-in: a short reply that quotes your
input and ends the turn through the real tools. The whole turn pipeline (tools, dice receipts, saves, journal,
session summary) runs as usual; only the AI model is missing. The wizard's first-scene proposal uses the same
stand-in. Only the development server honours it; `--prod` refuses `--fake`.

## If something goes wrong

- *Docker is not running*: start Docker and retry.
- *Port 3100 is used by another program*: close it, or set `RPG_SANDBOX_APP_PORT` to another port.
- *The sandbox database did not start*: the message shows the tool's last lines. If image downloads fail behind a
  proxy, set `RPG_SANDBOX_IMAGE_REGISTRY=docker.io` and retry. `node scripts/sandbox-start.mjs --reset` deletes the
  sandbox only.
- *A turn says the game master needs setup*: there is no key for the chosen game master. Use `--fake`, or add a key
  as above and start again.
- The app's own log is `.sandbox/app.log`.

The manual route (your own Supabase project, set up by hand) is in [SUPABASE_SETUP.md](../SUPABASE_SETUP.md); it is
the owner's setup and is not needed to play.
