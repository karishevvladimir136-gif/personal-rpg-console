// DUNGEON_1 Part 2: a few real DM turns on a fresh synthetic campaign (disposable PGlite, never the owner's database):
// does the DM lay a level through the one dungeon tool — the graph whole at the first step, a room's contents in the
// turn the party reaches it — and what does the map's block cost in words? The stage's ceiling is hard: before every
// request its worst case (the full output ceiling) is reserved against what is left of the ceiling after every paid line
// already in the stage's ledger; the part's own cap is a stop for new requests and turns once it is reached. The key is read in this process only (scripts/eval/lib/keys.mjs: .env.local, else the
// cloud's APP_ variable) and never printed. Writes <out>/turn-N.json and appends the paid lines to <out>/ledger.jsonl.
//   node scripts/dungeon/dungeon-1-live.mjs --cap 1.5 --ceiling 6 --ledger docs/runs/dungeon-1/ledger.jsonl --out docs/runs/dungeon-1/live
import { mkdirSync, writeFileSync, appendFileSync, existsSync, readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { registerHooks } from "node:module";
import { loopCampaign } from "../../tests/dm-loop-fixture.mjs";
import { runDmLoopTurn, resumeDmLoopTurn } from "../../src/lib/gameplay/dm-loop/loop.ts";
import { dmModels, dmRequestReservation } from "../../src/lib/model-runtime/dm-models.ts";
import { dmLoopLimits } from "../../src/lib/gameplay/dm-loop/limits.ts";
import { estimateTokens } from "../../src/lib/gameplay/dm-loop/tokens.ts";
import { parseDungeonRecords, baseOf, savePayload } from "../../src/lib/live2d/dungeon/records.ts";
import { dungeonLevelsView } from "../../src/lib/live2d/dungeon/view.ts";
import { dungeonBlock } from "../../src/lib/live2d/dungeon/words.ts";
import { anthropicKey, provenance, scriptAnthropicEndpoint, callProvenance } from "../eval/lib/anthropic-endpoint.mjs";

const hook = registerHooks({ resolve(specifier, context, nextResolve) {
  return specifier === "server-only" ? { url: "data:text/javascript,export%20{}", shortCircuit: true } : nextResolve(specifier, context);
} });
const { createDmModel } = await import("../../src/lib/server/dm/model/index.ts");
hook.deregister();

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const cap = Number(opt("--cap", "1.5"));
const out = opt("--out", "docs/runs/dungeon-1/live");
const ceiling = Number(opt("--ceiling", "6"));
const ledger = opt("--ledger", "docs/runs/dungeon-1/ledger.jsonl");
const priorSpend = existsSync(ledger) ? readFileSync(ledger, "utf8").split("\n").filter(Boolean).reduce((sum, line) => sum + (JSON.parse(line).costUsd ?? 0), 0) : 0;
const PLAYER = [
  "I take the job and go straight up to the old mine. At the adit mouth I light the torch and climb down into the first level, where the miners vanished. I want to explore it carefully, room by room.",
  "We go on along the main passage, slowly, the torch held high. Corwin watches our backs.",
  "We keep going toward whatever lies ahead; if there is a door, I open it.",
  "Into the next room — I look around for anything the miners left.",
];
const turns = Number(opt("--turns", String(PLAYER.length)));
mkdirSync(out, { recursive: true });

const apiKey = anthropicKey();
if (!apiKey) { console.log("not configured: the Anthropic door's key is missing (by name: see scripts/eval/lib/keys.mjs)"); process.exit(2); }
const door = provenance(scriptAnthropicEndpoint());
const selection = { providerId: "anthropic", modelId: "claude-opus-5-5" };
const spec = dmModels[`${selection.providerId}/${selection.modelId}`];
const budget = { cap, hard: ceiling - priorSpend, spent: 0, reserved: 0, open: [], requests: 0, stopped: false };
const fetcher = async (url, init) => {
  const bytes = Buffer.byteLength(String(init?.body ?? ""), "utf8");
  const reservation = dmRequestReservation(spec, bytes, dmLoopLimits.maxOutputTokens);
  if (budget.spent >= budget.cap || budget.spent + budget.reserved + reservation > budget.hard) {
    budget.stopped = true;
    throw Object.assign(new Error("dungeon_live_cap_reached"), { name: "Budget" });
  }
  budget.reserved += reservation; budget.open.push(reservation); budget.requests++;
  try {
    const response = await fetch(url, init);
    if (!response.ok) { budget.reserved -= budget.open.pop() ?? 0; }
    appendFileSync(`${out}/http.jsonl`, JSON.stringify({ at: new Date().toISOString(), status: response.status, requestBytes: bytes, ...callProvenance("anthropic", url) }) + "\n");
    return response;
  } catch (error) { budget.reserved -= budget.open.pop() ?? 0; throw error; }
};
const model = createDmModel(selection, { apiKey, fetcher, maxRetries: 1 });

const c = await loopCampaign();
const rpg = (action, payload = {}) => c.f.one("select public.rpg_dungeon($1,$2,$3,$4::jsonb) result", [c.owner, c.cid, action, JSON.stringify(payload)]).then((row) => row.result);
const usage = [];
const extra = {
  dungeon: async () => baseOf(parseDungeonRecords(await rpg("read"))),
  afterCommit: async (event) => { if (event.dungeon) await rpg("turn.save", savePayload(event.operationId, event.dungeon.before, event.dungeon.after)); },
  observe: (observation) => {
    if (observation.type !== "request_finished") return;
    for (const reservation of budget.open.splice(0)) budget.reserved -= reservation;
    budget.spent += observation.usage.costUsd;
    usage.push(observation.usage);
  },
};
const summary = { stage: "DUNGEON_1 Part 2", model: `${selection.providerId}/${selection.modelId}`, door, cap, ceiling, turns: [] };
for (let index = 0; index < turns && !budget.stopped && budget.spent < budget.cap; index++) {
  const before = usage.length;
  const deps = await c.deps(model, extra);
  const input = await c.input(PLAYER[index]);
  let result;
  try {
    result = await runDmLoopTurn(input, deps);
    for (let n = 0; result.status === "awaiting_confirmation" && n < 6; n++)
      result = await resumeDmLoopTurn({ commandId: randomUUID(), campaignId: c.cid, operationId: input.operationId, timeline: input.timeline, action: "continue", checkId: null }, await c.deps(model, extra));
  } catch (error) { result = { status: "error", message: String(error?.message ?? error).slice(0, 200) }; }
  const row = await c.row(input.operationId).catch(() => null);
  const receipts = row?.checkpoint?.dmLoop?.receipts ?? [];
  const records = parseDungeonRecords(await rpg("read"));
  const here = (await c.state()).publicState.current_location_id;
  const onLevel = records.levels.some((entry) => entry.locationId === here);
  // the level the party stands on, else the last one the DM touched (to see what was laid even if they never stepped on it)
  const level = (records.levels.find((entry) => entry.locationId === here) ?? records.levels.at(-1))?.level ?? null;
  const exploration = level ? records.explorations.find((entry) => entry.locationId === level.locationId)?.exploration ?? null : null;
  const block = onLevel ? dungeonBlock(level, exploration, "en") : "";
  const hereName = (await c.state()).locations.find((row) => row.id === here)?.name ?? null;
  const view = dungeonLevelsView(baseOf(records), here, "en");
  const spent = usage.slice(before);
  const turn = {
    turn: index + 1, player: PLAYER[index], status: result.status, failure: row?.failure ?? null,
    calls: receipts.map((r) => ({ name: r.call.name, action: r.call.name === "dungeon" ? r.call.arguments.action : undefined, ok: r.result.ok, reason: r.result.ok ? undefined : r.result.reason, said: r.call.name === "dungeon" && r.result.ok ? r.result.value.said : undefined })),
    narration: String(row?.narration ?? "").slice(0, 2400),
    level: level ? { name: level.name, depth: level.depth, dial: level.dial, nodes: level.nodes.length, links: level.links.length, laid: level.areas.filter((a) => a.kind === "room").map((a) => a.node), contents: level.contents.length, grid: level.grid } : null,
    view: view.here ? { counts: view.here.counts, foes: view.here.foes.length, doors: view.here.doors.length } : null,
    here: hereName, onLevel, blockTokens: estimateTokens(block), block,
    usage: { requests: spent.length, inputTokens: spent.reduce((s, u) => s + (u.inputTokens ?? 0), 0), outputTokens: spent.reduce((s, u) => s + (u.outputTokens ?? 0), 0),
      cacheReadTokens: spent.reduce((s, u) => s + (u.cacheReadTokens ?? 0), 0), cacheWriteTokens: spent.reduce((s, u) => s + (u.cacheWriteTokens ?? 0) + (u.cacheWrite1hTokens ?? 0), 0),
      costUsd: Number(spent.reduce((s, u) => s + (u.costUsd ?? 0), 0).toFixed(5)) },
  };
  summary.turns.push(turn);
  writeFileSync(`${out}/turn-${index + 1}.json`, JSON.stringify(turn, null, 2));
  if (turn.usage.costUsd > 0) appendFileSync(ledger, JSON.stringify({ at: new Date().toISOString(), part: 2, what: `live DM turn ${index + 1}`, model: summary.model, ...turn.usage }) + "\n");
  console.log(`turn ${index + 1}: ${turn.status}; dungeon calls ${turn.calls.filter((r) => r.name === "dungeon").map((r) => `${r.action}:${r.ok ? "ok" : "refused"}`).join(", ") || "none"}; $${turn.usage.costUsd} (total $${budget.spent.toFixed(4)})`);
}
summary.spentUsd = Number(budget.spent.toFixed(5));
summary.capReached = budget.stopped || budget.spent >= budget.cap;
summary.ceilingLeftBefore = Number(budget.hard.toFixed(5));
writeFileSync(`${out}/summary.json`, JSON.stringify(summary, null, 2));
await c.f.db.close();
console.log(`spent $${summary.spentUsd} of $${cap}${budget.stopped ? " (cap reached)" : ""}`);
