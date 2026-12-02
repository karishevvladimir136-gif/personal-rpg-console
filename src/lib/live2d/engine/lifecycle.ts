// TWO_HANDS_1 Part 2: the place lifecycle with look-ahead — the pure part. A place is
//   unvisited (no sheet: a known place, a seed row) → prepared (the sheet writer wrote its sheet) → sketched (the client
//   drew the sketch from the sheet and posted it; its hotspots are records from then on) → painted (the painting over the
//   sketch is on record) → visited (the party has been there) → changed (the sheet moved on after the painting: the repaint
//   rule decides between nothing, the renderer's layers, a patch, the full chain).
// Every stage is read from records (the location's status, the scene row, its hotspots); keyed by (campaign, place,
// sheet revision); nothing is painted twice for the same revision. Look-ahead: the destination and its neighbours are
// prepared while the party walks; a queue with a cap (3 in flight), the DM's own turn always first. No I/O here.
import type { Poi, SceneSheet, SceneStatus, SheetFeature } from "../contracts.ts";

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
  const ways = sheet.features.filter((row) => row.kind === "entrance" || row.kind === "exit");
  const big = sheet.features.filter((row) => row.kind === "feature");
  const small = sheet.features.filter((row) => row.kind === "object");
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

/** The painter's prompt for a place: ENGINE_2D_3A's obedience prompt (the style words, the sheet's place and things with
 * their places in words, «nothing moves, nothing is added, nothing is removed», the never list, no figures, no text). */
export function placePaintPrompt(input: { placeName: string; sheet: Pick<SceneSheet, "summary" | "features" | "light" | "timeOfDay" | "weather" | "never">; positions: Record<string, { x: number; y: number }>; styleWords: string; hasStyleImage: boolean }): string {
  const { sheet, positions } = input;
  const things = sheet.features.filter((row) => positions[row.key]).map((row: SheetFeature) => `${row.label}${row.brief || row.description ? ` (${(row.brief || row.description).replace(/\.$/, "")})` : ""} — ${whereWords(positions[row.key])}`);
  const light = `The light: ${sheet.light || "as the place has it"}. Time of day: ${sheet.timeOfDay ?? "day"}; weather: ${sheet.weather ?? "clear"}.`;
  return [
    "Paint over the first image. It is a flat layout sketch of one place in a fantasy role-playing game: every shape in it is a thing standing exactly where it is.",
    input.hasStyleImage ? `Turn it into a finished painting in the style of the second image (${input.styleWords}).` : `Turn it into a finished painting (${input.styleWords}).`,
    `The place: ${input.placeName}. ${sheet.summary}`,
    things.length ? `The things, as drawn: ${things.join("; ")}.` : "",
    `Nothing moves, nothing is added, nothing is removed. These are buildings and things, not symbols: paint each one as the real thing it is. Keep the same viewpoint, horizon, walls and floor lines; every thing at the same position, size and outline. Paint the flat colours as the real materials they stand for. ${light}`,
    sheet.never.length ? `Must not show: ${sheet.never.join("; ")}.` : "",
    "No people, no figures, no text, no letters, no labels, no legend, no signature, no frame, no border.",
  ].filter(Boolean).join("\n").slice(0, 7900);
}
