// FIX_PLAY_1 Part 4: the headless check of the roll card's new lines where no sandbox runs (this cloud container has no
// Docker daemon, so tests/game-screen-headless.test.mjs — which gains the same case on a sandbox — skips here). On the
// synthetic turns of `/preview/live2d/turn-2b` (behind LIVE2D_ENGINE_PREVIEW=1): the interface line under a roll the DM
// left untold — on the play surface's card and in the game screen's timeline; a told card has none; a ruling's three
// lines and the card's «Outcome:» line; the out-of-game note under the prose, labelled; Russian; a phone. Nothing is sent.
//   node scripts/engine/fix-play-1-check.mjs <base-url> <out-dir>
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const [base = "http://127.0.0.1:3118", outDir = "docs/runs/fix-play-1/checks"] = process.argv.slice(2);
if ((new URL(base).port || "80") === "3000" && process.env.RPG_TEST_ALLOW_OWNER_PORT !== "1") throw new Error("port 3000 is the owner's app; refused");
mkdirSync(outDir, { recursive: true });
const result = { base, at: new Date().toISOString(), steps: [], errors: [], offsite: [] };
const step = (name, ok, detail = {}) => { result.steps.push({ name, ok: !!ok, ...detail }); console.log(`${ok ? "PASS" : "FAIL"} ${name}`, JSON.stringify(detail).slice(0, 240)); };
const browser = await chromium.launch();
result.browser = `chromium ${browser.version()}`;
const own = new URL(base).host;
const watch = (context, page) => {
  page.on("pageerror", (error) => result.errors.push(String(error).slice(0, 300)));
  page.on("console", (message) => { if (message.type() === "error") result.errors.push(message.text().slice(0, 300)); });
  context.on("request", (request) => { try { const u = new URL(request.url()); if (/^https?:|^wss?:/.test(u.protocol) && u.host !== own) result.offsite.push(`${request.method()} ${u.host}${u.pathname}`); } catch { /* data: */ } });
};
const shot = (page, name) => page.screenshot({ path: path.join(outDir, `${name}.jpg`), type: "jpeg", quality: 82, fullPage: true });
const open = async (lang, viewport = { width: 1440, height: 900 }, extra = {}) => {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, ...extra });
  const page = await context.newPage();
  watch(context, page);
  await page.goto(`${base}/preview/live2d/turn-2b?lang=${lang}`, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="turn-preview-2b"]');
  return { context, page };
};
const read = (page) => page.evaluate(() => {
  const text = (el) => el?.textContent?.trim() ?? null;
  const q = (selector) => document.querySelector(selector);
  const ruling = q('[data-preview-turn="ruled"] [data-testid="card-ruling"]');
  const timeline = q('[data-testid="timeline-preview"]');
  const prose = timeline?.querySelector(".prose");
  const note = timeline?.querySelector('[data-testid="out-of-game"]');
  return {
    untold: text(q('[data-preview-turn="untold"] [data-testid="roll-untold"]')),
    untoldRole: q('[data-preview-turn="untold"] [data-testid="roll-untold"]')?.getAttribute("role") ?? null,
    untoldLast: q('[data-preview-turn="untold"] [data-testid="roll-untold"]')?.parentElement?.lastElementChild === q('[data-preview-turn="untold"] [data-testid="roll-untold"]'),
    toldCards: [...document.querySelectorAll('[data-preview-turn="crit"] [data-testid="roll-untold"], [data-preview-turn="ruled"] [data-testid="roll-untold"]')].length,
    ruling: ruling ? [...ruling.querySelectorAll("dt")].map((dt) => `${dt.textContent}=${dt.nextElementSibling?.textContent ?? ""}`) : null,
    outcome: text(q('[data-preview-turn="ruled"] [data-testid="card-outcome"]')),
    timelineUntold: text(timeline?.querySelector('[data-testid="roll-untold"]')),
    oog: note ? { label: text(note.firstElementChild), notes: [...note.children].slice(1).map((el) => el.textContent), role: note.getAttribute("role"),
      afterProse: !!prose && !!(prose.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING), inProse: !!prose?.textContent?.includes("Out of game") || !!prose?.textContent?.includes("Вне игры") } : null,
  };
});

