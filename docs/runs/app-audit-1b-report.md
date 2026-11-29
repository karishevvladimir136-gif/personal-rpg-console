**Installs and builds from a fresh clone of the base: YES** (`origin/codex/researcher-harness-guide-2026-11-28` @ `56a244c6`; Node 24 on PATH, pnpm switches itself to the pinned 11.25.0).
**Suite: 3,084 / 3,111 pass, 0 fail, 27 skip** as `pnpm test` — exactly the owner's recorded run. 26 of the skips are HTTP tests that need `PREVIEW_URL`; against an isolated server they pass (32/32), so effectively 3,110 / 3,111. After the one fix below (`5c5fe637`, +2 tests): **3,086 / 3,113, 0 fail, 27 skip**; typecheck, lint and build pass.
**Can a stranger reach the Game composer: NO as the repo stands** — two stops. (1) As on `main`, following SUPABASE_SETUP the campaign opens to 503 "The campaign store could not be reached" until `SUPABASE_SERVICE_ROLE_KEY` is added. (2) With the key, or through the repo's own sandbox, the Game screen hangs on "Loading saved turns…" under `next dev` (every documented way to run the app) — fixed in `5c5fe637`. With the fix, `node scripts/sandbox-start.mjs --fake` → *More → Advanced creation → Create empty campaign* → Game shows the composer visible and enabled with no key. The main **New campaign** wizard still stops at "Propose the first scene" (503) without a model key, even on `--fake`.

# APP_AUDIT_1b — the application on the research-era base

Stage: `docs/stages/APP_AUDIT_1.md` + **Amendment 1** (origin/claude/handoff). Branch `claude/app-audit-1b` from `origin/codex/researcher-harness-guide-2026-11-28` @ `56a244c6`. The tip moved after the amendment was written: two newer kit commits, `85fa641e` ("Publish audited researcher kit…") and `56a244c6` ("Record full application regression results…"). Cloud VM (4 vCPU, Linux), 2026-11-29.

