// An opt-in, bounded test of a single foreground DM with a disposable database.
import { randomUUID } from "node:crypto";
import { registerHooks } from "node:module";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { mkdirSync, writeFileSync, renameSync, existsSync } from "node:fs";
import { askAnswerLine } from "../../src/lib/gameplay/asked-check.ts";
import { resumeDmLoopTurn, runDmLoopTurn } from "../../src/lib/gameplay/dm-loop/loop.ts";
import { createScriptedDmModel } from "../../src/lib/gameplay/dm-loop/scripted-model.ts";
import { pinDmLoopModel } from "../../src/lib/production/dm-loop-pin.ts";
import { turnProfile, turnSelection } from "../../src/lib/production/compact-astra.ts";
import { openRouterChatEndpoint } from "../../src/lib/server/anthropic-endpoint.ts";
import { meter, meteredModel, checkPrice, route, endpoint } from "./play-9-meter.mjs";
import { openTable } from "./play-9-store.mjs";
import { example, nextLine } from "./play-9-player.mjs";

const hook = registerHooks({ resolve(specifier, context, next) {
  return specifier === "server-only" ? { url: "data:text/javascript,export%20{}", shortCircuit: true } : next(specifier, context);
} });
const { createDmModel } = await import("../../src/lib/server/dm/model/index.ts");
hook.deregister();
const live = process.argv[2] === "--live";
const mode = live ? "live" : "offline";
const key = openRouterChatEndpoint().apiKey.trim();
const limit = Number(process.env.PLAY9_LIMIT_USD);
const target = Number(process.argv[3]);
const valid = x => Number.isSafeInteger(x) && x >= 1 && x <= 180;
if ((!live && process.argv[2] !== "--dry") || !valid(target) || process.argv.length !== 4 ||
    !!key !== live || process.env.RPG_DM_FAKE_MODEL === "1" ||
    (live && (process.env.PLAY9_ROUTE !== route || !Number.isFinite(limit) || limit <= 0 || limit > 60)))
  throw Error("Pass --dry N without credentials or use the documented single paid run settings");
