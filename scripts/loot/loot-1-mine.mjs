// LOOT_1 Part 4 item 10: DUNGEON_1's synthetic three-level mine, seeded and walked. Each level is seeded when the walk
// lays it (the level's graph at the first step down; one request to the DM model a level — Opus 5.5 through OpenRouter
// pinned to Anthropic by the door preload), the foe's gear when the fight is laid (by rule, no model), and the scripted
// player searches every room it enters by the rule: a search first without a check; when something stays hidden the DM
// asks a check and the walk rolls it (the store's first check fails, the second try passes; the hidden hatch passes);
// after a fight the bodies are searched; every thing found is taken (the companion claims what his build fits). Writes
// the ledger table per level, the budget check, the counts by room and «did the player find it» by slot.
// Paid process (the only one): keys by name, never printed.
//   MERGE_PLAY_2_LEDGER=<file> MERGE_PLAY_2_GUARD_USD=4 node --import ./scripts/engine/merge-play-2-door.mjs scripts/loot/loot-1-mine.mjs [--reuse]
// --reuse: the seeding replies saved by an earlier run (docs/runs/loot-1/seed-replies.json) — no request leaves.
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { applyMineCalls, LEVEL1_PLAN, LEVEL1_ADIT, LEVEL1_STORE, LEVEL1_GALLERY, LEVEL1_SUMP, LEVEL2_PLAN, LEVEL2_ROOMS, LEVEL3_PLAN, LEVEL3_ROOMS, MINE_IDS, MINE_PLACES }
  from "../../src/lib/live2d/dungeon/mine-fixture.ts";
import { baseState } from "../../src/lib/live2d/dungeon/tool.ts";
import { HIDDEN_LAYER_KEY } from "../../src/lib/gameplay/dm-loop/private-notes.ts";
import { levelSeedRequest, seedScope } from "../../src/lib/loot/seeding.ts";
import { requestLootSeed, LOOT_SEED_DEFAULT_MODEL } from "../../src/lib/loot/seed-model.ts";
import { lootSeedUser, LOOT_SEED_SYSTEM } from "../../src/lib/loot/seed.ts";
import { budgetAt, PLACE_SHARE } from "../../src/lib/loot/budget.ts";
import { emptyLedger, ledgerCounts, mechanical, counts } from "../../src/lib/loot/ledger.ts";
import { foeGear } from "../../src/lib/loot/foe-gear.ts";
import { applyOps, lootTool } from "../../src/lib/loot/tool.ts";
import { anthropicKey, scriptAnthropicEndpoint } from "../eval/lib/anthropic-endpoint.mjs";

const reuse = process.argv.includes("--reuse");
const OUT = "docs/runs/loot-1";
mkdirSync(OUT, { recursive: true });
const repliesFile = `${OUT}/seed-replies.json`;
const saved = reuse && existsSync(repliesFile) ? JSON.parse(readFileSync(repliesFile, "utf8")) : {};
const words = (text) => String(text ?? "").split(/\s+/).filter(Boolean).length;

// ---- the synthetic party and the DM-only secrets (Greywater's mine; synthetic, no owner data) ----
const SECRETS = {
  campaign: "Greywater Mine flooded twelve years ago, when the foreman Tobin Marsh broke the sump dam to end the miners' strike; "
    + "his wife Maren, who carried the strikers' food, drowned in the lower workings. The company paid the dead men's wages into the powder-store strongbox and never paid them out. "
    + "The river gang's scavengers now pick the upper drift. Below, something pale has grown in the dark of the black stope; the old gallery under it is older than the mine — a carved lintel of a people before the town.",
};
const HIDDEN = "Act 1: the party learns why the miners vanished (the scavengers sell what they find to the fence in Greywater, Old Wick). The foreman Tobin still lives in town under another name.";
const hero = { id: MINE_IDS.hero, kind: "player", name: "Ardal", campaign_id: "c", stats: { level: 3 },
  character_sheet: { schemaVersion: 2, mode: "structured_rpg", role: "Fighter (Battle Master)", level: 3, attacks: ["Longsword +5, 1d8+3 slashing", "Light crossbow +4, 1d8+2 piercing"], armorClass: 16, abilities: ["Second Wind", "Action Surge", "Superiority dice"] } };
