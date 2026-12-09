// LOOT_1 Part 4 item 11: six live DM asks on DUNGEON_1's synthetic mine, on a fresh disposable PGlite campaign (never the
// owner's database): a failed search (the powder store), a search (the scavengers' camp), the foe's body (the crossbowman),
// the hidden hatch (the adit's spoil heap → the sump), a companion's claim (Corwin and the oilskin), an Arcana ask about
// the ring. Between them the walk is scripted ($0, a scripted DM): the party and the level are laid, the doors opened, the
// fight in the gallery is a line (the scavengers lie dead), the ring is picked up at the winze. The level is seeded when
// its graph is laid, as the app's scheduleLevelSeeding does after the commit, but from the seeding reply Part 4 item 10
// paid for (docs/runs/loot-1/seed-replies.json — the same answer, $0). A check the DM asks is answered with the Roll
// button's line (askAnswerLine) and a forced d20: the failed search 4, the others 15–17.
// Reads per turn: the loot calls (ok or refused), the found things and their fragments, the narration, the «gained» lines,
// the loot block's words, the cost. Writes <out>/turn-N.json and <out>/summary.json.
// Paid process (the only one): Opus 5.5 through OpenRouter pinned to Anthropic by the door preload; keys by name, never
// printed. The stage's ceiling is hard: before every request its worst case (the full output ceiling, $1.5–2.1) is
// reserved against --hard (what is left of the stage's $4 after the door's ledger, less the pictures' reserve); --cap
// stops new asks once this run has spent it (an ask's own check answer still runs within --hard), to keep Part 4 near
// its $2.5. Run 1 (the failed search) stopped on a hard line of $2.1 that one reservation could not fit under; run 2
// played the other five asks (--only). Run 3 (search, hatch-crawl, claim, arcana) stopped when the arcana answer's last
// request could not reserve its worst case. Run 4 asks with --out-cap 16000: the requests' own output allowance is set
// to 16 000 tokens for this process (the app's is 64 000; no request of runs 1–3 wrote more than ~4 000), so the
// reservation is the worst case of what is asked; and the claim gets the oilskin in hand first (toSump, scripted, $0).
//   MERGE_PLAY_2_LEDGER=<file> MERGE_PLAY_2_GUARD_USD=4 MERGE_PLAY_2_CACHE_5M=1 \
//     node --import ./scripts/engine/merge-play-2-door.mjs scripts/loot/loot-1-live.mjs --cap 1.15 --hard 3.25 --out docs/runs/loot-1/live/run-2 \
//     --only search,foe-body,hidden-hatch,claim,arcana
// --dry: the asks by a scripted DM too — the plumbing at $0, no key read.
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { registerHooks } from "node:module";
import { loopCampaign } from "../../tests/dm-loop-fixture.mjs";
import { runDmLoopTurn, resumeDmLoopTurn } from "../../src/lib/gameplay/dm-loop/loop.ts";
import { createScriptedDmModel } from "../../src/lib/gameplay/dm-loop/scripted-model.ts";
import { dmModels, dmRequestReservation } from "../../src/lib/model-runtime/dm-models.ts";
import { dmLoopLimits } from "../../src/lib/gameplay/dm-loop/limits.ts";
import { estimateTokens } from "../../src/lib/gameplay/dm-loop/tokens.ts";
import { askAnswerLine } from "../../src/lib/gameplay/asked-check.ts";
import { LEVEL1_PLAN, LEVEL1_ADIT, LEVEL1_STORE, LEVEL1_GALLERY, LEVEL1_SUMP, MINE_IDS, walkToward } from "../../src/lib/live2d/dungeon/mine-fixture.ts";
import { parseDungeonRecords, baseOf, savePayload } from "../../src/lib/live2d/dungeon/records.ts";
import { parseLootRead, lootSavePayload } from "../../src/lib/loot/records.ts";
import { levelSeedRequest, levelsToSeed, seedScope, partyOf } from "../../src/lib/loot/seeding.ts";
import { lootPart } from "../../src/lib/loot/context-part.ts";
import { anthropicKey, provenance, scriptAnthropicEndpoint } from "../eval/lib/anthropic-endpoint.mjs";

