**Installs and builds from a fresh clone of `main`: YES** (Node 24 must be first on PATH; nothing else needed).
**Suite passes: 2,362 / 2,363** (0 fail, 1 opt-in live skip — the recorded count) after one test fix, with the preview running as README says. As found and run cold, with no server: 2,335 / 2,363 (26 need a server, 1 CRLF checksum).
**Can a stranger reach the Game composer with the repo as it stands: NO as documented** — they stop at SUPABASE_SETUP step 6: the new campaign opens to "The campaign store could not be reached" (503) because the app needs `SUPABASE_SERVICE_ROLE_KEY`, which SUPABASE_SETUP says is not required. With that key (named in PHASE2_SETUP) and *Advanced creation → Create empty campaign*, the composer is visible and enabled.

# APP_AUDIT_1 — report

Branch `claude/app-audit-1` from `origin/main` @ `8ad7b87`. Cloud VM (4 vCPU, Ubuntu 24.04, Linux). 2026-11-29.
No model or media request was made: the app ran with a cleared environment (no `OPENAI_API_KEY`, no `FAL_KEY`, no `APP_*`), the environment has no network secrets, and the provider throws `configuration` before `fetch` when the key is empty (`src/lib/server/dm/provider.ts:262`). No turn, proposal or FRAME/VIDEO was requested. `.env.local` was not written; app settings were passed as process environment. All accounts, keys and the database were a throwaway local Supabase stack inside the VM.

## Part 1 — does it run?

