// ENGINE_2D_2 Part 5: the headless check of the scene's sound on the preview route —
// nothing made and nothing fetched before a user gesture; the button turns it on; the
// bed follows the place kind and its volume the weather (rain louder, with rain);
// pointing at a hotspot plays a spot sound; the button mutes it again.
//   node scripts/engine/check-scene-sound.mjs <base-url> <out.json>
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";

const { chromium } = createRequire(import.meta.url)("playwright");
const [base = "http://127.0.0.1:3107", out = "docs/runs/engine-2d-2/sound-check.json"] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.addInitScript(() => {
  const Real = window.AudioContext;
  window.__contexts = [];
  window.AudioContext = class extends Real { constructor(...args) { super(...args); window.__contexts.push(this); } };
});
const sounds = [];
page.on("request", (request) => { if (request.url().includes("/preview/live2d/sounds/")) sounds.push(request.url().split("/").pop()); });
const checks = [];
const check = (name, ok, detail = "") => { checks.push({ name, ok: !!ok, detail }); console.log(ok ? "ok  " : "FAIL", name, detail); };
const drawn = (id) => page.waitForFunction((want) => {
  const m = document.querySelector("main[data-state-key]");
  return m && document.querySelector(`button[data-state="${want}"]`)?.getAttribute("aria-pressed") === "true" && m.dataset.drawnKey === m.dataset.stateKey;
}, id, { timeout: 120_000 });

await page.goto(`${base}/preview/live2d/scene-gl?variant=a&set=painted&model=nano&state=road-day-rain&lang=en`, { waitUntil: "domcontentloaded" });
await drawn("road-day-rain");
await page.waitForTimeout(1500);
const button = page.locator("button[data-sound]");
check("off before any gesture", (await button.getAttribute("data-sound")) === "off");
check("no audio context before a gesture", (await page.evaluate(() => window.__contexts.length)) === 0);
check("no sound file fetched before a gesture", sounds.length === 0, sounds.join(","));
check("rain: the bed louder than in clear weather", Number(await button.getAttribute("data-sound-volume")) > 0.6, await button.getAttribute("data-sound-volume"));
check("rain heard", Number(await button.getAttribute("data-sound-rain")) > 0);

await button.click();
await page.waitForTimeout(2500);
check("on after the click", (await button.getAttribute("data-sound")) === "on");
check("the context runs", (await page.evaluate(() => window.__contexts.at(-1)?.state)) === "running", await page.evaluate(() => window.__contexts.at(-1)?.state));
check("the road's bed is playing", sounds.includes("road-bed.mp3"), sounds.join(","));

// point at a hotspot: a spot sound
const picks = JSON.parse(await page.$eval("[data-picks]", (node) => node.dataset.picks));
const canvas = await page.$("canvas");
const box = await canvas.boundingBox();
await page.mouse.move(box.x + picks[0][0], box.y + picks[0][1]);
await page.waitForTimeout(1500);
check("a spot sound on pointing at a hotspot", Number(await button.getAttribute("data-sound-spots")) >= 1 && sounds.some((name) => name.startsWith("road-spot")), sounds.join(","));

// another place: the bed follows the kind; clear weather is quieter
await page.$eval('button[data-state="inn-day-clear"]', (node) => node.click());
await drawn("inn-day-clear");
await page.waitForTimeout(2500);
check("the inn's bed after moving to the inn", sounds.includes("inn-bed.mp3"), sounds.join(","));
check("clear weather: the plain volume, no rain", Number(await button.getAttribute("data-sound-volume")) === 0.6 && Number(await button.getAttribute("data-sound-rain")) === 0);

await button.click();
await page.waitForTimeout(800);
check("muted again", (await button.getAttribute("data-sound")) === "off" && (await page.evaluate(() => window.__contexts.at(-1)?.state)) === "closed");
await page.screenshot({ path: out.replace(/\.json$/, ".jpg"), type: "jpeg", quality: 80 });
await browser.close();
writeFileSync(out, JSON.stringify({ passed: checks.filter((row) => row.ok).length, total: checks.length, checks, fetched: sounds }, null, 1) + "\n");
console.log(`${checks.filter((row) => row.ok).length}/${checks.length}`);
