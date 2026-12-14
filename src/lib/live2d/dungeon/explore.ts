// DUNGEON_1 Part 1: the party on a level — where each hero stands, what light they carry, and what the party has ever
// seen (the exploration record). `seen` is recomputed on every move from the light and the lines of sight; `remembered`
// is everything ever seen and not seen now. The walk goes cell by cell over what the party knows, the companions follow
// in marching order, and it stops the moment a placed foe comes into the light — the encounter starts there, on the same
// grid. Doors open by intent; a locked one needs a check that succeeded this turn; a secret one is found the same way.
// Pure; no I/O.
import { gridPath } from "../engine/walk.ts";
import { type Cell, type Content, type DoorState, type Level, placedProp, LIGHT_REACH, type LightKind } from "./level.ts";
import { doorOpensOnto, sideLaid } from "./plan.ts";
import { cellIndex, isDoorCode, lampOf, lightGrid, packCells, rasterOf, seenGrid, unpackCells, walkable, type Lamp, type Raster } from "./sight.ts";

export type CarriedLight = { kind: LightKind; radiusFeet: number; dimRadiusFeet: number; lit: boolean };
/** A hero on the level: the person's record (entity id), the cell, the light in hand. The first is the leader. */
export type Walker = { ref: string; name: string; hero: boolean; cell: Cell; light: CarriedLight | null;
  /** Per walker, independent of the level. A later handoff supersedes the lamp in an old marching order. */
  lightRevision?: number };
export type StopReason = "arrived" | "foes" | "no-way" | "not-known" | "blocked";
export type Exploration = {
  version: 1;
  locationId: string;
  /** In marching order: the leader first. */
  party: Walker[];
  /** Every cell ever seen (packed bits). */
  known: string;
  /** The state each door had when last seen (a remembered door is drawn as it was). */
  doorsSeen: Record<string, DoorState>;
  /** Doors the party learned are locked (a locked door looks closed until someone tries it). */
  lockedKnown: string[];
  /** Contents (things, hazards, puzzle parts) ever seen — a remembered room shows its furniture. */
  thingsSeen: string[];
  /** Keys alone must not reveal where a prop moved in the dark. */
  thingsSeenAt?: Record<string, Cell>;
  lastWalk: { cells: Cell[]; stop: StopReason; /** Packed sight after each step, for playing a confirmed walk. */ seen?: string[] } | null;
  revision: number;
  /** The last fight on this level whose end positions the walkers took (a fight is synced once). */
  fightSynced?: string;
};

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const isCell = (v: unknown): v is Cell => Array.isArray(v) && v.length === 2 && Number.isInteger(v[0]) && Number.isInteger(v[1]) && v[0] >= 0 && v[1] >= 0;
export function carried(kind: LightKind, lit = true): CarriedLight {
  const [radiusFeet, dimRadiusFeet] = LIGHT_REACH[kind];
  return { kind, radiusFeet, dimRadiusFeet, lit };
}
function parseCarried(raw: unknown): CarriedLight | null {
  if (!isRecord(raw) || typeof raw.kind !== "string" || !(raw.kind in LIGHT_REACH)) return null;
  const base = carried(raw.kind as LightKind, raw.lit !== false);
  return { ...base, radiusFeet: typeof raw.radiusFeet === "number" ? Math.max(0, Math.round(raw.radiusFeet)) : base.radiusFeet,
    dimRadiusFeet: typeof raw.dimRadiusFeet === "number" ? Math.max(0, Math.round(raw.dimRadiusFeet)) : base.dimRadiusFeet };
}
export function parseExploration(raw: unknown): Exploration | null {
  if (!isRecord(raw) || typeof raw.locationId !== "string") return null;
  const party = Array.isArray(raw.party) ? raw.party.flatMap((row): Walker[] => (isRecord(row) && typeof row.ref === "string" && isCell(row.cell)
    ? [{ ref: row.ref, name: typeof row.name === "string" ? row.name.slice(0, 80) : row.ref, hero: row.hero === true, cell: [row.cell[0], row.cell[1]], light: parseCarried(row.light),
      ...(typeof row.lightRevision === "number" && Number.isSafeInteger(row.lightRevision) && row.lightRevision > 0 ? { lightRevision: row.lightRevision } : {}) }] : [])).slice(0, 8) : [];
  const doorsSeen: Record<string, DoorState> = {};
  if (isRecord(raw.doorsSeen)) for (const [k, v] of Object.entries(raw.doorsSeen)) if (v === "open" || v === "closed" || v === "locked" || v === "secret") doorsSeen[k] = v;
  const strings = (v: unknown) => (Array.isArray(v) ? v.filter((row): row is string => typeof row === "string").slice(0, 200) : []);
  const seen = isRecord(raw.lastWalk) && Array.isArray(raw.lastWalk.seen) && raw.lastWalk.seen.length <= 48
    && raw.lastWalk.seen.every((bits) => typeof bits === "string" && bits.length <= 600) ? raw.lastWalk.seen as string[] : null;
  const last = isRecord(raw.lastWalk) && Array.isArray(raw.lastWalk.cells) ? { cells: raw.lastWalk.cells.filter(isCell).slice(0, 200) as Cell[], ...(seen ? { seen } : {}), stop: (["arrived", "foes", "no-way", "not-known", "blocked"].includes(raw.lastWalk.stop as string) ? raw.lastWalk.stop : "arrived") as StopReason } : null;
  return { version: 1, locationId: raw.locationId, party, known: typeof raw.known === "string" ? raw.known : "", doorsSeen, lockedKnown: strings(raw.lockedKnown), thingsSeen: strings(raw.thingsSeen),
    ...(isRecord(raw.thingsSeenAt) ? { thingsSeenAt: Object.fromEntries(Object.entries(raw.thingsSeenAt).filter(([, v]) => isCell(v)).slice(0, 120)) as Record<string, Cell> } : {}),
    lastWalk: last, revision: typeof raw.revision === "number" ? Math.max(0, Math.round(raw.revision)) : 0,
    ...(typeof raw.fightSynced === "string" ? { fightSynced: raw.fightSynced.slice(0, 80) } : {}) };
}
export const explorationJson = (row: Exploration) => structuredClone(row) as unknown as Record<string, unknown>;
export function emptyExploration(locationId: string): Exploration {
  return { version: 1, locationId, party: [], known: "", doorsSeen: {}, lockedKnown: [], thingsSeen: [], lastWalk: null, revision: 0 };
}

