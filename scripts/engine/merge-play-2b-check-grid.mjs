// MERGE_PLAY_2B Part 2 (EFFECTS_1 amendment 2, on the grid) — the headless steps merge-play-2b-check.mjs runs with
// `--part 2`: the initiative card at the fight's start; the rulers in the margin (every cell, outside the canvas); the
// hover «(x, y) · name»; «go to (x, y)» typed in the box marks its cell; # changes the grid's weight; the dotted range
// radius in attack and cast mode; wheel zoom about the cursor, drag to pan, +, «fit»; the rulers follow the zoom; a
// phone; the region's and the town's hover (the mark's name and its square) and zoom. Synthetic preview routes only; nothing is sent.

const views = (page) => page.$eval('[data-testid="battle-views"]', (el) => ({ view: el.dataset.view }));
const gridBox = (page) => page.evaluate(() => {
  const wrap = document.querySelector('[data-slot="grid"] [data-grid-box]'); const g = JSON.parse(wrap.dataset.gridBox || "null"); const r = wrap.getBoundingClientRect();
  return g ? { left: r.left + g[0], top: r.top + g[1], cell: g[2] } : null;
});
const cellUnder = (box, point) => ({ x: Math.floor((point.x - box.left) / box.cell), y: Math.floor((point.y - box.top) / box.cell) });
const zoomOf = (page, scope = '[data-slot="grid"]') => page.$eval(`${scope} [data-zoom]`, (el) => ({ zoom: Number(el.dataset.zoom), pan: el.dataset.pan }));
const typeBox = async (page, text) => {
  await page.evaluate((value) => { const el = document.querySelector('[data-testid="action-box"]'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(el, value); el.dispatchEvent(new Event("input", { bubbles: true })); }, text);
  await page.waitForTimeout(300);
};

export async function partTwo({ browser, outDir, step, watch, shot, drawn, cellPoint, url }) {
  void outDir;
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  watch(context, page);
  // ---- the initiative card at the fight's start (turn 1: the fight opens) ----
  await page.goto(url("lang=en&set=live&state=live-1"), { waitUntil: "domcontentloaded" });
  await drawn(page);
  const cards = await page.$$eval('[data-testid="initiative-card"] li', (rows) => rows.map((row) => ({ side: row.dataset.side, total: row.dataset.total, die: row.dataset.die, text: row.textContent })));
  step("initiative: one card per combatant in order — the d20, the modifier badge, «= total», party and foe by side", cards.length === 5
    && cards.map((row) => row.total).join(",") === "17,15,12,9,6" && cards.map((row) => row.die).join(",") === "15,14,9,7,6" && cards[0].side === "party" && cards[1].side === "foe"
    && /\+2/.test(cards[0].text) && /= 17/.test(cards[0].text), { cards: cards.map((row) => `${row.side} ${row.die}→${row.total}`) });
  await page.waitForTimeout(1200);
  await shot(page, "p2-initiative-card-desktop");
  await page.click('[data-testid="initiative-fold"]');
  await page.waitForTimeout(300);
  step("initiative: folded, the fight's order stays as the turn-order row along the picture's top", (await page.$$('[data-testid="initiative-card"]')).length === 0
    && (await page.$$eval('[data-slot="grid"] [data-testid="turn-order"] li', (rows) => rows.length)) === 5);

  // ---- the rulers: every cell, in the margin, never over the painting ----
  const rulers = await page.evaluate(() => {
    const grid = document.querySelector('[data-slot="grid"]');
    const top = grid.querySelector('[data-testid="ruler-top"]'), left = grid.querySelector('[data-testid="ruler-left"]'), canvas = grid.querySelector("canvas");
    const t = top.getBoundingClientRect(), l = left.getBoundingClientRect(), c = canvas.getBoundingClientRect();
    return { cols: Number(top.dataset.rulerCells), rows: Number(left.dataset.rulerCells), firstTop: top.querySelector("span")?.textContent, firstLeft: left.querySelector("span")?.textContent,
      outside: t.bottom <= c.top + 0.5 && l.right <= c.left + 0.5, opacity: getComputedStyle(top).color };
  });
  step("rulers: a number every cell along the top (20) and the left (12), faint, in the margin outside the canvas", rulers.cols === 20 && rulers.rows === 12 && rulers.firstTop === "0" && rulers.outside, rulers);

  // ---- the hover: «(x, y) · name» on a token, «(x, y)» on a bare cell ----
  // the first figure's cell: its token box (the map's own data-tokens) ends at the cell's lower edge, a cell wide
  const at = await page.evaluate(() => {
    const wrap = document.querySelector('[data-slot="grid"] [data-tokens]'); const r = wrap.getBoundingClientRect(); const [left, top, w, h] = JSON.parse(wrap.dataset.tokens)[0];
    return { x: r.left + left + w / 2, y: r.top + top + h - w / 2 };
  });
  const tokens = await page.$$eval('[data-slot="grid"] [data-mark]', (rows) => rows.length);
  await page.mouse.move(at.x, at.y, { steps: 3 });
  await page.waitForTimeout(400);
  const hoverToken = await page.$eval('[data-testid="hover-cell"]', (el) => el.textContent).catch(() => null);
  const empty = await cellPoint(page, 1, 10);
  await page.mouse.move(empty.x, empty.y, { steps: 3 });
  await page.waitForTimeout(400);
  const hoverCell = await page.$eval('[data-testid="hover-cell"]', (el) => el.textContent).catch(() => null);
  step("hover: «(x, y) · name» on a token, «(x, y)» on a bare cell", /^\(\d+, \d+\) · \S/.test(hoverToken ?? "") && hoverCell === "(1, 10)", { hoverToken, hoverCell, tokens });
  await page.mouse.move(at.x, at.y, { steps: 2 });
  await page.waitForTimeout(300);
  await shot(page, "p2-rulers-hover-desktop");

  // ---- a cell by its address: «go to (x, y)» typed in the box marks the cell ----
  const reach = JSON.parse(await page.$eval('[data-slot="grid"] [data-picks]', (el) => el.dataset.picks));
  const target = reach.map((row) => /\((\d+), (\d+)\)/.exec(row[2])).find(Boolean);
  if (target) {
    await typeBox(page, `go to (${target[1]}, ${target[2]})`);
    const marked = await page.$eval('[data-slot="grid"] [data-marked]', (el) => el.dataset.marked);
    await typeBox(page, "go to (19, 0)");
    const far = await page.$eval('[data-slot="grid"] [data-marked]', (el) => el.dataset.marked);
    step("address: «go to (x, y)» typed in the box marks that legal cell; an unreachable one marks nothing", marked === `${target[1]},${target[2]}` && far === "", { marked, far, typed: `go to (${target[1]}, ${target[2]})` });
    await typeBox(page, `go to (${target[1]}, ${target[2]})`);
    await shot(page, "p2-address-marked-desktop");
    await typeBox(page, "");
  } else step("address: «go to (x, y)» typed in the box marks that legal cell; an unreachable one marks nothing", false, { reach: reach.length });

  // ---- the grid always on; # only its weight ----
  const before = await page.$eval('[data-slot="grid"] [data-grid]', (el) => el.dataset.grid);
  await page.click('[data-slot="grid"] [data-testid="grid-toggle"]');
  await page.waitForTimeout(400);
  const after = await page.$eval('[data-slot="grid"] [data-grid]', (el) => el.dataset.grid);
  await shot(page, "p2-grid-heavier-desktop");
  await page.click('[data-slot="grid"] [data-testid="grid-toggle"]');
  step("grid: on by default (quiet); # makes it heavier and back", before === "reach" && after === "all", { before, after });

  // ---- the dotted range radius while aiming: attack, then a spell with its area template ----
  await page.click('[data-action="attack"]');
  await page.waitForTimeout(500);
  const foe = await cellPoint(page, 9, 4);
  await page.mouse.move(foe.x, foe.y, { steps: 3 });
  await page.waitForTimeout(400);
  const attackMode = await page.$eval('[data-slot="grid"] [data-mode]', (el) => el.dataset.mode);
  await shot(page, "p2-radius-attack-desktop");
  await page.click('[data-action="cast"]');
  await page.waitForTimeout(400);
  const spot = await cellPoint(page, 11, 6);
  await page.mouse.move(spot.x, spot.y, { steps: 3 });
  await page.waitForTimeout(500);
  const castMode = await page.$eval('[data-slot="grid"] [data-mode]', (el) => el.dataset.mode);
  const note = await page.$eval('[data-slot="grid"] [data-testid="action-bar"]', (el) => el.textContent);
  await shot(page, "p2-radius-cast-template-desktop");
  const empty2 = await cellPoint(page, 1, 10);
  await page.mouse.move(empty2.x, empty2.y, { steps: 2 });
  await page.waitForTimeout(300);
  const stillCast = await page.$eval('[data-slot="grid"] [data-mode]', (el) => el.dataset.mode);
  step("radius: the dotted ring in attack and cast mode, the template under the pointer, held while aiming", attackMode === "attack" && castMode === "cast" && stillCast === "cast" && /ft/.test(note), { attackMode, castMode, stillCast });
  await page.click('[data-action="cast"]');
  await page.waitForTimeout(300);

  // ---- zoom: the wheel about the cursor (the cell under it stays), drag to pan, +, «fit»; the rulers follow ----
  const box0 = await gridBox(page);
  const cursor = await cellPoint(page, 14, 3);
  await page.mouse.move(cursor.x, cursor.y);
  const under0 = cellUnder(box0, cursor);
  await page.mouse.wheel(0, -400);
  await page.waitForTimeout(500);
  const box1 = await gridBox(page);
  const under1 = cellUnder(box1, cursor);
  const zoomed = await zoomOf(page);
  step("zoom: the wheel zooms about the cursor (the cell under it stays under it)", zoomed.zoom > 1.2 && under0.x === under1.x && under0.y === under1.y, { zoom: zoomed.zoom, under0, under1 });
  const rulersZoomed = await page.$eval('[data-slot="grid"] [data-testid="ruler-top"]', (el) => Number(el.dataset.rulerCells));
  await page.mouse.move(cursor.x, cursor.y);
  await page.mouse.down();
  await page.mouse.move(cursor.x - 160, cursor.y - 60, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  const panned = await zoomOf(page);
  step("zoom: a drag pans the zoomed field; the rulers follow (fewer numbers on show)", panned.pan !== zoomed.pan && rulersZoomed < 20, { from: zoomed.pan, to: panned.pan, rulersZoomed });
  await shot(page, "p2-zoomed-panned-desktop");
  await page.click('[data-slot="grid"] [data-testid="zoom-fit"]');
  await page.waitForTimeout(400);
  const fitted = await zoomOf(page);
  await page.click('[data-slot="grid"] [aria-label="Zoom in"]');
  await page.waitForTimeout(300);
  const plus = await zoomOf(page);
  await page.click('[data-slot="grid"] [data-testid="zoom-fit"]');
  step("zoom: «fit» goes back to the whole field; + zooms in for touch", fitted.zoom === 1 && plus.zoom > 1.4, { fitted: fitted.zoom, plus: plus.zoom });
  await context.close();

  // ---- a phone: the rulers, the hover by tap, + and «fit» ----
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p2 = await phone.newPage();
  watch(phone, p2);
  await p2.goto(url("lang=en&set=live&state=live-2"), { waitUntil: "domcontentloaded" });
  await drawn(p2);
  const phoneRulers = await p2.evaluate(() => ({ cols: Number(document.querySelector('[data-testid="ruler-top"]').dataset.rulerCells), rows: Number(document.querySelector('[data-testid="ruler-left"]').dataset.rulerCells) }));
  await p2.tap('[aria-label="Zoom in"]');
  await p2.waitForTimeout(400);
  const phoneZoom = await zoomOf(p2);
  await shot(p2, "p2-phone-zoomed");
  await p2.tap('[data-testid="zoom-fit"]');
  await p2.waitForTimeout(400);
  step("phone: the rulers number every cell; + zooms, «fit» comes back", phoneRulers.cols === 20 && phoneRulers.rows === 12 && phoneZoom.zoom > 1.4 && (await zoomOf(p2)).zoom === 1, { ...phoneRulers, zoom: phoneZoom.zoom });
  await phone.close();

  // ---- the region and the town: the mark's name on hover; the wheel, «fit» ----
  const region = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const p3 = await region.newPage();
  watch(region, p3);
  const base = url("x=1").replace(/\/preview\/live2d\/effects\?x=1$/, "");
  await p3.goto(`${base}/preview/live2d/region-gl?lang=en`, { waitUntil: "domcontentloaded" });
  await drawn(p3);
  const mapCheck = async (label) => {
    const s = await p3.evaluate(() => { const el = document.querySelector("[data-picks]"); const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, picks: JSON.parse(el.dataset.picks) }; });
    const [x, y] = s.picks[0];
    await p3.mouse.move(s.left + x, s.top + y, { steps: 3 });
    await p3.waitForTimeout(400);
    const hover = await p3.$eval('[data-testid="map-hover"]', (el) => el.textContent).catch(() => null);
    await p3.mouse.wheel(0, -400);
    await p3.waitForTimeout(500);
    const z = await zoomOf(p3, "");
    await shot(p3, `p2-${label}-hover-zoom-desktop`);
    await p3.click('[data-testid="zoom-fit"]');
    await p3.waitForTimeout(400);
    const back = await zoomOf(p3, "");
    // MERGE_ROUND_2 decision 6: VIEWS_1 Part 5 (16adebea) gave the region's and the town's hover the square, at the owner's
    // request — the hover names the mark and says its square «(x, y)», as the rulers number it.
    step(`${label}: the hover names the mark and its square; the wheel zooms, «fit» comes back`, !!hover && /\(\d+, \d+\)/.test(hover) && /[A-Za-z]/.test(hover.replace(/\(\d+, \d+\)/, "")) && z.zoom > 1.2 && back.zoom === 1, { hover, zoom: z.zoom, back: back.zoom });
  };
  await mapCheck("region");
  await p3.$eval('button[data-state="town-greywater"]', (button) => button.click());
  await drawn(p3, 60_000);
  await mapCheck("town");
  await region.close();
  return { views };
}
