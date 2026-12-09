// WORLD_1 Part 2: the world sheet — the continent behind the game as one record. One grid (96 × 54 cells, a cell about
// a day's ride) is the ground truth; realms, roads, faiths, danger and «what is known» are lenses over it (lenses.ts).
// The DM model writes a DRAFT on a coarser grid (48 × 27, easier to keep straight); the server doubles it, routes the
// rivers and roads on it, checks it for consistency only (validate.ts) and stores the sheet. Nothing here judges taste:
// the sheet is the DM's design. Pure; no server imports.

export const WORLD_GRID = { cols: 96, rows: 54 } as const;
/** The grid the model draws on; the sheet's grid is this × DRAFT_SCALE. */
export const DRAFT_GRID = { cols: 48, rows: 27 } as const;
export const DRAFT_SCALE = 2;

export type WorldTerrain = "sea" | "lake" | "plain" | "hills" | "mountain" | "forest" | "desert" | "marsh";
/** One character per cell in the grid's rows. */
export const TERRAIN_CHARS: Record<string, WorldTerrain> = { "~": "sea", o: "lake", ".": "plain", n: "hills", "^": "mountain", f: "forest", d: "desert", m: "marsh" };
export const TERRAIN_CHAR: Record<WorldTerrain, string> = { sea: "~", lake: "o", plain: ".", hills: "n", mountain: "^", forest: "f", desert: "d", marsh: "m" };
export const TERRAIN_LEGEND = "~ sea · o lake · . plain · n hills · ^ mountain · f forest · d desert · m marsh";
/** Height rank for «a river runs downhill»: water 0, lowland 1, hills 2, mountain 3. */
export const TERRAIN_RANK: Record<WorldTerrain, number> = { sea: 0, lake: 0, plain: 1, forest: 1, desert: 1, marsh: 1, hills: 2, mountain: 3 };
export const isWater = (terrain: WorldTerrain) => terrain === "sea" || terrain === "lake";
/** Realm ids are single letters on the realm map; "." is land no realm holds. */
export const REALM_IDS = ["A", "B", "C", "D", "E", "F", "G"] as const;
export const WILD = ".";

export type WorldCell = { c: number; r: number };
/** Where a thing on the sheet came from: the owner's sources (through the World Library pack) or the model. */
export type WorldOrigin = "pack" | "invented";
export type WorldPeril = "calm" | "uneasy" | "dangerous";

export type WorldRealm = {
  id: string; name: string; capital: string; people: string; faith: string; living: string; knownFor: string;
  /** DM-side: never in the public projection (public.ts). */
  fears: string;
  peril: WorldPeril; origin: WorldOrigin;
};
export type WorldPlaceKind = "capital" | "town" | "site";
export type WorldPlace = {
  id: string; name: string; kind: WorldPlaceKind; realmId: string | null; cell: WorldCell; line: string;
  /** «Everyone knows» of it (drawn as known) or it is only rumoured (drawn fainter, under fog). */
  known: boolean; origin: WorldOrigin;
};
export type WorldRiver = { name: string; path: WorldCell[]; origin: WorldOrigin };
export type WorldRoad = { from: string; to: string; name: string; sea: boolean; path: WorldCell[] };
export type WorldPower = { name: string; domain: string; text: string; origin: WorldOrigin };
export type WorldLegend = { title: string; text: string; realmId: string | null; origin: WorldOrigin };
export type WorldParty = {
  /** The place the party stands in (the opening's village) and the region it sits in. */
  place: string; region: string; cell: WorldCell; realmId: string;
  /** The region's box on the world grid (the region map's 5 : 3 frame, a few days' ride across). */
  box: { c: number; r: number; w: number; h: number };
  /** What lies a day's ride in each direction. */
  around: { north: string; east: string; south: string; west: string };
};
/** Two sources disagree; the owner sees it — the sheet never settles it silently. `used`: the value drawn meanwhile
 * (the higher-priority source's), `others`: what the other sources say. */
