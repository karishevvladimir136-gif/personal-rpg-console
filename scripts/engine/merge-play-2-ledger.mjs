// MERGE_PLAY_2 (from two-hands-1-ledger.mjs): the stage's ledger — every paid call the one paying server process made, as its door preload
// (merge-play-2-door.mjs) wrote them, one line each; totals by door, endpoint, model and part. No key, no network.
//   node scripts/engine/merge-play-2-ledger.mjs <ledger.jsonl> <out.json> <part-boundaries.json>
import { readFileSync, writeFileSync } from "node:fs";

const [source, out, partsFile] = process.argv.slice(2);
const rows = readFileSync(source, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line));
const parts = JSON.parse(readFileSync(partsFile, "utf8")); // [{ part, from, to, what }]
const partOf = (at) => parts.find((row) => at >= row.from && at < row.to)?.part ?? "other";
const sum = (list) => Number(list.reduce((total, row) => total + (row.usd ?? 0), 0).toFixed(6));
const group = (key) => Object.fromEntries([...new Set(rows.map(key))].map((value) => [value, { calls: rows.filter((row) => key(row) === value && !row.refused).length, usd: sum(rows.filter((row) => key(row) === value)) }]));
const ledger = {
  stage: "MERGE_PLAY_2",
  ceilingUsd: 10, guardUsd: 8,
  doors: "OpenRouter messages pinned to Anthropic (provider.order [anthropic], allow_fallbacks false), fal queue submits and the OpenAI image door (gpt-image-2.5-sunburst), from the one sandbox server process; prices: OpenRouter usage at list unless OpenRouter names a cost, fal at list, OpenAI from the reply's usage × OPENAI_IMAGE_PRICE",
  totalUsd: sum(rows),
  calls: rows.filter((row) => !row.refused).length,
  refused: rows.filter((row) => row.refused).length,
  stops: rows.filter((row) => row.stop).length,
  byDoor: group((row) => row.door),
  byEndpoint: group((row) => row.endpoint ?? ""),
  byModel: group((row) => row.model ?? row.endpoint ?? ""),
  byPart: Object.fromEntries(parts.map((row) => [row.part, { what: row.what, usd: sum(rows.filter((line) => partOf(line.at) === row.part)), calls: rows.filter((line) => partOf(line.at) === row.part).length }])),
  lines: rows.map((row, index) => ({ n: index + 1, part: partOf(row.at), ...row })),
};
writeFileSync(out, JSON.stringify(ledger, null, 1) + "\n");
console.log(JSON.stringify({ totalUsd: ledger.totalUsd, calls: ledger.calls, refused: ledger.refused, byPart: ledger.byPart }, null, 1));
