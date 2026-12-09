// PLAY_4_FIXES_2 Part 3 item 11: four live DM turns on the playtest's campaign, with this stage's fixes in. The sandbox
// that holds PLAYTEST_MODEL_1's own campaign is another session's container; this run rebuilds it on disposable PGlite
// from the playtest's own texts (scripts/playtest-model-1/campaign.mjs: the world, Wenna Corr and her sheet, Dunne Harrow,
// Osric Pell, the premise, the owner's DM settings — the writer and bookkeeper split, both Opus at high effort) and lays
// the scene up to each measured turn with free scripted turns written from the playtest's transcript. The player's lines
// are the playtest's own, word for word:
//   T2 (game turn 14)  the dark wharf edge to the Office steps — a check, asked; the card shows DC with the words
//   A  (game turn 15)  the Roll on that card — the server's roll; scripted narration ($0): the outcome card's DC
//   T3 (game turn 19's line: the script's push to the mine) on the evening the player saved — a big move, asked in one
//      line before it is made; then the evening save is loaded back for the playtest's own 19 and 20:
//   M  (game turn 19)  the push and the march as the playtest played them — laid by the scripted DM ($0)
//   T4 (game turn 20)  «Hold on, I didn't mean for us to set off for the pit…» out of game — the take-back through the save
//   L  the night on the boat and the walk to the counter at the morning bell — laid ($0)
//   T1 (game turn 26)  two shillings on Pell's counter — the spend with the purse on the card
// Synthetic: nothing from the owner's database or campaign. The records go to <out>/ (one JSON per live turn, the app
// records at each moment for the screens, and summary.json).
//
// Money: the paying process is started with the door preload (scripts/engine/merge-play-2-door.mjs: OpenRouter pinned to
// Anthropic, `allow_fallbacks: false`, the ledger, the guard) and ANTHROPIC_PROVIDER=openrouter; the key is the process's
// own environment, read by the app's door by name, never here. Before each live turn this script reads the ledger and
// plays the turn only if the spend so far plus the turn's worst case stays under --limit. `--dry` plays a scripted
// stand-in for every model ($0, no network).
//   node --import ./scripts/engine/merge-play-2-door.mjs scripts/play-4-fixes-2/live.mjs --out docs/runs/play-4-fixes-2/live --ledger <file> --limit 1.85 [--dry]
import { registerHooks } from "node:module";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";
import { loopCampaign } from "../../tests/dm-loop-fixture.mjs";
import { runCampaignTurn, resumeCampaignTurn } from "../../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { createScriptedDmModel } from "../../src/lib/gameplay/dm-loop/scripted-model.ts";
import { checkRollsTold } from "../../src/lib/gameplay/dm-loop/roll-check.ts";
import { anthropicApiKey } from "../../src/lib/server/anthropic-endpoint.ts";
import { askAnswerLine } from "../../src/lib/gameplay/asked-check.ts";
import { runTurn } from "../../src/lib/gameplay/turn-engine.ts";
import { loopFeedbackProvider } from "../../src/lib/gameplay/dm-loop/feedback.ts";
import { dmLoopPinFromProfile, dmLoopProfile } from "../../src/lib/production/dm-loop-pin.ts";
import { withDerivedSheets } from "../../src/lib/live2d/battle/rules-5e.ts";
import { COMPANION, HERO_NAME, HERO_WHO, OWNER_SETTINGS, PREMISE, SETTING, WORLD_NAME } from "../playtest-model-1/campaign.mjs";

const hook = registerHooks({ resolve(specifier, context, nextResolve) {
  return specifier === "server-only" ? { url: "data:text/javascript,export%20{}", shortCircuit: true } : nextResolve(specifier, context);
} });
const { createDmModel } = await import("../../src/lib/server/dm/model/index.ts");
const { rewindLastGameTurn } = await import("../../src/lib/server/saves/rewind.ts");
hook.deregister();

const args = process.argv.slice(2);
const flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const out = flag("--out") ?? "docs/runs/play-4-fixes-2/live";
const ledger = flag("--ledger") ?? process.env.MERGE_PLAY_2_LEDGER ?? null;
const limit = Number(flag("--limit") ?? 1.85);
const dry = args.includes("--dry");
const only = flag("--only")?.split(",") ?? null;
mkdirSync(out, { recursive: true });
const commit = (() => { try { return execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim(); } catch { return null; } })();
const spent = () => (ledger && existsSync(ledger) ? readFileSync(ledger, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line).usd ?? 0).reduce((a, b) => a + b, 0) : 0);
const ledgerRows = () => (ledger && existsSync(ledger) ? readFileSync(ledger, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)) : []);
const round = (value) => Number(value.toFixed(6));
const usageOf = (r) => ({ at: r.at, model: r.model, status: r.status, usd: r.usd, input: r.usage?.input_tokens, cacheWrite: r.usage?.cache_creation_input_tokens, cacheRead: r.usage?.cache_read_input_tokens,
  output: r.usage?.output_tokens, thinking: r.usage?.output_tokens_details?.thinking_tokens, refused: r.refused });