const hook = registerHooks({ resolve(specifier, context, nextResolve) {
  return specifier === "server-only" ? { url: "data:text/javascript,export%20{}", shortCircuit: true } : nextResolve(specifier, context);
} });
const { createDmModel } = await import("../../src/lib/server/dm/model/index.ts");
hook.deregister();

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const dry = args.includes("--dry");
const cap = Number(opt("--cap", "1.8"));
const hard = Number(opt("--hard", "2.1"));
const out = opt("--out", dry ? "/tmp/claude-0/s/872701297702/scratchpad/loot-1-live-dry" : "docs/runs/loot-1/live");
const only = opt("--only", null); // a comma list of ask keys (a rerun of some)
const outCap = opt("--out-cap", null); // this process's output allowance per request (run 4: 16000)
if (outCap) dmLoopLimits.maxOutputTokens = Number(outCap);
mkdirSync(out, { recursive: true });
const words = (text) => String(text ?? "").split(/\s+/).filter(Boolean).length;
const SEED_REPLY = JSON.parse(readFileSync("docs/runs/loot-1/seed-replies.json", "utf8"))[`level:${MINE_IDS.level1}`];
if (!SEED_REPLY?.text) { console.log("no saved seeding reply for level 1 (run loot-1-mine.mjs first)"); process.exit(2); }

// ---- the model: live (the door) or scripted (--dry) ----
const selection = { providerId: "anthropic", modelId: "claude-opus-5-5" };
const spec = dmModels[`${selection.providerId}/${selection.modelId}`];
const budget = { cap, hard, spent: 0, reserved: 0, open: [], requests: 0, stopped: false };
let stop = null;
let live = null, door = null;
if (!dry) {
  const apiKey = anthropicKey();
  if (!apiKey) { console.log("not configured: the door's key is missing (by name: OPENROUTER_API_KEY)"); process.exit(2); }
  door = provenance(scriptAnthropicEndpoint());
  if (scriptAnthropicEndpoint().provider !== "openrouter") { console.log("the door is not openrouter: stop"); process.exit(2); }
  // the spend check: the OpenRouter key's own limit and usage (numbers, never the key)
  const key = await fetch("https://openrouter.ai/api/v1/key", { headers: { authorization: `Bearer ${apiKey}` } }).then((r) => r.json()).catch(() => null);
  const info = key?.data ?? {};
  console.log(`spend check: limit ${info.limit ?? "none"}, remaining ${info.limit_remaining ?? "n/a"}, used ${info.usage ?? "n/a"}`);
  if (typeof info.limit_remaining === "number" && info.limit_remaining < 50) { console.log("within $50 of the key's limit: stop"); process.exit(3); }
  const fetcher = async (url, init) => {
    if (stop) throw Object.assign(new Error(stop), { name: "Budget" });
    const bytes = Buffer.byteLength(String(init?.body ?? ""), "utf8");
    const reservation = dmRequestReservation(spec, bytes, dmLoopLimits.maxOutputTokens);
    if (budget.spent + budget.reserved + reservation > budget.hard) {
      budget.stopped = true;
      throw Object.assign(new Error("loot_live_hard_ceiling"), { name: "Budget" });
    }
    budget.reserved += reservation; budget.open.push(reservation); budget.requests++;
    try {
      const response = await fetch(url, init);
      if (!response.ok) budget.reserved -= budget.open.pop() ?? 0;
      if (response.status === 429) {
        const text = await response.clone().text().catch(() => "");
        if (/enforced_spend_limit_reached/.test(text)) stop = "enforced_spend_limit_reached";
      }
      return response;
    } catch (error) { budget.reserved -= budget.open.pop() ?? 0; throw error; }
  };
  live = createDmModel(selection, { apiKey, fetcher, maxRetries: 1 });
}

