// TOWN_SEED_1 Part 1 (docs/stages/TOWN_SEED_1.md): the town seed — on the party's first entry into a settlement (the
// opening counts) 6–10 «heard of» places with a district each, the settlement's theme and size; a visit lights a place,
// a name in the narration lights it as «named». Synthetic fixtures on disposable PGlite; no live calls.
import test from "node:test";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { setup } from "./universal-bootstrap-fixture.mjs";
import { randomUUID } from "node:crypto";
import { createBootstrapService } from "../src/lib/adventures/bootstrap-service.ts";
import { runCampaignTurn, resumeCampaignTurn, bookkeeperOf } from "../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
import {
  PLACE_KINDS, TOWN_SEED_SYSTEM, narrationNamesPlace, openingSeedRequest, openingTownSeed, parseTownSeed, seedTarget, townOf, townSeedUser,
} from "../src/lib/gameplay/dm-loop/town-seed.ts";
import { requestTownSeed } from "../src/lib/gameplay/dm-loop/town-seed-model.ts";

const finish = (extra = {}) => ({ name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false, ...extra } });

/** A synthetic river port (the owner's Marrowgate in shape only: a basin, quays, a company yard, a lighthouse). */
export const RIVER_PORT = {
  world: { title: "The Ironmouth Reach", premise: "A coal-and-canal river port where the Iron meets the estuary: barges, a company yard, a lighthouse on the rock." },
  name: "Wren",
  description: "A barge-hand looking for steady work. I know boats, knots and tides. I cannot read well. I carry a boathook.",
  caps: ["boats", "tides"], limits: ["cannot read well"], item: "boathook",
  adventure: "A barge-hand looks for work in a river port. Open choices; no hidden explanation.",
  location: "Number Four Yard",
  situation: "The yard foreman posts the day's barge crews on a board by the gate.",
  npc: "Yard foreman",
  narration: "Coal dust hangs over Number Four Yard. The foreman chalks the day's crews on the board by the gate; past the cranes the basin water lies black and still.",
};

/** The scripted model's answer for the river port (what Haiku would write). */
export const RIVER_PORT_SEED = {
  settlement: { name: "Ironmouth Basin", is: "new", line: "A coal-and-canal port where the Iron river meets the estuary.", theme: "river_port", size: "medium",
    districts: [{ key: "q", name: "The Quays", side: "riverside" }, { key: "y", name: "Yard Row", side: "east" }, { key: "m", name: "Market Ward", side: "centre" },
      { key: "h", name: "Chapel Hill", side: "uphill" }] },
  current: { district: "y", kind: "yard" },
  places: [
    { name: "The Combine Office", line: "Where the coal combine pays its crews.", district: "y", kind: "office", near: "Number Four Yard", basis: "landmark" },
    { name: "The Canal Basin", line: "The black water where the barges turn.", district: "q", kind: "basin", near: "", basis: "story" },
    { name: "Gull Rock Lighthouse", line: "Its beam turns over the estuary every night.", district: "q", kind: "lighthouse", near: "", basis: "landmark" },
    { name: "The Iron Bridge", line: "The only road bridge over the river.", district: "m", kind: "bridge", near: "", basis: "landmark" },
    { name: "The Lamp and Anchor", line: "The bargemen's inn on the market square.", district: "m", kind: "inn", near: "Coal Market", basis: "landmark" },
    { name: "Coal Market", line: "Weighbridges and stalls under a tin roof.", district: "m", kind: "market", near: "", basis: "landmark" },
    { name: "Bargemen's Guild Hall", line: "Where crews are sworn and fines are paid.", district: "q", kind: "guild", near: "The Canal Basin", basis: "landmark" },
    { name: "The Mines Road", line: "Leaves uphill past the chapel for the pits.", district: "h", kind: "road", near: "", basis: "landmark" },
  ],
};
const seedProvider = (answer, calls = []) => async (request) => {
  calls.push(request);
  const parsed = parseTownSeed(JSON.stringify(answer), request.known);
  return { seed: parsed.seed, costUsdMicros: 1200, inputTokens: 3000, outputTokens: 800, error: null };
};
const places = (rows) => rows.map((row) => ({ ...row, detail: typeof row.detail === "string" ? JSON.parse(row.detail) : row.detail }));

