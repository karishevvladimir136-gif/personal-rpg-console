// ENGINE_2D_1: the screenshot set of our renderer's screens — every state of a
// route, desktop (1280 × 900 at 2×) and phone (390 × 844 at 3×), the stage only,
// JPEG — plus one contact sheet per route and device for side-by-side reading.
//   node scripts/engine/shoot-gl-screens.mjs <base-url> <route> <out-dir> [prefix]
//   route: "scene-gl?variant=a" | "scene-gl?variant=b" | "region-gl" | "gl"
// Waits for the renderer to ack each state it drew. Synthetic preview only; nothing is sent.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const [base = "http://127.0.0.1:3107", route = "scene-gl?variant=a", outDir = "docs/runs/engine-2d-1", prefix = "scene-a"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const devices = [
  { name: "desktop", viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 },
  { name: "phone", viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
];
const browser = await chromium.launch();
const shots = [];
for (const device of devices) {
  const context = await browser.newContext(device);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 300)));
  await page.goto(`${base}/preview/live2d/${route}`, { waitUntil: "domcontentloaded" });
  const ids = await page.$$eval("button[data-state]", (rows) => rows.map((row) => row.dataset.state));
  for (const id of ids) {
    await page.$eval(`button[data-state="${id}"]`, (button) => button.click());
    await page.waitForFunction((want) => {
      const m = document.querySelector("main[data-state-key]");
      const pressed = document.querySelector(`button[data-state="${want}"]`)?.getAttribute("aria-pressed") === "true";
      return m && pressed && m.dataset.drawnKey === m.dataset.stateKey;
    }, id, { timeout: 120_000 });
    await page.waitForTimeout(350);
    const clip = await page.evaluate(() => { const r = document.querySelector("[data-intents], [data-reach]").getBoundingClientRect(); return { x: r.x, y: r.y + window.scrollY, width: r.width, height: r.height }; });
    const file = `${prefix}-${id}-${device.name}.jpg`;
    await page.screenshot({ path: path.join(outDir, file), clip, type: "jpeg", quality: 82, fullPage: true, timeout: 120_000 });
    shots.push({ id, device: device.name, file });
    console.log(file);
  }
  if (errors.length) console.log(JSON.stringify({ device: device.name, errors }));
  await context.close();
}
// One contact sheet per device: four tiles a row, each with its state id.
for (const device of devices) {
  const rows = shots.filter((row) => row.device === device.name);
  const tile = device.name === "desktop" ? 480 : 300;
  const html = `<body style="margin:0;background:#0d0c0b;font:13px sans-serif;color:#e8dcc4"><div style="display:grid;grid-template-columns:repeat(4,${tile}px);gap:6px;padding:6px">${rows.map((row) =>
    `<figure style="margin:0"><img style="width:${tile}px;display:block" src="data:image/jpeg;base64,${readFileSync(path.join(outDir, row.file)).toString("base64")}"><figcaption style="padding:2px 0">${row.id}</figcaption></figure>`).join("")}</div></body>`;
  const page = await browser.newPage({ viewport: { width: tile * 4 + 30, height: 400 }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: "load" });
  await page.screenshot({ path: path.join(outDir, `${prefix}-sheet-${device.name}.jpg`), type: "jpeg", quality: 85, fullPage: true });
  await page.close();
}
await browser.close();
writeFileSync(path.join(outDir, `${prefix}-shots.json`), JSON.stringify(shots, null, 1) + "\n");
