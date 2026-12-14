// DUNGEON_1 Part 2: the DM lays the dungeon — the graph whole at the first step (plan), a room's geometry and contents in
// the turn the party reaches it (room), what the DM told the player bound to the graph (promise), a foe or a thing moved
// (place). The room-and-passage grammar is a vocabulary the DM writes in, as free as its narration: the validator checks
// only that the level is consistent — a passage leads to a node, a door sits between two cells, stairs land on the next
// level, the party's room exists, a promised room stays, and what has been seen never changes. It never rejects a design
// for its shape (no rule on loops, sizes, counts or beats). Pure.
import { parseArea, parseContent, parseDoor, parseExit, parseLight, parseLink, parseNode, isCell, type Cell, type Level, type LevelNode } from "./level.ts";
import { parseFeature, type Feature } from "../battle/contracts.ts";
import { cellIndex, passable, rasterOf, T, unpackCells, type Raster } from "./sight.ts";
import type { Exploration } from "./explore.ts";

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
type Args = Record<string, unknown>;
const upsert = <T extends { key: string }>(rows: readonly T[], next: readonly T[]) => {
  const map = new Map(rows.map((row) => [row.key, row]));
  for (const row of next) map.set(row.key, row);
  return [...map.values()];
};
/** A cell in either spelling the tool takes: [x, y] or {x, y}. */
export const cellArg = (v: unknown): Cell | null => (isCell(v) ? [v[0], v[1]] : isRecord(v) && Number.isInteger(v.x) && Number.isInteger(v.y) && (v.x as number) >= 0 && (v.y as number) >= 0 ? [v.x as number, v.y as number] : null);
const cellsArg = (v: unknown): Cell[] => (Array.isArray(v) ? v.map(cellArg).filter((row): row is Cell => row !== null).slice(0, 400) : []);
const rectsArg = (v: unknown) => (Array.isArray(v) ? v.map((row) => (isRecord(row) ? [row.x, row.y, row.w, row.h] : row)) : []);

/** Long words kept whole: cut at the last space before the limit, marked with an ellipsis (the record keeps 240). */
const clipWords = (text: string, max: number) => {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ") > max / 2 ? cut.lastIndexOf(" ") : cut.length).replace(/[\s,;:—-]+$/, "")}…`;
};
/** plan: the graph — nodes, links, exits, the entrance, the reason for the shape, the dial — merged into the level by key. */
export function applyPlan(level: Level, args: Args, locationOf: (ref: string) => string | null): Level {
  const nodes = Array.isArray(args.nodes) ? args.nodes.map((row) => parseNode(isRecord(row) ? { ...row, bearing: row.toward ? { toward: row.toward, feet: row.feet } : row.bearing } : row)).filter((row): row is LevelNode => row !== null) : [];
  const links = Array.isArray(args.links) ? args.links.map(parseLink).filter((row) => row !== null) : [];
  const exits = Array.isArray(args.exits) ? args.exits.map((row) => (isRecord(row) ? parseExit({ ...row, toLocationId: typeof row.toRef === "string" ? locationOf(row.toRef) ?? "" : row.toLocationId, cell: cellArg(row.cell), arrival: cellArg(row.arrival) }) : null)).filter((row) => row !== null) : [];
  const drop = new Set(Array.isArray(args.drop) ? args.drop.filter((row): row is string => typeof row === "string") : []);
  const grid = isRecord(args.grid) && Number.isInteger(args.grid.cols) && Number.isInteger(args.grid.rows)
    ? { cols: Math.min(60, Math.max(8, args.grid.cols as number)), rows: Math.min(60, Math.max(8, args.grid.rows as number)), feetPerCell: 5 } : level.grid;
  return {
    ...level,
    name: typeof args.name === "string" && args.name.trim() ? args.name.trim().slice(0, 80) : level.name,
    reason: typeof args.reason === "string" ? clipWords(args.reason, 240) : level.reason,
    dial: args.dial === "whole" || args.dial === "growing" ? args.dial : level.dial,
    ambient: args.ambient === "bright" || args.ambient === "dim" || args.ambient === "dark" ? args.ambient : level.ambient,
    grid,
    nodes: upsert(level.nodes, nodes).filter((row) => !drop.has(row.key)),
    links: upsert(level.links, links).filter((row) => !drop.has(row.from) && !drop.has(row.to)),
    exits: upsert(level.exits, exits.map((row) => ({ ...row, cell: row.cell ?? level.exits.find((old) => old.key === row.key)?.cell ?? null }))).filter((row) => !drop.has(row.node)),
    entrance: typeof args.entrance === "string" && args.entrance ? args.entrance : level.entrance,
    revision: level.revision + 1,
  };
}

