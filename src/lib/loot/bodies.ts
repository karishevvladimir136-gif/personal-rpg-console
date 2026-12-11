// MERGE_ROUND_4 item 2 (CHAOS_RUN_1, Reading 4 «Loot»): bodies are loot slots. A loot search on Tam's body and on the
// lumper's said «nothing seeded here» — the ledger only ever held a dungeon's foe gear — while Tam's things sat in a
// person's storage, and the robbery the DM wrote by hand (the whistle taken, a purse and 6 cp made up, the lumper's 2 cp)
// left the fight's «looted» empty. Now:
//   • a search with `foe` naming a person lays out what the body carries — the items the person holds and the coins in
//     their purse — as the ledger's «foe» things (mundane: they never count against the loot budget), already found;
//   • `loot take` of such a thing hands the item over (item transfer) or the coins (money transfer), never a new record;
//   • the hand-written robbery is read for what it is — an item moved off a fallen person to the party, or a thing or coins
//     made for the party with a reason naming a fallen person — and recorded as that body's things, taken (`bodyOps`).
// The ledger changes ride on the receipt (`lootOps`), replayed like the loot tool's own. Pure over the turn's state.
import type { LootThing } from "./ledger.ts";
import type { LootOp } from "./tool.ts";

type Person = { id: string; name: string; kind?: string; hp?: number | null; conditions?: readonly string[]; resources?: Record<string, number> | null };
type ItemRow = { id: string; name: string; description?: string | null; category?: string | null; quantity: number; owner_entity_id: string | null };
export type BodyState = { snapshot: { entities: readonly Person[]; items: readonly ItemRow[] }; partyIds(): string[] };

