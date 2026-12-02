# The two hands — the play surface of a DM-driven world (architecture note, 2026-12-01)

Owner (2026-12-01 18:28 → 18:38 LA, after playing *Fabled Lands*): «по сравнению с тем, что мы делаем — день и ночь… она
хорошая, просто детерминистичная: 2–3 точки на карте, кликнул — и всё»; «у нас два типа управления, между которыми можно
переключаться: полностью текстовый — и карта, где герой заходит в таверну, прорисовывается вся таверна, и можно кликнуть на
объект или написать «я общаюсь с хозяйкой»»; «герой кинул чашку в хозяйку — остальная сцена не меняется, меняется часть»;
«вид сверху как в классических TTRPG-картах, или вид сцены, или от первого лица — можно сделать переключение между видами,
мы сейчас закладываем основы консистентности»; «плавная анимация передвижения по карте»; «запиши всё — на это кредитов не
жалко». This note is that record: what the surface is, what already exists on the branches, what is missing, and in what
order it is built. Stages are cut from it; it is not a stage.

## 1. The one rule
**One loop, two hands.** The DM's turn is the only engine of change. A click is a sentence («the hero goes to the cave»,
«the hero speaks to the hostess: …») that enters the same turn as typed text; the records change only through the turn and
its bookkeeper; the renderer draws the records. Nothing on screen is true because it was drawn — it is drawn because it is
on record. (LIVE2D_1: «the DM and the rules decide; the records remember; the renderer shows»; `bridge.ts`'s `acceptIntent`
already takes a click only when its text is one of the state's legal intents.)

## 2. What exists (by branch, 2026-12-01)
- **Truth:** scene sheets (`SceneSheet` with `shape`, `state`, `weather`, `timeOfDay`), the region prep, the town scale,
  `EngineBattleState` (cells, legal moves, sight), the party's position (`party.at` / `party.route.progress`) — ENGINE_2D_1/2.
- **Content:** the hidden layer; seeds by place (kind rolled by the server; `job`; `tiedTo`; `state`), fronts with grim
  portents, arcs, the villain, dispositions, the content metrics — DM_LAYER_2.
- **Pictures:** the sketch (truth drawn flat), the painting over it (Nano Banana Pro; the ruler measures), the style reference
  per campaign («The look of this world»), the detail pass, the patch (0 % changed outside once pasted back), 21 place kinds —
  ENGINE_2D_2/3A. The battlefield as a painting under light/sight/clicks; portrait tokens ($0.15 each) — ENGINE_2D_3B.
- **People are never paint.** The painter is told «no figures»; every person is a record drawn by the figure layer (token or
  procedural) at the sheet's position with a state. So «a cup thrown at the hostess» changes her record and her figure —
  no repaint. A repaint (the patch) is only for decoration that changed: a broken barrel, a fire, a collapsed wall.
- **Hands:** the text box (the play screen); hotspots and exits as clicks (`stateIntents`); sounds by place kind.

## 3. What is missing — the list
1. **The play surface.** Today the play screen is text-first with pictures as a frame. The two-hands screen is the opposite:
   the map / scene / battle as the surface, the text box docked beside it (desktop) or below it (phone), the journal as a
   drawer. Every view hosts the same box.
2. **Click = turn.** Hover names a thing (the hotspot's word); a click on a thing opens a small action row — *look · take ·
   use · talk · go* — and the box with the sentence half-written («I talk to the hostess: …»); a click on a mark on the map
   writes «we go to X»; a click on a cell in battle is already a legal move. The DM receives the sentence; nothing else is
   special about a mouse turn.
3. **The place lifecycle, with look-ahead.** `unvisited (a seed row)` → `prepared (the DM wrote the sheet)` → `sketched
   (instant)` → `painted (async; the painting fades in over the sketch)` → `visited` → `changed (patch)`. The key: **prepare
   on approach, not on entry.** When the hero takes a route, the DM prepares the destination and its neighbours while the
   figure walks (a route takes `days`; the painting takes tens of seconds; the walk is drawn to cover it); when the hero
   enters a building, its sheet was written when he entered the street. The sketch is the loading screen and it is already
   playable — hotspots sit on it from the first frame. Cache by (campaign, place, revision); nothing is painted twice.
4. **The walk.** The figure moves along the route polyline (region), the street graph (town), the A* path over legal cells
   (battle, dungeon); a tween at a speed by scale; arrival is when the record says so, not when the tween ends. Reduced-motion
   honoured. (Not in any report today — the position exists, the motion does not.)
5. **Views as projections.** One record, several projections: **top-down** (the sketch seen from above — the battle and the
   dungeon default, the TTRPG map, cells = rules), **scene** (eye level, the painting — the default on entering a room to
   look and talk), later **first person** (a corridor projection per facing — four pictures per room, so it waits for a
   cost measure). Switching views changes nothing on record; a click is the same intent in every view. The sheet already
   carries what both need (things with positions and shapes); the top-down projection of a scene is the battle sketch of
   the same sheet.
6. **The dungeon as rooms.** A dungeon prep: a graph of rooms (each a sheet with exits), fog by sight, the hero's figure on
   the top-down map, a room's scene view on «look». Prepared room by room on approach (item 3). Not in `dm-loop` yet.
7. **Marks that grow.** Seeds revealed by rumour become `rumoured` marks drawn as a question (the «?» the owner liked, born
   from the record, not from a script); front portents drawn on the map (ENGINE_2D_4); a mark whose seed is `empty` is still
   a place worth a picture — «a place that is a place».
8. **Likeness across pictures.** The hero's token is the same on the map, in the scene, in battle and on the talk window;
   named NPCs get a token on first meeting (cached by entity + revision), shown in scene and on their line of dialogue.
9. **The repaint policy.** Light, weather, time of day: the renderer's layers, never a repaint. A figure: never a repaint.
   A decoration change: the bookkeeper's record diff names the feature → a mask round it → one patch. A new place: full
   chain. Written as a rule with a test, so the DM's turn cannot order a repaint by accident.
10. **Time and money per entry.** A sheet by the DM + one Nano painting ≈ $0.20–0.30 and tens of seconds; the DM's turn
    itself ≈ $0.45 (DM_LAYER_2's ledger). A visual campaign ≈ $0.6–0.8 a turn with look-ahead; the per-campaign ceiling and
    the «quiet» mode (sketch only, paint on demand) are settings. Measured with a stopwatch in the stage, not by eye.
11. **Scales for a big city.** Region → town → scene exists; a **district** tier for a city larger than a village is a later
    tier (no stage yet); until then a city is a town with more streets. (ENGINE_TOWN_0 is a different thing: the agent
    towns of the TOWN line replayed on this renderer, and distance made real for the citizens — `docs/stages/ENGINE_TOWN_0.md`.)
12. **Phone.** The surface at 400 px: map on top, box below, tokens with a rim; the walk and the fade-in cheap enough for a
    phone (the renderer's 17 KB budget stays).
13. **Replay and save.** Everything is records; pictures are a derivable cache; a replay (REPLAY_EN_PROMPT) still works with
    the pictures regenerated or absent.

## 4. The order
**In parallel now** (the owner, 18:43: «несколькими агентами параллельно»), four branches from two bases with disjoint files:
ENGINE_2D_3C (beauty back; GPT as a painter; towns by the water — the scene/region/sketch files), **TWO_HANDS_1** (items 1–4,
9, 10: the surface, click = turn, the lifecycle with look-ahead, the walk, the repaint rule, the stopwatch — new files and
the play screen), **ENGINE_TOWN_0** (the agent towns replayed on the renderer; distance made real — its own files), and
DM_LAYER_2 Part 6 (running). Then **MERGE_PLAY_2** (engine-2d-2 + 3a + 3b + 3c + two-hands-1 + engine-town-0 + dm-layer-2
→ `claude/play-2`; the 3B decisions: tokens default, grid round the legal moves, campaign colours; the full suite; one
player-agent walk-through) → the owner's short campaign on the surface («лучше позже, чем хуёво») → **VIEWS_1** (items 5–6:
top-down ↔ scene, the dungeon as rooms) → ENGINE_2D_4 (item 7) → ENGINE_PACKS (the six looks) → first person when its cost
is measured. CODE_AUDIT_FABLE_1 and CODER_PAIR_1 after the merge, as agreed. The price of the parallel run is the merge:
five branches, one base, disjoint ownership written into every stage — the merge stage reads every report before it
touches a file.

## 5. What the planner expects (recorded, not scored)
Look-ahead is the piece that decides whether this feels like a game or a loading screen; the walk is the piece the owner
notices first; the repaint rule is the one a DM session breaks first (it will ask for a new picture when a figure moved);
the dungeon-as-rooms is where the top-down view earns its keep and the scene view does not; first person is a year away.

## 6. The reply's home (2026-12-01 21:08 LA — the owner: «нужно где-то ещё видеть ответ ДМа… ответ не всегда выражается в визуальном рендере»)
Not two modes, one screen with a slider; the DM's reply lives in a **ribbon**, never in the picture.
1. **The ribbon.** Beside the picture (desktop: right; phone: below), a column one book-line wide. The current turn's
   reply streams in at its top, history scrolls down; the picture is never covered and the text never hidden; the text
   box docks at the ribbon's foot. (The form: a world on one side, the words on the other — the way Disco Elysium's
   dialogue ribbon does it; Fabled Lands' scroll over the map covers the world and is the worse form.)
2. **What the reply can show, it shows; the rest stays words.** The reply's layers are already separate (narration, lines,
   records, rolls): an NPC's line → a short speech line by its figure on the picture (as the agent-town replay shows), the
   full line in the ribbon; narration that names a thing on record → its hotspot pulses once; the party moves → the walk;
   a record changes (gained, lost, hurt) → a small card at the picture's edge, as the sheet's; a roll → a roll card there.
   Narration itself is only in the ribbon; nothing tries to «draw» it.
3. **A big reply takes the stage.** A scene change, a fight's start, a reveal, or a reply over N words: the picture shrinks
   to a card in a corner and the ribbon opens full — a turned page — and returns on the next turn. Picture-first by
   default; text-first when the turn carries a scene change or exceeds N; one key flips it by hand. If it jars in the
   owner's game, this is the first thing switched off — the ribbon alone stands.
4. **Modes are a slider position.** 2D (picture 70 / ribbon 30), hybrid (50 / 50), classic (0 / 100 — the play screen as
   it is). One DM loop; a mode is a layout, remembered per campaign; a «third mode» later is another position, not
   another screen.
5. **Phone.** Picture on top (16:9), ribbon under it, the box at the bottom; typing folds the picture to a strip, release
   unfolds it.

## 7. What Friends & Fables' form confirms (2026-12-01 21:25 → 21:43 LA — the owner tested it on his own account: «мне кажется, у них есть много чего взять… и я нашёл модель, что они используют для генерации»)
Thirteen of his screenshots (`secondroom/shots/2026-12-01/2143-ff-*.jpg`, form only, nothing taken). What they do, and what of it we already have or still lack:
- **Scene pictures with the party in them** («Generate Scene»: a location + up to three characters, each with a reference image and a description, «best with 4 or fewer subjects»; art style «Match Reference Images»; model **GPT Image 2.5 Flare, recommended, 9 credits**; size presets; the result shows the frog wizard and the tiefling recognisably). Ours: the app has had `visual-frame` since October (anchors per subject, `current-scene-frame`, `generate-visual`, `subject-avatar`, `equipped-item-art`; `openai-image.ts` lists Flare as «the fast 2.5 with the same likeness — live frames» from the 10-17 bake-off). The rule stands for the **navigable scene** (people are figures, never paint); a **moment picture** — an illustration of the turn with the party's likeness — is a second kind of picture, made on demand or at a scene change, shown in the ribbon as a card, never used for hotspots. To check on `play-1`: whether the frame is on in play and what it looks like beside theirs.
- **The character page**: a large portrait header, tabs (sheet · inventory · spellbook · progression · relationships · memories), an equipped paper-doll grid with item pictures and quiet empty slots, currency, stat tiles, carrying capacity; **item cards** (picture on black, rarity, slot, weight, description, flat bonuses, appearance text); **the spellbook** (slots as dots per level, a list with icons, «Cast», expandable text). Ours: SHEET_LOOK_1 in the queue — this is its reference; `equipped-item-art` exists.
- **The relationships card** («2 relationships updated», ±1 with a reason line, Undo) and **NPC names as links with an inline avatar before their line**. Ours: dispositions on record (DM_LAYER_2) — shown nowhere yet; §6 item 2's cards in the ribbon and the speech line by the figure; the avatar before a line is the cheap form of it.
- **Context Blocks**: the player's standing instructions with a token meter (1.6k / 4.0k). Ours: the voice and content layers are the planner's; the owner's «what I like» exists as a setting — a meter and blocks are its form.
- **The narration model picker** (credits per turn, speed/intelligence dots) — ours is the DM picker in Settings; the per-turn price beside the name is the one thing to take.
- **The world map** (a painted world with coloured region polygons, a city map with pins, a world-building sidebar: areas, POIs, factions, monsters, items, spells). Ours: the region and town maps by record; the polygons and the «world bible» are a world-builder's tools, not the DM's — later, if ever.
- What they do not have and we do: a playable scene (hotspots at the sketch's coordinates), the sketch → painting chain, the rules seeing the field, drawn effects, the content layer (seeds, fronts, arcs).
- *(22:30 → 22:32)* Their map lagged the text by a turn (the party in a cavern, the panel still the coast), then a «New!»
  point-of-interest card appeared and the panel went to an empty grid with «Generating Image…» — they create the place on
  entry and draw it after, as we do. The owner: «походу у них тоже генерация, и это прекрасно — я бы напрягся, если бы мы
  были первыми». The difference is the first frame: theirs is a blank grid with a caption; ours is the sketch, playable,
  with the hotspots on it (TWO_HANDS_1: 3.7 s median to the sketch, 17 s to the painting; 0 s where the look-ahead had it).
