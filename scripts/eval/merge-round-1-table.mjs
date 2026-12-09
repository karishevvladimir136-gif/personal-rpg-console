// MERGE_ROUND_1 Part 3: the table (eight lines + the form score × four turns, the instruction mass per variant) and the
// readability-against-mass plot, from the records, the Haiku pass (scores.json), the own reading (own-reading.json)
// and the measured mass (mass.json). $0 — it only reads files. Writes <dir>/table.md and <dir>/readability-vs-mass.svg.
//   node scripts/eval/merge-round-1-table.mjs [--dir docs/runs/merge-round-1]
// MERGE_ROUND_2 Part 3: `--extra docs/runs/merge-round-2` adds that run's rows (its language/*.json records and
// scores.json, own-reading.json and mass.json, read first) and the variant (ea), and writes the table and the plot there.
//   node scripts/eval/merge-round-1-table.mjs --extra docs/runs/merge-round-2
// PLAY_4_LANDING_1 Part 4: `--extra` may be given again — a later run's rows (here ea t5 and tc, docs/runs/play-4-landing-1)
// are read before the earlier runs', and the table and the plot are still written in the first `--extra`.
//   node scripts/eval/merge-round-1-table.mjs --extra docs/runs/merge-round-2 --extra docs/runs/play-4-landing-1
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const dir = args.includes("--dir") ? args[args.indexOf("--dir") + 1] : "docs/runs/merge-round-1";
const extras = args.flatMap((arg, i) => (arg === "--extra" && args[i + 1] ? [args[i + 1]] : []));
const extra = extras[0] ?? null;
// the latest run first: its rows stand before the earlier runs' rows for the same variant and turn
const latest = [...extras].reverse();
const read = (file) => JSON.parse(readFileSync(path.join(dir, file), "utf8"));
const readIn = (folder, file) => JSON.parse(readFileSync(path.join(folder, file), "utf8"));
const scores = [...latest.flatMap((folder) => readIn(folder, "language/scores.json")), ...read("language/scores.json")];
const own = Object.assign({}, read("own-reading.json").rows, ...extras.map((folder) => readIn(folder, "own-reading.json").rows));
const mass = read("mass.json");
const massOf = Object.fromEntries([...mass.rows, ...extras.flatMap((folder) => readIn(folder, "mass.json").rows)].map((row) => [row.variant, row]));
const outDir = extra ?? dir;

const VARIANTS = [
  { id: "a", name: "a", what: "the layer as on play-2b", mass: ["a"] },
  { id: "b", name: "b", what: "the voice layer off", mass: ["b"] },
  { id: "bp", name: "b′", what: "the voice layer off and speech dropped from the Character Model", mass: ["bp"] },
  { id: "c", name: "c", what: "amendment 14-cont removed (voice on)", mass: ["c"] },
  { id: "d", name: "d", what: "the layer as amended in FIX_PLAY_1 item 9", mass: ["d0", "d0", "d", "d"] },
  { id: "e", name: "e", what: "the lean layer: ≈ 60 words of ours in place of the register and voice blocks", mass: ["e"] },
  { id: "f", name: "f", what: "the competitor's instruction verbatim in place of the register and voice blocks", mass: ["f"] },
  ...(extra ? [{ id: "ea", name: "e adopted", mass: massOf.ea4 ? ["ea", "ea", "ea4", "ea4"] : ["ea"],
    what: `(e) as adopted on play-4: the lean layer, speech out of the Character Model${massOf.ea4 ? " (t5 and tc on play-4 with the world merged, PLAY_4_LANDING_1)" : ""}` }] : []),
];
const TURNS = ["t1", "t2", "t5", "tc"];
const recordOf = (variant, turn) => {
  for (const folder of latest) { try { return readIn(folder, `language/${variant}-${turn}.json`); } catch { /* not in this run */ } }
  try { return read(`language/${variant}-${turn}.json`); } catch { return null; }
};
const scoreOf = (variant, turn) => scores.find((row) => row.variant === variant && row.turn === turn) ?? null;
const mean = (values) => (values.length ? values.reduce((sum, n) => sum + n, 0) / values.length : null);
const fixed = (value, digits = 1) => (value === null || value === undefined ? "—" : Number(value).toFixed(digits));
const pct = (value) => (value === null || value === undefined ? "—" : `${Math.round(value * 100)} %`);
const k = (tokens) => `${(tokens / 1000).toFixed(1)}k`;

