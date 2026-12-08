import "server-only";
import { randomUUID } from "node:crypto";
import { applyMutation, readCampaign } from "../../server/repository";
import { readMapLayout } from "../../server/map-layout";
import { readCampaignPacks } from "../../server/pack-configuration";
import { adventureService } from "../../server/adventures";
import type { TimelineFence } from "../../saves/contracts";
import { createLibraryStore } from "../../server/world-library/store";
import { dossierService } from "../../server/dossier";
import { readDmSettings } from "../../server/dm-settings";
import { readProductionSettings } from "../../server/production-configuration";
import { createDmModel } from "../../server/dm/model";
import { fakeDmModelEnabled } from "../../server/dm/model/fake";
import { dmLoopPinFromProfile, dmLoopProfile } from "../../production/dm-loop-pin";
import { dmModelSpec, dmUsageCost, type DmEffort } from "../../model-runtime/dm-models";
import { hiddenLayerOf, ownerSecretsText } from "../../gameplay/dm-loop/private-notes";
import type { CampaignSnapshot } from "../../persistence/contracts";
import { worldSeed } from "../assemble";
import { buildWorldSheet, type WorldTextModel } from "../build";
import { pageFactValue, WORLD_FACT_PREFIX, worldDigest, worldDocumentTitle, worldPages } from "../digest";
import { mergePackFacts, packFacts, type PackFacts } from "../pack-facts";
import type { WorldSheet } from "../sheet";
import { partyOf, worldBuildSource } from "../source";
import { syntheticSheet } from "../synthetic";
import { beginWorldBuild, failWorldBuild, readWorldRecord, saveWorldSheet, worldSheetContext, type WorldJob, type WorldSheetContext, type WorldSheetRecord } from "./store";

// WORLD_1 Part 2: the world's build as a background job of the opening batch's pattern — started at «Play» (the
// opening's commit) for a new campaign, or by the owner's «Build the world» for an existing one; never automatically
// for a campaign already in play. The game does not wait for it: one text request to the campaign's own DM model
// (one or two more if the draft contradicts itself), then the sheet is stored, its digest becomes a canon document
// (the DM reads it every turn among the world's facts) and each realm's page a private note the DM opens by tool.

type Schedule = (work: () => Promise<void>) => void;
const log = (event: string, data: Record<string, unknown>) => console.info(JSON.stringify({ event, ...data }));
const detached: Schedule = (work) => { void work().catch((error) => log("world_sheet_job_failed", { message: String((error as Error)?.message ?? error).slice(0, 200) })); };
/** One build's ceiling: three rounds of the DM model cannot pass it (a round stops being asked once it is reached). */
export const WORLD_BUILD_BUDGET_USD_MICROS = 1_500_000;

/** The campaign's own DM model («dm.turn» profile) at medium effort, one text request — the region prep's rule. */
async function dmTextModel(campaignId: string): Promise<WorldTextModel> {
  const [settings, production] = await Promise.all([readDmSettings(campaignId), readProductionSettings(campaignId)]);
  const pin = dmLoopPinFromProfile(dmLoopProfile(production.runtimePolicy, settings.split?.writer ?? settings.dmTurn));
  const spec = dmModelSpec(pin.providerId, pin.modelId);
  const effort: DmEffort = spec?.reasoning.includes("medium") ? "medium" : pin.effort;
  const model = createDmModel(pin);
  return async (request) => {
    let text = "", refusal: string | null = null, cut = false;
    let usage: Parameters<typeof dmUsageCost>[1] | null = null;
    for await (const event of model.stream({ system: [{ text: request.system, cache: false }], messages: [{ role: "user", text: request.user }], toolset: null, effort,
      maxOutputTokens: request.maxOutputTokens, operationId: randomUUID(), cacheKey: campaignId })) {
      if (event.type === "text_delta") text += event.text;
      else if (event.type === "usage") usage = event.usage;
      else if (event.type === "stop" && event.reason === "refusal") refusal = `refusal: ${event.providerReason ?? "unknown"}`;
      else if (event.type === "stop" && event.reason === "max_tokens") cut = true;
    }
    return { cut, text, usage: usage ? { inputTokens: usage.inputTokens, outputTokens: usage.outputTokens } : null, costUsdMicros: usage && spec ? Math.round(dmUsageCost(spec, usage) * 1_000_000) : 0, model: pin.modelId, refusal };
  };
}

/** The owner's World Library packs this campaign plays on — those of its world (chosen when the world was made) and
 * those bound to the campaign itself — read as the facts the sheet must keep. */
