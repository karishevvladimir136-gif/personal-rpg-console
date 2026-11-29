// PLAY_PACKAGE_1 item 8: the test that would have caught the 2026-10-20 hang («Loading saved turns…» forever under
// `next dev`). Against a running sandbox on the stand-in DM it creates an empty campaign and a wizard campaign, opens
// Game for each, and asserts the composer is visible and enabled within 5 s.
//
// Opt-in, never automatic: GAME_SCREEN_URL names the server, e.g. after `node scripts/sandbox-start.mjs --fake`:
//   GAME_SCREEN_URL=http://127.0.0.1:3100 node --test tests/game-screen-headless.test.mjs
// It writes two throwaway campaigns («Headless check …») to that server's database. It refuses port 3000 (the
// owner's app) and any server whose health does not report the trusted sandbox owner AND the stand-in DM, so the
// wizard's hero draft and first scene can never reach a paid model. Playwright: the `playwright` package, or
// PLAYWRIGHT_MODULE pointing at one.
import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const COMPOSER_MS = 5000;

async function target() {
  const raw = process.env.GAME_SCREEN_URL?.trim();
  if (!raw) return { skip: "GAME_SCREEN_URL is not set; start `node scripts/sandbox-start.mjs --fake` and set GAME_SCREEN_URL=http://127.0.0.1:3100 to run the headless Game-screen test" };
  let url;
  try { url = new URL(raw); } catch { return { skip: "GAME_SCREEN_URL is not a valid URL" }; }
  if ((url.port || "80") === "3000") return { skip: "GAME_SCREEN_URL uses port 3000, where the owner's app runs; refused" };
  const health = await fetch(`${url.origin}/api/local-launch/health`, { signal: AbortSignal.timeout(5000) })
    .then(async (response) => response.ok ? response.json() : null).catch(() => null);
  if (!health) return { skip: `no sandbox answers at ${url.origin}/api/local-launch/health` };
  if (health.app !== "personal-rpg-console" || health.trustedLocalOwner !== true || health.standIn !== true)
    return { skip: `${url.origin} is not a sandbox on the stand-in DM (start it with --fake); refused so nothing is billed` };
  let chromium;
  try {
    const spec = process.env.PLAYWRIGHT_MODULE;
    ({ chromium } = await import(spec ? pathToFileURL(join(spec, "index.mjs")).href : "playwright"));
  } catch { return { skip: "Playwright is not installed (install `playwright`, or set PLAYWRIGHT_MODULE)" }; }
  return { base: url.origin, chromium };
}

const found = await target();

/** Opens Game and returns how long the composer took to be visible and enabled. A first, untimed open lets a cold
 * `next dev` compile the route (it must still reach the composer); the hang this guards against happens on every
 * mount, so the timed second open still catches it. */
async function composerReady(page, base, campaignId) {
  await page.goto(`${base}/campaigns/${encodeURIComponent(campaignId)}/game`, { waitUntil: "domcontentloaded" });
  await page.getByPlaceholder("What do you do next?").waitFor({ state: "visible", timeout: 60000 });
  await page.goto(`${base}/campaigns`, { waitUntil: "domcontentloaded" });
  const started = Date.now();
  await page.goto(`${base}/campaigns/${encodeURIComponent(campaignId)}/game`, { waitUntil: "domcontentloaded" });
  const composer = page.getByPlaceholder("What do you do next?");
  await composer.waitFor({ state: "visible", timeout: COMPOSER_MS });
  await page.waitForFunction((el) => el && !el.disabled, await composer.elementHandle(), { timeout: Math.max(1, COMPOSER_MS - (Date.now() - started)) });
  const ms = Date.now() - started;
  assert.equal(await page.getByText("The DM needs local setup", { exact: false }).count(), 0, "the stand-in counts as a configured DM");
  return ms;
}

test("Game shows the composer, visible and enabled within 5 s, for an empty campaign and a wizard campaign", { skip: found.skip || false, timeout: 300000 }, async () => {
  const { base, chromium } = found;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    const stamp = new Date().toISOString().slice(0, 19);
    await page.goto(`${base}/campaigns`, { waitUntil: "networkidle" });

    // 1. An empty campaign, through the same mutation the «Create empty Campaign» form sends.
    const created = await page.evaluate(async (title) => {
      const response = await fetch("/api/mutations", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin",
        body: JSON.stringify({ requestId: crypto.randomUUID(), expectedRevision: 0, operation: "campaign.create", payload: { title, subtitle: "", language: "en" } }) });
      const workspace = await (await fetch("/api/workspace", { credentials: "same-origin" })).json();
      return { status: response.status, campaigns: (workspace.campaigns ?? []).map((row) => ({ id: row.id, title: row.title })) };
    }, `Headless check empty ${stamp}`);
    assert.equal(created.status, 200);
    const empty = created.campaigns.find((row) => row.title === `Headless check empty ${stamp}`);
    assert.ok(empty, "the empty campaign is listed");
    const emptyMs = await composerReady(page, base, empty.id);

    // 2. A wizard campaign: world, hero, adventure, DM, first scene — all on the stand-in.
    await page.goto(`${base}/campaigns`, { waitUntil: "networkidle" });
    await page.getByText("New campaign", { exact: true }).first().click();
    await page.getByRole("button", { name: "Create World" }).click();
    await page.getByLabel("World name").fill(`Headless check world ${stamp}`);
    await page.locator("textarea").first().fill("A small harbour town at the edge of a grey sea. Low magic, careful people.");
    await page.getByRole("button", { name: "Create World" }).last().click();
    await page.waitForFunction(() => document.querySelector("select")?.value, null, { timeout: 30000 });
    await page.getByRole("button", { name: "Next →" }).click();
    await page.getByLabel("The hero's name").fill("Ilsa Brand");
    await page.getByLabel("Who are you?").fill("A level 1 fighter, a former harbour guard with a spear.");
    await page.getByLabel("Campaign title").fill(`Headless check wizard ${stamp}`);
    await page.getByLabel("Campaign language").selectOption("en");
    await page.getByRole("button", { name: "Build the hero" }).click();
    await page.getByRole("button", { name: "Approve the hero" }).click({ timeout: 60000 });
    await page.getByRole("heading", { name: "What do we play?" }).waitFor({ timeout: 60000 });
    await page.getByRole("button", { name: "Next →" }).click();
    await page.getByRole("heading", { name: "Who runs the game?" }).waitFor({ timeout: 60000 });
    await page.getByRole("button", { name: "Next →" }).click();
    await page.getByRole("button", { name: "Propose the first scene" }).click({ timeout: 60000 });
    await page.locator("label", { hasText: "I have read the opening" }).locator("input[type=checkbox]").check({ timeout: 60000 });
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await page.waitForURL(/\/campaigns\/[^/]+\/game/, { timeout: 60000 });
    const wizardId = decodeURIComponent(page.url().match(/\/campaigns\/([^/]+)\/game/)[1]);
    const wizardMs = await composerReady(page, base, wizardId);

    console.log(JSON.stringify({ event: "game_screen_headless", emptyMs, wizardMs }));
  } finally {
    await browser.close();
  }
});