**No paid call.** No model or media request was made. `.env.local` was never written: app settings were passed as process environment. The app processes ran without `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `BEDROCK_API_KEY`, `OPENROUTER_API_KEY`, `FAL_KEY` or any `APP_*` key, and the environment holds no network secrets. No turn was sent.

**One slip, recorded:** `node scripts/sandbox-start.mjs --help` is not a flag the launcher knows, so it started the sandbox without `--fake`, from my shell. `appEnvironment` passes the whole shell environment through, including `APP_*` provider keys. The app reads only unprefixed key names (the only `APP_` name in `src/` is `APP_SANDBOX_TRUSTED_OWNER`), no campaign existed and nothing was clicked. `.sandbox/app.log` shows one request, the launcher's health check, and zero provider hosts or `/turns`. I stopped it at once and restarted it the documented way with the keys removed.

## Part 0 — `main` as of 2026-10-14 (kept as written)

`docs/runs/app-audit-1-report.md` on `claude/app-audit-1` is the record of `main` @ `8ad7b87`:
- installs and builds;
- suite 2,362 / 2,363 after one CRLF test fix;
- the composer is reachable only after adding `SUPABASE_SERVICE_ROLE_KEY`.

`main` is stale against this base:

| | `main` 8ad7b87 | base 56a244c6 |
|---|---|---|
| Commits ahead | — | **559** (`main` is an ancestor) |
| Whole-tree diff | — | **+1,164,169 / −3,714 lines, 2,589 files** (mostly `docs/runs` 906 files, `docs/samples` 462, `public/preview` 150) |
| `src/` diff | — | **+48,658 / −1,198 lines, 356 files** |
| Migrations | 51 | **102** |
| Test files / tests | 285 / 2,363 | **381 / 3,111** |
| DM | one OpenAI DM, `gpt-6-astra` | **dm-loop** (Claude Opus 5.5 default in the wizard, Fable 5.1 / Sonnet 5.5 in the split) **or** GPT-6 Astra; three Anthropic doors |
| Root `*.md` | 118 | 33 (93 moved to `docs/archive/`) |

## Part 1 — does it run? (base)

| # | Command | Result | Time |
|---|---|---|---|
| 1 | fresh tree | `git checkout -b claude/app-audit-1b origin/codex/researcher-harness-guide-2026-11-28`, then `git clean -xfd` (no `node_modules`, `.next` or `.env*`; full history) | — |
| 1 | `node -v` / `pnpm -v` | v24.22.3 / **11.25.0**: pnpm 12 on PATH switched itself to `packageManager: pnpm@11.25.0`, which is new on this base. Same workaround as Part 0: Node 24 put first on PATH. | 4 s |
| 1 | `pnpm install --frozen-lockfile` | Pass, 368 packages. | 5 s |
| 2 | `pnpm typecheck` | Pass. The tree stays clean (`next-env.d.ts` is now committed with build paths). | 28 s |
| 2 | `pnpm lint` | Pass, zero warnings. | 45 s |
| 2 | `pnpm test` (no server) | **3,111: 3,084 pass, 0 fail, 27 skip**, matching `docs/researcher-guide/verification/application-summary.json`. The skips: 26 HTTP tests ("PREVIEW_URL is not set; HTTP tests need an isolated app server") + 1 opt-in live Supabase test. On `main` the same 26 *failed*; here they skip by design (`tests/preview-target.mjs`). | 1,093 s |
| 2 | `pnpm build` | Pass, Turbopack, compiled 11.6 s, TypeScript 17.4 s. | 32 s |
| 3 | `pnpm dev`, headless `/preview` | 200, h1 "Your next chapter awaits.", 0 exceptions, 0 console errors, 0 failed requests. [preview.png](app-audit-1b/preview.png) | 6 s |
| 3 | headless `/preview/campaigns/long-road-west/game` | 200, h1 "The Letter", 0 / 0 / 0. [preview-game.png](app-audit-1b/preview-game.png) | 3 s |
| 3+ | the 5 HTTP test files, `PREVIEW_URL=http://127.0.0.1:3000 RPG_TEST_ALLOW_OWNER_PORT=1` (port 3000 here is the isolated, env-free server; no owner app exists in the VM) | **32/32 pass** | 7 s |
| 4 | Docker | Daemon started by hand (29.9.3). Supabase CLI **2.121.0** (the version `scripts/sandbox-start.mjs` pins) in a scratch folder. | — |
| 4a | `supabase start` (repo `supabase/config.toml`, empty volumes) | Pass. 15 `public.ecr.aws` pulls hit "Data limit exceeded" and the CLI fell back by itself. | 75 s |
| 4a | migrations | **All 102 applied in filename order**: the applied list is identical to `ls supabase/migrations`, from `202609170001_phase1_persistence` to `202610290801_multi_hero_company_rerolls`. `schema_migrations` = 102 rows. | (in 75 s) |
| 4a | owner (SUPABASE_SETUP 3–4) | Studio → Add user → Create new user (auto-confirm on) → created and confirmed [studio-owner.png](app-audit-1b/studio-owner.png). `owner_registry` insert over trusted `psql`: 1 row. Public signup returns `422 signup_disabled`. | — |
| 4a | env = SUPABASE_SETUP's 3 names | `/`, `/setup`, `/campaigns` → `/login`. Sign-in works. `/campaigns` (new design) shows 3× `GET /api/worlds` **503**. [login.png](app-audit-1b/login.png), [campaigns.png](app-audit-1b/campaigns.png) | — |
| 4a | create + open | *More · earlier list and empty campaign → Advanced creation → Create empty Campaign*: `POST /api/mutations` 200. Game: **503 "The campaign store could not be reached"** (`/api/campaigns/{id}`, `/dm-settings`). Same stop as on `main`. [4a-campaigns.png](app-audit-1b/4a-campaigns.png), [4a-game.png](app-audit-1b/4a-game.png) | — |
| 4a | + `SUPABASE_SERVICE_ROLE_KEY` | All reads 200, but Game **stays on "Loading saved turns…" for 60 s**, no composer, 0 errors. [4b-game.png](app-audit-1b/4b-game.png) | 60 s |
| 4a | same campaign on `next start` (production build) | Composer **visible and enabled** in 25 ms, Send disabled (empty), notice "The DM needs local setup…". [4c-game-next-start.png](app-audit-1b/4c-game-next-start.png) | — |
| 4b | sandbox: `node scripts/sandbox-start.mjs --fake --no-browser`, keys removed | Pass. (A first try with `env -i` failed because I had also removed the proxy variables, so `npx supabase` couldn't download; that one is mine, not the repo's.) Sandbox DB: 102 migrations, owner registered, signed in automatically at `:3100`. | 7 s |
| 4b | sandbox, empty campaign → Game | **Same hang**, "Loading saved turns…". A single window `focus` event → a second `/play` read → composer visible and enabled. [sbx-empty-game.png](app-audit-1b/sbx-empty-game.png) | 45 s |
| 4b | sandbox, **New campaign** wizard on the stand-in DM | 1 World: "Create World" works (`POST /api/worlds` 200, no model). 2 Hero: "Build the hero" without a key returns a canned sample sheet (a wizard-type "Arcana +9, Quarterstaff" for my fighter; "No HP came from the DM: it is 8"); Approve works. 3 What we play → Next. 4 **Who runs the game?**: Claude Opus 5.5 / GPT-6 Astra, effort low → max, depth, voice samples → `POST /dm-settings` 200 [sbx-wizard-dm-step.png](app-audit-1b/sbx-wizard-dm-step.png). 5 **"Propose the first scene" → `POST /api/campaign-bootstrap` 503**, "The proposal could not be prepared or saved. Check AI configuration…" [sbx-wizard-first-scene-503.png](app-audit-1b/sbx-wizard-first-scene-503.png). | — |
| fix | `5c5fe637` (below), hot-reloaded in the sandbox | Both sandbox campaigns: composer **visible and enabled in ~40 ms** with no focus event. Send disabled (empty draft). No turn sent. [sbx-fixed-empty-game.png](app-audit-1b/sbx-fixed-empty-game.png), [sbx-fixed-wizard-game.png](app-audit-1b/sbx-fixed-wizard-game.png) | — |
| final | `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm test` on `5c5fe637` | All pass. Suite **3,113: 3,086 pass, 0 fail, 27 skip** (the same 26 HTTP + 1 opt-in); both new tests pass. | 4 s / 40 s / 25 s / 1,038 s |

