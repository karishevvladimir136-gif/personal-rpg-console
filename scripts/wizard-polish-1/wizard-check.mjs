// WIZARD_POLISH_1 Part 5: the new-campaign wizard played headless end to end ($0, synthetic). The page
// (src/app/preview/wizard-polish-1/wizard) mounts the live wizard — no preview mode, so every step sends the requests it
// sends in the app — and every /api request is answered here from the synthetic records of
// src/lib/ui/preview/wizard-polish-1-fixture.ts (nothing reaches a database, a model or a paid service; an unknown
// request is answered 404 and listed). On every step: Enter is pressed in every one-line field (nothing is submitted, the
// step does not move) and in every text box (a new line); «←» goes back to the previous step and what was entered is
// still there; the title is asked once; the three looks come back without a redraw; the opening's hour line reads
// «Evening · 19:00» from the opening's words and the commit carries it. Part 2: on the hero sheet (15 of 15 prepared) a
// 16th tick is refused with the number.
//   PREVIEW_URL=http://127.0.0.1:3311 node --experimental-transform-types scripts/wizard-polish-1/wizard-check.mjs [--out=docs/runs/wizard-polish-1]
// The server: `next dev` or `next start` with LIVE2D_ENGINE_PREVIEW=1, no .env.local, APP_* and *_KEY removed.
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { requirePreviewBase } from "../../tests/preview-target.mjs";
import { WIZARD_1_IDS as I, wizard1Catalog, wizard1HeroDraft, wizard1HeroWords, wizard1OpeningDraft, wizard1PreparedFrom, wizard1Worlds } from "../../src/lib/ui/preview/wizard-polish-1-fixture.ts";
import { DM_LOOP_DEFAULT_LIMITS } from "../../src/lib/gameplay/dm-loop/limits.ts";
import { DM_OPTION_DEFAULTS } from "../../src/lib/gameplay/dm-loop/options.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const flag = (name, fallback) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const outDir = path.resolve(root, flag("out", "docs/runs/wizard-polish-1"));
const base = requirePreviewBase();
mkdirSync(outDir, { recursive: true });
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "/opt/node24/lib/node_modules/playwright");

const results = [];
const check = (part, name, ok, detail = "") => { results.push({ part, name, ok: !!ok, detail }); console.log(`${ok ? "✓" : "✗"} [${part}] ${name}${detail ? ` — ${detail}` : ""}`); };

// ---- the stand-in server ----
const sent = [];      // every mutating request: { kind, body }
const unknown = [];
let prepared = null;
let dmSettings = { campaignId: I.campaign, runtime: "dm-loop-v1", dmTurn: { providerId: "anthropic", modelId: "claude-opus-5-5", reasoning: "high" },
  limits: { ...DM_LOOP_DEFAULT_LIMITS }, customLimits: false, depth: { min: "high", max: "high" }, notebookVisible: false, boostNext: false,
  voiceExamples: false, voiceMode: "off", voiceTokenCap: 30_000, split: null, snapshotsKeep: null, options: { ...DM_OPTION_DEFAULTS }, revision: 1 };
