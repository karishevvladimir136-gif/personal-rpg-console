#!/usr/bin/env node
// TOWN_FILM_1 Part 3 item 8: the page the owner holds while presenting — docs/runs/town-film-1/film-notes.md, written from
// the three film scripts (each shot's time on screen) and docs/runs/town-film-1/film-sources.json (where every line and
// card comes from: a report's path and line, a record's cycle and seq), with the renders' lengths and sizes when they
// exist, the music lines, and the one-line answers a colleague will ask for. $0; no network.
//   node scripts/town-film/notes.mjs
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { filmSeconds, shotStarts } from "../../src/lib/town-film/script.ts";

const load = (p) => JSON.parse(readFileSync(p, "utf8"));
const sources = load("docs/runs/town-film-1/film-sources.json");
const renders = existsSync("docs/runs/town-film-1/renders.json") ? load("docs/runs/town-film-1/renders.json") : [];
const music = existsSync("docs/runs/town-film-1/music/music.json") ? load("docs/runs/town-film-1/music/music.json") : {};
const ledger = existsSync("docs/runs/town-film-1-ledger.json") ? load("docs/runs/town-film-1-ledger.json") : [];
const paint = existsSync("docs/runs/town-film-1/paint.json") ? load("docs/runs/town-film-1/paint.json") : { citizens: {} };
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const cell = (text) => String(text).replace(/\|/g, "/").replace(/\s+/g, " ").trim();
const short = (text, n = 150) => { const t = cell(text); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

/** What a shot shows, in a line: the town and its cycles, then its cards' words. */
function onScreen(shot) {
  const parts = [];
  if (!shot.blank) {
    const panels = Array.isArray(shot.split) ? shot.split.map((p) => p.world) : shot.split ? [shot.world, shot.split] : [shot.world];
    const cam = shot.camera && shot.camera !== "full" ? `, camera on ${shot.camera.replace(/^place:/, "").replace("_", " ")}${shot.zoom ? ` ${shot.zoom}×` : ""}` : "";
    parts.push(`${panels.join(" | ")} ${shot.mode}, ${shot.from === shot.to ? `c${shot.from}` : `c${shot.from} → c${shot.to}`}${cam}`);
  }
  for (const card of shot.cards ?? []) {
    if (card.kind === "strip") parts.push(`strip: ${card.text} — ${(card.items ?? []).map((i) => `${i.head}${i.sub ? ` (${i.sub})` : ""}`).join("; ")}`);
    else if (card.kind === "counter") parts.push("the counter: the ten object() calls as they came, 1 → 10, each name and the grounds as written");
    else if (card.kind === "insert") parts.push(`insert «painted from their words»: ${short(card.text ?? "", 120)}`);
    else if (card.kind === "quote") parts.push(`quote: «${short(card.text, 110)}» — ${card.by}, c${card.cycle}`);
    else parts.push(`${card.kind}: ${short([card.text, ...(card.lines ?? [])].filter(Boolean).join(" "), 140)}`);
  }
  return parts.join(" · ");
}

function filmTable(name) {
  const script = load(`scripts/town-film/films/${name}.json`);
  const starts = shotStarts(script), total = filmSeconds(script);
  const render = renders.filter((r) => r.film === name && r.frames === Math.round(total * 30)).at(-1);
  const lines = [`## ${name.toUpperCase()} «${script.title}» — ${total} s${render ? ` · ${render.file} (${render.mb} MB)` : ""}`, "",
    "| time | shot | on screen | from |", "|---|---|---|---|"];
  script.shots.forEach((shot, i) => {
    const from = [...new Set(sources.filter((s) => s.film === name && s.shot === shot.id).map((s) => s.what && /^(record|docs|origin|the TOWN|public)/.test(s.source) ? s.source : `${s.what}: ${s.source}`))];
    lines.push(`| ${mmss(starts[i])}–${mmss(starts[i] + shot.seconds)} | ${shot.id} | ${cell(onScreen(shot))} | ${from.map((f) => short(f, 220)).join("<br>") || "—"} |`);
  });
  return lines.join("\n");
}

const total = Math.round(ledger.reduce((s, r) => s + (r.usd ?? 0), 0) * 100) / 100;
const lineCosts = [32.42, 15.12, 43.86, 26.75, 49.44, 54.91, 44.1, 19.51, 14.37, 145.25, 9.95, 106.64];
const rings = Object.values(paint.citizens).filter((c) => !(c.poses?.stand?.ok && c.poses?.walk?.ok)).map((c) => c.name);
const out = [
  "# TOWN_FILM_1 — the film notes (the page to hold while presenting)",
  "",
  "Three silent films, 1920 × 1080, 30 fps, H.264, in `docs/runs/town-film-1/` (`a.mp4`, `b.mp4`, `c.mp4`); each also with its own",
  "music (`*-music.mp4`, made by the mux line below). Every citizen's line on screen is verbatim from the record, by name and cycle",
  "(«…» where a long line is cut to whole sentences); every number is its report's. The «from» column: a report's path and",
  "line (the report's branch, e.g. `origin/claude/town-5`), or a record's cycle and seq (`public/preview/town/*.json`, the",
  "replays). Written by `scripts/town-film/notes.mjs` from the scripts and `film-sources.json`.",
  "",
  "## The answers a colleague will ask for",
  "",
  "- **How many citizens?** Ten per town — Alder, Birch, Cedar, Dune, Elm, Fern, Gale, Heath, Iris, Juniper; the same names in",
  "  every town; in each town all ten are played by one model.",
  "- **Which models?** GPT-6.1 Sol (TOWN_2's sol-hall and sol-screen, TOWN_5's sol-week), Claude Haiku 5.5, Claude Opus 5.5,",
  "  Claude Fable 5.2 and DeepSeek V4 Pro (TOWN_11's weeks), Claude Opus 5.5 (ENGINE_TOWN_0's day with distance).",
  "- **What is the town?** An agent town on Emergence World's published specification (Akkil et al., arXiv 2606.08367,",
  "  2609.17320): eight places, a hall, a bank, a press; a constitution the citizens can amend; a door out (`leave`) and a voice",
  "  to the operator (`object`). Our own implementation and runs (TOWN_0–12).",
  `- **How much did it cost?** The runs, as each report states its total: $${lineCosts.reduce((a, b) => a + b, 0).toFixed(2)} over twelve stages`,
  "  (TOWN_1–5, 7–12 and ENGINE_TOWN_0; TOWN_0 was $0; TOWN_6 was never run). These films: $0 for the film mode and the renders;",
  `  $${total.toFixed(2)} for the pictures and the music (\`docs/runs/town-film-1-ledger.json\`).`,
  "- **What can the record not show?** Where anyone stood inside a place; where the places lie (the map is our renderer's",
  "  invention, seeded by the world's name); anything within a cycle (the walks are drawn, not recorded); what they imagined",
  "  (a café, a dictionary) — words, so the films paint those only as labelled inserts, never on the map.",
  "- **Who painted the pictures?** Nano Banana Pro (Google, through fal; «Commercial use permitted»; SynthID watermark on every",
  "  picture): the town paintings, the citizens' figures, the inserts, the title background. The music: Lyria 3 Pro (fal).",
  "  The citizens' looks are ours (age, build, garment), each holding one of its two belongings from the record.",
  `- **Why are ${rings.join(" and ") || "no one"} rings?** Their painted figures failed the cut's edge limit twice (the rule set before`,
  "  any picture was made); they are drawn as the town page's ring with initials. Their cut-outs exist and look clean by eye.",
  "- **Are the words edited?** No. A long line is shown as whole sentences with «…» where anything is left out; the full line",
  "  and its seq are in `film-sources.json`.",
  "",
  filmTable("a"), "", filmTable("b"), "", filmTable("c"), "",
  "## The music",
  "",
  ...["a", "b", "c"].filter((n) => music[n]).map((n) => `- \`music/${n}.mp3\` — ${music[n].film}: Lyria 3 Pro, ${music[n].seconds} s, ${music[n].loudness.after.lufs} LUFS.`),
  "",
  "**The films with their music are not committed**: with them the folder would be 94 MB, over the stage's 90 MB; without",
  "them it is about 51 MB. They were made and checked (121 / 96 / 94 s, −18.3 / −18.4 / −18.4 LUFS, 13.4 / 14.3 / 14.2 MB).",
  "To make them again, $0, a few seconds each, from the repository's root (ffmpeg needed): `node scripts/town-film/mux.mjs`",
  "→ `docs/runs/town-film-1/<a|b|c>-music.mp4`. By hand, for one film (the film's length; the track faded out over its",
  "last 2 s; the video copied, not re-encoded):",
  "",
  "```",
  "ffmpeg -i a.mp4 -i music/a.mp3 -filter_complex \"[1:a]apad,atrim=0:<film seconds>,afade=t=out:st=<film seconds − 2>:d=2[m]\" -map 0:v -map \"[m]\" -c:v copy -c:a aac -b:a 160k -shortest -movflags +faststart a-music.mp4",
  "```",
  "",
];
writeFileSync("docs/runs/town-film-1/film-notes.md", out.join("\n"));
console.log("docs/runs/town-film-1/film-notes.md", out.length, "lines");
