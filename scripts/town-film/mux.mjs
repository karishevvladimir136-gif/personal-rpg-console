#!/usr/bin/env node
// TOWN_FILM_1 Part 3 item 6: each film with its own music — docs/runs/town-film-1/<film>-music.mp4. The silent film's
// video is copied (not re-encoded); the track (music/<film>.mp3, −18 LUFS) is cut to the film's length — looped first if
// it were shorter — and faded out over the last two seconds; AAC 160 kb/s; +faststart. $0.
//   node scripts/town-film/mux.mjs [a b c]
import { existsSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";

const DIR = "docs/runs/town-film-1";
const seconds = (file) => Number(spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" }).stdout.trim());
for (const name of process.argv.slice(2).length ? process.argv.slice(2) : ["a", "b", "c"]) {
  const film = `${DIR}/${name}.mp4`, track = `${DIR}/music/${name}.mp3`, out = `${DIR}/${name}-music.mp4`;
  if (!existsSync(film) || !existsSync(track)) { console.log(name, "film or track missing: skipped"); continue; }
  const length = seconds(film), fade = Math.max(0, length - 2);
  const loop = seconds(track) < length ? ["-stream_loop", "-1"] : [];
  const run = spawnSync("ffmpeg", ["-hide_banner", "-nostdin", "-y", "-loglevel", "error", "-i", film, ...loop, "-i", track,
    "-filter_complex", `[1:a]apad,atrim=0:${length.toFixed(3)},afade=t=out:st=${fade.toFixed(3)}:d=2[m]`,
    "-map", "0:v", "-map", "[m]", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", out], { encoding: "utf8" });
  if (run.status !== 0) throw new Error(run.stderr);
  console.log(JSON.stringify({ film: name, out, seconds: Number(seconds(out).toFixed(3)), mb: Number((statSync(out).size / 1048576).toFixed(2)), looped: loop.length > 0 }));
}
