// VIEWS_1 Part 1: the place seen from above — the Map tab. The same composition the sketch is drawn from (ENGINE_2D_3C:
// `composeScene` → `cells`, `props`, `figures`), laid flat on the fight's grid: the floor rows of the composition are the
// grid's rows (one cell for one cell, 5 ft each), the back of the place is the grid's first row (its wall, with the
// openings that stand in it), the side walls stay where the composition puts them. Each thing stands on the cells its
// footprint takes in the composition, so the stack is where the stack is in the sketch (and in the painting made over it);
// the people stand on their composition cells. Everyone present has a token — the hero, the companions, the NPCs — and
// one the sheet does not place is set on the nearest free floor cell (the party by the front, others by the back).
// The same cells give each token's point on the painting (the Scene tab's tokens), so the two views agree by construction.
// Pure: the scene state and who is present in, the grid state, the tokens and the hotspots' cells out.
import type { EngineSceneState } from "../live2d/engine/scene-state.ts";
import { engineBattleState, engineHash, type EngineBattleState, type EngineLanguage, type EngineTheme } from "../live2d/engine/battle-state.ts";
import type { Feature, Field } from "../live2d/battle/contracts.ts";
import { FEATURE_SHAPES, type FeatureShape } from "../live2d/contracts.ts";
import { CELL, composeScene, PROP, shapeBox, STATE_CODE, type ComposedProp, type ComposedScene } from "./scene-compose.ts";
import { themeOf } from "./themes.ts";

/** Someone present at the place, from the records (the hero, a companion, an NPC the turn names as present). */
/** MAPS_2 Part 2 item 7: the discs on the place from above are 40 px; in the Story rail's small copy (`compact`) they
 * follow the cell, between 22 and 40 px, so a face still reads. */
export const PLACE_DISC_PX = 40;
export const placeDiscPx = (compact: boolean) => (cell: number) => (compact ? Math.max(22, Math.min(PLACE_DISC_PX, cell * 1.1)) : PLACE_DISC_PX);

export type PresentPerson = { entityId: string; name: string; side: "party" | "other"; hero: boolean; portrait: string | null;
  /** FIX_FROM_FLAGS_1 Part 2 (flag 1b): a cut-out of the person's painted figure (a keyed token, cut by the app), drawn
   * standing on the painting and the maps; absent — the ring with the face, or the initials. */
  cutout?: string | null };
/** A token on the top-down: its cell on the grid, its point on the painting (0..1), who it is. */
export type PlaceToken = {
  ref: string; entityId: string | null; name: string; initials: string; side: "party" | "other"; hero: boolean;
  x: number; y: number; point: { x: number; y: number }; hotspot: string | null; portrait: string | null; cutout?: string | null;
  /** Where the token stands: `sheet` — the composition placed them (their hotspot or the thing they stand at); `free` —
   * present but not placed by the sheet: the nearest free floor cell. */
  placedBy: "sheet" | "free";
};
/** A hotspot of the scene on the grid: the cells a click on it takes, and its words (the scene's own intent). */
export type PlaceHotspot = { key: string; label: string; kind: string; intent: string; cells: [number, number][] };
export type PlaceTopDown = {
  /** The grid the fight's top-down renderer draws: the floor, the walls, the things — no tokens (they are discs over it). */
  state: EngineBattleState;
  tokens: PlaceToken[];
  hotspots: PlaceHotspot[];
  /** Names of things that stand in a wall (the openings), drawn as labels beside their cells. */
  labels: { key: string; text: string; cells: [number, number][] }[];
  /** The composition's back rows (a composition row r is grid row r - backRows + 1). */
  backRows: number;
  /** Changes with anything drawn: the grid, the tokens, the hotspots. */
  key: string;
};

const SHAPE_NAME = (code: number): FeatureShape | null => (code > 0 ? FEATURE_SHAPES[code - 1] ?? null : null);
/** What a thing is on the grid: walls and towers block; water and pits are hard going; stairs and bridges are raised;
 * the rest is cover (a table, a crate, a cart — half; a tree, a well, a hearth — three quarters). */
function featureKindOf(shape: FeatureShape | null): { kind: Feature["kind"]; cover?: Feature["cover"] } {
  switch (shape) {
    case "wall": case "tower": return { kind: "wall" };
    case "ford": case "pit": return { kind: "difficult" };
    case "stairs": case "bridge": return { kind: "elevation" };
    case "tree": case "well": case "hearth": case "altar": return { kind: "cover", cover: "three-quarters" };
    default: return { kind: "cover", cover: "half" };
  }
}
const OPENINGS = new Set<number>([PROP.backOpening, PROP.leftOpening, PROP.rightOpening, PROP.frontOpening, PROP.waymark]);

/** The cells a composed thing takes on the floor (composition coordinates): a shape's footprint, a plain thing's box, an
 * opening's gap. A thing that hangs (a chandelier inside) takes none. */
