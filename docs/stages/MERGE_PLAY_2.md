# MERGE_PLAY_2 — one branch for the owner's test game: the renderer, the painted layer, the content layer, the surface

Owner (2026-12-01 19:00 LA): «я запустил все наши промпты. дождёмся, как всё закончится, СОБЕРЁМ всё, и я тогда уже сам
сыграю тест-партию, и на базе этого сделаем фиксы.» Seven branches now carry the game, all from one base —
`origin/claude/engine-2d-2` (ce66cce7 / 3b7e89e3 = play-1 + ENGINE_2D_0 C + 2D_1 + 2D_2): **`claude/engine-2d-3a`**
(obedience, the ruler, 21 kinds, the look step, the coast campaign), **`claude/engine-2d-3b`** (the battle painting, figures,
portrait tokens; written by Fable 5.2), **`claude/engine-2d-3c`** (three ways to paint a scene, GPT as a painter, towns by the
water — from 3a), **`claude/two-hands-1`** (the surface, click = turn, the lifecycle with look-ahead, the walk, the repaint
rule — from 3a), **`claude/engine-town-0`** (the agent towns replayed, distance made real — from 3a), **`claude/dm-layer-2`**
(seeds, fronts, arcs, the villain, dispositions, the content metrics, the three-session run). This stage makes
**`claude/play-2`** — the branch the owner plays on, and the one `docs/SANDBOX.md` points at next.

