# EFFECTS_1 — one effect record, two views: spells and blows on the grid and in the room — report

- **The table covers 14 action kinds and 62 spells by name** (attack: melee, ranged, natural; spell: missile, touch, on the target, area at a point, area from the caster, heal, blessing; a heal with no spell named; a condition; a fall; a walk). **The fallback for an unknown spell: a burst of its element at each target it touched, a glow if it heals** (10 fallbacks in all, listed below).
- **The eight effects drawn top-down: 8/8** — projectile `fight-lair-2-projectile`, burst `fight-winter-2-burst`, area `fight-hall-2-area`, lunge `fight-mine-2-lunge`, glow and mark `fight-village-2-glow-mark`, fall `fight-ford-3-fall`, move `fight-ford-2-move` (`docs/runs/effects-1/top-down/`, one screenshot per fixture fight; the inn's grid view in `inn/`).
- **The same in the room: 8/8** — the inn sequence in the room view: projectile `inn-1-missile-flight-room`, burst `inn-1-missile-burst-room`, fall `inn-1-tam-falls-room`, area `inn-2-fireball-burst-room`, mark `inn-2-fireball-end-room`, move `inn-3-walk-room`, lunge `inn-3-lunge-room`, glow `inn-4-heal-room` (`docs/runs/effects-1/inn/`, desktop).
- **The two-views flip and the corner card: yes** — `V` (and the button) flips top-down ↔ room; over 1200 px the other view is a corner card and the effect plays in both; on a phone no card. Headless check **18/18** (production build): the flip, the card, the same turn begun in both views (4 of 4 effects in each).

**Written by Claude Opus 5.5** (the session's configured and last-served model, as the session itself reports; Fable 5.2 was not
the session's model), the coder of this stage; one session, 2026-12-02. Branch **`claude/effects-1`** from
`origin/claude/engine-2d-3b` (f286839e; `docs/runs/engine-2d-3b-report.md` present). Commits: Part 1 3ad67727 · Part 2
3b6f29e2 (+5850684d, `next-env.d.ts` restored) · Part 3 2e190980 · Part 4 (this report). Progress log:
`docs/runs/effects-1-progress.md`. Nothing to `main`. **$0 — no paid call** (no model, no painter: the paintings and
tokens already on the branch). Every app, build, test and browser process ran with every `APP_*` and `*_KEY` variable
removed; `.env.local` was never written. Synthetic fixtures only (the seven fixture fights, the Greywater inn sheet).
Nothing from any third-party engine or demo; no Friends & Fables screenshot was opened in this session — the form
(turn order on top, action bar at the bottom) follows the stage text and Amendment 1.

## What the stage text assumed and the repository holds

- **«The rules module that resolves attacks and spells»** is `src/lib/live2d/battle/rules.ts` (`attackRuling`, `damageRuling`)
  with the combat tool that calls it (`src/lib/gameplay/dm-loop/execute.ts`, `fightAttack`, `combat hp`, `combat
  condition`; read, not edited). **It resolves attacks; it holds no spell record.** A spell reaches the records only as
  the words of a log line (`what`: «огненный луч», «fireball») with a damage line per creature, and a heal only as hit
  points going up. So the table reads spells by their name (`SPELLS`, English and Russian), and the bridge reads the
  turn from what was committed: the fight's new log lines, each fighter's conditions, hit points and cell.
- **«The seven ENGINE_2D_0 fights»** (as 3B found) are seven rounds of two fights. The replay uses all of them: the ford
  1→4 and the lair 1→3 as their rounds record them, and one written second round for each of 3B's five fields (winter,
  mine, village, inn, hall), committed the way the combat tool writes (log lines, hit points, conditions, cells).
- **On this branch the room (variant a) draws people only as hotspot rings**; the figures are the scene layer's later
  work (3C). The room view here draws the people itself, as the battle's procedural figure, in its own layer over the
  scene renderer — `scene-*` untouched. If 3C's scene draws figures in (a), the merge keeps one of the two.
- **The scene state carries no entity id per person**; the room takes the sheet's `people[].entityId` in the same
  order (the scene state is built from the sheet in that order). A later stage could add it to `EngineScenePerson`.
- **TWO_HANDS_1's walk had not landed**: `move` is a straight tween (0.12 s a cell, 0.3–1.5 s).

## Part 1 — the record and the table (`src/lib/live2d/engine/effects.ts`)

**`EffectRecord`** = `{ kind, from, to, area, element, strength, duration, result }` as the stage names it, plus `delay`
(seconds after the turn's effects begin: the dart flies, then bursts, then the target falls) and `mark` (which glyph).
`from` / `to`: `{ entity }` (the person's record, or the fight's participant id when there is none) or `{ cell }`.
`strength` 1–3 from the damage (≥ 7, ≥ 15), a crit, or the spell's level. `duration: null` only for a mark.

**`effectsOf(resolvedAction)`** — the table:

| action (what the rules module / combat tool returns) | records |
|---|---|
| attack, melee weapon | `lunge` (steel) → on a hit `burst` (steel, or the weapon's damage type: a flame tongue bursts in fire) |
| attack, ranged weapon (a shot, an arrow, a thrown thing) | `projectile` (steel: an arrow) → on a hit `burst`; a miss flies past |
| attack, natural (bite, claw, slam) | `lunge` with no steel → on a hit `burst` |
| several attacks (`count`) | one sequence per attack |
| spell, missile (16: fire bolt, ray of frost, eldritch blast, chill touch, produce flame, thorn whip, magic missile ×3 darts, guiding bolt, chromatic orb, witch bolt, ice knife (+5-ft burst), scorching ray ×3, acid arrow, ray of sickness, disintegrate, chain lightning) | `projectile` → on a hit `burst` (small for darts); a mark where the spell leaves one |
| spell, touch (4: shocking grasp, inflict wounds, spiritual weapon, vampiric touch) | `lunge` → `burst` |
| spell, on the target (10: sacred flame, toll the dead, acid splash, poison spray, vicious mockery, hellish rebuke, blindness, blight, harm, finger of death) | `burst` on each creature that failed (none on a save) |
| spell, area at a point (16: sleep, entangle, faerie fire, shatter, moonbeam, flaming sphere, web, fireball, call lightning, stinking cloud, ice storm, flame strike, cloudkill, delayed blast fireball, sunburst, meteor swarm) | (a bead `projectile` for the fireball kind) → `area` (the template, then the burst inside it); marks (web, entangle: grappled; cloudkill, stinking cloud: poisoned; sunburst: blinded) |
| spell, area from the caster (6: burning hands cone 15, thunderwave cube 15, gust of wind line 60, lightning bolt line 100, spirit guardians circle 15, cone of cold cone 60) | `area` from the caster toward the target |
| spell, heal (7: cure wounds, healing word, prayer of healing, mass healing word, revivify, mass cure wounds, heal) | `glow` on each target |
| spell, blessing (3: bless, shield, mage armor) | `glow` |
| a heal with no spell named (hit points up, no blow) | `glow` (radiant) |
| a condition added | `mark` for prone, burning, blinded, poisoned, grappled (restrained draws as grappled) |
| down, dying, unconscious, dead | `fall` |
| a cell changed | `move` (all of a turn's walks together, before its blows) |

Names in English and Russian. A few names (toll the dead, thorn whip, ice knife, chromatic orb, witch bolt, ray of
sickness) may not be in the SRD 5.1 text; they are in because campaigns use them and they have the same shapes.
**Fallbacks (10):** an unknown spell that heals → a glow on each target; with a damage type → a burst of that element on
each target it touched (none on a miss or a save); with none → a force burst; aimed at a cell with no target → a burst
there; a weapon with no damage type → steel, psychic → none; a natural attack → a lunge with no steel; a condition with
no mark → nothing drawn; an attack line with no target → the nearest person on the other side; a line with no hit or
miss word → a miss; an area spell's point (the records do not keep it) → the cell nearest the middle of the creatures
it caught.

**The bridge.** `turnActions(before, after)` reads a commit's records: the new log lines (an area spell's line per
creature merged into one cast), each fighter's cells, conditions and hit points; `effectsOfTurn` sequences the table's
records; `turnEffectQueue` stamps and pushes them. **The queue** (`EngineBattleState.effects`, `withEffects`,
`engineBattleState({ effects })`): oldest first, the newest 24, each with its turn's commit time; a screen plays a turn's
effects once when it first sees them (on first open only the newest turn). Tokens now carry `entityId` and `marks`
(from the conditions on record); the state carries `order` (the turn order).

**Replay of the seven fixture fights** (tests): ford-2 move ×2, lunge+burst, lunge (the opportunity attack, missed);
ford-3 four walks, the axe crit (lunge+burst), an arrow that misses, the hero's fall; ford-4 walks, two shots that land,
a fall; lair-2 a walk, the fire bolt that misses (fire missile), the spear (five cells away with no ranged word: read as thrown); lair-3 walks, a shot; winter-2 a walk,
a sword blow, a missed arrow, sacred flame (radiant burst), a bite that misses, a wolf's fall; mine-2 a walk, a goblin's
arrow, guiding bolt, a crit, two falls; village-2 a walk, a missed scimitar, an arrow, a heal (glow), prone (mark);
inn-2 a walk, ray of sickness (poison missile + burst + poisoned mark), a sword blow, grappled (mark); hall-2 a walk, a
construct's slam, shatter (thunder area), an arrow, a fall. All eight kinds appear.

## Part 2 — top-down (`effects-glsl.ts`, `battle-shader.ts`, `battle-renderer.ts`, `gl-battle-map.tsx`, `gl-battle-screen.tsx`)

- **The elements are formulas** in one GLSL source used by both views: fire (a ball that opens in 0.18 s, ragged
  flames that rise and die down, smoke that drifts up; 2 s), cold (six-spiked frost, sparkling, lingering 3 s),
  lightning (a jagged bolt from above and a white flash, 0.2 s), acid (a bubbling splash, 1.5 s), force (a pale ring,
  0.6 s), radiant (a gold core and turning rays, 1 s), necrotic (dark wisps winding in, 1.2 s; it darkens), poison (a
  cloud, 2 s), thunder (two shock rings, 0.5 s), steel (a slash and sparks, 0.25 s), none (a puff). The missile: a lit
  head with a trail by element (fire flickers, lightning jags); steel is an arrow (shaft, fletching, a bright tip).
- **On the grid:** `projectile` tweened from chest to chest in 0.3 s (a miss flies past); `burst` on the target;
  `area` — its cells (by `areaCells`, the same cells the room lays on its floor) tinted and outlined at the cast, then
  the burst inside them; `lunge` a third of a cell and back in 0.25 s; `glow` a ring pulse (1 s); `mark` a glyph under
  the initials while the condition is on record (it waits until its effect lands); `fall` the standing figure tipped
  over onto its side in 0.4 s, ending exactly in 3B's lying pose, the hero's ring dimmed; `move` a straight tween (the
  figure's name is held back until it arrives). **A burst's light enters the light pass** (`fxLightAt` adds to the
  cells' light before the dark is applied, tinted by element; necrotic darkens) — a fireball lights the room around it.
- **Reduced motion** (the system setting, or `?reduced=1`): every effect is its final frame — no missile in flight, no
  lunge, no walk; a fall lies at once; a burst, an area, a glow are held at their fullest frame for their duration.
- **The screen's form:** the turn order as a row of small tokens along the top (side colours, the one acting ringed in
  gold, the fallen greyed and struck, marks as small glyphs); the hero's action bar along the bottom (move · attack ·
  cast · item · end); the hovered thing's name; in attack mode the reach ring round the hero, in cast mode the spell's
  range ring and its area template under the pointer (the legal moves step back while aiming). A click while aiming, or
  item / end, writes a draft sentence into the box («I attack Goblin 2.») — a draft for the DM, not a legal intent.
- Screenshots (production build, headless Chromium, software GL, the effects' clock held at a chosen moment):
  `docs/runs/effects-1/top-down/fight-<turn>-<effect>-<device>.jpg` — ford-2 (walks), ford-3 (a fall), lair-2 (a fire
  bolt in flight), winter-2 (sacred flame), mine-2 (a lunge and its slash), village-2 (a heal ring, the prone mark),
  inn-2 (a poison burst, marks), hall-2 (shatter's template); `form-mine-2-attack|cast-desktop.jpg` (the reach ring;
  the 20-ft template at 60 ft). The inn's grid view: `docs/runs/effects-1/inn/*-grid-*`.

## Part 3 — the room (`effects-room.ts`, `gl-battle-room.tsx`, `gl-battle-views.tsx`, `gl-battle-inn.ts`)

- **The room** is the scene renderer as it is (the inn painting under its own light), with the room layer over it: the
  people as figures at their points (the battle's procedural figure, 0.11–0.21 of the picture tall by depth), the same
  effect records — missiles from chest to chest, smaller toward the back wall; bursts at the target; an area's cells laid
  on the floor (the grid projected) and its burst lying over them; lunge, glow, fall on the figures; each effect drawn at
  its depth among the people (the fireball engulfs the two it caught and stays behind those standing before it) — and a
  light layer (colour dodge) that brightens what a burst lights: the counter, the hearth wall, the faces. The painting is
  never repainted by an effect. The light is laid over the scene's frame rather than inside its light pass: the scene
  renderer is 3C's and was not touched (what it would need: an extra light list — listed below).
- **Two views, one key:** a fight opens top-down; `V` (also «м» on a Russian keyboard) or the button flips to the room
  and back; a V typed in the box stays a letter. Over 1200 px the other view is a corner card (a quarter of the width)
  and the same effect plays in both (one queue, each view its own clock from the moment it saw the turn); on a phone
  there is no card. The text box and the ribbon are not touched (the preview's box is the preview's).
- **The inn played twice** (`/preview/live2d/effects?set=inn`): the Greywater inn sheet («The Drowned Lantern») with
  eight synthetic guests (Tam the carter, Old Wenna, Brask, Lisle, Fen Dory and Hobb — drunk by their record —, Merrit,
  Ottie), the landlady at her hotspot behind the counter, Ardal, Corwin at the candle table, Bren, and Mira (a wizard
  invented here). The grid is laid onto the painting's floor (`INN_PROJECTION`); the guests' points come from their cells,
  the sheet's own two from their hotspots. Four commits: **magic missile at Tam** (three force darts, three small
  bursts, Tam falls; the seven other guests unchanged), **fireball at the hearth corner** (a bead, the 20-ft circle at the
  cell between the two it caught — the hearth inside it —, the burst, its light; burning marks on Brask and Lisle),
  **a sword lunge** (Ardal steps beside Ottie and strikes), **a heal** (a ring on Brask). **Guests 8 → 8, one down**
  (Tam); the room holds 13 figures before and after.
- Screenshots: `docs/runs/effects-1/inn/inn-<step>-<moment>-<grid|room>-<desktop|phone>.jpg` — steps 0–4 in both views on
  desktop and phone; the missile's and the fireball's end frames; reduced motion (`inn-2-fireball-reduced-*`); Russian
  (`inn-ru-2-*`); the cast aim with the fireball's template (`inn-2-cast-aim-grid-desktop.jpg`). Every shot's page,
  moment and what the page reported (figures, effects, lights, marks, view, card): `inn/shots.json` (and `top-down/shots.json`). The room shots
  were taken with the room's initials at 12 px; they are 13 px now (the repo's floor) — the only difference.
- **On a phone** the room's thirteen names crowd each other (`inn-2-fireball-burst-room-phone.jpg`); a phone may want
  the names only on hover there.

## Part 4 — proof (production `next build` + `next start`, headless Chromium, this container — software GL)

| check | result |
|---|---|
| `tests/effects-1.test.mjs` | **13/13** — the table (every kind, the SRD delivery groups, the fallbacks), the areas' cells, the queue and its timestamps, timing and the schedule, the bridge (and that reading changes no record), the seven fights' replay in both languages, the inn (8 → 8, one down), the two views reading the same record, reduced motion in both views, the walk and the lunge, the shaders and the glyphs |
| ENGINE_2D_0/1/2/3B tests, stage-v-engine | 39/39 (with 3B's `gl-battle-states.ts` split and the shader's additions) |
| **Headless check, effects on** (`scripts/engine/effects-1-check.mjs`, `docs/runs/effects-1/checks/effects-check.json`) | **18/18**: the turn's state in → drawn (4.2 s cold here, the final run); its effects play; a click on a legal cell puts its exact words in the box while they play; a click elsewhere writes nothing; attack mode names the hovered foe and drafts «I attack Goblin 2.»; the turn order holds every fighter; the system's reduced motion is honoured with the marks shown; the inn opens top-down with the room card; the same turn begins in both views (4 and 4); V flips to the room (13 figures, one down) and back; a V typed in the box stays a letter; a phone has no card and the button flips; no page error; no request leaves the site |
| 3B's own battle check, formula look (`checks/engine-2d-3b/`) | **12/12**; cold to first drawn 3.29 s, 0.69 MB, 41 requests (3B: 2.69–3.02 s, 0.68 MB) |
| The route without `LIVE2D_ENGINE_PREVIEW=1` | 404 (`?state=ford-2`, `?set=inn`); 200 with it |
| `pnpm typecheck` · `pnpm lint --max-warnings 0` · `pnpm build` | ✓ · ✓ · ✓ (on the final code; the build lists `ƒ /preview/live2d/effects`) |
| Full suite (`node --test --test-concurrency=2 tests/*.test.mjs`, one fresh run, keys removed) | **3,194 tests — 3,160 pass, 28 skip, 3 fail, 3 cancelled.** Fail 1: `fix-s2-f2.test.mjs` — the repo's 13-px floor; this stage's turn-order chip (11 px) and aim note (12 px) broke it; fixed (13 px), the file 11/11 after. Fails 2–3: `git diff` against commits a shallow clone does not hold (`mega-dm-living-smoke`, `mega-dm-bakeoff-completion` — the two 3B recorded); 13/13 after `git fetch --unshallow`. Cancelled 3: `d2a-composition.test.mjs` («Promise resolution is still pending…») — the same on the base branch in this container (13 pass, 3 cancelled), not this stage's. The whole suite was not run a second time. |

- **The first failing step on the way, and its fix.** The headless check first failed «its effects play» and «the effect
  plays in the corner card»: a turn's clock started at the first frame sent, and in software drawing the first frame
  takes seconds, so a three-second turn was over before it was on screen. Now **a turn's effects begin when its state
  is on screen** (the frame acknowledged; in the room, the scene drawn), the room layer draws without resting while
  effects wait or play, and each view counts the effects it has begun (`data-begun`, `data-room-begun`) so the check
  reads a count that stays, not a frame that may fall between two looks.
- **Cost here (software GL, no GPU):** a grid shot 14–30 s from navigation; a room shot with the grid card 75–160 s (three
  WebGL canvases: the scene, the room layer, the card's map). On a machine with a GPU this is not expected to matter;
  it is not measured here. **Chunks:** the battle map 77.2 KB raw / 28.0 KB gzip (3B: 51.4 / 18.8; TWO_HANDS §12's
  17 KB budget is exceeded, as 3B's already was); the room 61.5 / 22.0 KB, loaded only with the room view.
- **Not verified:** a real phone or a real GPU; the room's figures against 3C's scene (not on this branch); the effects
  in the live game screen (preview routes only — no app screen builds `effects` into its battle state yet: the server
  would call `turnEffectQueue` on the turn's commit and keep the queue with the encounter).

## What was expected (recorded, not scored)

- «Eight kinds and under a dozen fallbacks»: eight kinds; 14 action kinds; 10 fallbacks.
- «The projectile in the room is the effect the owner notices first; the fireball's light on the faces the one that
  makes the room view earn its place»: for the owner to say (`inn-1-missile-flight-room-desktop.jpg`,
  `inn-2-fireball-burst-room-desktop.jpg`). The session's view: the fireball's light is the strongest picture; the
  pixel figures over a painted room read as tokens on a painting, not as people in it.
- «The corner card jars on narrow screens and is turned off there»: it is off at 1200 px and below; at 1440 px it sits
  in the top right of the picture over the room's ceiling or the grid's back row.

## Needs the owner

1. **The look of each element** — `docs/runs/effects-1/top-down/` and `inn/`: fire, frost, the bolt, the force ring, the
   radiant rays, the necrotic wisps, the poison cloud, the thunder rings, the steel slash; the five mark glyphs.
2. **The durations** (seconds): missile 0.3 · lunge 0.25 · glow 1 · fall 0.4 · walk 0.12 a cell (0.3–1.5) · template
   0.5 · bursts: fire 2, cold 3, lightning 0.2, force 0.6, acid 1.5, radiant 1, necrotic 1.2, poison 2, thunder 0.5,
   steel 0.25, none 0.4. A turn's effects play one after another (a whole turn of the ford takes about 2–3 s).
3. **Whether a fight opens top-down or in the room.** Now: top-down; V flips.
4. **The room's people**: the battle's procedural figure, or the token pictures (3B's, for the party and the foe kinds),
   or the figures 3C's scene will draw — and whether the room view keeps the hotspot rings during a fight.
5. **What the rules module and the records would need to carry** (none of it was changed here):
   - a spell as its own field on the attack / roll receipt and the log line (its name or key), not the free `what` words;
   - an area spell's **point** (the cell aimed at) and, for a non-SRD spell, its shape and size;
   - **each creature's save result** for an area or save spell (failed / half / none) — the log only has its damage;
   - whether an attack was **ranged, thrown or natural** and its **damage type** on the log line (the combat tool has
     `ranged` and `damageType` in its call, not in the line it writes);
   - a **heal** as a log line (who healed whom, by what) — today it is only hit points going up;
   - a **condition's cause** (the effect that applied it), so its mark can wait for that effect;
   - a **move's path** (the cells), not only its end, for TWO_HANDS_1's walk;
   - outside the rules module: an **entity id per scene person** (`EngineScenePerson`), and in the scene renderer an
     **extra light list** so a burst's light enters the scene's own light pass rather than a layer over it.
6. **The action bar's clicks** write drafts for the DM; whether attack / cast should become legal intents of the state
   (the bridge accepts only legal moves today) is a decision for the surface (TWO_HANDS).

## What was built where

- **Part 1:** `src/lib/live2d/engine/effects.ts` (new); `battle-state.ts` (additive: `effects`, `order`, `entityId`,
  `marks`, `withEffects`); `src/components/live2d/engine/gl-battle-fields.ts` (3B's five fields moved out of
  `gl-battle-states.ts`, unchanged, relative imports — `gl-battle-states.ts` re-exports them); `gl-battle-effects.ts`.
- **Part 2:** `src/lib/live2d-gl/effects-glsl.ts`, `effects-glyphs.ts` (new); `battle-shader.ts`, `battle-renderer.ts`
  (`fxFrame`, the effects pass, `setAim`, `setReduced`, `setEffectClock`), `battle-shapes.ts` (`featureAt`) — additive;
  `gl-battle-map.tsx` (additive props), `gl-battle-glyph.tsx`, `gl-battle-screen.tsx`, `gl-battle-preview.tsx`,
  `gl-battle-effect-states.ts`, CSS modules; `scripts/engine/effects-1-shoot.mjs`.
- **Part 3:** `src/lib/live2d-gl/effects-room.ts`; `gl-battle-room.tsx`, `gl-battle-views.tsx`, `gl-battle-inn.ts`.
- **Part 4:** `tests/effects-1.test.mjs`, `scripts/engine/effects-1-check.mjs`.
- **One file outside the stage's list:** the new route `src/app/preview/live2d/effects/page.tsx` (behind
  `LIVE2D_ENGINE_PREVIEW=1`; 404 without it) — the screenshots and the headless check need a page, and a new file
  cannot collide at the merge. Not touched: `scene-*`, `region-*`, `sketch*`, `dm-loop`, `server/dm`, `scripts/eval`,
  the rules module, the play screen, the ribbon, the text box.

## Recorded slips

- A first screenshot run was stopped part-way (the walk had no step in the inn, labels stayed behind during walks, the
  card showed zoom buttons); a second was taken against a `next start` that had outlived its build (the page failed;
  those shots were taken again). An element screenshot never settles under software GL; shots are page clips.
- One 3B test pins the shader's figure line by its text; the fall tween keeps that line (`fa` is the figure's pixel,
  tipped over while it falls — the HP bar tips with it for those 0.4 s).
