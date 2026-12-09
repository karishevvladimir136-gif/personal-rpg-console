// LOOT_1 Part 3: the ledger's few lines in the DM's context — only what lies where the party stands (a level, a place, the
// settlement's odd thing), what the party holds that wakes now, and the tier's budget in one line. Empty when the ledger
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

export function lootPart(source: Source): { text: string; dropped: string[]; used: number } {
  const ledger = source.loot?.ledger;
  const here = source.snapshot.publicState.current_location_id;
  if (!ledger || !ledger.things.length || !here) return { text: "", dropped: [], used: 0 };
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
  if (!lying.length && !waking.length && !owed.length && !storied.length) return { text: "", dropped: [], used: 0 };
  const ru = source.snapshot.settings.values.language === "ru";
  const budget = budgetAt(progress, ledger.pace, ledgerCounts(ledger));
  const lines = [
    "Loot seeded here (the ledger, DM-only). Lay these out with the loot tool when the party searches, opens or loots; the line in things, the first fragment in one piece. Trimmings you may improvise; a thing that changes something only from here.",
    ...lying.map(lineOf),
    ...owed.map((row) => `- OWED: the ${row.slot} slot at ${row.label} holds nothing yet — when the party gets there, loot seed one thing that changes something (slot ${row.slot}${row.node ? `, node ${row.node}` : ""}); the server sets its rarity.`),
    ...waking.map((row) => `- WAKES NOW: [${row.key}] ${row.name} — ${row.opens!.text}: tell it, and loot wake.`),
    ...storied.map((row) => `- HELD: [${row.key}] ${row.name} — ${row.fragments.length - row.told} more piece(s) of its story: loot lore when the hero asks or a check (Arcana, History) reads it.`),
    `Budget: ${budgetLine(budget)}`,
    ru ? "Write the things in Russian." : "",
  ].filter(Boolean);
  const text = lines.join("\n");
  return { text, dropped: [], used: Math.ceil(text.length / 4) };
}
