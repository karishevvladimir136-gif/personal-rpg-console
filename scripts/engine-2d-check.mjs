// ENGINE_2D_0: the headless check of the engine preview. Usage:
//   node scripts/engine-2d-check.mjs <base-url> <build: godot|summer> <out-dir> [chromium flags…]
// Loads /preview/live2d/engine, waits for the scene to report it drew the page's state, switches the round (a state
// update must redraw), clicks a legal cell (the intent must land in the action box) and an illegal one (nothing),
// times a cold and a warm load, and takes screenshots. Prints one JSON line. Synthetic fixture only; no keys.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";

// Playwright is not a project dependency: PLAYWRIGHT_MODULE (the repo's convention) or a global install.
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE ?? "playwright");

const [base = "http://127.0.0.1:3217", build = "godot", out = "docs/runs/engine-2d-0", ...flags] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const url = (round) => `${base}/preview/live2d/engine?fight=ford&round=${round}&lang=ru${build === "godot" ? "" : `&build=${build}`}`;
const result = { build, flags, ok: false, steps: {} };
const browser = await chromium.launch({ args: flags });
result.browser = browser.version();

async function load(context, round) {
  const page = await context.newPage();
  const bytes = { total: 0, byFile: {}, status: {}, external: [] };
  const console_ = [];
  page.on("console", (message) => console_.push(`${message.type()}: ${message.text()}`.slice(0, 300)));
  page.on("pageerror", (error) => console_.push(`pageerror: ${error.message}`.slice(0, 300)));
  page.on("requestfinished", async (request) => {
    const sizes = await request.sizes().catch(() => null);
    if (!sizes) return;
    const size = sizes.responseBodySize + sizes.responseHeadersSize;
    bytes.total += size;
    const where = new URL(request.url());
    if (where.origin !== new URL(base).origin) bytes.external.push(where.host);
    const name = where.pathname;
    if (name.includes("/engine/")) {
      bytes.byFile[name.split("/").pop()] = size;
      bytes.status[name.split("/").pop()] = (await request.response())?.status() ?? null;
    }
  });
  const started = Date.now();
  await page.goto(url(round), { waitUntil: "domcontentloaded" });
  let readyAt = null, drawnAt = null;
  try {
    await page.waitForSelector('main[data-engine-ready="1"]', { timeout: 90_000 });
    readyAt = Date.now() - started;
    await page.waitForFunction(() => document.querySelector("main[data-engine-ready]")?.dataset.engineDrawn === document.querySelector("main[data-engine-ready]")?.dataset.stateSeq, null, { timeout: 30_000 });
    drawnAt = Date.now() - started;
  } catch (error) { console_.push(`wait: ${error.message.split("\n")[0]}`); }
  return { page, readyAt, drawnAt, bytes, console: console_ };
}

async function frameShot(page) { return (await page.locator("iframe").screenshot()).toString("base64"); }
async function cellPoint(page, cell) {
  const box = await page.locator("iframe").boundingBox();
  const layout = JSON.parse(await page.locator("main[data-engine-ready]").getAttribute("data-engine-layout"));
  const scale = box.width / layout.width;
  return { x: box.x + (layout.ox + (cell[0] + 0.5) * layout.cell) * scale, y: box.y + (layout.oy + (cell[1] + 0.5) * layout.cell) * scale };
}

try {
  // Cold: a fresh context, nothing cached.
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const cold = await load(context, 1);
  const page = cold.page;
  result.steps.cold = { readyMs: cold.readyAt, drawnMs: cold.drawnAt, transferredBytes: cold.bytes.total, engineFiles: cold.bytes.byFile, externalHosts: cold.bytes.external };
  result.steps.capabilities = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    return { webgl2: !!canvas.getContext("webgl2"), webgpu: "gpu" in navigator, crossOriginIsolated: self.crossOriginIsolated };
  });
  result.steps.engine = await page.locator("main header span").first().textContent();
  if (!cold.drawnAt) throw new Error(`the scene never drew: ${cold.console.slice(-5).join(" | ")}`);
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(out, `${build}-1-round1-desktop.png`) });

  // A state update redraws: round 2 moves the hero and the foes; the scene echoes the new seq.
  const before = await frameShot(page);
  const seqBefore = await page.locator("main[data-engine-ready]").getAttribute("data-engine-drawn");
  await page.click('button[data-round="2"]');
  await page.waitForFunction((seq) => { const main = document.querySelector("main[data-engine-ready]"); return main?.dataset.engineDrawn !== seq && main?.dataset.engineDrawn === main?.dataset.stateSeq; }, seqBefore, { timeout: 15_000 });
  await page.waitForTimeout(700); // the tokens glide for 0.45 s
  const after = await frameShot(page);
  result.steps.update = { seqBefore, seqAfter: await page.locator("main[data-engine-ready]").getAttribute("data-engine-drawn"), pixelsChanged: before !== after };
  await page.screenshot({ path: join(out, `${build}-2-round2-redrawn.png`) });

  // Back to round 1 (the hero's turn): a legal cell writes the intent; an illegal one writes nothing.
  await page.click('button[data-round="1"]');
  await page.waitForFunction(() => { const main = document.querySelector("main[data-engine-ready]"); return main?.dataset.engineDrawn === main?.dataset.stateSeq; }, null, { timeout: 15_000 });
  await page.waitForTimeout(700);
  const illegal = await cellPoint(page, [19, 0]);
  await page.mouse.click(illegal.x, illegal.y);
  await page.waitForTimeout(400);
  const afterIllegal = await page.locator("textarea[data-action-box]").inputValue();
  const legal = await cellPoint(page, [6, 8]);
  await page.mouse.move(legal.x, legal.y);
  await page.waitForTimeout(200);
  await page.mouse.click(legal.x, legal.y);
  await page.waitForFunction(() => document.querySelector("textarea[data-action-box]")?.value.length > 0, null, { timeout: 10_000 });
  const box = await page.locator("textarea[data-action-box]").inputValue();
  result.steps.click = { illegalWrote: afterIllegal, legalWrote: box, note: await page.locator("[role=status]").textContent().catch(() => null) };
  await page.screenshot({ path: join(out, `${build}-3-click-intent.png`), fullPage: true });

  // Warm: the first page closes, the same context loads again (HTTP cache and the compiled module cache in play).
  await page.close();
  const warm = await load(context, 1);
  result.steps.warm = { readyMs: warm.readyAt, drawnMs: warm.drawnAt, transferredBytes: warm.bytes.total, engineStatus: warm.bytes.status, externalHosts: warm.bytes.external };
  await warm.page.close();
  await context.close();

  // Phone width.
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const small = await load(phone, 1);
  await small.page.waitForTimeout(400);
  await small.page.screenshot({ path: join(out, `${build}-4-phone.png`) });
  result.steps.phone = { drawnMs: small.drawnAt };
  await phone.close();
  result.console = cold.console.slice(-8);
  result.ok = !!(result.steps.update.pixelsChanged && result.steps.update.seqAfter !== seqBefore && afterIllegal === "" && /^(Иду в клетку \(6, 8\)|Подхожу к )/u.test(box));
} catch (error) {
  result.error = String(error?.message ?? error).split("\n")[0];
} finally {
  await browser.close();
  writeFileSync(join(out, `${build}-check.json`), `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify(result));
}
