// ENGINE_2D_1 Part 2: the scene as fragment shaders, two ways.
//  (a) the place's painting, kept as painted, with our layer over it: a grade for
//      the time of day, light pools that flicker where the records say a thing is
//      lit or burning, weather as pixel particles, the hotspots' glow and outline.
//  (b) the place composed from the contract (scene-compose.ts): a cell texture for
//      the floor, walls, sky, rock face or house fronts; props and figures from
//      uniform arrays; the same light, weather and grade; every pixel snapped to the
//      theme's palette. 16 art pixels a cell; no sprites; no text (labels are DOM).
// SHADER_DIET_2: (b) and its sketch are drawn in passes (scenePasses; the renderer chains them, passes.ts) — no program
// carries the whole place: the base (floor, walls, water, sky) → the things, a pass for the props' own drawing and one
// per shape family (shapes-glsl.ts), each adding its things over the last in the props' order → the figures → the light,
// weather and palette. Between passes each pixel's state travels as the floats' own bits (glsl.ts STATE_*), so the
// pixels are the one program's. (a) is SCENE_FRAGMENT, one small program as before.
import { FIGURE, MATERIAL, NOISE, SNAP, STATE_READ, STATE_WRITE } from "./glsl.ts";
import { SHAPE_FAMILIES, SHAPE_KIT, drawShapeGlsl, flamesGlsl } from "./shapes-glsl.ts";
import { GRADE_GLSL } from "./grade-gl.ts";
import type { PassSpec } from "./passes.ts";
export { BLIT_FRAGMENT, PASS_VERTEX as SCENE_VERTEX } from "./glsl.ts";

export const MAX_PROPS = 16, MAX_FIGURES = 12, MAX_LIGHTS = 12, MAX_HOTSPOTS = 16;

const HEAD = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;
uniform vec4 uRect;          // the place on the canvas in device pixels: x, y (from the top), width, height
uniform ivec2 uGrid;         // (b) cols, rows
uniform int uVariant;        // 0 painting + light layer, 1 composed
uniform float uTime;
uniform int uTod;            // 0 dawn, 1 day, 2 dusk, 3 night
uniform int uWeather;        // 0 clear, 1 overcast, 2 rain, 3 snow, 4 fog
uniform int uLayout;         // 0 inside, 1 court, 2 yard, 3 street, 4 open
uniform int uBackRows;
uniform int uMat[5];         // ground, cover, difficult, wall, elevation
uniform vec3 uAmbient;       // the kind's ambient light (windows, a fill inside); 0 when it has none
uniform sampler2D uPicture;
uniform highp sampler2D uCells;
uniform sampler2D uLut;
uniform vec4 uProp[${MAX_PROPS}];    // x, y, w, h in cells
uniform vec4 uPropB[${MAX_PROPS}];   // type, state, seed, hot (0 none, 1 a hotspot, 2 hovered or picked)
uniform vec4 uPropC[${MAX_PROPS}];   // ENGINE_2D_2: shape (0 none, 1.. FEATURE_SHAPES), 0, 0, 0
uniform int uTower;          // ENGINE_2D_2: how the theme draws a tower: 0 a timber headframe, 1 stone
uniform vec4 uStream;        // ENGINE_2D_2: a stream across the floor where a ford is: centre row (cells), half width (cells), on (1)
uniform int uSketch;         // ENGINE_2D_2 Part 3: 1 — the sketch: flat colours, no light, weather, shadow or figures
uniform int uOverlay;        // ENGINE_2D_3C: (b) 1 — the things only, clear elsewhere (drawn over a painting by (a))
uniform sampler2D uOver;     // ENGINE_2D_3C: (a) the (b) layer of the things the ruler did not find, drawn on top
uniform int uOverOn;         // ENGINE_2D_3C: (a) 1 when there is such a layer
uniform int uPropCount;
uniform vec4 uFig[${MAX_FIGURES}];   // x, y (cell), side, hot
uniform vec4 uFigB[${MAX_FIGURES}];  // weapon, seed, 0, 0
uniform int uFigCount;
uniform vec4 uLight[${MAX_LIGHTS}];  // x, y (0..1 of the place), radius (of the place's height), flicker
uniform vec4 uLightC[${MAX_LIGHTS}]; // rgb, strength
uniform int uLightCount;
uniform vec4 uHot[${MAX_HOTSPOTS}];  // (a) x, y (0..1), kind (0 thing, 1 exit, 2 person), hot (0 quiet, 1 shown, 2 active)
uniform int uHotCount;
`;
/** The passes' state textures (passes.ts): uIn the chain's last state, uBase the base's (the figures pass resolves the
 * things over it); uChain 0 for the first things pass (nothing before it). */
const STATE_UNIFORMS = `uniform highp usampler2D uIn0;
uniform highp usampler2D uIn1;
uniform highp usampler2D uIn2;
uniform highp usampler2D uIn3;
uniform highp usampler2D uBase0;
uniform highp usampler2D uBase1;
uniform int uChain;
`;
const COMMON = `// SHADER_DIET_1: 0 at run time, unknown to the compiler — a loop bounded by N + ROLL is kept as a loop (compiled once), not
// unrolled into N copies of its body (the Direct3D 11 compiler inlines every call and unrolls short loops)
#define ROLL min(uPropCount, 0)

const float PX = 16.0;
const vec3 BRONZE = vec3(0.86, 0.66, 0.32);
${NOISE}
float luma(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }
// ENGINE_2D_2 Part 3: the sketch's flat colours — a distinct one per shape (material-like, so a painter reads timber,
// stone, water), one per part of the place; a thing's dark parts (holes, iron, seams) one shade darker; flames orange.
const vec3 SKETCH_SKY = vec3(0.74, 0.80, 0.88), SKETCH_FLAME = vec3(1.0, 0.62, 0.18), SKETCH_WATER = vec3(0.30, 0.47, 0.64), SKETCH_ROAD = vec3(0.72, 0.62, 0.44);
`;

// ---- both: light and weather ----
const LIGHT = `
vec3 lightAt(vec2 p, bool banded) {
  vec3 L = vec3(0.0);
  float aspect = uRect.z / uRect.w;
  for (int i = 0; i < ${MAX_LIGHTS} + ROLL; i++) {
    if (i >= uLightCount) break;
    vec4 l = uLight[i]; vec4 lc = uLightC[i];
    float d = length((p - l.xy) * vec2(aspect, 1.0));
    float f = clamp(1.0 - d / l.z, 0.0, 1.0); f *= f;
    float flick = 1.0 + l.w * 0.3 * sin(uTime * 11.0 + float(i) * 7.1) * sin(uTime * 6.3 + float(i) * 2.3);
    if (banded) f = floor(f * 5.0) / 5.0;
    L += mix(lc.rgb, vec3(1.0, 0.92, 0.8), 0.35) * lc.a * f * flick;
  }
  return L;
}

