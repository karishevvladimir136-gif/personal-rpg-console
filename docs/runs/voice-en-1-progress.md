# VOICE_EN_1 — progress (resume notes)

Branch `claude/voice-en-1` from `origin/claude/app-audit-1b` (6aeec95c). Spec: `docs/stages/VOICE_EN_1.md` on
`origin/claude/handoff` (with amendment 1). Report: `docs/runs/voice-en-1-report.md`. Ledger: `docs/runs/voice-en-1-ledger.json`.
Synthetic passages only in the repo; the smoke (part 7) is the only paid call, ≤ $8, OpenRouter, key from the environment.

| Part | State | Commit |
| --- | --- | --- |
| 1 · `VOICE_LAYER_EN` (600 est. tokens) and `VOICE_REMINDER_EN` (100) in `dm-loop/voice.ts`; English campaigns get them in layer 1 / the last block, both roles | done; `tests/voice-en-1.test.mjs` §1, old «English gets nothing» assertions updated | part-1 commit |
| 2 · want before the line — verified in both English turn shapes and in an English campaign's layer 1 (both roles); not rewritten | done; §2 | part-2 commit |
| 3 · English examples: `## kind · register: spoken \| neutral \| high`; five takes ≤ 1 high; «owner's grate» never quoted; passages not in the campaign's language left out (and reported); `VOICE_EXAMPLES_HEAD_EN`, English examples tagged by kind/register; settings copy for English campaigns; `scripts/eval/voice-bank-convert.mjs` (outside the repo only) | done; §3 (7 tests) | part-3 commit |
| 4 · English speech profiles: “…”/"…" count as dialogue in English campaigns (the ask never fired before); the English ask names register + comic stance + what they call the hero, a habit set, never-says, familiar/formal address; the profile line reads ты/вы as familiar/formal; no schema change (comic stance rides in `register`) | done; §4 (2 tests) | part-4 commit |
| 5 · English quotable check: English quotes read as lines (the check read nothing in English before); the narration's closing and body-for-feeling sentences read too; six tells (slogan, epigram, metaphor + StoryScope's meaning, neat_ending, body_for_feeling) stored with each flag; one tail line whose advice follows the tells; Russian unchanged | done; §5 (3 tests) | part-5 commit |
| 6 · English metrics (`voice-metrics.mjs --lang auto\|ru\|en`): contractions, incomplete speech, short paragraphs, simile markers, flags by tell (theme-stated, neat ending, body for feeling) + theme markers, tennis, repeated phrases per character, an over-used-phrase list (EQ-Bench's idea, the session's list), LAMP markers, -ly adverbs, register drift per character, 5-gram overlap with `--examples-file`, `--reference` rows for the bank and the grates (phrases hidden) | done; §6 (3 tests) | part-6 commit |
| 7 · `replay.mjs --lang`, `synthetic.mjs --lang en --examples-out`, ledger `voiceen1`; fake bench (349/351, the 2 failed checks are `10-tool-cap`, failing the same on the base); the paid smoke (8/8 turns committed, $2.15 of $8); `docs/REPLAY_EN_PROMPT.md`; report draft | done | part-7 commit |
| Closing · final checks (typecheck, zero-warning lint, build, full suite 3 105/3 132 pass, 0 fail, 27 skipped), report with both texts, DEV_STATUS | done | (this commit) |
