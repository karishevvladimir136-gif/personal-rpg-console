// WORLD_1 Part 3: the headless check of the engine's world and the one zoom, at 1440 × 900, on synthetic records
// (/preview/live2d/world on an isolated server with LIVE2D_ENGINE_PREVIEW=1 — never the owner's app).
//
//   PREVIEW_URL=http://127.0.0.1:3100 node scripts/world-1/check.mjs [--out docs/runs/world-1] [--lang en|ru] [--shots 2]
//
// It checks: each pass of the world chain under SHADER_DIET_2's bar (the expanded-size proxy of scripts/gl-check.mjs);
// the three levels world → region → town drawn, each with its inset; the zoom passing through the values between the
// levels; fog over the unknown and none over the known; a rumoured capital clicked writes the travel intent.
// --shots N also saves the three levels at device scale N for the report. Exit code 1 when a check fails.
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { inflateSync } from "node:zlib";
import { requirePreviewBase } from "../../tests/preview-target.mjs";
import { expandedSize } from "../gl-check.mjs";
import { WORLD_PASSES, chainPlan } from "../../src/lib/live2d-gl/world-passes.ts";
import { WORLD_FRAGMENTS } from "../../src/lib/live2d-gl/world-shader.ts";

/** SHADER_DIET_2's bar: its gl-check.mjs's BUDGET_TOKENS (a 2 s link on Direct3D 11 by its fit), as that branch counts it. */
const BAR_TOKENS = 5917;
const args = process.argv.slice(2);
const flag = (name, fallback) => { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : fallback; };
const out = flag("--out", null), lang = flag("--lang", "en") === "ru" ? "ru" : "en", shots = Number(flag("--shots", "0"));
const base = requirePreviewBase();
const url = `${base}/preview/live2d/world?lang=${lang}`;

function playwright() {
  const require = createRequire(import.meta.url);
  for (const id of [process.env.PLAYWRIGHT_MODULE, "playwright", "/opt/node-tools/node_modules/playwright", "playwright-core"].filter(Boolean)) {
    try { return require(id); } catch { /* the next one */ }
  }
  throw new Error("Playwright is not installed (set PLAYWRIGHT_MODULE to its folder)");
}
/** A PNG's pixels (8-bit RGB or RGBA, not interlaced): what a screenshot is. */
function pixels(png) {
  let at = 8, width = 0, height = 0, channels = 4;
  const data = [];
  while (at < png.length) {
    const size = png.readUInt32BE(at), type = png.toString("latin1", at + 4, at + 8), body = png.subarray(at + 8, at + 8 + size);
    if (type === "IHDR") { width = body.readUInt32BE(0); height = body.readUInt32BE(4); channels = body[9] === 6 ? 4 : 3; }
    if (type === "IDAT") data.push(body);
    at += size + 12;
  }
  const raw = inflateSync(Buffer.concat(data)), stride = width * channels, rows = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? rows[y * stride + x - channels] : 0, up = y ? rows[(y - 1) * stride + x] : 0, corner = y && x >= channels ? rows[(y - 1) * stride + x - channels] : 0;
      const p = left + up - corner, pa = Math.abs(p - left), pb = Math.abs(p - up), pc = Math.abs(p - corner);
      const predicted = filter === 0 ? 0 : filter === 1 ? left : filter === 2 ? up : filter === 3 ? (left + up) >> 1 : pa <= pb && pa <= pc ? left : pb <= pc ? up : corner;
      rows[y * stride + x] = (line[x] + predicted) & 255;
    }
  }
  return { width, height, at: (x, y) => { const i = (Math.round(y) * width + Math.round(x)) * channels; return [rows[i], rows[i + 1], rows[i + 2]]; } };
}
/** The mean colour of a block round a point. */
const mean = (image, x, y, half = 5) => {
  const sum = [0, 0, 0]; let n = 0;
  for (let dy = -half; dy <= half; dy++) for (let dx = -half; dx <= half; dx++) { const c = image.at(x + dx, y + dy); sum[0] += c[0]; sum[1] += c[1]; sum[2] += c[2]; n++; }
  return sum.map((v) => Math.round(v / n));
};