export function footprintOf(prop: ComposedProp, composed: Pick<ComposedScene, "layout">): [number, number][] {
  const cells: [number, number][] = [];
  const box = (x: number, y: number, w: number, h: number) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) cells.push([x + i, y + j]); };
  if (OPENINGS.has(prop.type)) { box(prop.x, prop.type === PROP.backOpening ? prop.y + prop.h - 1 : prop.y, prop.w, prop.type === PROP.backOpening ? 1 : prop.h); return cells; }
  const shape = SHAPE_NAME(prop.shape);
  if (shape) {
    const foot = shapeBox(shape, prop.type === PROP.feature, composed.layout).foot;
    if (foot > 0) box(prop.x, prop.y + prop.h - foot, prop.w, foot);
    return cells;
  }
  box(prop.x, prop.y, prop.w, prop.h);
  return cells;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const DOWN_THE_LIST = (a: { y: number; x: number }, b: { y: number; x: number }) => a.y - b.y || a.x - b.x;

export function placeTopDown(input: { scene: EngineSceneState; present?: readonly PresentPerson[]; language?: EngineLanguage }): PlaceTopDown {
  const { scene } = input;
  const theme = themeOf(scene.placeKind);
  const composed = composeScene(scene, theme);
  const { cols, rows: sceneRows, backRows: back, layout } = composed;
  const rows = sceneRows - back + 1;
  /** A composition row on the grid: the back of the place is row 0, the floor follows it. */
  const rowOf = (y: number) => clamp(y - back + 1, 0, rows - 1);
  const walled = layout === "inside" || layout === "court";
  const backIsWall = layout !== "open";
  const features: Feature[] = [];
  const labels: PlaceTopDown["labels"] = [];
  const thingCells = new Map<string, [number, number][]>();
  const blocked = new Set<string>();
  const gaps = new Set<string>();
  const kindOfCell = (x: number, y: number) => composed.cells[(y * cols + x) * 4];

  for (const prop of composed.props) {
    const cells = footprintOf(prop, composed).map(([x, y]) => [x, rowOf(y)] as [number, number]);
    const unique = [...new Map(cells.map((row) => [`${row[0]},${row[1]}`, row])).values()];
    if (prop.hotspot) thingCells.set(prop.hotspot, unique);
    if (OPENINGS.has(prop.type)) {
      for (const [x, y] of unique) gaps.add(`${x},${y}`);
      if (unique.length) labels.push({ key: prop.key, text: prop.label, cells: unique });
      continue;
    }
    if (!unique.length) continue; // hangs: above the floor, no footprint
    const kind = featureKindOf(SHAPE_NAME(prop.shape));
    features.push({ key: `thing-${prop.key}`, kind: kind.kind, label: prop.label, cells: unique, ...(kind.cover ? { cover: kind.cover } : {}) });
    for (const [x, y] of unique) blocked.add(`${x},${y}`);
    if (prop.state === STATE_CODE.burning) features.push({ key: `fire-${prop.key}`, kind: "burning", label: "", cells: unique, radiusFeet: 10 });
    else if (prop.state === STATE_CODE.lit) {
      const [cx, cy] = unique[Math.floor(unique.length / 2)];
      features.push({ key: `light-${prop.key}`, kind: "light", label: "", cells: [[cx, cy]], radiusFeet: prop.type === PROP.feature ? 25 : 20 });
    }
  }
  // the back of the place (row 0) and the side walls of a room or a court; the openings stand in them as gaps
  const wall: [number, number][] = [];
  if (backIsWall) for (let x = 0; x < cols; x++) if (!gaps.has(`${x},0`)) wall.push([x, 0]);
  if (walled) for (let y = 1; y < rows; y++) for (const x of [0, cols - 1]) {
    const sceneY = y + back - 1;
    if (kindOfCell(x, sceneY) === CELL.wallTop && !gaps.has(`${x},${y}`)) wall.push([x, y]);
  }
  if (wall.length) features.unshift({ key: "walls", kind: "wall", label: "", cells: wall });
  for (const [x, y] of wall) blocked.add(`${x},${y}`);
  // a ford's stream runs across the floor
  if (composed.stream) {
    const water: [number, number][] = [];
    for (let y = Math.floor(composed.stream.row - composed.stream.half); y <= Math.floor(composed.stream.row + composed.stream.half); y++) {
      if (y < back || y >= sceneRows) continue;
      for (let x = 0; x < cols; x++) if (!blocked.has(`${x},${rowOf(y)}`)) water.push([x, rowOf(y)]);
    }
    if (water.length) features.push({ key: "stream", kind: "difficult", label: "", cells: water });
  }

  // ---- the people ----
  const taken = new Set<string>(blocked);
  const tokens: PlaceToken[] = [];
  const present = input.present ?? [];
  const byEntity = new Map(present.map((row) => [row.entityId, row]));
  const pointOf = (x: number, y: number, hotspot: string | null) => {
    const own = hotspot ? scene.hotspots.find((row) => row.key === hotspot) : undefined;
    return own ? { x: own.x, y: own.y } : { x: Math.round(((x + 0.5) / cols) * 1e4) / 1e4, y: Math.round(((y - 1 + back + 0.5) / sceneRows) * 1e4) / 1e4 };
  };
  const initialsOf = (name: string) => (name.trim()[0] ?? "?").toLocaleUpperCase();
  for (const figure of composed.figures) {
    const person = scene.people.find((row) => row.name === figure.name && (row.poiKey ?? null) === figure.hotspot) ?? null;
    const entityId = person?.entityId ?? null;
    const record = entityId ? byEntity.get(entityId) : undefined;
    const x = figure.x, y = rowOf(figure.y);
    taken.add(`${x},${y}`);
    tokens.push({ ref: entityId ?? figure.key, entityId, name: record?.name ?? figure.name, initials: initialsOf(record?.name ?? figure.name), side: record?.side ?? (figure.side === 0 ? "party" : "other"),
      hero: record?.hero ?? false, x, y, point: pointOf(x, y, figure.hotspot), hotspot: figure.hotspot, portrait: record?.portrait ?? null, cutout: record?.cutout ?? null, placedBy: "sheet" });
  }
  // the present the sheet does not place: the nearest free floor cell — the party from the front middle, others from the back
  const free = (x: number, y: number) => x >= (walled ? 1 : 0) && x <= cols - 1 - (walled ? 1 : 0) && y >= 1 && y < rows && !taken.has(`${x},${y}`) && !gaps.has(`${x},${y}`);
  const nearest = (x0: number, y0: number) => {
    for (let r = 0; r <= Math.max(cols, rows); r++) {
      const ring: { x: number; y: number }[] = [];
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r && free(x0 + dx, y0 + dy)) ring.push({ x: x0 + dx, y: y0 + dy });
      if (ring.length) return ring.sort((a, b) => Math.abs(a.y - y0) - Math.abs(b.y - y0) || Math.abs(a.x - x0) - Math.abs(b.x - x0) || DOWN_THE_LIST(a, b))[0];
    }
    return null;
  };
  const placed = new Set(tokens.flatMap((row) => (row.entityId ? [row.entityId] : [])));
  const order = [...present].sort((a, b) => Number(b.hero) - Number(a.hero) || Number(b.side === "party") - Number(a.side === "party"));
  const heroToken = () => tokens.find((row) => row.hero) ?? tokens.find((row) => row.side === "party") ?? null;
  for (const person of order) {
    if (placed.has(person.entityId)) continue;
    const near = person.side === "party" ? heroToken() : null;
    const spot = near ? nearest(near.x, near.y) : person.side === "party" ? nearest(Math.floor(cols / 2), rows - 2) : nearest(Math.floor(cols / 2), Math.min(rows - 1, 2));
    if (!spot) continue;
    taken.add(`${spot.x},${spot.y}`);
    placed.add(person.entityId);
    tokens.push({ ref: person.entityId, entityId: person.entityId, name: person.name, initials: initialsOf(person.name), side: person.side, hero: person.hero,
      x: spot.x, y: spot.y, point: pointOf(spot.x, spot.y, null), hotspot: null, portrait: person.portrait, cutout: person.cutout ?? null, placedBy: "free" });
  }

  // ---- the hotspots: a thing's cells, a person's cell, else the cell under its point ----
  const hotspots: PlaceHotspot[] = scene.hotspots.map((row) => {
    const own = thingCells.get(row.key);
    const token = tokens.find((item) => item.hotspot === row.key);
    const cells: [number, number][] = own?.length ? own : token ? [[token.x, token.y]]
      : [[clamp(Math.floor(row.x * cols), 0, cols - 1), rowOf(Math.floor(row.y * sceneRows))]];
    return { key: row.key, label: row.label, kind: row.kind, intent: row.intent, cells };
  });

  const field: Field = {
    grid: { cols, rows, feetPerCell: 5 }, locationId: null, features,
    ambient: scene.timeOfDay === "night" ? "dim" : "bright",
    activeParticipantId: null, turnInRound: 0, opening: null, rules: false, pendingReaction: null, log: [],
  };
  const battleTheme: EngineTheme = { ground: theme.ground, cover: theme.cover, difficult: theme.difficult, wall: theme.wall, elevation: theme.elevation };
  const state = engineBattleState({ title: scene.title, round: 0, field, fighters: [], heroId: null, activeId: null, hp: () => null, language: input.language ?? scene.language, theme: battleTheme });
  const key = engineHash(JSON.stringify([state.key, tokens, hotspots.map((row) => [row.key, row.cells])]));
  return { state, tokens, hotspots, labels, backRows: back, key };
}

/** FIX_FROM_FLAGS_1 Part 2 (flag 6): the band of the place's painting that lies under the top-down grid. The painting was
 * made over the sketch of this very composition (ENGINE_2D_3A/3C), whose 20 × 12 cells cover the picture evenly, and the
 * grid's row r is the composition's row r + backRows − 1 (`placeTopDown`'s rowOf; `pointOf` reads the same cells): so the
 * grid sits over the painting from that row's top edge down to the picture's foot, cell for cell. Fractions of the
 * picture's height. */
export function paintingBand(place: Pick<PlaceTopDown, "backRows" | "state">): { y0: number; y1: number } {
  const sceneRows = place.state.grid.rows + place.backRows - 1;
  const first = Math.max(0, place.backRows - 1);
  return { y0: sceneRows > 0 ? first / sceneRows : 0, y1: 1 };
}
