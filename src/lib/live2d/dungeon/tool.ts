// DUNGEON_1 Parts 1–2: the DM's one dungeon tool. Every call is checked against the turn's dungeon state — the levels and
// the party's exploration as they stood when the turn began (loaded after the claim, `DungeonBase`), with this turn's
// earlier accepted dungeon calls replayed on top (their arguments and the references they resolved are on their
// receipts, so a resumed turn rebuilds the same state). Nothing is written during the turn: after the commit the server
// saves the replayed state (dungeonAfter → the dungeon store). A rejected call returns the reason to the model, the turn
// goes on (CLAUDE.md principle 3). Pure, apart from the shadow's references.
import { ToolReject } from "../../gameplay/dm-loop/shadow.ts";
import { emptyLevel, type Cell, type Level, type LightKind } from "./level.ts";
import { carried, doorAct, enterLevel, remember, reframeExploration, setCarried, walkParty, type DoorAct, type Exploration, type Walker } from "./explore.ts";
import { applyPlace, applyPlan, applyPromise, applyRoom, cellArg, levelProblems, type Locations } from "./plan.ts";
import { whatTheySee } from "./words.ts";
import { parseField, parsePlacement } from "../battle/contracts.ts";
import { cellIndex, walkable } from "./sight.ts";
import { foesInSight, fogOf, fogCounts } from "./explore.ts";

export type DungeonBase = { levels: Level[]; explorations: Exploration[];
  /** The store's row revisions as read (the save names them; absent in a fresh state). */
  revisions?: { levels: Record<string, number>; explorations: Record<string, number> } };
export type DungeonState = { levels: Record<string, Level>; explorations: Record<string, Exploration> };
/** What a call resolved through the shadow (so a replay needs no shadow). */
export type Resolved = { level: string; parent: string | null; name: string; depth: number; refs?: Record<string, string>; walkers?: Omit<Walker, "cell">[]; checked?: boolean; actor?: string;
  /** A fight on this level ended since the walkers last moved: where the party stood at its end (taken once). */
  fight?: { id: string; cells: Record<string, Cell> };
  /** enter: the last fight on the level so far (older fights never move the party). */
  synced?: string };
type Receipt = { call: { name: string; arguments: unknown }; result: { ok: boolean; value?: unknown } };
type Args = Record<string, unknown>;
/** The few things of the turn's shadow state the tool reads. */
export type DungeonShadow = {
  snapshot: { publicState: { current_location_id: string | null }; locations: readonly { id: string; name: string; campaign_id: string; detail?: { parentId?: string } | null }[];
    entities: readonly { id: string; name: string }[] };
  /** The fights (DUNGEON_1: after a fight the walkers stand where the fight left them). */
  runtime?: { encounters: readonly { id: string; status: string; updated_at?: string; public_field?: unknown }[];
    participants: readonly { encounter_id: string; entity_id: string | null; public_position: unknown }[] };
  resolve(value: unknown, families: ("locations" | "entities")[], what: string): { id: string };
  partyIds(): string[];
  /** All controlled companions are player characters at a company table. */
  readonly company?: boolean;
};

export { DUNGEON_ACTIONS, DUNGEON_TOOL } from "./tool-schema.ts";

const clone = (state: DungeonState): DungeonState => ({ levels: { ...state.levels }, explorations: { ...state.explorations } });
export function baseState(base: DungeonBase | null | undefined): DungeonState {
  const state: DungeonState = { levels: {}, explorations: {} };
  for (const level of base?.levels ?? []) state.levels[level.locationId] = level;
  for (const row of base?.explorations ?? []) state.explorations[row.locationId] = row;
  return state;
}
const fail = (reason: string, hint: string | null = null): never => { throw new ToolReject(reason, hint); };

/** One accepted call applied to the state (the handler and the replay both come here). Throws ToolReject when the call
 * cannot stand. `said`: the server's words of what happened. */
