// WORLD_1 Part 3: the world chain's three programs (world-passes.ts). Each reads the sheet's small textures
// (world-raster.ts) and draws one layer of a drawn map's conventions (docs/runs/world-1/conventions.md): the coast
// first with its shelf, mountains in chains of peaks, forests as scalloped masses, realms faintly tinted inside dashed
// borders, rivers widening to the sea, few roads in another colour, marks by rank, the unknown under fog, a frame.
// North is up. No lettering is drawn here: every name is text over the canvas.
import { NOISE, SNAP } from "./glsl.ts";
import { MAX_WORLD_MARKS } from "./world-raster.ts";

/** What every pass shares: the art pixel (y down), and where on the sheet's grid it reads its cell — its own place,
 * wandered a little by noise, so no cell's edge is a straight line. ROLL keeps the short loops loops (glsl.ts). */
const HEAD = `#version 300 es
precision highp float;
precision highp int;
uniform int uZero;
#define ROLL min(uZero, 0)
${NOISE}
uniform vec2 uRes;
uniform vec2 uGrid;
uniform float uSeed;
uniform sampler2D uCells;
uniform sampler2D uSmooth;
vec2 artPx() { return vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y); }
vec2 gridAt(vec2 px) {
  vec2 g = px / uRes * uGrid;
  vec2 w = vec2(noise(g * 0.8 + uSeed), noise(g * 0.8 + uSeed + 31.7)) - 0.5;
  return (g + w * 1.3) / uGrid;
}
`;

/** Pass 1, kept as the base: the land. Out: the colour, and in alpha water (0), the coastline (0.75) or land (1). */
export const WORLD_LAND_FRAGMENT = `${HEAD}
out vec4 outColor;
void main() {
  vec2 px = artPx();
  vec2 q = gridAt(px);
  vec4 cell = texture(uCells, q), sm = texture(uSmooth, q);
  int kind = int(cell.r * 255.0 / 32.0 + 0.5);
  bool water = kind < 2, shore = false;
  vec3 c;
  if (water) {
    // the sea in bands: a pale shelf along every coast, then deeper; a lake its own blue
    c = kind == 1 ? vec3(0.27, 0.50, 0.63) : sm.a > 0.80 ? vec3(0.26, 0.47, 0.60) : sm.a > 0.58 ? vec3(0.17, 0.34, 0.47) : vec3(0.10, 0.21, 0.33);
    vec2 t = mod(px, vec2(9.0, 6.0));
    if (kind == 0 && sm.a < 0.5 && t.y < 1.0 && t.x < 3.0 && hash(floor(px / vec2(9.0, 6.0)) + uSeed) > 0.62) c += 0.045;
  } else {
    c = kind == 2 ? vec3(0.55, 0.64, 0.38) : kind == 3 ? vec3(0.62, 0.58, 0.38) : kind == 4 ? vec3(0.60, 0.56, 0.50) : kind == 5 ? vec3(0.30, 0.46, 0.27) : kind == 6 ? vec3(0.80, 0.68, 0.44) : vec3(0.42, 0.52, 0.42);
    c *= 0.96 + 0.08 * hash(floor(px));
    // the signs of the land, in staggered rows
    vec2 tile = vec2(mod(px.x + 3.0 * mod(floor(px.y / 5.0), 2.0), 6.0), mod(px.y, 5.0));
    float d = abs(tile.x - 2.5);
    if (kind == 4) {
      // mountains: a chain of peaks, each lit from the west with a dark east face and a dark outline
      vec2 m = vec2(mod(px.x + 4.0 * mod(floor(px.y / 6.0), 2.0), 8.0), mod(px.y, 6.0));
      float dm = abs(m.x - 3.5), top = 0.5 + dm * 1.25;
      if (m.y >= top && m.y < 5.5) c = m.y < top + 1.0 || dm > 3.0 ? vec3(0.17, 0.15, 0.16) : m.x < 3.5 ? vec3(0.90, 0.88, 0.82) : vec3(0.40, 0.37, 0.40);
    } else if (kind == 3) {
      if (d < 2.6 && abs(tile.y - (1.5 + d * 0.7)) < 0.5) c *= 0.72;
    } else if (kind == 5) {
      vec2 f = vec2(mod(px.x + 2.0 * mod(floor(px.y / 3.0), 2.0), 4.0), mod(px.y, 3.0));
      if (f.y < 1.0 && f.x >= 1.0 && f.x < 3.0) c *= 1.18; else if (f.y >= 2.0 && (f.x < 1.0 || f.x >= 3.0)) c *= 0.74;
    } else if (kind == 6) {
      if (tile.y >= 2.0 && tile.y < 3.0 && tile.x < 3.0) c *= 0.88;
    } else if (kind == 7) {
      if (tile.y >= 1.0 && tile.y < 2.0 && tile.x >= 1.0 && tile.x < 4.0) c = mix(c, vec3(0.24, 0.42, 0.52), 0.7);
    }
    // the coastline: one dark line along every shore
    if (sm.r < 0.78) { c = vec3(0.17, 0.13, 0.10); shore = true; }
  }
  outColor = vec4(c, water ? 0.0 : shore ? 0.75 : 1.0);
}
`;

