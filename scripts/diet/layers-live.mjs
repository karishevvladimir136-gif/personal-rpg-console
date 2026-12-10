// DM_PROMPT_DIET_1 Part C (≤ $7 with the plateau's P6 run): the layer variants L0–L3 on the P6 page, on PLAYTEST_MODEL_1's
// turns 30–39. The playtest is rebuilt on disposable PGlite (rebuild-playtest.mjs: its records laid by a scripted DM up to
// turn 29); then for each turn and each layer, the turn's player line (as the playtest sent it) is played through the
// app's own split runtime with the REAL writer (Opus 5.5 at the owner's pin, high) and a scripted bookkeeper that only
// closes the turn — the layer is the writer's; the bookkeeper's records are not what this measures, and leaving it out
// halves the cost. The turn is then taken back with the app's own rewind, so every layer sees the same state; after the
// four layers the playtest's own turn is laid and the next turn follows.
// Each record goes to <out>/<layer>-t<n>.json in the language measurement's shape (scripts/eval/fix-play-1-score.mjs reads
// it), with the first writer request beside it (<layer>-t<n>.request.json, outside the repo: `--requests <dir>`).
// Money: FIGHT_FEEL_1's door (OpenRouter pinned to Anthropic, `allow_fallbacks: false`, the ledger, the hard ceiling)
// and ANTHROPIC_PROVIDER=openrouter; the key is the process's own environment, read by the app's door by name, never
// here. `--cap` (the ledger's running total) stops before a turn whose projected price would cross it. `--dry` plays a
// stand-in writer ($0).
//   FIGHT_FEEL_1_LEDGER=… FIGHT_FEEL_1_CEILING_USD=… FIGHT_FEEL_1_PART=layers node --import ./scripts/fight/fight-feel-1-door.mjs \
//     --experimental-transform-types scripts/diet/layers-live.mjs --out docs/runs/dm-prompt-diet-1/part-c/layers --requests <dir> --cap 10.1
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { registerHooks } from "node:module";
import path from "node:path";
import { runCampaignTurn, resumeCampaignTurn, LEDGER_OPEN, LEDGER_CLOSE } from "../../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { createScriptedDmModel } from "../../src/lib/gameplay/dm-loop/scripted-model.ts";
import { playtestCampaign, layTurn, layCalls } from "./rebuild-playtest.mjs";
import { sourceOf } from "./plateau-state.mjs";
import { truthOfSource } from "./truth.mjs";

const hook = registerHooks({ resolve(specifier, context, nextResolve) {
  return specifier === "server-only" ? { url: "data:text/javascript,export%20{}", shortCircuit: true } : nextResolve(specifier, context);
} });
const { createDmModel, anthropicRequestBody } = await import("../../src/lib/server/dm/model/index.ts");
hook.deregister();

const args = process.argv.slice(2);
const flag = (name, fallback = null) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const dry = args.includes("--dry");
const out = flag("--out", "docs/runs/dm-prompt-diet-1/part-c/layers");
const requestsDir = flag("--requests", null);
const cap = Number(flag("--cap", "0"));
const page = flag("--page", "P6");
const layers = flag("--layers", "L0,L1,L2,L3").split(",");
const [from, to] = flag("--turns", "30-39").split("-").map(Number);
const order = flag("--order", null)?.split(",").map(Number) ?? null; // the turns in the order to play them (the cap cuts the tail)
const ledger = process.env.FIGHT_FEEL_1_LEDGER ?? null;
if (!dry && (!ledger || !cap)) { console.log("not configured: FIGHT_FEEL_1_LEDGER and --cap"); process.exit(2); }
mkdirSync(out, { recursive: true });
if (requestsDir) mkdirSync(requestsDir, { recursive: true });
const ledgerRows = () => (ledger && existsSync(ledger) ? readFileSync(ledger, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)) : []);
const usd = (rows) => rows.reduce((sum, row) => sum + (row.usd ?? 0), 0);
const words = (text) => String(text ?? "").split(/\s+/).filter(Boolean).length;

