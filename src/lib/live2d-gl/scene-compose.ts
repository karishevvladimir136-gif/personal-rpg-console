// ENGINE_2D_1 Part 2(b): the place composed from the contract alone — no picture.
// A grid of 20 × 12 cells (16 art pixels a cell): the back of the place and its
// sides by the theme's layout (walls inside, a rock face or house fronts under a
// sky, open moor to the horizon), the features laid out from their kinds where
// their hotspots sit (an entrance or exit at the nearest edge, an object on its
// cell, a larger feature on four), the people as small figures at their own
// hotspot or at the feature they stand at, light sources where the records say a
// thing is lit or burning. Pure and deterministic: the same state, the same place.
// A feature with no hotspot on screen is not placed (the page lists it).
import type { EngineSceneState } from "../live2d/engine/scene-state.ts";
import { FEATURE_SHAPES, type FeatureShape, type FeatureState } from "../live2d/contracts.ts";
import { weaponCode } from "./figures.ts";
import type { PlaceTheme, SceneLayout } from "./themes.ts";

export const SCENE_COLS = 20;
export const SCENE_ROWS = 12;
/** R of a cell texel: what the cell is. */
export const CELL = { floor: 0, wallFace: 1, wallTop: 2, sky: 3, horizon: 4, rockFace: 5, roof: 6, houseWall: 7 } as const;
export const PROP = { backOpening: 0, leftOpening: 1, rightOpening: 2, frontOpening: 3, object: 4, feature: 5, waymark: 6 } as const;
export const STATE_CODE: Record<FeatureState, number> = { open: 1, closed: 2, lit: 3, unlit: 4, burning: 5, broken: 6 };
export const LAYOUT_CODE: Record<SceneLayout, number> = { inside: 0, court: 1, yard: 2, street: 3, open: 4 };
/** ENGINE_2D_2: the shape code the shader reads: 0 none, else 1 + the word's index in FEATURE_SHAPES. */
export const SHAPE_CODE = Object.fromEntries(FEATURE_SHAPES.map((row, i) => [row, i + 1])) as Record<FeatureShape, number>;
/** ENGINE_2D_2: a shape's footprint on the floor (w × foot cells) and the box it is drawn in above it (w × h cells), for
 * an object (small) and a feature (large). A footprint of 0 rows hangs (a wheel chandelier inside): nothing is taken. */