/** Pass 2: the realms over the land. Reads the base (uBase0). Out: the colour, and in alpha what lies here with how well it is known. */
export const WORLD_REALMS_FRAGMENT = `${HEAD}
uniform sampler2D uBase0;
uniform sampler2D uLines;
uniform vec3 uTint[8];
uniform float uTintAmount;
out vec4 outColor;
void main() {
  vec2 px = artPx();
  ivec2 at = ivec2(gl_FragCoord.xy);
  vec4 base = texelFetch(uBase0, at, 0);
  bool land = base.a > 0.5;
  vec3 c = base.rgb;
  // this pixel's realm and its east and south neighbours' (0: none, or water): one read in a loop of three
  int realm = 0, east = 0, south = 0;
  float known = 1.0;
  for (int k = 0; k < 3 + ROLL; k++) {
    ivec2 step = k == 1 ? ivec2(1, 0) : k == 2 ? ivec2(0, -1) : ivec2(0);
    vec2 q = gridAt(px + vec2(float(step.x), float(-step.y)));
    int id = texelFetch(uBase0, at + step, 0).a > 0.5 ? int(texture(uCells, q).g * 255.0 / 32.0 + 0.5) : -1;
    if (k == 0) { realm = max(id, 0); known = texture(uSmooth, q).g; } else if (k == 1) east = id; else south = id;
  }
  if (land && realm > 0) c = mix(c, c * 0.35 + uTint[realm] * 0.75, uTintAmount);
  // a border: where the realm changes over land, dashed, in the realm's own dark
  if (land && ((east >= 0 && east != realm) || (south >= 0 && south != realm)) && mod(px.x + px.y, 4.0) < 3.0)
    c = mix(c, uTint[max(realm, max(east, south))] * 0.32, 0.85);
  vec4 ln = texture(uLines, px / uRes);
  // a river: a light thread in a darker bed, wider toward its mouth; a road: dotted, in red-brown; a sea lane: pale dashes
  if (land && ln.r > 0.86) c = ln.r > 0.97 ? vec3(0.34, 0.60, 0.76) : vec3(0.18, 0.38, 0.54);
  if (land && ln.g > 0.9 && mod(px.x + px.y, 3.0) < 2.0) c = vec3(0.78, 0.30, 0.18);
  if (!land && ln.b > 0.9 && mod(px.x + px.y, 5.0) < 2.0) c = vec3(0.72, 0.82, 0.86);
  // alpha: what lies here (water 0, land 1, the coastline 2) and how well it is known, in one number
  outColor = vec4(c, ((land ? (base.a < 0.9 ? 2.0 : 1.0) : 0.0) + known * 0.9) / 3.0);
}
`;