vec3 weather(vec3 c, vec2 ap, vec2 pq, bool banded) {
  if (uLayout == 0 || uWeather == 0) return c;
  float night = uTod == 3 ? 0.45 : 1.0;
  if (uWeather == 1 || uWeather == 2) c = mix(c, vec3(luma(c)), 0.3);
  if (uWeather == 2) {
    float x = ap.x + floor(ap.y * 0.35);
    float col = hash(vec2(x, 3.7));
    if (col < 0.3) {
      float len = 52.0 + col * 60.0;
      float y = mod(ap.y + uTime * (110.0 + col * 120.0) + col * 500.0, len);
      if (y < 4.0) c = mix(c, vec3(0.72, 0.78, 0.88) * night, 0.6 * (1.0 - y / 5.0));
    }
  }
  if (uWeather == 3) {
    vec2 q = ap + vec2(floor(sin(uTime * 0.8 + ap.y * 0.04) * 3.0), -floor(uTime * 16.0));
    vec2 id = floor(q / 9.0); vec2 at = mod(q, 9.0);
    vec2 spot = floor(vec2(hash(id), hash(id + 1.7)) * 7.0) + 1.0;
    if (hash(id + 4.2) < 0.55 && at == spot) c = mix(c, vec3(0.95, 0.96, 1.0) * (uTod == 3 ? 0.6 : 1.0), 0.9);
  }
  if (uWeather == 4) {
    float f = fbm(pq * vec2(3.0, 7.0) + vec2(uTime * 0.03, 0.0));
    float dens = smoothstep(0.3, 0.75, f) * (0.5 + 0.4 * (1.0 - pq.y));
    if (banded) dens = floor(dens * 4.0) / 4.0;
    c = mix(c, (uTod == 3 ? vec3(0.16, 0.18, 0.24) : vec3(0.78, 0.79, 0.80)), dens * 0.8);
  }
  return c;
}

`;

/** (a): the painting with its light layer, the weather and the hotspots. */
export const SCENE_FRAGMENT = `${HEAD}out vec4 outColor;
${COMMON}${LIGHT}
${GRADE_GLSL}
vec3 gradePicture(vec3 c) {
  float y = luma(c);
  if (uTod == 0) return mix(c, vec3(y), 0.1) * vec3(1.02, 0.88, 0.84) * 0.88;
  if (uTod == 2) return mix(c, vec3(y), 0.15) * vec3(1.0, 0.78, 0.62) * 0.78;
  if (uTod == 3) return mix(c, vec3(y), 0.72) * vec3(0.28, 0.36, 0.6) * 0.7;
  return c;
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 p = (px - uRect.xy) / uRect.zw;
  if (p.x < 0.0 || p.y < 0.0 || p.x >= 1.0 || p.y >= 1.0) {
    vec2 uv = px / uRes - 0.5;
    outColor = vec4(vec3(0.07, 0.063, 0.055) * (1.0 - dot(uv, uv) * 0.6), 1.0);
    return;
  }
  vec2 artRes = uVariant == 1 ? vec2(uGrid) * PX : vec2(320.0, floor(320.0 * uRect.w / uRect.z));
  vec2 ap = floor(p * artRes);
  vec2 pq = (ap + 0.5) / artRes;
  vec3 c;
  {
    // MERGE_PLAY_2 a4.1: the painting pulled towards the campaign reference's mean saturation and value (the (b) layer on
    // top, the light, the weather and the hotspots are not graded)
    vec3 base = gradePainting(texture(uPicture, p).rgb);
    // ENGINE_2D_3C: a thing the ruler did not find on the painting, drawn by the (b) layer on top (then graded and lit with it)
    if (uOverOn == 1) { vec4 o = texture(uOver, vec2(p.x, 1.0 - p.y)); base = mix(base, o.rgb, o.a); } // the art framebuffer runs bottom-up
    c = gradePicture(base) + base * lightAt(p, false) * 1.05;
    c = weather(c, ap, pq, false);
    float aspect = uRect.z / uRect.w;
    for (int i = 0; i < ${MAX_HOTSPOTS}; i++) {
      if (i >= uHotCount) break;
      vec4 h = uHot[i];
      float d = length((p - h.xy) * vec2(aspect, 1.0));
      int kind = int(h.z + 0.5), hot = int(h.w + 0.5);
      if (hot == 0) continue; // MERGE_PLAY_2 a5: at rest no ring (the page draws a small dot); 1 every ring shown, 2 hovered, focused or picked
      float r = kind == 2 ? 0.03 : 0.036;
      float pulse = 0.5 + 0.5 * sin(uTime * 2.6 + float(i));
      vec3 ring = kind == 1 ? vec3(0.95, 0.86, 0.55) : kind == 2 ? vec3(0.55, 0.85, 0.80) : BRONZE;
      if (d < r) c = mix(c, ring, hot == 2 ? 0.28 : 0.06 + 0.06 * pulse);
      if (abs(d - r) < 0.0035) c = mix(c, ring * 1.15, hot == 2 ? 1.0 : 0.75);
      if (abs(d - r - 0.0055) < 0.0018) c *= 0.35;
      if (hot == 2 && d > r && d < r + 0.03) c += ring * 0.25 * (1.0 - (d - r) / 0.03);
    }
  }
  outColor = vec4(c, 1.0);
}
`;

// ---- (b): the composed place, in passes ----
/** The pixel of the place at its art resolution (16 px a cell): false outside the place. */
const ART_PIXEL = `
ivec4 cellData(ivec2 c) {
  c = clamp(c, ivec2(0), uGrid - 1);
  return ivec4(texelFetch(uCells, c, 0) * 255.0 + 0.5);
}
bool artPixel(out vec2 ap, out vec2 pq) {
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 p = (px - uRect.xy) / uRect.zw;
  ap = vec2(0.0); pq = vec2(0.0);
  if (p.x < 0.0 || p.y < 0.0 || p.x >= 1.0 || p.y >= 1.0) return false;
  vec2 artRes = vec2(uGrid) * PX;
  ap = floor(p * artRes);
  pq = (ap + 0.5) / artRes;
  return true;
}
`;

/** The base: the floor, the walls, the water, the sky (or the sketch's flat colours). State: (colour, sky) (light, 0). */
/** SHADER_DIET_2: the base's ground, a pass before it — the floor's or the wall's material, evaluated once (water where
 * the stream runs), and the noise the cell's kind reads: state (mc, sd) (bf, bn) for BASE_FRAGMENT. */
const BASE_PREP_FRAGMENT = `${HEAD}${STATE_UNIFORMS}${STATE_WRITE}${COMMON}${MATERIAL}${ART_PIXEL}
// ENGINE_2D_2: the stream's signed distance (cells; < 0 in the water)
float streamD(vec2 g) {
  float centre = uStream.x + 0.35 * sin(g.x * 0.55 + 1.3) + 0.2 * sin(g.x * 1.7);
  return abs(g.y - centre) - uStream.y - (noise(g * 2.0) - 0.5) * 0.25;
}

// The material of a wall's pixel, as drawWall reads it: m, its coordinates and cell (unchanged when g, local, cell).
void wallMaterial(int kind, int band, vec2 g, vec2 local, ivec2 cell, inout int m, inout vec2 mg, inout vec2 ml, inout ivec2 mcell) {
  m = uMat[3];
  if (kind == 2) return; // the top of a side wall
  if (band == 0 && uLayout == 0) { m = 2; return; } // the beam under the roof
  if (uMat[3] == 2) { m = 2; mg = vec2(g.y, g.x); ml = vec2(local.y, fract(g.x * 3.0)); mcell = ivec2(cell.y, int(floor(g.x * 3.0))); return; } // planks, upright
  m = 1;
}