export type ShapeBox = { w: number; h: number; foot: number };
const SHAPE_BOXES: Record<FeatureShape, [ShapeBox, ShapeBox]> = {
  tower: [{ w: 2, h: 4, foot: 1 }, { w: 2, h: 4, foot: 1 }], wheel: [{ w: 2, h: 2, foot: 1 }, { w: 2, h: 2, foot: 1 }],
  arch: [{ w: 2, h: 2, foot: 1 }, { w: 2, h: 2, foot: 1 }], door: [{ w: 2, h: 2, foot: 1 }, { w: 2, h: 2, foot: 1 }], gate: [{ w: 2, h: 2, foot: 1 }, { w: 3, h: 2, foot: 1 }],
  stairs: [{ w: 2, h: 2, foot: 1 }, { w: 2, h: 3, foot: 1 }], pit: [{ w: 2, h: 1, foot: 1 }, { w: 2, h: 1, foot: 1 }], fire: [{ w: 1, h: 2, foot: 1 }, { w: 2, h: 2, foot: 1 }],
  hearth: [{ w: 2, h: 3, foot: 1 }, { w: 2, h: 3, foot: 1 }], table: [{ w: 1, h: 2, foot: 1 }, { w: 2, h: 2, foot: 1 }], counter: [{ w: 2, h: 2, foot: 1 }, { w: 3, h: 2, foot: 1 }],
  barrel: [{ w: 1, h: 1, foot: 1 }, { w: 2, h: 2, foot: 1 }], crate: [{ w: 1, h: 1, foot: 1 }, { w: 2, h: 2, foot: 1 }], stone: [{ w: 1, h: 1, foot: 1 }, { w: 3, h: 2, foot: 1 }],
  post: [{ w: 1, h: 2, foot: 1 }, { w: 3, h: 2, foot: 1 }], well: [{ w: 2, h: 2, foot: 1 }, { w: 2, h: 2, foot: 1 }], bridge: [{ w: 3, h: 2, foot: 1 }, { w: 4, h: 2, foot: 1 }],
  ford: [{ w: 4, h: 2, foot: 2 }, { w: 4, h: 2, foot: 2 }], tree: [{ w: 2, h: 3, foot: 1 }, { w: 2, h: 3, foot: 1 }], wall: [{ w: 2, h: 2, foot: 1 }, { w: 3, h: 2, foot: 1 }],
  cart: [{ w: 2, h: 2, foot: 1 }, { w: 2, h: 2, foot: 1 }], rack: [{ w: 1, h: 2, foot: 1 }, { w: 2, h: 2, foot: 1 }], altar: [{ w: 2, h: 2, foot: 1 }, { w: 2, h: 2, foot: 1 }],
  bed: [{ w: 2, h: 1, foot: 1 }, { w: 2, h: 1, foot: 1 }],
};
/** Where in its box (0 top … 1 bottom) a lit shape's light sits: a hearth's fire low, a lantern on its post high. */
const LIGHT_AT: Partial<Record<number, number>> = { 9: 0.78, 10: 0.45, 8: 0.5, 2: 0.6, 23: 0.35, 15: 0.15, 1: 0.55, 7: 0.6 };
/** Shapes that stand against the back wall when their hotspot is near it (a hearth, stairs, a door, a rack). */
const WALL_SHAPES = new Set<FeatureShape>(["hearth", "stairs", "door", "arch", "gate", "rack"]);
export function shapeBox(shape: FeatureShape, big: boolean, layout: SceneLayout): ShapeBox {
  if (shape === "wheel" && layout === "inside") return { w: 2, h: 2, foot: 0 };
  return SHAPE_BOXES[shape][big ? 1 : 0];
}

/** A thing of the place: drawn in its box (x, y, w, h in cells); `shape` 0 none or SHAPE_CODE. */
export type ComposedProp = { key: string; label: string; hotspot: string | null; type: number; x: number; y: number; w: number; h: number; state: number; shape: number; seed: number };
export type ComposedFigure = { key: string; name: string; initials: string; hotspot: string | null; x: number; y: number; side: 0 | 1 | 2; weapon: number; seed: number };
/** A light in place units (0..1 of the place's width and height); radius in units of the place's height. */
export type ComposedLight = { x: number; y: number; radius: number; color: [number, number, number]; strength: number; flicker: number };
export type ComposedScene = {
  cols: number; rows: number; backRows: number; layout: SceneLayout;
  /** RGBA per cell: R kind (CELL), G band within the back of the place (0 top), B bit 0 a road, A 0. */
  cells: Uint8Array;
  props: ComposedProp[]; figures: ComposedFigure[]; lights: ComposedLight[];
  /** Features the place has but no hotspot puts on screen: listed by the page, never guessed. */
  unplaced: string[];
  /** ENGINE_2D_2: the stream a ford crosses (its centre row and half width in cells), or null. */
  stream: { row: number; half: number } | null;
};

