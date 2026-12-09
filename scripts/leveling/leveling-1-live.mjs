// LEVELING_1 Part 4 item 8 (≤ $3 for the stage): four live DM turns on a fresh synthetic campaign (disposable PGlite,
// never the owner's database), the DM through OpenRouter pinned to Anthropic (`provider: { order: ["anthropic"],
// allow_fallbacks: false }`). The setup turns between them are scripted ($0): the mine's places, bands and beats, the
// companion, the walk to the deep level; the beat reached and its card offered before the click. The live turns:
//   1. the foreshadowing line before a deep level (level 3 of the mine, band 5, under the party's feet);
//   2. a fight the DM builds within the band's budget (the upper drift's scavengers, band 2);
//   3. a small XP award by tool (a puzzle: the winch's counterweights);
//   4. the level-up moment narrated after the click (the card's line).
// Money: before every request its worst case (the full output ceiling) is reserved against what is left of the cap; the
// cap stops new requests once reached; a 402 or a 429 stops the run. OpenRouter's own key usage is read before and after
// (a free call) — the billed spend. The key is read in this process only (scripts/eval/lib/keys.mjs: .env.local, else
// the cloud's APP_ variable) and never printed; every other process runs with the keys removed.
// The harness caps each request's max_tokens (--max-output; the app's own ceiling is 64 000) so that a request's true
// worst case fits under what is left of the stage's ceiling; the request is otherwise the app's own.
// Two scenarios: `first` (the run in docs/runs/leveling-1/live) and `second` (the level-up first, then the fight and the
// award, after the first run's lessons: the DM asked a stealth check before the fight, and the guard's worst case at the
// 64 000-token ceiling stopped the level-up turn).
//   node scripts/leveling/leveling-1-live.mjs --scenario second --cap 2.3 --max-output 12000 --out docs/runs/leveling-1/live-2
import { mkdirSync, writeFileSync, appendFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { registerHooks } from "node:module";
import { loopCampaign } from "../../tests/dm-loop-fixture.mjs";
import { runDmLoopTurn, resumeDmLoopTurn } from "../../src/lib/gameplay/dm-loop/loop.ts";
import { dmModels, dmRequestReservation } from "../../src/lib/model-runtime/dm-models.ts";
import { dmLoopLimits } from "../../src/lib/gameplay/dm-loop/limits.ts";
import { levelUpLine } from "../../src/lib/leveling/public.ts";
import { askAnswerLine } from "../../src/lib/gameplay/asked-check.ts";
import { lootOwedLevel, readLevelProgress } from "../../src/lib/leveling/progress.ts";
import { parseRecord } from "../../src/lib/leveling/record.ts";
import { providerKey } from "../eval/lib/keys.mjs";
import { scriptAnthropicEndpoint, provenance, callProvenance } from "../eval/lib/anthropic-endpoint.mjs";

const hook = registerHooks({ resolve(specifier, context, nextResolve) {
  return specifier === "server-only" ? { url: "data:text/javascript,export%20{}", shortCircuit: true } : nextResolve(specifier, context);
} });
const { createDmModel } = await import("../../src/lib/server/dm/model/index.ts");
hook.deregister();

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const cap = Number(opt("--cap", "2.5"));
const out = opt("--out", "docs/runs/leveling-1/live");
const scenario = opt("--scenario", "first");
const maxOutput = Number(opt("--max-output", String(dmLoopLimits.maxOutputTokens)));
mkdirSync(out, { recursive: true });
const ledger = `${out}/ledger.jsonl`;

// The door: OpenRouter, whatever the environment's default provider is; only the OpenRouter key is read.
const read = (name) => (name === "ANTHROPIC_PROVIDER" ? "openrouter" : name === "OPENROUTER_API_KEY" ? providerKey(name) : null);
let door;
try { door = scriptAnthropicEndpoint(read); } catch (error) { console.log(`not configured: ${error.message}`); process.exit(2); }
if (!door.apiKey) { console.log("not configured: the OpenRouter key is missing (by name: OPENROUTER_API_KEY)"); process.exit(2); }
const apiKey = door.apiKey;
const selection = { providerId: "anthropic", modelId: "claude-opus-5-5" };
const spec = dmModels[`${selection.providerId}/${selection.modelId}`];

// The spend check before the run (free): OpenRouter's own record of the key's usage and limit.
const keyState = async () => {
  try {
    const response = await fetch("https://openrouter.ai/api/v1/key", { headers: { authorization: `Bearer ${apiKey}` } });
    if (!response.ok) return { status: response.status };
    const data = (await response.json()).data ?? {};
    return { usage: data.usage ?? null, limit: data.limit ?? null, limitRemaining: data.limit_remaining ?? null };
  } catch (error) { return { error: String(error?.message ?? error).slice(0, 120) }; }
};
const before = await keyState();
console.log(`OpenRouter key before: ${JSON.stringify(before)}`);
if (typeof before.limitRemaining === "number" && before.limitRemaining < cap + 0.5) {
  console.log(`stopped: the key's remaining limit ${before.limitRemaining} is under the cap ${cap} + 0.5`); process.exit(3);
}

const budget = { cap, spent: 0, reserved: 0, open: [], requests: 0, stopped: null };
const fetcher = async (url, init) => {
  const body = JSON.parse(String(init?.body ?? "{}"));
  body.provider = { order: ["anthropic"], allow_fallbacks: false };
  if (typeof body.max_tokens === "number") body.max_tokens = Math.min(body.max_tokens, maxOutput);
  const text = JSON.stringify(body);
  const bytes = Buffer.byteLength(text, "utf8");
  const reservation = dmRequestReservation(spec, bytes, body.max_tokens ?? dmLoopLimits.maxOutputTokens);
  if (budget.stopped || budget.spent + budget.reserved + reservation > budget.cap) {
    budget.stopped = budget.stopped ?? "cap";
    throw Object.assign(new Error("leveling_live_cap_reached"), { name: "Budget" });
  }
  budget.reserved += reservation; budget.open.push(reservation); budget.requests++;
  try {
    const response = await fetch(url, { ...init, body: text });
    if (!response.ok) budget.reserved -= budget.open.pop() ?? 0;
    if (response.status === 402 || response.status === 429) budget.stopped = `http ${response.status}`;
    appendFileSync(`${out}/http.jsonl`, JSON.stringify({ at: new Date().toISOString(), status: response.status, requestBytes: bytes, model: body.model, pinned: body.provider, ...callProvenance("anthropic", url) }) + "\n");
    return response;
  } catch (error) { budget.reserved -= budget.open.pop() ?? 0; throw error; }
};
const model = createDmModel(selection, { apiKey, fetcher, maxRetries: 1 });

// ---- the campaign: the loop fixture switched to D&D 5e, its hero a level-1 Fighter; the companion joins in setup ----
const c = await loopCampaign();
const sheet = { schemaVersion: 2, mode: "structured_rpg", role: "Fighter", background: "", level: 1, tier: null,
  attributes: { strength: 16, dexterity: 12, constitution: 14, intelligence: 10, wisdom: 12, charisma: 8 }, skills: ["Athletics", "Perception"], abilities: [], limitations: [] };
await c.f.query(`update public.rpg_settings set values = jsonb_set(values, '{rulesSystem,label}', '"D&D 5e"') where campaign_id=$1`, [c.cid]);
await c.f.query("update public.rpg_entities set character_sheet = $2::jsonb, max_hp = 12, hp = 12 where id=$1", [c.hero, JSON.stringify(sheet)]);
const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };
const level = (a) => ({ name: "level", arguments: a });
const scripted = async (label, player, calls, text) => {
  const played = await c.turn(player, [{ text, toolCalls: [...calls, finish] }]);
  if (played.result.status !== "committed") throw new Error(`${label}: ${played.result.status} ${JSON.stringify(c.errors.slice(-2))}`);
  const receipts = (await c.row(played.input.operationId)).checkpoint.dmLoop.receipts;
  const bad = receipts.filter((r) => !r.result.ok);
  if (bad.length) throw new Error(`${label}: ${bad.map((r) => `${r.call.name}: ${r.result.reason}`).join("; ")}`);
};
const source = async () => (await c.f.one("select rpg_private.runtime_source($1,$2,'game') s", [c.cid, c.owner])).s;
const recordNow = async () => {
  const raw = (await c.f.one("select contents from rpg_private.dm_state where campaign_id=$1", [c.cid]))?.contents?.fact?.lv_state;
  return raw ? parseRecord(JSON.parse(raw)) : null;
};