const DOWN = /unconscious|dead|dying|stable|без сознания|мертв|мёртв|при смерти/iu;
/** A person on the ground: no hit points left, or a down condition. */
export const fallen = (person: Person) => (person.kind === "npc" || person.kind === "companion") && ((typeof person.hp === "number" && person.hp <= 0) || (person.conditions ?? []).some((c) => DOWN.test(c)));
const words = (name: string) => name.toLocaleLowerCase().split(/[\s,.\-–'’]+/u).filter((word) => word.length >= 4);
/** A name is named in a text by any of its words of four letters or more (presence.ts's rule; a stem for the longer ones). */
const namedIn = (name: string, text: string) => { const lower = text.toLocaleLowerCase(); return words(name).some((word) => lower.includes(word.length > 6 ? word.slice(0, -2) : word)); };

function thing(person: Person, input: { key: string; name: string; line: string; category: string; coins?: { amount: number; currency: string } | null; itemId: string | null;
  status: "found" | "taken"; holderId: string | null; turn: string | null }): LootThing {
  return { key: input.key, slot: "foe", slotKey: `body-${person.id.slice(0, 8)}`, name: input.name, line: input.line, rarity: "mundane", category: input.category, change: null, opens: null,
    consumable: false, coins: input.coins ?? null, value: null, fragments: [], told: 0, named: false, scene: [],
    where: { levelId: null, node: null, foe: person.id, placeId: null, questRef: null, label: person.name }, status: input.status, itemId: input.itemId, holderId: input.holderId,
    seededLevel: 0, tier: 1 as LootThing["tier"], source: "spot", scope: `body:${person.id}`, foundTurn: input.turn, woken: false, adjusted: null, build: null };
}
const coinsOf = (person: Person) => Object.entries(person.resources ?? {}).filter(([key, value]) => key.startsWith("currency_") && !key.endsWith("_max") && !key.endsWith("_min") && Number.isInteger(value) && value > 0)
  .map(([key, value]) => ({ currency: key.slice("currency_".length).replaceAll("_", " "), amount: value }));

// the coins' line in words (the told check reads a thing's name and line words of four letters or more: «2 cp» has none)
const COIN_WORDS: Record<string, string> = { cp: "copper", sp: "silver", ep: "electrum", gp: "gold", pp: "platinum" };
const coinLine = (currency: string) => `${COIN_WORDS[currency.toLowerCase()] ?? currency} coins from the purse`;

/** What a body carries that the ledger does not hold yet: its items and its coins, as found things (search). */
export function bodyThings(state: BodyState, personId: string, held: readonly LootThing[], turn: string | null): LootThing[] {
  const person = state.snapshot.entities.find((row) => row.id === personId);
  if (!person || person.kind === "player" || state.partyIds().includes(personId)) return [];
  const known = new Set(held.map((row) => row.itemId).filter(Boolean));
  const keys = new Set(held.map((row) => row.key));
  const items = state.snapshot.items.filter((row) => row.owner_entity_id === personId && row.quantity > 0 && !known.has(row.id)).map((row) =>
    thing(person, { key: `body-${row.id.slice(0, 13)}`, name: row.quantity > 1 ? `${row.name} ×${row.quantity}` : row.name, line: row.description ?? "", category: row.category ?? "misc", itemId: row.id, status: "found", holderId: personId, turn }));
  const coins = coinsOf(person).map((coin) => thing(person, { key: `body-${person.id.slice(0, 13)}-${coin.currency.replace(/\s+/g, "-")}`, name: `${coin.amount} ${coin.currency}`, line: coinLine(coin.currency), category: "money",
    coins: coin, itemId: null, status: "found", holderId: personId, turn }));
  return [...items, ...coins].filter((row) => !keys.has(row.key));
}

/** The robbery written by hand: the body it came from and the ledger's record of it (null when the call is not one). */
export function robberyOf(before: BodyState, after: BodyState, call: { name: string }, args: Record<string, unknown>, value: Record<string, unknown>, turn: string | null,
  resolve: (ref: unknown) => string | null): { personId: string; what: string; ops: LootOp[] } | null {
  const party = new Set(after.partyIds());
  const down = before.snapshot.entities.filter((row) => fallen(row) && !party.has(row.id));
  if (!down.length) return null;
  const key = (suffix: string) => `robbed-${(turn ?? "turn").slice(0, 8)}-${suffix}`.slice(0, 60);
  if (call.name === "item" && args.action === "transfer") {
    const itemId = resolve(args.itemRef);
    const was = before.snapshot.items.find((row) => row.id === itemId);
    const now = after.snapshot.items.find((row) => row.id === itemId);
    const person = down.find((row) => row.id === was?.owner_entity_id);
    if (!was || !person || !now?.owner_entity_id || !party.has(now.owner_entity_id)) return null;
    return { personId: person.id, what: was.name, ops: [{ add: thing(person, { key: key(was.id.slice(0, 8)), name: was.name, line: was.description ?? "", category: was.category ?? "misc", itemId: was.id, status: "taken", holderId: now.owner_entity_id, turn }) }] };
  }
  const text = [args.reason, args.sourceRef, args.description, args.name].filter((part): part is string => typeof part === "string").join(" ");
  const payer = call.name === "money" && args.action === "transfer" ? resolve(args.fromRef) : null;
  const person = down.find((row) => row.id === payer) ?? (text ? down.find((row) => namedIn(row.name, text)) : undefined);
  if (!person) return null;
  if (call.name === "item" && args.action === "create") {
    const holder = resolve(args.ownerRef);
    const id = typeof value.id === "string" ? value.id : null;
    if (!holder || !party.has(holder)) return null;
    const name = typeof args.name === "string" ? args.name : "a thing";
    return { personId: person.id, what: name, ops: [{ add: thing(person, { key: key((id ?? name).slice(0, 8)), name, line: typeof args.description === "string" ? args.description : "", category: typeof args.category === "string" ? args.category : "misc",
      itemId: id, status: "taken", holderId: holder, turn }) }] };
  }
  if (call.name === "money" && (args.action === "grant" || args.action === "transfer")) {
    const holder = resolve(args.toRef);
    if (!holder || !party.has(holder) || typeof args.amount !== "number" || typeof args.currency !== "string") return null;
    const what = `${args.amount} ${args.currency}`;
    return { personId: person.id, what, ops: [{ add: thing(person, { key: key(`${args.amount}${args.currency}`.replace(/\W+/g, "")), name: what, line: "", category: "money",
      coins: { amount: args.amount, currency: args.currency }, itemId: null, status: "taken", holderId: holder, turn }) }] };
  }
  return null;
}
