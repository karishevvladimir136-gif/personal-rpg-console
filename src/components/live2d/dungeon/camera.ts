// Public data only. Camera coordinates are measured in cells, independent of device pixels.
import type { DungeonView } from "../../../lib/live2d/dungeon/view";
import { frameFor, type DungeonFrame } from "./draw.ts";

export type Camera = { x: number; y: number; cell: number };
type Point = { x: number; y: number };
type Size = { width: number; height: number };

const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));

/** Keep the current group together, allowing headroom in the direction of a visible decision.
 * An unknown cell cannot affect the choice. Remembered levels open at overview scale. */
export function followCamera(view: DungeonView, size: Size): Camera {
  const { width, height } = size;
  const { cols, rows } = view.grid;
  const overview = Math.min(width / cols, height / rows);
  const leader = view.party[0];
  if (!leader) return { x: cols / 2, y: rows / 2, cell: overview };
  const visible = (row: Point) => view.fog[row.y * cols + row.x] === "2";
  const distance = (p: Point) => Math.hypot(p.x - leader.x, p.y - leader.y);
  // A closer door must not pull the encounter named in the readout off a narrow screen.
  const encounter = view.lastWalk?.stop === "foes" ? view.foes.find(visible) : undefined;
  const focus = encounter ?? [...view.foes, ...(view.people ?? []), ...view.doors, ...view.things, ...view.exits]
    .filter((p) => visible(p) && distance(p) > 0 && distance(p) <= 8)
    .sort((a, b) => distance(a) - distance(b))[0];
  const group: Point[] = focus ? [...view.party, focus] : view.party;
  const xs = group.map((p) => p.x), ys = group.map((p) => p.y);
  const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
  const fit = Math.min(width / (right - left + 3), height / (bottom - top + 3));
  const wanted = clamp(Math.min(width / 13, height / 10), 24, 62);
  return { x: (left + right + 1) / 2, y: (top + bottom + 1) / 2, cell: Math.max(overview, Math.min(wanted, fit)) };
}

export function cameraFrame(view: DungeonView, size: Size, camera: Camera | "overview"): DungeonFrame {
  const { width, height } = size;
  const { cols, rows } = view.grid;
  if (camera === "overview") return frameFor(view, width, height);
  const cell = clamp(camera.cell, Math.min(width / cols, height / rows), 120);
  const start = (n: number, center: number, extent: number) => n * cell <= extent
    ? (extent - n * cell) / 2
    : clamp(extent / 2 - center * cell, extent - n * cell, 0);
  return { ...size, cell, x0: start(cols, camera.x, width), y0: start(rows, camera.y, height) };
}

/** Drag by CSS pixels. Begin at the actual clipped frame, to avoid a jump at the edges. */
export function panCamera(frame: DungeonFrame, dx: number, dy: number): Camera {
  return { cell: frame.cell, x: (frame.width / 2 - frame.x0 - dx) / frame.cell, y: (frame.height / 2 - frame.y0 - dy) / frame.cell };
}

/** Resolve labels, keyboard and pointer actions from exactly the same drawing. */
export function inspectCell(view: DungeonView, x: number, y: number): { label: string; intent: string | null } | null {
  const here = (p: Point) => p.x === x && p.y === y;
  const person = view.people?.find(here);
  if (person) return { label: person.name, intent: person.intent };
  const foe = view.foes.find(here);
  if (foe) return { label: foe.name, intent: view.language === "ru" ? `Присматриваюсь к противнику (${foe.name}).` : `I study ${foe.name}.` };
  const door = view.doors.find(here);
  if (door) return { label: door.label || (view.language === "ru" ? "Дверь" : "Door"), intent: door.intent };
  const exit = view.exits.find(here);
  if (exit) return { label: exit.label || (view.language === "ru" ? "Переход" : "Exit"), intent: exit.intent };
  const thing = view.things.find(here);
  if (thing) return { label: thing.name, intent: thing.intent };
  const walker = view.party.find(here);
  return walker ? { label: walker.name, intent: null } : null;
}

/** Image association includes delivered visibility (view key) even when two cuts share the same URL. */
export const pictureKey = (view: DungeonView | null, url: string | null) => view && url
  ? JSON.stringify([view.locationId, view.key, url]) : null;
