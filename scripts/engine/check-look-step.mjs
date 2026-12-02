// ENGINE_2D_3A Part 3 item 8: a headless check of the wizard's «The look of this world» on the synthetic preview (no
// request leaves the page: the preview shows the fixture's three pictures) — the step is there, the button waits for
// words, three looks appear and load, one is picked, «Use this look» saves; desktop and phone screenshots.
//   node scripts/engine/check-look-step.mjs <base-url> <out-dir>
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const [base = "http://127.0.0.1:3107", outDir = "docs/runs/engine-2d-3a/look"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const results = [];
for (const device of [{ name: "desktop", viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 }, { name: "phone", viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }]) {
  const context = await browser.newContext(device);
  const page = await context.newPage();
  const errors = [], offsite = [];
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 300)));
  page.on("request", (request) => { const url = new URL(request.url()); if (url.hostname !== "127.0.0.1" && url.protocol !== "data:") offsite.push(url.hostname); });
  const posts = [];
  page.on("request", (request) => { if (request.method() === "POST") posts.push(request.url()); });
  await page.goto(`${base}/preview/stage-5/new-campaign?step=3&lang=en`, { waitUntil: "networkidle", timeout: 300_000 });
  const check = (name, ok, detail = "") => results.push({ device: device.name, name, ok: !!ok, ...(detail ? { detail } : {}) });
  const step = page.locator("[data-look-step]");
  check("the step is on the DM page", await step.count() === 1);
  const draw = step.getByRole("button", { name: "Draw three looks" });
  check("«Draw three looks» waits for words", await draw.isDisabled());
  await step.getByRole("textbox").fill("a cold northern coast of salt marsh and pine forest under low cloud");
  check("…and is ready once there are words", await draw.isEnabled());
  await draw.click();
  const looks = step.getByRole("radio");
  await looks.first().waitFor();
  check("three looks", await looks.count() === 3);
  const loaded = await step.locator("img").evaluateAll((images) => images.map((image) => image.complete && image.naturalWidth > 0));
  await page.waitForFunction(() => [...document.querySelectorAll("[data-look-step] img")].every((image) => image.complete && image.naturalWidth > 0), null, { timeout: 30_000 }).catch(() => {});
  check("each picture loads", (await step.locator("img").evaluateAll((images) => images.every((image) => image.complete && image.naturalWidth > 0))), JSON.stringify(loaded));
  const use = step.getByRole("button", { name: "Use this look" });
  check("«Use this look» waits for a pick", await use.isDisabled());
  await looks.nth(1).click();
  check("the picked look is marked", await looks.nth(1).getAttribute("aria-checked") === "true");
  await step.screenshot({ path: path.join(outDir, `look-step-picked-${device.name}.jpg`), type: "jpeg", quality: 85 });
  await use.click();
  await step.getByRole("status").waitFor({ timeout: 10_000 });
  check("saved, and said so", (await step.getByRole("status").innerText()).includes("Saved"));
  check("no request was sent (the preview)", posts.length === 0, posts.join(" "));
  check("0 off-site requests", offsite.length === 0, offsite.join(" "));
  check("0 page errors", errors.length === 0, errors.join(" | "));
  await page.screenshot({ path: path.join(outDir, `look-step-${device.name}.jpg`), type: "jpeg", quality: 85, fullPage: true });
  await context.close();
}
await browser.close();
writeFileSync(path.join(outDir, "look-step-check.json"), JSON.stringify(results, null, 1) + "\n");
const failed = results.filter((row) => !row.ok);
console.log(`${results.length - failed.length}/${results.length}`, failed.map((row) => `${row.device}: ${row.name} ${row.detail ?? ""}`).join("; "));
process.exitCode = failed.length ? 1 : 0;
