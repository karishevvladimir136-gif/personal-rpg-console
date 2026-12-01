// ENGINE_2D_2 Part 3: the measure tables from the scene checks already run (no call;
// reads docs/runs/engine-2d-2/paint/results.json). Scenes: each feature's distance from
// its place in the sketch, as the check found it (% of the picture; lost = 100). Maps:
// a painted map carries no names, so the check cannot tell two marks of the same kind
// apart; the marks the check found are matched, kind by kind, to the known places so
// the total distance is least (each known place to one found landmark at most), then
// measured the same way. Writes paint/measure.json and paint/measure.md.
import { readFileSync, writeFileSync } from "node:fs";

const DIR = "docs/runs/engine-2d-2/paint";
const results = JSON.parse(readFileSync(`${DIR}/results.json`, "utf8"));
const marks = JSON.parse(readFileSync("docs/runs/engine-2d-2/sketch/marks.json", "utf8"));
const round = (v) => Math.round(v * 10) / 10;
const dist = (a, b) => round(Math.hypot(a.x - b.x, a.y - b.y) * 100);

function permutations(list) {
  if (list.length <= 1) return [list];
  return list.flatMap((item, i) => permutations([...list.slice(0, i), ...list.slice(i + 1)]).map((rest) => [item, ...rest]));
}
/** Map items re-matched within each kind: the assignment of found landmarks to known places with the least total distance. */
function matchMap(id, items) {
  const kinds = new Map();
  for (const mark of marks[id].marks) kinds.set(mark.key, mark.kind);
  const out = [];
  for (const kind of new Set(kinds.values())) {
    const truth = items.filter((row) => kinds.get(row.key) === kind && row.truth);
    const found = truth.filter((row) => row.found?.visible).map((row) => ({ x: row.found.x, y: row.found.y }));
    let best = null;
    // pad with nulls so every known place is assigned a found landmark or nothing
    const slots = [...found, ...Array(Math.max(0, truth.length - found.length)).fill(null)];
    for (const order of permutations(slots.map((_, i) => i))) {
      const pick = truth.map((row, i) => (slots[order[i]] ? dist(slots[order[i]], row.truth) : 100));
      const total = pick.reduce((a, b) => a + b, 0);
      if (!best || total < best.total) best = { total, pick };
    }
    truth.forEach((row, i) => out.push({ key: row.key, kind, displacement: best.pick[i] }));
  }
  return out;
}

const PLACES = ["mine", "village", "road", "inn", "hall"], MAPS = ["region", "town-reach", "town-greywater"];
const summary = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return { max: sorted.length ? sorted[sorted.length - 1] : null, median: sorted.length ? sorted[Math.floor(sorted.length / 2)] : null, lost: values.filter((v) => v === 100).length, n: values.length };
};
const table = {};
for (const [key, check] of Object.entries(results.checks)) {
  const id = check.id;
  const items = MAPS.includes(id) ? matchMap(id, check.items) : check.items.filter((row) => row.displacement !== null).map((row) => ({ key: row.key, displacement: row.displacement }));
  table[key] = { id, ...summary(items.map((row) => row.displacement)), items };
}
writeFileSync(`${DIR}/measure.json`, JSON.stringify(table, null, 1) + "\n");

const cell = (key) => { const row = table[key]; return row ? `${row.max} / ${row.median} / ${row.lost} of ${row.n}` : "—"; };
const lines = [
  "| place | the sketch itself (the check's own error) | FLUX.2 [pro] edit | Nano Banana Pro edit | FLUX.2 [flash] edit, guidance 4 |",
  "|---|---|---|---|---|",
  ...PLACES.map((id) => `| ${id} | ${cell(`sketch-${id}`)} | ${cell(`${id}-flux`)} | ${cell(`${id}-nano`)} | ${id === "mine" ? cell("mine-flash-g4") : "—"} |`),
  ...MAPS.map((id) => `| ${id} (map) | ${cell(`sketch-${id}`)} | ${cell(`${id}-flux`)} | ${cell(`${id}-nano`)} | ${cell(`${id}-flash-g4`)} |`),
  "",
  "Each cell: max / median displacement in % of the picture / features lost, of the features measured.",
  "",
  "| sweep (mine, FLUX.2 [flash] edit) | guidance 1 | guidance 4 | guidance 10 |",
  "|---|---|---|---|",
  `| max / median / lost | ${cell("mine-flash-g1")} | ${cell("mine-flash-g4")} | ${cell("mine-flash-g10")} |`,
];
writeFileSync(`${DIR}/measure.md`, lines.join("\n") + "\n");
console.log(lines.join("\n"));