test("TOWN_SEED_1 Part 1: the answer is checked — districts, kinds, 6–10 places, no repeats, «not a settlement»", () => {
  const parsed = parseTownSeed(`Here it is: ${JSON.stringify(RIVER_PORT_SEED)}`, ["Number Four Yard"]);
  assert.equal(parsed.readable, true);
  assert.equal(parsed.seed.settlement.theme, "river_port");
  assert.equal(parsed.seed.settlement.districts.length, 4);
  assert.equal(parsed.seed.places.length, 8);
  assert.equal(parsed.seed.current.kind, "yard");
  const messy = parseTownSeed(JSON.stringify({ settlement: { name: "Hobb's End", theme: "castle", size: "huge", districts: [{ key: "A", name: "Green", side: "nowhere" }] },
    places: [...Array.from({ length: 14 }, (_, i) => ({ name: `Place ${i}`, line: "x", district: "zz", kind: "spaceport" })), { name: "place 1" }, { name: "Hobb's End" }] }), []);
  assert.equal(messy.seed.settlement.theme, "market_town");
  assert.equal(messy.seed.settlement.size, "small");
  assert.equal(messy.seed.settlement.districts[0].side, "centre");
  assert.equal(messy.seed.places.length, 10, "at most ten places");
  assert.ok(messy.seed.places.every((row) => row.kind === "building" && row.district === "a"));
  assert.deepEqual(parseTownSeed('{"settlement": null}', []).seed, { settlement: null, current: null, places: [] });
  assert.equal(parseTownSeed("no json", []).readable, false);
  // The prompt asks for what a newcomer would have heard of, and names the kinds the plan reads.
  assert.match(TOWN_SEED_SYSTEM, /any newcomer would have heard of/);
  assert.match(TOWN_SEED_SYSTEM, /Nothing secret/);
  for (const kind of ["lighthouse", "office", "road", "basin"]) assert.ok(PLACE_KINDS.includes(kind));
});

test("TOWN_SEED_1 Part 1: «named» needs every distinctive word of the name; a stray «the» names nothing", () => {
  assert.equal(narrationNamesPlace("Across the water the Gull Rock lighthouse turns its beam.", "Gull Rock Lighthouse"), true);
  // MERGE_ROUND_2 decision 14 (TOWN_SEED_1's (b)): the kind word is not required — «Gull Rock» names the lighthouse
  assert.equal(narrationNamesPlace("The light on Gull Rock turns.", "Gull Rock Lighthouse"), true);
  assert.equal(narrationNamesPlace("The light on the rock turns.", "Gull Rock Lighthouse"), false);
  assert.equal(narrationNamesPlace("You walk past the lighthouse.", "The Lighthouse"), true);
  assert.equal(narrationNamesPlace("The rain comes on the wind.", "The Iron Bridge"), false);
  assert.equal(narrationNamesPlace("За мостом начинается Угольный рынок.", "Угольный рынок"), true);
});

test("TOWN_SEED_1 Part 1: a turn in an unseeded settlement writes 6–10 heard-of places with districts; a name lights one as «named»", async () => {
  const c = await loopCampaign({ example: RIVER_PORT });
  const calls = [];
  const townSeed = seedProvider(RIVER_PORT_SEED, calls);
  const first = await c.turn("I look around the yard.", [{ text: "Cranes creak over the yard; the foreman spits and points you to the board. ", toolCalls: [finish()] }], { deps: { townSeed } });
  assert.equal(first.result.status, "committed");
  assert.equal(calls.length, 1, "one request for the place, sent with the turn");
  assert.match(calls[0].story, /Number Four Yard|foreman/);
  assert.equal(calls[0].current.name, RIVER_PORT.location);
  const rows = places(await c.f.query("select id,name,status,detail,description from public.rpg_locations where campaign_id=$1 order by name", [c.cid]));
  const town = rows.find((row) => row.name === "Ironmouth Basin");
  assert.ok(town, "the settlement is recorded");
  assert.equal(town.status, "visited");
  assert.equal(town.detail.town.theme, "river_port");
  assert.equal(town.detail.town.districts.length, 4);
  const yard = rows.find((row) => row.name === RIVER_PORT.location);
  assert.equal(yard.detail.parentId, town.id, "the hero's place lies in the settlement");
  assert.equal(yard.detail.whereabouts, "Yard Row");
  assert.equal(yard.detail.town.kind, "yard");
  const seeded = rows.filter((row) => row.detail?.town?.basis && row.detail.town.basis !== "current");
  assert.equal(seeded.length, 8);
  for (const row of seeded) {
    assert.equal(row.status, "rumored", `${row.name} is heard of`);
    assert.equal(row.detail.parentId, town.id);
    assert.ok(row.detail.whereabouts, "a district in words");
    assert.ok(row.description.length > 0 && row.description.length <= 200, "one line");
  }
  const told = c.observations.filter((row) => row.type === "diagnostic" && row.diagnostic.kind === "town_seed" && row.operationId === first.input.operationId);
  assert.equal(told.length, 1, "the turn's diagnostics say what the seed did");
  assert.equal(told[0].diagnostic.places.length, 8);
  assert.equal(told[0].diagnostic.theme, "river_port");

  // The next turn asks nothing (the settlement is seeded) and the narration names the lighthouse: it lights as «named».
  const second = await c.turn("I watch the water.", [{ text: "Across the water the Gull Rock lighthouse turns its slow beam over the estuary. ", toolCalls: [finish()] }], { deps: { townSeed } });
  assert.equal(second.result.status, "committed");
  assert.equal(calls.length, 1, "no second request for a seeded settlement");
  const lit = places(await c.f.query("select name,status from public.rpg_locations where campaign_id=$1", [c.cid]));
  assert.equal(lit.find((row) => row.name === "Gull Rock Lighthouse").status, "known");
  assert.equal(lit.find((row) => row.name === "The Iron Bridge").status, "rumored", "an unnamed place stays heard of");

  // A visit lights a place: the party walks to the inn.
  const inn = rows.find((row) => row.name === "The Lamp and Anchor");
  const third = await c.turn("I go to the inn.", [{ text: "You cross the market to the inn. ", toolCalls: [{ name: "move_party", arguments: { placeRef: inn.id, minutes: 10 } }, finish()] }], { deps: { townSeed } });
  assert.equal(third.result.status, "committed");
  assert.equal((await c.f.one("select status from public.rpg_locations where id=$1", [inn.id])).status, "visited");
  assert.equal(calls.length, 1, "a seeded place is never asked about");
});

