// WORLD_1 Part 2 (docs/stages/WORLD_1.md): the world sheet — checked for consistency only, never for taste; built by
// asking the DM model and asking again with what does not hold; a digest of at most 400 tokens for the DM and a page
// a realm by tool; the public projection without the DM's side; the store's invariants (migration 202612101401).
// Scripted models and disposable PGlite databases only; nothing paid.
import test from "node:test";
import assert from "node:assert/strict";
import { assembleSheet, sheetIssues, NOTHING_FIXED } from "../src/lib/world/assemble.ts";
import { buildWorldSheet } from "../src/lib/world/build.ts";
import { pageFactValue, WORLD_DIGEST_TOKENS, worldDigest, worldPage, worldPages } from "../src/lib/world/digest.ts";
import { readDraftReply, squareRows, worldBuildRequest } from "../src/lib/world/prompt.ts";
import { publicWorld, worldLinks } from "../src/lib/world/sheet-public.ts";
import { DRAFT_GRID, WORLD_GRID, isWater, realmAt, terrainAt } from "../src/lib/world/sheet.ts";
import { placementCell } from "../src/lib/world/source.ts";
import { syntheticDraft, syntheticSheet } from "../src/lib/world/synthetic.ts";
import { estimateTokens } from "../src/lib/gameplay/dm-loop/tokens.ts";
import { dmLoopTools } from "../src/lib/gameplay/dm-loop/tools.ts";
import { workOf } from "../src/lib/gameplay/dm-loop/contracts.ts";
import { worldPublication } from "../src/lib/world/server/publication.ts";
import { fixture, world } from "./phase35-storage-fixture.mjs";

const OPTIONS = { language: "en", seed: "t", source: { kind: "words", packVersionIds: [], model: null } };
const clone = (value) => structuredClone(value);
/** A draft that holds (the stand-in's), found by trying seeds the way syntheticSheet does. */
function goodDraft(seed = "ok") {
  for (let i = 0; i < 24; i++) {
    const draft = syntheticDraft(i ? `${seed}#${i}` : seed, { partyPlace: "Dunmere Ford", partyRegion: "The Ford Country" });
    if (assembleSheet(draft, OPTIONS).sheet) return draft;
  }
  throw new Error("no stand-in draft holds");
}
const codes = (result) => result.issues.map((issue) => issue.code);

test("a draft that holds becomes a 96 × 54 sheet: capitals on land in their own realms, rivers downhill to water, the party inside a realm", () => {
  const { sheet, issues } = assembleSheet(goodDraft(), OPTIONS);
  assert.deepEqual(issues, []);
  assert.deepEqual([sheet.grid.cols, sheet.grid.rows, sheet.grid.terrain.length, sheet.grid.terrain[0].length], [WORLD_GRID.cols, WORLD_GRID.rows, 54, 96]);
  assert.ok(sheet.realms.length >= 3 && sheet.realms.length <= 7);
  for (const realm of sheet.realms) {
    const capital = sheet.places.find((place) => place.name === realm.capital);
    assert.ok(capital && capital.kind === "capital", `${realm.name} has its capital on the sheet`);
    assert.ok(!isWater(terrainAt(sheet.grid, capital.cell)), `${capital.name} stands on land`);
    assert.equal(realmAt(sheet.grid, capital.cell), realm.id, `${capital.name} stands in ${realm.name}`);
  }
  assert.equal(realmAt(sheet.grid, sheet.party.cell), sheet.party.realmId);
  assert.ok(sheet.rivers.length >= 1);
  assert.deepEqual(sheetIssues(sheet), [], "the stored sheet passes the same rules read back");
  assert.equal(sheet.legends.length, 3);
});

