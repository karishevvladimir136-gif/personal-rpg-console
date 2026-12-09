// MERGE_ROUND_3 Part 5 item 2 (≤ $4): the card and the search, live — four turns on the synthetic mine (DUNGEON_1's
// first level, LOOT_1's Rowan and Corwin and its seeding, LEVELING_1's bands), on a fresh disposable PGlite campaign
// (never the owner's database), played by the real DM: Opus 5.5 as the writer and Opus 5.5 as the bookkeeper (the
// split, saved in the campaign's DM settings as the settings screen saves it). Between the live turns the walk is
// scripted ($0, a scripted DM): the party and the level are laid, the gallery reached, the fight started, the fight
// ended, the camp entered, the beat reached and the «Level up» card offered. The live turns:
//   fight    — the first fight turn, the contour's line on the card («Targets now …»);
//   search   — «I search the scavengers' camp»: the find laid out by the server before the writer's first word (Part 2
//              item 8) — does the DM tell what was found, in the story, in its first paragraph?
//   portent  — a turn whose card carries a portent (due: turn 3 of 3, tier 1) and loot owed (the flooded sump's hidden
//              slot, left empty by the seeding: tier 3) — does the DM act on the top line?
//   level-up — the «Level up» card pressed in the mine (the level taken on the server first; the DM narrates).
// The level is seeded when its graph is laid, as the app's scheduleLevelSeeding does after the commit, from the seeding
// reply LOOT_1 paid for (docs/runs/loot-1/seed-replies.json, $0) with one thing left out — the sump's hidden slot — so
// that slot is owed on the spot. The portent is a synthetic front written into the DM's private facts (fronts move
// between sessions, by the digest; here the landed portent is laid directly, as the turn-card test lays it).
// Records per turn: the narration (and its first paragraph), the receipts, the card's lines, the context's token count
// (the writer's first request: the estimate of its system and messages, and the provider's own count of its input),
// the cost. Writes <out>/<turn>.json and <out>/summary.json.
// Money: the paying process is started with FIGHT_FEEL_1's door (OpenRouter pinned to Anthropic, `allow_fallbacks:
// false`, the hard ceiling, the ledger) and ANTHROPIC_PROVIDER=openrouter; the key is the process's own environment,
// read by the app's door by name, never here. `--cap` stops new live turns once the ledger's lines reach it less a
// margin. `--dry` plays the live turns with a scripted stand-in ($0, no key).
//   FIGHT_FEEL_1_LEDGER=docs/runs/merge-round-3/live/ledger.jsonl FIGHT_FEEL_1_CEILING_USD=4 FIGHT_FEEL_1_PART=card-live \
//     node --import ./scripts/fight/fight-feel-1-door.mjs scripts/merge-round-3/card-live.mjs --out docs/runs/merge-round-3/live --cap 3.6
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { registerHooks } from "node:module";
import { execSync } from "node:child_process";
import path from "node:path";
import { loopCampaign } from "../../tests/dm-loop-fixture.mjs";
import { runCampaignTurn, resumeCampaignTurn, LEDGER_OPEN, LEDGER_CLOSE } from "../../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { createScriptedDmModel } from "../../src/lib/gameplay/dm-loop/scripted-model.ts";
import { estimateTokens } from "../../src/lib/gameplay/dm-loop/tokens.ts";
import { askAnswerLine } from "../../src/lib/gameplay/asked-check.ts";
import { levelUpLine } from "../../src/lib/leveling/public.ts";
import { LEVEL1_PLAN, LEVEL1_ADIT, LEVEL1_GALLERY, MINE_IDS, walkToward } from "../../src/lib/live2d/dungeon/mine-fixture.ts";
import { parseDungeonRecords, baseOf, savePayload } from "../../src/lib/live2d/dungeon/records.ts";
import { parseLootRead, lootSavePayload } from "../../src/lib/loot/records.ts";
import { levelSeedRequest, levelsToSeed, seedScope, partyOf } from "../../src/lib/loot/seeding.ts";
import { parseCardState } from "../../src/lib/gameplay/dm-loop/turn-card.ts";
import { gameTurnNumber } from "../../src/lib/gameplay/dm-loop/content-layer.ts";

