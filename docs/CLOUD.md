# Cloud sessions — environment and session start

## Where the application lives (read this before saying anything about «the app»)

**`main` is not the application.** Nothing has been pushed to `main` since 2026-10-14 (8ad7b87d, the Codex-era app: one DM,
`gpt-6-astra`, migration 51), and the rule «nothing to main» has held since 2026-10-22. The application as it stands —
the DM loop (`src/lib/gameplay/dm-loop/`, providers `anthropic | openai`, writer Opus 5.5 / Fable 5.1, bookkeeper
Opus / Sonnet, the three Anthropic doors, the model switch in settings) — lives on the branch of the **latest table
stage**, and every table stage branches from the previous one. Current line:

| as of | branch | from |
|---|---|---|
| 2026-12-11 | `claude/dm-prompt-diet-1` (DM_PROMPT_DIET_1: the writer's page on a diet — page P6 and layer L1 the default, every change behind a flag in the DM options; the facts table, the scene folds, short handles, `pnpm eval:dm`; see «The DM's page» below) | `claude/play-5` 081e770e |
| 2026-12-02 | **`claude/play-2`** c0554395 + docs (MERGE_PLAY_2: `engine-2d-3a` + `engine-2d-3b` + `engine-2d-3c` + `two-hands-1` + `engine-town-0` + `dm-layer-2` merged by hand, the owner's decisions and the player's-notes fixes on top; **the owner plays here next** — `docs/PLAY_PROMPT.md`; `effects-1` not yet in) | `claude/engine-2d-3a` c2ca5c57 |
| 2026-12-02 | `claude/two-hands-1` 5c1bdf8e (TWO_HANDS_1: the play surface, the place lifecycle, the walk, the repaint rule) · `claude/engine-town-0` 15cb5990 (ENGINE_TOWN_0: the agent towns replayed, distance; research preview) · `claude/engine-2d-3c` 5698d165 (three ways to paint a scene, GPT as a painter, towns by the water) — all three merged into `claude/play-2` | `claude/engine-2d-3a` c2ca5c57 |
| 2026-12-02 | `claude/engine-2d-3a` c2ca5c57 (obedience: the ruler, 21 kinds, the look step) · `claude/engine-2d-3b` f286839e (the battle painting, figures, portrait tokens) — both merged into `claude/play-2` | `claude/engine-2d-2` ce66cce7 / 3b7e89e3 |
| 2026-12-01 | `claude/engine-2d-0` 3349181a · `claude/engine-2d-0-abc` 82f85a3c → `claude/engine-2d-1` 94cdbd0c → `claude/engine-2d-2` 3b7e89e3 (our own 2D renderer: the scene, the region and town maps, the battle map; the sketch → painting chain; preview routes behind `LIVE2D_ENGINE_PREVIEW=1`) | `claude/play-1` a9eabd0c |
| 2026-12-02 | `claude/dm-layer-2` (DM_LAYER_2: the content layer in the DM loop — seeds by place, fronts, arcs, the villain, dispositions; merged into `claude/play-2`) | `claude/engine-2d-2` 3b7e89e3 |
| 2026-11-30 | `claude/play-1` (MERGE_PLAY_1: `claude/play-package-1` dafcf94e + `claude/voice-en-1` 03259b49 merged by hand in ee55702e, + the two 2026-11-09 `src/` changes of `claude/intelligent-einstein-p2rs50` in 450a6ad3; `docs/SANDBOX.md` and the README clone this branch) | `claude/play-package-1` + `claude/voice-en-1` |
| 2026-11-29 | `claude/voice-en-1` 03259b49 (app-audit-1b + the English voice layer; the owner plays here from 11-29) · `claude/play-package-1` dafcf94e (app-audit-1b + the stranger's route) — to be merged as `claude/play-1` (MERGE_PLAY_1) | `claude/app-audit-1b` |
| 2026-11-28 | `claude/app-audit-1b` 6aeec95c (the codex base + the Game-screen hang fix 5c5fe637; APP_AUDIT_1b) | `codex/researcher-harness-guide-2026-11-28` 56a244c6 |
| 2026-11-28 | `codex/researcher-harness-guide-2026-11-28` (the owner's researcher kit on top of the app) | `multi-hero-1` 9b8c82c7 |
| 2026-11-09 | `claude/intelligent-einstein-p2rs50` 3b93575a (where GAME_PARTY_2 finished: its harness runs, and two `src/` changes no later line had until `claude/play-1` — `company.ts` COMPANY_CLOSE 036cef52, `turn-engine.ts` table fact pinned after the commit 663de660) | `claude/game-party-2` 8bde5a8a |
| 2026-11-02 | `claude/game-party-2` | `multi-hero-1` |
| 2026-10-29 | `claude/multi-hero-1` | `claude/anthropic-providers-1` ← `claude/fix-s4-run-1-apsty3` ← `claude/s3-candidate` ← `main` |

**Every stage that changes the app adds a row here.** The DM of every table since 2026-10-22, the owner's own included, has
been **Claude Opus 5.5** (GAME_PLAYER_1 «the DM (always Opus 5.5)»); Astra was the DM only on `main` before the research
and in two recorded exceptions (GAME_PLAYER_1A, the Console cap; OTHER_DM_1, three other DMs by design). The planner
got this wrong on 2026-11-28 by reading `main` and not the date on it; this section is the fix.

From Stage 4 on, development runs in Claude Code cloud sessions (claude.ai/code, the Claude app, or the Desktop app with
**Cloud** selected). Each session gets its own VM (about 4 vCPU, 16 GB RAM, 30 GB disk, Ubuntu 24.04), clones the repo
from GitHub, and pushes `claude/*` branches back. The owner's computer and database are never reachable from it.

## The DM's page (DM_PROMPT_DIET_1's page rule)

The writer of the split (the voice the player reads) gets a page in four tiers, from the longest-lived to the turn's own;
each tier's cache mark matches its life. The default is set in `src/lib/gameplay/dm-loop/diet/flags.ts`
(`DIET_DEFAULT_PAGE` P6, `DIET_DEFAULT_LAYER` L1 since DM_PROMPT_DIET_1); a campaign's DM options (`dietPage`, `dietLayer`, `diet*` flags in
`rpg_private.dm_settings.dm_options`) override it for an evaluation. The single loop's page is as it was — and a council line to a companion («what
should we do?») runs the single loop on a split campaign too, so it still gets the old page.