// ---- English, desktop ----
{
  const { context, page } = await open("en");
  const en = await read(page);
  step("untold: the interface line under the card — «The DM did not say what came of this roll», a note, the card's last line",
    en.untold === "The DM did not say what came of this roll" && en.untoldRole === "note" && en.untoldLast, en);
  step("a told card carries no such line (the crit, the ruled card)", en.toldCards === 0, { toldCards: en.toldCards });
  step("the ruling's three lines on the card: Check, Cost, Ceiling", JSON.stringify(en.ruling) === JSON.stringify([
    "Check=Arcana, normal: no Detect Magic in the book", "Cost=a minute standing still; the constable keeps walking", "Ceiling=where it is and how strong, not what it is"]), { ruling: en.ruling });
  step("the card's «Outcome:» line mirrors the told outcome", en.outcome === "Outcome: Something pulls under the third pile, like a cold current.", { outcome: en.outcome });
  step("the game screen's timeline: the same interface line under the untold card", en.timelineUntold === "The DM did not say what came of this roll", { timelineUntold: en.timelineUntold });
  step("out of game: a labelled grey note under the prose, not in it", en.oog?.label === "Out of game" && en.oog.role === "note" && en.oog.afterProse && !en.oog.inProse
    && en.oog.notes[0] === "(Out of game: I rolled for you — the dice are the server's.)", en.oog ?? {});
  await page.locator('[data-preview-turn="untold"]').screenshot({ path: path.join(outDir, "fp1-untold-card-en.jpg"), type: "jpeg", quality: 82 });
  await page.locator('[data-preview-turn="ruled"]').screenshot({ path: path.join(outDir, "fp1-ruled-card-en.jpg"), type: "jpeg", quality: 82 });
  await page.locator('[data-testid="timeline-preview"]').screenshot({ path: path.join(outDir, "fp1-timeline-en.jpg"), type: "jpeg", quality: 82 });
  await shot(page, "fp1-desktop-en");
  await context.close();
}

// ---- Russian ----
{
  const { context, page } = await open("ru");
  const ru = await read(page);
  step("Russian: «Ведущий не сказал, чем кончился этот бросок» on the card and in the timeline", ru.untold === "Ведущий не сказал, чем кончился этот бросок"
    && ru.timelineUntold === ru.untold, { untold: ru.untold, timeline: ru.timelineUntold });
  step("Russian: «Проверка», «Цена», «Предел», «Исход:», «Вне игры»", (ru.ruling ?? []).map((row) => row.split("=")[0]).join(",") === "Проверка,Цена,Предел"
    && /^Исход:/.test(ru.outcome ?? "") && ru.oog?.label === "Вне игры", { ruling: ru.ruling, outcome: ru.outcome, oog: ru.oog?.label });
  await page.locator('[data-testid="timeline-preview"]').screenshot({ path: path.join(outDir, "fp1-timeline-ru.jpg"), type: "jpeg", quality: 82 });
  await context.close();
}

// ---- a phone ----
{
  const { context, page } = await open("en", { width: 390, height: 844 }, { isMobile: true, hasTouch: true });
  const phone = await read(page);
  const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  step("phone: the untold line and the ruling show and fit the width", phone.untold === "The DM did not say what came of this roll" && !!phone.ruling && fits, { fits });
  await page.locator('[data-preview-turn="untold"]').screenshot({ path: path.join(outDir, "fp1-untold-card-phone.jpg"), type: "jpeg", quality: 82 });
  await context.close();
}

await browser.close();
step("no page errors; nothing left this server", result.errors.length === 0 && result.offsite.length === 0, { errors: result.errors.slice(0, 5), offsite: result.offsite.slice(0, 5) });
result.passed = result.steps.filter((row) => row.ok).length;
result.total = result.steps.length;
writeFileSync(path.join(outDir, "check.json"), JSON.stringify(result, null, 2) + "\n");
console.log(`${result.passed}/${result.total} passed`);
process.exit(result.passed === result.total ? 0 : 1);
