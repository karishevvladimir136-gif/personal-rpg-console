// TWO_HANDS_1 Part 5: the scripted walk-through on the sandbox app (Playwright; the app is the one server process that
// may pay — OpenRouter pinned and fal, through the app's own doors; this script holds no key and calls no provider).
//   wizard <outDir> [--no-look]   a fresh campaign by the wizard: synthetic world words, a hero, the adventure, Claude Opus
//                                  5.5 as the DM, «The look of this world» (three looks, the first picked), the opening, Play
//   play <outDir> [--turns 12]    twelve turns made by clicks on the surface (a mark, a way out, a building, one «talk»,
//                                  one «take»), each sent with Enter; per step the stopwatch and desktop + phone screenshots
// The stopwatch per step: the DM's turn time (send → committed), the walk (phases seen), the time to the sketch and to the
// painting of the place that opens (from the send and from the arrival), whether the look-ahead had the place's sheet
// before the click (read from the board at click time), and the lifecycle's own timeline (window.__twoHands).
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const [command, outDir] = process.argv.slice(2);
const flag = (name, fallback) => { const at = process.argv.indexOf(name); return at >= 0 ? process.argv[at + 1] : fallback; };
const base = `http://127.0.0.1:${process.env.RPG_SANDBOX_APP_PORT || 3100}`;
mkdirSync(path.join(outDir, "shots"), { recursive: true });
const log = (...args) => console.log(new Date().toISOString().slice(11, 19), ...args);
const memoFile = path.join(outDir, "campaign.json");

const WORLD = {
  title: "The Ember Fens",
  premise: [
    "A low country of peat bogs, reed lakes and willow causeways under a pale sky, entirely invented for this walk-through.",
    "Its one market town, Saltwick, stands on a hill of grey stone above the fens: a square with a covered market, a coaching inn called the Lantern and Hook, a chapel of the Drowned Saint, a ropewalk and a tollgate on the north causeway.",
    "Two days east along the causeway lies Mossgate, a village of reed-thatched houses on stilts; a ruined watchtower stands on the only rise between them.",
    "Peat-cutters have been finding old bronze in the bog and the toll-keeper has gone missing. Folk speak plainly; magic is rare and feared.",
  ].join("\n"),
};
const HERO = { name: "Ysolde Marr", words: "A wiry fen-guide in her thirties, level 2 ranger: a longbow, a skinning knife, a coil of rope, a lantern, 12 silver. Quiet, observant, owes the toll-keeper a favour." };
const LOOK = "Muted watercolour and ink, grey-green fens under a pale sky, low warm lamplight, weathered stone and reed thatch, the manner of an old travel book's plates.";