const checks = [];
const check = (name, ok, detail) => { checks.push({ name, ok: !!ok, detail }); console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`); };

// 1. every pass under the bar
const plan = chainPlan(WORLD_PASSES);
const passes = WORLD_PASSES.map((pass, i) => ({ id: pass.id, kind: pass.kind, sourceChars: WORLD_FRAGMENTS[i].length, proxyTokens: expandedSize(WORLD_FRAGMENTS[i]).total, reads: [plan[i].input !== null ? "the pass before" : null, plan[i].base !== null ? "the kept base" : null].filter(Boolean) }));
for (const pass of passes) check(`pass ${pass.id} under the bar`, pass.proxyTokens < BAR_TOKENS, `${pass.proxyTokens} of ${BAR_TOKENS} proxy tokens`);

const { chromium } = playwright();
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const result = { url, viewport: "1440x900", passes, barTokens: BAR_TOKENS, levels: {}, checks };
const ZOOM = '[data-testid="world-zoom"]', INSET = '[data-testid="world-inset"]';

async function open(deviceScaleFactor) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor });
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 300)));
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 180_000 });
  await page.waitForSelector(ZOOM, { timeout: 180_000 });
  const data = () => page.$eval(ZOOM, (el) => ({ ...el.dataset }));
  const inset = () => page.$eval(INSET, (el) => ({ ...el.dataset }));
  /** At rest on a level, its inset painted. */
  const rest = async (level) => {
    await page.waitForFunction(([zoom, box, wanted]) => { const el = document.querySelector(zoom), corner = document.querySelector(box); return el?.dataset.level === wanted && el.dataset.settled === "1" && corner?.dataset.ready === "1"; }, [ZOOM, INSET, level], { timeout: 120_000 });
    await page.waitForTimeout(500);
  };
  return { page, errors, data, inset, rest };
}

{
  const { page, errors, data, inset, rest } = await open(1);
  const save = async (name) => { const png = await page.screenshot(); if (out) { mkdirSync(out, { recursive: true }); writeFileSync(path.join(out, name), png); } return png; };

  // 2. the world
  await rest("world");
  let at = await data();
  const worldPng = await save("check-world.png");
  result.levels.world = { drawn: at.worldDrawn ?? null, firstPictureMs: Number(at.worldFirstMs ?? 0), labels: Number(at.labels), inset: (await inset()).inset ?? null };
  check("the world is drawn", !!at.worldDrawn, `first picture ${at.worldFirstMs} ms after the page opened; ${at.labels} names`);
  check("the world's inset is the party's region", result.levels.world.inset === "world:region");

  // 3. fog over the unknown, none over the known
  const probe = JSON.parse(at.probe || "{}"), stage = await page.$eval(ZOOM, (el) => { const b = el.getBoundingClientRect(); return [b.left, b.top]; });
  const image = pixels(worldPng);
  if (probe.fog && probe.clear) {
    const fog = mean(image, stage[0] + probe.fog[0], stage[1] + probe.fog[1]), clear = mean(image, stage[0] + probe.clear[0], stage[1] + probe.clear[1]);
    const paper = [214, 201, 168], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    result.fog = { fogAt: probe.fog, fogColour: fog, clearAt: probe.clear, clearColour: clear };
    check("fog over the unknown", far(fog, paper) < 60 && far(fog, clear) > 40, `unknown plain rgb(${fog}) against the paper; known plain rgb(${clear})`);
    check("no fog over the known", clear[1] > clear[0] && clear[1] > clear[2], `known plain rgb(${clear}) is green`);
  } else check("fog over the unknown", false, "the preview world has no plain cell to probe");

  // 4. a rumoured capital, clicked, writes the travel intent
  const picks = JSON.parse(at.picks || "[]"), capital = picks.find((row) => row[4] === 0 && row[3] === "rumoured");
  if (capital) {
    await page.mouse.click(stage[0] + capital[0], stage[1] + capital[1]);
    await page.waitForTimeout(400);
    const action = await page.inputValue('[data-testid="action-box"]'), tip = await page.textContent('[data-testid="world-tip"]').catch(() => null);
    result.intent = { capital: capital[2], action, tip };
    check("a rumoured capital clicked writes the travel intent", /^(We go to|Идём в) .+\.$/.test(action), `«${action}»`);
    await save("check-world-clicked.png");
    await page.mouse.click(stage[0] + 6, stage[1] + 200);
  } else check("a rumoured capital clicked writes the travel intent", false, "the preview world has no rumoured capital");

  // 5. the zoom passes through the values between the levels
  const seen = new Set();
  await page.click('button[aria-label="Zoom in"], button[aria-label="Приблизить"]');
  for (let i = 0; i < 40; i++) { const z = Number((await data()).z); if (z > 0.02 && z < 0.98) seen.add(z); if (z >= 1) break; await page.waitForTimeout(40); }
  result.between = [...seen].sort((a, b) => a - b);
  check("the zoom is continuous", seen.size >= 3, `${seen.size} zoom values seen between the world and the region: ${result.between.slice(0, 8).join(", ")}`);

  // 6. the region, with the world in the corner
  await rest("region");
  at = await data();
  await save("check-region.png");
  result.levels.region = { drawn: at.regionDrawn ?? null, labels: Number(at.labels), inset: (await inset()).inset ?? null };
  check("the region is drawn", !!at.regionDrawn && Number(at.labels) > 0, `${at.labels} names`);
  check("the region's inset is the world", result.levels.region.inset === "region:world");

  // 7. the town, with the region in the corner
  await page.click('button[aria-label="Zoom in"], button[aria-label="Приблизить"]');
  await rest("town");
  at = await data();
  await save("check-town.png");
  result.levels.town = { drawn: at.townDrawn ?? null, labels: Number(at.labels), inset: (await inset()).inset ?? null };
  check("the town is drawn", !!at.townDrawn && Number(at.labels) > 0, `${at.labels} names`);
  check("the town's inset is the region", result.levels.town.inset === "town:region");

  // 8. the inset leads back up; the wheel leads back to the world
  await page.click(INSET);
  await rest("region");
  check("the inset leads up a level", (await data()).level === "region");
  await page.mouse.move(stage[0] + 600, stage[1] + 300);
  await page.mouse.wheel(0, 700);
  await rest("world");
  check("the wheel zooms out to the world", (await data()).level === "world");
  check("no page errors", errors.length === 0, errors.join(" | "));
  await page.close();
}

// the three levels as a person sees them, for the report
if (shots > 0 && out) {
  const { page, rest } = await open(shots);
  for (const level of ["world", "region", "town"]) {
    if (level !== "world") await page.click('button[aria-label="Zoom in"], button[aria-label="Приблизить"]');
    await rest(level);
    writeFileSync(path.join(out, `level-${level}.png`), await page.locator(ZOOM).screenshot());
  }
  await page.close();
}
await browser.close();
result.ok = checks.every((row) => row.ok);
if (out) writeFileSync(path.join(out, "check.json"), `${JSON.stringify(result, null, 2)}\n`);
console.log(result.ok ? "world-1 check: all passed" : "world-1 check: FAILED");
process.exit(result.ok ? 0 : 1);
