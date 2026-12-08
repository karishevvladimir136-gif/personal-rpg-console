# WIZARD_POLISH_1 — progress

Branch `claude/wizard-polish-1` from `origin/claude/play-3` at 26d79826 (MERGE_ROUND_1 Part 1). Later play-3 commits are
not merged here; the planner merges after.

- **Setup** — Node 24, `pnpm install`; every process runs through a wrapper that removes `APP_*` and `*_KEY` (and the AWS
  pair). Baseline on 26d79826: typecheck 0 errors, lint 0 warnings.
- **Part 1 (the wizard) — done.** Items 1–5. Headless walk `scripts/wizard-polish-1/wizard-check.mjs`: 26/26 on the dev
  server. Tests `tests/wizard-polish-1-wizard.test.mjs` 6/6; three older source-pinning tests updated to the new shape.
- **Part 2 (sheet and inventory) — done.** Items 6–10 ($0). Prepared-spells guard (hero sheet, spells tab, DM
  `upsert_character`) refuses the 16th with the number; item charges from text become counters; new kind `focus`
  (Main/Off hand), Head takes accessory/jewelry, goggles file as accessory with a head hint; Carried filter «Focus»;
  a one-time «Refile» chip for older records. Companion sheet: tiles wrap, «Passive perception 14» (10 + 4), subtitle
  «Fighter, 7th level». Spell card spans the panel; each field one line. New additive migration
  `202612090201_wizard_polish_1_focus.sql`. Tests `tests/wizard-polish-1-sheet.test.mjs` 12/12; related set 250/250;
  wizard walk 27/27 (adds the 16th-tick check). Preview `/preview/wizard-polish-1/{sheet,doll,companion,spells,journal}`.
- **Part 3 (the ribbon) — done.** Item 11 ($0). Every line of speech carries its speaker's face chip — any person on
  record (companion, NPC, the hero), the portrait or the initials disc — first in the line, the names still linked; the
  classic screen now reads the names too, and the opening goes through the same text. Speaker detection: any word of
  the name past a title («Sergeant Doyle» → «Doyle»), a name after «at/to/к…» is not the speaker, a line led by «she/he»
  is the one named before, a bare reply after another line gets no guess. Tests `tests/wizard-polish-1-face.test.mjs`
  4/4; headless `scripts/wizard-polish-1/face-chip-check.mjs` 17/17 in 2D, hybrid, classic, story.
- **Part 4 (the journal's first page) — done.** Items 12–13. Paid: $0.862 of the $1 part budget (ledger
  `docs/runs/wizard-polish-1/ledger.jsonl`, OpenRouter pinned to Anthropic, no fallbacks).
  - Item 12: on the opening's commit the server asks Haiku 5.5 once (after the response) over the hero's sheet, the
    premise and the opening, and writes one open quest + up to 6 leads through the new additive SQL action
    «opening.journal» (migration `202612090202_wizard_polish_1_journal_seed.sql`), every entry pinned (so «Unpin»),
    once per campaign. Proof `scripts/wizard-polish-1/journal-seed-proof.mjs`: run 1 (2 calls, $0.00067) wrote the
    page but slipped (a lead repeating the quest, «its contents are not yet known to him», invented «watchers», he/you
    mixed); the prompt was tightened; run 2 (2 calls, $0.00056) clean — `journal-seed-{saltreach,yard}.json`.
  - Item 13: one real-DM turn (Opus 5.5, high) after a scripted turn whose prose shows «O.H.P.» chalked on a crate —
    **missed** ($0.442; the mark went to private notes only; `lead-turn-run1-missed.json`). Fix: the layer-1 line for
    leads in MAP_RECORDS (+ RU twin), shared by the single DM and the bookkeeper. Re-run ($0.418): thread
    **«O.H.P.» on the Crates** written in the same turn (`lead-turn.json`). Tests `tests/wizard-polish-1-journal.test.mjs` 6/6.
- **Part 5 (proof) — done.** On c1e3f468: typecheck 0 errors, lint 0 warnings, build ok, full suite 3,411 passed, 0 failed,
  28 skipped (3,439). Headless: wizard walk 27/27, sheet and inventory 15/15, face chip 17/17. Screenshots at 2x in
  `docs/runs/wizard-polish-1/`. Two names matching the owner's game record were replaced (Abel Thorne, Brenna Holt).
  Report `docs/runs/wizard-polish-1-report.md`. Stopped: the «Needs the owner» list is for the planner's room.