const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
async function answer(route) {
  const request = route.request();
  const url = new URL(request.url());
  const method = request.method();
  let body = null;
  try { body = request.postDataJSON(); } catch { body = null; }
  const at = url.pathname;
  const campaign = `/api/campaigns/${I.campaign}`;
  if (method === "GET" && at === "/api/worlds") return json(route, wizard1Worlds);
  if (method === "POST" && at === "/api/campaign-bootstrap") {
    sent.push({ kind: body.action, body });
    if (body.action === "creation.propose") return json(route, wizard1HeroDraft(body.input));
    if (body.action === "creation.commit") return json(route, { requestId: body.input.requestId, campaignId: I.campaign, heroId: I.hero });
    if (body.action === "opening.propose") return json(route, wizard1OpeningDraft(body.input));
    if (body.action === "opening.commit") return json(route, { requestId: body.input.requestId, snapshot: wizard1Catalog(prepared, 3) });
  }
  if (method === "GET" && at === campaign) return json(route, { timeline: { timelineId: I.timeline, epoch: 1 } });
  if (method === "GET" && at === `${campaign}/adventures`) return json(route, wizard1Catalog(prepared, prepared ? 2 : 1));
  if (method === "POST" && at === `${campaign}/adventures`) {
    sent.push({ kind: `adventure.${body.action}`, body });
    prepared = wizard1PreparedFrom(body);
    return json(route, { requestId: body.input.requestId, snapshot: wizard1Catalog(prepared, 2) });
  }
  if (at === `${campaign}/dm-settings`) {
    if (method === "POST") { sent.push({ kind: "dm-settings", body }); dmSettings = { ...dmSettings, ...body, revision: dmSettings.revision + 1 }; delete dmSettings.expectedRevision; }
    return json(route, dmSettings);
  }
  if (at === `${campaign}/dm-secrets` || at === `${campaign}/dossier`) { sent.push({ kind: at.split("/").pop(), body }); return json(route, { ok: true }); }
  if (method === "POST" && at === "/api/visual-frame") {
    sent.push({ kind: body.action, body });
    if (body.action === "pictures.look.candidates")
      return json(route, { words: body.input.words, costUsdMicros: 0, candidates: ["a", "b", "c"].map((key) => ({ id: `look-${key}`, dataUrl: `/preview/live2d/coast/look-${key}.jpg`, width: 1024, height: 576 })) });
    if (body.action === "pictures.look.save") return json(route, { ok: true });
  }
  if (method === "POST" && at === `${campaign}/opening-hour`) { sent.push({ kind: "opening-hour", body }); return json(route, { source: "none", minutes: null, cue: null, costUsdMicros: 0 }); }
  unknown.push(`${method} ${at}`);
  return json(route, { error: { code: "not_found" } }, 404);
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
await page.route("**/api/**", answer);
await page.route(`**/campaigns/${I.campaign}/game`, (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<html><body><h1>game</h1></body></html>" }));
await page.goto(`${base}/preview/wizard-polish-1/wizard`, { waitUntil: "networkidle", timeout: 180_000 });

const main = page.locator("section[aria-label]").first();
const currentStep = async () => (await page.locator('[aria-current="step"]').first().innerText().catch(() => "")).replace(/\s+/g, " ").trim();
const sentCount = (kind) => sent.filter((row) => !kind || row.kind === kind).length;
const settle = () => page.waitForTimeout(350);
const titleInputs = new Set();
/** Enter in every one-line field (nothing sent, the step stays) and in every text box (a new line, nothing sent). */
async function enterEverywhere(label) {
  await settle();
  const step = await currentStep();
  const before = sentCount();
  const fields = await main.locator("input:visible:not([type=hidden]):not([type=submit]):not([type=button]):not([type=file]):not(:disabled)").all();
  for (const field of fields) {
    const name = (await field.evaluate((element) => element.closest("label")?.innerText ?? element.getAttribute("aria-label") ?? "")).trim();
    if (/title/i.test(name)) titleInputs.add(name.split("\n")[0]);
    await field.focus();
    await page.keyboard.press("Enter");
  }
  await settle();
  const boxes = await main.locator("textarea:visible:not(:disabled)").all();
  let newlines = 0;
  for (const box of boxes) {
    const value = await box.inputValue();
    await box.focus();
    await box.evaluate((element) => element.setSelectionRange(element.value.length, element.value.length));
    await page.keyboard.press("Enter");
    if ((await box.inputValue()) === `${value}\n`) newlines += 1;
    await page.keyboard.press("Backspace");
  }
  await settle();
  check("Part 1", `${label}: Enter in ${fields.length} field(s) and ${boxes.length} text box(es) submits nothing`,
    sentCount() === before && (await currentStep()) === step && newlines === boxes.length, `requests ${sentCount() - before}, new lines ${newlines}/${boxes.length}, step «${await currentStep()}»`);
}
const click = (name) => main.getByRole("button", { name, exact: true }).first().click();

// 1 · World
await main.locator("select").first().waitFor({ timeout: 60_000 });
await main.locator("select").first().selectOption(I.world);
await enterEverywhere("World");
await click("Next →");

// 2 · Hero: the words
await main.getByLabel("The hero's name").fill(wizard1HeroWords.name);
await main.getByLabel("Who are you?").fill(wizard1HeroWords.description);
await main.getByLabel("Campaign title").fill(wizard1HeroWords.title);
await enterEverywhere("Hero (words)");
check("Part 1", "Hero (words): Enter never built the hero", sentCount("creation.propose") === 0);
await main.getByRole("button", { name: "← World" }).click();
await settle();
await click("Next →");
check("Part 1", "Hero: «← World» and back keeps the words", (await main.getByLabel("The hero's name").inputValue()) === wizard1HeroWords.name
  && (await main.getByLabel("Campaign title").inputValue()) === wizard1HeroWords.title);
await click("Build the hero");
await main.getByRole("button", { name: "Approve the hero" }).waitFor({ timeout: 30_000 });
await enterEverywhere("Hero (sheet)");
check("Part 1", "Hero (sheet): Enter in a sheet field never approved the hero (the owner's lost hero)", sentCount("creation.commit") === 0);
await main.getByRole("button", { name: "← Your words" }).click();
await settle();
check("Part 1", "Hero: «← Your words» shows the words, the sheet kept", (await main.getByLabel("The hero's name").inputValue()) === wizard1HeroWords.name
  && await main.getByRole("button", { name: "Back to the sheet →" }).isVisible());
await click("Back to the sheet →");
await main.getByRole("button", { name: "Approve the hero" }).waitFor();
check("Part 1", "Hero: back to the sheet without a second request", sentCount("creation.propose") === 1);
// Part 2 item 6: the wizard draft prepares 15 of 15 — a 16th tick is refused with the number, nothing changes.
const spellBox = main.locator('section[aria-label="Spells"]');
const preparedOf = async () => (await spellBox.locator("[data-prepared-count]").innerText()).match(/\(\d+ of \d+\)/)?.[0] ?? "";
const preparedBefore = await preparedOf();
await spellBox.getByRole("button", { name: "Add a spell" }).click();
await settle();
const spellNames = await spellBox.getByLabel("Spell", { exact: true }).all();
let added = -1;
for (const [index, field] of spellNames.entries()) if ((await field.inputValue()) === "") added = index;
const addedBox = spellBox.getByLabel("Prepared", { exact: true }).nth(added);
const addedUnticked = added >= 0 && !(await addedBox.isChecked());
await addedBox.click();
await settle();
const refusal = (await spellBox.locator("[data-prepared-refusal]").innerText().catch(() => "")).trim();
check("Part 2", "Hero sheet: a new spell at 15 of 15 comes unticked; the 16th tick is refused with the number",
  addedUnticked && !(await addedBox.isChecked()) && /at most 15/.test(refusal) && preparedBefore === "(15 of 15)" && (await preparedOf()) === preparedBefore,
  `${preparedBefore} · «${refusal}»`);
await spellBox.getByRole("button", { name: "remove", exact: true }).nth(added).click();
await settle();
check("Part 2", "Hero sheet: the added spell removed, the refusal gone", (await spellBox.getByLabel("Spell", { exact: true }).count()) === spellNames.length - 1
  && (await spellBox.locator("[data-prepared-refusal]").count()) === 0);
await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined)); // no focus ring in the picture
await page.screenshot({ path: path.join(outDir, "wizard-hero-step-1440.png"), fullPage: true });
await click("Approve the hero");
await page.getByRole("heading", { name: "What do we play?" }).waitFor({ timeout: 30_000 });

// 3 · Adventure
const premise = "The Brassward pays Edric to find where three crates of the yard's coal went, before the constables do.";
await main.locator("textarea").first().fill(premise);
await enterEverywhere("Adventure");
check("Part 1", "Adventure: no title asked again; the first adventure carries the campaign's title",
  (await main.locator("[data-adventure-title]").innerText()).includes(wizard1HeroWords.title) && !(await main.getByLabel(/Adventure title/).count()));
await main.getByRole("button", { name: "← Hero" }).click();
await main.locator("[data-made-hero]").waitFor();
check("Part 1", "Adventure «← Hero»: the approved hero, read-only, with his sheet", /edric vane/i.test(await main.locator("[data-made-hero]").innerText())
  && await main.locator("[data-made-hero] fieldset[disabled]").count() === 1);
await main.getByRole("button", { name: "← World" }).click();
await main.locator("[data-made-world]").waitFor();
check("Part 1", "Hero «← World»: the campaign's world, fixed", (await main.locator("[data-made-world]").innerText()).includes("Greywater"));
await click("Next →"); await settle(); await click("Next →"); await settle();
check("Part 1", "Forward again: the adventure's text is still there", (await main.locator("textarea").first().inputValue()) === premise);
await click("Next →");
await page.getByRole("heading", { name: "Who runs the game?" }).waitFor({ timeout: 30_000 }).catch(async (error) => {
  console.log(await main.innerText(), sent.map((row) => row.kind), unknown); throw error;
});
check("Part 1", "Adventure saved once", sentCount("adventure.prepare") === 1, sent.map((row) => row.kind).join(", "));

// 4 · DM and the look
await main.getByLabel("The world's look in your words").fill("Fog on a coal canal at dusk, gas lamps, wet brick, like an engraving in an old trade journal");
await enterEverywhere("DM");
await click("Draw three looks");
await main.locator('[role="radio"]').first().waitFor();
await main.locator('[role="radio"]').nth(1).click();
await click("Use this look");
await main.getByText("Saved: this campaign's pictures follow this look.").waitFor();
await click("Next →");
await page.getByRole("heading", { name: "The first scene" }).waitFor({ timeout: 30_000 });
await main.getByRole("button", { name: "← DM" }).click();
await page.getByRole("heading", { name: "Who runs the game?" }).waitFor();
await settle();
check("Part 1", "DM «←»/«→»: the three looks shown again, the pick kept, no redraw and no charge",
  (await main.locator('[role="radio"] img').count()) === 3 && (await main.locator('[role="radio"][aria-checked="true"]').count()) === 1
  && await main.getByText("Saved: this campaign's pictures follow this look.").isVisible() && sentCount("pictures.look.candidates") === 1,
  `candidates requests ${sentCount("pictures.look.candidates")}`);
await click("Next →");
await page.getByRole("heading", { name: "The first scene" }).waitFor();

// 5 · The first scene
await click("Propose the first scene");
await page.getByRole("button", { name: "Play", exact: true }).waitFor({ timeout: 30_000 });
const hourText = (await main.locator("[data-hour-text]").innerText().catch(() => "")).trim();
check("Part 1", "Opening: the hour line reads the evening from the opening's words", /Evening · 19:00/.test(hourText) && /lamps come on/.test(hourText), hourText);
check("Part 1", "Opening: no model pass when a word names the hour", sentCount("opening-hour") === 0);
await main.locator("details").first().evaluate((element) => { element.open = true; });
await main.locator('input[type="checkbox"]').last().check();
await enterEverywhere("First scene");
check("Part 1", "Opening: Enter never started the game", sentCount("opening.commit") === 0);
await main.getByRole("button", { name: "← DM" }).click();
await page.getByRole("heading", { name: "Who runs the game?" }).waitFor();
await click("Next →");
await page.getByRole("button", { name: "Play", exact: true }).waitFor({ timeout: 30_000 });
check("Part 1", "Opening «← DM» and back: the proposed opening kept, no second request", sentCount("opening.propose") === 1);
await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined)); // no focus ring in the picture
await page.screenshot({ path: path.join(outDir, "wizard-opening-hour-1440.png"), fullPage: true });
const confirm = main.locator('input[type="checkbox"]').last();
if (!(await confirm.isChecked())) await confirm.check();
await page.getByRole("button", { name: "Play", exact: true }).click();
await page.waitForURL(`**/campaigns/${I.campaign}/game`, { timeout: 30_000 }).catch(() => undefined);
const commit = sent.find((row) => row.kind === "opening.commit");
check("Part 1", "Play: the opening committed once with the hour 19:00", sentCount("opening.commit") === 1 && commit?.body.input.startMinutes === 19 * 60, `startMinutes ${commit?.body.input.startMinutes}`);
await settle();
check("Part 1", "One proposal for the opening in the whole walk (none after «Play»)", sentCount("opening.propose") === 1, `opening.propose ${sentCount("opening.propose")}`);
check("Part 1", "The title was asked once in the whole wizard", titleInputs.size === 1, [...titleInputs].join(" | "));
check("Part 5", "No page error", errors.length === 0, errors.slice(0, 3).join(" | "));

await browser.close();
const summary = { passed: results.filter((row) => row.ok).length, total: results.length, requests: sent.map((row) => row.kind), unknown };
writeFileSync(path.join(outDir, "wizard-check.json"), JSON.stringify({ results, ...summary }, null, 2));
console.log(`\n${summary.passed}/${summary.total} · requests: ${summary.requests.join(", ")}${unknown.length ? ` · unknown: ${[...new Set(unknown)].join(", ")}` : ""}`);
process.exitCode = summary.passed === summary.total ? 0 : 1;
