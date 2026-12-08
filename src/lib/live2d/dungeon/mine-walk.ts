// DUNGEON_1 Part 4: the 20-turn headless walk on the synthetic three-level mine (no model-as-player harness exists, so
// the walk is scripted). Each turn is what a player asked and what the DM did with the one dungeon tool; a walk is the
// player's click toward a goal (the known cell nearest it, as the map would send). Run on the tool's own path
// (applyDungeon + the consistency check), it gives every turn's payload and counts — the proof script replays the same
// concrete calls through the DM loop on PGlite, and the preview draws them. Pure.
import { ToolReject } from "../../gameplay/dm-loop/shadow.ts";
import type { Cell, Level } from "./level.ts";
import type { DoorAct, Exploration } from "./explore.ts";
import { fogOf } from "./explore.ts";
import { applyDungeon, baseState, type DungeonState } from "./tool.ts";
import { levelProblems } from "./plan.ts";
import { fightOn } from "./fight.ts";
import { dungeonLevelsView, type DungeonLevelsView } from "./view.ts";
import { unpackCells } from "./sight.ts";
import { LEVEL1_ADIT, LEVEL1_GALLERY, LEVEL1_PLAN, LEVEL1_STORE, LEVEL1_SUMP, LEVEL2_PLAN, LEVEL2_ROOMS, LEVEL3_PLAN, LEVEL3_ROOMS, MINE_IDS, MINE_PARTY, mineLocations, resolvedFor, walkToward } from "./mine-fixture.ts";
import type { EngineLanguage } from "../engine/battle-state.ts";

type Depth = 1 | 2 | 3;
const LEVEL: Record<Depth, string> = { 1: MINE_IDS.level1, 2: MINE_IDS.level2, 3: MINE_IDS.level3 };
export type WalkStep =
  | { call: Record<string, unknown> }
  | { enter: Depth; cell: Cell }
  | { toward: Depth; goal: Cell; untilFoes?: boolean }
  | { door: Depth; key: string; act: DoorAct; checked?: boolean }
  | { fight: Depth };
export type WalkTurn = { player: string; on: Depth; steps: WalkStep[] };

const at = (depth: Depth, call: Record<string, unknown>) => ({ ...call, levelRef: LEVEL[depth] });
export const MINE_WALK: WalkTurn[] = [
  { player: "We climb down the adit, torch lit.", on: 1, steps: [{ call: LEVEL1_PLAN }, { call: LEVEL1_ADIT }, { enter: 1, cell: [4, 15] }] },
  { player: "East along the drift.", on: 1, steps: [{ toward: 1, goal: [14, 14] }] },
  { player: "I try the door on the left.", on: 1, steps: [{ toward: 1, goal: [15, 14] }, { door: 1, key: "store-door", act: "open" }] },
  { player: "I pick the lock.", on: 1, steps: [{ call: LEVEL1_STORE }, { door: 1, key: "store-door", act: "unlock", checked: true }, { door: 1, key: "store-door", act: "open" }] },
  { player: "Into the store.", on: 1, steps: [{ toward: 1, goal: [15, 10] }] },
  { player: "Back to the drift, and on east.", on: 1, steps: [{ toward: 1, goal: [21, 14] }] },
  { player: "Round the bend, quietly.", on: 1, steps: [{ call: LEVEL1_GALLERY }, { toward: 1, goal: [31, 9], untilFoes: true }, { fight: 1 }] },
  { player: "We fight them.", on: 1, steps: [{ call: at(1, { action: "place", content: "scav-1", remove: true }) }, { call: at(1, { action: "place", content: "scav-2", placed: false }) }] },
  { player: "Into the gallery.", on: 1, steps: [{ toward: 1, goal: [30, 12] }] },
  { player: "The door to the north.", on: 1, steps: [{ toward: 1, goal: [30, 6] }, { door: 1, key: "winze-door", act: "open" }, { toward: 1, goal: [30, 2] }] },
  { player: "Down the winze ladder.", on: 2, steps: [{ toward: 1, goal: [30, 1] }, { call: LEVEL2_PLAN }, { call: LEVEL2_ROOMS }, { enter: 2, cell: [4, 4] }] },
  { player: "Along the low passage.", on: 2, steps: [{ toward: 2, goal: [12, 4] }] },
  { player: "Into the stope, carefully.", on: 2, steps: [{ toward: 2, goal: [24, 6], untilFoes: true }, { fight: 2 }] },
  { player: "We fight the pale thing.", on: 2, steps: [{ call: at(2, { action: "place", content: "lurker", remove: true }) }, { toward: 2, goal: [19, 8] }] },
  { player: "Down the rope.", on: 3, steps: [{ call: LEVEL3_PLAN }, { call: LEVEL3_ROOMS }, { enter: 3, cell: [3, 3] }] },
  { player: "We look round the old gallery.", on: 3, steps: [{ toward: 3, goal: [9, 5] }] },
  { player: "Back up the rope.", on: 2, steps: [{ toward: 3, goal: [3, 3] }, { enter: 2, cell: [19, 8] }] },
  { player: "Back to the ladder.", on: 2, steps: [{ toward: 2, goal: [4, 4] }] },
  { player: "Up the ladder.", on: 1, steps: [{ enter: 1, cell: [30, 1] }, { toward: 1, goal: [30, 8] }] },
  { player: "Back to the adit — that spoil heap by the wall bothers me.", on: 1, steps: [{ toward: 1, goal: [5, 17] }, { door: 1, key: "crawl-hatch", act: "find", checked: true }, { call: LEVEL1_SUMP }] },
];