const BACK_ROWS: Record<SceneLayout, number> = { inside: 3, court: 4, yard: 4, street: 4, open: 4 };
const seedOf = (text: string) => { let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
export const hexRgb = (value: string): [number, number, number] => [1, 3, 5].map((at) => parseInt(value.slice(at, at + 2), 16) / 255) as [number, number, number];
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const FIRE: [number, number, number] = [1, 0.48, 0.16];

/** Which edge an entrance or exit at (x, y) of the place belongs to: the back where the upper third of a place is its
 * back, else the nearest side. */
export function edgeOf(x: number, y: number): "back" | "left" | "right" | "front" {
  const options = [["back", Math.max(0, y - 0.35)], ["left", x], ["right", 1 - x], ["front", 1 - y]] as const;
  return options.reduce((best, row) => (row[1] < best[1] ? row : best))[0];
}

export function composeScene(state: EngineSceneState, theme: PlaceTheme): ComposedScene {
  const cols = SCENE_COLS, rows = SCENE_ROWS, layout = theme.layout, back = BACK_ROWS[layout];
  const walled = layout === "inside" || layout === "court";
  const cells = new Uint8Array(cols * rows * 4);
  const set = (x: number, y: number, kind: number, band = 0) => { const i = (y * cols + x) * 4; cells[i] = kind; cells[i + 1] = band; };
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (layout === "inside") set(x, y, y < back ? CELL.wallFace : CELL.floor, y);
    else if (layout === "court") set(x, y, y === 0 ? CELL.sky : y < back ? CELL.wallFace : CELL.floor, y - 1);
    else if (layout === "yard") set(x, y, y === 0 ? CELL.sky : y < back ? CELL.rockFace : CELL.floor, y - 1);
    else if (layout === "street") set(x, y, y === 0 ? CELL.sky : y === 1 ? CELL.roof : y < back ? CELL.houseWall : CELL.floor, y - 2);
    else set(x, y, y < back - 1 ? CELL.sky : y === back - 1 ? CELL.horizon : CELL.floor, y);
    if (walled && (x === 0 || x === cols - 1) && y >= (layout === "court" ? 1 : 0)) set(x, y, CELL.wallTop, y);
  }
  const road = (x: number, y: number) => { if (x >= 0 && y >= 0 && x < cols && y < rows) cells[(y * cols + x) * 4 + 2] |= 1; };
  const minX = walled ? 1 : 0;
  const taken = new Set<string>();
  const free = (x: number, y: number, w: number, h: number) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (taken.has(`${x + i},${y + j}`) || x + i < minX || x + i > cols - 1 - minX || y + j < back || y + j > rows - 1) return false;
    return true;
  };
  const take = (x: number, y: number, w: number, h: number) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) taken.add(`${x + i},${y + j}`); };
  /** The nearest free spot to (x, y) for a w × h footprint on the floor, rings outward; null when the floor is full. */
  const nearest = (x: number, y: number, w: number, h: number) => {
    for (let r = 0; r <= 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      if (free(x + dx, y + dy, w, h)) return { x: x + dx, y: y + dy };
    }
    return null;
  };
  const hotspotOf = (key: string) => (state.hotspots.some((row) => row.key === key) ? key : null);
  const props: ComposedProp[] = [];
  const unplaced: string[] = [];
  const placed = state.features.filter((row) => {
    if (row.x === null || row.y === null) unplaced.push(row.label);
    return row.x !== null && row.y !== null;
  });
  // The ways in and out first, at their edges; then the larger features; then the objects.
  const order = (kind: string) => (kind === "entrance" || kind === "exit" ? 0 : kind === "feature" ? 1 : 2);
  for (const feature of [...placed].sort((a, b) => order(a.kind) - order(b.kind))) {
    const x = feature.x!, y = feature.y!;
    const base = { key: feature.key, label: feature.label, hotspot: hotspotOf(feature.key), state: feature.state ? STATE_CODE[feature.state] : 0,
      shape: feature.shape ? SHAPE_CODE[feature.shape] : 0, seed: seedOf(feature.key) };
    if (feature.kind === "entrance" || feature.kind === "exit") {
      const edge = edgeOf(x, y);
      if (edge === "back") {
        const cx = clamp(Math.round(x * cols - 1), minX, cols - 2 - minX);
        if (layout === "open") {
          props.push({ ...base, type: PROP.waymark, x: cx, y: back, w: 2, h: 1 });
          for (let i = 0; i < 2; i++) { road(cx + i, back); road(cx + i, back - 1); }
          take(cx, back, 2, 1);
        } else props.push({ ...base, type: PROP.backOpening, x: cx, y: back - 2, w: 2, h: 2 });
      } else if (edge === "front") {
        const cx = clamp(Math.round(x * cols - 1), minX, cols - 2 - minX);
        props.push({ ...base, type: walled ? PROP.frontOpening : PROP.waymark, x: cx, y: rows - 1, w: 2, h: 1 });
        if (!walled) { road(cx, rows - 1); road(cx + 1, rows - 1); }
        take(cx, rows - 1, 2, 1);
      } else {
        const cx = edge === "left" ? 0 : cols - 1;
        const cy = clamp(Math.round(y * rows - 1), back, rows - 2);
        if (walled) props.push({ ...base, type: edge === "left" ? PROP.leftOpening : PROP.rightOpening, x: cx, y: cy, w: 1, h: 2 });
        else { props.push({ ...base, type: PROP.waymark, x: cx, y: cy, w: 1, h: 2 }); road(cx, cy); road(cx, cy + 1); take(cx, cy, 1, 2); }
      }
      continue;
    }
    const big = feature.kind === "feature";
    if (feature.shape) { // ENGINE_2D_2: the shape's own footprint and box
      const box = shapeBox(feature.shape, big, layout);
      if (box.foot === 0) { // hangs: no footprint, drawn where its hotspot is, at most down to the back's lower edge
        props.push({ ...base, type: big ? PROP.feature : PROP.object, x: clamp(Math.round(x * cols - box.w / 2), minX, cols - box.w - minX), y: clamp(Math.round(y * rows - box.h / 2), 0, back - 1), w: box.w, h: box.h });
        continue;
      }
      const row = Math.floor(y * rows) - (box.foot - 1);
      const wantY = WALL_SHAPES.has(feature.shape) && row <= back + 1 ? back : clamp(row, back, rows - box.foot);
      const spot = nearest(clamp(Math.round(x * cols - box.w / 2), minX, cols - box.w - minX), wantY, box.w, box.foot);
      if (!spot) { unplaced.push(feature.label); continue; }
      take(spot.x, spot.y, box.w, box.foot);
      props.push({ ...base, type: big ? PROP.feature : PROP.object, x: spot.x, y: spot.y + box.foot - box.h, w: box.w, h: box.h });
      continue;
    }
    const w = big ? 2 : 1, h = big ? 2 : 1;
    const want = big ? { x: Math.round(x * cols - 1), y: Math.round(y * rows - 1) } : { x: Math.floor(x * cols), y: Math.floor(y * rows) };
    const spot = nearest(clamp(want.x, minX, cols - w - minX), clamp(want.y, back, rows - h), w, h);
    if (!spot) { unplaced.push(feature.label); continue; }
    take(spot.x, spot.y, w, h);
    props.push({ ...base, type: big ? PROP.feature : PROP.object, x: spot.x, y: spot.y, w, h });
  }
  // A road is the place itself: its ways out meet in the middle of the moor.
  if (layout === "open") {
    const ends = props.filter((row) => row.type === PROP.waymark).map((row) => ({ x: row.x + row.w / 2, y: row.y + row.h / 2 }));
    const centre = { x: cols / 2, y: back + 4.5 };
    const lines = ends.length ? ends.map((end) => [end, centre]) : [[{ x: 0, y: centre.y }, { x: cols, y: centre.y }]];
    for (let y = back; y < rows; y++) for (let x = 0; x < cols; x++) {
      const p = { x: x + 0.5, y: y + 0.5 };
      for (const [a, b] of lines) {
        const dx = b.x - a.x, dy = b.y - a.y, t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
        if (Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t)) < 1.05) road(x, y);
      }
    }
  }
  // People: at their own hotspot, else in front of the feature they stand at; never on a prop or another person.
  const figures: ComposedFigure[] = [];
  for (const person of state.people) {
    const prop = person.at ? props.find((row) => row.key === person.at) : undefined;
    const want = person.x !== null && person.y !== null && (person.poiKey || !prop)
      ? { x: Math.floor(person.x * cols), y: Math.floor(person.y * rows) }
      : prop ? { x: prop.x + Math.floor(prop.w / 2), y: prop.y + prop.h } : null;
    if (!want) continue;
    const spot = nearest(clamp(want.x, minX, cols - 1 - minX), clamp(want.y, back, rows - 1), 1, 1);
    if (!spot) continue;
    take(spot.x, spot.y, 1, 1);
    figures.push({ key: person.poiKey ?? `person-${figures.length}`, name: person.name, initials: person.initials, hotspot: person.poiKey, x: spot.x, y: spot.y,
      side: person.side === "party" ? 0 : 2, weapon: weaponCode(person.role), seed: seedOf(person.name) });
  }
  // Light: what the records say is lit or burning, in the colour of the kind's own light.
  const own = theme.lights.find((row) => row.use === "feature") ?? { color: "#ffc870", flicker: 0.2 };
  const lights: ComposedLight[] = props.filter((row) => row.state === STATE_CODE.lit || row.state === STATE_CODE.burning).map((row) => {
    const burning = row.state === STATE_CODE.burning;
    const top = row.type === PROP.backOpening ? row.y + row.h * 0.6 : row.y + (LIGHT_AT[row.shape] ?? 0.3 / row.h) * row.h;
    return { x: (row.x + row.w / 2) / cols, y: top / rows, radius: ((row.type === PROP.feature ? 4.4 : 3.2) + (burning ? 1.6 : 0)) / rows,
      color: burning ? FIRE : hexRgb(own.color), strength: burning ? 1.35 : 1, flicker: burning ? 0.85 : own.flicker };
  });
  // ENGINE_2D_2: a ford lies on a stream across the floor; the things are drawn back to front (the openings in the
  // back first, then by the row their footprint stands on).
  const ford = props.find((row) => row.shape === SHAPE_CODE.ford);
  const stream = ford ? { row: ford.y + ford.h * 0.55, half: 0.8 } : null;
  const baseRow = (row: ComposedProp) => (row.type === PROP.backOpening ? -1 : row.shape === SHAPE_CODE.ford ? row.y : row.y + row.h);
  props.sort((a, b) => baseRow(a) - baseRow(b));
  return { cols, rows, backRows: back, layout, cells, props, figures, lights, unplaced, stream };
}

