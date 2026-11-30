**Merged with 1 conflict:** `DEV_STATUS.md` (both stages prepended a 2026-11-29 section; both kept, by hand). Nothing else overlapped. Step 1b's two 11-09 `src/` changes applied cleanly.
**Suite: 3,145 tests: 3,117 pass, 0 fail, 28 skipped** (`node --test --test-concurrency=2 tests/*.test.mjs`, 2,311 s; 3,113 base + 10 package + 19 voice + 3 step 1b). Typecheck, zero-warning lint, build and `pnpm check:researcher` pass.
**The stranger's English turn on the stand-in: YES.** Fresh clone of `claude/play-1` → `pnpm install` → `sandbox-start.mjs --fake` → wizard with *Campaign language: English* → Game → one turn answered by the stand-in. 0 provider requests. The English layer was in the prompt: the app's cached prefix of 33,245 bytes matches the rebuilt «live» prompt byte for byte, not the «off» one. The rebuilt prompt also ends with the English reminder.

# MERGE_PLAY_1 — one branch for the game

Stage `docs/stages/MERGE_PLAY_1.md` (origin/claude/handoff, with amendment 1). Branch `claude/play-1` from
`claude/play-package-1` dafcf94e. Cloud VM (4 vCPU, Node 24.22.3, pnpm 11.25.0 via the repo's pin), 2026-11-30.

- **No paid call.** `.env.local` was never written, here or in the fresh clone. Every app, sandbox and test process was started with
  every `APP_*`, `*_KEY`, `AWS_*` and `GH_*` name removed (a wrapper running `env -u …`; proxy and CA variables kept).
  The sandbox app's own environment was read from `/proc`: no `APP_*`/`AWS_*`/`GH_*` names. The five provider and picture
  key names are present but empty (the launcher blanks them on `--fake`). The only `*_KEY` values are the sandbox's own
  local Supabase keys, which the launcher sets. `RPG_DM_FAKE_MODEL=1`.
- **Researcher kit untouched:** no file of `releases/`, `scripts/package-researcher.py`, `scripts/researcher-*.mjs`,
  `docs/researcher-guide/`, `HARNESS_INDEX.md`, `AGENT_START_HERE.md`, `docs/agent-start/` or `docs/harnesses/` differs from the base 6aeec95c.
- Nothing pushed to `main`. Pushed: `claude/play-1` only.

## Commits

| Commit | What |
|---|---|
| `ee55702e` | Merge `claude/voice-en-1` (03259b49) into `claude/play-package-1` (dafcf94e) |
| `450a6ad3` | Step 1b: the two 11-09 `src/` changes from `claude/intelligent-einstein-p2rs50` (names 036cef52 and 663de660) and their tests |
| `c88fb471` | `docs/SANDBOX.md` and `README.md` clone `claude/play-1`; `docs/CLOUD.md` gets the «Where the application lives» table with two new rows |
| (this one) | This report, the fresh-clone evidence in `docs/runs/merge-play-1/`, DEV_STATUS |

## Conflicts and resolutions (step 1)

The branches share one changed file. Merge base 6aeec95c; the package changed 79 files and the voice stage 46.

| File | What happened | Resolution |
|---|---|---|
| `DEV_STATUS.md` | **Conflict.** Each stage prepended its own 2026-11-29 section in the same place. | By hand: both sections kept whole, PLAY_PACKAGE_1 first, then VOICE_EN_1, each with its own `---`. A MERGE_PLAY_1 section now sits above them. |
| `src/lib/gameplay/dm-loop/voice.ts` | Changed only by voice-en-1 (the EN layer). The package never touched it: its stand-in is `src/lib/server/dm/model/fake.ts` and its first scene is `src/lib/adventures/fake-opening.ts`. | No conflict. Voice-en-1's version taken. |
| `src/lib/model-runtime/registry.ts` | Changed only by the package (unset `dm.turn` → `DEFAULT_DM_TURN_MODEL`, Opus 5.5). | No conflict. The package's version taken. |
| `src/components/registry/settings-screen.tsx` («Voice samples» copy) | Changed only by voice-en-1. | No conflict. |
| `docs/CLOUD.md` | Changed by neither. The «Where the application lives» table exists only on the handoff copy. | Step 5 below. |

**Do the two work together?** Both stages' tests run green on the merged code. The package's default tests
(`dm-loop-limits`, `dm-loop-runtime`, `dm-model-choice`) and the voice tests (`voice-en-1`, `voice-stage`,
`polish-group7`) pass side by side, and the English turn ran on the package's stand-in (below).

## Step 1b — the two changes of 2026-11-09

`git diff 8bde5a8a 3b93575a -- src/ | git apply`: clean, +17 −6.
- `company.ts`: `COMPANY_CLOSE` (036cef52, A7 by harness). In `COMPANY_TABLE` it replaces the sentence «When you end on a question, put it to the characters it concerns …».
- `turn-engine.ts`: the out-of-game table fact is now pinned **after** the answer commits, and never while a game turn waits at a card (663de660).

**Tests: one file came over whole, one in part (a deviation from the amendment's text).**
- `tests/game-party-2-table-fact.test.mjs` came over byte for byte: 2 tests, pass.
- `tests/game-party-2.test.mjs` could not come over whole. At top level it imports the GAME_PARTY_2 harness (`scripts/game-party-2/*`,
  `scripts/lib/door.mjs`), and it needs game-party-2's changes to `scripts/multi-hero-1/*`, `game-party-1/*` and `game-player-1/*`.
  None of that is on this line: `claude/game-party-2` is not an ancestor of the app line. Bringing it would mean merging the whole research
  harness (~2,300 lines, plus scripts that `pnpm check:researcher` tests). Instead, the file's one test of the `src/` change («A7 v4»)
  is carried with its five `src/` assertions verbatim as `tests/game-party-2-a7-close.test.mjs` (1 test, pass). Its four
  harness assertions stay on that branch.
- `tests/multi-hero-1-app.test.mjs` (which asserts on `COMPANY_TABLE`) and `pnpm check:researcher` (multi-hero and party suites) pass with the change.

## Step 2 — both stages' own tests on the merged code

`node --test --test-concurrency=2` on `voice-en-1` (19), `voice-stage`, `polish-group7`, `sandbox-start`, `dm-loop-limits`,
`dm-loop-runtime`, `dm-model-choice`, `play-package-1-stand-in`, `prep-slots`, `game-screen-headless`: **74 tests, 73 pass,
0 fail, 1 skipped**. The skip is the headless Game-screen test without a URL. Against the fresh-clone sandbox it **passed**:
composer visible and enabled in 3,634 ms (empty campaign) and 3,993 ms (wizard campaign), under the 5 s bound.

## Step 3 — the full chain (code `450a6ad3`; later commits change docs only)

| Check | Result | Time |
|---|---|---|
| `pnpm install --frozen-lockfile` | pass | 8 s |
| `pnpm typecheck` | pass | — |
| `pnpm lint --max-warnings 0` | pass, zero warnings | 74 s |
| `pnpm build` | pass | 58 s |
| `node --test --test-concurrency=2 tests/*.test.mjs` (CLOUD.md's form of `pnpm test` on 4 vCPU) | **3,145: 3,117 pass, 0 fail, 28 skipped.** Skips: the 26 HTTP tests (need `PREVIEW_URL`), the opt-in live Supabase test, and the headless test (passed separately, above). | 2,311 s |
| `pnpm check:researcher` | **RESEARCHER CHECK PASSED**: regression suite 112/112, company and solo smokes, «Actual provider charges: $0» | 128 s |

## Step 4 — the stranger's route from a fresh clone, in English, on the stand-in

Full log: [merge-play-1/fresh-clone-run.log](merge-play-1/fresh-clone-run.log). Screenshots: [first scene](merge-play-1/en-5-first-scene.png),
[Game](merge-play-1/en-6-game.png), [after the turn](merge-play-1/en-7-turn-full.png).

| Step (docs/SANDBOX.md as written, clone line now `claude/play-1`) | Result | Time |
|---|---|---|
| `git clone --branch claude/play-1 …` | pass, HEAD c88fb471 | 32 s |
| `pnpm install` | pass (warm store from this VM's checkout) | 3 s |
| `node scripts/sandbox-start.mjs --help` | usage, exit 0 | — |
| `node scripts/sandbox-start.mjs --fake` | «Playing on the stand-in DM…», «The sandbox is open at http://127.0.0.1:3100/campaigns». Docker was cold (no images), so this was a real first start. | 111 s |
| Browser (headless Chromium): New campaign → Create World → Next → hero «Wren Hollis», **Campaign language: English**, Build → Approve → Next → Next → Propose the first scene → tick → Play | pass; every write 200 (`/api/worlds`, 4× `/api/campaign-bootstrap`, `/adventures`, `/dm-settings`, `/visual-frame`) | ~20 s |
| Game | Composer visible and enabled 6.0 s after the Game URL. This was the route's first, cold compile under `next dev`; the headless test's timed open was 4.0 s. No «DM needs local setup». | — |
| Send «I ask the harbourmaster when they raise the chain, and what it costs to pass after dark.» | `POST /turns` 200. The stand-in's reply is in the page («…You said: «Player: I ask the harbourmaster…». The world answers plainly…»). Composer enabled again. | 6.7 s |
| `.sandbox/app.log` | **0 lines** naming openrouter.ai, api.anthropic.com, api.openai.com, fal.run or bedrock-runtime. One turn: `dm_loop_request` `anthropic/claude-opus-5-5` (the package's default, served by the stand-in), 1 tool call. The English quotable check read 2 items and was skipped as `not_configured`. Expected on the stand-in: `picture_failed` `not_configured` ×3 and one `hidden_layer_prep_unparsed`. | — |
| `--stop`, `--reset` | pass | 5 s / 4 s |

**The English layer and reminder in the prompt.** The app logs sizes only (`dm_loop_request_started`: `requestBytes`
38,131, `cachedPrefixBytes` 33,245), so the turn's prompt was rebuilt from the app's own snapshot of that turn (the
snapshots route the replay tool uses), on the app's stand-in model. The probe is
[merge-play-1/voice-probe.mjs](merge-play-1/voice-probe.mjs); it runs from outside the repo and makes no model call.
- **live** (as played): `VOICE_LAYER_EN` in system block 0 (layer 1); `VOICE_REMINDER_EN` closes the last block; no Russian layer or
  reminder; cached prefix **33,245** bytes.
- **off** (voice slot removed): cached prefix 30,836 bytes.
- The app's cached prefix is the «live» one byte for byte, so the English layer was in the prompt the app built.
- The whole request differs by 183 bytes in the uncached tail. That is retrieved memory: the app has its memory index, and the rebuild, like
  the replay tool, has none. The reminder sits in that tail. Outside the replay's «off» it is unconditional for an English campaign, and the rebuild from the same snapshot carries it.
- The stage's own tool agrees: `replay.mjs --base http://127.0.0.1:3100 --campaign <id> --turns 1 --variants live --lang en --voice live --dry`
  reads the turn as English («language: en»), commits it, $0.

## Step 5 — CLOUD.md

Only the handoff copy of `docs/CLOUD.md` has «Where the application lives». The branches carry an older copy without it.
On `claude/play-1` I brought that section over, with the handoff copy's network note, and kept the branch's provider
paragraph (which the handoff copy lacks). Then I added two rows:

```
| 2026-11-30 | `claude/play-1` (MERGE_PLAY_1: `claude/play-package-1` dafcf94e + `claude/voice-en-1` 03259b49 merged by hand in ee55702e, + the two 2026-11-09 `src/` changes of `claude/intelligent-einstein-p2rs50` in 450a6ad3; `docs/SANDBOX.md` and the README clone this branch) | `claude/play-package-1` + `claude/voice-en-1` |
| 2026-11-09 | `claude/intelligent-einstein-p2rs50` 3b93575a (where GAME_PARTY_2 finished: its harness runs, and two `src/` changes no later line had until `claude/play-1` — `company.ts` COMPANY_CLOSE 036cef52, `turn-engine.ts` table fact pinned after the commit 663de660) | `claude/game-party-2` 8bde5a8a |
```

**For the planner:** `claude/handoff` was not pushed to (not this session's branch). Its copy needs the same two rows,
above verbatim; the 11-09 row goes between the 11-28 and 11-02 rows.

## Also changed

- `docs/SANDBOX.md` and `README.md`: the clone line names `claude/play-1` (it named `claude/play-package-1`). Without this, a stranger
  following SANDBOX.md would not get the English voice.
- `docs/REPLAY_EN_PROMPT.md` still tells the owner's local session to check out `claude/voice-en-1`. I left it as the owner's prompt;
  `claude/play-1` carries the same voice code if the owner prefers to switch.

## Known limits / notes

- `game-party-2.test.mjs`: only the `src/` part came over (above). To get the whole file, the GAME_PARTY_2 harness would need its own merge stage.
- On the stand-in the app log prices the stand-in's token counts (`costUsd` 0.00144 for the turn, 0.0007 for the prep). No money moved:
  no provider host was contacted.
- `next dev` rewrites `next-env.d.ts` in a clone (`.next/types` → `.next/dev/types`), so a stranger's checkout shows one modified file after the
  first start. This is Next's own behaviour, not new here.
- Seen again on the stand-in: the «DESCRIBE YOUR ACTION» label overlaps the last narration line, and the sticky composer covers the newest reply
  in a full-page screenshot (already in the package report; not fixed).
- The fresh clone's `pnpm install` used this VM's warm pnpm store (3 s). A stranger's first install downloads ~370 packages.
