// FIX_FROM_FLAGS_1 Part 4 (flag 4): the pictures' start, on the sandbox app (the stand-in DM; no picture key, so every
// picture the batch queues fails at «not configured» — $0; what is checked is who asks, when, and what the screen offers).
//   1. a campaign made through the API (`campaign.create`, not the wizard) starts with the autopilot on;
//   2. the synthetic campaign (several committed turns, its starting set undrawn): the first open of the game screen asks
//      the server for the opening batch (`pictures.opening`) — it was gated on «no committed turn»;
//   3. with the autopilot off, the Inventory and Character pages show «Draw the starting set · N pictures · $x».
//   node scripts/fix-from-flags-1/pictures-check.mjs
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const port = Number(process.env.RPG_SANDBOX_APP_PORT || 3100);
if (port === 3000) throw new Error("Never the owner's app on :3000.");
const base = `http://127.0.0.1:${port}`;
const out = "docs/runs/fix-from-flags-1";
const { campaignId } = JSON.parse(readFileSync(`${out}/campaign.json`, "utf8"));
const results = {};
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(`${base}/campaigns`, { waitUntil: "load" });
const call = (url, body) => page.evaluate(async ([u, b]) => { const r = await fetch(u, b ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) } : undefined); return { status: r.status, body: await r.json().catch(() => null) }; }, [url, body]);
const board = async (id) => (await call(`/api/visual-frame?campaignId=${id}&action=pictures`)).body;
const saveSettings = (id, settings, autopilot) => call("/api/visual-frame", { action: "pictures.settings", campaignId: id, input: { frames: settings.frames, quality: settings.quality, dailyCap: settings.dailyCap,
  autopilot, models: settings.models, director: settings.director, expectedRevision: settings.revision } });

// 1. a campaign made through the API
const made = await call("/api/mutations", { requestId: randomUUID(), operation: "campaign.create", expectedRevision: 0, payload: { title: "API-made check (synthetic)", subtitle: "", language: "en" } });
const apiId = made.body?.campaign_id ?? made.body?.id;
results.apiCampaign = { status: made.status, id: apiId };
const apiBoard = apiId ? await board(apiId) : null;
results.apiCampaign.autopilot = apiBoard?.settings?.autopilot ?? apiBoard?.board?.settings?.autopilot ?? apiBoard;
console.log("1. API-made campaign:", JSON.stringify(results.apiCampaign).slice(0, 400));

// 2. the synthetic campaign: the autopilot on, then the first open of the game screen
const before = await board(campaignId);
const settings = before?.settings ?? before?.board?.settings;
results.synthetic = { committedTurns: null, autopilotBefore: settings?.autopilot?.enabled ?? null };
if (settings && !settings.autopilot.enabled) await saveSettings(campaignId, settings, { ...settings.autopilot, enabled: true });
const play = (await call(`/api/campaigns/${campaignId}/play`)).body;
results.synthetic.committedTurns = (play?.turns ?? []).filter((turn) => turn.mode === "game" && turn.status === "committed").length;
const asks = [];
page.on("request", (request) => { if (request.url().includes("/api/visual-frame") && request.method() === "POST") { let body = null; try { body = request.postDataJSON(); } catch { body = null; } if (body?.action === "pictures.opening") asks.push({ at: Date.now(), body }); } });
page.on("response", async (response) => { if (response.url().includes("/api/visual-frame") && response.request().method() === "POST") { let body = null; try { body = response.request().postDataJSON(); } catch { body = null; } if (body?.action === "pictures.opening") results.synthetic.answer = await response.json().catch(() => null); } });
await page.evaluate((key) => window.localStorage.setItem(key, "story"), `rpg-surface-layout-v1:${campaignId}`);
await page.goto(`${base}/campaigns/${campaignId}/game`, { waitUntil: "networkidle" });
await page.waitForTimeout(5000);
results.synthetic.openingAsks = asks.length;
results.synthetic.batchLine = await page.locator('[data-testid="opening-batch"]').count();
console.log("2. synthetic campaign:", JSON.stringify(results.synthetic).slice(0, 500));

// 3. the autopilot off: the button on Inventory and Character
const now = (await board(campaignId))?.settings ?? (await board(campaignId))?.board?.settings;
if (now) await saveSettings(campaignId, now, { ...now.autopilot, enabled: false });
for (const screen of ["inventory", "character"]) {
  await page.goto(`${base}/campaigns/${campaignId}/${screen}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(2500);
  const button = page.locator('[data-testid="starting-set"] button');
  results[screen] = { shown: await button.count(), text: (await button.count()) ? await button.first().innerText() : null };
  await page.screenshot({ path: `${out}/f4-${screen}-button-after.jpg`, type: "jpeg", quality: 82 });
  console.log(`3. ${screen}:`, JSON.stringify(results[screen]));
}
// the autopilot back as it was
const last = (await board(campaignId))?.settings ?? (await board(campaignId))?.board?.settings;
if (last && results.synthetic.autopilotBefore !== null) await saveSettings(campaignId, last, { ...last.autopilot, enabled: results.synthetic.autopilotBefore });
writeFileSync(`${out}/pictures-check.json`, JSON.stringify(results, null, 1));
await browser.close();
