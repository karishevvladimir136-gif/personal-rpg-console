#!/usr/bin/env node
// TOWN_FILM_1 Part 1 item 1: the town page as it was (`?set=town&world=`), screenshotted at c1 and c24 in painting mode
// (the map mode's water moves with the clock, so its pixels are not a fixed thing to compare). The film mode adds
// options to the page; this is the proof they leave it as it was: the same shots taken before the change (the baseline,
// docs/runs/town-film-1/town-page-baseline/) and after it compare byte-equal (tests/town-film-1-town-page.test.mjs).
// $0; Playwright on the pre-installed Chromium; an isolated preview server only (never the owner's port 3000).
//   node scripts/town-film/town-page-shots.mjs <base> <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
export const PAGE_SHOTS = [
  { name: "sol-week-c1", query: "set=town&world=sol-week&mode=painting&cycle=1" },
  { name: "sol-week-c24", query: "set=town&world=sol-week&mode=painting&cycle=24" },
  { name: "sol-week-c24-full", query: "set=town&world=sol-week&mode=painting&cycle=24&words=full" },
];
const GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"];

export async function townPageShots(base) {
  if (/:3000(\/|$)/.test(base)) throw new Error("port 3000 is the owner's app: refused");
  const { chromium } = require("playwright");
  const browser = await chromium.launch({ args: GL });
  const out = {};
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    for (const shot of PAGE_SHOTS) {
      await page.goto(`${base}/preview/live2d/town?${shot.query}`, { waitUntil: "networkidle" });
      await page.waitForSelector("main[data-ready='yes'][data-painting='yes']", { timeout: 90_000 });
      await page.waitForFunction(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0));
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(1200); // the light's 0.4 s fade and the words' second placement
      out[shot.name] = await page.screenshot({ type: "png", fullPage: true });
    }
  } finally {
    await browser.close();
  }
  return out;
}

if (process.argv[1]?.endsWith("town-page-shots.mjs")) {
  const [base = "http://127.0.0.1:3217", dir = "docs/runs/town-film-1/town-page-baseline"] = process.argv.slice(2);
  mkdirSync(dir, { recursive: true });
  const shots = await townPageShots(base);
  for (const [name, png] of Object.entries(shots)) { writeFileSync(join(dir, `${name}.png`), png); console.log(name, png.length); }
}