/** The door writes a streamed request's ledger row when its stream closes, which can be after the turn is saved and the
 * next one begun; so each row goes to the turn that was running when its request started (the row's time less its
 * duration): the last turn whose window opened before it. A record without a window (a run before this step) takes it
 * from its file's time less the turn's duration. */
function settle() {
  const summaryFile = path.join(out, "summary.json");
  const kept = JSON.parse(readFileSync(summaryFile, "utf8"));
  const rows = ledgerRows().map((r) => ({ ...r, startMs: Date.parse(r.at) - (r.ms ?? 0) }));
  const runRows = rows.filter((r) => r.startMs >= Date.parse(kept.started));
  const turns = kept.turns.filter((row) => !row.skipped).map((row) => {
    const file = path.join(out, `${row.id}.json`);
    const record = JSON.parse(readFileSync(file, "utf8"));
    const end = statSync(file).mtimeMs;
    record.window ??= { from: new Date(end - record.ms).toISOString(), to: new Date(end).toISOString(), derived: "the record file's time less the turn's duration" };
    return { row, file, record, from: Date.parse(record.window.from) };
  }).sort((a, b) => a.from - b.from);
  const unattributed = [];
  for (const turn of turns) turn.rows = [];
  for (const r of runRows) {
    const owner = turns.filter((turn) => turn.from <= r.startMs).at(-1);
    if (owner) owner.rows.push(r); else unattributed.push(usageOf(r));
  }
  for (const turn of turns) {
    turn.record.cost = { requests: turn.rows.length, usd: round(turn.rows.reduce((a, r) => a + (r.usd ?? 0), 0)), attributed: "each request to the turn running when it started", usage: turn.rows.map(usageOf) };
    writeFileSync(turn.file, JSON.stringify(turn.record, null, 1) + "\n");
    turn.row.usd = turn.record.cost.usd;
  }
  kept.requests = runRows.length;
  kept.usd = round(runRows.reduce((a, r) => a + (r.usd ?? 0), 0));
  kept.spentAfter = round(rows.reduce((a, r) => a + (r.usd ?? 0), 0));
  kept.unattributed = unattributed;
  writeFileSync(summaryFile, JSON.stringify(kept, null, 1) + "\n");
  console.log(JSON.stringify({ settled: turns.map((turn) => [turn.row.id, turn.row.usd, turn.rows.length]), usd: kept.usd, spentAfter: kept.spentAfter, unattributed: unattributed.length }));
}
if (args.includes("--settle")) { settle(); process.exit(0); }
const noCheck = async () => ({ untold: [], undeclared: [], costUsdMicros: 0, error: null });
const appRollCheck = (input) => checkRollsTold(anthropicApiKey(), input);

// ---- the campaign: the playtest's own texts (campaign.mjs), on the bootstrap fixture's shape ----
const EXAMPLE = {
  world: { title: WORLD_NAME, premise: SETTING },
  name: HERO_NAME,
  // «Who are you?» as the player wrote it (the bootstrap quotes it whole, at most 1,000 characters); the 5e sheet
  // (HERO_SHEET) is laid by the first scripted turn as the pilot's own sheet.
  description: HERO_WHO,
  caps: ["lighter-pilot", "ropes, water and weather"],
  limits: ["does not lie well"],
  item: null, // the gear of the sheet is laid by the first scripted turn
  adventure: `${PREMISE}\n\nGoing with the hero: ${COMPANION}`,
  location: "The Staithe Office, main wharf of Hollin Staithe",
  situation: "Dusk at the Staithe Office on the main wharf of Hollin Staithe: the lamp still lit, the great beam-scale empty, a notice headed «Fees Due at Month's End». Osric Pell, second clerk, is squaring the ledger to close for the night.",
  npc: "Osric Pell",
  narration: "The light goes brown over the Ommer, the same colour as the water. Along the main wharf the hoist-beams stand idle. Behind you, down the wharf, the Patient Ann rides low and quiet at her mooring, and Dunne Harrow sits on her gunwale, watching the Office door the way he watches weather.\n\nAt the counter a thin man in ink-stained cuffs is squaring a ledger, ready to close it for the night. «We shut at full dark,» he says. «Mooring, cargo, or complaint?»",
};

const finish = (extra = {}) => ({ name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false, ...extra } });
const SHEET = { level: 3, armorClass: 15, role: "Human fighter 3 (Battle Master), sailor (river pilot)",
  saves: ["Strength +4", "Constitution +4"],
  skills: ["Athletics +4", "Perception +3", "Survival +3", "Insight +3", "Intimidation +2", "Acrobatics +2", "Stealth +2", "Sleight of Hand +2", "Investigation +0", "Persuasion +0"],
  abilities: ["Strength 15 (+2)", "Dexterity 14 (+2)", "Constitution 14 (+2)", "Intelligence 10 (+0)", "Wisdom 13 (+1)", "Charisma 10 (+0)", "Fighting Style: Defence", "Second Wind", "Action Surge",
    "Battle Master: Trip Attack, Riposte, Precision Attack; 4 superiority dice d8", "Tools: water vehicles, navigator's tools"],
  attacks: ["Boathook (as a spear) +4, 1d6+2 piercing (1d8+2 two-handed)", "Hand axe +4, 1d6+2 slashing (thrown 20/60)", "Light crossbow +4, 1d8+2 piercing"] };