const corwin = { id: MINE_IDS.corwin, kind: "companion", name: "Corwin Hale", campaign_id: "c", stats: { level: 3 },
  character_sheet: { schemaVersion: 2, mode: "structured_rpg", role: "Ranger (Hunter)", level: 3, attacks: ["Longbow +6, 1d8+4 piercing", "Shortsword +6"], armorClass: 14, abilities: ["Favored Enemy", "Hunter's Mark"], spells: [{ name: "Hunter's Mark", level: 1 }, { name: "Cure Wounds", level: 1 }] } };
const places = [{ id: "greywater", name: "Greywater", detail: { parentId: null } }, ...MINE_PLACES.map((row) => ({ id: row.id, name: row.name, detail: { parentId: row.parentId === MINE_PLACES[0].parentId ? "greywater" : row.parentId } }))];
const sourceAt = (here) => ({
  snapshot: { entities: [hero, corwin], settings: { values: { language: "en" } }, locations: places, publicState: { current_location_id: here }, quests: [] },
  runtime: { configuration: { controlledEntityIds: [MINE_IDS.corwin] } }, privateState: { fact: { [HIDDEN_LAYER_KEY]: HIDDEN } }, dmSecrets: { world: "", campaign: SECRETS.campaign },
});
const shadowAt = (here) => ({ snapshot: sourceAt(here).snapshot,
  resolve: (value) => { const row = [hero, corwin].find((e) => e.id === value || e.name === value); if (!row) throw new Error(`no ${value}`); return { id: row.id }; },
  partyIds: () => [hero.id, corwin.id] });

// ---- the door: one request a level, pinned; a 429 that names the spend limit stops the run ----
let stop = null;
const apiKey = reuse ? null : anthropicKey();
if (!reuse) {
  if (!apiKey) { console.log("not configured: the door's key is missing (by name: OPENROUTER_API_KEY)"); process.exit(2); }
  const door = scriptAnthropicEndpoint();
  if (door.provider !== "openrouter") { console.log(`the door is ${door.provider}, not openrouter: stop`); process.exit(2); }
  // the spend check: the OpenRouter key's own limit and usage (numbers, never the key)
  const key = await fetch(`${scriptAnthropicEndpoint().baseUrl}/v1/key`, { headers: { authorization: `Bearer ${apiKey}` } }).then((r) => r.json()).catch(() => null);
  const info = key?.data ?? {};
  console.log(`spend check: limit ${info.limit ?? "none"}, remaining ${info.limit_remaining ?? "n/a"}, used ${info.usage ?? "n/a"}`);
  if (typeof info.limit_remaining === "number" && info.limit_remaining < 50) { console.log("within $50 of the key's limit: stop"); process.exit(3); }
}
const fetcher = async (url, init) => {
  if (stop) throw new Error(stop);
  const response = await fetch(url, init);
  if (response.status === 429) {
    const text = await response.clone().text().catch(() => "");
    if (/enforced_spend_limit_reached/.test(text)) stop = "enforced_spend_limit_reached";
  }
  return response;
};
const replies = { ...saved };
const ask = (scope) => async (request) => {
  if (replies[scope]) return replies[scope];
  if (reuse) return { text: "", model: LOOT_SEED_DEFAULT_MODEL, costUsd: 0, inputTokens: 0, outputTokens: 0, error: "no saved reply" };
  const reply = await requestLootSeed(apiKey, LOOT_SEED_DEFAULT_MODEL, request, { fetcher, timeoutMs: 240_000 });
  replies[scope] = { ...reply, userWords: words(lootSeedUser(request)), systemWords: words(LOOT_SEED_SYSTEM) };
  writeFileSync(repliesFile, JSON.stringify(replies, null, 2));
  return replies[scope];
};

// ---- the walk ----
let state = baseState();
let ledger = emptyLedger();
const seeding = [];
const searches = [];
const takes = [];
const searched = new Map(); // where key → { passed: boolean }
const attempted = new Set(); // one seeding request a level a run, success or not
const LEVEL = { 1: MINE_IDS.level1, 2: MINE_IDS.level2, 3: MINE_IDS.level3 };
const levelOf = (depth) => state.levels[LEVEL[depth]];
const doors = { item: (args) => ({ ok: true, value: { id: `item-${takes.length + 1}` }, player: `Gained: ${args.name}` }), money: (args) => ({ ok: true, value: {}, player: `+${args.amount} ${args.currency}` }) };