void main() {
  vec2 pap, pq;
  if (!artPixel(pap, pq)) { writeState(vec3(0.0), 0u, vec3(0.0), 0u); return; }
  vec2 g = pq * vec2(uGrid);
  ivec2 cell = ivec2(floor(g)); vec2 local = fract(g);
  vec2 ap = floor(g * PX); // as composedBase has it
  ivec4 d = cellData(cell);
  int kind = d.r, band = d.g;
  if (uOverlay == 1) kind = 1; // ENGINE_2D_3C: no floor, walls or sky — the painting is the place
  // the floor's or the wall's material, once: water where the stream runs, else the floor's (at half the battle map's
  // scale: wider planks and flags) or the wall's
  float sd = uStream.z > 0.0 ? streamD(g) : 1.0;
  int bm = -1; vec2 bg = g, bl = local; ivec2 bc = cell;
  if (uOverlay == 0 && kind == 0) {
    if (uStream.z > 0.0 && sd < 0.0) bm = 3;
    else { vec2 gf = uMat[0] == 2 ? g * vec2(1.0, 0.5) : g; bm = uMat[0]; bg = gf; bl = fract(gf); bc = ivec2(floor(gf)); }
  } else if (uOverlay == 0 && (kind == 1 || kind == 2)) wallMaterial(kind, band, g, local, cell, bm, bg, bl, bc);
  vec3 mc = bm >= 0 ? material(bm, bg, bl, bc) : vec3(0.0);
  // the base's noise, once: up to three fbm values and one noise the cell's kind reads — the floor's heather and its snow
  // or puddles, its road; the rock face's skyline, grain and seams; a roof's or a house front's; the far hills' line
  bool hills = kind == 4 || kind > 7;
  int need = kind == 5 ? 3 : kind == 0 ? 2 : hills ? 1 : 0;
  vec3 bf = vec3(0.0);
  for (int j = 0; j < 3 + ROLL; j++) {
    if (j >= need) continue;
    float v = fbm(kind == 5 ? (j == 0 ? vec2(g.x * 0.6, 3.0) : j == 1 ? g : g * 3.0) : kind == 0 ? (j == 0 ? g * 1.3 : uWeather == 3 ? g * 2.1 : g * 1.7 + 4.0) : vec2(g.x * 0.35, 7.0));
    if (j == 0) bf.x = v; else if (j == 1) bf.y = v; else bf.z = v;
  }
  float bn = kind == 0 || kind == 6 || kind == 7 || hills ? noise(kind == 0 ? ap * 0.3 : kind == 6 ? vec2(ap.x * 0.5, ap.y * 2.0) : kind == 7 ? ap * 0.4 : ap * 0.2) : 0.0;
  writeState(mc, floatBitsToUint(sd), bf, floatBitsToUint(bn));
}
`;

const BASE_FRAGMENT = `${HEAD}${STATE_UNIFORMS}${STATE_WRITE}${STATE_READ}${COMMON}${ART_PIXEL}
vec3 skyColor(float v, vec2 ap) {
  vec3 top = uTod == 0 ? vec3(0.20, 0.24, 0.42) : uTod == 1 ? vec3(0.30, 0.50, 0.78) : uTod == 2 ? vec3(0.17, 0.14, 0.30) : vec3(0.02, 0.03, 0.07);
  vec3 low = uTod == 0 ? vec3(0.95, 0.62, 0.48) : uTod == 1 ? vec3(0.70, 0.82, 0.93) : uTod == 2 ? vec3(0.92, 0.47, 0.28) : vec3(0.07, 0.10, 0.20);
  vec3 c = mix(top, low, clamp(v, 0.0, 1.0));
  if (uWeather == 1 || uWeather == 2) c = mix(vec3(luma(c)), vec3(0.45, 0.47, 0.50) * (uTod == 3 ? 0.2 : 1.0), 0.6);
  if (uWeather == 3 || uWeather == 4) c = mix(c, vec3(0.75, 0.76, 0.78) * (uTod == 3 ? 0.25 : 1.0), 0.55);
  if (uTod == 3 && uWeather == 0 && step(0.985, hash(ap)) > 0.0) c += vec3(0.55, 0.55, 0.6) * hash(ap + 3.1);
  float cloud = fbm(vec2(ap.x * 0.025 + uTime * 0.01, ap.y * 0.08));
  if (cloud > 0.55) c = mix(c, uTod == 3 ? vec3(0.08, 0.09, 0.12) : vec3(0.9, 0.88, 0.86) * (uTod == 2 ? vec3(1.0, 0.7, 0.55) : vec3(1.0)), 0.35);
  return c;
}

vec3 sketchCell(int kind, int band, vec3 detail) {
  float tone = luma(detail) < 0.14 ? 0.55 : 1.0;
  if (kind == 1 || kind == 2) return (uLayout == 0 ? (band == 0 ? vec3(0.30, 0.20, 0.12) : vec3(0.47, 0.32, 0.19)) : vec3(0.44, 0.45, 0.48)) * (kind == 2 ? 0.8 : 1.0);
  if (kind == 5) return vec3(0.47, 0.46, 0.44);
  if (kind == 6) return vec3(0.60, 0.50, 0.32) * tone;
  if (kind == 7) return vec3(0.80, 0.75, 0.64) * tone;
  return vec3(0.50, 0.44, 0.42); // the horizon
}
vec3 sketchFloor(ivec4 d, float sd) {
  if (uStream.z > 0.0 && sd < 0.0) return SKETCH_WATER;
  if ((d.b & 1) == 1) return SKETCH_ROAD;
  return uLayout == 0 ? vec3(0.56, 0.40, 0.25) : uLayout == 1 ? vec3(0.58, 0.58, 0.58) : uLayout == 3 ? vec3(0.64, 0.62, 0.58) : uLayout == 4 ? vec3(0.52, 0.45, 0.42) : vec3(0.55, 0.45, 0.32);
}

// ---- (b): the composed place ----
// SHADER_DIET_1: the floor's and the walls' material is chosen first and evaluated once, by composed(); drawFloor and
// drawWall take it (mc) and do the rest of their look. sd: the stream's signed distance (streamD), once.
vec3 drawFloor(ivec4 d, vec2 g, vec2 local, ivec2 cell, vec2 ap, vec3 mc, float sd, vec3 bf, float bn) {
  // floors read at half the battle map's scale: wider planks and flags (the material's coordinates, in composed)
  vec3 c = mc;
  if ((d.b & 1) == 1) { // a road: packed lighter earth with two ruts
    c = mix(vec3(0.40, 0.33, 0.22), vec3(0.50, 0.42, 0.29), bn);
    if (abs(fract(g.x * 0.5 + g.y * 0.15) - 0.3) < 0.04 || abs(fract(g.x * 0.5 + g.y * 0.15) - 0.7) < 0.04) c *= 0.78;
    c *= 0.95 + 0.1 * step(0.9, hash(ap));
  } else if (uLayout == 4) { // the moor: heather and tussock over the earth
    float n = bf.x;
    c = mix(c, vec3(0.36, 0.22, 0.32), smoothstep(0.45, 0.7, n) * 0.8);
    c = mix(c, vec3(0.34, 0.38, 0.20), step(0.86, hash(ap)) * 0.7);
  } else if (uLayout == 3) { // a street: cobbles
    vec2 s = g * 3.0; s.x += mod(floor(s.y), 2.0) * 0.5; vec2 f = fract(s);
    float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
    c = mix(vec3(0.36, 0.34, 0.31), vec3(0.50, 0.47, 0.42), hash(floor(s))) * (e < 0.12 ? 0.6 : 1.0);
  }
  // ENGINE_2D_2: the stream a ford crosses, across the whole floor, its banks wavering (mc is the water's material there)
  if (uStream.z > 0.0) {
    if (sd < 0.0) c = mc * (sd > -0.12 ? 1.25 : 1.0);
    else if (sd < 0.14) c = mix(c, vec3(0.30, 0.27, 0.22), 0.6);
  }
  // shade under the back wall and the side walls
  if (cell.y == uBackRows && local.y < 0.22 && uLayout != 4) c *= 0.62;
  if ((uLayout == 0 || uLayout == 1) && ((cell.x == 1 && local.x < 0.18) || (cell.x == uGrid.x - 2 && local.x > 0.82))) c *= 0.7;
  if (uLayout != 0 && (uWeather == 3 || uWeather == 2)) { // snow lies, rain pools (one noise for either)
    float n = bf.y;
    if (uWeather == 3) c = mix(c, vec3(0.86, 0.88, 0.93), smoothstep(0.35, 0.6, n) * 0.75);
    else { c *= 0.82; if (n > 0.62) c = mix(c, vec3(0.42, 0.48, 0.58) * (uTod == 3 ? 0.4 : 1.0), 0.45); }
  }
  return c;
}

