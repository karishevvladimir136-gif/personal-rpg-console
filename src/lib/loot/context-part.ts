// LOOT_1 Part 3: the ledger's few lines in the DM's context — only what lies where the party stands (a level, a place, the
// settlement's odd thing) and the tier's budget in one line; what is owed and what wakes are on the «this turn» card. Empty when the ledger
// holds nothing here. DM-private: built only where the DM's private context is (never in the council or a public DTO).
// Measured words.
import { budgetAt, budgetLine } from "./budget.ts";
import { levelingSourceOf, lootProgress } from "./progress.ts";
import type { JsonObject } from "../gameplay/contracts.ts";
import { ledgerCounts, type LootThing } from "./ledger.ts";
import type { LootBase } from "./records.ts";

type Source = {
  loot?: LootBase | null;
  snapshot: { publicState: { current_location_id: string | null }; locations: readonly { id: string; name: string; detail?: unknown }[];
    entities: readonly { id: string; kind?: string; stats?: Record<string, unknown> | null; character_sheet?: unknown }[]; settings: { values: { language?: string; rulesSystem?: unknown } };
    quests?: readonly unknown[] };
  /** MERGE_ROUND_3 seam 1: the private record and the turns — «owed» on leveling's XP ladder where it runs. */
  privateState?: JsonObject | null;
  runtime?: { turns?: readonly unknown[]; configuration?: { controlledEntityIds?: string[] } | null } | null;
};
const parentOf = (detail: unknown) => { const id = (detail as { parentId?: unknown } | null | undefined)?.parentId; return typeof id === "string" ? id : null; };

function lineOf(thing: LootThing): string {
  const where = thing.where.foe ? `on ${thing.where.label}` : thing.where.node ? `node ${thing.where.node}` : thing.where.label;
  const cue = thing.slot === "hidden" ? "; hidden: show the cue, found on a passed check" : thing.slot === "foe" ? "; on the body" : thing.slot === "shop" ? `; for sale, ${thing.value ?? "?"} gp (take is the purchase)` : "";
  const change = thing.change ? ` — ${thing.change.text}` : thing.coins ? ` — ${thing.coins.amount} ${thing.coins.currency}` : "";
  const sleeps = thing.opens ? ` (sleeps: ${thing.opens.text}, opens ${thing.opens.level ? `at level ${thing.opens.level}` : `on attunement`})` : "";
  const scene = thing.scene.length ? ` Scene: ${thing.scene.map((row) => row.what).join("; ")}.` : "";
  return `- [${thing.key}] ${thing.slot}, ${where}${cue}: ${thing.name} (${thing.rarity}), ${thing.line}${change}${sleeps}.${scene}${thing.status !== "seeded" ? ` (${thing.status})` : ""}`;
}

/** What the ledger says where the party stands: the things lying here, the owed slots, what wakes, what has story left. */
function lootHere(source: Source) {
  const ledger = source.loot?.ledger;
  const here = source.snapshot.publicState.current_location_id;
  if (!ledger || !ledger.things.length || !here) return null;
  const place = source.snapshot.locations.find((row) => row.id === here);
  const parent = parentOf(place?.detail);
  const lying = ledger.things.filter((row) => row.status !== "taken" && row.status !== "lost"
    && (row.where.levelId === here || row.where.placeId === here || (!!parent && row.where.placeId === parent && row.slot === "odd"))).slice(0, 12);
  const hero = source.snapshot.entities.find((row) => row.kind === "player");
  const progress = lootProgress(levelingSourceOf(source), hero), level = Math.floor(progress);
  const waking = ledger.things.filter((row) => row.status === "taken" && row.opens?.level && !row.woken && row.opens.level <= level);
  // the live run's Arcana ask: a held thing with story left had no line here, so the DM read the item and invented the
  // rest — a held thing whose pieces are not all told gets one short line (lore is how the next piece is told)
  const storied = ledger.things.filter((row) => row.status === "taken" && row.told < row.fragments.length).slice(0, 6);
  // item 2b (i): a boss's or a hidden place's slot here that the seeding left empty is owed
  const owed = ledger.scopes.filter((row) => !row.closed && row.placeId === here).flatMap((row) => row.owedSlots);
  return { ledger, progress, lying, waking, storied, owed, ru: source.snapshot.settings.values.language === "ru" };
}

/** The ledger's block: what lies here and the tier's budget. MERGE_ROUND_3 Part 4: what is owed (an empty slot here, a
 * thing that wakes) and a held thing with story left are the loot's lines on the «this turn» card (`lootHints`). */
export function lootPart(source: Source): { text: string; dropped: string[]; used: number } {
  const view = lootHere(source);
  if (!view || (!view.lying.length && !view.owed.length)) return { text: "", dropped: [], used: 0 };
  const budget = budgetAt(view.progress, view.ledger.pace, ledgerCounts(view.ledger));
  const lines = [
    ...(view.lying.length ? ["Loot seeded here (the ledger, DM-only). Lay these out with the loot tool when the party searches, opens or loots; the line in things, the first fragment in one piece. Trimmings you may improvise; a thing that changes something only from here.",
      ...view.lying.map(lineOf)] : []),
    `Budget: ${budgetLine(budget)}`,
    view.ru ? "Write the things in Russian." : "",
  ].filter(Boolean);
  const text = lines.join("\n");
  return { text, dropped: [], used: Math.ceil(text.length / 4) };
}

/** MERGE_ROUND_3 Part 4: the loot's lines on the «this turn» card — what the player is owed (tier 3: an empty boss or
 * hidden slot here, then a held thing that wakes at this level) and a held thing with story left (tier 4). */
export function lootHints(source: Source): { key: string; tier: 3 | 4; line: string }[] {
  const view = lootHere(source);
  if (!view) return [];
  const out: { key: string; tier: 3 | 4; line: string }[] = [];
  const owedCount = view.owed.length + view.waking.length;
  const more = owedCount > 1 ? ` (+${owedCount - 1} more)` : "";
  const slot = view.owed[0];
  if (slot) out.push({ key: `loot-owed:${slot.key}`, tier: 3, line: `Loot owed: the ${slot.slot} slot at ${slot.label} holds nothing yet — when the party gets there, loot seed one thing that changes something (slot ${slot.slot}${slot.node ? `, node ${slot.node}` : ""}); the server sets its rarity.${more}` });
  else if (view.waking[0]) {
    const row = view.waking[0];
    out.push({ key: `loot-owed:wake:${row.key}`, tier: 3, line: `Loot owed — wakes now: [${row.key}] ${row.name} — ${row.opens!.text}: tell it, and loot wake.${more}` });
  }
  const held = view.storied[0];
  if (held) out.push({ key: `loot-held:${held.key}`, tier: 4, line: `Held: [${held.key}] ${held.name} — ${held.fragments.length - held.told} more piece(s) of its story: loot lore when the hero asks or a check (Arcana, History) reads it.${view.storied.length > 1 ? ` (+${view.storied.length - 1} more)` : ""}` });
  return out;
}
