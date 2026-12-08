// ENGINE_2D_1: GLSL shared by our renderers (battle map, scene, region). Pure
// strings spliced into the fragment shaders; no library. ENGINE_2D_0's noise and
// materials (earth, stone, wood, water, snow) moved here unchanged; the palette
// snap and the pixel figure are new.

/** Value noise and three-octave fbm (ENGINE_2D_0). SHADER_DIET_1: ROLL — 0 at run time, but not to the compiler (a
 * program defines it from one of its own uniforms, e.g. \`min(uPropCount, 0)\`; 0 when it does not) — keeps a loop bounded
 * by N + ROLL a loop: the Direct3D 11 compiler inlines every call and unrolls short loops, so fbm's three octaves were
 * three copies of noise at every one of its calls. The octaves and their order are unchanged. */
export const NOISE = `#ifndef ROLL
#define ROLL 0
#endif
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  vec4 h; // SHADER_DIET_1: the four corners' hashes in a loop of four (one hash in each noise); the same values, the same mix
  for (int k = 0; k < 4 + ROLL; k++) h[k] = hash(k == 0 ? i : i + vec2(float(k & 1), float(k >> 1)));
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
}
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 3 + ROLL; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
`;

/** The five procedural materials at 16 art pixels a cell (ENGINE_2D_0); needs `PX` and `uTime`. SHADER_DIET_1: each
 * copy of material() holds one noise and one hash — the grain's three octaves (fbm's own loop; wood's grain is its
 * first octave alone) and the hashes it reads (earth two, the rest one) in short rolled loops, the same values. */
export const MATERIAL = `vec3 material(int m, vec2 g, vec2 local, ivec2 cell) {
  vec2 ap = floor(g * PX);
  float plank = floor(local.y * 4.0);
  // n: fbm(water's ripple or the others' grain), or wood's grain noise — one noise in an octave loop
  float n = 0.0, a = m == 2 ? 1.0 : 0.5;
  vec2 np = m == 3 ? g * 1.7 + uTime * 0.15 : m == 2 ? vec2(g.x * 2.0, plank * 5.0) : g * 2.7;
  for (int i = 0; i < 3 + ROLL; i++) { if (m == 2 && i > 0) continue; n += a * noise(np); np *= 2.03; a *= 0.5; }
  vec2 s = local * 2.0; float row = floor(s.y); s.x += mod(row + float(cell.y), 2.0) * 0.5;
  vec2 id = floor(s) + vec2(cell) * 3.1;
  vec2 h = vec2(0.0);
  for (int k = 0; k < 2 + ROLL; k++) {
    if (k == 1 && m != 0) continue;
    float v = hash(m == 0 ? (k == 0 ? ap : ap + 7.1) : m == 1 ? id : m == 2 ? vec2(plank, float(cell.y * 7 + cell.x)) : ap + floor(uTime * (m == 3 ? 3.0 : 2.0)));
    if (k == 0) h.x = v; else h.y = v;
  }
  if (m == 0) {
    vec3 c = mix(vec3(0.27, 0.21, 0.14), vec3(0.38, 0.30, 0.19), n);
    c = mix(c, vec3(0.28, 0.36, 0.16), step(0.88, h.x) * 0.75);
    c = mix(c, vec3(0.47, 0.43, 0.36), step(0.95, h.y) * 0.6);
    return c;
  }
  if (m == 1) {
    vec2 f = fract(s);
    float edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
    vec3 c = mix(vec3(0.29, 0.29, 0.31), vec3(0.43, 0.42, 0.43), h.x * 0.7 + n * 0.3);
    c *= edge < 0.06 ? 0.6 : (edge < 0.12 ? 0.9 : 1.0);
    return c;
  }
  if (m == 2) {
    float shade = h.x;
    float grain = sin(g.x * 10.0 + n * 5.0) * 0.5 + 0.5;
    vec3 c = mix(vec3(0.33, 0.21, 0.11), vec3(0.52, 0.34, 0.18), shade * 0.6 + grain * 0.3);
    c *= fract(local.y * 4.0) < 0.13 ? 0.58 : 1.0;
    return c;
  }
  if (m == 3) {
    float w = sin(g.x * 4.0 + g.y * 1.5 + uTime * 1.6 + n * 6.0) * 0.5 + 0.5;
    vec3 c = mix(vec3(0.08, 0.21, 0.30), vec3(0.16, 0.35, 0.46), floor(w * 4.0) / 4.0);
    c += step(0.93, w) * step(0.55, h.x) * 0.2;
    return c;
  }
  vec3 c = mix(vec3(0.74, 0.78, 0.86), vec3(0.93, 0.95, 0.99), floor(n * 5.0) / 5.0);
  c += step(0.987, h.x) * 0.2;
  return c;
}
`;

