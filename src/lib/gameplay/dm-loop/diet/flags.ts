// DM_PROMPT_DIET_1 Part D: the diet's switches. They live in the campaign's DM options (`rpg_private.dm_settings.dm_options`,
// migration 73's bounded object — no new migration): `dietPage` names a page variant (P0 as the page was, P1–P5 one change
// each, P6 all together), `dietLayer` a layer-1 variant, and each `diet*` boolean turns one change on or off over the page
// variant. Absent keys read as the default set (`DIET_DEFAULT_PAGE`, `DIET_DEFAULT_LAYER`): Part C's winner. The diet runs
// on the two-pass split only (the writer and the bookkeeper); the single loop's page stays as it was.
export const DIET_PAGES = ["P0", "P1", "P2", "P3", "P4", "P5", "P6"] as const;
export type DietPage = (typeof DIET_PAGES)[number];
export const DIET_LAYERS = ["L0", "L1", "L2", "L3"] as const;
export type DietLayer = (typeof DIET_LAYERS)[number];
/** The changes, one flag each (Part D items 1–6). */
export const DIET_FLAGS = ["facts", "twoPages", "canonPages", "presence", "history", "tools", "sceneCache", "handles"] as const;
export type DietFlag = (typeof DIET_FLAGS)[number];
export type Diet = Readonly<Record<DietFlag, boolean>> & { readonly page: DietPage; readonly layer: DietLayer };

const NONE: Record<DietFlag, boolean> = { facts: false, twoPages: false, canonPages: false, presence: false, history: false, tools: false, sceneCache: false, handles: false };
/** Part C's page variants: P1 is the two pages with their own list (the scene packet, the facts table, the scene-packet
 * cache order); P2–P5 one change each on the merged page; P6 every change. */
export const PAGE_VARIANTS: Readonly<Record<DietPage, Readonly<Record<DietFlag, boolean>>>> = Object.freeze({
  P0: NONE,
  P1: { ...NONE, twoPages: true, facts: true, sceneCache: true },
  P2: { ...NONE, canonPages: true },
  P3: { ...NONE, presence: true },
  P4: { ...NONE, history: true },
  P5: { ...NONE, tools: true },
  P6: { facts: true, twoPages: true, canonPages: true, presence: true, history: true, tools: true, sceneCache: true, handles: true },
});
/** Part C's winner (docs/runs/dm-prompt-diet-1-report.md): the page and the layer a campaign gets unless its options say otherwise.
 * MERGE_ROUND_4 Part 2 item 1 (the owner, 12-11): L0 is the default layer — the maniac's fifteen turns on L0 scored form
 * 5.60, fragments 0.20 a turn, dialect 0 (CHAOS_RUN_1); L1 stays selectable (`dietLayer: "L1"`). */
export const DIET_DEFAULT_PAGE: DietPage = "P6";
export const DIET_DEFAULT_LAYER: DietLayer = "L0";
/** MERGE_ROUND_4 Part 2 item 2 (the owner, 12-11): the default page keeps every tool on the list (`dietTools: false`) — a
 * change in the tool list clears the provider's cache (+$0.22–0.28 a turn, measured twice in DM_PROMPT_DIET_1) against
 * ≈ $0.003 a turn for keeping every tool. Applied over the default page only: a campaign that names a page variant
 * (`dietPage`) gets the variant as measured, and `dietTools: true` turns the situational tools back on. */
export const DIET_DEFAULT_OVERRIDES: Readonly<Partial<Record<DietFlag, boolean>>> = Object.freeze({ tools: false });

/** The option keys of the diet (`dietPage`, `dietLayer`, `dietFacts` …) with their allowed values, for options.ts. */
export const DIET_OPTION_VALUES = {
  dietPage: DIET_PAGES, dietLayer: DIET_LAYERS,
  dietFacts: [true, false], dietTwoPages: [true, false], dietCanonPages: [true, false], dietPresence: [true, false],
  dietHistory: [true, false], dietTools: [true, false], dietSceneCache: [true, false], dietHandles: [true, false],
} as const;
export type DietOptions = { dietPage?: DietPage; dietLayer?: DietLayer; dietFacts?: boolean; dietTwoPages?: boolean; dietCanonPages?: boolean;
  dietPresence?: boolean; dietHistory?: boolean; dietTools?: boolean; dietSceneCache?: boolean; dietHandles?: boolean };
const KEY: Record<DietFlag, keyof DietOptions> = { facts: "dietFacts", twoPages: "dietTwoPages", canonPages: "dietCanonPages", presence: "dietPresence",
  history: "dietHistory", tools: "dietTools", sceneCache: "dietSceneCache", handles: "dietHandles" };

/** The diet of a campaign's stored options (unknown values read as the defaults). */
export function dietOf(options: unknown): Diet {
  const stored = options && typeof options === "object" && !Array.isArray(options) ? options as Record<string, unknown> : {};
  const page = (DIET_PAGES as readonly unknown[]).includes(stored.dietPage) ? stored.dietPage as DietPage : DIET_DEFAULT_PAGE;
  const layer = (DIET_LAYERS as readonly unknown[]).includes(stored.dietLayer) ? stored.dietLayer as DietLayer : DIET_DEFAULT_LAYER;
  const flags = { ...PAGE_VARIANTS[page], ...(stored.dietPage === undefined || !(DIET_PAGES as readonly unknown[]).includes(stored.dietPage) ? DIET_DEFAULT_OVERRIDES : {}) } as Record<DietFlag, boolean>;
  for (const flag of DIET_FLAGS) if (typeof stored[KEY[flag]] === "boolean") flags[flag] = stored[KEY[flag]] as boolean;
  return { ...flags, page, layer };
}
/** The page as it was (P0, L0): nothing of the diet. */
export const DIET_OFF: Diet = Object.freeze({ ...NONE, page: "P0" as const, layer: "L0" as const });
export const dietOn = (diet: Diet) => DIET_FLAGS.some((flag) => diet[flag]) || diet.layer !== "L0";
