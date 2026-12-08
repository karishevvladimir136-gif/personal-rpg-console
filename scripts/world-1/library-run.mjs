// WORLD_1 Part 2 item 4, on the running app: the synthetic five-file world (tests/fixtures/world-1, the invented
// «Orrowen») through the World Library's own API on the local sandbox (docs/SANDBOX.md) — five sources, the compile
// job step by step, the pack approved — then a world and a campaign made with that pack, «Build the world», and what
// landed: the sheet's public projection, the canon digest, the DM's pages. $0 on the stand-in DM; never the owner's
// database (it reads the sandbox's DB_URL only) and never port 3000.
//   node scripts/world-1/library-run.mjs [--out docs/runs/world-1/library-run.json]
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const base = `http://127.0.0.1:${process.env.RPG_SANDBOX_APP_PORT || 3100}`;
assert.ok(!base.endsWith(":3000"), "never the owner's app");
const env = Object.fromEntries(readFileSync(".sandbox/.env.sandbox", "utf8").split("\n").filter(Boolean).map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]));
assert.match(env.DB_URL ?? "", /^postgresql:\/\/postgres:postgres@127\.0\.0\.1:44322\//, "only the local sandbox database");
const flag = (name, fallback) => { const at = process.argv.indexOf(name); return at >= 0 ? process.argv[at + 1] : fallback; };
const jar = new Map();
async function request(path, payload, okStatus = [200]) {
  const headers = { cookie: [...jar].map(([name, value]) => `${name}=${value}`).join("; ") };
  if (payload !== undefined) Object.assign(headers, { "content-type": "application/json", origin: base });
  const response = await fetch(base + path, { method: payload === undefined ? "GET" : "POST", headers, body: payload === undefined ? undefined : JSON.stringify(payload), redirect: "manual" });
  for (const cookie of response.headers.getSetCookie()) {
    const pair = cookie.split(";")[0], split = pair.indexOf("=");
    if (pair.slice(split + 1)) jar.set(pair.slice(0, split), pair.slice(split + 1)); else jar.delete(pair.slice(0, split));
  }
  const text = await response.text();
  assert.ok(okStatus.includes(response.status), `${path}: HTTP ${response.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}
const sql = (text) => { const done = spawnSync("psql", [env.DB_URL, "-v", "ON_ERROR_STOP=1", "-Atq", "-c", text], { encoding: "utf8" }); if (done.status !== 0) throw new Error(done.stderr); return done.stdout.trim(); };
const library = (payload) => request("/api/world-library", payload);
const report = { steps: [] };
const step = (name, data) => { report.steps.push({ name, ...data }); console.log(`${name}: ${JSON.stringify(data)}`); };

await request("/campaigns", undefined, [200, 307, 302]).catch(() => {});

// 1. the five files as sources
const dir = new URL("../../tests/fixtures/world-1/", import.meta.url);
const files = readdirSync(dir).filter((name) => /^\d\d_.*\.md$/.test(name)).sort();
const sources = [];
for (const name of files)
  sources.push(await library({ action: "source.save", operationId: randomUUID(), sourceId: null, expectedVersionId: null, title: `Orrowen ${name.replace(/\.md$/, "")} ${Date.now()}`, format: "md",
    text: readFileSync(new URL(name, dir), "utf8"), author: "WORLD_1 fixture", visibility: "private", knowledge: "source" }));
step("sources saved", { count: sources.length });

// 2. the compile job, one state a step
let job = await library({ action: "compiler.start", operationId: randomUUID(), sourcePriority: sources.map((row) => row.versionId), maxUnits: 480 });
const stateOf = async () => (await request("/api/world-library")).jobs.find((row) => row.id === job.id)?.status ?? null;
const states = [await stateOf()];
for (let n = 0; n < 4; n++) { job = await library({ action: "compiler.step", operationId: randomUUID(), expectedVersionId: job.versionId }); states.push(await stateOf()); }
step("compile job", { states });

// 3. the draft pack
const index = await request("/api/world-library");
const draftRow = [...index.packs].reverse().find((row) => row.status === "draft") ?? index.packs[index.packs.length - 1];
const jobRow = index.jobs.find((row) => row.id === job.id);
const packVersionId = jobRow?.packVersionId ?? jobRow?.draftPackVersionId ?? draftRow.versionId;
const pack = await request(`/api/world-library?kind=pack&versionId=${packVersionId}`);
const capitals = pack.body.claims.filter((row) => row.predicate === "capital" && /Hallowmere|Greyhaven/.test(row.text));
const conflict = pack.body.contradictions.find((row) => capitals.every((claim) => row.claimIds.includes(claim.id)));
step("draft pack", { status: pack.body.status, entities: pack.body.entities.length, claims: pack.body.claims.length, coverage: pack.body.coverage.map((row) => row.status), contradictions: pack.body.contradictions.length,
  capitalConflict: conflict ? conflict.status : "missing" });

// 4. approved by the owner (the conflict reviewed, left unresolved on purpose)
const approved = await library({ action: "pack.approve", operationId: randomUUID(), expectedVersionId: pack.versionId, reviewedConflictIds: pack.body.contradictions.map((row) => row.id),
  reviewedUnknownIds: pack.body.unknowns.map((row) => row.id), acknowledgeCoverage: true, canonClaimIds: [] });
const approvedPack = await request(`/api/world-library?kind=pack&versionId=${approved.versionId}`);
step("pack approved", { status: approvedPack.body.status, jobAfter: await stateOf() });

// 5. a world with that pack, and a campaign in it
const stamp = new Date().toISOString().slice(0, 19);
const { world } = await request("/api/worlds", { action: "world_create", input: { requestId: randomUUID(), title: `Orrowen ${stamp}`,
  premise: "Orrowen: four realms around a cold inner sea, lamp-keepers and salt traders. Entirely invented for the WORLD_1 check.", packVersionIds: [approved.versionId] } });
const created = await request("/api/worlds", { action: "new_campaign", input: { requestId: randomUUID(), worldId: world.id, worldVersion: world.version,
  title: `Orrowen ${stamp}`, language: "en", heroName: "Tamsin", template: "console-basic-fighter-level1-v1" } });
const campaignId = created.campaignId;
const packs = await request(`/api/campaigns/${campaignId}/packs`);
step("campaign", { campaignId, boundPacks: packs.pins.length });

// 6. «Build the world» and the wait
const started = Date.now();
const begun = await request(`/api/campaigns/${campaignId}/world`, { action: "build" });
let view = null;
for (let n = 0; n < 120; n++) {
  view = await request(`/api/campaigns/${campaignId}/world`);
  if (view.status !== "building") break;
  await new Promise((done) => setTimeout(done, 1000));
}
step("build", { begun: begun.status, status: view.status, seconds: Math.round((Date.now() - started) / 100) / 10, model: view.job.model, standIn: view.job.standIn, error: view.job.error, issues: view.job.issues });
assert.equal(view.status, "ready");
const sheet = view.world;
step("sheet", { name: sheet.name, source: sheet.source, realms: sheet.realms.map((row) => `${row.name} — ${row.capital} (${row.origin})`), places: sheet.places.length,
  packPlaces: sheet.places.filter((row) => row.origin === "pack").map((row) => row.name), rivers: sheet.rivers.map((row) => row.name), disputes: sheet.disputes });

// 7. what the DM got: the digest as a canon document, the pages as private facts (sizes only; the pages are the DM's)
const digest = sql(`select d.title || ' | ' || length(d.body) from public.rpg_documents d where d.campaign_id='${campaignId}' and d.status='canon' and (d.title like 'The world:%' or d.title like 'Мир:%')`);
const facts = sql(`select string_agg(key, ',' order by key) from (select jsonb_object_keys(coalesce(contents->'fact','{}'::jsonb)) key from rpg_private.dm_state where campaign_id='${campaignId}') k where key like 'world\\_%'`);
step("dm", { digestDocument: digest, pages: facts });
report.campaignId = campaignId;
if (flag("--out", null)) writeFileSync(flag("--out", null), `${JSON.stringify(report, null, 1)}\n`);
