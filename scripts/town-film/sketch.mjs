#!/usr/bin/env node
// TOWN_FILM_1 Part 2 item 4 ($0; run with every APP_* and *_KEY removed): the sketches the painter is given, and the
// paint check by eye (ENGINE_TOWN_0's: the layout's points ringed on the sketch and on the painting, side by side).
//   node scripts/town-film/sketch.mjs sketch [world…] [--base http://127.0.0.1:3217]
//        the bare town (film route ?sketch=<world>, 320 × 192) → docs/runs/town-film-1/sketch/<world>-sketch-320.png and,
//        as ENGINE_TOWN_0's (nearest × 4, eased to 1280 × 720), <world>-sketch.png
//   node scripts/town-film/sketch.mjs check <world> <painting> [<tag>]
//        → docs/runs/town-film-1/paint-check/<world>[-tag]-check.jpg
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { createRequire } from "node:module";
import { townViewLayout } from "../../src/lib/town-view/layout.ts";

const require = createRequire(import.meta.url);
const GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
const args = process.argv.slice(2);
const opt = (key, fallback = null) => (args.includes(key) ? args[args.indexOf(key) + 1] : fallback);
const base = opt("--base", "http://127.0.0.1:3217");
if (/:3000(\/|$)/.test(base)) { console.error("port 3000 is the owner's app: refused"); process.exit(2); }
const positional = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
const [command, ...rest] = positional;
export const SKETCH_DIR = "docs/runs/town-film-1/sketch";
const CHECK_DIR = "docs/runs/town-film-1/paint-check";

function python(code, ...argv) {
  const run = spawnSync("python3", ["-I", "-c", code, ...argv], { encoding: "utf8" });
  if (run.status !== 0) throw new Error(run.stderr);
  return run.stdout.trim();
}

if (command === "sketch") {
  mkdirSync(SKETCH_DIR, { recursive: true });
  const { chromium } = require("playwright");
  const browser = await chromium.launch({ args: GL });
  const page = await browser.newPage({ viewport: { width: 320, height: 192 }, deviceScaleFactor: 1 });
  for (const world of rest.length ? rest : ["sol-hall", "sol-screen"]) {
    await page.goto(`${base}/preview/live2d/town/film?sketch=${world}`, { waitUntil: "networkidle", timeout: 180_000 });
    await page.waitForSelector("main[data-drawn]:not([data-drawn=''])", { timeout: 120_000 });
    await page.waitForTimeout(500);
    const png = await page.$eval("canvas", (c) => c.toDataURL("image/png"));
    const small = join(SKETCH_DIR, `${world}-sketch-320.png`), big = join(SKETCH_DIR, `${world}-sketch.png`);
    writeFileSync(small, Buffer.from(png.split(",")[1], "base64"));
    console.log(world, python("import sys\nfrom PIL import Image\nim = Image.open(sys.argv[1]).convert('RGB')\nprint(im.size)\nim.resize((im.width * 4, im.height * 4), Image.NEAREST).resize((1280, 720), Image.LANCZOS).save(sys.argv[2])", small, big), small, big);
  }
  await browser.close();
} else if (command === "check") {
  const [world, painting, tag] = rest;
  const sketch = existsSync(join(SKETCH_DIR, `${world}-sketch.png`)) ? join(SKETCH_DIR, `${world}-sketch.png`) : join("docs/runs/engine-town-0/sketch", `${world}-sketch.png`);
  const points = townViewLayout(world).spots.filter((row) => row.kind || row.id === "square").map((row) => ({ name: row.id.replace("_house", " H"), x: row.x, y: row.y }));
  mkdirSync(CHECK_DIR, { recursive: true });
  const out = join(CHECK_DIR, `${world}${tag ? `-${tag}` : ""}-check.jpg`);
  python(`import sys, json
from PIL import Image, ImageDraw
pts = json.loads(sys.argv[3]); W, H = 960, 540
sheet = Image.new('RGB', (W * 2, H), (20, 20, 20))
for i, path in enumerate([sys.argv[1], sys.argv[2]]):
    im = Image.open(path).convert('RGB').resize((W, H), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    for p in pts:
        x, y = p['x'] * W, p['y'] * H
        d.ellipse((x - 22, y - 22, x + 22, y + 22), outline=(255, 40, 200), width=3)
        d.text((x + 26, y - 7), p['name'], fill=(255, 255, 255))
    d.text((8, 6), sys.argv[5] + (' sketch' if i == 0 else ' painting'), fill=(255, 255, 255))
    sheet.paste(im, (i * W, 0))
sheet.save(sys.argv[4], quality=88)`, sketch, painting, JSON.stringify(points), out, world);
  console.log(out);
} else {
  console.error("usage: sketch.mjs sketch [world…] | check <world> <painting> [tag]");
  process.exit(2);
}
