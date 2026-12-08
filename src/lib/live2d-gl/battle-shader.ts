// ENGINE_2D_0 Part C: the battle map as one fragment shader. Every pixel is
// computed: the cell under it (snapped to 16 art pixels per cell, so it reads as
// pixel art), that cell's material from the theme (earth, stone, wood, water,
// snow), the DM's feature drawn on it (wall, cover, difficult ground, ledge,
// fire, lamp), light and sight from our geometry, the hero's legal moves, then the
// tokens. No sprites, no textures but one small data texture of the cells.

import { MATERIAL, NOISE, STATE_READ, STATE_UNIFORMS, STATE_WRITE, figure2Rolled } from "./glsl.ts";
import type { PassSpec } from "./passes.ts";
import { FIGURE2_GLSL } from "./figures-2x.ts";
import { GRADE_GLSL } from "./grade-gl.ts";
import { EFFECTS_GLSL } from "./effects-glsl.ts";
import { TEMPLATE_SECONDS } from "../live2d/engine/effects.ts";

/** ENGINE_2D_3B Part 2: the token pictures sit in one atlas, a slot per token of the state: 8 across, 4 down. */
export const TOKEN_ATLAS = { cols: 8, rows: 4, slot: 128 } as const;

export const MAX_TOKENS = 32;
/** EFFECTS_1: the effects drawn at once (a turn rarely plays more than four together), and the area templates among
 * them that have a cell mask (bits 1–6 of a cell's B byte; bit 7 is the hovered template). */
export const MAX_FX = 8, MAX_AREAS = 6;

export const VERTEX = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

/** SHADER_DIET_2: the battle is drawn in passes (passes.ts; battle-renderer.ts chains them): the ground (the painting
 * or the formula's surface and feature, fire and lamp) → the light, sight, grid, moves, templates and aim → the tokens →
 * the effects over them. Between passes each pixel's colour (and the noise or light a later pass reads) travels as the
 * floats' own bits, so the pixels are the one program's. */
const HEAD = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;
uniform vec2 uOrigin;
uniform float uCell;
uniform ivec2 uGrid;
uniform float uTime;
uniform ivec2 uHover;
uniform ivec2 uPicked;
uniform highp sampler2D uCells;
uniform vec4 uTok[${MAX_TOKENS}];
uniform vec4 uTokB[${MAX_TOKENS}];
uniform int uTokCount;
uniform sampler2D uTiles;   // ENGINE_2D_2 Part 4: the theme's tile atlas — 4 variants across, 6 rows (ground, wall, cover, difficult, water, elevation) of 64 × 64
uniform int uTileOn;        // 1 when the atlas is loaded; else the formula draws every material
uniform sampler2D uPaint;   // ENGINE_2D_3B Part 1: a painting of this field from above, the whole grid edge to edge
uniform int uPaintOn;       // 1 when the painting is loaded: it is the ground and its features; else tiles or the formula
uniform int uGridAll;       // MERGE_PLAY_2B: the grid is always drawn in battle, quiet; 1 (the # switch): heavier lines
uniform sampler2D uTokens;  // ENGINE_2D_3B Part 2: the token pictures (premultiplied alpha), slot i for token i
uniform vec4 uTokC[${MAX_TOKENS}];  // EFFECTS_1: x the fall (0..1, -1 none), y the glow ring (0..1, -1 none), z its element
uniform vec4 uFx[${MAX_FX}];        // EFFECTS_1: from (xy) and to (zw), in cells (a figure's chest, a cell's centre)
uniform vec4 uFxB[${MAX_FX}];       // kind, element, seconds since it began, its duration
uniform vec4 uFxC[${MAX_FX}];       // strength, area slot (-1 none), progress 0..1, seed
uniform vec4 uFxD[${MAX_FX}];       // an area's centre (xy) and reach (z) in cells; w 1 when the shot missed
uniform int uFxCount;
uniform vec4 uAim;                 // EFFECTS_1 Part 2: the range ring on hover — centre (xy) and radius (z) in cells, w 1 on
`;
const HELPERS = `
const float PX = 16.0;
const vec3 BRONZE = vec3(0.86, 0.66, 0.32);
// SHADER_DIET_1: 0 at run time, unknown to the compiler — a loop bounded by N + ROLL is compiled once, not unrolled
#define ROLL min(uTokCount, 0)