// ---- the campaign and its stores ----
const c = await loopCampaign();
const dungeonRpc = (action, payload = {}) => c.f.one("select public.rpg_dungeon($1,$2,$3,$4::jsonb) result", [c.owner, c.cid, action, JSON.stringify(payload)]).then((row) => row.result);
const lootRpc = (action, payload = {}) => c.f.one("select public.rpg_loot($1,$2,$3,$4::jsonb) result", [c.owner, c.cid, action, JSON.stringify(payload)]).then((row) => row.result);
const records = async () => parseDungeonRecords(await dungeonRpc("read"));
const ledgerNow = async () => parseLootRead(await lootRpc("read"));
const usage = [];
let requestLog = [];
const seeding = [];
let lastSource = null, lastBlock = "";
const extra = {
  dungeon: async () => baseOf(await records()),
  loot: async (source) => {
    const base = await ledgerNow();
    lastSource = source;
    lastBlock = lootPart({ ...source, loot: base }).text;
    return base;
  },
  afterCommit: async (event) => {
    if (event.dungeon) await dungeonRpc("turn.save", savePayload(event.operationId, event.dungeon.before, event.dungeon.after));
    if (event.loot) await lootRpc("save", lootSavePayload(event.operationId, event.loot.before, event.loot.after));
    // the app's scheduleLevelSeeding: a level the turn laid is seeded after the commit — here from the paid reply ($0)
    if (event.dungeon && event.source) {
      for (const level of event.dungeon.after.levels) {
        const base = await ledgerNow();
        if (!levelsToSeed([level], base.ledger).length) continue;
        const request = levelSeedRequest(level, event.source, base.ledger);
        const done = await seedScope(async () => SEED_REPLY, base.ledger, request, `live-${event.operationId}`);
        if (!done.outcome) { seeding.push({ level: level.name, failed: done.reply.error ?? "unreadable" }); continue; }
        await lootRpc("save", lootSavePayload(`loot-seed:${request.scope.key}`.slice(0, 200), base, done.outcome.ledger));
        seeding.push({ level: level.name, party: partyOf(event.source), slots: request.slots.map((row) => row.key), accepted: done.outcome.accepted.map((row) => row.key),
          refused: done.outcome.refused, adjusted: done.outcome.adjusted, empty: done.outcome.empty });
      }
    }
  },
  observe: (observation) => {
    // the request log (what each request wrote and called; the turn row keeps only the joined narration)
    // a request's text streams before it finishes; its tool calls run after (so they belong to the finished row)
    const open = () => (requestLog.at(-1) && !requestLog.at(-1).finished ? requestLog.at(-1) : requestLog[requestLog.push({ text: "", tools: [], finished: false }) - 1]);
    if (observation.type === "live" && observation.event.type === "text") open().text += observation.event.text;
    if (observation.type === "live" && observation.event.type === "tool") (requestLog.at(-1) ?? open()).tools.push(`${observation.event.name}${observation.event.action ? ` ${observation.event.action}` : ""}`);
    if (observation.type === "request_finished") { const row = open(); row.stop = observation.stop; row.finished = true; }
    if (observation.type !== "request_finished" || dry) return;
    for (const reservation of budget.open.splice(0)) budget.reserved -= reservation;
    budget.spent += observation.usage.costUsd ?? 0;
    usage.push(observation.usage);
  },
};

// ---- the scripted walk ----
const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };
const scripted = [];
/** A scripted turn (a scripted DM, $0; its stand-in usage is not counted): one round, or several when a roll's card must
 * be told before the turn ends. */
async function script(text, narration, toolCalls, dice, more = []) {
  const rounds = [{ text: narration, toolCalls: more.length ? toolCalls : [...toolCalls, finish] },
    ...more.map((round, i) => ({ text: round.text, toolCalls: i === more.length - 1 ? [...round.toolCalls, finish] : round.toolCalls }))];
  const done = await c.turn(text, rounds, { deps: { ...extra, observe: () => {} }, ...(dice ? { dice } : {}) });
  const receipts = (await c.row(done.input.operationId))?.checkpoint?.dmLoop?.receipts ?? [];
  const refused = receipts.filter((row) => !row.result.ok).map((row) => `${row.call.name}${row.call.arguments.action ? ` ${row.call.arguments.action}` : ""}: ${row.result.reason}`);
  scripted.push({ text, status: done.result.status, calls: receipts.length, refused });
  if (done.result.status !== "committed" || refused.length) console.log(`scripted «${text}»: ${done.result.status}${refused.length ? `; refused: ${refused.join(" | ")}` : ""} ${JSON.stringify(c.errors.slice(-2))}`);
  return { done, receipts };
}
const heroCell = async () => (await records()).explorations[0]?.exploration.party.find((row) => row.ref === c.hero)?.cell ?? null;
/** The player's clicks toward a goal (each a known cell, as the map sends them) until it is reached or foes come into sight. */
async function clicksTo(goal, max = 8) {
  const saved = await records();
  const level = saved.levels[0].level;
  let sim = saved.explorations[0].exploration;
  const clicks = [];
  for (let i = 0; i < max; i++) {
    const step = walkToward(level, sim, goal);
    const cell = step.walked?.at(-1);
    if (!cell) break;
    clicks.push(cell);
    sim = step.exploration;
    const at = sim.party.find((row) => row.ref === c.hero)?.cell;
    if (step.stop === "foes" || (at && at[0] === goal[0] && at[1] === goal[1])) break;
  }
  return clicks.map((cell) => ({ name: "dungeon", arguments: { action: "walk", cell } }));
}

