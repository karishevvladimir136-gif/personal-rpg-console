// LOOT_1 Part 2 item 3, the foe's gear, «when the fight is laid»: a level's foes come with their rooms, after the level's
// one seeding call, so their gear is laid by rule in the turn's own loot save — no model call. A foe whose record names
// the weapon it fights with (its name or note: «a scavenger with a crossbow») HAS that weapon on its body, a plain thing
// the party can take; a beast carries nothing; a named foe's thing is named, so its slot is owed to the DM (seeded on the
// spot, the DM names it). The seeding call's own foe slots (foes already on the level when it was planned) stand. Pure.
import type { Level } from "../live2d/dungeon/level.ts";
import type { Ledger, LootThing } from "./ledger.ts";
import { foeOf } from "./slots.ts";

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24) || "x";
const capital = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);

/** The ledger with the gear of every foe on these levels that has none yet (null: nothing to add). */
export function foeGear(ledger: Ledger, levels: readonly Level[], seededLevel: number): Ledger | null {
  const things: LootThing[] = [];
  let scopes = ledger.scopes;
  for (const level of levels) for (const content of level.contents) {
    if (content.kind !== "foe") continue;
    const has = (row: LootThing) => row.where.levelId === level.locationId && row.where.foe === content.key;
    if (ledger.things.some(has) || things.some(has)) continue;
    const foe = foeOf({ key: content.key, name: content.name, note: content.note ?? "" });
    const scopeKey = `level:${level.locationId}`;
    if (foe.named) {
      scopes = scopes.map((row) => (row.key !== scopeKey || row.owedSlots.some((slot) => slot.key === `foe-${content.key}`) ? row
        : { ...row, owedSlots: [...row.owedSlots, { key: `foe-${content.key}`, slot: "foe" as const, node: content.node, label: `${content.name}'s own thing (named)` }] }));
      continue;
    }
    if (!foe.attack || foe.beast) continue;
    things.push({
      key: `foe-${slug(content.key)}-${slug(foe.attack)}`, slot: "foe", slotKey: `foe-${content.key}`, name: `${capital(foe.attack)} — ${content.name}`.slice(0, 80),
      line: (content.note || content.name).slice(0, 300), rarity: "mundane", category: "weapon", change: null, opens: null, consumable: false, coins: null, value: null,
      fragments: [], told: 0, named: false, scene: [], status: "seeded", itemId: null, holderId: null, seededLevel, tier: seededLevel >= 17 ? 4 : seededLevel >= 11 ? 3 : seededLevel >= 5 ? 2 : 1,
      where: { levelId: level.locationId, node: content.node, foe: content.key, placeId: null, questRef: null, label: `${content.name} (${level.nodes.find((row) => row.key === content.node)?.name ?? content.node})` },
      source: "seed", scope: scopeKey, foundTurn: null, woken: false, adjusted: null, build: null,
    });
  }
  if (!things.length && scopes === ledger.scopes) return null;
  return { ...ledger, things: [...ledger.things, ...things], scopes, revision: ledger.revision + 1 };
}
