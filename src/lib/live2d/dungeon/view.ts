// DUNGEON_1 Part 1 (item 2) and Part 3 (item 7): the level as the player may see it — built on the server from the
// DM-private level and the party's exploration, and the only thing that leaves it. A cell nobody has seen is a blank
// in the payload (not a hidden cell under an overlay: its rock, floor, door or foe is simply not there); a remembered
// cell keeps its furniture and its doors as they were last seen, never who is in it now; a foe is in the payload only
// when placed and standing in a cell the party sees now. Pure.
import { engineHash, engineInitials, type EngineLanguage } from "../engine/battle-state.ts";
import type { FeatureKind } from "../battle/contracts.ts";
import { placedProp, type Cell, type Level, type LightKind } from "./level.ts";
import { fogCounts, fogOf, foesInSight, peopleInSight, type Exploration } from "./explore.ts";
import { cellIndex, T } from "./sight.ts";
import { shown } from "./plan.ts";

/** One character a cell: " " never seen, "#" rock, "." floor, "~" water, ":" rubble, "+" a shut door, "/" an open door,
 * "=" a way off the level (its direction in `exits`). */
export const CELL_CHARS = { unseen: " ", rock: "#", floor: ".", water: "~", rubble: ":", shut: "+", open: "/", exit: "=" } as const;
const CHAR: Record<number, string> = { [T.rock]: "#", [T.floor]: ".", [T.water]: "~", [T.rubble]: ":", [T.open]: "/", [T.closed]: "+", [T.exit]: "=" };
export type ViewDoor = { key: string; x: number; y: number; state: "open" | "closed" | "locked"; seen: boolean; label: string; intent: string };
export type ViewExit = { key: string; x: number; y: number; direction: "up" | "down"; kind: string; label: string; intent: string };
export type ViewThing = { key: string; name: string; kind: string; x: number; y: number; seen: boolean; intent: string };
export type ViewPerson = { ref: string; name: string; initials: string; hero: boolean; x: number; y: number; light: LightKind | null };
export type ViewBystander = { key: string; name: string; initials: string; x: number; y: number; intent: string };
export type ViewFoe = { key: string; name: string; initials: string; x: number; y: number; hp: { current: number; max: number } | null };
export type ViewLamp = { x: number; y: number; kind: LightKind; radiusFeet: number; dimRadiusFeet: number; carried: boolean };
export type DungeonView = {
  kind: "dungeon-level";
  version: 1;
  /** Changes with anything drawn. */
  key: string;
  language: EngineLanguage;
  locationId: string;
  title: string;
  depth: number;
  grid: { cols: number; rows: number; feetPerCell: number };
  /** Row-major, one CELL_CHARS character a cell. */
  cells: string;
  /** Row-major: "0" never seen, "1" remembered, "2" seen now. */
  fog: string;
  /** Row-major, cells seen now only: "0" dark, "1" dim, "2" bright; every other cell "0". */
  light: string;
  /** The lights burning in cells seen now, and the ones the heroes carry. */
  lamps: ViewLamp[];
  features: { key: string; kind: FeatureKind; label: string; cells: [number, number][] }[];
  doors: ViewDoor[];
  exits: ViewExit[];
  things: ViewThing[];
  party: ViewPerson[];
  foes: ViewFoe[];
  people?: ViewBystander[];
  counts: { seen: number; remembered: number; known: number };
  lastWalk: { cells: [number, number][]; stop: string; seen?: string[] } | null;
};

const say = (language: EngineLanguage, ru: string, en: string) => (language === "ru" ? ru : en);
/** The words a click on a known floor cell puts in the action box (the battle map's move words, outside combat). */
export function walkIntent(cell: Cell, feet: number, language: EngineLanguage): string {
  return say(language, `Идём в клетку (${cell[0]}, ${cell[1]}), ${feet} фт.`, `We walk to cell (${cell[0]}, ${cell[1]}), ${feet} ft.`);
}
export function doorIntent(label: string, state: "open" | "closed" | "locked", language: EngineLanguage): string {
  const name = label || say(language, "дверь", "the door");
  return state === "open" ? say(language, `Закрываю ${name}.`, `I close ${name}.`) : state === "locked" ? say(language, `Пробую отпереть ${name}.`, `I try to unlock ${name}.`) : say(language, `Открываю ${name}.`, `I open ${name}.`);
}
const exitIntent = (label: string, direction: "up" | "down", language: EngineLanguage) => direction === "down"
  ? say(language, `Спускаемся: ${label || "вниз"}.`, `We go down: ${label || "the way down"}.`) : say(language, `Поднимаемся: ${label || "наверх"}.`, `We go up: ${label || "the way up"}.`);