test("TOWN_SEED_1 Part 1: a place outside any settlement is read once and marked, never asked again; a failure asks again next turn", async () => {
  const c = await loopCampaign();
  const calls = [];
  let fail = true;
  const townSeed = async (request) => {
    calls.push(request);
    if (fail) return { seed: null, costUsdMicros: 0, inputTokens: 0, outputTokens: 0, error: "HTTP 503" };
    return { seed: { settlement: null, current: null, places: [] }, costUsdMicros: 300, inputTokens: 900, outputTokens: 10, error: null };
  };
  const one = await c.turn("I wait.", [{ text: "Wind on the road. ", toolCalls: [finish()] }], { deps: { townSeed } });
  assert.equal(one.result.status, "committed", "a failed seed never fails the turn");
  assert.equal(calls.length, 1);
  fail = false;
  await c.turn("I wait more.", [{ text: "Still the wind. ", toolCalls: [finish()] }], { deps: { townSeed } });
  assert.equal(calls.length, 2, "asked again after the failure");
  const place = places(await c.f.query("select detail from public.rpg_locations l join public.rpg_public_state s on s.current_location_id=l.id where s.campaign_id=$1", [c.cid]))[0];
  assert.equal(place.detail.town.none, true);
  await c.turn("I wait once more.", [{ text: "Nothing. ", toolCalls: [finish()] }], { deps: { townSeed } });
  assert.equal(calls.length, 2, "never asked again");
  assert.equal((await c.f.one("select count(*)::int n from public.rpg_locations where campaign_id=$1 and status='rumored'", [c.cid])).n, 0);
});

test("TOWN_SEED_1 Part 1: the opening counts — the seed is written in the opening's own transaction; a replay writes nothing", async () => {
  const f = await setup(RIVER_PORT, "en", Infinity);
  await f.create();
  await f.proposeOpening();
  const asked = [];
  const service = createBootstrapService(f.rpc, async (ticket) => ({ output: ticket.kind === "creation" ? f.creation : f.opening,
    usage: { model: "fake", inputTokens: 0, outputTokens: 0, latencyMs: 0 } }), async () => f.profile, undefined, undefined,
  async ({ draftId, review, context }) => {
    const request = openingSeedRequest(review, context);
    asked.push(request);
    const parsed = parseTownSeed(JSON.stringify(RIVER_PORT_SEED), request.known);
    return openingTownSeed(parsed.seed, draftId);
  });
  await service.perform(f.openingCommit);
  assert.equal(asked.length, 1);
  assert.equal(asked[0].current.name, RIVER_PORT.location);
  assert.match(asked[0].story, /foreman/);
  assert.match(asked[0].world, /Ironmouth Reach/);
  assert.match(townSeedUser(asked[0]), /The party is in: Number Four Yard/);
  const rows = places(await f.query("select id,name,status,detail from public.rpg_locations where campaign_id=$1 order by name", [f.cid]));
  assert.equal(rows.length, 10, "the opening place, the settlement and eight heard-of places");
  const town = rows.find((row) => row.name === "Ironmouth Basin");
  const yard = rows.find((row) => row.name === RIVER_PORT.location);
  assert.equal(town.status, "visited");
  assert.equal(townOf(town).theme, "river_port");
  assert.equal(yard.status, "visited");
  assert.equal(yard.detail.parentId, town.id);
  assert.equal(yard.detail.whereabouts, "Yard Row");
  assert.equal(rows.filter((row) => row.status === "rumored").length, 8);
  assert.ok(rows.filter((row) => row.status === "rumored").every((row) => row.detail.parentId === town.id && row.detail.town.district));
  const state = await f.one("select current_location_id from public.rpg_public_state where campaign_id=$1", [f.cid]);
  assert.equal(state.current_location_id, yard.id, "the hero stands in the yard");
  assert.equal(seedTarget({ locations: rows.map((row) => ({ ...row, description: "" })), publicState: state }), null, "nothing left to ask");
  // The timeline head carries the seeded places (a save made now restores them).
  const head = await f.one("select head_manifest_id from rpg_private.timelines where campaign_id=$1 and id=(rpg_private.timeline_fence($1)->>'timelineId')::uuid", [f.cid]);
  assert.ok(head.head_manifest_id);
  // A replay of the same commit (an uncertain client) writes nothing new.
  await service.perform(f.openingCommit).catch(() => null);
  assert.equal((await f.one("select count(*)::int n from public.rpg_locations where campaign_id=$1", [f.cid])).n, 10);
});