test("consistency only: each contradiction is named back, one issue a point — and nothing about taste is ever checked", () => {
  const base = goodDraft();
  // a capital far out at sea
  let draft = clone(base);
  const capital = draft.places.find((place) => place.name === draft.realms[0].capital);
  const sea = (() => { for (let r = 0; r < DRAFT_GRID.rows; r++) for (let c = 0; c < DRAFT_GRID.cols; c++) {
    let open = true;
    for (let dr = -3; dr <= 3 && open; dr++) for (let dc = -3; dc <= 3 && open; dc++) if ((draft.terrain[r + dr]?.[c + dc] ?? "~") !== "~") open = false;
    if (open) return [c, r];
  } throw new Error("no open sea"); })();
  capital.at = sea;
  assert.ok(codes(assembleSheet(draft, OPTIONS)).includes("place.water"), "a capital on open water");
  // a realm whose capital is not on the sheet
  draft = clone(base); draft.realms[1].capital = "Nowhere";
  assert.ok(codes(assembleSheet(draft, OPTIONS)).includes("capital.missing"));
  // a capital deep inside another realm
  draft = clone(base);
  const other = draft.places.find((place) => place.name === draft.realms[1].capital);
  draft.places.find((place) => place.name === draft.realms[0].capital).at = [other.at[0], other.at[1]];
  // …two realms' capitals on one cell: the first stands in the second's land with none of its own within three cells
  const moved = assembleSheet(draft, OPTIONS);
  assert.ok(moved.sheet === null ? codes(moved).includes("capital.realm") : moved.sheet.settled.some((line) => /moved into it/.test(line)), "a misplaced capital is an issue, or — a step from the border — moved home and said so");
  // a river that climbs: from the coast up to a mountain cell
  draft = clone(base);
  const peak = (() => { for (let r = 0; r < DRAFT_GRID.rows; r++) { const c = draft.terrain[r].indexOf("^"); if (c >= 0) return [c, r]; } throw new Error("no mountain"); })();
  const lowland = (() => { for (let r = 0; r < DRAFT_GRID.rows; r++) { const c = draft.terrain[r].indexOf("."); if (c >= 0) return [c, r]; } throw new Error("no plain"); })();
  draft.rivers = [{ name: "The Backward", course: [lowland, peak] }];
  const uphill = assembleSheet(draft, OPTIONS);
  assert.ok(uphill.issues.some((issue) => issue.code.startsWith("river.")), `a river uphill: ${codes(uphill)}`);
  // the last round leaves such a river off and says so, rather than asking a fourth time
  const lenient = assembleSheet(draft, { ...OPTIONS, lenient: true });
  assert.ok(lenient.sheet, `lenient: ${codes(lenient)}`);
  assert.equal(lenient.sheet.rivers.length, 0);
  assert.ok(lenient.sheet.settled.some((line) => /The Backward/.test(line) && /left off the sheet/.test(line)));
  // …but never a river the owner's sources name
  const fixedRiver = assembleSheet(draft, { ...OPTIONS, lenient: true, fixed: { ...NOTHING_FIXED, rivers: ["The Backward"] } });
  assert.equal(fixedRiver.sheet, null);
  // the party's region outside every realm
  draft = clone(base);
  const wild = (() => { for (let r = 0; r < DRAFT_GRID.rows; r++) for (let c = 0; c < DRAFT_GRID.cols; c++) {
    let far = draft.terrain[r][c] !== "~" && draft.terrain[r][c] !== "o";
    for (let dr = -2; dr <= 2 && far; dr++) for (let dc = -2; dc <= 2 && far; dc++) if ((draft.realmMap[r + dr]?.[c + dc] ?? ".") !== ".") far = false;
    if (far) return [c, r];
  } return null; })();
  if (wild) { draft.party.at = wild; assert.ok(codes(assembleSheet(draft, OPTIONS)).includes("party.realm"), "the party on unclaimed land"); }
  // a map with a row missing
  draft = clone(base); draft.terrain = draft.terrain.slice(0, 20);
  assert.ok(codes(assembleSheet(draft, OPTIONS)).includes("terrain.rows"));
  // two legends where three are asked
  draft = clone(base); draft.legends = draft.legends.slice(0, 2);
  assert.ok(codes(assembleSheet(draft, OPTIONS)).includes("legends"));
  // the owner's map has the region elsewhere: a placed region keeps its spot
  draft = clone(base);
  const far = { c: (draft.party.at[0] + 20) % DRAFT_GRID.cols, r: draft.party.at[1] };
  assert.ok(codes(assembleSheet(draft, { ...OPTIONS, fixed: { ...NOTHING_FIXED, partyAt: far } })).includes("party.placed"));
  assert.deepEqual(codes(assembleSheet(draft, { ...OPTIONS, fixed: { ...NOTHING_FIXED, partyAt: { c: draft.party.at[0], r: draft.party.at[1] } } })), []);
  // taste is not the server's business: a realm of one word and a capital named «X» pass
  draft = clone(base);
  const old = draft.realms[0].capital;
  draft.realms[0].capital = "X"; draft.places.find((place) => place.name === old).name = "X"; draft.roads = draft.roads.map((road) => ({ ...road, from: road.from === old ? "X" : road.from, to: road.to === old ? "X" : road.to }));
  draft.realms[0].people = "odd"; draft.summary = "plain";
  assert.deepEqual(codes(assembleSheet(draft, OPTIONS)), []);
});

