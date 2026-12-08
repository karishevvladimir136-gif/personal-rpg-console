import "server-only";
import { randomUUID } from "node:crypto";
import { after } from "next/server";
import type { AdventureCatalog } from "../adventures/contracts.ts";
import type { CampaignSnapshot } from "../persistence/contracts.ts";
import { seedOpeningJournal, type JournalSeedWrite } from "../adventures/journal-seed.ts";
import { haikuJson } from "./haiku-call.ts";

/** WIZARD_POLISH_1 item 12: after the opening's approval, the journal's first page (src/lib/adventures/journal-seed.ts) —
 * one Haiku call through the app's Anthropic door, written by rpg_bootstrap «opening.journal». After the response: the
 * «Play» click never waits for the call; detached where `after` is not available. The log line carries the cost, never
 * the texts. */
export function scheduleOpeningJournal(campaignId: string, snapshot: CampaignSnapshot,
  catalog: Pick<AdventureCatalog, "adventures" | "activeAdventureId"> | null, write: JournalSeedWrite) {
  const run = async () => {
    const outcome = await seedOpeningJournal(snapshot, catalog, { ask: (request) => haikuJson(request), write, requestId: () => randomUUID() });
    console.info(JSON.stringify({ event: "journal_seed", campaignId, status: outcome.status, reason: outcome.reason, entries: outcome.entries.length,
      kinds: outcome.entries.map((row) => row.kind), costUsdMicros: outcome.costUsdMicros, usage: outcome.usage }));
  };
  const safe = () => run().catch((error) => console.error(JSON.stringify({ event: "journal_seed_failed", campaignId, message: String((error as Error)?.message ?? error).slice(0, 200) })));
  try { after(safe); } catch { void safe(); }
}
