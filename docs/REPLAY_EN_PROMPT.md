# Message for the local Claude session: load the English bank, replay «Envoy of Luck» with four voice variants

Send to the local session on the owner's laptop (the one that runs the sandbox), after VOICE_EN_1 (branch
`claude/voice-en-1`; the report is `docs/runs/voice-en-1-report.md`). Before sending it, the owner saves his
project file `голос/отрывки_en.md` (the English bank: the passages, his picks and his grates) as
`<exports>\voice\otryvki_en.md` — **outside the repository** (the repo is public: the bank never goes into git, a log, a
fixture or a sample).

```
Owner request: update my sandbox to VOICE_EN_1, convert and load my English passage bank into «Voice samples» of my
English campaign, then replay eight turns of «Envoy of Luck» blind with four voice variants for the planner. Talk to me
in RUSSIAN, briefly.

Hard rules: sandbox only (the Supabase project «personal-rpg-console-sandbox», ports 4432x; the sandbox app on :3100) —
never my real project and never port 3000; never print, log or commit a key; nothing to main; paid calls only within the
budget below. My bank, my picks, my grates and the samples hold my campaign's text and other authors' passages, and the
repo is public: never commit or push the bank, the converted files or the samples; never paste a passage into a
message, a log or a test. Report counts, never text.

1. Update the sandbox. In the checkout the sandbox runs from: fetch, check out origin/claude/voice-en-1, pnpm install.
   This stage adds no migration. Restart the sandbox app on :3100. Then run (Node 24)
     node --test tests/voice-en-1.test.mjs tests/voice-stage.test.mjs
   and tell me they pass (a failure that is only Windows line endings — CRLF — is the known environment difference; say
   which test). Check and tell me: Settings of my English campaign → «Voice samples» shows the English format text
   («## kind · register: spoken | neutral | high», «owner's grate» never shown to the DM).

2. Convert the bank (the project file has `## N. kind` + a source line + the passage; the script drops the numbers and
   the source lines, keeps `## kind · register: …`, puts `---` between passages, and splits my grates off):
     node --experimental-transform-types scripts/eval/voice-bank-convert.mjs --in <exports>\voice\otryvki_en.md --out <exports>\voice\bank-en.md --grates-out <exports>\voice\grates-en.md
   Tell me only the counts it prints (entries, bank passages, grates, kinds, registers, characters). If it says an
   unknown register tag was ignored, or the re-parsed count differs, stop and tell me; do not edit my file yourself.
   If my file has no source lines, run it again with --no-source-line.

3. Load the bank. Campaign: the English campaign I played the «Envoy of Luck» session in (FIX_S4_TABLE, 2026-10-23,
   22:45–00:25); if more than one English campaign could be it, ask me which. POST
   http://127.0.0.1:3100/api/campaigns/<id>/dossier with {"action":"voice_save","scope":"campaign","samples":<the text of
   bank-en.md>} (never the grates file). Leave «Samples in the DM's prompt» on «Off» (the replays set their own variant;
   my live play keeps today's prompt until I choose). Check with GET …/dossier?view=voice that the campaign's samples
   are there (report the length only).

4. The eight turns. GET http://127.0.0.1:3100/api/campaigns/<id>/snapshots lists the session's turns. Propose eight that
   carry the most speech of other people, spread over the hour (the opening; Mags; the Low Lantern; the gloved woman's
   two scenes; the rest by the most quoted lines), list them to me as turn number + the first six words of my input,
   and wait for my OK once. Do not start a paid run before it.

5. Money. These replays are approved by me for up to $10 in total: in docs/runs/voice-en-1-ledger.json raise capUsd to
   (what the ledger's entries already spent, rounded up to the dollar) + 10 before the first paid run (commit only that
   file, or leave it uncommitted). Before each run set its --budget-usd to the smaller of $5 and what is left of the $10
   after the runs before it; if that is under $3, stop and ask me. A run's budget is its ceiling, not its cost: the
   cloud smoke spent about $0.15–0.30 a turn, so a run of eight turns should cost about $2–3. The tool reserves the
   worst case of each request before sending it (about $1.65 for a short history, more for a long one), so a run's
   budget must stay a few dollars above what it will spend, or it stops early on its own guard.

6. The four runs — the same eight turns, the campaign's own DM («live»), one voice variant each, <B> the budget of step
   5; the bank is read at run time from outside the repo and never copied into the samples (only its passage count is
   recorded):
     node --experimental-transform-types scripts/eval/real-replay/replay.mjs --base http://127.0.0.1:3100 --campaign <id> --turns <the eight> --variants live --lang en --voice off   --budget-usd <B> --ledger voiceen1 --out docs/samples/real-replay/envoy-voice-off
     node --experimental-transform-types scripts/eval/real-replay/replay.mjs --base http://127.0.0.1:3100 --campaign <id> --turns <the eight> --variants live --lang en --voice layer --budget-usd <B> --ledger voiceen1 --out docs/samples/real-replay/envoy-voice-layer
     node --experimental-transform-types scripts/eval/real-replay/replay.mjs --base http://127.0.0.1:3100 --campaign <id> --turns <the eight> --variants live --lang en --voice five  --examples-file <exports>\voice\bank-en.md --budget-usd <B> --ledger voiceen1 --out docs/samples/real-replay/envoy-voice-five
     node --experimental-transform-types scripts/eval/real-replay/replay.mjs --base http://127.0.0.1:3100 --campaign <id> --turns <the eight> --variants live --lang en --voice all   --examples-file <exports>\voice\bank-en.md --budget-usd <B> --ledger voiceen1 --out docs/samples/real-replay/envoy-voice-all
   --lang en refuses a Russian turn (nothing is played). The «all» run's first turn writes the whole bank into the
   one-hour cache (dearer once, then almost free). If a run stops on its budget, say which turns it completed and do not
   restart it without asking me.

7. The metrics, once over the four folders, with the bank for the copying measure and the bank and the grates as
   baseline rows (their phrases are never printed):
     node --experimental-transform-types scripts/eval/voice-metrics.mjs docs/samples/real-replay/envoy-voice-off docs/samples/real-replay/envoy-voice-layer docs/samples/real-replay/envoy-voice-five docs/samples/real-replay/envoy-voice-all --lang en --examples-file <exports>\voice\bank-en.md --reference <exports>\voice\bank-en.md --reference <exports>\voice\grates-en.md
   Save the table as <exports>\replay-en\metrics.md (outside the repo).

8. Pack. Zip the four folders docs/samples/real-replay/envoy-voice-* with the runs' records
   (docs/runs/real-replay-<time>.jsonl of each run) and metrics.md into <exports>\replay-en\samples.zip (create the
   folder; it is outside the repo). Not the bank, not the grates. Delete nothing; do not commit or push the samples.
   Then tell me in Russian: which turns were used, the cost of each run and the total, any turn that failed or was
   refused, the metrics in one glance (which variant has more contractions, less tennis, fewer quotable and
   StoryScope flags, less register drift, and how much «all» copied from the bank), and where the zip is — I will
   attach it to the planner's chat. The planner builds the blind page: prose and dialogue judged apart, a 1–5 «people
   talk like people» rating per scene for me and, if I wish, my colleague; beside each scene my preferences as the
   planner reads them from my picks and grates, for me to edit.
```
