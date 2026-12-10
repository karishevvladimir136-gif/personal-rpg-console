// TWO_HANDS_1 Part 2: the place lifecycle with look-ahead — the pure part. A place is
//   unvisited (no sheet: a known place, a seed row) → prepared (the sheet writer wrote its sheet) → sketched (the client
//   drew the sketch from the sheet and posted it; its hotspots are records from then on) → painted (the painting over the
//   sketch is on record) → visited (the party has been there) → changed (the sheet moved on after the painting: the repaint
//   rule decides between nothing, the renderer's layers, a patch, the full chain).
// Every stage is read from records (the location's status, the scene row, its hotspots); keyed by (campaign, place,
// sheet revision); nothing is painted twice for the same revision. Look-ahead: the destination and its neighbours are
// prepared while the party walks; a queue with a cap (3 in flight), the DM's own turn always first. No I/O here.
import { lastingOf, type FeatureShape, type FeatureState, type Poi, type SceneSheet, type SceneStatus, type SceneWeather, type SheetFeature } from "../contracts.ts";
import { engineHash } from "./battle-state.ts";
import { timeOfDayOf } from "./scene-state.ts";

export type PlaceStage = "unvisited" | "prepared" | "sketched" | "painted" | "visited" | "changed";
export const PLACE_STAGES: readonly PlaceStage[] = ["unvisited", "prepared", "sketched", "painted", "visited", "changed"];

/** The records a stage is read from: the location's status, its scene row (if any), and its hotspots. */
export type PlaceRecords = {
  status: "known" | "visited" | "rumored" | string;
  scene: { revision: number; status: SceneStatus; pictureId: string | null } | null;
  pois: readonly Pick<Poi, "source" | "x" | "y">[];
};

/** The cache key of a place's pictures: nothing is painted twice for the same (campaign, place, revision). */
export const lifecycleKey = (campaignId: string, locationId: string, revision: number) => `${campaignId}:${locationId}:r${revision}`;

/** The place's stage, from its records. `painting`: where its painting is — none yet, asked (in flight), ready, failed
 * (a failed painting leaves the place a sketch and says nothing about it). */
export function placeStage(records: PlaceRecords): { stage: PlaceStage; revision: number | null; painting: "none" | "asked" | "ready" | "failed" } {
  const scene = records.scene;
  if (!scene) return { stage: "unvisited", revision: null, painting: "none" };
  const sketchedOnRecord = records.pois.some((row) => row.source === "sheet" && row.x !== null && row.y !== null);
  // The sheet moved on after a painting (the store sets a new revision back to `draft` and keeps the picture).
  if (scene.pictureId && scene.status === "draft") return { stage: "changed", revision: scene.revision, painting: "ready" };
  if (scene.pictureId && (scene.status === "checked" || scene.status === "flagged"))
    return { stage: records.status === "visited" ? "visited" : "painted", revision: scene.revision, painting: "ready" };
  if (scene.status === "drawing") return { stage: "sketched", revision: scene.revision, painting: "asked" };
  if (scene.status === "failed") return { stage: sketchedOnRecord ? "sketched" : "prepared", revision: scene.revision, painting: "failed" };
  return { stage: sketchedOnRecord ? "sketched" : "prepared", revision: scene.revision, painting: "none" };
}

/** What the lifecycle does next for a place, given its stage: write the sheet, draw and post the sketch, wait, or
 * nothing. `quiet` (sketch only, paint on demand): the sketch is posted without asking for the painting. */
export type PlaceStep = "sheet" | "sketch" | "wait" | "settle" | "none";
export function nextStep(stage: ReturnType<typeof placeStage>, quiet = false): PlaceStep {
  switch (stage.stage) {
    case "unvisited": return "sheet";
    case "prepared": return "sketch";
    case "sketched": return stage.painting === "asked" ? "wait" : stage.painting === "none" && !quiet ? "sketch" : "none";
    case "changed": return "settle";
    default: return "none";
  }
}

// ---- the sheet's first layout (prepared → sketched) ----