export type WorldDispute = { subject: string; field: string; used: string; others: string[]; contradictionId: string | null };
export type WorldCoverage = { landCells: number; realmCells: number; wildCells: number; realms: number; realmsWithCapital: number; capitalsWithRoad: number; places: number; placesInRealm: number; rivers: number };
export type WorldSheet = {
  version: 1;
  name: string;
  /** Two or three sentences any inhabitant could say about the continent. */
  summary: string;
  language: "en" | "ru";
  /** Seeds the renderer's invented texture (never the geography — that is the grid). */
  seed: string;
  grid: { cols: number; rows: number; terrain: string[]; realms: string[] };
  realms: WorldRealm[];
  places: WorldPlace[];
  rivers: WorldRiver[];
  roads: WorldRoad[];
  powers: WorldPower[];
  legends: WorldLegend[];
  party: WorldParty;
  disputes: WorldDispute[];
  coverage: WorldCoverage;
  /** What the server moved to make the draft consistent (a mark off the water's edge, a realm letter off the sea). */
  settled: string[];
  source: { kind: "words" | "pack" | "synthetic"; packVersionIds: string[]; model: string | null };
};

/** What the model writes (and the stand-in generator, synthetic.ts): the same things on the 48 × 27 draft grid. */
export type WorldDraft = {
  name: string; summary: string;
  terrain: string[]; realmMap: string[];
  realms: { id: string; name: string; capital: string; people: string; faith: string; living: string; knownFor: string; fears: string; peril: string }[];
  places: { name: string; kind: string; realm: string | null; at: [number, number]; line: string; known: boolean }[];
  rivers: { name: string; course: [number, number][] }[];
  roads: { from: string; to: string; name: string }[];
  powers: { name: string; domain: string; text: string }[];
  legends: { title: string; text: string; realm: string | null }[];
  party: { place: string; region: string; at: [number, number]; north: string; east: string; south: string; west: string };
};