export function applyDungeon(state: DungeonState, args: Args, resolved: Resolved): { state: DungeonState; level: Level; said: string } {
  const next = clone(state);
  const before = state.levels[resolved.level] ?? emptyLevel({ locationId: resolved.level, parentLocationId: resolved.parent, name: resolved.name, depth: resolved.depth });
  let level = before;
  let exploration = state.explorations[resolved.level] ?? null;
  let said = "";
  // after a fight on this level: the walkers stand where the fight left them (on open floor of this level only)
  if (resolved.fight && exploration && exploration.fightSynced !== resolved.fight.id) {
    const raster = fogOf(before, exploration).raster;
    const moved = exploration.party.map((row) => {
      const cell = resolved.fight!.cells[row.ref];
      return cell && walkable(raster, cellIndex(raster, cell[0], cell[1])) ? { ...row, cell: [cell[0], cell[1]] as Cell } : row;
    });
    exploration = remember(before, { ...exploration, party: moved, fightSynced: resolved.fight.id });
  }
  switch (args.action) {
    case "plan": level = applyPlan(before, args, (ref) => resolved.refs?.[ref] ?? null); said = `The graph of ${level.name || "the level"}: ${level.nodes.length} nodes, ${level.links.length} ways.`; break;
    case "room": level = applyRoom(before, args); said = `Laid: ${typeof args.node === "string" ? args.node : "the room"}.`; break;
    case "promise": level = applyPromise(before, args, null); said = "Recorded: it binds the graph."; break;
    case "place": level = applyPlace(before, args); said = "Placed."; break;
    case "enter": {
      const cell = cellArg(args.cell);
      if (!cell) fail("enter needs the cell the party stands on.");
      const entered = enterLevel(before, exploration, resolved.walkers ?? [], cell!);
      if ("error" in entered) fail(entered.error);
      exploration = (entered as { exploration: Exploration }).exploration;
      if (resolved.synced) exploration = { ...exploration, fightSynced: resolved.synced };
      said = `The party stands at (${cell![0]}, ${cell![1]}).`;
      break;
    }
    case "walk": {
      const cell = cellArg(args.cell);
      if (!cell) fail("walk needs the cell to walk to.");
      if (!exploration?.party.length) fail("The party is not on this level: dungeon enter first.");
      const walked = walkParty(before, exploration!, cell!);
      if (walked.reason) fail(walked.reason);
      exploration = walked.exploration;
      const end = walked.walked[walked.walked.length - 1];
      said = walked.stop === "foes"
        ? `They walked ${(walked.walked.length - 1) * before.grid.feetPerCell} ft and stopped at (${end[0]}, ${end[1]}): ${walked.foes.map((row) => row.name).join(", ")} came into sight. Start the fight here, on this grid.`
        : walked.stop === "blocked"
          ? `They stopped at (${end[0]}, ${end[1]}). Something blocks the way.`
          : `They walked ${(walked.walked.length - 1) * before.grid.feetPerCell} ft to (${end[0]}, ${end[1]}); ${walked.revealed} new cells seen.`;
      break;
    }
    case "door": {
      if (!exploration?.party.length) fail("The party is not on this level: dungeon enter first.");
      const done = doorAct(before, exploration!, String(args.door ?? ""), (args.act ?? "open") as DoorAct, resolved.checked === true);
      if ("error" in done) fail(done.error);
      const ok = done as { level: Level; exploration: Exploration; said: string };
      level = ok.level; exploration = ok.exploration; said = ok.said;
      break;
    }
    case "light": {
      if (typeof args.light === "string") {
        const found = before.lights.find((row) => row.key === args.light);
        if (!found) fail(`No light "${args.light}" on this level.`);
        level = { ...before, lights: before.lights.map((row) => (row.key === args.light ? { ...row, lit: args.lit !== false } : row)), revision: before.revision + 1 };
        said = `${found!.label || found!.kind} ${args.lit === false ? "goes out" : "burns"}.`;
      } else {
        if (!exploration?.party.length || !resolved.actor) fail("light needs a hero of the party on this level (actorRef) or a fixed light (light).");
        const kind = (typeof args.kind === "string" ? args.kind : exploration!.party.find((row) => row.ref === resolved.actor)?.light?.kind ?? "torch") as LightKind;
        const lit = setCarried(before, exploration!, resolved.actor!, args.lit === false ? null : carried(kind));
        if (!lit) fail("That person is not with the party on this level.");
        exploration = lit!;
        said = args.lit === false ? "The light is out." : `A ${kind} is lit.`;
      }
      break;
    }
    default: fail(`Unknown dungeon action "${String(args.action)}".`);
  }
  if (exploration && level !== before) exploration = remember(level, reframeExploration(exploration, before.grid, level.grid));
  next.levels[resolved.level] = level;
  if (exploration) next.explorations[resolved.level] = exploration;
  return { state: next, level, said };
}