async function newPage(browser, phone = false) {
  const context = await browser.newContext(phone ? { viewport: { width: 400, height: 860 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.setDefaultTimeout(120000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 300)));
  await page.goto(`${base}/campaigns`, { waitUntil: "load" });
  return { context, page, errors };
}
const shot = async (page, name) => { await page.screenshot({ path: path.join(outDir, "shots", `${name}.png`) }); };
const button = (page, name) => page.getByRole("button", { name, exact: false }).first();

// ---------------------------------------------------------------------------------------------------------------------
async function wizard() {
  const browser = await chromium.launch();
  const { page } = await newPage(browser);
  const step = async (name) => { await shot(page, `wizard-${name}`); log("wizard", name); };
  await page.goto(`${base}/campaigns`, { waitUntil: "networkidle" });
  // The library loads its worlds itself and hands them to the wizard: pressed earlier, the world step stays on «Loading
  // Worlds…» (an existing race, recorded in the report) — so the list is waited for first.
  await page.waitForTimeout(4000);
  await button(page, /^New campaign|^Новая кампания/).click();
  await step("0-open");
  // World: a new world from the words above.
  await button(page, /^Create World|^Создать мир/).click();
  await page.getByLabel(/World name|World title|Название мира/i).first().fill(WORLD.title);
  await page.getByLabel(/Describe the world|Опишите мир/i).first().fill(WORLD.premise);
  await step("1-world");
  const nextEnabled = () => page.waitForFunction(() => [...document.querySelectorAll("button")].some((b) => /^(Next →|Дальше →)$/.test(b.textContent.trim()) && !b.disabled), null, { timeout: 30000 });
  await page.getByRole("button", { name: /^Create World$|^Создать мир$/ }).last().click();
  // the dev server's first compile of the world route can answer 500 once: one more press
  if (!(await nextEnabled().then(() => true, () => false))) { await page.getByRole("button", { name: /^Create World$|^Создать мир$/ }).last().click(); await nextEnabled(); }
  await button(page, /^Next →|^Дальше →/).click();
  // Hero
  await page.getByLabel(/The hero's name|Имя героя/).fill(HERO.name);
  await page.locator("textarea").first().fill(HERO.words);
  const language = page.getByLabel(/Campaign language|Язык кампании/);
  if (await language.count()) await language.selectOption({ label: "English" }).catch(async () => { await language.selectOption("en").catch(() => {}); });
  await step("2-hero");
  await button(page, /^Build the hero|^Собрать героя/).click();
  await button(page, /^Approve the hero|^Утвердить героя/).waitFor({ timeout: 240000 });
  await step("3-hero-built");
  await button(page, /^Approve the hero|^Утвердить героя/).click();
  // Adventure
  await page.getByRole("heading", { name: /Who is your hero|Кто твой герой/ }).waitFor({ state: "detached", timeout: 240000 }).catch(() => {});
  await page.waitForTimeout(1500);
  await step("4-adventure");
  await page.getByRole("button", { name: /^Next →|^Дальше →/ }).first().click();
  // DM: Claude Opus 5.5, usual depth medium, important high; the look of this world.
  await page.getByRole("heading", { name: /Who runs the game|Кто ведёт игру/ }).waitFor({ timeout: 120000 });
  await button(page, /Claude Opus 5\.5/).click();
  // the usual depth: the first «medium» of the two button rows (the owner's choice, to keep the ceiling)
  await page.getByRole("button", { name: /^medium$|^средняя$/i }).first().click().catch(() => {});
  if (!process.argv.includes("--no-look")) {
    await page.getByLabel(/The world's look in your words|Облик мира своими словами/i).fill(LOOK).catch(async () => { await page.locator("textarea").last().fill(LOOK); });
    await button(page, /^Draw three looks|^Нарисовать три облика/).click();
    await button(page, /^Use this look|^Взять этот облик/).waitFor({ timeout: 240000 });
    await step("5-look");
    await page.locator("[data-look-step]").getByRole("radio").first().click(); // the first of the three looks
    await button(page, /^Use this look|^Взять этот облик/).click();
    await page.waitForTimeout(3000);
    await step("6-look-picked");
  }
  await step("7-dm");
  await page.getByRole("button", { name: /^Next →|^Дальше →/ }).last().click();
  // The first scene
  await button(page, /^Propose the first scene|^Предложить первую сцену/).click();
  await button(page, /^Play$|^Играть$/).waitFor({ timeout: 300000 });
  for (const box of await page.getByRole("checkbox").all()) if (!(await box.isChecked())) await box.check().catch(() => {});
  await step("8-opening");
  await button(page, /^Play$|^Играть$/).click();
  await page.waitForURL(/\/campaigns\/[0-9a-f-]+\/game/, { timeout: 120000 });
  const campaignId = page.url().match(/campaigns\/([0-9a-f-]{36})/)[1];
  writeFileSync(memoFile, JSON.stringify({ campaignId, createdAt: new Date().toISOString(), world: WORLD.title, hero: HERO.name, look: process.argv.includes("--no-look") ? null : LOOK }, null, 1));
  await page.locator('[data-testid="play-surface"]').waitFor({ timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(5000);
  await step("9-surface");
  log("campaign", campaignId);
  await browser.close();
}

// ---------------------------------------------------------------------------------------------------------------------
const surfaceInfo = (page) => page.evaluate(() => {
  const el = document.querySelector('[data-testid="play-surface"]');
  if (!el) return null;
  const read = (name) => el.getAttribute(name) ?? "";
  return { view: read("data-view"), location: read("data-location"), stage: read("data-place-stage"), painting: read("data-painting"), picture: read("data-picture"),
    walk: read("data-walk"), key: read("data-state-key"), drawn: read("data-drawn-key"), toward: read("data-toward"), lookahead: read("data-lookahead") };
});
async function board(page, campaignId) {
  return page.evaluate(async (id) => (await fetch(`/api/campaigns/${id}/live2d`)).json(), campaignId);
}
async function playRead(page, campaignId) {
  return page.evaluate(async (id) => (await fetch(`/api/campaigns/${id}/play`)).json(), campaignId);
}
async function snapshot(page, campaignId) {
  return page.evaluate(async (id) => (await fetch(`/api/campaigns/${id}`)).json(), campaignId);
}
const drawnNow = (page) => page.waitForFunction(() => { const el = document.querySelector('[data-testid="play-surface"]'); return el && el.getAttribute("data-state-key") && el.getAttribute("data-state-key") === el.getAttribute("data-drawn-key"); }, null, { timeout: 120000 }).catch(() => {});

/** Clicks the thing whose intent the picker chooses and runs the verb; returns what was clicked. */
async function clickThing(page, choose) {
  const picks = JSON.parse((await page.locator("[data-picks]").first().getAttribute("data-picks")) ?? "[]");
  const pick = choose(picks);
  if (!pick) return null;
  const bounds = await page.locator("[data-picks] canvas").first().boundingBox();
  await page.mouse.move(bounds.x + pick[0], bounds.y + pick[1]);
  await page.waitForTimeout(250);
  await page.mouse.click(bounds.x + pick[0], bounds.y + pick[1]);
  await page.waitForTimeout(500);
  return pick[2];
}

async function play() {
  const memo = JSON.parse(readFileSync(memoFile, "utf8"));
  const campaignId = memo.campaignId;
  const turns = Number(flag("--turns", 12));
  const stepsFile = path.join(outDir, "steps.json");
  const steps = existsSync(stepsFile) ? JSON.parse(readFileSync(stepsFile, "utf8")) : [];
  const browser = await chromium.launch();
  const { page, errors } = await newPage(browser);
  await page.goto(`${base}/campaigns/${campaignId}/game`, { waitUntil: "load" });
  await page.locator('[data-testid="play-surface"]').waitFor();
  await drawnNow(page);
  const did = { talk: steps.some((row) => row.verb === "talk"), take: steps.some((row) => row.verb === "take") };
  const visited = new Set(steps.map((row) => row.destinationId).filter(Boolean));
  const firstOfRun = steps.length + 1;
  for (let n = steps.length + 1; n <= turns; n++) {
    await drawnNow(page);
    // the composer clears the finished turn's attempt a little after the record says «committed»: wait for a free box
    await page.waitForFunction(() => { const area = document.querySelector('[data-testid="surface-box"] textarea'); return area && !area.disabled && !area.value.trim(); }, null, { timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(3000);
    const before = await surfaceInfo(page);
    const snap = await snapshot(page, campaignId);
    const names = new Map(snap.locations.map((row) => [row.id, row.name]));
    const here = snap.publicState.current_location_id;
    let verb = null, clicked = null, destinationName = null, extra = "";
    const used = new Set(steps.map((row) => row.sentence));
    // `--type "<words>"`: this run's first step is typed (the other hand), e.g. to take the party somewhere the records
    // do not hold yet; every other step is a click.
    const typed = n === firstOfRun ? flag("--type", null) : null;
    const fresh = (text) => ![...used].some((done) => done.startsWith(text));
    // The plan: on a scene — one «talk» to a person, one «take» of an object (from step 3), else a way out to a place not
    // yet visited, else an exit hotspot not used yet; on the map — a mark not yet visited (a building in a town first);
    // last, a «look» at something not looked at yet.
    const readPicks = async () => JSON.parse((await page.locator("[data-picks]").first().getAttribute("data-picks")) ?? "[]");
    let lastClick = null;
    const viaRow = async (pick, chosen, words = "") => {
      lastClick = async () => {
        clicked = await clickThing(page, () => pick);
        const row = page.locator(`[data-testid="action-row"] [data-verb="${chosen}"]`);
        if (await row.count()) await row.click(); // a single-verb thing writes at once
      };
      await lastClick();
      verb = chosen; extra = words;
    };
    if (typed) {
      const area = page.locator('[data-testid="surface-box"] textarea');
      await area.focus();
      await page.keyboard.type(typed);
      verb = "typed"; clicked = null;
    }
    if (!verb && before.view === "scene") {
      const picks = await readPicks();
      const person = picks.find((row) => /^I approach /.test(row[2]));
      const object = picks.find((row) => /^I examine /.test(row[2]) && fresh(`I take ${row[2].replace(/^I examine |\.$/g, "")}`));
      if (!did.talk && person) { await viaRow(person, "talk", "Good day to you. What news on the causeway — and has anyone seen the toll-keeper?"); did.talk = true; }
      else if (!did.take && object && steps.length >= 2) { await viaRow(object, "take"); did.take = true; }
      if (!verb) {
        const ways = await page.locator("[data-exit]").evaluateAll((rows) => rows.map((el) => [el.getAttribute("data-exit"), el.textContent.replace(/^→\s*/, "")]));
        const way = ways.find(([id]) => !visited.has(id) && id !== here);
        if (way) { lastClick = async () => { await page.locator(`[data-exit="${way[0]}"]`).click(); }; await lastClick(); clicked = `→ ${way[1]}`; verb = "go"; }
      }
      if (!verb) {
        const words = (text) => new Set(text.toLocaleLowerCase().split(/[^\p{L}]+/u).filter((word) => word.length > 3 && !["the", "road", "door"].includes(word)));
        const seenWords = [...visited, here].flatMap((id) => [...words(names.get(id) ?? "")]);
        const backward = (text) => { const w = [...words(text.replace(/^I go to /, ""))]; return w.length > 0 && w.every((word) => seenWords.includes(word)); };
        const exit = picks.find((row) => /^I go to /.test(row[2]) && fresh(row[2]) && !backward(row[2])) ?? picks.find((row) => /^I go to /.test(row[2]) && fresh(row[2]));
        if (exit) await viaRow(exit, "go");
      }
    }
    if (!verb) {
      if (before.view === "scene") { await page.locator('[data-view-tab="map"]').click(); await drawnNow(page); await page.waitForTimeout(1500); }
      const marks = await readPicks();
      const mark = marks.find((row) => /^We go to /.test(row[2]) && ![...visited].some((id) => row[2] === `We go to ${names.get(id)}.`) && row[2] !== `We go to ${names.get(here)}.`);
      if (mark) { lastClick = async () => { clicked = await clickThing(page, () => mark); }; await lastClick(); verb = "go"; }
    }
    if (!verb) {
      // back on the scene, a «look» at something not looked at yet
      if ((await surfaceInfo(page)).view !== "scene") { await page.locator('[data-view-tab="scene"]').click(); await drawnNow(page); await page.waitForTimeout(1500); }
      const picks = await readPicks();
      const look = picks.find((row) => fresh(row[2])) ?? picks.find((row) => /^I go to /.test(row[2])) ?? picks[0];
      if (look) await viaRow(look, /^I go to /.test(look[2]) ? "go" : "look");
    }
    const box = page.locator('[data-testid="surface-box"] textarea');
    await page.waitForTimeout(400);
    let sentence = await box.inputValue();
    if (!sentence.trim() && lastClick) {
      // once more, a few seconds later (the box was still held by the previous turn)
      await page.waitForTimeout(5000);
      await lastClick();
      await page.waitForTimeout(600);
      sentence = await box.inputValue();
    }
    if (!sentence.trim()) { log(n, "no sentence written; stopping"); break; }
    if (extra) { await box.focus(); await page.keyboard.press("End"); await page.keyboard.type(extra); sentence = await box.inputValue(); }
    const toward = (await surfaceInfo(page)).toward || null;
    destinationName = toward ? names.get(toward) ?? null : null;
    const boardAtClick = await board(page, campaignId);
    const sheetBefore = toward ? boardAtClick.scenes.some((row) => row.locationId === toward) : null;
    await shot(page, `step-${String(n).padStart(2, "0")}-a-sentence`);
    // Send with Enter; the stopwatch starts.
    const committedBefore = (await playRead(page, campaignId)).turns.filter((row) => row.status === "committed").length;
    const sent = Date.now();
    await page.evaluate(() => { window.__twoHandsMarks = { sent: Date.now() }; });
    await box.press("Enter");
    const walkPhases = new Set();
    let committedAt = null, arrivedAt = null, sketchAt = null, paintAt = null, midShot = false, opened = null, status = null, recorded = null;
    const deadline = sent + 420000;
    while (Date.now() < deadline) {
      await page.waitForTimeout(400);
      const info = await surfaceInfo(page);
      if (info?.walk) walkPhases.add(info.walk);
      if (info?.walk === "walking" && !midShot) { midShot = true; await shot(page, `step-${String(n).padStart(2, "0")}-b-walk`); }
      // a roll card or a pause: the player's «Onward»
      const onward = page.getByRole("button", { name: /^(Onward|Дальше|Roll|Бросить)/ }).first();
      if (await onward.isVisible().catch(() => false) && await onward.isEnabled().catch(() => false)) { await onward.click().catch(() => {}); log(n, "pressed", await onward.textContent().catch(() => "")); }
      if (!committedAt) {
        const turnsNow = (await playRead(page, campaignId)).turns;
        const latest = turnsNow.at(-1);
        status = latest?.status ?? null;
        if (turnsNow.filter((row) => row.status === "committed").length > committedBefore && latest?.status === "committed") committedAt = Date.now();
        if (latest?.status === "failed") { status = `failed: ${latest.failure ?? ""}`; break; }
      }
      if (committedAt && !recorded) recorded = (await snapshot(page, campaignId)).publicState.current_location_id;
      // arrival: the walk is over and the surface shows the place the record names (or the town it is in)
      const showsRecord = recorded && (info?.location === recorded || (recorded !== here && info?.view === "town" && info?.location && names.get(info.location) !== undefined && info.location !== here) || (recorded === here));
      if (committedAt && !info?.walk && !arrivedAt && showsRecord) { arrivedAt = Date.now(); opened = { view: info?.view, location: info?.location }; }
      if (arrivedAt && info?.view === "scene" && info.key && info.key === info.drawn && !sketchAt) sketchAt = Date.now();
      if (arrivedAt && info?.view === "scene" && info.picture === "yes" && !paintAt) paintAt = Date.now();
      const settled = arrivedAt && (info?.view !== "scene" || paintAt || (Date.now() - arrivedAt > 75000) || info?.painting === "failed" || (info?.painting === "none" && info?.stage === "sketched"));
      if (settled) break;
    }
    const after = await surfaceInfo(page);
    await shot(page, `step-${String(n).padStart(2, "0")}-c-after`);
    const snapAfter = await snapshot(page, campaignId);
    const hereAfter = snapAfter.publicState.current_location_id;
    if (hereAfter) visited.add(hereAfter);
    if (toward) visited.add(toward);
    // The phone: the same campaign at 400 px after the step.
    const phone = await newPage(browser, true);
    await phone.page.goto(`${base}/campaigns/${campaignId}/game`, { waitUntil: "load" });
    await phone.page.locator('[data-testid="play-surface"]').waitFor().catch(() => {});
    await drawnNow(phone.page);
    await phone.page.waitForTimeout(1500);
    await shot(phone.page, `step-${String(n).padStart(2, "0")}-d-phone`);
    await phone.context.close();
    const timeline = await page.evaluate(() => window.__twoHands?.timeline ?? []);
    const row = {
      n, verb, clicked, sentence, destinationId: toward, destination: destinationName, sheetBeforeClick: sheetBefore, status,
      openedSheetBeforeClick: hereAfter !== here ? boardAtClick.scenes.some((scene) => scene.locationId === hereAfter) : null,
      dmTurnS: committedAt ? (committedAt - sent) / 1000 : null, walk: [...walkPhases], arrivedS: arrivedAt ? (arrivedAt - sent) / 1000 : null,
      opened, placeAfter: names.get(hereAfter) ?? snapAfter.locations.find((loc) => loc.id === hereAfter)?.name ?? null, moved: hereAfter !== here,
      view: after?.view, stage: after?.stage, painting: after?.painting,
      sketchFromSendS: sketchAt ? (sketchAt - sent) / 1000 : null, sketchFromArrivalS: sketchAt && arrivedAt ? (sketchAt - arrivedAt) / 1000 : null,
      paintFromSendS: paintAt ? (paintAt - sent) / 1000 : null, paintFromArrivalS: paintAt && arrivedAt ? (paintAt - arrivedAt) / 1000 : null,
      lookahead: after?.lookahead?.split(",").filter(Boolean).map((id) => snapAfter.locations.find((loc) => loc.id === id)?.name ?? id) ?? [],
      timeline: timeline.filter((event) => event.at >= sent - 1000).map((event) => ({ t: (event.at - sent) / 1000, event: event.event, place: snapAfter.locations.find((loc) => loc.id === event.locationId)?.name ?? event.locationId, stage: event.stage, detail: event.detail })),
    };
    steps.push(row);
    writeFileSync(stepsFile, JSON.stringify(steps, null, 1));
    log(n, verb, JSON.stringify(sentence).slice(0, 80), "| dm", row.dmTurnS, "| walk", row.walk.join(">"), "| sketch", row.sketchFromArrivalS, "| paint", row.paintFromArrivalS, "| sheet before", row.sheetBeforeClick ?? row.openedSheetBeforeClick, "| at", row.placeAfter);
    if (status?.startsWith("failed")) { log("the turn failed; stopping"); break; }
  }
  writeFileSync(path.join(outDir, "errors.json"), JSON.stringify(errors, null, 1));
  await browser.close();
}

if (command === "wizard") await wizard();
else if (command === "play") await play();
else console.log("usage: two-hands-1-walk.mjs wizard|play <outDir> [--no-look] [--turns 12]");
