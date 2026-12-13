// FIX_FROM_FLAGS_1 Part 1 (and later Parts): the screens of the synthetic campaign at the owner's widths, on the sandbox
// app only. Each shot is named <flag>-<screen>-<width>-<phase>.jpg; the measures (the content's right edge, the story
// column's and the prose's width, horizontal scroll) go to <out>/<phase>-measures.json.
//   node scripts/fix-from-flags-1/shots.mjs <phase: before|after> [--out docs/runs/fix-from-flags-1] [--only journal,story]
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const phase = process.argv[2] ?? "before";
const flag = (name, fallback) => { const at = process.argv.indexOf(`--${name}`); return at >= 0 ? process.argv[at + 1] : fallback; };
const outDir = flag("out", "docs/runs/fix-from-flags-1");
const only = flag("only", "")?.split(",").filter(Boolean) ?? [];
const port = Number(process.env.RPG_SANDBOX_APP_PORT || 3100);
if (port === 3000) throw new Error("Never the owner's app on :3000.");
const base = `http://127.0.0.1:${port}`;
const { campaignId } = JSON.parse(readFileSync(path.join(outDir, "campaign.json"), "utf8"));
mkdirSync(outDir, { recursive: true });

export const WIDTHS = [
  { name: "2560", viewport: { width: 2560, height: 1440 } },
  { name: "1920", viewport: { width: 1920, height: 1080 } },
  { name: "1440", viewport: { width: 1440, height: 900 } },
  { name: "390", viewport: { width: 390, height: 844 }, phone: true },
];
// flag number, screen, the page, the surface layout (game only)
const SCREENS = [
  { flag: "f2", name: "story", screen: "game", layout: "story" },
  { flag: "f2", name: "classic", screen: "game", layout: "classic" },
  { flag: "f5", name: "journal", screen: "journal" },
  { flag: "f5", name: "inventory", screen: "inventory" },
  { flag: "f5", name: "character", screen: "character" },
  { flag: "f5", name: "party", screen: "party" },
  { flag: "f5", name: "codex", screen: "codex" },
  { flag: "f7", name: "map", screen: "map" },
].filter((row) => !only.length || only.includes(row.name));

const browser = await chromium.launch();
const measures = [];
for (const width of WIDTHS) {
  const context = await browser.newContext(width.phone ? { viewport: width.viewport, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { viewport: width.viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.setDefaultTimeout(90000);
  for (const shot of SCREENS) {
    if (shot.layout) {
      await page.goto(`${base}/campaigns`, { waitUntil: "load" });
      await page.evaluate(([key, value]) => window.localStorage.setItem(key, value), [`rpg-surface-layout-v1:${campaignId}`, shot.layout]);
    }
    await page.goto(`${base}/campaigns/${campaignId}/${shot.screen}`, { waitUntil: "load" });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(2500);
    const file = `${shot.flag}-${shot.name}-${width.name}-${phase}.jpg`;
    await page.screenshot({ path: path.join(outDir, file), type: "jpeg", quality: 82 });
    const measure = await page.evaluate(() => {
      const main = document.querySelector("main") ?? document.body;
      const right = (selector) => { const box = document.querySelector(selector)?.getBoundingClientRect(); return box ? Math.round(box.right) : null; };
      const width = (selector) => { const box = document.querySelector(selector)?.getBoundingClientRect(); return box ? Math.round(box.width) : null; };
      // the rightmost edge of any visible card/panel inside the main column: where the page's content ends
      let contentRight = 0;
      for (const element of main.querySelectorAll("section, article, aside, [class*=panel], [class*=Panel], [class*=card]")) {
        const box = element.getBoundingClientRect();
        if (box.width > 40 && box.height > 20) contentRight = Math.max(contentRight, Math.round(box.right));
      }
      return {
        viewport: window.innerWidth,
        horizontalScroll: document.documentElement.scrollWidth > window.innerWidth + 1,
        mainRight: right("main"),
        contentRight,
        ribbon: width('[data-testid="ribbon"]'),
        prose: width('[data-testid="ribbon"] .gameplay-narration .prose') ?? width(".gameplay-narration .prose"),
        rail: width('[data-testid="story-rail"]'),
        thumb: width('[data-testid="scene-thumb"]'),
        composer: width('[data-testid="ribbon"] .gameplay-channel > form') ?? width(".gameplay-channel > form"),
      };
    });
    measures.push({ file, ...measure });
    console.log(file, JSON.stringify(measure));
  }
  await context.close();
}
await browser.close();
// measures of earlier runs of the same phase are kept; a file shot again is replaced
const measuresFile = path.join(outDir, `${phase}-measures.json`);
let kept = [];
try { kept = JSON.parse(readFileSync(measuresFile, "utf8")); } catch { kept = []; }
const taken = new Set(measures.map((row) => row.file));
writeFileSync(measuresFile, JSON.stringify([...kept.filter((row) => !taken.has(row.file)), ...measures], null, 1));
