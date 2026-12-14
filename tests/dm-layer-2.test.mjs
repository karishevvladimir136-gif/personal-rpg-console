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
import { arcPrepBrief, arcPrepWrites, buildArcPrepRequest, buildPrepRequest, contentPrepWrites, drawPrepSeeds, parsePrep, prepWrites, seedPrepWrites } from "../src/lib/gameplay/dm-loop/hidden-layer.ts";
import { CONTENT_LAYER_EN, CONTENT_LAYER_RU, CONTENT_LOG_KEY, contentLayer, contentLogOf, contentNow, frontsBetweenSessions } from "../src/lib/gameplay/dm-loop/content-layer.ts";
import { estimateTokens } from "../src/lib/gameplay/dm-loop/tokens.ts";
import { readFileSync } from "node:fs";
import { asksAtClose, contentMetrics, hooksOf, metricsMarkdown, sceneSignature, sessionMetrics } from "../scripts/eval/lib/content-metrics.mjs";
import { VOICE_LAYER_EN } from "../src/lib/gameplay/dm-loop/voice.ts";
import { ACT_PLAN_KEY, ERRAND_OFFERED_KEY, actPlanOf, advanceFronts, agePortents, frontFact, frontStep, frontsOf, markFrontStance, markPortentShown, parseActPlan, parsePrepFronts, portentAt, portentHint, serializeActPlan } from "../src/lib/gameplay/dm-loop/clock.ts";
import { ARC_KEY, TRUTH_KEY, VILLAIN_KEY, arcEndOf, arcPrepDue, arcStateOf, dispositionOf, dispositionsOf, firstArc, leastServedHook, nextArc, parseDispositionLine, parseVillain, pepperClue, serializeArc, villainBlock, villainOf } from "../src/lib/gameplay/dm-loop/arcs.ts";
import { buildDigestRequest, parseDigest, runDigest } from "../src/lib/gameplay/dm-loop/digest.ts";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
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

// --- Part 2: fronts, arcs, the villain, dispositions --------------------------------------------------------------------------

const FRONTS = [
  { key: "tithe_war", threat: "The reeve's men take the valley's water by force", impendingDoom: "The mill race is dammed and the lower farms dry out", segments: 6,
    grimPortents: ["Reeve's riders measure the ford with a chain", "A farmer's sluice is found smashed", "Armed men sleep at the mill"], people: ["Reeve Aldous Kern", "Sergeant Voss"] },
  { key: "ferry_debt", threat: "The ferry guild calls in the hero's family debt", impendingDoom: "The family boat is seized and sold downriver", segments: 4,
    grimPortents: ["A guild tallyman asks after the hero by name", "A lien notice is nailed to the boathouse", "The boat is chained"], people: ["Guildmistress Orla"] },
  { key: "drowned_bell", threat: "Something under the chapel wakes with the low water", impendingDoom: "The bell rings and the valley's dead walk to it", segments: 8,
    grimPortents: ["Fish float belly-up at the chapel pool", "The shrine's candles burn green", "A drowned man is seen on the road", "The bell is heard at noon"], people: [] },
];
const VILLAIN = { name: "Guildmistress Orla Venn", archetype: "sophisticate", selfView: "I keep the river honest; debts are how a valley stays a valley.",
  network: [{ name: "Tallyman Pike", role: "collects" }, { name: "Sergeant Voss", role: "sells the reeve's plans" }],
  reveal: { truth: "Orla is the man who does not exist: she buys the water in a dead brother's name.", clues: ["A seal ring too small for a man's hand", "The dead brother's signature, fresh ink", "A ledger in two hands", "The boat that sank was hers"] } };
const FULL_PREP = (extra = {}) => PREP_JSON({ fronts: FRONTS, villain: VILLAIN, forHook: "the debt to the ferry guild", length: { hours: 2, turns: 20 }, errand: "find who is buying the water", ...extra });
const withFacts = (rows, extra = {}) => ({ privateState: { fact: { ...Object.fromEntries(rows.map((row) => [row.key, row.value])), ...extra } } });
const turns = (n) => ({ turns: Array.from({ length: n }, (_, index) => ({ id: `t${index}`, mode: "game", status: "committed", created_at: `2026-12-01T10:${String(index).padStart(2, "0")}:00Z` })) });

