// TOWN_SEED_1 Part 3: the painting over the plan. The structure image is the plan's own render (town-plan-raster.ts, the
// map style at 16 px a tile: 1280 × 768), the prompt names the settlement's theme and its places only — never a place's
// own things (a yard's crates, an inn's sign). Pure: shared by the app's painter (src/lib/server/media/plan-painter.ts)
// and the stages' paint scripts.
// MERGE_ROUND_2 decision 11: the painter is Seedream 5.5 over the plan's render (fal `bytedance/seedream/v5.5/edit`: the
// render as image 1, the campaign's map style picture as image 2 when it has one — IMAGE_MODELS_PROBE_1 Part A's recipe),
// at the plan's own 1280 × 768, as PNG, under the same drift check (town-plan-drift.ts: a stop moved more than two cells,
// or the water lost, fails the painting), in place of TOWN_SEED_1's Z-Image Turbo image-to-image (kept below for its
// stage script and to read the rows it made).
import type { PlaceKind, TownTheme } from "../../gameplay/dm-loop/town-detail.ts";
import type { TownPlan } from "./town-plan.ts";

/** The painter over the plan: Seedream 5.5's model id (the ledger's and the row's model), its edit endpoint (where a
 * request with pictures goes; fal-image.ts builds the body: `image_urls` [the plan's render, the style picture],
 * `image_size` the plan's own size, PNG, no seed — Seedream takes none). */
export const PLAN_PAINTER = {
  model: "bytedance/seedream/v5.5/text-to-image",
  endpoint: "bytedance/seedream/v5.5/edit",
  /** Art pixels a plan tile in the structure image (80 × 48 tiles → 1280 × 768). */
  px: 16,
} as const;

/** TOWN_SEED_1 Part 3's painter, before decision 11: fal's Z-Image Turbo image-to-image at the strength its check set. */
export const ZIMAGE_PLAN_PAINTER = {
  endpoint: "fal-ai/z-image/turbo/image-to-image",
  /** Art pixels a plan tile in the structure image (80 × 48 tiles → 1280 × 768). */
  px: 16,
  /** How far the painter may stray from the plan (0..1; lower keeps more of it). Set by the check of Part 3: at 0.55 a
   * village lost its mill and a port its office (moved more than two squares), so the strength went up — on this
   * painter, down to 0.5, where all four towns kept every stop and their water. */
  strength: 0.5,
  steps: 8,
  /** fal's price, $0.005 a megapixel; a 1280 × 768 picture in and one out, counted high as two. */
  priceUsdMicros: 10_000,
} as const;

/** A row's model is a painting over the plan by TOWN_SEED_1's painter (before decision 11). */
export const isZImagePlanModel = (model: string | null | undefined) => model === ZIMAGE_PLAN_PAINTER.endpoint;

/** Z-Image Turbo's request body (TOWN_SEED_1's stage script): the plan's render as the structure image, the prompt, the
 * strength, a fixed seed (the same plan paints the same way), the plan's own size, the safety checker on. */
export function zImagePlanBody(input: { prompt: string; imageUrl: string; width: number; height: number; seed: number; strength?: number }) {
  return { prompt: input.prompt, image_url: input.imageUrl, strength: input.strength ?? ZIMAGE_PLAN_PAINTER.strength, num_inference_steps: ZIMAGE_PLAN_PAINTER.steps, output_format: "png",
    seed: input.seed, enable_safety_checker: true, image_size: { width: input.width, height: input.height } };
}
/** A fixed seed from text (FNV-1a), under a million. */
export function planPaintSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) % 1_000_000;
}

const THEME_WORDS: Record<TownTheme, string> = {
  village: "a small village: cottages round its green, lanes, a brook with a bridge, fields all round",
  market_town: "a market town: a cobbled market square, streets of shops and houses, a river with its bridges, fields all round",
  river_port: "a river port: stone quays along the river, a walled canal basin with a lock, warehouses, a railway with sidings and a viaduct over the river, the estuary",
  industrial_town: "an industrial town: terraced streets in a grid, ironworks with long sheds, coal yards and a railway with sidings",
  walled_city: "a walled city: a stone wall with gates, crowded streets inside, a castle on its hill, a river below",
};
const KIND_WORDS: Partial<Record<PlaceKind, string>> = {
  square: "the square", market: "the market square", inn: "an inn", temple: "a church", hall: "a public hall", guild: "a guild hall", office: "an office building",
  bank: "a bank", yard: "a yard", basin: "the canal basin", quay: "a quay", dock: "a dock", warehouse: "a warehouse", bridge: "the bridge", viaduct: "the railway viaduct", lighthouse: "a lighthouse on its rock",
  gate: "a town gate", road: "the road out of town", mill: "a mill", mine: "a mine head", station: "the railway station", manor: "a manor house", castle: "the castle",
  barracks: "barracks", workshop: "a workshop", works: "the works", smithy: "a smithy", park: "a park", tower: "a tower", school: "a school", hospital: "a hospital",
  prison: "a prison", shop: "a shop", house: "a house", building: "a building",
};

/** Where on the map a point lies, in plain words (thirds of the frame). */
export function whereOnPlan(at: { x: number; y: number }): string {
  const row = at.y < 1 / 3 ? "top" : at.y < 2 / 3 ? "middle" : "bottom", col = at.x < 1 / 3 ? "left" : at.x < 2 / 3 ? "centre" : "right";
  return row === "middle" && col === "centre" ? "in the middle" : row === "middle" ? `on the ${col}` : col === "centre" ? `at the ${row}` : `at the ${row} ${col}`;
}
/** The painter's prompt: the theme, the town's places by kind and where the plan has them (never their names — a name
 * in a prompt comes back as painted letters), the plan kept. A road out of town is a street of the plan, not a place to
 * paint; a road is left out. `styleImage`: decision 11 — the plan is image 1 and the style picture image 2. */
export function planPaintPrompt(input: { plan: Pick<TownPlan, "theme" | "lots" | "water">; styleWords?: string; palette?: string; styleImage?: boolean }): string {
  const places = input.plan.lots.filter((lot) => lot.kind !== "road").map((lot) => `${KIND_WORDS[lot.kind] ?? "a building"} ${whereOnPlan(lot.at)}`);
  return [
    `Paint over ${input.styleImage ? "the first image" : "this image"}. It is the street plan of ${THEME_WORDS[input.plan.theme]}, seen from straight above like a map. Keep exactly this bird's-eye view and frame: no horizon, no sky, no perspective.`,
    "Keep every street, square, quay, railway line, bridge, the water and every building plot exactly where the plan has them, at the same size and outline; add no street and no building, remove nothing.",
    `Make it a finished hand-painted town map${input.styleImage ? " in the style of the second image (its brushwork and colours only, none of its contents)" : ""} (${input.styleWords || "hand-painted map art, visible brushwork, soft daylight"}): roofs of slate and tile with chimneys on the house blocks, cobbled streets, stone quays, water with ripples, texture in the fields.`,
    places.length ? `The town's places, each only once and only on its own plot where the plan marks it: ${places.join("; ")}.` : "",
    input.palette ?? "",
    "No people, no text, no letters, no labels, no legend, no compass rose, no signature, no frame, no border.",
  ].filter(Boolean).join("\n").slice(0, 3900);
}
