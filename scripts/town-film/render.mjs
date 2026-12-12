#!/usr/bin/env node
// TOWN_FILM_1 Part 1 item 2: the films rendered. Playwright on the pre-installed Chromium at 1920 × 1080 (device scale 1)
// opens the film route (`/preview/live2d/town/film?script=<name>`, an isolated preview server — never the owner's port
// 3000), seeks every frame (`window.__filmSeek(t)`, t = frame / 30 — deterministic, as ENGINE_TOWN_0's capture), waits
// until the page names that t as settled (every map drawn at that clock, every frame's words placed, every picture
// decoded, two paints), and takes
// one PNG per frame, piped straight into ffmpeg (H.264, CRF 20, yuv420p, +faststart) — no frame is written to disk.
// The film is cut into chunks rendered side by side and joined without re-encoding.
//   node scripts/town-film/render.mjs <script> [--base http://127.0.0.1:3217] [--from s --to s] [--workers 3] [--crf 20]
//        [--out docs/runs/town-film-1/<script>.mp4]
//   node scripts/town-film/render.mjs <script> --stills [--dir <folder>]   one PNG per shot boundary and per card (the eye check)
//   node scripts/town-film/render.mjs <script> --at 12.5,40 [--dir <folder>]   PNGs at those seconds
//   node scripts/town-film/render.mjs <script> --percent [--dir <folder>]     JPEGs at 0, 25, 50, 75, 100 % (the second eye pass)
// $0; run with every APP_* and *_KEY removed.
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { join, resolve } from "node:path";
import { createRequire } from "node:module";
import { FILM_FPS, filmFrames, filmSeconds, stillTimes } from "../../src/lib/town-film/script.ts";

const require = createRequire(import.meta.url);
const GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
const args = process.argv.slice(2);
const name = args[0];
const opt = (key, fallback = null) => (args.includes(key) ? args[args.indexOf(key) + 1] : fallback);
const base = opt("--base", "http://127.0.0.1:3217");
if (!name) { console.error("usage: render.mjs <script> …"); process.exit(2); }
if (/:3000(\/|$)/.test(base)) { console.error("port 3000 is the owner's app: refused"); process.exit(2); }
const script = JSON.parse(readFileSync(join("scripts", "town-film", "films", `${name}.json`), "utf8"));
const total = filmSeconds(script), frames = filmFrames(script, FILM_FPS);

/** Every console error and page error of a render, written beside its output (a frame must not carry an error badge). */
export const pageErrors = [];
async function openFilm(browser, t) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on("pageerror", (error) => { pageErrors.push(`page error: ${error.message}`); console.error("page error:", error.message); });
  page.on("console", (message) => { if (message.type() === "error") { pageErrors.push(`console: ${message.text().slice(0, 500)}`); console.error("console error:", message.text().slice(0, 300)); } });
  await page.goto(`${base}/preview/live2d/town/film?script=${name}&t=${t}`, { waitUntil: "networkidle", timeout: 180_000 });
  await page.waitForSelector("main[data-film][data-ready='yes']", { timeout: 180_000 });
  // a development server's own overlay (its error badge) is not part of the film; the production server has none
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  return page;
}

/** Seeks to t and waits until the frame is settled: the page names t, every map frame is drawn at t, every image is
 * decoded, then two animation frames (the words' leader lines are placed after the bubbles are measured). */
