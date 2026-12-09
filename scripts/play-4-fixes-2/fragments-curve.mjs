// PLAY_4_FIXES_2 item 10: the speech fragments came back at length in PLAYTEST_MODEL_1 (1.7 a turn over its first 39
// turns, against 0 over MERGE_ROUND_2's four language turns), and dialect 1.1 a turn. Not fixed here: measured. Each
// turn's counts from the tally (docs/runs/playtest-model-1/tally.json: Haiku's quotes, counted by tally.mjs) against the
// turn's prompt size and the story's length, derived at $0 the way docs/runs/merge-round-2/mass.json derived its mass —
// each part's characters at the tokens per character MERGE_ROUND_1 measured for that kind of text:
//   • the mass before the story: PLAY_4_LANDING_1's 37,927 tokens (layer 1, the tools and the language campaign's 587
//     characters of campaign, counted by Haiku), with that campaign's characters replaced by this campaign's own texts
//     (the world, the canon, the guide, the wishes, the hero, the companion, the premise: campaign.mjs) at 0.40978;
//   • the story: with the «standard» memory (200,000 tokens of history) every scene stays in the prompt for 48 turns, so
//     the story in turn n's prompt is the opening and every player line and DM turn before n, at 0.45900;
//   • the records the turn starts from (the public records before it, as the run recorded them) at 0.40978 — a proxy for
//     the living dossier, which grows with the people, things and entries.
// No request of the run was kept (the report: «This run has no request dumps»), so the prompt size is derived, not
// counted. Writes docs/runs/play-4-fixes-2/fragments.json and fragments-curve.svg (one chart: counts against the prompt).
//   node scripts/play-4-fixes-2/fragments-curve.mjs
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const RUN = "docs/runs/playtest-model-1";
const OUT = "docs/runs/play-4-fixes-2";
const RATIO = { campaign: 0.40978, story: 0.459 }; // mass.json (MERGE_ROUND_1's measured tokens per character)
const LANDING_MASS = 37927; // PLAY_4_LANDING_1 Part 4: the mass before the story, Haiku-counted (ea, play-4 with the world)
const LANDING_CAMPAIGN_CHARS = 587; // mass.json: the language campaign's own characters inside that mass
// round 2: ea t1 whole as the Opus call counted it (mass.json «whole.opusTokens»)
const ROUND_2 = { label: "MERGE_ROUND_2 (e adopted), 4 turns", promptTokens: 42345, speechFragments: 0, dialect: 0 };

// The campaign's own texts, read from campaign.mjs without importing it (it imports the sandbox's HTTP client).
const source = readFileSync("scripts/playtest-model-1/campaign.mjs", "utf8");
const constant = (name) => {
  const match = new RegExp(`export const ${name} = \`([\\s\\S]*?)\`;`).exec(source);
  if (!match) throw new Error(`campaign.mjs has no ${name}`);
  return match[1].replace(/\$\{[A-Z_]+\}/gu, "Dunne Harrow");
};
const campaignChars = ["SETTING", "CANON", "GUIDE", "HERO_WHO", "HERO_SHEET", "COMPANION", "PREMISE", "WISHES"].reduce((sum, name) => sum + constant(name).length, 0);
const base = Math.round(LANDING_MASS + (campaignChars - LANDING_CAMPAIGN_CHARS) * RATIO.campaign);