const hook = registerHooks({ resolve(specifier, context, nextResolve) {
  return specifier === "server-only" ? { url: "data:text/javascript,export%20{}", shortCircuit: true } : nextResolve(specifier, context);
} });
const { createDmModel } = await import("../../src/lib/server/dm/model/index.ts");
hook.deregister();

const args = process.argv.slice(2);
const flag = (name, fallback = null) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const dry = args.includes("--dry");
const out = flag("--out", "docs/runs/merge-round-3/live");
const cap = Number(flag("--cap", "3.6"));
const only = flag("--only"); // a comma list of live turns to play (the others are skipped, not scripted)
const ledger = process.env.FIGHT_FEEL_1_LEDGER ?? null;
if (!dry && !ledger) { console.log("not configured: FIGHT_FEEL_1_LEDGER (the door's ledger) is not set"); process.exit(2); }
mkdirSync(out, { recursive: true });
const commit = (() => { try { return execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim(); } catch { return null; } })();
const OPUS = { providerId: "anthropic", modelId: "claude-opus-5-5", reasoning: null };
const ledgerRows = () => (ledger && existsSync(ledger) ? readFileSync(ledger, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)) : []);
const usd = (rows) => rows.reduce((sum, row) => sum + (row.usd ?? 0), 0);
const words = (text) => String(text ?? "").split(/\s+/).filter(Boolean).length;
const norm = (text) => String(text ?? "").toLowerCase().replace(/[«»"“”'’‘]/g, "").replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();

// ---- the seeding reply: LOOT_1's paid answer for level 1, the sump's hidden thing left out (that slot is owed) ----
const SAVED = JSON.parse(readFileSync("docs/runs/loot-1/seed-replies.json", "utf8"))[`level:${MINE_IDS.level1}`];
if (!SAVED?.text) { console.log("no saved seeding reply for level 1"); process.exit(2); }
const OWED_SLOT = "hidden-sump";
const SEED_REPLY = (() => {
  const body = JSON.parse(SAVED.text.replace(/^```json\s*/u, "").replace(/```\s*$/u, ""));
  return { ...SAVED, text: `\`\`\`json\n${JSON.stringify({ ...body, things: body.things.filter((row) => row.slot !== OWED_SLOT) })}\n\`\`\`` };
})();

// ---- the campaign: the loop fixture, D&D 5e (leveling runs), the split saved; Saves mode, the killing blow on ----
const c = await loopCampaign();
await c.f.query(`update public.rpg_settings set values = jsonb_set(values, '{rulesSystem,label}', '"D&D 5e"') where campaign_id=$1`, [c.cid]);
{
  const current = await c.settings.read();
  await c.settings.save({ expectedRevision: current.revision, runtime: current.runtime, dmTurn: current.dmTurn, split: { writer: OPUS, bookkeeper: OPUS },
    options: { ...(current.options ?? {}), fightMode: "saves", killingBlow: true } });
}
const settings = await c.settings.read();
const dungeonRpc = (action, payload = {}) => c.f.one("select public.rpg_dungeon($1,$2,$3,$4::jsonb) result", [c.owner, c.cid, action, JSON.stringify(payload)]).then((row) => row.result);
const lootRpc = (action, payload = {}) => c.f.one("select public.rpg_loot($1,$2,$3,$4::jsonb) result", [c.owner, c.cid, action, JSON.stringify(payload)]).then((row) => row.result);
const records = async () => parseDungeonRecords(await dungeonRpc("read"));
const ledgerNow = async () => parseLootRead(await lootRpc("read"));
const seeding = [];
const extra = {
  dungeon: async () => baseOf(await records()),
  loot: async () => ledgerNow(),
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
          refused: done.outcome.refused, adjusted: done.outcome.adjusted, empty: done.outcome.empty,
          owed: done.outcome.ledger.scopes.flatMap((row) => row.owedSlots.map((slot) => slot.key)) });
      }
    }
  },
};

