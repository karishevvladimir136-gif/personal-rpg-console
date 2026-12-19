// Execute the owner queries, route and stale-session code with local records and a deferred queue.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { runInThisContext } from "node:vm";
import ts from "typescript";
import * as fence from "../src/lib/saves/fence.ts";
import * as guard from "../src/lib/gameplay/dm-loop/digest-guard.ts";
import * as prep from "../src/lib/gameplay/dm-loop/prep-schedule.ts";
import * as slots from "../src/lib/gameplay/dm-loop/prep-slots.ts";
import * as policy from "../src/lib/persistence/http-policy.ts";
import * as response from "../src/lib/persistence/route-response.ts";
import * as errors from "../src/lib/gameplay/http-response.ts";

const source = (file) => readFileSync(new URL("../src/" + file, import.meta.url), "utf8");
const compiled = new Map();
function load(file, modules) {
  if (!compiled.has(file)) {
    const { outputText } = ts.transpileModule(source(file), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
    compiled.set(file, runInThisContext("(function(require, exports) {" + outputText + "\n})", { filename: file }));
  }
  const exports = {};
  compiled.get(file)((id) => modules[id] ?? {}, exports);
  return exports;
}

function fixture() {
  const timeline = { timelineId: randomUUID(), epoch: 1 };
  const id = randomUUID(), sessionId = randomUUID();
  const play = { campaignId: id, timeline, revision: 12, turns: [{ status: "committed" }], worldMinutes: 300,
    configuration: { presentEntityIds: ["guest"] }, encounters: [], participants: [] };
  const snapshot = { timeline, sessions: [{ id: sessionId, status: "open", recap: "" }], publicState: { current_session_id: sessionId },
    scenes: [1, 2].map(() => ({ role: "narration", session_id: sessionId, created_at: "2000-01-01T00:00:00Z" })) };
  const state = { deny: false, jobTimeline: timeline, play, snapshot, provider: true, writes: [], models: 0, fences: 0, queue: [], jobSources: 0 };
  class Failure extends Error { constructor(code) { super(code); this.code = code; } }
  const runtime = { DM_LOOP_RUNTIME: "dm-loop-v1" };
  const modules = {
    "node:crypto": { randomUUID },
    "next/server": { after: (job) => state.queue.push(job) },
    "./campaign-authorization": { authorizeCampaign: async (campaign) => {
      assert.equal(campaign, id);
      if (state.deny) throw new Failure("forbidden");
      return { user: { id: "owner" }, client: {} };
    } },
    "./errors": { PersistenceError: Failure },
    "./saves/store": { createSaveStore: (owner) => {
      assert.equal(owner, "owner");
      return { fence: async () => { state.fences++; return timeline; } };
    } },
    "./dm/store": { createTurnStore: (owner, client, bound) => {
      assert.deepEqual([owner, client, bound], ["owner", undefined, timeline]);
      return { readPlay: async () => play, getPublic: async (id, operationId) => ({ id, operationId }) };
    } },
    "./memory/store": { createMemoryStore: () => ({ end: async (value) => state.writes.push(value) }) },
    "./production-configuration": { readProductionSettings: async () => ({ ruleset: { id: "console-basic-v1" } }) },
    "./dm-settings": { readDmSettings: async () => ({ runtime: "dm-loop-v1", options: { pureSimulation: false } }) },
    "./dm/model": { createDmModel: () => { state.models++; throw Error("Unexpected model"); } },
    "./dm/model/fake": { fakeDmModelEnabled: () => false },
    "./anthropic-endpoint": { anthropicApiKey: () => state.provider ? "test-only" : "" },
    "./public-campaign": { readPublicCampaign: async () => snapshot },
    "./dossier": { dossierService: () => ({
      source: async () => { state.jobSources++; return { timeline: state.jobTimeline, snapshot }; },
      digestSource: async () => { state.jobSources++; return { alreadyCommitted: false, basis: "fixture", source: { timeline: state.jobTimeline, snapshot } }; },
    }) },
    "../gameplay/dm-loop/loop": runtime,
    "../gameplay/dm-loop/contracts": runtime,
    "../gameplay/dm-loop/digest-guard": guard,
    "../gameplay/dm-loop/prep-schedule": prep,
    "../gameplay/dm-loop/prep-slots": slots,
    "../production/dm-loop-pin": { dmLoopProfile: () => ({}), dmLoopPinFromProfile: () => ({ providerId: "anthropic", modelId: "fixture" }) },
    "../production/compact-astra": { compactTable: () => false, turnSelection: setting => setting.dmTurn },
    "../model-runtime/dm-models": { OPENROUTER_ASTRA_MODEL: "gpt-6.3-astra" },
    "../persistence/validation": { isUuid: (value) => value === sessionId },
    "../saves/fence": fence,
    "@/lib/persistence/http-policy": policy,
    "@/lib/persistence/route-response": response,
    "@/lib/gameplay/http-response": errors,
  };
  const queries = modules["./play-queries"] = load("lib/server/play-queries.ts", modules);
  modules["./hidden-layer-prep"] = load("lib/server/hidden-layer-prep.ts", modules);
  modules["./session-digest"] = load("lib/server/session-digest.ts", modules);
  modules["@/lib/server/gameplay-service"] = load("lib/server/gameplay-service.ts", modules);
  const route = load("app/api/campaigns/[campaignId]/play/route.ts", modules);
  const ctx = { params: Promise.resolve({ campaignId: id }) };
  const url = "https://example.test/api/campaigns/" + id + "/play";
  const get = (suffix = "") => route.GET(new Request(url + suffix), ctx);
  const post = (body = timeline, origin = "https://example.test") => route.POST(new Request(url,
    { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body) }), ctx);
  return { state, queries, sessionId, id, timeline, get, post };
}

