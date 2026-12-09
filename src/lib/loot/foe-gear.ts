// LOOT_1 Part 2 item 3, the foe's gear, «when the fight is laid»: a level's foes come with their rooms, after the level's
// one seeding call, so their gear is laid by rule in the turn's own loot save — no model call. A foe whose record names
// the weapon it fights with (its name or note: «a scavenger with a crossbow») HAS that weapon on its body, a plain thing
// the party can take; a beast carries nothing; a named foe's thing is named, so its slot is owed to the DM (seeded on the
// spot, the DM names it). The seeding call's own foe slots (foes already on the level when it was planned) stand. Pure.
//
// MERGE_ROUND_3 seam 3: the weapon is the fight's own reading of the foe's block (`foeBlock` / `blockWeapon` in
// src/lib/fight/stat-block.ts): where the content row's foe is a person record too (the same name), its sheet's attacks and
// its private stat block decide, as they do for the contour; else its name and the DM's note.
import type { Level } from "../live2d/dungeon/level.ts";
import { foeBlock } from "../fight/stat-block.ts";
import type { Ledger, LootThing } from "./ledger.ts";
import { foeOf } from "./slots.ts";

/** What the block reader needs from the campaign: the person records and the DM's private stat blocks. */
export type BlockSource = { snapshot: { entities: readonly { id: string; name: string; kind?: string; stats?: Record<string, unknown> | null; character_sheet?: unknown; max_hp?: number | null }[] };
  privateState?: { npc?: unknown } | null };
const baseName = (name: string) => name.toLocaleLowerCase().replace(/^(a|an|the)\s+/u, "").replace(/\s*(?:#?\d+|[ivx]+)$/u, "").trim();
/** Seam 3: each foe's weapon on these levels, as the fight's stat block reads it (content key → weapon; none: no entry). */
export function foeWeapons(level: Pick<Level, "contents">, source: BlockSource | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  const notes = source?.privateState?.npc && typeof source.privateState.npc === "object" ? source.privateState.npc as Record<string, unknown> : {};
  for (const content of level.contents) {
    if (content.kind !== "foe") continue;
    const entity = source?.snapshot.entities.find((row) => row.kind !== "player" && baseName(row.name) === baseName(content.name)) ?? null;
    const text = entity ? notes[`statblock_${entity.id}`] : null;
    const weapon = foeBlock({ name: content.name, entity, statblockText: typeof text === "string" ? text : null, note: content.note ?? null }).weapon;
    if (weapon) out[content.key] = weapon;
  }
  return out;
}

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24) || "x";
const capital = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);

/** The ledger with the gear of every foe on these levels that has none yet (null: nothing to add). */
export function foeGear(ledger: Ledger, levels: readonly Level[], seededLevel: number, source: BlockSource | null = null): Ledger | null {
  const things: LootThing[] = [];
  let scopes = ledger.scopes;
  for (const level of levels) for (const [weapons, content] of level.contents.map((row) => [foeWeapons(level, source), row] as const)) {
    if (content.kind !== "foe") continue;
    const has = (row: LootThing) => row.where.levelId === level.locationId && row.where.foe === content.key;
    if (ledger.things.some(has) || things.some(has)) continue;
    const foe = foeOf({ key: content.key, name: content.name, note: content.note ?? "" }, weapons[content.key] ?? null);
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
