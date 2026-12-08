// MERGE_ROUND_1 item 15a: the instruction mass of each language variant — the system blocks before the story
// (the tool definitions, layer-1 and the campaign block; the story begins with «Recent scenes»), measured, not
// estimated. Each variant's first DM request (a `--requests` dump of scripts/eval/fix-play-1-language.mjs) is sent to
// Haiku with `max_tokens: 1` through the app's door (OpenRouter pinned, merge-play-2-door.mjs) and the reply's
// usage.input_tokens is read: (tools + layer-1 + campaign + «.») − («.»), and (layer-1 + «.») − («.»). `--check
// <dump>` also counts a whole first request, to compare with the Opus call's own usage in the ledger (the tokenizers).
//   node --import ./scripts/engine/merge-play-2-door.mjs scripts/eval/merge-round-1-mass.mjs --out <file.json> a=<dump> b=<dump> … [--check <dump>]
import { readFileSync, writeFileSync } from "node:fs";
import { anthropicApiKey, anthropicEndpoint } from "../../src/lib/server/anthropic-endpoint.ts";

const args = process.argv.slice(2);
const flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const out = flag("--out");
const check = flag("--check");
const variants = args.filter((arg) => /^[a-z][a-z0-9]{0,3}=/u.test(arg)).map((arg) => { const at = arg.indexOf("="); return { id: arg.slice(0, at), file: arg.slice(at + 1) }; });
const HAIKU = "claude-haiku-5-5";

/** The input tokens Haiku counts for this body (system blocks without cache marks, tools, the messages). */
async function count({ system = [], tools = [], messages = [{ role: "user", content: "." }] }) {
  const door = anthropicEndpoint();
  const plain = (block) => Object.fromEntries(Object.entries(block).filter(([key]) => key !== "cache_control"));
  const body = { model: door.modelId(HAIKU), max_tokens: 1, thinking: { type: "disabled" }, output_config: { effort: "low" }, messages };
  if (system.length) body.system = system.map(plain);
  if (tools.length) body.tools = tools.map(plain);
  const response = await fetch(door.messagesUrl, { method: "POST", headers: door.headers(anthropicApiKey()), body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
  const value = await response.json().catch(() => null);
  if (!response.ok || !value?.usage) throw new Error(`count failed: HTTP ${response.status}`);
  return (value.usage.input_tokens ?? 0) + (value.usage.cache_creation_input_tokens ?? 0) + (value.usage.cache_read_input_tokens ?? 0);
}

const baseline = await count({});
const rows = [];
for (const { id, file } of variants) {
  const request = JSON.parse(readFileSync(file, "utf8"));
  const [layer, campaign] = request.system;
  if (!/^Campaign: /u.test(campaign?.text ?? "")) throw new Error(`${file}: the second system block is not the campaign block`);
  const mass = (await count({ system: [layer, campaign], tools: request.tools })) - baseline;
  const layerOne = (await count({ system: [layer] })) - baseline;
  rows.push({ variant: id, dump: file.split("/").slice(-2).join("/"), massTokens: mass, layerOneTokens: layerOne, toolsAndCampaignTokens: mass - layerOne,
    chars: { layerOne: layer.text.length, campaign: campaign.text.length, tools: JSON.stringify(request.tools).length } });
  console.log(JSON.stringify(rows.at(-1)));
}
let whole = null;
if (check) {
  const request = JSON.parse(readFileSync(check, "utf8"));
  whole = { dump: check.split("/").slice(-2).join("/"), haikuTokens: await count({ system: request.system, tools: request.tools, messages: request.messages }) };
  console.log(JSON.stringify(whole));
}
const result = { measured: new Date().toISOString(), by: `${HAIKU} usage.input_tokens, max_tokens 1, minus the baseline of «.» alone (${baseline} tokens)`, baseline, rows, whole };
if (out) writeFileSync(out, JSON.stringify(result, null, 1) + "\n");
