# Handoff Verification

Performed on **28 November 2026 (PST)**; raw manifests use UTC (29 November). No paid calls were made.

## Source and environment

- Base: `9b8c82c796c9e51711e4d5d60f926d13dbc40ec2` (`claude/multi-hero-1-mdk43v`).
- Host: Linux; Node `v24.22.3`; pnpm `11.25.0`.
- PGlite: `0.5.8`, installed from the unchanged lockfile.
- Lockfile SHA-256: `baccdc0401eaac0ed3fca87c6f0c7cf8f05c3bacefa9f91011658fb685640728`.
- Original Git-only launcher SHA-256: `702d5fc3083c5b6d5f5dc810b9871abff5468a66ae273f71cd7735b7ec8e38f2`. The source-export extension has a separate verification record below.

The first smoke runs used the base checkout plus the uncommitted launcher. Their manifests explicitly record that working-tree state. Documentation and output-ignore entries were added afterward; no underlying application or experiment logic changed. This is not a claim that the first smoke ran at a subsequently created Git commit.

## Executed checks

| Check | Result |
|---|---|
| `pnpm install --frozen-lockfile` | Passed; 368 packages installed |
| Five focused harness test files below | **73 passed**, 0 failed, 0 skipped; approximately 41 seconds |
| New launcher, company mode | **Passed**: 3 seats, 6 scripted rounds; approximately 12 seconds |
| New launcher, solo mode | **Passed**: A-opus and B-sol, 3 scripted turns each; approximately 8 seconds |
| `node --check scripts/researcher-smoke.mjs` | Passed |
| `pnpm exec eslint scripts/researcher-smoke.mjs` | Passed |
| Launcher `--help` | Passed; describes offline-only behavior |

Focused test command:

```sh
node --experimental-transform-types --test \
  tests/game-player-1.test.mjs \
  tests/game-player-2.test.mjs \
  tests/game-party-1.test.mjs \
  tests/multi-hero-1.test.mjs \
  tests/multi-hero-1-app.test.mjs
```

Evidence:

- [Focused test names and summary](verification/focused-tests.txt).
- [Company smoke manifest](verification/offline-company.json).
- [Solo smoke manifest](verification/offline-solo.json).

Company fixture readings: zero frame hits; paraphrase check true; initiative check true; neutral-prep check true. These describe **scripted fixtures**, not paid-model behavior. They do not establish balanced narration in new live samples or validate all historical acceptance criteria.

## Observed limits

- Some turns logged `world_bridge_skipped` with “This record changed. Reload before saving again.” The foreground turns committed and the smoke/test completion checks passed. This handoff does not certify that the skipped background bridge update succeeded.
- `legacy_memory_skipped` is also logged: this path uses the DM-loop dossier rather than the legacy-memory path.
- Live API availability, pricing accuracy, provider budgets and paid outcomes were not tested. The documented live command is source-inspected; the clean-export offline path is checked separately below.
- Full browser/UI behavior, deployment, the entire application test suite, application typecheck/build, OpenWorld and TOWN were outside this handoff's verification scope. The change adds documentation and a launcher around existing tested runners; it does not rebuild application features.
- Linux execution was tested. macOS/WSL commands are supplied as compatible shell instructions, without a claim of testing those hosts.

## Release checks

- Local Markdown links: passed for the four handoff documents.
- Both copied specifications: exact Git blob hash matches to their recorded source revisions.
- Existing-output guard: correctly refused a folder containing an earlier smoke result.
- Archive-path guard: correctly refused a new output under `docs/runs`.
- Whitespace check: `git diff --check` passed.
- Clean-export procedure from §5.1: archive created without historical run files, lockfile installation passed, original company runner's `--dry --rounds 6` completed six rounds. This verifies the setup command in a separate source export; it still makes no paid calls.