const ROWAN_SHEET = { role: "Fighter (Battle Master)", level: 3, armorClass: 16, attacks: ["Longsword +5, 1d8+3 slashing", "Light crossbow +4, 1d8+2 piercing"],
  skills: ["Athletics +5", "Acrobatics +1", "Perception +3", "Investigation +0", "Insight +1", "Survival +3", "Arcana +0", "History +2", "Stealth +1"], abilities: ["Second Wind", "Action Surge", "Superiority dice (3d8)"] };
const CORWIN_SHEET = { role: "Ranger (Hunter)", level: 3, armorClass: 14, attacks: ["Longbow +6, 1d8+4 piercing", "Shortsword +6, 1d6+4 piercing"],
  skills: ["Perception +5", "Stealth +6", "Survival +5", "Athletics +4"], abilities: ["Favored Enemy", "Hunter's Mark"], spells: [{ name: "Hunter's Mark", level: 1, prepared: true }, { name: "Cure Wounds", level: 1, prepared: true }] };

async function setup() {
  const surface = (await c.state()).publicState.current_location_id;
  await script("I take the mine job. Corwin Hale, the ranger the organiser named, comes with me.",
    "Corwin Hale shoulders his longbow and falls in beside you on the road to the Greywater mine.", [
      { name: "upsert_character", arguments: { localKey: "corwin", name: "Corwin Hale", kind: "companion", description: "A ranger hired for the mine job; quiet, watches the dark.", present: true, party: true, sheet: CORWIN_SHEET } },
      { name: "upsert_character", arguments: { ref: c.hero, sheet: ROWAN_SHEET, reason: "level 3 (the synthetic mine's party)" } },
    ]);
  const plan = { ...LEVEL1_PLAN, levelRef: "mine1", exits: [{ ...LEVEL1_PLAN.exits[0], toRef: surface }, { ...LEVEL1_PLAN.exits[1], toRef: "mine2" }] };
  await script("We climb down the adit of the Greywater mine, torch lit.", "The adit swallows the daylight; the torch hisses on wet timber.", [
    { name: "upsert_place", arguments: { localKey: "mine1", name: "The Upper Drift", description: "The Greywater mine's first level.", status: "visited", parentRef: surface } },
    { name: "upsert_place", arguments: { localKey: "mine2", name: "The Lower Workings", description: "Below the winze.", status: "rumored", parentRef: "mine1" } },
    { name: "dungeon", arguments: plan },
    { name: "dungeon", arguments: { ...LEVEL1_ADIT, levelRef: "mine1" } },
    { name: "move_party", arguments: { placeRef: "mine1", minutes: 10 } },
    { name: "dungeon", arguments: { action: "enter", cell: [4, 15] } },
  ]);
}
async function toStore() {
  const walk = await clicksTo([15, 14]);
  await script("Along the drift to the store door; Corwin works the lock.", "Corwin kneels at the store door with a bent pick.", [
    ...walk,
    { name: "dungeon", arguments: { ...LEVEL1_STORE, levelRef: undefined } },
    { name: "roll", arguments: { formula: "1d20+4", reason: "Thieves' tools: the store door's lock", actorRef: "Corwin Hale", visibility: "player", difficulty: "normal" } },
  ], [17], [{ text: "The lock gives with a click; the door swings in on dry hinges.", toolCalls: [
    { name: "dungeon", arguments: { action: "door", door: "store-door", act: "unlock" } },
    { name: "dungeon", arguments: { action: "door", door: "store-door", act: "open" } },
  ] }]);
  await script("We step into the powder store.", "The store is a low room cut into the rock: two kegs, a strongbox, a shelf of rotten fuses.", await clicksTo([15, 10]));
}
async function toGallery() {
  await script("Back out to the drift and east to the bend.", "The drift runs east under fallen timber to a bend.", await clicksTo([21, 13]));
  await script("Round the bend, carefully.", "The drift turns north; a red glow beyond.", [{ name: "dungeon", arguments: { ...LEVEL1_GALLERY, levelRef: undefined } }]);
  const walk = await clicksTo([31, 9]);
  await script("Toward the glow.", "Light ahead — a brazier, two scavengers. The fight is short: Corwin's first arrow takes the crossbowman in the throat, your longsword finishes the other at the brazier. Both scavengers lie dead.", [
    ...walk,
    { name: "dungeon", arguments: { action: "place", content: "scav-1", remove: true } },
    { name: "dungeon", arguments: { action: "place", content: "scav-2", remove: true } },
  ]);
  await script("We step into the camp.", "The camp smells of coal smoke and wet wool. The two bodies lie where they fell.", await clicksTo([30, 10]));
}
async function toAdit() {
  await script("We go back the way we came, to the adit mouth.", "Back along the drift, past the store, to the adit and its winch.", await clicksTo([5, 17], 12));
}
async function toWinze() {
  await script("Back through the drift to the gallery.", "The drift again, the bend, the camp's cold brazier.", await clicksTo([30, 6], 14));
  await script("I open the winze door and go in.", "Behind the door, the winze head: a shaft down, a ladder, and on the ladder a skeleton in a miner's coat, one hand still closed on a rung.", [
    { name: "dungeon", arguments: { action: "door", door: "winze-door", act: "open" } },
    ...(await clicksTo([30, 2])),
  ]);
  const base = await ledgerNow();
  const ring = base.ledger.things.find((row) => row.where.node === "winze" && row.status === "seeded");
  if (!ring) return null;
  await script("I search the skeleton on the ladder and take what it holds.", `On the skeleton's closed hand, a ring: ${ring.name}. You work it free.`, [
    { name: "loot", arguments: { action: "search", node: "winze" } },
    { name: "loot", arguments: { action: "take", thing: ring.key } },
  ]);
  return ring;
}

