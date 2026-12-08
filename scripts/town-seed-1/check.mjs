// TOWN_SEED_1 Parts 2–4: the headless check of the Town tab ($0, synthetic). The preview page
// (src/app/preview/live2d/town-seed-1) mounts the Town tab's map (GlRegion, as the play surface does) on the four
// synthetic settlements (src/lib/ui/preview/town-seed-1-towns.ts), each drawn from its street plan. Checked at 1440 × 900:
//   plan    — the map is drawn, its theme is the town's, the rulers read the plan's 20 × 12 grid;
//   stops   — every place of the town is a stop; hovering it names it, says the square of its lot on the plan and what the
//             hero knows of it («heard of», «named», visited);
//   hero    — the hero's disc stands on the stop of the place the party is in;
//   walker  — on the way to another stop the walker stands on a street of the plan (checked against the plan itself);
//   painting— with --paintings=<dir>, each town again with its painting over the plan (<dir>/<town><--painted suffix>.jpg), the same hovers.
// With --records=<file> the page reads the records from that file (the Part 4 proof's) instead of the fixture town;
// --label names that run's screenshots and results (town-<label>*.jpg, check-<label>.json; default «records»), --named=<words>
// asks the place of those words to show «named» on hover, and --paintings with --painted shows <dir>/<label><suffix>.jpg.
// Screenshots and the results go to the output folder (<out>/check.json).
//   PREVIEW_URL=http://localhost:3317 node scripts/town-seed-1/check.mjs [--out=docs/runs/town-seed-1] [--towns=port,village]
// The server: `next dev` or `next start` with LIVE2D_ENGINE_PREVIEW=1, no .env.local, APP_* and *_KEY removed.
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { requirePreviewBase } from "../../tests/preview-target.mjs";
import { townSeedSnapshot } from "../../src/lib/ui/preview/town-seed-1-snapshot.ts";
import { engineRegionState } from "../../src/lib/live2d/engine/region-state.ts";
import { partyPoint } from "../../src/lib/live2d-gl/region-renderer.ts";
import { tileAt, TILE } from "../../src/lib/live2d/engine/town-plan.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const flag = (name, fallback) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const outDir = path.resolve(root, flag("out", "docs/runs/town-seed-1"));
const towns = flag("towns", "village,market,port,industrial").split(",");
const paintings = flag("paintings", "");
const paintedAs = flag("painted", ""); // the chosen painting's suffix, e.g. -s0.5-v2 (<dir>/<town><suffix>.jpg)
const recordsFile = flag("records", "");
const label = flag("label", "records");
const namedWords = flag("named", "");
const base = requirePreviewBase();
mkdirSync(outDir, { recursive: true });
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");

const results = [];
const check = (part, name, ok, detail = "") => { results.push({ part, name, ok: !!ok, detail }); console.log(`${ok ? "✓" : "✗"} [${part}] ${name}${detail ? ` — ${detail}` : ""}`); };
const THEMES = { village: "village", market: "market_town", port: "river_port", industrial: "industrial_town" };
const WALK = new Set([TILE.street, TILE.square, TILE.bridge, TILE.quay, TILE.gate]);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
await page.route("**/preview/town-seed-1/painting/*", (route) => {
  const name = path.basename(new URL(route.request().url()).pathname, ".jpg");
  const file = path.resolve(root, paintings, `${name}${paintedAs}.jpg`);
  return existsSync(file) ? route.fulfill({ status: 200, contentType: "image/jpeg", body: readFileSync(file) }) : route.fulfill({ status: 404, body: "" });
});
if (recordsFile) await page.route("**/preview/town-seed-1/records.json", (route) => route.fulfill({ status: 200, contentType: "application/json", body: readFileSync(path.resolve(root, recordsFile)) }));