export function dungeonView(level: Level, exploration: Exploration, language: EngineLanguage): DungeonView {
  const fog = fogOf(level, exploration);
  const { raster } = fog;
  const size = raster.cols * raster.rows;
  let cells = "", fogText = "", lightText = "";
  // a wall face seen beside lit floor shows that floor's light (light is drawn on the stone it falls on)
  const wallLight = (i: number) => {
    const x = i % raster.cols, y = Math.floor(i / raster.cols);
    let best = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const j = cellIndex(raster, x + dx, y + dy);
      if (j >= 0 && j !== i && fog.seen[j] && fog.light[j] > best) best = fog.light[j];
    }
    return best;
  };
  for (let i = 0; i < size; i++) {
    const known = fog.known[i] === 1, seen = fog.seen[i] === 1;
    cells += known ? CHAR[shown(raster.terrain[i])] ?? "#" : " ";
    fogText += seen ? "2" : known ? "1" : "0";
    lightText += seen ? String(fog.light[i] || wallLight(i)) : "0";
  }
  const knownAt = (cell: Cell) => fog.known[cellIndex(raster, cell[0], cell[1])] === 1;
  const seenAt = (cell: Cell) => fog.seen[cellIndex(raster, cell[0], cell[1])] === 1;
  // a door's state: as it is when seen now, as it was last seen otherwise; locked only once the party learned it
  const doors: ViewDoor[] = level.doors.flatMap((door) => {
    if (!knownAt(door.cell)) return [];
    const seen = seenAt(door.cell);
    const state = seen ? door.state : exploration.doorsSeen[door.key] ?? door.state;
    if (state === "secret") return [];
    const shownState = state === "locked" && !exploration.lockedKnown.includes(door.key) ? "closed" : state;
    return [{ key: door.key, x: door.cell[0], y: door.cell[1], state: shownState, seen, label: door.label, intent: doorIntent(door.label, shownState, language) }];
  });
  const exits: ViewExit[] = level.exits.flatMap((exit) => (exit.cell && knownAt(exit.cell)
    ? [{ key: exit.key, x: exit.cell[0], y: exit.cell[1], direction: exit.direction, kind: exit.kind, label: exit.label, intent: exitIntent(exit.label, exit.direction, language) }] : []));
  const things: ViewThing[] = level.contents.filter(placedProp).flatMap((row) => {
    const prior = exploration.thingsSeenAt?.[row.key];
    const seen = seenAt(row.cell);
    return seen || (prior && prior[0] === row.cell[0] && prior[1] === row.cell[1] && knownAt(row.cell))
    ? [{ key: row.key, name: row.name, kind: row.kind, x: row.cell[0], y: row.cell[1], seen, intent: say(language, `Осматриваю: ${row.name}.`, `I look at ${row.name}.`) }] : [];
  });
  const people: ViewBystander[] = peopleInSight(level, fog).map((row) => ({
    key: row.key, name: row.name, initials: engineInitials(row.name), x: row.cell![0], y: row.cell![1],
    intent: say(language, `Обращаюсь к собеседнику (${row.name}).`, `I speak to ${row.name}.`),
  }));
  const foes: ViewFoe[] = foesInSight(level, fog).map((row) => ({ key: row.key, name: row.name, initials: engineInitials(row.name), x: row.cell![0], y: row.cell![1], hp: row.kind === "foe" ? row.hp : null }));
  const party: ViewPerson[] = exploration.party.map((row) => ({ ref: row.ref, name: row.name, initials: engineInitials(row.name), hero: row.hero, x: row.cell[0], y: row.cell[1], light: row.light?.lit ? row.light.kind : null }));
  const lamps: ViewLamp[] = [
    ...level.lights.filter((row) => row.lit && seenAt(row.cell)).map((row) => ({ x: row.cell[0], y: row.cell[1], kind: row.kind, radiusFeet: row.radiusFeet, dimRadiusFeet: row.dimRadiusFeet, carried: false })),
    ...exploration.party.filter((row) => row.light?.lit).map((row) => ({ x: row.cell[0], y: row.cell[1], kind: row.light!.kind, radiusFeet: row.light!.radiusFeet, dimRadiusFeet: row.light!.dimRadiusFeet, carried: true })),
  ];
  // the battle map's features, cut to the cells the party knows (the rest of a feature is not theirs to see)
  const features = level.features.flatMap((row) => {
    const cellsKnown = row.cells.filter(([x, y]) => knownAt([x, y]));
    return cellsKnown.length && row.kind !== "light" ? [{ key: row.key, kind: row.kind, label: row.label, cells: cellsKnown.map(([x, y]) => [x, y] as [number, number]) }] : [];
  });
  const body = {
    kind: "dungeon-level" as const, version: 1 as const, language, locationId: level.locationId, title: level.name, depth: level.depth,
    grid: { ...level.grid }, cells, fog: fogText, light: lightText, lamps, features, doors, exits, things, party, foes, people,
    counts: fogCounts(fog), lastWalk: exploration.lastWalk ? { cells: exploration.lastWalk.cells.map(([x, y]) => [x, y] as [number, number]), stop: exploration.lastWalk.stop, ...(exploration.lastWalk.seen ? { seen: [...exploration.lastWalk.seen] } : {}) } : null,
  };
  return { ...body, key: engineHash(JSON.stringify(body)) };
}