export const inGrid = (cell: WorldCell, grid: { cols: number; rows: number }) => Number.isInteger(cell.c) && Number.isInteger(cell.r) && cell.c >= 0 && cell.r >= 0 && cell.c < grid.cols && cell.r < grid.rows;
export const terrainAt = (grid: { terrain: readonly string[] }, cell: WorldCell): WorldTerrain => TERRAIN_CHARS[grid.terrain[cell.r]?.[cell.c] ?? "~"] ?? "sea";
export const realmAt = (grid: { realms: readonly string[] }, cell: WorldCell): string => grid.realms[cell.r]?.[cell.c] ?? WILD;
export const cellKey = (cell: WorldCell) => `${cell.c},${cell.r}`;
export const sameCell = (a: WorldCell, b: WorldCell) => a.c === b.c && a.r === b.r;
export const NEIGHBOURS: readonly WorldCell[] = [{ c: 1, r: 0 }, { c: -1, r: 0 }, { c: 0, r: 1 }, { c: 0, r: -1 }, { c: 1, r: 1 }, { c: 1, r: -1 }, { c: -1, r: 1 }, { c: -1, r: -1 }];
export const neighbours = (cell: WorldCell, grid: { cols: number; rows: number }) => NEIGHBOURS.map((d) => ({ c: cell.c + d.c, r: cell.r + d.r })).filter((next) => inGrid(next, grid));
/** A stable id for a place from its name (the sheet's own key; a Location record links by name). */
export const placeId = (name: string) => `wp_${name.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_+|_+$/g, "").slice(0, 48)}`;
/** FNV-1a, as the engine seeds its land (region-state.ts landSeed). */
export function hashOf(text: string): number { let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
/** The region's box round the party's cell: 5 × 3 cells (the region map's frame), kept inside the grid. */
export function regionBox(cell: WorldCell, grid: { cols: number; rows: number } = WORLD_GRID): WorldParty["box"] {
  const w = 5, h = 3;
  return { c: Math.max(0, Math.min(grid.cols - w, cell.c - 2)), r: Math.max(0, Math.min(grid.rows - h, cell.r - 1)), w, h };
}

const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const pair = (value: unknown): [number, number] => (Array.isArray(value) && value.length >= 2 ? [Math.round(Number(value[0])), Math.round(Number(value[1]))] : [NaN, NaN]);
const list = (value: unknown, max: number): unknown[] => (Array.isArray(value) ? value.slice(0, max) : []);

/** Reads a draft out of whatever the model returned: shape and sizes only (strings clipped, lists capped) — whether the
 * draft is consistent is validate.ts's question. Null when it is not an object with the two maps. */
export function parseDraft(value: unknown): WorldDraft | null {
  if (!isObject(value) || !Array.isArray(value.terrain) || !Array.isArray(value.realmMap)) return null;
  const party = isObject(value.party) ? value.party : {};
  return {
    name: text(value.name, 80), summary: text(value.summary, 600),
    terrain: list(value.terrain, 60).map((row) => (typeof row === "string" ? row : "")),
    realmMap: list(value.realmMap, 60).map((row) => (typeof row === "string" ? row : "")),
    realms: list(value.realms, 9).filter(isObject).map((row) => ({ id: text(row.id, 2).toUpperCase(), name: text(row.name, 80), capital: text(row.capital, 80), people: text(row.people, 240),
      faith: text(row.faith, 240), living: text(row.living, 240), knownFor: text(row.knownFor, 240), fears: text(row.fears, 240), peril: text(row.peril, 12).toLowerCase() })),
    places: list(value.places, 40).filter(isObject).map((row) => ({ name: text(row.name, 80), kind: text(row.kind, 12).toLowerCase(), realm: typeof row.realm === "string" && row.realm.trim() ? text(row.realm, 2).toUpperCase() : null,
      at: pair(row.at), line: text(row.line, 240), known: row.known !== false })),
    rivers: list(value.rivers, 12).filter(isObject).map((row) => ({ name: text(row.name, 80), course: list(row.course, 24).map(pair) })),
    roads: list(value.roads, 24).filter(isObject).map((row) => ({ from: text(row.from, 80), to: text(row.to, 80), name: text(row.name, 80) })),
    powers: list(value.powers, 9).filter(isObject).map((row) => ({ name: text(row.name, 80), domain: text(row.domain, 160), text: text(row.text, 700) })),
    legends: list(value.legends, 6).filter(isObject).map((row) => ({ title: text(row.title, 120), text: text(row.text, 700), realm: typeof row.realm === "string" && row.realm.trim() ? text(row.realm, 2).toUpperCase() : null })),
    party: { place: text(party.place, 80), region: text(party.region, 80), at: pair(party.at), north: text(party.north, 200), east: text(party.east, 200), south: text(party.south, 200), west: text(party.west, 200) },
  };
}

/** A stored sheet read back: the fields the code relies on are present and the grid is whole; null otherwise. */
export function parseSheet(value: unknown): WorldSheet | null {
  if (!isObject(value) || value.version !== 1 || !isObject(value.grid) || !isObject(value.party)) return null;
  const grid = value.grid as WorldSheet["grid"];
  if (grid.cols !== WORLD_GRID.cols || grid.rows !== WORLD_GRID.rows || !Array.isArray(grid.terrain) || !Array.isArray(grid.realms)) return null;
  if (grid.terrain.length !== grid.rows || grid.realms.length !== grid.rows || [...grid.terrain, ...grid.realms].some((row) => typeof row !== "string" || row.length !== grid.cols)) return null;
  for (const key of ["realms", "places", "rivers", "roads", "powers", "legends", "disputes", "settled"] as const) if (!Array.isArray(value[key])) return null;
  return value as unknown as WorldSheet;
}
