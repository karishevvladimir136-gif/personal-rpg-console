// DUNGEON_1 Part 1: the level record — one grid (up to the battle map's 60 × 60 cells of 5 ft) that holds a dungeon
// level as the DM lays it: the graph (rooms as nodes, the ways between them, where the story's beats sit) at the first
// step down, and each room's geometry and contents when the party reaches it. The whole record is DM-private: it lives
// on the server, and the client only ever receives what the party has seen (view.ts). Pure; parse and serialise only.
// The record belongs to a location (the level is a child location of the mine's entrance; level 2 a child of level 1),
// so the scene / region / town views keep working around it.
import type { Cover, Feature, FeatureKind } from "../battle/contracts.ts";
import { parseFeature } from "../battle/contracts.ts";

export type Cell = [number, number];
export type DoorState = "open" | "closed" | "locked" | "secret";
export const DOOR_STATES: DoorState[] = ["open", "closed", "locked", "secret"];
export type LightKind = "torch" | "lantern" | "candle" | "brazier" | "fungus" | "daylight" | "magic" | "other";
export const LIGHT_KINDS: LightKind[] = ["torch", "lantern", "candle", "brazier", "fungus", "daylight", "magic", "other"];
/** The usual reach of each kind (bright, then dim to), in feet — the DM may give its own. */
export const LIGHT_REACH: Record<LightKind, [number, number]> = {
  torch: [20, 40], lantern: [30, 60], candle: [5, 10], brazier: [15, 30], fungus: [5, 15], daylight: [15, 30], magic: [20, 40], other: [10, 20],
};
/** The five beats (DUNGEON_1 4a (ii)): placed on the graph by the DM, never required. */
export type Beat = "entrance" | "guardian" | "puzzle" | "setback" | "climax" | "reward";
export const BEATS: Beat[] = ["entrance", "guardian", "puzzle", "setback", "climax", "reward"];
export type Size = "small" | "medium" | "large" | "huge";
export const SIZES: Size[] = ["small", "medium", "large", "huge"];
export type Bearing = "north" | "north-east" | "east" | "south-east" | "south" | "south-west" | "west" | "north-west" | "below" | "above";
export const BEARINGS: Bearing[] = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west", "below", "above"];
export type LinkKind = "passage" | "door" | "secret" | "stairs" | "shaft" | "chimney" | "crawl" | "water" | "collapse";
export const LINK_KINDS: LinkKind[] = ["passage", "door", "secret", "stairs", "shaft", "chimney", "crawl", "water", "collapse"];

/** A room of the graph: what the story knows of it before anyone has walked there. */
export type LevelNode = {
  key: string; name: string;
  /** What it is, in the DM's words («the chief's hall», «flooded working»). */
  role: string;
  beat: Beat | null;
  size: Size;
  /** A rough bearing and distance from the entrance; the geometry comes on arrival. */
  bearing: { toward: Bearing; feet: number } | null;
  /** A room the party will recognise coming back (4a (iv)). */
  landmark: boolean;
  /** DM-only: what the story already knows of it. */
  note: string;
};
/** A way between two rooms of the graph (a loop or a short cut is just a link that closes a cycle). */
export type LevelLink = { key: string; from: string; to: string; kind: LinkKind; door: DoorState | null; shortcut: boolean; note: string };
/** A way off the level: stairs, a shaft, a chimney down to a child location, or up to the parent (the way out). */
export type LevelExit = { key: string; node: string; kind: "stairs" | "shaft" | "chimney" | "way-out"; direction: "up" | "down"; toLocationId: string; label: string;
  /** Where the way stands, once the room it is in is laid. */
  cell: Cell | null;
  /** Where it lands on the other level (that level's grid), once known. */
  arrival: Cell | null };
/** What the DM has told the player — a draught, a sound from the dark, light under a door — tied to the node it promises. */
export type LevelPromise = { key: string; node: string; text: string; turn: number | null };

