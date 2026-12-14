// LOOT_1 Part 3: the DM's loot tool, its schema only (no runtime imports, so the tool list can carry it anywhere).
// Lean on purpose (the schema sits in every turn's cached prefix): bounds and defaults are the parsers' (ledger.ts).
import type { DmSchema, DmToolDefinition } from "../server/dm/model/schema-compiler.ts";
import { ITEM_KINDS } from "../inventory/model.ts";

export const LOOT_ACTIONS = ["search", "take", "lore", "seed", "wake"] as const;
const str = (description?: string): DmSchema => ({ type: "string", ...(description ? { description } : {}) });
const opt = <T extends DmSchema>(schema: T): T => ({ ...schema, optional: true });
const obj = (properties: Record<string, DmSchema>): DmSchema => ({ type: "object", properties });
const pick = (values: readonly string[]): DmSchema => ({ type: "string", enum: [...values] });
const int: DmSchema = { type: "integer" };

export const LOOT_TOOL: DmToolDefinition = {
  name: "loot",
  strict: { anthropic: false, openai: false },
  description: "The loot seeded ahead for this place (the ledger; what lies here is in your notes). search: lay out what is here — a level's node, a fallen foe (foe, living handovers use item or money transfer), or this place; a hidden thing only after a party member passes a search check here this turn, a failed check finds the trimmings and the thing stays. "
    + "take: a found thing into a holder's inventory (default the hero; a companion who claims it; a shop's thing is bought, its price paid) — the player's card shows it. lore: the next piece of a thing's story (the hero asks, or an Arcana / History check). "
    + "seed: the story went somewhere unplanned — place new things here within the owed budget, never what the player wished for; an owed boss's or hidden slot always takes its thing (the server sets the rarity). wake: a held thing whose sleeping power opens now. "
    + "Improvise trimmings freely; a thing that changes something comes only from here.",
  parameters: {
    type: "object",
    properties: {
      action: pick(LOOT_ACTIONS),
      node: opt(str("The level's node (search, seed).")),
      foe: opt(str("A foe's key on the level, or its name (search).")),
      thing: opt(str("The ledger key (take, lore, wake).")),
      holderRef: opt(str("take: who gets it.")),
      things: opt({ type: "array", items: obj({
        key: str(), slot: pick(["foe", "hidden", "boss", "quest", "odd", "trimmings", "shop"]), name: str(), rarity: pick(["mundane", "common", "uncommon", "rare", "very rare", "legendary"]),
        category: pick(ITEM_KINDS), line: str("In things: material, mark, make."),
        change: opt(obj({ kind: pick(["bonus", "ability", "secret", "unique"]), text: str(), bonus: opt(obj({ to: str(), value: int })), rule: opt(obj({ bonus: opt(int), damage: opt(str()), damageType: opt(str()) })) })),
        opens: opt(obj({ level: int, text: str(), rule: opt(obj({ bonus: opt(int), damage: opt(str()), damageType: opt(str()) })) })), fragments: opt({ type: "array", items: str() }), scene: opt({ type: "array", items: obj({ what: str(), line: str() }) }),
        coins: opt(obj({ amount: int, currency: str() })), value: opt(int), named: opt({ type: "boolean" }), consumable: opt({ type: "boolean" }),
      }), description: "seed: the things." }),
    },
  },
};
