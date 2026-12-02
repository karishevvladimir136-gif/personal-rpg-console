# EFFECTS_1 — one effect record, two views: spells and blows drawn on the grid and in the room

Owner (2026-12-01 21:14 → 21:17 LA): «герой резко в таверне хуярит фаербол… или магическую стрелу в одного из гостей — это же
меняет одного из гостей; как мы тут делаем?»; «эффекты — предлагаю сейчас прям доделать»; «два окна: вид сверху, как
классический TTRPG — клетки, красивые значки героев, не придумывать велосипед, как Friends & Fables — и при этом вид
комнаты… это фактически два разных вида». The record this builds on: the rules module resolves attacks and spells; the
battle renderer (ENGINE_2D_0 C → 3B) draws cells, legal moves, sight, light, fire and water as formulas, portrait tokens
with a ring and an HP bar, a battlefield painting under the formula; LIVE2D_1 Part 2 named range rings and area templates
on hover; the scene renderer (2D_1 → 3C) draws figures at the sheet's positions, light from sources, the (b) overlay over a
painting; TWO_HANDS_1 adds the walk tween and `repaintPolicy` (a figure never repaints). What is missing (`docs/TWO_HANDS.md`
§3, items 5 and 9; the planner, 21:14): **the projectile, and the one table from a resolved action to a drawn effect**.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Fable 5.2 if the session offers it — else Opus 5.5, and the
report says which**; ultracode off), branch **`claude/effects-1` from `origin/claude/engine-2d-3b`** (f286839e — the battle
files, figures, tokens; stop if `docs/runs/engine-2d-3b-report.md` is missing). Report `docs/runs/effects-1-report.md`;
progress `-progress.md`. English, briefly. Nothing to `main`. **$0 — no paid call** (the fixtures' tokens and paintings
already exist on the branch); every app, build, test and browser process with `APP_*` and `*_KEY` removed; `.env.local`
never written; synthetic fixtures (the seven ENGINE_2D_0 fights, the Greywater inn sheet); nothing from any third-party
engine or demo — Friends & Fables' public screenshots may be looked at for the **form** of a battle screen (where the
tokens, the turn order, the action bar sit); nothing taken. **Files this stage owns:** `src/lib/live2d/engine/effects.ts`,
`src/lib/live2d-gl/effects*`, additive changes to `battle-*`, `figures*`, `shapes-glsl.ts` (3B's — finished, so free),
`src/components/live2d/engine/gl-battle*`, `scripts/engine/effects-1-*.mjs`, `tests/effects-1*`. **Not touched:**
`scene-state`, `region-state`, `scene-*`, `region-*`, `sketch*` beyond a new export (3C's and TWO_HANDS_1's), `dm-loop`,
`server/dm`, `scripts/eval`, the rules module itself (it is read; what it would need is listed).

## The rule over everything (LIVE2D_1, unchanged)
The rules decide, the records remember, the renderer shows. An effect is drawn because an action was resolved and
recorded; nothing drawn changes a record. The same effect record is drawn in every view.

## Part 1 — the effect record and the table ($0)
1. **`EffectRecord`** (`effects.ts`): `{ kind, from, to, area, element, strength, duration, result }` — `kind` one of
   `projectile | burst | area | lunge | glow | mark | fall | move`; `from`/`to` an entity or a cell; `area` a template
   (`cone | line | circle | square` with size) or null; `element` `fire | cold | lightning | acid | force | radiant |
   necrotic | poison | thunder | steel | none`; `result` `hit | miss | save | half | down`. One pure function
   **`effectsOf(resolvedAction)`** maps what the rules module already returns (attack with weapon, spell with its school,
   range, area and damage type, heal, condition applied, death) to one or more records — the table, documented in the
   report with every SRD-shaped spell and attack kind it covers, and the fallback for an unknown spell (`burst` of its
   element at the target, or `glow` if it heals).
2. **The records enter the battle state** (`EngineBattleState.effects`, a short queue with timestamps) through the
   existing bridge from the turn's committed records; a replay of the seven fixture fights emits the expected records
   (test).

## Part 2 — the effects drawn, top-down ($0)
3. **The grid view** (the battle renderer): `projectile` as a small lit shape tweened along the line of cells from `from`
   to `to` (0.3 s), with a trail by element; `burst` as a disc of the element's formula (fire: flame + light + smoke that
   decays over 2 s; cold: frost that lingers; lightning: a jagged flash 0.2 s; force: a pale ring); `area` as the
   template drawn once at cast, then the burst inside it; `lunge` as the attacker's token nudged a third of a cell toward
   the target and back (0.25 s); `glow` as a ring pulse on the target (1 s); `mark` as a small icon beside the token
   (prone, burning, blinded, poisoned, grappled — procedural glyphs, no files) that stays while the condition is on
   record; `fall` as the token laid on its side with the ring dimmed; `move` is the walk (TWO_HANDS_1's, or a straight
   tween if it has not landed). Light from a burst reaches the sight/light pass for its duration (a fireball lights the
   cave). Reduced-motion: every effect becomes its final frame.