/** Laid geometry: a room's or a passage's floor, as rectangles and loose cells. */
export type Area = { key: string; kind: "room" | "passage"; node: string | null; link: string | null; rects: [number, number, number, number][]; cells: Cell[]; water: Cell[]; rubble: Cell[]; label: string };
/** A door sits in its own cell, between two areas (floor on two opposite sides). A secret door reads as rock until found. */
export type Door = { key: string; cell: Cell; state: DoorState; between: [string, string]; link: string | null; label: string; dc: number | null };
export type LightSource = { key: string; cell: Cell; kind: LightKind; radiusFeet: number; dimRadiusFeet: number; lit: boolean; label: string };
export type ContentKind = "foe" | "thing" | "hazard" | "puzzle" | "person";
/** A room's contents as the DM lays them. A foe is drawn only when `placed` and in a cell the party sees now. */
export type Content = { key: string; node: string; kind: ContentKind; name: string; cell: Cell | null; placed: boolean; hp: { current: number; max: number } | null; ac: number | null;
  /** DM-only words. */
  note: string };

/** Only placed props can be described, painted or remembered. Occupants have separate rules. */
export function placedProp(row: Content): row is Content & { cell: Cell } {
  return row.placed === true && row.cell !== null && (row.kind === "thing" || row.kind === "hazard" || row.kind === "puzzle");
}

export type Level = {
  version: 1;
  /** v1 collapsed omitted placement and explicit false. Never promote either in an old save. */
  placementVersion?: 2;
  /** The level's own location record (a child location of the mine, or of the level above). */
  locationId: string;
  /** Where the level hangs: the mine's entrance or the level above. */
  parentLocationId: string | null;
  name: string;
  depth: number;
  grid: { cols: number; rows: number; feetPerCell: number };
  /** The reason for the shape (4a (iii)): «galleries off a main drift», «a crypt is a plan». */
  reason: string;
  /** «whole» — the graph is the whole dungeon; «growing» — the rest as they go (the dial, Part 2 item 4). */
  dial: "whole" | "growing";
  ambient: "bright" | "dim" | "dark";
  nodes: LevelNode[];
  links: LevelLink[];
  exits: LevelExit[];
  promises: LevelPromise[];
  areas: Area[];
  doors: Door[];
  lights: LightSource[];
  /** The battle map's features, on the level's grid (cover, difficult, elevation, burning, a wall inside a room). */
  features: Feature[];
  contents: Content[];
  /** The node the party arrives in from above (the entrance). */
  entrance: string | null;
  revision: number;
};

export const MAX_GRID = 60;
export const KEY = /^[a-z0-9][a-z0-9_-]{0,59}$/;
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const int = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : fallback);
const key = (v: unknown) => (typeof v === "string" && KEY.test(v) ? v : null);
const oneOf = <T extends string>(list: readonly T[], v: unknown, fallback: T): T => (list.includes(v as T) ? (v as T) : fallback);
export const isCell = (v: unknown): v is Cell => Array.isArray(v) && v.length === 2 && Number.isInteger(v[0]) && Number.isInteger(v[1]) && v[0] >= 0 && v[1] >= 0 && v[0] < MAX_GRID && v[1] < MAX_GRID;
const cells = (v: unknown, max = 400): Cell[] => (Array.isArray(v) ? v.filter(isCell).slice(0, max).map(([x, y]) => [x, y] as Cell) : []);
const rect = (v: unknown): [number, number, number, number] | null => (Array.isArray(v) && v.length === 4 && v.every((n) => Number.isInteger(n)) && v[0] >= 0 && v[1] >= 0 && v[2] > 0 && v[3] > 0
  ? [v[0], v[1], Math.min(v[2], MAX_GRID), Math.min(v[3], MAX_GRID)] : null);