/** The level's fixed lights that burn, and the lights the heroes carry, where they stand. */
export function lampsOf(level: Pick<Level, "lights">, party: readonly Walker[]): Lamp[] {
  return [...level.lights.filter((row) => row.lit).map(lampOf),
    ...party.filter((row) => row.light?.lit).map((row) => ({ cell: row.cell, radiusFeet: row.light!.radiusFeet, dimRadiusFeet: row.light!.dimRadiusFeet }))];
}
export type Fog = { raster: Raster; light: Uint8Array; seen: Uint8Array; known: Uint8Array };
/** Light, sight and memory as they stand: `known` already includes what is seen now. */
export function fogOf(level: Level, exploration: Pick<Exploration, "party" | "known">): Fog {
  const raster = rasterOf(level);
  const light = lightGrid(raster, level.ambient, lampsOf(level, exploration.party), level.grid.feetPerCell);
  const seen = seenGrid(raster, light, exploration.party.map((row) => row.cell));
  const known = unpackCells(exploration.known, raster.cols * raster.rows);
  for (let i = 0; i < seen.length; i++) if (seen[i]) known[i] = 1;
  return { raster, light, seen, known };
}
const at = (fog: Pick<Fog, "raster">, cell: Cell) => cellIndex(fog.raster, cell[0], cell[1]);
/** Memory is indexed by x + y * cols. Preserve the coordinates when a plan grows sideways. */
export function reframeExploration(exploration: Exploration, before: Level["grid"], after: Level["grid"]): Exploration {
  if (before.cols === after.cols && before.rows === after.rows) return exploration;
  const previous = unpackCells(exploration.known, before.cols * before.rows);
  const moved = new Uint8Array(after.cols * after.rows);
  const width = Math.min(before.cols, after.cols);
  for (let y = 0; y < Math.min(before.rows, after.rows); y++) {
    const start = y * before.cols;
    moved.set(previous.subarray(start, start + width), y * after.cols);
  }
  // Never play a trail on a grid with a different stride.
  return { ...exploration, known: packCells(moved), lastWalk: null };
}