/** Where the sketch first puts each thing of a sheet that no hotspot places yet (fractions of the place, the scene
 * composer's frame: the upper third is the back). The ways in and out on the edges — the back, then left, right, the
 * front; the larger features along the back; the objects on the floor in two rows; a person with no feature to stand
 * at between them. Deterministic: the same sheet gives the same layout; the composer then snaps every thing to its
 * cells, and those snapped points are what the client posts as the hotspots. */
const EDGES: readonly { x: number; y: number }[] = [
  { x: 0.5, y: 0.3 }, { x: 0.04, y: 0.62 }, { x: 0.96, y: 0.62 }, { x: 0.5, y: 0.96 }, { x: 0.22, y: 0.3 }, { x: 0.78, y: 0.3 }, { x: 0.04, y: 0.85 }, { x: 0.96, y: 0.85 },
];
const spread = (index: number, count: number, from: number, to: number) => Number((from + ((to - from) * (index + 0.5)) / Math.max(1, count)).toFixed(4));
export function sheetLayout(sheet: Pick<SceneSheet, "features" | "people">, personKeys: readonly { key: string; at: string | null }[] = []): Record<string, { x: number; y: number }> {
  const out: Record<string, { x: number; y: number }> = {};
  // MERGE_PLAY_2 a11: a thing the sheet writer placed (its rough place) stands there — a way out on its edge, the rest
  // inside, several in one rough place side by side in the sheet's order; the guess below lays out the rest.
  const across = { left: 0.18, middle: 0.5, right: 0.82 } as const, depth = { back: 0.3, middle: 0.55, front: 0.8 } as const;
  const cells = new Map<string, SheetFeature[]>();
  for (const row of sheet.features) if (row.place) cells.set(`${row.place.across}:${row.place.depth}`, [...(cells.get(`${row.place.across}:${row.place.depth}`) ?? []), row]);
  const clamp = (v: number) => Number(Math.min(0.96, Math.max(0.04, v)).toFixed(4));
  for (const rows of cells.values()) rows.forEach((row, i) => {
    const place = row.place!, side = (row.kind === "entrance" || row.kind === "exit") && place.across !== "middle", shift = i - (rows.length - 1) / 2;
    const bottom = (row.kind === "entrance" || row.kind === "exit") && place.across === "middle" && place.depth === "front";
    out[row.key] = side ? { x: place.across === "left" ? 0.04 : 0.96, y: clamp(depth[place.depth] + shift * 0.1) }
      : { x: clamp(across[place.across] + shift * 0.12), y: bottom ? 0.96 : depth[place.depth] };
  });
  const unplaced = sheet.features.filter((row) => !out[row.key]);
  const ways = unplaced.filter((row) => row.kind === "entrance" || row.kind === "exit");
  const big = unplaced.filter((row) => row.kind === "feature");
  const small = unplaced.filter((row) => row.kind === "object");
  ways.forEach((row, i) => { out[row.key] = EDGES[i % EDGES.length]; });
  big.forEach((row, i) => { out[row.key] = { x: spread(i, big.length, 0.1, 0.9), y: 0.42 }; });
  const front = Math.ceil(small.length / 2);
  small.forEach((row, i) => { out[row.key] = i < front ? { x: spread(i, front, 0.12, 0.88), y: 0.62 } : { x: spread(i - front, small.length - front, 0.2, 0.8), y: 0.8 }; });
  const loose = personKeys.filter((row) => !row.at || !out[row.at]);
  loose.forEach((row, i) => { out[row.key] = { x: spread(i, loose.length, 0.3, 0.7), y: 0.72 }; });
  return out;
}

// ---- look-ahead ----

type KnownPlace = { id: string; status: string; parentId: string | null };
/** The places to prepare ahead, nearest first: when the party is heading somewhere — the destination, the places
 * inside it, and its neighbours by the region prep's routes; when the party stands somewhere — the place itself, the
 * known places inside it (a town the party enters), its route neighbours, then — for a building inside a town — the
 * street it opens onto and the places beside it under the same parent. Only known or visited places (a rumour has no
 * sheet); at most `cap`. */
