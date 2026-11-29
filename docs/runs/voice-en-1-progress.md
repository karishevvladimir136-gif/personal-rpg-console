# VOICE_EN_1 — progress (resume notes)

Branch `claude/voice-en-1` from `origin/claude/app-audit-1b` (6aeec95c). Spec: `docs/stages/VOICE_EN_1.md` on
`origin/claude/handoff` (with amendment 1). Report: `docs/runs/voice-en-1-report.md`. Ledger: `docs/runs/voice-en-1-ledger.json`.
Synthetic passages only in the repo; the smoke (part 7) is the only paid call, ≤ $8, OpenRouter, key from the environment.

| Part | State | Commit |
| --- | --- | --- |
| 1 · `VOICE_LAYER_EN` (600 est. tokens) and `VOICE_REMINDER_EN` (100) in `dm-loop/voice.ts`; English campaigns get them in layer 1 / the last block, both roles | done; `tests/voice-en-1.test.mjs` §1, old «English gets nothing» assertions updated | (this commit) |