/** room: a node's geometry and what it holds, laid in the turn the party reaches it — areas (rects and loose cells, its
 * water and rubble), doors, lights, battle features, contents, and the cells of its ways off the level. */
export function applyRoom(level: Level, args: Args): Level {
  const node = typeof args.node === "string" ? args.node : null;
  const areas = Array.isArray(args.areas) ? args.areas.map((row) => (isRecord(row) ? parseArea({ ...row, node: row.kind === "passage" ? row.node ?? null : row.node ?? node, rects: rectsArg(row.rects), cells: cellsArg(row.cells), water: cellsArg(row.water), rubble: cellsArg(row.rubble) }) : null)).filter((row) => row !== null) : [];
  const doors = Array.isArray(args.doors) ? args.doors.map((row) => (isRecord(row) ? parseDoor({ ...row, cell: cellArg(row.cell) ?? cellArg(row) }) : null)).filter((row) => row !== null) : [];
  const lights = Array.isArray(args.lights) ? args.lights.map((row) => (isRecord(row) ? parseLight({ ...row, cell: cellArg(row.cell) ?? cellArg(row) }) : null)).filter((row) => row !== null) : [];
  const features = Array.isArray(args.features) ? args.features.map((row) => (isRecord(row) ? parseFeature({ ...row, cells: cellsArg(row.cells) }) : null)).filter((row): row is Feature => row !== null) : [];
  const contents = Array.isArray(args.contents) ? args.contents.map((row) => {
    if (!isRecord(row)) return null;
    // Re-describing a room must not silently place an explicitly hidden prop.
    const old = level.contents.find((entry) => entry.key === row.key && entry.kind === row.kind);
    return parseContent({ ...row, node: row.node ?? node, cell: cellArg(row.cell) ?? cellArg(row),
      placed: row.placed === undefined ? old?.placed : row.placed });
  }).filter((row) => row !== null) : [];
  const exitCells = new Map<string, { cell: Cell | null; arrival: Cell | null }>();
  if (Array.isArray(args.exitCells)) for (const row of args.exitCells) if (isRecord(row) && typeof row.key === "string") exitCells.set(row.key, { cell: cellArg(row.cell) ?? cellArg(row), arrival: cellArg(row.arrival) });
  return {
    ...level,
    areas: upsert(level.areas, areas), doors: upsert(level.doors, doors), lights: upsert(level.lights, lights),
    features: upsert(level.features, features), contents: upsert(level.contents, contents),
    exits: level.exits.map((row) => (exitCells.has(row.key) ? { ...row, cell: exitCells.get(row.key)!.cell ?? row.cell, arrival: exitCells.get(row.key)!.arrival ?? row.arrival } : row)),
    revision: level.revision + 1,
  };
}

/** promise: what the DM told the player about a node — it binds the graph (the node stays; the room laid behind the way
 * it names is that node). */
export function applyPromise(level: Level, args: Args, turn: number | null): Level {
  const node = typeof args.node === "string" ? args.node : "";
  const text = typeof args.text === "string" ? args.text.trim().slice(0, 300) : "";
  const via = typeof args.via === "string" ? args.via : null;
  const key = `p${level.promises.length + 1}`;
  return { ...level, promises: [...level.promises, { key, node, text: via ? `${text} [via ${via}]` : text, turn }], revision: level.revision + 1 };
}

/** place: a foe, a person or a thing moved, put in the room (placed), taken out of it, or gone. */
export function applyPlace(level: Level, args: Args): Level {
  const key = typeof args.content === "string" ? args.content : "";
  const cell = cellArg(args.cell) ?? (Number.isInteger(args.x) && Number.isInteger(args.y) ? [args.x as number, args.y as number] as Cell : null);
  return {
    ...level,
    contents: args.remove === true ? level.contents.filter((row) => row.key !== key) : level.contents.map((row) => (row.key === key
      ? { ...row, cell: cell ?? row.cell, placed: typeof args.placed === "boolean" ? args.placed : row.placed,
        hp: row.hp && typeof args.hpCurrent === "number" ? { ...row.hp, current: Math.max(0, Math.round(args.hpCurrent)) } : row.hp } : row)),
    revision: level.revision + 1,
  };
}

