// ENGINE_2D_3B Part 2: portrait tokens — one small top-down token picture per named fighter of the Greywater fixture
// (its hero, its companion, one invented companion) and one per foe kind. Paid calls through engine-2d-3b-ledger.mjs
// only; a token already made is never made again.
//   FAL_KEY=… node scripts/engine/engine-2d-3b-tokens.mjs make <subject> <nano|flux>
//   node scripts/engine/engine-2d-3b-tokens.mjs rekey           (no call: the background keyed out of every raw picture again)
//   node scripts/engine/engine-2d-3b-tokens.mjs publish <model> [subject=model …]   (no call: the chosen ones into public/, the manifest)
// The words a token is made from are a closed list: the class (its armour and weapon), a foe kind, the side's colour.
// A fighter's name never enters the prompt, and nothing here can ask for a real person's likeness — the decline list
// of the stage is the shape of this table: there is no field a name or a likeness could travel in.
import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { dataUri, falCall, fetchMedia, processedMp } from "./engine-2d-3b-ledger.mjs";

const OUT_DIR = "docs/runs/engine-2d-3b/tokens", PUBLIC_DIR = "public/preview/live2d/tokens";
const STYLE = "public/preview/live2d/greywater/style.jpg";
const STYLE_WORDS = "hand-painted fantasy map art, muted northern palette, visible brushwork";
export const CAMPAIGN = "greywater", REVISION = 1;
const SIDE_COLOUR = { party: "verdigris green", foe: "rust red" };
/** What a class looks like from above: its armour and what it carries. */
const CLASS_LOOK = {
  Fighter: "a human fighter in a mail shirt, a sword in the right hand and a round shield on the left arm",
  Ranger: "a human ranger in a leather jerkin with the hood up, a longbow in the hands and a quiver on the back",
  Cleric: "a human cleric in a padded coat and a tabard, a mace in the right hand",
};
const KIND_LOOK = {
  wolf: "a grey wolf, lean, on all four legs, tail out behind",
  goblin: "a small goblin with a ragged hood and a crooked dagger",
  bandit: "a bandit in boiled leather with a short sword, a scarf over the face",
  witch: "a hedge witch in a shawl and a wide hat, a gnarled staff in hand",
  construct: "an animated suit of old plate armour — a construct with an empty helm — holding a halberd",
};
/** The eight subjects: a party member by the class word of its record, a foe by its kind. */
export const SUBJECTS = {
  ardal: { side: "party", look: CLASS_LOOK.Fighter }, corwin: { side: "party", look: CLASS_LOOK.Ranger }, bren: { side: "party", look: CLASS_LOOK.Cleric },
  wolf: { side: "foe", look: KIND_LOOK.wolf }, goblin: { side: "foe", look: KIND_LOOK.goblin }, bandit: { side: "foe", look: KIND_LOOK.bandit },
  witch: { side: "foe", look: KIND_LOOK.witch }, construct: { side: "foe", look: KIND_LOOK.construct },
};
export function tokenPrompt(subject) {
  const row = SUBJECTS[subject];
  if (!row) throw new Error(`not a token subject: ${subject} (a token is made for a class or a foe kind, never for a name)`);
  return [
    `One game token for a top-down battle map: ${row.look}${subject === "wolf" ? "" : `, with a cloak or cloth of ${SIDE_COLOUR[row.side]}`}.`,
    "Seen from directly above — a bird's-eye view, looking straight down on the top of the head and the shoulders (an animal: on its back) — the whole figure inside the picture, centred, heading towards the top of the picture, filling about three quarters of it. One figure only.",
    `Painted in the style of the reference image (${STYLE_WORDS}): its palette and brushwork only, not its scene.`,
    "The background is one flat, plain, pure magenta (#FF00FF) with nothing on it: no ground, no cast shadow, no base, no ring, no frame, no border, no text, no letters.",
  ].join("\n");
}
const MODELS = {
  nano: { endpoint: "fal-ai/nano-banana-pro/edit", label: "Nano Banana Pro edit" },
  flux: { endpoint: "fal-ai/flux-2-pro/edit", label: "FLUX.2 [pro] edit" },
};
mkdirSync(OUT_DIR, { recursive: true }); mkdirSync(PUBLIC_DIR, { recursive: true });
const RESULTS = path.join(OUT_DIR, "results.json");
const results = existsSync(RESULTS) ? JSON.parse(readFileSync(RESULTS, "utf8")) : { tokens: {} };
const save = () => writeFileSync(RESULTS, JSON.stringify(results, null, 1) + "\n");
const tool = (args) => { const done = spawnSync("python3", ["-I", "scripts/engine/engine-2d-3b-tools.py", ...args], { encoding: "utf8" }); if (done.status !== 0) throw new Error(done.stderr); return done.stdout.trim(); };