/** The placed, standing foes in cells the party sees now. */
export function foesInSight(level: Level, fog: Pick<Fog, "raster" | "seen">): Content[] {
  return level.contents.filter((row) => row.kind === "foe" && row.placed && row.cell && !(row.hp && row.hp.current <= 0) && fog.seen[at(fog, row.cell)] === 1);
}
/** A bystander can occupy a square without starting combat. */
export function peopleInSight(level: Level, fog: Pick<Fog, "raster" | "seen">): Content[] {
  return level.contents.filter((row) => row.kind === "person" && row.placed && row.cell && fog.seen[at(fog, row.cell)] === 1);
}
export function propsInSight(level: Level, fog: Pick<Fog, "raster" | "seen">) {
  return level.contents.filter(placedProp).filter((row) => fog.seen[at(fog, row.cell)] === 1);
}
function occupiedCells(level: Level, raster: Raster): Set<number> {
  return new Set(level.contents.flatMap((row) => row.cell && row.placed &&
    (row.kind === "person" || (row.kind === "foe" && !(row.hp && row.hp.current <= 0)))
    ? [cellIndex(raster, row.cell[0], row.cell[1])] : []));
}
/** The exploration with what is seen now remembered: known cells, doors as seen, things seen. */
export function remember(level: Level, exploration: Exploration, fog = fogOf(level, exploration)): Exploration {
  const doorsSeen = { ...exploration.doorsSeen };
  for (const door of level.doors) if (fog.seen[at(fog, door.cell)]) doorsSeen[door.key] = door.state;
  const thingsSeenAt: Record<string, Cell> = {};
  for (const row of level.contents.filter(placedProp)) {
    const prior = exploration.thingsSeenAt?.[row.key];
    if (prior && prior[0] === row.cell[0] && prior[1] === row.cell[1]) thingsSeenAt[row.key] = prior;
  }
  for (const row of propsInSight(level, fog)) thingsSeenAt[row.key] = [...row.cell];
  return { ...exploration, known: packCells(fog.known), doorsSeen, thingsSeen: Object.keys(thingsSeenAt), thingsSeenAt };
}

/** Free cells round a cell for the followers (nearest first, never a wall, never another hero's cell). */
function freeAround(raster: Raster, cell: Cell, taken: Set<number>, count: number): Cell[] {
  const out: Cell[] = [];
  for (let r = 1; r <= 4 && out.length < count; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || out.length >= count) continue;
    const i = cellIndex(raster, cell[0] + dx, cell[1] + dy);
    if (!walkable(raster, i) || taken.has(i)) continue;
    taken.add(i); out.push([cell[0] + dx, cell[1] + dy]);
  }
  return out;
}

/** The party arrives on the level (down the stairs from above, back up from below, or in at the entrance): the leader
 * on the cell, the others on the free cells round it, the fog lifted where their light reaches. */
export function enterLevel(level: Level, exploration: Exploration | null, people: readonly Omit<Walker, "cell">[], cell: Cell): { exploration: Exploration } | { error: string } {
  const raster = rasterOf(level);
  if (!walkable(raster, cellIndex(raster, cell[0], cell[1]))) return { error: `(${cell[0]}, ${cell[1]}) is not floor of a laid room on this level.` };
  if (!people.length) return { error: "Nobody to place: the party is empty." };
  const taken = occupiedCells(level, raster);
  const first = cellIndex(raster, cell[0], cell[1]);
  if (taken.has(first)) return { error: "The entry is occupied. Choose a free square beside it." };
  taken.add(first);
  const rest = freeAround(raster, cell, taken, people.length - 1);
  if (rest.length < people.length - 1) return { error: "There is too little free space for the party here." };
  const party: Walker[] = people.map((row, i) => ({ ...row, cell: i === 0 ? cell : rest[i - 1] ?? cell }));
  const base = exploration ?? emptyExploration(level.locationId);
  return { exploration: remember(level, { ...base, locationId: level.locationId, party, lastWalk: null }) };
}

