// ENGINE_2D_3B Part 2: the battle map's procedural figure, twice the size of ENGINE_2D_1's. That one stood in a
// 12 × 16 box of a 16-pixel cell with a body 8 × 14 art pixels; this one is drawn on a 16 × 28 grid of the same art
// pixels — as wide as the cell, a head and three quarters of a cell tall, feet on the cell's lower edge — so the head
// (8 × 9, with eyes) and the weapon (two pixels thick, with a guard or a head of steel) read at phone width.
// The figure is data: a list of rectangles, first match wins, from which both the shader's function and the
// measurements in the tests are made — one source, no sprite file. Parts are colours the shader fills by side
// (party verdigris, foes rust — or the campaign's own side colours, MERGE_PLAY_2 — others grey), by seed (hair, skin) and by state (the fallen greyed).
import type { Weapon } from "./figures.ts";

export const FIGURE2_W = 16, FIGURE2_H = 28;
/** ENGINE_2D_1's figure, for the comparison: its body box in art pixels (x 2…9, y 1…14 of the cell). */
export const FIGURE1_W = 8, FIGURE1_H = 14;

export const PART = { none: 0, skin: 1, hair: 2, body: 3, bodyShade: 4, legs: 5, belt: 6, steel: 7, wood: 8, boots: 9, eye: 10, skinShade: 11, bodyLight: 12, steelDark: 13, legsShade: 14, hairShade: 15, glow: 16, string: 17 } as const;
type PartName = keyof typeof PART;
/** [x0, y0, x1, y1] inclusive, the part, and the weapon it belongs to (absent: the body itself). */
export type FigureRect = { box: [number, number, number, number]; part: PartName; weapon?: Weapon };
const r = (x0: number, y0: number, x1: number, y1: number, part: PartName, weapon?: Weapon): FigureRect => ({ box: [x0, y0, x1, y1], part, ...(weapon ? { weapon } : {}) });

/** Front to back: what is held first, then the head, the torso and arms, the legs. */
export const FIGURE2: FigureRect[] = [
  // a sword in the right hand, a round-topped shield on the left arm
  r(15, 5, 15, 15, "steelDark", "blade"), r(14, 4, 14, 15, "steel", "blade"), r(12, 16, 15, 16, "belt", "blade"), r(14, 17, 14, 18, "wood", "blade"),
  r(2, 15, 2, 16, "steel", "blade"), r(1, 13, 3, 18, "body", "blade"), r(0, 12, 4, 19, "steelDark", "blade"),
  // a bow down the left side, its string, a quiver over the right shoulder
  r(0, 9, 0, 18, "wood", "bow"), r(1, 6, 1, 8, "wood", "bow"), r(1, 19, 1, 21, "wood", "bow"), r(2, 7, 2, 20, "string", "bow"),
  r(12, 6, 12, 7, "steel", "bow"), r(13, 7, 13, 8, "steel", "bow"), r(12, 8, 13, 11, "wood", "bow"),
  // a staff as tall as its bearer, a lit head
  r(13, 0, 15, 2, "glow", "staff"), r(14, 3, 14, 27, "wood", "staff"),
  // a dagger in each hand
  r(14, 13, 14, 16, "steel", "dagger"), r(13, 17, 15, 17, "belt", "dagger"), r(1, 13, 1, 16, "steel", "dagger"), r(0, 17, 2, 17, "belt", "dagger"),
  // a mace: a steel head on a haft
  r(12, 5, 12, 6, "steelDark", "mace"), r(13, 4, 15, 7, "steel", "mace"), r(14, 8, 14, 18, "wood", "mace"),
  // an axe: the blade forward of the haft
  r(10, 5, 10, 7, "steelDark", "axe"), r(11, 4, 13, 8, "steel", "axe"), r(14, 4, 14, 19, "wood", "axe"),
  // the head: eyes, hair over the brow and down the temples, the face
  r(6, 6, 6, 6, "eye"), r(9, 6, 9, 6, "eye"),
  r(5, 1, 10, 1, "hair"), r(10, 2, 11, 4, "hairShade"), r(4, 2, 9, 4, "hair"), r(4, 5, 4, 7, "hairShade"), r(11, 5, 11, 7, "hairShade"),
  r(10, 5, 10, 8, "skinShade"), r(5, 5, 9, 8, "skin"), r(6, 9, 9, 9, "skin"), r(7, 10, 8, 10, "skinShade"),
  // the torso: belt, a lit chest, the shaded side, shoulders; arms and hands; the hem
  r(4, 17, 11, 17, "belt"), r(5, 12, 6, 15, "bodyLight"), r(10, 12, 11, 18, "bodyShade"), r(3, 11, 12, 11, "body"), r(4, 12, 9, 18, "body"),
  r(2, 17, 3, 17, "skin"), r(12, 17, 13, 17, "skin"), r(2, 12, 3, 16, "bodyShade"), r(12, 12, 13, 16, "bodyShade"), r(4, 19, 11, 19, "bodyShade"),
  // legs and boots
  r(7, 20, 7, 24, "legsShade"), r(5, 20, 6, 24, "legs"), r(8, 20, 10, 24, "legs"), r(4, 25, 7, 27, "boots"), r(8, 25, 11, 27, "boots"),
];
const WEAPON_ID: Record<Weapon, number> = { blade: 1, bow: 2, staff: 3, dagger: 4, mace: 5, axe: 6 };