async function lay(turn, depth, calls) {
  state = applyMineCalls(state, calls);
  const level = levelOf(depth);
  const scope = `level:${level.locationId}`;
  if (!ledger.scopes.some((row) => row.key === scope) && !attempted.has(scope)) {
    attempted.add(scope);
    const request = levelSeedRequest(level, sourceAt(level.locationId), ledger);
    const budget = budgetAt(request.progress, ledger.pace, ledgerCounts(ledger), PLACE_SHARE);
    const done = await seedScope(ask(scope), ledger, request, `walk-turn-${turn}`);
    if (!done.outcome) { console.log(`level ${depth}: seeding failed (${done.reply.error ?? "unreadable"})`); seeding.push({ depth, failed: done.reply.error ?? "unreadable" }); return; }
    ledger = done.outcome.ledger;
    seeding.push({ depth, turn, level: level.name, slots: request.slots.map((row) => row.key), budget: budget.rows.filter((row) => row.accrued > 0), accepted: done.outcome.accepted.length,
      refused: done.outcome.refused, adjusted: done.outcome.adjusted, empty: done.outcome.empty, unplaced: done.unplaced,
      usage: { inputTokens: done.reply.inputTokens, outputTokens: done.reply.outputTokens, costUsd: done.reply.costUsd, model: done.reply.model }, promptWords: { system: done.reply.systemWords, user: done.reply.userWords } });
  }
  const geared = foeGear(ledger, [levelOf(depth)], 3);
  if (geared) ledger = geared;
}
function search(turn, depth, where, checks, note = "") {
  const here = LEVEL[depth];
  const args = { action: "search", ...where };
  let result;
  try { result = lootTool(shadowAt(here), args, { loot: { ledger, revision: 1 }, receipts: [], checks, operationId: `walk-${turn}`, language: "en" }, doors); }
  catch (error) { result = { value: { found: [], said: String(error.message ?? error), ops: [] } }; }
  ledger = applyOps(ledger, result.value.ops ?? []);
  const key = `${depth}|${where.node ?? ""}|${where.foe ?? ""}`;
  const passed = checks.some((row) => row.success);
  searched.set(key, { passed: (searched.get(key)?.passed ?? false) || passed || checks.length === 0 });
  const found = (result.value.found ?? []).map((row) => ledger.things.find((thing) => thing.key === row.key));
  searches.push({ turn, depth, room: where.foe ? `foe ${where.foe}` : where.node, check: checks.length ? (passed ? "passed" : "failed") : "none", note, found: found.map((row) => row.key), stays: result.value.stays ?? 0, said: result.value.said });
  for (const thing of found) {
    const holder = thing.build && /corwin|ranger|companion/i.test(thing.build) ? "Corwin Hale" : undefined;
    const taken = lootTool(shadowAt(here), { action: "take", thing: thing.key, ...(holder ? { holderRef: holder } : {}) }, { loot: { ledger, revision: 1 }, receipts: [], checks, operationId: `walk-${turn}`, language: "en" }, doors);
    ledger = applyOps(ledger, taken.value.ops);
    takes.push({ turn, key: thing.key, holder: holder ?? "Ardal", player: taken.player });
  }
  return result.value.stays ?? 0;
}
/** The rule: search without a check; if something stays hidden, the DM asks a check and the walk rolls `roll` (true: passed). */
function searchRoom(turn, depth, node, rolls = [true]) {
  let stays = search(turn, depth, { node }, []);
  for (const roll of rolls) {
    if (!stays) break;
    stays = search(turn, depth, { node }, [{ success: roll }], roll ? "the check passed" : "the check failed; the second try costs ten minutes and noise");
  }
}

await lay(1, 1, [LEVEL1_PLAN, LEVEL1_ADIT]);
searchRoom(1, 1, "adit");
searchRoom(2, 1, "drift");
await lay(4, 1, [LEVEL1_STORE]);
searchRoom(5, 1, "store", [false, true]);
await lay(7, 1, [LEVEL1_GALLERY]);
search(8, 1, { foe: "scav-1" }, []);
search(8, 1, { foe: "scav-2" }, []);
searchRoom(9, 1, "gallery");
searchRoom(10, 1, "winze");
await lay(11, 2, [LEVEL2_PLAN, LEVEL2_ROOMS]);
searchRoom(11, 2, "foot");
search(14, 2, { foe: "lurker" }, []);
searchRoom(14, 2, "stope");
await lay(15, 3, [LEVEL3_PLAN, LEVEL3_ROOMS]);
searchRoom(16, 3, "old");
await lay(20, 1, [LEVEL1_SUMP]);
searchRoom(20, 1, "sump");

