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
