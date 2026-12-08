// FIX_PLAY_1 Part 3 item 8: score each answer of the language measurement on the stage's five lines — whole sentences in
// speech (no fragment runs), no invented idiom, no dialect contractions, words per turn, a told outcome where there was a
// roll. Lines 4 and 5 come from the record (the committed narration; the card lines: told, told after the retry, or the
// interface line). Lines 1–3: one Haiku pass with the rubric (through the app's door, as the roll check goes), each item
// quoted, so the stage's own reading can check every one. Writes <dir>/scores.json; `--dry` skips the model (lines 4–5).
//   node --import ./scripts/engine/merge-play-2-door.mjs scripts/eval/fix-play-1-score.mjs --dir <dir> [--variants a,b,c,d]
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { anthropicApiKey, anthropicEndpoint } from "../../src/lib/server/anthropic-endpoint.ts";
import { QUOTABLE_MODEL, QUOTABLE_PRICE_PER_MILLION } from "../../src/lib/gameplay/dm-loop/quotable.ts";

const args = process.argv.slice(2);
const flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const dir = flag("--dir") ?? "docs/runs/fix-play-1/language";
const variants = flag("--variants")?.split(",") ?? null;
const dry = args.includes("--dry");

export const RUBRIC = `You check one turn of a role-playing game's narration for three faults in its English. Quote exactly; do not judge anything else.
1. "fragments": lines of SPEECH (inside quotation marks) that are not whole sentences — a sentence with no subject or no verb that a reader must complete («Might keep them off.», «Ties off to a ring.», «Edge is two feet behind you.» with the article dropped, «You done?»). A bare name in address, «Yes.», «No.», «Thank you.» and a question of one or two words that is ordinary English («Which one?») are not faults. Quote each faulty sentence.
2. "idiom": invented idiom — a phrase in speech or narration that no English dictionary holds and that needs a second read («it's my name on the next line»). Ordinary set phrases a dictionary holds («your call», «pass the hat») are not faults. Quote each.
3. "dialect": dialect contractions and period or regional idiom in speech — «I'll not», «half seven», «guv'nor», «there's two ways», «eight foot of water», «you done?», «I'm to answer for it». Quote each.
Answer with JSON only: {"fragments": [...], "idiom": [...], "dialect": [...]}.`;

function parse(text) {
  const found = /\{[\s\S]*\}/u.exec(text ?? "");
  try {
    const value = JSON.parse(found?.[0] ?? "{}");
    const list = (key) => (Array.isArray(value[key]) ? value[key].filter((row) => typeof row === "string" && row.trim()).map((row) => row.trim()) : []);
    return { fragments: list("fragments"), idiom: list("idiom"), dialect: list("dialect") };
  } catch { return null; }
}

async function haiku(narration) {
  const door = anthropicEndpoint();
  const response = await fetch(door.messagesUrl, { method: "POST", headers: door.headers(anthropicApiKey()),
    body: JSON.stringify({ model: door.modelId(QUOTABLE_MODEL), max_tokens: 700, thinking: { type: "disabled" }, output_config: { effort: "low" },
      system: RUBRIC, messages: [{ role: "user", content: `The turn:\n\n${narration}` }] }), signal: AbortSignal.timeout(30_000) });
  const value = await response.json().catch(() => null);
  if (!response.ok || !value) return { error: `HTTP ${response.status}`, usd: 0 };
  const text = (value.content ?? []).filter((block) => block.type === "text").map((block) => block.text).join("\n");
  const usd = ((value.usage?.input_tokens ?? 0) * QUOTABLE_PRICE_PER_MILLION.input + (value.usage?.output_tokens ?? 0) * QUOTABLE_PRICE_PER_MILLION.output) / 1e6;
  return { ...(parse(text) ?? { error: "unparsed" }), usd };
}

/** Line 5: was every roll's outcome told — at once, after the server's ask, or not at all (the interface line)? */
function told(record) {
  if (!record.checks?.length) return "no roll";
  const kinds = (record.diagnostics ?? []).map((row) => row.kind);
  const untold = record.cardLines?.untold?.length ?? 0;
  if (untold) return `untold ×${untold} (interface line)`;
  if (kinds.includes("outcome_retry")) return "told after the retry";
  if (kinds.includes("outcome_asked")) return "told after the ask";
  return "told";
}

const files = readdirSync(dir).filter((name) => /^[a-z]-t[0-9c]+\.json$/u.test(name)).filter((name) => !variants || variants.includes(name[0])).sort();
const scores = [];
for (const name of files) {
  const record = JSON.parse(readFileSync(path.join(dir, name), "utf8"));
  if (!record.narration) { scores.push({ variant: record.variant, turn: record.turn, error: record.error ?? "no narration" }); continue; }
  const model = dry ? null : await haiku(record.narration);
  scores.push({ variant: record.variant, turn: record.turn, words: record.words, told: told(record), haiku: model });
  console.log(JSON.stringify(scores.at(-1)));
}
const previous = (() => { try { return JSON.parse(readFileSync(path.join(dir, "scores.json"), "utf8")); } catch { return []; } })();
const merged = [...previous.filter((row) => !scores.some((own) => own.variant === row.variant && own.turn === row.turn)), ...scores]
  .sort((x, y) => `${x.variant}${x.turn}`.localeCompare(`${y.variant}${y.turn}`));
writeFileSync(path.join(dir, "scores.json"), JSON.stringify(merged, null, 1) + "\n");
console.log(JSON.stringify({ scored: scores.length, usd: scores.reduce((sum, row) => sum + (row.haiku?.usd ?? 0), 0) }));