export type WalkResult = { exploration: Exploration; walked: Cell[]; stop: StopReason; foes: Content[]; revealed: number; reason: string | null };
/** The party walks to a cell: the leader along the shortest way over known floor (never through a closed door, a wall,
 * a seen foe or another hero), one cell at a time; after each step the light moves and the fog lifts; the walk stops
 * where a placed foe first comes into sight (not one already in sight when it started). The companions follow in the
 * leader's footsteps, in marching order. */
export function walkParty(level: Level, exploration: Exploration, to: Cell): WalkResult {
  const stay = (stop: StopReason, reason: string): WalkResult => ({ exploration: { ...exploration, lastWalk: { cells: [], stop } }, walked: [], stop, foes: [], revealed: 0, reason });
  if (!exploration.party.length) return stay("no-way", "The party is not on this level.");
  const fog0 = fogOf(level, exploration);
  const { raster } = fog0;
  const goal = cellIndex(raster, to[0], to[1]);
  if (goal < 0) return stay("not-known", `(${to[0]}, ${to[1]}) is off the level's grid.`);
  if (!fog0.known[goal]) return stay("not-known", `(${to[0]}, ${to[1]}) is a cell the party has not seen; walk to a cell they know.`);
  if (!walkable(raster, goal)) return stay("blocked", `(${to[0]}, ${to[1]}) is not open floor (a wall, or a door that is shut).`);
  const leader = exploration.party[0];
  const others = new Set(exploration.party.slice(1).map((row) => cellIndex(raster, row.cell[0], row.cell[1])));
  if (others.has(goal)) return stay("blocked", `(${to[0]}, ${to[1]}) is where a companion stands.`);
  const occupied = occupiedCells(level, raster);
  const visible = new Set([...occupied].filter((i) => fog0.seen[i]));
  // The shared pathfinder permits a blocked goal for interactions. This command actually walks onto it.
  if (visible.has(goal)) return stay("blocked", "That square is occupied. Choose a free square beside it.");
  const path = gridPath({ cols: raster.cols, rows: raster.rows }, (x, y) => {
    const i = cellIndex(raster, x, y);
    return !fog0.known[i] || !walkable(raster, i) || visible.has(i) || others.has(i);
  }, { x: leader.cell[0], y: leader.cell[1] }, { x: to[0], y: to[1] });
  if (!path) return stay("no-way", `No known way from (${leader.cell[0]}, ${leader.cell[1]}) to (${to[0]}, ${to[1]}): a shut door, a wall or a foe is in the way.`);
  const cells: Cell[] = path.map((row) => [row.x, row.y]);
  const already = new Set(foesInSight(level, fog0).map((row) => row.key));
  const knownBefore = fog0.known.reduce((sum, v) => sum + v, 0);
  // Bound replay data to 48 steps (at most 29 KiB on a 60 by 60 floor). Longer walks still resolve in full.
  const seen: string[] = [];
  let current = exploration, stop: StopReason = "arrived", foes: Content[] = [], steps = 0;
  for (let step = 1; step < cells.length; step++) {
    // Never route around a hidden occupant. Stop only on bumping into the obstruction.
    if (occupied.has(cellIndex(raster, cells[step][0], cells[step][1]))) {
      if (step === 1) return stay("blocked", "Something blocks the way.");
      stop = "blocked";
      break;
    }
    steps = step;
    current = { ...current, party: follow(current.party, cells.slice(0, step + 1)) };
    const fog = fogOf(level, current);
    current = remember(level, current, fog);
    if (step <= 48) seen.push(packCells(fog.seen));
    const fresh = foesInSight(level, fog).filter((row) => !already.has(row.key));
    if (fresh.length) { stop = "foes"; foes = fresh; break; }
  }
  const walked = cells.slice(0, steps + 1);
  const knownAfter = unpackCells(current.known, raster.cols * raster.rows).reduce((sum, v) => sum + v, 0);
  return { exploration: { ...current, lastWalk: { cells: walked, stop, ...(steps && seen.length === steps ? { seen } : {}) } }, walked, stop, foes, revealed: knownAfter - knownBefore, reason: null };
}
/** The party after the leader stepped along `trail` (its last cell is where the leader is now): follower i stands on the
 * cell the leader stood on i steps ago — or stays put while the trail is shorter than that. */