vec3 drawWall(int kind, int band, vec2 g, vec2 local, ivec2 cell, vec2 ap, vec3 mc, out bool sky) {
  sky = false;
  int m = uMat[3];
  if (kind == 2) { // the top of a side wall
    vec3 c = mc * 0.5;
    if ((cell.x == 0 && local.x > 0.82) || (cell.x > 0 && local.x < 0.18)) c *= 1.6;
    return c;
  }
  if (uLayout == 1 && band == 0 && local.y < 0.45) { // battlements against the sky
    if (mod(floor(g.x * 2.0), 2.0) == 1.0) { sky = true; return vec3(0.0); }
  }
  if (band == 0 && uLayout == 0) return mc * 0.38; // the beam under the roof
  vec3 c;
  if (m == 2) { // planks, upright
    float plank = floor(g.x * 3.0);
    c = mc * (0.8 + 0.25 * hash(vec2(plank, 1.0)));
    if (fract(g.x * 3.0) < 0.1) c *= 0.55;
    if (mod(g.y, 1.0) < 0.07 && band == 1) c *= 0.6;
  } else {
    vec2 b = g * vec2(2.0, 4.0); float r = floor(b.y); b.x += mod(r, 2.0) * 0.5; vec2 f = fract(b);
    c = mc * (0.7 + 0.3 * hash(floor(b) + 3.3));
    if (f.y < 0.14 || f.x < 0.06) c *= 0.5;
  }
  if (cell.y == uBackRows - 1 && local.y > 0.86) c *= 0.55; // skirting
  return c;
}

vec3 drawRockFace(int band, vec2 g, vec2 local, ivec2 cell, vec2 ap, vec3 bf, out bool sky) {
  sky = false;
  if (band == 0) {
    float h = 0.35 + 0.5 * bf.x + 0.2 * sin(g.x * 0.45);
    if (local.y < 1.0 - h) { sky = true; return vec3(0.0); }
  }
  float n = bf.y;
  vec2 s = g * vec2(1.3, 2.2); vec2 id = floor(s + vec2(n * 0.6, 0.0));
  vec3 c = mix(vec3(0.26, 0.25, 0.24), vec3(0.45, 0.43, 0.40), hash(id) * 0.6 + bf.z * 0.4);
  vec2 f = fract(s + vec2(n * 0.6, 0.0));
  if (f.y < 0.08 || f.x < 0.05) c *= 0.55;
  c *= 0.75 + 0.25 * (1.0 - local.y * 0.3 - float(band) * 0.1);
  return c;
}

vec3 drawRoofOrHouse(int kind, int band, vec2 g, vec2 local, ivec2 cell, vec2 ap, float bn, out bool sky, out vec3 emit) {
  sky = false; emit = vec3(0.0);
  float house = floor(g.x / 4.0); float hx = fract(g.x / 4.0);
  float tint = hash(vec2(house, 9.0));
  if (kind == 6) { // a pitched roof against the sky
    float ridge = 1.0 - abs(hx - 0.5) * 2.0;
    if (local.y < 1.0 - ridge * 0.85 - 0.12) { sky = true; return vec3(0.0); }
    vec3 c = mix(vec3(0.50, 0.40, 0.20), vec3(0.66, 0.54, 0.28), bn);
    if (tint > 0.6) c = mix(vec3(0.24, 0.25, 0.28), vec3(0.34, 0.35, 0.38), hash(floor(ap * vec2(0.25, 0.5)))); // slate
    if (mod(ap.y, 3.0) < 1.0) c *= 0.8;
    return c;
  }
  vec3 plaster = mix(vec3(0.70, 0.64, 0.52), vec3(0.62, 0.58, 0.50), tint) * (0.92 + 0.08 * bn);
  vec3 c = plaster;
  if (hx < 0.04 || hx > 0.96 || (band == 0 && local.y > 0.92)) c = vec3(0.26, 0.17, 0.10); // timbers
  // a window on the upper floor, two to a house
  vec2 w = vec2(fract(hx * 2.0), local.y);
  if (band == 0 && abs(w.x - 0.5) < 0.2 && w.y > 0.3 && w.y < 0.75) {
    bool lit = uTod >= 2 || uTod == 0;
    float on = step(0.3, hash(vec2(floor(g.x * 0.5), 2.0)));
    c = vec3(0.10, 0.12, 0.15);
    if (lit && on > 0.0) { c = vec3(0.0); emit = uAmbient * (uTod == 3 ? 1.0 : 0.6); }
    if (abs(w.x - 0.5) < 0.03 || abs(w.y - 0.52) < 0.03) { c = vec3(0.22, 0.14, 0.08); emit = vec3(0.0); }
  }
  if (band == 1 && local.y > 0.86) c *= 0.6;
  return c;
}

// the far hills; composed() mixes in the sky's haze (one skyColor in the program)
vec3 drawHorizon(ivec4 d, vec2 g, vec2 local, ivec2 cell, vec2 ap, vec3 bf, float bn, out bool sky) {
  sky = false;
  float h = 0.35 + 0.35 * bf.x;
  if (local.y < 1.0 - h) { sky = true; return vec3(0.0); }
  vec3 c = mix(vec3(0.34, 0.27, 0.33), vec3(0.42, 0.40, 0.34), bn);
  if ((d.b & 1) == 1 && abs(fract(g.x) - 0.5) < 0.12 * local.y + 0.02) c = vec3(0.52, 0.45, 0.33);
  return c;
}

vec3 composedBase(vec2 pq, vec3 mc, float sd, vec3 bf, float bn, out vec3 emit, out bool sky) {
  emit = vec3(0.0); sky = false;
  vec2 g = pq * vec2(uGrid);
  ivec2 cell = ivec2(floor(g)); vec2 local = fract(g);
  vec2 ap = floor(g * PX);
  ivec4 d = cellData(cell);
  int kind = d.r, band = d.g;
  if (uOverlay == 1) kind = 1; // ENGINE_2D_3C: no floor, walls or sky — the painting is the place
  vec3 c;
  bool horizon = false;
  if (uOverlay == 1) { sky = true; c = vec3(0.0); }
  else if (kind == 3) { sky = true; c = vec3(0.0); }
  else if (kind == 0) c = drawFloor(d, g, local, cell, ap, mc, sd, bf, bn);
  else if (kind == 1 || kind == 2) c = drawWall(kind, band, g, local, cell, ap, mc, sky);
  else if (kind == 5) c = drawRockFace(band, g, local, cell, ap, bf, sky);
  else if (kind == 6 || kind == 7) c = drawRoofOrHouse(kind, band, g, local, cell, ap, bn, sky, emit);
  else { c = drawHorizon(d, g, local, cell, ap, bf, bn, sky); horizon = !sky; }
  // the sky's colour, once: the sky itself, or the haze the far hills take from it
  float top = 0.0; float bottom = float(uBackRows) / float(uGrid.y);
  vec3 skyC = horizon || (sky && uOverlay == 0) ? skyColor(horizon ? 1.0 : (pq.y - top) / max(0.01, bottom - top), ap) : vec3(0.0);
  if (horizon) c = mix(c, skyC, 0.35);
  if (uSketch == 1 && !sky) { c = kind == 0 ? sketchFloor(d, sd) : sketchCell(kind, band, c); emit = vec3(0.0); }
  if (sky && uOverlay == 0) { c = uSketch == 1 ? SKETCH_SKY : skyC; emit = c; c = vec3(0.0); }
  return c;
}