/** Cells the client can walk to now and their cost, from the payload alone (no level): known open floor reached over
 * known open floor, never through a shut door, another hero or a foe in sight. Shared by the client and the tests. */
export function viewWalkable(view: Pick<DungeonView, "grid" | "cells" | "party" | "foes" | "people">): (x: number, y: number) => boolean {
  const taken = new Set([...view.party.slice(1), ...view.foes, ...(view.people ?? [])].map((row) => `${row.x},${row.y}`));
  return (x, y) => {
    if (x < 0 || y < 0 || x >= view.grid.cols || y >= view.grid.rows) return false;
    const ch = view.cells[y * view.grid.cols + x];
    return (ch === "." || ch === "~" || ch === ":" || ch === "/" || ch === "=") && !taken.has(`${x},${y}`);
  };
}

/** The player's dungeon payload: the level the party stands on (`here`), and every level they have walked, remembered
 * (opened by `levels[].locationId`; read only — no intents from a level they are not on). */
export type DungeonLevelsView = { here: DungeonView | null; levels: { locationId: string; title: string; depth: number; view: DungeonView }[] };
export function dungeonLevelsView(base: { levels: readonly Level[]; explorations: readonly Exploration[] }, locationId: string | null, language: EngineLanguage): DungeonLevelsView {
  const levels = base.explorations.flatMap((exploration) => {
    const level = base.levels.find((row) => row.locationId === exploration.locationId);
    if (!level || !exploration.known) return [];
    // An old marching order is not a live observer once the party has left.
    const view = dungeonView(level, exploration.locationId === locationId ? exploration : { ...exploration, party: [] }, language);
    // a level the party has left keeps its map, not its people: nobody stands on a remembered level, nothing is lit now
    const remembered = exploration.locationId === locationId ? view : rememberedOnly(view);
    return [{ locationId: level.locationId, title: level.name, depth: level.depth, view: remembered }];
  }).sort((a, b) => a.depth - b.depth);
  return { here: levels.find((row) => row.locationId === locationId && row.view.party.length)?.view ?? null, levels };
}
/** A level seen from elsewhere: every cell remembered, no light, no party, no foes; doors and things as last seen. */
function rememberedOnly(view: DungeonView): DungeonView {
  const body = { ...view, fog: view.fog.replace(/2/g, "1"), light: "0".repeat(view.light.length), lamps: [], party: [], foes: [], people: [],
    doors: view.doors.map((row) => ({ ...row, seen: false })), things: view.things.map((row) => ({ ...row, seen: false })), lastWalk: null,
    counts: { ...view.counts, seen: 0, remembered: view.counts.known } };
  return { ...body, key: engineHash(JSON.stringify({ ...body, key: "" })) };
}
