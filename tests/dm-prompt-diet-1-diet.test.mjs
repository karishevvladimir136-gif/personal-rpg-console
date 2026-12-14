// DM_PROMPT_DIET_1 Part D: the diet on the writer's page of the split, on disposable PGlite with scripted models (no model
// is called). The facts table and the playtest's three complaints (the fee «in four days» counted down as the clock moves,
// the clock after a rewind, the purse), the writer's page of the two pages (no canon beyond the digest, nobody outside the
// scene or this session, only its own tools), the scene fold (written on a scene's close, append-only, the facts kept when
// the verbatim window has moved past the scene), the handles, the situational tools and the page rule's mass pin.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
import { runTwoPassTurn } from "../src/lib/gameplay/dm-loop/two-pass/runtime.ts";
import { estimateTokens } from "../src/lib/gameplay/dm-loop/tokens.ts";
import { dueWords, FACTS_HEADER_EN, FACTS_TOKEN_CAP } from "../src/lib/gameplay/dm-loop/diet/facts.ts";
import { dietOf, DIET_DEFAULT_PAGE, PAGE_VARIANTS } from "../src/lib/gameplay/dm-loop/diet/flags.ts";
import { canonDigest, recallCanon, CANON_DIGEST_HEADER } from "../src/lib/gameplay/dm-loop/diet/canon.ts";
import { parseDmOptionsPatch } from "../src/lib/gameplay/dm-loop/options.ts";
import { dietLayerText, DIET_LINES_EN, DIET_LINES_RU } from "../src/lib/gameplay/dm-loop/diet/layer.ts";
import { ORDER_LINE_EN, ORDER_LINE_RU } from "../src/lib/gameplay/dm-loop/lean-layer.ts";

const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };
const noCheck = async () => ({ untold: [], undeclared: [], costUsdMicros: 0, error: null });
const systemOf = (request) => request.system.map((block) => block.text).join("\n\n");
const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/giu;
const toolNames = (request) => (request.toolset?.anthropic ?? []).map((tool) => tool.name).sort();