/** Variant (a): the light sources of the painting are the features the records say are lit or burning, at their hotspots. */
export function pictureLights(state: EngineSceneState, theme: PlaceTheme): ComposedLight[] {
  const own = theme.lights.find((row) => row.use === "feature") ?? { color: "#ffc870", flicker: 0.2 };
  return state.features.filter((row) => (row.state === "lit" || row.state === "burning") && row.x !== null && row.y !== null).map((row) => {
    const burning = row.state === "burning";
    return { x: row.x!, y: row.y!, radius: burning ? 0.34 : 0.24, color: burning ? FIRE : hexRgb(own.color), strength: burning ? 1.3 : 1, flicker: burning ? 0.85 : own.flicker };
  });
}

/** ENGINE_2D_3C: the (b) layer over a painting — only the things whose hotspot the sheet placed (`placedBy: "sheet"`: the
 * ruler did not find them on the painting), each drawn as scene (b) draws it, centred on its hotspot, so a lost thing is
 * still there to see and click. No floor, walls, people or lights: the painting is the place. Null when nothing is lost. */
export function overlayScene(state: EngineSceneState, theme: PlaceTheme): ComposedScene | null {
  const lost = state.features.filter((row) => row.placedBy === "sheet" && row.x !== null && row.y !== null);
  if (!lost.length) return null;
  const composed = composeScene({ ...state, features: lost, people: [] }, theme);
  const props = composed.props.map((row) => {
    const feature = lost.find((item) => item.key === row.key)!;
    return { ...row, x: clamp(Math.round(feature.x! * composed.cols - row.w / 2), 0, composed.cols - row.w), y: clamp(Math.round(feature.y! * composed.rows - row.h / 2), 0, composed.rows - row.h) };
  });
  return { ...composed, props, figures: [], lights: [], stream: null };
}