test("TOWN_SEED_1 Part 1: the opening stands without a seed (no settlement, or the request failed)", async () => {
  const f = await setup(RIVER_PORT, "en", Infinity);
  await f.create();
  await f.proposeOpening();
  const service = createBootstrapService(f.rpc, async (ticket) => ({ output: ticket.kind === "creation" ? f.creation : f.opening,
    usage: { model: "fake", inputTokens: 0, outputTokens: 0, latencyMs: 0 } }), async () => f.profile, undefined, undefined,
  async () => { throw new Error("timeout"); });
  await service.perform(f.openingCommit);
  assert.equal((await f.one("select count(*)::int n from public.rpg_locations where campaign_id=$1", [f.cid])).n, 1);
});

test("TOWN_SEED_1 Part 1: the model request — no key, no call; a reply is parsed and priced", async () => {
  const request = { language: "en", world: "w", story: "s", current: { name: "Number Four Yard", description: "" }, parents: [], known: ["Number Four Yard"], hero: "" };
  assert.equal((await requestTownSeed("", request)).error, "not_configured");
  let sent = null;
  const fetcher = async (url, init) => { sent = JSON.parse(init.body); return new Response(JSON.stringify({ content: [{ type: "text", text: JSON.stringify(RIVER_PORT_SEED) }], usage: { input_tokens: 2000, output_tokens: 700 } }), { status: 200 }); };
  const answer = await requestTownSeed("test-key-not-real", request, { fetcher });
  assert.equal(answer.error, null);
  assert.equal(answer.seed.places.length, 8);
  assert.equal(sent.thinking.type, "disabled");
  assert.match(sent.model, /haiku/);
  assert.ok(answer.costUsdMicros > 0);
  const failed = await requestTownSeed("test-key-not-real", request, { fetcher: async () => new Response("{}", { status: 500 }) });
  assert.equal(failed.seed, null);
  assert.match(failed.error, /HTTP 500/);
});

test("TOWN_SEED_1 Part 1: the writer + bookkeeper split seeds the same way", async () => {
  const c = await loopCampaign({ example: RIVER_PORT });
  const OPUS = { providerId: "anthropic", modelId: "claude-opus-5-5", reasoning: "high" };
  const current = await c.settings.read();
  await c.settings.save({ expectedRevision: current.revision, runtime: "dm-loop-v1", dmTurn: OPUS, split: { writer: OPUS, bookkeeper: OPUS } });
  const saved = await c.settings.read();
  const calls = [];
  const writer = createScriptedDmModel([{ text: "Rain on the yard; the lighthouse on Gull Rock blinks out past the cranes.\n<ledger>\nscene — quiet; tension next: calm\n</ledger>" }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
  const bookkeeper = createScriptedDmModel([{ text: "", toolCalls: [{ name: "finish_turn", arguments: { sceneKinds: ["quiet"], spotlight: [], playerMoment: false, nextTension: "calm" } }] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
  const deps = { ...(await c.deps(writer, { townSeed: seedProvider(RIVER_PORT_SEED, calls) })), split: saved.split, bookkeeper: bookkeeperOf(saved.split), bookkeeperModel: () => bookkeeper };
  const input = await c.input("I look around.");
  let result = await runCampaignTurn(input, deps);
  for (let n = 0; result.status === "awaiting_confirmation" && n < 4; n++)
    result = await resumeCampaignTurn({ commandId: randomUUID(), campaignId: c.cid, operationId: input.operationId, timeline: input.timeline, action: "continue", checkId: null }, deps);
  assert.equal(result.status, "committed");
  assert.equal(calls.length, 1);
  const rows = await c.f.query("select name,status from public.rpg_locations where campaign_id=$1", [c.cid]);
  assert.equal(rows.filter((row) => row.status === "rumored").length, 7, "eight seeded, one named at once");
  assert.equal(rows.find((row) => row.name === "Gull Rock Lighthouse").status, "known", "named in the arrival's own narration");
});
