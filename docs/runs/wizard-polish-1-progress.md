# WIZARD_POLISH_1 — progress

Branch `claude/wizard-polish-1` from `origin/claude/play-3` at 26d79826 (MERGE_ROUND_1 Part 1). Later play-3 commits are
not merged here; the planner merges after.

- **Setup** — Node 24, `pnpm install`; every process runs through a wrapper that removes `APP_*` and `*_KEY` (and the AWS
  pair). Baseline on 26d79826: typecheck 0 errors, lint 0 warnings.
- **Part 1 (the wizard) — done.** Items 1–5. Headless walk `scripts/wizard-polish-1/wizard-check.mjs`: 26/26 on the dev
  server. Tests `tests/wizard-polish-1-wizard.test.mjs` 6/6; three older source-pinning tests updated to the new shape.
