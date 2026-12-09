// WORLD_1 Part 4 item 11: the show's path, headless and timed. A campaign made by the wizard from invented words →
// «Play» → the world's build runs behind the game → the world lands on the open Map page → the zoom from the village
// out to the continent, a screenshot at each level, and the time from «Play» to the world's first picture.
//
//   node scripts/world-1/show.mjs run   [--out docs/runs/world-1/show]   the whole path (the app pays: one hero, one
//                                                                        opening, the world's build)
//   node scripts/world-1/show.mjs shots [--out …]                        the screenshots again on the campaign of the
//                                                                        last run ($0)
//
// This script holds no key and calls no provider: it drives the sandbox app (the one server process that may pay,
// through its pinned door and ledger) in a headless browser. Never the owner's app: the port is the sandbox's.
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const [command] = process.argv.slice(2);
const flag = (name, fallback) => { const at = process.argv.indexOf(name); return at >= 0 ? process.argv[at + 1] : fallback; };
const port = Number(process.env.RPG_SANDBOX_APP_PORT || 3100);
if (port === 3000) throw new Error("The show's path never runs on the owner's port.");
const base = `http://127.0.0.1:${port}`;
const outDir = flag("--out", "docs/runs/world-1/show");
mkdirSync(outDir, { recursive: true });
const memoFile = path.join(outDir, "show.json");
const log = (...args) => console.log(new Date().toISOString().slice(11, 19), ...args);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Invented for this check; nothing of anyone's setting.
const WORLD = {
  title: "Oloray",
  premise: [
    "A wide continent, Oloray, entirely invented for this check: three old realms around a cold inner sea — the river kingdom of Hallowmere in the south-west, the mountain holds of Dun Varrick in the north, the merchant league of the Sarn Isles in the east — and a broken marchland between them where no crown holds.",
    "The story starts small, in the village of Pennow Ford in Hallowmere's uplands: a mill, a ferry, an alehouse called the Wet Heron, a shrine by the ford. A day's walk downriver stands the market town of Greave.",
    "Folk speak plainly; magic is rare and mistrusted; nobody in Pennow Ford has seen the sea, and the capitals are names from pedlars' tales.",
  ].join("\n"),
};
const HERO = { name: "Oswin Tarrow", words: "A ferryman's son of twenty, level 1 fighter: a spear, a round shield, a sling, 8 silver. Steady, curious, has never left the valley." };

