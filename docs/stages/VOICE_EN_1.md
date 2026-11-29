# VOICE_EN_1 — the English voice layer, written natively, with a bank and a blind test

Owner (2026-11-28 20:22 LA): his colleague will play in English — «изучи всё, что есть по тому, чтобы язык был наиболее
живым именно на английском, и соберём отрывки». The record: `docs/stages/VOICE.md` built the Russian voice (layer,
reminder, want-before-the-line, «Образцы голоса» with `five` / `all`, speech profiles, the quotable-line check, the
metrics, the replay tool); `src/lib/gameplay/dm-loop/voice.ts` has `VOICE_LAYER_RU` and `VOICE_REMINDER_RU` only — **an
English campaign gets neither** (the test says so). The English arm was named «the control» on 2026-10-16 and never built.
This stage builds it. Astra (2026-11-28, relayed): natural English may be literary, old or epic; what matters is that the
speech fits the character and the situation; tag examples by scene function. Taken, with one guard: high register is the
drift the model takes most readily, so it is tagged and tied to the speaker, never the default.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Opus 5.5, ultracode off**), branch **`claude/voice-en-1` from
`origin/claude/app-audit-1b`** (6aeec95c; PLAY_PACKAGE_1 runs in parallel on its own branch — do not depend on it). Report
`docs/runs/voice-en-1-report.md`; progress in `docs/runs/voice-en-1-progress.md`; ledger `docs/runs/voice-en-1-ledger.json`.
English, briefly. Nothing to `main`. Paid calls within **$8**, only the smoke in part 7, only via OpenRouter pinned
(`ANTHROPIC_PROVIDER=openrouter`), key from the cloud environment, `.env.local` never written. **No passage of the owner's
banks and no other author's text enters the repository, a log, a fixture or a test** — the English bank lives in the
owner's private project file `голос/отрывки_en.md` (19 public-domain passages, cut 2026-11-28) and reaches the sandbox's
«Voice samples» only through his local session; tests use synthetic placeholder passages the session writes and marks.

## The build, in order (commit and push after each part)
1. **`VOICE_LAYER_EN`** (400–600 tokens) and **`VOICE_REMINDER_EN`** (≤ 120 tokens), written in English as prose — not a
   list, not a translation of the Russian. What they carry, each as «what to do and why»:
   - People speak to get something from the one in front of them, not to be quoted; before a line, decide what this
     person wants from the hero right now; the line serves that want.
   - Speaking is not answering: a living person does not cover every point in order; they catch one thing, let the rest
     go, interrupt, answer with a question, say nothing. Lines shorter than feels safe; a gesture, a pause, a thing in
     the hands between them. Two people do not tell each other what both know and do not name their feelings aloud.
   - **Spoken English lives on contractions, fragments, tag questions, interruption and the word left out**; one accent
     per mouth (no British and American in the same sentence); dialect as a few marks, never phonetic spelling.
   - Prices, terms and risks go into narration, not into mouths: a person talks, they do not explain the game.
   - **Register belongs to the speaker:** an innkeeper, an old king and a narrator do not sound alike; a high or archaic
     register is one character's and stays with them; nobody else inherits it; the narrator's own voice stays plain.
   - In anger a person names the grievance in their own words — who did what, who answers for it — not an epigram.
     Test every line: would a living person say this aloud, to the face, in that second? A character's tic or gesture at
     most once a scene.
   - Humour dry and dark, one line that turns someone's words or the situation over, literally and darkly, and nobody
     explains it; understatement over wordplay; no puns on sound.
   - **Three rules from StoryScope (LITERATURE.md, opened 11-28) that are not surface:** do not explain what the scene
     means; leave ends open — not every thread closes, not every scene resolves; where a person would simply say
     «she was afraid», say it, rather than a tightening chest and a cold sweat every time.
   - The Le Guin test, in the layer's own words: if a line could be said unchanged in a suburb today, it is not this
     world's line; if it could only be said on a stage, it is not a person's line.
   Print both texts in full in the report; the owner approves the wording.
2. **Want before the line** — already in both turn shapes for both languages (VOICE part 2); verify, do not rewrite.
3. **Examples that work, in English:** the examples head (`VOICE_EXAMPLES_HEAD`) gets an English twin; the passage
   format gains an optional **register tag** beside the kind (`## kind · register: spoken | neutral | high`), read by the
   `five` picker so that at most one of the five is `high`; the samples store and the settings screen's copy in English
   for English campaigns. The owner's bank format (the project file: `## N. kind` + a source line + the text) is converted
   by the owner's local session as REPLAY_2 did (drop source lines, keep `## kind`, `---` between) — give that conversion
   a documented script that reads a file **outside the repo** and writes to a path outside the repo.
