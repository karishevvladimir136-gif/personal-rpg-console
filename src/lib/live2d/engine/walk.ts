// TWO_HANDS_1 Part 3: the walk. The party's figure moves along the route (region: the route's own bend between the two
// marks, as the renderer draws it), along the streets (town: from the place to the square and on to the next place — the
// streets run out from the square), or over legal cells (battle: the shortest path, walls and other tokens in the way).
// A tween at a speed by scale: a route in about 3 s whatever its days, a town in about 1.5 s, a quarter second a cell.
// Arrival is when the record says so: the turn that lands first lets the figure finish its walk and then the place
// opens; a walk that ends first waits at the mark with a small idle; a refused move (the DM says the road is blocked)
// walks the figure back. Reduced motion: no tween — the figure is where the record puts it. Pure; no I/O.
import type { EngineBattleState } from "./battle-state.ts";

export type WalkScale = "region" | "town" | "battle";
export const WALK_MS = { region: 3000, town: 1500, cell: 250 } as const;

/** One walk: from one place (or cell) to another, started at a moment, and — once the record refused it — walking back
 * from where it was then. `cells`: a battle walk's path. */
export type Walk = {
  scale: WalkScale; from: string; to: string; startedAt: number; durationMs: number;
  back: { startedAt: number; from: number } | null;
  cells?: { x: number; y: number }[];
};
/** What the records say about the move: not yet (the turn is open), the party is there, or the move was refused. */
export type Verdict = "pending" | "arrived" | "refused";

export function walkDuration(scale: WalkScale, cells = 0, reducedMotion = false): number {
  if (reducedMotion) return 0;
  return scale === "battle" ? Math.max(0, cells - 1) * WALK_MS.cell : WALK_MS[scale];
}

