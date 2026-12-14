import "server-only";
import type { TimelineFence } from "../saves/contracts";
import { sameTimeline } from "../saves/fence";
import { randomInt, randomUUID } from "node:crypto";
import { after } from "next/server";
import { readDmSettings } from "./dm-settings";
import { dossierService } from "./dossier";
import { readProductionSettings } from "./production-configuration";
import { createDmModel } from "./dm/model";
import { dmLoopPinFromProfile, dmLoopProfile } from "../production/dm-loop-pin";
import { dmModelSpec, dmUsageCost } from "../model-runtime/dm-models";
import { DM_LOOP_RUNTIME } from "../gameplay/dm-loop/contracts";
import { DIGEST_OUTPUT_TOKENS } from "../gameplay/dm-loop/digest";
import { arcPrepWrites, buildArcPrepRequest, buildPrepRequest, drawPrepSeeds, hiddenLayerOf, parsePrep, prepWrites, seedPrepWrites } from "../gameplay/dm-loop/hidden-layer";
import { arcPrepDue } from "../gameplay/dm-loop/arcs";
import { companyOn, companyRequest } from "../gameplay/dm-loop/company";
import { FIRST_TURN_PREP_WAIT_MS, prepDecision, type PrepTrigger } from "../gameplay/dm-loop/prep-schedule";
import { prepProcessState } from "../gameplay/dm-loop/prep-slots";

// Fix run B1 (key finding 2): the DM's prep — once per campaign, before its first session or, for a campaign that has
// none yet, on the next entry. One private call of the campaign's DM model at high; the hidden layer and its clocks go
// into the private notes. Off the request's path (after the response); never twice at a time; a failed or unreadable
// prep is retried no sooner than an hour later (a paid call is not repeated on every poll).
// Fix S3-pre (KF-hidden-layer): never from the Settings screen's read; rebuilt once when the owner saves «Тайны»; a
// brand-new campaign's first turn waits for it, once (src/lib/gameplay/dm-loop/prep-schedule.ts decides).
type PrepReason = "first" | "existing" | "secrets";
// MERGE_PLAY_2 a9: one state per server process (prep-slots.ts prepProcessState), not one per route bundle's copy of
// this module — five copies ran five paid preps at once. `known`: campaigns known to have their layer (no source read
// on later entries); `waited`: campaigns whose first turn already waited for the prep (one wait, once).
const { running, failedAt, known, waited, arcRunning } = prepProcessState();
const RETRY_AFTER_MS = 60 * 60 * 1000;

const stateOf = (campaignId: string, now: number, committedTurns = 1, pureSimulation = false) => ({ hasLayer: known.has(campaignId), running: running.has(campaignId),
  failedRecently: now - (failedAt.get(campaignId) ?? -Infinity) < RETRY_AFTER_MS, waitedBefore: waited.has(campaignId), committedTurns, pureSimulation });

/** `pureSimulation` (game player 2): the campaign's DM option — a pure-simulation campaign is never prepped. */
export function prepSchedulable(campaignId: string, now = Date.now(), trigger: PrepTrigger = "play", pureSimulation = false): boolean {
  return prepDecision(trigger, stateOf(campaignId, now, 1, pureSimulation)) === "background";
}

/** Takes the campaign's slot at once (PLAY_PACKAGE_1); `later` begins the paid call after the response. */
function start(campaignId: string, ownerId: string, reason: PrepReason, later = false, expectedTimeline?: TimelineFence): Promise<void> {
  return running.take(campaignId, () => prepHiddenLayer(campaignId, ownerId, reason, expectedTimeline), later ? (begin) => after(begin) : undefined);
}

export function schedulePrep(campaignId: string, ownerId: string, reason: "first" | "existing", pureSimulation = false, expectedTimeline?: TimelineFence): boolean {
  if (!prepSchedulable(campaignId, Date.now(), "play", pureSimulation)) return false;
  void start(campaignId, ownerId, reason, true, expectedTimeline);
  return true;
}

