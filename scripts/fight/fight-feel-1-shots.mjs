// FIGHT_FEEL_1 Part 4 item 19 ($0): the screenshots, on the battle preview's FIGHT_FEEL_1 states (the scripted fights'
// recorded rows, src/lib/fight/preview.ts): the initiative, the telegraph (the Foreman's intent the hero noticed), the
// reaction pause the telegraph's answer waits on, a morale break on the leader's fall, the killing blow (the Foreman
// down, the turn ended on the ask), the wipe. Synthetic, headless; nothing reaches a database or a model.
//   PREVIEW_URL=http://127.0.0.1:3417 node scripts/fight/fight-feel-1-shots.mjs [--out=docs/runs/fight-feel-1/screens]
// The server: `next dev` with no .env.local, APP_* and *_KEY removed, never the owner's port 3000.
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { requirePreviewBase } from "../../tests/preview-target.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const flag = (name, fallback) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const outDir = path.resolve(root, flag("out", "docs/runs/fight-feel-1/screens"));
const base = requirePreviewBase();
mkdirSync(outDir, { recursive: true });
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "/opt/node24/lib/node_modules/playwright");

const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? "✓" : "✗"} ${name}${detail ? ` — ${detail}` : ""}`); };
const SHOTS = [
  { file: "1-initiative", url: "fight=ff1-boss&round=1", expect: [/Combat · round 1/u, /14[\s\S]*Rowan[\s\S]*12[\s\S]*The Foreman/u], what: "the initiative ribbon at the boss fight's start (Rowan 14, the Foreman 12, the Pit Hand 10, Tam 7)" },
  { file: "2-telegraph", url: "fight=ff1-boss&round=2", click: "The Foreman", expect: [/thumbs the fuse of a powder keg/u], what: "the telegraph: the Foreman's big move, a round ahead, on his card (noticed by Rowan)" },
  { file: "3-reaction-pause", url: "fight=ff1-boss&round=3", expect: [/kick the keg back/u, /dive behind the timbers/u], what: "the reaction pause: the telegraphed keg lands and the server asks the hero's answer first" },
  { file: "4-morale-break", url: "fight=ff1-leader&round=3", click: "Toll-man 1", expect: [/morale/u, /broken/u], what: "a morale break on the leader's fall: the sergeant down, Toll-man 1 breaks and falls back" },
  { file: "5-killing-blow", url: "fight=ff1-boss&round=6", click: "The Foreman", expect: [/The Foreman/u], what: "the killing blow: the Foreman down by the hero's hand; the turn ended on «How do you want to do this?»" },
  { file: "6-wipe", url: "fight=ff1-wipe&round=4", expect: [/Rowan/u, /Tam/u], what: "the wipe: Tam dead, Rowan down; Saves mode offers the rollback in the next turn (the DM's line, outside the fiction)" },
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
const errors = [];
page.on("pageerror", (error) => errors.push(String(error.message).slice(0, 200)));
for (const shot of SHOTS) {
  await page.goto(`${base}/preview/live2d/battle?${shot.url}&lang=en`, { waitUntil: "networkidle", timeout: 180_000 });
  await page.waitForSelector("[aria-label='Initiative order']", { timeout: 60_000 });
  if (shot.click) await page.locator("[aria-label='Initiative order'] button", { hasText: shot.click }).first().click();
  await page.waitForTimeout(600);
  const text = await page.locator("body").innerText();
  for (const pattern of shot.expect) check(`${shot.file}: ${pattern.source}`, pattern.test(text));
  await page.screenshot({ path: path.join(outDir, `${shot.file}-1440.png`), fullPage: true });
}
await browser.close();
check("no page errors", errors.length === 0, errors.join(" | "));
writeFileSync(path.join(outDir, "checks.json"), JSON.stringify({ base: "an isolated next dev on 127.0.0.1 (no .env.local, keys removed)", shots: SHOTS.map(({ file, url, what }) => ({ file: `${file}-1440.png`, url, what })), results }, null, 2) + "\n");
console.log(`${results.filter((row) => row.ok).length}/${results.length} checks`);
process.exit(results.every((row) => row.ok) ? 0 : 1);
