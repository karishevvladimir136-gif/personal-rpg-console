import "server-only";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { requireOwner } from "./auth";
import { authorizeCampaign } from "./campaign-authorization";
import { PersistenceError } from "./errors";
import { createBootstrapService } from "../adventures/bootstrap-service.ts";
import { createBootstrapProvider } from "./adventure-bootstrap-provider.ts";
import { fakeOpeningProposal } from "../adventures/fake-opening.ts";
import { openingSeedRequest, openingTownSeed } from "../gameplay/dm-loop/town-seed.ts";
import { requestTownSeed } from "../gameplay/dm-loop/town-seed-model.ts";
import { anthropicApiKey } from "./anthropic-endpoint.ts";
import { fakeDmModelEnabled } from "./dm/model/fake.ts";
import { createHeroDraftProvider } from "./hero-draft-provider.ts";
import { HERO_DRAFT_DM } from "../adventures/hero-draft-request.ts";
import { resolveExecutionProfile } from "../model-runtime/registry.ts";
import { applicationModelSelection } from "../model-runtime/defaults.ts";
import { executionProviderOptions } from "./model-runtime/profiles.ts";
import type { BootstrapCommand } from "../adventures/bootstrap-contracts.ts";
import { astraFirstCreationReviewReady } from "../adventures/astra-startup-review.ts";
import { readDmSettings } from "./dm-settings";
import { applyWorldRulesSystem } from "./campaign-rules-system";
import { applySheetCompanions } from "./sheet-companions";
import { scheduleOpeningJournal } from "./journal-seed";
import { readCampaign } from "./repository";
import { ensureWorldSheet } from "../world/server/job";
export async function performBootstrap(command: BootstrapCommand) {
  const campaignId =
    command.action === "creation.propose" ||
    command.action === "creation.commit"
      ? null
      : command.action === "opening.propose"
        ? command.input.input.campaignId
        : command.input.campaignId;
  const { user } = campaignId
    ? await authorizeCampaign(campaignId)
    : await requireOwner();
  if (user.id !== process.env.RPG_OWNER_USER_ID)
    throw new PersistenceError("forbidden");
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new PersistenceError("not_configured");
  const client = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  const rpc = async (action: string, cid: string | null, payload: unknown) => {
    const result = await client.rpc("rpg_bootstrap", {
      p_owner_id: user.id,
      p_campaign_id: cid,
      p_action: action,
      p_payload: payload,
    });
    if (result.error)
      throw new PersistenceError(
        result.error.message?.includes("rpg_conflict")
          ? "conflict"
          : result.error.message?.includes("rpg_forbidden")
            ? "forbidden"
            : result.error.message?.includes("rpg_validation")
              ? "validation"
              : "unavailable",
      );
    return result.data;
  };
  if (process.env.RPG_ASTRA_PRIMARY_P1 === "1" &&
    command.action === "creation.commit" &&
    !astraFirstCreationReviewReady(command.input.review)) {
    // A configuration change cannot invalidate an exact already-committed
    // creation receipt after an uncertain client response. New narrative v2
    // commits remain blocked before proposal inspection or provider work.
    const replay = await rpc("creation_replay_status", null, command.input);
    if ((replay as { approved?: unknown })?.approved !== true)
      throw new PersistenceError("validation");
  }
  // Multi-hero 1: a company table's opening is asked in the company's words (company.ts).
  let company = false;
  if (campaignId && command.action === "opening.propose") {
    try { company = (await readDmSettings(campaignId)).options.company === true; } catch { company = false; }
  }
  return await createBootstrapService(
    rpc,
    // Fix run F (item 20): the hero is built by the campaign's DM in one pass (schema 3); the opening keeps its path.
    (ticket) =>
      ticket.kind === "creation"
        ? createHeroDraftProvider()(ticket)
        // PLAY_PACKAGE_1 decision 2: on the sandbox stand-in the first scene is the stand-in's too (no key, no call).
        : fakeDmModelEnabled() ? Promise.resolve(fakeOpeningProposal(ticket))
        : createBootstrapProvider({
            ...executionProviderOptions(ticket.profile, "world.compose"),
            ...(company ? { company } : {}),
          })(ticket),
    async (cid) => {
      const policy = cid
        ? (
            (await rpc(
              "policy",
              cid,
              {},
            )) as import("../production/contracts.ts").FoundationSnapshot
          ).executionPolicy
        : null;
      // Polish 2 §5 (after polish group 7): the opening is written by the campaign's own DM,
      // whichever provider serves it — the DM's choice outranks the policy's primary here; the
      // app default only when the campaign has no DM choice yet.
      let dmTurn: import("../production/contracts.ts").ModelSelection | null = null;
      if (cid && command.action === "opening.propose") {
        // Polish 3 §2: on a split campaign the opening is written by the campaign's writer model.
        try { const settings = await readDmSettings(cid); dmTurn = settings.split?.writer ?? settings.dmTurn; } catch { dmTurn = null; }
      }
      // Fix run F (item 20): a new hero is drafted by the DM a new campaign gets (the wizard's default, Claude Opus
      // 5.5 at high), not by the app's background OpenAI model.
      const creationDm = !cid && command.action === "creation.propose" ? { ...HERO_DRAFT_DM } : null;
      return resolveExecutionProfile({
        task: "world.compose",
        profileId: randomUUID(),
        campaignPolicy: dmTurn || creationDm ? null : policy,
        globalDefault: dmTurn ?? creationDm ?? applicationModelSelection(process.env),
      });
    },
    // Fix S3 item 3: a world that names D&D 5e or Pathfinder gives the new campaign that rules system.
    ({ campaignId: cid, world }) => applyWorldRulesSystem(cid, world),
    // Fix S4 11l: a companion the opening brought in takes its HP and AC from the hero's sheet.
    // WIZARD_POLISH_1 item 12: then the journal's first page — the records read now, the one Haiku call after the response.
    // WORLD_1: «Play» also starts the world's build in the background (the game never waits for it).
    async ({ campaignId: cid, catalog }) => {
      await applySheetCompanions(cid).catch(() => undefined);
      await ensureWorldSheet(cid, { trigger: "play" }).catch(() => undefined);
      const snapshot = await readCampaign(cid);
      scheduleOpeningJournal(cid, snapshot, catalog, (payload) => rpc("opening.journal", cid, payload));
    },
    // TOWN_SEED_1 Part 1: the opening's town seed (Haiku), written with the opening; none on the stand-in or without a key.
    async ({ draftId, review, context }) => {
      if (fakeDmModelEnabled() || !anthropicApiKey()) return null;
      const request = openingSeedRequest(review, context);
      if (!request) return null;
      const answer = await requestTownSeed(anthropicApiKey(), request, { timeoutMs: 25_000 });
      return answer.seed ? openingTownSeed(answer.seed, draftId) : null;
    },
  ).perform(command);
}