4. **Speech profiles in English:** the DM drafts a profile the first time a named person speaks (register, sentence
   length, a habit set, address, comic stance, what they never say); the profiles of those present travel in the last
   layer next to the reminder, as in Russian.
5. **The quotable-line check in English:** the cheap model (Haiku 5.5 via OpenRouter) reads NPC lines after a committed
   turn and flags slogans, symmetric epigrams, metaphors standing in for a motive, **and the three StoryScope tells**
   (a line that states the scene's meaning; a neat closing beat; a bodily-sensation substitute for a named feeling); one
   flag into the next turn's tail, nothing otherwise; asynchronous; flags logged per turn.
6. **Metrics for English** (`scripts/eval/lib/voice-metrics.mjs` gains an `en` mode): contraction rate in NPC lines,
   share of incomplete sentences, share of ≤ 5-word paragraphs, metaphor density, quotable-line flags, repeated phrases
   per character, «tennis» share, the EQ-Bench over-used-phrase list and the LAMP categories as markers (cliché,
   redundant exposition, purple prose, awkward phrasing), **register drift** (share of NPC lines in `high` register by a
   simple lexical marker list, per character), theme-stated and neat-ending flags. A script prints them per variant.
7. **Proof and smoke.** Tests for each part with synthetic passages; the fake bench; the replay tool's `--voice
   off|layer|five|all` already exists — add `--lang en`; **one paid smoke** on a synthetic English campaign (two turns ×
   four voice variants, Opus 5.5 via OpenRouter, ≤ $8) with the metrics on it. Then **`docs/REPLAY_EN_PROMPT.md`** for
   the owner's local session: load the English bank into the sandbox's «Voice samples» from his file outside the repo,
   replay eight key turns of his English session («Envoy of Luck», FIX_S4_TABLE, 2026-10-23) with four voice variants,
   budget $10, zip outside the repo — the planner builds the blind page (prose and dialogue judged apart; a 1–5 «people
   talk like people» rating per scene; the owner and, if he wishes, his colleague as raters).

## What the report holds
The two texts in full; what changed part by part with its proof; the smoke's metrics per variant and its cost; the
sizes (cached layer per mode, cost per turn); «Needs the owner» (the wording; whether `high` should ever be in the five;
anything the English bank's kinds do not cover).

## What we expect (recorded, not scored)
Planner: the layer alone moves contraction rate and tennis share more than the five passages do; the `all` mode copies
phrases (measure n-gram overlap, report); the StoryScope flags fire most on scene endings; the Le Guin test is the line
the owner edits first. Owner: «люди говорят как люди» ≥ 4 in at least 6 of 8 scenes is the bar for English, as for Russian.

## Launch prompt
«Read `docs/stages/VOICE_EN_1.md` to the end, `docs/stages/VOICE.md` («The build» and the research), `docs/runs/voice-report.md`
on `origin/claude/voice`, and `src/lib/gameplay/dm-loop/voice.ts` on the base. Branch `claude/voice-en-1` from
`origin/claude/app-audit-1b`. Build parts 1–7 in order, commit and push after each; synthetic passages only in the repo;
the smoke is the only paid call, ≤ $8, OpenRouter pinned, key from the environment, never `.env.local`. Write the report
with both texts in full and `docs/REPLAY_EN_PROMPT.md`. Nothing to main. English, briefly.»

## Amendment 1 (2026-11-28 23:16 LA, Astra's note relayed by the owner) — the owner's picks as a kind
Astra: take the English prose the owner already likes — including turns written by Astra as DM in his app — as the sample of his
taste; collect a few passages he liked and a few that grated, and state the preferences they show (rhythm, how much is explained,
dialogue, metaphor, what is left unsaid); pick examples per scene; verify the narrative-level habits too (scene repetition, rushing
to a neat ending). Taken: (a) the bank gains a kind **«owner's pick»** — model-written passages he marked as good, tagged like the
rest, never in the repo, loaded by his local session with the bank; and **«owner's grate»** — passages he marked as bad, used only by
the metrics and the blind page as negatives, never shown to the DM as examples; (b) the blind page shows, beside each scene's four
variants, the owner's stated preferences inferred from his picks (the PROSE shape, by hand — the planner writes them from his marks,
the owner edits); (c) the StoryScope flags already cover the narrative habits. Not taken: fine-tuning (Opus cannot be; the
copyrighted-books paper's result is the ceiling we cannot reach, LITERATURE.md). The four papers are opened and quoted in LITERATURE.md.