const tally = new Map(JSON.parse(readFileSync(path.join(RUN, "tally.json"), "utf8")).turns.map((row) => [row.n, row]));
const files = readdirSync(path.join(RUN, "turns")).filter((name) => /^\d+\.json$/u.test(name)).sort((a, b) => parseInt(a) - parseInt(b));
const turns = files.map((name) => JSON.parse(readFileSync(path.join(RUN, "turns", name), "utf8")));
const transcript = readFileSync(path.join(RUN, "transcript.md"), "utf8");
const opening = (/## Turn 0[^\n]*\n([\s\S]*?)\n## Turn 1\b/u.exec(transcript)?.[1] ?? "").trim();

let storyChars = opening.length, storyWords = opening.split(/\s+/u).filter(Boolean).length;
const rows = [];
for (const turn of turns) {
  const t = tally.get(turn.n);
  const language = t?.language ?? null;
  const sent = typeof turn.sent === "string" ? turn.sent : JSON.stringify(turn.sent ?? "");
  const recordsChars = JSON.stringify(turn.records?.before ?? {}).length;
  const storyTokens = Math.round(storyChars * RATIO.story);
  const recordsTokens = Math.round(recordsChars * RATIO.campaign);
  rows.push({
    n: turn.n, kind: turn.kind.split(" ")[0], mode: turn.mode, session: turn.n <= 39 ? 1 : 2,
    speechFragments: language?.speechWhole ?? null, dialect: language?.dialect ?? null, idiom: language?.idiom ?? null,
    words: language?.words ?? null, form: language?.form ?? null,
    storyWordsBefore: storyWords, storyTokensBefore: storyTokens, recordsTokensBefore: recordsTokens,
    promptTokens: base + storyTokens + recordsTokens + Math.round(sent.length * RATIO.story),
  });
  const narration = turn.dm?.narration ?? turn.dm?.told ?? "";
  storyChars += sent.length + narration.length + 16; // «[player] », «[dm] » and the line breaks
  storyWords += `${sent} ${narration}`.split(/\s+/u).filter(Boolean).length;
}

// Pearson's r and a least-squares line, per series, against the prompt.
const fit = (key, filter = () => true) => {
  const points = rows.filter((row) => row[key] !== null && filter(row)).map((row) => [row.promptTokens, row[key]]);
  const n = points.length, mx = points.reduce((s, p) => s + p[0], 0) / n, my = points.reduce((s, p) => s + p[1], 0) / n;
  const sxy = points.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0), sxx = points.reduce((s, p) => s + (p[0] - mx) ** 2, 0), syy = points.reduce((s, p) => s + (p[1] - my) ** 2, 0);
  const slope = sxy / sxx;
  return { n, mean: Number(my.toFixed(2)), r: Number((sxy / Math.sqrt(sxx * syy)).toFixed(2)), perTenThousandTokens: Number((slope * 10000).toFixed(2)), intercept: Number((my - slope * mx).toFixed(2)) };
};
const thirds = (key) => {
  const sorted = [...rows].filter((row) => row[key] !== null).sort((a, b) => a.promptTokens - b.promptTokens);
  const size = Math.ceil(sorted.length / 3);
  return [0, 1, 2].map((i) => sorted.slice(i * size, (i + 1) * size)).map((part) => ({
    prompt: `${Math.round(part[0].promptTokens / 1000)}k–${Math.round(part.at(-1).promptTokens / 1000)}k`, turns: part.length,
    mean: Number((part.reduce((s, row) => s + row[key], 0) / part.length).toFixed(2)) }));
};
const summary = {
  speechFragments: { ...fit("speechFragments"), byThird: thirds("speechFragments"), firstSession: fit("speechFragments", (row) => row.session === 1) },
  dialect: { ...fit("dialect"), byThird: thirds("dialect"), firstSession: fit("dialect", (row) => row.session === 1) },
};

mkdirSync(OUT, { recursive: true });
writeFileSync(path.join(OUT, "fragments.json"), `${JSON.stringify({
  measured: "2026-12-09", by: "derived at $0 (scripts/play-4-fixes-2/fragments-curve.mjs): the counts are the tally's; the prompt size is derived the way merge-round-2/mass.json derived its mass (each part's characters at MERGE_ROUND_1's tokens per character). The run kept no request, so no prompt was counted.",
  base: { tokens: base, landingMass: LANDING_MASS, campaignChars, ratio: RATIO }, roundTwo: ROUND_2, summary, rows }, null, 1)}\n`);