/** Fix S3-pre: the owner saved «Тайны» — the layer is rebuilt on them (or built, when there is none yet), off the request's path. */
export function scheduleSecretsPrep(campaignId: string, ownerId: string): boolean {
  const decision = prepDecision("secrets_saved", stateOf(campaignId, Date.now()));
  if (decision === "none") return false;
  failedAt.delete(campaignId);
  known.delete(campaignId);
  // "secrets" rebuilds a layer the source has (known in this process or not) and builds one when there is none.
  void start(campaignId, ownerId, "secrets", true);
  return true;
}

/** Fix S3-pre: a brand-new campaign's first turn waits for the prep — the running one, or one started now — once. */
export async function awaitFirstTurnPrep(campaignId: string, ownerId: string, committedTurns: () => Promise<number>, pureSimulation = false): Promise<void> {
  if (known.has(campaignId) || waited.has(campaignId)) return;
  if (prepDecision("first_turn", stateOf(campaignId, Date.now(), await committedTurns(), pureSimulation)) !== "wait") return;
  waited.add(campaignId);
  const job = running.get(campaignId) ?? start(campaignId, ownerId, "first");
  let timer: ReturnType<typeof setTimeout> | null = null;
  await Promise.race([job, new Promise<void>((resolve) => { timer = setTimeout(resolve, FIRST_TURN_PREP_WAIT_MS); })]).catch(() => {});
  if (timer) clearTimeout(timer);
}