/** Snap a colour to the theme's palette through its lookup texture (themes.ts paletteLut: x = r + 32·b, y = g). */
export const SNAP = `
vec3 snapToPalette(sampler2D lut, vec3 c) {
  ivec3 q = ivec3(clamp(c, 0.0, 1.0) * 31.0 + 0.5);
  return texelFetch(lut, ivec2(q.r + 32 * q.b, q.g), 0).rgb;
}
`;

/** Weapon hints by the record's class word (figureWeapon in figures.ts): 0 none, 1 blade, 2 bow, 3 staff, 4 dagger, 5 mace, 6 axe. */
export const FIGURE = `
// A figure stands in a cell of 16 × 16 art pixels (a: y down), in a 12 × 16 box from x = 2, drawn from a handful of
// parts: head, hair, body in the side's colour, arms, hands, legs, a belt (gold for the hero), and a weapon hint. Part
// ids: 0 none, 1 skin, 2 hair, 3 body, 4 body shade, 5 legs, 6 belt, 7 steel, 8 wood, 9 boots. A figure that is down
// lies on its side along the cell's lower part (the box transposed).
int figurePart(ivec2 a, int weapon, bool down) {
  ivec2 q = down ? ivec2(a.y - 4, a.x) : ivec2(a.x - 2, a.y);
  int x = q.x, y = q.y;
  if (x < 0 || y < 0 || x > 11 || y > 15) return 0;
  // weapon first: it is held in front
  if (weapon == 1 && x == 10 && y >= 3 && y <= 10) return y == 9 ? 6 : 7;
  if (weapon == 1 && y == 9 && (x == 9 || x == 11)) return 6;
  if (weapon == 2 && ((x == 1 && (y == 3 || y == 4 || y == 11 || y == 12)) || (x == 0 && y >= 5 && y <= 10))) return 8;
  if (weapon == 3 && x == 10 && y >= 1 && y <= 14) return 8;
  if (weapon == 3 && y <= 1 && x >= 10 && x <= 11) return 7;
  if (weapon == 4 && x == 10 && y >= 8 && y <= 10) return y == 10 ? 6 : 7;
  if (weapon == 5 && x == 10 && y >= 6 && y <= 11) return 8;
  if (weapon == 5 && x >= 9 && x <= 11 && y >= 4 && y <= 5) return 7;
  if (weapon == 6 && x == 10 && y >= 4 && y <= 11) return 8;
  if (weapon == 6 && x == 11 && y >= 3 && y <= 6) return 7;
  if (y >= 1 && y <= 2 && x >= 4 && x <= 7) return 2;
  if (y == 3 && (x == 4 || x == 7)) return 2;
  if (y >= 3 && y <= 5 && x >= 4 && x <= 7) return 1;
  if (y >= 6 && y <= 10 && x >= 3 && x <= 8) return y == 9 ? 6 : (x >= 7 ? 4 : 3);
  if (y >= 6 && y <= 9 && (x == 2 || x == 9)) return 4;
  if (y == 10 && (x == 2 || x == 9)) return 1;
  if (y >= 11 && y <= 13 && ((x >= 4 && x <= 5) || (x >= 6 && x <= 7))) return 5;
  if (y == 14 && ((x >= 3 && x <= 5) || (x >= 6 && x <= 8))) return 9;
  return 0;
}
// The figure's colour at art pixel q of its cell (with a dark outline one pixel round), or alpha 0. side: 0 party, 1 foe, 2 other; hair varies by seed.
// SHADER_DIET_1: the pixel and its four neighbours in one loop (5 + ROLL, see NOISE): one figurePart in the program.
vec4 figureColor(ivec2 q, int side, bool hero, bool down, int weapon, float seed) {
  int part = 0; bool edge = false;
  for (int k = 0; k < 5 + ROLL; k++) {
    if (k > 0 && (part != 0 || edge)) continue;
    int at = figurePart(q + (k == 0 ? ivec2(0) : k == 1 ? ivec2(1, 0) : k == 2 ? ivec2(-1, 0) : k == 3 ? ivec2(0, 1) : ivec2(0, -1)), weapon, down);
    if (k == 0) part = at; else edge = at != 0;
  }
  if (part == 0) return edge ? vec4(0.06, 0.05, 0.05, 1.0) : vec4(0.0);
  vec3 body = side == 0 ? vec3(0.20, 0.55, 0.52) : (side == 1 ? vec3(0.70, 0.22, 0.16) : vec3(0.56, 0.50, 0.40));
  vec3 hair = mix(vec3(0.16, 0.10, 0.06), vec3(0.62, 0.46, 0.22), fract(seed * 7.13));
  vec3 c = part == 1 ? vec3(0.86, 0.66, 0.50) : part == 2 ? hair : part == 3 ? body : part == 4 ? body * 0.72 :
           part == 5 ? vec3(0.20, 0.17, 0.15) : part == 6 ? (hero ? vec3(0.95, 0.76, 0.34) : vec3(0.30, 0.22, 0.14)) :
           part == 7 ? vec3(0.80, 0.82, 0.86) : part == 8 ? vec3(0.46, 0.30, 0.16) : vec3(0.12, 0.10, 0.09);
  if (down) c = mix(c, vec3(0.35, 0.33, 0.32), 0.55);
  return vec4(c, 1.0);
}
`;