async function withDiet(c, options) {
  const current = await c.settings.read();
  await c.settings.save({ expectedRevision: current.revision, runtime: current.runtime, dmTurn: current.dmTurn, depth: current.depth, split: current.split,
    limits: current.limits, options: { ...(current.options ?? {}), ...options } });
}
/** One turn on the split: the scripted writer's rounds, then the scripted bookkeeper's. */
async function split(c, text, writerRounds, bookkeeperRounds = [{ text: "", toolCalls: [finish] }]) {
  const writer = createScriptedDmModel(writerRounds, { providerId: "anthropic", modelId: "claude-opus-5-5" });
  const bookkeeper = createScriptedDmModel(bookkeeperRounds, { providerId: "anthropic", modelId: "claude-opus-5-5" });
  const base = await c.deps(writer, { rollCheck: noCheck });
  const deps = { ...base, pin: async (claim) => ({ ...(await base.pin(claim)), providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high" }),
    bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: bookkeeper } };
  const input = await c.input(text);
  const result = await runTwoPassTurn(input, deps);
  return { input, result, writer, bookkeeper };
}
const said = (text, ledger = "time: 5 minutes") => [{ text: `${text}\n\n<ledger>\n${ledger}\n</ledger>` }];
const lastBlock = (request) => request.system.at(-1).text;
const factsOf = (request) => { const text = lastBlock(request); const at = text.lastIndexOf(FACTS_HEADER_EN); return at < 0 ? null : text.slice(at); };

test("diet flags: absent keys read as the default; each page variant; the option keys are allowed", () => {
  assert.equal(dietOf({}).page, DIET_DEFAULT_PAGE);
  assert.deepEqual({ ...dietOf({ dietPage: "P6", dietTools: true }), page: undefined, layer: undefined }, { ...PAGE_VARIANTS.P6, page: undefined, layer: undefined });
  assert.equal(dietOf({ dietPage: "P6", dietHandles: false }).handles, false, "a switch overrides its page variant");
  assert.equal(dietOf({ dietPage: "P9" }).page, DIET_DEFAULT_PAGE, "an unknown page reads as the default");
  assert.deepEqual(parseDmOptionsPatch({ dietPage: "P6", dietLayer: "L1", dietFacts: true }), { dietPage: "P6", dietLayer: "L1", dietFacts: true });
  assert.throws(() => parseDmOptionsPatch({ dietPage: "P7" }), /dietPage/);
});

// MERGE_ROUND_4 Part 2 items 1–2 (the owner, 12-11): L0 is the default layer and the default page keeps every tool; L1 stays
// selectable (`dietLayer: "L1"`) and its lines are pinned below as before.
test("the default layer is L0 and the default page keeps every tool; L1 (selectable): twelve words a line or fewer, the campaign's language named, D′ fix 2's order line word for word", () => {
  assert.equal(dietOf({}).layer, "L0");
  assert.equal(DIET_DEFAULT_PAGE, "P6");
  assert.equal(dietOf({}).tools, false, "the default page: every tool on the list (dietTools false)");
  assert.equal(dietOf({ dietTools: true }).tools, true, "dietTools: true turns the situational tools back on");
  assert.deepEqual(dietOf({ dietPage: "P6" }), dietOf({}), "naming the default page keeps the same tools at the first descent");
  assert.equal(dietOf({ dietLayer: "L1" }).layer, "L1", "L1 stays selectable");
  assert.deepEqual({ ...dietOf({}), tools: true }, { ...PAGE_VARIANTS.P6, page: "P6", layer: "L0" }, "otherwise the default page is P6");
  const words = (line) => line.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
  for (const line of [...DIET_LINES_EN, ...DIET_LINES_RU]) assert.ok(words(line) <= 12, `${words(line)} words: ${line}`);
  assert.ok(dietLayerText("L1", false, "English").startsWith("Write plain English"));
  assert.ok(dietLayerText("L1", false, "Russian").startsWith("Write plain Russian"), "a Russian campaign read in English is written in Russian");
  assert.ok(dietLayerText("L1", false, "English").includes(ORDER_LINE_EN));
  assert.ok(dietLayerText("L1", true, "Russian").includes(ORDER_LINE_RU));
});

test("facts table: the fee «in four days» counts down with the clock — the day after tomorrow only two days later", { timeout: 240_000 }, async () => {
  const c = await loopCampaign({ language: "en", startMinutes: 600 });
  try {
    await withDiet(c, { dietPage: "P6" });
    const set = await c.turn("I agree to pay the toll-keeper's fee.", [{ text: "The toll-keeper writes your name in his book. ", toolCalls: [
      { name: "quest", arguments: { action: "create", localKey: "fee", kind: "debt", title: "The bridge fee", description: "Twelve gold to the toll-keeper in four days.",
        dueInMinutes: 4 * 1440, owed: "12 gp to the toll-keeper" } }, finish] }]);
    assert.equal(set.result.status, "committed", JSON.stringify(c.errors));
    const first = await split(c, "When is the fee due?", said("The toll-keeper taps his book."));
    assert.equal(first.result.status, "committed", JSON.stringify(c.errors));
    const table = factsOf(first.writer.requests[0]);
    assert.ok(table, "the facts table closes the writer's page (after the card)");
    assert.match(table, /«The bridge fee» — 12 gp to the toll-keeper — day \d+ \d\d:\d\d \(in 4 days\)/);
    assert.ok(estimateTokens(table) <= FACTS_TOKEN_CAP, `≤ ${FACTS_TOKEN_CAP} tokens (${estimateTokens(table)})`);
    assert.ok(lastBlock(first.writer.requests[0]).trimEnd().endsWith(table.trimEnd()), "the table is the last thing before the player's input");
    const wait = await c.turn("We wait two days in town.", [{ text: "Two days pass. ", toolCalls: [{ name: "advance_time", arguments: { minutes: 2 * 1440, reason: "two days in town" } }, finish] }]);
    assert.equal(wait.result.status, "committed", JSON.stringify(c.errors));
    const later = await split(c, "And now?", said("The book again."));
    assert.match(factsOf(later.writer.requests[0]), /«The bridge fee» — 12 gp to the toll-keeper — day \d+ \d\d:\d\d \(the day after tomorrow\)/);
    assert.equal(dueWords(5000, 6000, []), "overdue by 17 h");
  } finally { await c.f.db.close(); }
});

test("facts table: after a rewind the clock is the restored one; the purse is always on it", { timeout: 240_000 }, async () => {
  const c = await loopCampaign({ language: "en", startMinutes: 600 });
  try {
    await withDiet(c, { dietPage: "P6" });
    const paid = await c.turn("I count my coins.", [{ text: "Seven gold. ", toolCalls: [{ name: "money", arguments: { action: "grant", currency: "gp", amount: 7, toRef: c.hero, reason: "the hero's savings", sourceRef: "savings" } },
      { name: "advance_time", arguments: { minutes: 30, reason: "counting" } }, finish] }]);
    assert.equal(paid.result.status, "committed", JSON.stringify(c.errors));
    const march = await c.turn("We march all night.", [{ text: "The road climbs through the night. ", toolCalls: [{ name: "advance_time", arguments: { minutes: 259, reason: "the night march" } }, finish] }]);
    assert.equal(march.result.status, "committed", JSON.stringify(c.errors));
    const saves = await c.f.one("select public.rpg_saves($1,$2,'read','{}'::jsonb) result", [c.owner, c.cid]).then((row) => row.result);
    await c.f.one("select public.rpg_rewind($1,$2,$3::jsonb) result", [c.owner, c.cid, JSON.stringify({ requestId: randomUUID(), campaignId: c.cid,
      timeline: saves.timeline, expectedRevision: saves.runtimeRevision, expectedSavesRevision: saves.revision, operationId: march.input.operationId, label: "Taken back", note: "the night march" })]);
    const next = await split(c, "What time is it?", said("The lamp is lit."));
    assert.equal(next.result.status, "committed", JSON.stringify(c.errors));
    const table = factsOf(next.writer.requests[0]);
    assert.match(table, /- Now: day 1, 10:30/, "the table reads the restored clock (10:00 + 30 min), not the undone march's (14:49)");
    assert.match(table, /- Purse: 7 /, "the hero's purse");
  } finally { await c.f.db.close(); }
});

const CANON = ["The lowlands — canon", [
  "The lowlands lie between the hills and the sea. Their people farm barley and keep geese.",
  "## The salt road\nThe salt road runs from the coast to the hill towns. Carters pay a toll at the Grey Bridge of one silver a wheel. The toll-house keeps a ledger bound in green leather.",
  "## The flood year\nIn the flood year the river took the lower mill and the tannery. The miller's family moved to the Grey Bridge and never went back.",
  ...Array.from({ length: 30 }, (_, i) => `## Parish ${i + 1}\nParish ${i + 1} keeps its own well, its own chapel bell and a list of the drowned. The chapel's bell was cast in the ${i + 10}th year of the reckoning, and the list is read aloud at midsummer.`),
].join("\n\n")];

test("two pages (P6): the writer reads no canon beyond the digest, nobody outside the scene or this session, and only its own tools", { timeout: 240_000 }, async () => {
  const c = await loopCampaign({ language: "en" });
  try {
    await withDiet(c, { dietPage: "P6" });
    await c.f.mutation("document.save", c.cid, { title: CANON[0], status: "canon", body: CANON[1] }, 0, "campaign");
    const people = await c.turn("I look around the toll-house.", [{ text: "Hedda Marsh keeps the toll-house; she mentions Osbert Lyle, the carter. ", toolCalls: [
      { name: "upsert_character", arguments: { localKey: "hedda", name: "Hedda Marsh", kind: "npc", present: true, description: "The toll-keeper's widow; she keeps the green ledger now." } },
      { name: "upsert_character", arguments: { localKey: "osbert", name: "Osbert Lyle", kind: "npc", present: false, description: "A carter on the salt road who pays in coppers and argues every wheel." } },
      { name: "upsert_character", arguments: { localKey: "quill", name: "Quillon Abernathy", kind: "npc", present: false, description: "A mapmaker in the hill towns who draws every sheep track by hand." } },
      finish] }]);
    assert.equal(people.result.status, "committed", JSON.stringify(c.errors));
    // a later session: Quillon was named only in the earlier one
    const turn = await split(c, "I ask Hedda about the ledger.", said("Hedda opens the green ledger."));
    assert.equal(turn.result.status, "committed", JSON.stringify(c.errors));
    const page = systemOf(turn.writer.requests[0]);
    assert.ok(page.includes(CANON_DIGEST_HEADER), "the canon's digest is on the page");
    assert.ok(!page.includes("Carters pay a toll at the Grey Bridge of one silver a wheel"), "a canon page's text is not");
    assert.ok(!page.includes("list of the drowned"), "nor any other page");
    assert.match(page, /Hedda Marsh/, "the person in the scene");
    assert.ok(page.includes("Osbert Lyle"), "a person named this session (in the session's narration)");
    // Quillon in a campaign of his own: recorded, never named in this session's narration, not present
    const solo = await loopCampaign({ language: "en" });
    try {
      await withDiet(solo, { dietPage: "P6" });
      const old = await solo.turn("I remember the hill towns.", [{ text: "Years ago. ", toolCalls: [
        { name: "upsert_character", arguments: { localKey: "quill", name: "Quillon Abernathy", kind: "npc", present: false, description: "A mapmaker in the hill towns who draws every sheep track by hand." } }, finish] }]);
      assert.equal(old.result.status, "committed", JSON.stringify(solo.errors));
      // the record was made without a word of narration naming him: he is neither in the scene nor named this session
      const fresh = await split(solo, "I walk to the well.", said("The well is cold."));
      assert.equal(fresh.result.status, "committed", JSON.stringify(solo.errors));
      const writerPage = systemOf(fresh.writer.requests[0]);
      assert.ok(!writerPage.includes("Quillon"), "no codex entry, no model, no line for a person outside the scene and this session");
      assert.ok(systemOf(fresh.bookkeeper.requests[0]).includes("Quillon"), "the bookkeeper's page keeps him in the records");
      assert.ok(systemOf(fresh.bookkeeper.requests[0]).includes("draws every sheep track by hand"), "whole: presence trims the writer's page only");
      // as on the page as it was: the bookkeeper gets no craft doctrine (only its own cards), no canon and no history
      const kept = systemOf(fresh.bookkeeper.requests[0]).match(/.{0,60}(?:Canon documents|DM Craft — how to run|Recent scenes and exchanges|Scene folds of this session).{0,60}/su);
      assert.equal(kept?.[0] ?? null, null, "the bookkeeper's page has no craft, canon or history");
      assert.deepEqual(toolNames(fresh.writer.requests[0]), ["ask_check", "dungeon", "loot", "recall", "roll", "world_page"], "explicit P6 exposes the same fixed writer tools at a fresh location");
    } finally { await solo.f.db.close(); }
    // recall reads the canon's pages
    const found = recallCanon([{ title: CANON[0], body: CANON[1] }], "toll wheel");
    assert.equal(found[0]?.page, "The salt road");
    const digest = canonDigest([{ title: CANON[0], body: CANON[1] }]);
    assert.ok(estimateTokens(digest.text) <= 1500);
  } finally { await c.f.db.close(); }
});

const FOLD = (place, fact) => `Scene at ${place}. Rowan and Mara spoke with the toll-keeper's widow, Hedda Marsh, in the low room of the toll-house while rain came in off the salt road. ${fact} Hedda showed the green ledger: three carters wrote false wheel counts last month and the miller's boy carried the copies. Mara kept watch at the door and saw a grey cart turn back toward the bridge. Nothing was paid tonight. The party left the toll-house by the back door with the copied page folded in Rowan's coat and the lamp turned low, and walked on toward the next stop on the road before the bell.`;

test("scene folds: a closed scene is folded by the bookkeeper (refused without one), append-only, and its facts outlive the verbatim window", { timeout: 300_000 }, async () => {
  const c = await loopCampaign({ language: "en" });
  try {
    await withDiet(c, { dietPage: "P6" });
    const places = await c.turn("We set out.", [{ text: "The road. ", toolCalls: [
      { name: "upsert_place", arguments: { localKey: "a", name: "The Toll-house", description: "A low stone house at the bridge.", status: "visited" } },
      { name: "upsert_place", arguments: { localKey: "b", name: "The Mill Yard", description: "A muddy yard by the race.", status: "known" } },
      { name: "upsert_place", arguments: { localKey: "c", name: "The Chapel", description: "A grey chapel with a cracked bell.", status: "known" } },
      { name: "upsert_place", arguments: { localKey: "d", name: "The Ferry Stair", description: "Steps down to the ferry.", status: "known" } },
      { name: "move_party", arguments: { placeRef: "a", minutes: 20 } }, finish] }]);
    assert.equal(places.result.status, "committed", JSON.stringify(c.errors));
    const fact = "Hedda said the party owes her thirty gold by noon on day 26 for the ledger's copy, and Agna the ferrywoman holds the debt note.";
    // Scene 1 closes: the bookkeeper moves the party without a fold — finish_turn is refused once; the fold, then finish.
    const one = await split(c, "We hear Hedda out, then go to the mill yard.", said(`SCENE-ONE-VERBATIM: Hedda leans over the green ledger. "${fact}" You go out to the mill yard.`, "places — to the mill yard, 20 minutes"),
      [{ text: "", toolCalls: [{ name: "move_party", arguments: { placeRef: "The Mill Yard", minutes: 20 } }, finish] },
        { text: "", toolCalls: [{ name: "note_world", arguments: { kind: "fact", key: "fold", operation: "set", value: FOLD("the Toll-house", fact) } }, finish] }]);
    assert.equal(one.result.status, "committed", JSON.stringify(c.errors));
    const receipts = (await c.row(one.input.operationId)).checkpoint.dmLoop.receipts;
    const refused = receipts.find((row) => row.call.name === "finish_turn" && !row.result.ok);
    assert.match(refused?.result.reason ?? "", /closed the scene \(the party moved to another place\): write its fold first/);
    assert.ok(receipts.some((row) => row.call.name === "note_world" && row.result.ok && /Scene fold 1/.test(row.result.summary)));
    assert.match(systemOf(one.bookkeeper.requests[0]), /closes the scene: before finish_turn, write its fold/, "the bookkeeper is told the rule");
    // Scenes 2 and 3 close too; a second fold in one turn is refused (append-only).
    for (const [n, place, next] of [[2, "the Mill Yard", "The Chapel"], [3, "the Chapel", "The Ferry Stair"]]) {
      const turn = await split(c, `We look around ${place}, then go on.`, said(`Scene ${n} at ${place}.`, `places — to ${next}`),
        [{ text: "", toolCalls: [{ name: "move_party", arguments: { placeRef: next, minutes: 15 } },
          { name: "note_world", arguments: { kind: "fact", key: "fold", operation: "set", value: FOLD(place, `Nothing new was owed at ${place}.`) } },
          ...(n === 2 ? [{ name: "note_world", arguments: { kind: "fact", key: "fold", operation: "set", value: FOLD(place, "A second fold.") } }] : []), finish] }]);
      assert.equal(turn.result.status, "committed", JSON.stringify(c.errors));
      if (n === 2) assert.match((await c.row(turn.input.operationId)).checkpoint.dmLoop.receipts.filter((row) => row.call.name === "note_world").at(-1).result.reason, /never rewritten/);
    }
    const now = await split(c, "We wait on the stair.", said("The ferry is late."));
    const page = systemOf(now.writer.requests[0]);
    // An older quote can come back through retrieval now. Check the fold and the actual window separately,
    // so a matching retrieval cannot disguise an incomplete fold or a duplicate in verbatim history.
    const foldsAt = page.indexOf("Scene folds of this session");
    const historyAt = page.indexOf("The current scene and the one before, verbatim");
    const retrievalAt = page.indexOf("Retrieved memory (public, quoted;");
    assert.ok(foldsAt >= 0 && historyAt > foldsAt && retrievalAt > historyAt);
    const folds = page.slice(foldsAt, historyAt);
    const history = page.slice(historyAt, retrievalAt);
    for (const truth of ["thirty gold", "noon on day 26", "Agna the ferrywoman", "Hedda Marsh"]) assert.ok(folds.includes(truth), `the fold keeps «${truth}»`);
    assert.ok(!page.slice(0, retrievalAt).includes("SCENE-ONE-VERBATIM"), "scene 1 has left the verbatim window");
    assert.ok(history.includes("Scene 3 at the Chapel"), "the scene before the current one is verbatim");
    assert.ok(page.slice(retrievalAt).includes("SCENE-ONE-VERBATIM"), "the returned quote is available outside the window");
  } finally { await c.f.db.close(); }
});

test("handles: no record's UUID on the pages; a handle in a call is the record; the mapping is kept", { timeout: 240_000 }, async () => {
  const c = await loopCampaign({ language: "en" });
  try {
    await withDiet(c, { dietPage: "P6" });
    const met = await c.turn("I meet the carter.", [{ text: "Osbert Lyle is at the bridge. ", toolCalls: [
      { name: "upsert_character", arguments: { localKey: "osbert", name: "Osbert Lyle", kind: "npc", present: true, description: "A carter on the salt road." } }, finish] }]);
    assert.equal(met.result.status, "committed", JSON.stringify(c.errors));
    const state = await c.state();
    const ids = new Set([...state.entities, ...state.locations, ...state.quests, ...state.items, ...state.storages].map((row) => row.id));
    const first = await split(c, "I ask Osbert where he is headed.", said("Osbert points up the road."));
    for (const request of [first.writer.requests[0], first.bookkeeper.requests[0]]) {
      const leaked = (systemOf(request).match(UUID) ?? []).filter((id) => ids.has(id));
      assert.deepEqual(leaked, [], "no record's UUID reaches the page");
    }
    const handle = systemOf(first.bookkeeper.requests[0]).match(/"id":"(p\d+)","name":"Osbert Lyle"/u)?.[1];
    assert.ok(handle, "Osbert has a handle on the bookkeeper's page");
    const gone = await split(c, "Osbert leaves.", said("Osbert climbs onto his cart and drives off."),
      [{ text: "", toolCalls: [{ name: "upsert_character", arguments: { ref: handle, present: false, reason: "he drove off" } }, finish] }]);
    assert.equal(gone.result.status, "committed", JSON.stringify(c.errors));
    const receipt = (await c.row(gone.input.operationId)).checkpoint.dmLoop.receipts.find((row) => row.call.name === "upsert_character");
    assert.ok(receipt.result.ok, JSON.stringify(receipt.result));
    const osbert = (await c.state()).entities.find((row) => row.name === "Osbert Lyle");
    assert.equal(receipt.call.arguments.ref, osbert.id, "the server resolved the handle to the record's ID");
    const again = await split(c, "I look up the road.", said("The road is empty."));
    assert.ok(systemOf(again.bookkeeper.requests[0]).includes(`"id":"${handle}","name":"Osbert Lyle"`) || systemOf(again.bookkeeper.requests[0]).includes(`Osbert Lyle (${handle}`),
      "the same handle on the next turn (kept in the record)");
  } finally { await c.f.db.close(); }
});

test("situational tools (P5): the bookkeeper has combat only when a fight is on or the writer starts one", { timeout: 240_000 }, async () => {
  const c = await loopCampaign({ language: "en" });
  try {
    await withDiet(c, { dietPage: "P5" });
    const calm = await split(c, "I sit by the fire.", said("The fire burns low."));
    assert.ok(!toolNames(calm.bookkeeper.requests[0]).includes("combat"));
    assert.ok(!toolNames(calm.writer.requests[0]).includes("dungeon") && !toolNames(calm.writer.requests[0]).includes("loot"), "no dungeon without a level, no loot without a ledger");
    const fight = await split(c, "I draw on the bandit.", said("The bandit attacks; you meet his blade.", "combat — the bandit attacks"));
    assert.ok(toolNames(fight.bookkeeper.requests[0]).includes("combat"), "the writer's fight brings the tool");
  } finally { await c.f.db.close(); }
});

// The page rule (docs/CLOUD.md; the head of context.ts): the campaign block's mass on P6 is pinned — a stage that adds to it
// says so (the number here moves with it), one that does not keeps it within ±500 tokens.
export const P6_CAMPAIGN_BLOCK_TOKENS = 7677;
test("the page rule: the campaign block of the P6 page holds its mass (±500 tokens)", { timeout: 240_000 }, async () => {
  const c = await loopCampaign({ language: "en" });
  try {
    await withDiet(c, { dietPage: "P6" });
    const turn = await split(c, "I look around.", said("The yard is quiet."));
    const campaign = turn.writer.requests[0].system.filter((block) => block.cache && block.ttl === "1h").slice(0, 2).reduce((sum, block) => sum + estimateTokens(block.text), 0);
    assert.ok(Math.abs(campaign - P6_CAMPAIGN_BLOCK_TOKENS) <= 500, `the campaign block is ${campaign} tokens; pinned ${P6_CAMPAIGN_BLOCK_TOKENS} ± 500`);
  } finally { await c.f.db.close(); }
});
