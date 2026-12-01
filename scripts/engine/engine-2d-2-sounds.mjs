// ENGINE_2D_2 Part 5: the sounds of the five place kinds — per kind one ambient bed
// (24 s, asked for as a seamless loop) and two spot sounds (3–4 s), from ENGINE_2D_1's
// list («Needs the owner» 4). Model: ElevenLabs Sound Effects v3 on fal — the app's
// ambient layer uses v2 (src/lib/audio/models.ts), whose fal page says it «will be
// removed on February 1, 2027. Migrate to ElevenLabs Sound Effects V3»: same vendor,
// same price ($0.002 per second), looping. Paid calls through fal-ledger.mjs; a clip
// already on disk is never asked for again.
//   FAL_KEY=… node scripts/engine/engine-2d-2-sounds.mjs
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { falCall, fetchMedia } from "./fal-ledger.mjs";

const OUT = "public/preview/live2d/sounds";
mkdirSync(OUT, { recursive: true });
const NO_VOICES = "No speech, no words, no music.";
/** What each place kind sounds like (ENGINE_2D_1 report, «Needs the owner» 4). */
export const SOUNDS = {
  mine: {
    bed: "Ambience of an abandoned mine mouth on a bare windy hillside: steady wind over a heap of broken rock, an occasional faint drip echoing deep inside a tunnel. Calm, continuous, seamless loop.",
    spots: ["A big rusty iron wheel on a timber headframe creaking slowly once in the wind.", "A single water drop falling into a puddle deep inside a stone mine tunnel, with a short echo."],
  },
  village: {
    bed: "Ambience of a small northern village square by day: a soft murmur of distant people without clear words, a hammer on an anvil far off, a few birds. Calm, continuous, seamless loop.",
    spots: ["An iron chain rattling as a wooden bucket is drawn up a stone well, then a splash.", "A dog barking twice in the distance, outdoors."],
  },
  road: {
    bed: "Ambience of open heather moorland: wind over the heather, curlews and lapwings calling far away, a shallow stream running over stones nearby. Calm, continuous, seamless loop.",
    spots: ["Boots splashing through a shallow ford, three or four steps through knee-deep water.", "A single curlew's call on an open moor, distant."],
  },
  inn: {
    bed: "Ambience of a quiet tavern common room at evening: a crackling log fire in a hearth, low indistinct murmur of a few people, an occasional mug set on a wooden table. Calm, continuous, seamless loop.",
    spots: ["One old wooden floorboard creaking under a step.", "A heavy pewter mug set down on a wooden table, a small clink."],
  },
  hall: {
    bed: "Ambience of a stone castle courtyard: a brazier's coals crackling, wind moving through a stone gateway, faint distant footsteps. Calm, continuous, seamless loop.",
    spots: ["An iron portcullis chain rattling and clanking for a moment.", "Four footsteps in boots on stone flagstones in an open courtyard."],
  },
};
const BED_SECONDS = 24, SPOT_SECONDS = 4;

for (const [kind, words] of Object.entries(SOUNDS)) {
  const clips = [{ file: `${kind}-bed.mp3`, text: `${words.bed} ${NO_VOICES}`, seconds: BED_SECONDS, loop: true },
    ...words.spots.map((text, i) => ({ file: `${kind}-spot-${i + 1}.mp3`, text: `${text} ${NO_VOICES}`, seconds: SPOT_SECONDS, loop: false }))];
  for (const clip of clips) {
    const file = path.join(OUT, clip.file);
    if (existsSync(file)) { console.log("exists", file); continue; }
    const { value, ledger } = await falCall({
      endpoint: "elevenlabs/sound-effects/v3", purpose: `Part 5 sound ${clip.file}`, inputSize: `${clip.text.length} chars; ${clip.seconds} s${clip.loop ? ", loop" : ""}`,
      units: clip.seconds, unitsNote: "seconds asked for",
      input: { text: clip.text, duration_seconds: clip.seconds, loop: clip.loop, prompt_influence: 0.5, output_format: "mp3_44100_96" },
    });
    const url = value.audio?.url ?? value.audio_file?.url;
    writeFileSync(file, await fetchMedia(url));
    console.log(clip.file, ledger.usd, ledger.total);
  }
}
writeFileSync(path.join("docs/runs/engine-2d-2", "sounds.json"), JSON.stringify({ model: "elevenlabs/sound-effects/v3", bedSeconds: BED_SECONDS, spotSeconds: SPOT_SECONDS, sounds: SOUNDS }, null, 1) + "\n");
