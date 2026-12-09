# WIZARD_POLISH_1 — the wizard, the sheet, the slots, the journal's first page, the speaker's face — report

- **Branch** `claude/wizard-polish-1` from `origin/claude/play-3` at 26d79826 (MERGE_ROUND_1 Part 1). Later play-3 commits are
  not merged; the planner merges after. **Code at c1e3f468**; this report and the status pages sit on top.
- **Parts:** 1 the wizard **pass** · 2 the sheet and inventory **pass** · 3 the speaker's face chip **pass** · 4 the
  journal's first page **pass** (item 13 missed on the first real turn; the layer-1 line for leads fixed it, proven on
  a second turn) · 5 proof **pass**.
- **Checks:** wizard walk 27/27 · sheet and inventory 15/15 · face chip 17/17 in 2D, hybrid, classic, story · typecheck 0
  errors · lint 0 warnings · build ok · full suite 3,411 passed, 0 failed, 28 skipped (3,439).
- **Money: $0.862 of the $1.5 ceiling** (Part 4 only; 13 calls through OpenRouter pinned to Anthropic, no fallbacks).
  Ledger `docs/runs/wizard-polish-1/ledger.jsonl`.
- **Model:** Claude Opus 5.5 (`claude-opus-5-5`), the model this session ran on. Fable 5.2 was not offered.

How it ran: every app, build, test and browser process had `APP_*` and `*_KEY` removed. The paid scripts got only the
OpenRouter key, put back under the app's own name by a wrapper; it was never printed. `.env.local` was never written.
No owner database, no port 3000. Every name in the fixtures is invented, with two exceptions: the motifs the stage itself
names (the Furnace Heart rod, «O.H.P.», a clerk, a ledger, a knot), and the word «Combine» (item 8 of the owner list).
Two names that matched the owner's game record were replaced during the run: the clerk is now Abel Thorne, the
companion Brenna Holt.

## Part 1 — the wizard ($0)

1. **Title once.** «Campaign title» is asked once, on the hero step. The first adventure takes that title; the
   adventure step no longer asks for one.
2. **«←» on every step**, the hero step included. Going back keeps the words, the built sheet and the adventure's text.
   Once the campaign exists, the world and the approved hero are shown read-only.
3. **Enter never submits.** In a one-line field Enter does nothing; in a text box it makes a new line. Only the step's
   button submits.