export function parseNode(raw: unknown): LevelNode | null {
  if (!isRecord(raw) || !key(raw.key)) return null;
  const bearing = isRecord(raw.bearing) && BEARINGS.includes(raw.bearing.toward as Bearing) ? { toward: raw.bearing.toward as Bearing, feet: Math.max(0, Math.min(2000, int(raw.bearing.feet, 0))) } : null;
  return { key: raw.key as string, name: str(raw.name, 80) || (raw.key as string), role: str(raw.role, 120), beat: BEATS.includes(raw.beat as Beat) ? (raw.beat as Beat) : null,
    size: oneOf(SIZES, raw.size, "medium"), bearing, landmark: raw.landmark === true, note: str(raw.note, 600) };
}
export function parseLink(raw: unknown): LevelLink | null {
  if (!isRecord(raw) || !key(raw.key) || !key(raw.from) || !key(raw.to)) return null;
  const kind = oneOf(LINK_KINDS, raw.kind, "passage");
  const door = DOOR_STATES.includes(raw.door as DoorState) ? (raw.door as DoorState) : kind === "door" ? "closed" : kind === "secret" ? "secret" : null;
  return { key: raw.key as string, from: raw.from as string, to: raw.to as string, kind, door, shortcut: raw.shortcut === true, note: str(raw.note, 300) };
}
export function parseExit(raw: unknown): LevelExit | null {
  if (!isRecord(raw) || !key(raw.key) || !key(raw.node) || typeof raw.toLocationId !== "string" || !raw.toLocationId) return null;
  return { key: raw.key as string, node: raw.node as string, kind: oneOf(["stairs", "shaft", "chimney", "way-out"] as const, raw.kind, "stairs"),
    direction: raw.direction === "up" ? "up" : "down", toLocationId: String(raw.toLocationId).slice(0, 80), label: str(raw.label, 80),
    cell: isCell(raw.cell) ? [raw.cell[0], raw.cell[1]] : null, arrival: isCell(raw.arrival) ? [raw.arrival[0], raw.arrival[1]] : null };
}
export function parseArea(raw: unknown): Area | null {
  if (!isRecord(raw) || !key(raw.key)) return null;
  const rects = Array.isArray(raw.rects) ? raw.rects.map(rect).filter((row): row is [number, number, number, number] => row !== null).slice(0, 12) : [];
  const loose = cells(raw.cells);
  if (!rects.length && !loose.length) return null;
  return { key: raw.key as string, kind: raw.kind === "passage" ? "passage" : "room", node: key(raw.node), link: key(raw.link), rects, cells: loose, water: cells(raw.water), rubble: cells(raw.rubble), label: str(raw.label, 80) };
}
export function parseDoor(raw: unknown): Door | null {
  if (!isRecord(raw) || !key(raw.key) || !isCell(raw.cell) || !Array.isArray(raw.between) || raw.between.length !== 2 || !key(raw.between[0]) || !key(raw.between[1])) return null;
  return { key: raw.key as string, cell: [raw.cell[0], raw.cell[1]], state: oneOf(DOOR_STATES, raw.state, "closed"), between: [raw.between[0] as string, raw.between[1] as string],
    link: key(raw.link), label: str(raw.label, 80), dc: typeof raw.dc === "number" && raw.dc > 0 ? Math.min(40, Math.round(raw.dc)) : null };
}
export function parseLight(raw: unknown): LightSource | null {
  if (!isRecord(raw) || !key(raw.key) || !isCell(raw.cell)) return null;
  const kind = oneOf(LIGHT_KINDS, raw.kind, "other");
  const radius = Math.max(0, Math.min(120, int(raw.radiusFeet, LIGHT_REACH[kind][0])));
  return { key: raw.key as string, cell: [raw.cell[0], raw.cell[1]], kind, radiusFeet: radius, dimRadiusFeet: Math.max(radius, Math.min(240, int(raw.dimRadiusFeet, LIGHT_REACH[kind][1]))),
    lit: raw.lit !== false, label: str(raw.label, 80) };
}
export function parseContent(raw: unknown, placementVersion: 1 | 2 = 2): Content | null {
  if (!isRecord(raw) || !key(raw.key) || !key(raw.node)) return null;
  const hp = isRecord(raw.hp) && typeof raw.hp.current === "number" && typeof raw.hp.max === "number" ? { current: Math.round(raw.hp.current), max: Math.max(1, Math.round(raw.hp.max)) } : null;
  return { key: raw.key as string, node: raw.node as string, kind: oneOf(["foe", "thing", "hazard", "puzzle", "person"] as const, raw.kind, "thing"), name: str(raw.name, 80) || (raw.key as string),
    cell: isCell(raw.cell) ? [raw.cell[0], raw.cell[1]] : null, placed: raw.placed === true ||
      (placementVersion === 2 && raw.placed === undefined && raw.kind === "thing" && isCell(raw.cell)), hp, ac: typeof raw.ac === "number" ? Math.round(raw.ac) : null, note: str(raw.note, 400) };
}
const list = <T>(v: unknown, parse: (row: unknown) => T | null, max: number): T[] => (Array.isArray(v) ? v.map(parse).filter((row): row is T => row !== null).slice(0, max) : []);

