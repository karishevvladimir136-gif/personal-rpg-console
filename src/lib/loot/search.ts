// Bind a search to the resolved die and the place the party actually stood
// when it was rolled. The persisted receipt keeps that binding across resumes.
import type { RecordedCheck } from "../gameplay/server-contracts.ts";
import { areaCells } from "../live2d/dungeon/level.ts";
import { replayDungeon, type DungeonBase } from "../live2d/dungeon/tool.ts";

type Receipt = { call: { name: string; arguments: unknown }; result: { ok: boolean; value?: unknown } };
type Context = { receipts: readonly Receipt[]; dungeon?: DungeonBase | null };
export type SearchTarget = { here: string; node: string | null; foe: string | null };

const SEARCH = /investigation|perception|search|расслед|анализ|внимат|восприят|обыск|поиск|ищ/iu;
export const searchCheck = (ask: { skill: string | null; reason: string }) => {
  // A skill explicitly named by the roll takes precedence over flavour text
  // (e.g. Athletics while "searching" for a way across).
  const skill = ask.skill?.trim();
  return SEARCH.test(skill || ask.reason);
};

export function searchRoom(ctx: Context, here: string) {
  const state = replayDungeon(ctx.dungeon, ctx.receipts);
  const level = state.levels[here];
  const cell = state.explorations[here]?.party[0]?.cell;
  const area = level && cell && level.areas.find((row) => areaCells(row, level.grid).some(([x, y]) => x === cell[0] && y === cell[1]));
  return { onLevel: !!level, node: area?.node ?? null };
}

export function searchRoll(ctx: Context, here: string | null, check: RecordedCheck, skill: string) {
  if (!here || check.kind !== "skill" || !searchCheck({ skill, reason: check.reason ?? "" })) return null;
  return { actorId: check.actorId, here, node: searchRoom(ctx, here).node, foe: check.targetId };
}

// Use the authoritative check (including rerolls), never a total or success
// supplied in tool arguments. A later unrelated die cannot erase a failure.
export function resolvedSearch(ctx: Context & { checks: readonly RecordedCheck[] }, actors: readonly string[], target: SearchTarget) {
  for (let i = ctx.checks.length - 1; i >= 0; --i) {
    const check = ctx.checks[i];
    if (check.kind !== "skill" || !actors.includes(check.actorId) || !check.id) continue;
    const roll = ctx.receipts.find(({ call, result }) => call.name === "roll" && result.ok &&
      (result.value as { checkId?: unknown } | undefined)?.checkId === check.id);
    const binding = (roll?.result.value as { search?: SearchTarget & { actorId: string } } | undefined)?.search;
    if (binding && binding.actorId === check.actorId && binding.here === target.here && binding.node === target.node &&
      binding.foe === target.foe && check.targetId === target.foe) return check;
  }
  return null;
}