test("a map a character off is squared, not sent back; more than that is the draft's own fault", () => {
  const draft = goodDraft();
  const short = clone(draft); short.terrain[3] = short.terrain[3].slice(0, 46); short.realmMap[5] = `${short.realmMap[5]}.`;
  const read = readDraftReply(`Here it is:\n\`\`\`json\n${JSON.stringify(short)}\n\`\`\``);
  assert.ok(read && read.mended === 2);
  assert.ok(read.draft.terrain.every((row) => row.length === DRAFT_GRID.cols) && read.draft.realmMap.every((row) => row.length === DRAFT_GRID.cols));
  assert.equal(squareRows(["~~~"], "~", () => true).rows[0].length, 3, "a row far too short is left as it is, for the model to redo");
  assert.equal(readDraftReply("no json here"), null);
  assert.equal(readDraftReply("{\"name\":\"x\"}"), null, "an object without the two maps is not a draft");
});

const reply = (text, cost = 100_000) => ({ text, usage: { inputTokens: 3000, outputTokens: 5000 }, costUsdMicros: cost, model: "claude-opus-5-5", refusal: null });
const SOURCE = { language: "en", campaignTitle: "The Ford Country", canon: [{ title: "The world", body: "A cold northern shore of fishing towns and old forts." }], summary: "The party rests at a ford.", places: [{ name: "Dunmere Ford", status: "visited", description: "A ford and three houses." }],
  party: { place: "Dunmere Ford", region: "The Ford Country" }, packText: "", fixed: NOTHING_FIXED, hidden: "" };