${NOISE}
${figure2Rolled(FIGURE2_GLSL)}
${GRADE_GLSL}
${EFFECTS_GLSL}
// R: kind (bits 0-2) | its material (bits 3-5); G: light (0-2) | seen << 2 | burning << 3 | lamp << 4; B: reach; A: the ground's material.
ivec4 cellData(ivec2 c) {
  if (c.x < 0 || c.y < 0 || c.x >= uGrid.x || c.y >= uGrid.y) return ivec4(0, 6, 0, 0);
  return ivec4(texelFetch(uCells, c, 0) * 255.0 + 0.5);
}
int kindOf(ivec4 d) { return d.r & 7; }
int materialOf(ivec4 d) { return (d.r >> 3) & 7; }
float lightOf(ivec2 c) { return float(cellData(clamp(c, ivec2(0), uGrid - 1)).g & 3) / 2.0; }
const float TEMPLATE = ${TEMPLATE_SECONDS.toFixed(2)};
// EFFECTS_1: the light the effects throw on the field (colour-weighted; necrotic below zero). A burst lights round its
// target, an area round its reach, a missile a little round its head as it flies.
vec3 fxLightAt(vec2 g) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ${MAX_FX}; i++) {
    if (i >= uFxCount) break;
    int kind = int(uFxB[i].x + 0.5), el = int(uFxB[i].y + 0.5);
    float t = uFxB[i].z, D = uFxB[i].w, s = uFxC[i].x;
    vec3 lc = fxLightColor(el); // SHADER_DIET_1: one fxLightColor and one fxLight in the program
    if (kind == 1 || kind == 2) {
      bool area = kind == 2; float tb = max(0.0, t - TEMPLATE * 0.5);
      float f = area ? 1.0 - smoothstep(0.0, uFxD[i].z + 2.5, length(g - uFxD[i].xy)) : 1.0 - smoothstep(0.0, 2.0 + s, length(g - uFx[i].zw));
      sum += lc * fxLight(el, area ? tb : t, area ? D - TEMPLATE * 0.5 : D, s) * f;
    }
    else if (kind == 0 && el != 9 && el != 10) { vec2 h = mix(uFx[i].xy, uFx[i].zw, uFxC[i].z); float f = 1.0 - smoothstep(0.0, 1.6, length(g - h)); sum += lc * 0.45 * f; }
  }
  return sum;
}

