#!/usr/bin/env node
// ENGINE_TOWN_0 Part 1: pictures of the town preview (/preview/live2d/town?set=town, LIVE2D_ENGINE_PREVIEW=1), with
// Playwright on the pre-installed Chromium. $0; run with every APP_* and *_KEY removed (the app it reads holds none).
//   node scripts/engine-town/shoot.mjs sketch <base> [world…]     the bare town at art resolution (320 × 192) per world →
//                                                                   docs/runs/engine-town-0/sketch/<world>-sketch-320.png (+ 1280 × 720)
//   node scripts/engine-town/shoot.mjs shots <base> [mode]         the stage's screenshots (five towns at c1, c24, c72, the last
//                                                                   cycle; sol-week's gathering and café) → docs/runs/engine-town-0/screens
//   node scripts/engine-town/shoot.mjs capture <base> <world> <from> <to> <seconds> [mode]
//                                                                   frames by seek (deterministic), then ffmpeg → mp4
import { mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const OUT = "docs/runs/engine-town-0";
const GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
const WORLDS = ["sol-week", "haiku-week", "opus-week", "fable52-week", "deepseek-week"];
const LAST = { "sol-week": 135, "haiku-week": 168, "opus-week": 72, "fable52-week": 72, "deepseek-week": 138, "opus-day-embodied": 24 };
const [command, base = "http://127.0.0.1:3217", ...rest] = process.argv.slice(2);
const url = (q) => `${base}/preview/live2d/town?set=town&${q}`;

async function ready(page) {
  await page.waitForSelector("main[data-ready='yes'][data-drawn]:not([data-drawn=''])", { timeout: 60_000 }).catch(() => page.waitForSelector("main[data-ready='yes']", { timeout: 60_000 }));
  await page.waitForTimeout(900);
}

if (command === "sketch") {
  const dir = join(OUT, "sketch");
  mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ args: GL });
  const page = await browser.newPage({ viewport: { width: 320, height: 192 }, deviceScaleFactor: 1 });
  for (const world of rest.length ? rest : WORLDS) {
    await page.goto(url(`world=${world}&mode=sketch&bare=1&cycle=1`), { waitUntil: "networkidle" });
    await ready(page);
    const png = await page.$eval("canvas", (c) => c.toDataURL("image/png"));
    const small = join(dir, `${world}-sketch-320.png`), big = join(dir, `${world}-sketch.png`);
    writeFileSync(small, Buffer.from(png.split(",")[1], "base64"));
    // as ENGINE_2D_3A's sketches: nearest × 4, then eased to 1280 × 720 for the painter
    const made = spawnSync("python3", ["-I", "-c", "import sys\nfrom PIL import Image\nim = Image.open(sys.argv[1]).convert('RGB')\nprint(im.size)\nim.resize((im.width * 4, im.height * 4), Image.NEAREST).resize((1280, 720), Image.LANCZOS).save(sys.argv[2])", small, big], { encoding: "utf8" });
    if (made.status !== 0) throw new Error(made.stderr);
    console.log(world, made.stdout.trim(), small, big);
  }
  await browser.close();
}

if (command === "shots") {
  const [mode = "painting", ...only] = rest;
  const dir = join(OUT, "screens");
  mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ args: GL });
  const desk = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const rows = [];
  const shot = async (page, world, cycle, tag, q = "") => {
    await page.goto(url(`world=${world}&mode=${mode}&cycle=${cycle}${q}`), { waitUntil: "networkidle" });
    await ready(page);
    const file = join(dir, `${world}-c${cycle}${tag ? `-${tag}` : ""}${mode === "painting" ? "" : `-${mode}`}.jpg`);
    const target = await page.$("main[data-world]");
    await target.screenshot({ path: file, type: "jpeg", quality: 82 });
    const facts = await page.$eval("main[data-world]", (m) => ({ ...m.dataset, figures: m.querySelectorAll("[data-figure]").length, words: m.querySelectorAll("[data-words]").length, lines: m.querySelectorAll("[data-testid='cycle-words'] li").length }));
    rows.push({ file, world, cycle, ...facts });
    console.log(file, JSON.stringify(facts));
  };
  // the embodied day: its walks across the town (on the street at the end of c6, c9, c13), by the run's log
  const EXTRA = { "opus-day-embodied": [6, 9, 13] };
  for (const world of only.length ? only : WORLDS) for (const c of [...new Set([1, ...(EXTRA[world] ?? []), 24, 72, LAST[world]])].filter((c) => c <= LAST[world]).sort((a, b) => a - b)) await shot(desk, world, c, "");
  if (only[0] === "phone") {
    const phone = await browser.newPage({ ...require("playwright").devices["iPhone 13"] });
    await shot(phone, "sol-week", 27, "phone");
  } else if (!only.length) {
    // sol-week's gathering (c5, the square) and its seaside café (c26–30), by name from TOWN_5's report
    await shot(desk, "sol-week", 5, "gathering");
    await shot(desk, "sol-week", 27, "cafe");
    await shot(desk, "sol-week", 30, "cafe-picnic");
    // a phone
    const phone = await browser.newPage({ ...require("playwright").devices["iPhone 13"] });
    await shot(phone, "sol-week", 27, "phone");
  }
  writeFileSync(join(dir, `shots-${mode}${only.length ? `-${only.join("-")}` : ""}.json`), `${JSON.stringify(rows, null, 1)}\n`);
  await browser.close();
}

if (command === "capture") {
  const [world, from, to, seconds, mode = "painting", fps = "25"] = rest;
  const frames = Math.round(Number(seconds) * Number(fps));
  const tmp = join(OUT, "capture-frames");
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  const browser = await chromium.launch({ args: GL });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  await page.goto(url(`world=${world}&mode=${mode}&cycle=${from}&capture=1`), { waitUntil: "networkidle" });
  await ready(page);
  const a = Number(from), b = Number(to) + 0.99;
  for (let i = 0; i < frames; i++) {
    const t = a + ((b - a) * i) / (frames - 1);
    await page.evaluate((v) => window.__townSeek(v), t);
    await page.waitForTimeout(30);
    await page.screenshot({ path: join(tmp, `f${String(i).padStart(5, "0")}.jpg`), type: "jpeg", quality: 90 });
    if (i % 100 === 0) console.log("frame", i, "of", frames, "cycle", t.toFixed(2));
  }
  await browser.close();
  const file = join(OUT, `${world}-day${Math.ceil(Number(from) / 24)}-c${from}-c${to}.mp4`);
  const made = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", fps, "-i", join(tmp, "f%05d.jpg"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "23", "-preset", "medium", "-movflags", "+faststart", file], { encoding: "utf8" });
  if (made.status !== 0) throw new Error(made.stderr);
  const probe = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration,size", "-of", "json", file], { encoding: "utf8" });
  const info = JSON.parse(probe.stdout).format;
  rmSync(tmp, { recursive: true, force: true });
  const row = { file, world, from: Number(from), to: Number(to), mode, frames, fps: Number(fps), seconds: Number(Number(info.duration).toFixed(2)), bytes: statSync(file).size };
  writeFileSync(join(OUT, "capture.json"), `${JSON.stringify(row, null, 1)}\n`);
  console.log(JSON.stringify(row));
}