// ---- the counts ----
const thingOf = (key) => ledger.things.find((row) => row.key === key);
const byRoom = searches.reduce((map, row) => {
  const room = `L${row.depth} ${row.room}`;
  const entry = map.get(room) ?? { room, found: [], checks: [] };
  entry.found.push(...row.found); entry.checks.push(row.check);
  map.set(room, entry);
  return map;
}, new Map());
const rooms = [...byRoom.values()].map((row) => {
  const things = row.found.map(thingOf);
  return { room: row.room, checks: row.checks.join(" → "), found: things.length, namedWithLine: things.filter((t) => t.name && t.line).length,
    changing: things.filter((t) => t.change).length, mechanical: things.filter(mechanical).length, trimmingsOnly: things.length > 0 && things.every((t) => !t.change), names: things.map((t) => t.name) };
});
const where = (t) => `${Object.entries(LEVEL).find(([, id]) => id === t.where.levelId)?.[0] ?? "?"}|${t.where.foe ? "" : t.where.node ?? ""}|${t.where.foe ?? ""}`;
const slots = ["foe", "hidden", "boss", "quest", "odd", "trimmings", "shop"].map((slot) => {
  const seeded = ledger.things.filter((t) => t.slot === slot);
  const found = seeded.filter((t) => t.status !== "seeded");
  const left = seeded.filter((t) => t.status === "seeded");
  const notSearched = left.filter((t) => !searched.has(where(t)));
  const fault = left.filter((t) => searched.get(where(t))?.passed);
  return { slot, seeded: seeded.length, found: found.length, notSearched: notSearched.map((t) => t.name), searchedNotLaidOut: fault.map((t) => t.name) };
}).filter((row) => row.seeded > 0);
const table = ledger.things.map((t) => ({ level: Object.entries(LEVEL).find(([, id]) => id === t.where.levelId)?.[0] ?? "?", slot: t.slot, key: t.key, name: t.name, rarity: t.rarity,
  change: t.change?.text ?? null, opens: t.opens ? `${t.opens.level ? `level ${t.opens.level}` : t.opens.attunement}: ${t.opens.text}` : null, line: t.line, fragment: t.fragments[0] ?? null, fragments: t.fragments.length,
  scene: t.scene.map((s) => s.what), where: t.where.foe ? `on ${t.where.label}` : t.where.node, adjusted: t.adjusted, build: t.build, coins: t.coins, value: t.value, status: t.status }));
const endBudget = budgetAt(3, ledger.pace, ledgerCounts(ledger));
const summary = { model: LOOT_SEED_DEFAULT_MODEL, pace: ledger.pace, partyLevel: 3, reused: reuse, seeding, rooms, slots, table, takes, searches,
  foundAgainstTable: endBudget.rows.filter((row) => row.accrued > 0).map((row) => ({ rarity: row.rarity, accruedAtLevel3: row.accrued, found: row.found })),
  spentUsd: Number(seeding.reduce((s, row) => s + (row.usage?.costUsd ?? 0), 0).toFixed(5)), stop };
writeFileSync(`${OUT}/mine.json`, JSON.stringify(summary, null, 2));
writeFileSync(`${OUT}/mine-ledger.json`, JSON.stringify(ledger, null, 2));
console.log(`seeded: ${seeding.map((row) => `L${row.depth} ${row.accepted ?? 0} placed, ${row.refused?.length ?? 0} refused, ${row.adjusted?.length ?? 0} adjusted, $${row.usage?.costUsd?.toFixed(4) ?? 0}`).join(" · ")}`);
console.log("| Room | Checks | Found | Named, with a line | Changing something (of them a number/action) | Trimmings only |");
for (const row of rooms) console.log(`| ${row.room} | ${row.checks} | ${row.found} | ${row.namedWithLine} | ${row.changing} (${row.mechanical}) | ${row.trimmingsOnly ? "yes" : ""} |`);
console.log("| Slot | Seeded | Found | Not found: not searched | Not found: searched, not laid out (fault) |");
for (const row of slots) console.log(`| ${row.slot} | ${row.seeded} | ${row.found} | ${row.notSearched.join(", ") || 0} | ${row.searchedNotLaidOut.join(", ") || 0} |`);
console.log(`counted things: ${ledger.things.filter(counts).length}; spent $${summary.spentUsd}${stop ? `; stopped: ${stop}` : ""}`);