void main() {
  vec2 ap, pq;
  if (!artPixel(ap, pq)) { writeState(vec3(0.0), 0u, vec3(0.0), 0u); return; }
  uvec4 s0 = stateAt(uIn0), s1 = stateAt(uIn1); // the ground's material and noise (BASE_PREP)
  vec3 emit; bool sky;
  vec3 c = composedBase(pq, stateRgb(s0), uintBitsToFloat(s0.a), stateRgb(s1), uintBitsToFloat(s1.a), emit, sky);
  writeState(c, sky ? 1u : 0u, emit, 0u);
}
`;

// ENGINE_2D_2 Part 3: the sketch's flat colour of a thing (SHADER_DIET_2: the shapes' colours in a table, the same ones)
const SKETCH_SHAPE = `
const vec3 SKETCH_SHAPE[24] = vec3[24](vec3(0.50, 0.34, 0.20), vec3(0.42, 0.30, 0.20), vec3(0.50, 0.48, 0.45), vec3(0.58, 0.38, 0.20),
  vec3(0.36, 0.37, 0.40), vec3(0.64, 0.46, 0.27), vec3(0.30, 0.27, 0.24), vec3(0.34, 0.31, 0.30), vec3(0.60, 0.57, 0.53), vec3(0.66, 0.47, 0.28),
  vec3(0.52, 0.33, 0.19), vec3(0.57, 0.39, 0.22), vec3(0.68, 0.52, 0.31), vec3(0.58, 0.58, 0.56), vec3(0.44, 0.30, 0.19), vec3(0.62, 0.62, 0.60),
  vec3(0.48, 0.35, 0.24), vec3(0.66, 0.66, 0.63), vec3(0.27, 0.42, 0.22), vec3(0.53, 0.51, 0.47), vec3(0.60, 0.41, 0.22), vec3(0.47, 0.33, 0.22),
  vec3(0.72, 0.70, 0.66), vec3(0.64, 0.31, 0.27));
