# Download the AI DM Researcher Kit

[Download AI_DM_Researcher_Kit.zip](https://github.com/karishevvladimir136-gif/personal-rpg-console/raw/refs/heads/codex/researcher-harness-guide-2026-11-28/releases/researcher-kit/AI_DM_Researcher_Kit.zip)

**Size:** 5,896,547 bytes (5.9 MB). **Source:** `63fd7f49f25d299d6857ecc1c4e930f43c209f0f`.

This package covers **AI DM only**.

The ZIP contains the headless research runtime, database migrations, fixtures, campaign inputs, complete guide,
experiment template, source/hash manifest, a two-page English lab brief and a scripted company-run example.
The example's manifest identifies its own tested source revision. The frozen example database and the historical
corpus are excluded; running the smoke builds a new local world. No credentials or installed dependencies are included.

1. Unzip the file and enter `AI_DM_Researcher_Kit`.
2. Install Node.js 24.22.3 and pnpm 11.25.0 (tested on Linux).
3. Run:

```sh
pnpm install --frozen-lockfile
node --experimental-transform-types scripts/researcher-smoke.mjs
```

The smoke is free and scripted. Git is not required. Look for `PASS`, then open the new `verification.json`
and `multi-hero-1-rounds.html` under `artifacts/researcher-smoke/`.

Read `START_HERE.txt` in the archive for orientation, and `AI_DM_Lab_Brief_EN.pdf` for the short lab introduction.
The full guide explains live model runs, configuration, costs and evidence interpretation.

Integrity: the adjacent [SHA256SUMS](SHA256SUMS) covers the ZIP; `PACKAGE_MANIFEST.json` inside covers every other payload file.
The source archive and final example/brief attachments were checked against these hashes before publication.

Rebuilding the same source package (with optional local attachments):

```sh
python3 scripts/package-researcher.py --ref 63fd7f49f25d299d6857ecc1c4e930f43c209f0f --output artifacts/new-kit.zip --example-dir PATH_TO_SCRIPTED_COMPANY_RESULT --brief PATH_TO_LAB_BRIEF_PDF
```

Omit the final two options to build the committed source/docs without generated attachments.