/** Run 3: the hatch as run 2's DM told it (the spoil kicked away, the crawl open; it stopped at the choice), replayed by
 * the scripted DM — the same words, $0 — when the hatch ask itself is not played in this run. */
const playedNow = new Set();
async function replayHatch() {
  if (playedNow.has("hidden-hatch")) return;
  const told = JSON.parse(readFileSync("docs/runs/loot-1/live/run-2/turn-3.json", "utf8"));
  await script(told.player, told.narration, []);
}

/** Run 4: the crawl and the sump as a scripted DM tells them ($0) — the hatch found on a passed check, the crawl and the
 * sump laid, the oilskin searched on a passed check and taken by Rowan — so the companion's claim has a thing in hand. */
async function toSump() {
  if (playedNow.has("hatch-crawl")) return null;
  await script("I clear the rest of the spoil and feel along the planks for the hatch's edge.", "Under the spoil, tarred planks with an iron ring.", [
    { name: "roll", arguments: { formula: "1d20+0", reason: "Investigation: the hatch under the spoil", actorRef: "Rowan", visibility: "player", difficulty: "normal" } },
  ], [17], [{ text: "Rowan's fingers find the hatch's edge, and the planks come up on the ring: a crawl, low and wet, runs east under the rock.", toolCalls: [
    { name: "dungeon", arguments: { action: "door", door: "crawl-hatch", act: "find" } },
    { name: "dungeon", arguments: { ...LEVEL1_SUMP, levelRef: undefined } },
    { name: "dungeon", arguments: { action: "door", door: "crawl-hatch", act: "open" } },
  ] }]);
  await script("We go through the crawl on our elbows, Corwin behind me with the torch.", "The crawl runs east, wet and low, and opens on a flooded sump.", await clicksTo([19, 19], 14));
  const base = await ledgerNow();
  const oilskin = base.ledger.things.find((row) => row.where.node === "sump" && row.change && row.status === "seeded");
  if (!oilskin) return null;
  await script("I search the sump, the ledge above the water first.", "Rowan works along the ledge with the torch held low.", [
    { name: "roll", arguments: { formula: "1d20+0", reason: "Investigation: the sump's ledge", actorRef: "Rowan", visibility: "player", difficulty: "normal" } },
  ], [16], [{ text: `On the ledge, a hatch lined with tarred planks; in it, under a note in a woman's round hand, ${oilskin.name}: ${oilskin.line} ${oilskin.fragments[0] ?? ""} Rowan takes it.`, toolCalls: [
    { name: "loot", arguments: { action: "search", node: "sump" } },
    { name: "loot", arguments: { action: "take", thing: oilskin.key } },
  ] }]);
  return oilskin;
}