vec3 sketchShape(int shape, int type) {
  if (shape == 20 && uMat[1] == 2) return vec3(0.50, 0.36, 0.22); // a fence of wood
  if (shape >= 1 && shape <= 24) return SKETCH_SHAPE[shape - 1];
  if (type <= 3) return vec3(0.52, 0.50, 0.47); // an opening's frame
  if (type == 6) return vec3(0.55, 0.55, 0.53); // a cairn or a post
  return type == 5 ? vec3(0.56, 0.44, 0.30) : vec3(0.60, 0.48, 0.32);
}
`;

/** The props' own drawing (things that take no shape, or a back opening's square or wide frame), in two parts — a pass
 * each: the openings (a back opening, a gap or threshold, a waymark) and the objects (one-cell things, features). */
const OWN_COMMENT = `// A prop's colour (alpha 0 where the floor shows through); emit: its own light.
// ENGINE_2D_2: shape — a recorded shape word draws the thing as that shape (shapes-glsl.ts); a back opening takes
// a door's square frame or a gate's wide one with its portcullis.
// SHADER_DIET_1: the prop names its material (tM …, shapes-glsl.ts) and reads its flames from flamesAt; the caller
// evaluates the material once, after the taps. SHADER_DIET_2: this is the props' own drawing (props-own); a thing that
// takes its shape is drawn by its family's pass (drawProp below, drawShapeGlsl).
`;
const OWN_PRELUDE = (flames: boolean) => `vec4 drawProp(int type, int state, int shape, float seed, vec2 a, vec2 size, vec2 g, ivec2 cell, out vec3 emit) {
  emit = vec3(0.0);
  tM = -1; tCell = cell; tX = vec4(-1.0);
  int cover = uMat[1], wall = uMat[3];
  bool lit = state == 3, unlit = state == 4, burning = state == 5, broken = state == 6, open = state == 1, closed = state == 2;
${flames ? "  flamesAt(type, shape, state, a, size);\n" : ""}  float h2 = hash(floor(a / 2.0) + seed), h3 = hash(floor(a / 3.0) + seed);
`;
const OWN_OPENINGS = `  if (type == 0) { // an opening in the back: an arch in its frame (a door: square; a gate: wide, with a portcullis)
    vec2 q = a - vec2(size.x * 0.5, 0.0);
    bool square = shape == 4, gate = shape == 5;
    float hw = size.x * (gate ? 0.42 : square ? 0.28 : 0.34); float top = size.y * (square ? 0.3 : 0.18);
    bool inside = abs(q.x) < hw && (a.y > top + hw * 0.5 || (square ? a.y > top : length(vec2(q.x / hw, (a.y - top - hw * 0.5) / (hw * 0.5))) < 1.0));
    bool frame = abs(q.x) < hw + 2.0 && a.y > top - 2.0 && !inside && (a.y > top + hw * 0.5 - 2.0 || square || length(vec2(q.x / (hw + 2.0), (a.y - top - hw * 0.5) / (hw * 0.5 + 2.0))) < 1.0);
    int frameMat = uLayout == 2 ? 2 : square ? 2 : wall;
    if (frame) return mat(frameMat, g, 0.9);
    if (!inside) return vec4(0.0);
    vec3 dark = vec3(0.035, 0.03, 0.03);
    if (gate) { // the portcullis: drawn up into the arch when open
      float drop = open ? (size.y - top) * 0.3 : size.y;
      if (a.y < top + drop && (mod(q.x + hw, 4.0) < 1.2 || mod(a.y, 5.0) < 1.2) && !(broken && h3 > 0.6)) return vec4(vec3(0.17, 0.17, 0.19) * 1.5, 1.0);
      return vec4(dark * (0.6 + 0.4 * a.y / size.y), 1.0);
    }
    if (square && open) { if (q.x < -hw + 3.0) return mat(2, g, 0.75); return vec4(dark, 1.0); }
    if (closed || broken) {
      if (uLayout == 2) { // a mine mouth boarded crosswise
        float d1 = abs((a.x - size.x * 0.5) - (a.y - size.y * 0.55)), d2 = abs((a.x - size.x * 0.5) + (a.y - size.y * 0.55));
        if ((d1 < 2.0 || d2 < 2.0) && !(broken && hash(floor(a / 4.0) + seed) > 0.6)) return mat(2, g, 1.0);
        return vec4(dark, 1.0);
      }
      float plank = floor(a.x / 4.0);
      if (broken && hash(vec2(plank, floor(a.y / 5.0)) + seed) > 0.55) return vec4(dark, 1.0);
      if (abs(a.y - size.y * 0.45) < 1.0 || abs(a.y - size.y * 0.85) < 1.0) return vec4(vec3(0.16, 0.16, 0.18), 1.0);
      vec4 m = matL(2, vec2(g.y, g.x), vec2(fract(a.y / 16.0), fract(a.x / 4.0)), 0.85 + 0.2 * hash(vec2(plank, seed)));
      tCell = ivec2(int(plank), 0);
      if (mod(a.x, 4.0) < 1.0) tK.y = 0.55;
      return m;
    }
    if (lit || burning) { emit = vec3(1.0, 0.6, 0.25) * (0.25 + 0.15 * sin(uTime * 5.0)) * (1.0 - a.y / size.y); return vec4(dark, 1.0); }
    return vec4(dark * (0.6 + 0.4 * a.y / size.y), 1.0);
  }
  if (type == 1 || type == 2 || type == 3) { // a gap in a side wall, or a threshold at the front
    bool side = type != 3;
    float across = side ? a.x : a.y, along = side ? a.y : a.x;
    float edge = side ? (type == 1 ? 15.0 - a.x : a.x) : a.y;
    if (closed && abs(across - (side ? 8.0 : 3.0)) < 2.5) return mat(2, g, mod(along, 5.0) < 1.0 ? 0.6 : 1.0);
    if (open && along < 6.0 && abs(across - 8.0) < 7.0 && side) return mat(2, g, 0.85);
    if (broken && h3 > 0.75) return mat(2, g, 0.6);
    return mat(uMat[0], g, 0.55 + 0.45 * clamp(edge / 16.0, 0.0, 1.0));
  }
  if (type == 6) { // a waymark: a cairn on the moor, a post by a street
    vec2 q = a - vec2(size.x * 0.5, size.y);
    if (uLayout == 3) {
      if (abs(q.x) < 1.5 && q.y > -14.0) return mat(2, g, 0.8);
      if (q.y > -14.0 && q.y < -10.0 && q.x > -1.5 && q.x < 6.0) return mat(2, g, 1.0);
      return vec4(0.0);
    }
    for (int i = 0; i < 3; i++) { // unrolled: no loop inside the things' loop
      vec2 c = vec2(float(i - 1) * 1.5, -3.0 - float(i) * 4.0); float r = 4.5 - float(i);
      if (length((q - c) * vec2(1.0, 1.3)) < r) {
        float lit2 = clamp(dot(normalize(vec3(q - c, r)), normalize(vec3(-0.5, -0.6, 0.7))), 0.0, 1.0);
        return mat(1, g, 0.5 + 0.6 * floor(lit2 * 3.0) / 3.0);
      }
    }
    return vec4(0.0);
  }
  return vec4(0.0);
}
`;
const OWN_OBJECTS = `  if (type == 4) { // an object on one cell
    vec2 q = a - vec2(8.0, 16.0);
    if (lit || unlit) { // a lantern on a post
      if (abs(q.x) < 1.0 && q.y > -10.0) return mat(2, g, 0.7);
      if (abs(q.x) < 3.5 && q.y > -15.0 && q.y <= -9.0) {
        bool glass = abs(q.x) < 2.0 && q.y > -14.0 && q.y < -10.0;
        if (glass && lit) { emit = vec3(1.0, 0.85, 0.5) * (1.1 + 0.25 * sin(uTime * 9.0 + seed * 20.0)); return vec4(0.0, 0.0, 0.0, 1.0); }
        return vec4(glass ? vec3(0.12, 0.12, 0.14) : vec3(0.18, 0.16, 0.15), 1.0);
      }
      return vec4(0.0);
    }
    vec4 body = vec4(0.0);
    if (cover == 2) {
      if (seed < 0.5 || open || closed) { // a crate, or a chest when the records open or shut it
        if (abs(q.x) < 6.0 && q.y > -11.0 && q.y < 0.0) {
          if (open && q.y < -6.0 && abs(q.x) < 4.0) body = vec4(vec3(0.05), 1.0);
          else if ((open || closed) && abs(q.y + 7.0) < 0.8) body = vec4(vec3(0.2, 0.2, 0.22), 1.0);
          else {
            body = mat(2, g, 1.05);
            if (abs(q.x) > 4.8 || q.y > -1.5 || q.y < -9.5 || abs(q.x - (q.y + 5.5)) < 0.8) tK.y = 0.6;
            if (q.y < -8.0) tK.z = 1.2;
          }
        } else if (open && abs(q.x) < 6.0 && q.y >= -15.0 && q.y < -11.0) body = mat(2, g, 0.8);
      } else { // a barrel
        float r = 5.0 - abs(q.y + 6.0) * 0.12;
        if (abs(q.x) < r && q.y > -12.0 && q.y < 0.0) {
          if (abs(q.y + 3.0) < 0.8 || abs(q.y + 9.0) < 0.8) body = vec4(vec3(0.22, 0.22, 0.24), 1.0);
          else body = matL(2, vec2(g.y, g.x), fract(g), 0.7 + 0.5 * (1.0 - abs(q.x) / r));
        }
      }
    } else body = boulderAt(q, vec2(0.0, -6.0), 6.0, seed, g, true); // a boulder
    if (broken && body.a > 0.0 && h3 > 0.62) body = vec4(0.0);
    if (broken && body.a == 0.0 && q.y > -3.0 && hash(floor(a / 2.0) + seed * 3.0) > 0.86) body = mat(cover, g, 0.7);
    if (burning && tF0.x >= 0.0) { emit = tF0; tM = -1; return vec4(0.0, 0.0, 0.0, 1.0); }
    return body;
  }
  // a feature on four cells: a raised structure, its top lighter
  vec2 q = a - vec2(size.x * 0.5, size.y);
  int m = lit || burning || unlit ? uMat[4] : cover;
  if (abs(q.x) < size.x * 0.44 && q.y > -size.y * 0.66 && q.y < -1.0) {
    bool top = q.y < -size.y * 0.3;
    bool well = top && abs(q.x) < size.x * 0.2 && q.y > -size.y * 0.56 && q.y < -size.y * 0.4;
    vec4 c;
    if ((lit || unlit) && well) c = vec4(lit ? vec3(0.95, 0.42, 0.12) : vec3(0.3, 0.29, 0.28), 1.0);
    else if (closed && top && abs(q.x) < size.x * 0.24 && q.y > -size.y * 0.62 && q.y < -size.y * 0.34) c = mat(2, g, mod(a.x, 4.0) < 1.0 ? 0.6 : 1.0);
    else if (open && top && abs(q.x) < size.x * 0.22 && q.y > -size.y * 0.6 && q.y < -size.y * 0.36) c = vec4(vec3(0.04), 1.0);
    else if (broken && (abs(q.x - q.y * 0.4 - 3.0) < 0.9 || abs(q.x + q.y * 0.7 + 6.0) < 0.9)) c = vec4(vec3(0.06), 1.0);
    else {
      c = mat(m, g, top ? 1.3 : 0.55);
      if (abs(q.y + size.y * 0.3) < 0.8) tK.y = 1.35;
      if (abs(q.x) > size.x * 0.44 - 1.2 || q.y < -size.y * 0.66 + 1.0) tK.z = 0.6;
    }
    if (lit && well) emit = vec3(1.0, 0.5, 0.15) * (0.6 + 0.3 * hash(floor(a) + floor(uTime * 6.0)));
    return c;
  }
  if (broken && q.y > -4.0 && q.y < 0.0 && abs(q.x) < size.x * 0.5 && h2 > 0.8) return mat(m, g, 0.7);
  if (lit && abs(q.x) < size.x * 0.2 && q.y > -size.y && tF0.x >= 0.0) { emit = tF0; return vec4(0.0, 0.0, 0.0, 1.0); }
  if (burning && abs(q.x) < size.x * 0.45 && tF0.x >= 0.0) { emit = tF0; return vec4(0.0, 0.0, 0.0, 1.0); }
  return vec4(0.0);
}

