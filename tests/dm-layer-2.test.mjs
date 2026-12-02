// DM_LAYER_2 (docs/stages/DM_LAYER_2.md): the content layer — seeds by place (Part 1), fronts, arcs, the villain and
// dispositions (Part 2), the content block (Part 3), the measure of sagging (Part 4). No live calls.
import test from "node:test";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { seededRandom } from "../src/lib/gameplay/replay/memory-store.ts";
import {
  DEFAULT_SEED_DISTRIBUTION, FLOATING_SECRETS_PER_SESSION, drawSeedKind, drawSeedTable, fillSeeds, findSeed, leaveRegion, mergeSeedTable, parseSeedFill, returnedSeeds,
  seedDoorLine, seedFacts, seedFillAsk, seedTableOf, seedsNamedIn,
} from "../src/lib/gameplay/dm-loop/seeds.ts";
import { buildPrepRequest, drawPrepSeeds, parsePrep, seedPrepWrites } from "../src/lib/gameplay/dm-loop/hidden-layer.ts";
import { CONTENT_LOG_KEY, contentLogOf, contentNow } from "../src/lib/gameplay/dm-loop/content-layer.ts";
import { buildDmLoopContext } from "../src/lib/gameplay/dm-loop/context.ts";

const finish = (extra = {}) => ({ name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false, ...extra } });
const systemText = (request) => request.system.map((block) => block.text).join("\n");
const stateOf = (rows, extra = {}) => ({ privateState: { fact: { ...Object.fromEntries(seedFacts(rows).map((row) => [row.key, row.value])), ...extra } } });
const PLACES = ["Harl's mill", "The ford", "Old toll house", "Widow Brenn's farm", "The charcoal camp", "Saint Oda's shrine", "The tannery", "Gallows oak",
  "The ferryman's hut", "Stonecutters' row", "The burnt barn", "Reeve's hall"].map((name, index) => ({ name, job: `job ${index}`, hook: index === 3 ? "the brother who vanished" : null }));
const PREP_JSON = (extra = {}) => JSON.stringify({ truth: "The reeve sells the valley's water rights to a man who does not exist.", factions: [], secrets: ["s1", "s2", "s3", "s4", "s5"], clocks: [],
  region: "Low Marrow", hooks: ["the brother who vanished", "the debt to the ferry guild"], places: PLACES, ...extra });

// --- Part 1: seeds by place -------------------------------------------------------------------------------------------------

test("Part 1: the kinds are drawn by the dice — 1,000 draws match the campaign's distribution", () => {
  const random = seededRandom("dm-layer-2 distribution");
  const counts = { empty: 0, small: 0, thread: 0, big: 0 };
  for (let i = 0; i < 1000; i++) counts[drawSeedKind(random)]++;
  for (const kind of Object.keys(counts)) {
    const share = counts[kind] / 1000, want = DEFAULT_SEED_DISTRIBUTION[kind];
    assert.ok(Math.abs(share - want) <= 0.04, `${kind}: ${share} against ${want}`);
  }
  // The edges of the d1000: 1 is empty, 1000 is big.
  assert.equal(drawSeedKind(() => 1), "empty");
  assert.equal(drawSeedKind(() => 500), "empty");
  assert.equal(drawSeedKind(() => 501), "small");
  assert.equal(drawSeedKind(() => 751), "thread");
  assert.equal(drawSeedKind(() => 1000), "big");
});

test("Part 1: a region holds one or two big seeds, and the big ones take the hero's hooks first", () => {
  for (let run = 0; run < 200; run++) {
    const rows = drawSeedTable(PLACES, "Low Marrow", seededRandom(`region ${run}`), { heroHooks: ["the brother who vanished", "the debt to the ferry guild"] });
    const big = rows.filter((row) => row.kind === "big");
    assert.ok(big.length >= 1 && big.length <= 2, `run ${run}: ${big.length} big`);
    for (const row of big) assert.ok(["the brother who vanished", "the debt to the ferry guild"].includes(row.tiedTo), "a big seed is tied to a hero hook");
    assert.equal(rows.filter((row) => row.kind === "empty" && (row.what || row.tiedTo)).length, 0);
  }
  // All-empty dice: one place is still raised to big — the one whose own hook the hero has.
  const flat = drawSeedTable(PLACES, "Low Marrow", () => 1, { heroHooks: ["the brother who vanished"] });
  assert.deepEqual(flat.filter((row) => row.kind === "big").map((row) => row.place), ["Widow Brenn's farm"]);
  // All-big dice: two stay (the hooked one among them), the rest come down to threads.
  const loud = drawSeedTable(PLACES, "Low Marrow", () => 1000, { heroHooks: ["the brother who vanished"] });
  assert.equal(loud.filter((row) => row.kind === "big").length, 2);
  assert.ok(loud.find((row) => row.place === "Widow Brenn's farm").kind === "big");
});

