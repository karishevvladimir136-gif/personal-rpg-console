// DUNGEON_1 Parts 1–2: the DM's one dungeon tool. Every call is checked against the turn's dungeon state — the levels and
// the party's exploration as they stood when the turn began (loaded after the claim, `DungeonBase`), with this turn's
// earlier accepted dungeon calls replayed on top (their arguments and the references they resolved are on their
// receipts, so a resumed turn rebuilds the same state). Nothing is written during the turn: after the commit the server
// saves the replayed state (dungeonAfter → the dungeon store). A rejected call returns the reason to the model, the turn
// goes on (CLAUDE.md principle 3). Pure, apart from the shadow's references.
import type { DmToolDefinition, DmSchema } from "../../server/dm/model/schema-compiler.ts";
import { ToolReject } from "../../gameplay/dm-loop/shadow.ts";
import { BEARINGS, BEATS, DOOR_STATES, LIGHT_KINDS, LINK_KINDS, SIZES, emptyLevel, type Cell, type Level, type LightKind } from "./level.ts";
import { FEATURE_KINDS, COVERS } from "../battle/contracts.ts";
import { carried, doorAct, enterLevel, remember, setCarried, walkParty, type DoorAct, type Exploration, type Walker } from "./explore.ts";
import { applyPlace, applyPlan, applyPromise, applyRoom, cellArg, levelProblems, type Locations } from "./plan.ts";
import { whatTheySee } from "./words.ts";
import { foesInSight, fogOf, fogCounts } from "./explore.ts";

export type DungeonBase = { levels: Level[]; explorations: Exploration[] };
export type DungeonState = { levels: Record<string, Level>; explorations: Record<string, Exploration> };
/** What a call resolved through the shadow (so a replay needs no shadow). */
export type Resolved = { level: string; parent: string | null; name: string; depth: number; refs?: Record<string, string>; walkers?: Omit<Walker, "cell">[]; checked?: boolean; actor?: string };
type Receipt = { call: { name: string; arguments: unknown }; result: { ok: boolean; value?: unknown } };
type Args = Record<string, unknown>;
/** The few things of the turn's shadow state the tool reads. */
export type DungeonShadow = {
  snapshot: { publicState: { current_location_id: string | null }; locations: readonly { id: string; name: string; campaign_id: string; detail?: { parentId?: string } | null }[];
    entities: readonly { id: string; name: string }[] };
  resolve(value: unknown, families: ("locations" | "entities")[], what: string): { id: string };
  partyIds(): string[];
};

export const DUNGEON_ACTIONS = ["plan", "room", "enter", "walk", "door", "light", "promise", "place"] as const;
const int = (min: number, max: number, description?: string): DmSchema => ({ type: "integer", minimum: min, maximum: max, ...(description ? { description } : {}) });
const s = (description: string, maxLength: number): DmSchema => ({ type: "string", minLength: 1, maxLength, description });
const opt = <T extends DmSchema>(schema: T): T => ({ ...schema, optional: true });
const obj = (properties: Record<string, DmSchema>): DmSchema => ({ type: "object", properties });
const key = (description: string): DmSchema => ({ type: "string", minLength: 1, maxLength: 60, pattern: "^[a-z0-9][a-z0-9_-]*$", description });
const pair: DmSchema = { type: "array", minItems: 2, maxItems: 2, items: int(0, 59) };
const cells = (description: string): DmSchema => ({ type: "array", maxItems: 200, items: pair, description });

