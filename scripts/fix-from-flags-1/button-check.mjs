import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const id = "e29e8c40-6bc5-45b1-8daa-01577f01b9bf";
const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto("http://127.0.0.1:3100/campaigns");
const read = await page.evaluate(async (id) => (await fetch(`/api/visual-frame?campaignId=${id}&action=pictures`)).json(), id);
console.log("autopilot", JSON.stringify(read.settings?.autopilot ?? read.board?.settings?.autopilot));
for (const screen of ["inventory", "character"]) {
  await page.goto(`http://127.0.0.1:3100/campaigns/${id}/${screen}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(2500);
  const button = page.locator('[data-testid="starting-set"] button');
  console.log(screen, await button.count(), (await button.count()) ? await button.first().innerText() : "");
  await page.screenshot({ path: `docs/runs/fix-from-flags-1/f4-${screen}-button-after.jpg`, type: "jpeg", quality: 82 });
}
await b.close();