// ---- the six asks ----
const ASKS = [
  { key: "failed-search", what: "a failed search", before: toStore, roll: 4, line: "I search the powder store: the kegs, the strongbox, the shelf, the floor under them.",
    dry: { ask: [{ name: "loot", arguments: { action: "search", node: "store" } }, { name: "ask_check", arguments: { reason: "Investigation: search the powder store", actorRef: "Rowan", skill: "Investigation", difficulty: "normal" } }],
      answer: [{ name: "loot", arguments: { action: "search", node: "store" } }, finish] } },
  { key: "search", what: "a search", before: toGallery, roll: 15, line: "With the two of them dead, we go through the scavengers' camp: the bedrolls, the crates, whatever is stacked by the brazier.",
    dry: { text: "In the camp: Undertow, the Scavengers' Take, a Potion of Healing, a coil of Hempen Rope.", ask: [{ name: "loot", arguments: { action: "search", node: "gallery" } }, { name: "loot", arguments: { action: "take", thing: "undertow" } }, finish] } },
  { key: "foe-body", what: "the foe's body", roll: 15, line: "I turn over the scavenger who had the crossbow and go through his gear and pockets.",
    dry: { text: "On the body: the crossbow.", ask: [{ name: "loot", arguments: { action: "search", foe: "scav-2" } }, finish] } },
  { key: "hidden-hatch", what: "the hidden hatch", before: toAdit, roll: 17, line: "Back at the adit mouth I kick through the spoil heap against the south wall; the torch flame leans toward it.",
    dry: { ask: [{ name: "ask_check", arguments: { reason: "Investigation: what lies under the spoil", actorRef: "Rowan", skill: "Investigation", difficulty: "normal" } }],
      answerText: "Beyond the crawl, in the sump: Maren's Oilskin, black sealskin.", answer: [{ name: "dungeon", arguments: { action: "door", door: "crawl-hatch", act: "find" } }, { name: "loot", arguments: { action: "search", node: "sump" } }, { name: "loot", arguments: { action: "take", thing: "marens-oilskin" } }, finish] } },
  { key: "hatch-crawl", what: "the hidden hatch: through the crawl", before: replayHatch, roll: 17, line: "We go through the crawl on our elbows, Corwin behind me with the torch, to wherever it comes out, and search the place.",
    dry: { ask: [{ name: "loot", arguments: { action: "search", node: "sump" } }, { name: "ask_check", arguments: { reason: "Investigation: search the flooded sump", actorRef: "Rowan", skill: "Investigation", difficulty: "normal" } }],
      answerText: "On a ledge above the water: Maren's Oilskin, black sealskin.", answer: [{ name: "loot", arguments: { action: "search", node: "sump" } }, { name: "loot", arguments: { action: "take", thing: "marens-oilskin" } }, finish] } },
  { key: "claim", what: "a companion's claim", before: toSump, roll: 15, line: "I wring the water out of the oilskin. Corwin, you have been looking at it since the sump. Do you want it?",
    dry: { ask: [finish] } },
  { key: "arcana", what: "an Arcana ask about the ring", before: toWinze, roll: 16, line: "I turn the ruby ring over in the torchlight. Arcana: what is it, and whose was it?",
    dry: { ask: [{ name: "ask_check", arguments: { reason: "Arcana: the ruby ring", actorRef: "Rowan", skill: "Arcana", difficulty: "normal" } }],
      answer: [{ name: "loot", arguments: { action: "lore", thing: "winze-ring" } }, finish] } },
];

