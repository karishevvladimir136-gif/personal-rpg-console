# FIX_PLAY_1 — the DM layer after the owner's first real game: the roll told, the ruling applied, the beat that stops, and the language measured

Owner (2026-12-07 22:28 → 23:38 LA, playing «Coal and Thunder» on `claude/play-2b` — a wizard 10 with a companion,
Opus 5.5 high/high, English): nine turns, then «начать раунд правок, ибо это уже слегка раздражает и выбивает из
процесса». The record is `docs/stages/PLAY_2_FIX_LIST.md` (sections F and H) on `origin/claude/handoff`; read it whole
first — the turns are quoted there with times. What he named, in his order: **(1)** a roll's outcome untold — three
times in nine turns (Investigation 15, the Arcana 26: a card, and nothing after it); **(2)** — not this stage (pictures;
see VIEWS_1); **(3)** the language — «читаемо хуже, чем Plain Astra или Plain Opus … Тамсин говорит как аутист … мы
что-то недавно перемудрили, раньше было лучше»; and from the same evening, **(4)** «i wait» played through three events
the player could have acted on (a boat with a man looking straight at him, then constables), and **(5)** an improvised
action answered with a ruling — right in substance — and then «Do you want to try it?» instead of a roll.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Fable 5.2 if the session offers it — else Opus 5.5, and the
report says which**; ultracode off; **set the autocompact threshold to the maximum before the first message** — once a
turn runs the button is blocked), branch **`claude/fix-play-1` from `origin/claude/play-2b`** (527cbc80 or later; if
`origin/claude/play-2b-hotfix` exists, read its commits first and merge it when it touches only `live2d-gl` and the place
lifecycle — otherwise leave it and say so). Report `docs/runs/fix-play-1-report.md`; progress `-progress.md`. English,
briefly. Nothing to `main`; no force-push; no rewriting pushed commits. **Ceiling $10** — $0 for everything but the fixture
turns of Parts 3 and 4 (the campaign's DM model through **OpenRouter pinned**, `allow_fallbacks: false`, keys by name from
the environment, never printed, never logged; 402 stops the part; a refusal is quoted verbatim); every app, build, test
and browser process with `APP_*` and `*_KEY` removed; `.env.local` never written; synthetic fixtures only — the owner's
campaign is not in this environment and is not to be reconstructed; nothing from any third-party engine or demo. The
«Needs the owner» list at the end is answered in the planner's room, not in this session: write it and stop.

## Part 1 — the roll's outcome is told, or the turn is not accepted ($0, scripted)
1. **The structural check**, server-side, on every committed turn with a roll card: after the card there is prose
   (≥ 1 sentence) that names the roll's subject — the thing the card's title names (the gap, the yard's air, the
   lock) or its outcome words (finds, sees, reads, learns, fails to, cannot). The existing Haiku «every roll told»
   check stays as a second opinion but never decides alone: the structural check decides. Where the card is the
   turn's last element, the turn is **not accepted**: one retry carrying the reason to the DM («the roll's outcome is
   not told — continue after the card: what the success/failure came to, in the same register»), the retry's prose
   appended after the card; if the retry also ends on the card, the turn is accepted with a visible interface line
   under the card, «The DM did not say what came of this roll» — never a silent pass.
2. The card's own text gets the outcome too when the DM wrote one: the first sentence after the card is mirrored as
   the card's «Outcome:» line (the owner read the card and saw only «Success 15»).
