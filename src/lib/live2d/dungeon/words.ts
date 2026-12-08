// DUNGEON_1 Part 2 (items 4a, 5): the DM's dungeon block — the short text the DM reads every turn on a level instead of
// the map it cannot see. Two halves: what the party sees, in measured words (`battlefield.ts`-style: «the passage runs
// 30 ft north; a door on the east wall, shut; light under it»), which is all the narration may show; and what the DM
// alone knows (who waits beyond the light and how far, the rooms of the graph not laid yet, the promises). The craft
// lines are notes for the DM's layer — how a good DM thinks about a place — never rules that score or refuse a plan;
// they appear only while the graph is being laid. Pure; DM-private (never sent to the client).
import type { Cell, Level } from "./level.ts";
import { fogOf, foesInSight, type Exploration, type Fog } from "./explore.ts";
import { cellIndex, passable, T } from "./sight.ts";
import { sideLaid } from "./plan.ts";

type Language = "ru" | "en";
const compass = (dx: number, dy: number): string => {
  if (!dx && !dy) return "here";
  const a = (Math.atan2(dx, -dy) * 180) / Math.PI;
  return ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"][((Math.round(a / 45) % 8) + 8) % 8];
};
const feet = (a: Cell, b: Cell, per: number) => Math.round(Math.hypot(a[0] - b[0], a[1] - b[1])) * per;
const span = (cells: Cell[], per: number) => {
  const xs = cells.map(([x]) => x), ys = cells.map(([, y]) => y);
  return `${(Math.max(...xs) - Math.min(...xs) + 1) * per} × ${(Math.max(...ys) - Math.min(...ys) + 1) * per} ft`;
};

/** The craft notes (DUNGEON_1 4a): a few lean lines of how a good DM thinks about a place — read while laying the graph. */
export const DUNGEON_CRAFT = [
  "Lay the level from what the story already knows and has promised (the DM-only notes), not from invention; the map follows your design.",
  "Non-linear: loops, more than one way from the entrance to the climax, a short cut or secret way that skips or loops back, a second way in where the story allows.",
  "Five beats, not five rooms: entrance and guardian (why it is still dangerous), a puzzle or a talk, a setback (a choice, a clock), the climax (more than one way to win), the reward or the turn. Place the beats on the graph; improvise the rest.",
  "A reason for the shape: a mine is galleries off a main drift with the works where the ore was; a crypt is a plan; a cave is water's work. Name it.",
  "A landmark the party will know coming back; stairs, a shaft or a chimney to the next level, not always where they arrived. Leave out what is not needed.",
  "The dial is yours: «this crypt is all of it» (lay every room now) or «I know the gate and the chief; the rest as they go» (lay each room in the turn they reach it). Stay open to what the party does.",
];

/** The tool's grammar in a few words, for the block (the tool's own description carries the rest). */
const GRAMMAR = "Grid cells are 5 ft, x to the east, y to the south (north is up). Rooms and passages are areas (rects x, y, w, h and loose cells) cut out of rock; a door takes its own cell between two areas (or between an area and a node not laid yet).";

