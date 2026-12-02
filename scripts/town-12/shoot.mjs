#!/usr/bin/env node
// TOWN_12 Part 4: pictures and films of the paired player (/preview/live2d/town?set=town&pair=<on>,<off>, behind
// LIVE2D_ENGINE_PREVIEW=1), with Playwright on the pre-installed Chromium. $0; run with every APP_* and *_KEY removed
// (the app it reads holds none).
//   node scripts/town-12/shoot.mjs shots <base> [pair-id…]          each pair at c1, c24, c48, c72 (and c168 for Haiku) →
//                                                                    docs/runs/town-12/screens/<pair>-c<k>.jpg (1440 × 810 at 2×)
//   node scripts/town-12/shoot.mjs film <base> <pair-id> <from> <to> <seconds> [name]
//                                                                    frames by seek (deterministic, 1280 × 720, 25 fps), the
//                                                                    two panes and their captions, then ffmpeg → docs/runs/town-12/films
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const OUT = "docs/runs/town-12";
const GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
/** The pairs (src/lib/ui/preview/town-page.ts TOWN_PAIRS), each with the mode its two towns are shown in: the twin's
 * painting where that town was painted, the map otherwise (seed b's town has no painting). */
export const PAIRS = {
  opus: { on: "opus-week-on", off: "opus-week", cycles: 72, mode: "painting" },
  fable52: { on: "fable52-week-on", off: "fable52-week", cycles: 72, mode: "painting" },
  "haiku-a": { on: "haiku-week-on-a", off: "haiku-week", cycles: 168, mode: "painting" },
  "haiku-b": { on: "haiku-week-on-b", off: "haiku-week-off-b", cycles: 168, mode: "map" },
};
const [command, base = "http://127.0.0.1:3217", ...rest] = process.argv.slice(2);
const url = (pair, q) => `${base}/preview/live2d/town?set=town&pair=${pair.on},${pair.off}&mode=${pair.mode}&capture=1&${q}`;

async function ready(page) {
  await page.waitForSelector("main[data-pair][data-ready='yes']", { timeout: 120_000 });
  // both panes drawn (map mode) or painted
  for (let i = 0; i < 60; i++) {
    const ok = await page.$$eval("[data-pane]", (ps) => ps.every((p) => p.dataset.drawn || p.querySelector("img")?.complete));
    if (ok) break;
    await page.waitForTimeout(500);
  }
  await page.waitForTimeout(800);
}

if (command === "shots") {
  const dir = join(OUT, "screens");
  mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ args: GL });
  const page = await browser.newPage({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2 });
  const rows = [];
  for (const id of rest.length ? rest : Object.keys(PAIRS)) {
    const pair = PAIRS[id];
    const last = Math.max(...[pair.on, pair.off].map((w) => (existsSync(`public/preview/town/${w}.json`) ? JSON.parse(readFileSync(`public/preview/town/${w}.json`, "utf8")).cycles : 0)));
    for (const c of [1, 24, 48, 72, ...(pair.cycles > 72 ? [168] : [])].filter((c) => c <= last)) {
      await page.goto(url(pair, `cycle=${c}`), { waitUntil: "networkidle" });
      await ready(page);
      const file = join(dir, `${id}-c${c}.jpg`);
      await page.screenshot({ path: file, type: "jpeg", quality: 84 });
      const facts = await page.$eval("main[data-pair]", (m) => ({ ...m.dataset, panes: [...m.querySelectorAll("[data-pane]")].map((p) => ({ side: p.dataset.pane, world: p.dataset.world, cycle: p.dataset.cycle, figures: p.querySelectorAll("[data-figure]").length, captions: p.querySelectorAll("[data-captions] li").length })), apart: m.querySelector("[data-testid='one-rule-apart']")?.textContent }));
      rows.push({ file, pair: id, cycle: c, ...facts });
      console.log(file, JSON.stringify(facts.panes));
    }
  }
  writeFileSync(join(dir, "shots.json"), `${JSON.stringify(rows, null, 1)}\n`);
  await browser.close();
}

if (command === "film") {
  const [id, from, to, seconds, name = null, fps = "25"] = rest;
  const pair = PAIRS[id];
  const frames = Math.round(Number(seconds) * Number(fps));
  const tmp = join(OUT, "film-frames");
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  const browser = await chromium.launch({ args: GL });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  await page.goto(url(pair, `cycle=${from}`), { waitUntil: "networkidle" });
  await ready(page);
  const a = Number(from), b = Number(to) + 0.99;
  for (let i = 0; i < frames; i++) {
    const t = a + ((b - a) * i) / (frames - 1);
    await page.evaluate((v) => window.__townSeek(v), t);
    await page.waitForTimeout(30);
    await page.screenshot({ path: join(tmp, `f${String(i).padStart(5, "0")}.jpg`), type: "jpeg", quality: 90 });
    if (i % 200 === 0) console.log("frame", i, "of", frames, "cycle", t.toFixed(2));
  }
  await browser.close();
  mkdirSync(join(OUT, "films"), { recursive: true });
  const file = join(OUT, "films", `${name ?? `${id}-day${Math.ceil(Number(from) / 24)}-c${from}-c${to}`}.mp4`);
  const made = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", fps, "-i", join(tmp, "f%05d.jpg"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "23", "-preset", "medium", "-movflags", "+faststart", file], { encoding: "utf8" });
  if (made.status !== 0) throw new Error(made.stderr);
  const probe = JSON.parse(spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration,size:stream=width,height", "-of", "json", file], { encoding: "utf8" }).stdout);
  rmSync(tmp, { recursive: true, force: true });
  const row = { file, pair: id, on: pair.on, off: pair.off, from: Number(from), to: Number(to), mode: pair.mode, frames, fps: Number(fps), seconds: Number(Number(probe.format.duration).toFixed(2)),
    width: probe.streams[0].width, height: probe.streams[0].height, bytes: statSync(file).size };
  const index = join(OUT, "films", "films.json");
  const all = existsSync(index) ? JSON.parse(readFileSync(index, "utf8")).filter((r) => r.file !== file) : [];
  writeFileSync(index, `${JSON.stringify([...all, row], null, 1)}\n`);
  console.log(JSON.stringify(row));
}