test("Part 1: the prep names places and jobs; the server draws; the model fills only the non-empty rows", () => {
  const prep = parsePrep(PREP_JSON(), "en");
  assert.equal(prep.places.length, 12);
  assert.equal(prep.region, "Low Marrow");
  assert.deepEqual(prep.heroHooks, ["the brother who vanished", "the debt to the ferry guild"]);
  const seeds = drawPrepSeeds(prep, { privateState: {} }, seededRandom("prep one"));
  assert.equal(seeds.rows.length, 12);
  assert.ok(seeds.rows.every((row) => row.what === "" && row.state === "unvisited" && row.region === "Low Marrow"));
  const empties = seeds.rows.filter((row) => row.kind === "empty"), open = seeds.rows.filter((row) => row.kind !== "empty");
  assert.ok(empties.length && open.length);
  for (const row of open) assert.ok(seeds.ask.includes(`- ${row.place} — ${row.kind}`), "a non-empty row is asked for");
  assert.match(seeds.ask, /These are EMPTY and stay empty/);
  // The model answers for everything, the empty ones too: the empty ones take nothing.
  const answer = JSON.stringify({ seeds: seeds.rows.map((row) => ({ place: row.place, what: `what of ${row.place}`, tiedTo: "the reeve" })) });
  const { rows, writes } = seedPrepWrites({ privateState: {} }, seeds.rows, answer);
  assert.ok(rows.filter((row) => row.kind === "empty").every((row) => row.what === ""), "an empty row is never filled");
  assert.ok(rows.filter((row) => row.kind !== "empty").every((row) => row.what.startsWith("what of ")));
  assert.ok(rows.filter((row) => row.kind === "big").every((row) => row.tiedTo !== "the reeve"), "a big seed keeps the hero hook the server tied it to");
  assert.ok(writes.length >= 1 && writes.every((row) => row.kind === "fact" && /^cl_seeds_\d+$/.test(row.key) && row.value.length <= 6000));
  assert.deepEqual(seedTableOf(stateOf(rows)), rows, "the table reads back as written");
  assert.deepEqual(parseSeedFill("not json"), []);
});

test("Part 1: empty stays empty through a prep rebuild — a rebuild never re-rolls", () => {
  const prep = parsePrep(PREP_JSON(), "en");
  const first = drawPrepSeeds(prep, { privateState: {} }, seededRandom("first"));
  const written = seedPrepWrites({ privateState: {} }, first.rows, JSON.stringify({ seeds: first.rows.map((row) => ({ place: row.place, what: "a thing", tiedTo: null })) })).rows;
  const source = stateOf(written);
  // The rebuild: the same places and two new ones, with dice that would make every place big.
  const again = parsePrep(PREP_JSON({ places: [...PLACES, { name: "The salt road", job: "the way out", hook: null }, { name: "Marrow bridge", job: "a crossing", hook: null }] }), "en");
  const second = drawPrepSeeds(again, source, () => 1000);
  assert.equal(second.rows.length, 14);
  assert.deepEqual(second.rows.slice(0, 12), written, "every row already on the table is untouched");
  assert.deepEqual(second.drawn.map((row) => row.place), ["The salt road", "Marrow bridge"]);
  const empties = written.filter((row) => row.kind === "empty").map((row) => row.place);
  assert.ok(empties.length > 0);
  const refilled = fillSeeds(second.rows, empties.map((place) => ({ place, what: "a chest of silver", tiedTo: null })));
  assert.ok(refilled.filter((row) => empties.includes(row.place)).every((row) => row.kind === "empty" && row.what === ""));
  assert.deepEqual(mergeSeedTable(written, [{ ...written[0], kind: "big", what: "upgraded" }]), written, "a merge keeps the existing row");
  // The rebuild's request names the seeded places.
  assert.ok(!seedFillAsk(written, false).includes("a thing —"), "nothing left to fill");
});