test("Settings, repeated play reads, media and operation polling cannot schedule or close a stale session", async () => {
  const { state, queries, sessionId, id, get } = fixture();
  for (const suffix of ["?for=settings", "", ""]) {
    const result = await get(suffix);
    assert.equal(result.status, 200);
    assert.equal((await result.json()).configured, true);
    assert.deepEqual(await queries.readWorldClock(id), { worldMinutes: 300 });
    assert.deepEqual((await queries.readPresence(id)).presentIds, ["guest"]);
    assert.equal((await queries.readTurn(id, sessionId)).operationId, sessionId);
  }
  assert.equal(state.fences, 12);
  assert.deepEqual([state.writes.length, state.queue.length, state.models], [0, 0, 0]);
  assert.doesNotMatch(source("lib/server/media/pictures-service.ts"), /gameplay-service/);
  assert.doesNotMatch(source("lib/server/play-queries.ts"), /session-digest|pictures-service|gameplay-service/);
});

test("only authorized, same-origin entry on the active timeline can close a stale session", async () => {
  const { state, timeline, get, post } = fixture();
  assert.equal((await post(timeline, "https://other.test")).status, 403);
  state.deny = true;
  assert.equal((await get()).status, 403);
  assert.equal((await post()).status, 403);
  assert.equal(state.fences, 0);
  state.deny = false;
  assert.equal((await post({ ...timeline, owner: "owner" })).status, 422);
  assert.equal((await post({ ...timeline, epoch: 2 })).status, 409);
  for (const status of ["generating", "pending", "awaiting_confirmation"]) {
    state.play.turns[0].status = status;
    assert.deepEqual(await (await post()).json(), { digest: false });
  }
  state.play.turns[0].status = "committed";
  state.provider = false;
  assert.deepEqual(await (await post()).json(), { digest: false });
  state.provider = true;
  state.snapshot.timeline = { ...timeline, epoch: 2 };
  assert.equal((await post()).status, 409);
  assert.deepEqual([state.writes.length, state.queue.length, state.models], [0, 0, 0]);
});

test("one live entry schedules a single digest and prep, both stop if a save loads before execution", async () => {
  const { state, id, timeline, sessionId, post } = fixture();
  const answers = await Promise.all([post(), post()]);
  assert.deepEqual((await Promise.all(answers.map((r) => r.json()))).map((r) => r.digest).sort(), [false, true]);
  assert.equal(state.writes.length, 1);
  assert.deepEqual(state.writes[0], { requestId: state.writes[0].requestId, campaignId: id, sessionId, expectedRevision: 12, timeline });
  assert.equal(state.queue.length, 2);
  const prepJob = slots.prepProcessState().running.get(id);
  state.jobTimeline = { ...timeline, epoch: 2 };
  for (const begin of state.queue) await begin();
  await prepJob;
  assert.equal(state.jobSources, 2);
  assert.equal(guard.readDigestStatus(id, sessionId).state, "skipped");
  assert.equal(state.models, 0);
  assert.equal(state.writes.length, 1);
});