${MATERIAL}
// ENGINE_2D_2 Part 4: a cell's surface — the atlas where a tile exists, else the formula. A tile spans 4 × 4 cells pixel for
// pixel (16 art pixels a cell); each 4 × 4 block picks a variant, so a seam between variants falls on a grid line. Water
// keeps the formula's moving light over its tile (the animation stays procedural).
vec3 surface(int slot, int m, vec2 g, vec2 local, ivec2 cell) {
  vec3 f = material(m, g, local, cell);
  if (uTileOn == 0) return f;
  int s = m == 3 ? 4 : slot;
  ivec2 p = ivec2((cell.x & 3) * 16 + int(local.x * 16.0), (cell.y & 3) * 16 + int(local.y * 16.0));
  int v = int(hash(vec2(cell / 4) + float(s) * 7.31) * 4.0) & 3;
  vec3 t = texelFetch(uTiles, ivec2(v * 64 + p.x, s * 64 + p.y), 0).rgb;
  if (m == 3) return t * clamp(0.72 + (dot(f, vec3(0.3, 0.59, 0.11)) - 0.22) * 2.2, 0.6, 1.45);
  return t;
}
// SHADER_DIET_1: a cell's look names the surface it shows — the ground's (slot 0, the cell's ground material) or its
// feature's (slot, material) — and the factors on it, applied in order; surface() is evaluated once, at the end (the
// Direct3D 11 compiler inlines every call: eight surface() calls were eight copies of material()). SHADER_DIET_2: rim is
// the boulder's noise, taken by the ground pass in the field's noise loop.
vec3 feature(ivec4 d, vec2 g, vec2 local, ivec2 cell, float rim) {
  int k = kindOf(d), m = materialOf(d);
  int slot = 0, sm = d.a & 7; vec3 f = vec3(1.0);
  // the neighbours' kinds — above, left, below, right — read once, in a loop of four
  ivec4 kn;
  for (int k = 0; k < 4 + ROLL; k++) kn[k] = kindOf(cellData(cell + (k == 0 ? ivec2(0, -1) : k == 1 ? ivec2(-1, 0) : k == 2 ? ivec2(0, 1) : ivec2(1, 0))));
  int above = kn.x;
  if (k == 1 && m == 2) { // a wall of wood: stacked logs, rounded by their shading
    float row = floor(local.y * 3.0), fy = fract(local.y * 3.0);
    slot = 1; sm = 2; f.x = 0.55 + 0.5 * sin(fy * 3.14159);
    if (fy < 0.08) f.y = 0.4;
    if (above != 1 && local.y < 0.1) f.z = 1.35;
  } else if (k == 1) { // wall: bricks, raised, a lit top edge
    vec2 b = local * vec2(2.0, 4.0); float r = floor(b.y); b.x += mod(r, 2.0) * 0.5; vec2 fb = fract(b);
    slot = 1; sm = m; f.x = 0.62 + 0.28 * hash(floor(b) + vec2(cell) * 1.7);
    if (fb.y < 0.16 || fb.x < 0.07) f.y = 0.42;
    if (above != 1 && local.y < 0.12) f.z = 1.45;
  } else if (k == 2) { // cover: a crate of wood, or a boulder of stone, with its shadow (on the ground)
    vec2 q = local - 0.5;
    float shadow = length((q - vec2(0.06, 0.09)) * vec2(1.0, 1.4));
    f.x = shadow < 0.42 ? 0.55 : 1.0;
    if (m == 2) {
      if (abs(q.x) < 0.36 && abs(q.y) < 0.36) {
        slot = 2; sm = 2; f.x = 1.05;
        if (abs(q.x) > 0.29 || abs(q.y) > 0.29 || abs(q.x - q.y) < 0.05) f.y = 0.55;
      }
    } else {
      float r = 0.36 + (rim - 0.5) * 0.12;
      if (length(q) < r) {
        vec3 nrm = normalize(vec3(q, sqrt(max(0.0, r * r - dot(q, q)))));
        float lit = clamp(dot(nrm, normalize(vec3(-0.5, -0.6, 0.65))), 0.0, 1.0);
        slot = 2; sm = m; f.x = 0.45 + 0.75 * floor(lit * 4.0) / 4.0;
      }
    }
  } else if (k == 3) { // difficult ground: the theme's material; stone reads as rubble (on the ground)
    if (m == 1) {
      vec2 s = local * 3.0; vec2 id = floor(s); vec2 fs = fract(s) - 0.5;
      vec4 hr; // a stone's size, its offset and its shade: four hashes in a loop
      for (int j = 0; j < 4 + ROLL; j++) hr[j] = hash(j == 0 ? id + vec2(cell) : j == 1 ? id + 3.3 : j == 2 ? id + 5.5 : id + vec2(cell) * 2.0);
      float r = 0.25 + hr.x * 0.2;
      if (length(fs + (vec2(hr.y, hr.z) - 0.5) * 0.2) < r) { slot = 3; sm = 1; f.x = 0.7 + 0.5 * hr.w; }
      else f.x = 0.7;
    } else { slot = 3; sm = m; }
  } else if (k == 4) { // a ledge: lighter, bevelled where it ends
    slot = 5; sm = m; f.x = 1.2;
    bool up = above != 4, left = kn.y != 4;
    bool down = kn.z != 4, right = kn.w != 4;
    if ((up && local.y < 0.1) || (left && local.x < 0.1)) f.y = 1.3;
    if ((down && local.y > 0.86) || (right && local.x > 0.9)) f.z = 0.45;
  } else if ((above == 1 || above == 4) && local.y < 0.28) f.x = 0.62; // plain ground: walls and cover above cast a short shadow
  return surface(slot, sm, g, local, cell) * f.x * f.y * f.z;
}