test("Part 1: leaving a region returns its unvisited threads and big seeds; the door line reads the row", () => {
  const rows = [
    { place: "Harl's mill", region: "Low Marrow", kind: "thread", job: "the valley's gossip", what: "the miller keeps a second ledger", tiedTo: "the reeve", state: "unvisited" },
    { place: "The ford", region: "Low Marrow", kind: "big", job: "the crossing", what: "the brother's boat, sunk on purpose", tiedTo: "the brother who vanished", state: "visited" },
    { place: "Gallows oak", region: "Low Marrow", kind: "big", job: "a warning", what: "the hanged man's ring", tiedTo: "the debt", state: "unvisited" },
    { place: "Old toll house", region: "Low Marrow", kind: "empty", job: "a place that is a place", what: "", tiedTo: null, state: "unvisited" },
    { place: "The tannery", region: "Low Marrow", kind: "small", job: "the smell of the town", what: "a cheap knife", tiedTo: null, state: "unvisited" },
    { place: "Salt gate", region: "High Marrow", kind: "thread", job: "the way in", what: "a toll paid twice", tiedTo: null, state: "unvisited" },
  ];
  const left = leaveRegion(rows, "Low Marrow");
  assert.deepEqual(left.filter((row) => row.state === "returned").map((row) => row.place), ["Harl's mill", "Gallows oak"]);
  assert.deepEqual(returnedSeeds(left).map((row) => row.what), ["the miller keeps a second ledger", "the hanged man's ring"]);
  assert.equal(findSeed(left, "Harl's mill"), null, "a returned seed is no longer at its door");
  assert.equal(findSeed(rows, "the old toll house").kind, "empty");
  assert.deepEqual(seedsNamedIn(rows, "I break into the old toll house and search it").map((row) => row.place), ["Old toll house"]);
  assert.match(seedDoorLine(rows[3], false), /EMPTY\. No thing, no clue and no person who matters is here — however the hero searches/);
  assert.match(seedDoorLine(rows[3], true), /ПУСТО/);
  assert.match(seedDoorLine(rows[0], false), /THREAD: the miller keeps a second ledger\. It leads to: the reeve/);
  assert.match(seedDoorLine(rows[4], false), /SMALL: a cheap knife\. A small stays a small/);
});

