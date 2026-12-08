// WORLD_1: «Build the world» pressed over HTTP on a sandbox campaign, the wait, and what landed — the job's time, cost
// and model, the public projection of the sheet. This script holds no key and calls no provider: the app's own server
// is the one process that may pay (through its door). Never the owner's app (port 3000 is refused).
//   node scripts/world-1/build-run.mjs <campaignId> [--out file.json] [--no-build]
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";

const base = `http://127.0.0.1:${process.env.RPG_SANDBOX_APP_PORT || 3100}`;
assert.ok(!base.endsWith(":3000"), "never the owner's app");
const campaignId = process.argv[2];
assert.match(campaignId ?? "", /^[0-9a-f-]{36}$/, "a campaign id");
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
  if (path.startsWith("/api/")) assert.equal(response.status, 200, `${path}: HTTP ${response.status} ${text.slice(0, 300)}`);
  return path.startsWith("/api/") ? JSON.parse(text) : null;
}
await request("/campaigns");
const started = Date.now();
if (!process.argv.includes("--no-build")) console.log("build:", JSON.stringify(await request(`/api/campaigns/${campaignId}/world`, { action: "build" })));
let view = null;
for (let n = 0; n < 420; n++) {
  view = await request(`/api/campaigns/${campaignId}/world`);
  if (view.status !== "building") break;
  await new Promise((done) => setTimeout(done, 2000));
}
const world = view.world;
const out = { campaignId, status: view.status, version: view.version, sheetVersion: view.sheetVersion, waitedSeconds: Math.round((Date.now() - started) / 100) / 10, job: view.job, world };
console.log(JSON.stringify({ status: out.status, version: out.version, waitedSeconds: out.waitedSeconds, job: out.job, name: world?.name, source: world?.source,
  realms: world?.realms.map((row) => `${row.name} — ${row.capital} (${row.origin})`), places: world?.places.length, rivers: world?.rivers.map((row) => row.name), roads: world?.roads.length, disputes: world?.disputes.length }, null, 1));
if (flag("--out", null)) writeFileSync(flag("--out", null), `${JSON.stringify(out, null, 1)}\n`);