## Part 2 — what it is (base)

### The DM loop's provider surface
- **Which runtime a campaign uses:** `rpg_private.dm_settings.runtime`, one row per campaign (migration 53), not an env flag.
  - No row means `dm-loop-v1`. Campaigns that existed at migration 53 got `astra-primary-v1`.
  - The wizard saves `dm-loop-v1` with Opus (`src/components/bootstrap/wizard.tsx:233`).
  - `RPG_ASTRA_PRIMARY_P1` now matters only for old Astra campaigns and a creation guard (`src/lib/server/adventure-bootstrap.ts:61`).
  - The turn loop is `src/lib/gameplay/dm-loop/` (single loop `loop.ts`, or writer + bookkeeper split in `two-pass/runtime.ts`).
- **Models** (`src/lib/model-runtime/dm-models.ts`):
  - Single DM: `claude-opus-5-5` or `gpt-6-astra`.
  - Split writer: `claude-opus-5-5` or `claude-fable-5-1`. Split bookkeeper: `claude-opus-5-5` or `claude-sonnet-5-5`.
  - Side checks use `claude-haiku-5-5`.
  - An unset `dm.turn` profile still defaults to **GPT-6 Astra / high** (`src/lib/model-runtime/registry.ts:171-175`).
- **Doors** (`src/lib/server/anthropic-endpoint.ts`): Claude models only, one door at a time, chosen by `ANTHROPIC_PROVIDER`.

  | Door | Host | Env | Model ids |
  |---|---|---|---|
  | `anthropic` (default) | `api.anthropic.com/v1/messages` | `ANTHROPIC_API_KEY` | app ids |
  | `bedrock` | `bedrock-runtime.<AWS_REGION>.amazonaws.com/anthropic` | `BEDROCK_API_KEY`, `AWS_REGION` | `global.anthropic.*` |
  | `openrouter` | `openrouter.ai/api/v1/messages` (bearer) | `OPENROUTER_API_KEY` | `anthropic/claude-*` |
  | OpenAI Responses (GPT-6 Astra only) | `api.openai.com/v1/responses` | `OPENAI_API_KEY` | app id |

  - A missing key or region gives `not_configured` → "The DM needs local setup…". There is no fallback to another door or model.
  - `docs/runs/anthropic-providers-1-report.md:91-112` records that Bedrock answered 403 for the 5.5 models on the owner's account (only Haiku 4.5 worked).
