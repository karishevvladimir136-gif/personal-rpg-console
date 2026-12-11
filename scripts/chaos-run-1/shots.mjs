// CHAOS_RUN_1 Part 4: a screenshot of the play surface as the owner sees it, on the sandbox app (the trusted local owner
// on loopback), at 1440 × 900, device scale 2. A browser process only — started by the run with every APP_* and *_KEY
// name removed from its environment; it reads pages and clicks nothing that pays.
//   node scripts/chaos-run-1/shots.mjs --cid <id> --out <file.png> [--path game] [--view Story] [--text "a line to scroll to"]
// --view clicks one of the play surface's view toggles (2D, Hybrid, Classic, Story) before scrolling: it pays nothing.
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const args = process.argv.slice(2);
const opt = (name, fallback = null) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const BASE = `http://127.0.0.1:${process.env.RPG_SANDBOX_APP_PORT || 3100}`;
const cid = opt("--cid"), out = opt("--out"), where = opt("--path", "game"), text = opt("--text"), view = opt("--view");
if (!cid || !out) throw new Error("--cid and --out are required");

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await page.goto(`${BASE}/campaigns`, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.goto(`${BASE}/campaigns/${encodeURIComponent(cid)}/${where}`, { waitUntil: "networkidle", timeout: 90_000 }).catch(() => {});
  await page.waitForTimeout(4000);
  if (view) {
    // the layout slider keeps moving, so Playwright never finds the button stable: click it from inside the page
    const clicked = await page.evaluate((option) => { const button = document.querySelector(`[data-layout-option="${option}"]`); button?.click(); return Boolean(button); }, view.toLowerCase());
    if (!clicked) throw new Error(`no «${view}» view on the page`);
    await page.waitForTimeout(2000);
  }
  if (text) {
    // the story can hold the line twice (a hidden copy for another layout): scroll the visible, innermost one to the top
    const scrolled = await page.evaluate((needle) => {
      const hits = [...document.querySelectorAll("p, div, li, article, section")].filter((el) => el.textContent?.includes(needle) && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden");
      const inner = hits.filter((el) => !hits.some((other) => other !== el && el.contains(other)));
      inner[0]?.scrollIntoView({ block: "start" });
      return inner.length;
    }, text.slice(0, 80));
    if (!scrolled) console.error(`the line was not found on the page: ${text.slice(0, 80)}`);
    await page.waitForTimeout(800);
  }
  // the play surface keeps animating (the battle board, the story's stream): no animations, a longer wait than the 30 s default
  await page.screenshot({ path: out, animations: "disabled", caret: "hide", timeout: 180_000 });
  console.log(JSON.stringify({ out, url: page.url(), title: await page.title() }));
} finally { await browser.close(); }
