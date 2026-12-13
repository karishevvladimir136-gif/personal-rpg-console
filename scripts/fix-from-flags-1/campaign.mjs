// FIX_FROM_FLAGS_1: the synthetic campaign for the round's checks, on the sandbox app only (127.0.0.1:3100, the stand-in
// DM, $0). The wizard makes it from invented words (TWO_HANDS_1's «The Ember Fens»); then scripted turns give it what an
// evening's play would — places in Saltwick heard of, one outside the town, quests, leads, a debt, a companion, items —
// through the real turn loop: the stand-in DM plays the calls written in the player's line («[stand-in: script …]»,
// src/lib/server/dm/model/fake.ts), and the loop validates each one as it does a model's.
//   node scripts/fix-from-flags-1/campaign.mjs wizard <outDir>
//   node scripts/fix-from-flags-1/campaign.mjs seed <outDir>
//   node scripts/fix-from-flags-1/campaign.mjs turn <outDir> '<player line>' '<json script>'
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const [command, outDir = "docs/runs/fix-from-flags-1"] = process.argv.slice(2);
const port = Number(process.env.RPG_SANDBOX_APP_PORT || 3100);
if (port === 3000) throw new Error("Never the owner's app on :3000.");
const base = `http://127.0.0.1:${port}`;
mkdirSync(outDir, { recursive: true });
const memoFile = path.join(outDir, "campaign.json");
const log = (...args) => console.log(new Date().toISOString().slice(11, 19), ...args);

export const WORLD = {
  title: "The Ember Fens",
  premise: [
    "A low country of peat bogs, reed lakes and willow causeways under a pale sky, entirely invented for this check.",
    "Its one market town, Saltwick, stands on a hill of grey stone above the fens: a square with a covered market, a coaching inn called the Lantern and Hook, a chapel of the Drowned Saint, a ropewalk and a tollgate on the north causeway.",
    "Two days east along the causeway lies Mossgate, a village of reed-thatched houses on stilts; a ruined watchtower stands on the only rise between them, and under it an old peat-cutters' working runs into the hill.",
    "Peat-cutters have been finding old bronze in the bog and the toll-keeper has gone missing. Folk speak plainly; magic is rare and feared.",
  ].join("\n"),
};
export const HERO = { name: "Ysolde Marr", words: "A wiry fen-guide in her thirties, level 2 ranger: a longbow, a skinning knife, a coil of rope, a lantern, 12 silver. Quiet, observant, owes the toll-keeper a favour." };

const button = (page, name) => page.getByRole("button", { name, exact: false }).first();

async function wizard() {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  page.setDefaultTimeout(120000);
  await page.goto(`${base}/campaigns`, { waitUntil: "networkidle" });
  await page.waitForTimeout(4000);
  await button(page, /^New campaign|^Новая кампания/).click();
  await button(page, /^Create World|^Создать мир/).click();
  await page.getByLabel(/World name|World title|Название мира/i).first().fill(WORLD.title);
  await page.getByLabel(/Describe the world|Опишите мир/i).first().fill(WORLD.premise);
  const nextEnabled = () => page.waitForFunction(() => [...document.querySelectorAll("button")].some((b) => /^(Next →|Дальше →)$/.test(b.textContent.trim()) && !b.disabled), null, { timeout: 30000 });
  await page.getByRole("button", { name: /^Create World$|^Создать мир$/ }).last().click();
  if (!(await nextEnabled().then(() => true, () => false))) { await page.getByRole("button", { name: /^Create World$|^Создать мир$/ }).last().click(); await nextEnabled(); }
  await button(page, /^Next →|^Дальше →/).click();
  await page.getByLabel(/The hero's name|Имя героя/).fill(HERO.name);
  await page.locator("textarea").first().fill(HERO.words);
  const language = page.getByLabel(/Campaign language|Язык кампании/);
  if (await language.count()) await language.selectOption({ label: "English" }).catch(async () => { await language.selectOption("en").catch(() => {}); });
  await button(page, /^Build the hero|^Собрать героя/).click();
  await button(page, /^Approve the hero|^Утвердить героя/).waitFor({ timeout: 240000 });
  await button(page, /^Approve the hero|^Утвердить героя/).click();
  await page.getByRole("heading", { name: /Who is your hero|Кто твой герой/ }).waitFor({ state: "detached", timeout: 240000 }).catch(() => {});
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: /^Next →|^Дальше →/ }).first().click();
  await page.getByRole("heading", { name: /Who runs the game|Кто ведёт игру/ }).waitFor({ timeout: 120000 });
  await button(page, /Claude Opus 5\.5/).click().catch(() => {});
  await page.getByRole("button", { name: /^Next →|^Дальше →/ }).last().click();
  await button(page, /^Propose the first scene|^Предложить первую сцену/).click();
  await button(page, /^Play$|^Играть$/).waitFor({ timeout: 300000 });
  for (const box of await page.getByRole("checkbox").all()) if (!(await box.isChecked())) await box.check().catch(() => {});
  await button(page, /^Play$|^Играть$/).click();
  await page.waitForURL(/\/campaigns\/[0-9a-f-]+\/game/, { timeout: 120000 });
  const campaignId = page.url().match(/campaigns\/([0-9a-f-]{36})/)[1];
  writeFileSync(memoFile, JSON.stringify({ campaignId, createdAt: new Date().toISOString(), world: WORLD.title, hero: HERO.name }, null, 1));
  log("campaign", campaignId);
  await browser.close();
}

