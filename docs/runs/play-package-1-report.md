**A stranger's path from clone to a played turn on the stand-in: YES** — every command in `docs/SANDBOX.md` run as written from a fresh clone of `claude/play-package-1`, no key: clone → `pnpm install` → `node scripts/sandbox-start.mjs --fake` → *New campaign* wizard (world, hero, adventure, DM, first scene) → Game → one turn answered by the stand-in. Zero provider requests.
**Suite: 3,123 tests — 3,095 pass, 0 fail, 28 skip** on the final code `ee56b3dd` (3,120 / 3,092 before the Part 4 prep fix added 3 tests) as `node --test --test-concurrency=2 tests/*.test.mjs`; typecheck pass, zero-warning lint pass, build pass, `pnpm check:researcher` passes (kit untouched).
**The one paid turn (Part 4): done** on the owner's «go» — Opus 5.5 / high through OpenRouter, one turn: first word **15.7 s**, turn 36.6 s, turn cost **$0.367**, composer visible and enabled after it. Whole Part 4 **$1.3169** of the $2 ceiling — $0.79 of it four duplicate background preps, a bug found and fixed here (`ee56b3dd`).

# PLAY_PACKAGE_1 — the game a stranger can run

Stage `docs/stages/PLAY_PACKAGE_1.md` (origin/claude/handoff). Branch `claude/play-package-1` from `origin/claude/app-audit-1b` @ 6aeec95c. Cloud VM `rpg-console` (4 vCPU; the `APP_*` names were present), 2026-11-29.

- **No paid call.** `.env.local` was never written. Every app and sandbox process started with all `APP_*` and `*_KEY` names removed from its environment (`env -u …`), proxy variables kept. With the new launcher the app's own environment was checked in `/proc`: every provider key empty on `--fake`, no `APP_*`, `AWS_*` or `GH_*` names.
- **Researcher kit untouched** (`releases/`, `scripts/package-researcher.py`, `scripts/researcher-*.mjs`, `docs/researcher-guide/`, `HARNESS_INDEX.md`, `AGENT_START_HERE.md`, `docs/agent-start/`, `docs/harnesses/`): no file in it is in this branch's diff.
- Nothing pushed to `main`.

## Decisions, with their commits