export function lookAheadTargets(input: { places: readonly KnownPlace[]; routes: readonly { from: string; to: string }[]; at: string | null; toward: string | null; cap?: number }): string[] {
  const byId = new Map(input.places.map((row) => [row.id, row]));
  const usable = (id: string | null | undefined): id is string => !!id && !!byId.get(id) && ["known", "visited"].includes(byId.get(id)!.status);
  const inside = (id: string) => input.places.filter((row) => row.parentId === id).map((row) => row.id);
  const neighbours = (id: string) => input.routes.flatMap((row) => (row.from === id ? [row.to] : row.to === id ? [row.from] : []));
  const beside = (id: string) => { const parent = byId.get(id)?.parentId; return parent ? input.places.filter((row) => row.parentId === parent && row.id !== id).map((row) => row.id) : []; };
  const focus = input.toward ?? input.at;
  if (!focus) return [];
  // A building inside a town (no places inside it, no routes of its own): the street it opens onto, then its neighbours.
  const parentOf = (id: string) => (!inside(id).length && !neighbours(id).length ? [byId.get(id)?.parentId ?? null] : []);
  const order = input.toward ? [input.toward, ...inside(input.toward), ...neighbours(input.toward)] : [focus, ...inside(focus), ...neighbours(focus), ...parentOf(focus), ...beside(focus)];
  const out: string[] = [];
  for (const id of order) if (usable(id) && !out.includes(id)) out.push(id);
  return out.slice(0, input.cap ?? 6);
}

/** The queue's rule: which of the waiting places start now. At most `cap` in flight; while the DM's turn is open
 * nothing new starts (the turn is always first); the order is the look-ahead's (nearest first). */
export function startNow(waiting: readonly string[], inFlight: readonly string[], turnOpen: boolean, cap = 3): string[] {
  if (turnOpen) return [];
  const room = Math.max(0, cap - inFlight.length);
  return waiting.filter((id) => !inFlight.includes(id)).slice(0, room);
}

// ---- the painting's words ----

/** Where a thing stands in words, for the painter (the sketch's thirds; ENGINE_2D_3A's prompt). */
export const whereWords = (point: { x: number; y: number }) => `${point.x < 0.34 ? "left" : point.x < 0.66 ? "middle" : "right"}, ${point.y < 0.4 ? "back" : point.y < 0.7 ? "middle" : "front"}`;

/** ENGINE_2D_3A's flat line, and (MERGE_PLAY_2 a1) 3C Way B's depth line that takes its place for the eye-level painter. */
export const FLAT_LINE = "Keep the same viewpoint, horizon, walls and floor lines; every thing at the same position, size and outline.";
export const depthLine = (light: string) =>
  `The camera at eye level, a three-quarter view; depth and perspective; the light from the sources in the sketch${light ? ` (${light})` : ""}; every thing stays where the sketch puts it.`;

/** The painter's prompt for a place: ENGINE_2D_3A's obedience prompt (the style words, the sheet's place and things with
 * their places in words, «nothing moves, nothing is added, nothing is removed», the never list, no figures, no text).
 * MERGE_PLAY_2 a1: `depth` — 3C's Way B (Sunburst at eye level: the flat line replaced by the depth line); a4.3:
 * `palette` — the palette in words (palette.ts paletteWords), beside the look words. */
