// DUNGEON_1 Part 1: a fight in a dungeon starts on the level's own grid — no map switch. The battle field takes the
// level's size, the walls and shut doors of the cells the party knows (unknown cells are never sent: they stay open
// ground under the battle view's own darkness, so the field leaks nothing), the level's battle features and lit
// lamps in known cells; the party stands where it walked, and a foe the DM names stands on its placed cell. Pure.
import type { Feature } from "../battle/contracts.ts";
import type { Cell, Level } from "./level.ts";
import { fogOf, type Exploration } from "./explore.ts";
import { T, cellIndex } from "./sight.ts";
import { shown } from "./plan.ts";
import { replayDungeon, type DungeonBase } from "./tool.ts";

export type DungeonFight = {
  grid: { cols: number; rows: number; feetPerCell: number };
  ambient: "bright" | "dim" | "dark";
  features: Feature[];
  party: Map<string, Cell>;
  foes: { name: string; cell: Cell }[];
};
type Receipt = { call: { name: string; arguments: unknown }; result: { ok: boolean; value?: unknown } };
const CHUNK = 400, MAX_FEATURES = 40;

/** The fight's field on the level the party stands on, or null (not a dungeon level, or nobody on it). */
export function dungeonFight(base: DungeonBase | null | undefined, receipts: readonly Receipt[], locationId: string | null): DungeonFight | null {
  if (!locationId || base === undefined) return null;
  const state = replayDungeon(base, receipts);
  const level = state.levels[locationId], exploration = state.explorations[locationId];
  if (!level || !exploration?.party.length) return null;
  return fightOn(level, exploration);
}

export function fightOn(level: Level, exploration: Exploration): DungeonFight {
  const fog = fogOf(level, exploration);
  const { raster } = fog;
  const rock: Cell[] = [], shut: Cell[] = [];
  for (let i = 0; i < fog.known.length; i++) {
    if (!fog.known[i]) continue;
    const t = shown(raster.terrain[i]);
    const cell: Cell = [i % raster.cols, Math.floor(i / raster.cols)];
    if (t === T.rock) rock.push(cell);
    else if (t === T.closed) shut.push(cell);
  }
  const known = (cell: Cell) => fog.known[cellIndex(raster, cell[0], cell[1])] === 1;
  const features: Feature[] = [];
  for (let at = 0; at < rock.length; at += CHUNK) features.push({ key: `rock-${at / CHUNK + 1}`, kind: "wall", label: "rock", cells: rock.slice(at, at + CHUNK) });
  if (shut.length) features.push({ key: "shut-doors", kind: "wall", label: "closed door", cells: shut.slice(0, CHUNK) });
  for (const feature of level.features) {
    const cells = feature.cells.filter(known);
    if (cells.length) features.push({ ...feature, cells });
  }
  for (const light of level.lights) if (light.lit && known(light.cell))
    features.push({ key: `lamp-${light.key}`.slice(0, 60), kind: "light", label: light.label || light.kind, cells: [light.cell], radiusFeet: light.radiusFeet, dimRadiusFeet: light.dimRadiusFeet });
  const seen = (cell: Cell) => fog.seen[cellIndex(raster, cell[0], cell[1])] === 1;
  return {
    grid: { cols: level.grid.cols, rows: level.grid.rows, feetPerCell: 5 },
    ambient: level.ambient,
    features: features.slice(0, MAX_FEATURES),
    party: new Map(exploration.party.map((row) => [row.ref, row.cell])),
    foes: level.contents.filter((row) => row.kind === "foe" && row.placed && row.cell && seen(row.cell)).map((row) => ({ name: row.name, cell: row.cell! })),
  };
}

/** Where a fighter stands when the DM gave no cell: a walker on its cell; a foe on the first unused placed cell with its name. */
export function placeOnLevel(fight: DungeonFight, entity: { id: string; name: string }, used: Set<string>): Cell | null {
  const take = (cell: Cell) => { used.add(`${cell[0]},${cell[1]}`); return cell; };
  const walker = fight.party.get(entity.id);
  if (walker) return take(walker);
  const bare = (text: string) => text.trim().toLowerCase().replace(/^(a|an|the)\s+/, "");
  const name = bare(entity.name);
  const foe = name ? fight.foes.find((row) => !used.has(`${row.cell[0]},${row.cell[1]}`) && bare(row.name) === name) : undefined;
  return foe ? take(foe.cell) : null;
}