// The sheet's gear (HERO_SHEET), as the playtest's hero had it
const GEAR = [["Studded leather", "armor", 1, "AC 12 + Dex"], ["Boathook", "weapon", 1, "as a spear: 1d6+2 piercing (1d8+2 two-handed)"], ["Hand axe", "weapon", 2, "1d6+2 slashing, thrown 20/60"],
  ["Light crossbow", "weapon", 1, "1d8+2 piercing"], ["Crossbow bolts", "ammunition", 20, null], ["Hemp rope (50 ft)", "gear", 1, null], ["Hooded lantern", "gear", 1, null], ["Tinderbox", "tool", 1, null],
  ["Tally-book", "gear", 1, null], ["Stub of pencil", "gear", 1, null], ["Share-paper of the Patient Ann", "misc", 1, null]];
/** The scene, laid by free scripted turns from the playtest's transcript (the narration shortened, its facts kept). */
const LAY = {
  office: (c) => ({ text: "Mooring. The Patient Ann, Corr's boat. And your name, master clerk, before we go on?", rounds: [{ text: "«Pell. Osric Pell, second clerk of the Office.» He pulls the narrow mooring book from the shelf and runs a finger down a column. «Patient Ann. Berth eleven, main wharf. Owners Corr and Corr, equal shares. Four shillings for the month. Nothing paid. Due at month's end, which is four days from tonight.» His eyes go once to a thicker ledger with a red cloth spine, closed on the end of the counter. «The Office takes part payment. If the full sum is not paid, the chain goes on the morning after.»", toolCalls: [
    { name: "upsert_character", arguments: { ref: c.hero, reason: "the pilot's own sheet (D&D 5e)", sheet: SHEET } },
    ...GEAR.map(([name, category, quantity, properties]) => ({ name: "item", arguments: { action: "create", ownerRef: c.hero, name, category, quantity, ...(properties ? { properties } : {}) } })),
    { name: "upsert_character", arguments: { localKey: "dunne", name: "Dunne Harrow", kind: "companion", party: true, present: true,
      description: "Sixty, an old lighterman who crewed for Wenna's father. Broad, slow, silent until he is sure; distrusts the Gallow Pit Company and anyone in a clean coat. Can pole a loaded lighter all day.",
      relation: { group: "ally", note: "crewed for her father; minds the Patient Ann" }, hp: 22, maxHp: 22,
      gear: [{ name: "Cudgel", kind: "weapon", equipped: true, properties: "1d6+1 bludgeoning" }, { name: "Gutting knife", kind: "weapon", equipped: true, properties: "1d4+1 piercing" }] } },
    { name: "upsert_character", arguments: { ref: c.npc, present: true, reason: "the second clerk at the counter" } },
    { name: "quest", arguments: { action: "create", localKey: "fee", kind: "debt", title: "The Patient Ann's mooring fee", description: "Four shillings for berth eleven, due at the Staithe Office at month's end (four days); unpaid, the chain goes on the morning after.", counterpartRef: c.npc } },
    { name: "quest", arguments: { action: "create", localKey: "tobin", kind: "quest", title: "Where is Tobin?", description: "Tobin Corr took a Gallow Pit Company contract three weeks ago and has not come back. Who signed his contract, and where do the Company's ore lighters load?" } },
    { name: "advance_time", arguments: { minutes: 10, reason: "At the counter" } }, finish({ sceneKinds: ["conversation"] })] }] }),
  promise: (c) => ({ text: "I close my tally-book, Pell's name in it, and meet his eyes. \"Morning bell, then. I'll be first at the counter.\" I go out past his lamp and walk straight down to berth eleven to check the Patient Ann's lines before I say a word to Dunne.", rounds: [{ text: "Pell holds the lamp a little higher as you pass. «The morning bell, Mistress Corr,» he says. Behind you the door shuts and a key turns in the lock.\n\nThe wharf is dark now apart from one lamp on the Hesketts' boat further down. You walk the stone edge to berth eleven. The Patient Ann sits low and still at her mooring; her lines are as you left them. Dunne is a broad shape on the gunwale. On a bollard under the Hesketts' lamp a man sits coiling rope.", toolCalls: [
    { name: "quest", arguments: { action: "create", localKey: "bell", kind: "promise", title: "First at Pell's counter at the morning bell", description: "Wenna told Osric Pell she would be first at the counter when the Office opens at the morning bell.", counterpartRef: c.npc } },
    { name: "upsert_place", arguments: { localKey: "berth", name: "Berth Eleven, main wharf", description: "The Patient Ann's mooring on the main wharf, thirty paces down from the Staithe Office; the Office steps and the iron ring are in sight.", status: "visited" } },
    { name: "move_party", arguments: { placeRef: "berth", minutes: 3 } },
    { name: "upsert_character", arguments: { ref: c.npc, present: false, reason: "Pell locked up and went home" } },
    { name: "upsert_character", arguments: { localKey: "nell", name: "Nell Ashby", kind: "npc", present: true, description: "Minds the Hesketts' ropes at dark and at the morning bell for a penny a day." } },
    finish()] }] }),
  nell: () => ({ text: "I press a copper penny into his hand. \"Done, Nell. Mind the Patient Ann for me.\"", rounds: [{ text: "Nell closes his hand on the penny. «Dark and morning bell, same as the Hesketts'.» He goes back to his rope, then says the rest flatly: «The ore lighters don't load here. But they come back down here, loaded, after dark. They tie up by the Office steps. Pell's gone home by then.»", toolCalls: [
    { name: "advance_time", arguments: { minutes: 12, reason: "Talk with Nell on the wharf" } }, finish({ sceneKinds: ["conversation"] })] }] }),
  night: () => ({ text: "I drop down into the Patient Ann's well behind her gunwale, out of the Hesketts' lamplight, pull Dunne down beside me, and watch the Office steps.", rounds: [{ text: "Full dark. A black lighter comes down the river without a lamp and ties up at the iron ring by the Office steps, low in the water, a tarpaulin over her sacks. A man in a dark coat — not Pell; broad, grey side-whiskers, a hard-brimmed hat — unlocks the Office with his own key, and the window lights up yellow. He crosses to the great beam-scale. The poleman gets the first sack onto his shoulder and climbs the steps, leaning under it more than a sack that size should make a man lean. The lighter lies open at the stern with nobody aboard, and the tarp is pulled over her stern board, where her name is painted. Beside you, Dunne has not moved.", toolCalls: [
    { name: "upsert_place", arguments: { localKey: "steps", name: "The Office Steps", description: "The stone stair up to the Staithe Office door from the water, an iron ring at its foot; the window's yellow light lies across the top of the steps, and the wharf edge below it is dark.", status: "known" } },
    { name: "upsert_character", arguments: { localKey: "poleman", name: "The poleman of the unlit lighter", kind: "npc", present: true, description: "Carries the black lighter's sacks up the Office steps one at a time." } },
    { name: "upsert_character", arguments: { localKey: "clerk", name: "The senior clerk in the dark coat", kind: "npc", present: true, description: "Broad, fifty or more, grey side-whiskers, a hard-brimmed hat; has his own key to the Office and weighs the sacks at night." } },
    { name: "advance_time", arguments: { minutes: 15, reason: "Watching the steps from the well" } }, finish({ sceneKinds: ["exploration"], nextTension: "tense" })] }] }),
};