**Do not start until five of the six branches carry their report** (`docs/runs/<stage>-report.md` on engine-2d-3a, 3b, 3c,
two-hands-1, dm-layer-2); if one of those is missing, stop and say which. **`engine-town-0` is optional** (amendment 2):
merge it if its report is on the branch when this stage starts; if not, leave it out, say so in the report, and it is
folded in by a later merge — the owner's game does not wait for it. Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Opus 5.5**, ultracode off). Report
`docs/runs/merge-play-2-report.md`. English, briefly. Nothing to `main`. Paid calls only in step 6 (one scripted
walk-through on the surface with real paintings: fal with `FAL_KEY` from `APP_FAL_KEY`, Anthropic via OpenRouter pinned —
the app's own doors; **ceiling $10**, guard $8, ledger `docs/runs/merge-play-2-ledger.json`); `.env.local` never
written; every other app, sandbox and test process with `APP_*` and `*_KEY` removed. The researcher kit untouched.

## Steps
1. **Read every report first** — all six, whole — and list in the progress log what each branch owns and where two touch
   the same file (expected: `figures.ts` (3b additive, 3a/3c readers), `scene-state.ts` / `region-state.ts` (3a → 3c; two-hands
   and town add exports), `gl-host.tsx` and the preview sets, `scripts/engine/*` shared helpers (`fal-ledger.mjs`), `clock.ts`
   (dm-layer-2's `Front` re-export vs two-hands' reads), `DEV_STATUS.md`, `docs/CLOUD.md`). Then
   `git checkout -b claude/play-2 origin/claude/engine-2d-3a` and merge in this order: `engine-2d-3b`, `engine-2d-3c`,
   `two-hands-1`, `engine-town-0`, `dm-layer-2`. **Resolve conflicts by hand, never by taking one side whole**; every
   conflict and its resolution in the report.
2. **The decisions already taken by the owner** (2026-12-01), applied here, not re-asked: portrait tokens are the default
   figure way wherever the campaign has them, the procedural figure the fallback (3B «Needs the owner» 1); the grid only round
   the legal moves with the `#` toggle (3B 2); side colours from the campaign's look, not fixed verdigris/rust (3B 3); the three
   battle paintings that added things stay out (3B 4); the painter per scene way as the owner picks on 3C's rows — **if he has
   not picked by launch, the way with the best found/lost on 3C's table, named in the report**; Nano Banana Pro as the
   painter, GPT only where 3C's table says it won a column; FLUX.2 [flash] and canny not used; the rim list and the detail
   pass for every town (3C Part 3) on.
3. **The player's notes from DM_LAYER_2's run**, as fixes on the merged branch (the player agent's own words in the run
   record, sessions 1–2): the **hour or the tide-hour in the status line** (the campaign clock exists — show it, and when
   the setting has no bells let the DM's turn carry «by the light, about …»); the **inventory diff without noise** (no
   `+ Dagger; + Dagger; − Dagger ×2`; other people's exchanges never in the hero's changes); **journal lines say what
   changed**, not «updated»; **out-of-game notes only when the prose did not carry it** (no restating a failed roll in
   brackets); **a DC ladder** so that a check with a person under the floor is not «ordinary» (the rules module's
   difficulty words, used by the DM's instructions); a **length reminder** in the DM's instructions (do not re-describe what
   the hero just did). Each as a small change with a test or a prompt line, listed in the report; nothing else of the DM
   loop touched.
4. **Both sides' tests green after the merge:** every stage's own test file (engine-2d-1/2/3a/3b/3c, two-hands-1,
   engine-town-0, dm-layer-2), the headless checks of all routes (scene a/b/painted, region, battle formula/tiles/painting,
   the surface, the town replay), then the full chain: `pnpm install`, typecheck, zero-warning lint, build, `pnpm test`
   (name the exact count), `pnpm check:researcher`.
5. **The owner's play prompt**: `docs/PLAY_PROMPT.md` — one local-session prompt that folds `PLAY_PAINTED_PROMPT.md` (3A)
   and `PLAY_CONTENT_PROMPT.md` (DM_LAYER_2) into one: on `claude/play-2`, the sandbox (ports 4432x, never his real
   database or 3000), the wizard with his own world words and the look step, the surface as the main screen, play to the
   first arc end; what to screenshot (every place on arrival, the region, the town, one fight, the talk window), the three
   doors to break into, what to note where (a `docs/runs/play-2-owner-notes.md` he fills; never his dialogue into the public
   repository — the notes file is for his words about the game, not the game's words). Both older prompts kept, pointed at
   this one.
6. **One scripted walk-through on the surface, paid** (two-hands-1's `two-hands-1-walk.mjs` on the merged branch): a fresh
   synthetic campaign by the wizard with the look step, twelve turns, the content layer on (seeds at the door), the stopwatch
   columns, screenshots desktop and phone at every step; the DM through OpenRouter pinned, paintings on Nano. The report
   quotes the sketch-time and painting-time medians beside two-hands-1's own.
7. `docs/CLOUD.md`: a row for `claude/play-2` in «Where the application lives» (and the play-1 / engine rows the planner
   owes). Push `claude/play-2`.

## What the report holds
Five lines at the top: merged with N conflicts (listed) · the decisions applied (6/6 or which not) · the player's-notes
fixes (n of 6, each named) · suite count · the paid walk-through (12/12 or the first failing step; sketch/painting medians;
$). Then the conflicts, the fixes, the chain, the walk-through's log, `PLAY_PROMPT.md` in full, and «Needs the owner»:
nothing to decide before he plays — only what to look at.

## Launch prompt
«Read `docs/stages/MERGE_PLAY_2.md` to the end (on `origin/claude/handoff`), then the six reports whole:
`docs/runs/engine-2d-3a-report.md` (on `origin/claude/engine-2d-3a`), `engine-2d-3b-report.md` (3b), `engine-2d-3c-report.md`
(3c), `two-hands-1-report.md` (two-hands-1), `engine-town-0-report.md` (engine-town-0), `dm-layer-2-report.md` (dm-layer-2)
— if any of the first five is missing, stop and say which; `engine-town-0` is merged only if its report is there (amendment 2). Make `claude/play-2` as the stage says: merge by hand in the stage's order, apply
the owner's decisions, make the player's-notes fixes, every stage's tests green, the full chain, `docs/PLAY_PROMPT.md`, the
paid walk-through on the surface (ceiling $10, the app's own doors, the ledger), the CLOUD.md row. `APP_*` and `*_KEY`
removed from every other process; never `.env.local`; the kit untouched. Write `docs/runs/merge-play-2-report.md` with the
five lines at the top; push `claude/play-2`. Nothing to main. English, briefly.»

## Amendment 1 (2026-12-01 20:4x LA, the owner on the 3C pictures: «а как тут шахта оказалась? а тут мост посередине реки. но в целом санберст весьма хорош») — two layout lines and the painter
- **The map thing of an office is a house, not the kind's thing.** Greywater's «the Mine Office» took the head noun «mine» and
  was drawn as a headframe with a spoil heap at the square (`region-state.ts` / `region-things.ts`): a place whose role names
  an *office, house, hall, shop, counting house* gets the building thing with a sign, whatever noun comes with it; the kind's
  thing (headframe, cairn, tower) is for the place itself. The way out towards a place is drawn as a **signpost**, never as
  the destination's thing (the second headframe at the town's edge).
- **A bridge stands where the way crosses the water.** Vell's Reach's «the Old Bridge» sat at the river's middle by the rim
  rule («the middle first»); a rim place with *bridge, ford, ferry* in its words goes to the point where a way out crosses
  the river — the road leads onto it and continues on the far bank. Tests for both lines in the merge's own test file.
- **The painter for the owner's game, by task (the owner, 20:52: «для таких штук Nano Banana Pro оч хороша» on the town
  replay; 20:41: «санберст весьма хорош» on the scenes):** **Nano Banana Pro edit for everything seen from above** — the
  region, the towns, the battlefield (3B: median 0.7 %; 3A region max 0.1 %; the agent towns) — and **`gpt-image-2.5-sunburst`
  through the app's own OpenAI door for everything at eye level** — the scenes by the sketch route (3C Way B: 32/35 against
  Nano's 18/35 once depth is asked for; $0.04–0.05 a picture). Each is the other's fallback when its key is absent or a call
  fails. The owner's eye may still override per scene on 3C's rows. `APP_OPENAI_API_KEY` stays in the cloud environment;
  the sandbox app reads it by name.

## Amendment 2 (2026-12-01 20:49 LA, the owner: «а вот зачем таун енжин дождаться?») — the town is optional
ENGINE_TOWN_0 is the research line's replay and its own files; nothing in the owner's game depends on it. The merge starts on
the five game branches' reports; `engine-town-0` goes in only if its report is already on its branch, else later.

## Amendment 3 (2026-12-01 20:54 LA, the owner: «надо будет потом потестить, чтобы всё равно был один стиль, не было разнобоя»)
Two painters, one look: both take the same campaign style reference (Nano as the edit's reference image, Sunburst as its
reference picture) and the same look words. The merge's paid walk-through (step 6) ends with **one strip per campaign** —
the region map and the town (Nano) beside two scenes of the same places (Sunburst), in one row, desktop width — in the
report under «Style drift», with the planner's palette distance (mean hue/saturation/value of each picture against the
style reference, one number each; recorded, not scored) and the owner's eye deciding. If the strip reads as two games,
the fallback is one painter for all, chosen by the owner on that strip; the test is repeated in the owner's own game
(`PLAY_PROMPT.md` asks for the region, the town and a scene in one screenshot each).

## Amendment 4 (2026-12-01 20:59 LA, the owner: «да, согласен») — one look for two painters: the grade, the map twin, the palette words
The quick test on the pictures already made (the planner, 20:5x; the strip on the owner's page): against Greywater's style
reference the Sunburst scenes sit within ±0.09 in mean saturation and value, the Nano maps are +0.28 / +0.18 in saturation
— the drift is between **map and reference**, not between the painters: the one reference is an eye-level landscape and
the map painter never sees «this world from above». Three changes, in this order:
1. **The grade in the renderer ($0, every painter, every old painting).** The GL layer's light/weather pass gains a tone
   step: each painting is pulled towards the campaign reference's mean saturation and value (two numbers per campaign,
   computed once from the reference, stored with the campaign's media; a strength 0–1, default 0.6, in Settings → World
   style). Deterministic, instant; the sketch, the hotspots and the figures are untouched. A test with a synthetic
   over-saturated picture: after the grade its |Δsat| and |Δval| to the reference ≤ 0.10.
2. **The map twin of the reference.** The look step («The look of this world») makes, for the chosen look, a second
   reference — the same world seen from above as a painted map, the same look words and palette, one picture
   ($0.03–0.15, once per campaign; FLUX.2 [pro] or Nano as the look step already uses); stored beside `style.jpg` as
   `style-map.jpg`. The map painter (Nano, everything from above) takes the twin; the scene painter (Sunburst, eye level)
   takes the landscape. The fixtures (Greywater, the Saltreach) get their twins in this stage.
3. **The palette in words.** Eight swatches drawn from the reference (k-means on the picture, once) go into both painters'
   prompts as words («only this palette: …; muted, overcast; no bright greens») beside the look words.
The measure, in the report's «Style drift» (amendment 3): for every picture of the walk-through campaign, |Δsat| and
|Δval| to the campaign reference, target ≤ 0.10 each (recorded, not scored; the owner's eye on the strip decides); the
hue number is dropped — a mean hue over a picture with water and roofs means nothing.

## Amendment 5 (2026-12-01 21:00 LA, the owner on TWO_HANDS_1's walk-through frames: «вот это уже прям ближе к теме. только эти кружки бросаются очень в глаза») — quiet hotspots
The hotspot rings on the painted scene are too loud. On the merged branch: at rest a hotspot is a small warm dot (4 px,
the campaign's accent, 60 % opacity) or nothing when the text box has focus; the ring and the name appear on hover, on
touch-hold and on keyboard focus; a thing the DM named this turn (in «now») may pulse once. One toggle in Settings → World
style: «Show all hotspots». The battle grid and the map marks are not changed by this. Screenshots of the same scene at
rest and on hover in the report.

## Amendment 6 (2026-12-01 21:01 LA, the owner on the walk-through's town map: «и вот тут какая-то ну такое…») — the first frame is the (b) render, and maps paint too
The town map shown in play was the **painter's colour-coded sketch** (kind colours for the lots, land rings) — made for
Nano, not for eyes. On the merged branch: (1) **the first frame the player sees is the (b) render** (ENGINE_2D_1's
procedural town and region: roofs in one palette, streets, the square, the land classes as land) — the colour-coded
sketch stays an internal PNG that only the painter receives; the same for scenes (the (b) scene, not the flat-colour
sketch). (2) **The region map and the town map enter the place lifecycle** exactly as scenes do (if TWO_HANDS_1's report
says they do not yet): sketch → Nano edit with the map twin of the style reference (amendment 4) → the painting fades in
over the (b) render; prepared on approach like any place (the town when its region route is taken; the region at
campaign start). Screenshots of a town at its first frame and after the painting in the report.

## Amendment 7 (2026-12-01 21:08 LA, the owner: two modes, and «где видеть ответ ДМа») — the ribbon and the slider
`docs/TWO_HANDS.md` §6, built on the merged branch: the DM's reply in a ribbon beside the picture (desktop right, phone
below), the text box at the ribbon's foot; NPC lines as speech lines by their figures with the full line in the ribbon;
a named thing's hotspot pulses once; record changes and rolls as cards at the picture's edge; a big reply (scene change,
fight start, > N words; N = 180 by default, a setting) opens the ribbon full with the picture as a corner card, one key
flips by hand; the layout slider 2D / hybrid / classic (70/30, 50/50, 0/100), remembered per campaign — the classic
position is the play screen as it is today. Screenshots of all three positions, desktop and phone, in the report; the
walk-through (step 6) runs in the 2D position.

## Amendment 8 (2026-12-01 21:2x LA, the owner: «эффекты — предлагаю сейчас прям доделать») — EFFECTS_1 joins the merge if its report is in
`claude/effects-1` (from engine-2d-3b; `docs/stages/EFFECTS_1.md`: one effect record from the rules' resolved action, drawn
top-down and in the room; the two-views flip) is merged after `two-hands-1` **if `docs/runs/effects-1-report.md` is on its
branch when this stage starts**; otherwise left out and said so, like the town (amendment 2). Expected overlap: 3B's battle
and figure files (effects-1 changes them additively) and `gl-battle*`.

## Amendment 9 (2026-12-01 21:47 LA, the owner's Friends & Fables roll card: «а вот») — the roll card and the turn toast in the ribbon
Form taken for amendment 7's ribbon cards (§6 item 2): **the roll card** — the actor's portrait, the check's name («Melee
attack», «Stealth»), the bonuses spelled out («+5 Strength · +3 Proficiency»), the target in a corner (AC or DC — shown by
default; the DM_LAYER_2 player agent asked for it, 12-02), one large die face with the rolled number, the sum line
«2 + 8 = 10», the verdict word in the result colour (hit / miss / success / failure / critical); a natural 20 or 1 gets its
own colour. The card is the rules' record drawn, never a second roll. **The turn toast** at the picture's edge («Your turn,
Bren») when the initiative reaches the hero. Both in the merged branch's ribbon; screenshots in the report. Not taken:
their collapsible «Thoughts» on the DM's message — our DM's private tail and hidden layer stay hidden by the stage rule.

## Amendment 10 (2026-12-01 21:5x LA, the planner, from the TWO_HANDS_1 and ENGINE_TOWN_0 reports read whole) — what the two reports hand the merge
From **TWO_HANDS_1** (815d124f → 5c1bdf8e; written by Opus 5.5 — Fable 5.2 was not offered; $5.23): the surface works (26/26),
click → sentence → turn 12/12, the walk, the repaint rule; the look-ahead had the sheet before the click in 2 of 4 places —
**the other two did not exist on record until the DM created them in that turn**. Its «what the DM loop would need» list
becomes part of step 3 (the DM-side fixes), each small, each with a test or a prompt line: (a) **the DM loop records the
places a scene names as `known`** (not only on arrival) so the look-ahead can prepare them and the map can offer them;
(b) **«who is present» is kept current** in the play configuration so a named person is clickable (no «talk» was possible
in twelve turns); (c) **one hidden-layer prep in flight per campaign** (five ran at once in the first minute, $0.95);
(d) the bookkeeper's record diff writes a new sheet revision when a feature changes (a broken barrel, a fire), so
`changed` is reached from play; (e) the sheet writer gives each thing a rough place (left/middle/right, back/front) and
records a person it names as an entity; (f) the region prep is written when a map first needs it, not only by the region
painter. Also: the wizard's «Loading Worlds…» hang when «New campaign» is pressed before the library has read its list
(finding 4) — fixed; the surface may ask for the Stage V turn frame as the text screen does — **no** (the place's painting is
the picture; the moment picture is a later card, TWO_HANDS §7). The verbs' wording, the phone box, the speeds: as built.
From **ENGINE_TOWN_0** (→ 15cb5990; $9.95): merged as an optional preview (amendment 2); `eslint.config.mjs` gains an ignore
for the frozen TOWN harness (`scripts/town-*`), and `tests/anthropic-providers-1.test.mjs` an allow-line for
`scripts/town-1/providers.mjs` (frozen, byte-identical to town-11) with a comment; `DEV_STATUS.md` one section for the
whole merge. The embodied option stays off; its two TOWN decisions (the arrival notice; splitting a crossing) are the
owner's, for the next TOWN week, not here.
**EFFECTS_1** (`claude/effects-1`, Part 1 at 21:42 LA) is still running: by amendment 8 it is merged only if its report is on
its branch when this stage starts; otherwise a second, small merge brings it onto `play-2` afterwards.
- *Amendment 9, continued (21:55 LA, the owner: «хорошо реализовано у них, симпатично» on the attack + damage cards):* the
  damage roll is **its own card** after the hit, with the die drawn **in its own shape** — d20 icosahedron, d12 dodecahedron,
  d10, d8, d6, d4 — the sum line and «9 damage» in the damage colour; several dice (2d6) as a row of faces; the DM's one
  line of narration sits between the attack card and the damage card, as the record orders them. Procedural glyphs, no
  files; the campaign's accent for the frame.
- *Amendment 9, continued (22:14 LA, the owner: «вот эти штуки тоже удобные весьма, хороший UX/UI, можно взять»):* **the
  pending-rolls bar** — when a turn leaves rolls for the player (the app's own «presses»: damage per hit, saves), one bar
  at the ribbon's foot: «2 damage rolls remaining · Roll all ▾ · one by one», each roll becoming its card as it lands; **one
  card per attack** on a multi-attack spell (three rays → three cards, the DM's line between saying which hit); **the
  resource line** after a cast — «Scorching Ray (level 2) · level-2 slot used ●○○» with the slot dots from the sheet.
- *Amendment 9, continued (23:45 LA, the owner on their natural-20 card: «вот это прикольно»):* **a crit is a card state,
  not a bigger number** — on a natural 20 (or a natural 1) the whole roll card changes: the frame and its corners light in
  the party colour (a nat 1: the foe colour, dimmed), the die keeps its shape, the verdict line reads «CRITICAL SUCCESS» /
  «CRITICAL FAILURE» in caps, the glow fades over a second; the pending card it came from flips to «✓ Rolled». Reduced
  motion: the colour without the fade. The same state on the damage card when the hit was a crit (the doubled dice shown
  as two rows).

## Amendment 11 (2026-12-01 22:19 LA, the owner on their DM asking «who should the five darts target?»: «очень хороший момент — ДМ спрашивает и уточняет») — the choice stays the player's
On the merged branch, in step 3 (the DM-side fixes): **when an action leaves a choice that is the player's — targets,
how to split darts or healing, which of several doors, upcast level — the DM asks one question and does not resolve**;
the turn is not advanced, no roll is made, the resource is not spent until the answer (theirs spends the slot first; ours
waits). One line in the DM's instructions beside the content block, with a test on a fixture turn («magic missile at
level 3, two foes present» → a question, no roll). On the surface (TWO_HANDS): the question carries **choice chips** in the
ribbon, and the picture offers the same choice by click — the two cultists' tokens light as targets, each click adds a
dart («3 · 2»), Enter sends the split as the sentence. The owner's test game looks for it: cast something with a choice
and see whether the DM asks.

## Amendment 12 (2026-12-01 22:24 LA, the owner on their companion reacting in a scene: «хорошее партийное взаимодействие — напарник участвует в сцене») — the companion in the scene, and the hour line
The app has a **«Companion initiative»** style field (`dm-style-controls.tsx`: «Let companions pursue supported goals
within their knowledge. Never decide for the player.») and the companion-knowledge rule in the DM's context. On the merged
branch: (1) its default for a new campaign is **on at the middle setting** (a companion speaks or acts unprompted when the
scene gives it a reason — a thing found, a threat, a choice — at most once a turn, never deciding for the hero); the
walk-through (step 6) runs with a companion in the party and the report quotes the first unprompted line, or says there
was none; the owner's play prompt asks him to take a companion and watch. (2) **The companion's line in the ribbon carries
its avatar before it** (TWO_HANDS §6 item 2; their form). (3) **The hour line**: the DM's turn opens with «[time of day ·
day · place]» drawn from the campaign clock (not from the model's memory) — the DM_LAYER_2 player agent's ask and the
status-line fix of step 3, now also at the head of each turn in the ribbon. (4) **The «changes this turn» card** keeps its
collapsed one-line form with the character's avatar («+ vial, + key …»), as the surface already draws it.

## Amendment 13 (2026-12-01 22:33 LA, the owner on their generated dungeon chamber: «но сделано хорошо. у нас должно быть не хуже») — density as texture, truth as things
Their room is dense because the painter invents props the rules never see; ours is true because the sketch holds only
what is on record — and therefore sparser. On the merged branch the battle and scene painting prompts gain one clause
(3B's rule kept: a painting may never add a wall, a pit or a door): **«fill the floor and walls with texture, not things —
rubble, straw, soot, chains, stains, moss, cracked flags — nothing that a hand could pick up or hide behind»**; the ruler
checks it as before (things found / lost; a painted prop that is not on record counts as «other»). The report shows the
seven 3B fights repainted with the clause beside the old paintings, and the owner's test game puts its first fight beside
this reference by eye.

## Amendment 14 (2026-12-01 22:42 LA, the owner on their narration: «текст у них хороший… нормальный язык, и сообщения не по 3 листа. хороший RPG-язык без выворотов») — length and register defaults
Their plainness is a setting (their campaign's context blocks: «simple, clear language, avoid metaphors», «short
responses, 1–2 paragraphs»). On the merged branch, step 3's length reminder becomes a **default register for English**
beside the voice layer: a turn is one to two paragraphs unless a scene change or a fight asks for more; plain words,
no figures of speech stacked on each other, no re-describing what the hero just did; a companion's line short, with its
avatar; «What do you do?» or a concrete prompt at the end. Exposed as one setting, «Narration: plain · literary», default
**plain**, the DM_LAYER_2 run's register being the literary one (the owner compares the two in his test game and says).
The Russian register keeps VOICE's rules; the same length default applies.
- *Amendment 14, continued (23:39 LA, the owner on their interrogation scene: «без метафор за метафорами… хороший и чёткий, но при этом всё равно есть описания»):* plain is not bare. What their plain register keeps, and ours keeps too: **one physical detail per beat** (a dented waterskin, the stopper pulled with the teeth, water on the face — things a camera would see, not what they are «like»); speech inline, each line with its speaker's avatar chip; the hour line first; a companion who offers two ways and asks, instead of the DM listing options. **Names in the narration are links**: a person's, place's or thing's name in the ribbon's text links to its record (the sheet, the person card, the known place) — the hover and the click the picture already has (TWO_HANDS §6), now also from the words. No metaphor stack, no second adjective where one noun does it.

## Amendment 15 (2026-12-02 00:01 LA, the owner on their DM refusing «dirt in his eyes with my Mage Hand» twice by the letter: «я не вижу проблему, почему так нельзя») — a ruling, not a wall
On the merged branch, in step 3 (the DM-side fixes), one line in the DM's instructions beside the DC ladder: **an action
the hero could plausibly try in the world is never answered with «the rules don't allow it»; the DM rules.** The letter of
a rule is the *ceiling* of the effect, not a refusal: Mage Hand cannot make an attack, so dirt in the eyes is not an attack
and does no damage — it is an improvised action: a check from the DC ladder (here the hero's spellcasting ability against
the target's Dexterity save, «hard» if the target is watching), on a success a modest, short effect (disadvantage on the
target's next attack, or blinded until the end of its next turn), on a failure the action and the dirt spent; the cost named
before the roll («it will take your action and the hand's turn»). The DM offers the ruling and asks (amendment 11) rather
than listing spells instead. A test on a fixture turn: «scatter dirt in the cultist's eyes with Mage Hand» → a check is
asked, no refusal, the effect's ceiling stated. The owner's test game looks for it: try one thing the rules don't name.