const button = (page, name) => page.getByRole("button", { name, exact: false }).first();
async function open(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.setDefaultTimeout(120000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 300)));
  return { page, errors };
}
const shot = (page, name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
const worldView = (page, id) => page.evaluate(async (campaignId) => (await fetch(`/api/campaigns/${campaignId}/world`)).json(), id);
const zoomInfo = (page) => page.evaluate(() => {
  const el = document.querySelector('[data-testid="world-zoom"]');
  if (!el) return null;
  return { level: el.getAttribute("data-level"), z: el.getAttribute("data-z"), settled: el.getAttribute("data-settled"), max: el.getAttribute("data-max"),
    world: el.dataset.worldDrawn ?? "", region: el.dataset.regionDrawn ?? "", town: el.dataset.townDrawn ?? "", firstMs: el.dataset.worldFirstMs ?? "",
    inset: document.querySelector('[data-testid="world-inset"]')?.getAttribute("data-inset") ?? "" };
});

/** The wizard, as the owner walks it: a new world from words, a hero, the adventure, the DM, the opening. Stops at «Play». */
async function wizard(page) {
  await page.goto(`${base}/campaigns`, { waitUntil: "networkidle" });
  await page.waitForTimeout(4000); // the library reads its worlds first (pressed earlier, the world step can stay on «Loading Worlds…»)
  await button(page, /^New campaign|^Новая кампания/).click();
  await button(page, /^Create World|^Создать мир/).click();
  await page.getByLabel(/World name|World title|Название мира/i).first().fill(WORLD.title);
  await page.getByLabel(/Describe the world|Опишите мир/i).first().fill(WORLD.premise);
  const nextEnabled = () => page.waitForFunction(() => [...document.querySelectorAll("button")].some((b) => /^(Next →|Дальше →)$/.test(b.textContent.trim()) && !b.disabled), null, { timeout: 30000 });
  await page.getByRole("button", { name: /^Create World$|^Создать мир$/ }).last().click();
  if (!(await nextEnabled().then(() => true, () => false))) { await page.getByRole("button", { name: /^Create World$|^Создать мир$/ }).last().click(); await nextEnabled(); }
  log("wizard", "world made");
  await button(page, /^Next →|^Дальше →/).click();
  await page.getByLabel(/The hero's name|Имя героя/).fill(HERO.name);
  await page.locator("textarea").first().fill(HERO.words);
  const language = page.getByLabel(/Campaign language|Язык кампании/);
  if (await language.count()) await language.selectOption({ label: "English" }).catch(async () => { await language.selectOption("en").catch(() => {}); });
  await button(page, /^Build the hero|^Собрать героя/).click();
  await button(page, /^Approve the hero|^Утвердить героя/).waitFor({ timeout: 240000 });
  log("wizard", "hero built");
  await button(page, /^Approve the hero|^Утвердить героя/).click();
  await page.getByRole("heading", { name: /Who is your hero|Кто твой герой/ }).waitFor({ state: "detached", timeout: 240000 }).catch(() => {});
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: /^Next →|^Дальше →/ }).first().click();
  await page.getByRole("heading", { name: /Who runs the game|Кто ведёт игру/ }).waitFor({ timeout: 120000 });
  await button(page, /Claude Opus 5\.5/).click();
  await page.getByRole("button", { name: /^medium$|^средняя$/i }).first().click().catch(() => {});
  await shot(page, "wizard-dm");
  await page.getByRole("button", { name: /^Next →|^Дальше →/ }).last().click();
  await button(page, /^Propose the first scene|^Предложить первую сцену/).click();
  await button(page, /^Play$|^Играть$/).waitFor({ timeout: 300000 });
  for (const box of await page.getByRole("checkbox").all()) if (!(await box.isChecked())) await box.check().catch(() => {});
  await shot(page, "wizard-opening");
  log("wizard", "the opening is ready");
}

/** The three levels on the Map page's world, from the village out: a picture at rest on each and one on the way. */
async function levels(page, memo) {
  const settled = (level) => page.waitForFunction((want) => {
    const el = document.querySelector('[data-testid="world-zoom"]');
    return el && el.getAttribute("data-level") === want && el.getAttribute("data-settled") === "1" && (el.dataset[`${want}Drawn`] ?? "") !== "";
  }, level, { timeout: 60000 });
  const info = await zoomInfo(page);
  const deepest = info.max === "2" ? "town" : info.max === "1" ? "region" : "world";
  memo.levels = { deepest, shots: [] };
  const order = ["town", "region", "world"].slice(["town", "region", "world"].indexOf(deepest));
  for (const [index, level] of order.entries()) {
    const at = Date.now();
    await page.locator(`[data-level-go="${level}"]`).click();
    if (index > 0) { await page.waitForTimeout(260); await shot(page, `zoom-to-${level}`); } // on the way out
    await settled(level);
    await page.waitForTimeout(700);
    await shot(page, `level-${level}`);
    memo.levels.shots.push({ level, file: `level-${level}.png`, ms: Date.now() - at, ...(await zoomInfo(page)) });
    log("level", level, JSON.stringify(await zoomInfo(page)));
  }
}

