// TWO_HANDS_1 Part 1: the surface's headless check on the sandbox (no model call): the game route mounts the surface; the
// scene, the region map, a town map, and (when a fight is on) the battle draw through it with the docked box; a hotspot
// click opens the verbs that fit it and a verb writes the sentence into the box; a map mark writes «We go to …»; the
// «Text only» toggle shows the classic screen and comes back. Desktop and phone screenshots.
// The battle: the sandbox's stand-in DM cannot start a fight, so the check injects ENGINE_2D_0's synthetic ford fight
// (round 1) into the page's own read of the play snapshot — client-side, this page only; nothing is written.
//   node --experimental-transform-types scripts/engine/two-hands-1-check.mjs <campaignId> <outDir>
// MERGE_PLAY_2B: after the injected fight, one fight turn with effects on (the ford's round 2 with the queue the server
// keeps in the encounter's field): drawn → effects begun → a legal cell's click → its sentence in the box.
// MERGE_PLAY_2: screenshots wait up to 120 s (software GL here: the surface's first seconds draw the places' and the maps'
// sketches offscreen; a screenshot in that burst overran Playwright's 30 s default).
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { battlePreview } from "../../src/lib/ui/preview/live2d-battle-fixture.ts";
import { parseCombatant, parseField, parsePlacement } from "../../src/lib/live2d/battle/contracts.ts";
import { turnEffectQueue } from "../../src/lib/live2d/engine/effects.ts";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const [campaignId, outDir] = process.argv.slice(2);
const base = `http://127.0.0.1:${process.env.RPG_SANDBOX_APP_PORT || 3100}`;
mkdirSync(outDir, { recursive: true });
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? "✓" : "✗"} ${name}${detail ? ` — ${detail}` : ""}`); };

const browser = await chromium.launch();
async function run(device) {
  const phone = device === "phone";
  const context = await browser.newContext(phone ? { viewport: { width: 400, height: 860 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 200)));
  const offsite = [];
  page.on("request", (request) => { const url = new URL(request.url()); if (!["127.0.0.1", "localhost"].includes(url.hostname) && !url.protocol.startsWith("data")) offsite.push(url.hostname); });
  await page.goto(`${base}/campaigns`, { waitUntil: "load" });
  await page.evaluate(() => { try { localStorage.removeItem("rpg-surface-text-only-v1"); } catch { /* none */ } });
  await page.goto(`${base}/campaigns/${campaignId}/game`, { waitUntil: "load", timeout: 180000 });
  const surface = page.locator('[data-testid="play-surface"]');
  await surface.waitFor({ timeout: 120000 });
  const drawn = async () => page.waitForFunction(() => { const el = document.querySelector('[data-testid="play-surface"]'); return el && el.getAttribute("data-state-key") && el.getAttribute("data-state-key") === el.getAttribute("data-drawn-key"); }, null, { timeout: 90000 });
  const shot = async (name) => { await page.screenshot({ path: path.join(outDir, `${device}-${name}.png`), timeout: 120000 }); };
  const box = () => page.locator('[data-testid="surface-box"] textarea');
  const picks = async () => JSON.parse(await page.locator('[data-picks]').first().getAttribute("data-picks"));

  await drawn();
  check(`${device}: the game route mounts the surface`, await surface.isVisible(), await surface.getAttribute("data-view"));
  check(`${device}: the box is docked under the picture`, await box().isVisible());
  await shot("1-scene");

  // A hotspot click → the action row → a verb → the sentence in the box.
  if ((await surface.getAttribute("data-view")) === "scene") {
    const list = await picks();
    const canvas = page.locator('[data-picks] canvas').first();
    const bounds = await canvas.boundingBox();
    const thing = list.find((row) => /^I examine|^Осматриваю/.test(row[2])) ?? list[0];
    if (thing && bounds) {
      await page.mouse.move(bounds.x + thing[0], bounds.y + thing[1]);
      await page.waitForTimeout(300);
      await shot("2-hover");
      await page.mouse.click(bounds.x + thing[0], bounds.y + thing[1]);
      const row = page.locator('[data-testid="action-row"]');
      await row.waitFor({ timeout: 5000 }).catch(() => {});
      const verbs = await row.locator("[data-verb]").evaluateAll((rows) => rows.map((el) => el.getAttribute("data-verb")));
      check(`${device}: a hotspot click opens the verbs that fit it`, verbs.length >= 2, verbs.join(" · "));
      await shot("3-action-row");
      const verb = verbs.includes("take") ? "take" : verbs[0];
      await row.locator(`[data-verb="${verb}"]`).click();
      await page.waitForTimeout(600);
      const text = await box().inputValue();
      check(`${device}: the verb writes the sentence into the box`, text.length > 3, JSON.stringify(text));
      await shot("4-sentence");
    }
  }
  // The map: a mark click writes «We go to …».
  await page.locator('[data-view-tab="map"]').click();
  await drawn();
  check(`${device}: the map tab mounts the region or town map`, ["region", "town"].includes(await surface.getAttribute("data-view")), await surface.getAttribute("data-view"));
  await shot("5-map");
  const marks = await picks();
  const canvas = page.locator('[data-picks] canvas').first();
  const bounds = await canvas.boundingBox();
  const mark = marks.find((row) => row[2]) ?? null;
  if (mark && bounds) {
    await page.mouse.click(bounds.x + mark[0], bounds.y + mark[1]);
    await page.waitForTimeout(600);
    const text = await box().inputValue();
    check(`${device}: a mark click writes «We go to …»`, /^We go to|^Идём в/.test(text), JSON.stringify(text));
    await shot("6-mark");
    const open = page.locator("[data-open]");
    if (await open.count()) {
      await open.first().click();
      await drawn();
      check(`${device}: a settlement's map opens from its mark`, (await surface.getAttribute("data-view")) === "town");
      await shot("7-town");
    }
  }
  // Text only, and back.
  await page.locator('[data-testid="surface-toggle"]').first().click();
  // MERGE_PLAY_2: wait for the swap itself (the slider's classic stop), not a fixed 800 ms — on a phone in software GL the
  // main thread is busy with frames and the classic screen came later than that
  await page.waitForFunction(() => !document.querySelector('[data-testid="play-surface"]'), null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(800);
  check(`${device}: «Text only» shows the classic screen`, (await surface.count()) === 0 && (await page.locator('[data-testid="surface-toggle"]').count()) === 1);
  await shot("8-text-only");
  await page.locator('[data-testid="surface-toggle"]').click();
  await surface.waitFor({ timeout: 30000 });
  check(`${device}: the surface comes back`, await surface.isVisible());
  // The drawers.
  await page.locator('[data-drawer-button="journal"]').click();
  await page.waitForTimeout(400);
  check(`${device}: the journal drawer opens`, await page.locator('[data-testid="drawer-journal"]').isVisible());
  await shot("9-journal");
  await page.locator('[data-testid="drawer-journal"] button').first().click();
  // The battle (a synthetic fight injected into this page's play read).
  const fight = battlePreview("ford", 1).play;
  await page.route(/\/api\/campaigns\/[^/]+\/play(\?.*)?$/, async (route) => {
    const response = await route.fetch();
    const play = await response.json();
    const hero = (await page.evaluate(async (id) => (await (await fetch(`/api/campaigns/${id}`)).json()).entities.find((row) => row.kind === "player")?.id ?? null, campaignId));
    const heroRow = fight.participants.find((row) => row.public_name.startsWith("Ярвен") || row.turn_order === 1);
    play.encounters = fight.encounters.map((row) => ({ ...row, campaign_id: campaignId }));
    play.participants = fight.participants.filter((row) => row === heroRow || !row.entity_id || !/tobin|тобин/i.test(row.public_name))
      .map((row) => ({ ...row, campaign_id: campaignId, entity_id: row === heroRow ? hero : null }));
    await route.fulfill({ response, json: play });
  });
  await page.reload({ waitUntil: "load" });
  await surface.waitFor({ timeout: 60000 });
  await page.waitForFunction(() => document.querySelector('[data-testid="play-surface"]')?.getAttribute("data-view") === "battle", null, { timeout: 60000 }).catch(() => {});
  await drawn().catch(() => {});
  check(`${device}: a fight on record mounts the battle with the docked box`, (await surface.getAttribute("data-view")) === "battle" && await box().isVisible(), `${await surface.getAttribute("data-intents")} legal moves`);
  await shot("10-battle");
  await page.unroute(/\/api\/campaigns\/[^/]+\/play(\?.*)?$/);
  // MERGE_PLAY_2B: one fight turn with effects on — the ford's round 2 as the server commits it (EFFECTS_1's bridge over
  // the committed records, kept in the encounter's field): state → drawn → effects begun → click → sentence.
  const next = battlePreview("ford", 2).play;
  const records = (fightPlay) => ({ field: parseField(fightPlay.encounters[0].public_field), fighters: fightPlay.participants.map((row) => ({ participantId: row.id, entityId: row.entity_id,
    name: row.public_name, turnOrder: row.turn_order, combatant: parseCombatant(row.public_resources, { side: row.entity_id ? "party" : "foe" }), placement: parsePlacement(row.public_position) })) });
  const queue = turnEffectQueue([], records(fight), records(next), Date.now());
  await page.route(/\/api\/campaigns\/[^/]+\/play(\?.*)?$/, async (route) => {
    const response = await route.fetch();
    const play = await response.json();
    const hero = (await page.evaluate(async (id) => (await (await fetch(`/api/campaigns/${id}`)).json()).entities.find((row) => row.kind === "player")?.id ?? null, campaignId));
    const heroRow = next.participants.find((row) => row.public_name.startsWith("Ярвен") || row.turn_order === 1);
    play.encounters = next.encounters.map((row) => ({ ...row, campaign_id: campaignId, public_field: { ...row.public_field, effects: queue } }));
    play.participants = next.participants.filter((row) => row === heroRow || !row.entity_id || !/tobin|тобин/i.test(row.public_name))
      .map((row) => ({ ...row, campaign_id: campaignId, entity_id: row === heroRow ? hero : null }));
    await route.fulfill({ response, json: play });
  });
  await page.reload({ waitUntil: "load" });
  await surface.waitFor({ timeout: 60000 });
  await page.waitForFunction(() => document.querySelector('[data-testid="play-surface"]')?.getAttribute("data-view") === "battle", null, { timeout: 60000 }).catch(() => {});
  await drawn().catch(() => {});
  check(`${device}: a fight turn with effects: the state goes in and comes back drawn`, (await surface.getAttribute("data-state-key")) === (await surface.getAttribute("data-drawn-key")), `${queue.length} effects queued`);
  let begun = 0;
  for (const end = Date.now() + 15000; Date.now() < end && !begun;) { begun = Number(await page.locator("[data-begun]").first().getAttribute("data-begun").catch(() => 0)) || 0; if (!begun) await page.waitForTimeout(150); }
  check(`${device}: the turn's effects begin on the surface's battle`, begun > 0, `${begun} begun`);
  const fightPicks = JSON.parse((await page.locator("[data-picks]").first().getAttribute("data-picks").catch(() => "[]")) || "[]");
  if (fightPicks.length) {
    const at = await page.locator("[data-picks]").first().boundingBox();
    const pick = fightPicks[Math.floor(fightPicks.length / 2)];
    await page.mouse.click(at.x + pick[0], at.y + pick[1]);
    await page.waitForTimeout(500);
  }
  const fightText = await box().inputValue().catch(() => "");
  check(`${device}: a click on a legal cell writes its sentence into the box`, fightPicks.length > 0 && fightText.includes(fightPicks[Math.floor(fightPicks.length / 2)][2]), fightText.slice(0, 80));
  await shot("11-battle-effects");
  await page.unroute(/\/api\/campaigns\/[^/]+\/play(\?.*)?$/);
  check(`${device}: no page errors`, errors.length === 0, errors.join(" | "));
  check(`${device}: no off-site requests`, offsite.length === 0, [...new Set(offsite)].join(", "));
  await context.close();
}
await run("desktop");
await run("phone");
await browser.close();
writeFileSync(path.join(outDir, "check.json"), JSON.stringify({ campaignId, at: new Date().toISOString(), passed: results.filter((row) => row.ok).length, of: results.length, results }, null, 1));
console.log(`${results.filter((row) => row.ok).length}/${results.length}`);
