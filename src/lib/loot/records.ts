// LOOT_1: the stored ledger (rpg_loot 'read') and the save payload ('save'). Pure, so the PGlite tests, the scripts and
// the server store share one shape. The row revision is the store's (one per save); the document keeps its own.
import { emptyLedger, parseLedger, type Ledger } from "./ledger.ts";

/** What a turn (or a seeding) starts from: the ledger and the row revision a save names (null: no row yet). */
export type LootBase = { ledger: Ledger; revision: number | null };

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
export function parseLootRead(raw: unknown): LootBase | null {
  if (!isRecord(raw)) return null;
  const revision = typeof raw.revision === "number" ? raw.revision : null;
  return { ledger: raw.ledger === null || raw.ledger === undefined ? emptyLedger() : parseLedger(raw.ledger), revision };
}
export const emptyLootBase = (): LootBase => ({ ledger: emptyLedger(), revision: null });
export function lootSavePayload(operationId: string, before: LootBase, after: Ledger) {
  return { operationId, expectedRevision: before.revision, ledger: after };
}