test("the build asks once when the draft holds; asks again with the points that do not; a river that still cannot flow is left off on the last round", async () => {
  const good = goodDraft();
  // 1: holds at once
  const asked = [];
  let result = await buildWorldSheet(async (request) => { asked.push(request); return reply(JSON.stringify(good)); }, SOURCE, OPTIONS);
  assert.ok(result.sheet);
  assert.deepEqual([result.rounds.length, result.costUsdMicros, result.model, result.error], [1, 100_000, "claude-opus-5-5", null]);
  assert.match(asked[0].system, /exactly 27 strings of exactly 48 characters/);
  assert.match(asked[0].system, /Rivers rise in mountains or hills/, "Part 1's conventions of the land are in the request");
  assert.match(asked[0].user, /The party is at «Dunmere Ford», in the region «The Ford Country»/);
  assert.match(asked[0].user, /A cold northern shore/);
  // 2: a contradiction, named back, repaired
  const bad = clone(good); bad.realms[1].capital = "Nowhere";
  const calls = [];
  result = await buildWorldSheet(async (request) => { calls.push(request); return reply(JSON.stringify(calls.length === 1 ? bad : good)); }, SOURCE, OPTIONS);
  assert.ok(result.sheet);
  assert.equal(result.rounds.length, 2);
  assert.deepEqual(result.rounds[0].issues, ["capital.missing"]);
  assert.match(calls[1].user, /names the capital «Nowhere», but no place of that name is on the sheet/);
  assert.match(calls[1].user, /Correct exactly these points and change nothing else/);
  assert.equal(result.costUsdMicros, 200_000);
  // 3: prose instead of JSON, then the draft
  let n = 0;
  result = await buildWorldSheet(async () => reply(++n === 1 ? "I would be glad to." : JSON.stringify(good)), SOURCE, OPTIONS);
  assert.ok(result.sheet);
  assert.deepEqual(result.rounds.map((round) => round.error), ["unparsable", null]);
  // 3b: a reply cut at the output limit is said to be cut, and asked again
  n = 0;
  const cutCalls = [];
  result = await buildWorldSheet(async (request) => { cutCalls.push(request); return ++n === 1 ? { ...reply(JSON.stringify(good).slice(0, 900)), cut: true } : reply(JSON.stringify(good)); }, SOURCE, OPTIONS);
  assert.ok(result.sheet);
  assert.deepEqual(result.rounds.map((round) => round.error), ["cut", null]);
  assert.match(cutCalls[1].user, /cut off before the JSON ended/);
  // 4: never holds: three rounds, no sheet, the reasons kept
  n = 0;
  result = await buildWorldSheet(async () => { n++; return reply(JSON.stringify(bad)); }, SOURCE, OPTIONS);
  assert.deepEqual([result.sheet, n, result.error, result.issues.map((issue) => issue.code)], [null, 3, "inconsistent", ["capital.missing"]]);
  // 5: a refusal ends it; a thrown call ends it; neither throws
  result = await buildWorldSheet(async () => ({ ...reply(""), refusal: "refusal: unknown" }), SOURCE, OPTIONS);
  assert.deepEqual([result.sheet, result.rounds.length, result.error], [null, 1, "refusal: unknown"]);
  result = await buildWorldSheet(async () => { throw new Error("HTTP 503"); }, SOURCE, OPTIONS);
  assert.deepEqual([result.sheet, result.error], [null, "HTTP 503"]);
  // 6: the budget stops the asking
  n = 0;
  result = await buildWorldSheet(async () => { n++; return reply(JSON.stringify(bad), 900_000); }, SOURCE, OPTIONS, { budgetUsdMicros: 1_500_000 });
  assert.deepEqual([n, result.error], [2, "budget"]);
});

