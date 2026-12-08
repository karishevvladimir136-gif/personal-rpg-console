// MERGE_PLAY_2B Part 1: the room's people for one battle state and one scene, matched by record (`entityId`), never by
// the sheet's order (EFFECTS_1 took the sheet's `people[].entityId` by index; the scene state now carries the id).
// A person the sheet places stands at the sheet's point (3C's), unless they walked in this fight's queue — then where
// their cell lies on the floor; a fighter the sheet does not name (a foe come in, a guest) stands at their cell's floor
// point. Pure: a test reads the same people the room draws.
import type { EngineBattleState } from "../live2d/engine/battle-state.ts";
import type { EngineEffect } from "../live2d/engine/effects.ts";
import type { EngineSceneState } from "../live2d/engine/scene-state.ts";
import { roomPoint, type FloorProjection, type RoomPerson } from "./effects-room.ts";

/** A plain floor for a painting nobody fitted by eye: the grid's far edge a little below the picture's middle, its near
 * edge at the bottom, a little wider than the picture there (the inn's fitted floor is 0.47 / 0.97 / 0.66 / 1.06). */
export function defaultProjection(grid: { cols: number; rows: number; feetPerCell: number }): FloorProjection {
  return { cols: grid.cols, rows: grid.rows, feetPerCell: grid.feetPerCell, back: 0.5, front: 0.97, backWidth: 0.7, frontWidth: 1.08 };
}

export function roomPeopleOf(battle: EngineBattleState, scene: EngineSceneState, projection: FloorProjection,
  options: { /** who keeps the sheet's point; default: everyone with a point of their own on the sheet */ sheetOwn?: ReadonlySet<string> } = {}): RoomPerson[] {
  // a walk names cells, not people: whoever stands on a walk's last cell walked in this fight's queue
  const walkedTo = new Set((battle.effects ?? []).flatMap((row) => (row.kind === "move" && "cell" in row.to ? [`${row.to.cell[0]},${row.to.cell[1]}`] : [])));
  const walked = new Set(battle.tokens.flatMap((row) => (row.entityId && walkedTo.has(`${row.x},${row.y}`) ? [row.entityId] : [])));
  const byEntity = new Map(battle.tokens.flatMap((row) => (row.entityId ? [[row.entityId, row] as const] : [])));
  const placed = new Set<string>();
  const people: RoomPerson[] = scene.people.map((person) => {
    const token = person.entityId ? byEntity.get(person.entityId) : undefined;
    if (token) placed.add(token.id);
    const own = person.entityId ? (options.sheetOwn ? options.sheetOwn.has(person.entityId) : person.poiKey !== null && person.x !== null) : false;
    const keepSheet = own && !(token && token.entityId && walked.has(token.entityId));
    const floor = token && !keepSheet ? roomPoint(projection, token.x + 0.5, token.y + 0.5) : null;
    return { ref: person.entityId, name: person.name, initials: person.initials, side: token?.side ?? person.side, role: person.role,
      x: floor?.x ?? person.x ?? 0.5, y: floor?.y ?? person.y ?? 0.8, cell: token ? [token.x, token.y] : null,
      hero: token?.hero ?? false, active: token?.active ?? false, down: token?.down ?? false, marks: token?.marks ?? [] };
  });
  // the fight's people the sheet does not name: where their cell lies on the floor
  for (const token of battle.tokens) {
    if (placed.has(token.id)) continue;
    const floor = roomPoint(projection, token.x + 0.5, token.y + 0.5);
    people.push({ ref: token.entityId ?? token.id, name: token.name, initials: token.initials, side: token.side, role: token.role ?? null, x: floor.x, y: floor.y,
      cell: [token.x, token.y], hero: token.hero, active: token.active, down: token.down, marks: token.marks ?? [] });
  }
  return people;
}

/** Who of the room's people the scene can draw itself (3C's figure at its point) this turn: standing, not walking,
 * not falling in the queue — the room layer draws the rest (a fall, a walk and a lying body are the room's poses). */
export function sceneDrawable(effects: readonly EngineEffect[] | undefined, people: readonly RoomPerson[]): Set<string> {
  const list = effects ?? [];
  const moving = new Set(list.flatMap((row) => ((row.kind === "fall" || row.kind === "lunge") && "entity" in row.to ? [row.to.entity, ...(row.from && "entity" in row.from ? [row.from.entity] : [])] : [])));
  // a walk names cells, not people: the walker is whoever stands on its last cell
  const walkedTo = new Set(list.flatMap((row) => (row.kind === "move" && "cell" in row.to ? [`${row.to.cell[0]},${row.to.cell[1]}`] : [])));
  return new Set(people.flatMap((row) => (row.ref && !row.down && !moving.has(row.ref) && !(row.cell && walkedTo.has(`${row.cell[0]},${row.cell[1]}`)) ? [row.ref] : [])));
}