/** The one full-screen triangle every pass draws. */
export const PASS_VERTEX = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

/** A screen drawn at its art resolution (16 pixels a cell) into a texture is scaled up by this pass, pixel for pixel, to its
 * rectangle on the canvas (a zoom or a pan only moves the rectangle); outside it, the dark vignette. */
export const BLIT_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform vec4 uRect;
uniform sampler2D uArt;
out vec4 outColor;
void main() {
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 p = (px - uRect.xy) / uRect.zw;
  if (p.x < 0.0 || p.y < 0.0 || p.x >= 1.0 || p.y >= 1.0) {
    vec2 uv = px / uRes - 0.5;
    outColor = vec4(vec3(0.07, 0.063, 0.055) * (1.0 - dot(uv, uv) * 0.6), 1.0);
    return;
  }
  outColor = vec4(texture(uArt, vec2(p.x, 1.0 - p.y)).rgb, 1.0);
}
`;

/** SHADER_DIET_1: a figure's outline (the pixel and its four neighbours) asks the figure's part function five times, and
 * the Direct3D 11 compiler inlines all five. This rewrites \`figure2Color\` (figures-2x.ts, FIGURE2_GLSL) to ask it in one
 * loop (5 + ROLL, see NOISE) — the same parts and the same outline. Throws when the text it rewrites is not there. */
export function figure2Rolled(glsl: string): string {
  const five = `  int part = figure2Part(q, weapon);
  if (part == 0) {
    bool edge = figure2Part(q + ivec2(1, 0), weapon) != 0 || figure2Part(q - ivec2(1, 0), weapon) != 0 ||
                figure2Part(q + ivec2(0, 1), weapon) != 0 || figure2Part(q - ivec2(0, 1), weapon) != 0;
    return edge ? vec4(0.06, 0.05, 0.05, 1.0) : vec4(0.0);
  }`;
  if (glsl.split(five).length !== 2) throw new Error("figure2Rolled: figure2Color's outline is not where it was");
  return glsl.replace(five, `  int part = 0; bool edge = false;
  for (int k = 0; k < 5 + ROLL; k++) {
    if (k > 0 && (part != 0 || edge)) continue;
    int at = figure2Part(q + (k == 0 ? ivec2(0) : k == 1 ? ivec2(1, 0) : k == 2 ? ivec2(-1, 0) : k == 3 ? ivec2(0, 1) : ivec2(0, -1)), weapon);
    if (k == 0) part = at; else edge = at != 0;
  }
  if (part == 0) return edge ? vec4(0.06, 0.05, 0.05, 1.0) : vec4(0.0);`);
}

/** SHADER_DIET_2: a picture drawn in passes (passes.ts) hands each pixel's state to the next pass in four RGBA32UI textures
 * — colour-renderable in every WebGL2 without an extension, four draw buffers in every WebGL2 — as the floats' own bits,
 * so the next pass reads exactly the numbers the last one computed (the same pixels as one program). STATE_READ reads a
 * state texture at this pixel; STATE_WRITE is a state pass's four outputs (writeState: the first two, the rest zero). */
/** A pass's state inputs (passes.ts STATE_SAMPLERS): the chain's last set (uIn0–uIn3), the kept base's (uBase0–uBase3);
 * uChain 1 when the last set was written by a pass of the same group (it adds to it). */
export const STATE_UNIFORMS = `uniform highp usampler2D uIn0;
uniform highp usampler2D uIn1;
uniform highp usampler2D uIn2;
uniform highp usampler2D uIn3;
uniform highp usampler2D uBase0;
uniform highp usampler2D uBase1;
uniform highp usampler2D uBase2;
uniform highp usampler2D uBase3;
uniform int uChain;
`;
export const STATE_READ = `
uvec4 stateAt(highp usampler2D s) { return texelFetch(s, ivec2(gl_FragCoord.xy), 0); }
vec3 stateRgb(uvec4 s) { return uintBitsToFloat(s.rgb); }
`;
export const STATE_WRITE = `
layout(location = 0) out highp uvec4 o0;
layout(location = 1) out highp uvec4 o1;
layout(location = 2) out highp uvec4 o2;
layout(location = 3) out highp uvec4 o3;
void writeState(vec3 a, uint aw, vec3 b, uint bw) { o0 = uvec4(floatBitsToUint(a), aw); o1 = uvec4(floatBitsToUint(b), bw); o2 = uvec4(0u); o3 = uvec4(0u); }
`;