// n: fbm(vec2(local.x * 4.0, local.y * 3.0 + uTime * 2.6)), taken by main() with the field's other noise
vec3 fire(vec3 c, vec2 local, float n) {
  float shape = (1.0 - local.y) * 1.25 - abs(local.x - 0.5) * 1.6 + n * 0.55 - 0.45;
  if (shape > 0.0) {
    float h = clamp(shape * 2.2, 0.0, 1.0);
    vec3 f = h > 0.66 ? vec3(1.0, 0.9, 0.45) : (h > 0.33 ? vec3(1.0, 0.55, 0.12) : vec3(0.78, 0.22, 0.06));
    return f;
  }
  return c;
}

vec3 lamp(vec3 c, vec2 local) {
  if (abs(local.x - 0.5) < 0.05 && local.y > 0.3 && local.y < 0.9) return vec3(0.18, 0.13, 0.09);
  float d = length(local - vec2(0.5, 0.27));
  if (d < 0.11) return vec3(1.0, 0.93, 0.62);
  if (d < 0.2) return mix(c, vec3(1.0, 0.85, 0.5), 0.35);
  return c;
}

`;
const PRELUDE = (state: boolean) => state ? `void main() {
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 g = (px - uOrigin) / uCell;
  if (g.x < 0.0 || g.y < 0.0 || g.x >= float(uGrid.x) || g.y >= float(uGrid.y)) {
    vec2 uv = px / uRes - 0.5;
    writeState(vec3(0.0), 0u, vec3(0.0), 0u); // the margin: the last pass draws it
    return;
  }
  vec2 gq = (floor(g * PX) + 0.5) / PX;
  ivec2 cell = ivec2(floor(gq));
  vec2 local = fract(gq);
  vec2 fine = fract(g);          // the place inside the cell at the picture's own resolution (the art cell is PX wide; the picture uCell)
  float line = 1.0 / uCell;      // one pixel of the picture: the thin lines
  ivec4 d = cellData(cell);
  bool painted = uPaintOn == 1;
  vec3 c;
  bool burning = ((d.g >> 3) & 1) == 1, lit = ((d.g >> 4) & 1) == 1;
  bool water = painted && kindOf(d) == 3 && materialOf(d) == 3;
` : `void main() {
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 g = (px - uOrigin) / uCell;
  if (g.x < 0.0 || g.y < 0.0 || g.x >= float(uGrid.x) || g.y >= float(uGrid.y)) {
    vec2 uv = px / uRes - 0.5;
    outColor = vec4(vec3(0.07, 0.063, 0.055) * (1.0 - dot(uv, uv) * 0.6), 1.0);
    return;
  }
  vec2 gq = (floor(g * PX) + 0.5) / PX;
  ivec2 cell = ivec2(floor(gq));
  vec2 local = fract(gq);
  vec2 fine = fract(g);          // the place inside the cell at the picture's own resolution (the art cell is PX wide; the picture uCell)
  float line = 1.0 / uCell;      // one pixel of the picture: the thin lines
  ivec4 d = cellData(cell);
  bool painted = uPaintOn == 1;
  vec3 c;
  bool burning = ((d.g >> 3) & 1) == 1, lit = ((d.g >> 4) & 1) == 1;
  bool water = painted && kindOf(d) == 3 && materialOf(d) == 3;
`;
const stateHead = `${HEAD}${STATE_UNIFORMS}${STATE_WRITE}${STATE_READ}${HELPERS}`;
export type BattlePass = PassSpec & { label: string; fragment: string };
/** The battle's passes, in the order they are drawn. */
export function battlePasses(): BattlePass[] {
  return [
    { id: "ground", label: "the ground: the painting or the surface and feature, fire, lamp", kind: "state", fragment: `${stateHead}${PRELUDE(true)}  // SHADER_DIET_1: the field's own noise, once (one fbm in a loop of three): a formula cell's flame (fire) or a
  // painting's water; over a painting, the fire's flicker and its tongues. SHADER_DIET_2: and the boulder's rim (the
  // feature's one noise) — one noise in one octave loop: step i is field i / 3's octave i % 3 (fbm's own sum, in its
  // order); step 9 the boulder's
  float t2 = uTime * 2.6;
  vec3 fn = vec3(0.0);
  float fv = 0.0, fa = 0.0, rim = 0.0;
  vec2 fp = vec2(0.0), bq = local - 0.5;
  bool boulder = !painted && kindOf(d) == 2 && materialOf(d) != 2;
  for (int i = 0; i < 10 + ROLL; i++) {
    int j = i / 3, o = i - j * 3;
    if (j == 3 ? !boulder : j == 0 ? !(water || (burning && !painted)) : !(painted && burning)) continue;
    if (o == 0 && j < 3) {
      fv = 0.0; fa = 0.5;
      fp = j == 0 ? (painted ? g * 1.7 + uTime * 0.15 : vec2(local.x * 4.0, local.y * 3.0 + t2))
        : j == 1 ? vec2(g.x * 3.0 + t2 * 0.7, g.y * 3.0 - t2) : vec2(fine.x * 5.0, fine.y * 4.0 + t2);
    }
    float v = noise(j == 3 ? vec2(atan(bq.y, bq.x) * 2.0, float(cell.x)) : fp);
    if (j == 3) { rim = v; continue; }
    fv += fa * v; fp *= 2.03; fa *= 0.5;
    if (o == 2) { if (j == 0) fn.x = fv; else if (j == 1) fn.y = fv; else fn.z = fv; }
  }
  if (painted) {
    // The painting is decoration under the truth: it gives the ground and how the features look; everything below —
    // fire, lamp, water's motion, light, sight, the legal moves, the tokens — is still drawn from the state, on top.
    c = gradePainting(texture(uPaint, g / vec2(uGrid)).rgb); // MERGE_PLAY_2 a4.1: pulled towards the campaign reference
    if (water) {
      float w = sin(g.x * 4.0 + g.y * 1.5 + uTime * 1.6 + fn.x * 6.0) * 0.5 + 0.5;
      c = c * (0.9 + 0.22 * w) + smoothstep(0.9, 1.0, w) * 0.1;
    }
  } else {
    c = feature(d, gq, local, cell, rim); // the ground, or the feature on it (one surface() — see feature)
  }
  if (burning && !painted) c = fire(c, local, fn.x);
  if (lit) {
    if (painted) { float dl = length(fine - 0.5); c += vec3(1.0, 0.85, 0.5) * 0.4 * smoothstep(0.5, 0.0, dl) * (0.85 + 0.15 * sin(uTime * 5.0)); }
    else c = lamp(c, local);
  }

  writeState(c, 0u, fn, 0u);
}
` },
    { id: "light", label: "the light, sight, grid, legal moves, templates, aim", kind: "state", fragment: `${stateHead}${PRELUDE(true)}  uvec4 s0 = stateAt(uIn0);
  c = stateRgb(s0); vec3 fn = stateRgb(stateAt(uIn1)); // the ground's colour and its noise
  // Light: the cells' levels blended between centres — in bands over the art pixels, smooth over a painting; fire flickers.
  vec2 lc = (painted ? g : gq) - 0.5; ivec2 c0 = ivec2(floor(lc)); vec2 t = fract(lc);
  vec4 lv;
  for (int k = 0; k < 4 + ROLL; k++) lv[k] = lightOf(c0 + ivec2(k & 1, k >> 1));
  float L = mix(mix(lv.x, lv.y, t.x), mix(lv.z, lv.w, t.x), t.y);
  if (!painted) L = floor(L * 6.0 + 0.5) / 6.0;
  bool glowing = (burning && !painted) || (lit && !painted);
  // EFFECTS_1: a burst's light reaches the light pass for its duration (a fireball lights the cave), tinted its colour
  vec3 fxL = uFxCount > 0 ? fxLightAt(painted ? g : gq) : vec3(0.0);
  float fxA = max(fxL.r, max(fxL.g, fxL.b)) + min(0.0, min(fxL.r, min(fxL.g, fxL.b)));
  if (!glowing) c *= mix(vec3(0.13, 0.14, 0.22), vec3(1.0, 0.97, 0.9), clamp(L + fxA * 0.85, 0.0, 1.0)) * (vec3(1.0) + max(fxL, vec3(-0.6)) * 0.55);
  else if (fxA > 0.0) c *= vec3(1.0) + fxL * 0.3;
  if (painted && burning) {
    // Over a painting the fire is already painted: ours is its motion — a flickering glow and small tongues of flame,
    // added after the light so the dark round it does not dim them.
    float dl = length(fine - vec2(0.5, 0.55));
    float flick = 0.55 + 0.45 * fn.y;
    c += vec3(1.0, 0.52, 0.16) * 0.55 * flick * smoothstep(0.62, 0.0, dl);
    float tongue = (0.78 - fine.y) * 1.5 - abs(fine.x - 0.5) * 3.4 + fn.z * 0.7 - 0.62;
    if (tongue > 0.0) c = mix(c, tongue > 0.22 ? vec3(1.0, 0.9, 0.5) : vec3(1.0, 0.6, 0.16), 0.7);
  }
  // Sight: what the hero cannot see is greyed and veiled.
  if (((d.g >> 2) & 1) == 0) { float y = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(c, vec3(y), 0.65) * 0.55 + vec3(0.015, 0.015, 0.04); }
  // The grid (MERGE_PLAY_2B, EFFECTS_1 amendment 2 — the owner's later word supersedes ENGINE_2D_3B's «lines only round
  // the legal moves»): always on in battle, quiet lines one picture pixel wide; the # switch only makes them heavier.
  if (fine.x < line * (uGridAll == 1 ? 1.6 : 1.0) || fine.y < line * (uGridAll == 1 ? 1.6 : 1.0)) c *= uGridAll == 1 ? 0.7 : 0.88;
  // The neighbours' reach bits (left, right, above, below), read once for the outlines below; off the grid reads 0.
  ivec4 nb;
  for (int k = 0; k < 4 + ROLL; k++) nb[k] = cellData(cell + (k < 2 ? ivec2(k * 2 - 1, 0) : ivec2(0, k * 2 - 5))).b;
  // The hero's legal moves: a breath of bronze and a thin outline (a line between two legal cells is drawn once).
  if ((d.b & 1) == 1) {
    bool strong = cell == uHover || cell == uPicked;
    c = mix(c, BRONZE, strong ? 0.4 : 0.07 + 0.03 * sin(uTime * 3.0));
    bool edge = fine.x < line || fine.y < line
      || (fine.x > 1.0 - line && (nb.y & 1) == 0) || (fine.y > 1.0 - line && (nb.w & 1) == 0);
    float rim = min(min(fine.x, 1.0 - fine.x), min(fine.y, 1.0 - fine.y));
    if (strong ? rim < line * 2.0 : edge) c = mix(c, BRONZE * 1.15, strong ? 0.95 : 0.6);
  }
  // EFFECTS_1: an area's template, drawn once at the cast — its cells tinted and outlined, then gone as the burst fills
  // it; the hovered template (bit 7) and the range ring, bronze, while the pointer aims.
  for (int i = 0; i < ${MAX_FX}; i++) {
    if (i >= uFxCount) break;
    int slot = int(uFxC[i].y + 0.5);
    if (int(uFxB[i].x + 0.5) != 2 || uFxC[i].y < -0.5 || ((d.b >> (1 + slot)) & 1) == 0) continue;
    float t = uFxB[i].z, k = uFxC[i].z > 0.999 && uFxB[i].z >= uFxB[i].w ? 1.0 : (1.0 - smoothstep(TEMPLATE * 0.7, TEMPLATE * 1.3, t)) * smoothstep(0.0, 0.08, t);
    vec3 tint = mix(fxLightColor(int(uFxB[i].y + 0.5)), BRONZE, 0.5);
    ivec4 in4 = (nb >> (1 + slot)) & 1;
    bool edge = (fine.x < line * 2.0 && in4.x == 0) || (fine.x > 1.0 - line * 2.0 && in4.y == 0)
      || (fine.y < line * 2.0 && in4.z == 0) || (fine.y > 1.0 - line * 2.0 && in4.w == 0);
    c = mix(c, tint, (edge ? 0.85 : 0.16) * k);
  }
  if (((d.b >> 7) & 1) == 1) {
    ivec4 h4 = (nb >> 7) & 1;
    bool edge = h4.x == 0 && fine.x < line * 2.0 || h4.y == 0 && fine.x > 1.0 - line * 2.0
      || h4.z == 0 && fine.y < line * 2.0 || h4.w == 0 && fine.y > 1.0 - line * 2.0;
    c = mix(c, BRONZE * 1.1, edge ? 0.9 : 0.2);
  }
  if (uAim.w > 0.5) {
    // MERGE_PLAY_2B: the range radius, dotted — round dots about three to a cell along the circle, held while aiming
    vec2 dv = g - uAim.xy; float rr = length(dv);
    float n = max(12.0, floor(uAim.z * 6.2832 * 3.0));
    float along = fract(atan(dv.y, dv.x) / 6.2832 * n) - 0.5;
    float dd = length(vec2(along * 6.2832 * uAim.z / n, rr - uAim.z));
    if (dd < line * 2.2) c = mix(c, BRONZE * 1.25, 0.9);
  }
  writeState(c, floatBitsToUint(L), vec3(0.0), 0u);
}
` },
    { id: "tokens", label: "the tokens", kind: "state", fragment: `${stateHead}${PRELUDE(true)}  uvec4 s0 = stateAt(uIn0);
  c = stateRgb(s0); float L = uintBitsToFloat(s0.a); // the lit field and the cell's light
  // Tokens (ENGINE_2D_3B Part 2): figures twice ENGINE_2D_1's size — as wide as the cell, a head and three quarters of
  // a cell tall, feet on the cell's lower edge — party verdigris, foes rust (or the campaign's sideColors), others grey; the hero's gold belt and ring;
  // whoever acts ringed in light; the fallen lying on their side; foes' hit points under the feet. A token that has a
  // picture is drawn with it instead, in the cell, over the same shadow and rings. The renderer sends them back to
  // front (by row), so a figure in front stands over the one behind it.
  for (int i = 0; i < ${MAX_TOKENS}; i++) {
    if (i >= uTokCount) break;
    vec4 a = uTok[i]; vec4 b = uTokB[i]; vec4 e = uTokC[i];
    vec2 ap = (g - a.xy) * PX;                       // art pixels from the cell's corner
    // EFFECTS_1: a fall is the standing figure tipped over onto its side (the down pose at its end), round a point
    // chosen so its last frame is the lying figure exactly
    bool falling = e.x >= 0.0 && e.x < 1.0;
    if (ap.x < (falling ? -16.0 : -8.0) || ap.y < -14.0 || ap.x >= (falling ? 32.0 : 24.0) || ap.y >= 21.0) continue;
    vec2 hp = (floor(ap * 2.0) + 0.5) / 2.0;         // half art pixels: the shadow and the rings
    int side = int(a.z + 0.5), flags = int(a.w + 0.5);
    bool hero = (flags & 1) == 1, acting = (flags & 2) == 2, down = (flags & 4) == 4 && !falling, pictured = (flags & 8) == 8;
    float phi = -e.x * FX_PI * 0.5;
    vec2 fp = ap;
    if (falling) { vec2 pv = vec2(11.0, 5.0), dd = ap - pv; fp = pv + vec2(cos(phi) * dd.x + sin(phi) * dd.y, -sin(phi) * dd.x + cos(phi) * dd.y); }
    vec2 fa = floor(fp);                             // the figure's art pixel (tipped over while it falls)
    float r = length((hp - vec2(8.0, 14.0)) / vec2(7.0, 2.6));
    bool dim = down || (falling && e.x > 0.5);
    if (r < 0.86) c *= 0.55;
    if (hero && r >= 0.86 && r < 1.08) c = dim ? mix(c, BRONZE, 0.35) : BRONZE * 1.1;
    // MERGE_PLAY_2 (owner decision 3): a token picture stands on a rim of its side's colour (the campaign's look)
    else if (pictured && side != 2 && r >= 0.82 && r < 1.12) c = (side == 0 ? uSideParty : uSideFoe) * 1.1;
    if (acting && r >= 1.08 && r < 1.42) c = mix(c, vec3(1.0, 0.92, 0.7), (0.5 + 0.3 * sin(uTime * 4.0)) * (dim ? 0.35 : 1.0));
    if (e.y >= 0.0) { vec4 ring = fxRing(int(e.z + 0.5), r / 1.15, e.y); c = c * (1.0 - ring.a) + ring.rgb; }
    float shade = 0.62 + 0.38 * L;
    if (pictured) {
      // the picture's square: a cell and six tenths (TOKEN_CELLS), centred a pixel above the cell's centre — about
      // the procedural figure's reach; lifted a little, since the pictures are painted in muted colours
      vec2 uv = (ap - vec2(8.0 - ${(1.6 * 8).toFixed(1)}, 7.0 - ${(1.6 * 8).toFixed(1)})) / ${(1.6 * 16).toFixed(1)};
      if (uv.x >= 0.0 && uv.y >= 0.0 && uv.x < 1.0 && uv.y < 1.0) {
        if (down) uv = vec2(uv.y, 1.0 - uv.x);
        if (falling) { vec2 du = uv - 0.5; uv = 0.5 + vec2(cos(phi) * du.x + sin(phi) * du.y, -sin(phi) * du.x + cos(phi) * du.y); }
        vec4 t = texture(uTokens, (vec2(float(i % ${TOKEN_ATLAS.cols}), float(i / ${TOKEN_ATLAS.cols})) + 0.02 + uv * 0.96) / vec2(${TOKEN_ATLAS.cols}.0, ${TOKEN_ATLAS.rows}.0));
        if (down) t.rgb = mix(t.rgb, vec3(dot(t.rgb, vec3(0.3, 0.59, 0.11))), 0.7) * 0.8;
        c = c * (1.0 - t.a) + min(t.rgb * 1.3, vec3(t.a)) * shade;
      }
    } else {
      ivec2 q = down ? ivec2(int(fa.y), int(fa.x) + 6) : ivec2(int(fa.x), int(fa.y) + 12);
      vec4 col = figure2Color(q, side, hero, down, int(b.z + 0.5), b.w);
      if (col.a > 0.0) c = col.rgb * shade;
    }
    if (b.y > 0.5 && side != 0 && fa.y == 15.0 && fa.x >= 2.0 && fa.x <= 13.0) {
      c = (fa.x - 2.0) / 12.0 < b.x ? vec3(0.82, 0.2, 0.14) : vec3(0.08, 0.06, 0.05);
    }
  }
  writeState(c, 0u, vec3(0.0), 0u);
}
` },
    { id: "effects", label: "the effects over the figures", kind: "out", fragment: `${HEAD}${STATE_UNIFORMS}${STATE_READ}out vec4 outColor;
