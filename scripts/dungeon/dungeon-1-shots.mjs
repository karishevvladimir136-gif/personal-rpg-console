// DUNGEON_1 Part 4: six screenshots of the synthetic mine's 20-turn walk on the preview page, plus each shot's payload
// counts read off the page. Only against an isolated server: PREVIEW_URL (never the owner's 127.0.0.1:3000).
//   PREVIEW_URL=http://127.0.0.1:3417 node scripts/dungeon/dungeon-1-shots.mjs [--paint] [--out docs/runs/dungeon-1/shots]
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { previewTarget } from "../../tests/preview-target.mjs";

const { chromium } = createRequire(import.meta.url)("playwright"); // the machine's Playwright (NODE_PATH), as the town shots do
const args = process.argv.slice(2);
const out = args.includes("--out") ? args[args.indexOf("--out") + 1] : "docs/runs/dungeon-1/shots";
const paint = args.includes("--paint");
const { base, skip } = previewTarget();
if (!base) { console.log(`skipped: ${skip}`); process.exit(0); }
mkdirSync(out, { recursive: true });

const SHOTS = [
  { name: "1-adit-torchlight", turn: 1, what: "turn 1: the adit in the torch's light; the rest of level 1 not in the payload" },
  { name: "2-locked-store", turn: 3, what: "turn 3: the store door found locked; the room behind it not in the payload" },
  { name: "3-foes-in-brazier-light", turn: 7, what: "turn 7: round the bend — scavengers in the brazier's light, the walk stopped, the fight on the level's grid" },
  { name: "4-level-1-remembered", turn: 12, level: 1, what: "turn 12: on level 2; level 1's tab, remembered — furniture, no occupants, no light" },
  { name: "5-level-3-fungus", turn: 16, what: "turn 16: the old gallery on level 3 in fungus glow" },
  { name: "6-back-on-level-1", turn: 20, what: "turn 20: back on level 1, the hatch by the spoil heap found" },
];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2 });
const results = [];
for (const shot of SHOTS) {
  const query = new URLSearchParams({ turn: String(shot.turn), lang: "en", ...(shot.level ? { level: String(shot.level) } : {}), ...(paint ? { paint: "1" } : {}) });
  await page.goto(`${base}/preview/live2d/dungeon?${query}`, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="dungeon-map"] canvas', { timeout: 60_000 });
  await page.waitForTimeout(paint ? 1500 : 500);
  const counts = await page.locator('[data-testid="dungeon-counts"]').innerText().catch(() => "");
  await page.screenshot({ path: `${out}/${shot.name}.png` });
  results.push({ ...shot, counts, painted: paint });
  console.log(`${shot.name}: ${counts}`);
}
await browser.close();
writeFileSync(`${out}/shots.json`, JSON.stringify(results, null, 2));
