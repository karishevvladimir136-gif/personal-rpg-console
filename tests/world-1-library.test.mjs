// WORLD_1 Part 2 item 4: the synthetic five-file world («Orrowen», tests/fixtures/world-1) goes through the EXISTING
// World Library end to end — sources → compiler job → draft pack → the owner's approval — and the world sheet is
// built from that pack: a capital the sources name is on the sheet under the source's name, and a contradiction
// between two sources is shown to the owner, not settled silently.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { authoringFixture, approveInput, id, packSave } from "./wave2-library-fixtures.mjs";
import { packFacts } from "../src/lib/world/pack-facts.ts";
import { syntheticSheet } from "../src/lib/world/synthetic.ts";
import { sheetIssues } from "../src/lib/world/assemble.ts";
import { publicWorld } from "../src/lib/world/sheet-public.ts";
import { worldDigest } from "../src/lib/world/digest.ts";

const dir = new URL("./fixtures/world-1/", import.meta.url);
const files = readdirSync(dir).filter((name) => /^\d\d_.*\.md$/.test(name)).sort();

/** The five files through the Library: save each source, start the compiler, step it to the owner's review. */
export async function compileOrrowen() {
  const f = authoringFixture();
  const sources = [];
  for (const name of files)
    sources.push(await f.service.execute({ action: "source.save", operationId: id(), sourceId: null, expectedVersionId: null, title: name.replace(/\.md$/, ""), format: "md",
      text: readFileSync(new URL(name, dir), "utf8"), author: "WORLD_1 fixture", visibility: "private", knowledge: "source" }));
  let job = await f.service.execute({ action: "compiler.start", operationId: id(), sourcePriority: sources.map((row) => row.versionId), maxUnits: 480 });
  // the service answers each action with the record's ids; the job's state is read from the index, as the screen does
  const stateOf = async () => (await f.service.read()).jobs.find((row) => row.id === job.id).status;
  const states = [await stateOf()];
  for (let step = 0; step < 4; step++) { job = await f.service.execute({ action: "compiler.step", operationId: id(), expectedVersionId: job.versionId }); states.push(await stateOf()); }
  const index = await f.service.read();
  const pack = await f.service.pack(index.packs[0].versionId);
  return { f, sources, job, states, index, pack };
}

test("the five-file world runs through the World Library end to end: five sources, the job's five states, a draft pack with every line covered", async () => {
  assert.equal(files.length, 5);
  const { sources, states, pack, index } = await compileOrrowen();
  assert.equal(sources.length, 5);
  assert.deepEqual(states, ["queued", "extracting", "indexing", "auditing", "awaiting_review"]);
  assert.equal(pack.body.status, "draft");
  assert.equal(pack.body.coverage.length, 5);
  assert.ok(pack.body.coverage.every((row) => row.status === "complete"), "every source fully indexed within the 480-unit budget");
  assert.ok(pack.body.entities.some((row) => row.kind === "location" && row.name === "Hallowmere"));
  assert.equal(pack.body.claims.length, 123, "one claim per source line");
  assert.equal(pack.body.entities.length, 28);
  assert.equal(index.jobs.length, 1);
});

test("the two sources' disagreement over Kestrelmark's capital is a contradiction in the pack — unresolved, for the owner", async () => {
  const { pack } = await compileOrrowen();
  const capitals = pack.body.claims.filter((row) => row.predicate === "capital" && /Hallowmere|Greyhaven/.test(row.text));
  assert.equal(capitals.length, 2);
  const conflict = pack.body.contradictions.find((row) => capitals.every((claim) => row.claimIds.includes(claim.id)));
  assert.ok(conflict, "the compiler found the contradiction");
  assert.equal(conflict.status, "unresolved");
  assert.equal(conflict.resolution, null);
});

// PLAY_4_LANDING_1 item 4a (i): the gap this test found is closed — the approval ends the job «completed».
test("the owner approves the pack (conflicts and unknowns reviewed); the job ends «completed»", async () => {
  const { f, pack, job } = await compileOrrowen();
  const approved = await f.service.execute(approveInput(pack));
  const detail = await f.service.pack(approved.versionId);
  assert.equal(detail.body.status, "approved");
  assert.deepEqual(detail.body.approval.reviewedConflictIds, pack.body.contradictions.map((row) => row.id));
  const after = (await f.service.read()).jobs.find((row) => row.id === job.id);
  assert.equal(after.status, "completed");
});