const dir = join("artifacts", "play9", mode);
mkdirSync(dir, { recursive: true, mode: 0o700 });
const out = (tag, value) => {
  const line = "PLAY9_" + tag + " " + JSON.stringify(value);
  if (key && line.includes(key)) throw Error("redaction");
  console.log(line);
};
function exportData(name, value) {
  const json = JSON.stringify(value);
  if (key && json.includes(key)) throw Error("redaction");
  const path = join(dir, name + ".json");
  writeFileSync(path + ".new", json, { mode: 0o600 });
  renameSync(path + ".new", path);
  const parts = gzipSync(json).toString("base64").match(/.{1,4200}/g);
  parts.forEach((data, i) => out("PACK", { name, i, total: parts.length, data }));
}
if (live) {
  const res = await fetch(new URL("../models", endpoint), { redirect: "error", signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw Error("price check failed");
  checkPrice((await res.json()).data.find(item => item.id === route));
}
const table = await openTable({ dir, example });
const { c } = table;
const progress = table.progress ?? { history: [], pending: null, roll: null, decision: 0, calls: 0, mode, audits: [] };
const { history, audits } = progress;
let turn = history.length + 1;
const meterPath = join(dir, "charges.jsonl");
const ledger = meter(meterPath, live ? limit : 1, () => turn, row => out("BILL", row));
if (progress.mode !== mode || progress.calls !== ledger.totals().calls || ledger.reason() ||
    (live && !!process.env.PLAY9_RESTORE !== table.resumed) || (live && table.resumed && !existsSync(meterPath)))
  throw Error("restore requires matching table and meter");
const current = await c.settings.read();
const pin = async claim => turnProfile(await pinDmLoopModel(c.profileRpc, {
  ownerId: c.owner, campaignId: c.cid, operationId: claim.lease.operationId, timeline: await c.f.fence(c.cid),
}, async () => ({ policy: null, dmTurn: turnSelection(current, true) })), current, false);
const adapter = live && meteredModel(options => createDmModel({ providerId: "openai", modelId: "gpt-6.3-astra" }, options, true), key, ledger);
const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], playerMoment: false, spotlight: [] } };
const offline = () => createScriptedDmModel([{ text: "Проверка сохранения " + turn + ".", toolCalls: [finish] }]);
const checkpoint = async () => {
  progress.calls = ledger.totals().calls;
  await table.checkpoint(progress);
};
function publicCampaign(status) {
  return { mode, target, title: example.world.title, opening: example.narration,
    decisions: progress.decision, status, history, totals: ledger.totals() };
}
const resume = async (input, action, deps) => resumeDmLoopTurn({
  commandId: randomUUID(), campaignId: c.cid, operationId: input.operationId,
  timeline: input.timeline, action, checkId: null,
}, deps);
async function play() {
  const roll = !!progress.roll;
  const n = progress.decision + (roll ? 0 : 1);
  const input = progress.pending ?? await c.input(progress.roll ?? nextLine(n, history.filter(row => !row.roll)
    .map(({ n, input, text }) => ({ n, input, text }))));
  const started = Date.now(), startLive = c.live.length;
  const deps = await c.deps(adapter || offline(), { pin });
  let result;
  if (progress.pending) {
    const old = await c.row(input.operationId);
    if (process.env.PLAY9_RESTORE !== "retry" || !old.retryable) return "review";
    result = await resume(input, "retry", deps);
  } else {
    progress.pending = input;
    result = await runDmLoopTurn(input, deps);
  }
  for (let count = 0; count < 8 && result.status === "awaiting_confirmation"; count++)
    result = await resume(input, "continue", deps);
  const duration = Date.now() - started;
  const record = await c.row(input.operationId);
  const loop = record?.checkpoint?.dmLoop;
  if (result.status !== "committed" || !loop) {
    const diag = loop?.diagnostics?.filter(x => x.kind === "provider_error").at(-1);
    out("STOP", { turn, n, status: result.status, retryable: record?.retryable,
      failure: typeof record?.failure === "string" ? record.failure.slice(0,60) : record?.failure?.kind,
      http: diag?.httpStatus, kind: diag?.errorKind, detail: diag?.message?.startsWith("OpenRouter Astra: ") ? diag.message : undefined,
      receipts: loop?.receipts?.map(r => [r.call.name, r.result.ok]), meter: ledger.reason() });
    return ledger.reason() || "review";
  }
  if (!loop.pin.compactSingle || loop.pin.modelId !== "gpt-6.3-astra" || loop.pin.effort !== "low")
    throw Error("wrong identity");
  const world = await c.state();
  const stream = c.live.slice(startLive).filter(e => e.type === "text").map(e => e.text).join("").trim();
  const text = record.narration.trim();
  const charges = ledger.records.filter(row => row.turn === turn);
  const sum = name => charges.reduce((total, r) => total + r[name], 0);
  const cost = sum("charge") / 1e9;
  const loc = world.locations.find(r => r.id === world.publicState.current_location_id);
  const receipt = loop.receipts.map(r => ({ name: r.call.name, ok: r.result.ok,
    args: r.call.arguments, reason: r.result.ok ? undefined : r.result.reason }));
  const audit = { turn, n, streamMatch: text === stream, returnedMatch: text === result.narration.trim(),
    receipt, pin: loop.pin.modelId, minute: world.runtime.world_minutes, items: world.items.map(i => ({
      name: i.name, owner: world.entities.find(e => e.id === i.owner_entity_id)?.name, quantity: i.quantity })),
    quests: world.quests.map(q => [q.title,q.status]), encounters: world.encounters.map(e => e.status),
    acceptedChecks: record.checkpoint.checks?.map(check => [check.kind,check.success,check.visibility]),
    dm: (n <= 5 || n % 10 === 0 || n === target) ? world.dmState : undefined,
    stored: loop.usage.map(u => [u.providerCostUsd, u.latencyMs, u.firstWordMs]) };
  audits.push(audit);
  const entry = { n, turn, input: input.input, text, roll, minute: world.runtime.world_minutes, location: loc?.name ?? example.location,
    cost: live ? cost : null, ms: duration, first: loop.usage.find(u => u.firstWordMs != null)?.firstWordMs ?? null,
    requests: charges.length, read: sum("read"), tokens: sum("input"), actions: receipt.filter(r => r.ok).map(r => r.name) };
  history.push(entry);
  progress.decision = n;
  progress.roll = result.askedCheck ? askAnswerLine(result.askedCheck) : null;
  progress.pending = null;
  out("TURN", { n, turn, roll, words: text.split(/\s+/u).length, ms: duration, minute: entry.minute,
    rejects: receipt.filter(r => !r.ok).length, ...ledger.totals() });
  if (live && (ledger.reason() || !charges.length || loop.usage.length !== charges.length ||
      loop.usage.some((u,i) => Math.round(u.providerCostUsd * 1e9) !== charges[i].charge || !Number.isFinite(u.providerCostUsd)) ||
      Math.abs(result.stats.costUsd - cost) > 0.000001 || !audit.returnedMatch)) return "reconciliation";
  return null;
}
let status = "running";
try {
  if (!table.resumed) await checkpoint();
  while (progress.decision < target || progress.roll) {
    if (turn > 200) { status = "turn-limit"; break; }
    const reason = await play();
    if (turn % 10 === 0 || reason || turn === 1) await checkpoint();
    if (reason) { status = reason; break; }
    turn++;
  }
  if (status === "running") status = "complete";
  await checkpoint();
} catch (e) {
  status = "interrupted";
  if (!live) console.error(e);
  else out("ERROR", { type: e?.name, frame: String(e?.stack).split("\n").find(l => /play-9\S+\.mjs:\d+/.test(l))?.slice(-124) });
} finally {
  await table.close();
  exportData("campaign", publicCampaign(status));
  exportData("audit", { mode, audits, billing: ledger.records });
  out("SUMMARY", { mode, status, target, decisions: progress.decision, turns: history.length, ...ledger.totals() });
  if (status !== "complete") process.exitCode = 1;
}
