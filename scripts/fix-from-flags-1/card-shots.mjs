// FIX_FROM_FLAGS_1 Part 3 (flags 9, 10): the settled roll cards on /preview/dice (behind LIVE2D_ENGINE_PREVIEW=1) — the
// owner's natural 1 on Arcana, a natural 20, an ordinary failure — after their first-view tumble; and one frame in the
// middle of the tumble. Sandbox app only. node scripts/fix-from-flags-1/card-shots.mjs <before|after>
import { createRequire } from "node:module";
import path from "node:path";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const phase = process.argv[2] ?? "after";
const port = Number(process.env.RPG_SANDBOX_APP_PORT || 3100);
if (port === 3000) throw new Error("Never the owner's app on :3000.");
const out = "docs/runs/fix-from-flags-1";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 1500 }, deviceScaleFactor: 2 });
await page.goto(`http://127.0.0.1:${port}/preview/dice?lang=en`, { waitUntil: "networkidle" });
const panel = page.locator('[data-testid="dice-settled"]');
await panel.scrollIntoViewIfNeeded();
await page.waitForTimeout(700);
if (phase === "after") await panel.screenshot({ path: path.join(out, `f9-card-tumbling-${phase}.jpg`), type: "jpeg", quality: 85 });
await page.waitForTimeout(2600);
await panel.screenshot({ path: path.join(out, `f9-f10-card-${phase}.jpg`), type: "jpeg", quality: 85 });
const read = await panel.evaluate((el) => [...el.querySelectorAll("section.moment-card")].map((card) => ({
  phase: card.getAttribute("data-phase"), word: card.querySelector('[data-testid="card-word"]')?.textContent ?? card.querySelector(".moment-word")?.textContent ?? null,
  sums: (card.textContent.match(/\d+\s*\+\s*\d+\s*=\s*\d+/g) ?? []).length, outcome: !!card.querySelector('[data-testid="card-outcome"]'),
  ruling: card.querySelector('[data-testid="card-ruling"]')?.tagName ?? null, rulingOpen: card.querySelector('details[data-testid="card-ruling"]')?.open ?? null })));
console.log(JSON.stringify(read));
await browser.close();
