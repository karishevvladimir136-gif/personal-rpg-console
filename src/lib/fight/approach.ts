// A rejected melee attack cannot spend movement, change initiative, roll, or turn a sword into a ranged attack.
// Offer one conservative straight approach. The ordinary combat move revalidates it if the DM chooses it.
import { distanceFeet, insideGrid, lineCells, moveCost, sight } from "../live2d/battle/geometry.ts";
import type { Field } from "../live2d/battle/contracts.ts";
import type { Fighter } from "../live2d/battle/battlefield.ts";

export function meleeApproach(field: Field, fighters: Fighter[], actor: Fighter, target: Fighter) {
  const a = actor.placement, b = target.placement;
  if (a.x === null || a.y === null || b.x === null || b.y === null || actor.combatant.withdrawn || field.pendingReaction) return null;
  if (field.activeParticipantId && field.activeParticipantId !== actor.participantId || actor.combatant.economy.action === false) return null;
  const from = { x: a.x, y: a.y }, to = { x: b.x, y: b.y };
  if (!insideGrid(field, from) || !insideGrid(field, to)) return null;
  const budget = actor.combatant.economy.moveFeet;
  const occupied = new Set(fighters.filter(f => f.participantId !== actor.participantId && !f.combatant.withdrawn)
    .map(f => `${f.placement.x},${f.placement.y}`));
  for (const cell of lineCells(from, to).slice(1, -1).reverse()) {
    const path = moveCost(field, from, cell);
    if (path.blocked || path.feet > budget || path.cells.slice(1).some(p => occupied.has(`${p.x},${p.y}`))) continue;
    if (path.crossed.some(f => f.kind === "burning" || (f.kind === "cover" && f.cover === "full")) || !sight(field, cell, to).visible) continue;
    const remaining = distanceFeet({ ...a, ...cell }, b, field.grid.feetPerCell);
    if (remaining !== null) return { ...cell, cost: path.feet, remaining };
  }
  return null;
}