/** The Map page with the world on it: the «World» crumb pressed once the sheet has landed. Returns when the world is drawn. */
async function toWorld(page, campaignId, name) {
  const crumb = page.locator("nav button", { hasText: name }).first();
  await crumb.waitFor({ timeout: 60000 });
  await crumb.click();
  await page.waitForFunction(() => (document.querySelector('[data-testid="world-zoom"]')?.dataset.worldDrawn ?? "") !== "", null, { timeout: 120000 });
  // the pictures show the whole pane: the page is scrolled to the map
  await page.evaluate(() => document.querySelector('[data-testid="world-level"]')?.scrollIntoView({ block: "start" }));
}

async function run() {
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const { page, errors } = await open(browser);
  const memo = { world: WORLD.title, hero: HERO.name, startedAt: new Date().toISOString(), pane: "1440x900", gl: "SwiftShader (headless)" };
  const wizardAt = Date.now();
  await wizard(page);
  memo.wizardMs = Date.now() - wizardAt;
  // «Play»: the stopwatch starts on the press.
  const play = Date.now();
  await button(page, /^Play$|^Играть$/).click();
  await page.waitForURL(/\/campaigns\/[0-9a-f-]+\/game/, { timeout: 120000 });
  const campaignId = page.url().match(/campaigns\/([0-9a-f-]{36})/)[1];
  memo.campaignId = campaignId;
  memo.gameMs = Date.now() - play;
  log("play", "the game page", memo.gameMs, "ms");
  await page.locator('[data-testid="play-surface"]').waitFor({ timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(4000);
  await shot(page, "game");
  // The Map page stays open while the build runs behind the game; the world lands on it by itself.
  await page.goto(`${base}/campaigns/${campaignId}/map`, { waitUntil: "load" });
  await page.waitForTimeout(3000);
  await shot(page, "map-before-the-world");
  memo.statuses = [];
  let view = null, last = "";
  for (let i = 0; i < 300; i++) {
    view = await worldView(page, campaignId).catch(() => null);
    const status = view?.status ?? "unread";
    if (status !== last) { memo.statuses.push({ status, ms: Date.now() - play }); log("world", status, Date.now() - play, "ms from Play"); last = status; }
    if (status === "ready" || status === "failed") break;
    await sleep(3000);
  }
  memo.readyMs = Date.now() - play;
  memo.job = view?.job ?? null;
  memo.status = view?.status ?? null;
  writeFileSync(memoFile, `${JSON.stringify(memo, null, 1)}\n`);
  if (view?.status !== "ready") { await shot(page, "world-not-ready"); await browser.close(); throw new Error(`The world did not land: ${view?.status} ${view?.job?.error ?? ""}`); }
  await toWorld(page, campaignId, view.world.name);
  memo.firstPictureMs = Date.now() - play;
  memo.worldName = view.world.name;
  memo.counts = { realms: view.world.realms.length, places: view.world.places.length, legends: view.world.legends.length };
  log("world", "first picture", memo.firstPictureMs, "ms from Play");
  await page.waitForTimeout(800);
  await shot(page, "world-first-picture");
  await levels(page, memo);
  memo.pageErrors = errors;
  writeFileSync(memoFile, `${JSON.stringify(memo, null, 1)}\n`);
  await browser.close();
  log("done", JSON.stringify({ firstPictureMs: memo.firstPictureMs, readyMs: memo.readyMs, job: memo.job }));
}

async function shots() {
  if (!existsSync(memoFile)) throw new Error("No run to shoot again.");
  const memo = JSON.parse(readFileSync(memoFile, "utf8"));
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const { page, errors } = await open(browser);
  await page.goto(`${base}/campaigns/${memo.campaignId}/map`, { waitUntil: "load" });
  const at = Date.now();
  await toWorld(page, memo.campaignId, memo.worldName);
  memo.reopenMs = Date.now() - at;
  await page.waitForTimeout(800);
  await shot(page, "world-first-picture");
  await levels(page, memo);
  memo.pageErrors = errors;
  writeFileSync(memoFile, `${JSON.stringify(memo, null, 1)}\n`);
  await browser.close();
}

if (command === "run") await run();
else if (command === "shots") await shots();
else throw new Error("run | shots");