/** The part at a pixel of the figure's grid for a weapon (or none) — the same answer the shader's function gives. */
export function figure2Part(x: number, y: number, weapon: Weapon | null): number {
  for (const row of FIGURE2) {
    if (row.weapon && row.weapon !== weapon) continue;
    if (x >= row.box[0] && x <= row.box[2] && y >= row.box[1] && y <= row.box[3]) return PART[row.part];
  }
  return 0;
}
/** The figure's own box and how many pixels it fills, for a weapon. */
export function figure2Box(weapon: Weapon | null = null): { x0: number; y0: number; x1: number; y1: number; width: number; height: number; pixels: number } {
  let x0 = FIGURE2_W, y0 = FIGURE2_H, x1 = -1, y1 = -1, pixels = 0;
  for (let y = 0; y < FIGURE2_H; y++) for (let x = 0; x < FIGURE2_W; x++) if (figure2Part(x, y, weapon)) { pixels++; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { x0, y0, x1, y1, width: x1 - x0 + 1, height: y1 - y0 + 1, pixels };
}

/** The shader's side of the same list. `figure2Color` gives the colour at a pixel of the figure's grid (with a dark
 * outline one pixel round), or alpha 0. side: 0 party, 1 foe, 2 other; hair and skin vary by seed. */
export const FIGURE2_GLSL = `
uniform vec3 uSideParty, uSideFoe;
int figure2Part(ivec2 q, int weapon) {
  int x = q.x, y = q.y;
  if (x < 0 || y < 0 || x >= ${FIGURE2_W} || y >= ${FIGURE2_H}) return 0;
${FIGURE2.map((row) => `  if (${row.weapon ? `weapon == ${WEAPON_ID[row.weapon]} && ` : ""}x >= ${row.box[0]} && x <= ${row.box[2]} && y >= ${row.box[1]} && y <= ${row.box[3]}) return ${PART[row.part]};`).join("\n")}
  return 0;
}
vec4 figure2Color(ivec2 q, int side, bool hero, bool down, int weapon, float seed) {
  int part = figure2Part(q, weapon);
  if (part == 0) {
    bool edge = figure2Part(q + ivec2(1, 0), weapon) != 0 || figure2Part(q - ivec2(1, 0), weapon) != 0 ||
                figure2Part(q + ivec2(0, 1), weapon) != 0 || figure2Part(q - ivec2(0, 1), weapon) != 0;
    return edge ? vec4(0.06, 0.05, 0.05, 1.0) : vec4(0.0);
  }
  // MERGE_PLAY_2 (owner decision 3): the sides' cloth from the campaign's look (uSideParty / uSideFoe, set by the renderer;
  // verdigris and rust when the campaign gives none)
  vec3 body = side == 0 ? uSideParty : (side == 1 ? uSideFoe : vec3(0.56, 0.50, 0.40));
  vec3 hair = mix(vec3(0.16, 0.10, 0.06), vec3(0.66, 0.50, 0.24), fract(seed * 7.13));
  vec3 skin = mix(vec3(0.62, 0.44, 0.32), vec3(0.90, 0.70, 0.54), fract(seed * 3.71));
  vec3 c = part == ${PART.skin} ? skin : part == ${PART.skinShade} ? skin * 0.78 : part == ${PART.hair} ? hair : part == ${PART.hairShade} ? hair * 0.7 :
           part == ${PART.body} ? body : part == ${PART.bodyShade} ? body * 0.7 : part == ${PART.bodyLight} ? body * 1.22 :
           part == ${PART.legs} ? vec3(0.22, 0.19, 0.17) : part == ${PART.legsShade} ? vec3(0.14, 0.12, 0.11) :
           part == ${PART.belt} ? (hero ? vec3(0.95, 0.76, 0.34) : vec3(0.32, 0.23, 0.14)) :
           part == ${PART.steel} ? vec3(0.82, 0.84, 0.88) : part == ${PART.steelDark} ? vec3(0.50, 0.53, 0.58) :
           part == ${PART.wood} ? vec3(0.48, 0.31, 0.16) : part == ${PART.boots} ? vec3(0.13, 0.10, 0.09) :
           part == ${PART.eye} ? vec3(0.08, 0.06, 0.06) : part == ${PART.glow} ? vec3(1.0, 0.86, 0.42) : vec3(0.86, 0.84, 0.78);
  if (down) c = mix(c, vec3(0.35, 0.33, 0.32), 0.55);
  return vec4(c, 1.0);
}
`;