export function startWalk(input: { scale: WalkScale; from: string; to: string; now: number; reducedMotion?: boolean; cells?: { x: number; y: number }[] }): Walk {
  return { scale: input.scale, from: input.from, to: input.to, startedAt: input.now, durationMs: walkDuration(input.scale, input.cells?.length ?? 0, input.reducedMotion), back: null,
    ...(input.cells ? { cells: input.cells } : {}) };
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
/** The eased share of the way at a moment (slow start, slow stop). */
export function walkShare(walk: Pick<Walk, "startedAt" | "durationMs">, now: number): number {
  if (walk.durationMs <= 0) return 1;
  const t = clamp01((now - walk.startedAt) / walk.durationMs);
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/** The record refused the move: from wherever the figure is now, it walks back the same way (as long as it took). */
export function refuseWalk(walk: Walk, now: number): Walk {
  if (walk.back) return walk;
  return { ...walk, back: { startedAt: now, from: walkShare(walk, now) } };
}

/** Where the walk is at a moment and what the screen does: walking, waiting at the mark (the record has not said yet; a
 * small idle), arrived (the record said so and the walk is done: the place opens), walking back, or back (done). */
export function walkAt(walk: Walk, now: number, verdict: Verdict): { share: number; phase: "walking" | "waiting" | "arrived" | "returning" | "back"; idle: number } {
  if (walk.back) {
    const length = walk.durationMs * walk.back.from;
    const t = length <= 0 ? 1 : clamp01((now - walk.back.startedAt) / length);
    return { share: walk.back.from * (1 - t), phase: t >= 1 ? "back" : "returning", idle: 0 };
  }
  if (verdict === "refused") return { share: walkShare(walk, now), phase: "returning", idle: 0 };
  const share = walkShare(walk, now);
  if (share < 1) return { share, phase: "walking", idle: 0 };
  if (verdict === "pending") return { share: 1, phase: "waiting", idle: walk.durationMs <= 0 ? 0 : (1 + Math.sin((now - walk.startedAt - walk.durationMs) / 160)) / 2 };
  return { share: 1, phase: "arrived", idle: 0 };
}

// ---- the three ways a figure walks ----

/** Region: the route between two marks at a share of the way (the renderer's own route bend). */
export const regionTravel = (walk: Walk, share: number) => ({ fromId: walk.from, toId: walk.to, progress: share });

/** Town: from a place to the square and on to the next place — two legs along the streets that run out from the square.
 * The state's route always starts at the square (the settlement itself); a leg back to it is the same route run
 * backwards. From the square (the settlement) itself: one leg. */
export function townTravel(walk: Walk, share: number, anchorId: string): { fromId: string; toId: string; progress: number } {
  if (walk.from === anchorId) return { fromId: anchorId, toId: walk.to, progress: share };
  if (walk.to === anchorId) return { fromId: anchorId, toId: walk.from, progress: 1 - share };
  return share < 0.5 ? { fromId: anchorId, toId: walk.from, progress: 1 - share * 2 } : { fromId: anchorId, toId: walk.to, progress: (share - 0.5) * 2 };
}

/** Battle: the shortest path over the grid (8 ways; a diagonal costs one cell, as the map's own measure counts), never
 * through a wall or another token; null when no path. Deterministic: ties go to the straighter step. */
export function gridPath(grid: { cols: number; rows: number }, blocked: (x: number, y: number) => boolean, from: { x: number; y: number }, to: { x: number; y: number }): { x: number; y: number }[] | null {
  const key = (x: number, y: number) => y * grid.cols + x;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < grid.cols && y < grid.rows;
  if (!inside(from.x, from.y) || !inside(to.x, to.y)) return null;
  const goal = key(to.x, to.y);
  const cost = new Map<number, number>([[key(from.x, from.y), 0]]);
  const came = new Map<number, number>();
  const open: { k: number; f: number; g: number; turns: number }[] = [{ k: key(from.x, from.y), f: 0, g: 0, turns: 0 }];
  const steps = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const h = (x: number, y: number) => Math.max(Math.abs(x - to.x), Math.abs(y - to.y));
  while (open.length) {
    open.sort((a, b) => a.f - b.f || a.turns - b.turns || a.k - b.k);
    const current = open.shift()!;
    if (current.k === goal) break;
    const cx = current.k % grid.cols, cy = Math.floor(current.k / grid.cols);
    for (const [dx, dy] of steps) {
      const nx = cx + dx, ny = cy + dy;
      if (!inside(nx, ny) || (blocked(nx, ny) && key(nx, ny) !== goal)) continue;
      // a diagonal never cuts the corner of a wall
      if (dx && dy && (blocked(cx + dx, cy) || blocked(cx, cy + dy))) continue;
      const next = key(nx, ny), g = current.g + 1;
      if (g >= (cost.get(next) ?? Infinity)) continue;
      cost.set(next, g); came.set(next, current.k);
      open.push({ k: next, g, f: g + h(nx, ny), turns: current.turns + (dx && dy ? 1 : 0) });
    }
  }
  if (!cost.has(goal)) return null;
  const path: { x: number; y: number }[] = [];
  for (let k: number | undefined = goal; k !== undefined; k = came.get(k)) path.unshift({ x: k % grid.cols, y: Math.floor(k / grid.cols) });
  return path;
}

/** The cells a battle walk passes (the hero's previous cell to the recorded one), walls and the other tokens in the way. */
export function battleWalkCells(state: Pick<EngineBattleState, "grid" | "features"> & { tokens: readonly { id: string; x: number; y: number }[] }, heroId: string, from: { x: number; y: number }, to: { x: number; y: number }) {
  const walls = new Set(state.features.filter((row) => row.kind === "wall").flatMap((row) => row.cells.map(([x, y]) => `${x},${y}`)));
  const others = new Set(state.tokens.filter((row) => row.id !== heroId).map((row) => `${row.x},${row.y}`));
  return gridPath(state.grid, (x, y) => walls.has(`${x},${y}`) || others.has(`${x},${y}`), from, to) ?? [from, to];
}
/** The cell a battle walk stands on at a share of the way (a quarter second a cell, cell by cell). */
export function battleCellAt(cells: readonly { x: number; y: number }[], share: number) {
  return cells[Math.min(cells.length - 1, Math.floor(share * (cells.length - 1) + 1e-9))];
}