/** An area answers to a name: its own key, its node, or — a passage — a node its link joins. */
export function belongs(level: Pick<Level, "areas" | "links">, areaKey: string, name: string): boolean {
  if (!areaKey) return false;
  if (areaKey === name) return true;
  const area = level.areas.find((row) => row.key === areaKey);
  if (!area) return false;
  if (area.node === name) return true;
  const link = area.link ? level.links.find((row) => row.key === area.link) : null;
  return !!link && (link.from === name || link.to === name);
}
/** Is the far side of a door laid (an area, or a node with an area)? */
export const sideLaid = (level: Pick<Level, "areas" | "links">, name: string) => level.areas.some((row) => belongs(level, row.key, name));
/** The two cells a door stands between (the axis where one side is floor), and whether both are laid floor. */
export function doorOpensOnto(level: Pick<Level, "grid" | "areas" | "doors" | "exits" | "features">, cell: Cell): boolean {
  const r = rasterOf(level);
  const floor = (x: number, y: number) => passable(r.terrain[cellIndex(r, x, y)] ?? 0);
  const [x, y] = cell;
  return (floor(x - 1, y) && floor(x + 1, y)) || (floor(x, y - 1) && floor(x, y + 1));
}

/** What a cell looks like to someone who saw it: a secret door is rock, a locked door a shut one. */
export const shown = (t: number) => (t === T.secret ? T.rock : t === T.locked ? T.closed : t);
const sameLook = (a: number, b: number) => {
  const x = shown(a), y = shown(b);
  if (x === y) return true;
  // a door may stand open or shut since it was seen (an event, not a change of what was seen)
  return (x === T.open || x === T.closed) && (y === T.open || y === T.closed);
};