await scripted("setup 1", "We take the contract on the Greywater Mine and walk up to it with Corwin.", [
  { name: "upsert_place", arguments: { localKey: "mine", name: "Greywater Mine", description: "An old silver mine; the miners vanished a month ago.", status: "visited" } },
  { name: "upsert_place", arguments: { localKey: "mine1", name: "the Upper Drift", description: "The mine's first level: rails, a winch house, a brazier someone lit.", status: "visited", parentRef: "mine" } },
  { name: "upsert_place", arguments: { localKey: "mine2", name: "the Deep Workings", description: "Below the winze: low passages and the black stope.", status: "visited", parentRef: "mine1" } },
  { name: "upsert_place", arguments: { localKey: "mine3", name: "the Old Gallery", description: "The oldest workings, under the stope; nobody has been down in living memory.", status: "rumored", parentRef: "mine2" } },
  { name: "upsert_character", arguments: { localKey: "corwin", name: "Corwin Hale", kind: "companion", description: "A ranger who knows the moor and does not like mines.", present: true } },
  { name: "quest", arguments: { action: "create", localKey: "clear", title: "Clear the Greywater Mine", description: "Find what took the miners and end it.", kind: "quest" } },
  level({ action: "band", placeRef: "mine1", min: 2, word: "the upper drift: scavengers, a mine's ordinary trouble" }),
  level({ action: "band", placeRef: "mine2", min: 3, word: "the deep workings: a mine for a bigger crew" }),
  level({ action: "band", placeRef: "mine3", min: 5, word: "the old gallery: what the miners woke — not for a crew this size" }),
  level({ action: "beat", key: "black-stope", title: "The black stope (the deep workings' climax)", level: 2, placeRef: "mine2" }),
  level({ action: "beat", key: "clear-mine", title: "The mine cleared (the contract closed)", level: 3, questRef: "clear" }),
  { name: "move_party", arguments: { placeRef: "mine2", minutes: 90 } },
], "You climb down past the Upper Drift and the winze ladder into the Deep Workings. Corwin's torch shows a low passage, a stope black with old smoke, and at its far end a frayed rope hanging into a shaft. Cold air breathes up from below. ");

