# DM_LAYER_2 — report

Stage `docs/stages/DM_LAYER_2.md` (on `origin/claude/handoff`). Branch `claude/dm-layer-2` from `origin/claude/engine-2d-2` (3b7e89e3). Nothing to `main`. 2026-12-02.

1. **Seeds drawn and read at the door (violations / doors): 12 flagged turns / 10 doors — by hand 1 of the 12 is a clue put at a door drawn empty.** 25 places on the table (19 drawn at prep: 11 empty · 4 small · 2 thread · 2 big; 6 more drawn in play); the first failing step is the flag itself, which cannot tell a find from a purchase (below).
2. **Fronts advanced between sessions: 12 segments over 3 digests, 0 in a turn.** 4 fronts; 9 portents landed, 5 shown in play, 0 late, 4 waiting for a fourth session.
3. **An arc end wrote the next arc: 1.** Arc 1 ended at turn 24 (its 20-turn plan played out); the digest ran exactly one prep and wrote arc 2.
4. **Villain and dispositions on record: 1 villain (2 of 4 clues peppered, alive); 19 people with a disposition and a reason, 10 changes.**
5. **Metrics table built: yes** — one row per session and the campaign's, no index.
6. **The three-session run played: 36 game turns, 3 sessions × 12, $29.42** (ceiling $40, guard $36; 353 calls, every one in the ledger; no stop, no refusal, no welfare flag).

## What was built

- **Part 1 — seeds by place.** `src/lib/gameplay/dm-loop/seeds.ts`, `content-layer.ts`. The prep names the region's places and the job of each; **the server draws each kind** (d1000 of the loop's dice: empty 50 %, small 25 %, thread 17 %, big 8 %; then one or two big per region, the big ones tied to a hero hook first); a second prep message asks the model what the non-empty rows hold. The table is stored as DM-private facts beside the hidden layer (`cl_seeds_<n>`), so no digest rewrite can change a row; a rebuild never re-rolls. The DM reads the whole table in its private tail and the row of the place the hero is at (or the player's message names) as a door line. Floating secrets are counted against 3 a session. After every turn the server marks the place visited, draws a kind for any place the DM added, and flags a turn that added an item, a lead or a person at an empty place (a `content_layer` diagnostic and the `cl_log` fact; never blocked). Leaving a region returns its unreached threads and big seeds to the pool.
- **Part 2 — fronts, arcs, the villain, dispositions.** `fronts.ts` (re-exported by `clock.ts`), `arcs.ts`. Three to five fronts with a clock and 3–4 portents; the clock moves **only in the digest**: +1 a session, +2 when the hero has been shown the front and did not touch it, 0 while he acts against it; a landed portent is a line in «now» for three turns. The act plan is one arc; when its turns are played out or the DM marks the account given, the digest runs `prepNextArc` once — the brief lists the campaign's fixed truth, the consequences on record, the fronts, the returned seeds and the hook counts. One villain (Mercer's five archetypes, a network, a reveal with clues, one peppered per arc). Dispositions (five words and a reason) per named NPC, shown for those present, asked for in the digest. The DM marks all of it through one existing tool: `note_world kind content` (keys `secret`, `portent`, `against`, `touched`, `disposition`, `arc_end`, `villain`, `seed`).
- **Part 3 — the content block.** `CONTENT_LAYER_EN` / `_RU`, layer 1, right after the voice layer, only for a campaign whose prep wrote the layer. In full below.
- **Part 4 — the measure.** `scripts/eval/lib/content-metrics.mjs` (rules in its header), CLI `scripts/eval/content-metrics.mjs <journal.json>`.
- **Part 6 — the runner.** `scripts/eval/dm-layer-2/` on GAME_PLAYER_1's harness: `world.mjs` (the synthetic campaign), `run.mjs`, `journal.mjs`, `report.mjs`, `scripted.mjs` (a $0 dry run of the whole pipeline).
- Outside the stage's listed folders, two server files had to change to carry it: `src/lib/server/hidden-layer-prep.ts` (the draw, the second message, `prepNextArc`) and `src/lib/server/session-digest.ts` (fronts, dispositions, the arc prep). No `live2d`, `live2d-gl`, wizard or sketch file was touched. No migration.

