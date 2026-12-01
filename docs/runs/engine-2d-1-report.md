# ENGINE_2D_1 — the three screens on our own renderer — report

- **Scene (a), painting + GL layer: works** — 20/20 states drawn; hotspot click → its `poiIntent` words in the action box; check 9/9.
- **Scene (b), fully procedural: works** — 20/20 states drawn from the contract alone; same click → intent; check 9/9.
- **Region map (+ town scale, Amendment 1): works** — 4 marks, 2 routes, the party; Vell's Reach and Greywater open from their marks at town scale and the breadcrumb leads back; check 10/10.
- **Figures: yes** — pixel figures (side colour, two-letter mark, weapon hint from the record's class word, HP bar, «down» pose, active ring) on the battle map and in scene (b); never a sprite file; battle check 9/9.
- **Phone: yes** — pinch-zoom and pan on all three screens; at 390 px every label ≥ 13 px and none covers a token (also when zoomed); a tap still picks when zoomed; a drag never writes.

Branch **`claude/engine-2d-1`** from `origin/claude/engine-2d-0-abc` (82f85a3c); 2026-12-01; one session, no
model switch. **No paid call of any kind** (no model, picture or sound; no key used — every app and browser process ran with
`APP_*` and `*_KEY` removed; `.env.local` never written). **Synthetic fixtures only**: the Greywater polygon is written from
its five place *kinds* (`src/lib/ui/preview/greywater-fixture.ts`); the scene (a) paintings are the synthetic LIVE2D_1 probe
pictures (`docs/samples/live2d/`, invented places) copied to `public/preview/live2d/greywater/` — no new picture was drawn.
**No third-party code, asset or file** in the repository (Fabled Lands: looked at, nothing kept — below). Nothing to `main`.
Progress log: `docs/runs/engine-2d-1-progress.md`. Commits: Part 1 e3b27378 · Part 2 c5dee945 · Part 3 5c6ccd82 ·
Part 4 8084a1fd · Part 5 64ade4f6 · Part 6 (this report).

**The rule held everywhere:** the renderer draws and picks; every intent string is written by the server-side builders
(`poiIntent`, `placeIntent`, `moveIntent`), and the page takes a click only if its text is one of the state's own intents
(`acceptIntent`, now for all three kinds). What the renderer invents — textures, the land between places, a town's houses
and streets, the props' shapes, a lamp's flicker — is unlabelled and unclickable.

## Fabled Lands — the layout reference (Amendment 1; looked at, nothing taken)

The 14 public Steam store screenshots (app 1299620) were viewed in the session's scratch folder and deleted; no image,
asset or layout file entered the repository. Composition: the painted map is the home screen between everything; the
party is one standing figure on it with a ring at its feet; place names sit on small banner labels; arriving opens a
two-page book over the map — text first, then the place's options, or a settlement as a schematic of clickable buildings;
combat is its own full screen (a hex grid, figures, turn order, an action bar); trade and quests are panels over the map.
What this stage took from it as *composition*: the party figure on our region and town maps, the settlement opened from its
mark, the town as clickable building marks; text-first arrival and combat-one-click-away are the app shell's business
(not built here).

## The contract — the three JSON shapes, in full

Built server-side; every field is a record or null; the renderer reads nothing else. Documented maps (no inference from prose):
`PLACE_KIND_WORDS` (the location record has no kind/tags field, so the record read is the DM region prep's `role`, «1–4 English words»; whole words, head noun first; none of the five → `other`; no role → null), `TIME_OF_DAY_WORDS` (the sheet's `timeOfDay`), `TERRAIN_WORDS` (the prep's `where`/`look`; `road` only styles a route). The sheet gains `weather?: SceneWeather` and `SheetFeature.state?: FeatureState` (optional, absent = null; the parser keeps only the enum values; the sheet editor has a select for each; **no campaign field held weather before**, so it lives on the sheet). `acceptIntent(state, {key, text})` takes a click only when `key` is the state on screen and `text` is one of `stateIntents(state)` — the legal moves, the hotspots' and exits' words, or the marks' words.

### 1. `EngineSceneState` — `src/lib/live2d/engine/scene-state.ts` (sheet fields in `src/lib/live2d/contracts.ts`)

```ts
/** ENGINE_2D_1: what a feature is doing now, as the records say (a door open or shut, a lamp lit, a beam burning,
 * a cart broken) — set by the DM or the owner, never read out of a description. Absent means not recorded. */
export type FeatureState = "open" | "closed" | "lit" | "unlit" | "burning" | "broken";
/** ENGINE_2D_1: the weather of a scene, as the records say (no campaign field held it before this stage). */
export type SceneWeather = "clear" | "overcast" | "rain" | "snow" | "fog";
/** One named thing of a place's scene sheet: a door, a counter, a shrine, a body — what the records
 * and the narration named. `mustShow` features are the promise the picture has to keep. */
export type SheetFeatureKind = "entrance" | "exit" | "object" | "feature";
/** A point of interest the hero knows in a place, with a position on the scene picture. Kinds:
 * a person present (shown as a portrait token), an exit to another place, an object, a feature,
 * a lead (a discovered hook). `approximate` marks a low-confidence position. */
export type PoiKind = "person" | "exit" | "object" | "feature" | "lead";
/** The five Greywater place kinds the renderer has themes for, and `other`. */
export type PlaceKind = "mine" | "village" | "road" | "inn" | "hall" | "other";
export type TimeOfDay = "dawn" | "day" | "dusk" | "night";
/** A named thing of the sheet, with its state and — when its hotspot is on screen — where it is (0..1 of the place). */
export type EngineSceneFeature = { key: string; label: string; kind: SheetFeatureKind; mustShow: boolean; state: FeatureState | null; x: number | null; y: number | null };
/** A person the sheet puts here: at their own hotspot, else at the feature they stand at, else nowhere on screen.
 * `role`: the class word their record holds (the character sheet's role), else null. `poiKey`: their own hotspot. */
export type EngineScenePerson = { name: string; side: "party" | "other"; initials: string; role: string | null; at: string | null; poiKey: string | null; x: number | null; y: number | null };
/** A clickable point: a hotspot of the records with its words for the action box. */
export type EngineHotspot = { key: string; kind: PoiKind; label: string; note: string; x: number; y: number; approximate: boolean; intent: string };
/** A known way out of the place (the location record's child, parent or neighbour), with the travel words. `poiKey`:
 * the exit hotspot that leads there, when there is one (the renderer puts the way out at it). */
export type EngineExit = { locationId: string; name: string; relation: "child" | "parent" | "neighbour"; poiKey: string | null; intent: string };
export type EngineSceneState = {
  kind: "scene";
  version: 1;
  /** Changes whenever anything drawn changes; the renderer echoes it back after it has redrawn. */
  key: string;
  language: EngineLanguage;
  title: string;
  /** From the record's kind words (PLACE_KIND_WORDS); null when the records give none. */
  placeKind: PlaceKind | null;
  /** From the sheet's `timeOfDay` (TIME_OF_DAY_WORDS); null when the sheet gives none or other words. */
  timeOfDay: TimeOfDay | null;
  /** The sheet's `weather`; null when not recorded. */
  weather: SceneWeather | null;
  /** The sheet's light clause, as words for the page; the renderer does not read it. */
  light: string;
  summary: string;
  crowded: boolean;
  /** The place's painted illustration (variant a), when a ready one exists. */
  picture: { url: string; width: number; height: number } | null;
  features: EngineSceneFeature[];
  people: EngineScenePerson[];
  hotspots: EngineHotspot[];
  exits: EngineExit[];
};
```

### 2. `EngineRegionState` — `src/lib/live2d/engine/region-state.ts` (`scale: "region" | "town"`, Amendment 1)

```ts
export type RegionScale = "region" | "town";
export type Knowledge = "known" | "visited" | "rumoured";
export type Terrain = "moor" | "hills" | "river" | "forest" | "road";
/** A place on the map. `way`: at town scale, a way out of the settlement — the place a route leads to, at the edge of
 * the town in its direction. `opens`: the place has known places inside it (a settlement) — its own map opens from
 * the mark. `party`: the party is here (or inside it). */
export type EngineRegionMark = {
  locationId: string; name: string; placeKind: PlaceKind | null; knowledge: Knowledge;
  x: number; y: number; approximate: boolean; way: boolean; opens: boolean; party: boolean; terrain: Terrain[]; intent: string;
};
/** A route of the prep between two marks (at town scale: from the settlement's square to a way out). */
export type EngineRegionRoute = { from: string; to: string; way: string; days: number | null; road: boolean; party: boolean };
export type EngineRegionState = {
  kind: "region";
  version: 1;
  key: string;
  language: EngineLanguage;
  title: string;
  scale: RegionScale;
  /** The region place, or the settlement, this map shows; null for a flat known region. */
  anchorId: string | null;
  /** Seeds the invented land: the anchor's id. */
  seed: string;
  /** Back up the hierarchy: the region, then (town scale) the settlement. */
  crumbs: { scale: RegionScale; anchorId: string | null; name: string }[];
  /** The land's words: at region scale every mark's, at town scale the settlement's own. */
  terrain: Terrain[];
  marks: EngineRegionMark[];
  routes: EngineRegionRoute[];
  /** Where the party is: at a mark (`at`; at town scale the settlement itself means its square), or on a route. */
  party: { at: string | null; route: { from: string; to: string; progress: number } | null };
};
```

### 3. `EngineBattleState` — `src/lib/live2d/engine/battle-state.ts` (ENGINE_2D_0's, with `EngineToken.role` added in Part 4)

```ts
export type Side = "party" | "foe" | "other";
export type FeatureKind = "cover" | "difficult" | "light" | "burning" | "wall" | "elevation";
export type Cover = "half" | "three-quarters" | "full";
export type Ambient = "bright" | "dim" | "dark";
export type EngineLanguage = "ru" | "en";
/** The renderer's invention, chosen per place kind: which procedural material each kind of cell is drawn with. */
export type Material = "earth" | "stone" | "wood" | "water" | "snow";
export type EngineTheme = { ground: Material; cover: Material; difficult: Material; wall: Material; elevation: Material };
export type EngineFeature = { key: string; kind: FeatureKind; label: string; cells: [number, number][]; cover: Cover | null; heightFeet: number | null };
/** ENGINE_2D_1 Part 4: `role` — the class word the fighter's record holds (a character sheet's role), else null; the
 * renderer draws a weapon hint from it. */
export type EngineToken = { id: string; name: string; initials: string; side: Side; x: number; y: number; hero: boolean; active: boolean; down: boolean; hp: { current: number; max: number } | null; role: string | null };
/** A legal move of the hero this turn: the cell, its cost, and the exact words for the action box. */
export type EngineReach = { x: number; y: number; feet: number; intent: string };
export type EngineBattleState = {
  kind: "battle-map";
  version: 1;
  /** Changes whenever anything drawn changes; the renderer echoes it back after it has redrawn. */
  key: string;
  language: EngineLanguage;
  title: string;
  round: number;
  activeName: string | null;
  heroToAct: boolean;
  moveLeftFeet: number | null;
  grid: { cols: number; rows: number; feetPerCell: number };
  ambient: Ambient;
  theme: EngineTheme;
  features: EngineFeature[];
  /** Row-major, one per cell: 0 dark, 1 dim, 2 bright (our lightAt). */
  light: number[];
  /** Row-major, one per cell: 1 the hero sees it, 0 not (our sight); all 1 without a placed hero. */
  seen: number[];
  tokens: EngineToken[];
  reach: EngineReach[];
};
```

Example (inn, night, rain — arrays cut to two rows) and Greywater at town scale: `src/lib/ui/preview/greywater-fixture.ts` through the builders.

```json
{
  "kind": "scene",
  "version": 1,
  "language": "en",
  "title": "The Drowned Lantern",
  "placeKind": "inn",
  "timeOfDay": "night",
  "weather": "rain",
  "light": "the hearth, the chandelier's candles, a candle on a table",
  "summary": "The common room of a quay inn: an oak door to the wharf, a long counter, barrels, a stone hearth, a wheel chandelier with candles, stairs up.",
  "crowded": false,
  "picture": {"url":"/preview/live2d/greywater/inn.jpg","width":1344,"height":768},
  "features": [
    {"key":"quay-door","label":"Quay door","kind":"entrance","mustShow":true,"state":"closed","x":0.06,"y":0.42},
    {"key":"counter","label":"Counter","kind":"feature","mustShow":true,"state":null,"x":0.38,"y":0.47},
    "… 5 more"
  ],
  "people": [
    {"name":"Landlady Ilsa","side":"other","initials":"LI","role":null,"at":"counter","poiKey":"person-ilsa","x":0.31,"y":0.4},
    {"name":"Corwin Hale","side":"party","initials":"CH","role":"Ranger","at":"candle-table","poiKey":"person-corwin","x":0.8,"y":0.8}
  ],
  "hotspots": [
    {"key":"quay-door","kind":"exit","label":"Quay door","note":"A heavy door, barred.","x":0.06,"y":0.42,"approximate":false,"intent":"I go to Quay door."},
    {"key":"counter","kind":"feature","label":"Counter","note":"The landlady keeps behind it.","x":0.38,"y":0.47,"approximate":false,"intent":"I examine Counter."},
    "… 7 more"
  ],
  "exits": [
    {"locationId":"6e6e6e6e-0000-4000-8000-000000000050","name":"Vell's Reach","relation":"parent","poiKey":"quay-door","intent":"We go to Vell's Reach."},
    {"locationId":"6e6e6e6e-0000-4000-8000-000000000055","name":"Vell Hall","relation":"neighbour","poiKey":null,"intent":"We go to Vell Hall."},
    "… 3 more"
  ],
  "key": "7hyox7"
}

{
  "kind": "region",
  "version": 1,
  "language": "en",
  "title": "Greywater",
  "scale": "town",
  "anchorId": "6e6e6e6e-0000-4000-8000-000000000051",
  "seed": "6e6e6e6e-0000-4000-8000-000000000051",
  "crumbs": [
    {"scale":"region","anchorId":"6e6e6e6e-0000-4000-8000-000000000056","name":"Vell's Moor"},
    {"scale":"town","anchorId":"6e6e6e6e-0000-4000-8000-000000000051","name":"Greywater"}
  ],
  "terrain": [
    "hills",
    "river"
  ],
  "marks": [
    {"locationId":"6e6e6e6e-0000-4000-8000-000000000060","name":"the Mine Office","placeKind":"mine","knowledge":"known","x":0.813,"y":0.597,"approximate":false,"way":false,"opens":false,"party":false,"terrain":[],"intent":"We go to the Mine Office."},
    {"locationId":"6e6e6e6e-0000-4000-8000-000000000061","name":"the Chapel","placeKind":"other","knowledge":"rumoured","x":0.544,"y":0.222,"approximate":false,"way":false,"opens":false,"party":false,"terrain":[],"intent":"We go to the Chapel."},
    "… 2 more"
  ],
  "routes": [
    {"from":"6e6e6e6e-0000-4000-8000-000000000051","to":"6e6e6e6e-0000-4000-8000-000000000050","way":"the moor road across the heath and the ford","days":2,"road":true,"party":false},
    {"from":"6e6e6e6e-0000-4000-8000-000000000051","to":"6e6e6e6e-0000-4000-8000-000000000052","way":"the cart track up the beck","days":0.2,"road":true,"party":false}
  ],
  "party": {"at":"6e6e6e6e-0000-4000-8000-000000000051","route":null},
  "key": "q29j89"
}
```

## Theme table (the renderer's invention; `src/lib/live2d-gl/themes.ts`)

Each palette is 6 ramps × 8 shades = **48 colours**; every pixel of scene (b) and the maps is snapped to it (a lookup
texture, one fetch). Materials are ENGINE_2D_0's five procedural ones. «feature» lights burn only where the records mark
a thing `lit` or `burning`; «ambient» is unlabelled light of the kind (lit windows at dusk/night, a fill indoors).

| kind | layout (b) | materials: ground · cover · difficult · wall · raised | palette ramps (dark → light) | lights |
|---|---|---|---|---|
| mine (mine mouth) | yard: rock face under a sky | earth · wood · stone · stone · stone | rock, spoil earth, pit timber, lamp, ore rust, sky | miner's lamp `#ffe39a` (flicker .15), pitch torch `#ff9a40` (.55) |
| village (mining village) | street: house fronts under a sky | earth (cobbles) · wood · stone · wood · stone | thatch, timber, cobble, grass, window, sky | lantern `#ffc870` (.2); ambient window glow `#ffbe62` |
| road (moor road) | open moor to the horizon; the road is the place | earth (heather) · stone · water · stone · stone | heather, moor earth, moor grass, stone, sky, road dust | wayside lantern `#ffd488` (.25) |
| inn (river-quay inn) | inside: walls on three sides (no weather drawn) | wood · wood · wood · wood · stone | oak, plaster, hearth, cloth, iron, river night | hearth `#ffa24a` (.5); ambient lamp fill `#ffc27a` |
| hall (baron's hall) | court: walls on three sides under a sky | stone · wood · stone · stone · stone | ashlar, dark oak, brazier, gilt, crimson, slate night | brazier `#ff9440` (.6); ambient candle fill `#ffd890` |
| other | yard | earth · wood · stone · stone · stone | stone, wood, earth, grass, flame, sky | lantern `#ffc870` |
| *maps* | region · town | — | region: heather, grass, earth, water, stone, fog · town: red roofs, slate, thatch, cobble, grass, water | — |

## Screenshots (`docs/runs/engine-2d-1/`; desktop 1280 × 900 at 2×, phone 390 × 844 at 3×; the stage only; production `next start`)

| what | files |
|---|---|
| Scene (a), 5 places × day/night × clear/rain, desktop and phone (40) | `scene-a-<place>-<day\|night>-<clear\|rain>-<desktop\|phone>.jpg`; all twenty side by side: **`scene-a-sheet-desktop.jpg`**, `scene-a-sheet-phone.jpg` |
| Scene (b), the same twenty, desktop and phone (40) | `scene-b-…`; **`scene-b-sheet-desktop.jpg`**, `scene-b-sheet-phone.jpg` |
| Region map: party at Greywater · party on the road · Vell's Reach at town scale · Greywater at town scale | `region-<region\|region-road\|town-reach\|town-greywater>-<device>.jpg`; `region-sheet-desktop.jpg`, `region-sheet-phone.jpg` |
| Battle map with figures, the seven rounds of the two ENGINE_2D_0 fights (ford-4: three fallen foes) | `battle-<ford-1…4\|lair-1…3>-<device>.jpg`; `battle-sheet-desktop.jpg`, `battle-sheet-phone.jpg` |
| The checks: after a click (intent in the box) · phone · phone zoomed · a town opened from its mark | `check-<route>-intent.jpg`, `check-<route>-phone.jpg`, `check-<route>-phone-zoomed.jpg`, `check-region-town-opened.jpg` |
| ENGINE_2D_0's own check of the battle map, re-run on this branch | `engine-2d-0-gl/gl-*.png`, `engine-2d-0-gl/gl-check.json` |

## Measures (production `next start`, headless Chromium, this container — software GL)

Cold = a fresh browser context, empty cache: navigation → the renderer acks the state it drew (three runs). Warm = the same
context reloaded. Scene (a) includes the painting (165–275 KB JPEG) arriving and being uploaded.

| route | cold, to first drawn state | on the wire (cold) | warm | headless check |
|---|---|---|---|---|
| scene (a) | 0.95 / 1.04 / 0.93 s | 0.84 MB, 42 req | 1.05 s, 15 KB | 9/9 |
| scene (b) | 4.49 / 4.31 / 4.28 s | 0.67 MB, 41 req | 4.50 s, 14 KB | 9/9 |
| region map | 1.72 / 1.74 / 1.83 s | 0.67 MB, 41 req | 2.06 s, 10 KB | 10/10 |
| battle map | 1.52 / 1.50 / 1.39 s | 0.66 MB, 41 req | 1.63 s, 13 KB | 9/9 |

**Renderer size** (the client chunk each route loads for its canvas — shaders, renderer, component, labels, zoom; from the
production build, gzip -9): scene **48.2 KB raw / 16.3 KB gzip** (both variants, one chunk), region **35.6 / 13.1 KB**,
battle **30.1 / 11.3 KB** (ENGINE_2D_0's battle renderer was 17 / 6.6 KB; it now carries the figures, the label placer,
pinch/pan and the art-resolution pass). No third-party code. Every screen draws at its art resolution (16 pixels a cell:
320 × 192 for a scene or a map) into a texture and scales it up, so the GPU work does not grow with the screen; scene (a)
draws the painting no finer than its own 1344 pixels. 0 off-site requests on every route.

Scene (b)'s 4.3–4.5 s is its fragment shader compiling on the first draw under this container's software GL (the page and
the state are in by ~0.4 s); (a) compiles only its own part (the two variants are two programs from one source since Part 6:
(a) went from 6.3 s to 0.9–1.0 s). On a real GPU a compile takes milliseconds; a real phone was not available to measure.

## Needs the owner

1. **Which scene variant, per place** (screens `scene-a-sheet-*.jpg` / `scene-b-sheet-*.jpg`). The session would keep:
   - **Inn — (a).** The painting carries the room (counter, hearth, stairs, faces of the furniture); our layer adds the
     hearth's, chandelier's and candle's light at night. (b) is a tidy plank room but its counter and stairs are boxes.
   - **Hall — (a).** Portcullis, banners, brazier read at once; the night grade with the brazier lit is the best night
     picture of the set. (b) gets the walls and the rain right, the stair and the rack are generic.
   - **Village — (a) by day, (b) is a fair second at night.** The painting holds the crowd and the square; at night (b)'s
     lit windows and the lantern make a readable street, (a) goes dark except the one lantern the records light.
   - **Mine — (a).** The headframe, spoil heap and boarded mouth are the place; in (b) they are a wooden slab, a wooden
     slab and a boarded arch. At night neither shows much: the records light nothing at the mine (no lamp is `lit`).
   - **Road — (a).** The ford and its stakes are the place; (b) draws moor, sky, the road and rain well but the ford is
     a grey slab.
   - So: **(a) wherever a painting exists; (b) for a place not drawn yet** (it needs no picture and no paid call), and as
     the night/rain layer's proving ground. This differs from the planner's guess («(b) wins on mine, road and night»):
     (b) can only draw a feature from its *kind* (entrance, exit, object, feature) and its `state` — it may not read the
     label («Копёр», «Брод») — so the mine's and the road's defining objects come out generic. A per-feature *shape* word
     in the sheet (like `state`, set by the DM/owner) would change that; not built.
2. **`weather`: set by the DM, or only by the owner?** It is now an optional field of the scene sheet, default null,
   editable in the sheet editor (select). The DM's sheet writer does not ask for it yet.
3. **What the next stage needs from the DM loop** (not built here): one `weather` line and one feature `state` line in the
   bookkeeper's output — «погода: дождь», «дверь: закрыта; очаг: горит» — validated against the two enums, written to the
   sheet like the owner's edit (the owner's edit stays the higher authority).
4. **Sounds per place kind for the fal stage** (named, not generated; one ambient bed + one or two spot sounds each):
   - mine: wind over the spoil heap · the headframe wheel creaking · a drip far inside the adit · (rain) rain on timber
   - village: a square's murmur · the well's chain and bucket · a hammer far off · (night) a dog, an owl · (rain) rain on thatch
   - road: moor wind · curlew and lapwing · the ford's water over stones · boots in mud · (rain) rain on heather
   - inn: the hearth's crackle · low talk and mugs on wood · a floorboard · the river at the quay · (rain) rain on the shutters
   - hall: the brazier · wind through the gate · the portcullis chain · steps on flagstones · (rain) rain on stone
5. Amendment 1: the town scale is built (Vell's Reach, Greywater); its houses and streets are invention — say if the owner
   wants walls (a «walled» word) or squares placed by the DM instead.

## What was built where

- **Part 1:** `src/lib/live2d/engine/scene-state.ts` (builder, `PLACE_KIND_WORDS`, `TIME_OF_DAY_WORDS`), `bridge.ts`
  (`EngineState`, `stateIntents`, `acceptIntent` for all kinds), `src/lib/live2d/contracts.ts` (`weather`, `state` on the sheet),
  `src/components/live2d/live2d-screen.tsx` (the sheet editor's two selects), `src/lib/live2d-gl/themes.ts`.
- **Part 2:** `src/lib/live2d-gl/{scene-shader,scene-renderer,scene-compose,glsl,view}.ts`,
  `src/components/live2d/engine/{gl-host,gl-scene,scene-states}`, `src/app/preview/live2d/scene-gl/page.tsx`,
  `src/lib/ui/preview/greywater-fixture.ts`, `public/preview/live2d/greywater/*.jpg` (the probe pictures, re-encoded).
- **Part 3 (+ Amendment 1):** `src/lib/live2d/engine/region-state.ts`, `src/lib/live2d-gl/{region-shader,region-renderer}.ts`,
  `src/components/live2d/engine/{gl-region,region-states}`, `src/app/preview/live2d/region-gl/page.tsx`.
- **Part 4:** `src/lib/live2d-gl/figures.ts` and the `FIGURE` GLSL; `battle-shader.ts` tokens → figures; `EngineToken.role`;
  the two-letter mark (`engineInitials`: a one-word name gives its first two letters — ENGINE_2D_0's test now expects «ХВ»).
- **Part 5:** `src/components/live2d/engine/{use-pan-zoom,zoom-controls}`, `src/lib/live2d-gl/labels.ts`; the battle renderer
  moved to the art-resolution pass.
- **Part 6:** `tests/engine-2d-1.test.mjs` (12), `scripts/engine/check-gl-screens.mjs`, `scripts/engine/shoot-gl-screens.mjs`.

## Verification (the frozen candidate)

- `pnpm typecheck` ✓ · `pnpm lint --max-warnings 0` ✓ · `pnpm build` ✓ (routes `scene-gl`, `region-gl`, `gl`: **404 without
  `LIVE2D_ENGINE_PREVIEW=1`**, 200 with it, checked on `next start`).
- `tests/engine-2d-1.test.mjs` **12/12** (contract builders with synthetic sheets and records — scene, region, town; the
  bridge; themes; the composition of (b); labels; view; weapon hints) · `tests/engine-2d-0.test.mjs` 5/5.
- Headless checks on `next start` (`*-check.json`): battle **9/9**, scene (a) **9/9**, scene (b) **9/9**, region **10/10**;
  ENGINE_2D_0's own check of the battle map on this branch **4/4** (`engine-2d-0-gl/`). 0 off-site requests, 0 page errors.
- Full suite (`pnpm test`, one fresh run, keys removed): **3,162 — 3,128 pass, 28 skip, 3 fail, 3 cancelled.** One fail was
  this stage's (`fix-s2-f2`: the region breadcrumb's scale pill at 12 px, under the owner's 13 px floor) — fixed to 13 px;
  that file with the engine tests (28/28), typecheck, zero-warning lint and the build re-ran green. The other two fails
  (`mega-dm-bakeoff-completion`, `mega-dm-living-smoke`: «fatal: bad object …», commits missing from this shallow clone) and
  the three cancellations (`d2a-composition`, cancelled when run alone too) are the ones ENGINE_2D_0 reproduced on an
  untouched branch: not caused by this branch.
- **One slip, recorded:** while writing this report a shell quoting mistake started `pnpm test` once *without* the key
  scrub, with this shell's `APP_*` keys present; it was stopped after about 2½ minutes, before it printed a result. No paid
  call was possible: the app and the suite read only the unprefixed names (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`,
  `BEDROCK_API_KEY`, `FAL_KEY`, `OPENROUTER_API_KEY`), none of which this shell has; the three test files that spawn scripts
  reading `APP_*` keys blank them first; nothing reads `AWS_SECRET_ACCESS_KEY`. Every other process ran scrubbed.
- Not verified: a real phone or a real GPU (all of the above is headless Chromium with software GL in this container); the
  React `/preview/live2d` and the live game screens are untouched apart from the sheet editor's two selects.