/** The turn's dungeon state: the base with every accepted dungeon call of the turn replayed in order. */
export function replayDungeon(base: DungeonBase | null | undefined, receipts: readonly Receipt[]): DungeonState {
  let state = baseState(base);
  for (const receipt of receipts) {
    if (receipt.call.name !== "dungeon" || !receipt.result.ok) continue;
    const value = receipt.result.value as { resolved?: Resolved } | undefined;
    if (!value?.resolved) continue;
    try { state = applyDungeon(state, receipt.call.arguments as Args, value.resolved).state; } catch { /* an accepted call replays the same way; a stray one is skipped */ }
  }
  return state;
}
/** What the commit saves: the levels and explorations the turn changed (by content), or null. */
export function dungeonAfter(base: DungeonBase | null | undefined, receipts: readonly Receipt[]): DungeonBase | null {
  if (!receipts.some((row) => row.call.name === "dungeon" && row.result.ok)) return null;
  const before = baseState(base), after = replayDungeon(base, receipts);
  const levels = Object.values(after.levels).filter((row) => JSON.stringify(row) !== JSON.stringify(before.levels[row.locationId] ?? null));
  const explorations = Object.values(after.explorations).filter((row) => JSON.stringify(row) !== JSON.stringify(before.explorations[row.locationId] ?? null));
  return levels.length || explorations.length ? { levels, explorations } : null;
}

/** What afterCommit saves: what the turn read and what its calls changed (null: nothing to save). */
export function dungeonSave(base: DungeonBase | null | undefined, receipts: readonly Receipt[]): { before: DungeonBase | null; after: DungeonBase } | null {
  if (base === undefined) return null;
  const after = dungeonAfter(base, receipts);
  return after ? { before: base, after } : null;
}

/** The latest fight on a level (active first, else the last one ended) and where each person stood in it. */
function lastFight(shadow: Pick<DungeonShadow, "runtime">, levelId: string): { id: string; active: boolean; cells: Record<string, Cell> } | null {
  const runtime = shadow.runtime;
  if (!runtime) return null;
  const here = runtime.encounters.filter((row) => (row.status === "active" || row.status === "ended") && parseField(row.public_field).locationId === levelId);
  const pick = here.find((row) => row.status === "active") ?? [...here].sort((a, b) => (b.updated_at ?? "\uffff").localeCompare(a.updated_at ?? "\uffff"))[0];
  if (!pick) return null;
  const cells: Record<string, Cell> = {};
  for (const row of runtime.participants) {
    if (row.encounter_id !== pick.id || !row.entity_id) continue;
    const at = parsePlacement(row.public_position);
    if (at.x !== null && at.y !== null) cells[row.entity_id] = [at.x, at.y];
  }
  return { id: pick.id, active: pick.status === "active", cells };
}

/** The locations as the validator needs them (exists, parent). */
export function locationsOf(shadow: Pick<DungeonShadow, "snapshot">): Locations {
  const byId = new Map(shadow.snapshot.locations.map((row) => [row.id, row]));
  return { has: (id) => byId.has(id), parentOf: (id) => byId.get(id)?.detail?.parentId ?? null };
}