4. **The three drawn looks are kept** in the wizard's draft: back and forward shows them again, with no redraw and no charge.
5. **The opening's hour** is read from the opening's own words (a weighted word table in EN and RU — «lamps come on»
   beats «the morning's tally»). It shows as the hour line («Evening · 19:00») before «Play», and the commit carries
   it. A Haiku pass runs only when no word names the hour; it was tested with a stand-in, not called live.

Also fixed: a re-mounted opening step no longer proposes a second opening after the commit.
Proof: `scripts/wizard-polish-1/wizard-check.mjs` plays the live wizard headless on synthetic records, pressing Enter in
every field and «←» on every step: **27/27**. Tests `tests/wizard-polish-1-wizard.test.mjs`.

## Part 2 — the sheet and the inventory ($0)

6. **Prepared spells are a guard.** At 15 of 15, the 16th tick is refused with the number shown. This holds on the
   wizard's sheet, the Spells tab and the DM's `upsert_character`.
7. **Charges from an item's words** become counters automatically: «1/day», «(daily)», «N charges», «max N»,
   «charges: N», «recharges at dawn». «max 3 creatures» and «max HP +5» are not charges.
8. **Kinds and slots:**
   - A new kind `focus` (rod, wand, staff, orb, crystal) goes in Main hand and Off hand.
   - Head takes accessory and jewelry (goggles, monocle, circlet, hat).
   - The hero draft and the DM's item tool file rods and wands as focus, and goggles as accessory with a head hint.
   - The Carried filter has «Focus».
   - Older records keep their kind. A one-time chip offers to refile the obvious ones: «Wand of lightning bolts → focus,
     7 charges» with «Refile» and «Keep as they are».
   - New additive migration `202612090201_wizard_polish_1_focus.sql`.
9. **Companion sheet:**
   - The tiles wrap as a row and never break a word.
   - «Passive perception 14» is 10 + the bonus.
   - The subtitle says «Fighter, 7th level».
10. **Spell card:** the card spans the panel, and each field («1 action», «120 feet», «V, S», «Ranged spell attack +11»)
    sits on one line.

Proof: `scripts/wizard-polish-1/sheet-check.mjs` on the synthetic hero, **15/15**:
- the rod in hand and the goggles on the head;
- the wand refiled to Focus, keeping «Charges: 7 / 7»;
- the rod's daily fireball as a counter;
- «prepared 15 of 15»;
- the companion's subtitle and passive perception;
- the journal page (Part 4).

Tests: `tests/wizard-polish-1-sheet.test.mjs`.

## Part 3 — the speaker's face chip ($0)

11. Every line of speech in the prose starts with a small face chip for its speaker: the record's portrait, or the
    initials disc. Any person on record counts — a companion, an NPC, the hero. The names in the text stay linked to
    their records. This works in all four layouts; the classic screen now reads the names too, and the opening text
    goes through the same renderer.

How the speaker is found:
- any word of the name past a title («Sergeant Doyle» → «Doyle»);
- a name the sentence acts on («at Corwin», «to Doyle», «к Марте») is not the speaker;
- a line led by «she/he/они» belongs to the person named in the paragraph before;
- a bare reply after another line of speech gets no guess, so no wrong face.

Proof: `scripts/wizard-polish-1/face-chip-check.mjs` **17/17** in 2D, hybrid, classic and story. Tests:
`tests/wizard-polish-1-face.test.mjs`.

## Part 4 — the journal's first page ($0.862)

**12. The seed at the opening.** When the opening is approved, the server answers «Play» first. Then it makes one Haiku
5.5 call over three texts: the hero's sheet, the adventure's premise and the opening scene. It writes:
- **one open quest** — the premise as the hero's task;
- **the sheet's hooks as leads** — a letter, a debt, a name;
- **the opening's loose ends as leads** — a count that comes up short, a knot nobody here would tie.

More about the seed:
- **Every entry is pinned**, so each shows «Unpin» in the Journal.
- **It runs once per campaign.** A second seed is skipped, by the records and again in SQL.
- **The write** is a new additive SQL action, «opening.journal» (migration `202612090202_wizard_polish_1_journal_seed.sql`,
  wrapping `rpg_bootstrap`). It is one transaction, on the timeline the texts were read from; a stale timeline is refused.
- **If the call fails,** nothing is written and the game is unaffected. The log keeps counts and cost, never the texts.

Proof: `scripts/wizard-polish-1/journal-seed-proof.mjs`, real calls on two synthetic openings: «Saltreach», a wizard at a
dockside inn, and «Greywater», shaped like the owner's game (a clerk, a ledger, a knot).
- **Run 1** (2 calls, $0.00067) wrote both pages, with small slips:
  - one lead repeated the quest;
  - «its contents are not yet known to him» was invented;
  - «watchers» was invented;
  - «you» and «he» were mixed.
- **The prompt was tightened:** write to the hero as «you»; add no detail of your own; plain scene-setting is not a lead;
  the premise is never also a lead.
- **Run 2** (2 calls, $0.00056) is clean. The owner-shaped page:
  - Quest **Find the Missing Coal** — «The Brassward pays you to find where three crates of the yard's coal went, before
    the constables do.»
    *(MERGE_ROUND_2 decision 8: the fixture's «Combine» is replaced by the invented «Brassward» in the fixture, both
    seed records and the journal screenshot; the records' texts were edited after the run, the calls were not repeated.)*
  - Leads: **Unanswered Letter from Saltmarsh** · **Forty Crowns to Mother Gale** · **Ambrose Kell, the Dismissing
    Foreman** · **Three Crates Short** · **The Untied Rope**.

Records: `journal-seed-{saltreach,yard}.json`, with the run-1 records kept beside them.

**13. A lead named in prose.** `scripts/wizard-polish-1/lead-turn.mjs`, on the synthetic campaign:
1. A free scripted turn shows «O.H.P.» chalked on three crates in the cellar and records nothing, as in the game.
2. One turn by the campaign's own DM (Opus 5.5, high, single loop) follows. The player copies the letters and checks
   the lids.

Results:
- **Turn 1: missed** ($0.442). The prose named the mark again, but it went only into the DM's private notes; no journal
  entry. Record `lead-turn-run1-missed.json`.
- **The fix is the layer-1 line for leads,** added to the records rule (`MAP_RECORDS` in `roles.ts`, with its Russian
  twin in `roles-ru.ts`). Both the single DM and the bookkeeper of the split read that rule:
  > A lead the hero now holds — a name, a mark, a word chalked on a crate, a place named but not yet reached — is a
  > thread in the journal in the same turn (quest create, kind thread), titled by the lead and saying only what the hero
  > saw or heard; what it means stays in your notes; a lead already in the journal is updated, never written twice.
- **Turn 2, with the line: written** ($0.418). The new thread is **«O.H.P.» on the Crates**: «Three new pine crates stand
  in the cellar of the Drowned Bell. Each lid has «O.H.P.» chalked on it in a quick, practised hand, with a dot after each
  letter. Ilsa copied the mark into her notebook. To her eye, the lids look as if they have not been opened.» The DM
  also touched three of the seeded threads in `finish_turn`. Record `lead-turn.json`.

Tests: `tests/wizard-polish-1-journal.test.mjs` (the request, the parse, the write and its refusals on PGlite, the
wiring, the leads line in both languages).

### The ledger

| # | What | Model | Input / output tokens (cache write / read) | USD |
|---|---|---|---|---|
| 1–2 | Seed run 1 (Saltreach, Greywater) | Haiku 5.5 | 921 / 433 · 967 / 529 | 0.000670 |
| 3–4 | Seed run 2 (Saltreach, Greywater) | Haiku 5.5 | 1,039 / 318 · 1,085 / 373 | 0.000558 |
| 5–8 | Lead turn 1 (missed): 4 requests across the roll's pause | Opus 5.5 high | out 1,405 + 2,154 + 743 + 477; cache write 38,274 + 1,661 + 2,740 + 1,031; read 38,274 + 39,935 + 42,675 | 0.442045 |
| 9 | Lead turn 1: the app's roll check | Haiku 5.5 | 475 / 68 | 0.000082 |
| 10–12 | Lead turn 2 (written): 3 requests | Opus 5.5 high | out 1,717 + 2,112 + 303; cache write 38,350 + 1,967 + 2,830; read 38,350 + 40,317 | 0.418171 |
| 13 | Lead turn 2: the app's roll check | Haiku 5.5 | 497 / 56 | 0.000078 |
| | **Total** | | | **0.861604** |

Each DM turn cost about $0.43 against the ≈ $0.3 estimate. Most of it is the first request's one-hour cache write of
the 38k-token prompt (about $0.31). Prices are OpenRouter's own figures, from the reply's `usage.cost`.

## Part 5 — proof ($0)

- Tests per item: `tests/wizard-polish-1-{wizard,sheet,face,journal}.test.mjs`. Older tests that pin source text
  (i18n, views-1, three wizard ones, `astra-first-creation-review`'s list of stubbed imports) follow the new shape;
  nothing was skipped.
- Typecheck 0 errors; lint 0 warnings; build ok; full suite 3,411 passed, 0 failed, 28 skipped (3,439) on c1e3f468.

**The wizard's hero step** (`wizard-hero-step-1440.png`):

![The wizard's hero step](wizard-polish-1/wizard-hero-step-1440.png)

**The doll: the rod in the main hand, the goggles on the head**, the refile chip for the wand (`doll-rod-goggles-1440.png`):

![The doll](wizard-polish-1/doll-rod-goggles-1440.png)

**The companion sheet** (`companion-sheet-1440.png`):

![The companion sheet](wizard-polish-1/companion-sheet-1440.png)

**The journal's first page**, as the paid seed wrote it for the owner-shaped opening (`journal-first-page-1440.png`):

![The journal's first page](wizard-polish-1/journal-first-page-1440.png)

Also in `docs/runs/wizard-polish-1/`:
- `wizard-opening-hour-1440.png` — the hour line;
- `face-chip-{2d,hybrid,classic,story}-1440.png`;
- the checks' JSON.

## Known limits

- **The seed runs only for new campaigns,** at the opening's approval. Campaigns already playing get no first page, and
  there is no button to run it later. A failed call is not retried.
- **The Journal lists leads alphabetically.** They were all written in the same instant, so the seed's order (the
  sheet's hooks first) is not kept.
- **«Nothing the hero does not know»** is held by the prompt, and the four real answers were read and checked by hand.
  The server does not, and cannot, verify meaning.
- **The leads line was proven in English only** (one real turn). The Russian twin is written and tested as text.
- **The DM's prompt changed for every campaign** (the leads line is in layer 1). Each campaign's next turn writes the
  layer-1 cache once; that cache lasts an hour anyway, so there is no lasting extra cost.
- **The preview's journal screenshot** is the noir sample's screen with the yard's names and the real seeded page.
- **Full-page screenshots** show the preview's «Skip to content» link and the side menu lower down. This is how the page
  draws in a full-page capture; the app is not affected.

## Needs the owner — answered in the planner's room

1. **Two new migrations** must reach your database with the merge:
   - `202612090201_wizard_polish_1_focus.sql` — the focus kind and Head taking accessories;
   - `202612090202_wizard_polish_1_journal_seed.sql` — «opening.journal».

   Both are additive. Apply them only with a fresh full dump, as usual.
2. **«Title asked once».** I read it as: the title is asked on the hero step, and the first adventure takes it (the
   adventure step lost its own title field). Is that what you meant, or should the title live on the world or
   adventure step?
3. **The seed pins every entry** — 6 of the 40 pins — so the DM keeps them in front of it each turn, and you unpin
   what you don't want. Alternative: pin only the quest and leave the leads unpinned. Which?
4. **«Keep as they are» on the refile chip is remembered per device** (this browser's storage), not on the server. On
   another device the chip shows once more. Is that fine?
5. **Speaker chips have limits by design:**
   - a title alone («the Sergeant says») is not matched;
   - the hero's own lines get the hero's chip;
   - a reply with no name gets no chip rather than a guess.
6. **Older name-link limit, not from this stage:** a name in prose is linked only by its first word, so «Ilsa» alone
   does not link «Landlady Ilsa». Should that be its own small fix?
7. **The leads line in Russian** (`roles-ru.ts`): «Зацепка, которая теперь есть у героя, — имя, знак, слово мелом на
   ящике, место, названное, но ещё не достигнутое, — это нить в журнале в том же ходу…». Please read it; your
   campaigns are Russian, and only the English line was proven live.
8. **The greywater fixture's «Combine»** echoes a faction word from your game's record. The stage asked for a fixture
   shaped like yours; every other name in it is invented. Say if you want the word changed in the recorded runs too.
