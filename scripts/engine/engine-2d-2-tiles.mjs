// ENGINE_2D_2 Part 4: the tile library's source textures — one 512 × 512 seamless
// top-down texture per theme and material, on the cheapest model whose licence
// allows it (FLUX.2 [flash] edit, $0.005 per processed megapixel), with the
// campaign's style reference. engine-2d-2-tiles.py cuts each into four 64 × 64
// variants, makes them seamless and lays them into one atlas per theme. Paid calls
// through fal-ledger.mjs (guard, ledger); a texture already on disk is never asked for again.
//   FAL_KEY=… node scripts/engine/engine-2d-2-tiles.mjs [theme ...]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { dataUri, falCall, fetchMedia, processedMp } from "./fal-ledger.mjs";

// v1 (raw/, kept): the whole style picture as the reference — its river leaked into most textures. v2: a swatch of the
// style picture's foreground (heather, grass, stones: its palette and brushwork, no scene) and material words.
const OUT = "docs/runs/engine-2d-2/tiles/raw2";
const STYLE = "docs/runs/engine-2d-2/tiles/style-swatch.jpg";
const STYLE_WORDS = "hand-painted fantasy map and scene art, muted northern palette, visible brushwork, no text";
mkdirSync(OUT, { recursive: true });

/** The atlas rows: what each cell kind of the battle map is drawn with (water: any cell whose material is water). */
export const SLOTS = ["ground", "wall", "cover", "difficult", "water", "elevation"];
/** What each theme's materials look like — the renderer's invention per place kind (themes.ts), in words for the painter. */
export const TILE_WORDS = {
  mine: { ground: "packed grey-brown spoil earth with grit and small stones", wall: "rough hewn grey rock", cover: "old weathered timber planks", difficult: "loose broken rock rubble", water: "dark still water surface", elevation: "flat grey bedrock" },
  village: { ground: "worn grey cobblestones with moss in the joints", wall: "dark oak planks", cover: "split firewood log ends", difficult: "muddy cobbles with puddles", water: "dark rippled water surface", elevation: "large flat stone flags" },
  road: { ground: "heather and peaty earth", wall: "grey dry-stone fieldstones", cover: "lichen-covered grey stone", difficult: "shallow water over pebbles", water: "peaty brown rippled water surface", elevation: "flat lichen-covered rock" },
  inn: { ground: "worn oak floorboards", wall: "dark oak planks", cover: "oak barrel-lid wood", difficult: "loose straw over floorboards", water: "dark rippled water surface", elevation: "worn stone hearth flags" },
  hall: { ground: "worn ashlar flagstones", wall: "large dressed ashlar stone blocks", cover: "dark oak boards with iron bands", difficult: "broken flagstones and rubble", water: "dark still water surface", elevation: "smooth pale stone" },
  ford: { ground: "earth with short grass", wall: "split log ends packed together", cover: "mossy grey stone", difficult: "shallow water over pebbles", water: "rippling grey-blue water surface", elevation: "flat river stones" },
  lair: { ground: "damp dark stone floor", wall: "rough dark cave rock", cover: "rotting timber planks", difficult: "loose cave rubble", water: "black still water surface", elevation: "flat dark rock" },
  winter: { ground: "trampled snow", wall: "frosted log ends", cover: "snow-capped timber", difficult: "deep drifted snow", water: "grey water surface with thin broken ice", elevation: "snow-dusted grey rock" },
};

const themes = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(TILE_WORDS);
const style = readFileSync(STYLE);
for (const theme of themes) {
  for (const slot of SLOTS) {
    const file = path.join(OUT, `${theme}-${slot}.jpg`);
    if (existsSync(file)) { console.log("exists", file); continue; }
    const prompt = [
      `A seamless tileable material texture for a top-down game battle map, seen straight from above: ${TILE_WORDS[theme][slot]}, one uniform surface filling the whole square edge to edge.`,
      `Painted with the palette and brushwork of the reference image (${STYLE_WORDS}) — its colours and strokes only, not its subject.`,
      "Even, flat lighting with no cast shadows; no perspective, no horizon, no sky; no river, no stream, no path or line crossing it, no single object in the middle, no enclosure; the same density everywhere so it repeats without a seam; no text, no border, no frame.",
    ].join(" ");
    const { value, ledger } = await falCall({
      endpoint: "fal-ai/flux-2/flash/edit", purpose: `Part 4 tile texture ${theme}/${slot}`, inputSize: "style-swatch.jpg 384×259; out 512×512",
      units: processedMp([[384, 259], [512, 512]]), unitsNote: "each picture in and out rounded up to whole megapixels",
      input: { prompt, image_urls: [dataUri(style, "image/jpeg")], image_size: { width: 512, height: 512 }, output_format: "jpeg", enable_safety_checker: true, num_images: 1, seed: 7 },
    });
    writeFileSync(file, await fetchMedia(value.images[0].url));
    console.log(theme, slot, ledger.usd, ledger.total);
  }
}
writeFileSync(path.join(OUT, "words.json"), JSON.stringify(TILE_WORDS, null, 1) + "\n");