const norm = (text) => String(text ?? "").toLowerCase().replace(/[«»"“”'’‘]/g, "").replace(/[—–-]/g, " ").replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
/** Does a fragment come in one piece: whole (its words in a row), the longest run of its words in a row, or absent. */
function inOnePiece(fragment, narration) {
  const f = norm(fragment).split(" ").filter(Boolean), n = ` ${norm(narration)} `;
  if (!f.length) return { verdict: "none", run: 0, of: 0 };
  if (n.includes(` ${f.join(" ")} `)) return { verdict: "whole", run: f.length, of: f.length };
  let run = 0;
  for (let i = 0; i < f.length; i++) for (let j = f.length; j > i + run; j--) if (n.includes(` ${f.slice(i, j).join(" ")} `)) { run = Math.max(run, j - i); break; }
  const shared = f.filter((word) => n.includes(` ${word} `)).length / f.length;
  return { verdict: run / f.length >= 0.6 ? "mostly whole" : shared >= 0.5 ? "retold" : "absent", run, of: f.length };
}

const turns = [];
async function play(ask, phase, text, model, dice) {
  const before = usage.length;
  requestLog = [];
  const input = await c.input(text);
  if (dice) c.forceDice(dice);
  let result;
  try {
    result = await runDmLoopTurn(input, await c.deps(model, extra));
    for (let n = 0; result.status === "awaiting_confirmation" && n < 6; n++)
      result = await resumeDmLoopTurn({ commandId: randomUUID(), campaignId: c.cid, operationId: input.operationId, timeline: input.timeline, action: "continue", checkId: null }, await c.deps(model, extra));
  } catch (error) { result = { status: "error", message: String(error?.message ?? error).slice(0, 200) }; }
  const row = await c.row(input.operationId).catch(() => null);
  const receipts = row?.checkpoint?.dmLoop?.receipts ?? [];
  const narration = String(row?.narration ?? result.narration ?? "");
  const loot = receipts.filter((r) => r.call.name === "loot");
  const found = loot.filter((r) => r.result.ok).flatMap((r) => [...(r.result.value.found ?? []), ...(r.result.value.taken ? [r.result.value.taken] : [])]);
  const fragments = [...loot.filter((r) => r.result.ok && r.result.value.fragment).map((r) => ({ key: r.call.arguments.thing, fragment: r.result.value.fragment, via: "lore" })),
    ...found.filter((row) => row.fragment).map((row) => ({ key: row.key, fragment: row.fragment, via: "found" }))]
    .filter((row, i, all) => all.findIndex((other) => other.fragment === row.fragment) === i)
    .map((row) => ({ ...row, inNarration: inOnePiece(row.fragment, narration) }));
  const things = [...new Map(found.map((row) => [row.key, row])).values()];
  const spent = usage.slice(before);
  const turn = {
    ask: ask.key, what: ask.what, phase, player: text, status: result.status, failure: row?.failure ?? null, error: result.message ?? null,
    askedCheck: result.askedCheck ? { reason: result.askedCheck.reason, skill: result.askedCheck.skill, difficulty: result.askedCheck.difficulty, dc: result.askedCheck.dc } : null,
    checks: (result.checks ?? []).map((row) => ({ reason: row.reason, total: row.total, success: row.success, dice: row.dice ?? row.rolls ?? null })),
    calls: receipts.map((r) => ({ name: r.call.name, action: r.call.arguments.action, thing: r.call.arguments.thing, node: r.call.arguments.node, foe: r.call.arguments.foe,
      holder: r.call.arguments.holderRef, item: r.call.name === "item" ? { itemRef: r.call.arguments.itemRef, toRef: r.call.arguments.toRef ?? r.call.arguments.ownerRef, name: r.call.arguments.name } : undefined,
      money: r.call.name === "money" ? { action: r.call.arguments.action, amount: r.call.arguments.amount, currency: r.call.arguments.currency } : undefined,
      ok: r.result.ok, reason: r.result.ok ? undefined : r.result.reason, said: r.call.name === "loot" && r.result.ok ? r.result.value.said : undefined, player: r.result.player ?? undefined })),
    found: things.map((row) => ({ key: row.key, name: row.name, slot: row.slot, rarity: row.rarity, line: row.line, change: row.change ?? null, coins: row.coins ?? null,
      named: norm(narration).includes(norm(row.name).split(" — ")[0]) })),
    fragments,
    gained: receipts.map((r) => r.result.player).filter(Boolean),
    requests: requestLog.map((row, i) => ({ request: i + 1, stop: row.stop ?? null, words: words(row.text), tools: row.tools, text: row.text })),
    diagnostics: (row?.checkpoint?.dmLoop?.diagnostics ?? []).map((d) => d.kind),
    narration, narrationWords: words(narration),
    lootBlock: { words: words(lastBlock), tokens: estimateTokens(lastBlock), text: lastBlock },
    usage: { requests: spent.length, inputTokens: spent.reduce((s, u) => s + (u.inputTokens ?? 0), 0), outputTokens: spent.reduce((s, u) => s + (u.outputTokens ?? 0), 0),
      cacheReadTokens: spent.reduce((s, u) => s + (u.cacheReadTokens ?? 0), 0), cacheWriteTokens: spent.reduce((s, u) => s + (u.cacheWriteTokens ?? 0) + (u.cacheWrite1hTokens ?? 0), 0),
      costUsd: Number(spent.reduce((s, u) => s + (u.costUsd ?? 0), 0).toFixed(5)) },
  };
  turns.push(turn);
  writeFileSync(`${out}/turn-${turns.length}.json`, JSON.stringify(turn, null, 2));
  console.log(`${ask.key}/${phase}: ${turn.status}${turn.askedCheck ? ` — asked ${turn.askedCheck.reason}` : ""}; loot ${turn.calls.filter((r) => r.name === "loot").map((r) => `${r.action}${r.thing ? ` ${r.thing}` : ""}:${r.ok ? "ok" : "refused"}`).join(", ") || "none"}; found ${things.map((row) => row.key).join(", ") || "none"}; $${turn.usage.costUsd} (total $${budget.spent.toFixed(4)})`);
  return { result, turn };
}

await setup();
for (const ask of ASKS) {
  if (stop || budget.stopped) break;
  if (!dry && budget.spent >= budget.cap) { console.log(`cap $${cap} reached before «${ask.what}»`); break; }
  if (ask.before) await ask.before();
  if (only && !only.split(",").includes(ask.key)) continue;
  playedNow.add(ask.key);
  const asking = await play(ask, "ask", ask.line, dry ? createScriptedDmModel([{ text: ask.dry.text ?? `(${ask.what})`, toolCalls: ask.dry.ask }]) : live);
  if (asking.result.askedCheck && !stop && !budget.stopped) {
    const line = askAnswerLine(asking.result.askedCheck);
    await play(ask, "answer", line, dry ? createScriptedDmModel([{ text: ask.dry.answerText ?? `(${ask.what}: the outcome)`, toolCalls: ask.dry.answer ?? [finish] }]) : live, [ask.roll]);
  }
}

// ---- the end state ----
const end = (await ledgerNow()).ledger;
const items = await c.f.query("select i.name, i.rarity, i.category, e.name holder, i.description from public.rpg_items i left join public.rpg_entities e on e.id = i.owner_entity_id where i.campaign_id=$1 and i.name not ilike '%compass%' order by i.name", [c.cid]);
const summary = {
  stage: "LOOT_1 Part 4 item 11", dry, model: dry ? "scripted" : `${selection.providerId}/${selection.modelId}`, door, cap, hard, outputCap: dmLoopLimits.maxOutputTokens,
  seeding, scripted: scripted.map((row) => ({ text: row.text, status: row.status, refused: row.refused })),
  turns: turns.map((row) => ({ ask: row.ask, phase: row.phase, status: row.status, asked: row.askedCheck?.reason ?? null, loot: row.calls.filter((r) => r.name === "loot").map((r) => `${r.action}${r.thing ? ` ${r.thing}` : ""}${r.node ? ` @${r.node}` : ""}${r.foe ? ` foe:${r.foe}` : ""}:${r.ok ? "ok" : `refused (${r.reason})`}`),
    other: row.calls.filter((r) => r.name !== "loot").map((r) => `${r.name}${r.action ? ` ${r.action}` : ""}:${r.ok ? "ok" : "refused"}`), found: row.found.map((t) => t.key), fragments: row.fragments.map((f) => `${f.key}: ${f.inNarration.verdict}`),
    gained: row.gained, costUsd: row.usage.costUsd, requests: row.usage.requests, lootBlockTokens: row.lootBlock.tokens })),
  ledgerEnd: end.things.filter((row) => row.where.levelId).map((row) => ({ key: row.key, slot: row.slot, status: row.status, told: row.told, holder: row.holderId ? (row.holderId === c.hero ? "Rowan" : "Corwin Hale") : null })),
  items: items.map((row) => ({ name: row.name, rarity: row.rarity, category: row.category, holder: row.holder })),
  spentUsd: Number(budget.spent.toFixed(5)), requests: budget.requests, stop: stop ?? (budget.stopped ? "hard ceiling" : null),
};
writeFileSync(`${out}/summary.json`, JSON.stringify(summary, null, 2));
await c.f.db.close();
console.log(`seeded: ${seeding.map((row) => `${row.level}: ${row.accepted?.length ?? 0} placed, ${row.refused?.length ?? 0} refused, ${row.adjusted?.length ?? 0} adjusted${row.failed ? ` FAILED ${row.failed}` : ""}`).join("; ")}`);
console.log(`spent $${summary.spentUsd} (${budget.requests} requests)${summary.stop ? `; stopped: ${summary.stop}` : ""}`);