export function placePaintPrompt(input: { placeName: string; sheet: Pick<SceneSheet, "summary" | "features" | "light" | "timeOfDay" | "weather" | "never" | "lasting">; positions: Record<string, { x: number; y: number }>; styleWords: string; hasStyleImage: boolean;
  depth?: boolean; palette?: string }): string {
  const { sheet, positions } = input;
  const things = sheet.features.filter((row) => positions[row.key]).map((row: SheetFeature) => `${row.label}${row.brief || row.description ? ` (${(row.brief || row.description).replace(/\.$/, "")})` : ""} — ${whereWords(positions[row.key])}`);
  const light = `The light: ${sheet.light || "as the place has it"}. Time of day: ${sheet.timeOfDay ?? "day"}; weather: ${sheet.weather ?? "clear"}.`;
  return [
    "Paint over the first image. It is a flat layout sketch of one place in a fantasy role-playing game: every shape in it is a thing standing exactly where it is.",
    input.hasStyleImage ? `Turn it into a finished painting in the style of the second image (${input.styleWords}).` : `Turn it into a finished painting (${input.styleWords}).`,
    input.palette ?? "",
    `The place: ${input.placeName}. ${sheet.summary}`,
    things.length ? `The things, as drawn: ${things.join("; ")}.` : "",
    // MERGE_ROUND_1 item 10: the lasting changes on the place's record are part of the place now
    lastingOf(sheet.lasting).length ? `The place as it is now (paint these): ${lastingOf(sheet.lasting).join("; ")}.` : "",
    `Nothing moves, nothing is added, nothing is removed. These are buildings and things, not symbols: paint each one as the real thing it is. ${input.depth ? depthLine(sheet.light) : FLAT_LINE} Paint the flat colours as the real materials they stand for. ${light}`,
    sheet.never.length ? `Must not show: ${sheet.never.join("; ")}.` : "",
    TEXTURE_NOT_THINGS,
    "No people, no figures, no text, no letters, no labels, no legend, no signature, no frame, no border.",
  ].filter(Boolean).join("\n").slice(0, 7900);
}
/** MERGE_PLAY_2 amendment 13 (MERGE_PLAY_2B item 7): density as texture, truth as things — the scene and battle painters
 * fill the floor and walls with texture, never with a thing the sheet does not name (3B's rule kept). */
export const TEXTURE_NOT_THINGS = "Fill the floor and walls with texture, not things — rubble, straw, soot, chains, stains, moss, cracked flags — nothing that a hand could pick up or hide behind; no object the sheet does not name.";

// ---- MERGE_PLAY_2 a6: the maps enter the lifecycle (sketch → Nano edit with the map twin → the painting over the (b) render) ----

/** A map of the lifecycle: the region map (anchor: the region place, or null for the flat known region) or a town's. */
export type MapRef = { scale: "region" | "town"; anchorId: string | null };
export const mapRefKey = (ref: MapRef) => `map:${ref.scale}:${ref.anchorId ?? "known"}`;
/** What a map's sketch draws, as the lifecycle keys it: the marks (place, spot, kind, way out), the routes, the land
 * words, the scale, the anchor and the seed — not the party, the walk, the language or what the party knows. A new
 * place on the map is a new key: the full chain again; nothing is painted twice for the same key. */
export type MapSketchBody = { scale: "region" | "town"; anchorId: string | null; seed: string; terrain: readonly string[];
  marks: readonly { locationId: string; x: number; y: number; placeKind: string | null; way: boolean }[]; routes: readonly { from: string; to: string; road: boolean }[];
  /** TOWN_SEED_1 Part 3: a seeded settlement's plan — its painting is the plan painted, so its key is the plan's (the
   * streets and the lots by name) and nothing else: a stop's kind or a way out never repaints it. */
  plan?: { theme: string; size: string; tiles: readonly string[]; lots: readonly { name: string; rect: { x: number; y: number; w: number; h: number } }[] } };
export function mapKey(state: MapSketchBody): string {
  if (state.plan) return engineHash(JSON.stringify({ s: state.scale, a: state.anchorId, plan: [state.plan.theme, state.plan.size, engineHash(state.plan.tiles.join("\n"))],
    lots: state.plan.lots.map((row) => [row.name, row.rect.x, row.rect.y, row.rect.w, row.rect.h]) }));
  return engineHash(JSON.stringify({ s: state.scale, a: state.anchorId, seed: state.seed, t: [...state.terrain].sort(),
    m: state.marks.map((row) => [row.locationId, row.x, row.y, row.placeKind, row.way]), r: state.routes.map((row) => [row.from, row.to, row.road]) }));
}
/** The picture ids of a map's paintings, from (campaign, map, key, part): the base painting and (towns) the detail pass.
 * Deterministic, so the record of «this map, this key» is its picture rows; a UUID of version 5's shape. */