- **The switch in the UI:**
  - Campaign *Settings → Game master* (Russian label «Ведущий»): single model / effort / writer + bookkeeper pair (`src/components/registry/settings-screen.tsx:133-170`).
  - Wizard step 4 "Who runs the game?" (screenshot above).
  - A "switch to the new loop" button for old campaigns (`library-screen.tsx:65`).
  - All of these go through `GET/POST /api/campaigns/{id}/dm-settings` → `rpg_private.dm_settings` (revision-checked).
- **Changing DM between sessions from a saved state:**
  - Yes, freely; a change applies from the next turn.
  - The model is pinned per operation (`rpg_execution_profile` `dm.turn`; `src/lib/production/dm-loop-pin.ts`), so a retry keeps the same pair.
  - DM settings are "never part of a timeline manifest" (migration 53, line 31), so **loading a save does not restore the earlier DM**; the campaign keeps its current choice. There is no guard against switching. The one one-way step is the reward conversion when moving from Astra to the new loop (migration 68).
- **Cost of a turn (last records):**
  - Opus 5.5 / high through OpenRouter: `docs/runs/fix-s4-run-1-smoke-2-ledger-openrouter.md:11` shows 10 Opus requests for 4 turns at **$2.0129, ≈ $0.50 per turn**. The same run spent ≈ $0.33 on the wizard and ≈ $0.43 on the hidden-layer prep before turn 1.
  - One cold turn in `docs/runs/anthropic-providers-1-report.md`: **$0.317**.
  - The UI's own estimate: $17 per 41-turn session ≈ $0.41 per turn (`dm-settings-client.ts:45`).
  - That is roughly 2–3× `main`'s Astra $0.15–0.19.
  - With a key present, opening Game also starts background paid work (digest on entry, hidden-layer prep; `src/lib/server/gameplay-service.ts:241-252`).