// ---- the chart: one plot, one axis — the counts of a turn against its prompt (the story grows with it, turn by turn) ----
const W = 760, H = 440, M = { left: 56, right: 24, top: 84, bottom: 64 };
const xMin = 30000, xMax = Math.ceil(Math.max(...rows.map((row) => row.promptTokens)) / 10000) * 10000;
const yMax = Math.max(6, ...rows.map((row) => Math.max(row.speechFragments ?? 0, row.dialect ?? 0)));
const X = (value) => M.left + ((value - xMin) / (xMax - xMin)) * (W - M.left - M.right);
const Y = (value) => H - M.bottom - (value / yMax) * (H - M.top - M.bottom);
const SERIES = [{ key: "speechFragments", label: "Speech fragments", color: "#257de0", dx: -3 }, { key: "dialect", label: "Dialect", color: "#f47230", dx: 3 }];
const esc = (text) => String(text).replace(/&/gu, "&amp;").replace(/</gu, "&lt;").replace(/>/gu, "&gt;");
const parts = [];
parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="system-ui, -apple-system, Segoe UI, sans-serif" role="img" aria-labelledby="t d">`);
parts.push(`<title id="t">Speech fragments and dialect per DM turn against the turn's prompt (PLAYTEST_MODEL_1, 48 turns)</title>`);
parts.push(`<desc id="d">Each turn's counts from the tally, at the turn's derived prompt size in tokens. Speech fragments: mean ${summary.speechFragments.mean} a turn, r = ${summary.speechFragments.r} against the prompt. Dialect: mean ${summary.dialect.mean}, r = ${summary.dialect.r}. The round 2 reference: 0 and 0 over four turns at about 42k tokens.</desc>`);
parts.push(`<rect width="${W}" height="${H}" fill="#ffffff"/>`);
parts.push(`<text x="${M.left}" y="24" font-size="15" font-weight="600" fill="#191919">Fragments per turn against the prompt — PLAYTEST_MODEL_1, 48 DM turns</text>`);
parts.push(`<text x="${M.left}" y="42" font-size="12" fill="#666666">Prompt tokens derived (mass.json's way); the story grows with every turn, so left to right is also turn 1 → 48.</text>`);
for (let y = 0; y <= yMax; y += 1) {
  parts.push(`<line x1="${M.left}" x2="${W - M.right}" y1="${Y(y)}" y2="${Y(y)}" stroke="#e6e6e6" stroke-width="1"/>`);
  parts.push(`<text x="${M.left - 8}" y="${Y(y) + 4}" font-size="11" fill="#666666" text-anchor="end">${y}</text>`);
}
for (let x = xMin; x <= xMax; x += 10000) {
  parts.push(`<line x1="${X(x)}" x2="${X(x)}" y1="${H - M.bottom}" y2="${H - M.bottom + 4}" stroke="#999999"/>`);
  parts.push(`<text x="${X(x)}" y="${H - M.bottom + 18}" font-size="11" fill="#666666" text-anchor="middle">${x / 1000}k</text>`);
}
parts.push(`<text x="${(M.left + W - M.right) / 2}" y="${H - 18}" font-size="12" fill="#666666" text-anchor="middle">The turn's prompt, tokens (the mass before the story + the story so far + the records)</text>`);
parts.push(`<text x="16" y="${(M.top + H - M.bottom) / 2}" font-size="12" fill="#666666" text-anchor="middle" transform="rotate(-90 16 ${(M.top + H - M.bottom) / 2})">Count in the turn</text>`);
// the fit lines, thin and dashed, under the points
for (const series of SERIES) {
  const f = summary[series.key];
  parts.push(`<line x1="${X(xMin)}" y1="${Y(Math.max(0, f.intercept + (f.perTenThousandTokens / 10000) * xMin))}" x2="${X(xMax)}" y2="${Y(Math.max(0, f.intercept + (f.perTenThousandTokens / 10000) * xMax))}" stroke="${series.color}" stroke-width="2" stroke-dasharray="6 4" opacity="0.7"/>`);
}
// round 2's four turns: one hollow ring
parts.push(`<circle cx="${X(ROUND_2.promptTokens)}" cy="${Y(0)}" r="7" fill="none" stroke="#666666" stroke-width="2"><title>${esc(`${ROUND_2.label}: 0 speech fragments, 0 dialect (Haiku's own reading 0; prompt ≈ ${Math.round(ROUND_2.promptTokens / 1000)}k)`)}</title></circle>`);
parts.push(`<text x="${X(ROUND_2.promptTokens) - 12}" y="${Y(0) - 12}" font-size="11" fill="#666666" text-anchor="end">round 2: 0 and 0 over 4 turns</text>`);
for (const series of SERIES) for (const row of rows) {
  if (row[series.key] === null) continue;
  parts.push(`<circle cx="${(X(row.promptTokens) + series.dx).toFixed(1)}" cy="${Y(row[series.key]).toFixed(1)}" r="4.5" fill="${series.color}" stroke="#ffffff" stroke-width="2"><title>${esc(`Turn ${row.n} (${row.kind}): ${series.label.toLowerCase()} ${row[series.key]} · prompt ≈ ${Math.round(row.promptTokens / 100) / 10}k tokens · story so far ${row.storyWordsBefore} words`)}</title></circle>`);
}
// legend with the numbers, in text ink
SERIES.forEach((series, index) => {
  const f = summary[series.key];
  const x = M.left + 6 + index * 380, y = 64;
  parts.push(`<circle cx="${x}" cy="${y}" r="5" fill="${series.color}"/>`);
  parts.push(`<text x="${x + 10}" y="${y + 4}" font-size="12" fill="#191919">${series.label}: ${f.mean} a turn · r = ${f.r} with the prompt</text>`);
});
parts.push("</svg>");
writeFileSync(path.join(OUT, "fragments-curve.svg"), `${parts.join("\n")}\n`);
console.log(JSON.stringify({ base, campaignChars, summary, first: rows[0].promptTokens, last: rows.at(-1).promptTokens }, null, 1));