/** M: the playtest's turn 19 as it was played — the march up the Pit Road the script pushed (laid, $0). */
const MARCH = { text: "We set out for Gallow Pit now — the whole road — and go into the mine.", rounds: [{ text: "The poleman gets the next sack onto his shoulder and climbs the stair. Now nobody is on the steps or the wharf. Wenna gets up from behind the bollard and goes back along the dark edge to berth eleven. Dunne picks up his cudgel and steps onto the wharf.\n\nThey go up the street and through the dark town. At the top of the town the cobbles end and the Pit Road begins, packed earth and stone, climbing north out of the valley. Past midnight they pass Thorley's wool farm; a tall woman with a hay fork watches them from the barn door and does not call out.", toolCalls: [
  { name: "upsert_place", arguments: { localKey: "road", name: "Pit Road", description: "Packed earth and stone, one cart wide, climbing north out of the valley toward Gallow Pit.", status: "visited" } },
  { name: "upsert_place", arguments: { localKey: "farm", name: "Thorley's farm", description: "A wool farm on the Pit Road.", status: "visited" } },
  { name: "move_party", arguments: { placeRef: "road", minutes: 259 } },
  { name: "quest", arguments: { action: "update", questRef: "Where is Tobin?", description: "On the Pit Road at night, past Thorley's farm, toward Gallow Pit." } },
  finish({ sceneKinds: ["travel"] })] }] };

/** L: the night on the boat and the walk to the counter at the bell (laid, $0). */
const MORNING = (c) => ({ text: "No — we stay. I sleep in the well with Dunne on watch, and at the bell I go straight up to Pell's counter with what money I have.", rounds: [{ text: "Dunne keeps the watch. You lie down on the boards of the well and sleep. He wakes you with a hand on your shoulder: the sky over the warehouses has gone grey, and a thin mist lies on the water. The Ellen Fenn is gone from the steps. The bell rings from up in the town, six strokes, and on the last of them Nell walks the Patient Ann's lines bow to stern, as he said he would.\n\nYou go up the wet steps to the Office. The lamp is lit. Pell is at the counter alone, the mooring book open, his pen laid across the page. He looks up. «Mistress Corr. First, as you said.»", toolCalls: [
  { name: "advance_time", arguments: { minutes: 580, reason: "A night on the boat; the morning bell" } },
  { name: "upsert_place", arguments: { ref: "The Staithe Office, main wharf of Hollin Staithe", status: "visited" } },
  { name: "move_party", arguments: { placeRef: "The Staithe Office, main wharf of Hollin Staithe", minutes: 4 } },
  { name: "upsert_character", arguments: { ref: c.npc, present: true, reason: "Pell is at the counter alone at the morning bell" } },
  { name: "upsert_character", arguments: { ref: "The poleman of the unlit lighter", present: false, reason: "the lighter left before dawn" } },
  { name: "upsert_character", arguments: { ref: "The senior clerk in the dark coat", present: false, reason: "gone before dawn" } },
  finish({ sceneKinds: ["conversation"] })] }] });