export async function prepHiddenLayer(campaignId: string, ownerId: string, reason: PrepReason, expectedTimeline?: TimelineFence): Promise<void> {
  const started = performance.now();
  const skip = (why: string) => console.info(JSON.stringify({ event: "hidden_layer_prep_skipped", campaignId, reason, why }));
  try {
    const settings = await readDmSettings(campaignId);
    if (settings.runtime !== DM_LOOP_RUNTIME) return skip("the campaign does not play on the turn loop");
    // Game player 2: «pure simulation» — no preparation at all (no hidden layer, no plan, no clocks), whatever asked for it.
    if (settings.options.pureSimulation) return skip("pure simulation: no preparation");
    const dossier = await dossierService(ownerId, campaignId);
    const source = await dossier.source();
    if (expectedTimeline && !sameTimeline(expectedTimeline, source.timeline)) return skip("timeline changed before entry");
    if (hiddenLayerOf(source) && reason !== "secrets") { known.add(campaignId); return; }
    const production = await readProductionSettings(campaignId);
    const pin = dmLoopPinFromProfile(dmLoopProfile(production.runtimePolicy, settings.split?.writer ?? settings.dmTurn));
    const request = buildPrepRequest(source, "high", reason === "secrets" && !!hiddenLayerOf(source));
    const model = createDmModel(pin);
    let text = "", stop: string | null = null;
    let usage: Parameters<typeof dmUsageCost>[1] | null = null;
    // Multi-hero 1: a company table's prep is asked in the company's words (company.ts).
    const company = companyOn(source.dmOptions);
    const asked = company ? companyRequest({ system: request.system, messages: request.messages, toolset: null }) : { system: request.system, messages: request.messages, toolset: null };
    for await (const event of model.stream({ ...asked, effort: request.effort,
      maxOutputTokens: DIGEST_OUTPUT_TOKENS, operationId: randomUUID(), cacheKey: campaignId })) {
      if (event.type === "text_delta") text += event.text;
      else if (event.type === "usage") usage = event.usage;
      else if (event.type === "stop") stop = event.reason;
    }
    const spec = dmModelSpec(pin.providerId, pin.modelId);
    const costUsd = usage && spec ? Number(dmUsageCost(spec, usage).toFixed(4)) : null;
    const prep = parsePrep(text, source.snapshot.settings.values.language === "ru" ? "ru" : "en", { company });
    if (!prep) {
      failedAt.set(campaignId, Date.now());
      console.info(JSON.stringify({ event: "hidden_layer_prep_unparsed", campaignId, reason, stop, costUsd, chars: text.length }));
      return;
    }
    // DM_LAYER_2 Part 1: the seed table. The server draws the kind of every place by dice — the model named only the
    // places and their jobs — and a second message asks what the non-empty ones hold. A failed second message leaves the
    // rows drawn and unwritten (the DM writes each at its door); it never undoes the prep.
    const ru = source.snapshot.settings.values.language === "ru";
    const seeds = drawPrepSeeds(prep, source, randomInt, { ru });
    let fillText: string | null = null, fillCostUsd: number | null = null;
    if (seeds.ask) {
      try {
        let answer = "";
        let fillUsage: Parameters<typeof dmUsageCost>[1] | null = null;
        // The second message in the table's own words too (a company table reads no «hero»): the whole request is rewritten.
        const second = { system: request.system, toolset: null, messages: [...request.messages, { role: "assistant" as const, text, toolCalls: [], native: null }, { role: "user" as const, text: seeds.ask }] };
        const fill = company ? companyRequest(second) : second;
        for await (const event of model.stream({ ...fill, effort: request.effort, maxOutputTokens: DIGEST_OUTPUT_TOKENS, operationId: randomUUID(), cacheKey: campaignId })) {
          if (event.type === "text_delta") answer += event.text;
          else if (event.type === "usage") fillUsage = event.usage;
        }
        fillText = answer;
        fillCostUsd = fillUsage && spec ? Number(dmUsageCost(spec, fillUsage).toFixed(4)) : null;
      } catch (error) {
        console.info(JSON.stringify({ event: "hidden_layer_seed_fill_failed", campaignId, reason, message: error instanceof Error ? error.message.slice(0, 200) : String(error) }));
      }
    }
    const seedTable = seedPrepWrites(source, seeds.rows, fillText, seeds.adventure);
    if (!seedTable.ready) {
      failedAt.set(campaignId, Date.now());
      console.info(JSON.stringify({ event: "hidden_layer_prep_incomplete", campaignId, reason, costUsd, fillCostUsd }));
      return;
    }
    await dossier.privateNotes({ set: [...prepWrites(prep, source), ...seedTable.writes], remove: [] }, source.timeline);
    known.add(campaignId);
    // The table is DM-only; the log names its counts, never a row.
    console.info(JSON.stringify({ event: "hidden_layer_seeds", campaignId, reason, places: seedTable.rows.length, drawn: seeds.drawn.length,
      kinds: Object.fromEntries(["empty", "small", "thread", "big"].map((kind) => [kind, seedTable.rows.filter((row) => row.kind === kind).length])),
      filled: seedTable.rows.filter((row) => row.kind !== "empty" && row.what).length, costUsd: fillCostUsd }));
    // The layer's text is DM-only; the log names its size, never its content.
    console.info(JSON.stringify({ event: "hidden_layer_prep", campaignId, reason, model: pin.modelId, requestTokens: request.tokens,
      chars: prep.text.length, clocks: prep.clocks.length, costUsd, latencyMs: Math.round(performance.now() - started) }));
  } catch (error) {
    failedAt.set(campaignId, Date.now());
    console.info(JSON.stringify({ event: "hidden_layer_prep_failed", campaignId, reason, message: error instanceof Error ? error.message.slice(0, 200) : String(error) }));
  }
}