test("the owner's sources in the request: their names are listed as fixed, and a disagreement is handed over as the owner's question", () => {
  const request = worldBuildRequest({ ...SOURCE, packText: "Kestrelmark (realm): capital: Hallowmere",
    fixed: { ...NOTHING_FIXED, realms: [{ name: "Kestrelmark", capital: "Hallowmere" }], rivers: ["the Senn"], partyAt: { c: 12, r: 9 },
      disputes: [{ subject: "Kestrelmark", field: "capital", used: "Hallowmere", others: ["Greyhaven"], contradictionId: "c1" }] } });
  assert.match(request.user, /- realm «Kestrelmark», capital «Hallowmere»/);
  assert.match(request.user, /- river «the Senn»/);
  assert.match(request.user, /The sources disagree in 1 place\(s\)[\s\S]*«Hallowmere» \(also said: «Greyhaven»\)/);
  assert.match(request.user, /The owner's map places this region at cell \[12, 9\]/);
  assert.deepEqual(placementCell({ x: 0, y: 0 }), { c: 0, r: 0 });
  assert.deepEqual(placementCell({ x: 1, y: 1 }), { c: DRAFT_GRID.cols - 1, r: DRAFT_GRID.rows - 1 });
  assert.equal(placementCell({ x: null, y: 0.5 }), null);
});

test("the digest: at most 400 tokens on every world (thirty seeds, both languages), the party's realm in it, never the whole sheet", () => {
  for (let i = 0; i < 30; i++) {
    const sheet = syntheticSheet(`digest-${i}`, { language: i % 2 ? "ru" : "en" });
    const digest = worldDigest(sheet);
    assert.ok(digest.tokens <= WORLD_DIGEST_TOKENS, `seed ${i}: ${digest.tokens} tokens`);
    assert.equal(digest.tokens, estimateTokens(digest.text));
    const home = sheet.realms.find((realm) => realm.id === sheet.party.realmId);
    assert.ok(digest.text.includes(home.name) && digest.text.includes(home.capital), `seed ${i}: the party's realm and its capital`);
    for (const realm of sheet.realms) assert.ok(!digest.text.includes(realm.fears), `seed ${i}: what a realm fears stays on its page`);
    assert.ok(!digest.text.includes(sheet.grid.terrain[20]), "no map rows");
    assert.ok(digest.text.length < JSON.stringify(sheet).length / 8);
  }
});

test("a realm's page by tool: found by the realm's name or its capital's, whole; an unknown name returns what can be asked", () => {
  const sheet = syntheticSheet("pages");
  const pages = worldPages(sheet);
  assert.deepEqual(pages.map((page) => page.key), ["world_overview", ...sheet.realms.map((realm) => `world_realm_${realm.id.toLowerCase()}`)]);
  const facts = Object.fromEntries(pages.map((page) => [page.key, pageFactValue(page)]));
  facts.some_other_note = "not a page";
  const realm = sheet.realms[1];
  const byRealm = worldPage(facts, realm.name), byCapital = worldPage(facts, realm.capital.toUpperCase());
  assert.ok(byRealm.found && byCapital.found);
  assert.equal(byRealm.page, byCapital.page);
  assert.ok(byRealm.page.includes(realm.fears) && byRealm.page.includes(realm.people), "the page carries the DM's side");
  assert.ok(worldPage(facts, "overview").found);
  const missing = worldPage(facts, "Atlantis");
  assert.deepEqual([missing.found, missing.available.length], [false, pages.length]);
  assert.deepEqual(worldPage({}, realm.name), { found: false, title: "", page: "", available: [] });
  // a note kept in the validity envelope is read the same
  assert.ok(worldPage({ world_overview: JSON.stringify({ v: facts.world_overview, since: 0, until: null }) }, "overview").found);
  for (const page of pages) assert.ok(pageFactValue(page).length <= 6000, "a page fits one private fact");
  // the tool itself: read-only, a lookup, in both hands' toolsets
  const tool = dmLoopTools.find((row) => row.name === "world_page");
  assert.ok(tool && /Read-only/.test(tool.description));
  assert.deepEqual(workOf(["world_page"]), ["lookup"]);
});

test("the public projection: no realm's fears, no line of a place only rumoured, roads only between known places; a place the DM has recorded takes the record's state", () => {
  const sheet = syntheticSheet("public");
  const rumoured = sheet.places.find((place) => !place.known);
  assert.ok(rumoured, "the stand-in world has a rumoured site");
  const world = publicWorld(sheet, []);
  const text = JSON.stringify(world);
  for (const realm of sheet.realms) assert.ok(!text.includes(realm.fears));
  assert.equal(world.places.find((place) => place.id === rumoured.id).line, "");
  assert.equal(world.places.find((place) => place.id === rumoured.id).knowledge, "rumoured");
  const shown = new Set(world.places.filter((place) => place.knowledge !== "rumoured").map((place) => place.id));
  assert.ok(world.roads.every((road) => shown.has(road.from) && shown.has(road.to)));
  assert.ok(!("text" in world.legends[0]) && !("text" in world.powers[0]));
  // lazy detail: nothing is written ahead — the place becomes a record only when the DM names it (upsert_place);
  // from then on the mark carries the record's id and state
  const links = worldLinks([{ id: "11111111-1111-4111-8111-111111111111", name: rumoured.name.toUpperCase(), status: "visited" }, { id: "x", name: "Elsewhere", status: "known" }], sheet);
  assert.equal(links.length, 1);
  const linked = publicWorld(sheet, links).places.find((place) => place.id === rumoured.id);
  assert.deepEqual([linked.knowledge, linked.locationId, linked.line], ["visited", "11111111-1111-4111-8111-111111111111", rumoured.line]);
});

const call = (f, cid, action, payload = {}, user = f.owner) =>
  f.one("select public.rpg_world_sheet($1,$2,$3,$4::jsonb) result", [user, cid, action, JSON.stringify(payload)]).then((row) => row.result);
const fails = (promise, code) => assert.rejects(promise, (error) => error.message.includes(code));

test("migration 202612101401: one build in flight, the sheet stored whole, a finished build never changed, a rebuild a new version", async () => {
  const f = await fixture();
  try {
    assert.ok(f.files.includes("202612101401_world_sheet.sql"));
    const w = await world(f);
    const none = await call(f, w.cid, "read");
    assert.deepEqual([none.status, none.version, none.sheet, none.sheetVersion, none.documentId], ["none", 0, null, 0, null]);
    await fails(call(f, w.cid, "read", {}, f.other), "rpg_forbidden");
    await fails(call(f, w.cid, "nothing"), "rpg_validation");
    await fails(call(f, w.cid, "begin", { trigger: "auto", staleSeconds: 900 }), "rpg_validation");
    const begun = await call(f, w.cid, "begin", { trigger: "play", staleSeconds: 900 });
    assert.deepEqual([begun.started, begun.status, begun.version, begun.trigger], [true, "building", 1, "play"]);
    const again = await call(f, w.cid, "begin", { trigger: "owner", staleSeconds: 900 });
    assert.deepEqual([again.started, again.version], [false, 1], "one build in flight");
    const sheet = syntheticSheet("sql");
    const publication = worldPublication(1, sheet, {}, await f.fence(w.cid));
    await fails(call(f, w.cid, "publish", { ...publication, version: 2 }), "rpg_conflict");
    await fails(call(f, w.cid, "publish", { ...publication, sheet: { version: 2 } }), "rpg_validation");
    const saved = await call(f, w.cid, "publish", { ...publication, job: { ms: 1200, costUsdMicros: 0, model: "stand-in" } });
    assert.deepEqual([saved.status, saved.version, saved.sheetVersion, saved.job.ms], ["ready", 1, 1, 1200]);
    assert.deepEqual(saved.sheet, JSON.parse(JSON.stringify(sheet)), "the sheet comes back as stored");
    await fails(call(f, w.cid, "publish", publication), "rpg_conflict");
    await fails(f.one("update rpg_private.world_sheets set job='{}' where campaign_id=$1", [w.cid]), "rpg_conflict");
    await fails(f.one("delete from rpg_private.world_sheets where campaign_id=$1", [w.cid]), "rpg_conflict");
    // the owner's «Build the world»: a new version; while it builds — and if it fails — the earlier sheet stays the sheet
    const second = await call(f, w.cid, "begin", { trigger: "owner", staleSeconds: 900 });
    assert.deepEqual([second.started, second.status, second.version, second.sheetVersion, second.sheet.name], [true, "building", 2, 1, sheet.name]);
    const failed = await call(f, w.cid, "fail", { version: 2, job: { error: "inconsistent", issues: ["a river climbs"] } });
    assert.deepEqual([failed.status, failed.version, failed.sheetVersion, failed.job.error, failed.sheetJob.ms], ["failed", 2, 1, "inconsistent", 1200]);
    // a build that went silent (the server stopped) is closed as failed when the next begins
    await call(f, w.cid, "begin", { trigger: "owner", staleSeconds: 900 });
    await f.one("update rpg_private.world_sheets set started_at=now()-interval '20 minutes' where campaign_id=$1 and version=3", [w.cid]);
    const fourth = await call(f, w.cid, "begin", { trigger: "owner", staleSeconds: 900 });
    assert.deepEqual([fourth.started, fourth.version], [true, 4]);
    assert.deepEqual(await f.query("select version, status, job->>'error' error from rpg_private.world_sheets where campaign_id=$1 order by version", [w.cid]),
      [{ version: 1, status: "ready", error: null }, { version: 2, status: "failed", error: "inconsistent" }, { version: 3, status: "failed", error: "stale" }, { version: 4, status: "building", error: null }]);
  } finally { await f.db.close(); }
});
