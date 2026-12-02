// ENGINE_2D_3B: the screenshot set of the battle map — every state of a route, desktop
// (1280 × 900 at 2×) and phone (390 × 844 at 3×), the stage only, JPEG — for each look
// (formula · tiles · painting), then one row per fight and device with the three looks
// side by side, and one sheet per look and device.
//   node scripts/engine/engine-2d-3b-shoot.mjs <base-url> <out-dir> looks [extra-query]
//   node scripts/engine/engine-2d-3b-shoot.mjs <base-url> <out-dir> route <prefix> <path-and-query> [state,state…]   (one route: every state, or those named)
// Waits for the renderer to ack each state it drew. Synthetic preview only; nothing is sent.
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const [base = "http://127.0.0.1:3107", outDir = "docs/runs/engine-2d-3b", mode = "looks", ...rest] = process.argv.slice(2);
mkdirSync(path.join(outDir, "rows"), { recursive: true });
const devices = [
  { name: "desktop", viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 },
  { name: "phone", viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
];
const tool = (args) => { const done = spawnSync("python3", ["-I", "scripts/engine/engine-2d-3b-tools.py", ...args], { encoding: "utf8" }); if (done.status !== 0) throw new Error(done.stderr); };
const browser = await chromium.launch();
const errors = [];

async function shoot(prefix, route, only = null) {
  const shots = [];
  for (const device of devices) {
    const context = await browser.newContext(device);
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(`${prefix} ${device.name}: ${String(error).slice(0, 300)}`));
    await page.goto(`${base}/preview/live2d/${route}`, { waitUntil: "domcontentloaded" });
    const ids = (await page.$$eval("button[data-state]", (rows) => rows.map((row) => row.dataset.state))).filter((id) => !only || only.includes(id));
    for (const id of ids) {
      await page.$eval(`button[data-state="${id}"]`, (button) => button.click());
      await page.waitForFunction((want) => {
        const m = document.querySelector("main[data-state-key]");
        const pressed = document.querySelector(`button[data-state="${want}"]`)?.getAttribute("aria-pressed") === "true";
        return m && pressed && m.dataset.drawnKey === m.dataset.stateKey;
      }, id, { timeout: 180_000 });
      await page.waitForTimeout(350);
      const look = await page.evaluate(() => { const wrap = document.querySelector("[data-look]"); return wrap ? `${wrap.dataset.look}${Number(wrap.dataset.pictured) ? ` · ${wrap.dataset.pictured} pictured` : ""}` : ""; });
      const clip = await page.evaluate(() => { const r = document.querySelector("[data-reach], [data-gallery]").getBoundingClientRect(); return { x: r.x, y: r.y + window.scrollY, width: r.width, height: r.height }; });
      const file = `${prefix}-${id}-${device.name}.jpg`;
      await page.screenshot({ path: path.join(outDir, file), clip, type: "jpeg", quality: 80, fullPage: true, timeout: 120_000 });
      shots.push({ id, device: device.name, file, look });
      console.log(file, look);
    }
    await context.close();
  }
  for (const device of devices) {
    const rows = shots.filter((row) => row.device === device.name);
    if (rows.length > 2) tool(["grid", path.join(outDir, `${prefix}-sheet-${device.name}.jpg`), "4", device.name === "desktop" ? "480" : "300", ...rows.map((row) => `${row.id}=${path.join(outDir, row.file)}`)]);
  }
  return shots;
}

if (mode === "route") {
  const [prefix, route, only] = rest;
  const shots = await shoot(prefix, route, only ? only.split(",") : null);
  writeFileSync(path.join(outDir, `${prefix}-shots.json`), JSON.stringify(shots, null, 1) + "\n");
} else {
  const extra = rest[0] ? `&${rest[0]}` : "";
  const all = {};
  for (const look of ["formula", "tiles", "painting"]) all[look] = await shoot(`battle-${look}`, `gl?look=${look}${extra}`);
  // a row per state and device: formula · tiles · painting
  for (const device of devices) for (const row of all.formula.filter((shot) => shot.device === device.name)) {
    const pair = (look) => `${look}=${path.join(outDir, `battle-${look}-${row.id}-${device.name}.jpg`)}`;
    tool(["row", path.join(outDir, "rows", `battle-${row.id}-${device.name}.jpg`), device.name === "desktop" ? "640" : "390", pair("formula"), pair("tiles"), pair("painting")]);
  }
  writeFileSync(path.join(outDir, "battle-shots.json"), JSON.stringify(all, null, 1) + "\n");
  const wrong = all.painting.filter((row) => row.look !== "painting");
  console.log(wrong.length ? `NOT PAINTED: ${wrong.map((row) => `${row.id}/${row.device}`).join(", ")}` : `painting drawn on ${all.painting.length} of ${all.painting.length} shots`);
}
if (errors.length) console.log(JSON.stringify({ errors }));
await browser.close();