export type WalkCall = { args: Record<string, unknown>; depth: Depth; checked: boolean; ok: boolean; said: string };
export type WalkRecord = {
  turn: number; player: string; on: Depth; calls: WalkCall[]; views: DungeonLevelsView;
  /** The fight of this turn started on the level's own grid (fightOn: the same cols × rows, the party on its cells). */
  fight: { depth: Depth; grid: [number, number]; levelGrid: [number, number]; party: number; foesSeen: number } | null;
  known: Record<Depth, number>;
};

const depthOf = (id: string): Depth => (id === MINE_IDS.level2 ? 2 : id === MINE_IDS.level3 ? 3 : 1);
const bits = (ex: Exploration | undefined, level: Level | undefined) => (ex && level ? unpackCells(ex.known, level.grid.cols * level.grid.rows).reduce((s, v) => s + v, 0) : 0);

/** The walk, turn by turn: the concrete calls (with the cells the clicks resolved to), each turn's payload and counts. */
export function runMineWalk(language: EngineLanguage = "en", turns: readonly WalkTurn[] = MINE_WALK): WalkRecord[] {
  let state: DungeonState = baseState(null);
  const out: WalkRecord[] = [];
  const apply = (depth: Depth, args: Record<string, unknown>, checked = false): WalkCall => {
    const level = LEVEL[depth];
    const resolved = resolvedFor(level, depth, { refs: Object.fromEntries([MINE_IDS.mouth, MINE_IDS.level1, MINE_IDS.level2, MINE_IDS.level3].map((id) => [id, id])),
      ...(args.action === "enter" ? { walkers: MINE_PARTY } : {}), ...(args.action === "door" ? { checked } : {}) });
    try {
      const before = state.levels[level] ?? null;
      const applied = applyDungeon(state, args, resolved);
      if (["plan", "room", "promise", "place"].includes(String(args.action))) {
        const problems = levelProblems(applied.level, before, state.explorations[level] ?? null, mineLocations);
        if (problems.length) return { args, depth, checked, ok: false, said: problems.join(" ") };
      }
      state = applied.state;
      return { args, depth, checked, ok: true, said: applied.said };
    } catch (error) {
      if (error instanceof ToolReject) return { args, depth, checked, ok: false, said: error.message };
      throw error;
    }
  };
  turns.forEach((turn, index) => {
    const calls: WalkCall[] = [];
    let fight: WalkRecord["fight"] = null;
    for (const step of turn.steps) {
      if ("call" in step) calls.push(apply(depthOf(String(step.call.levelRef)), step.call));
      else if ("enter" in step) calls.push(apply(step.enter, { action: "enter", levelRef: LEVEL[step.enter], cell: step.cell }));
      else if ("door" in step) calls.push(apply(step.door, { action: "door", levelRef: LEVEL[step.door], door: step.key, act: step.act }, !!step.checked));
      else if ("toward" in step) {
        for (let click = 0; click < (step.untilFoes ? 5 : 1); click++) {
          const level = state.levels[LEVEL[step.toward]], ex = state.explorations[LEVEL[step.toward]];
          const walked = walkToward(level, ex, step.goal);
          const cell = walked.walked.at(-1);
          if (!cell || walked.walked.length < 2) break;
          calls.push(apply(step.toward, { action: "walk", levelRef: LEVEL[step.toward], cell }));
          if (walked.stop === "foes") break;
        }
      } else if ("fight" in step) {
        const level = state.levels[LEVEL[step.fight]], ex = state.explorations[LEVEL[step.fight]];
        const field = fightOn(level, ex);
        fight = { depth: step.fight, grid: [field.grid.cols, field.grid.rows], levelGrid: [level.grid.cols, level.grid.rows], party: field.party.size, foesSeen: field.foes.length };
      }
    }
    const views = dungeonLevelsView({ levels: Object.values(state.levels), explorations: Object.values(state.explorations) }, LEVEL[turn.on], language);
    out.push({ turn: index + 1, player: turn.player, on: turn.on, calls, views, fight,
      known: { 1: bits(state.explorations[LEVEL[1]], state.levels[LEVEL[1]]), 2: bits(state.explorations[LEVEL[2]], state.levels[LEVEL[2]]), 3: bits(state.explorations[LEVEL[3]], state.levels[LEVEL[3]]) } });
  });
  return out;
}

/** The state after the walk (for the checks that need the private level: where the foes are, what is not laid). */
export function mineWalkState(turns: readonly WalkTurn[] = MINE_WALK): DungeonState {
  let state = baseState(null);
  for (const record of runMineWalk("en", turns)) for (const call of record.calls) if (call.ok) {
    const level = String(call.args.levelRef);
    const depth = depthOf(level);
    state = applyDungeon(state, call.args, resolvedFor(level, depth, { refs: Object.fromEntries([MINE_IDS.mouth, MINE_IDS.level1, MINE_IDS.level2, MINE_IDS.level3].map((id) => [id, id])),
      ...(call.args.action === "enter" ? { walkers: MINE_PARTY } : {}), ...(call.args.action === "door" ? { checked: call.checked } : {}) })).state;
  }
  return state;
}
export { fogOf };
