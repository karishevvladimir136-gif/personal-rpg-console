// TWO_HANDS_1: a $0 synthetic campaign for the surface's headless checks on the local sandbox (docs/SANDBOX.md) — a
// world and a campaign made over HTTP the way the browser makes them, then ENGINE_2D_3A's synthetic coast («the
// Saltreach»: its places, the parents inside the two settlements, the atlas spots, the region prep with five routes,
// two scene sheets) copied into it with new ids, straight into the sandbox's own disposable database. No model, no
// picture, no key: the sandbox may run on the stand-in DM. Never the owner's database: it reads the sandbox's DB_URL only.
//   node --experimental-transform-types scripts/engine/two-hands-1-seed.mjs [--at <place>] [--sheets pinewood,watch]
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { COAST_IDS, coastPlacements, coastPrep, coastSheet, coastSnapshot } from "../../src/lib/ui/preview/coast-fixture.ts";

const base = `http://127.0.0.1:${process.env.RPG_SANDBOX_APP_PORT || 3100}`;
const env = Object.fromEntries(readFileSync(".sandbox/.env.sandbox", "utf8").split("\n").filter(Boolean).map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]));
assert.match(env.DB_URL ?? "", /^postgresql:\/\/postgres:postgres@127\.0\.0\.1:44322\//, "only the local sandbox database");
const flag = (name, fallback) => { const at = process.argv.indexOf(name); return at >= 0 ? process.argv[at + 1] : fallback; };
const jar = new Map();
async function request(path, payload) {
  const headers = { cookie: [...jar].map(([name, value]) => `${name}=${value}`).join("; ") };
  if (payload !== undefined) Object.assign(headers, { "content-type": "application/json", origin: base });
  const response = await fetch(base + path, { method: payload === undefined ? "GET" : "POST", headers, body: payload === undefined ? undefined : JSON.stringify(payload), redirect: "manual" });
  for (const cookie of response.headers.getSetCookie()) {
    const pair = cookie.split(";")[0], split = pair.indexOf("=");
    if (pair.slice(split + 1)) jar.set(pair.slice(0, split), pair.slice(split + 1)); else jar.delete(pair.slice(0, split));
  }
  const text = await response.text();
  assert.equal(response.status, 200, `${path}: HTTP ${response.status} ${text.slice(0, 300)}`);
  return JSON.parse(text);
}
const sql = (text) => { const done = spawnSync("psql", [env.DB_URL, "-v", "ON_ERROR_STOP=1", "-Atq", "-c", text], { encoding: "utf8" }); if (done.status !== 0) throw new Error(done.stderr); return done.stdout.trim(); };
const lit = (value) => `$j$${JSON.stringify(value)}$j$::jsonb`;
const text = (value) => `$t$${value}$t$`;

await request("/campaigns").catch(() => {});
const stamp = new Date().toISOString().slice(0, 16);
const { world } = await request("/api/worlds", { action: "world_create", input: { requestId: randomUUID(), title: `Saltreach surface check ${stamp}`,
  premise: "A cold coast of harbour towns, pine hills and smugglers' coves. Entirely invented for the surface check.", packVersionIds: [] } });
const created = await request("/api/worlds", { action: "new_campaign", input: { requestId: randomUUID(), worldId: world.id, worldVersion: world.version,
  title: `Saltreach surface check ${stamp}`, language: "en", heroName: "Tamsin", template: "console-basic-fighter-level1-v1" } });
const campaignId = created.campaignId;

// New ids for the fixture's places; the fixture's parent links, spots, prep and sheets follow them.
const fixture = coastSnapshot("en");
const ids = new Map(fixture.locations.map((row) => [row.id, randomUUID()]));
const swap = (value) => JSON.parse(JSON.stringify(value).replace(/7c7c7c7c-0000-4000-8000-\d{12}/g, (old) => ids.get(old) ?? old));
for (const row of fixture.locations) {
  const detail = row.detail?.parentId ? { parentId: ids.get(row.detail.parentId) } : {};
  sql(`insert into public.rpg_locations(id,campaign_id,name,description,status,revision,detail) values('${ids.get(row.id)}','${campaignId}',${text(row.name)},${text(`${row.name}: a place of the Saltreach coast.`)},'${row.status}',1,${lit(detail)})`);
}
for (const row of coastPlacements())
  sql(`insert into public.rpg_map_placements(campaign_id,location_id,level,parent_location_id,x,y,revision,last_request_id) values('${campaignId}','${ids.get(row.location_id)}','${row.level}',${row.parent_location_id ? `'${ids.get(row.parent_location_id)}'` : "null"},${row.x},${row.y},1,'${randomUUID()}')`);
const anchor = ids.get(COAST_IDS.anchor);
sql(`insert into rpg_private.live2d_region_maps(campaign_id,anchor_key,anchor_id,status,prep,prep_revision) values('${campaignId}','${anchor}','${anchor}','ready',${lit(swap(coastPrep("en")))},1)`);
const sheets = flag("--sheets", "pinewood,watch").split(",").filter(Boolean);
for (const place of sheets) {
  const sheet = swap(coastSheet(place, "en"));
  sheet.people = sheet.people.map((row) => ({ ...row, entityId: null }));
  sql(`insert into rpg_private.live2d_scenes(campaign_id,location_id,revision,sheet,status) values('${campaignId}','${ids.get(COAST_IDS[place])}',1,${lit(sheet)},'draft')`);
}
const at = ids.get(COAST_IDS[flag("--at", "pinewood")]);
sql(`update public.rpg_public_state set current_location_id='${at}', revision=revision+1, updated_at=now() where campaign_id='${campaignId}'`);
const memo = { campaignId, places: Object.fromEntries(Object.entries(COAST_IDS).filter(([, old]) => ids.has(old)).map(([key, old]) => [key, ids.get(old)])), at, sheets };
writeFileSync(".sandbox/two-hands-1-seed.json", JSON.stringify(memo, null, 1));
console.log(JSON.stringify({ campaignId, at, sheets }));