const open = async (query) => {
  await page.goto(`${base}/preview/live2d/town-seed-1?${query}`);
  await page.waitForFunction(() => { const m = document.querySelector("[data-testid=town-seed-preview]"); return !!m && !!m.dataset.drawn && m.dataset.drawn === m.dataset.key; }, null, { timeout: 90_000 });
  await page.waitForTimeout(250);
  return page.evaluate(() => {
    const main = document.querySelector("[data-testid=town-seed-preview]"), wrap = document.querySelector("[data-picks]");
    return { theme: main.dataset.theme, lots: JSON.parse(main.dataset.lots), party: main.dataset.party, picks: JSON.parse(wrap.dataset.picks), rulers: wrap.dataset.rulers,
      disc: wrap.dataset.heroDisc ? JSON.parse(wrap.dataset.heroDisc) : null, look: wrap.dataset.look ?? "" };
  });
};
/** Hover every stop: the hover's name, square and knowledge. */
const hoverAll = async (view) => {
  const out = [];
  for (const [x, y] of view.picks) {
    await page.mouse.move(x, y);
    const tip = await page.waitForSelector("[data-testid=map-hover]", { timeout: 3000 }).catch(() => null);
    if (!tip) { out.push(null); continue; }
    out.push(await tip.evaluate((node) => ({ id: node.dataset.mark, name: node.querySelector("b")?.textContent ?? "", cell: node.dataset.cell, knowledge: node.dataset.knowledge, text: node.textContent })));
    await page.mouse.move(2, 2);
  }
  return out;
};
/** The stops and the disc in page coordinates (the wrap's data are its own). */
const onPage = async (view) => {
  const box = await page.evaluate(() => { const r = document.querySelector("[data-picks]").getBoundingClientRect(); return { left: r.left, top: r.top }; });
  return { ...view, picks: view.picks.map(([x, y, intent]) => [x + box.left, y + box.top, intent]), disc: view.disc ? [view.disc[0] + box.left, view.disc[1] + box.top] : null };
};