async function settle(page, t) {
  await page.evaluate((v) => window.__filmSeek(v), t);
  await page.waitForFunction((v) => {
    const main = document.querySelector("main[data-film]");
    if (!main || main.dataset.settled !== v.toFixed(4)) return false;
    for (const f of document.querySelectorAll("[data-mode='map']")) if (!(f.dataset.drawn ?? "").endsWith(`:${v.toFixed(3)}`)) return false;
    for (const f of document.querySelectorAll("[data-world][data-cycle]")) if (f.dataset.placed !== "yes") return false;
    return [...document.images].every((img) => img.complete);
  }, t, { timeout: 60_000, polling: 16 });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

async function stills(times, dir, type = "png") {
  mkdirSync(dir, { recursive: true });
  const { chromium } = require("playwright");
  const browser = await chromium.launch({ args: GL });
  const page = await openFilm(browser, times[0]?.t ?? 0);
  const rows = [];
  for (const { t, tag } of times) {
    await settle(page, t);
    const file = join(dir, `${name}-${tag}.${type}`);
    await page.screenshot({ path: file, type, ...(type === "jpeg" ? { quality: 88 } : {}) });
    const facts = await page.$eval("main[data-film]", (m) => ({ shot: m.dataset.shot, cards: [...m.querySelectorAll("[data-card]")].map((c) => c.dataset.card), figures: m.querySelectorAll("[data-figure]").length, bubbles: m.querySelectorAll("[data-bubble]").length }));
    rows.push({ file, t: Number(t.toFixed(3)), tag, ...facts });
    console.log(file, JSON.stringify(facts));
  }
  await browser.close();
  writeFileSync(join(dir, `${name}-stills.json`), `${JSON.stringify({ stills: rows, pageErrors }, null, 1)}\n`);
}

async function chunk(browser, first, last, file, crf) {
  const page = await openFilm(browser, first / FILM_FPS);
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FILM_FPS), "-c:v", "png", "-i", "-",
    "-c:v", "libx264", "-preset", "medium", "-crf", String(crf), "-pix_fmt", "yuv420p", "-r", String(FILM_FPS), file], { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((ok, fail) => ff.on("close", (code) => (code === 0 ? ok() : fail(new Error(`ffmpeg ${code}`)))));
  const t0 = Date.now();
  for (let i = first; i <= last; i++) {
    await settle(page, i / FILM_FPS);
    const png = await page.screenshot({ type: "png" });
    if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once("drain", r));
    if ((i - first) % 150 === 0) console.log(`${file}: frame ${i} (${i - first + 1}/${last - first + 1}), ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  ff.stdin.end();
  await done;
  await page.close();
}

async function film() {
  const from = Number(opt("--from", 0)), to = Number(opt("--to", total));
  const workers = Math.max(1, Number(opt("--workers", 3))), crf = Number(opt("--crf", 20));
  const out = opt("--out", join("docs", "runs", "town-film-1", `${name}.mp4`));
  const first = Math.round(from * FILM_FPS), last = Math.min(frames, Math.round(to * FILM_FPS)) - 1;
  const tmp = resolve(opt("--tmp", join("/tmp", `town-film-${name}-${process.pid}`)));
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  const per = Math.ceil((last - first + 1) / workers);
  const parts = [];
  for (let w = 0; w < workers; w++) { const a = first + w * per, b = Math.min(last, a + per - 1); if (a <= b) parts.push({ a, b, file: join(tmp, `part-${w}.mp4`) }); }
  const { chromium } = require("playwright");
  const started = Date.now();
  await Promise.all(parts.map(async (p) => { const browser = await chromium.launch({ args: GL }); try { await chunk(browser, p.a, p.b, p.file, crf); } finally { await browser.close(); } }));
  writeFileSync(join(tmp, "list.txt"), parts.map((p) => `file '${p.file}'`).join("\n"));
  mkdirSync(resolve(out, ".."), { recursive: true });
  const join_ = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", join(tmp, "list.txt"), "-c", "copy", "-movflags", "+faststart", out], { encoding: "utf8" });
  if (join_.status !== 0) throw new Error(join_.stderr);
  rmSync(tmp, { recursive: true, force: true });
  const probe = JSON.parse(spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration,size:stream=width,height,codec_name,pix_fmt,r_frame_rate", "-of", "json", out], { encoding: "utf8" }).stdout);
  const row = { film: name, file: out, frames: last - first + 1, seconds: Number(Number(probe.format.duration).toFixed(3)), bytes: statSync(out).size, mb: Number((statSync(out).size / 1048576).toFixed(2)),
    video: probe.streams[0], crf, workers, renderSeconds: Math.round((Date.now() - started) / 1000), base, pageErrors };
  console.log(JSON.stringify(row));
  return row;
}

const dir = opt("--dir", join("/tmp", "town-film-stills", name));
if (args.includes("--stills")) await stills(stillTimes(script), dir);
else if (opt("--at")) await stills(opt("--at").split(",").map((v) => ({ t: Number(v), tag: `t${Number(v).toFixed(2).replace(".", "_")}` })), dir);
else if (args.includes("--percent")) await stills([0, 25, 50, 75, 100].map((p) => ({ t: Math.min(total - 1 / FILM_FPS, (total * p) / 100), tag: `p${String(p).padStart(3, "0")}` })), dir, "jpeg");
else {
  const row = await film();
  const log = join("docs", "runs", "town-film-1", "renders.json");
  let rows = [];
  try { rows = JSON.parse(readFileSync(log, "utf8")); } catch { rows = []; }
  rows.push({ ...row, at: new Date().toISOString() });
  writeFileSync(log, `${JSON.stringify(rows, null, 1)}\n`);
}