export const DUNGEON_TOOL: DmToolDefinition = {
  name: "dungeon",
  strict: { anthropic: false },
  description: "A dungeon level on a 5-ft grid, seen only as far as the party's light reaches: the server measures light and sight, and the player is sent only what the party has seen. "
    + "plan: at the first step down, the level's graph — nodes (rooms: role, beat, size, bearing from the entrance, landmark), links (passages, doors, secret ways, loops, short cuts), exits (stairs, a shaft: down to a place whose parent is this level, up to the place above), the entrance, the reason for the shape, the dial (whole: the graph is all of it; growing: the rest as they go) — what the story already knows; extend it later by key. "
    + "room: a node's exact geometry and what it holds, in the turn the party reaches it — areas (rects and loose cells; water, rubble), doors in their own cell between two areas (or towards a node not laid yet), lights, battle features, contents (foes with placed true when in the room now, things, a hazard, puzzle parts), exitCells. "
    + "enter: the party onto the level at a cell (after move_party to the level's place). walk: the party to a known cell, cell by cell; it stops when a placed foe comes into sight (start the fight there, on this grid). "
    + "door: open, close, lock; unlock, force and find (a secret door) after a check that succeeded this turn. light: a hero lights or puts out what they carry (actorRef, kind, lit), or a fixed light (light, lit). "
    + "promise: what you told the player about a node (a draught, a sound, light under a door) — it binds the graph. place: a foe, person or thing moved, placed, out of the room, or removed. "
    + "The dungeon block of your context says what the party sees and what is not laid yet. The map follows your design: nothing is refused for its shape, only for inconsistency.",
  parameters: {
    type: "object",
    properties: {
      action: { type: "string", enum: [...DUNGEON_ACTIONS] },
      levelRef: opt({ type: "string", minLength: 1, maxLength: 200, description: "The level's place (default: where the party is). Reference: an ID, a local key, or an exact unique name." }),
      name: opt(s("plan.", 80)), reason: opt(s("plan: the reason for the shape.", 240)),
      dial: opt({ type: "string", enum: ["whole", "growing"] }),
      grid: opt(obj({ cols: int(8, 60), rows: int(8, 60) })),
      ambient: opt({ type: "string", enum: ["bright", "dim", "dark"] }),
      entrance: opt(key("plan: the node the party arrives in.")),
      nodes: opt({ type: "array", maxItems: 30, items: obj({ key: key("Node key."), name: s("Name.", 80), role: opt(s("What it is.", 120)), beat: opt({ type: "string", enum: [...BEATS] }),
        size: opt({ type: "string", enum: [...SIZES] }), toward: opt({ type: "string", enum: [...BEARINGS] }), feet: opt(int(0, 2000)), landmark: opt({ type: "boolean" }), note: opt(s("DM only.", 600)) }) }),
      links: opt({ type: "array", maxItems: 60, items: obj({ key: key("Link key."), from: key("Node."), to: key("Node."), kind: { type: "string", enum: [...LINK_KINDS] },
        door: opt({ type: "string", enum: [...DOOR_STATES] }), shortcut: opt({ type: "boolean" }), note: opt(s("DM only.", 300)) }) }),
      exits: opt({ type: "array", maxItems: 8, items: obj({ key: key("Exit key."), node: key("The node it stands in."), kind: { type: "string", enum: ["stairs", "shaft", "chimney", "way-out"] },
        direction: { type: "string", enum: ["up", "down"] }, toRef: { type: "string", minLength: 1, maxLength: 200, description: "The place it leads to." }, label: opt(s("Words.", 80)), cell: opt(pair), arrival: opt(pair) }) }),
      drop: opt({ type: "array", maxItems: 10, items: key("A node not laid and not promised.") }),
      node: opt(key("room, promise: the node.")),
      areas: opt({ type: "array", maxItems: 12, items: obj({ key: key("Area key."), kind: opt({ type: "string", enum: ["room", "passage"] }), node: opt(key("Its node (default: node).")), link: opt(key("passage: the link it lays.")),
        rects: opt({ type: "array", maxItems: 8, items: obj({ x: int(0, 59), y: int(0, 59), w: int(1, 60), h: int(1, 60) }) }), cells: opt(cells("Loose floor cells.")),
        water: opt(cells("Water on its floor.")), rubble: opt(cells("Rubble on its floor.")), label: opt(s("Words.", 80)) }) }),
      doors: opt({ type: "array", maxItems: 12, items: obj({ key: key("Door key."), cell: pair, between: { type: "array", minItems: 2, maxItems: 2, items: key("An area key, or the node beyond not laid yet.") },
        state: { type: "string", enum: [...DOOR_STATES] }, link: opt(key("Its link.")), label: opt(s("Words.", 80)), dc: opt(int(1, 40)) }) }),
      lights: opt({ type: "array", maxItems: 12, items: obj({ key: key("Light key."), cell: pair, kind: { type: "string", enum: [...LIGHT_KINDS] },
        radiusFeet: opt(int(0, 120)), dimRadiusFeet: opt(int(0, 240)), lit: opt({ type: "boolean" }), label: opt(s("Words.", 80)) }) }),
      features: opt({ type: "array", maxItems: 20, items: obj({ key: key("Feature key."), kind: { type: "string", enum: [...FEATURE_KINDS] }, label: s("Words.", 80), cells: cells("Its cells."),
        cover: opt({ type: "string", enum: [...COVERS] }), heightFeet: opt(int(-50, 200)) }) }),
      contents: opt({ type: "array", maxItems: 20, items: obj({ key: key("Content key."), kind: { type: "string", enum: ["foe", "thing", "hazard", "puzzle", "person"] }, name: s("Name.", 80),
        cell: opt(pair), placed: opt({ type: "boolean", description: "In the room now." }), hp: opt(obj({ current: int(0, 5000), max: int(1, 5000) })), ac: opt(int(1, 40)), note: opt(s("DM only.", 400)) }) }),
      exitCells: opt({ type: "array", maxItems: 8, items: obj({ key: key("Exit key."), cell: pair, arrival: opt(pair) }) }),
      cell: opt({ ...pair, description: "enter, walk: the cell; place: where." }),
      door: opt(key("door: which.")),
      act: opt({ type: "string", enum: ["open", "close", "lock", "unlock", "force", "find"] }),
      actorRef: opt({ type: "string", minLength: 1, maxLength: 200, description: "light: who carries it." }),
      kind: opt({ type: "string", enum: [...LIGHT_KINDS] }),
      light: opt(key("light: a fixed light.")),
      lit: opt({ type: "boolean" }),
      text: opt(s("promise: what you told the player.", 300)),
      via: opt(key("promise: the door or link it was told of.")),
      content: opt(key("place: which.")),
      placed: opt({ type: "boolean" }), remove: opt({ type: "boolean" }), hpCurrent: opt(int(0, 5000)),
    },
  },
};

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
  if (exploration && level !== before) exploration = remember(level, exploration);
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
  const resolved: Resolved = { level: levelId!, parent, name: place?.name ?? "", depth: parent && state.levels[parent] ? state.levels[parent].depth + 1 : 1 };
  if (args.action === "plan" && Array.isArray(args.exits)) {
    resolved.refs = {};
    for (const row of args.exits as { toRef?: unknown }[]) if (typeof row?.toRef === "string") resolved.refs[row.toRef] = shadow.resolve(row.toRef, ["locations"], "exits.toRef").id;
  }
  if (args.action === "enter") {
    const ids = shadow.partyIds();
    resolved.walkers = ids.map((id, i) => {
      const entity = shadow.snapshot.entities.find((row) => row.id === id);
      const had = state.explorations[levelId!]?.party.find((row) => row.ref === id) ?? Object.values(state.explorations).flatMap((row) => row.party).find((row) => row.ref === id);
      return { ref: id, name: entity?.name ?? id, hero: i === 0, light: had?.light ?? (i === 0 ? carried("torch") : null) };
    });
  }
  if (args.action === "door") resolved.checked = ctx.checks.some((row) => row.success);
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