test("Part 1: at the door — the DM reads the row; an item added at an empty place is flagged, not blocked", async () => {
  const c = await loopCampaign();
  try {
    const opening = await c.turn("I look around.", [{ text: "The square is quiet. ", toolCalls: [finish()] }]);
    assert.equal(opening.result.status, "committed", JSON.stringify(c.errors));
    const before = await c.state();
    const here = before.locations.find((row) => row.id === before.publicState.current_location_id);
    assert.ok(here, "the hero stands somewhere on record");
    const rows = [
      { place: here.name, region: "The vale", kind: "empty", job: "a place that is a place", what: "", tiedTo: null, state: "unvisited" },
      { place: "The drowned chapel", region: "The vale", kind: "big", job: "the heart of it", what: "the bell that was never cast", tiedTo: "the hero's oath", state: "unvisited" },
    ];
    const play = await (await c.deps(null)).store.readPlay(c.cid);
    await c.dossier("private_notes", { set: seedFacts(rows).map((row) => ({ kind: "fact", ...row })), remove: [] }, play.timeline);
    // The hero searches the empty place; the DM (against the rule) puts a thing and a person there.
    const search = await c.turn("I search every corner and pry up the floorboards.", [{ text: "Under the boards lies a silver key, and a boy watches from the door. ",
      toolCalls: [{ name: "item", arguments: { action: "create", name: "Silver key", category: "tool", quantity: 1, ownerRef: c.hero, description: "Found under the floorboards." } },
        { name: "upsert_character", arguments: { localKey: "boy", name: "Tam the boy", kind: "npc", description: "A boy at the door." } },
        { name: "note_world", arguments: { kind: "content", key: "seed", operation: "set", value: `${here.name}: a silver key under the boards` } },
        { name: "note_world", arguments: { kind: "content", key: "secret", operation: "set", value: "the reeve's seal is forged" } },
        { name: "note_world", arguments: { kind: "fact", key: "cl_seeds_0", operation: "set", value: "[]" } },
        finish()] }]);
    assert.equal(search.result.status, "committed", JSON.stringify(c.errors));
    // What the DM read before that turn: the table in the private tail and the door line in «now».
    const prompt = systemText(search.model.requests[0]);
    assert.match(prompt, /Seeds by place \(yours alone; the kinds were drawn by dice at prep/);
    assert.ok(prompt.includes(`At the door — «${here.name}»`) && prompt.includes("EMPTY. No thing, no clue and no person who matters is here"));
    assert.match(prompt, new RegExp(`Floating secrets \\(not tied to a place\\): 0 of ${FLOATING_SECRETS_PER_SESSION} revealed this session`));
    assert.ok(!prompt.includes("fact cl_seeds_0"), "the table's storage is never listed among the DM's free notes");
    const receipts = (await c.row(search.input.operationId)).checkpoint.dmLoop.receipts;
    const byName = (name, at = 0) => receipts.filter((row) => row.call.name === name)[at];
    assert.equal(byName("note_world", 0).result.ok, false, "an empty place takes no «what»");
    assert.match(byName("note_world", 0).result.reason, /drawn EMPTY/);
    assert.equal(byName("note_world", 1).result.ok, true);
    assert.equal(byName("note_world", 1).result.value.revealedThisSession, 1);
    assert.equal(byName("note_world", 2).result.ok, false, "the layer's keys are the server's");
    const after = await c.state();
    assert.ok(after.items.some((row) => row.name === "Silver key"), "the turn is not blocked: the record stands");
    const log = contentLogOf({ privateState: after.dmState });
    assert.equal(log.doors, 1);
    assert.equal(log.violations.length, 1);
    assert.equal(log.violations[0].place, here.name);
    assert.match(log.violations[0].what, /item: Silver key/);
    assert.match(log.violations[0].what, /person: Tam the boy/);
    assert.match(log.violations[0].what, /a floating secret/);
    const diagnostics = (await c.row(search.input.operationId)).checkpoint.dmLoop.diagnostics.filter((row) => row.kind === "content_layer");
    assert.equal(diagnostics.length, 1);
    assert.deepEqual(diagnostics[0].doors, [here.name]);
    const table = seedTableOf({ privateState: after.dmState });
    assert.equal(table.find((row) => row.place === here.name).state, "visited");
    assert.equal(table.find((row) => row.place === here.name).kind, "empty", "empty stays empty");
    // A place the DM adds later gets its kind from the dice at once; a quiet turn at the empty place flags nothing.
    const quiet = await c.turn("I sit on the step and watch the road.", [{ text: "Dust, and a far cart on the mill road. ",
      toolCalls: [{ name: "upsert_place", arguments: { localKey: "mill", name: "The mill road", description: "A rutted road to the mill.", status: "rumored" } }, finish()] }]);
    assert.equal(quiet.result.status, "committed", JSON.stringify(c.errors));
    const last = await c.state();
    const grown = seedTableOf({ privateState: last.dmState });
    assert.equal(grown.length, 3);
    assert.ok(["empty", "small", "thread", "big"].includes(grown.find((row) => row.place === "The mill road").kind));
    assert.equal(contentLogOf({ privateState: last.dmState }).violations.length, 1);
    assert.match(systemText(quiet.model.requests[0]), /Floating secrets \(not tied to a place\): 1 of 3 revealed this session/);
    assert.ok(last.dmState.fact[CONTENT_LOG_KEY]);
  } finally { await c.f.db.close(); }
});

test("Part 1: a campaign without a seed table, and a pure simulation, read nothing of the layer", async () => {
  const c = await loopCampaign();
  try {
    const turn = await c.turn("I look around.", [{ text: "The square is quiet. ", toolCalls: [finish()] }]);
    assert.equal(turn.result.status, "committed", JSON.stringify(c.errors));
    const prompt = systemText(turn.model.requests[0]);
    assert.ok(!/Seeds by place|At the door|Floating secrets/.test(prompt));
    const state = await c.state();
    assert.equal(state.dmState.fact?.[CONTENT_LOG_KEY], undefined);
    assert.equal(contentNow({ privateState: {}, snapshot: { publicState: {}, locations: [] } }, "", false), "");
    void buildPrepRequest; void buildDmLoopContext;
  } finally { await c.f.db.close(); }
});
