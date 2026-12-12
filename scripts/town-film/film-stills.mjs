#!/usr/bin/env node
// TOWN_FILM_1 Part 3 item 7: the second eye pass — stills taken from the finished film file itself (what was encoded, not
// the page) at 0, 25, 50, 75 and 100 % of its length → docs/runs/town-film-1/stills/<film>-p000.jpg … p100.jpg, 1920 × 1080.
// $0.   node scripts/town-film/film-stills.mjs [a b c]
import { mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";

const DIR = "docs/runs/town-film-1", OUT = `${DIR}/stills`;
mkdirSync(OUT, { recursive: true });
const seconds = (file) => Number(spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" }).stdout.trim());
for (const name of process.argv.slice(2).length ? process.argv.slice(2) : ["a", "b", "c"]) {
  const film = `${DIR}/${name}.mp4`, length = seconds(film);
  for (const p of [0, 25, 50, 75, 100]) {
    const t = Math.min(length - 0.1, (length * p) / 100), out = `${OUT}/${name}-p${String(p).padStart(3, "0")}.jpg`;
    const run = spawnSync("ffmpeg", ["-hide_banner", "-nostdin", "-y", "-loglevel", "error", "-ss", t.toFixed(3), "-i", film, "-frames:v", "1", "-q:v", "3", out], { encoding: "utf8" });
    if (run.status !== 0) throw new Error(run.stderr);
    console.log(out, `t=${t.toFixed(2)} s`);
  }
}