`;
/** The own parts' things: the openings' types (the objects' pass draws every other type, as drawProp's last branch did). */
const OPENING_TYPES = "type == 0 || type == 1 || type == 2 || type == 3 || type == 6";

/** A thing takes its shape's drawing (drawShape) or the props' own: as the one program decided it. */
const DRAWN = "shape > 0 && (type >= 4 || ((type == 1 || type == 2 || type == 3) && shape != 3 && shape != 4 && shape != 5))";
const familyTest = (family: number) => {
  const has = (codes: readonly number[]) => codes.map((code) => `shape == ${code}`).join(" || ");
  if (family < SHAPE_FAMILIES.length - 1) return `(${DRAWN}) && (${has(SHAPE_FAMILIES[family])})`;
  return `(${DRAWN}) && !(${has(SHAPE_FAMILIES.slice(0, -1).flat())})`; // the last family: its shapes, and any other code
};

/** The things' state between passes (four RGBA32UI, passes.ts), the last replacement R's and the shadows':
 * s0 = (R's colour: the drawn colour, or the mix colour of its material; R + 1 | M << 5 — M the things whose shadow
 * falls on the pixel, bits by index), s1 = (R's light; the material's mix amount), s2 = (the material's g, l),
 * s3 = (its factors; its material + 1 | what is done to it after (0 nothing, 1 the picked brightening, 2 the sketch's
 * colour) << 8 | its flame (the sketch) << 10 | shape << 11 | type << 16 | the cell is a plank's << 19 | plank << 20).
 * The figures pass evaluates R's material once (MATERIAL) — no things pass carries it. */
const THINGS_STATE = `
uint shapeCode(int shape) { return shape >= 1 && shape <= 24 ? uint(shape) : 0u; } // sketchShape: 0 as any other code
`;

type ThingsPass = { own: "openings" | "objects" } | { family: number };
/** A things pass: the props' own drawing (openings or objects), or a shape family's. Over the chain so far it adds its
 * things, in the props' order (THINGS_STATE). SHADER_DIET_2: the props and their taps are one loop (the props × 6 taps,
 * the thing's last tap finishing it), so no loop holds another and drawProp is compiled once. */
function propsFragment(pass: ThingsPass): string {
  const test = "own" in pass ? `!(${DRAWN}) && ${pass.own === "openings" ? "" : "!"}(${OPENING_TYPES})` : familyTest(pass.family);
  const drawing = "own" in pass
    ? pass.own === "openings" ? `${OWN_COMMENT}${OWN_PRELUDE(false)}${OWN_OPENINGS}` : `${flamesGlsl(true)}\n${OWN_COMMENT}${OWN_PRELUDE(true)}${OWN_OBJECTS}`
    : `${flamesGlsl(false, SHAPE_FAMILIES[pass.family])}
${drawShapeGlsl(SHAPE_FAMILIES[pass.family])}
vec4 drawProp(int type, int state, int shape, float seed, vec2 a, vec2 size, vec2 g, ivec2 cell, out vec3 emit) {
  emit = vec3(0.0);
  tM = -1; tCell = cell; tX = vec4(-1.0);
  flamesAt(type, shape, state, a, size);
  float h2 = hash(floor(a / 2.0) + seed), h3 = hash(floor(a / 3.0) + seed);
  return drawShape(shape, state, seed, a, size, g, h2, h3, emit);
}
`;
  return `${HEAD}${STATE_UNIFORMS}${STATE_WRITE}${STATE_READ}${COMMON}${ART_PIXEL}${SHAPE_KIT}${THINGS_STATE}${drawing}
void main() {
  vec2 ap, pq;
  if (!artPixel(ap, pq)) { writeState(vec3(0.0), 0u, vec3(0.0), 0u); return; }
  vec2 g = pq * vec2(uGrid);
  ivec2 cell = ivec2(floor(g)); vec2 local = fract(g);
  int kind = uOverlay == 1 ? 1 : cellData(cell).r; // ENGINE_2D_3C: over a painting no floor (no shadow on it)
  uvec4 s0 = uvec4(0u), s1 = uvec4(0u), s2 = uvec4(0u), s3 = uvec4(0u);
  if (uChain == 1) { s0 = stateAt(uIn0); s1 = stateAt(uIn1); s2 = stateAt(uIn2); s3 = stateAt(uIn3); }
  uint M = s0.a >> 5u;
  // a thing's taps (k: the pixel, its four neighbours for the outline, the shadow's offset), then what it does
  vec4 p = vec4(0.0); vec3 e = vec3(0.0); bool edge = false, shade = false, done = false;
  int pm = -1; vec2 pg = g, pl = local; ivec2 pc = cell; vec3 pk = vec3(1.0); vec4 px = vec4(-1.0);
  for (int j = 0; j < ${MAX_PROPS * 6} + ROLL; j++) {
    int i = j / 6, k = j - i * 6;
    if (i >= uPropCount) break;
    vec4 r = uProp[i]; vec4 b = uPropB[i];
    vec2 size = r.zw * PX;
    vec2 a = floor((g - r.xy) * PX) + 0.5;
    int type = int(b.x + 0.5), state = int(b.y + 0.5), hot = int(b.w + 0.5), shape = int(uPropC[i].x + 0.5);
    if (a.x < -3.0 || a.y < -2.0 || a.x > size.x + 2.0 || a.y > size.y + 2.0) continue;
    if (!(${test})) continue; // another pass draws it
    if (k == 0) { p = vec4(0.0); e = vec3(0.0); edge = false; shade = false; done = false; pm = -1; pg = g; pl = local; pc = cell; pk = vec3(1.0); px = vec4(-1.0); }
    if (!(done || (k > 0 && type < 4) || (k == 5 && (kind != 0 || edge || a.y <= size.y * 0.5 || uSketch == 1)) || (k > 0 && k < 5 && edge))) {
      vec2 o = k == 0 ? vec2(0.0) : k == 1 ? vec2(1.0, 0.0) : k == 2 ? vec2(-1.0, 0.0) : k == 3 ? vec2(0.0, 1.0) : k == 4 ? vec2(0.0, -1.0) : vec2(-2.0, -1.0);
      vec2 n = a + o;
      if (n.x >= 0.0 && n.y >= 0.0 && n.x < size.x && n.y < size.y) {
        vec3 e2;
        vec4 col = drawProp(type, state, shape, b.z, n, size, g, cell, e2);
        if (k == 0) { p = col; e = e2; done = p.a > 0.0; pm = tM; pg = tG; pl = tL; pc = tCell; pk = tK; px = tX; }
        else if (k < 5) edge = col.a > 0.0;
        else shade = col.a > 0.0;
      }
    }
    if (k < 5) continue;
    // SHADER_DIET_2: what this thing does to the pixel below it, as one step: a shade (c *= 0.6, kept in M) or a
    // replacement (the last one wins: R, its colour or material, its light) — the same order as one program's loop
    bool within = a.x >= 0.0 && a.y >= 0.0 && a.x < size.x && a.y < size.y;
    bool rep = false, drawn = false; uint op = 0u; vec3 rc = vec3(0.0), re = vec3(0.0);
    if (shade) M |= 1u << uint(i);
    if (edge) { rep = true; rc = vec3(0.05, 0.04, 0.035); re = vec3(0.0); }
    if (within) {
      if (p.a > 0.0 && uSketch == 1) { rep = true; drawn = true; op = 2u; re = vec3(0.0); }
      else {
        if (p.a > 0.0) { rep = true; drawn = true; op = hot == 2 ? 1u : 0u; re = e; }
        if (hot > 0 && uSketch == 0) {
          float hedge = min(min(a.x, size.x - a.x), min(a.y, size.y - a.y));
          bool corner = (a.x < 4.0 || a.x > size.x - 4.0) && (a.y < 4.0 || a.y > size.y - 4.0);
          if (hedge < 1.0 && (hot == 2 || corner)) { rep = true; drawn = false; op = 0u; rc = BRONZE * (hot == 2 ? 1.15 : 0.75 + 0.25 * sin(uTime * 3.0)); re = hot == 2 ? BRONZE * 0.4 : vec3(0.0); }
        }
      }
    }
    if (rep) {
      bool m = drawn && pm >= 0;
      bool plank = m && pc != cell;
      uint f = uint(m ? pm + 1 : 0) | op << 8u | uint(dot(e, vec3(1.0)) > 0.0) << 10u | shapeCode(shape) << 11u | uint(clamp(type, 0, 7)) << 16u
        | uint(plank) << 19u | uint(plank ? clamp(pc.x + 128, 0, 255) : 0) << 20u;
      s0 = uvec4(floatBitsToUint(m ? px.rgb : drawn ? p.rgb : rc), uint(i + 1));
      s1 = uvec4(floatBitsToUint(re), floatBitsToUint(m ? px.w : -1.0));
      s2 = m ? floatBitsToUint(vec4(pg, pl)) : uvec4(0u);
      s3 = uvec4(m ? floatBitsToUint(pk) : uvec3(0u), f);
    }
  }
  o0 = uvec4(s0.rgb, (s0.a & 31u) | M << 5u); o1 = s1; o2 = s2; o3 = s3;
}
`;
}

/** The figures: the things resolved over the base — the last replacement R (its material evaluated here, once, and what
 * is done to it after: THINGS_STATE), then the shadows after it, in order — then the people (none in the sketch). State
 * as the base's. */
const FIGURES_FRAGMENT = `${HEAD}${STATE_UNIFORMS}${STATE_WRITE}${STATE_READ}${COMMON}${MATERIAL}${FIGURE}${ART_PIXEL}${SKETCH_SHAPE}
void main() {
  vec2 ap, pq;
  if (!artPixel(ap, pq)) { writeState(vec3(0.0), 0u, vec3(0.0), 0u); return; }
  vec2 g = pq * vec2(uGrid);
  uvec4 b0 = stateAt(uBase0), t0 = stateAt(uIn0), t1 = stateAt(uIn1);
  vec3 c = stateRgb(b0), emit = stateRgb(stateAt(uBase1)); bool sky = b0.a == 1u;
  int R = int(t0.a & 31u) - 1; uint M = t0.a >> 5u;
  if (R >= 0) {
    uvec4 t2 = stateAt(uIn2), t3 = stateAt(uIn3);
    uint f = t3.a;
    int pm = int(f & 255u) - 1; uint op = (f >> 8u) & 3u;
    vec3 col = stateRgb(t0);
    if (pm >= 0) {
      ivec2 pc = ((f >> 19u) & 1u) == 1u ? ivec2(int((f >> 20u) & 255u) - 128, 0) : ivec2(floor(g));
      vec4 lg = uintBitsToFloat(t2); vec3 pk = stateRgb(t3); float pw = uintBitsToFloat(t1.a);
      col = material(pm, lg.xy, lg.zw, pc) * pk.x * pk.y * pk.z;
      if (pw >= 0.0) col = mix(col, stateRgb(t0), pw);
    }
    if (op == 1u) col = col * 1.25 + BRONZE * 0.12;
    if (op == 2u) col = ((f >> 10u) & 1u) == 1u ? SKETCH_FLAME : sketchShape(int((f >> 11u) & 31u), int((f >> 16u) & 7u)) * (luma(col) < 0.12 ? 0.5 : 1.0);
    c = col; emit = stateRgb(t1); sky = false;
  }
  for (int i = 0; i < ${MAX_PROPS} + ROLL; i++) if (i > R && ((M >> uint(i)) & 1u) == 1u) c *= 0.6;
  // people (none in the sketch)
  for (int i = 0; i < ${MAX_FIGURES} + ROLL; i++) {
    if (i >= uFigCount || uSketch == 1) break;
    vec4 f = uFig[i]; vec4 fb = uFigB[i];
    vec2 a = floor((g - f.xy) * PX);
    if (a.x < -1.0 || a.y < -1.0 || a.x > 16.0 || a.y > 16.0) continue;
    int hot = int(f.w + 0.5);
    if (a.y >= 13.0 && a.y <= 15.0 && abs(a.x - 7.5) < 4.5) c *= 0.55; // the shadow at the feet
    if (hot == 2 && a.y >= 14.0 && a.y <= 15.0 && abs(a.x - 7.5) < 6.0 && abs(a.x - 7.5) > 4.0) { c = BRONZE; emit = BRONZE * 0.3; }
    vec4 col = figureColor(ivec2(a), int(f.z + 0.5), false, false, int(fb.x + 0.5), fb.y);
    if (col.a > 0.0) { c = col.rgb; emit = vec3(0.0); sky = false; }
  }
  writeState(c, sky ? 1u : 0u, emit, 0u);
}
`;

/** The light: the kind's ambient and the lights, the weather, the palette (none in the sketch); over a painting
 * (uOverlay) the things only, clear elsewhere. */
const LIGHT_FRAGMENT = `${HEAD}${STATE_UNIFORMS}${STATE_READ}out vec4 outColor;
${COMMON}${SNAP}
vec3 ambientLight() {
  vec3 a = uTod == 0 ? vec3(0.82, 0.72, 0.72) : uTod == 1 ? vec3(1.0, 0.98, 0.94) : uTod == 2 ? vec3(0.78, 0.6, 0.5) : vec3(0.44, 0.50, 0.76);
  if (uLayout == 0) a = uTod == 3 ? vec3(0.24, 0.22, 0.24) + uAmbient * 0.22 : a * 0.62 + uAmbient * 0.1;
  if (uLayout != 0) {
    if (uWeather == 1) a *= 0.86;
    if (uWeather == 2) a *= 0.8;
    if (uWeather == 4) a *= 0.88;
    if (uWeather == 3) a = a * 0.9 + vec3(0.04, 0.05, 0.07);
  }
  return a;
}