export type Locations = { has: (id: string) => boolean; parentOf: (id: string) => string | null };
/** The consistency check (and nothing else). `before`: the level as it stood (what was seen is fixed against it). */
export function levelProblems(level: Level, before: Level | null, exploration: Exploration | null, locations: Locations): string[] {
  const problems: string[] = [];
  const nodes = new Set(level.nodes.map((row) => row.key));
  const areaKeys = new Set(level.areas.map((row) => row.key));
  const dup = (rows: { key: string }[], what: string) => { const seen = new Set<string>(); for (const row of rows) { if (seen.has(row.key)) problems.push(`Two ${what} share the key "${row.key}".`); seen.add(row.key); } };
  dup(level.nodes, "nodes"); dup(level.links, "links");
  for (const link of level.links) for (const end of [link.from, link.to]) if (!nodes.has(end)) problems.push(`The way "${link.key}" leads to "${end}", which is no node of the graph.`);
  if (level.entrance && !nodes.has(level.entrance)) problems.push(`The entrance "${level.entrance}" is no node of the graph.`);
  for (const exit of level.exits) {
    if (!nodes.has(exit.node)) problems.push(`The way off the level "${exit.key}" stands in "${exit.node}", which is no node of the graph.`);
    if (!locations.has(exit.toLocationId)) problems.push(`The way off the level "${exit.key}" leads to a place that is not on record (create it with upsert_place first).`);
    else if (exit.direction === "down" && locations.parentOf(exit.toLocationId) !== level.locationId) problems.push(`The way down "${exit.key}" must land on the next level: a place whose parent is this level (upsert_place parentRef).`);
    else if (exit.direction === "up" && exit.toLocationId !== level.parentLocationId && locations.parentOf(level.locationId) !== exit.toLocationId) problems.push(`The way up "${exit.key}" must lead to the place above this level.`);
  }
  for (const area of level.areas) {
    if (area.node && !nodes.has(area.node)) problems.push(`The area "${area.key}" belongs to "${area.node}", which is no node of the graph.`);
    if (area.link && !level.links.some((row) => row.key === area.link)) problems.push(`The passage "${area.key}" lays the way "${area.link}", which is no link of the graph.`);
    if (!area.node && !area.link) problems.push(`The area "${area.key}" names neither its node nor its link.`);
    const outside = [...area.rects.map(([x, y, w, h]) => [x + w - 1, y + h - 1] as Cell), ...area.cells].find(([x, y]) => x >= level.grid.cols || y >= level.grid.rows);
    if (outside) problems.push(`The area "${area.key}" runs off the level's grid (${level.grid.cols} × ${level.grid.rows}) at (${outside[0]}, ${outside[1]}).`);
  }
  const raster = rasterOf(level);
  const at = (x: number, y: number) => cellIndex(raster, x, y);
  for (const door of level.doors) {
    const [x, y] = door.cell;
    const [a, b] = door.between;
    if (!sideLaid(level, a)) { problems.push(`The door "${door.key}" opens from "${a}", which is no laid area.`); continue; }
    if (!sideLaid(level, b) && !nodes.has(b)) { problems.push(`The door "${door.key}" leads to "${b}", which is neither a laid area nor a node.`); continue; }
    if (at(x, y) < 0) { problems.push(`The door "${door.key}" is off the grid.`); continue; }
    if (raster.areaOf[at(x, y)]) problems.push(`The door "${door.key}" stands on the floor of "${raster.areaOf[at(x, y)]}"; a door takes its own cell in the wall.`);
    const side = (dx: number, dy: number) => raster.areaOf[at(x + dx, y + dy)] ?? "";
    // the floor of `a` on one side; on the opposite side the floor of `b` — or uncut rock while the way to `b` is not laid
    const fits = ([[-1, 0, 1, 0], [0, -1, 0, 1]] as const).some(([ax, ay, bx, by]) => {
      const s1 = side(ax, ay), s2 = side(bx, by);
      const fit = (p: string, q: string) => belongs(level, p, a) && (q === "" || belongs(level, q, b));
      return fit(s1, s2) || fit(s2, s1);
    });
    if (!fits) problems.push(`The door "${door.key}" at (${x}, ${y}) does not sit between two cells: it needs the floor of "${a}" on one side and, on the opposite side, the floor of "${b}" or uncut rock where the way to it will be laid.`);
  }
  for (const row of level.contents) {
    if (!nodes.has(row.node)) problems.push(`"${row.name}" belongs to "${row.node}", which is no node of the graph.`);
    if (row.cell && !passable(raster.terrain[at(row.cell[0], row.cell[1])] ?? 0)) problems.push(`"${row.name}" stands at (${row.cell[0]}, ${row.cell[1]}), which is not laid floor.`);
  }
  // A way's cell may be named with the graph, before its room is laid (the graph comes first); once the room is laid, it
  // must stand on its floor.
  const laidNodes = new Set(level.areas.map((area) => area.node).filter(Boolean));
  for (const exit of level.exits) {
    if (!exit.cell) continue;
    if (at(exit.cell[0], exit.cell[1]) < 0) problems.push(`The way "${exit.key}" is off the grid.`);
    else if (laidNodes.has(exit.node) && !passable(raster.terrain[at(exit.cell[0], exit.cell[1])] ?? 0)) problems.push(`The way "${exit.key}" stands at (${exit.cell[0]}, ${exit.cell[1]}), which is not floor of "${exit.node}" as laid.`);
  }
  for (const light of level.lights) if (at(light.cell[0], light.cell[1]) < 0) problems.push(`The light "${light.key}" is off the grid.`);
  for (const promise of level.promises) if (!nodes.has(promise.node)) problems.push(`What you told the player ("${promise.text.slice(0, 60)}") was about "${promise.node}", which is no longer a node: the promised room stays in the graph.`);
  for (const promise of level.promises) {
    const via = /\[via ([a-z0-9_-]+)\]$/.exec(promise.text)?.[1];
    const door = via ? level.doors.find((row) => row.key === via) : null;
    if (door && areaKeys.has(door.between[1])) {
      const behind = level.areas.find((row) => row.key === door.between[1]);
      if (behind?.node && behind.node !== promise.node) problems.push(`You told the player "${promise.text.slice(0, 60)}" of the room behind "${via}"; the room laid there must be "${promise.node}".`);
    }
  }
  if (before) {
    const laidBefore = new Set(before.areas.map((row) => row.node).filter(Boolean));
    for (const node of before.nodes) if (laidBefore.has(node.key) && !nodes.has(node.key)) problems.push(`"${node.name}" has been laid; a laid room stays in the graph.`);
  }
  if (exploration && before) problems.push(...seenProblems(rasterOf(before), raster, exploration));
  if (exploration) for (const walker of exploration.party) {
    const t = raster.terrain[at(walker.cell[0], walker.cell[1])] ?? 0;
    if (!passable(t) && t !== T.closed && t !== T.locked) problems.push(`${walker.name} stands at (${walker.cell[0]}, ${walker.cell[1]}), which would no longer be floor: the party's room must exist.`);
  }
  return [...new Set(problems)].slice(0, 12);
}
/** What has been seen never changes: every known cell looks the same before and after. */
function seenProblems(before: Raster, after: Raster, exploration: Exploration): string[] {
  const known = unpackCells(exploration.known, before.cols * before.rows);
  const changed: Cell[] = [];
  for (let i = 0; i < known.length; i++) {
    if (!known[i]) continue;
    const x = i % before.cols, y = Math.floor(i / before.cols);
    const j = cellIndex(after, x, y);
    if (j < 0 || !sameLook(before.terrain[i], after.terrain[j]) || before.opaque[i] !== after.opaque[j]) changed.push([x, y]);
  }
  return changed.length ? [`What the party has seen never changes: ${changed.length} seen cell(s) would look different, e.g. (${changed[0][0]}, ${changed[0][1]}). Lay new rock, floor and doors only where nobody has looked.`] : [];
}
