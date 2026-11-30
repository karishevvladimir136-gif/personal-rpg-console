# VOICE_EN_1 — the English voice layer: owner report

Branch `claude/voice-en-1` from `origin/claude/app-audit-1b` (6aeec95c). Spec: `docs/stages/VOICE_EN_1.md` «The build» on
`origin/claude/handoff`, with amendment 1 (the owner's picks and grates). Nothing went to `main`. Resume notes:
`docs/runs/voice-en-1-progress.md`; money: `docs/runs/voice-en-1-ledger.json` / `.md`. **No passage of the owner's banks
and no other author's text entered the repository, a log, a fixture or a test**: every passage in the tests and in the
paid smoke is a synthetic placeholder written by this session and marked as such. The smoke went through OpenRouter
(`ANTHROPIC_PROVIDER=openrouter`), with the key read from the cloud environment; `.env.local` was never written.

## In one paragraph

English campaigns now get a voice layer of their own, written in English (not translated), and a short reminder next to
your input — before this stage they got neither. «Voice samples» understand a register tag (`## kind · register: spoken |
neutral | high`); «Five» never takes more than one high-register passage; your **grates** are never shown to the DM;
a passage in the other language never reaches the prompt (a campaign without samples of its own uses the account
default, so if that holds your Russian bank, an English campaign would otherwise have quoted Russian passages). A script converts your project file into that format, reading and
writing outside the repo. Speech profiles now work in English (before, English dialogue in quotes was never noticed, so
the DM was never asked for a profile). The quotable-line check now reads English (it read nothing in English before) and
adds StoryScope's three tells: a line that states the scene's meaning, a neat closing beat, a body sensation instead of
a named feeling. The metrics have an English mode. The replay takes `--lang en`. One paid smoke ran on a synthetic
English campaign: see «The smoke» and «Money».

## The two texts (part 1) — please read and approve the wording

**The voice layer** (`VOICE_LAYER_EN`; 2 393 characters, 444 words; 600 tokens by the repo's estimator, about 748 as
Opus counted it in the smoke's cache). It sits in the cached layer 1 right after the turn shape, for English campaigns,
for the single DM and for the writer alike:

> Voice. People speak to get something from the person in front of them, not to be quoted. Before anyone speaks, decide what they want from the hero right now — to refuse, to haggle, to find out, to be rid of them — and let the line work for it.
>
> Speaking is not answering. A living person doesn't take every point in order and in whole sentences: they catch one thing, let the rest go by, cut in, answer a question with a question, or say nothing. Keep lines shorter than feels safe; put a gesture, a pause or the thing in their hands between them. Two people don't tell each other what both know, and they don't name their feelings aloud; it shows in what they do.
>
> Spoken English lives on contractions, fragments, tag questions, the interruption and the word left out. One accent per mouth, kept — never British and American in one sentence. Dialect is a few marks of word and grammar, never phonetic spelling.
>
> Prices, terms and risks go into the narration, not into anyone's mouth: a person talks; they don't explain the game.
>
> Register belongs to the speaker. An innkeeper, an old king and the narrator don't sound alike. A high or archaic register is one character's and stays with them; nobody else picks it up, and the narrator's voice stays plain.
>
> In anger a person names the grievance in their own words — who did what, and who answers for it — not an epigram. A speech stops when they've said what they wanted, not on a maxim. Test every line: would a living person say this aloud, to someone's face, in that second? A character's pet word or gesture comes at most once a scene.
>
> Humour is dry and dark and comes out of the character: one plain line that takes the situation literally and darkly — death, debt, drowning and stupidity are fair game — and nobody explains it. Understatement over wordplay; no puns on sound, no quip on what the other person just said, one joke a scene at most. When the hero says something wild, the other asks it back; the hero can back off or insist.
>
> Don't explain what a scene means; the player can see it. Leave ends open: not every thread closes, not every scene resolves. Where a person would simply say she was afraid, say she was afraid, instead of a tight chest and a cold sweat every time.
>
> Last test: if a line could be said unchanged in a suburb today, it isn't this world's line; if it could only be said on a stage, it isn't a person's.

**The reminder** (`VOICE_REMINDER_EN`; 400 characters; 100 tokens by the estimator — the stage asked for ≤ 120). It closes
the last, uncached block next to your input, after the speech profiles of the people in the scene:

> Before a line: what does this person want from the hero right now? They speak to get it. Don't answer every point in order; catch one, let the rest go. Contractions and fragments; one accent per mouth. Prices and terms go into the narration, not into lines. A high register stays with its one speaker; the narrator stays plain. Would a living person say this aloud, to someone's face, in that second?

**The English examples head** (part 3; it opens «Voice samples» in an English campaign's prompt, before the passages):

> Voice samples (passages of prose the player likes, each tagged with its kind of scene and, where known, its register; learn their tone, rhythm and how people talk in them, never their plots or names; a register="high" passage shows one speaker's high register — it stays with that kind of speaker and never becomes the narrator's or anyone else's):

Two choices I made that you may want to change (see «Needs the owner»): the humour paragraph keeps **your fix-run B4 rule**
(no quip on another's word, a joke at most once a scene, from character) where the stage's draft said «one line that
turns someone's words over»; and the layer keeps **your «Э?» re-ask** from the Russian layer («the other asks it back;
the hero can back off or insist»), which the stage's list did not name.

## What changed, part by part, and how it is proved

All tests below are in `tests/voice-en-1.test.mjs` (19 tests, synthetic passages only) unless named otherwise.

**1 · The layer and the reminder** (`src/lib/gameplay/dm-loop/voice.ts`). An English campaign gets `VOICE_LAYER_EN` in
the cached layer 1 after the turn shape and before the language line, and `VOICE_REMINDER_EN` at the very end of the last
block, for the DM and for the writer; the replay's «off» leaves both out; Russian campaigns are unchanged. Proof: §1 (the
size, prose not a list, no Cyrillic, every point of the stage present as a phrase; the placement in a real English turn
for both roles). The voice stage's test «an English campaign gets neither» was updated to «gets neither of the Russian
ones».

**2 · Want before the line** — already in both English turn shapes since the voice stage; verified, not rewritten. Proof:
§2 (the sentence heads the English shape of both roles and reaches an English campaign's layer 1 before the voice prose).

**3 · Examples that work, in English.** The passage head takes an optional register tag: `## kind · register: spoken |
neutral | high` (also with `|` or `;`; an unknown register is ignored; the Russian format is untouched). «Five» takes at
most one `high` passage and stays diverse by kind and stable per session. Amendment 1: a passage of kind **«owner's
grate»** is never an example (not in «Five», not in «All»), it is only counted; **«owner's pick»** is an example like the
rest. With the campaign's language known, a passage in the other language never travels, and the dossier report says how
many were left out — needed because the account default applies to a campaign without its own samples, and it may
hold the Russian bank. An English campaign's examples open with `VOICE_EXAMPLES_HEAD_EN` and each carries its kind and register
(`<example kind="bargaining" register="spoken">`); a Russian campaign's block is byte-for-byte as before. The settings
screen's «Voice samples» text for an English campaign names the register tag, «owner's pick» and «owner's grate», and the
placeholder shows the tagged format (both UI languages; the Russian campaign's text is unchanged). The conversion:
`scripts/eval/voice-bank-convert.mjs --in <file outside the repo> --out <outside> [--grates-out <outside>]` reads the
project-file format (`## N. kind` + a source line + the passage), drops numbers and source lines, keeps `## kind ·
register: …`, separates with `---`, splits the grates into their own file, checks that the app's parser reads the
same number of passages back, refuses any path inside the repo and prints counts only. Proof: §3 (7 tests: the tag; at
most one high over eight seeds; the grate never quoted; the English head and tags; no Russian passage in an English
campaign and the reverse; in play on the fixture campaign — a Russian account default never reaches the English
campaign, five English passages, the same five on the next turn, nothing in the logs or the public state; the settings
copy; the conversion and the script's refusals).

**4 · Speech profiles in English** (`dm-loop/context.ts`). Before: the «spoke without a profile» detector knew only dash
lines and «…», so in English the DM was never asked. Now in an English campaign “…” and "…" count as dialogue; the ask
names what the stage lists — register in a line **with their comic stance** and what they call the hero, sentence length,
a habit set (one ending or gesture, three or four images from their own trade) as tics with a frequency, what they never
say, and the address (ты = familiar — a first name, «mate»; вы = formal — a title, «sir»); the writer's version points at
the ledger's people line. The profile line in the last block reads ты/вы as familiar/formal in English. No schema change:
the stored profile has no field for the comic stance, so it rides in the register line (a field of its own would need a
migration; see «Needs the owner»). Proof: §4 (asked after the first quoted line, drafted → listed next to the English
reminder, straight quotes count too; the Russian §4 test unchanged and green).

**5 · The quotable-line check in English** (`dm-loop/quotable.ts`). Before: the line reader knew only Russian dialogue, so
English turns were never checked. Now an English check reads the people's lines (curly and straight quotes, the
attribution split off, one-word fragments out), up to four narration sentences with a body-for-feeling marker (a tight
chest, a cold sweat, a dropping stomach…), and the narration's closing (its last two sentences). The cheap model (Haiku
5.5, the same door as the DM) names a **tell** per flag: slogan, epigram, metaphor, and StoryScope's meaning,
neat_ending, body_for_feeling. Still one line in the next turn's tail, only for the last committed turn; its advice follows
the tells («Don't explain what a scene means; leave the end open.»). The tell is stored with the flag in the existing
per-turn log (no migration: the row keeps the flag object). Asynchronous as before. Russian checks are unchanged.
Proof: §5 (3 tests: the reading, the request with the six tells, the parse; a fake-model call — a turn with no dialogue
still has its closing read; the stored flag with its tell and the next turn's tail on the fixture campaign).

**6 · Metrics for English** (`scripts/eval/lib/voice-metrics.mjs`, `scripts/eval/voice-metrics.mjs --lang auto|ru|en`):
contractions per 100 speech words; incomplete speech; ≤ 5-word paragraphs; simile markers; quotable flags and, by tell,
theme-stated, neat-ending and body-for-feeling flags (plus a lexical theme marker); tennis; repeated three-word phrases per
character; an over-used-phrase list **in the spirit of EQ-Bench's slop score** (my own short list — not EQ-Bench's file);
the four LAMP categories as marker lists (cliché, redundant exposition, purple prose, awkward phrasing; markers, not the
paper's annotations) and -ly adverbs; **register drift** — the share of the people's lines with a high-register marker,
overall and per character; the 5-gram overlap with the examples file (`--examples-file`, the «all» mode copying); and
`--reference <file>` (repeatable) adds rows for your bank and your grates as baselines, their phrases never printed. Both
files are read only from outside the repo. Proof: §6 (3 tests).

**7 · Proof.** `scripts/eval/real-replay/replay.mjs --lang auto|en|ru` refuses a turn of the other language before playing
anything, counts the examples file in that language (grates and other-language passages apart) and records the language;
it now also says plainly when a turn stopped on the run's own money guard (before, that showed as «network error»).
`scripts/eval/real-replay/synthetic.mjs --lang en` builds a synthetic English campaign (`synthetic-en.json`: a harbour, a
plain-speaking landlady, an old reeve who speaks in a high register so drift is measurable) and `--examples-out` writes the
smoke's synthetic seven-passage examples file outside the repo (one per kind, register-tagged, one owner's pick, one
owner's grate that must never be quoted). The stage's ledger `voiceen1` ($8). Proof: §7, the fake bench, the smoke below,
and `docs/REPLAY_EN_PROMPT.md` for your local session.

## The smoke (part 7)

`node scripts/eval/real-replay/synthetic.mjs --lang en` built the synthetic English campaign on PGlite (three scripted
turns, the state before each saved), then `replay.mjs --lang en` played the player's lines of turns 2 and 3 on variant A
(Opus 5.5, today's loop, high; via OpenRouter, served by «Claude Platform on AWS», the served model matching the request)
with each of the four voice variants — `off` (the prompt before the voice stages), `layer`, `five` and `all` with the
**synthetic** seven-passage examples file (`--examples-out`, outside the repo: six passages the DM may see — one `high` —
and one owner's grate that must never be quoted). The quotable check (Haiku 5.5, the English version of part 5) ran on
every committed turn. Records `docs/runs/real-replay-20261129-0928*.jsonl` … `-093744.jsonl`; samples
`docs/samples/real-replay/synthetic-en-voice-<variant>/` (the variant label, the language and the passage count inside,
no passage). All 8 turns committed; no leak diagnostic; 0 rejected records.

What went wrong first, at no cost of note: the first attempt at $1.50 a run sent nothing (the tool reserves the worst
case of a request, $1.65, before sending it); the second at $2 a run committed «off» and «layer» turn 2, but each turn 3
needed a second request whose $1.74 reservation no longer fitted, so the guard stopped it (one paid first request,
$0.16, was lost on «off»). I stopped the chain and re-ran those two turns alone and «five» and «all» at $3 a run. The
replay tool now says «stopped by this run's money guard» in that case instead of the loop's «network error».

| Voice variant | Turn | First word | Text done | Cost | Input tokens / cached | One-hour cache written | Narration words | Quotable flags / items read |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| off | 2 | 21.5 s | 64.0 s | $0.155 | 32 609 / 29 667 (91%) | 409 (the prefix was already warm*) | 427 | 0 / 13 |
| off | 3 (re-run alone) | 21.3 s | 68.1 s | $0.142 | 32 818 / 32 814 | – | 438 | 0 / 9 |
| layer | 2 | 31.8 s | 67.5 s | $0.398 | 33 478 / 0 | 30 824 | 309 | 0 / 10 |
| layer | 3 (re-run alone) | 42.0 s | 84.1 s | $0.188 | 33 687 / 30 824 (92%) | 90 | 382 | 0 / 12 |
| five (6 synthetic passages) | 2 | 28.5 s | 59.2 s | $0.384 | 34 420 / 0 | 31 766 | 324 | 0 / 9 |
| five | 3 | 32.5 s | 68.9 s | $0.155 | 34 629 / 31 766 (92%) | 90 | 277 | 0 / 9 |
| all (6 synthetic passages) | 2 | 26.0 s | 66.2 s | $0.402 | 34 582 / 0 | 31 928 | 379 | 0 / 12 |
| all | 3 | 31.7 s | 73.3 s | $0.163 | 34 791 / 31 928 (92%) | 90 | 360 | 0 / 9 |

\* The «off» prompt is the base English prompt; its first 29 667 tokens were already in the provider's cache when the
run began (written by an earlier request with the same prefix outside this run; I cannot tell which), so «off» turn 2 is not a cold turn and
its cost and first word are not comparable with the other variants' turn 2. Turn 3 is the fair comparison.

**The cached layer's size and the cost per turn in each mode.** The cached prefix of this turn: off **30 076** tokens
(29 667 read + 409 written), layer **30 824** (**+748**: the English layer as Opus counts it — the repo's estimator says
600), five **31 766** (+942 over layer: the English head and five short synthetic passages with their tags), all **31 928**
(+1 104 over layer: all six; the grate is not quoted). At Opus 5.5's one-hour write rate ($8 per million) the layer costs
about $0.006 once a session and the synthetic examples under $0.01; read back at $0.20 per million, the layer costs about
$0.00015 a turn. The turn's cost is its output: the cached turn 3 cost $0.14–0.19 in every mode (turn 2 of layer, five and
all paid about $0.25 for writing the 30 000-token prefix into the one-hour cache). With your real bank (19 passages, if they
are 150–400 words each as VOICE.md asks: roughly 200–550 tokens each): «Five» adds about 1 500–2 700 tokens and «All» about 4 000–10 000 (well under
the 30 000 cap) — about $0.03–0.08 once a session for «All», then about $0.002 a turn. The first word moved between 21
and 42 s across the eight turns; two turns per variant cannot separate the voice from the thinking's own spread.

**The quotable check** read 83 items (lines, closings, body-for-feeling sentences) over the eight turns for $0.0017 in all
and flagged nothing — so the StoryScope expectation (flags fire most on scene endings) is untested here: these synthetic
closings were open-ended («He doesn't show it to you. He doesn't put it away either.»). The grate's own text, measured as a
baseline row below, is what the flags and markers exist for.

**The metrics on the smoke** (`node scripts/eval/voice-metrics.mjs docs/samples/real-replay/synthetic-en-voice-* --examples-file
<examples> --reference <examples>`; two turns a variant, so direction only):

| Variant | Turns | Words | Speech lines | Contractions /100 speech words | Incomplete speech | ≤5-word paragraphs | Metaphor markers /100 words | Quotable flags (per checked turn) | Theme-stated flags · markers /1000 | Neat-ending flags | Body-for-feeling flags | Tennis | Over-used phrases /1000 | LAMP: cliché · exposition · purple · awkward /1000 | -ly adverbs /100 | High-register lines (drift) | High register by character | Repeated phrases per character | 5-gram overlap with the examples |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| all · A | 2 | 739 | 19 | 3.5 | 18% | 0% | 0.41 | 0 (0.00 over 2) | 0 · 0.0 | 0 | 0 | 0% | 0.0 | 0.0 · 0.0 · 0.0 · 0.0 | 0.4 | 0% | – | – | 0% |
| five · A | 2 | 601 | 16 | 5.2 | 18% | 0% | 0.00 | 0 (0.00 over 2) | 0 · 0.0 | 0 | 0 | 0% | 0.0 | 0.0 · 0.0 · 0.0 · 0.0 | 0.2 | 0% | – | – | 0% |
| layer · A | 2 | 691 | 20 | 3.1 | 13% | 4% | 0.14 | 0 (0.00 over 2) | 0 · 0.0 | 0 | 0 | 0% | 0.0 | 0.0 · 0.0 · 0.0 · 0.0 | 0.1 | 0% | – | – | 0% |
| off · A | 2 | 865 | 20 | 3.6 | 22% | 0% | 0.23 | 0 (0.00 over 2) | 0 · 0.0 | 0 | 0 | 0% | 0.0 | 0.0 · 0.0 · 0.0 · 0.0 | 0.1 | 0% | – | – | 0% |
| reference · the bank (6 passages) | 6 | 432 | 22 | 4.5 | 17% | 23% | 0.00 | 0 (not checked) | 0 · 0.0 | 0 | 0 | 21% | 0.0 | 0.0 · 0.0 · 0.0 · 0.0 | 0.0 | 9% | – | (not shown) | – |
| reference · the owner's grates (1 passages) | 1 | 58 | 2 | 0.0 | 50% | 0% | 1.72 | 0 (not checked) | 0 · 17.2 | 0 | 0 | – | 34.5 | 0.0 · 0.0 · 17.2 · 0.0 | 0.0 | 0% | – | (not shown) | – |

What it says, with two turns a variant: the layer shortened the narration (865 → 691 words) and cut incomplete speech
from 22% to 13% (fewer fragments, not more); contractions did not rise with the layer (3.6 → 3.1 per 100 speech words) but
did with «five» (5.2); tennis is 0% in every variant; nothing copied from the examples (0% 5-gram overlap in «five» and
«all»); none of the LAMP or over-used markers fired in any variant — while the synthetic grate, measured as a reference
row, lights up exactly those (over-used 34.5 per 1 000 words, purple 17.2, a theme marker 17.2), which is the check that
the markers catch what they are for. **Register drift was not exercised**: the old reeve Amyas, described as speaking in
a high register, was played plain-spoken («she don't stop for the chain») in all four variants, so nobody's lines were high
and the narrator inherited nothing. By eye (the synthetic turn 2): without the layer, Bess lists the jobs «One… Two…» with
the terms in her mouth; with it she answers one thing and the terms sit in the narration — the owner's blind test decides.

The planner's expectations (recorded, not scored): «the layer alone moves contraction rate and tennis share more than the
five passages» — not seen here (tennis 0% everywhere; contractions rose with five, not the layer); «`all` copies phrases»
— 0% overlap with a six-passage synthetic bank; «StoryScope flags fire most on scene endings» — no flag fired.

## Money

| Run | Record | Spent |
| --- | --- | --- |
| Attempt 1: off, layer, five, all at $1.50 a run — the guard's first reservation ($1.65) did not fit; nothing sent | `docs/runs/real-replay-20261129-092819.jsonl` … `-092822.jsonl` | $0 |
| Attempt 2: off, turns 2–3 at $2 (turn 3 stopped by the guard after its first request) | `docs/runs/real-replay-20261129-092853.jsonl` | $0.31 |
| Attempt 2: layer, turns 2–3 at $2 (turn 3 stopped by the guard before sending) | `docs/runs/real-replay-20261129-093110.jsonl` | $0.40 |
| off, turn 3 re-run alone at $3 | `docs/runs/real-replay-20261129-093246.jsonl` | $0.14 |
| layer, turn 3 re-run alone at $3 | `docs/runs/real-replay-20261129-093400.jsonl` | $0.19 |
| five, turns 2–3 at $3 | `docs/runs/real-replay-20261129-093529.jsonl` | $0.54 |
| all, turns 2–3 at $3 | `docs/runs/real-replay-20261129-093744.jsonl` | $0.57 |
| **Total** | `docs/runs/voice-en-1-ledger.json` (10 entries, all settled) | **$2.15 of $8** |

All through OpenRouter (`openrouter.ai`); the quotable checks (Haiku, $0.0017) and the residual ledger checks are inside
the runs' spend. No other paid call: no Console API, no OpenAI, no fal; the fake bench and the suites are free.

## Final checks

| Check | Result |
| --- | --- |
| `pnpm typecheck` | pass |
| `pnpm lint --max-warnings 0` (the whole repo) | pass, zero warnings |
| `pnpm build` (local Supabase placeholders, no real project) | pass |
| Full suite on the part-7 code (`node --test --test-concurrency=2 tests/*.test.mjs`, Node 24.22, 1 990 s; it ran beside the smoke) | **3 132 tests · 3 105 pass · 0 fail · 27 skipped** |
| After the suite: one console line in `replay.mjs` (the money-guard message) | `voice-en-1`, `voice-stage`, `polish3-replay`, `mega-dm-frozen-replay`: 40/40 pass; lint and typecheck again pass |
| The stage's tests (`tests/voice-en-1.test.mjs`) | 19 pass; the voice stage's own file (16) and `polish-group7` pass with their two updated assertions |
| Fake bench, loop runtime (`scripts/eval/run.mjs --runtime dm-loop-v1 --scenario all`) | 349/351 checks, 20/21 scenarios; the two failed checks are `10-tool-cap` («the cap was reached and logged», «calls past the cap were refused»), which **fail the same way on the base 6aeec95c** (checked in a detached worktree) — pre-existing, not this stage; the known weakness W2 of scenario 08 stays open as the bench expects |
| Screenshots | not taken: the only UI change is the text of one note and a placeholder on the settings screen for English campaigns (no layout change) |

## What to click

- **Settings of an English campaign → «Voice samples»**: the text names `## kind · register: spoken | neutral | high`,
  «owner's pick» and «owner's grate»; paste the converted bank there (or let the local session load it).
- **An English campaign's next turn** carries the English voice layer and reminder already (no switch); the examples only
  with «Samples in the DM's prompt» on Five or All.
- **The local replay**: send `docs/REPLAY_EN_PROMPT.md` to the local session.

## Needs the owner

1. **The wording** of the English layer and reminder (above): approve or edit — two string constants. **Its size**: 600
   tokens by the repo's estimator (the stage asked for 400–600), but about 748 as Opus counts English (the smoke's cache
   difference); the Russian layer had the same kind of gap (584 / 629). If you want it within 600 on Opus's own count,
   about a fifth must go — the candidates are the dialect sentence, the «asks it back» line and the humour list.
2. **The humour paragraph**: I kept your fix-run B4 rule (no quip on another's word, once a scene, from character) over the
   stage's «one line that turns someone's words over». Say if you want the stage's wording instead.
3. **The «asks it back» line** (your «Э?» re-ask from the Russian layer) is in the English layer though the stage did not
   list it — keep or drop.
4. **Should `high` ever be in the five?** Now: at most one. «All» quotes every passage, high ones included.
5. **Kinds the English bank may not cover**: the register tag and the kinds come from your file; the converter prints the
   kinds and registers it found — if a kind of scene you play (e.g. a fight, a refusal, a quiet scene) has no passage, the
   five cannot show it. Your grates are never shown to the DM, only to the metrics and the blind page.
6. **The comic stance** rides in the profile's register line (no schema change). If you want it as a field of its own,
   that is a small migration in a later stage.
7. **The local replay** (`docs/REPLAY_EN_PROMPT.md`): $10 more for four runs of eight turns; the local session raises the
   ledger's cap and asks you once which eight turns.

## Known limits

- The smoke ran on a synthetic campaign (three scripted turns, two replayed) with a synthetic examples file: it proves the
  mechanics and measures the cache, not the prose; the prose is judged blind on your own session.
- The metrics are counts and marker lists, crude by design; the high-register list includes words a formal speaker may
  use honestly (shall, thus, my lord). The quotable judge is a cheap model; it can miss and over-flag.
- The bench's `10-tool-cap` scenario fails two checks on the base too (pre-existing; worth its own fix).
- The replay tool's money guard needs a run budget a few dollars above the run's real spend (it reserves each request's
  worst case: $1.65–1.75 here, more on a long history); `docs/REPLAY_EN_PROMPT.md` sets the budgets with that in mind.
- One thing seen by eye in the «layer» run's turn 3: the narration put a thought in the hero's head in quotes («"Chain's
  raised at night," you'd think»). One case in eight turns; not the voice layer's subject, noted for the blind test.