3. Tests: the three turns from the game as fixtures (the Investigation 15 with nothing after; the Arcana 26 with
   nothing after; turn 2's prose as the shape of a told outcome), a turn whose roll is mid-prose and told, a turn with
   two rolls — the second untold. The retry path with a stand-in DM; the interface line path.

## Part 2 — a ruling is applied, not offered; a beat ends when something to act on appears ($0 + fixtures in Part 3)
4. **Amendment 15-cont (the ruling applied).** When the player's message is an action and the DM's answer is a
   ruling (a check with a cost and a ceiling), the check is **rolled in the same turn**; the ruling's three lines —
   check, cost, ceiling — are the roll card's lines (`ruling: { check, cost, ceiling }` on the card), not prose. A
   question before the roll is allowed only when the cost is a resource (a spell slot, a daily use, an item, hit
   points), and then it is a **chip** under the prose with two buttons (the action named, «yes» / «no»), never a
   paragraph of out-of-game text in the prose. «Void this roll (owner's correction)» stays the way back.
5. **Amendment 16 (the threshold in time).** 1d7c0532 stops the DM at a door. Its other half: *a beat ends the moment
   something the player could act on appears in the hero's perception — a person, a boat, a sound with a direction, a
   light — and the turn ends there with the question; «I wait», «I watch», «I stay» are not leave to live out
   minutes.* The DM may pass time only until the first such thing, and says how much passed. Fixture: the game's
   turn 7 — the right answer ends at «looking straight down the reach at the quay, at you. What do you do?».
5a. **One question, one voice.** A turn ends with one question from one voice — not the companion's «what do we
   do?» and then the DM's «do you … or …?». The companion's reason of her own is already in her record (Tamsin at
   the water); what Part 3 must fix is that it comes out **in whole, plain sentences** — the owner (00:33): «у нас
   персонажи точно лучше, но говорят хуже пока». A companion who defers to the party's leader is not a fault.
6. **Out-of-game text is never prose.** Any `*(Out of game: …)*` the DM writes is moved out of the ribbon's prose into
   an interface line under it (grey, labelled), and the layer-1 prompt says where such notes go. Tests on both.

## Part 3 — the language, measured ($≤ 6)
The owner's claim is a regression: «раньше было лучше». Do not argue it; measure it.
7. **Three layer variants on the same four turns**, the campaign's DM model (Opus 5.5 via OpenRouter), a synthetic
   campaign shaped like the game (a 19th-century river port, a wizard with a rod, a terse companion who is a canal
   warden, a yard clerk with a ledger): **(a)** the layer as it stands on `play-2b`; **(b)** the voice layer off
   (`speechProfilesBlock` and `voiceReminder` empty — the «Five» samples not sent); **(c)** amendment 14-cont removed
   (72306fff's «one physical detail per beat» and the link rule) with the voice layer on. The four turns: the game's
   turns 1, 2, 5 («i dance like crazy») and the companion's «what should we do next?»; and **(e) the lean layer**
   (the owner's hypothesis, 23:58, after reading a competitor's six short instruction blocks — 1.6k tokens in all
   against our layer-1's ≈ 9.5k): the register block and the voice layer replaced by **one instruction of ≈ 60 words
   in our own words** — plain, clear language anyone can follow; no metaphors, idioms or flourishes; direct
   statements of what the hero sees, hears and does; short sentences; speech in whole sentences; numbers on the card,
   never in the prose. Everything else of the layer (records, the threshold rule, the ruling rule, the roll rule)
   stays. 16 calls ≈ $3.3. Nothing of the competitor's text is copied — the instruction is written here. **(f)** —
   only if the owner pastes it into the session: the competitor's plain-language instruction **verbatim** in place of
   the register and voice blocks, the same four turns, scored the same way; the text goes into the fixture and the
   report as the owner pasted it (his call, 00:02: «это же инструкция просто»). 4 calls ≈ $0.9. (e) against (f) tells
   whether the words matter or only the brevity.
   **The owner's hypothesis (00:04), the one the table tests first:** the competitor is a thin instruction over the
   model and reads like a BG3 script; ours is ≈ 9.5k tokens of layer-1 plus ≈ 6k of tool descriptions and ≈ 14k of
   schema before the story begins — «может, мы просто перегружаем DM-модель, и её клинит». So every variant's row
   carries **the instruction mass in tokens** (the system blocks before the story, measured, not estimated), and
   the report plots readability against mass.
   **The target, from a competitor's turn the owner pasted (00:06):** their sentence shape — ~14 words a sentence,
   subject-verb-object, present tense, one sensory detail per sentence, a companion line that offers two concrete
   actions, no idiom, no fragment — with **our** content (the three scraped squares, the chalked destination, the
   knot named: things from the records, which their text never has). «Their form, our matter.»
   **The owner's exemplar of form (00:29), the rubric's positive anchor** — a competitor's turn he would have
   written himself («нормальный текст из РПГ… без эйаизмов»); its content is generic and is not the exemplar, its
   form is:
   > You hold up the heavy Guild token so the moonlight catches its rough metal surface. Finnick leans forward and
   > studies the mark carefully. He slides his sharp knife into his belt and gives you a respectful nod. "Tymora
   > smiles on you tonight, friends," the halfling says quietly. He turns around and pulls a heavy iron lever hidden
   > behind the crate. The cellar door unlocks with a loud click and swings open, revealing a dark stone staircase
   > going down into the earth. … You follow her down the steps into a large, torch-lit cellar filled with tables,
   > weapon racks, and quiet criminals playing cards. A human man with ink-stained fingers sits at a desk in the back
   > corner, organizing blank parchment.
   What it does: one action per sentence with one visible detail; concrete verbs (slides, pulls, unlocks, swings
   open, taps, steps down); adjectives of material, colour and sound; no metaphor, no inversion, no fragment; the
   companion acts rather than comments. The Haiku pass scores each variant's turn against this anchor for form
   (0–10) beside the eight lines.
8. **Score each answer** on eight lines, by the stage's own reading and by one Haiku pass with the rubric (≈ $0.2):
   **sentence shape** (mean length ≤ 16 words, ≥ 80 % simple sentences, 0 fragments); **visual concreteness** —
   adjectives of material, colour and size on concrete nouns («heavy metal stamp», «black ink», «red wax») count
   **for** a turn (the owner, 00:26: «они очень визуально говорят, мне это нравится… иногда таверна есть
   таверна»), figurative phrasing and inversion count against; **specificity** (named things that resolve to a
   record — so a lean variant cannot win by going generic, and the two lines together say: plain visual words,
   and our things);
   whole sentences in speech (no fragment runs: «Might keep them off. Might bring them in to look.»); no invented
   idiom (a phrase a dictionary does not hold: «it's my name on the next line»); no dialect contractions («I'll
   not», «half seven»); words per turn; a told outcome where there was a roll. The table goes in the report. Where (b), (c) or (e) is clearly better on the first three lines, that is the regression and the report names it; if (e) wins outright, the layer's register and voice blocks are the thing to cut, and DM_PROMPT_DIET_1 starts from (e).
9. **The register axis.** Whatever the table says, the layer gets the two rules the owner stated as standing: *terse
   is not elliptical* (a short line is still a whole sentence, understood on first read), and *plain is neutral
   English* — no dialect contractions, no period idiom — with **«period British» a separate switch, off by default**,
   that the voice samples may feed only when on. The «Five» samples are re-read against the switch: a sample that is
   dialect goes under the switch. Then **(d)** the layer as amended, on the same four turns (4 calls ≈ $0.9), scored the
   same way; (d) must beat (a) on the first three lines or the report says why not.

## Part 4 — proof (≤ $1)
10. Parts 1–2 on the stand-in DM and on scripted fixtures; the two amendments proven on their fixture turns with the
    real DM model: turn 7 (the beat stops at the boat) and turn 8 (the Arcana is rolled in the same turn, the ruling on
    the card) — 2 calls, plus one retry path of Part 1 with the real model if the budget allows. Typecheck, zero-warning
    lint, the full suite; the headless check of the game screen gains the interface-line case.

## What the report holds
The five lines at the top: the branch and commit; pass/fail per part; the Part 3 table (a/b/c/d × five lines × four
turns) with the regression named or «no single cause»; the cost ledger; the model that wrote the stage. Then «Needs the
owner — answered in the main room»: anything the stage could not decide (a sample that is both voice and dialect; a
ruling whose cost is not clearly a resource).

## What we expect (recorded, not scored)
Part 1 catches every untold outcome by structure. The regression is most likely the voice layer's «terse» profile read
as fragments (the fragments are in both channels; the companion's and the clerk's), with 14-cont adding words, not
idiom — but the table decides. Turn 7's fix is one sentence in the threshold rule.

## Launch prompt
Read `docs/stages/FIX_PLAY_1.md`, `docs/stages/PLAY_2_FIX_LIST.md` (sections F and H whole) and `docs/CLOUD.md` on
`origin/claude/handoff`; `docs/stages/MERGE_PLAY_2.md` amendments 14-cont, 15 and the threshold rule (1d7c0532), and
`docs/runs/merge-play-2b-report.md` on `origin/claude/play-2b`. Branch `claude/fix-play-1` from `origin/claude/play-2b`.
Parts 1–4 in order; ceiling $10 through OpenRouter pinned, keys by name, never printed; every process with `APP_*` and
`*_KEY` removed; synthetic fixtures only. Write `docs/runs/fix-play-1-report.md` with the five lines at the top and the
Part 3 table; the «Needs the owner» list at the end — then stop.

*Note (12-08 11:2x): the session launched on this file as of 23:41 (12d43ea7); items 7's variants (e) and (f), the instruction-mass column, the exemplar anchor and the eight lines were added 23:59–00:33 and did not reach it — (e) is carried by MERGE_ROUND_1 Part 3.*