const memo = () => JSON.parse(readFileSync(memoFile, "utf8"));

/** One turn through the app's own door: the player's line with the stand-in's script appended. */
let scriptCount = 0;
/** The stand-in's script goes to .sandbox/stand-in/<name>.json and the player's line carries only «[stand-in: script @name]». */
function scriptTag(script) {
  const name = `s${Date.now().toString(36)}${scriptCount++}`;
  mkdirSync(".sandbox/stand-in", { recursive: true });
  writeFileSync(`.sandbox/stand-in/${name}.json`, JSON.stringify(script));
  return `[stand-in: script @${name}]`;
}

/** «$ref:<name>» in a script becomes that record's id (a place, a person, the hero), read from the campaign as it is now. */
async function resolveRefs(page, campaignId, script) {
  if (!script || !JSON.stringify(script).includes("$ref:")) return script;
  const snap = await page.evaluate(async (id) => (await fetch(`/api/campaigns/${id}`)).json(), campaignId);
  const ids = Object.fromEntries([...snap.locations.map((row) => [row.name, row.id]), ...snap.entities.map((row) => [row.name, row.id])]);
  const hero = snap.entities.find((row) => row.kind === "player");
  if (hero) ids.hero = hero.id;
  return JSON.parse(JSON.stringify(script).replace(/"\$ref:([^"]+)"/g, (whole, name) => (ids[name] ? JSON.stringify(ids[name]) : whole)));
}