/** A stored level, read leniently (an unreadable row is no level). */
export function parseLevel(raw: unknown): Level | null {
  if (!isRecord(raw) || typeof raw.locationId !== "string" || !raw.locationId) return null;
  const grid = isRecord(raw.grid) ? raw.grid : {};
  return {
    version: 1, placementVersion: 2, locationId: raw.locationId, parentLocationId: typeof raw.parentLocationId === "string" ? raw.parentLocationId : null,
    name: str(raw.name, 80), depth: Math.max(1, int(raw.depth, 1)),
    grid: { cols: Math.min(MAX_GRID, Math.max(4, int(grid.cols, 40))), rows: Math.min(MAX_GRID, Math.max(4, int(grid.rows, 40))), feetPerCell: 5 },
    reason: str(raw.reason, 240), dial: raw.dial === "whole" ? "whole" : "growing", ambient: oneOf(["bright", "dim", "dark"] as const, raw.ambient, "dark"),
    nodes: list(raw.nodes, parseNode, 40), links: list(raw.links, parseLink, 80), exits: list(raw.exits, parseExit, 12), promises: list(raw.promises, parsePromise, 60),
    areas: list(raw.areas, parseArea, 120), doors: list(raw.doors, parseDoor, 80), lights: list(raw.lights, parseLight, 40),
    features: list(raw.features, parseFeature, 120), contents: list(raw.contents, (row) => parseContent(row, raw.placementVersion === 2 ? 2 : 1), 120),
    entrance: key(raw.entrance), revision: Math.max(0, int(raw.revision, 0)),
  };
}
function parsePromise(raw: unknown): LevelPromise | null {
  if (!isRecord(raw) || !key(raw.key) || !key(raw.node) || !str(raw.text, 300)) return null;
  return { key: raw.key as string, node: raw.node as string, text: str(raw.text, 300), turn: typeof raw.turn === "number" ? Math.round(raw.turn) : null };
}
export const levelJson = (level: Level) => structuredClone(level) as unknown as Record<string, unknown>;

/** An empty level for a location: no graph yet (the DM lays it at the first step down). */
export function emptyLevel(input: { locationId: string; parentLocationId: string | null; name: string; depth: number; cols?: number; rows?: number }): Level {
  return { version: 1, placementVersion: 2, locationId: input.locationId, parentLocationId: input.parentLocationId, name: input.name, depth: input.depth,
    grid: { cols: Math.min(MAX_GRID, input.cols ?? 40), rows: Math.min(MAX_GRID, input.rows ?? 40), feetPerCell: 5 }, reason: "", dial: "growing", ambient: "dark",
    nodes: [], links: [], exits: [], promises: [], areas: [], doors: [], lights: [], features: [], contents: [], entrance: null, revision: 0 };
}

/** The cells of an area (rectangles and loose cells, once each), inside the grid. */
export function areaCells(area: Pick<Area, "rects" | "cells">, grid: { cols: number; rows: number }): Cell[] {
  const seen = new Set<number>(), out: Cell[] = [];
  const push = (x: number, y: number) => { if (x < 0 || y < 0 || x >= grid.cols || y >= grid.rows) return; const k = y * grid.cols + x; if (!seen.has(k)) { seen.add(k); out.push([x, y]); } };
  for (const [x0, y0, w, h] of area.rects) for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) push(x, y);
  for (const [x, y] of area.cells) push(x, y);
  return out;
}
/** The nodes that have geometry on the grid (a room laid on arrival). */
export const laidNodes = (level: Pick<Level, "areas">) => new Set(level.areas.filter((row) => row.kind === "room" && row.node).map((row) => row.node!));
export type { Cover, FeatureKind };