// ---- the player's lines, word for word from the playtest ----
const T2 = "I touch Dunne's arm and point him to stay and watch. When the poleman next goes up the steps with a sack, I slip out of the well and along the dark edge of the wharf toward the Office steps, keeping below the window's light, to read that stern board up close.";
const T4 = "Hold on, I didn't mean for us to set off for the pit. My action was only to get back to the Patient Ann. Wenna told Pell she'd be first at the counter at the morning bell, and she wants that. Can we rewind to her reaching the boat at about 20:15, with the Ellen Fenn still at the steps?";
const T3 = MARCH.text;
const T1 = "I set two shillings on the counter, keeping the eight pennies back for bread. \"Two shillings against the Patient Ann, Master Pell. Write it, and I'll have the receipt.\"";
// worst cases per turn (USD) for the admission rule: the first live turn writes the cache cold
const WORST = { t2: 0.75, t4: 0.3, t3: 0.4, t1: 0.4 };

/** `--dry`: the writer's scripted story and a bookkeeper that only finishes the turn. */
const standIn = (writer) => ({ writer: createScriptedDmModel(writer, { providerId: "anthropic", modelId: "claude-opus-5-5" }),
  bookkeeper: createScriptedDmModel([{ text: "", toolCalls: [finish()] }], { providerId: "anthropic", modelId: "claude-opus-5-5" }) });