export function mapPictureId(campaignId: string, ref: MapRef, key: string, part: "base" | "detail"): string {
  const text = `${campaignId}|${mapRefKey(ref)}|${key}|${part}`;
  const hex = [2166136261, 3735928559, 2654435761, 1597334677].map((basis) => {
    let h = basis >>> 0;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 13; h = Math.imul(h, 2246822507); h ^= h >>> 16;
    return (h >>> 0).toString(16).padStart(8, "0");
  }).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${((parseInt(hex[16], 16) & 3) | 8).toString(16)}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/** A map's painting record as the server reads it for one key. */
export type MapRecord = { key: string; status: "none" | "painting" | "ready" | "failed" | "cap"; detail: "none" | "painting" | "ready" | "failed";
  pictureId: string | null; width: number | null; height: number | null; painter: string | null;
  /** MASK_COMPOSITE_1 Part 2: the painting is a mask edit whose model repainted the protected area (agreement under 0.6):
   * its edge may show a seam — one small line under the map says so. */
  seam?: boolean };
export type MapStage = "unknown" | "unpainted" | "painting" | "painted" | "detailed" | "failed";
/** The map's stage for the key it has now: unknown (not asked yet) → unpainted → painting → painted (a town's detail
 * pass may still run) → detailed; failed leaves the (b) render and says nothing. A record of another key is unknown. */
export function mapStage(record: MapRecord | null | undefined, key: string, scale: MapRef["scale"]): MapStage {
  if (!record || record.key !== key) return "unknown";
  if (record.status === "painting") return "painting";
  if (record.status === "failed") return "failed";
  if (record.status !== "ready") return "unpainted";
  return scale === "town" && record.detail === "ready" ? "detailed" : "painted";
}
/** What the lifecycle does next for a map: ask its record, post its sketch, ask again while it paints (or while a
 * town's detail pass runs), or nothing. `ready`: the map has places and the region's prep (its kinds and routes), so a
 * painting will not be redone the moment the prep arrives; `quiet`: sketches only. */
export type MapStep = "status" | "sketch" | "none";
export function mapNextStep(stage: MapStage, input: { quiet: boolean; ready: boolean; scale: MapRef["scale"]; detail?: MapRecord["detail"] }): MapStep {
  switch (stage) {
    case "unknown": return input.ready ? "status" : "none";
    case "unpainted": return input.ready && !input.quiet ? "sketch" : "none";
    case "painting": return "status";
    case "painted": return input.scale === "town" && input.detail === "painting" ? "status" : "none";
    default: return "none";
  }
}

/** The maps to prepare, nearest first: the map on screen; the region the party is in (ready from the campaign's start);
 * the town the party is heading for (its region route taken); the town the party stands in. */
export function mapLookAhead(input: { onScreen: MapRef | null; region: MapRef | null; towardTown: MapRef | null; atTown: MapRef | null }): MapRef[] {
  const out: MapRef[] = [];
  for (const ref of [input.onScreen, input.region, input.towardTown, input.atTown]) if (ref && !out.some((row) => mapRefKey(row) === mapRefKey(ref))) out.push(ref);
  return out;
}
/** One queue for places and maps (3 at a time, the DM's turn first — startNow): what is on screen first, then the maps
 * ahead, then the places ahead. Ids: a place's id, a map's mapRefKey. */
export function queueOrder(input: { screen: string | null; maps: readonly string[]; places: readonly string[] }): string[] {
  return [...new Set([...(input.screen ? [input.screen] : []), ...input.maps, ...input.places])];
}

/** Where a mark sits on a map, in words (ENGINE_2D_3A's map prompt). */
export const whereOnMap = (point: { x: number; y: number }) => `${point.y < 0.34 ? "upper" : point.y < 0.66 ? "middle" : "lower"} ${point.x < 0.34 ? "left" : point.x < 0.66 ? "centre" : "right"}`;
/** 3C Part 3 item 9: the house words, in every town prompt. */
export const HOUSE_WORDS = "Houses as roofs of timber and thatch and slate seen from above, each with its yard; never a row of identical boxes.";
/** The legend of a map's sketch (ENGINE_2D_3A; 3C's coast town: the sea along the bottom takes the river's place). */
export function mapLegend(scale: MapRef["scale"], water: "river" | "coast" | null): string {
  if (scale === "region") return `The coloured areas are land: green grass, purple heather moor, tan hills, dark green woods;${water === "river" ? " the blue band is a river;" : ""} the light lines are roads and tracks.`;
  const sea = water === "coast" ? " the blue water along the bottom is the sea with a pale strip of shore," : water === "river" ? " the blue band is a river," : "";
  return `The light grey lines are streets and the pale disc in the middle is the market square; the small red-brown blocks are house roofs, green is gardens and fields,${sea} the light brown lines are roads leaving the town.`;
}
/** A mark as the map painter reads it: the thing the sketch draws (region-things' words), the prep's look words. */
export type MapPaintMark = { thing: string; look: string | null; x: number; y: number };
/** The way out of a town towards another place is a signpost on the map, never the destination's thing (amendment 1). */
export const WAY_OUT_THING = "a wooden signpost where the road leaves the map";

/** The map painter's prompt (ENGINE_2D_3A Part 2's map prompt, ticks off — no ruler runs in the app): the bird's-eye
 * view kept, the legend, the house words (towns), every place's thing at its spot, the style — the map twin when the
 * campaign has one (a4.2), else the landscape —, the palette words (a4.3), nothing moves, the frame kept. */
export function mapPaintPrompt(input: { scale: MapRef["scale"]; water: "river" | "coast" | null; marks: readonly MapPaintMark[]; styleWords: string; styleImage: "map" | "landscape" | null; palette?: string }): string {
  const town = input.scale === "town";
  const style = input.styleImage === "map"
    ? `Turn it into a finished painted map in the style of the second image, a painted map of this same world (${input.styleWords}).`
    : input.styleImage === "landscape" ? `Turn it into a finished painted map in the style of the second image (${input.styleWords}).` : `Turn it into a finished painted map (${input.styleWords}).`;
  return [
    `Paint over the first image. It is a flat sketch of ${town ? "a town's map" : "a region map"} for a fantasy role-playing game, seen from straight above like a map: keep exactly that bird's-eye view and frame — not a landscape view, no horizon, no sky, no perspective.`,
    mapLegend(input.scale, input.water),
    town ? HOUSE_WORDS : "",
    input.marks.length ? `The places on it, each a small thing at its exact spot: ${input.marks.map((row) => `${row.thing}${row.look ? ` (${row.look.replace(/\.$/, "")})` : ""} — ${whereOnMap(row)}`).join("; ")}.` : "",
    style,
    input.palette ?? "",
    "Nothing moves, nothing is added, nothing is removed. These are buildings and things, not symbols: paint each one as the real thing it is. Keep the river's course, every road and street, and every place at exactly its spot and about its size.",
    town ? "Keep the scale and the frame: the built-up area covers only the middle of the picture, as in the sketch, with fields all round it; do not zoom in, crop or widen the town." : "Keep the scale and the frame exactly: do not zoom in or crop.",
    "No people, no text, no letters, no labels, no legend, no signature, no frame, no border. No compass rose.",
  ].filter(Boolean).join("\n").slice(0, 7900);
}
/** Owner decision 6 (3C Part 3): the detail pass of every town — the painting itself at 2K, «add detail inside the
 * lines; move nothing». In the app no ruler runs: the pass's result is kept, the base painting stays on record. */
export const MAP_DETAIL_PROMPT = [
  "This is a finished painted map. Add detail inside the lines: roof tiles, walls, chimneys, gardens, cobbles, hedges, trees, ripples on the water, texture in the fields.",
  "Move nothing: every building, street, road, the river, the bridge and every place stay exactly where they are, at the same size and outline. Add no building, road or place; remove nothing. Keep the same bird's-eye view, frame, scale, light and colours.",
  "No text, no letters, no labels, no signature, no frame, no border.",
].join("\n");

// ---- Part 4: the repaint rule ----

/** What changed between two records of a place, as the bookkeeper's diff would name it. */
export type PlaceDiff = {
  /** The place had no painting before (or no sheet): a new place. */
  newPlace?: boolean;
  timeOfDay?: { from: string | null; to: string | null };
  weather?: { from: SceneWeather | null; to: SceneWeather | null };
  light?: { from: string; to: string };
  /** A person moved, arrived, left, or changed state (down, hostile…). */
  figures?: { name: string; change: "moved" | "arrived" | "left" | "state" }[];
  /** A thing of the sheet: its state changed, it appeared, or it is gone. */
  features?: { key: string; change: "state" | "shape" | "added" | "removed"; from?: FeatureState | null; to?: FeatureState | null; shape?: FeatureShape | null }[];
  /** MERGE_ROUND_1 item 10: the lasting changes written to the place's record (its sheet's `lasting`): new or gone lines. */
  record?: { added: string[]; removed: string[] };
  /** Anything the DM asked for in words («draw a new picture»): never a reason by itself. */
  request?: string | null;
};
export type RepaintDecision =
  | { action: "none"; layers: ("light" | "weather" | "time" | "figures")[] }
  | { action: "patch"; features: string[]; layers: ("light" | "weather" | "time" | "figures")[] }
  | { action: "full"; changed?: PlaceChange[] };

/** VIEWS_1 Part 2 item 4: the lasting changes of a place that its painting must show — the hour band (dawn, day, dusk,
 * night; «evening» and «dusk» are one band), the weather, a thing gone, come or changed (burnt, broken, open). */
export type PlaceChange = "hour" | "weather" | "things" | "record";
/** VIEWS_1 Part 2 item 4: the «place changed» flag. The Scene is the state of the place, not the event: since the still
 * painting has no light, weather or time layer over it any more, a new hour band or new weather is a lasting change of
 * the place (one repaint), as is a thing gone or burnt (a patch). The light's words, a person moving, arriving, leaving
 * or falling, and anything asked in words are never one: events live on the Map and in the turn frames. */
export function placeChanged(diff: PlaceDiff): { changed: boolean; what: PlaceChange[] } {
  const what: PlaceChange[] = [];
  const band = (words: string | null | undefined) => timeOfDayOf(words) ?? (words ? words.trim().toLocaleLowerCase() : null);
  if (diff.timeOfDay && band(diff.timeOfDay.from) !== band(diff.timeOfDay.to)) what.push("hour");
  if (diff.weather && (diff.weather.from ?? null) !== (diff.weather.to ?? null)) what.push("weather");
  if ((diff.features ?? []).some((row) => row.change !== "state" || (row.from ?? null) !== (row.to ?? null))) what.push("things");
  if ((diff.record?.added.length ?? 0) + (diff.record?.removed.length ?? 0) > 0) what.push("record");
  return { changed: what.length > 0, what };
}

/** The repaint rule (TWO_HANDS.md §3 item 9, VIEWS_1 Part 2 item 4): the light's words are no repaint; a figure's
 * position or state is never a repaint (the Map and the tokens show it); a new hour band or new weather repaints the
 * place once, on the records → sketch → painting path (VIEWS_1: the still painting has no light layer any more — before
 * VIEWS_1 these were the renderer's layers); a feature that changed state, appeared or went away gets one patch round it
 * (with an hour or weather change too: the one full repaint carries it); MERGE_ROUND_1 item 10, the third trigger: a
 * lasting change of the place written to its record (the crates gone, a scorch on the stones, the door broken) repaints
 * it once; a new place gets the full chain; anything else — a turn alone, a request in words included — changes nothing.
 * The DM's turn cannot order a repaint: only the diff can. */
export function repaintPolicy(diff: PlaceDiff): RepaintDecision {
  if (diff.newPlace) return { action: "full" };
  const change = placeChanged(diff);
  // MERGE_ROUND_1 item 10: the third trigger — a lasting change of the place written to its record repaints it
  if (change.what.includes("hour") || change.what.includes("weather") || change.what.includes("record")) return { action: "full", changed: change.what };
  const layers: ("light" | "weather" | "time" | "figures")[] = [];
  if (diff.light && diff.light.from !== diff.light.to) layers.push("light");
  if (diff.weather && diff.weather.from !== diff.weather.to) layers.push("weather");
  if (diff.timeOfDay && diff.timeOfDay.from !== diff.timeOfDay.to) layers.push("time");
  if (diff.figures?.length) layers.push("figures");
  const features = [...new Set((diff.features ?? []).filter((row) => row.change !== "state" || (row.from ?? null) !== (row.to ?? null)).map((row) => row.key))];
  if (features.length) return { action: "patch", features, layers };
  return { action: "none", layers };
}

/** The diff of two sheets of one place (the stored one and the new revision): what repaintPolicy reads. Light, time
 * and weather words; each feature's state, presence and shape; the people by name and the thing they stand at. */
export function sheetDiff(before: Pick<SceneSheet, "features" | "people" | "light" | "timeOfDay" | "weather" | "lasting"> | null, after: Pick<SceneSheet, "features" | "people" | "light" | "timeOfDay" | "weather" | "lasting">): PlaceDiff {
  if (!before) return { newPlace: true };
  const diff: PlaceDiff = {};
  if ((before.timeOfDay ?? null) !== (after.timeOfDay ?? null)) diff.timeOfDay = { from: before.timeOfDay ?? null, to: after.timeOfDay ?? null };
  if ((before.weather ?? null) !== (after.weather ?? null)) diff.weather = { from: before.weather ?? null, to: after.weather ?? null };
  if (before.light !== after.light) diff.light = { from: before.light, to: after.light };
  const was = new Map(before.features.map((row) => [row.key, row]));
  const now = new Map(after.features.map((row) => [row.key, row]));
  const features: NonNullable<PlaceDiff["features"]> = [];
  for (const [key, row] of now) {
    const old = was.get(key);
    if (!old) features.push({ key, change: "added", to: row.state ?? null, shape: row.shape ?? null });
    else if ((old.state ?? null) !== (row.state ?? null)) features.push({ key, change: "state", from: old.state ?? null, to: row.state ?? null, shape: row.shape ?? null });
    else if ((old.shape ?? null) !== (row.shape ?? null)) features.push({ key, change: "shape", from: old.state ?? null, to: row.state ?? null, shape: row.shape ?? null });
  }
  for (const key of was.keys()) if (!now.has(key)) features.push({ key, change: "removed", from: was.get(key)!.state ?? null });
  if (features.length) diff.features = features;
  const people = new Map(before.people.map((row) => [row.name, row.at]));
  const figures: NonNullable<PlaceDiff["figures"]> = [];
  for (const row of after.people) { if (!people.has(row.name)) figures.push({ name: row.name, change: "arrived" }); else if (people.get(row.name) !== row.at) figures.push({ name: row.name, change: "moved" }); }
  for (const name of people.keys()) if (!after.people.some((row) => row.name === name)) figures.push({ name, change: "left" });
  if (figures.length) diff.figures = figures;
  // MERGE_ROUND_1 item 10: the record's lasting lines, by their words
  const had = lastingOf(before.lasting), has = lastingOf(after.lasting);
  const key = (line: string) => line.toLocaleLowerCase();
  const added = has.filter((line) => !had.some((old) => key(old) === key(line))), removed = had.filter((line) => !has.some((now) => key(now) === key(line)));
  if (added.length || removed.length) diff.record = { added, removed };
  return diff;
}
