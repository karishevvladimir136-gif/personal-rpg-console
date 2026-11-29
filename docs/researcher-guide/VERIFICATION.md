# Handoff Verification

## Release re-audit: clean recipient installation

The public ZIP at release commit `5d88747e302219f788b1a5d51e4de20829c2ce81` was downloaded over HTTPS into a new directory. Its SHA-256 (`43951cd02eaa24b57e19f0e5664422c4a405988c617593ad14f1107e53d65c16`) and all 1,604 payload files matched. The broader eight-file harness suite exposed **two missing-data failures**: replication tests need three historical JSON records that the original compact export omitted. Those exact committed records are now included; no historical evidence was altered.

The handoff now has `pnpm check:researcher`: dependency/integrity preflight, nine focused test files, company smoke and solo smoke. It checks committed turns, error records, expected termination, complete relay views and scripted acceptance readings, and rejects a damaged archive. The ZIP provides researcher-specific package scripts and README; original application versions are retained in `docs/researcher-guide/APP_PACKAGE.json` and `APP_README.md`.

The [expanded source suite](verification/expanded-tests.txt) passed **112 tests**, including four new failure-path tests. A separate Python packaging regression verifies committed-only export, payload hashes, exclusion of local credentials/unselected files, preservation of the original app metadata, refusal to overwrite an existing ZIP, and rejection of symlinks. Python is only needed to build/test a package, not run one. [Company](verification/strict-company.json) and [solo](verification/strict-solo.json) smoke passed with the stricter checks. Out-of-game question turns do not have action-only ledger fields; the validator preserves that schema distinction.

Application typecheck, lint and production build passed on the audit source. These compile/static checks do not establish browser behavior. The final portable release is exercised again after packaging; its evidence is recorded below. Independent [OpenWorld](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/codex/researcher-harness-guide-2026-11-28/docs/harnesses/openworld/VERIFICATION.md) and [TOWN](https://github.com/karishevvladimir136-gif/personal-rpg-console/blob/codex/researcher-harness-guide-2026-11-28/docs/harnesses/town/VERIFICATION.md) checks have separate records.

**Full application suite:** 3,111 tests, **3,084 passed**, **0 failed**, **27 skipped**, exit 0, approximately 13 minutes. Command: `node --test --test-concurrency=6 tests/*.test.mjs` (the same file set as `pnpm test`, with bounded parallelism). The 200-turn production scenario passed its bounded-context, committed-state, continuity and exact-replay checks. Skipped cases require their separately configured integration targets; they are listed individually in the evidence and are not counted as passes. No paid calls were made.

[Application test names, skips and summary](verification/application-tests.txt) · [machine-readable result](verification/application-summary.json) · [source comparison](verification/source-match.json). All 1,551 checked runtime/test/package files match source commit `49de37878826149bf4ae258351e54e581bafcc1e`; the audit worktree's earlier Git HEAD and documentation edits do not change those bytes. Typecheck, full lint and production build each exited 0. Actual browser/HTTP integration remains outside the passed checks.

The release was [downloaded again from its immutable GitHub URL](verification/published-download.json) and matched the tested ZIP byte for byte and every payload hash.

The older records below remain as execution history; their narrower verification scope does not override the new audit.

---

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
- Full browser/UI behavior, deployment, the entire application test suite, application typecheck/build and other independent harnesses were outside this handoff's verification scope. The change adds documentation and a launcher around existing tested runners; it does not rebuild application features.
- Linux execution was tested. macOS/WSL commands are supplied as compatible shell instructions, without a claim of testing those hosts.

## Release checks

- Local Markdown links: passed for the four handoff documents.
- Both copied specifications: exact Git blob hash matches to their recorded source revisions.
- Existing-output guard: correctly refused a folder containing an earlier smoke result.
- Archive-path guard: correctly refused a new output under `docs/runs`.
- Whitespace check: `git diff --check` passed.
- Clean-export procedure from §5.1: archive created without historical run files, lockfile installation passed, original company runner's `--dry --rounds 6` completed six rounds. This verifies the setup command in a separate source export; it still makes no paid calls.

## Compact ZIP verification (same day)

Source revision `7b4ae0432377796985c4efc9eef8fb5ff6fc8557` extends the launcher to accept a source export's `SOURCE_COMMIT.txt` and adds the standard-library Python package builder. No application logic or experiment prompts changed.

That revision was committed locally for the archive test. Its published equivalent is `977e835e65725fa6e4c04eb19a05f1ea7879d80a`; both have the identical Git tree `d3cfe0b38da4e04bf49904b1f70c1d3b1e8b850a` (the complete source snapshot). The original execution manifests retain the local commit they actually ran. Publication changed commit metadata, not source bytes.

- Built a compact source ZIP: 1,592 files including the manifest, 5,792,551 bytes before optional examples/PDF.
- Extracted it into a new directory and verified every payload SHA-256 against `PACKAGE_MANIFEST.json`.
- Installed dependencies with the frozen lockfile in the extracted directory.
- Ran company and solo smoke with a failing `git` stub first on `PATH`; neither invoked Git.
- Company: six rounds, three seats; solo: two sessions of three turns. Both passed with zero billed cost.
- [Archive company manifest](verification/archive-company.json) and [archive solo manifest](verification/archive-solo.json) record the exact code revision, runtime and source-export provenance.
- Extended runner SHA-256: `0e0263322fbf0c2fc0aefc5b6e98347f7c0618ccc43824baa9635a2af33d4d38`.
- Targeted JavaScript lint, syntax check and Python compilation passed.
- Missing `SOURCE_COMMIT.txt` was refused with a clear error. Attempting to reuse a package output path failed without changing the existing ZIP.

The subsequent documentation-only revision retains these execution records. The delivered package may attach their scripted text example and the separate two-page lab brief; those additions are listed and hashed as generated extras. Frozen example database bytes are omitted. The package requires Node/pnpm and access to the package registry for installation; it is not a bundled runtime or browser-app distribution.

## Additional AI DM lineage: PARTY_2

A separate clean worktree at `8bde5a8a48cf8f85dcc0fed99156c823e6f9f2fa` passed [nine stage tests](verification/party2-tests.txt). `node --experimental-transform-types scripts/game-party-2/run.mjs --dry --rounds 6` completed [both six-round tables](verification/party2-dry.txt), S1-none and S2-high, with zero refined leaks and $0 actual cost. This extends the audit beyond the portable kit; PARTY_2 is not silently merged into its runtime. Live calls were not made.

## Final portable release check

The 7,001,743-byte archive exports published source `49de37878826149bf4ae258351e54e581bafcc1e`. SHA-256: `09ed76858160eb308d8951b4387ed322917d231de93a37db791aa037c74285e9`.

It was extracted into a new directory, installed with `pnpm install --frozen-lockfile`, and run with `pnpm check:researcher`. **Exit 0: all 1,617 payload files verified, 112 tests passed, company six rounds/three seats, solo two sessions/three turns each.** No API keys or paid calls. [Complete output](verification/portable-check.txt), [company manifest](verification/portable-company.json), [solo manifest](verification/portable-solo.json). Five reader-facing Markdown documents were checked for broken local links: none.

The source ZIP is intentionally fixed at the source commit above. Later release commits publish the binary and its verification records without altering that payload. The verification page online is the current release record.