test("the sheet is built from the pack: the sources' realms and capitals keep their names, marked «pack»; what the model adds is «invented»", async () => {
  const { pack } = await compileOrrowen();
  const facts = packFacts(pack.body);
  assert.deepEqual(facts.fixed.realms.map((row) => row.name), ["Kestrelmark", "Brinehold", "Varrowdeep", "Sundrift"]);
  assert.equal(facts.fixed.realms[0].capital, "Hallowmere", "the higher-priority source's capital is the one drawn meanwhile");
  assert.deepEqual(facts.fixed.rivers, ["the Senn", "the Vey"]);
  assert.ok(facts.fixed.places.some((row) => row.name === "Dunmere Ford" && row.realm === "Kestrelmark"));
  assert.deepEqual(facts.fixed.powers, ["Ysmene the Lamp-Bearer", "Old Marrow"]);
  assert.equal(facts.fixed.legends.length, 3);
  const sheet = syntheticSheet("orrowen", { fixed: { ...facts.fixed, partyAt: null }, partyPlace: "Dunmere Ford", source: { kind: "pack", packVersionIds: [pack.versionId], model: null } });
  assert.deepEqual(sheetIssues(sheet), []);
  const kestrelmark = sheet.realms.find((row) => row.name === "Kestrelmark");
  assert.equal(kestrelmark.origin, "pack");
  assert.equal(kestrelmark.capital, "Hallowmere");
  const capital = sheet.places.find((row) => row.name === "Hallowmere");
  assert.equal(capital.kind, "capital");
  assert.equal(capital.origin, "pack");
  assert.equal(capital.realmId, kestrelmark.id);
  assert.ok(sheet.rivers.every((row) => (["the Senn", "the Vey"].includes(row.name) ? row.origin === "pack" : row.origin === "invented")));
  assert.ok(sheet.places.some((row) => row.origin === "invented"), "the stand-in fills what the pack leaves open and marks it");
});

test("the contradiction reaches the owner on the sheet: a dispute naming both capitals, in the public view and in the DM's digest — never dropped", async () => {
  const { pack } = await compileOrrowen();
  const facts = packFacts(pack.body);
  const dispute = facts.fixed.disputes.find((row) => row.subject === "Kestrelmark" && row.field === "capital");
  assert.ok(dispute);
  assert.equal(dispute.used, "Hallowmere");
  assert.deepEqual(dispute.others, ["Greyhaven"]);
  assert.ok(dispute.contradictionId, "it points at the Library's own contradiction for the owner to resolve there");
  const sheet = syntheticSheet("orrowen", { fixed: { ...facts.fixed, partyAt: null } });
  assert.deepEqual(sheet.disputes, facts.fixed.disputes);
  assert.ok(publicWorld(sheet, []).disputes.some((row) => row.subject === "Kestrelmark" && row.others.includes("Greyhaven")));
  assert.match(worldDigest(sheet).text, /sources disagree/i);
});

test("once the owner resolves it in the Library, the sheet takes the owner's answer and the dispute is gone", async () => {
  const { f, pack } = await compileOrrowen();
  const conflict = pack.body.contradictions.find((row) => row.claimIds.some((claimId) => pack.body.claims.find((claim) => claim.id === claimId)?.predicate === "capital"));
  const saved = await f.service.execute(packSave(pack, { resolutions: pack.body.contradictions.map((row) => ({ id: row.id, resolution: row.id === conflict.id ? "Greyhaven" : row.resolution })) }));
  const detail = await f.service.pack(saved.versionId);
  const facts = packFacts(detail.body);
  assert.equal(facts.fixed.realms.find((row) => row.name === "Kestrelmark").capital, "Greyhaven");
  assert.ok(!facts.fixed.disputes.some((row) => row.subject === "Kestrelmark" && row.field === "capital"));
});