/** Pass 3, the picture: the fog over the unknown, the party's region, the marks by rank, the frame; snapped to the
 * map's palette. Reads the realms' pass (uIn0). uSketch: the sheet for the painter — no fog, no frame, unsnapped. */
export const WORLD_MARKS_FRAGMENT = `${HEAD}
uniform sampler2D uIn0;
uniform sampler2D uLut;
uniform vec4 uMark[${MAX_WORLD_MARKS}];
uniform int uMarkCount;
uniform vec4 uBox;
uniform int uSketch;
out vec4 outColor;
${SNAP}
void main() {
  vec2 px = artPx();
  vec4 prev = texelFetch(uIn0, ivec2(gl_FragCoord.xy), 0);
  vec3 c = prev.rgb;
  if (uSketch == 0) {
    // what nobody here knows: the paper shows through, hatched — the land's inside most, the sea less, and the
    // coastline stays (the shape of the land is common knowledge; what lies inland is not)
    float what = floor(prev.a * 3.0 + 0.02), known = clamp((prev.a * 3.0 - what) / 0.9, 0.0, 1.0);
    vec3 paper = vec3(0.84, 0.79, 0.66) * (mod(px.x - px.y, 6.0) < 1.0 ? 0.88 : 1.0);
    c = mix(c, paper, (1.0 - known) * (what > 1.5 ? 0.3 : what > 0.5 ? 0.92 : 0.5));
  }
  // the party's region: a bright box one pixel outside its cells, a dark line round it
  vec2 b = px - uBox.xy;
  if (uBox.z > 0.0 && b.x >= -2.0 && b.y >= -2.0 && b.x < uBox.z + 2.0 && b.y < uBox.w + 2.0 && (b.x < 0.0 || b.y < 0.0 || b.x >= uBox.z || b.y >= uBox.w))
    c = b.x >= -1.0 && b.y >= -1.0 && b.x < uBox.z + 1.0 && b.y < uBox.w + 1.0 ? vec3(0.99, 0.86, 0.36) : vec3(0.13, 0.10, 0.08);
  // the marks, the lowest rank first: x, y in art pixels, rank (0 capital, 1 town, 2 site), bits (1–2 knowledge, 4 hover, 8 picked)
  for (int i = 0; i < ${MAX_WORLD_MARKS} + ROLL; i++) {
    if (i >= uMarkCount) break;
    vec4 m = uMark[i];
    vec2 d = abs(floor(px) - floor(m.xy));
    int rank = int(m.z), bits = int(m.w);
    bool rumoured = (bits & 3) == 2;
    float r = rank == 0 ? 2.0 : 1.0, far = max(d.x, d.y);
    vec3 ink = vec3(0.12, 0.10, 0.09), body = rumoured ? vec3(0.64, 0.60, 0.52) : vec3(0.96, 0.91, 0.74);
    if ((bits & 12) != 0 && abs(length(d) - (r + 3.5)) < 0.6) c = vec3(1.0, 0.93, 0.62);
    if (rank == 2) { if (d.x + d.y <= 2.0) c = d.x + d.y == 2.0 ? ink : body; }
    else if (far <= r + 1.0) c = far > r ? ink : rank == 0 && far < 1.0 && !rumoured ? vec3(0.80, 0.22, 0.16) : body;
  }
  if (uSketch == 0) {
    // the frame: a double line
    vec2 e = min(px, uRes - px);
    float edge = min(e.x, e.y);
    if (edge < 1.0 || (edge >= 2.0 && edge < 3.0)) c = vec3(0.16, 0.12, 0.09);
    c = snapToPalette(uLut, c);
  }
  outColor = vec4(c, 1.0);
}
`;

/** The chain's fragments in world-passes.ts's order. */
export const WORLD_FRAGMENTS = [WORLD_LAND_FRAGMENT, WORLD_REALMS_FRAGMENT, WORLD_MARKS_FRAGMENT] as const;
