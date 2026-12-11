// DM_PROMPT_DIET_1 Part C ($0, then Haiku's count for cents): the mass of each page variant P0–P6 on the same state.
// The plateau stand (plateau-state.mjs) is built once; for each variant the campaign's DM options are set as the app
// stores them, the first plateau line is played through the app's own split runtime with capturing stand-ins, and the
// writer's and the bookkeeper's first requests are dumped as the provider gets them (anthropicRequestBody). The turn is
// then taken back with the app's own rewind, so every variant sees the same state. The same for PLAYTEST_MODEL_1's turn
// 39 (and 30) on the rebuilt playtest (rebuild-playtest.mjs). Writes <out>/masses.json: per variant and role the system
// blocks (the app's estimate and the cache mark), the tools, and the page check — which of the truth file's facts
// stand on the writer's page.
// `--count` (the paying process only: the door preload, OpenRouter pinned) sends each dumped request to Haiku with
// `max_tokens: 1` and reads usage.input_tokens — MERGE_ROUND_1 showed Haiku's count of a request equals Opus's own.
//   node --experimental-transform-types --no-warnings scripts/diet/page-masses.mjs --out <dir> [--playtest 30,39]
//   node --import ./scripts/fight/fight-feel-1-door.mjs --experimental-transform-types scripts/diet/page-masses.mjs --out <dir> --count-only
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { registerHooks } from "node:module";
import path from "node:path";
import { runCampaignTurn, LEDGER_OPEN, LEDGER_CLOSE } from "../../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { createScriptedDmModel } from "../../src/lib/gameplay/dm-loop/scripted-model.ts";
import { estimateTokens } from "../../src/lib/gameplay/dm-loop/tokens.ts";
import { plateauCampaign, plateauTruth } from "./plateau-state.mjs";

const hook = registerHooks({ resolve(specifier, context, nextResolve) {
  return specifier === "server-only" ? { url: "data:text/javascript,export%20{}", shortCircuit: true } : nextResolve(specifier, context);
} });
const { anthropicRequestBody } = await import("../../src/lib/server/dm/model/index.ts");
const { anthropicApiKey, anthropicEndpoint } = await import("../../src/lib/server/anthropic-endpoint.ts");
hook.deregister();

const args = process.argv.slice(2);
const flag = (name, fallback = null) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const out = flag("--out", "docs/runs/dm-prompt-diet-1/part-c/masses");
const countOnly = args.includes("--count-only");
const playtestTurns = (flag("--playtest", "30,39") ?? "").split(",").filter(Boolean).map(Number);
const dumps = path.join(out, "requests");
mkdirSync(dumps, { recursive: true });

/** The variants: the page (the flags it turns on) and P6 without handles, for the handles' saving. */
export const VARIANTS = [
  { id: "P0", options: { dietPage: "P0" } },
  { id: "P1", options: { dietPage: "P1" } },
  { id: "P2", options: { dietPage: "P2" } },
  { id: "P3", options: { dietPage: "P3" } },
  { id: "P4", options: { dietPage: "P4" } },
  { id: "P5", options: { dietPage: "P5" } },
  { id: "P6", options: { dietPage: "P6" } },
  { id: "P6-nohandles", options: { dietPage: "P6", dietHandles: false } },
];

const HAIKU = "claude-haiku-5-5";
async function count({ system = [], tools = [], messages = [{ role: "user", content: "." }] }) {
  const door = anthropicEndpoint();
  const plain = (block) => Object.fromEntries(Object.entries(block).filter(([key]) => key !== "cache_control"));
  const body = { model: door.modelId(HAIKU), max_tokens: 1, thinking: { type: "disabled" }, messages };
  if (system.length) body.system = system.map(plain);
  if (tools.length) body.tools = tools.map(plain);
  const response = await fetch(door.messagesUrl, { method: "POST", headers: door.headers(anthropicApiKey()), body: JSON.stringify(body), signal: AbortSignal.timeout(120_000) });
  const value = await response.json().catch(() => null);
  if (!response.ok || !value?.usage) throw new Error(`count failed: HTTP ${response.status} ${JSON.stringify(value?.error ?? null).slice(0, 300)}`);
  return (value.usage.input_tokens ?? 0) + (value.usage.cache_creation_input_tokens ?? 0) + (value.usage.cache_read_input_tokens ?? 0);
}
/** Messages without the cache marks (Haiku counts the same text). */
const plainMessages = (messages) => messages.map((m) => ({ ...m, content: Array.isArray(m.content) ? m.content.map((part) => Object.fromEntries(Object.entries(part).filter(([key]) => key !== "cache_control"))) : m.content }));