const perTurn = [];
for (const variant of VARIANTS) for (const turn of TURNS) {
  const record = recordOf(variant.id, turn);
  const score = scoreOf(variant.id, turn);
  const mine = own[`${variant.id}-${turn}`];
  perTurn.push({ variant, turn, record, lines: score?.lines ?? null, mine });
}

const rows = perTurn.map(({ variant, turn, record, lines, mine }) => {
  if (extra && variant.id === "ea" && record?.status === "failed") return `| ${variant.name} ${turn} | stopped by the guard — MERGE_ROUND_2's Part 3 cap ($1.5) | | | | | | | | |`;
  if (!record || !lines) return `| ${variant.name} ${turn} | not run — the Part 3 cap ($3) | | | | | | | | |`;
  const speech = mine?.speech === null ? "— (no speech)" : `${lines.speechWhole} · ${mine?.speech?.length ?? "?"}`;
  return `| ${variant.name} ${turn} | ${fixed(lines.shape.meanWords)} · ${pct(lines.shape.simpleShare)} · ${lines.shape.fragments} | +${lines.visual.for} / −${lines.visual.against} | ${lines.specific.resolved}/${lines.specific.named} | ${speech} | ${lines.idiom} · ${mine?.idiom ?? "?"} | ${lines.dialect} · ${mine?.dialect ?? "?"} | ${lines.words} | ${lines.told} | **${lines.form}** | \`${record.commit}\` |`;
});

const summary = VARIANTS.map((variant) => {
  const done = perTurn.filter((row) => row.variant === variant && row.lines);
  const masses = variant.mass.map((id) => massOf[id]);
  const massMean = mean(masses.map((row) => row.massTokens));
  const layerMean = mean(masses.map((row) => row.layerOneTokens));
  const rolls = done.filter((row) => row.record.checks?.length);
  const told = rolls.filter((row) => row.lines.told.startsWith("told")).length;
  const sum = (pick) => done.reduce((total, row) => total + pick(row), 0);
  return { variant, turns: done.length, massMean, layerMean,
    form: mean(done.map((row) => row.lines.form)), meanWords: mean(done.map((row) => row.lines.shape.meanWords)), simple: mean(done.map((row) => row.lines.shape.simpleShare)),
    speechOwn: sum((row) => row.mine?.speech?.length ?? 0), speechHaiku: sum((row) => row.lines.speechWhole), idiomOwn: sum((row) => row.mine?.idiom ?? 0), idiomHaiku: sum((row) => row.lines.idiom),
    dialectOwn: sum((row) => row.mine?.dialect ?? 0), dialectHaiku: sum((row) => row.lines.dialect), words: mean(done.map((row) => row.lines.words)), told: `${told} of ${rolls.length}`,
    visualFor: sum((row) => row.lines.visual.for), visualAgainst: sum((row) => row.lines.visual.against), resolved: sum((row) => row.lines.specific.resolved), named: sum((row) => row.lines.specific.named) };
});

const md = [
  "| Variant · turn | 1 · sentence shape: mean words · simple · fragments | 2 · visual: material/colour/size + / figurative − | 3 · specific: resolved / named | 4 · fragments in speech: Haiku · own | 5 · idiom: Haiku · own | 6 · dialect: Haiku · own | 7 · words | 8 · told outcome | Form 0–10 | Code |",
  "|---|---|---|---|---|---|---|---|---|---|---|",
  ...rows,
  "",
  "| Variant | What | Turns | Mass before the story (tokens) | of it layer-1 | Mean form | Mean sentence (words) | Simple | Speech fragments own (Haiku) | Idiom own (Haiku) | Dialect own (Haiku) | Visual + / − | Specific | Words / turn | Told on roll turns |",
  "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|",
  ...summary.map((row) => `| **${row.variant.name}** | ${row.variant.what} | ${row.turns} | ${Math.round(row.massMean).toLocaleString("en-US")} | ${Math.round(row.layerMean).toLocaleString("en-US")} | **${fixed(row.form, 2)}** | ${fixed(row.meanWords)} | ${pct(row.simple)} | ${row.speechOwn} (${row.speechHaiku}) | ${row.idiomOwn} (${row.idiomHaiku}) | ${row.dialectOwn} (${row.dialectHaiku}) | +${row.visualFor} / −${row.visualAgainst} | ${row.resolved}/${row.named} | ${Math.round(row.words)} | ${row.told} |`),
].join("\n");
writeFileSync(path.join(outDir, "table.md"), md + "\n");