${LIGHT}
void main() {
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 p = (px - uRect.xy) / uRect.zw;
  if (p.x < 0.0 || p.y < 0.0 || p.x >= 1.0 || p.y >= 1.0) {
    vec2 uv = px / uRes - 0.5;
    outColor = vec4(vec3(0.07, 0.063, 0.055) * (1.0 - dot(uv, uv) * 0.6), 1.0);
    return;
  }
  vec2 artRes = vec2(uGrid) * PX;
  vec2 ap = floor(p * artRes);
  vec2 pq = (ap + 0.5) / artRes;
  vec3 c;
  uvec4 s0 = stateAt(uIn0);
  vec3 base = stateRgb(s0), emit = stateRgb(stateAt(uIn1)); bool sky = s0.a == 1u;
  if (uOverlay == 1) { // ENGINE_2D_3C: the things only, in daylight; clear where there is none
    if (sky) { outColor = vec4(0.0); return; }
    c = snapToPalette(uLut, base * vec3(1.0, 0.98, 0.94) + emit);
  }
  else if (uSketch == 1) c = sky ? SKETCH_SKY : base; // flat: no light, weather or palette snap
  else {
    c = sky ? emit : base * (ambientLight() + lightAt(pq, true)) + emit;
    c = weather(c, ap, pq, true);
    c = snapToPalette(uLut, c);
  }
  outColor = vec4(c, 1.0);
}
`;

export type ScenePass = PassSpec & { label: string; fragment: string };
/** The composed place (b) and its sketch, pass by pass, in the order they are drawn (the renderer and gl-check chain
 * them the same way): the base; the things (the props' own drawing, then each shape family); the figures; the light. */
export function scenePasses(): ScenePass[] {
  return [
    { id: "ground", label: "the base's ground: the floor's or wall's material, its noise", fragment: BASE_PREP_FRAGMENT, kind: "state" },
    { id: "base", label: "the base (floor, walls, water, sky)", fragment: BASE_FRAGMENT, kind: "state", keep: true },
    { id: "props-openings", label: "the things' own drawing: openings, gaps, waymarks", fragment: propsFragment({ own: "openings" }), kind: "state", group: "things" },
    { id: "props-objects", label: "the things' own drawing: objects, features", fragment: propsFragment({ own: "objects" }), kind: "state", group: "things" },
    ...SHAPE_FAMILIES.map((codes, family) => ({ id: `props-${family + 1}`, label: `the shapes ${codes.join(", ")}`, fragment: propsFragment({ family }), kind: "state" as const, group: "things" })),
    { id: "figures", label: "the things resolved, the figures", fragment: FIGURES_FRAGMENT, kind: "state" },
    { id: "light", label: "the light, weather and palette", fragment: LIGHT_FRAGMENT, kind: "out" },
  ];
}