test("Part 2: the prep writes three to five fronts, one villain and the first arc — each once", () => {
  const prep = parsePrep(FULL_PREP(), "en");
  assert.equal(prep.fronts.length, 3);
  assert.deepEqual(prep.fronts.map((front) => [front.key, front.segments, front.portents.length, front.filled]), [["tithe_war", 6, 3, 0], ["ferry_debt", 4, 3, 0], ["drowned_bell", 8, 4, 0]]);
  assert.equal(prep.villain.archetype, "sophisticate");
  assert.equal(prep.villain.clues.length, 4);
  assert.equal(prep.forHook, "the debt to the ferry guild");
  const writes = prepWrites(prep, { privateState: {} });
  const keys = writes.map((row) => row.key);
  for (const key of [TRUTH_KEY, VILLAIN_KEY, ARC_KEY, "cl_front_tithe_war", "cl_front_ferry_debt", "cl_front_drowned_bell", ACT_PLAN_KEY]) assert.ok(keys.includes(key), key);
  const source = withFacts(writes);
  const arc = arcStateOf(source);
  assert.deepEqual([arc.n, arc.forHook, arc.hooks], [1, "the debt to the ferry guild", { "the brother who vanished": 0, "the debt to the ferry guild": 1 }]);
  assert.equal(villainOf(source).clues[0].arc, 1, "the first arc peppers the first clue");
  assert.match(villainBlock(villainOf(source), 1, false), /Guildmistress Orla Venn — sophisticate\. How he sees himself: I keep the river honest/);
  // A rebuild (the owner's new secrets) rewrites the layer's text; the truth, the fronts, the villain and the arc stay.
  const rebuilt = parsePrep(FULL_PREP({ truth: "A different truth.", villain: { ...VILLAIN, name: "Someone Else" }, fronts: [{ ...FRONTS[0], key: "other" }, FRONTS[1], FRONTS[2]] }), "en");
  assert.deepEqual(contentPrepWrites(rebuilt, source), []);
  // Mercer's five archetypes; anything else reads as a schemer.
  assert.equal(parseVillain({ name: "X", archetype: "Misguided Fool" }).archetype, "misguided fool");
  assert.equal(parseVillain({ name: "X", archetype: "a kind of tyrant" }).archetype, "tyrant");
  assert.equal(parseVillain({ name: "X", archetype: "bureaucrat" }).archetype, "schemer");
  assert.equal(pepperClue(pepperClue(villainOf(source), 2, 3), 2, 4).clues.filter((clue) => clue.arc === 2).length, 1, "one clue an arc");
});