4. **The screen's form** (the owner: «не придумывать велосипед»): the grid, the turn order as a row of small tokens
   along the top, the action bar for the hero's turn (move · attack · cast · item · end) along the bottom, the hovered
   thing's name; range ring and area template on hover as LIVE2D_1 Part 2 named. One screenshot per fixture fight.

## Part 3 — the same effects in the room ($0)
5. **The scene view** (the scene renderer, additive): the effect records are drawn at the figures' positions in the scene
   — `from` and `to` resolved to the figures' screen points (the sheet's `people` `at` positions, or the ruler-placed
   points of 3C), the projectile tweened between them in the scene's perspective (scaled by depth: smaller toward the
   back wall), the burst at the target's point with its light entering the scene's light pass (a fireball lights the
   counter and the faces), `lunge` and `glow` and `mark` and `fall` on the figures as in Part 2. The painting is never
   repainted by an effect; what an effect changes on record (a burnt table) goes to `repaintPolicy` after the turn, not
   here.
6. **Two views, one key** (`gl-battle*`): a fight opens top-down; `V` (and a button) flips to the room; on screens wider
   than 1200 px the other view lives as a corner card (a quarter size) and the effect plays in both at once; the text box
   and the ribbon are the surface's (TWO_HANDS_1) and are not touched here — the flip is inside the picture.
7. **The inn fixture played twice**: the Greywater inn sheet with eight guests (synthetic people, two drunk by their
   record) — a scripted sequence: magic missile at one guest (projectile + fall, seven others unchanged), fireball at the
   hearth corner (area + burst + light; the marks on two guests), a sword lunge, a heal — screenshots of both views at
   each step, desktop and phone; the figure count before and after (8 → 8; one down).

## Part 4 — proof
8. Tests: `effectsOf` on a table of resolved actions (every kind, the fallback), the queue's timestamps, the reduced-motion
   path, the two views reading the same record; the headless battle check re-run (state → drawn → click → intent) with
   effects on; typecheck, zero-warning lint, build, the full suite.

## What the report holds
Four lines at the top: the table covers N action kinds (the fallback named) · the eight effects drawn top-down (8/8 or
the first missing) · the same in the room (8/8) · the two-views flip and the corner card (yes/no) — each a number or the
first failing step; the screenshots; the model that wrote the stage; «Needs the owner»: the look of each element, the
durations, whether a fight opens top-down or in the room, and what the rules module would need to carry (listed).

## What we expect (recorded, not scored)
Planner: the table covers the SRD spells and attacks with eight kinds and under a dozen fallbacks; the projectile in the
room is the effect the owner notices first, the fireball's light on the faces the one that makes the room view earn its
place; the corner card jars on narrow screens and is turned off there. Owner: by the inn sequence's screenshots.