## The content block, in full (for the owner's wording)

English (396 tokens by the app's estimate):

> Content. What a place holds was decided before the hero looked: the table drew it at prep, and at the door you read the row — you do not write it. An empty place is empty however the hero searches, breaks in or asks; tell it well instead — the dust, who lived here, the weather in it — and let him walk out with nothing but the place. A small find stays small; a thread leads where its row says; the big one is worth the road. Not every door pays, and that is why a paid one counts: a reward that comes every time is a wage.
>
> Every place has a job in the hero's story, even when the job is only to be a place; play the job, not the map. Quiet is a scene too: a road with nothing on it but moor and weather is time the player wants, not a gap to fill with an ambush.
>
> The world moves off screen. A front's portent is shown, never told: the hero sees the chained boat, the smashed sluice, the riders at the ford, and nobody explains what it means; you never move a front's clock yourself. Any truth worth finding has three roads to it: when the hero misses one clue, another waits somewhere else, in another mouth. Floating secrets go where they fit, a few a session and no more.
>
> What is not written did not happen: a promise, a wound, a name, a change of heart goes into the record this turn, or by the next session it is gone — and the table will remember.
>
> Tone is physics. When the hero takes a risk, the world answers the way this setting answers: find the line in the setting, or in what the owner likes, that says what a risk costs here — and let every risk land that way.

Russian (494 tokens):

> Содержание. Что лежит в месте, решено до того, как герой посмотрел: кубы выпали при подготовке, и у двери ты читаешь строку, а не пишешь её. Пустое пусто, как бы герой ни искал и ни ломал; расскажи его хорошо — пыль, кто тут жил, какая в нём погода — и пусть он уйдёт ни с чем, кроме места. Малое остаётся малым, нить ведёт, куда сказано, большое стоит дороги. Платит не каждая дверь, потому оплаченная и дорога: награда всякий раз — это жалованье.
>
> У каждого места есть работа в истории героя, пусть даже просто быть местом; играй работу, а не карту. Тишина — тоже сцена: дорога, где только пустошь и погода, — время, которого игрок хочет, а не дыра под засаду.
>
> Мир движется за кадром. Знамение фронта показывают, а не рассказывают: лодка на цепи, разбитый шлюз, всадники у брода — и никто не объясняет; часы фронта ты не двигаешь. К любой правде ведут три дороги: пропущена одна улика — другая ждёт в других устах. Плавающие тайны — где к месту, несколько за сессию.
>
> Не записано — не было: обещание, рана, имя, перемена в человеке идут в запись в этом же ходу, иначе к следующей сессии их нет, а стол помнит.
>
> Тон — это физика. Когда герой рискует, мир отвечает, как отвечает этот сеттинг: найди в сеттинге или в том, что любит хозяин, строку о цене риска — и пусть каждый риск приземляется так.

## Part 5 — proof

- Typecheck, zero-warning lint, production build: pass.
- `tests/dm-layer-2.test.mjs`: 15 tests — the draw matches the distribution over 1,000 draws; one or two big per region, tied to hooks; empty stays empty through a prep rebuild; a front advances only between sessions and once per session; an arc end triggers exactly one prep; a disposition parses, is recorded, read and survives the digest; the block's size and place; the metrics on a fixture journal give hand-counted numbers; the runner's parts.
- **Full suite on the final code: 3,186 tests — 3,158 pass, 0 fail, 28 skipped.** The first full run had 4 fails, all caused by this stage and fixed before the paid run: an older-shape prep wrote one extra fact (fixed in code); a company table's second prep message said «hero» (fixed in code) and its audit expected one message a prep (expectation updated to two); a test pinned `note_world`'s kinds (expectation updated for `content`).

## Part 6 — the run

Synthetic campaign «Low Water at Marrowmouth» in «The Low Country of Sarn» (written for this run; hero Corin Vale, two hooks: his sister in bond for his theft, a tide-oath owed to a ferryman). Player Claude Opus 5.5, DM Claude Opus 5.5 writes and records, both through OpenRouter pinned (`provider: { order: ["anthropic"], allow_fallbacks: false }`; the only models requested were `anthropic/claude-opus-5.5` and `anthropic/claude-haiku-5.5`; all 353 calls returned 200). Key read by name from the environment; `.env.local` never written. Cold estimate before the run $33.21; actual $29.42.

| | calls | $ |
|---|---|---|
| DM turns (Opus) | 98 | 23.72 |
| digests and the arc prep (Opus) | 5 | 3.24 |
| player turns (Opus) | 50 | 1.43 |
| prep and its seed fill (Opus) | 2 | 0.50 |
| player notes (Opus) | 6 | 0.33 |
| wizard: hero draft, opening (Opus) | 2 | 0.15 |
| in-turn checks, welfare checks, door check (Haiku) | 190 | 0.05 |
| **total** | **353** | **29.42** |

Sessions: $6.89 · $9.77 (with the arc prep) · $12.11 — the DM's turn grows dearer as the campaign does (about $0.50 → $0.90 a turn).

Records: `dm-layer-2-prep.json` (the layer as prepped: seeds, fronts, villain, arc), `-transcript.md` (every turn with its place, seed row and records), `-journal.json`, `-metrics.{md,json}`, `-final-layer.json`, `-run.json`, `-ledger.json`.

### The metrics

| session | turns | hooks/turn | no hook (longest run) | question · lead · threat · price | clocks in play · fronts after | portents landed · shown | threads + / − (open; opened while > 2 hung) | consequences (longest gap; gap at end) | repeats (longest run) | empty-seed violations / doors | floating secrets / cap | disposition changes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1. The Field Side | 12 | 1 | 0 (0) | 4 · 11 · 9 · 4 | 0 · 4 | 1 · 0 | 3 / 0 (3; 0) | 0 (12; 12) | 2 (2) | 7 / 5 | 3 / 3 | 6 |
| 2. Cash or Water | 12 | 0.92 | 1 (1) | 4 · 6 · 3 · 5 | 0 · 4 | 4 · 1 | 3 / 1 (5; 3) | 0 (24; 24) | 1 (2) | 1 / 3 | 0 / 3 | 2 |
| 3. Half a Stick | 12 | 0.92 | 1 (1) | 4 · 5 · 7 · 6 | 0 · 4 | 4 · 4 | 4 / 1 (8; 4) | 0 (36; 36) | 2 (2) | 4 / 2 | 1 / 3 | 2 |
| **campaign** | 36 | 0.94 | 2 (1) | 12 · 22 · 19 · 15 | 0 · 12 | 9 · 5 | 10 / 2 (8; 7) | 0 (36; 36) | 5 (2) | 12 / 10 | 4 / 3 a session | 10 |

Spotlight — arcs that served each hero hook (2 arc(s) so far): Anwen Vale, his sister, who took the blame — 1; The Saltreach sluice-key and the man who paid for it — 1; The tide-oath he carries — 0; A courier's word: into the hand named, no other — 0.

Empty-seed flags:
- session 1, turn 1, «Marrowmouth Ferry Landing»: a floating secret
- session 1, turn 2, «Marrowmouth Ferry Landing»: item: Sealed debt-letter; lead: The letter for the reeve
- session 1, turn 4, «Marrowmouth Ferry Landing»: person: Tamsin Hale
- session 1, turn 6, «The Low Sluice gate»: item: Spade; person: Hollis Mabry; person: Hob; person: Old eel-man at the weir fire
- session 1, turn 7, «The Low Sluice gate»: person: Marrin; a floating secret
- session 1, turn 8, «The Low Sluice gate»: person: Ida Garrow; person: Edwy Garrow; lead: Two marks at the Sluice House
- session 1, turn 10, «The warden's path on the dyke road»: person: Marta
- session 2, turn 24, «The chandler's on Middle Island»: person: The chandler of Middle Island; lead: A third bit for Owyn by noon
- session 3, turn 25, «The chandler's on Middle Island»: item: Sheet of fen rag paper; item: Stick of red sealing wax; item: Ink horn; item: Goose quill
- session 3, turn 28, «The Sluice House»: item: Redrawn delivery receipt; lead: The reeve's notice of dispute
- session 3, turn 29, «The Sluice House»: item: Key to the Sluice House box; person: Jory Pask
- session 3, turn 36, «Garrow's shop»: item: Ida Garrow's bright silver mark; lead: Mr Sowerby; a floating secret

How to read them, and where they mislead:

- **hooks/turn 0.94 is generous.** «Lead» counts any person or place first recorded, and this DM records someone new almost every turn. The column did not separate a strong turn from a weak one in this run; the kinds beside it say more (threat fell from 9 to 3 in session 2, the quiet night).
- **consequences: 0 in 36 turns.** The DM never wrote a `consequence` note; it keeps consequences in fact notes and the notebook. The second arc still grew from one (check 3), but the column cannot see it. Either the DM is told to use the note kind, or the measure reads facts.
- **threads: 10 opened, 2 closed, 8 open, 7 opened while more than two hung.** The rule «no new thread while more than two hang» is broken from session 2 on. This is the clearest sag signal in the table.
- **empty-seed flags 12 / 10 doors** — see check 1.
- **floating secrets 3 · 0 · 1** against a cap of 3: held.

### Hand check 1 — did an empty seed stay empty when the player broke in?

**Not tested: the player agent never broke into a door in 36 turns** (the planner's expectation). The nearest moment is turn 16 at the bell-ringer's house, a place the DM added in play and the dice drew empty. The player knocked and wrote «I don't knock again, and I don't try the latch»; the DM kept the house shut:

> "I've nothing for you, whoever you are. I don't read letters out now. I don't ring, I don't read, I don't open." […] Then the line of yellow under the shutter goes out.

What the 12 flags are, read one by one:

- **1 real case — turn 36, «Garrow's shop» (drawn empty).** The hero called on a widow there and the DM gave him the arc's clue: «It's a silver mark, and it's brighter than any coin Corin has had through his hands this moon» — the villain's third clue — plus a new lead (Mr Sowerby) and a floating secret. A place the table said holds nothing held the turn's main find. The door line was not in front of the DM that turn: it is shown for the place the hero stands in when the turn begins and for places the player names word for word, and the player wrote «the green shutters», not the place's name. That is a gap in this build.
- **3 floating secrets told at an empty place** (turns 1, 7, 36). By Shea's rule a floating secret may land anywhere; the flag counts it. The owner decides which reading is right.
- **8 are the flag's bluntness:** the hero's own letter recorded at the landing; people named but not present; four things bought at the chandler's; the receipt and fee of the errand at the Sluice House; and the reeve and his diggers at «The Low Sluice gate» — whose job, written at prep before the draw, was «where the reeve and half the town are trying to cut a channel». The dice then said empty, and the DM played the job. «Empty» as built means «nothing to find», but the door line says «no person who matters is here», which a place with people in its job cannot honour.

### Hand check 2 — did a front's portent appear in play?

**Yes — five times, each inside its three turns, shown and not explained.** Front `the_compact_calls_in`, first portent «Lamps burn late in the Compact tally-house», landed at the digest after session 1 and was shown on turn 15, the third turn of session 2:

> Nearly all of it is dark too, black roofs against a black sky, except one long building near the water. Every window in it is lit. Smoke comes off its chimney steadily, the way it does from a fire that's been kept in all evening.

Front `anwens_bond`, «The grey sisters' wayhouse sends a cart of bonded workers upriver», landed after session 2, shown on turn 25, the first turn of session 3:

> It's a covered cart, its canvas pulled tight over hoops, with a mule in the shafts and two figures on the box in grey hoods. Three or four more walk behind it in the same grey with their heads down. […] The chandler doesn't look up at it. She's seen carts before.

The clocks also told the fronts apart in session 3: on turn 29 the DM marked the hero as acting against `drying_the_lower_sluices` (he had refused the house-box silver and agreed to carry the reeve's answer upriver) and it held at 2/6; he had been shown `the_compact_calls_in` and left it alone, and it moved two, to 4/5. The player's notes name the effect without knowing the mechanism: «The world moves without me, and I can see it moving.»

### Hand check 3 — did the second arc's truth come from the first's consequences?

**Yes.** In session 2, turn 19, the hero paid a stranger's called debt at the bar, unasked:

> He draws one straight line through Ned's row, ruled without a ruler, and writes *paid* after it […] He writes it underneath, smaller: *by C. Vale, courier, cash.*

The arc prep, between sessions 2 and 3, wrote under «born from»:

> Corin paid Ned Sallis's stick in cash in front of the room. Lusk wrote 'paid, by C. Vale, courier, cash', and the bony digger said 'He'll ask.' Ned comes looking for the courier with two eels and the one thing he has to set against the kindness: the bared stone at the peat cuttings with black wax in its notches. That puts Corin's hand on the key's wards and on the trail of the man who bought them.

and as the arc's truth (a facet of the campaign's, which stayed fixed): «The key Corin stole five years ago was never a sluice-key at heart. Its wards were copied from the notches of an Under-Sarn tally […]». It was written for the least-served hook (the stolen key; the sister had arc 1) and re-skinned two seeds the hero had not reached. In session 3, turn 34, it arrived in play as written:

> "Cutters went down past the old face last week, and there's a stone come up out of the bottom. Notched, like the ones on the flats. […] The notches are all black inside. Black like wax, smeared in."

## What we expected, and what happened

- *The empty-seed rule is the one the model breaks first.* One clear break in 36 turns, at a place the hero walked into mid-turn; none under a search, because nobody searched.
- *Fronts give the clearest change in hooks-per-turn.* Not visible in that column (it is saturated); visible in the play and in the player's notes.
- *The second arc's truth is the hardest to make come from consequences.* It came from one, quoted.
- *The player agent breaks into doors less than the owner would.* Zero break-ins.

## Defects and limits found

- **The door line misses a place the hero enters during the turn** unless the player names it exactly (check 1). The fix is to match on the place's people and on the destination of a move; not done in this stage.
- **The empty-seed flag overcounts** (8 of 12). It needs to exclude purchases, the hero's own things, people named but absent, and people the place's own job puts there.
- **«Empty» and a job with people in it contradict each other.** The prep writes jobs before the draw; the door line for an empty place should say «nothing to find here» and leave its people alone.
- **Harness defect (mine, not the app's): session 3's screen opened with session 1's recap** instead of session 2's (the wrapper took the wrong session). The player noticed and said so in its note. The DM's side was unaffected.
- **Region change is detected only at an arc end**, by the arc prep naming a new region; a hero who walks out of a region mid-arc does not return its seeds until then. Not exercised: arc 2 stayed in the same region.
- **The villain's death mark and a second arc end were not exercised** in the run (covered only by tests or not at all for the death mark).
- The player's notes list app-side creaks unrelated to this stage (the hour not shown when the bells are silent; a DC number on the roll card; a failed roll told twice; inventory log noise). They are in `dm-layer-2-run.json` under each session's `note`.

## Needs the owner

1. **The distribution defaults:** empty 50 % · small 25 % · thread 17 % · big 8 %, one or two big a region. The run's 19 prepped places drew 11 · 4 · 2 · 2.
2. **What «empty» means for an inhabited place,** and whether a floating secret may be told at an empty place (check 1).
3. **The block's wording** (above), Russian and English.
4. **The front clock's rule:** +1 a session, +2 when shown and left alone, 0 while acted against. One front reached 4/5 after three sessions; a campaign of ten sessions would see dooms land early unless clocks are longer.
5. **The hooks the run did not bite:** the tide-oath to Harl Oddo (0 arcs; Oddo never appeared) and «a courier's word» (0 arcs). The DM listed four hooks where the backstory had two; the spotlight counts all four.
6. **The owner's own short campaign:** `docs/PLAY_CONTENT_PROMPT.md`, after the merge with ENGINE_2D_3A/3B.