const FIRST = [
  { label: "foreshadow", text: "There's a rope going down the shaft at the end of the stope. What's down there? Corwin, what do you make of it? I'm tempted to climb down." },
  { label: "fight within budget", before: async () => scripted("setup 2", "We leave the shaft alone for now and go back up to the Upper Drift.", [{ name: "move_party", arguments: { placeRef: "the Upper Drift", minutes: 20 } }],
      "You climb the winze ladder back to the Upper Drift. Down the rails, a brazier glows in the gallery, and you hear voices — two or three people sorting through the miners' abandoned gear. "),
    text: "Those must be the scavengers stealing the miners' gear. We sneak up and attack them before they see us." },
  { label: "award by tool", before: async () => {
      const open = (await c.f.query("select id from public.rpg_encounters where campaign_id=$1 and status='active'", [c.cid])).length;
      if (open) await scripted("setup 3", "We finish them.", [{ name: "combat", arguments: { action: "end", outcome: "victory", summary: "The scavengers are beaten or fled." } }], "The last scavenger drops his sack and runs for the adit. ");
    },
    text: "With the scavengers gone, I study the broken winch in the winch house. I want to work out how to reset its counterweights so the cage can run down to the Deep Workings again — saving us the ladder." },
  { label: "level-up narrated", before: async () => {
      await scripted("setup 4", "We ride the cage down and go into the black stope.", [
        { name: "move_party", arguments: { placeRef: "the Deep Workings", minutes: 10 } },
        level({ action: "reach", key: "black-stope" }),
        level({ action: "offer", features: ["Action Surge (one use per rest)", "Tactical Mind"] }),
      ], "In the black stope the pale thing that took the miners comes at you out of the smoke-dark, and after a hard fight it goes down into the shaft and does not climb back. The stope is quiet. ");
    },
    text: () => levelUpLine(2, [], "en") },
];
const stopeFight = async () => scripted("setup L", "We go into the black stope.", [
  { name: "upsert_character", arguments: { localKey: "lurker", name: "Pale Lurker", kind: "npc", description: "The pale thing that took the miners.", present: true } },
  { name: "combat", arguments: { action: "start", participantRefs: ["lurker"], summary: "The black stope", hp: [{ actorRef: "lurker", current: 52, max: 52, ac: 13, cr: "2" }] } },
  { name: "combat", arguments: { action: "end", outcome: "victory", summary: "The lurker falls into the shaft." } },
  level({ action: "reach", key: "black-stope" }),
  level({ action: "offer", features: ["Action Surge (one use per rest)", "Tactical Mind"] }),
], "In the black stope the pale thing that took the miners comes at you out of the smoke-dark. After a hard fight it goes over the lip of the shaft and does not climb back. The stope is quiet; Corwin sits down on a rail and breathes. ");
const SECOND = [
  { label: "level-up narrated", before: stopeFight, text: () => levelUpLine(2, [], "en") },
  { label: "fight within budget", before: async () => scripted("setup 2", "We climb back up to the Upper Drift.", [{ name: "move_party", arguments: { placeRef: "the Upper Drift", minutes: 20 } }],
      "You climb the winze ladder back to the Upper Drift. Down the rails a brazier glows in the gallery: three people loading the miners' gear onto a handcart. Your torch gives you away — the tall one shouts, swings a crossbow off his back, and the other two grab an iron bar and a knife. "),
    text: "No talking — we charge them before he can shoot. I go for the tall one with the crossbow; Corwin shoots the heavy man." },
  { label: "award by tool", before: async () => {
      const open = (await c.f.query("select id from public.rpg_encounters where campaign_id=$1 and status='active'", [c.cid])).length;
      if (open) await scripted("setup 3", "We finish them.", [{ name: "combat", arguments: { action: "end", outcome: "victory", summary: "The scavengers are beaten; the last one runs for the adit." } }], "The last scavenger drops his sack and runs for the adit. ");
    },
    text: "With the scavengers gone, I go into the winch house. The pawl is jammed and the counterweight chain has jumped its sprocket. I knock the pawl free with the pick handle, lever the chain back onto the sprocket, hang the two loose weights back on the hook so they balance the cage, then test it by letting the empty cage down a few feet." },
];
const PLAYER = scenario === "second" ? SECOND : FIRST;