// DM_LAYER_2 Part 2 (item 6): an arc's end is an event. The digest calls this once the closed session is written: when the
// arc on record has ended (the act plan's turns are played out, or the DM marked the account given) the prep runs AGAIN —
// one call of the campaign's DM model at high, with the consequences on record, the fronts' state, the returned seeds and
// the hooks not yet bitten — and writes the next arc: its truth (a facet of the campaign's, born from play), its errand,
// its acts, its hook; a second message fills what the arc's newly drawn places hold. Exactly one per arc end: once the next
// arc is on record nothing is due. Never throws into the digest.
// (arcRunning: the process state above, MERGE_PLAY_2 a9.)
export async function prepNextArc(campaignId: string, ownerId: string): Promise<boolean> {
  if (arcRunning.has(campaignId)) return false;
  arcRunning.add(campaignId);
  const started = performance.now();
  try {
    const settings = await readDmSettings(campaignId);
    if (settings.runtime !== DM_LOOP_RUNTIME || settings.options.pureSimulation) return false;
    const dossier = await dossierService(ownerId, campaignId);
    const source = await dossier.source();
    if (!arcPrepDue(source)) return false;
    const production = await readProductionSettings(campaignId);
    const pin = dmLoopPinFromProfile(dmLoopProfile(production.runtimePolicy, settings.split?.writer ?? settings.dmTurn));
    const request = buildArcPrepRequest(source, "high");
    const model = createDmModel(pin);
    const spec = dmModelSpec(pin.providerId, pin.modelId);
    const company = companyOn(source.dmOptions);
    const asked = company ? companyRequest({ system: request.system, messages: request.messages, toolset: null }) : { system: request.system, messages: request.messages, toolset: null };
    const ask = async (messages: typeof asked.messages) => {
      let text = "";
      let usage: Parameters<typeof dmUsageCost>[1] | null = null;
      for await (const event of model.stream({ system: asked.system, toolset: null, messages, effort: request.effort, maxOutputTokens: DIGEST_OUTPUT_TOKENS, operationId: randomUUID(), cacheKey: campaignId })) {
        if (event.type === "text_delta") text += event.text;
        else if (event.type === "usage") usage = event.usage;
      }
      return { text, costUsd: usage && spec ? Number(dmUsageCost(spec, usage).toFixed(4)) : null };
    };
    const first = await ask(asked.messages);
    const writes = arcPrepWrites(source, first.text, randomInt);
    if (!writes) {
      console.info(JSON.stringify({ event: "arc_prep_unparsed", campaignId, costUsd: first.costUsd, chars: first.text.length }));
      return false;
    }
    let fillText: string | null = null, fillCostUsd: number | null = null;
    if (writes.ask) {
      const second = { system: request.system, toolset: null, messages: [...request.messages, { role: "assistant" as const, text: first.text, toolCalls: [], native: null }, { role: "user" as const, text: writes.ask }] };
      const fill = await ask((company ? companyRequest(second) : second).messages)
        .catch((error) => { console.info(JSON.stringify({ event: "arc_prep_seed_fill_failed", campaignId, message: error instanceof Error ? error.message.slice(0, 200) : String(error) })); return null; });
      fillText = fill?.text ?? null;
      fillCostUsd = fill?.costUsd ?? null;
    }
    const seedTable = seedPrepWrites(source, writes.rows, fillText, writes.adventure);
    if (!seedTable.ready) {
      console.info(JSON.stringify({ event: "arc_prep_incomplete", campaignId, costUsd: first.costUsd, fillCostUsd }));
      return false;
    }
    await dossier.privateNotes({ set: [...writes.set, ...seedTable.writes], remove: writes.remove }, source.timeline);
    // The arc is DM-only; the log names its number and its sizes, never its text.
    console.info(JSON.stringify({ event: "arc_prep", campaignId, arc: writes.arc, model: pin.modelId, requestTokens: request.tokens, hasPlan: !!writes.prep.actPlan, forHook: !!writes.prep.forHook,
      bornFromChars: writes.prep.bornFrom.length, places: seedTable.rows.length, costUsd: first.costUsd, fillCostUsd, latencyMs: Math.round(performance.now() - started) }));
    return true;
  } finally { arcRunning.delete(campaignId); }
}