async function turn(page, campaignId, said, rawScript) {
  const script = await resolveRefs(page, campaignId, rawScript);
  const play = await page.evaluate(async (id) => (await fetch(`/api/campaigns/${id}/play`)).json(), campaignId);
  const input = {
    operationId: randomUUID(), campaignId, expectedRevision: play.revision ?? play.campaign?.revision ?? play.publicRevision,
    timeline: play.timeline, mode: "game", input: script ? `${said} ${scriptTag(script)}` : said,
    companionId: null, listenerIds: [], mechanic: null,
  };
  const answer = await page.evaluate(async ([id, body]) => {
    const response = await fetch(`/api/campaigns/${id}/turns`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return { status: response.status, body: await response.json().catch(() => null) };
  }, [campaignId, input]);
  const receipts = answer.body?.dmLoop?.receipts ?? answer.body?.receipts ?? null;
  log("turn", answer.status, answer.body?.status ?? answer.body?.error?.code ?? "", said.slice(0, 60));
  return { ...answer, receipts, input };
}

async function withPage(run) {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  page.setDefaultTimeout(120000);
  await page.goto(`${base}/campaigns`, { waitUntil: "load" });
  try { return await run(page); } finally { await browser.close(); }
}

/** The evening's records: Saltwick and its places, the watchtower outside the town, the old working under it. */
export const SEED_TURNS = [
  { said: "I ask the innkeeper what is worth seeing in Saltwick and who has work.", script: { text: "Hollis Brand, the keeper of the Lantern and Hook, counts the town off on his fingers: the covered market, the chapel of the Drowned Saint, the ropewalk, the tollgate on the north causeway — and the reeve's house by the square, where they want the toll-keeper found.", calls: [
    { name: "upsert_place", arguments: { localKey: "saltwick", name: "Saltwick", description: "A market town of grey stone on a hill above the fens.", status: "visited" } },
    { name: "upsert_place", arguments: { localKey: "market", name: "Covered market", description: "Timber roof on stone pillars; peat, eels and reed baskets.", status: "rumored", parentRef: "saltwick", whereabouts: "on the square" } },
    { name: "upsert_place", arguments: { localKey: "chapel", name: "Chapel of the Drowned Saint", description: "A squat chapel with a green-bronze bell.", status: "rumored", parentRef: "saltwick", whereabouts: "east side of the square" } },
    { name: "upsert_place", arguments: { localKey: "ropewalk", name: "The ropewalk", description: "A long low shed where hemp is twisted into rope.", status: "rumored", parentRef: "saltwick", whereabouts: "along the west wall" } },
    { name: "upsert_place", arguments: { localKey: "tollgate", name: "North tollgate", description: "The gate on the causeway; its keeper has gone missing.", status: "rumored", parentRef: "saltwick", whereabouts: "at the head of the north causeway" } },
    { name: "upsert_place", arguments: { localKey: "reeve", name: "The reeve's house", description: "Two storeys of grey stone, a brass knocker.", status: "rumored", parentRef: "saltwick", whereabouts: "by the square" } },
    { name: "upsert_character", arguments: { localKey: "hollis", name: "Hollis Brand", kind: "npc", present: true, description: "Keeper of the Lantern and Hook; broad, slow-spoken, misses nothing." } },
    { name: "quest", arguments: { action: "create", localKey: "find-toll", kind: "quest", title: "Find the toll-keeper", description: "Reeve Aldous Penn wants the north toll-keeper, Merrin Coy, found — alive or not — before the market day. 20 silver.", locationRefs: ["tollgate"], reward: { currency: "silver", amount: 20 } } },
  ] } },
  { said: "What about the old watchtower out on the causeway?", script: { text: "«The watchtower? Half a day out on the rise, past the last willow. The peat-cutters say there's an old working under it, a cut into the hill. Nobody goes there now.»", calls: [
    { name: "upsert_place", arguments: { localKey: "watchtower", name: "The ruined watchtower", description: "A broken tower on the only rise between Saltwick and Mossgate.", status: "rumored", whereabouts: "on the rise, half a day east of Saltwick on the causeway" } },
    { name: "upsert_place", arguments: { localKey: "working", name: "The old peat working", description: "A cut into the hill under the watchtower; timbered, wet, abandoned.", status: "rumored", parentRef: "watchtower", whereabouts: "under the watchtower's rise" } },
    { name: "upsert_place", arguments: { localKey: "mossgate", name: "Mossgate", description: "A village of reed-thatched houses on stilts.", status: "rumored", whereabouts: "two days east along the causeway" } },
    { name: "quest", arguments: { action: "create", localKey: "bronze", kind: "thread", title: "Old bronze in the bog", description: "The peat-cutters keep finding old bronze — and the toll-keeper went missing the week the first piece was sold." } },
    { name: "quest", arguments: { action: "create", localKey: "tower-lights", kind: "thread", title: "Lights on the rise", description: "A drover saw a light moving at the watchtower two nights running." } },
    { name: "quest", arguments: { action: "create", localKey: "ropewalk-talk", kind: "thread", title: "The ropemaker's silence", description: "Old Tamsin at the ropewalk stopped talking when the toll-keeper's name came up." } },
  ] } },
  { said: "I remind Hollis I still owe the toll-keeper a favour, and ask if anyone will come with me.", script: { text: "Hollis nods towards the hearth, where a young bargewoman is mending a net. «Wenna Hale. She knew Merrin. She'll go, if you ask her straight.»", calls: [
    { name: "quest", arguments: { action: "create", localKey: "favour", kind: "debt", title: "A favour owed to Merrin Coy", description: "Ysolde owes the toll-keeper a favour from the flood year.", owed: "a favour" } },
    { name: "upsert_character", arguments: { localKey: "wenna", name: "Wenna Hale", kind: "npc", present: true, description: "A young bargewoman, net-needle behind her ear, quick with a boathook." } },
    { name: "quest", arguments: { action: "create", localKey: "wenna-promise", kind: "promise", title: "Bring Wenna back to the barge by market day", description: "Wenna will come if Ysolde brings her back before the market day." } },
  ] } },
  { said: "We walk up into Saltwick, to the square.", script: { text: "The causeway climbs to the grey town. The square opens under a pale sky: the covered market on its pillars, the chapel's green bell, the reeve's brass knocker catching the light. Wenna falls in at Ysolde's shoulder, boathook over her arm.", calls: [
    { name: "move_party", arguments: { placeRef: "$ref:Saltwick", minutes: 40 } },
    { name: "item", arguments: { action: "create", ownerRef: "$ref:hero", name: "Toll-keeper's brass token", category: "misc", description: "A worn brass token stamped with the north gate's mark; Hollis gave it to Ysolde." } },
  ] } },
  { said: "I read the old bronze plate nailed by the market door.", script: { text: "By the market door an old bronze plate is nailed to the post, green with age. Ysolde squints at the worn letters.", calls: [
    { name: "roll", arguments: { formula: "1d20+2", reason: "History: the bronze plate by the market door", actorRef: "$ref:hero", visibility: "player", difficulty: "normal", kind: "skill", dc: 12 } },
  ] } },
];

async function seed() {
  const { campaignId } = memo();
  const results = await withPage(async (page) => {
    const out = [];
    for (const row of SEED_TURNS) out.push(await turn(page, campaignId, row.said, row.script));
    return out;
  });
  writeFileSync(path.join(outDir, "seed.json"), JSON.stringify(results.map((row) => ({ status: row.status, turn: row.body?.status, failure: row.body?.failure ?? null, error: row.body?.error ?? null })), null, 1));
}

async function oneTurn() {
  const [said, json] = process.argv.slice(4);
  const { campaignId } = memo();
  const result = await withPage((page) => turn(page, campaignId, said, json ? JSON.parse(json) : null));
  console.log(JSON.stringify({ status: result.status, turn: result.body?.status, failure: result.body?.failure, error: result.body?.error }, null, 1));
}

/** The waiting roll of the last turn, rolled by its own button on the Classic screen (the player's click), then «Onward». */
async function rollOpen() {
  const { campaignId } = memo();
  await withPage(async (page) => {
    await page.evaluate((key) => window.localStorage.setItem(key, "classic"), `rpg-surface-layout-v1:${campaignId}`);
    await page.goto(`${base}/campaigns/${campaignId}/game`, { waitUntil: "load" });
    await page.getByRole("button", { name: /^Roll the die|^Бросить/ }).first().click();
    await page.waitForTimeout(4000);
    const onward = page.getByRole("button", { name: /^Onward|^Дальше$/ }).first();
    if (await onward.count()) await onward.click().catch(() => {});
    await page.waitForTimeout(6000);
    const play = await page.evaluate(async (id) => (await fetch(`/api/campaigns/${id}/play`)).json(), campaignId);
    log("last turn", play.turns?.[0]?.status ?? play.turns?.at?.(-1)?.status);
  });
}

if (command === "wizard") await wizard();
else if (command === "roll") await rollOpen();
else if (command === "seed") await seed();
else if (command === "turn") await oneTurn();
else if (command) { console.error(`unknown command ${command}`); process.exit(1); }
void existsSync;
