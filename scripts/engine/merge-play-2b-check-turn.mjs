// MERGE_PLAY_2B Part 3 — the headless steps merge-play-2b-check.mjs runs with `--part 3`, on the stand-in turns of
// `/preview/live2d/turn-2b` and the live fight of `/preview/live2d/effects?set=live&split=5`: the critical cards in the
// sides' colours (frame, corners, capitals, the glow over a second; reduced motion keeps the colour), crit damage in two
// rows; the changes card (collapsed «n changes», opened, a revision's undo, «not recorded yet»); the tapped card's
// «✓ Rolled»; the hour line first in the ribbon; the choice chips (a split «3 · 2», sent; a door); the names linked and
// the companion's chip; on the grid, the split by clicks on the foes and Enter. Synthetic preview routes; nothing is sent.

const rgb = (hex) => `rgb(${[1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(", ")})`;
const PARTY = "#5fae9c";

export async function partThree({ browser, base, step, watch, shot, drawn, url }) {
  const turnUrl = (lang) => `${base}/preview/live2d/turn-2b?lang=${lang}`;
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  watch(context, page);
  await page.goto(turnUrl("en"), { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="turn-preview-2b"]');

  // ---- amendment 9 continued: the critical cards ----
  const card = (turnId) => page.$eval(`[data-preview-turn="${turnId}"] [data-natural]`, (el) => {
    const css = getComputedStyle(el);
    return { natural: el.dataset.natural, border: css.borderTopColor, width: css.borderTopWidth, animation: css.animationName, duration: css.animationDuration,
      corners: el.querySelectorAll("[data-corner]").length, cornerColour: el.querySelector("[data-corner]") ? getComputedStyle(el.querySelector("[data-corner]")).borderTopColor : null,
      verdict: el.querySelector('[data-testid="roll-verdict"]')?.textContent?.trim() ?? null };
  });
  const crit = await card("crit");
  step("crit: a natural 20 — the frame and four corners in the party colour, «CRITICAL SUCCESS», the glow over 1 s", crit.natural === "crit" && crit.border === rgb(PARTY)
    && crit.corners === 4 && crit.cornerColour === rgb(PARTY) && crit.verdict === "CRITICAL SUCCESS" && /crit-glow$/.test(crit.animation) && crit.duration === "1s", crit);
  const rows = await page.$$eval('[data-preview-turn="crit"] [data-testid="damage-row"]', (list) => list.map((row) => row.querySelectorAll("svg").length));
  step("crit damage: two rows — the dice rolled and their double", rows.length === 2, { rows });
  const fumble = await card("fumble");
  step("fumble: a natural 1 — the foe colour dimmed (not the party's), «CRITICAL FAILURE»; the die keeps its shape", fumble.natural === "fumble" && fumble.border !== rgb(PARTY)
    && fumble.corners === 4 && fumble.verdict === "CRITICAL FAILURE", fumble);
  const fumbleChange = await page.$eval('[data-preview-turn="fumble"] [data-testid="changes-card"]', (el) => ({ count: el.dataset.count, text: el.textContent }));
  step("fumble: the failure costs something on record — the card names «Joren: wary → hostile»", fumbleChange.count === "1" && /hostile/.test(fumbleChange.text), fumbleChange);
  await shot(page, "p3-crit-cards-desktop");

  // ---- amendment 12: the changes card ----
  const changes = '[data-preview-turn="changes"] [data-testid="changes-card"]';
  const closed = await page.$eval(changes, (el) => ({ open: el.dataset.open, count: el.dataset.count, head: el.querySelector('[data-testid="changes-toggle"]').textContent }));
  step("changes: one collapsed line «5 changes», a glance at the first, «1 not recorded yet»", closed.open === "0" && closed.count === "5" && /^5 changes/.test(closed.head)
    && /1 not recorded yet/.test(closed.head), closed);
  await page.click(`${changes} [data-testid="changes-toggle"]`);
  const opened = await page.$$eval(`${changes} [data-testid="change-card"]`, (list) => list.map((el) => ({ tone: el.dataset.tone, text: el.textContent, undo: !!el.querySelector('[data-testid="change-undo"]') })));
  step("changes: opened, a card each — the revision named with its rule («+1, +1d4 fire») and an undo; the disposition; the place; the key", opened.length === 5
    && opened[0].tone === "changed" && /Hellblood greataxe · \+1, \+1d4 fire/.test(opened[0].text) && opened[0].undo && /Rhylla: none → wary/.test(opened[1].text) && !opened[1].undo
    && opened[3].tone === "gained", { tones: opened.map((row) => row.tone) });
  step("changes: a failed write reads «not recorded yet», the thing named", opened[4]?.tone === "pending" && /not recorded yet/.test(opened[4].text) && /vial of hellblood/.test(opened[4].text), opened[4]);
  await shot(page, "p3-changes-open-desktop");
  await page.click(`${changes} [data-testid="change-undo"]`);
  const undone = await page.$$eval(`${changes} [data-testid="change-undo"]`, (list) => list.length);
  step("changes: undo takes the revision back (the button goes)", undone === 0, { undone });

  // ---- amendment 9 continued: the pending card flips to «✓ Rolled» ----
  const before = await page.$$eval('[data-testid="pending-card"] [data-testid="card-rolled"]', (list) => list.length);
  await page.click('[data-testid="pending-card"] .moment-die');
  await page.waitForSelector('[data-testid="pending-card"] [data-testid="card-rolled"]', { timeout: 10_000 }).catch(() => {});
  const rolled = await page.$eval('[data-testid="pending-card"]', (el) => el.querySelector('[data-testid="card-rolled"]')?.textContent ?? null);
  step("the tapped card flips to «✓ Rolled» once its die falls", before === 0 && rolled === "✓ Rolled", { before, rolled });

  // ---- amendment 12: the hour line first ----
  const head = await page.$eval('[data-testid="ribbon-preview"] [data-testid="ribbon-clock"]', (el) => ({ text: el.textContent, first: el.parentElement.firstElementChild === el }));
  step("the ribbon's first line is the hour from the campaign clock: «Day 2 · morning, about 7»", head.text === "Day 2 · morning, about 7" && head.first, head);

  // ---- amendment 11: the choice chips ----
  const split = '[data-testid="choice-chips"][data-split="5"]';
  const chips = await page.$$(`${split} [data-testid="choice-chip"]`);
  for (const at of [0, 0, 1, 0, 1, 1]) await chips[at].click({ force: true });
  const line = await page.$eval(`${split} [data-testid="split-line"]`, (el) => el.textContent);
  const disabled = await page.$$eval(`${split} [data-testid="choice-chip"]`, (list) => list.every((el) => el.disabled));
  await page.click(`${split} [data-testid="split-send"]`);
  const sent = await page.$eval('[data-testid="sent"]', (el) => el.textContent).catch(() => null);
  step("choice: a split of five clicked «3 · 2» (a sixth click is past the total), sent as the player's sentence", line === "3 · 2" && disabled
    && sent === "I split them: 3 at the cultist by the door, 2 at the cultist at the altar.", { line, disabled, sent });
  await page.click('[data-testid="choice-chips"]:not([data-split="5"]) [data-option="the right door"]');
  const picked = await page.$eval('[data-testid="picked"]', (el) => el.textContent).catch(() => null);
  step("choice: a door chip is the player's pick", picked === "the right door", { picked });

  // ---- amendment 14 / 12: names linked, the companion's chip ----
  const links = await page.$$eval('[data-testid="story"] [data-testid="name-link"]', (list) => list.map((el) => ({ text: el.textContent, link: el.dataset.link, href: el.getAttribute("href") })));
  step("names: the people, the place and the named thing link to their records (codex anchors)", links.some((row) => row.link === "location:preview-bell" && row.text === "Drowned Bell")
    && links.some((row) => row.link === "item:preview-axe") && links.some((row) => row.link === "entity:preview-rhylla" && row.href === "/campaigns/preview/codex#codex-entity-preview-rhylla"),
  { links: links.map((row) => `${row.link}=${row.text}`) });
  const speakers = await page.$$eval('[data-testid="story"] [data-testid="story-paragraph"]', (list) => list.map((el) => ({ speaker: el.dataset.speaker ?? null, chip: !!el.querySelector('[data-testid="speaker-chip"]') })));
  step("a companion's spoken line carries the companion's chip (Karlach); a line without speech has none", speakers.length === 3 && speakers[1].speaker === "preview-karlach" && speakers[1].chip
    && !speakers[0].chip && !speakers[2].chip, { speakers });
  await shot(page, "p3-ribbon-choice-names-desktop");
  await context.close();

  // ---- reduced motion keeps the colour without the fade ----
  const still = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  const quiet = await still.newPage();
  watch(still, quiet);
  await quiet.goto(turnUrl("en"), { waitUntil: "networkidle" });
  const calm = await quiet.$eval('[data-preview-turn="crit"] [data-natural]', (el) => ({ border: getComputedStyle(el).borderTopColor, animation: getComputedStyle(el).animationName }));
  step("reduced motion: the crit keeps the party colour, no fade", calm.border === rgb(PARTY) && calm.animation === "none", calm);
  await still.close();

  // ---- Russian ----
  const ruContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const ru = await ruContext.newPage();
  watch(ruContext, ru);
  await ru.goto(turnUrl("ru"), { waitUntil: "networkidle" });
  const ruText = await ru.evaluate(() => ({ verdict: document.querySelector('[data-preview-turn="crit"] [data-testid="roll-verdict"]')?.textContent?.trim(),
    clock: document.querySelector('[data-testid="ribbon-clock"]')?.textContent, head: document.querySelector('[data-preview-turn="changes"] [data-testid="changes-toggle"]')?.textContent }));
  step("Russian: «КРИТИЧЕСКИЙ УСПЕХ», «День 2 · утро, около 7», «5 изменений»", ruText.verdict === "КРИТИЧЕСКИЙ УСПЕХ" && ruText.clock === "День 2 · утро, около 7" && /^5 изменений/.test(ruText.head ?? ""), ruText);
  await shot(ru, "p3-ru-desktop");
  await ruContext.close();

  // ---- the split on the grid: the targets light, a click adds one, Enter sends ----
  const fight = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const grid = await fight.newPage();
  watch(fight, grid);
  await grid.goto(url("lang=en&set=live&state=live-2&split=5"), { waitUntil: "domcontentloaded" });
  await drawn(grid);
  const lit = await grid.$$eval('[data-slot="grid"] [data-dart-of][data-lit="1"]', (list) => list.map((el) => el.dataset.dartOf));
  const tokenCentre = (id) => grid.evaluate((tokenId) => {
    const wrap = document.querySelector('[data-slot="grid"] [data-tokens]'); const r = wrap.getBoundingClientRect();
    const ids = [...wrap.querySelectorAll("[data-mark]")].map((el) => el.dataset.mark); const at = ids.indexOf(tokenId);
    const [left, top, w, h] = JSON.parse(wrap.dataset.tokens)[at * 2];
    return { x: r.left + left + w / 2, y: r.top + top + h - w / 2 };
  }, id);
  const clicks = [];
  for (const [id, n] of [[lit[0], 3], [lit[1], 2]]) {
    if (!id) continue;
    const point = await tokenCentre(id);
    for (let i = 0; i < n; i += 1) { await grid.mouse.click(point.x, point.y); await grid.waitForTimeout(120); }
    clicks.push({ id, n });
  }
  const darts = await grid.$$eval('[data-slot="grid"] [data-dart-of]', (list) => Object.fromEntries(list.map((el) => [el.dataset.dartOf, el.dataset.count])));
  const note = await grid.$eval('[data-slot="grid"] [data-testid="split-note"]', (el) => el.textContent).catch(() => null);
  step("grid split: the two targets light; each click adds a dart — «3 · 2 (5 of 5)»", lit.length === 2 && darts[lit[0]] === "3" && darts[lit[1]] === "2" && /3 · 2 \(5 of 5\)/.test(note ?? ""),
    { lit, darts, note });
  await shot(grid, "p3-grid-split-desktop");
  await grid.keyboard.press("Enter");
  const gridSent = await grid.waitForSelector('[data-testid="split-sent"]', { timeout: 5000 }).then((el) => el.textContent()).catch(() => null);
  step("grid split: Enter on the picture sends the split as the sentence", /^I split them: 3 at .+, 2 at .+\.$/.test(gridSent ?? ""), { gridSent });
  await fight.close();

  // ---- a phone ----
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const small = await phone.newPage();
  watch(phone, small);
  await small.goto(turnUrl("en"), { waitUntil: "networkidle" });
  await small.tap('[data-preview-turn="changes"] [data-testid="changes-toggle"]');
  const fits = await small.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  step("phone: the cards and the changes card fit the width", fits, { fits });
  await shot(small, "p3-phone");
  await phone.close();
}
