// TWO_HANDS_1 Part 5: the walk-through's stopwatch as a table (markdown) and the summary numbers for the report's six
// lines — from steps.json (two-hands-1-walk.mjs play). No network.
//   node scripts/engine/two-hands-1-stopwatch.mjs <walkDir>
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const dir = process.argv[2];
const steps = JSON.parse(readFileSync(path.join(dir, "steps.json"), "utf8"));
const stat = (values) => {
  const list = values.filter((value) => typeof value === "number").sort((a, b) => a - b);
  if (!list.length) return null;
  const mid = list.length % 2 ? list[(list.length - 1) / 2] : (list[list.length / 2 - 1] + list[list.length / 2]) / 2;
  return { n: list.length, median: Number(mid.toFixed(1)), max: Number(list.at(-1).toFixed(1)), min: Number(list[0].toFixed(1)) };
};
const s = (value) => (value === null || value === undefined ? "—" : typeof value === "number" ? value.toFixed(1) : String(value));
const opened = (row) => row.moved;
const rows = steps.map((row) => `| ${row.n} | ${row.verb}${row.clicked ? "" : " (typed)"} | ${row.sentence.replace(/\|/g, "/").slice(0, 70)} | ${row.status} | ${s(row.dmTurnS)} | ${row.walk.join(" → ") || "—"} | ${row.placeAfter ?? "—"}${row.moved ? " (moved)" : ""} | ${row.moved ? (row.openedSheetBeforeClick ?? row.sheetBeforeClick) === true ? "yes" : (row.openedSheetBeforeClick ?? row.sheetBeforeClick) === false ? "no" : "—" : "—"} | ${row.moved ? s(row.sketchFromArrivalS) : "—"} | ${row.moved ? s(row.paintFromArrivalS) : "—"} | ${row.moved ? s(row.paintFromSendS) : "—"} |`);
const moved = steps.filter(opened);
const sheetKnown = moved.filter((row) => (row.openedSheetBeforeClick ?? row.sheetBeforeClick) !== null && (row.openedSheetBeforeClick ?? row.sheetBeforeClick) !== undefined);
const summary = {
  steps: steps.length,
  committed: steps.filter((row) => row.status === "committed").length,
  clicks: steps.filter((row) => row.clicked).length,
  typed: steps.filter((row) => !row.clicked).length,
  moved: moved.length,
  walked: steps.filter((row) => row.walk.includes("walking")).length,
  dmTurn: stat(steps.map((row) => row.dmTurnS)),
  sketchFromArrival: stat(moved.map((row) => row.sketchFromArrivalS)),
  paintFromArrival: stat(moved.map((row) => row.paintFromArrivalS)),
  paintFromSend: stat(moved.map((row) => row.paintFromSendS)),
  sheetBeforeClick: { yes: sheetKnown.filter((row) => (row.openedSheetBeforeClick ?? row.sheetBeforeClick) === true).length, of: moved.length },
};
const table = [
  "| step | verb | sentence | turn | DM turn s | walk | place after | sheet before the click | sketch s after arrival | painting s after arrival | painting s after send |",
  "|---|---|---|---|---|---|---|---|---|---|---|",
  ...rows,
].join("\n");
writeFileSync(path.join(dir, "stopwatch.md"), `# TWO_HANDS_1 — the walk-through's stopwatch\n\n${table}\n\n\`\`\`json\n${JSON.stringify(summary, null, 1)}\n\`\`\`\n`);
console.log(JSON.stringify(summary, null, 1));