/** What the party sees now, in measured words — the only thing the narration may show (the map shows the same). */
export function whatTheySee(level: Level, exploration: Exploration, fog: Fog = fogOf(level, exploration)): string {
  if (!exploration.party.length) return "nobody of the party is on this level";
  const per = level.grid.feetPerCell;
  const { raster } = fog;
  const leader = exploration.party[0];
  const seenFloor: Cell[] = [];
  for (let i = 0; i < fog.seen.length; i++) if (fog.seen[i] && passable(raster.terrain[i])) seenFloor.push([i % raster.cols, Math.floor(i / raster.cols)]);
  const parts: string[] = [];
  const byArea = new Map<string, Cell[]>();
  for (const cell of seenFloor) { const key = raster.areaOf[cellIndex(raster, cell[0], cell[1])]; if (key) byArea.set(key, [...(byArea.get(key) ?? []), cell]); }
  for (const [key, cells] of byArea) {
    const row = level.areas.find((item) => item.key === key)!;
    const name = row.kind === "passage" ? `a passage${row.label ? ` (${row.label})` : ""}` : level.nodes.find((item) => item.key === row.node)?.name ?? row.label ?? key;
    const far = cells.reduce((best, cell) => (feet(cell, leader.cell, per) > feet(best, leader.cell, per) ? cell : best), cells[0]);
    parts.push(row.kind === "passage"
      ? `${name} running ${compass(far[0] - leader.cell[0], far[1] - leader.cell[1])} ${feet(far, leader.cell, per)} ft as far as the light goes`
      : `${name}: about ${span(cells, per)} in the light`);
  }
  for (const door of level.doors) {
    const i = cellIndex(raster, door.cell[0], door.cell[1]);
    if (!fog.seen[i] || door.state === "secret") continue;
    const beyond = ([[-1, 0], [1, 0], [0, -1], [0, 1]] as const).map(([dx, dy]) => cellIndex(raster, door.cell[0] + dx, door.cell[1] + dy)).filter((j) => j >= 0 && !fog.seen[j]);
    const glow = door.state !== "open" && beyond.some((j) => fog.light[j] > 0);
    parts.push(`a door ${compass(door.cell[0] - leader.cell[0], door.cell[1] - leader.cell[1])} at (${door.cell[0]}, ${door.cell[1]}), ${door.state === "locked" ? "shut (locked — they do not know until they try)" : door.state}${glow ? ", light under it" : ""}${door.label ? ` — ${door.label}` : ""}`);
  }
  for (const exit of level.exits) if (exit.cell && fog.seen[cellIndex(raster, exit.cell[0], exit.cell[1])]) parts.push(`${exit.kind} ${exit.direction} at (${exit.cell[0]}, ${exit.cell[1]})${exit.label ? ` — ${exit.label}` : ""}`);
  for (const row of level.contents) if (row.kind !== "foe" && row.cell && row.placed !== false && fog.seen[cellIndex(raster, row.cell[0], row.cell[1])]) parts.push(`${row.name} at (${row.cell[0]}, ${row.cell[1]})`);
  for (const light of level.lights) if (light.lit && fog.seen[cellIndex(raster, light.cell[0], light.cell[1])]) parts.push(`${light.label || light.kind} burning at (${light.cell[0]}, ${light.cell[1]})`);
  const inSight = foesInSight(level, fog);
  for (const foe of inSight) parts.push(`${foe.name} at (${foe.cell![0]}, ${foe.cell![1]}), ${feet(foe.cell!, leader.cell, per)} ft ${compass(foe.cell![0] - leader.cell[0], foe.cell![1] - leader.cell[1])}, ${fog.light[cellIndex(raster, foe.cell![0], foe.cell![1])] === 2 ? "in the light" : "in dim light"}`);
  return parts.join("; ") || "nothing but the dark round them";
}