// The plot: x = the mass before the story, y = the mean form score; one series, each point named beside it.
const W = 640, H = 360, L = 64, R = 40, T = 56, B = 56;
const massRange = summary.map((row) => row.massMean);
const X0 = Math.min(33000, Math.floor(Math.min(...massRange) / 500) * 500), X1 = Math.max(35000, Math.ceil(Math.max(...massRange) / 500) * 500), Y0 = 0, Y1 = 10;
const x = (tokens) => L + ((tokens - X0) / (X1 - X0)) * (W - L - R);
const y = (score) => T + (1 - (score - Y0) / (Y1 - Y0)) * (H - T - B);
const ticksX = Array.from({ length: Math.round((X1 - X0) / 500) + 1 }, (_, i) => X0 + i * 500).filter((v, i, all) => all.length <= 7 || i % 2 === 0);
const ticksY = [0, 2, 4, 6, 8, 10];
const points = summary.map((row) => ({ name: row.turns < TURNS.length ? `${row.variant.name} (${row.turns === 1 ? "tc only" : `${row.turns} turns`})` : row.variant.name, mass: row.massMean, form: row.form, hollow: row.turns < TURNS.length,
  title: `${row.variant.name}: ${Math.round(row.massMean).toLocaleString("en-US")} tokens before the story, mean form ${fixed(row.form, 2)} over ${row.turns} turn${row.turns === 1 ? "" : "s"}` }));
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t d">
<title id="t">Readability against instruction mass, ${extra ? `MERGE_ROUND_1 and MERGE_ROUND_2 Part 3${extras.length > 1 ? ", PLAY_4_LANDING_1 Part 4" : ""}` : "MERGE_ROUND_1 Part 3"}</title>
<desc id="d">${points.map((p) => p.title).join("; ")}.</desc>
<style>
  .surface { fill: #ffffff } .grid { stroke: #e7e7e7; stroke-width: 1 } .axis { stroke: #c2c2c2; stroke-width: 1 }
  .ink { fill: #191919; font: 600 13px system-ui, sans-serif } .ink2 { fill: #666666; font: 12px system-ui, sans-serif }
  .dot { fill: #257de0; stroke: #ffffff; stroke-width: 2 } .hollow { fill: #ffffff; stroke: #257de0; stroke-width: 2 }
  @media (prefers-color-scheme: dark) {
    .surface { fill: #191919 } .grid { stroke: #303030 } .axis { stroke: #474747 } .ink { fill: #efefef } .ink2 { fill: #9c9c9c }
    .dot { fill: #3987e5; stroke: #191919 } .hollow { fill: #191919; stroke: #3987e5 }
  }
</style>
<rect class="surface" width="${W}" height="${H}"/>
<text class="ink" x="${L}" y="22">Readability against instruction mass</text>
<text class="ink2" x="${L}" y="40">Mean form score (Haiku, 0–10, against the owner's exemplar). The x axis spans only ${((X1 - X0) / 1000).toFixed(1).replace(/\.0$/u, "")}k tokens.</text>
${ticksY.map((v) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="ink2" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join("\n")}
<line class="axis" x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}"/>
${ticksX.map((v) => `<text class="ink2" x="${x(v)}" y="${y(0) + 18}" text-anchor="middle">${k(v)}</text>`).join("\n")}
<text class="ink2" x="${(L + W - R) / 2}" y="${H - 10}" text-anchor="middle">tokens before the story (tools, layer-1, campaign block), measured${extra ? (massOf.ea4 ? "; e adopted: t1–t2 derived, t5–tc measured (mass.json)" : "; e adopted derived (mass.json)") : ""}</text>
<text class="ink2" x="18" y="${(T + H - B) / 2}" text-anchor="middle" transform="rotate(-90 18 ${(T + H - B) / 2})">mean form score</text>
${points.map((p) => `<g><title>${p.title}</title><circle class="${p.hollow ? "hollow" : "dot"}" cx="${x(p.mass).toFixed(1)}" cy="${y(p.form).toFixed(1)}" r="6"/><text class="ink2" x="${(x(p.mass) + (x(p.mass) > W - R - 120 ? -10 : 10)).toFixed(1)}" y="${(y(p.form) + (p.name === "d" || (extra && p.name === "f") ? 16 : -8)).toFixed(1)}"${x(p.mass) > W - R - 120 ? ' text-anchor="end"' : ""}>${p.name}</text></g>`).join("\n")}
</svg>
`;
writeFileSync(path.join(outDir, "readability-vs-mass.svg"), svg);
console.log(md);