async function boundPackFacts(ctx: WorldSheetContext, timeline: TimelineFence): Promise<{ facts: PackFacts | null; versionIds: string[] }> {
  const ids = new Set<string>();
  try { for (const pin of (await readCampaignPacks(ctx.campaignId)).pins) ids.add(pin.packVersionId); }
  catch (error) { log("world_sheet_packs_failed", { campaignId: ctx.campaignId, from: "campaign", message: String((error as Error)?.message ?? error).slice(0, 200) }); }
  try {
    const adventures = await adventureService(ctx.campaignId);
    const binding = (await adventures.read(ctx.campaignId, timeline)).worldBinding;
    const world = binding ? (await adventures.worlds()).worlds.find((row) => row.id === binding.worldId) ?? null : null;
    for (const id of world?.packVersionIds ?? []) ids.add(id);
  } catch (error) { log("world_sheet_packs_failed", { campaignId: ctx.campaignId, from: "world", message: String((error as Error)?.message ?? error).slice(0, 200) }); }
  if (!ids.size) return { facts: null, versionIds: [] };
  const library = createLibraryStore(ctx.ownerId);
  const packs = await Promise.all([...ids].map((id) => library.get("pack", id)));
  // only what the owner approved is a fact
  const approved = packs.filter((pack) => pack.body.status === "approved");
  return { facts: mergePackFacts(approved.map((pack) => packFacts(pack.body))), versionIds: approved.map((pack) => pack.versionId) };
}

export type WorldBuildStart = { status: "queued" | "building" | "existing"; version: number };
/** Starts the build unless one is in flight. `play` (the opening's commit) builds only a campaign that has no sheet and
 * no attempt yet; `owner` («Build the world») always builds — a new version, the earlier sheet kept as history. */
export async function ensureWorldSheet(campaignId: string, input: { trigger: "play" | "owner" }, schedule: Schedule = detached): Promise<WorldBuildStart> {
  const ctx = await worldSheetContext(campaignId);
  const current = await readWorldRecord(ctx);
  if (input.trigger === "play" && current.status !== "none") return { status: current.status === "building" ? "building" : "existing", version: current.version };
  const begun = await beginWorldBuild(ctx, input.trigger);
  if (!begun.started) return { status: "building", version: begun.version };
  log("world_sheet_queued", { campaignId, version: begun.version, trigger: input.trigger });
  schedule(() => runWorldBuild(ctx, begun.version, current));
  return { status: "queued", version: begun.version };
}