${HELPERS}${PRELUDE(false)}  c = stateRgb(stateAt(uIn0));
  // EFFECTS_1: the effects over the figures — a missile in flight, a burst on its target, an area's burst inside its
  // cells. Drawn from the records' phase; reduced motion holds each at its final frame (the renderer sends it so).
  vec2 fg = painted ? g : gq;
  for (int i = 0; i < ${MAX_FX}; i++) {
    if (i >= uFxCount) break;
    int kind = int(uFxB[i].x + 0.5), el = int(uFxB[i].y + 0.5);
    float t = uFxB[i].z, D = uFxB[i].w, s = uFxC[i].x, p = uFxC[i].z, seed = uFxC[i].w;
    vec4 o = vec4(0.0);
    if (kind == 0) {
      vec2 A = uFx[i].xy, B = uFx[i].zw, dir = normalize(B - A + vec2(1e-4, 0.0));
      if (uFxD[i].w > 0.5) B += dir * 1.3 + vec2(-dir.y, dir.x) * 0.35;   // a miss flies past
      dir = normalize(B - A + vec2(1e-4, 0.0));
      vec2 h = mix(A, B, p);
      o = fxProjectile(el, fg, h, dir, min(1.6, length(h - A)), el == 9 ? 0.12 : 0.15 + 0.03 * s, t, seed);
    } else if (kind == 1 || (kind == 2 && uFxC[i].y > -0.5 && ((d.b >> (1 + int(uFxC[i].y + 0.5))) & 1) == 1 && t > TEMPLATE * 0.5)) {
      // a burst on its target, or an area's burst inside its cells (after its template): one fxBurst in the program
      bool area = kind == 2;
      vec2 at = area ? (fg - uFxD[i].xy) / (max(0.8, uFxD[i].z) + 0.5) : (fg - uFx[i].zw) / (0.6 + 0.22 * s);
      o = fxBurst(el, at, area ? t - TEMPLATE * 0.5 : t, area ? D - TEMPLATE * 0.5 : D, s, seed);
      if (area) o *= 0.92;
    }
    c = c * (1.0 - o.a) + o.rgb;
  }
  outColor = vec4(c, 1.0);
}
` },
  ];
}
/** The battle's GLSL, its passes' sources in the order they are drawn (for reading: the renderer links each pass). */
export const FRAGMENT = battlePasses().map((pass) => pass.fragment).join("\n");
