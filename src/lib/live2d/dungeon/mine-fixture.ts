// DUNGEON_1 Part 4: a synthetic mine of three levels on Greywater's seed (src/lib/ui/preview/greywater-fixture.ts — not
// the owner's campaign): the DM's dungeon calls as a DM would make them, in order, so the tests, the preview and the
// proof walk the same records the tool would build. Level 1 is laid «growing» (the graph whole, the sump laid only when
// the party opens its door); levels 2 and 3 are small and «whole». The party is Greywater's: Ardal (the hero, a torch)
// and Corwin Hale (no light of his own). Pure data and a builder; no I/O.
import { GREYWATER_IDS } from "../../ui/preview/greywater-fixture.ts";
import type { Level } from "./level.ts";
import { applyDungeon, baseState, type DungeonState, type Resolved } from "./tool.ts";
import { carried, fogOf, walkParty, type Exploration, type WalkResult, type Walker } from "./explore.ts";
import { cellIndex, walkable } from "./sight.ts";

const id = (n: number) => `6e6e6e6e-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const MINE_IDS = { mouth: GREYWATER_IDS.mine, level1: id(701), level2: id(702), level3: id(703), hero: GREYWATER_IDS.hero, corwin: GREYWATER_IDS.corwin } as const;
/** The synthetic places: the mine mouth (Greywater's), and the three levels as a chain of child locations. */
export const MINE_PLACES = [
  { id: MINE_IDS.mouth, name: "Greywater Mine", parentId: GREYWATER_IDS.anchor },
  { id: MINE_IDS.level1, name: "Greywater Mine, the Upper Drift", parentId: MINE_IDS.mouth },
  { id: MINE_IDS.level2, name: "Greywater Mine, the Deep Workings", parentId: MINE_IDS.level1 },
  { id: MINE_IDS.level3, name: "Greywater Mine, the Old Gallery", parentId: MINE_IDS.level2 },
] as const;
export const mineLocations = {
  has: (value: string) => MINE_PLACES.some((row) => row.id === value),
  parentOf: (value: string) => MINE_PLACES.find((row) => row.id === value)?.parentId ?? null,
};
export const MINE_PARTY: Omit<Walker, "cell">[] = [
  { ref: MINE_IDS.hero, name: "Ardal", hero: true, light: carried("torch") },
  { ref: MINE_IDS.corwin, name: "Corwin Hale", hero: false, light: null },
];
export const resolvedFor = (level: string, depth: number, extra: Partial<Resolved> = {}): Resolved => {
  const place = MINE_PLACES.find((row) => row.id === level)!;
  return { level, parent: place.parentId, name: place.name, depth, ...extra };
};

/** Level 1 — galleries off a main drift: the adit (entrance, the winch), the drift, the powder store behind a locked
 * door, the flooded sump (a setback; laid when reached), the timbered gallery with its guards by a brazier, the winze
 * head with the ladder down, and a secret crawl from the sump back to the adit (the loop, the short cut). */
export const LEVEL1_PLAN = {
  action: "plan", levelRef: MINE_IDS.level1, name: "the Upper Drift", reason: "galleries off a main drift, the works where the ore was", dial: "growing",
  grid: { cols: 40, rows: 30 }, ambient: "dark", entrance: "adit",
  nodes: [
    { key: "adit", name: "the adit mouth", role: "entrance with the old winch", beat: "entrance", size: "small", landmark: true },
    { key: "drift", name: "the main drift", role: "the haulage way", size: "large", toward: "east", feet: 60 },
    { key: "store", name: "the powder store", role: "a locked store", beat: "reward", size: "small", toward: "east", feet: 50, note: "two kegs, a strongbox with the foreman's ledger" },
    { key: "sump", name: "the flooded sump", role: "a drowned working", beat: "setback", size: "medium", toward: "south-east", feet: 70, note: "the water is rising: a clock" },
    { key: "gallery", name: "the timbered gallery", role: "the scavengers' camp", beat: "guardian", size: "medium", toward: "east", feet: 130 },
    { key: "winze", name: "the winze head", role: "a ladder shaft down", size: "small", toward: "north-east", feet: 140 },
  ],
  links: [
    { key: "adit-drift", from: "adit", to: "drift", kind: "passage" },
    { key: "drift-store", from: "drift", to: "store", kind: "door", door: "locked" },
    { key: "drift-sump", from: "drift", to: "sump", kind: "door", door: "closed" },
    { key: "drift-gallery", from: "drift", to: "gallery", kind: "passage" },
    { key: "gallery-winze", from: "gallery", to: "winze", kind: "door", door: "closed" },
    { key: "sump-adit", from: "sump", to: "adit", kind: "crawl", shortcut: true, note: "a collapsed raise, its adit end hidden" },
  ],
  exits: [
    { key: "way-out", node: "adit", kind: "way-out", direction: "up", toRef: MINE_IDS.mouth, label: "daylight up the adit" },
    { key: "winze-ladder", node: "winze", kind: "stairs", direction: "down", toRef: MINE_IDS.level2, label: "the winze ladder", arrival: [4, 4] },
  ],
};
/** The adit, the drift and its bend, laid at the first step (the party stands in the adit). */
export const LEVEL1_ADIT = {
  action: "room", levelRef: MINE_IDS.level1, node: "adit",
  areas: [
    { key: "adit", rects: [{ x: 2, y: 12, w: 6, h: 6 }], label: "the adit mouth" },
    { key: "drift", node: "drift", rects: [{ x: 8, y: 14, w: 15, h: 2 }], rubble: [[11, 15], [12, 15]], label: "the main drift" },
    // the bend is laid with the drift: its mouth is in sight from the drift, and what has been seen never changes
    { key: "bend", kind: "passage", node: null, link: "drift-gallery", rects: [{ x: 21, y: 8, w: 2, h: 6 }, { x: 23, y: 8, w: 4, h: 2 }], label: "the bend of the drift" },
  ],
  doors: [
    { key: "store-door", cell: [15, 13], between: ["drift", "store"], state: "locked", link: "drift-store", label: "the store door", dc: 15 },
    { key: "sump-door", cell: [20, 16], between: ["drift", "sump"], state: "closed", link: "drift-sump", label: "a plank door" },
    { key: "crawl-hatch", cell: [5, 18], between: ["adit", "sump"], state: "secret", link: "sump-adit", label: "a hatch under the spoil" },
  ],
  features: [{ key: "winch", kind: "cover", label: "the old winch", cells: [[4, 13]], cover: "three-quarters" }],
  contents: [{ key: "winch-rope", kind: "thing", name: "a frayed winch rope", cell: [5, 13] }],
  exitCells: [{ key: "way-out", cell: [2, 14] }],
};
/** The gallery and the winze head, laid in the turn the party reaches them (the bend hides the gallery until the party turns it). */
export const LEVEL1_GALLERY = {
  action: "room", levelRef: MINE_IDS.level1, node: "gallery",
  areas: [
    { key: "gallery", rects: [{ x: 27, y: 6, w: 8, h: 10 }], label: "the timbered gallery" },
    { key: "winze", node: "winze", rects: [{ x: 28, y: 0, w: 6, h: 5 }], label: "the winze head" },
  ],
  doors: [{ key: "winze-door", cell: [30, 5], between: ["gallery", "winze"], state: "closed", link: "gallery-winze", label: "the winze door" }],
  lights: [{ key: "brazier", cell: [31, 10], kind: "brazier", label: "a coal brazier" }],
  features: [{ key: "props", kind: "cover", label: "pit props", cells: [[29, 12], [32, 13]], cover: "half" }],
  contents: [
    { key: "scav-1", kind: "foe", name: "a scavenger", cell: [30, 9], placed: true, hp: { current: 9, max: 9 }, ac: 12 },
    { key: "scav-2", kind: "foe", name: "a scavenger with a crossbow", cell: [33, 11], placed: true, hp: { current: 9, max: 9 }, ac: 12 },
    { key: "ore-cart", kind: "thing", name: "an ore cart", cell: [28, 14] },
  ],
  exitCells: [{ key: "winze-ladder", cell: [30, 1], arrival: [4, 4] }],
};
export const LEVEL1_STORE = {
  action: "room", levelRef: MINE_IDS.level1, node: "store",
  areas: [{ key: "store", rects: [{ x: 12, y: 8, w: 7, h: 5 }], label: "the powder store" }],
  contents: [{ key: "kegs", kind: "thing", name: "two powder kegs", cell: [13, 9] }, { key: "strongbox", kind: "thing", name: "a strongbox", cell: [17, 9] }],
};
/** The sump: laid in the turn the party opens its door (never by a generator). */
export const LEVEL1_SUMP = {
  action: "room", levelRef: MINE_IDS.level1, node: "sump",
  areas: [
    { key: "sump", rects: [{ x: 17, y: 17, w: 8, h: 6 }], water: [[20, 20], [21, 20], [22, 20], [20, 21], [21, 21], [22, 21], [23, 21]], label: "the flooded sump" },
    { key: "crawl", kind: "passage", node: null, link: "sump-adit", cells: [[5, 19], [5, 20], [6, 20], [7, 20], [8, 20], [9, 20], [10, 20], [11, 20], [12, 20], [13, 20], [14, 20], [15, 20], [16, 20]], label: "a crawl" },
  ],
  contents: [{ key: "drowned-lamp", kind: "thing", name: "a drowned miner's lamp", cell: [19, 22] }],
};
export const LEVEL1_CALLS = [LEVEL1_PLAN, LEVEL1_ADIT, LEVEL1_GALLERY, LEVEL1_STORE];

/** Level 2 — the deep workings, «whole»: the ladder foot, a passage, a dark stope where something waits out of the light. */
export const LEVEL2_PLAN = {
  action: "plan", levelRef: MINE_IDS.level2, name: "the Deep Workings", reason: "a stope worked out along the vein", dial: "whole", grid: { cols: 30, rows: 24 }, ambient: "dark", entrance: "foot",
  nodes: [
    { key: "foot", name: "the ladder foot", role: "where the winze ladder lands", beat: "entrance", size: "small", landmark: true },
    { key: "stope", name: "the black stope", role: "a worked-out stope", beat: "climax", size: "large", toward: "east", feet: 80 },
  ],
  links: [{ key: "foot-stope", from: "foot", to: "stope", kind: "passage" }],
  exits: [
    { key: "ladder-up", node: "foot", kind: "stairs", direction: "up", toRef: MINE_IDS.level1, label: "the winze ladder up", arrival: [30, 1] },
    { key: "stope-shaft", node: "stope", kind: "shaft", direction: "down", toRef: MINE_IDS.level3, label: "a shaft with a rope", arrival: [3, 3] },
  ],
};
export const LEVEL2_ROOMS = {
  action: "room", levelRef: MINE_IDS.level2, node: "foot",
  areas: [
    { key: "foot", rects: [{ x: 2, y: 2, w: 6, h: 5 }], label: "the ladder foot" },
    { key: "way", kind: "passage", node: null, link: "foot-stope", rects: [{ x: 8, y: 4, w: 10, h: 1 }], label: "a low passage" },
    { key: "stope", node: "stope", rects: [{ x: 18, y: 1, w: 9, h: 9 }], label: "the black stope" },
  ],
  contents: [{ key: "lurker", kind: "foe", node: "stope", name: "a pale lurker", cell: [25, 8], placed: true, hp: { current: 22, max: 22 }, ac: 13 }],
  exitCells: [{ key: "ladder-up", cell: [4, 4] }, { key: "stope-shaft", cell: [19, 8] }],
};
/** Level 3 — the old gallery: one room with a fungus glow. */
export const LEVEL3_PLAN = {
  action: "plan", levelRef: MINE_IDS.level3, name: "the Old Gallery", reason: "an older working the miners broke into", dial: "whole", grid: { cols: 24, rows: 20 }, ambient: "dark", entrance: "old",
  nodes: [{ key: "old", name: "the old gallery", role: "older than the mine", beat: "reward", size: "medium", landmark: true }],
  links: [],
  exits: [{ key: "rope-up", node: "old", kind: "shaft", direction: "up", toRef: MINE_IDS.level2, label: "the rope up", arrival: [19, 8] }],
};
export const LEVEL3_ROOMS = {
  action: "room", levelRef: MINE_IDS.level3, node: "old",
  areas: [{ key: "old", rects: [{ x: 2, y: 2, w: 12, h: 8 }], label: "the old gallery" }],
  lights: [{ key: "glow", cell: [11, 7], kind: "fungus", label: "a fungus glow" }],
  contents: [{ key: "carving", kind: "thing", name: "a carved lintel", cell: [8, 2] }],
  exitCells: [{ key: "rope-up", cell: [3, 3] }],
};

/** Apply calls through the tool's own path (applyDungeon) as the replay would; depth by level. */
export function applyMineCalls(state: DungeonState, calls: readonly Record<string, unknown>[], extra: Partial<Resolved> = {}): DungeonState {
  let next = state;
  for (const call of calls) {
    const level = String(call.levelRef);
    const depth = level === MINE_IDS.level1 ? 1 : level === MINE_IDS.level2 ? 2 : 3;
    next = applyDungeon(next, call, resolvedFor(level, depth, { refs: Object.fromEntries(MINE_PLACES.map((row) => [row.id, row.id])), ...extra })).state;
  }
  return next;
}
/** The three levels as the DM lays them before the party walks (level 1 without its sump). */
export function buildMine(): DungeonState {
  return applyMineCalls(baseState(null), [...LEVEL1_CALLS, LEVEL2_PLAN, LEVEL2_ROOMS, LEVEL3_PLAN, LEVEL3_ROOMS]);
}
export const mineLevel = (state: DungeonState, which: 1 | 2 | 3): Level => state.levels[[MINE_IDS.level1, MINE_IDS.level2, MINE_IDS.level3][which - 1]];

/** A player's click towards a goal: the known open cell nearest the goal (as the crow flies), walked to. Used by the tests
 * and the proof; the app's player clicks the same kind of cell on the map. */
export function walkToward(level: Level, exploration: Exploration, goal: [number, number]): WalkResult {
  const fog = fogOf(level, exploration);
  const { raster } = fog;
  const taken = new Set(exploration.party.map((row) => cellIndex(raster, row.cell[0], row.cell[1])));
  let best: [number, number] | null = null, bestD = Infinity;
  for (let i = 0; i < fog.known.length; i++) {
    if (!fog.known[i] || !walkable(raster, i) || taken.has(i)) continue;
    const x = i % raster.cols, y = Math.floor(i / raster.cols);
    const d = Math.hypot(x - goal[0], y - goal[1]);
    if (d < bestD) { bestD = d; best = [x, y]; }
  }
  return best ? walkParty(level, exploration, best) : walkParty(level, exploration, goal);
}