## Launch prompt
«Read `docs/stages/EFFECTS_1.md` to the end and `docs/TWO_HANDS.md` (both on `origin/claude/handoff`), then on
`origin/claude/engine-2d-3b`: `docs/runs/engine-2d-3b-report.md`, `src/lib/live2d/engine/battle-state.ts`,
`src/lib/live2d-gl/{battle-*,figures*,shapes-glsl.ts}`, `src/components/live2d/engine/gl-battle*`, and the rules module
that resolves attacks and spells (find it; read, do not edit). Branch `claude/effects-1` from `origin/claude/engine-2d-3b`
(stop if its report is missing). ENGINE_2D_3C, TWO_HANDS_1, ENGINE_TOWN_0 and DM_LAYER_2 ran or run in parallel on other
files: own only the files the stage names; change scene/region/sketch files only by a new export; never touch `dm-loop`,
`server/dm`, `scripts/eval` or the rules module. Do Parts 1–4 in order, commit and push after each; no paid call; every
process with `APP_*` and `*_KEY` removed; never write `.env.local`; synthetic fixtures only; nothing from any third-party
engine or demo. Write `docs/runs/effects-1-report.md` with the four lines at the top and the model that wrote it; push
with all screenshots. Nothing to main. English, briefly.»

## Amendment 1 (2026-12-01 21:24 LA, the owner: «а глянь плз») — Friends & Fables' combat screen, looked at
The planner read their public patch notes (fables.gg, «Combat V3», 2025-03-29) in the browser. Their form: **the chat is
the surface** — narration, the player's lines, system lines («Wei Lian moves 28 feet northeast to (18, 11)») and roll
cards inline in one wide column; **the battle map is a small panel at the top right**, the combatant list under it as
cards with a state badge («Unscathed», «Minor Injuries») and condition chips («Blinded»), an «Edit Encounter» button; the
AI moves tokens when told, and by their own words «only sees the positioning of the tokens + a text description of the
map», not obstacles. Nothing of theirs is taken; what their form confirms for ours: the combatant list with state badges
and condition chips beside the picture (our `mark` kinds, as chips in the ribbon's margin); roll cards inline (we have
them); system lines for moves in the ribbon. Where ours differs by design: the picture is the surface and the ribbon
beside it (TWO_HANDS §6), the rules see the whole field (cells, sight, cover — ENGINE_2D_0 C), and effects are drawn,
not only logged. The owner, 21:21: **one key flips the two views** — confirmed as Part 3 item 6 stands.

## Amendment 2 (2026-12-01 21:46 LA, the owner: «я скорее о том, что у них как раз реализация карты с клеточками», and the «Initiative Rolled» card) — the grid's rulers and the initiative card
Two forms from Friends & Fables, taken as form only:
- **The grid with coordinate rulers** along the map's top and left edges (their cells are addressed «(18, 11)» in the
  system lines), zoom buttons and a grid toggle in the map's corner. Ours already has cells, legal moves and the `#`
  toggle (3B); Part 2 item 4 gains the rulers (numbers every cell, faint, in the map's margin, not over the painting) and
  the same addressing in the ribbon's move lines («Bren moves 4 cells north-east to (7, 3)»), so a player can say «go to
  (7, 3)» and the sentence is a legal intent.
- **The initiative card** at a fight's start: one card per combatant in order — the order number, the portrait token, a
  d20 glyph with the modifier badge and «= total», party cards in the campaign's party colour, foes in the foe colour —
  drawn from the rules' initiative record (we roll it already); shown once in the ribbon when the fight opens and
  collapsed to the turn-order row along the picture's top (Part 2 item 4) after. Reduced-motion: no dice animation.
- *Amendment 2, continued (22:11 LA, the owner on their zoomed battle map: «клетки — точно оставляем; пунктиром радиус
  показывается; колёсиком приближать и отдалять»):* the grid stays, always, in battle (quiet lines; the `#` toggle only
  changes their weight); **hover on a cell or token shows «(x, y) · name»**; **the range radius** of the acting token's
  chosen weapon or spell as a dotted circle round it (LIVE2D_1 Part 2's ring, now on the picture), the area template inside
  it on a spell; **mouse-wheel zoom** centred on the cursor and drag-to-pan (the +/− buttons stay for touch), «fit» back to
  the whole field; the turn-order row collapsible. The same hover and zoom on the region and town maps («(x, y)» there is
  the mark's name only).