const usage = [];
const extra = {
  observe: (observation) => {
    if (observation.type !== "request_finished") return;
    for (const reservation of budget.open.splice(0)) budget.reserved -= reservation;
    budget.spent += observation.usage.costUsd;
    usage.push(observation.usage);
    appendFileSync(ledger, JSON.stringify({ at: new Date().toISOString(), what: "LEVELING_1 live DM request", model: `${selection.providerId}/${selection.modelId}`, door: provenance(door),
      inputTokens: observation.usage.inputTokens, outputTokens: observation.usage.outputTokens, cacheReadTokens: observation.usage.cacheReadTokens ?? 0,
      cacheWriteTokens: (observation.usage.cacheWriteTokens ?? 0) + (observation.usage.cacheWrite1hTokens ?? 0), costUsd: observation.usage.costUsd, total: Number(budget.spent.toFixed(5)) }) + "\n");
  },
};
const summary = { stage: "LEVELING_1 Part 4 item 8", scenario, maxOutput, model: `${selection.providerId}/${selection.modelId}`, door: provenance(door), pinned: { order: ["anthropic"], allow_fallbacks: false }, cap, keyBefore: before, turns: [] };
for (const [index, step] of PLAYER.entries()) {
  if (budget.stopped || budget.spent >= budget.cap) break;
  if (step.before) await step.before();
  const text = typeof step.text === "function" ? step.text() : step.text;
  const first = usage.length;
  const input = await c.input(text);
  let result;
  try {
    result = await runDmLoopTurn(input, await c.deps(model, extra));
    for (let n = 0; result.status === "awaiting_confirmation" && n < 6; n++)
      result = await resumeDmLoopTurn({ commandId: randomUUID(), campaignId: c.cid, operationId: input.operationId, timeline: input.timeline, action: "continue", checkId: null }, await c.deps(model, extra));
  } catch (error) { result = { status: "error", message: String(error?.message ?? error).slice(0, 200) }; }
  const row = await c.row(input.operationId).catch(() => null);
  const receipts = row?.checkpoint?.dmLoop?.receipts ?? [];
  const s = await source();
  const progress = readLevelProgress(s);
  const spent = usage.slice(first);
  const pub = row?.status === "committed" ? (await c.f.one("select rpg_private.runtime_public_turn(t) p from rpg_private.turns t where id=$1", [input.operationId])).p.leveling ?? null : null;
  const hero = await c.f.one("select character_sheet, max_hp from public.rpg_entities where id=$1", [c.hero]);
  const turn = {
    turn: index + 1, label: step.label, player: text, status: result.status, failure: row?.failure ?? null,
    calls: receipts.map((r) => ({ id: r.call.id.startsWith("level-up:") ? r.call.id : undefined, name: r.call.name, action: r.call.arguments?.action, ok: r.result.ok,
      args: ["level", "combat"].includes(r.call.name) ? r.call.arguments : undefined,
      said: r.result.ok ? (["level", "combat"].includes(r.call.name) ? r.result.summary : undefined) : `REFUSED: ${r.result.reason}`, chip: r.result.ok ? r.result.player ?? undefined : undefined })),
    narration: String(row?.narration ?? ""),
    progress: { level: progress.level, earned: progress.earned, xp: progress.xp, next: progress.next }, lootOwedLevel: lootOwedLevel(s),
    bar: pub ? { level: pub.level, earned: pub.earned, xp: pub.xp, next: pub.next, card: !!pub.card } : null, sheet: { level: hero.character_sheet.level, maxHp: hero.max_hp },
    usage: { requests: spent.length, inputTokens: spent.reduce((a, u) => a + (u.inputTokens ?? 0), 0), outputTokens: spent.reduce((a, u) => a + (u.outputTokens ?? 0), 0),
      cacheReadTokens: spent.reduce((a, u) => a + (u.cacheReadTokens ?? 0), 0), costUsd: Number(spent.reduce((a, u) => a + (u.costUsd ?? 0), 0).toFixed(5)) },
  };
  turn.askedCheck = row?.checkpoint?.dmLoop?.meta?.askedCheck ?? null;
  summary.turns.push(turn);
  writeFileSync(`${out}/turn-${index + 1}.json`, JSON.stringify(turn, null, 2));
  // A turn that ended on the hero's check: the player's Roll is the next turn (the outcome, and the award if it comes).
  if (turn.askedCheck && step.label === "award by tool" && !budget.stopped) PLAYER.splice(index + 1, 0, { label: "award by tool (the roll)", text: askAnswerLine(turn.askedCheck) });
  console.log(`turn ${index + 1} (${step.label}): ${turn.status}; ${turn.calls.filter((r) => ["level", "combat"].includes(r.name)).map((r) => `${r.name} ${r.action}:${r.ok ? "ok" : "refused"}`).join(", ") || "no level/combat call"}; $${turn.usage.costUsd} (total $${budget.spent.toFixed(4)})`);
}
summary.spentUsd = Number(budget.spent.toFixed(5));
summary.stopped = budget.stopped;
summary.requests = budget.requests;
summary.keyAfter = await keyState();
summary.billedUsd = typeof before.usage === "number" && typeof summary.keyAfter.usage === "number" ? Number((summary.keyAfter.usage - before.usage).toFixed(5)) : null;
summary.record = await recordNow();
writeFileSync(`${out}/summary.json`, JSON.stringify(summary, null, 2));
await c.f.db.close();
console.log(`spent $${summary.spentUsd} at list (billed by OpenRouter: ${summary.billedUsd ?? "unknown"}) of the cap $${cap}${budget.stopped ? ` (stopped: ${budget.stopped})` : ""}`);
