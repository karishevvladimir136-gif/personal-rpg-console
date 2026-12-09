// LOOT_1 Part 3: the ledger's few lines in the DM's context — only what lies where the party stands (a level, a place, the
// settlement's odd thing), what the party holds that wakes now, and the tier's budget in one line. Empty when the ledger
// holds nothing here. DM-private: built only where the DM's private context is (never in the council or a public DTO).
// Measured words.
import { budgetAt, budgetLine, tierOf } from "./budget.ts";
import { tierCounts, type LootThing } from "./ledger.ts";
import type { LootBase } from "./records.ts";

type Source = {
  loot?: LootBase | null;
  snapshot: { publicState: { current_location_id: string | null }; locations: readonly { id: string; name: string; detail?: unknown }[];
    entities: readonly { id: string; kind?: string; stats?: Record<string, number> | null }[]; settings: { values: { language?: string } } };
};
const parentOf = (detail: unknown) => { const id = (detail as { parentId?: unknown } | null | undefined)?.parentId; return typeof id === "string" ? id : null; };

function lineOf(thing: LootThing): string {
  const where = thing.where.foe ? `on ${thing.where.label}` : thing.where.node ? `node ${thing.where.node}` : thing.where.label;
  const cue = thing.slot === "hidden" ? "; hidden: show the cue, found on a passed check" : thing.slot === "foe" ? "; on the body" : "";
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
  const level = Math.max(1, Math.min(20, Math.round(hero?.stats?.level ?? 1)));
  const waking = ledger.things.filter((row) => row.status === "taken" && row.opens?.level && !row.woken && row.opens.level <= level);
  if (!lying.length && !waking.length) return { text: "", dropped: [], used: 0 };
  const ru = source.snapshot.settings.values.language === "ru";
  const budget = budgetAt(level, ledger.pace, tierCounts(ledger, tierOf(level)));
  const lines = [
    "Loot seeded here (the ledger, DM-only). Lay these out with the loot tool when the party searches, opens or loots; the line in things, the first fragment in one piece. Trimmings you may improvise; a thing that changes something only from here.",
    ...lying.map(lineOf),
    ...waking.map((row) => `- WAKES NOW: [${row.key}] ${row.name} — ${row.opens!.text}: tell it, and loot wake.`),
    `Budget: ${budgetLine(budget)}`,
    ru ? "Write the things in Russian." : "",
  ].filter(Boolean);
  const text = lines.join("\n");
  return { text, dropped: [], used: Math.ceil(text.length / 4) };
}