1. **Campaign** (1h mark): how to DM (the role, the turn shape, the layer, the approved craft) and the world — the
   campaign line, the DM guide, the canon as a digest of pages (≤ 1,500 tokens; the DM reads a page with `recall`),
   the roll mode.
2. **Session** (1h): the session recaps, the prep notebook, the owner's likes and the DM's observations.
3. **Scene** (5m): the party in short and its status (HP, conditions, what each carries); people by presence —
   in the scene whole, named this session their core, everyone else one line (the codex and the Character Models
   ≤ 8,000 tokens together); factions, the journal, the owner's pins, secrets, the content layer, plans, the
   adventure, the attention ledger.
4. **Turn** (no mark): this session's scene folds (100–150 words each, written by the bookkeeper when a scene
   closes: move to another place, a rest, more than an hour passing, or the session's end), the current scene and
   the one before verbatim (≤ 12,000 tokens), the table notes, the fight / dungeon / loot / level blocks while they
   are live, the craft cards, retrieved memory, the clock, the «this turn» card, and **last** the facts table
   (≤ 150 tokens: day and hour, place, who is present, the purse, what is due with its date and to whom, promises;
   a line of the DM's that contradicts it is wrong).

Tools: the writer has `roll`, `recall` and `ask_check`, plus `world_page` with a world sheet, `dungeon` on a level
and `loot` when the ledger owes something. The bookkeeper reads the whole records — every person, every place —
with its tools by situation (`combat` only while a fight is on or the narration fights). A changed tool list
restarts the provider's cache from the top: the measured cost is in DM_PROMPT_DIET_1's report.

No UUID reaches a page: records are named by short handles (`p12` a person, `n3` a place, `t7` a journal entry,
`i` items, `s` storages, `e` encounters), constant for the campaign and stored in its private records
(`handles_1…`). A handle in a reference field is resolved to its record before the call runs; a local key of the
turn wins over a handle spelled the same.

Adding to the page: a new block goes in the tier of its life (never a per-turn block above the scene mark); the
writer gets nothing only the bookkeeper acts on; anything per person goes through presence. A test pins the
campaign tier's mass (`tests/dm-prompt-diet-1-diet.test.mjs`, ± 500 tokens): a change that moves it updates the
pin in the same commit and says why.

## Environment `rpg-console` (configured once by the owner)

**Network access: Custom**, with «Also include default list of common package managers» checked (that list already has
npm, nodejs.org, Ubuntu archives, Google Fonts). Allowed domains:

```
api.openai.com
bedrock-runtime.us-west-1.amazonaws.com
openrouter.ai
queue.fal.run
*.fal.run
fal.media
*.fal.media
cdn.playwright.dev
playwright.download.prss.microsoft.com
playwright.azureedge.net
```
(`api.anthropic.com` is reachable by default. On 2026-10-25 the owner set the environment to full network access to
unblock OpenRouter quickly; the intended setting is this limited list — restore it when convenient.)

**Environment variables.** Keys use an `APP_` prefix on purpose: an `ANTHROPIC_API_KEY` variable can make Claude Code
itself bill that key instead of the owner's subscription. The session writes the app's `.env.local` from these.

```
APP_ANTHROPIC_API_KEY=…
APP_ANTHROPIC_PROVIDER=anthropic   # or bedrock | openrouter (ANTHROPIC_PROVIDERS_1)
APP_BEDROCK_API_KEY=…              # Bedrock API key; used only when the provider is bedrock
APP_AWS_REGION=us-west-1           # the owner's Bedrock region
APP_OPENROUTER_API_KEY=…           # OpenRouter key; used only when the provider is openrouter
APP_OPENAI_API_KEY=…
APP_FAL_KEY=…
PLAYWRIGHT_MODULE=/opt/node24/lib/node_modules/playwright
```

**Setup script** (runs as root before Claude starts; cached for about seven days when it finishes in under five minutes):

```bash
#!/bin/bash
# Node 24 for the project (the image ships 20-22), pnpm, and Chromium for screenshots.
# Never fails the session start: a missing piece is reported by the session itself.
install_node24() {
  [ -x /opt/node24/bin/node ] && return 0
  V=$(curl -fsSL https://nodejs.org/dist/index.json | python3 -c "import json,sys; print(next(r['version'] for r in json.load(sys.stdin) if r['version'].startswith('v24.')))") || return 1
  curl -fsSL "https://nodejs.org/dist/$V/node-$V-linux-x64.tar.xz" | tar -xJ -C /opt || return 1
  mv "/opt/node-$V-linux-x64" /opt/node24
}
install_node24 || echo "node24 install failed"
export PATH=/opt/node24/bin:$PATH
npm install -g pnpm playwright || echo "pnpm/playwright install failed"
playwright install --with-deps chromium || echo "chromium install failed"
echo 'export PATH=/opt/node24/bin:$PATH' > /etc/profile.d/node24.sh
for f in /root/.bashrc /root/.profile; do
  grep -q /opt/node24/bin "$f" 2>/dev/null || echo 'export PATH=/opt/node24/bin:$PATH' >> "$f"
done
exit 0
```

## Session start (every cloud session does this first)

1. `git fetch origin <branch> claude/handoff` and check out the branch named in the task.
2. `export PATH=/opt/node24/bin:$PATH`; `node -v` must start with `v24`. If `/opt/node24` is missing, stop and say so.
3. Write `.env.local` (git-ignored) without printing any value: `ANTHROPIC_API_KEY` from `$APP_ANTHROPIC_API_KEY`,
   `OPENAI_API_KEY` from `$APP_OPENAI_API_KEY`, `FAL_KEY` from `$APP_FAL_KEY`, and — once ANTHROPIC_PROVIDERS_1 has
   landed — `ANTHROPIC_PROVIDER` from `$APP_ANTHROPIC_PROVIDER` and `BEDROCK_API_KEY` from `$APP_BEDROCK_API_KEY`, `AWS_REGION` from `$APP_AWS_REGION`, `OPENROUTER_API_KEY` from `$APP_OPENROUTER_API_KEY`.
   `ANTHROPIC_PROVIDER` picks the door every Claude call goes through: `anthropic` (the default: `https://api.anthropic.com`,
   `ANTHROPIC_API_KEY`), `bedrock` (`https://bedrock-runtime.<AWS_REGION>.amazonaws.com/anthropic`, `BEDROCK_API_KEY`, ids
   `global.anthropic.claude-…`) or `openrouter` (`https://openrouter.ai/api`, `OPENROUTER_API_KEY` as a bearer token, ids
   `anthropic/claude-…`). The one place that knows it is `src/lib/server/anthropic-endpoint.ts` (scripts:
   `scripts/eval/lib/anthropic-endpoint.mjs`, which reads `.env.local` or the `APP_` variables); the model ids the app shows
   and stores never change. The door's host must be in the allowed domains above (a denied host answers the proxy's 403
   to CONNECT), and Node's built-in `fetch` reaches it only through the session's proxy: run node (the smokes, the
   harnesses, `next dev`) with `NODE_USE_ENV_PROXY=1` in the cloud (`getaddrinfo ENOTFOUND openrouter.ai` without it; the
   owner's machine needs nothing). When a task forbids calls to `api.anthropic.com`, leave `ANTHROPIC_API_KEY` out of `.env.local` for that
   session. The smokes: `node scripts/eval/providers-smoke.mjs --door openrouter|bedrock` (≤ $3 each, ledger `providers1`). FIX_S4 run 1's table smoke (a Haiku 5.5 and a GPT-6 Luna player, four turns each on Table A, the owner's DM): `NODE_USE_ENV_PROXY=1 node --experimental-transform-types scripts/fix-s4-run-1/smoke.mjs --go` (caps $15 OpenRouter, $3 OpenAI, $0 Console; ledgers `fix-s4-run-1-smoke`); the branch adds migration `202610250701` (docs/SANDBOX_LOAD_FIX_S2.md).
   **Spend check before any paid run:** the Console organisation has a monthly cap by tier (Start: $500; reached
   2026-10-25); a run that would start within $50 of it, or any HTTP 429 whose body names `enforced_spend_limit_reached`,
   stops and reports instead of starting; with `ANTHROPIC_PROVIDER=bedrock` the cap does not apply but AWS quotas do. Never put `ANTHROPIC_API_KEY` into
   Claude Code's own environment. There is no owner database here: anything that needs Supabase settings gets local
   placeholders, never a real project URL or key.
4. `pnpm install`, then typecheck, lint, test and build for a baseline. The VM has 4 vCPUs: run the full suite as
   `node --test --test-concurrency=2 tests/*.test.mjs` — at default parallelism about 290 tests time out from load alone. Cloud clones can be shallow: run
   `git fetch --unshallow` (ignore the error if it is already complete) before tests that read git history.
5. Known environment differences from the owner's Windows machine: a test that fails only because of Windows line
   endings (CRLF) or missing git history is environment-specific — record it in the report, do not rewrite line endings
   of tracked files to make it pass. If the `APP_*` variables are missing, the session was started in the wrong
   environment: say so at once (live runs need the `rpg-console` environment).

Long background jobs: never sit on a waiter for more than about 15 minutes without looking at the job's own process
and log. A chain that failed quietly leaves the waiter waiting forever; when that happens, resume from the last
completed step and never repeat paid steps that already finished.

Rules stay as in `CLAUDE.md`: work only on the task's `claude/*` branch, never `main`; paid calls only within the task's
cap; report in English. If a push to an existing `claude/*` branch is refused, push to the session's own branch and say
its name.
