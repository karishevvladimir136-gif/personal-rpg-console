// MERGE_PLAY_2 step 6 (from TWO_HANDS_1's two-hands-1-walk.mjs): the paid walk-through on the merged branch's surface —
// a fresh synthetic campaign by the wizard with the look step (the map twin made from the pick), twelve turns in the 2D
// position of the slider, the content layer on (the prep's seeds at the door), the stopwatch columns, desktop and phone
// screenshots at every step; then `extras`: quiet hotspots at rest / on hover, the three slider positions, the town's
// first frame and its painting, the cards, the style strip. Was: TWO_HANDS_1 Part 5: the scripted walk-through on the sandbox app (Playwright; the app is the one server process that
// may pay — OpenRouter pinned and fal, through the app's own doors; this script holds no key and calls no provider).
//   wizard <outDir> [--no-look]   a fresh campaign by the wizard: synthetic world words, a hero, the adventure, Claude Opus
//                                  5.5 as the DM, «The look of this world» (three looks, the first picked), the opening, Play
//   play <outDir> [--turns 12]    twelve turns made by clicks on the surface (a mark, a way out, a building, one «talk»,
//                                  one «take»), each sent with Enter; per step the stopwatch and desktop + phone screenshots
// The stopwatch per step: the DM's turn time (send → committed), the walk (phases seen), the time to the sketch and to the
// painting of the place that opens (from the send and from the arrival), whether the look-ahead had the place's sheet
// before the click (read from the board at click time), and the lifecycle's own timeline (window.__twoHands).
// MERGE_PLAY_2: screenshots wait up to 120 s (software GL here: the surface's first seconds draw the places' and the maps'
// sketches offscreen; a screenshot in that burst overran Playwright's 30 s default).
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
  title: "The Brackwater March",
  premise: [
    "A cold estuary country of salt marsh, mudflats and dune grass under low cloud, entirely invented for this walk-through.",
    "Its port town, Kestrel Quay, climbs a slate hill above the river Lune where it meets the sea: a fish market on the square, the Tide Office where the harbour dues are counted, a tavern called the Gull and Lantern, a chapel of the Lamp Saint, and the Old Bridge where the coast road crosses the river.",
    "A day north along the dyke road lies Saltcote, a hamlet of salt pans and smokehouses; a ruined beacon tower stands on the only rise between them, and wreckers are said to camp in its shadow.",
    "Barrels of the town's salt have been going missing on the dyke road and the dues clerk has stopped answering his door. Folk are blunt and wary of strangers; magic is rare.",
  ].join("\n"),
};
const HERO = { name: "Bren Ashdown", words: "A lean courier in his late twenties, level 2 fighter: a short sword, a buckler, a light crossbow with twelve bolts, a lantern, a coil of rope, 15 silver. Steady, dry, keeps his word; owes the dues clerk a debt of honour." };
const LOOK = "Muted watercolour and ink, grey estuary light, wet slate roofs, dune grass and salt pans, small warm lamplight, the manner of an old coastal survey's painted plates.";

