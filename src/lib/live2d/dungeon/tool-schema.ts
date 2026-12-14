// DUNGEON_1 Part 2: the DM's dungeon tool, its schema only (no runtime imports, so the tool list can carry it anywhere).
import type { DmToolDefinition, DmSchema } from "../../server/dm/model/schema-compiler.ts";
import { BEARINGS, BEATS, DOOR_STATES, LIGHT_KINDS, LINK_KINDS, SIZES } from "./level.ts";
import { FEATURE_KINDS, COVERS } from "../battle/contracts.ts";

export const DUNGEON_ACTIONS = ["plan", "room", "enter", "walk", "door", "light", "promise", "place"] as const;
// Lean on purpose (the schema sits in every turn's cached prefix): bounds, key shapes and defaults are the parsers' (level.ts).
const str = (description?: string): DmSchema => ({ type: "string", ...(description ? { description } : {}) });
const opt = <T extends DmSchema>(schema: T): T => ({ ...schema, optional: true });
const obj = (properties: Record<string, DmSchema>): DmSchema => ({ type: "object", properties });
const list = (items: DmSchema, description?: string): DmSchema => ({ type: "array", items, ...(description ? { description } : {}) });
const pick = (values: readonly string[]): DmSchema => ({ type: "string", enum: [...values] });
const pair: DmSchema = { type: "array", items: { type: "integer" }, description: "[x, y]" };
const yes: DmSchema = { type: "boolean" };

export const DUNGEON_TOOL: DmToolDefinition = {
  name: "dungeon",
  strict: { anthropic: false, openai: false },
  description: "A dungeon level on a 5-ft grid, seen only as far as the party's light reaches; the server measures light and sight and shows the player only what they have seen. "
    + "Use it for every place the party explores room by room — a dungeon, mine, cave, crypt, ruin, cellar: each level is a place of its own. "
    + "plan (at the first step down): the graph — nodes, links (loops, short cuts, secret ways), exits to the places above and below, entrance, the reason for the shape, dial; extend later by key. "
    + "room (the turn the party reaches a node): its areas, doors (a cell between two areas, or towards a node not laid yet), lights, features, contents (placed: there now, defaults true only for a new thing with a cell), exitCells. "
    + "enter: the party onto the level, once move_party put them at its place. walk: to a known cell; stops when a placed foe comes into sight — fight there, on this grid. "
    + "door: open/close/lock; unlock/force/find after a successful check this turn. light: a carried (actorRef) or fixed light. promise: what you told of a node; it binds. place: move, place or remove a content. "
    + "Only consistency is refused, never the design.",
  parameters: {
    type: "object",
    properties: {
      action: pick(DUNGEON_ACTIONS),
      levelRef: opt(str("The level's place (default: here).")),
      name: opt(str()), reason: opt(str()), dial: opt(pick(["whole", "growing"])),
      grid: opt(obj({ cols: { type: "integer" }, rows: { type: "integer" } })),
      ambient: opt(pick(["bright", "dim", "dark"])), entrance: opt(str()),
      nodes: opt(list(obj({ key: str(), name: str(), role: opt(str()), beat: opt(pick(BEATS)), size: opt(pick(SIZES)), toward: opt(pick(BEARINGS)), feet: opt({ type: "integer" }),
        landmark: opt(yes), note: opt(str("DM only.")) }))),
      links: opt(list(obj({ key: str(), from: str(), to: str(), kind: pick(LINK_KINDS), door: opt(pick(DOOR_STATES)), shortcut: opt(yes), note: opt(str()) }))),
      exits: opt(list(obj({ key: str(), node: str(), kind: pick(["stairs", "shaft", "chimney", "way-out"]), direction: pick(["up", "down"]), toRef: str("The place it leads to."),
        label: opt(str()), cell: opt(pair), arrival: opt(pair) }))),
      node: opt(str()),
      areas: opt(list(obj({ key: str(), kind: opt(pick(["room", "passage"])), node: opt(str()), link: opt(str()),
        rects: opt(list(obj({ x: { type: "integer" }, y: { type: "integer" }, w: { type: "integer" }, h: { type: "integer" } }))),
        cells: opt(list(pair)), water: opt(list(pair)), rubble: opt(list(pair)), label: opt(str()) }))),
      doors: opt(list(obj({ key: str(), cell: pair, between: list(str(), "Two area keys (or the node beyond)."), state: pick(DOOR_STATES), link: opt(str()), label: opt(str()), dc: opt({ type: "integer" }) }))),
      lights: opt(list(obj({ key: str(), cell: pair, kind: pick(LIGHT_KINDS), lit: opt(yes), label: opt(str()) }))),
      features: opt(list(obj({ key: str(), kind: pick(FEATURE_KINDS), label: str(), cells: list(pair), cover: opt(pick(COVERS)) }))),
      contents: opt(list(obj({ key: str(), kind: pick(["foe", "thing", "hazard", "puzzle", "person"]), name: str(), cell: opt(pair), placed: opt(yes),
        hp: opt(obj({ current: { type: "integer" }, max: { type: "integer" } })), ac: opt({ type: "integer" }), note: opt(str()) }))),
      exitCells: opt(list(obj({ key: str(), cell: pair, arrival: opt(pair) }))),
      cell: opt(pair), door: opt(str()), act: opt(pick(["open", "close", "lock", "unlock", "force", "find"])),
      actorRef: opt(str()), kind: opt(pick(LIGHT_KINDS)), light: opt(str()), lit: opt(yes),
      text: opt(str()), content: opt(str()), placed: opt(yes), remove: opt(yes),
    },
  },
};
