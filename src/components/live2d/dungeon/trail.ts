// A recording of an accepted walk. Never preview a proposed move as if it had happened.
// Hide new people until the last frame. Geometry can appear only under a server sight mask.
import type { DungeonView } from "../../../lib/live2d/dungeon/view";
import { unpackCells } from "../../../lib/live2d/dungeon/sight.ts";

type Point = { x: number; y: number };
const same = (a: Point, b: [number, number]) => a.x === b[0] && a.y === b[1];

export function walkFrames(before: DungeonView | null, after: DungeonView | null): DungeonView[] | null {
  const walk = after?.lastWalk;
  if (!before || !after || !walk?.seen || !walk.seen.length || walk.seen.length !== walk.cells.length - 1 ||
    before.locationId !== after.locationId || before.key === after.key ||
    before.grid.cols !== after.grid.cols || before.grid.rows !== after.grid.rows ||
    before.party.length !== after.party.length || !before.party[0] ||
    !same(before.party[0], walk.cells[0]) || !same(after.party[0], walk.cells[walk.cells.length - 1]) ||
    before.party.some((p, i) => p.ref !== after.party[i].ref)) return null;

  const { cols } = after.grid;
  const size = after.cells.length;
  // This may be a restore, several moves in one turn, or a different snapshot. Never splice unrelated views.
  if (walk.cells.some(([x, y]) => x >= cols || y >= after.grid.rows || after.fog[x + cols * y] === "0") ||
    [...before.fog].some((f, i) => f !== "0" && after.fog[i] === "0")) return null;
  const poses = [before];
  for (let step = 1; step < walk.cells.length - 1; step++) {
    const prev = poses[step - 1];
    const seen = unpackCells(walk.seen[step - 1], size);
    const visible = (p: Point) => !!seen[p.x + cols * p.y];
    const party = before.party.map((p, n) => {
      const cell = walk.cells[step - n];
      return cell ? { ...p, x: cell[0], y: cell[1] } : p;
    });
    const lamps = [
      ...before.lamps.filter((lamp) => !lamp.carried && visible(lamp)),
      ...before.party.flatMap((p, n) => {
        const source = before.lamps.find((l) => l.carried && p.x === l.x && p.y === l.y);
        return source ? [{ ...source, x: party[n].x, y: party[n].y }] : [];
      }),
    ];
    let fog = "", cells = "", light = "";
    for (let i = 0; i < size; i++) {
      if (seen[i] && after.fog[i] !== "0") {
        fog += "2";
        cells += prev.fog[i] === "0" ? after.cells[i] : prev.cells[i];
        light += "1"; // The renderer adds the warm lamp pool inside the approved mask.
      } else {
        fog += prev.fog[i] === "0" ? "0" : "1";
        cells += prev.cells[i];
        light += "0";
      }
    }
    poses.push({ ...before, party, lamps, fog, light, cells, foes: before.foes.filter(visible),
      people: before.people?.filter(visible), lastWalk: { cells: walk.cells.slice(0, step + 1), stop: "arrived" } });
  }
  poses.push(after);
  return poses;
}

/** Move the walkers and carried lights continuously. Do not interpolate fog or positions of non-party members. */
export function sampleWalk(frames: DungeonView[], progress: number): DungeonView {
  if (progress >= 1) return frames[frames.length - 1];
  if (progress <= 0) return frames[0];
  const t = (frames.length - 1) * progress;
  const i = Math.floor(t);
  const origin = frames[i], target = frames[i + 1];
  const party = origin.party.map((p, j) => ({
    ...p, x: p.x + (target.party[j].x - p.x) * (t - i), y: p.y + (target.party[j].y - p.y) * (t - i),
  }));
  const lamps = origin.lamps.map((lamp) => {
    const n = lamp.carried ? origin.party.findIndex((p) => p.x === lamp.x && p.y === lamp.y) : -1;
    return n < 0 ? lamp : { ...lamp, x: party[n].x, y: party[n].y };
  });
  return { ...origin, party, lamps };
}