async function runWorldBuild(ctx: WorldSheetContext, version: number, before: WorldSheetRecord) {
  const started = Date.now();
  const job: WorldJob = { ms: 0, costUsdMicros: 0, model: null, rounds: [], error: null, issues: [], source: "words", standIn: false };
  try {
    const [snapshot, layout] = await Promise.all([readCampaign(ctx.campaignId), readMapLayout(ctx.campaignId)]);
    const packs = await boundPackFacts(ctx, layout.timeline);
    const dossier = await dossierService(ctx.ownerId, ctx.campaignId);
    let hidden = "";
    try { const source = await dossier.source(); hidden = [hiddenLayerOf(source), ownerSecretsText(source)].filter(Boolean).join("\n\n"); }
    catch (error) { log("world_sheet_source_failed", { campaignId: ctx.campaignId, message: String((error as Error)?.message ?? error).slice(0, 200) }); }
    const source = worldBuildSource(snapshot, { placements: layout.placements, facts: packs.facts, hidden, worldDocumentId: before.documentId });
    const seed = worldSeed(ctx.campaignId, `${snapshot.campaign.title}#${version}`);
    const kind: WorldSheet["source"]["kind"] = packs.facts ? "pack" : "words";
    job.source = kind;
    let sheet: WorldSheet | null = null;
    if (fakeDmModelEnabled()) {
      // the sandbox's stand-in DM writes no JSON: the stand-in generator draws the world, the owner's names kept
      sheet = syntheticSheet(seed, { fixed: source.fixed, partyPlace: source.party.place, partyRegion: source.party.region, language: source.language, source: { kind: "synthetic", packVersionIds: packs.versionIds, model: "stand-in" } });
      job.standIn = true; job.model = "stand-in";
    } else {
      const result = await buildWorldSheet(await dmTextModel(ctx.campaignId), source, { language: source.language, seed, source: { kind, packVersionIds: packs.versionIds, model: null } }, { budgetUsdMicros: WORLD_BUILD_BUDGET_USD_MICROS });
      job.costUsdMicros = result.costUsdMicros; job.model = result.model; job.rounds = result.rounds; job.error = result.error; job.issues = result.issues.map((issue) => issue.message.slice(0, 240)).slice(0, 16);
      sheet = result.sheet;
      if (sheet) sheet.source.model = result.model;
    }
    job.ms = Date.now() - started;
    if (!sheet) {
      await failWorldBuild(ctx, { version, job });
      log("world_sheet_built", { campaignId: ctx.campaignId, version, ok: false, ms: job.ms, costUsdMicros: job.costUsdMicros, model: job.model, rounds: job.rounds?.length ?? 0, error: job.error, issues: job.issues?.length ?? 0 });
      return;
    }
    const digest = worldDigest(sheet);
    job.digestTokens = digest.tokens;
    // the game went on meanwhile: the records are read again before anything is written
    const now = await readCampaign(ctx.campaignId);
    let documentId: string | null = before.documentId;
    try { documentId = await writeWorldCanon(now, before.documentId, sheet, digest.text); }
    catch (error) { log("world_sheet_canon_failed", { campaignId: ctx.campaignId, message: String((error as Error)?.message ?? error).slice(0, 200) }); }
    await writeWorldPages(ctx, now, sheet).catch((error) => log("world_sheet_pages_failed", { campaignId: ctx.campaignId, message: String((error as Error)?.message ?? error).slice(0, 200) }));
    await saveWorldSheet(ctx, { version, sheet, job, documentId });
    // the sheet's text is the campaign's; the log names its size, never its content
    log("world_sheet_built", { campaignId: ctx.campaignId, version, ok: true, ms: Date.now() - started, costUsdMicros: job.costUsdMicros, model: job.model, rounds: job.rounds?.length ?? 0, source: job.source,
      realms: sheet.realms.length, places: sheet.places.length, rivers: sheet.rivers.length, roads: sheet.roads.length, disputes: sheet.disputes.length, settled: sheet.settled.length, digestTokens: digest.tokens, party: partyOf(now, layout.placements).regionId !== null });
  } catch (error) {
    job.ms = Date.now() - started; job.error = String((error as Error)?.message ?? error).slice(0, 160);
    await failWorldBuild(ctx, { version, job }).catch(() => undefined);
    log("world_sheet_built", { campaignId: ctx.campaignId, version, ok: false, ms: job.ms, error: job.error });
  }
}

/** The digest as a canon document of the campaign: the DM reads it every turn among the world's facts (layer 2), the
 * owner reads and corrects it in the Library. An archived document is the owner's decision and stays archived. */
async function writeWorldCanon(snapshot: CampaignSnapshot, documentId: string | null, sheet: WorldSheet, body: string): Promise<string | null> {
  if (!snapshot.timeline) return documentId;
  const doc = documentId ? snapshot.documents.find((row) => row.id === documentId) ?? null : null;
  if (doc?.status === "archived" || (doc && doc.body === body)) return doc.id;
  const saved = await applyMutation({ requestId: randomUUID(), operation: "document.save", campaignId: snapshot.campaign.id, expectedRevision: doc?.revision ?? 0,
    timeline: snapshot.timeline, correctionScope: "campaign", payload: { ...(doc ? { id: doc.id } : {}), title: worldDocumentTitle(sheet), status: "canon", body } });
  return saved.id;
}

/** The overview and each realm's page into the DM's private notes (`world_*` facts): never in the per-turn notes
 * (context.ts keeps the prefix out), opened by the `world_page` tool. Pages of an earlier build are replaced. */
async function writeWorldPages(ctx: WorldSheetContext, snapshot: CampaignSnapshot, sheet: WorldSheet) {
  if (!snapshot.timeline) return;
  const dossier = await dossierService(ctx.ownerId, ctx.campaignId);
  const pages = worldPages(sheet);
  const keep = new Set(pages.map((page) => page.key));
  let stale: string[] = [];
  try {
    const fact = (await dossier.source()).privateState.fact;
    if (fact && typeof fact === "object" && !Array.isArray(fact)) stale = Object.keys(fact).filter((key) => key.startsWith(WORLD_FACT_PREFIX) && !keep.has(key));
  } catch { /* nothing to remove */ }
  await dossier.privateNotes({ set: pages.map((page) => ({ kind: "fact" as const, key: page.key, value: pageFactValue(page) })), remove: stale.map((key) => ({ kind: "fact" as const, key })) }, snapshot.timeline);
}