### The researcher kit, read as a stranger (report only — not rewritten)
| Check | Result |
|---|---|
| `releases/researcher-kit/SHA256SUMS` vs committed ZIP | **OK** (`09ed7685…`). |
| Anonymous download from the pinned raw URL | 200, 7,001,743 bytes, **same SHA-256**. The repository is public. |
| `python3 scripts/package-researcher.py --output …` (tip) | **Builds** in 1 s, 1,616 payload files, source `56a244c6`. Different hash from the published ZIP, as expected. |
| `… --ref 49de378 --output …` (the published ZIP's source) | Builds 1,607 files. **All 1,606 committed-source files are byte-identical to the published ZIP.** The ZIP adds 11 files: a 10-file scripted example and the 2-page lab brief PDF, from `--example-dir` / `--brief` inputs that are not in git. So the source content reproduces, but the published hash cannot be rebuilt by a stranger. |
| Tip vs ZIP source | `49de378..56a244c6` changes only docs and the release folder; the packaged code is the same. |
| Stranger route: unzip into an empty folder → `pnpm install --frozen-lockfile` → `pnpm check:researcher`, no keys | **Passes as documented**: integrity 1,617 files, regression **112/112**, company + solo smoke, final line `RESEARCHER CHECK PASSED … Actual provider charges: $0.`, 70 s (docs: about two minutes). The files the brief names (`verification.json`, `multi-hero-1-rounds.html`, transcripts) are all there. |
| Git route: `pnpm smoke`, `pnpm smoke:solo`, `pnpm check:researcher` in the checkout, no keys | Pass (`providerMode: scripted`, `networkFallback: blocked`, `billedUsd: 0`), 112/112. Run at `5c5fe637` with untracked audit files present, so `workingTreeBeforeRun` is non-empty. |

Where the kit or brief could send a stranger wrong (small):
- **Rebuild ≠ published ZIP.** RESEARCHER_START_HERE ("To build a source ZIP…") and the guide §3 do not say that the published ZIP was also built with `--example-dir` and `--brief`. Someone checking the published hash by rebuilding will not match.
- **Two source commits.** The lab brief says "Underlying AI DM source: 9b8c82c7…" while the kit's `SOURCE_COMMIT.txt` says `49de378`. The brief does explain that SOURCE_COMMIT identifies the handoff revision.
- **Keys left in place by the check.** `scripts/researcher-verify.mjs` blanks `(APP_)?(OPENAI|ANTHROPIC|OPENROUTER)_API_KEY` but not `BEDROCK_API_KEY` / `APP_BEDROCK_API_KEY`. Harmless today, because the smoke replaces `fetch` with a function that throws, but it is not the "no keys" promise stated in code.
- **The live loader reads `APP_*` names.** The live-pilot loader falls back to `APP_*` variables from the environment (guide §5.2). On a machine like this cloud VM, which has `APP_OPENROUTER_API_KEY`, the paid `--haiku` command would bill without any `.env.local`. The guide labels it paid; it is still a trap on such machines.
- Nothing in the kit points to owner paths, the owner's database or Windows-only tools. The zip has no `C:/Users` paths and no `.env` files.

### Owner-bound (base)
- **Still owner-only:**
  - `Start RPG Console.cmd` → `scripts/local-start.ps1` / `local-start.mjs`: Windows; the owner's volumes and network; `test-results/LOCAL_TEST_LOGIN.txt`; `supabase.exe`; 12 "Ask Codex" error texts.
  - `Start Preview.cmd`, `Start Sandbox.cmd` and `Stop Sandbox.cmd` fall back to `%USERPROFILE%\.cache\codex-runtimes\…\node.exe`.
  - Supabase ports 34320–34327 and app port 3000.
  - The single-owner model (`RPG_OWNER_USER_ID` + `owner_registry` singleton).
  - Bedrock tuned to the owner's `us-west-1` (comment in `anthropic-endpoint.ts:17`).
- **New and portable:** `scripts/sandbox-start.mjs` (any OS). It uses its own project, ports 44320–44327 and app port 3100, creates `owner@sandbox.local` through the Auth admin API, registers it, and signs it in by itself. It is the closest thing to a stranger setup in the repo. **No entry document links to it**: not README, START_HERE or SUPABASE_SETUP, only DEV_STATUS and stage docs (`docs/stages/STAGE_4.md`, `docs/stages/INTEGRATION.md`, `docs/SANDBOX_LOAD_FIX_S2.md`).
- **No owner paths in code any more** (`src`, `scripts`, `tests`). `C:/Users/<owner>` appears in 27 docs (24 in `docs/archive`, plus `FINAL_BOUNDED_PRODUCT_COMPLETION.md`, `docs/BASELINE.md`, `docs/REBUILD_PLAN.md`).

### Env surface (read by the app at runtime, `src/`; names only)
- **Required:** `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (or `SUPABASE_ANON_KEY`), `RPG_OWNER_USER_ID`, **`SUPABASE_SERVICE_ROLE_KEY`** (any campaign read, worlds, DM settings).
- **Required for a DM turn:**
  - For Claude: one door, `ANTHROPIC_PROVIDER` (default `anthropic`) plus `ANTHROPIC_API_KEY`, or `BEDROCK_API_KEY` + `AWS_REGION`, or `OPENROUTER_API_KEY`.
  - For GPT-6 Astra: `OPENAI_API_KEY`.
- **Optional:**
  - `OPENAI_DM_MODEL`, `OPENAI_DM_REASONING` (legacy path).
  - `RPG_ASTRA_PRIMARY_P1` (old Astra campaigns only).
  - `FAL_KEY`, used by pictures, music and video (`media/fal-image-provider.ts`, `pictures-service.ts`, `audio/music-store.ts`, `video-server.ts`).
  - `RPG_FRAME_ENABLED`, `RPG_FRAME_MODEL`, `RPG_FRAME_VERIFY_MODEL`, `RPG_FRAME_VERIFY_REASONING`, `RPG_VIDEO_ENABLED`, `RPG_VIDEO_MODEL`, `RPG_MEDIA_BUDGET_ID`.
  - `RPG_DM_FAKE_MODEL=1`: the stand-in DM, dev server only.
  - `RPG_TRUSTED_LOCAL_OWNER`, `RPG_LOCAL_OWNER_EMAIL`, `RPG_LOCAL_OWNER_PASSWORD`; `APP_SANDBOX_TRUSTED_OWNER` (production sandbox only).
  - `NODE_ENV` (set by Next).
- **`.env.example` (new):** lists the provider names and `FAL_KEY`, but **none of the five required database/owner names**. The sandbox fills those in for itself; the SUPABASE_SETUP route does not.
- **Dead:** none found. Scripts-only names: `PREVIEW_URL`, `RPG_TEST_ALLOW_OWNER_PORT`, `RPG_SANDBOX_APP_PORT`, `RPG_SANDBOX_IMAGE_REGISTRY`, `RPG_SUPABASE_CLI`, `RPG_ALLOW_*`, `RPG_TEST_*`.

### Dead or stale (listed; nothing deleted)
- **Root docs.** 94 files left the root: 93 went to `docs/archive/`, and `AGENTS.md` was replaced by `CLAUDE.md`. The root keeps 10 entry docs, 14 briefs and 9 historical records.
  - **92 broken relative links.** 39 are in 10 root docs: START_HERE, DEVELOPMENT_PLAN (10), MASTER_SPEC (11), SUPABASE_SETUP → `PHASE2_SETUP.md`, MODEL_RUNTIME_BRIEF → `AGENTS.md`, and others. 53 are inside `docs/archive`.
  - README, RESEARCHER_START_HERE, HARNESS_INDEX, DEV_STATUS and `docs/researcher-guide` have no broken links.
  - Tests now read `docs/stages/*`, `docs/SANDBOX_LOAD_FIX_S2.md` and one `docs/campaigns` file. The kit packages `docs/stages`, `docs/campaigns` and `docs/researcher-guide`, so these are pinned.
- **Stale entry docs:**
  - `CLAUDE.md` "Map of the current turn path" (lines 71-77) still describes the astra-primary path, not `dm-loop`.
  - README (still "Phase 1 persistence"), START_HERE, DEVELOPMENT_PLAN, MASTER_SPEC, SUPABASE_SETUP, LOCAL_OWNER_STARTUP and VERIFICATION are byte-identical to `main`, apart from README's two-line researcher pointer.
- **Code:**
  - Fully dead: `src/components/character-artwork.tsx` (still), `src/lib/ui/adventure-view.ts`, `src/components/visual-frame/generate-map.tsx` (a test reads only its source text), `src/lib/audio/sample-worlds.ts` (used only by a script).
  - Used only by tests: 14 modules, including `gameplay/dm-loop/scripted-model`.
  - `src/components/live-ui-review.tsx:8` **still imports `tests/wave4-ui-fixtures.mjs`** into the build.
- **Scripts with no caller:** `scripts/live2d-screenshots.mjs`, `scripts/mega-dm/prepare-bakeoff-completion.mjs`. Several are named only in `docs/archive` or run reports.
- **Repo weight:**
  - The `.git` pack is 798 MB. `docs/runs` is 215 MB (155 mp3 files, 83 MB). `docs/samples` 54 MB; `public/preview` 18 MB.
  - Two `world-base.tar.gz` files (12 MB each) are **full PostgreSQL data directories** of research worlds. Worth confirming they hold only synthetic data.
  - 62 OpenRouter ledgers with provider request ids; 6 `design/*.png` files duplicated byte for byte in `public/art`.
  - No secrets found: key-like strings are synthetic or placeholders.

### The play loop (base)
- **Composer:** `RegistryGame` (`src/components/registry/game-screen.tsx:279`) → `GameplayComposer`.
- **Submit:** `POST /api/campaigns/{id}/turns` (maxDuration 300). Narration streams back over EventSource `…/turns/{op}/stream`.
- **Turn:** `runCampaignTurn` (`src/lib/gameplay/dm-loop/two-pass/runtime.ts:758`) runs the single loop or the split.
  - Up to 10 requests per turn by default; measured ≈ 2–2.5 Opus requests per turn plus a Haiku roll check.
  - Dice: `recordServerRoll` (`crypto.randomInt`) via `rpg_runtime('dm_tool')`.
  - Commit: `rpg_runtime('commit')`, migration 53 lines 348-446, re-defined in 54/71/72/0701.
- **What a stranger must have:**
  - Docker;
  - `node scripts/sandbox-start.mjs`;
  - one Claude door key (or `OPENAI_API_KEY` for Astra);
  - ≈ $0.75 of paid steps before the first turn (hero draft, opening proposal, hidden-layer prep), then ≈ $0.3–0.5 per turn.
  - Without any key: `--fake` plus an empty campaign plays on the stand-in DM. The wizard cannot finish without a key.

### Main findings carried over — which still apply
| `main` finding | On the base |
|---|---|
| App needs `SUPABASE_SERVICE_ROLE_KEY`; SUPABASE_SETUP:45 and `/setup` say it doesn't | **Applies.** Same 503. SUPABASE_SETUP unchanged; `/setup` still lists 3 names; `.env.example` lists none. The sandbox route avoids it. |
| SUPABASE_SETUP:24 sends to Studio `:54323` (config `:34323`) | **Applies** (line 24 unchanged; line 3 names 34323). |
| Migration 30 CRLF hash test fails on Linux/macOS | **Already fixed on the base** (`b471b72c`, 2026-10-17), the same fix as Part 0's `262b33d`. |
| ≈ 100 root gate reports | **Mostly done.** 93 moved to `docs/archive`; 33 remain; 92 broken links were left behind. |
| 26 HTTP tests fail without a running server | **Changed:** they skip with a clear message unless `PREVIEW_URL` names an isolated server; with one, 32/32 pass. |
| `next-env.d.ts` dirtied by typecheck/build | **Changed:** typecheck and build leave it clean; `pnpm dev` and the sandbox's `next dev --webpack` still rewrite it. |
| `RPG_ASTRA_PRIMARY_P1` undocumented and required | **Changed:** only old Astra campaigns need it. |
| Build imports `tests/`; `character-artwork.tsx` dead; README "Phase 1"; Windows launchers | **Apply.** |
| No `.env.example` | **Changed:** it exists but omits the five database/owner names. |

## Fixes (one commit each)
- **`5c5fe637` fix: finish loading the Game screen after StrictMode's re-mount** (`src/components/gameplay-runtime.tsx`, new `tests/gameplay-runtime-strict-mode.test.mjs`).
  - **Failure:** under `next dev`, Game stayed on "Loading saved turns…" with no composer: one `/play` read (200), no errors, 60 s. One window `focus` event made a second read and the composer appeared. `next start` was not affected.
  - **Cause:** StrictMode's mount → cleanup → re-mount. The cleanup invalidates the first read (`generation++`). Since `3af4a345` (2026-10-20, "one read at a time") the re-mount *joined* that invalidated read, whose result is then ignored, so `loading` never cleared.
  - **Fix:** join an in-flight read only while it is the current generation, and clear the slot only if it still holds that read. Concurrent callers of a current read still share it.
  - **Test:** replays mount → cleanup → re-mount. It fails before the fix ("loading must end after the re-mounted read") and passes after; a second test keeps "one read at a time".
  - **Checked live** in the sandbox dev server: both campaigns show the composer in about 40 ms.

Not fixed (they need a decision or are docs owned by others): SUPABASE_SETUP lines 24 and 45, the `/setup` text, `.env.example`, the stand-in DM vs the opening proposal, the misleading "DM needs local setup" notice on `--fake`, the kit notes above, the broken links.

## Needs the owner's word
1. **Which entry a stranger gets:** make `docs/SANDBOX.md` (`node scripts/sandbox-start.mjs`, any OS) the documented first run, linked from README, and retire SUPABASE_SETUP's manual route for others? Or fix SUPABASE_SETUP (service-role key, Studio port), `/setup` and `.env.example`.
2. **The stand-in DM and campaign creation:** the wizard's "Propose the first scene" goes through `createBootstrapProvider` (world.compose), not the stand-in, so `--fake` cannot finish a campaign. Route the opening through the stand-in, or document *Advanced creation → empty campaign* as the free route. Also decide whether the stand-in should count as "configured" (today the Game says "The DM needs local setup" on `--fake`).
3. **Which DM and door for others:** the wizard defaults to Opus 5.5 (≈ $0.3–0.5 per turn plus ≈ $0.75 before turn 1); an unset profile still defaults to GPT-6 Astra (`registry.ts:174`). Pick one default, and decide whether loading a save should also restore its DM choice (today it never does).
4. **Kit:** say in RESEARCHER_START_HERE that the published ZIP adds `--example-dir` / `--brief`, or ship those inputs. Also blank Bedrock keys in `researcher-verify.mjs`. (Report only; the kit is yours and Codex's.)
5. **Docs:** repair the 92 broken links left by the archive move; update `CLAUDE.md`'s turn-path map to `dm-loop`; retitle README.
6. **Repo weight:** keep the 24 MB of PostgreSQL data directories, 83 MB of mp3 and the transcripts in git, or move them to release assets or LFS.
7. **Production bundle imports `tests/wave4-ui-fixtures.mjs`**; dead modules listed above: delete or keep.
8. The sandbox launcher passes the whole shell environment to the app, and unknown flags (such as `--help`) start it rather than print usage. Add a usage line?