/** The handler: resolve the references, apply on the turn's state, check the level's consistency, answer in measured words. */
export function dungeonTool(shadow: DungeonShadow, args: Args, ctx: { dungeon?: DungeonBase | null; receipts: readonly Receipt[]; checks: readonly { success: boolean }[] }) {
  if (ctx.dungeon === undefined) fail("The dungeon records are not available in this turn.");
  const state = replayDungeon(ctx.dungeon, ctx.receipts);
  const current = shadow.snapshot.publicState.current_location_id;
  const levelId = typeof args.levelRef === "string" && args.levelRef.trim() ? shadow.resolve(args.levelRef, ["locations"], "levelRef").id : current;
  if (!levelId) fail("Where is the level? The party has no current place: move_party to the level's place first, or give levelRef.");
  const place = shadow.snapshot.locations.find((row) => row.id === levelId)!;
  const parent = place?.detail?.parentId ?? null;
  // The party walks a level only while it stands at the level's place: the walk is in the records, the place is the story's.
  if (["enter", "walk", "door", "light"].includes(String(args.action)) && levelId !== current) {
    const there = shadow.snapshot.locations.find((row) => row.id === current)?.name ?? "no recorded place";
    fail(`The party is at ${there}, not at ${place?.name ?? "the level"}: move_party there first, then dungeon ${String(args.action)}.`);
  }
  const resolved: Resolved = { level: levelId!, parent, name: place?.name ?? "", depth: parent && state.levels[parent] ? state.levels[parent].depth + 1 : 1 };
  if (args.action === "plan" && Array.isArray(args.exits)) {
    resolved.refs = {};
    for (const row of args.exits as { toRef?: unknown }[]) if (typeof row?.toRef === "string") resolved.refs[row.toRef] = shadow.resolve(row.toRef, ["locations"], "exits.toRef").id;
  }
  if (args.action === "enter") {
    const ids = shadow.partyIds();
    resolved.walkers = ids.map((id, i) => {
      const entity = shadow.snapshot.entities.find((row) => row.id === id);
      // The carried lamp belongs to the walker. Leave old visits and their fog unchanged.
      // Ties on legacy records prefer this floor, as there is no reliable cross-floor ordering.
      let had = state.explorations[levelId!]?.party.find((row) => row.ref === id);
      for (const exploration of Object.values(state.explorations)) {
        const row = exploration.party.find((entry) => entry.ref === id);
        if (row && (!had || (row.lightRevision ?? 0) > (had.lightRevision ?? 0))) had = row;
      }
      return { ref: id, name: entity?.name ?? id, hero: i === 0 || shadow.company === true,
        light: had ? had.light : (i === 0 ? carried("torch") : null), ...(had?.lightRevision ? { lightRevision: had.lightRevision } : {}) };
    });
  }
  if (args.action === "door") resolved.checked = ctx.checks.some((row) => row.success);
  const fight = lastFight(shadow, levelId!);
  if (fight?.active && (args.action === "walk" || args.action === "enter")) fail("A fight is on here: the party moves with combat move until it ends.");
  if (args.action === "enter") { if (fight) resolved.synced = fight.id; }
  else if (fight && fight.id !== state.explorations[levelId!]?.fightSynced) resolved.fight = { id: fight.id, cells: fight.cells };
  if (args.action === "light" && typeof args.actorRef === "string") resolved.actor = shadow.resolve(args.actorRef, ["entities"], "actorRef").id;
  const before = state.levels[levelId!] ?? null;
  const applied = applyDungeon(state, args, resolved);
  if (["plan", "room", "promise", "place"].includes(String(args.action))) {
    const problems = levelProblems(applied.level, before, state.explorations[levelId!] ?? null, locationsOf(shadow));
    if (problems.length) fail(problems.join(" "), "Only consistency is checked: fix these and call again; the design itself is yours.");
  }
  const exploration = applied.state.explorations[levelId!] ?? null;
  const fog = exploration?.party.length ? fogOf(applied.level, exploration) : null;
  const value = {
    action: String(args.action), level: levelId!, said: applied.said,
    ...(fog && exploration ? { theySee: whatTheySee(applied.level, exploration, fog), foesInSight: foesInSight(applied.level, fog).map((row) => row.name), cells: fogCounts(fog) } : {}),
    resolved,
  };
  return { value, summary: `dungeon ${String(args.action)}: ${applied.said}`.slice(0, 300) };
}
export type { Cell };