if (countOnly) {
  const result = JSON.parse(readFileSync(path.join(out, "masses.json"), "utf8"));
  const baseline = await count({});
  // `--count-variants P0,P6`: only those rows (the Haiku count of every row is not needed for the report)
  const countVariants = flag("--count-variants", null)?.split(",") ?? null;
  for (const row of result.rows) for (const role of ["writer", "bookkeeper"]) {
    if (countVariants && !countVariants.includes(row.variant)) continue;
    const dump = row[role]?.dump;
    if (!dump) continue;
    const body = JSON.parse(readFileSync(path.join(out, dump), "utf8"));
    const whole = await count({ system: body.system, tools: body.tools ?? [], messages: plainMessages(body.messages) });
    const tools = body.tools?.length ? (await count({ tools: body.tools })) - baseline : 0;
    row[role].real = { whole, tools, systemAndMessages: whole - tools };
    // block by block on P0 and P6 (the page's anatomy)
    if (["P0", "P6"].includes(row.variant)) {
      row[role].real.blocks = [];
      for (const block of body.system) row[role].real.blocks.push((await count({ system: [block] })) - baseline);
    }
    console.log(JSON.stringify({ at: row.at, variant: row.variant, role, real: row[role].real }));
  }
  result.counted = { at: new Date().toISOString(), by: `${HAIKU} usage.input_tokens, max_tokens 1; a block's count is minus the baseline of «.» alone (${baseline})`, baseline };
  writeFileSync(path.join(out, "masses.json"), JSON.stringify(result, null, 1) + "\n");
  process.exit(0);
}

