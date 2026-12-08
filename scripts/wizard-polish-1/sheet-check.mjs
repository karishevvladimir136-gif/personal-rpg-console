// WIZARD_POLISH_1 Part 5: the sheet and inventory checks on the synthetic hero (a rod, goggles and a wand), the companion
// sheet and the journal's first page, headless on the preview screens (src/app/preview/wizard-polish-1/[screen], the
// records of src/lib/ui/preview/wizard-polish-1-sheet.ts — made up; the preview's owner moves change only its own copy,
// nothing is sent). Screenshots at deviceScaleFactor 2: the doll with the rod in hand and the goggles on the head, the
// companion sheet, the journal's first page (the paid seed's page for the owner-shaped opening).
//   PREVIEW_URL=http://127.0.0.1:3311 node scripts/wizard-polish-1/sheet-check.mjs [--out=docs/runs/wizard-polish-1]
// The server: `next dev` or `next start` with LIVE2D_ENGINE_PREVIEW=1, no .env.local, APP_* and *_KEY removed.
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { requirePreviewBase } from "../../tests/preview-target.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const flag = (name, fallback) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const outDir = path.resolve(root, flag("out", "docs/runs/wizard-polish-1"));
const base = requirePreviewBase();
mkdirSync(outDir, { recursive: true });
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "/opt/node24/lib/node_modules/playwright");

const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? "✓" : "✗"} ${name}${detail ? ` — ${detail}` : ""}`); };

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, timezoneId: "UTC", locale: "en-US" });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
const open = async (screen) => {
  await page.goto(`${base}/preview/wizard-polish-1/${screen}`, { waitUntil: "networkidle", timeout: 180_000 });
  await page.waitForTimeout(500);
};
const text = () => page.locator("body").innerText();
/** The doll's slots: label → the thing in it. */
const slots = () => page.locator("[data-item-pick]").evaluateAll((buttons) => Object.fromEntries(buttons
  .map((button) => [...(button.children[1]?.children ?? [])].map((span) => span.textContent.trim()))
  .filter((pair) => pair.length === 2).map(([label, name]) => [label.toLowerCase(), name])));
const filterCount = async (label) => {
  const match = (await text()).match(new RegExp(`\\n${label}\\n(\\d+)\\n`, "u"));
  return match ? Number(match[1]) : 0;
};

// ---- the doll ----
await open("doll");
let doll = await slots();
check("Doll: the rod of the Furnace Heart in the main hand", doll["main hand"] === "Rod of the Furnace Heart", `main hand: ${doll["main hand"]}`);
check("Doll: the brass goggles on the head", doll.head === "Brass goggles", `head: ${doll.head}`);
const chip = page.locator("[data-refile-chip]");
const chipText = (await chip.count()) ? (await chip.first().innerText()).replace(/\s+/gu, " ") : "";
check("Inventory: the wand filed as an accessory is offered for refiling as a focus with its 7 charges",
  /Wand of lightning bolts → focus, 7 charges/u.test(chipText), chipText);
const focusBefore = await filterCount("Focus");
check("Inventory: the «Focus» filter holds the rod", focusBefore === 1, `Focus ${focusBefore}`);
await page.screenshot({ path: path.join(outDir, "doll-rod-goggles-1440.png"), fullPage: true });
await chip.first().locator("[data-refile-apply]").click();
await page.waitForTimeout(800);
const focusAfter = await filterCount("Focus");
check("Inventory: «Refile» files the wand as a focus; the chip is gone", focusAfter === 2 && (await chip.count()) === 0, `Focus ${focusAfter}, chips ${await chip.count()}`);
await page.getByText("Wand of lightning bolts", { exact: true }).last().click();
await page.waitForTimeout(400);
const pips = await page.getByRole("img", { name: /^Charges: / }).evaluateAll((rows) => rows.map((row) => row.getAttribute("aria-label")));
check("Inventory: the refiled wand keeps its 7 charges as a counter", pips.includes("Charges: 7 / 7"), pips.join(", "));
doll = await slots();
check("Doll: still the rod in hand and the goggles on the head after the refile", doll["main hand"] === "Rod of the Furnace Heart" && doll.head === "Brass goggles");

// ---- the hero sheet ----
await open("sheet");
const sheet = (await text()).replace(/\s+/gu, " ");
check("Sheet: the rod's daily fireball is a counter", /Furnace Heart fireball \(daily\)/u.test(sheet));
await open("spells");
const spells = (await text()).replace(/\s+/gu, " ");
check("Spells: 15 of 15 prepared", /prepared 15 of 15/u.test(spells), (spells.match(/prepared \d+ of \d+/u) ?? [""])[0]);

// ---- the companion ----
await open("companion");
const companion = await text();
check("Companion: «Fighter, 7th level» under the name", /Fighter, 7th level/u.test(companion));
check("Companion: passive perception 14 (10 + 4)", /PASSIVE PERCEPTION\s*\n\s*14\b/iu.test(companion), (companion.match(/PASSIVE PERCEPTION\s*\n?\s*\d+/iu) ?? [""])[0].replace(/\s+/gu, " "));
await page.screenshot({ path: path.join(outDir, "companion-sheet-1440.png"), fullPage: true });

// ---- the journal's first page ----
await open("journal");
const journal = await text();
const unpins = await page.getByRole("button", { name: "Unpin", exact: true }).count();
const leads = journal.split(/\nLEADS\n/u)[1] ?? "";
check("Journal: the premise is the one open quest", /QUESTS\n+Find the Missing Coal/u.test(journal));
check("Journal: the sheet's hooks and the opening's loose ends are leads",
  ["Unanswered Letter from Saltmarsh", "Forty Crowns to Mother Gale", "Ambrose Kell, the Dismissing Foreman", "Three Crates Short", "The Untied Rope"].every((title) => leads.includes(title)));
check("Journal: every entry can be unpinned", unpins === 6, `${unpins} «Unpin» buttons`);
await page.screenshot({ path: path.join(outDir, "journal-first-page-1440.png"), fullPage: true });

check("No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
const passed = results.filter((row) => row.ok).length;
writeFileSync(path.join(outDir, "sheet-check.json"), JSON.stringify({ base: "preview (isolated dev server)", passed, total: results.length, results }, null, 1) + "\n");
console.log(`${passed}/${results.length}`);
process.exitCode = passed === results.length ? 0 : 1;
