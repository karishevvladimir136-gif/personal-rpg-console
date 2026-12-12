#!/usr/bin/env node
// TOWN_FILM_1 Part 2 item 6: one instrumental track per film through the app's own music door (paid.mjs →
// generateFalMusic, the door's default model Lyria 3 Pro), shaped as the app shapes its cues (src/lib/audio/prompts.ts
// musicPrompt: a steady texture from the first second, no long intro, no big final cadence, ending as it begins, no
// vocals) and asked to stay out of a speaking voice's way. Then normalised to −18 LUFS (ffmpeg loudnorm, two passes,
// true peak −1.5 dB) and written as MP3 → docs/runs/town-film-1/music/<film>.mp3 (the model's file stays in
// artifacts/town-film-1/raw). A track that exists is never made again.
//   keyed:  node scripts/engine-town/keyed.mjs FAL_KEY=APP_FAL_KEY -- node scripts/town-film/music.mjs [a b c]
//   ($0)    node scripts/town-film/music.mjs prompt <film>
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { falBalance, ledgerTotal, musicCall, Stop } from "./paid.mjs";
import { AUDIO_EXTENSIONS, DEFAULT_MUSIC_MODEL } from "../../src/lib/audio/models.ts";

const RAW = "artifacts/town-film-1/raw", OUT = "docs/runs/town-film-1/music", RESULTS = join(OUT, "music.json");
export const LUFS = -18;
export const TRACKS = {
  a: { film: "The Town", seconds: 130,
    style: "warm folk chamber music for a documentary: fingerpicked acoustic guitar, soft celesta, light pizzicato and a low string pad, gentle hand percussion; curious, friendly, a little wonder and quiet humour" },
  b: { film: "They made a culture", seconds: 100,
    style: "playful, tender chamber music: plucked strings, a wooden flute, glockenspiel and soft felt piano; the feeling of friends inventing small words together at a workbench, light and whimsical" },
  c: { film: "They voted against us", seconds: 100,
    subject: "their town hall and a vote", style: "measured, thoughtful chamber music: low sustained strings, muted felt piano, a soft frame drum pulse; dignified and calm, gently purposeful, never dramatic" },
};
export function trackPrompt(id) {
  const t = TRACKS[id];
  // film c's first prompt, with its title «They voted against us», was refused by the content checker (ledger n 40):
  // the title is left out of every prompt, and c's subject is named plainly
  return [
    `Instrumental background music for a short animated film about a small town of ten citizens${t.subject ? `, ${t.subject}` : ""}, to be spoken over by a presenter.`,
    `Musical style: ${t.style}.`,
    "Quiet and even, sparse in the middle register where a speaking voice sits; no lead melody that competes with speech.",
    "Shaped to loop in the background: a steady texture from the first second, no long intro, no big final cadence, no fade-out, ending as it begins so it can repeat. Even dynamics; nothing sudden or jarring.",
    `No vocals, no lyrics, no singing. About ${t.seconds} seconds long.`,
  ].join(" ");
}

function ffmpeg(args) {
  const run = spawnSync("ffmpeg", ["-hide_banner", "-nostdin", "-y", ...args], { encoding: "utf8", maxBuffer: 64 << 20 });
  if (run.status !== 0) throw new Error(run.stderr.slice(-2000));
  return run.stderr;
}
const seconds = (file) => Number(spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" }).stdout.trim());
/** Two-pass loudnorm to LUFS, true peak −1.5 dB, as MP3 at 192 kb/s; the measured loudness before and after. */
export function normalise(input, output) {
  const measure = (file, extra = "") => {
    const err = ffmpeg(["-i", file, "-af", `loudnorm=I=${LUFS}:TP=-1.5:LRA=11:print_format=json${extra}`, "-f", "null", "-"]);
    return JSON.parse(err.slice(err.lastIndexOf("{"), err.lastIndexOf("}") + 1));
  };
  const first = measure(input);
  ffmpeg(["-i", input, "-af", `loudnorm=I=${LUFS}:TP=-1.5:LRA=11:measured_I=${first.input_i}:measured_TP=${first.input_tp}:measured_LRA=${first.input_lra}:measured_thresh=${first.input_thresh}:offset=${first.target_offset}:linear=true`,
    "-ar", "44100", "-c:a", "libmp3lame", "-b:a", "192k", output]);
  const after = measure(output);
  return { before: { lufs: Number(first.input_i), truePeak: Number(first.input_tp) }, after: { lufs: Number(after.input_i), truePeak: Number(after.input_tp) } };
}

const args = process.argv.slice(2);
if (args[0] === "prompt") { console.log(trackPrompt(args[1] ?? "a")); process.exit(0); }
const all = existsSync(RESULTS) ? JSON.parse(readFileSync(RESULTS, "utf8")) : {};
const before = await falBalance(), startTotal = ledgerTotal();
try {
  for (const id of args.length ? args : Object.keys(TRACKS)) {
    if (all[id]?.file && existsSync(all[id].file)) { console.log("exists", id); continue; }
    const prompt = trackPrompt(id);
    const made = await musicCall({ purpose: `Part 2 item 6: the music of film ${id} («${TRACKS[id].film}»)`, request: { model: DEFAULT_MUSIC_MODEL, prompt, negativePrompt: "", seconds: TRACKS[id].seconds } });
    mkdirSync(RAW, { recursive: true }); mkdirSync(OUT, { recursive: true });
    const raw = join(RAW, `music-${id}.${AUDIO_EXTENSIONS[made.contentType]}`);
    writeFileSync(raw, made.bytes);
    const file = join(OUT, `${id}.mp3`);
    const loudness = normalise(raw, file);
    all[id] = { film: TRACKS[id].film, model: made.model, requestId: made.requestId, raw, rawType: made.contentType, rawSha: createHash("sha256").update(made.bytes).digest("hex").slice(0, 16),
      rawSeconds: Math.round(seconds(raw) * 10) / 10, askedSeconds: TRACKS[id].seconds, file, seconds: Math.round(seconds(file) * 10) / 10, loudness, ledger: made.ledger.n, usd: made.ledger.usd, prompt };
    writeFileSync(RESULTS, `${JSON.stringify(all, null, 1)}\n`);
    console.log(id, made.model, `${all[id].rawSeconds} s`, JSON.stringify(loudness), file);
  }
} catch (error) {
  console.error(error instanceof Stop ? `STOP: ${error.message}` : error);
  process.exitCode = 1;
} finally {
  const after = await falBalance();
  console.log(`ledger $${ledgerTotal().toFixed(4)} (this run $${(ledgerTotal() - startTotal).toFixed(4)}); fal balance ${before} → ${after}`);
}