export function dungeonBlock(level: Level, exploration: Exploration | null, language: Language = "en"): string {
  void language;
  const lines: string[] = [];
  const per = level.grid.feetPerCell;
  const laid = new Set(level.areas.map((row) => row.node).filter(Boolean) as string[]);
  lines.push(`Dungeon — ${level.name || "a level"} (level ${level.depth}; ${level.grid.cols} × ${level.grid.rows} cells of ${per} ft; ${level.dial === "whole" ? "the graph is the whole dungeon" : "the graph grows as they go"}${level.reason ? `; the shape: ${level.reason}` : ""}).`);
  if (!level.nodes.length) {
    lines.push("No graph yet. At this first step down, lay the level's graph with dungeon plan (nodes, links with their loops and short cuts, doors, the ways off the level, where the beats sit) and the room the party stands in with dungeon room; then dungeon enter puts the party on its floor.");
    lines.push(GRAMMAR, ...DUNGEON_CRAFT.map((row) => `- ${row}`));
    return lines.join("\n");
  }
  if (!exploration?.party.length) {
    lines.push("The party is not on this level's grid yet: lay the room they arrive in (dungeon room) and put them there (dungeon enter, the cell they stand on).");
  }
  const fog = exploration ? fogOf(level, exploration) : null;
  if (exploration?.party.length && fog) {
    const { raster } = fog;
    const leader = exploration.party[0];
    const here = raster.areaOf[cellIndex(raster, leader.cell[0], leader.cell[1])];
    const area = level.areas.find((row) => row.key === here);
    const node = level.nodes.find((row) => row.key === area?.node);
    lines.push(`The party (marching order): ${exploration.party.map((row) => `${row.name} (${row.cell[0]}, ${row.cell[1]})${row.light?.lit ? ` with a ${row.light.kind}, ${row.light.radiusFeet} ft bright / ${row.light.dimRadiusFeet} ft dim` : ""}`).join("; ")}. ${area ? `In ${area.kind === "passage" ? `the passage ${area.label || area.key}` : node?.name ?? area.key}.` : ""}`);
    const inSight = foesInSight(level, fog);
    lines.push(`They see (say only this; the map shows the same): ${whatTheySee(level, exploration, fog)}.`);
    if (inSight.length) lines.push(`Foes in sight: the encounter starts here, on this grid — combat start with the level's grid (${level.grid.cols} × ${level.grid.rows}), the party where they stand, the foes where they are.`);
    // What only the DM knows.
    const hidden = level.contents.filter((row) => row.kind === "foe" && row.placed && row.cell && !inSight.includes(row) && !(row.hp && row.hp.current <= 0));
    const near = hidden.map((row) => ({ row, d: feet(row.cell!, leader.cell, per) })).filter((row) => row.d <= 90).sort((a, b) => a.d - b.d).slice(0, 6);
    if (near.length) lines.push(`Beyond the light (you know; they do not — sounds, a smell, a draught are yours to give): ${near.map(({ row, d }) => `${row.name} in ${level.nodes.find((n) => n.key === row.node)?.name ?? row.node} at (${row.cell![0]}, ${row.cell![1]}), ${d} ft ${compass(row.cell![0] - leader.cell[0], row.cell![1] - leader.cell[1])}`).join("; ")}.`);
    const last = exploration.lastWalk;
    if (last && last.stop !== "arrived" && last.cells.length) lines.push(`The last walk stopped at (${last.cells[last.cells.length - 1][0]}, ${last.cells[last.cells.length - 1][1]}): ${last.stop}.`);
  }
  // The graph: what the story knows, laid or not.
  lines.push(`Graph: ${level.nodes.map((row) => `${row.key} «${row.name}»${row.beat ? ` [${row.beat}]` : ""}${laid.has(row.key) ? "" : " (not laid)"}${row.landmark ? " landmark" : ""}`).join("; ")}.`);
  lines.push(`Ways: ${level.links.map((row) => `${row.from}–${row.to} ${row.kind}${row.door ? ` ${row.door}` : ""}${row.shortcut ? " short cut" : ""}`).join("; ") || "none"}${level.exits.length ? `; off the level: ${level.exits.map((row) => `${row.kind} ${row.direction} in ${row.node}${row.cell ? ` at (${row.cell[0]}, ${row.cell[1]})` : ""}`).join("; ")}` : ""}.`);
  // Thresholds: a way from what is laid to a node that is not — the DM lays that room when the party reaches it.
  const pending: string[] = [];
  for (const door of level.doors) if (!sideLaid(level, door.between[1]) && door.state !== "secret") pending.push(`${door.between[1]} behind the door at (${door.cell[0]}, ${door.cell[1]})`);
  for (const link of level.links) {
    const a = laid.has(link.from), b = laid.has(link.to);
    if (a === b) continue;
    const far = a ? link.to : link.from;
    if (!pending.some((row) => row.startsWith(`${far} `))) pending.push(`${far} by the ${link.kind} from ${a ? link.from : link.to}`);
  }
  if (pending.length) lines.push(`Not laid yet (lay each with dungeon room in the turn the party reaches it — its geometry, who is in it now, what it holds): ${pending.slice(0, 8).join("; ")}.`);
  if (level.promises.length) lines.push(`You told the player (these bind the graph): ${level.promises.slice(-6).map((row) => `${row.node}: ${row.text}`).join("; ")}.`);
  if (level.dial === "growing" && level.nodes.length < 4) lines.push(...DUNGEON_CRAFT.slice(1, 3).map((row) => `- ${row}`));
  lines.push(GRAMMAR);
  return lines.join("\n").slice(0, 4000);
}

export { T };
