import "server-only";
import type { Level } from "../../live2d/dungeon/level.ts";
import type { RuntimeSource } from "../../gameplay/server-contracts.ts";
import type { LootBase } from "../records.ts";
import type { Ledger } from "../ledger.ts";
import { levelSeedRequest, levelsToSeed, seedScope, settlementSeedRequest } from "../seeding.ts";
import { requestLootSeed, seedModelFor } from "../seed-model.ts";
import type { SeedRequest } from "../seed.ts";
import { readLoot, saveLootSeed } from "./store.ts";

// LOOT_1 Part 2: the seeding off the turn's path. A level is seeded after the commit of the turn that laid its graph; a
// settlement when a turn starts in it once TOWN_SEED_1 has seeded it. One call a scope, never twice at once in this
// process; the ledger is read again before the save (a turn's own loot save may have landed meanwhile) and the operation
// `loot-seed:<scope>` saves once. A failure is logged and leaves the place unseeded: play goes on.

const inFlight = new Set<string>();
const log = (event: string, fields: Record<string, unknown>) => console.info(JSON.stringify({ event, ...fields }));

async function seedInBackground(ownerId: string, campaignId: string, apiKey: string, model: string, source: RuntimeSource, requestOf: (ledger: Ledger) => SeedRequest | null) {
  const timeline = source.snapshot.timeline ?? source.runtime.timeline;
  if (!timeline) return;
  const first = await readLoot(ownerId, campaignId);
  const request = requestOf(first.ledger);
  if (!request || inFlight.has(`${campaignId}:${timeline.epoch}:${request.scope.key}`)) return;
  const flight = `${campaignId}:${timeline.epoch}:${request.scope.key}`;
  inFlight.add(flight);
  try {
    const at = new Date().toISOString();
    let reply: Awaited<ReturnType<typeof requestLootSeed>> | null = null;
    const ask = async (req: SeedRequest) => (reply ??= await requestLootSeed(apiKey, model, req));
    for (let attempt = 0; attempt < 2; attempt++) {
      const base: LootBase = attempt === 0 ? first : await readLoot(ownerId, campaignId);
      const done = await seedScope(ask, base.ledger, { ...request, ledger: base.ledger }, at);
      if (!done.outcome) { log("loot_seed_failed", { campaignId, scope: request.scope.key, error: done.reply.error ?? "unreadable" }); return; }
      try {
        await saveLootSeed(ownerId, campaignId, `loot-seed:${request.scope.key}`.slice(0, 200), base, done.outcome.ledger, timeline);
        log("loot_seeded", { campaignId, scope: request.scope.key, placed: done.outcome.accepted.length, refused: done.outcome.refused.length, costUsd: done.reply.costUsd });
        return;
      } catch (error) {
        if (attempt === 1) throw error;
      }
    }
  } finally {
    inFlight.delete(flight);
  }
}

/** After a commit: the levels the turn laid that are not seeded yet. */
export function scheduleLevelSeeding(ownerId: string, campaignId: string, apiKey: string, dmModelId: string | null, source: RuntimeSource, levels: readonly Level[]) {
  for (const level of levels) {
    void seedInBackground(ownerId, campaignId, apiKey, seedModelFor(dmModelId), source, (ledger) => (levelsToSeed([level], ledger).length ? levelSeedRequest(level, source, ledger) : null))
      .catch((error) => log("loot_seed_failed", { campaignId, scope: `level:${level.locationId}`, message: error instanceof Error ? error.message.slice(0, 200) : String(error) }));
  }
}

/** At a turn's start: the settlement the party stands in, once seeded by the town seed and not by the loot. */
export function scheduleSettlementSeeding(ownerId: string, campaignId: string, apiKey: string, dmModelId: string | null, source: RuntimeSource, ledger: Ledger) {
  if (!settlementSeedRequest(source, ledger)) return;
  void seedInBackground(ownerId, campaignId, apiKey, seedModelFor(dmModelId), source, (fresh) => settlementSeedRequest(source, fresh))
    .catch((error) => log("loot_seed_failed", { campaignId, scope: "settlement", message: error instanceof Error ? error.message.slice(0, 200) : String(error) }));
}