test("the live table enters once despite a StrictMode remount and record refreshes", async () => {
  const requests = [], entered = { current: null };
  const context = { campaignId: "campaign", data: null, refresh: async () => {} };
  const { GameSessionEntry } = load("components/game-session-entry.tsx", {
    react: { useRef: () => entered, useEffect: (fn) => fn() },
    "./persistence-context": { useCampaignData: () => context },
    "@/lib/gameplay/client": { resumePlaySession: async (id, timeline) => {
      requests.push([id, timeline]);
      return { digest: false };
    } },
  });
  GameSessionEntry();
  const timeline = { timelineId: randomUUID(), epoch: 1 };
  context.data = { campaign: { id: "old" }, timeline };
  GameSessionEntry();
  assert.deepEqual(requests, []);
  context.data = { campaign: { id: "campaign" }, timeline };
  GameSessionEntry();
  GameSessionEntry();
  context.data = structuredClone(context.data);
  GameSessionEntry();
  assert.deepEqual(requests, [["campaign", timeline]]);
});

test("the worker reports commit failures, retries the whole digest, and skips an already published session", async () => {
  const id = randomUUID(), sessionId = randomUUID(), timeline = { timelineId: randomUUID(), epoch: 1 };
  const snapshot = { sessions: [{ id: sessionId, status: "closed" }], entities: [], campaign: {},
    scenes: [{ session_id: sessionId, role: "narration", body: "A flood." }] };
  const source = { snapshot, timeline, runtime: { worldMinutes: 125 }, privateState: {} };
  const deadline = { kind: "fact", key: "cl_front_flood", value: "a clock" };
  const commits = [];
  let published = false, calls = 0;
  const dossier = {
    digestSource: async () => ({ alreadyCommitted: published, basis: "captured", source }),
    digest: async (payload, bound) => {
      commits.push({ payload, bound });
      if (commits.length === 1) throw new Error("test private notes failure");
      published = true;
      return { replayed: false };
    },
    source: async () => source,
  };
  const worker = load("lib/server/session-digest.ts", {
    "node:crypto": { randomUUID },
    "./campaign-authorization": { authorizeCampaign: async () => ({ user: { id: "owner" } }) },
    "./dm-settings": { readDmSettings: async () => ({ runtime: "dm-loop-v1", options: { pureSimulation: false } }) },
    "./dossier": { dossierService: () => dossier },
    "./production-configuration": { readProductionSettings: async () => ({}) },
    "./dm/model": { createDmModel: () => ({}) },
    "../production/dm-loop-pin": { dmLoopProfile: () => ({}), dmLoopPinFromProfile: () => ({ effort: "high" }) },
    "../model-runtime/dm-models": { dmModelSpec: () => null },
    "../saves/fence": fence,
    "../gameplay/dm-loop/contracts": { DM_LOOP_RUNTIME: "dm-loop-v1" },
    "../gameplay/dm-loop/digest-guard": guard,
    "../gameplay/dm-loop/depth": { EFFORT_ORDER: ["high"] },
    "../gameplay/dm-loop/inner-voice": { innerVoiceWrites: () => [] },
    "../gameplay/dm-loop/arcs": { gameTurns: () => 1, arcPrepDue: () => false },
    "../gameplay/dm-loop/private-notes": { privateNotes: () => [] },
    "../gameplay/dm-loop/content-layer": { frontsBetweenSessions: () => ({ writes: [deadline], moves: [] }) },
    "../gameplay/dm-loop/digest": { sessionShape: () => ({}), buildDigestRequest: () => ({}), firstPersonPer100: () => 0,
      runDigest: async () => {
        calls++;
        return { digest: { recap: "The river rises.", plans: [], folds: [], dispositions: [], stinger: "", voices: [],
          title: "Flood", notebook: "Bell", ending: { form: "plain", cards: [], threads: [] } } };
      } },
  });
  const run = () => worker.digestClosedSession(id, sessionId, "retry", timeline);
  await run();
  assert.equal(guard.readDigestStatus(id, sessionId).state, "failed");
  assert.equal(guard.readDigestStatus(id, sessionId).reason, "test private notes failure");
  await run();
  assert.equal(guard.readDigestStatus(id, sessionId).state, "done");
  assert.equal(commits[1].payload.basis, "captured");
  assert.equal(commits[1].payload.recap, "The river rises.");
  assert.deepEqual(commits[1].bound, timeline);
  assert.deepEqual(commits[1].payload.notes, { set: [deadline], remove: [] });
  await run();
  assert.equal(calls, 2);
  assert.equal(commits.length, 2);
});