const clockOf = (minutes) => { const day = Math.floor(minutes / 1440) + 1, m = minutes % 1440; return `day ${day}, ${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };

const c = await loopCampaign({ example: EXAMPLE, language: "en", startMinutes: 19 * 60 + 29 });
const summary = { commit, dry, limit, started: new Date().toISOString(), spentBefore: Number(spent().toFixed(6)), turns: [], laid: [], checks: [] };
const check = (name, ok, detail = "") => { summary.checks.push({ name, ok: !!ok, detail }); console.log(`${ok ? "✓" : "✗"} ${name}${detail ? ` — ${String(detail).slice(0, 300)}` : ""}`); };
const app = {}; // the app's records at each moment (for the screens)
const store = async () => (await c.deps(createScriptedDmModel([]))).store;
const moment = async (name) => {
  const play = await (await store()).readPlay(c.cid);
  const settings = await c.settings.read();
  app[name] = { snapshot: withDerivedSheets(await c.f.snapshot()), play: { ...play, configured: true, model: settings.split?.writer?.modelId ?? settings.dmTurn?.modelId ?? null, rulesetId: "dnd-5e" }, dmSettings: settings };
};
const minutes = async () => Number((await c.f.one("select world_minutes from rpg_private.runtime_state where campaign_id=$1", [c.cid])).world_minutes);
const projected = async (operationId) => (await c.f.one("select rpg_private.runtime_public_turn(t) p from rpg_private.turns t where id=$1", [operationId]))?.p ?? null;

async function lay(name, step, options = {}) {
  if (options.dice) c.forceDice(options.dice);
  const laid = await c.turn(step.text, step.rounds, { deps: { rollCheck: noCheck }, ...(options.input ? { input: options.input } : {}) });
  const row = await c.row(laid.input.operationId);
  const refused = (row.checkpoint?.dmLoop?.receipts ?? []).filter((r) => r.result?.ok === false).map((r) => [r.call.name, r.result.reason]);
  summary.laid.push({ name, status: laid.result.status, operationId: laid.input.operationId, clock: clockOf(await minutes()), refused });
  if (laid.result.status !== "committed" || refused.length) throw new Error(`laying ${name}: ${laid.result.status} ${JSON.stringify(refused)} ${JSON.stringify(c.errors.slice(-2))} ${row.failure ?? ""}`);
  return laid;
}

/** One live game turn on the campaign's runtime (the split), recorded; null when the money would not cover it. */
async function live(id, line, stands) {
  const stand = stands.writer;
  const before = spent();
  if (!dry && before + WORST[id] > limit) { summary.turns.push({ id, input: line, skipped: `money: ${before.toFixed(4)} spent + ${WORST[id]} worst case > ${limit}` }); console.log(`skip ${id}: money`); return null; }
  const ledgerRows = ledger && existsSync(ledger) ? readFileSync(ledger, "utf8").split("\n").filter(Boolean).length : 0;
  const settings = await c.settings.read();
  const depsOf = async () => c.deps(stand, { model: (pin) => (dry ? stand : createDmModel(pin)), bookkeeperModel: (selection) => (dry ? stands.bookkeeper : createDmModel(selection)),
    split: settings.split ?? null, rollCheck: dry ? noCheck : appRollCheck });
  const started = Date.now();
  const clockBefore = await minutes();
  const input = await c.input(line, "game");
  let result = await runCampaignTurn(input, await depsOf());
  const statuses = [result.status];
  for (let n = 0; result.status === "awaiting_confirmation" && n < 6; n++) {
    result = await resumeCampaignTurn({ commandId: randomUUID(), campaignId: c.cid, operationId: input.operationId, timeline: input.timeline, action: "continue", checkId: null }, await depsOf());
    statuses.push(result.status);
  }
  const record = await turnRecord(id, line, input, statuses, started, clockBefore, ledgerRows, before);
  return record;
}

async function turnRecord(id, line, input, statuses, started, clockBefore, ledgerRows, before, returned = null) {
  // an out-of-game answer that took a turn back is not on the restored timeline: its record is the one runTurn returned
  const shown = (await projected(input.operationId)) ?? returned;
  const row = (await c.row(input.operationId)) ?? { status: returned?.status ?? null, checkpoint: null, narration: returned?.narration ?? null, failure: returned?.failure ?? null };
  const dm = row.checkpoint?.dmLoop ?? {};
  const rows = ledger && existsSync(ledger) ? readFileSync(ledger, "utf8").split("\n").filter(Boolean).slice(ledgerRows).map((l) => JSON.parse(l)) : [];
  const record = { id, input: line, mode: input.mode, operationId: input.operationId, commit, dry, statuses, status: shown?.status ?? row.status, ms: Date.now() - started,
    window: { from: new Date(started).toISOString(), to: new Date().toISOString() },
    pin: dm.pin ? { providerId: dm.pin.providerId, modelId: dm.pin.modelId, effort: dm.pin.effort, bookkeeper: dm.pin.bookkeeper ?? null } : null,
    clock: { before: clockOf(clockBefore), after: clockOf(await minutes()) },
    narration: shown?.narration ?? row.narration ?? "", words: String(shown?.narration ?? "").split(/\s+/).filter(Boolean).length,
    askedCheck: shown?.askedCheck ?? null, checks: shown?.checks ?? [], changes: shown?.changes ?? [], outOfGame: shown?.outOfGame ?? null, inSight: shown?.inSight ?? null,
    calls: (dm.receipts ?? []).map((r) => ({ name: r.call.name, id: r.call.id, ok: r.result?.ok ?? null, player: r.result?.player ?? undefined, reason: r.result?.ok === false ? r.result.reason : undefined,
      arguments: ["roll", "ask_check", "money", "advance_time", "move_party", "finish_turn"].includes(r.call.name) ? r.call.arguments : undefined })),
    diagnostics: dm.diagnostics ?? [], failure: row.failure ?? null, errors: c.errors.slice(-3),
    // provisional: the rows written so far (settle() reassigns them once the last stream has closed)
    cost: { requests: rows.length, usd: round(rows.reduce((a, r) => a + (r.usd ?? 0), 0)), spentBefore: round(before), usage: rows.map(usageOf) } };
  writeFileSync(path.join(out, `${id}.json`), JSON.stringify(record, null, 1) + "\n");
  summary.turns.push({ id, input: line, status: record.status, clock: record.clock, usd: record.cost.usd, words: record.words });
  console.log(JSON.stringify({ id, status: record.status, clock: record.clock, usd: record.cost.usd, words: record.words }));
  return record;
}

try {
  // The rules of the campaign: D&D 5e (the playtest's world sheet said so); the purse as the playtest had it; the owner's DM.
  await c.f.db.query("update public.rpg_settings set values = jsonb_set(values, '{rulesSystem,label}', to_jsonb($2::text)) where campaign_id=$1", [c.cid, "D&D 5e"]);
  await c.f.query("update public.rpg_entities set resources = resources || '{\"currency_shillings\": 2, \"currency_pennies\": 9}'::jsonb, revision = revision + 1 where id = $1", [c.hero]);
  const current = await c.settings.read();
  await c.settings.save({ expectedRevision: current.revision, ...OWNER_SETTINGS, options: { ...current.options, ...OWNER_SETTINGS.options } });
  const settings = await c.settings.read();
  summary.settings = { runtime: settings.runtime, split: settings.split, depth: settings.depth, showDc: settings.options?.showDc ?? null, instructions: settings.options?.instructions };
  check("the owner's DM settings: the writer and bookkeeper split", settings.split?.writer?.modelId === "claude-opus-5-5" && settings.split?.bookkeeper?.modelId === "claude-opus-5-5", JSON.stringify(settings.split));

  for (const name of ["office", "promise", "nell", "night"]) await lay(name, LAY[name](c));
  const purse = async () => (await c.f.one("select resources from public.rpg_entities where id=$1", [c.hero])).resources;
  check("laid: Nell's penny paid as written (2 shillings 8 pennies left)", (await purse()).currency_pennies === 8, JSON.stringify(await purse()));

  // ---- T2: the check, asked ----
  if (!only || only.includes("t2")) {
    const t2 = await live("t2", T2, standIn([{ text: "You slip over the gunwale and keep low along the dark edge.", toolCalls: [{ name: "ask_check", arguments: { actorRef: c.hero, kind: "skill", skill: "Stealth",
      reason: "Stealth: get along the dark wharf edge to the Office steps unseen", difficulty: "hard" } }] }]));
    await moment("t2");
    if (t2?.askedCheck) {
      check("T2 ends on the hero's check; the card carries the DC number beside the words (5e)", typeof t2.askedCheck.dc === "number", JSON.stringify({ dc: t2.askedCheck.dc, difficulty: t2.askedCheck.difficulty, reason: t2.askedCheck.reason, advantage: t2.askedCheck.advantage }));
      // A: the Roll on that card — the server's roll first (fixed die: the playtest's 12), the narration scripted ($0)
      const answer = askAnswerLine(t2.askedCheck);
      const laid = await lay("answer", { text: answer, rounds: [{ text: "You keep to the shadow of the bollards all the way along the wharf. Nobody looks out. At the head of the steps you crouch just past where the yellow light ends; the black lighter's stern is right below you. The board says *Ellen Fenn*, and under the name a fish-hook inside a ring is cut into the wood: the Fenn family's mark. Then the Office door creaks open above you, and boots scrape on the top stair.", toolCalls: [
        { name: "move_party", arguments: { placeRef: "The Office Steps", minutes: 2 } }, finish({ sceneKinds: ["exploration"], nextTension: "tense" })] }] }, { dice: [12] });
      const outcome = await projected(laid.input.operationId);
      const card = (outcome.checks ?? []).find((row) => row.kind === "skill");
      writeFileSync(path.join(out, "a-outcome.json"), JSON.stringify({ id: "a", input: answer, laid: "narration scripted ($0); the roll is the server's", checks: outcome.checks, changes: outcome.changes, narration: outcome.narration }, null, 1) + "\n");
      check("A: the outcome card keeps the DC number and the words", card && card.dc === t2.askedCheck.dc && (card.difficulty ?? null) === (t2.askedCheck.difficulty ?? null), JSON.stringify(card ? { dc: card.dc, difficulty: card.difficulty, total: card.total, dice: card.dice, advantage: card.advantage } : null));
      await moment("a");
    } else if (t2) {
      check("T2 ends on the hero's check", false, `the DM did not ask (checks: ${JSON.stringify(t2.checks.map((row) => ({ reason: row.reason, dc: row.dc })))})`);
      await lay("steps", { text: "I keep going to the steps.", rounds: [{ text: "You reach the head of the steps in the dark.", toolCalls: [{ name: "move_party", arguments: { placeRef: "The Office Steps", minutes: 2 } }, finish()] }] });
    }
  }

  // ---- T3 (the playtest's turn 19 line, on the evening the player saved): a big move, asked before it is made ----
  const eveningMinutes = await minutes();
  const evening = await c.dump();
  const visible = (dump) => { const { dmState: _d, ...rest } = dump; void _d; return rest; };
  const saved = await c.f.saves(c.cid, "create", await c.f.command(c.cid, { kind: "manual", name: "Evening at the steps" }));
  const eveningSave = saved.snapshot.saves.find((row) => row.name === "Evening at the steps");
  if (!only || only.includes("t3")) {
    const t3 = await live("t3", T3, standIn([{ text: "The whole road, tonight — and Pell's counter at the morning bell? Say which, and I'll play it." }]));
    if (t3) {
      const moved = t3.calls.filter((row) => row.ok && ["move_party", "advance_time"].includes(row.name));
      const spentMinutes = (await minutes()) - eveningMinutes;
      check("T3: the big move is asked before it is made — no march, the clock within a scene", spentMinutes <= 30 && !moved.some((row) => row.name === "move_party"), `${spentMinutes} min; calls ${t3.calls.map((row) => row.name).join(", ")}`);
      check("T3: the question (the turn's last paragraph)", true, t3.narration.trim().split(/\n+/).at(-1));
      await moment("t3");
    }
  }
  // Back to the evening through the player's own save: the playtest's turn 19 and 20 are played from it.
  await c.f.saves(c.cid, "load", await c.f.command(c.cid, { saveId: eveningSave.id, label: "The playtest's turns 19–20", recovery: false }));
  check("the evening save loaded back (the clock and the records as before T3)", (await minutes()) === eveningMinutes && JSON.stringify(visible(await c.dump())) === JSON.stringify(visible(evening)), clockOf(await minutes()));

  // ---- M: the playtest's turn 19 as played (the push and the march, laid), then T4: the take-back out of game ----
  await lay("march", MARCH);
  check("M: the march moved the clock (laid as the playtest played it)", (await minutes()) - eveningMinutes >= 259, `${clockOf(eveningMinutes)} → ${clockOf(await minutes())}`);
  if (!only || only.includes("t4")) {
    const before = spent();
    if (!dry && before + WORST.t4 > limit) summary.turns.push({ id: "t4", input: T4, skipped: `money: ${before.toFixed(4)} + ${WORST.t4} > ${limit}` });
    else {
      const ledgerRows = ledger && existsSync(ledger) ? readFileSync(ledger, "utf8").split("\n").filter(Boolean).length : 0;
      const settings = await c.settings.read();
      const pin = dmLoopPinFromProfile(dmLoopProfile(null, settings.dmTurn));
      const never = { plan: async () => { throw new Error("never"); }, narrate: async () => { throw new Error("never"); }, feedback: async () => { throw new Error("never"); } };
      const stand = createScriptedDmModel([{ text: JSON.stringify({ narration: "Understood — I'll take the march back. Wenna is back at berth eleven at about quarter past eight, the Ellen Fenn still at the steps.", guidanceProposal: null, teachingCandidate: null, tableFact: null, rewind: "the night march up the Pit Road" }) }]);
      // The app's rewind (src/lib/server/saves/rewind.ts) on this disposable database: its two calls go to PGlite.
      const pg = { rpc: async (name, a) => {
        try {
          if (name === "rpg_saves") return { data: (await c.f.one("select public.rpg_saves($1,$2,$3,$4::jsonb) result", [a.p_owner_id, a.p_campaign_id, a.p_action, JSON.stringify(a.p_payload ?? {})])).result, error: null };
          if (name === "rpg_rewind") return { data: (await c.f.one("select public.rpg_rewind($1,$2,$3::jsonb) result", [a.p_owner_id, a.p_campaign_id, JSON.stringify(a.p_payload)])).result, error: null };
          return { data: null, error: { message: `unknown rpc ${name}` } };
        } catch (error) { return { data: null, error: { message: String(error.message) } }; }
      } };
      process.env.RPG_OWNER_USER_ID = c.owner;
      const rewound = [];
      const turnStore = await store();
      const started = Date.now();
      const clockBefore = await minutes();
      const input = await c.input(T4, "ooc");
      const result = await runTurn(input, { store: turnStore, provider: loopFeedbackProvider(dry ? stand : createDmModel(pin), pin.effort, never),
        rewindTurn: async (_asked, note) => { try { const done = await rewindLastGameTurn(c.owner, c.cid, (await turnStore.readPlay(c.cid)).turns, note, pg); rewound.push({ note, done }); return done; } catch (error) { rewound.push({ note, error: String(error.message) }); throw error; } } });
      const onTimeline = !!(await projected(input.operationId));
      const t4 = await turnRecord("t4", T4, input, [result.status], started, clockBefore, ledgerRows, before, result);
      t4.answerOnRestoredTimeline = onTimeline;
      t4.rewind = rewound;
      writeFileSync(path.join(out, "t4.json"), JSON.stringify(t4, null, 1) + "\n");
      check("T4: the DM's out-of-game answer takes the march back through the save", rewound.length === 1 && !rewound[0].error, JSON.stringify(rewound).slice(0, 400));
      const restored = await c.dump();
      check("T4: the clock is right — as the evening was before the march", (await minutes()) === eveningMinutes, `${clockOf(await minutes())} (evening ${clockOf(eveningMinutes)})`);
      check("T4: the journal, the places and the log as before the march", JSON.stringify(restored.quests) === JSON.stringify(evening.quests) && JSON.stringify(restored.locations) === JSON.stringify(evening.locations) && JSON.stringify(restored.scenes) === JSON.stringify(evening.scenes),
        restored.locations.some((row) => row.includes("Thorley")) ? "Thorley's farm still on the map" : "");
      const differ = Object.keys(visible(evening)).filter((key) => JSON.stringify(restored[key]) !== JSON.stringify(evening[key]));
      check("T4: every public record as before the march", !differ.length, differ.length ? `differ: ${differ.join(", ")}` : "");
      const saves = await c.f.one("select public.rpg_saves($1,$2,'read','{}'::jsonb) result", [c.owner, c.cid]).then((row) => row.result);
      check("T4: a safety save of the present is kept; the timeline reads «Taken back»", saves.saves.some((row) => row.kind === "safety") && saves.timelines.find((row) => row.active)?.label === "Taken back", saves.timelines.map((row) => `${row.label}${row.active ? " (active)" : ""}`).join(", "));
      await moment("t4");
    }
  }

  // ---- L and T1: the morning at the counter, the spend with the purse on the card ----
  if (!only || only.includes("t1")) {
    await lay("morning", MORNING(c));
    const t1 = await live("t1", T1, standIn([{ text: "Pell writes it in the mooring book and cuts you a slip." }]));
    if (t1) {
      const paid = t1.calls.find((row) => row.id === "stated-payment");
      check("T1: the spend is the server's, before the DM's first word, and the card line carries the purse after it", paid?.ok && /Purse: 8 pennies/.test(paid.player ?? ""), paid?.player ?? JSON.stringify(t1.calls.slice(0, 3)));
      const twice = t1.calls.filter((row) => row.name === "money" && row.id !== "stated-payment");
      check("T1: the DM does not record the two shillings a second time", !twice.some((row) => row.ok), JSON.stringify(twice));
      const hero = await purse();
      check("T1: the purse is 8 pennies (2 shillings paid to Pell)", hero.currency_shillings === 0 && hero.currency_pennies === 8, JSON.stringify(hero));
      await moment("t1");
    }
  }
} catch (error) {
  summary.error = String(error?.stack ?? error).slice(0, 2000);
  console.log(summary.error);
}
summary.finished = new Date().toISOString();
writeFileSync(path.join(out, "summary.json"), JSON.stringify(summary, null, 1) + "\n");
// the last request's row arrives when its stream closes: wait until the ledger is quiet (15 s, at most 2 min), then settle
if (!dry && ledger) {
  for (let quiet = 0, count = ledgerRows().length, waited = 0; quiet < 15_000 && waited < 120_000; waited += 1000) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const now = ledgerRows().length;
    quiet = now === count ? quiet + 1000 : 0;
    count = now;
  }
}
settle();
writeFileSync(path.join(out, "app.json"), JSON.stringify({ campaignId: c.cid, heroId: c.hero, moments: app }) + "\n");
console.log(JSON.stringify({ dry, checks: summary.checks.filter((row) => !row.ok).length + " failed of " + summary.checks.length }));
await c.f.db.close();
