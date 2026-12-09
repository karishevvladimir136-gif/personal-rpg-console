import "server-only";
import { readCampaign } from "../../server/repository";
import { PersistenceError } from "../../server/errors";
import { publicWorld, worldLinks, type PublicWorld, type WorldView } from "../sheet-public";
import { ensureWorldSheet, type WorldBuildStart } from "./job";
import { readWorldRecord, worldSheetContext } from "./store";

// WORLD_1: what the client reads of the world — the public projection of the sheet (never a realm's fears, never a
// rumoured place's line, never a page) and where the build stands; and the owner's one action, «Build the world».

export async function readWorldView(campaignId: string): Promise<WorldView> {
  const ctx = await worldSheetContext(campaignId);
  const [record, snapshot] = await Promise.all([readWorldRecord(ctx), readCampaign(campaignId)]);
  const job = record.status === "ready" ? record.sheetJob ?? record.job : record.job;
  return {
    campaignId, status: record.status, version: record.version, sheetVersion: record.sheetVersion, startedAt: record.startedAt, updatedAt: record.updatedAt,
    job: { ms: job.ms ?? null, costUsdMicros: job.costUsdMicros ?? null, model: job.model ?? null, error: job.error ?? null, issues: record.status === "failed" ? (job.issues ?? []).slice(0, 16) : [], standIn: job.standIn === true },
    world: record.sheet ? publicWorld(record.sheet, worldLinks(snapshot.locations, record.sheet)) : null,
  };
}

/** PLAY_4_LANDING_1 (the join with TOWN_SEED_1): the sheet as everyone knows it, for the town seed's request (null: no
 * sheet yet). No links: what the party has reached is in the seed's own request. */
export async function readPublicWorld(campaignId: string): Promise<PublicWorld | null> {
  const record = await readWorldRecord(await worldSheetContext(campaignId));
  return record.sheet ? publicWorld(record.sheet, []) : null;
}

type Schedule = (work: () => Promise<void>) => void;
export async function worldAction(campaignId: string, action: string, schedule?: Schedule): Promise<WorldBuildStart> {
  if (action !== "build") throw new PersistenceError("validation");
  return ensureWorldSheet(campaignId, { trigger: "owner" }, schedule);
}