async function newPage(browser, phone = false) {
  const context = await browser.newContext(phone ? { viewport: { width: 400, height: 860 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.setDefaultTimeout(120000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 300)));
  await page.goto(`${base}/campaigns`, { waitUntil: "load" });
  return { context, page, errors };
}
const shot = async (page, name) => { await page.screenshot({ path: path.join(outDir, "shots", `${name}.png`), timeout: 120000 }); };
const button = (page, name) => page.getByRole("button", { name, exact: false }).first();

// ---------------------------------------------------------------------------------------------------------------------
async function wizard() {
  const browser = await chromium.launch();
  const { page } = await newPage(browser);
  const step = async (name) => { await shot(page, `wizard-${name}`); log("wizard", name); };
  await page.goto(`${base}/campaigns`, { waitUntil: "networkidle" });
  // The library loads its worlds itself and hands them to the wizard: pressed earlier, the world step stays on «Loading
  // Worlds…» (an existing race, recorded in the report) — so the list is waited for first.
  // MERGE_PLAY_2 (amendment 10, the wizard's «Loading Worlds…» race fixed at its root): pressed at once, as a person would.
  await page.waitForTimeout(500);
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
    walk: read("data-walk"), key: read("data-state-key"), drawn: read("data-drawn-key"), toward: read("data-toward"), lookahead: read("data-lookahead"),
    layout: read("data-layout"), page: read("data-page"), mapStage: read("data-map-stage"), mapPainting: read("data-map-painting") };
});
// MERGE_PLAY_2: the walk-through runs in the 2D position (amendment 7); a big reply opens the page — it is shot, then flipped
// back so the picture can be clicked.
async function settle2d(page, label) {
  const info = await surfaceInfo(page);
  if (!info) return;
  if (info.layout && info.layout !== "2d") { await page.locator('[data-layout-option="2d"]').first().click().catch(() => {}); await page.waitForTimeout(800); }
  if ((await surfaceInfo(page))?.page === "open") {
    if (label) await shot(page, `${label}-page-open`);
    await page.locator('[data-testid="page-flip"]').first().click().catch(() => {});
    await page.waitForTimeout(800);
  }
}
const firstFrames = new Set();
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
  const did = { talk: steps.some((row) => row.verb === "talk"), take: steps.some((row) => row.verb === "take" || row.verb === "use") };
  const visited = new Set(steps.map((row) => row.destinationId).filter(Boolean));
  const firstOfRun = steps.length + 1;
  for (let n = steps.length + 1; n <= turns; n++) {
    await drawnNow(page);
    // the composer clears the finished turn's attempt a little after the record says «committed»: wait for a free box
    await page.waitForFunction(() => { const area = document.querySelector('[data-testid="surface-box"] textarea'); return area && !area.disabled && !area.value.trim(); }, null, { timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(3000);
    await settle2d(page, `step-${String(n).padStart(2, "0")}-0`);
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
        else {
          // MERGE_PLAY_2: the thing does not offer the planned verb (a feature has look · use, no take): the row's own verb
          const offered = await page.locator('[data-testid="action-row"] [data-verb]').evaluateAll((rows) => rows.map((el) => el.getAttribute("data-verb")));
          const other = ["use", "look", "talk", "go"].find((verb) => offered.includes(verb));
          if (other) { await page.locator(`[data-testid="action-row"] [data-verb="${other}"]`).click(); verb = other; }
        }
      };
      verb = chosen; extra = words;
      await lastClick();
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
      if (!did.talk && person) { await viaRow(person, "talk", "Good day. What news on the dyke road — and has anyone seen the dues clerk?"); did.talk = true; }
      else if (!did.take && object && steps.length >= 2) { await viaRow(object, "take"); did.take = true; }
      if (!verb) {
        const ways = await page.locator("[data-exit]").evaluateAll((rows) => rows.map((el) => [el.getAttribute("data-exit"), el.textContent.replace(/^→\s*/, "")]));
        const way = ways.find(([id]) => !visited.has(id) && id !== here);
        // a way out opens the verbs that fit it (look · go), as any way out does: «go» writes the sentence
        if (way) { lastClick = async () => { await page.locator(`[data-exit="${way[0]}"]`).click({ timeout: 15000 }); const go = page.locator('[data-testid="action-row"] [data-verb="go"]'); if (await go.count()) await go.click(); }; await lastClick(); clicked = `→ ${way[1]}`; verb = "go"; }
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
      // MERGE_PLAY_2: a big reply may have opened the page meanwhile (it hides the exits row): flip it back first
      await settle2d(page, `step-${String(n).padStart(2, "0")}-retry`);
      await lastClick().catch((error) => log(n, "the second click failed:", String(error).slice(0, 120)));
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
    let committedAt = null, arrivedAt = null, sketchAt = null, paintAt = null, midShot = false, opened = null, status = null, recorded = null, retried = false;
    const deadline = sent + 420000;
    while (Date.now() < deadline) {
      await page.waitForTimeout(400);
      const info = await surfaceInfo(page);
      if (info?.walk) walkPhases.add(info.walk);
      if (info?.walk === "walking" && !midShot) { midShot = true; await shot(page, `step-${String(n).padStart(2, "0")}-b-walk`); }
      // a roll card or a pause: the player's «Onward»
      // MERGE_PLAY_2 (found on the paid run): a background DM-private write (the campaign's hidden-layer prep landing after
      // the first turn) bumps the play's revision, and the next send is refused «Campaign records changed»; the composer
      // keeps the words — a person presses «Try again» once, and so does the walk (counted in the step's row).
      const again = page.getByRole("button", { name: /^(Try again|Повторить)$/ }).first();
      if (!committedAt && !retried && await page.getByText(/Campaign records changed|Записи кампании изменились/).first().isVisible().catch(() => false) && await again.isVisible().catch(() => false)) {
        retried = true; await again.click().catch(() => {}); log(n, "conflict: pressed «Try again»");
      }
      // the player's own buttons of a waiting card (a die to roll, then «Onward»): the first one that can be pressed — an
      // already-rolled card keeps its own button first in the page (MERGE_PLAY_2: two checks in one turn waited on it)
      for (const onward of await page.getByRole("button", { name: /^(Onward|Дальше|Roll|Бросить)/ }).all()) {
        if (await onward.isVisible().catch(() => false) && await onward.isEnabled().catch(() => false)) { const label = await onward.textContent().catch(() => ""); await onward.click().catch(() => {}); log(n, "pressed", label); break; }
      }
      // a6: a town or region map's first frame (the (b) render) — once per map, before its painting lands
      if (info && (info.view === "town" || info.view === "region") && info.mapPainting === "no" && info.key && info.key === info.drawn && !firstFrames.has(`${info.view}:${info.location}`)) {
        firstFrames.add(`${info.view}:${info.location}`);
        await shot(page, `map-${info.view}-first-frame-step-${String(n).padStart(2, "0")}`);
      }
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
    // amendment 9: the roll and damage cards, the turn toast, as the turn left them (before the page is flipped back)
    const cards = { roll: await page.locator('[data-testid="roll-card"]').count(), damage: await page.locator('[data-testid="damage-card"]').count(),
      change: await page.locator('[data-testid="change-card"]').count(), toast: await page.locator('[data-testid="turn-toast"]').count(), page: after?.page ?? "" };
    if (cards.roll || cards.damage || cards.toast) await shot(page, `step-${String(n).padStart(2, "0")}-e-cards`);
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
      view: after?.view, stage: after?.stage, painting: after?.painting, layout: after?.layout, cards, retriedAfterConflict: retried, mapStage: after?.mapStage, mapPainting: after?.mapPainting,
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

// ---------------------------------------------------------------------------------------------------------------------
// MERGE_PLAY_2 extras ($0 unless a map still paints): the screenshots the amendments ask for, on the walk's campaign.
async function extras() {
  const { campaignId } = JSON.parse(readFileSync(memoFile, "utf8"));
  const browser = await chromium.launch();
  const out = {};
  const open = async (phone = false) => {
    const made = await newPage(browser, phone);
    await made.page.goto(`${base}/campaigns/${campaignId}/game`, { waitUntil: "load" });
    await made.page.locator('[data-testid="play-surface"], [data-layout="classic"]').first().waitFor();
    return made;
  };
  const desk = await open();
  const page = desk.page;
  await settle2d(page, null);
  await drawnNow(page).catch(() => {});
  // amendment 5: the same scene at rest and on hover (and «Show all hotspots» once)
  if ((await surfaceInfo(page))?.view !== "scene") { await page.locator('[data-view-tab="scene"]').click().catch(() => {}); await drawnNow(page).catch(() => {}); }
  await page.waitForTimeout(2500);
  await page.mouse.move(5, 5);
  await shot(page, "a5-scene-at-rest");
  const picks = JSON.parse((await page.locator("[data-picks]").first().getAttribute("data-picks").catch(() => "[]")) ?? "[]");
  const bounds = await page.locator("[data-picks] canvas").first().boundingBox().catch(() => null);
  if (picks[0] && bounds) { await page.mouse.move(bounds.x + picks[0][0], bounds.y + picks[0][1]); await page.waitForTimeout(900); await shot(page, "a5-scene-hover"); out.hover = picks[0][2]; }
  // amendment 7: the three slider positions, desktop and phone
  for (const layout of ["2d", "hybrid", "classic"]) {
    await page.locator(`[data-layout-option="${layout}"]`).first().click().catch(() => {});
    await page.waitForTimeout(2500);
    await shot(page, `a7-layout-${layout}-desktop`);
  }
  await page.locator('[data-layout-option="2d"]').first().click().catch(() => {});
  await page.waitForTimeout(1500);
  const phone = await open(true);
  for (const layout of ["2d", "hybrid", "classic"]) {
    await phone.page.locator(`[data-layout-option="${layout}"]`).first().click().catch(() => {});
    await phone.page.waitForTimeout(2500);
    await shot(phone.page, `a7-layout-${layout}-phone`);
  }
  await phone.page.locator('[data-layout-option="2d"]').first().click().catch(() => {});
  await phone.context.close();
  // amendment 6: the maps after their paintings (the region, and the town if the party knows one)
  await settle2d(page, null);
  await page.locator('[data-view-tab="map"]').click().catch(() => {});
  await drawnNow(page).catch(() => {});
  await page.waitForTimeout(4000);
  out.map = await surfaceInfo(page);
  await shot(page, `a6-map-${out.map?.view}-${out.map?.mapPainting === "yes" ? "painted" : "first-frame"}`);
  const crumbs = await page.locator("[data-crumb]").count();
  out.crumbs = crumbs;
  writeFileSync(path.join(outDir, "extras.json"), JSON.stringify(out, null, 1));
  await browser.close();
}

if (command === "wizard") await wizard();
else if (command === "play") await play();
else if (command === "extras") await extras();
else console.log("usage: merge-play-2-walk.mjs wizard|play|extras <outDir> [--no-look] [--turns 12] [--type <words>]");