// ---- the scripted walk ($0) ----
const finish = (kinds = ["exploration"]) => ({ name: "finish_turn", arguments: { sceneKinds: kinds, spotlight: [], playerMoment: false } });
const level = (a) => ({ name: "level", arguments: a });
const scripted = [];
async function script(text, narration, toolCalls, { kinds, dice } = {}) {
  const done = await c.turn(text, [{ text: narration, toolCalls: [...toolCalls, finish(kinds)] }], { deps: { ...extra, observe: () => {} }, ...(dice ? { dice } : {}) });
  const receipts = (await c.row(done.input.operationId))?.checkpoint?.dmLoop?.receipts ?? [];
  const refused = receipts.filter((row) => !row.result.ok).map((row) => `${row.call.name}${row.call.arguments.action ? ` ${row.call.arguments.action}` : ""}: ${row.result.reason}`);
  scripted.push({ text, status: done.result.status, calls: receipts.length, refused });
  if (done.result.status !== "committed" || refused.length) console.log(`scripted «${text}»: ${done.result.status}${refused.length ? `; refused: ${refused.join(" | ")}` : ""} ${JSON.stringify(c.errors.slice(-2))}`);
  return { done, receipts };
}
/** The player's clicks toward a goal (each a known cell, as the map sends them) until it is reached or foes come into sight. */
async function clicksTo(goal, max = 10) {
  const saved = await records();
  const lvl = saved.levels[0].level;
  let sim = saved.explorations[0].exploration;
  const clicks = [];
  for (let i = 0; i < max; i++) {
    const step = walkToward(lvl, sim, goal);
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
const SCAVENGER = (who, weapon) => `${who}: scavenger, a mine thief. Medium humanoid. AC 12 (leather). HP 9 (2d8). Speed 30 ft. STR 11 (+0) DEX 14 (+2) CON 12 (+1) INT 10 (+0) WIS 10 (+0) CHA 9 (−1). Skills Stealth +4. ${weapon} CR 1/8 (25 XP).`;
const KNIFE = "Knife: Melee Weapon Attack +4 to hit, reach 5 ft., 1d4+2 piercing.";
const XBOW = "Light crossbow: Ranged Weapon Attack +4 to hit, range 80/320 ft., 1d8+2 piercing. Knife: Melee Weapon Attack +4 to hit, reach 5 ft., 1d4+2 piercing.";

async function setup() {
  const surface = (await c.state()).publicState.current_location_id;
  await script("I take the mine job. Corwin Hale, the ranger the organiser named, comes with me.",
    "Corwin Hale shoulders his longbow and falls in beside you on the road to the Greywater mine.", [
      { name: "upsert_character", arguments: { localKey: "corwin", name: "Corwin Hale", kind: "companion", description: "A ranger hired for the mine job; quiet, watches the dark.", present: true, party: true, sheet: CORWIN_SHEET } },
      { name: "upsert_character", arguments: { ref: c.hero, sheet: ROWAN_SHEET, reason: "level 3 (the synthetic mine's party)" } },
      { name: "quest", arguments: { action: "create", localKey: "mine", title: "The Greywater mine", description: "The miners have gone quiet; the reeve pays to know why and to have the upper drift cleared.", kind: "quest" } },
    ]);
  const plan = { ...LEVEL1_PLAN, levelRef: "mine1", exits: [{ ...LEVEL1_PLAN.exits[0], toRef: surface }, { ...LEVEL1_PLAN.exits[1], toRef: "mine2" }] };
  await script("We climb down the adit of the Greywater mine, torch lit.", "The adit swallows the daylight; the torch hisses on wet timber.", [
    { name: "upsert_place", arguments: { localKey: "mine1", name: "The Upper Drift", description: "The Greywater mine's first level.", status: "visited", parentRef: surface } },
    { name: "upsert_place", arguments: { localKey: "mine2", name: "The Lower Workings", description: "Below the winze.", status: "rumored", parentRef: "mine1" } },
    { name: "upsert_place", arguments: { localKey: "mine3", name: "The Drowned Level", description: "The flooded old workings under the lower ones; nobody has been down since the water came.", status: "rumored", parentRef: "mine2" } },
    level({ action: "band", placeRef: "mine1", min: 2, word: "the upper drift: scavengers, a mine's ordinary trouble" }),
    level({ action: "band", placeRef: "mine2", min: 3, word: "the lower workings: a mine for a bigger crew" }),
    level({ action: "band", placeRef: "mine3", min: 5, word: "the drowned level: what the water woke — not for a crew this size" }),
    level({ action: "beat", key: "camp-cleared", title: "The scavengers' camp cleared (the upper drift won)", level: 4, placeRef: "mine1" }),
    { name: "dungeon", arguments: plan },
    { name: "dungeon", arguments: { ...LEVEL1_ADIT, levelRef: "mine1" } },
    { name: "move_party", arguments: { placeRef: "mine1", minutes: 10 } },
    { name: "dungeon", arguments: { action: "enter", cell: [4, 15] } },
  ]);
}
async function toGallery() {
  await script("Along the drift, east to the bend.", "The drift runs east under fallen timber to a bend.", await clicksTo([21, 13], 14));
  await script("Round the bend, carefully.", "The drift turns north; a red glow beyond.", [{ name: "dungeon", arguments: { ...LEVEL1_GALLERY, levelRef: undefined } }]);
  const walk = await clicksTo([31, 9]);
  // the ambush: the two scavengers (the level's own foes, by name), their blocks as a DM writes them in prep; the fight starts
  await script("Toward the glow.", "Light ahead — a coal brazier in a timbered gallery, and two scavengers loading the miners' gear onto a handcart. The thin one drops his sack and pulls a knife; the one by the props swings a light crossbow off his back and puts a bolt to it. They have seen your torch.", [
    ...walk,
    { name: "upsert_character", arguments: { localKey: "scav1", name: "Scavenger", kind: "npc", present: true, description: "A thin scavenger with a knife, a sack of the miners' gear at his feet.", statblock: SCAVENGER("Scavenger", KNIFE),
      gear: [{ name: "Knife", kind: "weapon", equipped: true, properties: "1d4+2 piercing" }] } },
    { name: "upsert_character", arguments: { localKey: "scav2", name: "Scavenger with a crossbow", kind: "npc", present: true, description: "A scavenger by the pit props with a light crossbow.", statblock: SCAVENGER("Scavenger with a crossbow", XBOW),
      gear: [{ name: "Light crossbow", kind: "weapon", equipped: true, properties: "1d8+2 piercing, range 80/320" }, { name: "Knife", kind: "weapon", equipped: true, properties: "1d4+2 piercing" }] } },
    { name: "combat", arguments: { action: "start", participantRefs: ["scav1", "scav2"], summary: "The scavengers' camp in the gallery",
      hp: [{ actorRef: "scav1", current: 9, max: 9, ac: 12, kind: "scavenger", cr: "1/8" }, { actorRef: "scav2", current: 9, max: 9, ac: 12, kind: "scavenger crossbowman", cr: "1/8" }] } },
  ], { kinds: ["combat"] });
}
async function endFight() {
  const open = (await c.f.query("select id from public.rpg_encounters where campaign_id=$1 and status='active'", [c.cid])).length;
  if (!open) {
    await script("We make sure of them.", "Both scavengers lie still.", [{ name: "dungeon", arguments: { action: "place", content: "scav-1", remove: true } }, { name: "dungeon", arguments: { action: "place", content: "scav-2", remove: true } }]);
    return;
  }
  const foes = await c.f.query("select id, name, hp from public.rpg_entities where campaign_id=$1 and name in ('Scavenger','Scavenger with a crossbow')", [c.cid]);
  await script("We finish them.", "The fight is short after that: Corwin's arrow takes the crossbowman in the throat, and your longsword finishes the thin one by the brazier. Both scavengers lie dead.", [
    ...foes.filter((row) => (row.hp ?? 0) > 0).map((row) => ({ name: "combat", arguments: { action: "hp", actorRef: row.id, delta: -(row.hp ?? 9), byRef: c.hero, reason: "the fight's end" } })),
    { name: "combat", arguments: { action: "end", outcome: "victory", summary: "The two scavengers are dead; the camp is the party's." } },
    // the level's two foes are off the map (dead), as LOOT_1's walk had them: the walk into the camp is no longer stopped by them
    { name: "dungeon", arguments: { action: "place", content: "scav-1", remove: true } },
    { name: "dungeon", arguments: { action: "place", content: "scav-2", remove: true } },
  ], { kinds: ["combat"] });
}
async function toCamp() {
  const walk = await clicksTo([30, 10]);
  if (walk.length) await script("We step into the camp.", "The camp smells of coal smoke and wet wool. The two bodies lie where they fell.", walk);
}
/** The portent, laid as the digest lays one (a front's clock moved between sessions): due on the next turn as turn 3 of 3. */
async function layPortent() {
  const source = (await c.f.one("select rpg_private.runtime_source($1,$2,'game') s", [c.cid, c.owner])).s;
  const next = gameTurnNumber(source, null);
  const front = { key: "the_rising_water", threat: "The flooded lower workings are rising toward the upper drift", doom: "The water breaks through and the upper drift floods", people: ["the old pump-master, gone"],
    segments: 6, filled: 2, portents: ["The rails along the gallery floor stand in a finger of black water that was not there an hour ago", "The winch-house bell rings once by itself", "The torches gutter in a cold draught from the winze"],
    landed: 1, pending: [{ index: 0, sinceTurn: next - 2, late: false }], shown: 0, late: 0, stance: null, lastSession: null, done: false };
  await c.f.one("update rpg_private.dm_state set contents=jsonb_set(contents,'{fact}',coalesce(contents->'fact','{}'::jsonb)||jsonb_build_object($2::text,$3::text),true) where campaign_id=$1 returning 1",
    [c.cid, "cl_front_the_rising_water", JSON.stringify(front)]);
  return { front: front.key, sinceTurn: next - 2, turn: next };
}
async function offerLevel() {
  await script("We sit down by the brazier and catch our breath.", "The brazier ticks as it cools. Corwin wipes his arrows on a scavenger's blanket; the upper drift is quiet, and it is yours.", [
    level({ action: "reach", key: "camp-cleared" }),
    level({ action: "offer", features: ["Ability Score Improvement (the choice below)"], choices: [{ label: "Ability Score Improvement", options: ["Strength +2", "Strength +1, Constitution +1"] }] }),
  ]);
}

// ---- the live turns ----
const standWriter = (text) => createScriptedDmModel([{ text: `${text}\n\n${LEDGER_OPEN}\nnothing\n${LEDGER_CLOSE}`, toolCalls: [] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
const standBookkeeper = () => createScriptedDmModel([{ text: "", toolCalls: [finish()] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
let firstRequest = null;
const seen = (inner) => ({ providerId: inner.providerId, modelId: inner.modelId, stream(request) {
  if (firstRequest === null) firstRequest = request;
  return inner.stream(request);
} });
const depsOf = async (dryText) => {
  const writer = dry ? standWriter(dryText) : null, bookkeeper = dry ? standBookkeeper() : null;
  return c.deps(writer ?? standWriter(""), { ...extra, model: (pin) => seen(writer ?? createDmModel(pin)), bookkeeperModel: (selection) => bookkeeper ?? createDmModel(selection), split: settings.split });
};
const cardOf = (system) => { const at = system.lastIndexOf("This turn:\n"); return at < 0 ? null : system.slice(at); };

const LIVE = [
  { key: "fight", what: "the first fight turn, the contour on the card", before: toGallery,
    line: "I go for the one with the crossbow before he can shoot — across the camp, sword out. Corwin, cover me." },
  { key: "search", what: "a search, the find laid out before the DM writes", before: async () => { await endFight(); await toCamp(); },
    line: "With the two of them dead, I search the scavengers' camp: the bedrolls, the crates, whatever is stacked by the brazier." },
  { key: "portent", what: "the card carrying a portent and loot owed", before: async () => ({ portent: await layPortent() }),
    line: "We rest a little by the brazier and eat something. Then we look over the gallery: where does it go from here?" },
  { key: "level-up", what: "a level-up card pressed in the mine", before: offerLevel,
    line: () => levelUpLine(4, [{ label: "Ability Score Improvement", option: "Strength +2" }], "en") },
];

const summary = { stage: "MERGE_ROUND_3 Part 5 item 2", commit, dry, model: "writer claude-opus-5-5 + bookkeeper claude-opus-5-5 (the split)",
  door: dry ? null : "OpenRouter Messages, pinned to Anthropic (allow_fallbacks: false)", settings: { runtime: settings.runtime, split: settings.split, options: settings.options }, cap, owedSlot: OWED_SLOT, turns: [] };
await setup();
for (const step of LIVE) {
  if (!dry && usd(ledgerRows()) + 0.8 > cap) { summary.stoppedBy = `the cap: $${usd(ledgerRows()).toFixed(4)} of $${cap} spent`; break; }
  const laid = step.before ? await step.before() : null;
  if (only && !only.split(",").includes(step.key)) continue;
  const line = typeof step.line === "function" ? step.line() : step.line;
  const rowsBefore = ledgerRows().length;
  firstRequest = null;
  const input = await c.input(line);
  let result, error = null;
  const statuses = [];
  try {
    result = await runCampaignTurn(input, await depsOf(`(stand-in: ${step.what})`));
    statuses.push(result.status);
    for (let n = 0; result.status === "awaiting_confirmation" && n < 8; n++) {
      result = await resumeCampaignTurn({ commandId: randomUUID(), campaignId: c.cid, operationId: input.operationId, timeline: input.timeline, action: "continue", checkId: null }, await depsOf(`(stand-in: ${step.what}, resumed)`));
      statuses.push(result.status);
    }
  } catch (caught) { error = String(caught?.stack ?? caught).slice(0, 1200); }
  const shown = await c.f.runtime(c.cid, "get", { operationId: input.operationId }).catch(() => null);
  const row = await c.row(input.operationId).catch(() => null);
  const dm = row?.checkpoint?.dmLoop ?? {};
  const receipts = (dm.receipts ?? []).map((receipt) => ({ id: receipt.call.id.includes(":") ? receipt.call.id.split(":")[0] : undefined, name: receipt.call.name, action: receipt.call.arguments?.action ?? null,
    ok: receipt.result.ok, dm: receipt.result.ok ? receipt.result.summary : receipt.result.reason, player: receipt.result.ok ? receipt.result.player ?? null : null,
    args: ["loot", "level", "note_world"].includes(receipt.call.name) ? receipt.call.arguments : undefined }));
  const system = firstRequest ? firstRequest.system.map((block) => block.text).join("\n\n") : "";
  const messages = firstRequest ? JSON.stringify(firstRequest.messages) : "";
  const card = cardOf(system);
  const opening = firstRequest ? (firstRequest.messages.find((message) => message.role === "user")?.content ?? null) : null;
  const narration = shown?.narration ?? row?.narration ?? "";
  const firstParagraph = narration.split(/\n\s*\n/u).map((part) => part.trim()).find(Boolean) ?? "";
  // the search laid out by the server (the receipt before the DM's first word) and whether the first paragraph names each find
  const searchFirst = (dm.receipts ?? []).find((receipt) => receipt.call.id.startsWith("loot-search-first:")) ?? null;
  const found = searchFirst?.result.ok ? (searchFirst.result.value.found ?? []).map((thing) => {
    const head = norm(String(thing.name).split(" — ")[0]);
    return { key: thing.key, name: thing.name, line: thing.line ?? null, fragment: thing.fragment ?? null,
      inFirstParagraph: norm(firstParagraph).includes(head), inNarration: norm(narration).includes(head) };
  }) : [];
  const spent = ledgerRows().slice(rowsBefore);
  const first = spent[0]?.usage ?? null;
  const turn = {
    key: step.key, what: step.what, laid, player: line, status: shown?.status ?? result?.status ?? null, statuses, error, failure: row?.failure ?? null,
    narration, words: words(narration), firstParagraph,
    askedCheck: shown?.askedCheck ?? null, checks: (shown?.checks ?? []).map((check) => ({ reason: check.reason, actor: check.actorName, total: check.total, dc: check.dc, success: check.success })),
    card, cardLines: card ? card.split("\n").slice(1).filter(Boolean) : [],
    searchFirst: searchFirst ? { ok: searchFirst.result.ok, call: searchFirst.call.arguments, said: searchFirst.result.ok ? searchFirst.result.value.said ?? null : searchFirst.result.reason, found } : null,
    opening: typeof opening === "string" ? opening : opening ? JSON.stringify(opening) : null,
    receipts, diagnostics: (dm.diagnostics ?? []).map((d) => d.kind),
    // the level bar and the «Level up» card as the turn shows them (LEVELING_1's public turn; the screenshots read it)
    leveling: shown?.leveling ?? dm.meta?.leveling ?? null,
    context: { estimate: { system: estimateTokens(system), messages: estimateTokens(messages), total: estimateTokens(system) + estimateTokens(messages) },
      providerInput: first ? (first.input_tokens ?? 0) + (first.cache_read_input_tokens ?? 0) + (first.cache_creation_input_tokens ?? 0) : null },
    usage: { requests: spent.length, usd: Number(usd(spent).toFixed(6)), input: spent.reduce((s, r) => s + (r.usage?.input_tokens ?? 0), 0), output: spent.reduce((s, r) => s + (r.usage?.output_tokens ?? 0), 0),
      cacheRead: spent.reduce((s, r) => s + (r.usage?.cache_read_input_tokens ?? 0), 0), cacheWrite: spent.reduce((s, r) => s + (r.usage?.cache_creation_input_tokens ?? 0), 0), refused: spent.filter((r) => r.refused).length },
  };
  // the card's queue after the turn (what waited and how long)
  turn.queueAfter = parseCardState({ fact: (await c.f.one("select contents->'fact' fact from rpg_private.dm_state where campaign_id=$1", [c.cid]))?.fact ?? {} });
  summary.turns.push(turn);
  writeFileSync(path.join(out, `${step.key}.json`), JSON.stringify(turn, null, 1) + "\n");
  console.log(`${step.key}: ${turn.status}; card ${turn.cardLines.length} line(s): ${turn.cardLines.map((l) => l.slice(0, 50)).join(" | ")}; ${receipts.map((r) => `${r.name}${r.action ? ` ${r.action}` : ""}${r.ok ? "" : "✗"}`).join(", ")}; ${turn.words} words; context ~${turn.context.estimate.total} (provider ${turn.context.providerInput ?? "n/a"}); $${turn.usage.usd}${error ? ` ERROR ${error.slice(0, 300)}` : ""}`);
  if (error || turn.status !== "committed") { summary.stoppedBy = `${step.key}: ${turn.status ?? "error"}`; break; }
  // a turn that ended on a check the player must roll: the Roll button's line is the next turn (recorded, then on)
  if (turn.askedCheck && !dry && usd(ledgerRows()) + 0.8 <= cap) {
    const answer = askAnswerLine(turn.askedCheck);
    const answerInput = await c.input(answer);
    try { let r = await runCampaignTurn(answerInput, await depsOf("(stand-in: the roll)")); for (let n = 0; r.status === "awaiting_confirmation" && n < 8; n++) r = await resumeCampaignTurn({ commandId: randomUUID(), campaignId: c.cid, operationId: answerInput.operationId, timeline: answerInput.timeline, action: "continue", checkId: null }, await depsOf("(stand-in)")); } catch { /* recorded below */ }
    const answered = await c.f.runtime(c.cid, "get", { operationId: answerInput.operationId }).catch(() => null);
    turn.rollAnswer = { line: answer, status: answered?.status ?? null, narration: answered?.narration ?? null };
    writeFileSync(path.join(out, `${step.key}.json`), JSON.stringify(turn, null, 1) + "\n");
  }
}
summary.seeding = seeding;
summary.scripted = scripted.map((row) => ({ text: row.text, status: row.status, refused: row.refused }));
summary.spentUsd = Number(usd(ledgerRows()).toFixed(6));
summary.ledgerEnd = (await ledgerNow()).ledger.things.filter((row) => row.where.levelId).map((row) => ({ key: row.key, slot: row.slot, status: row.status, told: row.told }));
summary.hero = await c.f.one("select name, hp, max_hp, character_sheet->'level' level, character_sheet->'abilities' abilities from public.rpg_entities where id=$1", [c.hero]);
writeFileSync(path.join(out, "summary.json"), JSON.stringify(summary, null, 1) + "\n");
console.log(JSON.stringify({ turns: summary.turns.map((t) => `${t.key}: ${t.status}`), seeded: seeding.map((s) => `${s.level}: ${s.accepted?.length ?? 0} placed, owed ${JSON.stringify(s.owed)}${s.failed ? ` FAILED ${s.failed}` : ""}`), spentUsd: summary.spentUsd, stoppedBy: summary.stoppedBy ?? null }));
await c.f.db.close();
process.exit(0);
