// ENGINE_2D_3A Part 3 item 8: «The look of this world» — the owner's own words for how
// the campaign's world looks, three candidate pictures drawn from them on FLUX.2 [pro]
// ($0.03 each at fal's listed price), and the one the owner picks stored as the
// campaign's style reference (a campaign style version: Settings → World style shows
// and edits it). Pure: the words' check, the prompt, the label; the paid call and the
// storage are the server's (src/lib/server/media/look.ts).

export const LOOK_MODEL = "fal-ai/flux-2-pro" as const;
export const LOOK_SIZE = "landscape_16_9" as const;
/** Three seeds: the same words and subject, three takes on the look. */
export const LOOK_SEEDS = [11, 22, 33] as const;
export const LOOK_MAX_CHARS = 600;
export const LOOK_LABEL = { en: "The look of this world", ru: "Облик этого мира" } as const;
/** FLUX.2 [pro] at fal's listed $0.03 for the first megapixel; a 1024 × 576 picture is under one. */
export const LOOK_PRICE_USD_MICROS = 30_000;

/** The synthetic fixture's words (the fresh coast campaign, ENGINE_2D_3A Part 3): the wizard's preview shows the three
 * pictures drawn from them (public/preview/live2d/coast/look-{a,b,c}.jpg); tests and previews make no request. */
export const LOOK_FIXTURE_WORDS = "a cold northern coast of salt marsh, pine forest and grey sea under low cloud, painted like plates in an old travel book";

export type LookCandidate = { id: string; dataUrl: string; width: number; height: number };
export type LookCandidates = { words: string; candidates: LookCandidate[]; costUsdMicros: number };

/** The owner's words, trimmed: 3 to 600 characters, no control characters; else null. */
export function lookWords(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const words = value.replace(/\s+/g, " ").trim();
  if (words.length < 3 || words.length > LOOK_MAX_CHARS || /[\u0000-\u001f\u007f]/.test(words)) return null;
  return words;
}

/** The prompt of one candidate: the owner's words set the look; the subject is a wide view of the world's land with a
 * settlement, a road and a landmark (what the maps and places of the game will be drawn after). A line asking to «paint it
 * in the manner the words describe», and any opening saying «as its owner describes it» / «in the look these words describe»,
 * was refused by FLUX.2 [pro]'s content checker (ENGINE_2D_3A: three refusals; this form passed four times). */
export function lookPrompt(words: string): string {
  return [
    `A hand-painted landscape of a fantasy role-playing world: ${words}.`,
    "Show a wide view of this world's land: a settlement, the road leading to it and one landmark, in the light, season and weather the words suggest.",
    "No text, no letters, no labels, no signature, no frame, no border.",
  ].join("\n");
}
/** The one fallback after a content-checker refusal: the words alone, as a landscape. */
export const lookPromptPlain = (words: string) => `A hand-painted landscape: ${words}.`;

// ---- MERGE_PLAY_2 a4.2 / a4.3: the map twin and the palette card, beside the style picture ----

/** Where the twin and the palette card live: beside the reference (`styles/<id>/reference.jpg`). */
export const styleMapPath = (styleId: string) => `styles/${styleId}/map.jpg`;
export const stylePalettePath = (styleId: string) => `styles/${styleId}/palette.png`;
/** The twin's painter: Nano Banana Pro edit with the chosen landscape as its one reference ($0.15, once per campaign) —
 * the map painter's own model, which kept every map of 3A–3C from above (FLUX.2 [pro] edit drew 3B's top-down tokens as
 * front-view figurines). */
export const MAP_TWIN_MODEL = "fal-ai/nano-banana-pro" as const;
export const MAP_TWIN_PRICE_USD_MICROS = 150_000;

/** The twin's words: the same world as the reference, seen from straight above as a painted map; the same look words
 * and palette. */
export function lookMapPrompt(words: string, palette: string): string {
  return [
    `A hand-painted map of a fantasy role-playing world: ${words}.`,
    "The reference image shows this world at eye level. Paint the same world seen from straight above, as a painted map: fields, woods, a river, roads and a small settlement of roofs seen from a bird's-eye view — no horizon, no sky, no perspective. Keep the reference's look, light, brushwork and colours.",
    palette,
    "No text, no letters, no labels, no legend, no compass rose, no signature, no frame, no border.",
  ].filter(Boolean).join("\n");
}
/** The one fallback after a content-checker refusal: the words alone, as a map from above. */
export const lookMapPromptPlain = (words: string) => `A hand-painted map seen from straight above, in this look: ${words}.`;
