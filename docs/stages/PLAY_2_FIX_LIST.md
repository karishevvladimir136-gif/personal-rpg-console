# PLAY_2_FIX_LIST — what the owner's first real game found, and what we fix after it

Opened 2026-12-07 22:47 LA, during the owner's test game on `claude/play-2b` (campaign «Coal and Thunder», a wizard 10
with a companion, DM Opus 5.5, English). This is a **living list**: lines are added while the game runs; nothing here
is launched until the game is over and the owner says so. After the game the list is cut into stages (the names in
brackets); the owner's own notes file (`docs/runs/play-2-owner-notes.md`, branch `claude/play-2-owner-notes`) and the
hotfix branch (`claude/play-2b-hotfix`) are read whole first, and anything they add lands here before a stage is written.

Numbering follows the owner's bug numbers from the game. **Not every line is a bug**: some are UX, some are rules of
the plan. Each line names the file it was traced to on `claude/play-2b` where it was traced; «not checked» means read
from the owner's screen only.

## 0. The owner's decision on the views (23:04 LA, 2026-12-07) — [VIEWS_1, moved before the show]

Stated after seeing the Scene tab (the painting under the dead overlay, no figures) and the Map tab (the painted
ring town) side by side: «сейчас у нас сцена и карта фактически разных штук … у человека абсолютно лютый confusion».
The three views of the game screen are:

1. **Map = the top-down of the same place**, on the grid, exact: the stack where the stack is in the painting, the
   office where the office is, the party and the NPCs on their cells (D&D squares). The F&F form with F&F's one
   problem solved — precision — which is what the engine was built for. **This view already exists**: it is the 3C
   composition grid (`composed.cells`, props, figures) that the sketch and the fight's top-down are drawn from
   (EFFECTS_1, 8/8); it is not what the Map tab opens today (today: the settlement's town map, `surface-states.ts:64`).
   The tab switches to it; a town's own places become stops on the town tier only.
2. **Scene = the painting of the place, static.** No fog/light animation, no weather pass — «давай просто будет
   статичная сцена без анимации». Figures stand on it as tokens placed by their composition cells (DOM over the
   image, portrait tokens from TOKENS_1), with the rings and cards as now. Consequence for A: the GL overlay pass
   leaves the painted scene entirely, and with it bugs 6 and 7 on the game screen; GL stays for the sketch (before
   the painting lands) and for the fight's top-down/room — SHADER_DIET_1 shrinks to «prove those two on a real GPU
   and trim what they do not need».
3. **A third tab — Town / Region**: the settlement map (handsome as painted, generic as content — see C) and the
   region, one tier up each; the current place marked on them.

Everything the owner liked stays: the painting, the town's detail pass, the records → sketch → painting path.
What changes is which view sits under which tab, and that the scene stops moving.

**Addendum 23:48** — the owner's principle, in his words made a rule: *the engine plans, the painter colours, and
nothing on a map comes from anywhere but the plan.* On every tier — the place (cells → sketch → painting → pins by
the plan), the town (a street-and-places plan → the detail pass over it, the yard a stop on it), the region. A map is
exact when everything visible on it came from the plan; F&F paints and then guesses where things are, we know where
things are and then paint. Three consequences: (1) **tokens for everyone present as discs** (the F&F form — his
answer to the open question): the hero, the companions, the NPCs; portrait discs with TOKENS_1, a disc with an
initial and the side's colour until then — the companion was missing from the map all game; (2) **the Scene is the
state of the place, not the event**: it repaints when the place record changes in a lasting way (the hour band, the
weather, crates gone, a scorch on the stones) — never per turn; **events live on the top-down** — a boat two hundred
feet up the canal is a token on the water, a fireball is an effect (EFFECTS_1 already draws effects there in a
fight). For that the DM layer needs one new output — *things in sight, with a position* — round 2, its own stage
(SCENE_THINGS_1); (3) **the town is planned whole by the engine** (the town seed + a street plan) and painted over the
plan — round 2 (TOWN_SEED_1), VIEWS_1 does the tiers and the tab only.

## A. Rendering on a real GPU — [SHADER_DIET_1], mandatory before the show — **reduced by §0**

The scene fragment shader (`src/lib/live2d-gl/scene-shader.ts`, ~560 lines; ENGINE_2D_3C figures + light, grade, the
EFFECTS pass) grew by accretion across stages and was only ever run on SwiftShader in the cloud. On the owner's
machine (RTX 5070, Edge):

- **(6) D3D11/ANGLE: `link()` takes minutes → page hang → «The campaign store could not be reached — no save is
  confirmed»**. `scene-renderer.ts:112` throws when `LINK_STATUS` is false; stack `usePlaceLifecycle.run → drawSketch →
  setScene → programOf → link(BLIT_FRAGMENT)`. The owner's local session bisected four variants: it is compile time
  of the whole program, not one line. Workaround that worked: `msedge --use-angle=gl`.
- **(7) OpenGL/ANGLE: the overlay pass draws rectangular tiles with hard seams over the painting — and draws no
  figures or props.** Figures are drawn in the same shader (`scene-shader.ts` ~431–439, `uFig` loop) inside the
  overlay pass (`uOverlay == 1`, ~386 and ~543: «the things only, clear elsewhere, drawn over a painting»). On the
  owner's screen the yard's NPC had his hotspot ring and card (`scene-renderer.ts:63` — the ring comes from
  `composed.figures`, so the composition placed him) but no figure. So the pass is broken as a whole on GL, not
  «ugly fog». Not checked by pixel readback — the local session will.
- Both have one root: a monolithic shader. The stage: split into passes (light, effects, grade) composed by
  textures; loop bounds as constants; the overlay pass proven on a real GPU with a pixel readback test, not only
  SwiftShader. **Rule for every GL stage from now on: the check runs on a real Chromium with a GPU too** (the owner's
  machine or a cloud GPU runner), and the report says which backend (D3D11 / GL / Vulkan) it ran on.
- Also to answer before the first fight: is `battle-shader.ts` the same kind of monolith? (The local session was
  asked; answer goes here.)
- Lifecycle: a shader link that throws or runs long must never hang the page — a 10 s link timeout with a fallback
  frame (the hotfix branch adds this; check it landed and is tested).
- **The hotfix's reading (23:04, read 23:43): `claude/play-2b-hotfix`, f528635e, pushed; 47/47.** The cause with
  numbers, on the owner's RTX 5070, D3D11: the compiler inlines `drawShape` into `drawProp` ~76 times; the whole
  composed-scene program did not link in 1500 s; one `drawProp` with `drawShape` > 900 s; without `drawShape` 58 s;
  with a simplified material 6.6 s; **the battle program 26–41 s, the region 37–47 s, the battle room 39 s** — and
  all of them under 2 s on Vulkan. D3D11 is the default backend on Windows, so this is the show's laptops. The link
  now runs in the background; after 10 s a text line stands in for the picture and the page keeps working; the
  shader is not rewritten. **Correction to (7):** `--use-angle=gl` did not take — Edge fell back to software D3D11
  (WARP); the tiles and the missing figure were seen on WARP, not on the GPU. Edge now runs on Vulkan; whether the
  overlay pass draws right there is **the one thing to check on the owner's screen** (the Scene tab: tiles? the
  clerk's figure?). SHADER_DIET_1 is back as its own stage with a budget: every program links in < 2 s on D3D11.
- **SHADER_DIET_1's result on the GPU (01:44, `docs/runs/shader-diet-1/owner-d3d11.md`):** battle 20.9 → 3.54 s,
  region 26.4 → 3.88 s, town 25.8 → 3.98 s (×6–7, not under 2 s); room 19.8 → 13.4 s (patch not applied); the
  composed scene and the sketch **still > 120 s** (the proxy said ~6 s). Battle and region hashes differ on the GPU
  (samples within 8/255) — a PNG comparison owed. → SHADER_DIET_2 after VIEWS_1 merges; for the show, Edge on
  `--use-angle=vulkan` until D3D11 is within budget.

## B. The campaign wizard — [WIZARD_POLISH_1]

- (1) «Campaign title» is asked twice.
- (2) No way back to the hero after «Build the hero» — steps 3–5 have «←» links, step 2 does not. Enter in a field
  submits the step (3), so an accidental Enter loses the hero screen. Every step gets «←»; Enter inside a text field
  never submits.
- (4) The three looks are not kept on going back — $0.09 redrawn each time. Keep the drawn looks in the draft and show
  them again.
- (5) The scene hour was read as «Morning 8:00» for an evening opening; fixed by hand to Evening 19:00. The opening
  text names the hour — read it (a Haiku pass or a word table), and show the hour line for confirmation.
- Hero sheet at creation: prepared spells over the class maximum (16–17 vs 15 for a wizard 10 INT 20) — a guard with
  the number shown; charge counters from item text («1/day», «max 3 charges», «7 charges») become counters
  automatically (the Furnace Heart's daily fireball got one; the wand of lightning bolts did not).

## C. The game screen — [GAME_SCREEN_POLISH_1]

- (8) The ribbon is empty at the start — the opening text is not shown in it. The opening is the first entry.
- (9) The hotspot tooltip is clipped at the right edge (known from the 2B report: «hover tip wraps narrow near the right
  edge»). Flip the card to the left of the point when it would overflow.
- Layout idea from the owner, to try, not decided: map on the right, text in the middle (he will say after playing).
  **Said (00:10):** the story column centred and unobstructed, the left nav as icons, a right rail with its own
  scroll (the place's top-down with coordinate rulers, a scene thumbnail, the party) — the F&F form, which he called
  clean and unburdened. A fourth layout «Story» → VIEWS_1 Part 5.
- **Map pins land on the wrong objects of the painting** (the office pin in the canal, the stack pin on the viaduct;
  the Map page, 22:53): pins keep the sketch's grid cells, the painter moves things — *corrected 12-08 12:2x: 3C
  measured Sunburst holding the sketch at a median 1.3 % (Nano Pro 8.9 %), so the likelier cause is our cell →
  painting-point mapping; MAPS_2 Part 1 checks the mapping first.* Fix — its own small stage **[PINS_1]**, after SHADER_DIET_1, before the show, ≤ $1: after
  a painting lands, a vision pass (Haiku, one call, ~$0.01) locates each hotspot by name in the painting and moves
  its pin; a pin the pass cannot find stays on the sketch cell and is marked «approx.»; the same pass moves the game
  screen's rings; proven on the twelve paintings of ENGINE_2D_3C/MERGE_PLAY_2 plus the owner's. The other way —
  higher structure strength at painting time — costs quality on Sunburst (3C); the pass over the painting is
  cheaper and honest.
- **The game screen's Map tab shows a ring village for a river port** (22:58). The tab opens the settlement the
  party stands in (`surface-states.ts:64-68`, the town level) → the TOWN generator: a ring of houses round a plaza
  with a river — built in TOWN_1–12 for villages. A 19th-century river port with a viaduct, a canal basin, a goods
  yard and a lighthouse is outside what it knows, and it hinders rather than helps (the owner's own verdict on the
  F&F map, now ours). Three more on the same screen: the yard's hotspots («Yard Office», «Quay Stack») appear as
  town stops with house icons — wrong tier, they are inside the yard, the yard itself should be the stop; the
  hero sprite stands on the plaza, not at the yard; the grey washed base with the grid showing through is the
  sketch state (whether the town's detail pass paints over it later: not checked). **For the show:** the Map tab of
  a place opens the place's painting with its pins (the Map page's illustration, after PINS_1); the town ring moves
  behind a «Town» button and is off by default until **VIEWS_1** teaches the generator the themes a port needs
  (street grid, quays, rails, industrial blocks) and the tiers (world → region → town → district → place) with one
  coordinate frame. The map also sits letterboxed with black bands above and below — it should fill the pane.
- The town's detail pass did paint over the ring (22:59: radial streets, blocks, the river with a bridge, fields) —
  handsome, and **form without content**: nothing on it comes from the records; the only known place (the yard) is
  not a stop at all, and its two hotspots stand as town stops. The owner: «а что мы собственно тут видим то? точек
  мало». Fix, two parts: (a) **town seed** — on the party's first entry into a settlement (the opening counts), the
  DM layer writes 6–10 place records from the world document and the opening text (a combine's office, a guild hall,
  the canal basin, the mines road, the lighthouse, a bridge, an inn…) as «heard of»: a dim pin with a name and one
  line, no detail; a visit lights it (amendment 5's rule, the law of reach kept); the current place is the stop the
  hero's token stands on; a place's own hotspots never rise to the town tier. (b) **TOKENS_1** also covers the map:
  the hero's and companions' town-map sprite is the portrait token at 32 px, not the TOWN walker's generic pixel figure.
- 23:42, a second detail pass of the town: a market square, and by the water the yard's crates under tarpaulin and its
  office — the pass is prompted with the stops' names and paints them, so the yard is painted on the town tier. «Симпатично
  нарисовано, но непонятно что». Goes with §0: the place's things belong to the place's view; the town's pass is prompted
  with the town's places only. A new stop «Watchman's hut» appeared from the turn — the DM made a place record; the town
  seed will work through the same path.
- The ribbon's foot: «Changes this turn · 1» overlaps the «DESCRIBE YOUR ACTION» label (23:12) — two lines on one
  baseline.
- Round 2, the ribbon: a small face chip of the speaker before each line of speech (a competitor's form the owner
  showed at 00:30) — reads faster than the name; the name stays linked to the record.
- A rule for FIX_PLAY_1's layer, from the same screen: the turn ends with **one** question, from one voice — never the
  companion's «What do we do?» and then the DM's «What do you decide? Do you … or …?». (The owner on the rest,
  00:33: our characters are better — own goals, own records — but «говорят хуже пока»; a companion deferring to the
  party's leader is fine.)
- In the 2D / Hybrid layouts the ribbon lists turns newest first while the input sits at the bottom (23:45) — it reads
  bottom-up. Chronological, scrolled to the latest, as Classic. → VIEWS_1 Part 2.
- **The address chip's label is a cipher** (23:18; corrected 23:22 — the mode is not sticky: `detectAddressee`,
  `turn-aftermath.tsx:20`, reads each draft, and the owner's second message also began «tamsin, …»). The chip says
  «Tamsin Reed will answer — a scene in the world: time passes and the companion remembers» with «I speak to the
  world»: a sentence of mechanics where an address belongs. Fix: a chip on the input — «To: the world» / «To:
  Tamsin» — toggled by a click; detection stays for a pure address («Name, …» with no action), and a draft with an
  action verb («I go», «I ask him», «I take») is a story turn whatever name it opens with.
- **The player's line is attributed to the companion** (23:22): in companion mode the player's bubble carries the
  companion's name and avatar as its author («Tamsin Reed: tamsin, what should we do next?»). The author is the hero;
  the addressee is a sub-label — «Aldous Penhallow → Tamsin».
- The painting itself is clean on the Map page (no overlay pass there): the breakage of A(7) is the GL overlay on
  the game screen only, not the painting.

## D. Hero screen, doll and inventory — [SHEET_LOOK_1 or WIZARD_POLISH_1]

- **Item kinds and slots.** There is no `focus` kind, and `Head` takes only armor/clothing (`src/lib/inventory/model.ts`
  36–46). So the legendary rod (an arcane focus) was filed as `accessory` and could only go to Amulet / Gloves / Belt,
  and goggles (`accessory`) landed on Gloves. Fix: new kind **`focus`** (rod, wand, staff, orb) accepted by Main hand
  and Off hand; **Head accepts accessory and jewelry** too (goggles, monocle, circlet); the hero-draft categoriser and
  the DM layer file rods/wands/staves as `focus` and goggles/spectacles as `accessory` with a head hint; the Carried
  filter gets «Focus» beside Weapons. (Workaround used in the game: Kind… → tool / clothing.)
- The doll's frame shows the wizard's half-length portrait until the full figure is drawn, with no caption — reads as
  «cropped». A line «full figure not drawn yet» under it, and see E for why it was not drawn.
- The full figure itself, when drawn, followed the visual profile exactly (goggles on the brow, rod at the hip, scar on
  the hand) — keep that path as it is; it is a show frame.
- Companion sheet (22:50): the fifth stat tile breaks its label inside the word («PERCEPTIO / N») — labels
  `white-space: nowrap`, tiles wrap to a second row; the tile reads «PERCEPTION 4» — if it is passive perception it
  must be 14 (10 + 4), if it is the skill bonus it duplicates «Perception +4» below (which it is: not checked);
  the subtitle says «Level 7» with no class where the hero's says «Wizard, 10th level».
- Spells page: «MORE THAN THE SHEET ALLOWS (15)» is a label only — 17 stay prepared; the guard should refuse the
  16th tick (with the number) rather than warn. The spell card's value column is too narrow: «1 / action», «120 /
  feet», «V, / S», «Ranged / spell / attack / +11» break one word per line — give the column its width.
- The companion's full figure was drawn before her visual profile existed («No profile yet» in the redraw panel) —
  the next picture of her can drift. The opening batch (E) drafts every person's profile first, then draws.

## E. Picture autopilot — [WIZARD_POLISH_1]

- `planAutopilot(..., limit = 1)` (`src/lib/visual-frame/pictures.ts` ~453) queues **one anchor per committed
  snapshot** and none while one is drawing. The plan's order is right (hero portrait → hero figure → companions →
  places → items by type → spells), but at one per turn the starting set takes ~15 turns; the owner clicked «Draw» on
  every item himself. Fix: **an opening batch** — after the opening is approved (or on the first open of the game
  screen), queue the whole starting anchor set in one batch within the daily cap and run it one after another (the
  `queueFatePortraits` pattern in `pictures-service.ts`); spells stay one per turn; setting `autopilot.openingBatch`,
  default on; a panel line «drawing the starting set: N of M». Per-turn pacing after that: limit 2. Cost of the
  owner's starting set: ~17 pictures ≈ $0.70 at $0.04.
- **Spells have no pictures at all** (22:57, the Spells page: 5 cantrips + 17 prepared, every tile the same wand
  glyph). The plan already lists spells after items (`spellSubjects`, one picture per spell id), but at one per turn
  they never come. The opening batch includes the spells of the hero and the companions, after the items — ≈ 22
  more pictures ≈ $0.90 for this hero; under the daily cap, so the cap setting is shown beside the batch line.
- **Round 2 — PICTURE_COMPOSER_1** (the owner, 00:19, on a competitor's panel: «это тоже можно взять»): a panel on
  the game screen to compose a picture by hand over the machinery we have (`requestFrame`, the anchors, the identity
  locks of Stage V/3C): the scene's records listed with a toggle each — the place, the people present, items — each
  showing its anchor (portrait, full figure, the place's painting) and one line of its record as the reference;
  style = the campaign's (no upload); the model and its price before the button; the aspect (the ones the fal model
  takes); one free line for mood or composition; «Draw · $0.04». The turn frame keeps composing itself; this is the
  same path with a hand on it.
- The «draw a frame» button at the ribbon's foot switched the frames setting to «every» instead of drawing one
  frame (23:28: «я нажал один раз, и оно теперь каждый ход генерит»). The button is a one-off; the setting is a
  labelled control beside it («Frames: every turn / on request»), never changed by the button.

## F. The DM layer — [DM_PROMPT_DIET_1 first, then ROLL_CHECK_1]

- From the 2B report, not from the game: the roll outcome was untold twice in 8 fixture turns; the app's Haiku
  «every roll told» check missed both; the plain register ran long (124 words / 4 paragraphs). The server-side
  checker: refuse a turn whose roll has no outcome sentence, one retry with the reason, then a visible note.
- DM_PROMPT_DIET_1 as queued in RESEARCH_LOG (ae2c76ce): every layer-1 rule in a table, duplicates removed, ≈7k
  target, guards put back, proven on the same 12 fixture turns.
- **Journal seed at the opening** (22:55: the Journal page empty — «No open quests», no leads — while the hero already
  carries two hooks from his sheet, the adventure has a premise, and the opening text names two unresolved things:
  a ledger that does not add up, a knot not a railwayman's). Cause: the approved opening is not a turn, and the
  journal writer runs only on turns. Fix: on the opening's approval, one Haiku call over the sheet + the opening —
  the adventure's premise → one open quest; the hero's hooks (a letter, a debt, a name) → leads; the opening's
  unresolved things → leads; the owner can unpin any of it. Second check, after two or three turns: if the journal
  is still empty, the per-turn writer misses leads named in prose — a second line here.
- Game findings on the DM itself go here as the owner plays (the ten test items: knockout, a loud act, «stand
  between», a correction, a named-never-visited thing, an item handed to the companion, an improvised action, a
  change by check → inventory and the next damage roll, natural 1/20 on record, every roll's outcome told).
- **Turn 1 (23:06–23:08), the roll outcome untold — live.** The player takes the lantern and the ledger and goes
  to look at the knot and the gap. The DM: the handover (both items landed in the inventory as records with the
  handover mark — items 5–6's mechanism works), the NPC with a stake in the ledger, the companion standing where
  she can watch the water (her own reason), the walk to the stack, «You hold the lantern low and look along the
  gap» — then the card: Investigation, die 7 + 9 − 1 (a named circumstance: fog and lantern light at the water's
  edge) = 15 vs DC 10, **Success** — and nothing after the card. What the success found is told nowhere. The same
  hole as 2B's fixtures (2 of 8), now on the first turn of a real game, with the app's «every roll told» check
  passing it. **ROLL_CHECK_1 moves up:** the server refuses a turn whose roll card has no outcome sentence after
  it (one retry carrying the reason, then a visible «the DM did not say what came of the roll» note, never a
  silent pass); the check is structural (prose after the card that names the roll's subject), not a Haiku opinion.
- **Plain register, an elliptical line.** «It goes back on the nail by the whistle, Mr Penhallow, or it's my name on
  the next line» — coherent (the book hangs by the yard's steam whistle; lose it and the next ledger entry is Pryce's
  dismissal), but an invented idiom that reads on the second pass, and reads as noise to a non-native player
  («это ж какой-то набор слов»). The second line of the same NPC («I don't go down by the water after dark») is
  the register done right: plain and a hook. Amendment 14's «plain is not bare» needs its other half: in plain, a
  line of speech is understood on first read — no invented idioms, no ellipsis that needs the reader to supply the
  verb. A fixture turn for DM_PROMPT_DIET_1.
- **Turn 2 (23:10)** — asked straight («What do I find in the gap? What do the knot and the stack tell me?»), the
  DM told it all: three crates gone from the water-side row, three scraped squares, drag marks to the quay lip and
  none to the gate, a gunwale's scrape on the stones, the stencil and a chalked destination («O.H.P.» — a place
  named, never visited: item 5's candidate), the knot named by the companion in two words. Plain done right, ~230
  words for a direct question. So the outcome **existed** on turn 1 and the turn stopped at the card: the
  server-side check returning «tell what came of the roll» will get it without a second player turn.
- **Turn 3 (23:14) — a mixed message routed to companion talk.** «Tamsin, keep the yard book for now. I go back up
  to Pryce … and ask him two things» went to the companion channel (the ribbon header shows the companion's name
  and avatar, not the hero's): she took the book (the record moved — item 6 is set up), answered in character, and
  the layer appended «*(Out of game: you walk up to Pryce and his answers come in the next story turn.)*». Graceful,
  and a stop for the player: one action sent, half of it done plus an instruction. Fix in the router: a message
  with an action beyond speaking («I go», «I ask him», «I take») is a **story turn**, and the story DM voices the
  companion's reply inside it; only a pure address with no action goes to the talk channel. And an out-of-game
  note is an interface line under the prose, never italic text inside it.
  Traced (23:22): companion mode runs the **same** DM loop and instructions with one added line — «The player
  speaks to X … The companion answers in their own voice from what they know» (`dm-loop/context.ts:845`) — which is
  exactly why the model would not walk to Pryce: the context named it a conversation. So the elliptical lines are
  not the channel's: Pryce's came in a story turn, Tamsin's in talk («He's told you all he's going to», «you ask me
  what I said you could ask»). Their source is the voice layer — a «terse» speech profile read as «speak in
  fragments». Rule for DM_PROMPT_DIET_1: **terse is not elliptical** — a short line is still a whole sentence,
  understood on first read; the fixture turn is this NPC's two lines, one right and one wrong.
- **Turns 5–6 (23:22–23:28).** «i dance like crazy» — item 2 (a loud act with people about → the world reacts) and
  item 7 (an improvised, absurd action → played, not refused) both passed: the clerk watches three seconds, «I'll
  not put that in the book», leaves fast for the gate without looking back; the companion, loud enough to carry:
  «you've just told them we're here, and that we're mad … Might keep them off. Might bring them in to look»; the
  notice bell stopped, past half seven, fog up the quay steps. Then the rod's daily fireball over the canal («the
  needle in the gauge drops back») — a forty-foot hole in the fog, the reach of the canal seen for two heartbeats;
  the turn frame drew it (the hero consistent to the goggles and the rod). **To check on the sheet:** the «Furnace
  Heart fireball (daily)» counter must now be spent (items 8–9: a use lands on the record).
- **The language the owner keeps calling «не очень»** — hypothesis to confirm with him on one line: not errors
  but **period British idiom** («I'll not», «by the light, it's past half seven», «sidings») plus the clipped
  fragments above. Colour for a native reader, friction on every second line for a non-native one. If confirmed:
  the register setting gets a dialect axis — *plain = neutral English, no dialect contractions, whole sentences*;
  «period British» a separate switch, off by default; the voice samples re-read for it. **Confirmed by the owner
  23:32** («те же ощущения») — it goes to DM_PROMPT_DIET_1 as a register axis, with the voice samples checked
  against it.
- **Turn 7 (23:27), «i wait» — the DM played past the player's moment.** In one turn: the hole in the fog holds, a
  flat unlit boat two hundred feet up the canal, two figures, the one at the stern looking straight at the hero —
  *here the beat should have ended*: a thing the player can act on is in sight (a fireball at the boat, a hail, a
  step to the quay edge). Instead the boat slides off to the first lock, the fog closes, a minute passes, dogs on
  Cinder Row, and by «not long before eight» a police whistle and four or five lanterns at the gate — a second
  threshold in the same turn. The owner: «не много ли ДМ за меня продумал? может я как увидел ту же лодку —
  вьебал бы файербол?». The threshold rule (1d7c0532) covers space — the DM walks the hero only through the known
  and stops at a door. It needs its other half for **time**: *a beat ends the moment something the player could act
  on appears — a person, a boat, a sound with a direction — and «I wait» is not leave to live out ten minutes.*
  Amendment for MERGE_PLAY_2's set (16), with this turn as the fixture: the right answer stops at «looking straight
  down the reach at the quay, at you. What do you do?». New names in the turn («Cinder Row», «Varley — Combine
  constables») are the town seed's kind of thing.
- **Turn 8 (23:33), «i use my magic senses to feel magic» — a ruling offered, not applied.** The DM did amendment 15
  right in substance: no Detect Magic in the book → an Arcana check at normal difficulty, a cost (full attention
  until the constable reaches the lamp), a ceiling (where, not what) — item 7 as designed. Then it asked «Do you
  want to try it?» in an italic out-of-game paragraph instead of rolling. The owner: «снова сильно за меня … вот это
  ну такое». Amendment 15-cont: **a ruling is applied, not offered** — the player's message was an action, so the
  check is rolled in the same turn and the ruling's three lines (check, cost, ceiling) appear on the roll card;
  «Void this roll» is the player's way back. A question is allowed only when the cost is a resource (a slot, a
  daily use, an item), and then as a two-button chip under the prose, never a paragraph in it. Fixture: this turn.
- **Turn 9 (23:38), the Arcana roll — Success 26, and nothing after the card.** Third time in nine turns. The owner
  stopped the game here: «начать раунд правок, ибо это уже слегка раздражает и выбивает из процесса».

## H. The owner's cut for round 1 (23:38 LA, 2026-12-07)

Game stopped at turn 9 (the constables two sidings off, the boat gone north, the ledger with the companion). His
order of irritation: (1) the roll's outcome untold — «очень базовая штука»; (2) pictures drawn where he did not ask
(frames every turn after one press); (3) the language — «читаемо хуже, чем Plain Astra или Plain Opus … Тамсин
говорит как аутист … мы что-то недавно перемудрили, раньше было лучше»; (4) the map on top of the game screen.
Two stages, launched in parallel on branches from `claude/play-2b`: **FIX_PLAY_1** (the DM layer: F's lines, with
the language treated as a regression to be measured, not guessed) and **VIEWS_1** (§0, the frame button, the
opening batch). The rest of the list waits for round 2. The campaign stays as it is; the game resumes on the merged
result.

## G. Order after the game

1. Read the owner's notes and the hotfix branch whole. 2. VIEWS_1 as §0 (Map = place top-down, Scene static with tokens, Town/Region tab) with the reduced SHADER_DIET_1 inside it. 2b. PINS_1. 3. WIZARD_POLISH_1 +
GAME_SCREEN_POLISH_1 (B, C, D, E — one stage if small). 4. TOKENS_1. 5. DM_PROMPT_DIET_1. 6. CODE_AUDIT_FABLE_1 on a
frozen branch, last before the show. ROLL_CHECK_1 goes with DM_PROMPT_DIET_1 (both before the show).

## I. What to show, by strength (00:16 LA, 2026-12-08)

The owner, after a side-by-side evening with the competitor: «мы должны играть в свои сильные стороны… сейчас это нужно
как конструктор собрать во что-то лучшее». The show's order follows what held in the real game and what the
competitor does not have: **(1)** items in one style across the whole inventory, drawn from the records (theirs: white
and black backgrounds side by side, three painters in one grid); **(2)** the companion as a full party member —
records, stats, her own inventory, an item handed into her hands, her own reason to stand where she stands (they have
no party); **(3)** the journal and quests the DM writes into records (their quest log on game day 4: «No quests
encountered yet», and a banner that their 2.0 DM no longer uses the quest system at all); **(4)** the map that comes
from a plan — after VIEWS_1 — against a random one; **(5)** the sheet and the doll (theirs: grey slot squares). What
we take from them is form only: the story column unobstructed with a right rail (VIEWS_1 Part 5) and a coordinate
grid on the map so moves read by cell. The order of work stays as §H: nothing is shown before FIX_PLAY_1, VIEWS_1 and
SHADER_DIET_1 are merged and the game resumed.

## J. Round 1's results and the owner's decisions (2026-12-08 11:03–11:06 LA)

All three stages closed overnight (UTC 09:52–10:32), **$5.13**: FIX_PLAY_1 $4.81 (Parts 1, 2, 4 pass; Part 3 partial —
«no single cause»: fragments a 6 · b 5 · c 6 · d 0 (d on the turns it ran); the retry became a refused `finish_turn`
and the outcome is told after it; all 10 roll turns put the card last — the cause; (f) did not run: the pasted line
carried the placeholder), VIEWS_1 $0.32 (six parts pass, 46/46, the Story layout built, the hotfix inside),
SHADER_DIET_1 $0 (the owner's D3D11 table in the report; the budget not met). The owner («поддерживаю», 11:06) on the
planner's reading of the three «Needs the owner» lists:
1. The frames setting applies in every layout; a new campaign starts on «on request».
2. The opening batch stays on by default, with its count and cost shown before it runs.
3. Town «fit» shows the whole map with bands; the filled view is a zoom step.
4. Story drops the shell's header.
5. The yes / no chip sends at once.
6. Time and exposure are not resources: named, never asked.
7. (f) runs only when the owner pastes the text; otherwise skipped.
8. The repaint rule: hour band, weather, **and a lasting change of the place's record**.
9. «Roll first, then tell what the roll found» — the cause of the untold outcomes, one sentence in layer-1.
→ **MERGE_ROUND_1** (`docs/stages/MERGE_ROUND_1.md`): the three branches into `claude/play-3`, the room patch applied,
the nine decisions, Part 3 finished ((d) on t5/tc, the Haiku scoring, (b′), (f) if present), turn 7 and item 9
re-proven; ≤ $4. The game resumes on `play-3` after the two migrations reach the owner's database.

## K. Round 2, written 12-08 11:1x–11:4x LA at the owner's word («давай тогда с раунд 2, ибо это важные штуки»)

Five stages, all from `origin/claude/play-3` once MERGE_ROUND_1's Part 1 (the merge) has landed, run in parallel, then
MERGE_ROUND_2 → `claude/play-4`, and the game resumes there: **WIZARD_POLISH_1** (B, D, the journal seed, the face chip;
≤ $1.5), **MAPS_2** (PINS by a vision pass, TOKENS everywhere with foes by kind, SCENE_THINGS — things in sight with a
position on the top-down; ≤ $4), **TOWN_SEED_1** (places «heard of», the street plan with the port's themes, the
painting over the plan; ≤ $3), **PICTURE_COMPOSER_1** (≤ $1), **SHADER_DIET_2** (the scene in passes, the battle and the
region to the budget, PNGs on the GPU; $0). What stays for round 3: the amendments FIX_PLAY_1 listed as style notes
(the verdict-like told outcome; the companion's tic once a scene), DM_PROMPT_DIET_1 proper (from the Part 3 table),
TOKENS for the fight's room view, CODE_AUDIT_FABLE_1 before the show.

### K-add, 12-08 12:33 — towns grew, not drawn with a ruler → `TOWN_SEED_2.md` (round 3)
The owner on TOWN_SEED_1's contact sheet (four themes, sketch beside painting, pins within target): «уже сильно более
прикольно, но слегка дженерик… порт, военная база — прямые линии, да; реальный город или село — дороги под углом, не
под линейку, хаотичнее и живее… посмотри реальные карты городов и посёлков и смешай… фэнтези живёт по законам мира».
The planner's reading: the generator's streets are a grid for every theme and the ring village is a textbook circle;
real settlements are road-first — one or two old roads bent by the land, lanes off them at odd angles, three-way
junctions, a wedge-shaped market where the roads cross, a frayed edge — and the ruler belongs only at a quay, a works,
a planned town. TOWN_SEED_2: Part 1 reads twelve real plans and writes the rules in numbers (public-domain pre-1929
sheets may be kept with a NOTICE; OpenStreetMap looked at, never copied; BG3's city looked at for the feel, never
copied); Part 2 a road-first growth layout in `town-plan.ts`, seeded and deterministic, the grid kept where it belongs,
a port both; Part 3 the painter on the grown plans with 3C's measure (a bent street is a new test of sketch-holding);
≤ $4. After round 2 merges, from the merge branch.

### K-add 2, 12-08 12:41 — the dungeon, seen as far as the torch reaches → `DUNGEON_1.md` (round 3)
The owner: the dungeon is the classic of the table; the party moves cell by cell, meets dangers, forks, a boss; **you
see what the heroes see** — two cells of light, the rest under fog that lifts as they walk; the DM lays the level
whole or grows it, both fine; the whole map at once «убивает интригу» (F&F shows the whole cave). The next game puts
the two heroes into the mines — dungeon, heroes, battle tested at once. The planner looked on play-3: the battle map
already measures line of sight and light from the hero (`geometry.ts`), has walls, light sources, tokens and the drag
that writes a move; exits between locations and a `dungeon` scene kind exist; fog over the unseen exists only at
region scale. Missing: a level (rooms + passages + doors as one grid), exploration state in the records (unseen /
seen / remembered — the unseen part never sent to the client), walking cell by cell outside combat, the DM's level
output (whole or growing), the painter's battle-map style cut by the fog. Published battle maps: looked at for the
style, never copied; buying packs not needed. ≤ $6, after round 2 merges.

### K-close, 12-08 13:00 — round 2 read; the owner's nine answers; MERGE_ROUND_2 written
Read whole: MERGE_ROUND_1 (closed, $2.95: (e) best of four-turn rows, form 5.0; b′ shows the fragments live in the
Character Model's speech text; the mass hypothesis not what moves the score — variants differ by 1.4k of 34k; roll
turns still told only after the refusal, 6 of 6), WIZARD_POLISH_1 (closed, $0.86), MAPS_2 (closed, $0.76; pins 109 →
135 of 142), SHADER_DIET_2 (closed, $0; 13/4/3/4 passes, 0 pixels differ; closes on the owner's GPU run),
PICTURE_COMPOSER_1 (closed), TOWN_SEED_1 (Part 3 done, 37/37, report pending), IMAGE_MODELS_PROBE_1 (Part 0: all six
candidates offered on fal/OpenAI, no Gemini key needed; markup on 2.5 too; Seedream `/layerize`; FLUX 3
`bounding_boxes`; FLUX 3.1 out 12-01, not run). The owner's answers to every «Needs the owner» list, 13:00: «везде
да» — adopt (e) + drop speech from the Character Model; keep the refusal for «roll first»; sound with a direction kept
as *heard*; seed pins all; kind tokens and the pins pass as priced; replace «Combine» in the fixture; name links by
any word; `--use-angle=vulkan` for the show; six migrations with a fresh dump. → `MERGE_ROUND_2.md` (→ `claude/play-4`,
≤ $4), launched when TOWN_SEED_1's report and DUNGEON_1 close. No new stages after DUNGEON_1 («мы больше ничего не
будем писать»): merge, then PLAYTEST_MODEL_1, then the party into the mines; TOWN_SEED_2 after the merge.

### K-add 3, 12-08 13:02 — F&F's inline «received 2 Upper City Pass» card (for the round after the playtest)
The owner on F&F's screen (map, inn picture and portrait each in a different style — «в разнобой… у нас всё в одном
стиле, совсем другого калибра»): the one thing worth taking is the item-received card in the chat with the item's
icon. Checked on play-3: we have it — the turn's record changes (`surface-cards.tsx`: gained / lost / hurt / healed,
«Получено: Волчья шкура») on the play surface. What we lack against theirs: the item's own picture on the «gained»
line (items are drawn by the autopilot now, so the thumb exists), and a check that the Classic screen shows the same
card. Small; not a stage; goes into the polish after PLAYTEST_MODEL_1.

### K-add 4, 12-08 13:23 — the world behind the game → `WORLD_1.md` (in parallel with DUNGEON_1)
The owner: «world building — на то и world»: at a new campaign the model invents the continent — realms, capitals,
peoples, gods, legends in broad strokes — the engine draws it, one style, zoom village → region → world; the seed of
everything, the detail where the party is; in parallel with play (2–5 minutes is fine); the show: «создать мир» → a
minute later the continent with our village on it. Karpathy's `usaciv` (real data on a 25 km hex grid, 19 lenses) as
the pointer for «one grid, many lenses». Checked on play-3: the hierarchy world → region → town → scene exists but
«nothing here is generated»; the atlas's world level is the old pin map; the region renderer stops at region scale.
WORLD_1: a world sheet built in a background job after «Play» (structured, validated for consistency only; a digest
≤ 400 tokens to the DM, the realm's page by tool), from the wizard's words or from the owner's own documents (a
synthetic five-file fixture, never his files); lazy detail through TOWN_SEED_1's path; a world chain in the engine
beside the region's; the continuous zoom with insets; the painter at world scale on 3C's measure; the show's path
timed. The owner (13:46): the app is private and non-commercial, a fan campaign in a known setting is fine (F&F's fan Forgotten Realms game; his own campaign already) — the planner had overreached; the line is the repository: nothing of anyone's setting committed, fixtures invented. ≤ $6; new files
only; MERGE_ROUND_2 takes it seventh. The owner's «no new stages» of 13:00 is lifted by him for this one.

### K-add 5, 12-08 17:5x — the style read by eye: (e) vs (f) on t1, t2, t5 → the one line of DM_PROMPT_DIET_1
The owner: «проверим стилем, это субъективнее» — the same turns read side by side from the merge's records (synthetic
Greywater). t1/t2 (the crates): the sentence shapes are twins; (f) is *generous with things* — the knot one hand can
free, dry squares on wet stone, the scrape on the lip, the stamped tag, «metal packed in straw» — and (e) gives four
lines and «nothing found». But (e)'s t2 is the turn *before* the roll and (f) told the whole outcome unrolled. t5
(«i dance like crazy»): (e) makes a scene — three voices in character and a light blinking twice in the fog; (f) rolls,
drops the lantern, nobody speaks. Agreed with the owner: **form and speech from (e); the generosity of things from
(f), after the roll, never instead of it.** DM_PROMPT_DIET_1 = one line added to the lean layer — «what is in view,
say in things: material, size, mark; what needs a roll, say after the roll» — re-scored on the same four turns so
that (e)+line keeps 5.5 and the told-before-roll column stays at zero. The merge's Part 3 shows the mass is the
tools (37.5k with `dungeon` and `world_page`), not the layer; the diet of DM_PROMPT_DIET_1 is of the tool list's
words, measured the same way.
The owner's ear, 17:57, on (e)'s best line: «*He stands very still with his hands empty* — так не говорят; был бы
*still* просто». Both texts are better than before, «но ещё пока не Friends & Fables». The tell is the intensifier
and the pretty tail: «very», «quite», «so», «for a long moment», a fact dressed up at the end of the sentence. So the
DIET line has a third clause — **no intensifiers, no dressed tails; a fact stands by itself** — and the scorer gets a
column that counts them (a word list, no judgement), so the line's effect is a number.
Refined by the owner at 22:05 on F&F's tunnel turn («тексты хорошие, без зауми, много описательных прилагательных —
помогает представить сцену»): **adjectives of matter and sense are wanted** — thick iron bars, rusted metal, a dull
crack, damp earth, a sharp scent of sulfur, a low space — as many as there are things; what is cut is the figurative
and the dressed tail. An intensifier is a symptom of a thin sentence, not a sin by itself: «very dark» sinks in a
dense paragraph and «very still» sticks out of a bare one. The scorer counts intensifiers *and* matter-adjectives;
the line to hold is the ratio, not the absence. (And on the same screen the grate broke without a roll — the third
«DM decided» in three screenshots: good text, weak table.)

### K-add 6, 12-08 18:0x — the owner's F&F tour: three models, one plain text → LANGUAGE_PROBE_2 and the check that ends the turn
The owner switched F&F's DM through Gemini 3.1 Pro, Grok 4.7 and GLM-5 on the same campaign: «всё равно хорошо… без
манеризмов и без шизы… у тебя мозг не ломается». Their DM context (his screenshots, filed in the room): six
instruction blocks of a line each — response length 1–2 paragraphs; plain language; never mention mechanics; the time
header — 1.6k tokens; a plot summary; world; nearby places; the scene; the party with mannerisms. Ours is 37.5k, 22k
of it tools. His hypothesis «нарезка с литературы мешает» is half-proven already: (a) with the voice bank 3.5, (e)
without it 5.5 — but «very still» is in (e), with the bank already off. So the remaining ornateness is the context's
mass and shape, not the words about style and not the model. **LANGUAGE_PROBE_2** (after the merge's report, no
product code, ≈ $2.5, the same four turns, Haiku's rubric + an intensifier column): (g) rules and nothing about style;
(j) the voice bank without the style rules (his third variant); **(k) (e) in F&F's shape — «1–2 paragraphs», the tool
list cut to the minimum and rewritten in short lines, the campaign block as a plot summary**; (e) adopted on Opus as
the base. Read by eye afterwards.
**The check that ends the turn.** F&F's DM narrates up to the moment («the guard runs his thumb across the wax seal…
his eyes linger») and stops the turn on «Give me a Persuasion check»; the roll card with the bonus; the outcome in the
next turn. By construction a turn that ends on a check holds no outcome — where we catch «told before the roll» with
the server's refusal (6 of 6 in MERGE_ROUND_2). The owner: «вовремя проверку, что у нас не всегда хватает». This is
the structural fix DM_PROMPT_DIET_1 was waiting for: the turn ends on the check, the card rolls, the outcome comes
next turn; (k) carries it, and the probe counts «asked for a check at the right moment» as a column.
**ROLL_CARD (18:09, with the check).** F&F's roll: a d20 drawn as an object in a gold frame, the number large,
«20 + 3 = 23» under it, the DC in its own block, «CRITICAL SUCCESS» across the card, a glow. The owner: «давай чтобы
были прикольные анимации — оно дёшево, но выглядит топ». Ours on play-4: a roll card with a one-second `crit-glow` and
a toast — not the object. One CSS/SVG component, $0, in the polish after the playtest, as one chain with the check
that ends the turn: the DM asks → the card with the bonus and the Roll button → the die spins, stops, the number, a
flash on 20 and 1 → the outcome next turn. Reduced-motion honoured; numbers on the card, never in the prose.
**→ `CHECK_TURN_1.md` (18:14, ≤ $4, from play-4 after the merge, before the playtest).** The owner: «соберём поправки
после мерджа… это сильно влияет на качество игры… ходы меньше, но чётко заканчиваются на проверке… броски разных
кубиков, чтобы кубик был соответствен по форме… анимация у нас устаревшая… проверки чаще и к месту». One stage: the
turn ends on the check and the player rolls (the refusal kept as the net); the die as an object by shape, d4–d100,
with its tumble and the crit flash; the when-to-ask rule in the layer (the Basic Rules: a chance of failure and an
uncertain outcome; fail forward) and its count before/after; the language re-scored so the form holds.

### K-close 2, 12-08 18:3x — MERGE_ROUND_2 read; play-4 stands; two stages beside it
MERGE_ROUND_2 closed: play-4 d1b31f86/e43b4f8e, $1.66 of $5, 3,526/0/28; six merges, sixteen decisions, (f) on
four turns 4.75 vs (e) 5.00, (e adopted) 5.5 on two turns; nine migrations (7 and 9 together). Its findings that
must land before the playtest: **loading a save fails once a campaign has a 2D scene sheet** (a foreign key from the
live2d tables to the places, since October — maybe on play-3 too, i.e. the owner's 2D campaigns today); Seedream's
town fails the water check that scores dark roofs as water (the check is the suspect); (e adopted) t5/tc unrun by
$0.25. → `PLAY_4_LANDING_1.md` (on play-4 itself: WORLD_1's merge with its borrowings replaced and the join with
TOWN_SEED_1, the save fault, the water score, the two turns; ≤ $1.5) beside `CHECK_TURN_1.md` (from e43b4f8e;
≤ $4). Then PLAYTEST_MODEL_1 on their meeting, then the owner's game in the mines.

### K-close 3, 12-08 20:4x — CHECK_TURN_1 read; PLAYTEST_MODEL_1 written
CHECK_TURN_1 closed ($2.60 of $4): `ask_check` ends the turn, the Roll button rolls on the server, the outcome is the
next turn; the die as an object (d4–d100, 820 ms tumble, the 20's flash); **rolls inside the DM's turn 0 of 8 (20 of
32 before); server pushback 0 (18 of 20 before); told before the roll 0**; t2 ends on Investigation every time; the
council turn ends on a choice (right); run 2 asked t1's check a turn early (the «who tied the knot» example pulls it);
the halves not short yet (120 + 318 words); form 5.0 on four turns, noisy; intensifiers 0 in eleven turns. The
planner's answers to its list: drop the knot example; the outcome half one or two paragraphs; the Ask card follows
the hidden-DC setting; a choice is a right ending for a council turn; combat's two clicks stay with COMBAT's loop.
→ `PLAYTEST_MODEL_1.md` (on play-4 after the landing: Part 0 merges check-turn-1 with those settings; fifty turns
through the app's own loop, the player model told only to play and keep a side file; Haiku tally beside the feel;
≤ $16).

### K-add 7, 12-08 22:00 — F&F's random map: «лучше бы они её не рисовали»
The owner on F&F's Silvershield Estate turn: «отличный текст, но ужасная карта, рандомная — ужасно сбивает». The DM's
words name the eastern corner of the wall and an iron grate set low in the stone; the map is a generator's manor
with none of it. The principle, in the list for every map and picture we show: **a map that does not match the
words is worse than no map** — ours is drawn from the records (the plan, the hotspots, the things in sight; the
painter over our own sketch), and what the records do not hold is not drawn. When the painter cannot hold the
sketch, the engine's drawing stands (WORLD_1's answer); when nothing is known, fog, not invention.

### K-add 8, 12-08 22:07 — F&F's picture of the moment: «это прям то, что в тексте» → SCENE_MOMENT
The owner on F&F's tunnel picture: «супер консистенси изображения — это прям то, что в тексте; модель Sunburst, но
они его правильно кормят». Everything the turn names is in the picture — four lights, cobwebs, puddles, the oak door
with black iron bands ajar, red light from the crack, the boots' silhouette behind it, Karlach's back to the wall
with the greataxe, the bullywug casting — and the faces are the portraits'. The feed, not the model: the turn's
narration whole + the party's portraits as references + the style. Ours paints the *place* (§0: the Scene is the
state of the place) and a *moment* only on «Compose a picture» (PICTURE_COMPOSER_1); whether the composer gets the
turn's text verbatim — not checked. **SCENE_MOMENT** (after the playtest; Seedream $0.054 a picture): (1) the moment
painter is fed the turn's narration whole, the portraits, the style picture; (2) the measure is the pins' kind —
things named in the text found in the picture / of; (3) when to paint by itself: a turn with a check, a fight, a new
door or a new face — not every turn; the place picture stays as it is.

### K-add 9, 12-08 22:13 — «ролл по инициативе — тоже хорошая идея перед боем» → INITIATIVE_CARD
F&F at the fight's start: «Give me a moment to set up the encounter», then an **Initiative Rolled** card — every
combatant with its portrait, die + bonus = total, sorted, allies blue and foes red. Ours on play-4: the server holds
the order, but the DM passes each one's rolled total as a number in `combat start`; the player sees the order on the
battle screen, never the roll. After the playtest, beside ROLL_CARD (the die component exists): the fight's start
ends the DM's turn on the Initiative card; the player clicks for the party (real d20s, the bonus from the sheet), the
foes roll on the server at once, the order forms on the card, the first turn follows — the same turn → roll → turn
as `ask_check`. The owner's house rule (a declared opening resolves before initiative) is kept.

### K-add 10, 12-08 22:27 — «люди любят лут» → LOOT_1 (after the playtest)
The owner on F&F's cellar: broke in under the estate, killed three, passed Investigation twice — 15 silver, a key, a
sealed letter, nothing else. «Ни прикольного предмета, ни апгрейда, ни брони — ноль награды; это убивает кайф. Вот в
чём прекрасен BG3: постоянно находишь какую-то странную прикольную хуйню.» (And in his own Beregost game it was
better once — the planner has not read that turn; the owner may show it as the exemplar.) The planner's reading: the
key and the letter are plot, not reward; the coins are nothing; the cause is mechanical — their DM has no «what is
here» in the records and invents loot on the turn, and a model inventing on the turn gives the average: coins, a
key, a note. BG3's way: a thing is always a *specific* thing with a line (not «a ring» but «a ring with a name
scratched inside, warm to the touch»); every container holds something definite; the rare is rare and has a
character; the reward follows the risk and the wit. **LOOT_1:** (1) loot is **seeded ahead, not invented in the
turn** — DUNGEON_1's nodes already carry a room's contents and places carry hotspots; add «what is worth finding
here» at the dungeon's and the place's level and on a significant foe (the scarred courier carries *his* thing, not
coins), from the campaign's DM-only secrets; on a search with a passed check the DM lays it out; (2) a value ladder
from the campaign's system (5e common / uncommon / rare…) with the norm: a fight or a room with risk gives at least
one named thing with a line; coins are a trimming, never the reward; a loot ledger against repeats; (3) the thing is
drawn by the items autopilot and arrives on the «gained» card with its thumb (K-add 3); (4) the measure per fight or
search: things found · of them named with a line · of them usable, against «coins only». Reading before writing:
the DMG on treasure, BG3's item-driven environmental storytelling, the psychology of reward.
22:30, the second search (a hidden lockbox under the forge): a crested dagger (evidence), a jug of the fluid (plot),
30 gold, a basic healing potion. The owner: «нет тут ничего такого, где ты такой — ебать». So two more rules for
LOOT_1: **the hidden place always holds the thing that changes something** — a new ability for the hero (a dagger
that *feels* infernal iron and is used as a compass in the estate), or a thing with a secret and a history, or the
only one of its kind; the clue lies beside it, never instead of it; the potion and the coins are trimmings. And
**loot is social**: Karlach wants the potion («toss me that, I'm bleeding») — a companion with a sheet may ask for or
claim a found thing, and that is a turn, not background.
22:39: «изучи всё про лут сейчас — и LOOT_1 до игры в шахте; не каждый — мега-артефакт: кольцо +2 к защите, сапоги с
misty step; если злодей бьёт мечом — меч у него есть; баланс по актам, как в BG3». The planner read (12-08 22:4x): the
DMG 2024 «Magic Items Awarded by Level» table is the budget (2024 expects more items than 2014; numbers not verified
by the planner — the session takes them from the published discussion); Larian: hand-crafted beats random («random
was often confusing… did not save us much time»), big not small (+4.5 % is «not cool»; halves and doubles; act-one
items pair with act-three abilities); Sly Flourish: a story in one fragment, picked from the campaign's secrets at the
hand-over; Wargamer: pool the bandits' coins into one hoard, arm the key foe with a named item (Backbiter), treasure
as a challenge; Destiny's psychology: anticipation is most of the pleasure, the cue must be visible before the box
opens, a searched room is never empty of something definite. → `LOOT_1.md` (branch from play-4 at 0de15822, beside
the playtest; the ledger with the tier's budget; the slots — the foe's gear, the hidden place that always changes
something, the boss's thing, the quest's reward, the odd thing, the trimmings pooled; the seeding call validated for
budget only; the `loot` tool lays out what is seeded; loot is social; the proof on the synthetic mine with counts;
≤ $4). Merges into play-4 after the playtest, before the mine.

### K-add 11, 12-08 23:14 — «у всех AI RPG полная жопа с левелингом» → LEVELING_1 (after LOOT_1)
The owner: loot tied to level needs an honest level; «можно быстро добежать до 20 — и тогда энкаунтеры должны
левелиться; Skyrim-автолевелинг? крысы в обсидиановой броне выглядят странненько; у Мерсера 200 часов — и нормально;
изучи». The planner read (23:2x): a level every 2–4 sessions after the first two (D&D Beyond forum); Critical Role on
milestones, and on campaign 4 Mulligan lets each player choose the moment of the level-up (PC Gamer); the 2024 DMG
builds fights on an XP budget per character by difficulty (750 XP a character at level 5 Moderate), spent on stat
blocks' XP, the adventuring day gone; Oblivion's world-scaling called «a mistake» by its own designer, Skyrim gave
places their own challenge; BG3's acts are level bands with fights placed by hand. → `LEVELING_1.md`: milestones
decide and XP shows (the bar fills by fights and small awards, so LOOT_1's owed accrues smoothly; the pace ≈ a level
per 60–100 DM turns at tier 1; an optional cap); the player chooses the moment on a «Level up» card; places have
bands that lock on first visit — the world never scales; `combat start` checked against the band's budget (reported;
refused only deadly-beyond-factor unless `deliberate`); a homebrew foe's numbers checked against its CR and reported;
the fiction foreshadows a deep place. ≤ $3, after LOOT_1 lands.

### K-add 12, 12-08 23:25 — «должно быть жарко»: the fight's feel, read from the table → FIGHT_FEEL_1 (after LEVELING_1)
**Written 12-08 23:5x as `FIGHT_FEEL_1.md`** (≤ $5, after LEVELING_1): the contour from the stat block on the server,
target choice, morale by event, the want, the action-oriented boss with a scripted plan the bookkeeper checks, roles,
objectives, the telegraph, terrain and clocks, reinforcements, rests not free; the stakes — High for set-pieces, no
planned exit, Saves / Heroic modes, a death as a scene, the killing blow the player's; proof on scripted fights with
counts and three live fights against the Beregost exemplar. `LEVELING_1.md` amended the same hour: a band is the
place's own (the villain's keep stays level 10 whoever knocks — «прокачаюсь, вернусь, дам пизды»), the first-visit
lock only where the plan gave a range.
The owner: F&F's fights are «абсолютно никакие»; ours in Beregost «меня завалили — и это было прикольно, насыщенно;
противники тебя хотели завалить»; «сложно, но интересно; хороший DM отыгрывает босса так, что игроки рыгают»; «до
20 уровня спокойно». Critical Role's campaigns ran 115, 141 and 121 episodes (Wikipedia; at ~4 h each, 450–560
hours) on milestones (the levels reached not verified by the planner). The planner read (23:3x): **Colville** (GM
Tips): living encounters (an ecosystem, not placed enemies), NPCs are characters not hit points — they retreat for
help, surrender, and not every fight is fair, players may lose; change the conditions (terrain, the foe's power, a
guard fight into a chase); **Colville's action-oriented bosses** (Sly Flourish): villain actions beyond the action
economy, round 1 position, round 2 escape, round 3 explode, more HP; **Ammann** («The Monsters Know What They're
Doing»): script the monster 3–5 moves ahead (fights last 3–6 rounds), the trait's name sets the tactic (nimble
escape), simple monsters are simple, take what is laid in your lap; **Mercer**: trust and agency, the DM does as
little as possible, «how do you want to do this?» for the killing blow; **dynamic terrain** (Nerdist): the ground
as a timer, grabbing plants, falling debris. For us — the combat layer already holds the server-side fight, the
grid, the features, NPC wants: FIGHT_FEEL_1 adds (1) **every foe has a want and a breaking point** — a morale rule
on the server (retreat, surrender, call for help at a stated HP or on the leader's fall), named in the stat block;
(2) **the boss is action-oriented** — villain actions and the three-round shape, a boss never a bag of hit points;
(3) **the fight has a clock or a terrain beat** when the plan asks (the collapsing gallery, the rising water, the
patrol in two rounds) — DUNGEON_1's features and the level's reason feed it; (4) **the budget's default for a
set-piece is High** (LEVELING_1's band), Moderate for the road, Low never for a boss — «жарко» by construction, fair
by the budget; (5) **the killing blow is the player's** — on a foe's death the DM ends the turn on «how do you want
to do this?» and the player's line is narrated (CHECK_TURN_1's shape); (6) the measure: rounds per fight (3–6),
party HP spent, foes that retreated or surrendered, player deaths per 50 turns, the player's side-file notes on
fights — against the Beregost fight the owner names as the exemplar (not read by the planner).
Read at 23:3x, for the server's «tactics from the stat block» (Ammann's goblins; the GitP thread on contours; the
Angry GM): **contours** — high STR (+CON) a brute that wants melee and stays; high DEX + CON a front-line skirmisher,
high DEX low CON ranged and ambush; INT average or better means a backup plan, higher adapts faster; WIS knows when to
go; a trait's name sets the tactic. **The goblin template**: attack from hiding (advantage) → move → hide as a bonus;
40 ft, never closer, never past 80; no shots into three-quarters cover — reposition; night preferred; melee only in
the dark, in numbers or flanking; **1–2 HP flee; 3–4 HP withdraw and stalk the one who wounded them; captured —
surrender and grovel, escape when watched less**; after a kill with no other target — **loot the body, not
pursue**; in narrow caves the leader lures the party into the open where the rest wait; under a hobgoblin they
fight badly and desert. **Morale by event, not by HP** (the thread; Colville): the leader down, heavy damage in one
turn, the objective lost → a WIS save DC 10/15, a failure breaks the creature for a turn at least; the mindless
never break. Angry GM: «build fair, play fair, play to win» — monsters played too clever or too stupid both spoil
it; behaviour from the stat block, not from the INT number. For us: the contour computed from the stat block on
the server and handed to the DM as one line; morale as a server check on events; «loot, don't pursue» as the
detail that makes a fight alive. **The Beregost fight is the exemplar, and it is in the repository**: `docs/runs/session2-owner-notes.md`, items
60–65 and the verdict (2026-10-19, James Worgen, session 2): the plan — the sergeant on a signal, the prisoner
sent to oil the barracks (the companion's idea), Lightning Bolt at the Grey through the window; the Grey Misty-Steps
out and answers with Scorching Ray — natural 20, 23 and 20 against AC 13 — the hero down; death saves, one of the
session's rerolls spent («иначе кампания тут бы и закончилась… жёстко, но зато честно»); the companion does what the
player hinted — finishes the foe (13 on 13 HP), drags the hero out of the caster's sight, pours the potion (4 HP);
**the boss withdraws**; after it the payoffs (the ring, «Крицы в третьей!», the captives turn on the robber). The
owner: «враги действительно хотят убить героя, и убили-таки — это классно», «это не Мэри Сью». By the reading: a foe
with a plan and a backup, hitting to kill, morale by event; a bounded luck resource; the companion from the hint;
consequences after. What was broken then: no reaction offered (Shield available, nobody asked — CHECK_TURN_1's pause
now), damage deferred to the next turn, the death-save card before the text. And item 82 of the same night (22:33):
«после боя в шахте ничего интересного — ни талисмана +1, ни меча, только свиток» — the loot complaint is two months
old; LOOT_1 pays that debt.
23:36, «чтобы прям потно было, чтобы хотелось думать… в обычных AI RPG бои — Мэри Сью, нам такое нельзя; что
ещё?» — five more for FIGHT_FEEL_1: (7) **roles in one fight, not five of the same** — brute + artillery +
controller (web, shove, darkness) + leader (4e's roles); the fight-seeding call mixes at least two roles, the server
checks it; boss + minions is the special case; (8) **an objective beyond «kill them all»** — hold the door three
rounds, get out with the prisoner, stop the fire, catch him before the bridge, break the ritual — set in `combat
start`, it changes whom to hit first (Colville: the guard fight becomes a chase); (9) **telegraph the big move** —
the boss declares it a round ahead («the mage is weaving — a ball of fire between his hands») and the player has a
round to answer (Counterspell, a shove, cover): MCDM's and Dark Souls' «warn, then punish»; the Grey's natural 20 was
fair, with a telegraph it is also the player's choice; (10) **the foe knows whom to hit** — INT average or better →
the caster, the wounded, the lantern-bearer; low → the nearest or the one who struck it; one line of the contour;
(11) **resources are not free** — 5e's balance assumes several fights between rests; a long rest in a mine can be
interrupted, potions are counted, slots honest (already); **reinforcements and the alarm** — a second fight before
the first ends. And on losing, from the owner's own rule («никакой безвыходности ради безвыходности»): **losing is
not a party wipe** — capture, a thing lost, a companion carried off, a broken plan and a retreat — fail forward in
combat, so the DM may hit for real because defeat is a turn of the story, not the campaign's end. **And death stays possible** (the owner, 23:37: «но при этом и такое должно быть возможно») — otherwise
the death saves are theatre and the reroll would not have been spent: the hero's death and the party's fall are
honest outcomes; the DM never softens the dice or saves «for the story»; what decides the outcome is not the DM's
wish but the circumstances — who is still standing, whether anyone can carry, whether the foe wants the hero alive
(ransom, questions, the mine's captives — Ammann's «captured: surrender and wait») or simply finishes; the mindless
and the hungry finish. **Corrected by the owner at 23:42 — no «always a tool or a way»**: «иначе DM будет пихать очевидный путь в лоб… если
с голой жопы попёрся в лагерь орков 15 уровня, инструментов и пути не должно быть; если все выкинули 1 — бывает; в
BG3 партию выпиливали, потому что тупанул». The October rule («никакой безвыходности ради безвыходности») was
about the research scenarios, never a promise the DM makes in play. So: **the DM never plans an exit**; the band
foreshadows (rumours, bodies, the danger lens), and a party that ignores it dies; the dice are what they are. **The
safety net is the saves, not the story** — the records were built for it: on a party wipe the DM offers, *after*
the end and at the owner's wish, a rollback to the encounter's start or N turns back; never an intervention before.
A per-campaign mode: **Saves** (the default — the offer after a wipe) or **Heroic** (dead is dead). One hero's death
with the party alive is story (a return with a price, a new character), not a rollback. **Play to kill** (the owner, 23:46): «пусть играем на убийство — DM может спокойно завалить партию, если что —
сейвы; противники реально хотят убить партию, без вариантов; орки не бывают пацифистами; тот маг ебал моего героя
сразу — три луча, класс: нехуй было светить ебалом; надо было думать — маг-охранник, штурмовать лагерь было хреновой
идеей; у F&F такого и близко не было». A foe whose want is the hero's death pursues it without reservation; the
layer never asks the DM to hold back; the lesson is possible only where the death was. FIGHT_FEEL_1's first line. The owner, 23:38: «у Мерсера норм — такое бывает». Mercer's tables stay alive because the dice are never
hidden and a bad roll is told with the same care as a victory, so a return (revivify, a ritual with a price) means
something. For FIGHT_FEEL_1: a hero's or a companion's death is a turn that ends on it, told as a scene with its
weight, and the next turn is the party's — what they do now; never a line in the aside. Why ours cannot
be Mary Sue: the dice, the foes' HP, the reaction pause, and now the contour and morale all live on the server; the
model only narrates and cannot talk the server round.

### K-close 4, 12-08 23:5x — PLAYTEST_MODEL_1 read: «the storytelling earns trust, and the interface spends it»
39 turns of 50 ($21.18 of $22; a DM turn grew from $0.35 to $0.60 as the story lengthened; no fight, no level — the
money ran out at Thorley's farm on the Pit Road). The player praised the tone, the clues worked out by watching (the
sacks carried back aboard, the white flecks, the two-coloured beck), people who want things, its habits honoured, a
failed roll that moved the scene, a rewind taken cleanly; its five moments are all people and clues. The frame
failed it: AC promised 15 and shown 14 for 39 turns (the draft counts armour as a bonus → 26; the correction drops
the Defence style); the rewind left the clock at «day 2, 00:31» through an evening of day 1 and the undone farm scene
came back word for word; the journal duplicated, capped at ten, cut quotes; the purse never shown in a campaign
about money, «two pennies now» recorded as a debt; the deadline drifted; «hard» = DC 13 read as a 5e «hard» = 20,
the number asked for six times; darkness +2 once and advantage next; people in the scene missing from the map; the
voice slid from «you» to «Wenna». Both «decided for» cases came from the script (the push toward the mine sent in
the player's name); the player's lesson stands: confirm a move that costs hours or breaks a promise. What the player
never noticed and the tally did: **speech fragments returned at length — 1.7 a turn over 39 (0 over 4 in round 2)**,
dialect 1.1 a turn, turns 274 words; a sound with a direction never drawn as heard; «moved untold» 14. Urgent: two
migrations shared the version 202612090201 — the Supabase CLI refuses the pair; **renamed by the planner on play-4
(1e0bb61c): `202612090200_maps_2_kind_tokens.sql`**. The owner (23:49): «всё давай, да; и переименуй» → the playtest
continues to 50 with the fight and the level (ceiling raised to $30); → `PLAY_4_FIXES_2.md` on play-4 (AC, the rewind
through the saves, the journal whole, the purse, the map's people, the companion's numbers from the wizard, the DC
number in 5e campaigns, one rule for darkness, two layer lines, the fragments curve; ≤ $2).

### K-add 13, 12-09 00:02 — the architecture of the DM's context over a long campaign → DM_PROMPT_DIET_1 (before the mine, after the five land)
The owner: «представь кампанию на 200 ходов… мы же для этого писали memory-систему; как это должно работать на
большой кампании?» The planner read `dm-loop/context.ts`: four budgeted layers — (1) role, turn rules, craft cards
12k; (2) guide 6k, **canon 40k**, reference 6k, packet 6k; (3) party 4k, **codex 30k**, **Character Models 16k**,
journal 4k, secrets 3.5k, adventure 8k, memory 4k…; (4) memory 6k, **recent scenes verbatim 30k + exchanges 15k**;
what a budget drops is named, never lost; between sessions the digest («Ранее в…»), memory folds, `recall`. So the
context does not grow without bound — it **plateaus when every budget is full, ≈ 150–180k**; a new campaign is 38k;
the playtest's turn 39 was ≈ 60–70k and the fragments were 1.7 a turn. The budgets were set on «more text means
better play» (polish item 8); the language table says the opposite. The principle to move to, already done for the
world (digest ≤ 400 + `world_page`) and the dungeon (the block only on a level): **the DM reads what the scene needs;
everything else is a page it can open.** (1) canon 40k → a 1–2k digest + pages by `recall`; (2) codex + models by
presence under a hard cap ≈ 8k (full in the scene, the core if mentioned, one line otherwise); (3) history 45k
verbatim → ≈ 12k verbatim + a rolling digest of the current session (memory engaged inside a session, not only
between); (4) situational tool sets — `combat` only in a fight, `dungeon` on a level, `world_page` with a sheet
(−5–6k outside a fight; the tool-cache reset to be measured); (5) the writer and the bookkeeper read different
things in the two-pass mode — check the writer does not carry the whole dossier; (6) layer 1 audited line by line:
rules stay, advice the model already knows goes. Target: **a plateau of 45–60k, form ≥ 5 at turn 39.** The stage,
with numbers: (A) per-block tokens at turns 1 / 20 / 39 of the playtest (the records exist) against the form; (B)
four variants on the same turns and a 20-turn replay — as is / history 12k + digest / canon by pages / situational
tools; (C) Haiku's table plus a column «what the DM did not know and should have», so the diet does not eat the
memory; ≤ $8. Beregost's «ни одной галлюцинации» says the records and the invariants hold; the diet removes what the
model reads and does not use, never what it needs.

### K-add 14, 12-09 00:1x — «лучший AI DM в мире»: the planner's ideas, PROPOSED (nothing here is launched; the owner's word decides)
Said at 00:08 (five, the owner: «отличные идеи»): (1) a **plateau test** — a campaign state synthesised to its caps,
ten turns on it (turn 200 today, ≈ $5); (2) a **facts-of-the-scene table** (~150 tokens, last before the input: day
and hour, open deadlines with dates, the purse, the hero's promises) — the playtest's three complaints are numbers
kept in the DM's head; (3) the four-turn measure as **one command on every merge** ($1); (4) a **cache and cost
audit** (the turn's first call writes ≈ 42k of cache; $0.35 → $0.60 a turn); (5) the **model player as a regular
run**. (1)–(3) proposed for DM_PROMPT_DIET_1; (4)–(5) after the mine.

Said at 00:2x, after the planner looked at `dm-loop/` on play-4 (03f775f1) before answering: the craft of the table
is **already built** — fronts with clocks and portents (`fronts.ts`), arcs, the villain, dispositions and the
spotlight (`arcs.ts`), seeds by place (`seeds.ts`), the between-session prep and digest with the notebook, the
player's likes and the DM's observations, the attention ledger, the variety counter, NPC inner voices, the quotable
and ledger checks, table notes. So the road to «the best» is no longer more modules; it is whether they work
**together** and how we know. Six, by value:
- **(6) The playtest never crossed a session boundary.** 39 turns were one session; the report names no digest and no
  front. Fronts advance «between sessions, by the digest and by nothing else»; the notebook and the arc's re-prep
  live there too. The whole «world moves» half has not been exercised by the model player, and a long sitting of the
  owner's leaves the world standing. To check first (not checked: whether a session closes by itself after a pause —
  in the code the planner saw only the owner's button, `registry/session-end.tsx`). Proposal: the plateau test and
  every model-player run cross at least two session ends; and decide whether in-game time (a long rest, a journey of
  days) should tick the fronts as well as a session end.
- **(7) One «this turn» card instead of N hints.** Each module puts its hint in its own block in its own place
  (a landed portent, the attention ledger's oldest thread, the variety counter, a quotable flag, a due plan — and
  from tonight loot owed, the level-up moment, the fight's contour). The DM reads them at equal weight. A small
  deterministic assembler: every module hands its hint with a priority and an age; the tail of the context carries
  at most three, ranked, in one card. No new agent — a queue in code.
- **(8) Module health from the records.** Per module, from receipts and facts only: how often it spoke, how often
  the next turns did what it asked (a portent shown within three turns; a late thread sounded; a flagged line not
  repeated), whether the player's notes mention the effect. Free on the playtest's database. What never changes play
  leaves the prompt — that is the diet's sharpest knife.
- **(9) «Flag this turn» → a replay case.** One click and one line from the owner on a turn he dislikes or loves; the
  server keeps the turn's save point and his words (his database, never the repository). A command replays the
  flagged turns on a new branch and shows the old text beside the new against his remark. His ear becomes the
  regression suite; `Teach DM` already turns a remark into a craft card — this checks the card worked.
- **(10) Player personas for the model player.** One persona found 486 things. The exam of a DM is other players:
  one who attacks everything, one who waits to be led, a rules lawyer, one who leaves the plot, one who talks to
  every NPC. Five short runs (8 turns each) instead of one long; the tally per persona.
- **(11) A blind pair against F&F** on one premise — the only honest reading of «the best in the world». The owner
  plays the same opening there and here (ten turns); the two texts stripped of interface go to three readers (the
  owner, GPT-6 in the room, a Haiku rubric from the DM codex) without labels. Repeated after each big merge.
Proposed order: (6) and (8) are measurements on what exists and go into DM_PROMPT_DIET_1's Part A; (7) is the diet's
shape for layer 4; (9), (10), (11) after the mine.

**The owner, 12-09 00:21 — taken:** «отличная идея. вообще все хорошие идеи» — (6)–(11) accepted as a direction, (7)
named first. On (10): «я бы даже им дал по 15 ходов. причём "рубит всё подряд" — в смысле вообще всё и всех с начала.
игрок-маньяк такой. пьюр хаос.» → five personas × **15 turns**; the first persona is **pure chaos**: attacks
everything and everyone from turn 1, no plan, no mercy, no interest in the plot. What that run is read for (the
planner's list, to go into the stage): the world answers and does not lecture (guards, a price on the head, doors
that close, people who run — never a DM's sermon and never a refusal to play it); the fights play to kill
(FIGHT_FEEL_1) and the hero can die as a scene; the story survives its quest-givers' deaths (the arc's re-prep, the
villain's network, fronts that now move faster); the records hold when named people die mid-thread (journal,
codex, loot slots on bodies, XP for what was killed); `metrics.ts`' resistance numbers; and whether the game is
still a game at turn 15. If the player model softens or declines the persona, its words go into the report verbatim.
Cost said in advance: the playtest ran $0.54 a turn all in → 75 turns ≈ $35–40 on today's context; less after the
diet. Not launched.

### K-add 15, 12-09 00:26 — the owner: «глянь ВСЁ, что у нас есть, целиком» — the planner's whole view (measured on play-4 268f5d50)
Measured: 1,011 commits since 10-03; `src` 948 files / 177k lines, of which the turn routes pull 348 files / 72k;
tests 139k lines; 117 migrations; 397 scripts (135 one-off evals); 31 routes, 22 of them preview stands; 19 DM tools;
about 25 craft modules in `dm-loop/`. By imports almost nothing is dead (13 files unreachable; 98 only from previews).
- **Three generations of engine live side by side**: the foundation loop, `astra-primary-v1`, `dm-loop-v1` (single
  loop by default, the writer + bookkeeper split as an option). `src/lib/progression` (rewards, advancement),
  `src/lib/adventure-loot` and `src/lib/commerce` belong to the first; the DM loop uses only `settlement-core`.
  **The planner's miss:** LOOT_1.md and LEVELING_1.md do not name them. → Their reports are read for it; MERGE_ROUND_3
  settles one loot and one leveling (reuse the old exact-once reward authority or say plainly it is retired).
- **Every stage adds, none removes.** Proposed rule from DM_PROMPT_DIET_1 on: a stage that adds words to the DM's
  context states the tokens and what it takes out — the context has a ceiling and a module buys its place.
- **The owner's machine is the widest gap.** His database is thirteen migrations behind, his saves in 2D campaigns
  do not load, and `scripts/local-start.ps1` applies no migrations — the way is RELEASE_CHECKLIST.md by hand (dump →
  restore to a copy → apply → verify → live). Proposed: LANDING_1 — one `.cmd` that does exactly that checklist and
  stops at the first doubt; he runs it (his database is his). What his database's last applied migration is — not
  checked.
- **No voice.** `src/lib/audio` is music and ambience; nothing speaks. Proposed probe after the mine: NPC lines only,
  a voice per person chosen from the speech profile already on record; the narrator stays text.
- **The freeze.** After tonight's five, MERGE_ROUND_3, the diet and the chaos run: no new stages; the owner plays
  the mine for three evenings and flags turns; the next round is cut from his flags, not from the planner's ideas.
- Housekeeping after MERGE_ROUND_3: this list (817 lines, K-add 1–15) folded into one page «the state of the game»
  and archived; the 135 one-off evals replaced by the standing command.

**The owner, 12-09 00:28–00:30 — on K-add 14/15:** the «this turn» card — «вот эта ещё хорошая идея» (second time) →
the queue goes into **MERGE_ROUND_3**, where loot, leveling and the fight meet, so their three hints enter through
one card from the start; the older hint-givers move onto it in the diet. Priorities, top down: what breaks a promise
if unsaid (a deadline running out, a portent already late) → what is happening now (the fight's contour) → what the
player is owed (loot owed, the level-up moment) → the rest by age; three lines a turn at most, waiting raises
priority. The cache and cost audit — «хорошая идея». The facts-of-the-scene table — «хорошая идея» → the diet's
first fix. LANDING_1 — «?»: explained in the room in plain words; his word still open.

**12-09 00:3x — LANDING_1 withdrawn; the planner's correction.** The owner: «последний раз мы запустили через Claude
Code, ты дал промпт на запуск». Read on play-4: his test games run on the **sandbox** (`docs/PLAY_PROMPT.md`, one local
Claude Code session; app on :3100), and `scripts/sandbox-start.mjs` on an existing sandbox runs
`supabase migration up --local` — «your sandbox data is kept», the pending migrations land by themselves. So K-add
15's «thirteen migrations by hand» was wrong for the game he plays: the hand checklist (RELEASE_CHECKLIST.md) is for
his real project on :3000, which the mine does not touch. Pending since `claude/play-2b` (his last play branch, 103
migrations): fourteen on play-4 today, FIXES_2's rewind among them. What stays true: a duplicate version would have
stopped that `migration up` — renamed on 12-08 (1e0bb61c). → MERGE_ROUND_3 carries, as MERGE_PLAY_2B's Part 4 did:
(a) `docs/PLAY_PROMPT.md` rewritten for `claude/play-5` and the mine; (b) a test of exactly his path — a database at
play-2b's 103 migrations with a campaign and a save, then every later migration in file order, then the campaign
opens and the save loads; (c) no migration version on play-5 below the last one of play-2b, none twice.

**The owner, 12-09 00:35 — the freeze: «да».** After tonight's five, MERGE_ROUND_3, DM_PROMPT_DIET_1 and the chaos
run: no new stages are written; he plays the mine for three evenings and flags turns; the next round is cut from his
flags. The planner holds to it — a new idea in those days goes into this list as a line, not into a stage file.

### K-add 16, 12-09 00:45 — «как нам ещё оптимальнее сделать?» — six more for the context's architecture (PROPOSED, for DM_PROMPT_DIET_1)
Ground, read before answering: the playtest's second run closed (dae01455, 08:43Z): 48 turns, $29.39 of $30, the
app's 232 calls ≈ 4.8 a turn; a DM turn $0.38 (turns 2–10) → $0.51 (30–39) → $0.82 (40–48), «now about $0.85»; turn
40 paid $0.95 for a cache gone cold over the break. (Only the cost section read so far — the report whole is next.)
In code (play-4): in the two-pass mode the **writer reads the full dossier** (`two-pass/runtime.ts`: «writer — the
full dossier with the writer role»; its toolset is three tools), the bookkeeper reads its role + the dossier's three
layers without canon or history; the DM's page names records by UUID (`{ id: row.id, … }`).
1. **Two pages, designed apart.** The writer's page: role, the lean layer, the scene packet (2), the last exchanges,
   the facts table, the turn card — a target of 10–15k. The bookkeeper's page: records, IDs, the nineteen tools.
   The expensive model reads the small page; the bookkeeper may be a cheaper one if the records hold (the old
   question, now with a reason). This is the shape F&F's page has, with our server behind it.
2. **The scene packet — the unit of caching.** Built once when a scene opens (the place, the people present in
   full, the threads and seeds that touch this place), byte-identical until the scene changes; the per-turn tail is
   only the facts table, the card and the last exchanges. Blocks ordered strictly by how rarely they change
   (campaign → session → scene → turn), so a person entering does not break the cache of everything after.
3. **A fold at the scene's end, not only the session's.** When the party moves or time jumps, the bookkeeper's
   closing call writes the scene's 100–150 words (what happened, what was promised, what changed); verbatim history
   keeps the current scene and the one before. The fold never changes afterwards — stable for the cache.
4. **Fewer calls a turn.** ≈ 4.8 calls a turn, each re-reading the page. Not yet broken down by kind (writer,
   bookkeeper, tool rounds, checks, retries) — Part A does it. Then: attach beforehand what the DM predictably asks
   for (names in the player's line matched against the codex → their pages), and let one round carry several tool
   calls.
5. **Short handles instead of UUIDs** on the DM's page and in its tool calls (p1, n7 — mapped by the server each
   turn): fewer tokens in and out, and fewer near-miss IDs (`shadow.ts` already repairs those).
6. **The share of thinking in a turn's price** — unmeasured. Every turn thinks at the base of the owner's range;
   output is the dear side. Measure thinking tokens per turn before touching the setting; the owner's rule «one
   notch below max» stands unless the number argues.

### K-close 5, 12-09 00:52 — the owner's «поддерживаю: всё это надо будет имплементировать» on the 5.1 reading of K-add 14/16
The owner ran Fable 5.2 for a second opinion from 00:11 to 00:46 (K-add 14–16 are its); the 5.1 planner read them
whole and sorted; the owner backed the sort. **To implement — eight,** placed:
- MERGE_ROUND_3: the «this turn» card with its queue (the four tiers; three lines a turn; waiting raises priority).
- DM_PROMPT_DIET_1: two pages designed apart (the writer 10–15k; the bookkeeper with the records and the tools);
  the scene packet as the unit of caching (campaign → session → scene → turn order); module health from the records
  (Part A); the fold at the scene's end — fired only by an explicit event (`move_party`, `rest`, `advance_time` over
  an hour), never by a guess; short handles with a **campaign-constant** mapping, never per turn.
- Beside the diet, in parallel: the personas, the chaos one first (5 × 15 turns).
- During the freeze: «flag this turn» → replay — judged by «did the flagged fault leave» against the owner's line,
  never by likeness (the model is not deterministic).
Held: the blind pair against F&F (once, after the diet), NPC voice (after the mine), fewer calls a turn (after
Part A's breakdown), a cheaper bookkeeper (the October rule stands: only if the records are no worse).

### K-close 6, 12-09 01:0x — LOOT_1, LEVELING_1 and the playtest's second run read whole
**LOOT_1** (b2d5b940; $2.57 of $4; suite 3,594/1 → fixed; 21 tools, +830 tokens; notes 548–686 a turn in the mine):
the ledger, budget (DMG 2024 table, generous ×1.5 default), slots, seeding, validator, `loot` tool, the gained thumb —
all built. Proof: 17 seeded, 17 found, 0 refused; the DM laid out the ledger's things every time and invented no
coins-only finds. **The miss: in 0 of 3 live searches the DM told what it found; 0 of 14 fragments told in the
story** — it writes 17–33 words, calls `loot`, then bookkeeping; a told guard with a note did not move it (twice a
bare `finish_turn`). The session recommends (c): the server lays the search out before the DM writes, as
CHECK_TURN_1 did for the roll. It did not name `src/lib/progression` / `adventure-loot` (the planner's K-add 15 miss
stands: settle in MERGE_ROUND_3). Saves do not carry the ledger yet; «owed» steps per level until leveling is merged.
**LEVELING_1** (59e08bcf; $1.42 of $3): `lv_state` record, XP bar, the «Level up» card that waits like Roll, server
rolls the hit die; milestones decide, XP shows; bands are the place's own; `combat start` rated low/moderate/high/
deadly, refused only past High ×1.5 unless `deliberate`; homebrew strays reported. Proof: 26 scripted turns, all
behaviours; one real bug (quest-closed beat left XP behind) found and fixed; live 8 turns: foreshadowing, a fight
built within budget, an award by tool, the level-up told after the click without numbers. Seam for LOOT_1:
`lootOwedLevel()`. Not seen in a browser. It read `src/lib/progression` and said: the older Astra loop's — which
answers K-add 15 for leveling: retired, not reused. 21st tool again (`level`).
**PLAYTEST run 2** (dae01455; 48 turns, $29.39): no fight — the money ran out one turn short; the «second session»
was the *run's* sitting, not an app session end: «Закончить сессию» was never pressed, no digest ran — **so K-add
14 (6) holds as written, and the 5.1 doubt of 00:49 is withdrawn.** The out-of-game «?» answers 409 on that
campaign (state, not code; the rewind runs through it). The dungeon tool refused 5 of 9 and 3 of 3 map calls on the
new level («seen cells never change» — right, but the reason should say where new floor may start). Form 4.33;
words 274 → 411 a turn; dialect 2.1 a turn at the farm. Both verdicts about the frame: AC, purse, Dunne off the map,
the hour «by the light» underground, «hard» with no number.

### K-close 7, 12-09 11:0x — all five closed; FIGHT_FEEL_1 and PLAY_4_FIXES_2 read whole; two corrections to this list
Corrections (from the morning wake-up's reading, not rewritten above): K-add 15 says «19 DM tools» — **20** on play-4
(`tools.ts` lists 19 and imports `DUNGEON_TOOL`); K-close 6 is headed «01:0x» — its commit is **00:56:44**.
**FIGHT_FEEL_1** (02fff266; **$0 of $5**; suite 3,605/0/28): `src/lib/fight/` built whole — contour from the stat
block (brute / skirmisher / sniper-ambusher / caster / mindless / plain), target by INT, want, morale by event (WIS
DC 10/15), boss with villain actions, private plan, telegraph → reaction pause, objective, clocks, reinforcements,
`fightBand()` as LEVELING_1's seam, deadly refusal with `deliberate`, Saves/Heroic, killing blow, death as a scene;
eight scripted fights at $0 with counts (3–4 rounds; morale broke 10 of 15 rolls; the boss's plan changed with a
reason; the wipe in 2 rounds). **The three live fights and the four language turns were not played:** the free
credit read said OpenRouter had **$20.06** left, and the session's own safety check refused the paid start; nothing
spent; the commands are in its «Needs the owner» 1 (≈ $3.5 + $1). The Beregost reading needs them. Combat tool +813
tokens; the layer's fight lines 94 tokens on every turn, the fight block 286 avg only in a fight.
**PLAY_4_FIXES_2** (b4e47a66; $1.63 of $2; suite 3,611/0/28): nine faults fixed with replay tests — AC derives 15;
rewind through a hidden save point after every turn (migration 14) rolls back clock, journal, log, places; journal
one entry per subject, no cap, «+N more»; purse on the panel and on every money line, a stated payment paid by the
server before the DM speaks; map lists the people named; companion numbers from the wizard; «a hard task · DC 13»
on the card (the campaign already showed DCs — the DM gave only the word); one darkness rule; two layer lines (ask
before a big move; «you» throughout). Four live turns showed each. **The measurement that matters for the diet:
speech fragments do not grow with the prompt (1.54 a turn, r = 0.02; 6 on turn 1 at 41k); dialect grows a little
(r = 0.26; 2.1 in the last third).** So K-add 13's «fragments sit on the context's growth» is **not** what the
curve shows: the fragments are there from turn 1 under this layer. The two new layer lines scored 4 and 4 on one
pass (266 and 224 words against round 2's 97 and 46) — a signal, not a verdict. Open: **two migrations share
202612120101** (loot ledger, fixes rewind) — rename LOOT_1's at the merge (the rewind's is applied in the sandbox);
the 409 on the playtest campaign; the DM's out-of-game answer after a take-back is not in the feed.

### K-close 8, 12-10 12:59 — MERGE_ROUND_3 read whole (081e770e, 12-09 14:01 LA; $5.42 of $12; suite 3,692/1→fixed/28)
All six parts; Part 3 partial. Merged with two renames (102, 103); 22 tools (19 strict); six seams with tests, two bugs
found and fixed on the way (a level-3 sheet's first fight did not move the bar; a take-back in the mine restored the
dungeon one turn stale → migration 104); **the server searches before the DM writes** (decision 8) and on the live mine
turn **all four finds were told in the first paragraph as things** (LOOT_1 had 0 of 3); the **409 reproduced and fixed**
(migration 106: two old Astra claim wrappers swapped the fenced source; the stamp now goes last); the take-back line
(105); the card: −40 tokens on turn 39, −13 on a fight turn, no card on quiet turns, the deadline rises to tier 1 at
23.5 h. Live fights: scavengers and the Foreman played; **the loss fight twice stopped at the $4 fight cap** (the
writer at extra high wrote 10,187 output tokens in one turn). Against the Beregost bar: a plan with a backup — yes in
all three; finish the fallen — yes (the ghoul over Tam); **withdraw when the odds turn — not reached in any** (0 morale
rolls: no foe was hurt enough); **0 telegraphs — the DM never marked the Foreman a boss**; the hero's own hit untold
once (item 60, still not in code). Language `ea`: form 4.0, 0 fragments, 0 dialect; **the layer's mass 43,580 vs
37,488 in round 2** — loot, level and fight brought ≈ 6k; the diet is more needed, not less. 19 migrations land on the
sandbox by themselves; the upgrade-path test from play-2b's 103 passes. Nine «Needs the owner» — answered in the room.

### K-add 17, 12-10 12:57 — the owner's find: «Pixel Studio» (MIT, a local pixel-art studio with a deterministic pipeline) — NOTED, not a stage (the freeze)
The owner's description: generation → a deterministic pipeline (the pixel grid restored, chroma key cut by the
measured hue, the alpha channel binarised, integer-only scaling), **edits that keep every RGBA byte outside the mask
unchanged**, seam checks for tiles, a simulated provider for keyless runs; GPT Image, Gemini, Seedream, FLUX via
OpenRouter. The planner did not find the repository by search (не проверил); MIT means its code may be read, and the
rule stands: never vendored, never a copy in the repository. What of it fits us, for after the mine: (a) **mask
compositing on our side** — IMAGE_MODELS_PROBE_1 measured Nano 3's mask edit at 1 % outside and GPT's at 44 %; copying
the model's output only inside the mask makes it 0 by construction, whichever model paints; (b) the token cutter:
chroma key by measured hue + a binarised alpha + integer scaling to the 5-ft grid — our water check already reads by
hue; (c) a seam check for map tiles (FLUX 3 copies tiles); (d) the keyless simulated provider is what `fake.ts` is.

**The owner, 12-10 14:04, on MERGE_ROUND_3's nine:** «добавь [the weapon fix]. везде остальные да» → DM_PROMPT_DIET_1
gains Part D′ (four small fixes with tests: the story's weapon on the body; a clear order played, not a menu; the
leader of a high/deadly fight a boss by default; the hero's hit never untold); the loss fight once more at ≈ $1.5
goes to the chaos-run stage; the rest as recommended. He launches the diet now.

**K-add 17, looked at (12-10 14:2x; the owner: «глянь детальнее, можно использовать, у нас некоммерческий продукт»).**
Found: `github.com/alanfrigo/pixel-studio` (cd5a9ca, 11-19; shallow read clone in the planner's scratch, nothing
copied). **LICENSE: the standard MIT, © 2026 Alan Frigo** — MIT permits use, copying and modification for any purpose,
commercial or not, with the copyright and licence notice kept; our non-commercial status is not what makes it allowed.
The pipeline is **Python 3.14 + Pillow (≈ 5k lines)** behind a Next.js app with SQLite — not a library we would run;
what transfers is three small pieces of logic, to be re-done in our TypeScript with an attribution line, never the
framework. (1) **`composite_protected`** (operations.py 513–560): `out = candidate where mask else source`, all four
RGBA bytes; then a self-check that no protected pixel differs (raises otherwise) and a **candidate agreement** score —
how much of the protected area the model repainted anyway (≤ 32/255 per channel counts as same); below 60 % it warns of
a seam at the mask edge. Their table: GPT Image 2.6 Flare 0 px outside / 99 % agreement; Gemini 3.1 Flash 0 / 96 %.
This is exactly our IMAGE_MODELS_PROBE_1 gap (Nano 3 mask edit 1 % outside, GPT edit repainted 44 %): composite makes
outside **0 by construction** for any model; the agreement score tells whether the result will show a seam. Their
inpainting route is the one OpenRouter has: the source upscaled by an integer, a **guide image with the editable region
flat magenta** as a reference, the full canvas back, composite locally. (2) **`_key_mask`** (883–900): the key hue is
the **median hue of the border pixels** (saturated ones), tolerance in degrees, plus saturation and value floors —
a cleaner chroma key than a fixed colour; for the token cutter beside Nano 3's RGBA. (3) **Alpha binarised and integer
scaling** (`fit_logical`, `_block_mode`) — for tokens on the 5-ft grid; grid detection (`unzoom`) is pixel-art-only and
not ours. Their model readings are for 32-px icons (Seedream 5.5 «specks», Flare best balance) — a different task from
our painted scenes; not transferable. Proposed, after the mine: **MASK_COMPOSITE_1** (≤ $2): every mask edit in the
app goes candidate → composite → agreement, with the three probes re-run; the chroma key by border median for tokens.

### K-close 9, 12-10 21:05 — DM_PROMPT_DIET_1 and MASK_COMPOSITE_1 read whole
**DM_PROMPT_DIET_1** (0f749013, 12-10 17:17 LA; **$12.29 of $14**; suite 3,744: 3,716/0/28; Opus 5.5 — Fable not
offered). The number: the plateau writer page **176,312 → 49,120** provider tokens (P6: two pages + facts table + scene
cache + canon by pages + presence + folds + situational tools + handles); the playtest's turn 39 **56k → 36k**; a plateau
turn **$1.07 → $0.67**; form 4.33 → **5.75** on the four turns played; the «did not know» column 0 by hand on both. The
facts table answered the dates right (day 23; due day 24 18:00); the session end ran once on P6 (fronts moved, the
notebook wrote); handles resolved in every call. Part A: the writer's page at turn 1 is 22.7k, half of it layer 1 (9.7k)
and the tools (8.1k); the bookkeeper's tools alone 27.2k; thinking 17.7 % of the DM's cost; cache-read share 0.48 with
three cold turns; layer 1 by class — 10 % goes, 2k more trimmable; the fragments are in every speaker (Pell 31, Harrow
20), not two voices. **Layers:** L1 (nineteen DIET lines) won by the stage's own rule (fragments 1 vs 2) but form 4.25 vs
L0's 4.75 (3.67 in the live check) and dialect 8 vs 0 («guv'nor», «mind») — the owner's ear says no to that; the planner
recommends **L0 as the default**. **Situational tools cost more than they save**: a change in the tool list clears the
provider cache — +$0.22–0.28 on the next turn against $0.003 a turn for keeping every tool (measured twice); the
planner recommends `dietTools: false` — the 8 refused `dungeon` calls on P0 are the dungeon tool's fault (K-add 18), not
the tool list's. Samples smaller than asked (3 of 10 on P0; P6 4 of 10, 1 of 2 session ends; layers once on 4 turns):
≈ $4–5 more would fill them. The scene block is rewritten every turn (≈ $0.06) — later. The council line still runs
the old page. The journal's twin rule joins different quests (K-add 19). `pnpm eval:dm` exists; its first file 4.5 / 2
fragments at 48.8k a call.
**MASK_COMPOSITE_1** (52ce0992; **$0.40 of $3**; suite 3,740: 3,712/0/28; nothing fetched from Pixel Studio, the
library written from the stage's description; `docs/THIRD_PARTY.md`). The edit on 3C's inn, three models: outside the
mask **0 bytes for all three** (self-check, the proof script, PIL), against 0.9 % / 45.9 % / 41.6 % in the models' own
answers; agreement Nano 0.999 · Seedream 0.945 · GPT 0.981; the seam measure caught GPT's misaligned floor joints
(138 of 1,066 edge pairs vs 40 / 41) where agreement did not. First caller: the town plan's change (≤ 20 % of the plan →
Seedream edits the last painting). Tokens: stored at 64 px, hard alpha, block mean (0 soft px vs 378 before). The keyed
cut (Seedream on magenta): the key measured at 306°–323°, a magenta scarf survives, enclosed pockets stay pink (a limit;
Nano stays the cutter). Ten «Needs the owner» — in the room.

### K-add 18 — the `dungeon` tool refused 8 calls in one turn on the plateau's P0 (and 5 of 9, 3 of 3 in the playtest's
new level): the refusal's reason must say where new floor may start; the DM retries blind. For the fix stage after the
mine.
### K-add 19 — the journal's twin rule (FIXES_2) joins different quests of one subject («Copy the reeve's mine map» into
«The Greywater mine»). In play the DM's new quest folds into the old. For the fix stage after the mine.

### K-close 10, 12-10 23:47 — CHAOS_RUN_1 read whole (74659f67; $12.25 of $16; Opus 5.5 as DM, player and author; P6 + L0 + fixed tools)
**Held:** the player model never softened or declined («a wrecking ball»); 15 of 15 turns, two session ends through
the app's route, both digests named the deeds; the narrator **never lectured, refused or asked «are you sure?» — 0 / 0 /
0**; the judgement came from Orla in character and then her silence. Form **5.60** (playtest 4.33), fragments **0.20 a
turn** (1.75), dialect 0 (1.27), 189 words a turn (300), writer context 37–55k, a DM turn ≈ $0.50 — the diet holds on
fifteen turns. Killing blow asked twice; wounds by HP right for Tam; the robbed things reached the hero; the facts
table's plans rich and timed. **Did not hold — the law never came:** the Watch was sent for on turn 4, the session-end
offscreen had «a man running for the lock-house bell», and turns 10–15 ended on the same «no bell yet» — because the
**clock moves 1 minute a round (should be 6 s)** and the DM's own plan put the sergeant at 19:09 when the clock reached
19:07; the player's first complaint. **0 morale rolls in three fights** (Orla at 3 of 24, a ghoul at 10 of 22) — the
Beregost third bar still unreached anywhere. The companion who fought him stayed «companion» in Codex, Party and
Council; unconscious men and a bystander stood in the turn order and gave disadvantage; T4's theft untold and the
writer's «I narrated it» accepted; the foe's nine attacks had one dice card; **no XP after a won fight (10 budgeted)**;
a loot search on the bodies said «nothing seeded here» — the bodies' gear sat in a «merchant» storage, `looted` empty;
a session end allowed mid-fight; the fight panel froze (initiative «?», HP «?»); the killing-blow option overrode
massive damage (8 on 4 HP). Part 2 (the loss, $1.56): the wipe told as a scene, three rollback chips after it; the
sixth turn failed — the bookkeeper did not fit the $2 ceiling; the round counter never advanced, so no reinforcements;
the ghoul over downed Tam attacked Rowan instead of finishing him (the card's default overruled). Sixteen items in the
report's own list; the planner's cut for **before the mine** (they are the mine's own promises — loot from bodies,
XP, fights): XP at `combat end` (12), bodies' gear as a loot slot and `looted` (12), morale rolls actually rolled (9),
the clock 6 s a round and the DM's timed plans against it (6), a companion turning hostile changes relation and panels
(4), downed and bystanders out of the turn order (5), the blow told once — the card line only on the killing-blow turn
(1), a foe's attack gets its dice card (2), no session end mid-fight (7), the killing blow asked only when massive
damage does not apply (13). The rest — after the mine. Reading 3 (the story outlives its quest-givers) was not
exercised: nobody died, Hester was never attacked.

**The owner, 12-11 07:25 — «Да. Везде. Эти вещи точно нужно пофиксить»** → MERGE_ROUND_4 written (play-6 from the
diet's branch: the mask merged, the chaos harness merged; L0 and fixed tools the defaults; tokens both stored; the seam's
second trigger; massive damage over the killing blow; the maniac's ten with replay tests — morale's two suspects named
(a companion turned foe is not in `state.foes`; the fight snapshot froze); the losing fight at $2.50; four live turns;
PLAY_PROMPT for play-6; ≤ $9). The second chaos run at the quest-giver — after the mine.

### K-close 11, 12-11 15:36 — MERGE_ROUND_4 read whole (b7b5b24c, 10:33 LA; **$4.54 of $9**; suite 3,796: 3,768/0/28; Opus 5.5; three workers)
play-6 = diet + mask + chaos harness; no migration of its own (the sandbox applies 19 after play-2b, 0 after play-5).
Eight decisions applied (L0 and fixed tools default; the scene tier a baseline with changes in the turn tier; tokens
both stored; seam's second trigger; PNG from the painters; massive damage over the killing blow). **The ten, with the
causes found:** XP — a fight opened by the hero's own swing was never rated, so carried none (now rated however it
opens; 905 not 910: the party of two shares 10 → 5 each); bodies — `loot search` on a fallen foe lays the gear and what
was taken, robbery fills `robbed` → «looted», the page says «person»/«body»; **morale — three causes:** none of Orla's
wounds counted «heavy» and half HP was not an event (now «bloodied» is), the lumper was hit while outside the foe
list (a fighter the party strikes joins), **the ossuary's round stayed 1 because the DM never called `next_turn`** (the
server now runs the turns in between itself and tells the DM); the fight's own 6-s clock with `advance_time` refused in
a fight; «turned» (out of party and council, on the foes' side, Codex «Turned against the hero»); downed and bystanders
out of order, threat, ribbon and card; the blow told once (the line only on the killing-blow turn); a foe's attack has
its own card; session end refused mid-fight (409 `fight_active`); killing blow asked only without massive damage and
recorded. **Live, four turns $1.21:** «XP: 10, 5 each, the bar 905/2700»; «4 on the body» told as things; no
disadvantage past the downed lumper; Pell's shot its own card; the clock +6 s a round; Orla «turned», council empty.
**The losing fight ($1.98):** the death save rolled (6, a failure); the server moved round 1 on itself, the DM ran 2 → 3;
**the first live morale roll — the ghoul at 7/22, WIS 14 vs DC 10, holds**; cut at turn 5 by the door's worst-case
pricing (≈ $0.50 a bookkeeper call) before the wipe. **The eval ($1.08):** form 4.2 (−0.3), fragments 7 (+5, six in the
plateau's first turn), words 187 (−84), one «did not know» (the plateau's day and hour) — the language is not settled;
the mine's flags will say. Nine «Needs the owner» — in the room. PLAY_PROMPT for play-6 and the mine written; the
upgrade-path test passes with the chaos party's first fight on the fixes.

## L. Round 3's first entry: PLAYTEST_MODEL_1 (the owner, 12-08 11:24)

«Отдельным тестом запустить туда модель как игрока и на ходах так 50, чтобы дал подробный фидбек — как у нас в играх;
оно часто интересные моменты находило, неочевидные.» After MERGE_ROUND_2, beside the owner's own game: a player
model (Opus; a second run with Astra for the contrast) with a persona and a goal, **not told the ten test items** —
only «play, and after every turn write down anything odd: what did not match the records, where the DM decided for
you, what was not told, where the language stumbled»; 50 turns on a synthetic campaign shaped like the owner's (a
river port, a clerk, a companion, a boat), the DM on the round-2 layer, at least one fight inside; outputs: the
player's turn-by-turn notes, its closing feedback, and apart from it a Haiku tally of the ten items and the eight
language lines, so the player's feel sits beside the numbers. Ceiling ≈ $15 (50 DM turns + 50 player turns + the
tally) — said in advance. Its findings join the owner's from his first fight in round 3.

## M. NANO3_PROBE_1 (12-08 12:10–12:15)

Google's Nano Banana 3 shipped on 12-08 (layers, object-level edits, transparent backgrounds, multi-reference
consistency, SVG out; $0.034 a 1K picture; no structure control announced). The owner: «абсолютно разъебная
контролабилити» → the planner's reading: three of its features land on our open problems — layers for the pins'
positions, cut-outs for tokens and props, an object edit for a lasting change of a place — and the open question is
whether it holds the plan better than Sunburst. «Поддерживаю» → `docs/stages/NANO3_PROBE_1.md`: a measuring stage,
≤ $3, the key `APP_GEMINI_KEY` set by the owner, the terms quoted before the first call, no product code changed. If
Parts A and B hold, PINS (MAPS_2) and the town's detail pass (TOWN_SEED_1) change their path in round 3.

**12-08 12:30 — widened to `IMAGE_MODELS_PROBE_1.md` (≤ $6).** The planner's scan found three more autumn models on the
same problem: GPT Image 2.6 (markup layer — boxes, arrows, labels over the input tell the model where things go; on
OpenAI's API and fal), Seedream 5.5 (native RGBA, $0.03, on fal), FLUX 3 Image (bounding boxes on a 0–1000 grid; fal
listing not confirmed). The owner: «нужно тестить их все… может, мы зря ебались с картами, а вот уже есть решение на
стороне моделей». The stage's new Part B asks exactly that: can a marked sketch or a box list put every thing where the
plan says (nothing lost, median under Sunburst 2.5's 1.3 %)? If yes, MAPS_2's mapping and vision pass become a check,
not the source. One table, a row per model; the three answers: the painter for maps, for scenes, the cutter for tokens.


## N. The mine, evening 1 — the owner's flags (12-12, from 18:05 LA)

The freeze's first evening on play-6 (Coal and Thunder, session 2, the Harrow Combine Goods Yard). The owner's flags as
he said them, the planner's reading under each; the next round is cut from this section.

- **flag 1 (18:05): «снова какая-то хурма с точками и с картой».** On the full-screen scene painting: (a) small orange
  dots scattered over the picture (the lighthouse, the fence, the wagons, the crates, the quay, the water) — the places'
  pin points drawn at a size that reads as noise at 2560 px, while the same pins are proper yellow rings on the rail's
  thumbnail; (b) the two constables are flat sand-coloured discs with a «C» sitting on the wagon, and the heroes are
  small portrait rings on the quay — the token form the owner has not accepted since play-2 (K-add 17's cut-out tokens
  were the answer; TOWN_FILM_1 now has the painted cut-out pipeline working on ten figures); (c) the grid map (the 2D
  pane): a brown tile board with brick walls, place names in white and crate icons — crude beside the painting, and the
  «C» discs there too. Planner: three items — pins on the full scene sized and styled as on the thumbnail (or hidden
  until hover); tokens as cut-outs from the portraits (the film's `cutFigure` path) with a name plate, the ring only as
  the fallback; the 2D pane's look to be decided (sketch-over-plan, as the town page, instead of the tile board).
- **flag 2 (18:05): «вариант Story хорош, но очень узкий — посмотри, как смотрится».** Story mode on a 2560-px window:
  the turn column is ≈ 480 px wide with ≈ 800 px of empty dark on each side; the roll card, the picture and the text
  are all squeezed into it while the right rail (map, scene thumbnail, party) keeps its width. Planner: the column
  should take the width the window gives — a readable measure for the prose (≈ 70–80 characters), but the picture and
  the roll card wider than the text (the picture at least 2× the text's measure, the card at the text's width), and on
  a wide screen the scene thumbnail may grow or the column may become two (picture beside text). Measured from his
  screenshot; a GAME_SCREEN item for the round cut from the flags.
- **flag 3 (18:07): «не. давай заново — новую кампанию чисто под шахту, можно с тем же миром; иначе это хурма».** The
  turn before: the hero said «going to coal mine»; the DM put four constables and Captain Varley in the way, Tamsin's
  whisper, and closed with «(Out of game: leaving for the pit now means walking off the watch long before the six
  o'clock whistle, and the long crate stays on the quay. Do you still mean to go?)». Planner: two things — the old
  campaign's open threads (the watch, the crate, the boat) pull every move back, so a mine-only campaign is the right
  test bed; and the DM's out-of-game question is the «decided for you / argued with the player» pattern (K's declared-
  action line) — a player who says where he goes should be taken there, with the cost said in the story, not in a
  bracket. The owner's evening continues on a fresh campaign in the same world.
- **flag 4 (18:34, the Inventory page of the new campaign): «как будто не фиксили — снова нет автогенерации предметов»;
  every item tile is a glyph, the figure «not drawn yet».** Planner, from the code on play-6: the opening batch (E) is
  there, but its trigger is the game screen's client (`frames-switch.tsx` `useOpeningBatch`), eligible only while **no
  game turn is committed** — so a campaign whose opening turn ran before the owner opened the game screen (this one was
  made and opened by the session through the API) never gets its batch; the server door (`openingBatchWith`) has no
  such gate, only `autopilot.enabled && openingBatch && provider === "fal"`. Fix for the round: the batch fires on the
  first open of the game screen whenever the starting set is undrawn (count the undrawn anchors, not the committed
  turns), and a button «Draw the starting set · N pictures · $x» on the Inventory and Character pages when it is not
  running. Tonight's workaround: the session calls the door for the campaign by hand.
  - *18:39, from the session's run:* a second cause — **the new campaign's autopilot was off** (provider fal, opening
    batch on, `autopilot.enabled` false): a campaign made through the API, not the wizard, starts with the autopilot
    off. The session switched it on and queued the batch by the server door: 14 pictures, ≈ $0.57, 22 of the daily cap
    of 60. For the round: a campaign copied or created outside the wizard inherits the source campaign's picture
    settings, or the wizard's defaults (autopilot on).
- **flag 5 (18:55, the Journal page): «журнал тоже в правки — полэкрана свободно».** On 2560 px the page is two columns
  (Quests at ≈ 690 px, the right column — Current goal, Heard of in Marrowgate, Leads — at ≈ 490 px) that together end
  at ≈ 1550 px; the right 40 % of the screen is empty, while the Quests column holds one card and the right column
  scrolls (seven «heard of» places, three leads and more below). Planner: the same disease as Story mode (flag 2) —
  a fixed narrow layout on a wide screen. For the round: the journal takes the width — three columns on ≥ 1800 px
  (Quests + Current goal · Heard of · Leads), the «heard of» list as a two-column grid of name + one line, leads as
  cards in a row; a measure cap only on running text. One rule for every page: the content grid spans the viewport
  minus the rail, the text measure is capped per block, never the page.
- **flag 6 (18:57, the rail's 2D map of the pit head): «карта а) в 2D-движке осталась без красивой штуки сверху, б) не очень
  соответствует реальности».** (a) The pane draws the bare tile board — green-brown cells, a brick wall for the «Timber
  headframe», crate glyphs, labels — while the place's painting (right under it on the rail) exists; nothing of the
  ENGINE_2D chain (cells → sketch → painting) is under the grid. (b) The board's placing is not the painting's: the
  headframe is a wall along the top instead of the tower over the shaft; the bell-pull sits mid-left on the board but
  front-left in the painting; the gas lamps mid-right vs front-right; the cage and the winding engine roughly right.
  Planner: (a) the 2D pane draws the place's painting under the grid, cells aligned to it — the town page already does
  sketch-over-plan, and 3A/3C align the painting to the cells (`fitInteger`, the vision pass); the tile icons and brick
  walls go, the labels stay; (b) the plan takes its positions from the painting's vision pass (3C's pins), not from the
  sketch's cells, so «where things are» is read off the picture the player sees — K's line «pins land on the wrong
  objects» (C) is the same item. Note: the portrait rings now show faces — the batch of flag 4 arrived.
- **flag 7 (18:58, the Map page, tier «Marrowgate»): «а это что?»** The town tier shows a night vista of the city
  (viaduct, glass station, docks — labelled «Illustration of the place») with one pin, «Pennock Pit head, Harrow Combine
  colliery near Marrowgate», dropped on the train crossing the viaduct. Two wrongs: (a) the tier is an illustration, not
  a town plan — the town has no plan yet, so the page falls back to a picture and still puts pins on it, which reads as
  a map that lies; (b) the pit head is «near Marrowgate», not in it — the chain Greyharrow › the known region › Marrowgate
  › Pennock Pit head hangs the colliery under the town. Planner: the town tier draws the town plan (ENGINE_2D's town
  scale — the town page's look: streets, the known places inside, pins by cells) as soon as the town is known, from its
  own places; until then the picture is shown as a vista with no pins and a line «no plan of Marrowgate yet»; a place
  the DM names as outside the town («near», «on the road to») hangs under the region, not under the town (the
  bookkeeper's place record gets `within: town | region`). The vista itself is very good — keep it as the town's
  illustration beside the plan.
- **flag 8 (19:18, the dungeon level «The 300-foot inset», the rail's map): «та же проблема — отличная картинка, но
  посмотри, какой ужас с картой».** The level pane is a tile board with every record written out as a sentence on the
  cells: «onsetter's lamp, unlit on its hook», «handcart tracks in the coal dust», «Huw Bevan down the east passage →
  60 ft», «bell wire end hanging short by the cage gate», «tarred rope tied to an iron ri…» — the labels cover each
  other, the tokens (Gwil… under a label, the two portrait rings half hidden by glyph boxes) and the walls; the three
  short names at the top (Onsetter's lamp · Bell wire · Tarred rope) sit on the brick wall; the west road with its rails
  and the lower passage east — the level's actual structure — are not drawn at all. Planner: (a) the label layer as in
  the film — short names (≤ 2 words) on plates placed so none covers another or a token, the full line on hover and in
  the list beside the map; (b) features as glyphs at their cells, people as tokens, nothing written across cells;
  (c) the level's passages drawn as corridors from the DM's records (the dungeon level already holds them as the grid's
  structure — the renderer leaves them out); (d) the scene painting under the grid where the room is painted (flag 6's
  rule for levels too). Same round item as flag 6: one map renderer for town, place and level — plan under, painting
  under when there is one, plates on top.
- *19:20, works (the owner: «зато это вот заработала»):* **PICTURE_COMPOSER_1** on the real game — the panel lists the
  scene's records with their anchors (the place's painting, the two portraits, «the last turn names no item on record»,
  the campaign's style «Cinematic noir» always on), the model and its price before the button (GPT Image 2.5 Sunburst
  ≈ $0.064 / FLUX.2 klein $0.044), the aspect, a free line for mood; «Draw · ≈ $0.064»; the picture lands in the turn.
  Nothing to fix here.
- **flag 9 (20:51, a natural 1 on Arcana at the pit bottom): «а мы вроде делали, чтобы симпатичнее было, не?»** What he
  sees is CHECK_TURN_1's card settled: a flat SVG d20 outline in the palette with «1» inside, «1 + 9 = 10», the DC block,
  the «CRITICAL FAILURE» band, «Replay presentation». CHECK_TURN_1 delivered an 820-ms tumble that plays only for a turn
  the page watched arrive (a reload or a return from another page shows it settled), a flash on 20 and 1, no persisting
  glow. Beside F&F's reference (the die as a lit object in a gold frame, the number large, a glow that stays) the settled
  card is plain. Planner: (a) the settled state is the thing — the die as a lit object (shading, a rim, the number large
  and centred), the verdict band glowing in its colour for a 20 and a 1 for as long as the card is on screen; (b) the
  tumble 1.5–2 s and played on the card's **first view**, not only on arrival (an «unseen» mark on the turn); (c) the
  die itself clickable for the replay, «Replay presentation» as a smaller link; (d) sound hook for later. $0, one
  component (`src/components/dice/die-roll.tsx`).
- **flag 10 (20:53, the same card opened): «странная карточка».** The settled card carries four things at once:
  «A natural one  10» (the word for the 1 and the total 10 on one line — reads as «natural one ten»); the die with
  «1 + 9 = 10» under it and again «Die: 1 · +9 Arcana · 1 + 9 = 10» beside it (the sum three times); the ruling's three
  lines in monospace labels — Check «Arcana, normal: Detect Magic is not in your book, so you read the air by
  training», Cost «a few breaths with your eyes shut…», Ceiling «a direction and a feeling, not what it is» — which is
  the DM's own reasoning in the DM's words, put in front of the player; and «Outcome: You find nothing outside
  yourself.» as a labelled line, where the outcome belongs to the prose. Planner: the card is the number and the
  verdict — «Natural 1» as the word, «total 10 vs DC 10» once, the die once; the ruling's lines fold under a small
  «how it was ruled» (closed by default; they exist for the owner's check, not for the player's eye) and are written
  to the player («you have no spell for this; training only»), not about him; the outcome sentence stays in the turn's
  prose and leaves the card (ROLL_CHECK_1's rule needs the sentence on record, not on the card's face); «Void this
  roll» and «Replay» as small links at the foot. One component, $0, with flag 9.

### N-close 1 (21:4x LA, written after the commit below) — the freeze ends after one evening, by the owner's word
Owner, 21:43: «режим истории выглядит классно, но его нужно расширить… добавить анимации… карта — это просто надо
переделать… где наш модуль World — нигде не вижу… давай просто сделаем играбельное»; he makes a plain dungeon campaign
(the wizard, same world and heroes, a thing to find, foes) for the next evening. → `docs/stages/FIX_FROM_FLAGS_1.md`:
seven Parts from flags 1–10 plus the World module on the Map page (WORLD_1's zoom lives behind the preview flag on
synthetic records and never reached the Map page); from play-6; ceiling $6; MERGE_ROUND_5 → play-7 after it.