function follow(party: readonly Walker[], trail: readonly Cell[]): Walker[] {
  return party.map((row, i) => {
    if (i === 0) return { ...row, cell: trail[trail.length - 1] };
    const back = trail.length - 1 - i;
    return back >= 0 ? { ...row, cell: trail[back] } : row;
  });
}

export type DoorAct = "open" | "close" | "unlock" | "lock" | "find" | "force";
/** A door act by intent. The party must stand beside the door (or on its cell). Opening a locked door fails and the party
 * learns it is locked; `unlock` and `force` need a check that succeeded this turn (`checked`), as does `find` for a
 * secret door (or a click on its hotspot, which the DM rules on). A door to a room not laid yet does not open — the DM
 * lays the room first (never a generator). */
export function doorAct(level: Level, exploration: Exploration, doorKey: string, act: DoorAct, checked: boolean): { level: Level; exploration: Exploration; said: string } | { error: string } {
  const door = level.doors.find((row) => row.key === doorKey);
  if (!door) return { error: `No door "${doorKey}" on this level.` };
  const near = exploration.party.some((row) => Math.max(Math.abs(row.cell[0] - door.cell[0]), Math.abs(row.cell[1] - door.cell[1])) <= 1);
  if (!near) return { error: `Nobody stands beside ${door.label || door.key}; walk there first.` };
  // the way beyond is laid when both sides of the door are floor (a room, or the passage that leads to it)
  const unlaid = doorOpensOnto(level, door.cell) ? null : door.between.find((side) => !sideLaid(level, side)) ?? door.between[1];
  const set = (state: DoorState, said: string) => {
    const next = { ...level, doors: level.doors.map((row) => (row.key === door.key ? { ...row, state } : row)) };
    return { level: next, exploration: remember(next, exploration), said };
  };
  switch (act) {
    case "open":
      if (door.state === "secret") return { error: "No door is known there: a secret door is found first (find, with a check that succeeded)." };
      // a locked door does not open — and now the party knows it is locked (a fact they learned, not a refusal)
      if (door.state === "locked") return { level, exploration: { ...exploration, lockedKnown: [...new Set([...exploration.lockedKnown, door.key])] }, said: `${door.label || "The door"} is locked: it does not open (unlock or force it after a check).` };
      if (unlaid) return { error: `The room behind (${unlaid}) is not laid yet: lay it with dungeon room in this turn, then open the door.` };
      return set("open", `${door.label || "The door"} opens.`);
    case "close": return door.state === "open" ? set("closed", `${door.label || "The door"} is shut.`) : { error: "The door is not open." };
    case "lock": return door.state === "closed" || door.state === "open" ? set("locked", `${door.label || "The door"} is locked.`) : { error: "The door cannot be locked now." };
    case "unlock": case "force":
      if (door.state !== "locked") return { error: "The door is not locked." };
      if (!checked) return { error: "Unlocking or forcing a door needs a check that succeeded this turn: roll it first." };
      if (unlaid && act === "force") return { error: `The room behind (${unlaid}) is not laid yet: lay it first.` };
      return act === "force" ? set("open", `${door.label || "The door"} gives way.`) : set("closed", `${door.label || "The door"} is unlocked.`);
    case "find":
      if (door.state !== "secret") return { error: "That door is not hidden." };
      if (!checked) return { error: "Finding a secret door needs a check that succeeded this turn (or the player's click on it, which you rule on with a check)." };
      return set("closed", `A hidden door: ${door.label || "a seam in the wall"}.`);
  }
}

/** The party's lights: a hero lights or puts out what they carry. */
export function setCarried(level: Level, exploration: Exploration, ref: string, light: CarriedLight | null): Exploration | null {
  if (!exploration.party.some((row) => row.ref === ref)) return null;
  const next = { ...exploration, party: exploration.party.map((row) => (row.ref === ref ? { ...row, light, lightRevision: (row.lightRevision ?? 0) + 1 } : row)) };
  return remember(level, next);
}

/** Measures for the words: how many cells are known, seen now, remembered. */
export function fogCounts(fog: Pick<Fog, "seen" | "known">): { seen: number; known: number; remembered: number } {
  let seen = 0, known = 0;
  for (let i = 0; i < fog.known.length; i++) { if (fog.seen[i]) seen++; if (fog.known[i]) known++; }
  return { seen, known, remembered: known - seen };
}
export { isDoorCode };