export async function make(subject, model) {
  const tag = `${subject}-${model}`;
  if (results.tokens[tag]) { console.log("exists", tag); return results.tokens[tag]; }
  const prompt = tokenPrompt(subject), spec = MODELS[model];
  const image_urls = [dataUri(readFileSync(STYLE), "image/jpeg")];
  const input = model === "nano"
    ? { prompt, image_urls, aspect_ratio: "1:1", resolution: "1K", output_format: "jpeg", num_images: 1 }
    : { prompt, image_urls, image_size: { width: 1024, height: 1024 }, output_format: "jpeg", safety_tolerance: "2", enable_safety_checker: true, seed: 1201 };
  const { value, ledger } = await falCall({
    endpoint: spec.endpoint, input, purpose: `Part 2 token ${tag}`, inputSize: "style.jpg 768×501; out 1024×1024",
    units: model === "nano" ? 1 : processedMp([[768, 501], [1024, 1024]]), unitsNote: model === "nano" ? "one image" : "each picture in and out rounded up to whole megapixels",
  });
  const raw = path.join(OUT_DIR, `${tag}-raw.jpg`), keyed = path.join(OUT_DIR, `${tag}.png`);
  writeFileSync(raw, await fetchMedia(value.images[0].url));
  const cut = JSON.parse(tool(["key", raw, keyed, "256"]));
  results.tokens[tag] = { subject, model, endpoint: spec.endpoint, raw, keyed, ...cut, usd: ledger.usd, seconds: ledger.seconds, prompt };
  save();
  console.log("token", tag, JSON.stringify(cut), ledger.usd);
  return results.tokens[tag];
}

/** The chosen picture of each subject into public/ under its cache key (campaign, entity or kind, revision), and the manifest. */
export function publish(model, overrides = {}) {
  const manifest = {};
  for (const subject of Object.keys(SUBJECTS)) {
    const row = results.tokens[`${subject}-${overrides[subject] ?? model}`];
    if (!row) continue;
    const file = `${CAMPAIGN}-${subject}-r${REVISION}.png`;
    copyFileSync(row.keyed, path.join(PUBLIC_DIR, file));
    manifest[subject] = { url: `/preview/live2d/tokens/${file}`, key: `${CAMPAIGN}:${subject}:${REVISION}` };
    results.published = { ...(results.published ?? {}), [subject]: row.model };
  }
  save();
  writeFileSync(path.join(PUBLIC_DIR, "tokens.json"), JSON.stringify(manifest, null, 1) + "\n");
  console.log("published", Object.keys(manifest).join(", "));
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve("scripts/engine/engine-2d-3b-tokens.mjs")) {
  const [command, a, b, ...rest] = process.argv.slice(2);
  if (command === "make") await make(a, b);
  else if (command === "rekey") { for (const row of Object.values(results.tokens)) Object.assign(row, JSON.parse(tool(["key", row.raw, row.keyed, "256"]))); save(); console.log("rekeyed", Object.keys(results.tokens).length); }
  else if (command === "publish") publish(a, Object.fromEntries([b, ...rest].filter(Boolean).map((pair) => pair.split("="))));
  else throw new Error("make | rekey | publish");
}