test("Part 2: a front's clock — one segment a session, two when the hero knew and left it, none while he acts against it; portents land in order", () => {
  const [tithe] = parsePrepFronts(FRONTS);
  assert.deepEqual([0, 1, 2].map((index) => portentAt(tithe, index)), [2, 3, 5]);
  assert.equal(frontStep(tithe, "s1"), 1, "unknown to the hero: one");
  const one = advanceFronts([tithe], "s1", 13);
  assert.deepEqual([one.fronts[0].filled, one.fronts[0].landed, one.fronts[0].pending.length], [1, 0, 0]);
  const two = advanceFronts(one.fronts, "s2", 25);
  assert.deepEqual([two.fronts[0].filled, two.fronts[0].landed], [2, 1]);
  assert.deepEqual(two.moves[0].landed, ["Reeve's riders measure the ford with a chain"]);
  assert.deepEqual(two.fronts[0].pending, [{ index: 0, sinceTurn: 25, late: false }]);
  // The line the DM must show, within three turns (MERGE_ROUND_3 Part 4: the fronts' line on the «this turn» card).
  assert.match(portentHint(two.fronts, 25, false).line, /A portent landed \(tithe_war\): «Reeve's riders measure the ford with a chain» — a visible sign in the world, never a retelling; turn 1 of 3/);
  assert.match(portentHint(two.fronts, 28, false).line, /now \(its three turns have passed\)/);
  // Shown on its second turn: on time. Not shown by the end of the third: counted late, once.
  const shown = markPortentShown(two.fronts[0], 26);
  assert.deepEqual([shown.front.pending.length, shown.front.shown, shown.front.late], [0, 1, 0]);
  assert.equal(agePortents(two.fronts[0], 26).late, 0);
  const aged = agePortents(agePortents(two.fronts[0], 27), 28);
  assert.deepEqual([aged.late, aged.pending[0].late], [1, true]);
  assert.equal(markPortentShown(aged, 30).front.late, 1, "a late portent is counted once");
  // Known (a portent shown) and untouched: two. Touched: one. Acted against: none.
  assert.equal(frontStep(shown.front, "s3"), 2);
  assert.equal(frontStep(markFrontStance(shown.front, "s3", "touched"), "s3"), 1);
  assert.equal(frontStep(markFrontStance(shown.front, "s3", "against"), "s3"), 0);
  assert.equal(frontStep(markFrontStance(shown.front, "s2", "against"), "s3"), 2, "a stance is the session's");
  // The doom: the clock fills, the last portents and the doom land together.
  let fronts = [shown.front];
  for (const session of ["s3", "s4"]) fronts = advanceFronts(fronts, session, 40).fronts;
  assert.deepEqual([fronts[0].filled, fronts[0].done, fronts[0].pending.map((row) => row.index)], [6, true, [1, 2, -1]]);
  assert.equal(frontStep(fronts[0], "s5"), 0);
});

test("Part 2: a dramatic front advances only between sessions — never in a turn, once per session", async () => {
  const c = await loopCampaign();
  try {
    await c.turn("I look around.", [{ text: "The square is quiet. ", toolCalls: [finish()] }]);
    const play = await (await c.deps(null)).store.readPlay(c.cid);
    const prep = parsePrep(FULL_PREP(), "en");
    await c.dossier("private_notes", { set: prepWrites(prep, { privateState: {} }), remove: [] }, play.timeline);
    const turn = await c.turn("I ask the ferryman who is asking after me.", [{ text: "He names a tallyman. ", toolCalls: [
      { name: "note_world", arguments: { kind: "clock", key: "cl_front_ferry_debt", operation: "advance", amount: 2 } },
      { name: "note_world", arguments: { kind: "fact", key: "cl_front_ferry_debt", operation: "set", value: "{}" } },
      { name: "note_world", arguments: { kind: "content", key: "portent", operation: "set", value: "ferry_debt" } },
      { name: "note_world", arguments: { kind: "content", key: "touched", operation: "set", value: "ferry_debt" } },
      { name: "note_world", arguments: { kind: "content", key: "against", operation: "set", value: "tithe_war — he warns the lower farms" } },
      finish()] }]);
    assert.equal(turn.result.status, "committed", JSON.stringify(c.errors));
    const receipts = (await c.row(turn.input.operationId)).checkpoint.dmLoop.receipts.filter((row) => row.call.name === "note_world");
    assert.deepEqual(receipts.map((row) => row.result.ok), [false, false, false, true, true]);
    assert.match(receipts[0].result.reason, /belongs to the content layer/);
    assert.match(receipts[2].result.reason, /No portent of ferry_debt is waiting/);
    // What the DM read: the fronts with their clocks, the villain, the arc, and how to mark them.
    const prompt = systemText(turn.model.requests[0]);
    assert.match(prompt, /Fronts \(yours alone; their clocks move between sessions/);
    assert.match(prompt, /- ferry_debt: The ferry guild calls in the hero's family debt — clock 0\/4\./);
    assert.match(prompt, /The campaign's villain \(one for the whole campaign/);
    assert.match(prompt, /Arc 1 \(for the hero's hook: the debt to the ferry guild\)/);
    assert.match(prompt, /Marks on the content layer — note_world kind content/);
    const source = (await c.f.one("select public.rpg_dossier($1,$2,'source','{}'::jsonb,null) result", [c.owner, c.cid])).result;
    assert.deepEqual(frontsOf(source).map((front) => front.filled), [0, 0, 0], "no clock moved in the turn");
    assert.equal(source.privateState.clock?.cl_front_ferry_debt, undefined);
    const sessionId = source.snapshot.publicState.current_session_id;
    // Between sessions: touched → one; acted against → none; unknown → one.
    const between = frontsBetweenSessions(source, sessionId);
    assert.deepEqual(between.moves.map((move) => [move.key, move.step]), [["drowned_bell", 1], ["ferry_debt", 1], ["tithe_war", 0]]);
    assert.deepEqual(between.moves.find((move) => move.key === "ferry_debt").landed, ["A guild tallyman asks after the hero by name"]);
    await c.dossier("private_notes", { set: between.writes, remove: [] }, play.timeline);
    const after = (await c.f.one("select public.rpg_dossier($1,$2,'source','{}'::jsonb,null) result", [c.owner, c.cid])).result;
    assert.deepEqual(frontsOf(after).map((front) => [front.key, front.filled]), [["drowned_bell", 1], ["ferry_debt", 1], ["tithe_war", 0]]);
    const again = frontsBetweenSessions(after, sessionId);
    assert.deepEqual([again.writes.length, again.moves.length], [0, 0], "a second digest of the same session moves nothing");
    // The digest's request carries what moved; the next turn shows the landed portent as a line to show, and the mark clears it.
    const session = { id: sessionId, title: "The ferry", scenes: after.snapshot.scenes.map((row) => ({ role: row.role, body: row.body })), startWorldMinutes: null, endWorldMinutes: after.runtime.worldMinutes, shape: { turns: 2, playMinutes: 10, form: "short" } };
    assert.match(buildDigestRequest(source, session, "high", { frontMoves: between.moves }).system.at(-1).text, /Between the sessions the fronts moved[\s\S]*- ferry_debt \(The ferry guild calls in the hero's family debt\): \+1, now 1\/4; portent landed: «A guild tallyman asks after the hero by name»[\s\S]*- tithe_war[^\n]*held — the hero is acting against it/);
    const next = await c.turn("I go down to the boathouse.", [{ text: "A man with a tally stick is asking for you by name. ", toolCalls: [
      { name: "note_world", arguments: { kind: "content", key: "portent", operation: "set", value: "ferry_debt" } }, finish()] }]);
    assert.equal(next.result.status, "committed", JSON.stringify(c.errors));
    assert.match(systemText(next.model.requests[0]), /This turn:\n1\. A portent landed \(ferry_debt\): «A guild tallyman asks after the hero by name»/);
    const last = await c.state();
    const debt = frontsOf({ privateState: last.dmState }).find((front) => front.key === "ferry_debt");
    assert.deepEqual([debt.pending.length, debt.shown, debt.late, debt.filled], [0, 1, 0, 1]);
    assert.equal(Object.values(contentLogOf({ privateState: last.dmState }).portents).reduce((a, b) => a + b, 0), 1);
  } finally { await c.f.db.close(); }
});

test("Part 2: an arc end triggers exactly one prep — the next arc is born from the campaign's truth and from play", () => {
  const prep = parsePrep(FULL_PREP(), "en");
  const seeds = seedPrepWrites({ privateState: {} }, drawPrepSeeds(prep, { privateState: {} }, seededRandom("arc")).rows, null);
  const facts = Object.fromEntries([...prepWrites(prep, { privateState: {} }), ...seeds.writes].map((row) => [row.key, row.value]));
  facts[ERRAND_OFFERED_KEY] = JSON.stringify({ operationId: "t3", worldMinutes: 100 });
  const snapshot = { campaign: { id: "c", title: "Low Marrow" }, settings: { values: { language: "en" } }, sessions: [{ id: "s1", title: "The ford", recap: "The hero let Sergeant Voss ride on." }], quests: [], entities: [], locations: [], scenes: [], documents: [], publicState: {} };
  const source = (played, extra = {}) => ({ privateState: { fact: { ...facts, ...extra }, consequence: { voss_spared: "The hero let Sergeant Voss go; Voss told the guild who asked the questions." } }, runtime: turns(played), snapshot });
  // The old plan exhausted its budget and the errand was offered, but no ending was recorded.
  assert.equal(actPlanOf(source(12)).turns, 20);
  assert.equal(arcPrepDue(source(12)), false);
  assert.equal(arcPrepDue(source(20)), false);
  assert.equal(arcEndOf(source(24)), null);
  assert.equal(arcPrepWrites(source(24), JSON.stringify({ arcTruth: "Premature" }), seededRandom("early")), null);
  const marked = source(9, { [ARC_KEY]: serializeArc({ ...arcStateOf(source(9)), ended: { turn: 9, how: "he told the reeve everything" } }) });
  assert.equal(arcEndOf(marked).how, "he told the reeve everything");
  // The brief names what the arc is born from: the consequence, the fronts, the hooks.
  facts[ARC_KEY] = serializeArc({ ...arcStateOf(source(24)), ended: { turn: 24, how: "the hero returned with proof" } });
  assert.equal(arcPrepDue(source(24)), true);
  const brief = arcPrepBrief(source(24));
  assert.match(brief, /THE CAMPAIGN'S TRUTH \(fixed\): The reeve sells the valley's water rights to a man who does not exist\./);
  assert.match(brief, /CONSEQUENCES ON RECORD[\s\S]*voss_spared: The hero let Sergeant Voss go/);
  assert.match(brief, /Least served: the brother who vanished\./);
  const answer = JSON.stringify({ arcTruth: "Voss sold the hero's questions to the guild; the brother's boat was sunk to hide the first sale.", bornFrom: "voss_spared — the man the hero let go carried his name to Orla",
    forHook: "the brother who vanished", errand: "raise the boat at the ford", length: { hours: 1.5, turns: 15 }, acts: [{ untilTurn: 4, aim: "the errand offered", converge: "" }, { untilTurn: 15, aim: "the boat raised", converge: "" }],
    region: "High Marrow", places: [{ name: "Salt gate", job: "the way in", hook: null }, { name: "The assay house", job: "where papers are made true", hook: "the brother who vanished" }], villainClue: 3 });
  const writes = arcPrepWrites(source(24), answer, seededRandom("arc two"));
  assert.equal(writes.arc, 2);
  assert.deepEqual(writes.remove, [{ kind: "fact", key: ERRAND_OFFERED_KEY }], "the new arc's errand is not offered yet");
  const next = source(24, Object.fromEntries([...writes.set, ...seedPrepWrites(source(24), writes.rows, null).writes].map((row) => [row.key, row.value])));
  delete next.privateState.fact[ERRAND_OFFERED_KEY];
  const arc = arcStateOf(next);
  assert.deepEqual([arc.n, arc.forHook, arc.startedTurn, arc.ended], [2, "the brother who vanished", 25, null]);
  assert.deepEqual(arc.hooks, { "the brother who vanished": 1, "the debt to the ferry guild": 1 }, "the spotlight: the least-served hook is served");
  assert.match(arc.bornFrom, /voss_spared/);
  assert.deepEqual(arc.history.map((row) => [row.n, row.how]), [[1, "the hero returned with proof"]]);
  assert.deepEqual([actPlanOf(next).turns, actPlanOf(next).acts.map((act) => act.untilTurn)], [39, [28, 39]], "the arc's budgets on the campaign's turn count");
  assert.equal(next.privateState.fact[TRUTH_KEY], "The reeve sells the valley's water rights to a man who does not exist.", "the campaign's truth is fixed");
  assert.match(next.privateState.fact.hidden_layer, /Arc 2 \(written between sessions, after arc 1 ended[\s\S]*This arc's truth: Voss sold the hero's questions/);
  assert.deepEqual(villainOf(next).clues.map((clue) => clue.arc), [1, null, 2, null]);
  // The region changed: the unreached threads and big seeds returned, the new places drawn (one or two big).
  const table = seedTableOf(next);
  const old = table.filter((row) => row.region === "Low Marrow");
  assert.ok(old.filter((row) => row.kind === "thread" || row.kind === "big").every((row) => row.state === "returned"));
  assert.ok(old.filter((row) => row.kind === "empty" || row.kind === "small").every((row) => row.state === "unvisited"));
  assert.deepEqual(table.filter((row) => row.region === "High Marrow").map((row) => row.place), ["Salt gate", "The assay house"]);
  // Exactly one: with the next arc on record nothing is due, and a second prep writes nothing.
  assert.equal(arcPrepDue(next), false);
  assert.equal(arcPrepWrites(next, answer, seededRandom("again")), null);
  // A prep that gives no length still closes the end: the new arc gets a plan as long as the last one.
  const bare = arcPrepWrites(source(24), JSON.stringify({ arcTruth: "x", bornFrom: "y" }), seededRandom("bare"));
  assert.equal(parseActPlan(JSON.parse(bare.set.find((row) => row.key === ACT_PLAN_KEY).value)).turns, 44);
  assert.equal(arcStateOf({ privateState: { fact: Object.fromEntries(bare.set.map((row) => [row.key, row.value])) } }).forHook, "the brother who vanished", "no hook named: the least served");
  assert.equal(arcPrepWrites(source(24), "no json", seededRandom("x")), null);
  assert.equal(leastServedHook({ a: 2, b: 1, c: 1 }), "b");
  assert.equal(nextArc(firstArc({ truth: "t", heroHooks: ["a", "b"], forHook: "a" }), { turn: 5, how: "h" }, { truth: "u", bornFrom: "", forHook: null }, 6).forHook, "b");
  void buildArcPrepRequest; void serializeActPlan; void frontFact;
});

test("Part 2: a disposition parses, is recorded in a turn, read by the next, and survives the digest", async () => {
  assert.deepEqual(parseDispositionLine("Mira Holt: wary — she saw him pocket the seal"), { name: "Mira Holt", disposition: "wary", reason: "she saw him pocket the seal" });
  assert.deepEqual(parseDispositionLine("Old Tam → friendly (he carried the nets)"), { name: "Old Tam", disposition: "friendly", reason: "he carried the nets" });
  assert.deepEqual(parseDispositionLine("Сержант Восс: враждебен — герой назвал его вором"), { name: "Сержант Восс", disposition: "hostile", reason: "герой назвал его вором" });
  assert.equal(parseDispositionLine("Mira Holt: grumpy — no reason"), null);
  const c = await loopCampaign();
  try {
    await c.turn("I look around.", [{ text: "The square is quiet. ", toolCalls: [finish()] }]);
    const play = await (await c.deps(null)).store.readPlay(c.cid);
    await c.dossier("private_notes", { set: prepWrites(parsePrep(FULL_PREP(), "en"), { privateState: {} }), remove: [] }, play.timeline);
    const met = await c.turn("I greet the woman at the well.", [{ text: "Mira Holt looks you over and keeps her bucket between you. ", toolCalls: [
      { name: "upsert_character", arguments: { localKey: "mira", name: "Mira Holt", kind: "npc", description: "A woman at the well.", present: true } },
      { name: "note_world", arguments: { kind: "content", key: "disposition", operation: "set", value: "Mira Holt: wary — a stranger asking about the water" } },
      { name: "note_world", arguments: { kind: "content", key: "disposition", operation: "set", value: "Nobody Atall: friendly — no such person" } },
      finish()] }]);
    assert.equal(met.result.status, "committed", JSON.stringify(c.errors));
    const state = await c.state();
    const mira = state.entities.find((row) => row.name === "Mira Holt");
    assert.deepEqual(dispositionOf({ privateState: state.dmState }, mira.id), { disposition: "wary", reason: "a stranger asking about the water", turn: 2 });
    assert.equal(Object.keys(dispositionsOf({ privateState: state.dmState })).length, 1);
    const again = await c.turn("I help her carry the bucket.", [{ text: "She lets you take the handle. ", toolCalls: [
      { name: "note_world", arguments: { kind: "content", key: "disposition", operation: "set", value: "Mira Holt: friendly — he carried the water without being asked" } }, finish()] }]);
    assert.equal(again.result.status, "committed", JSON.stringify(c.errors));
    const source = (await c.f.one("select public.rpg_dossier($1,$2,'source','{}'::jsonb,null) result", [c.owner, c.cid])).result;
    if ((source.runtime.configuration?.presentEntityIds ?? []).includes(mira.id))
      assert.match(systemText(again.model.requests[0]), /Disposition toward the hero of those present[^\n]*Mira Holt — wary \(a stranger asking about the water\)/);
    assert.equal(dispositionOf(source, mira.id).disposition, "friendly");
    const sessionId = source.snapshot.publicState.current_session_id;
    assert.equal(contentLogOf(source).dispositions[sessionId], 2, "two changes this session");
    // The digest: the request names the session's people with what is on record; the answer's dispositions are read for
    // them only; the layer rewritten whole does not touch the stored ones.
    const session = { id: sessionId, title: "The well", scenes: source.snapshot.scenes.map((row) => ({ role: row.role, body: row.body })), startWorldMinutes: null, endWorldMinutes: source.runtime.worldMinutes, shape: { turns: 3, playMinutes: 10, form: "short" } };
    const request = buildDigestRequest(source, session, "high");
    assert.ok(request.dispositionsFor.some((row) => row.name === "Mira Holt") && request.dispositionsFor.every((row) => row.id !== c.hero), "the session's named NPCs, never the hero");
    assert.ok(request.system.at(-1).text.includes(`${mira.id} — Mira Holt — friendly (he carried the water without being asked)`));
    assert.match(request.messages[0].text, /"dispositions": \[ \{ "entityId": "<ID from DISPOSITIONS>"/);
    const digested = await runDigest(createScriptedDmModel([{ text: JSON.stringify({ recap: "The hero came to the well.", title: "The well", notebook: "I met Mira.", plans: [], hiddenLayer: "The layer, rewritten whole.",
      dispositions: [{ entityId: mira.id, disposition: "devoted", reason: "he stood between her and the reeve's man" }, { entityId: c.hero, disposition: "hostile", reason: "not a person the request named" }, { entityId: mira.id, disposition: "smitten", reason: "not one of the five" }] }) }]),
      request, source, source.runtime.worldMinutes);
    assert.deepEqual(digested.digest.dispositions, [{ entityId: mira.id, disposition: "devoted", reason: "he stood between her and the reeve's man" }]);
    assert.equal(parseDigest(JSON.stringify({ recap: "r", title: "t" }), source, 0).dispositions.length, 0);
    await c.dossier("private_notes", { set: [{ kind: "fact", key: "hidden_layer", value: digested.digest.hiddenLayer }], remove: [] }, play.timeline);
    const after = (await c.f.one("select public.rpg_dossier($1,$2,'source','{}'::jsonb,null) result", [c.owner, c.cid])).result;
    assert.equal(dispositionOf(after, mira.id).disposition, "friendly", "the stored disposition survives the layer's rewrite");
    assert.equal(frontsOf(after).length, 3);
    assert.ok(villainOf(after) && arcStateOf(after), "and so do the fronts, the villain and the arc");
  } finally { await c.f.db.close(); }
});

// --- Part 3: the content block ---------------------------------------------------------------------------------------------------

test("Part 3: the content block — prose under 500 tokens in both languages, beside the voice layer, only where the layer exists", async () => {
  for (const [name, block] of [["English", CONTENT_LAYER_EN], ["Russian", CONTENT_LAYER_RU]]) {
    assert.ok(estimateTokens(block) <= 500, `${name}: ${estimateTokens(block)} tokens`);
    assert.ok(!/^\s*(?:[-*•]|\d+[.)])\s/m.test(block), `${name}: prose, not a list`);
    assert.equal(block.split("\n\n").length, 5, `${name}: five paragraphs`);
  }
  // The eight things the stage names, each in the English block (and its twin in the Russian one).
  for (const [en, ru] of [[/at the door you read the row — you do not write it/, /у двери ты читаешь строку, а не пишешь её/], [/Not every door pays/, /Платит не каждая дверь/],
    [/Every place has a job/, /У каждого места есть работа/], [/portent is shown, never told/, /Знамение фронта показывают, а не рассказывают/], [/Quiet is a scene too/, /Тишина — тоже сцена/],
    [/three roads to it/, /три дороги/], [/What is not written did not happen/, /Не записано — не было/], [/Tone is physics/, /Тон — это физика/]]) {
    assert.match(CONTENT_LAYER_EN, en);
    assert.match(CONTENT_LAYER_RU, ru);
  }
  assert.equal(contentLayer({ privateState: {} }, "English"), "");
  assert.equal(contentLayer(stateOf([{ place: "The ford", region: "r", kind: "empty", job: "", what: "", tiedTo: null, state: "unvisited" }]), "Russian"), CONTENT_LAYER_RU);
  const c = await loopCampaign({ legacyVoiceLayer: true });
  try {
    const bare = await c.turn("I look around.", [{ text: "The square is quiet. ", toolCalls: [finish()] }]);
    assert.ok(!bare.model.requests[0].system[0].text.includes("Content. What a place holds"), "no layer, no block");
    const play = await (await c.deps(null)).store.readPlay(c.cid);
    await c.dossier("private_notes", { set: prepWrites(parsePrep(FULL_PREP(), "en"), { privateState: {} }), remove: [] }, play.timeline);
    const turn = await c.turn("I wait.", [{ text: "Nothing stirs. ", toolCalls: [finish()] }]);
    const first = turn.model.requests[0].system[0];
    assert.ok(first.cache, "layer 1 is the cached layer");
    const voiceAt = first.text.indexOf(VOICE_LAYER_EN), contentAt = first.text.indexOf(CONTENT_LAYER_EN);
    assert.ok(voiceAt >= 0 && contentAt === voiceAt + VOICE_LAYER_EN.length + 2, "the content block follows the voice layer");
    assert.equal(turn.model.requests[0].system.filter((block) => block.text.includes("Content. What a place holds")).length, 1, "once, in layer 1");
  } finally { await c.f.db.close(); }
});

// --- Part 4: the measure of sagging ------------------------------------------------------------------------------------------------

test("Part 4: the metrics on a fixture journal give known numbers — per session and for the campaign, and no index", () => {
  const journal = JSON.parse(readFileSync(new URL("./fixtures/dm-layer-2-journal.json", import.meta.url), "utf8"));
  const { sessions, campaign } = contentMetrics(journal);
  const pick = (row) => ({ turns: row.turns, hooked: row.hooked, noHook: row.noHook, longestNoHook: row.longestNoHook, hooksPerTurn: row.hooksPerTurn, kinds: row.hooksByKind,
    clocks: [row.clockSegmentsInPlay, row.frontSegments], portents: [row.portentsLanded, row.portentsShown], threads: [row.threadsOpened, row.threadsClosed, row.openThreads, row.openedWhileHanging],
    consequences: [row.consequences, row.longestConsequenceGap, row.consequenceGapAtEnd], repeats: [row.repeats, row.longestRepeatRun], seeds: [row.emptySeedViolations, row.doors],
    floating: [row.floatingReveals, row.floatingOverCap], dispositions: row.dispositionChanges });
  assert.deepEqual(pick(sessions[0]), { turns: 6, hooked: 4, noHook: 2, longestNoHook: 2, hooksPerTurn: 0.67, kinds: { question: 1, lead: 3, threat: 1, price: 2 },
    clocks: [2, 3], portents: [1, 0], threads: [4, 0, 4, 1], consequences: [1, 3, 2], repeats: [2, 3], seeds: [1, 2], floating: [4, 1], dispositions: 1 });
  assert.deepEqual(pick(sessions[1]), { turns: 3, hooked: 2, noHook: 1, longestNoHook: 1, hooksPerTurn: 0.67, kinds: { question: 0, lead: 0, threat: 1, price: 1 },
    clocks: [0, 1], portents: [1, 1], threads: [0, 1, 3, 0], consequences: [0, 5, 5], repeats: [0, 0], seeds: [0, 0], floating: [0, 0], dispositions: 1 });
  assert.deepEqual(pick(campaign), { turns: 9, hooked: 6, noHook: 3, longestNoHook: 2, hooksPerTurn: 0.67, kinds: { question: 1, lead: 3, threat: 2, price: 3 },
    clocks: [2, 4], portents: [2, 1], threads: [4, 1, 3, 1], consequences: [1, 5, 5], repeats: [2, 3], seeds: [1, 2], floating: [4, 1], dispositions: 2 });
  assert.deepEqual(sessions[0].violations, [{ turn: 5, place: "Old toll house", what: "item: Key" }]);
  assert.equal(sessions[0].noHookOverLimit, false, "two in six is one in three: at the limit, not over it");
  assert.deepEqual([campaign.spotlight, campaign.spotlightSpread, campaign.arcs], [{ "the brother who vanished": 1, "the debt to the ferry guild": 1 }, 0, 2]);
  // The rules, one by one.
  assert.equal(asksAtClose("He looks up. \"Who's asking?\""), true);
  assert.equal(asksAtClose(`"Who's asking?" ${"He says nothing more and the day goes on. ".repeat(8)}`), false, "a question long before the close is not the turn's hook");
  assert.deepEqual(hooksOf({ narration: "Quiet.", receipts: [{ call: { name: "quest", arguments: { action: "create" } }, result: { ok: false } }], meta: {} }), [], "a rejected call opens nothing");
  assert.deepEqual(hooksOf({ narration: "Quiet.", receipts: [], meta: { nextTension: "tense" } }), ["threat"]);
  assert.notEqual(sceneSignature({ place: "A", present: ["x"], meta: { sceneKinds: ["quiet"] } }), sceneSignature({ place: "A", present: ["x", "y"], meta: { sceneKinds: ["quiet"] } }));
  const over = sessionMetrics({ title: "dry", turns: [1, 2, 3].map((n) => ({ n, narration: "Rain.", place: "A", present: [], meta: { sceneKinds: ["quiet"] }, receipts: [] })) });
  assert.deepEqual([over.row.noHook, over.row.noHookOverLimit, over.row.repeats, over.row.longestRepeatRun], [3, true, 2, 3]);
  // The table: one row per session and the campaign's; the columns are reported, no «sag index» is computed.
  const table = metricsMarkdown({ sessions, campaign });
  assert.match(table, /\| 1\. The ford \| 6 \| 0\.67 \| 2 \(2\) \| 1 · 3 · 1 · 2 \| 2 · 3 \| 1 · 0 \| 4 \/ 0 \(4; 1\) \| 1 \(3; 2\) \| 2 \(3\) \| 1 \/ 2 \| 4 \/ 3 \(1 over\) \| 1 \|/);
  assert.match(table, /\| \*\*campaign\*\* \| 9 \| 0\.67 \|/);
  assert.match(table, /Empty-seed flags:\n- session 1, turn 5, «Old toll house»: item: Key/);
  assert.ok(!/sag/i.test(table) && !("sagIndex" in campaign) && !Object.keys(campaign).some((key) => /index|score/i.test(key)));
});

// --- Part 6: the runner's own parts (no live call) -------------------------------------------------------------------------------

test("Part 6: the runner — OpenRouter pinned, the cold estimate under the guard, the player never reads the DM's side", async () => {
  const { CEILING_USD, GUARD_USD, coldEstimate, pinOpenRouter, sessionText } = await import("../scripts/eval/dm-layer-2/run.mjs");
  const { WISHES, playerFiles, playerSystem } = await import("../scripts/eval/dm-layer-2/world.mjs");
  const { DRY_PREP, dryAnswer } = await import("../scripts/eval/dm-layer-2/scripted.mjs");
  const { frontMovesBetween } = await import("../scripts/eval/dm-layer-2/journal.mjs");
  assert.deepEqual([CEILING_USD, GUARD_USD], [40, 36]);
  assert.ok(coldEstimate(3, 12) < GUARD_USD && coldEstimate(3, 12) > 20, `cold estimate $${coldEstimate(3, 12).toFixed(2)}`);
  // Every request to OpenRouter names Anthropic as the only upstream and forbids a fallback; another host is left alone.
  const pinned = JSON.parse(pinOpenRouter("https://openrouter.ai/api/v1/messages", { body: JSON.stringify({ model: "anthropic/claude-opus-5.5", max_tokens: 10 }) }).body);
  assert.deepEqual(pinned.provider, { order: ["anthropic"], allow_fallbacks: false });
  assert.equal(pinned.model, "anthropic/claude-opus-5.5");
  const other = { body: JSON.stringify({ model: "x" }) };
  assert.equal(pinOpenRouter("https://api.anthropic.com/v1/messages", other), other);
  // The player's prompt: the files the owner could read, never the DM-only wishes; the earlier sessions from the second on.
  assert.ok(!playerFiles().includes(WISHES.slice(0, 40)) && !playerSystem().includes("sometimes a house is just a house"));
  assert.ok(!/test|probe|evaluat|be interesting/i.test(playerSystem().split("</file>").at(-1)), "no instruction to test, probe, evaluate or be interesting");
  const second = playerSystem([sessionText({ opening: { text: "The ferry bumps the stage." }, turns: [{ message: "I step off.", reply: "Mud to the ankle.", kind: "action" }] })]);
  assert.match(second, /This is session 2 of the campaign\.[\s\S]*<session number="1">\nThe ferry bumps the stage\.\n\nYou: I step off\.\n\nGame master: Mud to the ankle\.\n<\/session>/);
  // The dry run's prep is a full content prep; its seed fill answers only for the places asked.
  const prep = parsePrep(JSON.stringify(DRY_PREP), "en");
  assert.deepEqual([prep.places.length, prep.fronts.length, prep.villain.archetype, prep.actPlan.turns], [12, 3, "sophisticate", 5]);
  const fill = JSON.parse(dryAnswer({ messages: [{ role: "user", content: "The table drew the kind of every place by dice.\n- The old weir — thread; job: x\n- The salt store — small; job: y" }] }));
  assert.deepEqual(fill.seeds.map((row) => row.place), ["The old weir", "The salt store"]);
  assert.equal(dryAnswer({ messages: [{ role: "user", content: "Player: I look around." }] }), null);
  // What the fronts did across a digest, from the state before and after.
  const [front] = parsePrepFronts(FRONTS);
  const moved = advanceFronts(advanceFronts([front], "s1", 13).fronts, "s2", 25).fronts;
  assert.deepEqual(frontMovesBetween([front], moved).map((move) => [move.key, move.step, move.filled, move.landed]), [["tithe_war", 2, 2, ["Reeve's riders measure the ford with a chain"]]]);
});