| # | Decision | Commit(s) | What changed |
|---|---|---|---|
| 1 | The entry | `735a3fcb`, `41c855fc`, `691638b5`, `4a5626ec` | `docs/SANDBOX.md` rewritten as the first run for any OS (Docker, Node 24, pnpm self-switching to 11.25.0, clone, `--fake`, then the stranger's own key). README retitled and rewritten (what this is; the sandbox first; the owner's launchers and the manual Supabase route are the owner's). SUPABASE_SETUP fixed in place: `SUPABASE_SERVICE_ROLE_KEY` required (step 5), Studio `34323`. `/setup` lists the same four names (passed from the server page: `tests/wave1-qa-boundaries` forbids that name in any client import graph). `.env.example` adds the four database/owner names, names only. |
| 8 | The launcher | `b5a9c08d` | `--help`/`-h` print usage (exit 0); an unknown flag prints usage and exits 2 — before Docker is touched. The app's environment is an allowlist: system basics (PATH, home/temp, proxy and CA settings) plus the names the app reads; `APP_*`, cloud credentials and other tools' tokens never pass. Other `.env.local` names are set to `""` so Next's own `.env.local` loading cannot bring them back; `--fake` blanks every provider and picture key (a free run stays free even with a key on disk). +2 tests. |
| 5 | Links, CLAUDE.md | `871a013b` | All broken relative links outside `docs/runs`, `docs/samples` and the kit: 117 re-pointed (root briefs → `docs/archive/*`, archive docs → root files, `src`, `tests`, `docs/review`); 44 whose targets were never in the repo (the owner's `C:/Users/<owner>/.codex/…` files, `AGENTS.md`) de-linked with a note. A re-scan finds 0. (APP_AUDIT_1b counted 92 by its own rule; this scan counts every `[..](..)` target, images included.) `CLAUDE.md`'s turn-path map now describes `dm-loop`. |
| 2 | Stand-in finishes the wizard | `0ea9af08` | With `RPG_DM_FAKE_MODEL=1` (the `createDmModel` switch; dev server only) «Propose the first scene» gets a plain public opening from the stand-in (`src/lib/adventures/fake-opening.ts`): the hero at «The crossroads by the old road», no new people, no questions, no call. The Game read reports `configured` on the stand-in, so «The DM needs local setup» no longer shows while it answers. +4 tests. |
| 3 | One DM default | `a58d2468`, `936bac4b` | An unset `dm.turn` is now Claude Opus 5.5 / high (`DEFAULT_DM_TURN_MODEL`), as the wizard and the hero draft. Astra-runtime campaigns are still served by Astra; only the recorded request changes. **Save restores DM: reported, not made** (below). |
| 7 | Bundle | `7f417cdf` | `tests/wave4-ui-fixtures.mjs` → `src/lib/wave4-ui-fixtures.mjs` (the `/preview/live-ui` route is linked from the campaign list and covered by tests, so it stays). Deleted: `src/components/character-artwork.tsx`, `src/lib/ui/adventure-view.ts`, `src/components/visual-frame/generate-map.tsx`. Kept: `src/lib/audio/sample-worlds.ts` (imported by `scripts/music-bench.mjs`). |
| — | Headless Game-screen test (item 8) | `acbc6cee`, `936bac4b` | `tests/game-screen-headless.test.mjs` (below). |

### Save restores the DM choice — reported, left as is
The stage asked for the DM setting to travel with the timeline manifest unless that breaks the manifest's rule. It does: migration 53 (`202610150053_dm_loop_runtime.sql`) creates `rpg_private.dm_settings` with the rule «Not world data: never part of a timeline manifest, never frozen by takeover». Carrying it would mean adding the table to `rpg_private.timeline_tables()`, which every save's manifest is checked against (`cardinality(timeline_tables())`, schema v1/v2 switch in 202609190010): a third manifest schema over every existing save in the owner's database, and a load that could flip a campaign's runtime back to `astra-primary-v1` across the one-way reward conversion of migration 68. Putting it in the manifest's `public_metadata` instead would move a private-schema setting into public data. Today loading a save keeps the campaign's current DM; changing that needs the owner's word on the rule.

## Part 1–3 runs

### `docs/SANDBOX.md`, every command as written, from a fresh clone
Full log: [play-package-1/fresh-clone-run.log](play-package-1/fresh-clone-run.log). Environment: `APP_*`/`*_KEY` removed. Note: this VM already had the Supabase Docker images and the pnpm store from my working-tree check, so «first start» took 41 s here, not the few minutes a stranger's first start takes.

| Command | Result | Time |
|---|---|---|
| `node -v` / `pnpm -v` / `docker --version` | v24.22.3 / 11.25.0 / 29.9.3 | — |
| `git clone --branch claude/play-package-1 https://github.com/karishevvladimir136-gif/personal-rpg-console.git` | Pass | 18 s |
| `pnpm install` | Pass, 368 packages | 1 s (warm store) |
| `node scripts/sandbox-start.mjs --fake` | Pass: «Playing on the stand-in DM…», «The sandbox is open at http://127.0.0.1:3100/campaigns». No browser in the VM; `xdg-open` failed quietly as designed. | 41 s |
| Browser: *New campaign* → Create World → Next → hero, Build the hero → Approve the hero → Next → Next → Propose the first scene → tick «I have read the opening» → Play | Pass. Every write 200 (`/api/worlds`, 4× `/api/campaign-bootstrap`, `/adventures`, `/dm-settings`). [world](play-package-1/fresh-1-world.png), [hero](play-package-1/fresh-2-hero.png), [hero sheet](play-package-1/fresh-2-hero-sheet.png), [DM](play-package-1/fresh-4-dm.png), [first scene](play-package-1/fresh-5-first-scene.png) | ~20 s |
| Game | Composer visible and enabled in 3.8 s from Play, no «DM needs local setup». [game](play-package-1/fresh-6-game.png) | — |
| Send «I check the signpost and read where the roads go.» | `POST /turns` 200; the stand-in's reply is on screen, the composer enabled again. [turn](play-package-1/fresh-7-turn.png) | ~5 s |
| `.sandbox/app.log` | 0 lines naming openrouter.ai, api.anthropic.com, api.openai.com, fal.run or bedrock-runtime. One `picture_failed` (no fal key; the game played on) and one `hidden_layer_prep_unparsed` (the prep ran on the stand-in). | — |
| `GAME_SCREEN_URL=http://127.0.0.1:3100 node --test tests/game-screen-headless.test.mjs` | Pass: empty 2.1 s, wizard 2.1 s | 19 s |
| `node scripts/sandbox-start.mjs --help` | Usage, exit 0, nothing started | 0 s |
| `node scripts/sandbox-start.mjs --bogus` (not in the doc; the item 3 check) | «Unknown option: --bogus» + usage, exit 2 | 0 s |
| `node scripts/sandbox-start.mjs --stop` | «The sandbox is stopped. Its data is kept…» | 4 s |
| `cp .env.example .env.local` | **Not run**: the stage forbids writing `.env.local`. | — |
| `node scripts/sandbox-start.mjs` (no key) | Starts; prints «No ANTHROPIC_API_KEY … turns will fail. Start with --fake…». No turn sent. App env: no provider key, no `APP_*`/`AWS_*`/`GH_*` names. | 32 s |
| `--stop`, then `--reset` | Pass; volumes and `.sandbox/` deleted | 4 s / 2 s |

### The headless Game-screen test (item 8)
`tests/game-screen-headless.test.mjs` runs in `pnpm test` when `GAME_SCREEN_URL` names a sandbox started with `--fake`; it creates an empty campaign (the «Create empty Campaign» mutation) and a wizard campaign (the real UI), opens Game for each (one untimed open to let a cold `next dev` compile, then the timed open) and asserts the composer is visible and enabled within 5 s and that no «DM needs local setup» notice shows. It skips with a clear message without the URL, without Playwright, on port 3000, or when `/api/local-launch/health` does not report the trusted sandbox owner **and** the stand-in (new field `standIn`), so the wizard can never reach a paid model. Opt-in rather than automatic because on the owner's PC port 3100 is his own play sandbox: the test writes two throwaway «Headless check …» campaigns.
- **It catches the 2026-10-20 hang:** with 5c5fe637's fix reverted in the working tree it failed («waiting for getByPlaceholder('What do you do next?')», 60 s); with the fix, it passed on four runs (2.1–2.8 s).

### Full verification (final code, `936bac4b`)
| Check | Result | Time |
|---|---|---|
| `node --test --test-concurrency=2 tests/*.test.mjs` (no server) | **3,120: 3,092 pass, 0 fail, 28 skip.** The skips: the same 26 HTTP tests (need `PREVIEW_URL`) + 1 opt-in live Supabase test as APP_AUDIT_1b, + the new headless Game-screen test (needs `GAME_SCREEN_URL`; it passed separately, above). APP_AUDIT_1b's 3,113 + 7 new tests = 3,120. A first run on `acbc6cee` found 2 failures, both tests that assumed GPT-6 Astra as the unset DM (`dm-loop-limits`, `dm-loop-runtime`); fixed in `936bac4b`, then this fresh complete run. | 1,387 s |
| `pnpm typecheck` (on acbc6cee; only two test files changed since) | pass | 3 s |
| `pnpm lint` (zero warnings) | pass | 42 s (re-run clean on 936bac4b) |
| `pnpm build` | pass | 32 s |
| `pnpm check:researcher` | **RESEARCHER CHECK PASSED**: regression suite (112) + company + solo smoke, «Actual provider charges: $0». | 75 s |

## Part 4 — one real turn (on the owner's «go», 2026-11-29)
Sandbox started from this branch without `--fake`, every `APP_*`/`*_KEY` removed, and only `OPENROUTER_API_KEY` (from the environment's `APP_OPENROUTER_API_KEY`, passed on the command line — nothing written to disk) plus `ANTHROPIC_PROVIDER=openrouter`. The app's environment held those two and the sandbox's own Supabase values, nothing else. OpenRouter usage read before and after (free `/api/v1/key`): **$1.3169** in total.

| Step | Result | Cost (app log) |
|---|---|---|
| Wizard: world, hero «Mara Vell» (Opus builds the sheet) | 30.5 s; a proper fighter sheet (12 HP, Second Wind, 9 gp…) | $0.0748 |
| First scene | 21 s; a drifting barge at Gull Stair Quay, Ysolde Marr. [first scene](play-package-1/paid-5-first-scene.png) | ≈ $0.04 |
| **Play** (approve) | **500**: Next's own `SyntaxError: Unexpected end of JSON input` — the request body arrived empty (handler 70 ms; no model call). The browser tab that held the draft was gone, so the opening could not be recovered. [500](play-package-1/paid-fail.png) Seen once; not reproduced on the stand-in in ~10 wizard runs. Not investigated further. | — |
| **Background prep ×4 (bug)** | Opening the campaign's pages started **four** hidden-layer preps (Opus, ~100 s each): `readPlay` (the `/play` read and the music panel's scene poll every few seconds) checked the «never twice at a time» slot but the slot was only taken when Next's `after()` began the job. **Fixed in `ee56b3dd`** (slot taken at schedule time; `tests/prep-slots.test.mjs`). The app was stopped as soon as the spend was seen. | $0.2616 + $0.1982 + $0.1667 + $0.1591 = **$0.7856** |
| Adventures → Start Adventure → Prepare proposal with AI → Approve opening and play | 22 s; approved; Game composer visible and enabled in 2.3 s. [first scene](play-package-1/paid-5b-first-scene.png), [game](play-package-1/paid-6-game.png) | ≈ $0.04 |
| **The turn**: «I check the signpost and read where the roads go.» | One request, 10 tool calls, **first word 15,749 ms**, turn 36,568 ms (39 s wall); 39,568 input tokens (cache write), 3,916 output. Narration: the signpost's five roads into the fog and a missing-boy notice. Composer **visible and enabled**, empty, afterwards. [turn](play-package-1/paid-7-turn.png), [full page](play-package-1/paid-7-turn-full.png) | **$0.367** |
| Total (OpenRouter) | | **$1.3169** |

Seen on the real turn: markdown bold in the narration shows as raw `**…**`, and the «DESCRIBE YOUR ACTION» label overlaps the last narration line (also on the stand-in). Not fixed.

## For Codex (the researcher kit; not touched here)
1. **The live loader's `APP_*` fallback.** The live-pilot loader falls back to `APP_*` variables from the environment (guide §5.2). On a machine like this cloud VM, which has `APP_OPENROUTER_API_KEY`, the paid `--haiku` command bills without any `.env.local`. Suggest: read only `.env.local` / unprefixed names, or require an explicit flag for `APP_*`.
2. **Bedrock keys not blanked.** `scripts/researcher-verify.mjs` blanks `(APP_)?(OPENAI|ANTHROPIC|OPENROUTER)_API_KEY` but not `BEDROCK_API_KEY` / `APP_BEDROCK_API_KEY` (nor `AWS_*`). Harmless today (the smoke replaces `fetch`), but not the «no keys» promise in code.
3. (From APP_AUDIT_1b, still open) RESEARCHER_START_HERE does not say that the published ZIP was built with `--example-dir` / `--brief`, so a rebuild cannot match the published hash.
4. This branch moved `tests/wave4-ui-fixtures.mjs` to `src/lib/` and deleted three dead `src/` modules; `package-researcher.py` packages `src`/`tests` wholesale, so a kit rebuilt from this branch differs in those files (the published ZIP is unchanged).

## For the owner
1. **Decision 6 — repo weight — is yours; untouched:** the `.git` pack is 798 MB; two `world-base.tar.gz` (12 MB each) are full PostgreSQL data directories; `docs/runs` holds 155 mp3 files (83 MB) and the transcripts. Keep in git, or move to release assets / LFS.
2. **Save restores DM** needs your word on migration 53's rule (above).
2a. **The prep bug (`ee56b3dd`) was in your app too**: any campaign without a hidden layer could start several paid preps at once while Game was open (the music poll). Fixed here; it reaches your app only when this branch does.
3. **The unset-DM default is now Opus 5.5.** Any of your `dm-loop` campaigns whose DM was never chosen (no `dm_turn` row value) would move from GPT-6 Astra to Opus 5.5 on its next turn. The wizard always saves a choice, so wizard campaigns are not affected.
4. Before anyone else sees it: play a session on this branch yourself (stage rule). On your PC the sandbox launcher uses your play sandbox's Docker project and port 3100; the headless test only runs when you set `GAME_SCREEN_URL`.
5. `docs/CLOUD.md` (handoff copy) should get a row: `claude/play-package-1` from `claude/app-audit-1b`.

## Known limits (not fixed; outside this stage)
- On `--fake` the hero draft is the canned hand-fill sheet (a wizard-like «Arcana +9, Quarterstaff» for any hero; «No HP came from the DM: it is 8»), and the wizard still labels the hero and the first scene «a paid request». SANDBOX.md says so.
- Starting without `--fake` while a `--fake` app is still running reuses the running app (and its mode); SANDBOX.md says to stop first.
- On the stand-in, opening Game still starts the hidden-layer prep, which the stand-in cannot fill (`hidden_layer_prep_unparsed`; harmless).
- `docs/runs` and `docs/samples` were not link-checked (historical records).