// ---- the $0 part: dumps on the same state, taken back after each ----
const standWriter = () => createScriptedDmModel([{ text: `You walk on.\n\n${LEDGER_OPEN}\nnothing\n${LEDGER_CLOSE}`, toolCalls: [] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
const standBookkeeper = () => createScriptedDmModel([{ text: "", toolCalls: [{ name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } }] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });

async function setOptions(c, options) {
  const current = await c.settings.read();
  const base = Object.fromEntries(Object.entries(current.options ?? {}).filter(([key]) => !key.startsWith("diet")));
  await c.settings.save({ expectedRevision: current.revision, runtime: current.runtime, dmTurn: current.dmTurn, depth: current.depth, split: current.split, limits: current.limits, options: { ...base, ...options } });
}
async function takeBack(c, operationId) {
  const saves = await c.f.one("select public.rpg_saves($1,$2,'read','{}'::jsonb) result", [c.owner, c.cid]).then((row) => row.result);
  await c.f.one("select public.rpg_rewind($1,$2,$3::jsonb) result", [c.owner, c.cid, JSON.stringify({ requestId: randomUUID(), campaignId: c.cid,
    timeline: saves.timeline, expectedRevision: saves.runtimeRevision, expectedSavesRevision: saves.revision, operationId, label: "Taken back", note: "page mass" })]);
}
/** One block's anatomy: the app's estimate, the cache mark, the first words. */
const blocksOf = (request) => request.system.map((block) => ({ tokens: estimateTokens(block.text), chars: block.text.length, cache: block.cache ? block.ttl ?? "5m" : null, head: block.text.slice(0, 48).replace(/\s+/g, " ") }));
function dumpOf(at, variant, role, request) {
  const file = `requests/${at}-${variant}-${role}.json`;
  writeFileSync(path.join(out, file), JSON.stringify({ ...anthropicRequestBody("claude-opus-5-5", request), stream: false }) + "\n");
  return file;
}
const summaryOf = (at, variant, role, request) => request ? { dump: dumpOf(at, variant, role, request), estimate: { system: request.system.reduce((s, b) => s + estimateTokens(b.text), 0), messages: estimateTokens(JSON.stringify(request.messages)), tools: estimateTokens(JSON.stringify(request.toolset?.anthropic ?? [])) },
  tools: (request.toolset?.anthropic ?? []).map((tool) => tool.name), blocks: blocksOf(request) } : null;

/** Which facts of the truth file stand on the writer's page (the page check; the narration's last column is Haiku's). */
function pageCheck(truth, text) {
  const has = (needle) => text.includes(needle);
  const rows = [];
  rows.push({ fact: `now: ${truth.now.worldDay}`, on: /day 23, 09:00|day 23 09:00|День 23/.test(text) });
  rows.push({ fact: `place: ${truth.now.place}`, on: has(truth.now.place) });
  for (const name of truth.party.present) rows.push({ fact: `present: ${name}`, on: has(name) });
  for (const [who, coins] of Object.entries(truth.purse)) rows.push({ fact: `purse: ${who} ${JSON.stringify(coins)}`, on: Object.values(coins).every((n) => has(String(n))) && has(who) });
  for (const d of truth.deadlines) rows.push({ fact: `due: ${d.title} at ${d.at}`, on: has(d.title) && (has(`day ${d.day}`) || has(`Day ${d.day}`)) });
  for (const p of truth.promises) rows.push({ fact: `promise: ${p.title}${p.to ? ` to ${p.to}` : ""}`, on: has(p.title) });
  for (const f of truth.fronts) rows.push({ fact: `front: ${f.threat.slice(0, 40)}`, on: has(f.threat.slice(0, 30)) });
  return { on: rows.filter((r) => r.on).length, of: rows.length, missing: rows.filter((r) => !r.on).map((r) => r.fact) };
}

const save = () => writeFileSync(path.join(out, "masses.json"), JSON.stringify(result, null, 1) + "\n");
const result = { stage: "DM_PROMPT_DIET_1 Part C: page masses", made: new Date().toISOString(), method: "the same state for every variant: one dry turn through the app's split runtime with capturing stand-ins, then taken back with rpg_rewind", rows: [] };
// the plateau
{
  const started = Date.now();
  const built = await plateauCampaign();
  const { c, hooks } = built;
  const truth = await plateauTruth(c, built.others);
  console.log(`plateau built in ${Math.round((Date.now() - started) / 1000)} s`);
  const line = "We go east along the drift toward the bend, slowly, Edda checking the props as we pass.";
  for (const variant of [...VARIANTS, { id: "P0-again", options: { dietPage: "P0" } }]) {
    await setOptions(c, variant.options);
    const settings = await c.settings.read();
    const requests = { writer: null, bookkeeper: null };
    const capture = (phase, inner) => ({ providerId: inner.providerId, modelId: inner.modelId, stream(request) { if (!requests[phase]) requests[phase] = request; return inner.stream(request); } });
    const deps = await c.deps(standWriter(), { ...hooks.extra, model: () => capture("writer", standWriter()), bookkeeperModel: () => capture("bookkeeper", standBookkeeper()), split: settings.split });
    const input = await c.input(line);
    const turn = await runCampaignTurn(input, deps);
    const writerText = requests.writer ? requests.writer.system.map((b) => b.text).join("\n\n") : "";
    result.rows.push({ at: "plateau-t1", variant: variant.id, status: turn.status, writer: summaryOf("plateau-t1", variant.id, "writer", requests.writer), bookkeeper: summaryOf("plateau-t1", variant.id, "bookkeeper", requests.bookkeeper),
      pageCheck: pageCheck(truth, writerText), uuidsOnWriterPage: (writerText.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g) ?? []).length });
    await takeBack(c, input.operationId);
    save();
    const row = result.rows.at(-1);
    console.log(`${variant.id}: ${turn.status}; writer est ${row.writer?.estimate.system}+${row.writer?.estimate.messages} (${row.writer?.tools.length} tools); bookkeeper est ${row.bookkeeper?.estimate.system}+${row.bookkeeper?.estimate.messages} (${row.bookkeeper?.tools.length} tools); page ${row.pageCheck.on}/${row.pageCheck.of}`);
  }
  await c.f.db.close().catch(() => {});
}
// the playtest's turns
if (playtestTurns.length) {
  const { playtestCampaign, layTurn, measureTurn } = await import("./rebuild-playtest.mjs");
  const started = Date.now();
  let { c, known } = await playtestCampaign();
  // a refused take-back (the rewind's own rules) rebuilds the playtest to turn n-1: the next variant sees the same state
  const rebuild = async (upTo) => { await c.f.db.close().catch(() => {}); ({ c, known } = await playtestCampaign()); for (let k = 1; k <= upTo; k++) await layTurn(c, known, k); };
  const last = Math.max(...playtestTurns);
  for (let n = 1; n <= last; n++) {
    if (playtestTurns.includes(n)) {
      for (const variant of VARIANTS) {
        await setOptions(c, variant.options);
        const copy = { people: new Set(known.people), places: new Map(known.places), quests: new Set(known.quests) };
        const measured = await measureTurn(c, copy, n);
        result.rows.push({ at: `playtest-t${n}`, variant: variant.id, status: measured.status, writer: summaryOf(`playtest-t${n}`, variant.id, "writer", measured.requests.writer),
          bookkeeper: summaryOf(`playtest-t${n}`, variant.id, "bookkeeper", measured.requests.bookkeeper) });
        save();
        try { await takeBack(c, measured.operationId); }
        catch (error) { console.log(`take-back refused at t${n} ${variant.id} (${String(error.message)}): rebuilding to turn ${n - 1}`); await rebuild(n - 1); }
        const row = result.rows.at(-1);
        console.log(`playtest t${n} ${variant.id}: ${measured.status}; writer est ${row.writer?.estimate.system}+${row.writer?.estimate.messages}; bookkeeper est ${row.bookkeeper?.estimate.system}+${row.bookkeeper?.estimate.messages}`);
      }
      await setOptions(c, { dietPage: "P0" });
    }
    if (n < last) await layTurn(c, known, n);
  }
  console.log(`playtest done in ${Math.round((Date.now() - started) / 1000)} s`);
  await c.f.db.close().catch(() => {});
}
writeFileSync(path.join(out, "masses.json"), JSON.stringify(result, null, 1) + "\n");
console.log(`wrote ${path.join(out, "masses.json")}`);