| # | Command | Result | Time |
|---|---|---|---|
| 1 | fresh clone | The session's own clone of the GitHub repo (shallow; `git fetch --unshallow` before tests), `git checkout -b claude/app-audit-1 origin/main`; 0 untracked or ignored files, no `node_modules`, no `.env*`. | — |
| 1 | `node -v`, `pnpm -v` | v24.22.3, pnpm 12.23.0 (from `/opt/node24`). **Workaround:** the image's default `node` is v22 (`/opt/node22` first on PATH); `export PATH=/opt/node24/bin:$PATH` per CLOUD.md. The repo has no `engines`, `.nvmrc` or `packageManager` field, so nothing enforces Node 24. | 0 s |
| 1 | `pnpm install --frozen-lockfile` | Pass. 368 packages, lockfile unchanged, supply-chain check 447/447, no build-script warnings. | 5 s |
| 2 | `pnpm typecheck` | Pass (0 errors). Side effect: `next typegen` rewrites the **tracked** `next-env.d.ts` (`.next/dev/types/…` → `.next/types/…`); `pnpm build` does the same and `pnpm dev` writes it back, so the tree is dirty after every check. Restored, not committed. | 11 s |
| 2 | `pnpm lint` | Pass, zero warnings. | 24 s |
| 2 | `pnpm test` (no server running) | **2,363 tests: 2,335 pass, 27 fail, 1 skip** (exit 1). 26 failures = the four HTTP files that need a server on :3000 (`d1-http` 2, `persistence-http` 3, `phase2-http` 2, `preview` 19), all `fetch failed`. README.md says to run tests "while a preview is running". 1 failure = Migration 30 checksum (below). Skip = the opt-in live Supabase test. | 666 s |
| 2 | `pnpm build` | Pass. Next.js 16.3.5 **Turbopack** (DEV_STATUS records a webpack build), compiled 8.8 s, TypeScript 12.1 s. Next telemetry is on by default. | 23 s |
| 3 | `pnpm dev` | Ready in 245 ms on `127.0.0.1:3000` (telemetry disabled for the run; no `.env*`). | — |
| 3 | headless `/preview` | 200, 2.9 s, h1 "Your next chapter awaits.", 0 exceptions, 0 console errors, 0 failed requests, no horizontal overflow. [preview.png](app-audit-1/preview.png) | 3 s |
| 3 | headless `/preview/campaigns/long-road-west/game` | 200, 3.1 s, h1 "The Letter", 0 exceptions, 0 console errors, 0 failed requests. [preview-game.png](app-audit-1/preview-game.png) | 3 s |
| 3+ | the four HTTP test files, with the dev server running | **29/29 pass** — the 26 failures above are only "no server". | 6 s |
| 4 | Docker | Client installed, daemon not running; `dockerd` started by hand (29.9.3, overlayfs). | 2 s |
| 4 | Supabase CLI | Not installed. `npm install supabase@2.117.0` (the version DEV_STATUS records) into a scratch folder, outside the repo. | 2 s |
| 4 | `supabase start` (repo `supabase/config.toml`, fresh volumes) | Pass, exit 0. Several `public.ecr.aws` pulls hit "Data limit exceeded"; the CLI fell back to `ghcr.io` by itself. Ports bind `0.0.0.0:34321-34324,34327` (SUPABASE_SETUP's localhost-only fix is a Docker Desktop setting). | 68 s |
| 4 | migrations | **All 51 applied in filename order** on the empty database (`202609170001_phase1_persistence` … `202610140051_astra_unified_contract`, each "Applying migration …"); `supabase_migrations.schema_migrations` = 51 rows, min `202609170001`, max `202610140051`. | (in the 68 s) |
| 4 | owner account (SUPABASE_SETUP step 3) | Studio → Authentication → Users → Add user → Create new user, driven headlessly; "Auto Confirm User" was already checked; user created and confirmed. Public signup refused: `422 signup_disabled`. | ~10 s |
| 4 | owner registry (step 4) | `insert into rpg_private.owner_registry …` over the trusted local `psql` (instead of Studio's SQL editor): 1 row. A second insert is refused (`Key (singleton)=(t) already exists`). | <1 s |
| 4 | env (step 5) | The three names SUPABASE_SETUP lists, passed to `pnpm dev` as process environment (not `.env.local`). `/`, `/setup`, `/campaigns` → 307 `/login`. | — |
| 4 | sign in (normal `/login`) | Pass → `/` → `/campaigns` "My Campaigns", empty. 0 exceptions, 0 external requests. [login.png](app-audit-1/login.png), [campaigns.png](app-audit-1/campaigns.png) | — |
| 4 | create a campaign | **New Campaign** (the main button) is a wizard whose first step, `creation.propose`, is a paid `world.compose` model request — not pressed. **Advanced creation → Create empty campaign** (no model): `POST /api/mutations` 200. [4a-campaigns.png](app-audit-1/4a-campaigns.png) | — |
| 4 | open Game, SUPABASE_SETUP env only | **Fail**: `GET /api/campaigns/{id}` 503 `unavailable`, page "The campaign store could not be reached". Cause: every campaign read goes through the saves store, which requires `SUPABASE_SERVICE_ROLE_KEY` (`src/lib/server/saves/store.ts:16-17`). [4a-game.png](app-audit-1/4a-game.png) | — |
| 4 | open Game, + `SUPABASE_SERVICE_ROLE_KEY` (PHASE2_SETUP) | **Pass**: composer textarea visible and **enabled** ("What do you do next?"); Send disabled (empty draft). The page also says: "Choose an explicit supported rules profile…", "The DM needs local setup before it can respond" (no OpenAI key), "Choose an open resume session before sending an action." No turn sent; 0 exceptions, 0 external requests. [4b-game.png](app-audit-1/4b-game.png) | — |
| final | `pnpm test` after fix `262b33d`, dev server running (Supabase stack up) | **2,363 tests: 2,362 pass, 0 fail, 1 skip** (exit 0). Matches DEV_STATUS 2,362/2,363. | 689 s |

## Part 2 — what it is, read whole

The app is `src/` (≈ 103,600 lines: 58 route entry points, 503 code files), 51 migrations, 28 scripts, 285 test files, and **118 root `*.md` + 5 root `*.json`**. That is about twice as many root documents as route entry points.

### Owner-bound
- **Launchers (Windows only):** `Start RPG Console.cmd` → `scripts/local-start.ps1` → `scripts/local-start.mjs`. They need `cmd.exe`, `powershell.exe`, `netsh` and Docker Desktop under `%LOCALAPPDATA%`/`%ProgramFiles%`. They read `test-results/LOCAL_TEST_LOGIN.txt` (also in the primary checkout of a worktree) and `test-results/supabase-cli/supabase.exe`. They refuse to start without the owner's existing volumes `supabase_db_personal-rpg-console` / `supabase_storage_…` and Docker network `rpg-phase1-acceptance` (`local-start.mjs:14-16, 234-238, 272-286, 295-307`). Errors say "Ask Codex…" (12 places). `Start Preview.cmd` falls back to `%USERPROFILE%\.cache\codex-runtimes\…\node.exe`. `scripts/preview.mjs` says "Open this project in Codex".
- **Ports:** `supabase/config.toml` uses 34320–34324 and 34327, chosen around a Windows port reservation on the owner's machine (LOCAL_OWNER_STARTUP.md:18). `scripts/local-start.mjs:10,92,180,211` hard-codes them. The app itself is fixed to `127.0.0.1:3000` (`package.json`, `config.toml` `site_url`, `preview.mjs`, every HTTP test default).
- **Trusted-local gate:** `RPG_TRUSTED_LOCAL_OWNER=1` + `RPG_LOCAL_OWNER_EMAIL/PASSWORD` + `RPG_OWNER_USER_ID` + loopback Supabase silently sign in the owner (`src/lib/server/trusted-local-owner.ts`, `src/proxy.ts:37-71`, `src/app/page.tsx`, `src/app/login/page.tsx`, `src/app/api/local-launch/health/route.ts`). It is dev-only and off unless set. Only the launcher sets it.
- **One owner by design:** `requireOwner()` requires user id == `RPG_OWNER_USER_ID` and `rpg_is_owner()` (`src/lib/server/auth.ts:46-56`). The database allows exactly one row in `rpg_private.owner_registry` (singleton, migration 1). Every service-role store re-checks `RPG_OWNER_USER_ID` (~20 server modules).
- **The owner's IDs and paths in the repo:** the Iris campaign id `39d1b773-…` as a fixture value (`tests/local-start.test.mjs:27`, `tests/trusted-local-owner.test.mjs`). `C:/Users/karis/...` backup and evidence paths in 26 root docs and `P0_RUNTIME_LIVE_SMOKE_DATA.json:808`. `C:\Users\karis\OneDrive\...` in PHASE2_SETUP.md:24. `.worktrees/phase35-lead` + port 3001 in PHASE3_5_SETUP.md. 13 scripts reference `test-results/`.

### Env surface (read by the app at runtime, `src/` only; names only)
| Name | Where read | Status |
|---|---|---|
| `SUPABASE_URL` | `lib/server/auth.ts`, `proxy.ts`, ~20 server modules | **required** |
| `SUPABASE_PUBLISHABLE_KEY` | `auth.ts`, `proxy.ts` | **required** (or the next) |
| `SUPABASE_ANON_KEY` | `auth.ts`, `proxy.ts` | optional legacy alternative |
| `RPG_OWNER_USER_ID` | `auth.ts`, `proxy.ts`, ~20 server modules | **required** |
| `SUPABASE_SERVICE_ROLE_KEY` | `saves/store.ts` and 19 more server stores | **required to open any campaign** (SUPABASE_SETUP says not needed) |
| `OPENAI_API_KEY` | `production/configuration.ts`, `dm/store.ts`, `gameplay-service.ts`, `production-service.ts`, `model-runtime/profiles.ts`, `media/server.ts` | required to play, for the New Campaign wizard and for FRAME; without it the UI only shows a notice |
| `OPENAI_DM_MODEL` | `lib/model-runtime/defaults.ts:14` | optional (default `gpt-6-astra`); not used by the Astra path, which hard-codes `gpt-6-astra` (`dm/astra-primary-provider.ts:243,267`) |
| `OPENAI_DM_REASONING` | `model-runtime/defaults.ts:18` | optional (default `high`) |
| `RPG_ASTRA_PRIMARY_P1` | `gameplay-service.ts:78,138`, `foundation-loop.ts:88`, `adventure-bootstrap.ts:56` | **effectively required (`1`)** for campaigns whose hero is a structured sheet: without it Game stays "opening must finish" (`gameplay-service.ts:50-61`). In no setup doc or launcher; only in ASTRA_* reports and DEV_STATUS |
| `RPG_TRUSTED_LOCAL_OWNER`, `RPG_LOCAL_OWNER_EMAIL`, `RPG_LOCAL_OWNER_PASSWORD` | `trusted-local-owner.ts`, `proxy.ts` | optional (launcher only) |
| `RPG_FRAME_ENABLED`, `RPG_FRAME_MODEL`, `RPG_FRAME_VERIFY_MODEL` (must be `gpt-5.4`), `RPG_FRAME_VERIFY_REASONING` (must be `high`) | `media/server.ts:74-82` | optional (FRAME images) |
| `RPG_VIDEO_ENABLED`, `RPG_VIDEO_MODEL` (must equal `bytedance/seedance-2.5/us/image-to-video`), `FAL_KEY` | `media/video-server.ts:51-54` | optional (VIDEO) |
| `RPG_MEDIA_BUDGET_ID` | `media/server.ts`, `media/video-server.ts` | optional; must be the id of a row in `rpg_private.media_budgets`, and no document says how to create one |
| `NODE_ENV` | `auth.ts`, `proxy.ts`, `trusted-local-owner.ts`, health route | set by Next |

Dead for `main`: none of the variables above. However, the `ANTHROPIC_*`, `BEDROCK_*`, `AWS_REGION` and `OPENROUTER_*` names that CLOUD.md tells sessions to write are read by nothing on `main` (`src/` has no Anthropic, Bedrock or OpenRouter code). Scripts-only names (not runtime): `RPG_LOCAL_CREDENTIAL_FILE`, `RPG_SUPABASE_CLI`, `RPG_ALLOW_*`, `RPG_TEST_*`, `PREVIEW_URL`. There is no `.env.example`.

### Dead or stale (nothing deleted; listed)
- **Root docs (123).** Live-core, stay in root: README, START_HERE, DEV_STATUS, DEVELOPMENT_PLAN, MASTER_SPEC, AGENTS, LOCAL_OWNER_STARTUP, SUPABASE_SETUP. SUPABASE_SETUP is also named in UI text (`src/components/owner-access.tsx`, `src/lib/locales/ru.json`). Reference briefs and decision records linked from the spec or plan (13): `*_BRIEF`, 2D_RENDERING_DIRECTION, RPG_DESIGN_DOCTRINE, POV_AND_WORLD_LEVERAGE, SYSTEMIC_WORLD_REFERENCES, PHASE375/PHASE38B decisions, MEGA_DM_V1_CLOSURE. All other ≈ 102 files are gate reports, QA reviews, contracts and smoke data linked only from DEV_STATUS or each other. **No test reads a root document**, so none is pinned.
- **Proposal:** move the ≈ 102 into one flat `docs/history/` folder, so that their links to each other keep working. Rewrite the links in the core docs. 7 of the moved docs would need `../../` link fixes (UNIVERSAL_BOOTSTRAP_OWNER_REVIEW, PHASE38_SPATIAL_RUNTIME, ASTRA_PRIMARY_LATENCY_L1, D2A_LIVE_EVAL_STAGE1_1_PLAN, LIVE_UI_PHASE0_RECONCILIATION, MAP_ATLAS_V2_IMPLEMENTATION, PRODUCTION_SPRINT_CONTRACTS). Optionally split DEV_STATUS: 2,333 lines and 98 sections, of which only the first is current.
- **Scripts:** none is called from `package.json`. Called by nothing except historical docs: `astra-primary-latency-l1`, `gameplay-{access,app,live}-acceptance`, `memory-{app,live}-acceptance`, `saves-{app,privacy}-acceptance`, `playtest-{narration-latency,turn-latency,npc-intent-evaluation}`. No caller at all: `scripts/mega-dm/prepare-bakeoff-completion.mjs`. Ten live-smoke scripts are pinned by tests and would have to move together with them.
- **`scripts/preview.mjs:22-24`** treats port 3000 as "already running" only if `/` contains "PHASE 0/1". The real app's `/` no longer does, so with the owner app running it reports "used by another application" (stale; not changed).
- **`src/`:** `src/components/character-artwork.tsx` is reachable from nothing (with its `.characterArtwork` CSS). Used only by tests: `lib/adventures/context.ts`, `lib/production-adapters/foundation-saves.ts`, `lib/world/index.ts`, `lib/world/public.ts`, `lib/world-packs/projection.ts`, and 5 `lib/locales/phase*-ru.json` fragments. 24 components are reachable only from `/preview` demo routes. **`src/components/live-ui-review.tsx:8` imports `../../tests/wave4-ui-fixtures.mjs`**, so the production bundle depends on a test file.
- **Deferred items that never came:** EXPLORE, 2D Live, Timeline V2, Enter This World and D2B have no code. Stale UI text: `campaign-settings.tsx:656` says "generation is not connected" (FRAME/VIDEO exist); `persistent-game.tsx:1379` says "Travel and route resolution are not connected".
- **Stale docs:**
  - README is titled "Phase 1 persistence" and says "gameplay, AI and deployment remain deferred" / "Phase 1 owner review is pending".
  - START_HERE and DEVELOPMENT_PLAN/MASTER_SPEC predate Adventure/Media V1 and Astra.
  - PHASE3_SETUP uses `npm run`.
  - SUPABASE_SETUP.md:24 sends to Studio at `:54323` (config is `:34323`).

### The play loop
- **Composer:** Game page `src/app/campaigns/[campaignId]/[screen]/page.tsx` → `PersistentGame` (`src/components/persistent-game.tsx:820`) → `GameplayComposer` (`src/components/gameplay-composer.tsx`).
  - Submit sends **POST `/api/campaigns/{id}/turns`** (`src/lib/gameplay/client.ts:73`). Retry and dice continue use `…/turns/{op}/resume`; state is read with GET `…/play`.
  - Send is disabled for: empty draft, a request in flight, a stale timeline, the memory gate, **no open session**, or another unresolved turn (`gameplay-composer.tsx:564-572`).
  - The composer is hidden while `startupPending` is set. A missing OpenAI key does not disable it; it only shows a notice.
- **Server:** route `turns/route.ts` (maxDuration 300 s) → `submitTurn` (`src/lib/server/gameplay-service.ts:121-182`) → `selectAstraPrimaryRuntime` (`src/lib/gameplay/astra-primary.ts:34-44`).
  - **Astra path** (`RPG_ASTRA_PRIMARY_P1=1`, game mode, takeover active): one `gpt-6-astra` request (`reasoning: high`, strict `json_schema`, `store:false`). Add one request per tool continuation (loop limit 32), and one `medium` narrator call when private evidence is selected.
  - **Legacy path:** 2 requests (`world.resolve` + `dm.narrate`, or `dm.plan` + `dm.narrate`), defaulting to `gpt-6-astra` from `OPENAI_DM_MODEL`. It can be overridden per campaign or task via `POST …/production` and is pinned per operation.
  - Each request goes to `https://api.openai.com/v1/responses` (`src/lib/server/dm/provider.ts:306`), with a 60 s timeout (180 s for `world.compose`).
- **Dice and commit:**
  - Dice: `recordServerRoll` (`src/lib/gameplay/dice.ts:23`, `crypto.randomInt`).
  - Commit: RPC `rpg_runtime('commit')` (migrations 4 and 51). Public patches go to the public tables; private patches go to `rpg_private.dm_state`. An open session is required.
- **Cost of one turn** (last recorded smoke: P0_RUNTIME_PRIVACY_LIVE_GATE.md:50-63, P0_RUNTIME_LIVE_SMOKE_DATA.json):
  - The smoke ran 3 turns as 4 requests on `gpt-6-astra`/high, ≈ 10–11 K input tokens each, for $0.448935 total.
  - That is **≈ $0.15 per turn** with cache reads, $0.19 with all input uncached, and $0.22 at the conservative price. This confirms the planner's $0.15–0.19.
  - The figure excludes the New Campaign wizard's two `world.compose` proposals (campaign + opening, both paid), background memory summaries, and the 2-request legacy path.
- **What a stranger must have:**
  - an **OpenAI API key with `gpt-6-astra` access** (the only text provider on `main`);
  - **Docker + Supabase CLI** (a local Supabase stack; no hosted setup is documented);
  - one email/password **account created in Studio and inserted into `owner_registry`** (signup is disabled; one owner per database);
  - Node 24 + pnpm.

### The setup a stranger would need (as the documents stand) — and where they go wrong
1. **README "Local owner app"** points them first to `Start RPG Console.cmd`. **Wrong for a stranger:** it is Windows-only, needs the owner's existing volumes, network and login file, and refuses a fresh setup ("Startup stopped to protect campaign data").
2. **README "Open the application"** → `Start Preview.cmd` or `pnpm dev`. The preview works. "Use Node.js 24" is stated only at the bottom of README.
3. **SUPABASE_SETUP.md** opens with "do not repeat account creation, migrations…", a PowerShell block with `$env:LOCALAPPDATA`, `test-results\supabase-cli\supabase.exe` and `--network-id rpg-phase1-acceptance`, and the ignored `LOCAL_TEST_LOGIN.txt`. **Wrong for a stranger:** all of it describes the owner's populated machine. The real steps start at "Smallest owner checklist".
4. Checklist step 1: Docker + Supabase CLI. The localhost-only advice is Docker Desktop–specific. No CLI version is stated (DEV_STATUS: 2.117.0).
5. Step 2: `supabase start` works and applies all 51 migrations. **Wrong:** Studio is said to be at `127.0.0.1:54323`; it is `:34323`.
6. Steps 3–4: Studio user and `owner_registry` insert work as written.
7. Step 5: `.env.local` with three names. **Wrong:** the app also needs `SUPABASE_SERVICE_ROLE_KEY`, and line 45 says no service-role key is required. The `/setup` screen repeats the three names. **First hard stop:** the campaign opens to a 503.
8. To play, PHASE2_SETUP (linked from SUPABASE_SETUP line 5) adds `SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_API_KEY`, `OPENAI_DM_MODEL`, `OPENAI_DM_REASONING`.
   - **Wrong:** it tells the reader to open `C:\Users\karis\OneDrive\…\.env.local`, says `OPENAI_DM_MODEL` is "required" (the code defaults it) and recommends `xhigh` (the code default is `high`).
   - It never mentions `RPG_ASTRA_PRIMARY_P1`, which campaigns from the New Campaign wizard need.
9. New Campaign → two paid model proposals → commit → Game. Alternatively, Advanced creation → empty campaign → Game. That path still needs a rules profile and an open session from campaign settings and Sessions before Send can work.

## Fixes (one commit each)
- `262b33d` **test: hash migration 30 with normalized line endings.** Failure: `✖ Migration 30 is byte-identical and Basic compatibility remains available after migration31 — actual 'c0adc32d…' expected '92f4cf70…'`. The expected value was the SHA-256 of a Windows CRLF checkout (verified: the committed LF blob converted to CRLF hashes to `92f4cf70…`). The test now hashes the content with CRLF normalized to LF and pins `c0adc32d…`, so both checkouts pass. The migration file is unchanged, and no line endings were rewritten. Precedent: `tests/mega-dm-bakeoff-completion.test.mjs:106`.

Nothing else was changed. Typecheck, lint and build had no errors, so there was nothing else of that kind to fix.

## Needs the owner's word
1. **Provider for others:** `main` is OpenAI-only, and the Astra path hard-codes `gpt-6-astra`. A stranger needs their own OpenAI key with that model at ≈ $0.15–0.19 per turn, plus paid wizard proposals. Anthropic/Bedrock/OpenRouter (CLOUD.md) are not on `main`.
2. **Auth mode for others:** one owner per database (`owner_registry` singleton plus `RPG_OWNER_USER_ID`). Accounts are created only in Studio; there is no registration. Keep this (each stranger gets their own local stack), or change it.
3. **Setup documents:**
   - Write one stranger-facing setup (Linux/macOS/Windows) with a `.env.example` listing the required names, including `SUPABASE_SERVICE_ROLE_KEY` and `RPG_ASTRA_PRIMARY_P1=1`.
   - Fix SUPABASE_SETUP's Studio port and its "no service-role key" line.
   - Make the `/setup` screen list the same names. That is a UI and copy change, so it was not made here.
4. **`RPG_ASTRA_PRIMARY_P1`:** keep it as a flag (and document it), or make it the default now that Astra is the activated runtime.
5. **Root documents:** approve the flat `docs/history/` move (≈ 102 files) and the DEV_STATUS split, or leave them.
6. **`next-env.d.ts`:** untrack and ignore it (Next's own recommendation), so that typecheck, build and dev stop dirtying the tree.
7. **HTTP tests:** 26 tests in 4 files fail unless a server is already on :3000. Options: keep that, skip them with a clear message when no server answers, or start a server in the test.
8. **Launchers:** keep `.cmd`/PowerShell as owner-only, or add a cross-platform `setup-fresh`/`start` for PLAY_PACKAGE_1. The "Ask Codex" error texts would need rewording for strangers.
9. **The production bundle imports a file from `tests/`** (`live-ui-review.tsx`). Move that fixture into `src/`, or drop the `/preview/live-ui` route.
10. **Unused code:** delete or keep `character-artwork.tsx`, `scripts/mega-dm/prepare-bakeoff-completion.mjs`, and the test-only modules listed above.