const standWriter = () => createScriptedDmModel([{ text: `You do it. (stand-in)\n\n${LEDGER_OPEN}\nnothing\n${LEDGER_CLOSE}`, toolCalls: [] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
const FINISH = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };
const standBookkeeper = () => createScriptedDmModel([1, 2, 3, 4].map(() => ({ text: "", toolCalls: [FINISH] })), { providerId: "anthropic", modelId: "claude-opus-5-5" });
const noCheck = async () => ({ untold: [], undeclared: [], costUsdMicros: 0, error: null });

async function setOptions(c, options) {
  const current = await c.settings.read();
  const base = Object.fromEntries(Object.entries(current.options ?? {}).filter(([key]) => !key.startsWith("diet")));
  await c.settings.save({ expectedRevision: current.revision, runtime: current.runtime, dmTurn: current.dmTurn, depth: current.depth, split: current.split, limits: current.limits, options: { ...base, ...options } });
}
async function takeBack(c, operationId) {
  const saves = await c.f.one("select public.rpg_saves($1,$2,'read','{}'::jsonb) result", [c.owner, c.cid]).then((row) => row.result);
  await c.f.one("select public.rpg_rewind($1,$2,$3::jsonb) result", [c.owner, c.cid, JSON.stringify({ requestId: randomUUID(), campaignId: c.cid,
    timeline: saves.timeline, expectedRevision: saves.runtimeRevision, expectedSavesRevision: saves.revision, operationId, label: "Taken back", note: "layer variant" })]);
}

const started = Date.now();
const { c, known } = await playtestCampaign();
await setOptions(c, { dietPage: page });
const turns = order ?? Array.from({ length: to - from + 1 }, (_, i) => from + i);
const lastNeeded = Math.max(...turns);
const firstNeeded = Math.min(...turns);
for (let n = 1; n < firstNeeded; n++) await layTurn(c, known, n);
console.log(`playtest laid to turn ${firstNeeded - 1} in ${Math.round((Date.now() - started) / 1000)} s; page ${page}`);

const results = [];
let projected = Number(flag("--first", "0.25"));
let stopped = null;
const turnOrder = [...turns].sort((a, b) => a - b);
outer:
for (let n = firstNeeded; n <= lastNeeded; n++) {
  if (turnOrder.includes(n)) {
    for (const layer of layers) {
      const spent = usd(ledgerRows());
      if (!dry && spent + projected > cap) { stopped = `the cap before t${n} ${layer}: $${spent.toFixed(4)} of $${cap}; projected $${projected.toFixed(2)}`; break outer; }
      await setOptions(c, { dietPage: page, dietLayer: layer });
      const settings = await c.settings.read();
      const { sent, mode } = layCalls(c, n, { people: new Set(known.people), places: new Map(known.places), quests: new Set(known.quests) });
      const truth = truthOfSource(await sourceOf(c));
      const dunne = mode === "companion" ? (await c.f.query("select id from public.rpg_entities where campaign_id=$1 and name='Dunne Harrow'", [c.cid]))[0]?.id ?? null : null;
      let firstRequest = null;
      const seen = (inner) => ({ providerId: inner.providerId, modelId: inner.modelId, stream(request) {
        if (!firstRequest) firstRequest = request;
        return inner.stream(request);
      } });
      const depsOf = async () => c.deps(standWriter(), { model: (pin) => seen(dry ? standWriter() : createDmModel(pin)), bookkeeperModel: () => standBookkeeper(), split: settings.split, rollCheck: noCheck });
      const rowsBefore = ledgerRows().length;
      const input = await c.input(sent, dunne ? "companion" : "game", dunne);
      let result, error = null;
      const statuses = [];
      try {
        result = await runCampaignTurn(input, await depsOf());
        statuses.push(result.status);
        for (let k = 0; result.status === "awaiting_confirmation" && k < 6; k++) {
          result = await resumeCampaignTurn({ commandId: randomUUID(), campaignId: c.cid, operationId: input.operationId, timeline: input.timeline, action: "continue", checkId: null }, await depsOf());
          statuses.push(result.status);
        }
      } catch (caught) { error = String(caught?.stack ?? caught).slice(0, 800); }
      const shown = await c.f.runtime(c.cid, "get", { operationId: input.operationId }).catch(() => null);
      const row = await c.row(input.operationId).catch(() => null);
      const dm = row?.checkpoint?.dmLoop ?? {};
      const spentRows = ledgerRows().slice(rowsBefore);
      const narration = shown?.narration ?? row?.narration ?? "";
      const record = { variant: layer, turn: `t${n}`, page, game: `PLAYTEST_MODEL_1 turn ${n}`, input: sent, mode: dunne ? "companion" : "game", dry,
        status: shown?.status ?? result?.status ?? null, statuses, error, narration, words: words(narration), paragraphs: narration.split(/\n+/).filter((line) => line.trim()).length,
        askedCheck: shown?.askedCheck ?? null,
        checks: (shown?.checks ?? []).map((check) => ({ reason: check.reason, actor: check.actorName, total: check.total, dc: check.dc, success: check.success })),
        receipts: (dm.receipts ?? []).map((receipt) => ({ name: receipt.call.name, ok: receipt.result.ok, dm: receipt.result.ok ? receipt.result.summary : receipt.result.reason })),
        truth,
        usage: { requests: spentRows.length, usd: Number(usd(spentRows).toFixed(6)), calls: spentRows.map((r) => ({ model: r.model, usd: r.usd, input: r.usage?.input_tokens ?? 0, cacheRead: r.usage?.cache_read_input_tokens ?? 0,
          cacheWrite: r.usage?.cache_creation_input_tokens ?? 0, output: r.usage?.output_tokens ?? 0 })) } };
      writeFileSync(path.join(out, `${layer}-t${n}.json`), JSON.stringify(record, null, 1) + "\n");
      if (requestsDir && firstRequest) writeFileSync(path.join(requestsDir, `${layer}-t${n}.request.json`), JSON.stringify({ ...anthropicRequestBody("claude-opus-5-5", firstRequest), stream: false }) + "\n");
      results.push({ n, layer, status: record.status, words: record.words, usd: record.usage.usd });
      projected = Math.max(0.12, Math.min(0.6, record.usage.usd * 1.3), projected * 0.5);
      console.log(`t${n} ${layer}: ${record.status}; ${record.words} words; ${record.usage.requests} calls; $${record.usage.usd}${error ? ` ERROR ${error.slice(0, 200)}` : ""}`);
      await takeBack(c, input.operationId);
    }
  }
  if (n < lastNeeded) await layTurn(c, known, n);
}
const summary = { stage: "DM_PROMPT_DIET_1 Part C: layers", page, layers, turns, dry, results, stoppedBy: stopped, spentUsd: Number(usd(ledgerRows()).toFixed(6)), minutes: Math.round((Date.now() - started) / 60000) };
writeFileSync(path.join(out, "summary.json"), JSON.stringify(summary, null, 1) + "\n");
console.log(JSON.stringify({ played: results.length, stoppedBy: stopped, spentUsd: summary.spentUsd }));
await c.f.db.close().catch(() => {});
process.exit(0);