const summary = {};
const keys = recordsFile ? [label] : towns;
for (const key of keys) {
  const query = recordsFile ? "records=1" : `town=${key}`;
  const view = await onPage(await open(query));
  if (!recordsFile) check(key, "the map is drawn from the town's plan", view.theme === THEMES[key], view.theme);
  check(key, "the rulers read the plan's grid", view.rulers === "20x12", view.rulers);
  check(key, "every place of the town is a stop", view.picks.length >= view.lots.length && view.lots.length >= 7, `${view.lots.length} lots, ${view.picks.length} stops`);
  await page.screenshot({ path: path.join(outDir, `town-${key}.jpg`), type: "jpeg", quality: 85 });
  const hovers = await hoverAll(view);
  const byName = new Map(view.lots.map(([name, x, y, knowledge, kind]) => [name, { cell: `${x},${y}`, knowledge, kind }]));
  const rows = hovers.map((tip) => {
    const lot = tip ? byName.get(tip.name) : null;
    return { name: tip?.name ?? null, cell: tip?.cell ?? null, lotCell: lot?.cell ?? null, knowledge: tip?.knowledge ?? null, text: tip?.text ?? null, ok: !!tip && !!lot && tip.cell === lot.cell && tip.knowledge === lot.knowledge };
  });
  check(key, "the hover names each stop with its lot's square and what the hero knows", rows.every((row) => row.ok), rows.filter((row) => !row.ok).map((row) => `${row.name}: ${row.cell} vs ${row.lotCell}`).join("; "));
  const seeded = rows.filter((row) => row.knowledge === "heard_of" || row.knowledge === "named").length;
  check(key, "the places heard of say so on hover", recordsFile ? seeded >= 6 && seeded <= 10 : rows.filter((row) => row.knowledge === "heard_of").length >= 6,
    `${rows.filter((row) => row.knowledge === "heard_of").length} heard of, ${rows.filter((row) => row.knowledge === "named").length} named`);
  if (namedWords) {
    const named = rows.find((row) => (row.name ?? "").toLowerCase().includes(namedWords.toLowerCase()));
    check(key, `«${namedWords}» shows «named» on hover`, named?.knowledge === "named", `${named?.name ?? "not found"}: ${named?.knowledge ?? "-"} — «${named?.text ?? ""}»`);
  }
  // the hero's disc on the stop of the place the party is in
  const at = view.lots.find(([name]) => rows.some((row) => row.name === name && row.knowledge === "visited"));
  const here = rows.findIndex((row) => row.knowledge === "visited");
  const pick = here >= 0 ? view.picks[here] : null;
  const disc = view.disc;
  const near = pick && disc ? Math.hypot(pick[0] - disc[0], pick[1] - disc[1]) : Infinity;
  check(key, "the hero's disc stands on the stop the party is in", near < 48, `${at?.[0] ?? "?"} at ${at ? `${at[1]},${at[2]}` : "?"}; disc ${Math.round(near)} px from the stop`);
  // the lighthouse (or the first place heard of) hovered, for the report's picture
  const show = rows.findIndex((row) => /lighthouse/i.test(row.name ?? "")) >= 0 ? rows.findIndex((row) => /lighthouse/i.test(row.name ?? "")) : rows.findIndex((row) => row.knowledge === "heard_of" || row.knowledge === "named");
  if (show >= 0) { await page.mouse.move(view.picks[show][0], view.picks[show][1]); await page.waitForTimeout(150); await page.screenshot({ path: path.join(outDir, `town-${key}-hover.jpg`), type: "jpeg", quality: 85 }); await page.mouse.move(2, 2); }
  summary[key] = { theme: view.theme, lots: view.lots, hovers: rows };
  // the walker on its way to another stop stands on a street of the plan (the fixture towns)
  if (!recordsFile) {
    const fixture = townSeedSnapshot(key);
    const target = fixture.town.places.find((row) => row.kind !== "road") ?? fixture.town.places[0];
    const targetId = fixture.snapshot.locations.find((row) => row.name === target.name).id;
    const walking = engineRegionState({ snapshot: fixture.snapshot, placements: [], prep: null, scale: "town", anchorId: fixture.settlementId, language: "en",
      travel: { fromId: fixture.settlementId, toId: targetId, progress: 0.5 } });
    const point = partyPoint(walking);
    const tile = point ? tileAt(walking.plan, Math.floor(point.x * walking.plan.cols), Math.floor(point.y * walking.plan.rows)) : "";
    const walkView = await onPage(await open(`town=${key}&walk=${encodeURIComponent(target.name)}&share=0.5`));
    const moved = walkView.disc && view.disc ? Math.hypot(walkView.disc[0] - view.disc[0], walkView.disc[1] - view.disc[1]) : 0;
    check(key, "the walker walks the plan's streets", WALK.has(tile) && moved > 20, `halfway to ${target.name}: tile «${tile}», the disc ${Math.round(moved)} px from the stop`);
    await page.screenshot({ path: path.join(outDir, `town-${key}-walk.jpg`), type: "jpeg", quality: 85 });
  }
  if (paintings && existsSync(path.resolve(root, paintings, `${key}${paintedAs}.jpg`))) {
    const painted = await onPage(await open(`${query}&painting=${encodeURIComponent(`/preview/town-seed-1/painting/${key}.jpg`)}`));
    await page.waitForFunction(() => document.querySelector("[data-picks]")?.dataset.look === "painting", null, { timeout: 30_000 }).catch(() => {});
    await page.waitForTimeout(1300);
    const look = await page.evaluate(() => document.querySelector("[data-picks]")?.dataset.look ?? "");
    check(key, "the painting over the plan is shown", look === "painting", look);
    await page.screenshot({ path: path.join(outDir, `town-${key}-painted.jpg`), type: "jpeg", quality: 85 });
    const again = await hoverAll(painted);
    check(key, "over the painting the hover still names each stop on its lot", again.every((tip, i) => tip && tip.cell === rows[i]?.cell), "");
    const show2 = again.findIndex((tip) => /lighthouse/i.test(tip?.name ?? ""));
    if (show2 >= 0) { await page.mouse.move(painted.picks[show2][0], painted.picks[show2][1]); await page.waitForTimeout(150); await page.screenshot({ path: path.join(outDir, `town-${key}-painted-hover.jpg`), type: "jpeg", quality: 85 }); }
  }
}
check("page", "no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
const failed = results.filter((row) => !row.ok);
writeFileSync(path.join(outDir, recordsFile ? `check-${label}.json` : "check.json"), `${JSON.stringify({ at: new Date().toISOString(), base: "PREVIEW_URL (isolated)", passed: results.length - failed.length, failed: failed.length, results, towns: summary }, null, 1)}\n`);
console.log(`${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
