// ENGINE_2D_1 Part 3 (+ Amendment 1): the region map and a settlement's map at town
// scale, one fragment shader drawn at the map's art resolution (320 × 192) and then
// scaled up pixel for pixel (scene-shader's BLIT_FRAGMENT). Records: the marks (an
// icon per place kind, dimmed when only known, ghosted under fog when rumoured), the
// prep's routes (a road or a track), the party figure. Invention, seeded by the
// anchor's id and unlabelled: the land between (moor, hills, forest, a river from the
// where/look words), fog over what nobody has seen; at town scale the houses, the
// square and the streets that join the marks to it. Snapped to the scale's palette.
import { FIGURE, NOISE, SNAP, STATE_READ, STATE_UNIFORMS, STATE_WRITE } from "./glsl.ts";
import type { PassSpec } from "./passes.ts";
import { MAP_THING_COUNT, thingBoxesGlsl } from "./region-things.ts";
import { GRADE_GLSL } from "./grade-gl.ts";
// ENGINE_2D_3A Part 2: in the sketch a place is a thing (region-things.ts), not a glyph — roofs, a headframe and heap, a
// signpost, an inn with its yard, a walled court, a temple's tower, a bridge, a cairn — with a 1-px magenta corner tick
// outside its box (uTicks) for the read-back; the live map draws the same things for the kinds that have no icon.
// At town scale the streets run straight from the square, so places laid out along a street share it.

export const MAX_MARKS = 16, MAX_ROUTES = 8, MAX_RIVER = 8;

// SHADER_DIET_2: the map is drawn in three passes (passes.ts; region-renderer.ts chains them): the land (its noise, the
// river, the coast, the town, the routes, the fog) → the places' things (thingOrEdge, the big function, evaluated at
// each pixel for the places drawn as things: the first three that draw on it, with their place's index) → the marks in
// their order (the things read back, the icons drawn), the party and the palette. Between passes the floats' own bits.
// A pixel four or more places' things draw on would keep only the first three (four places stacked on one point).
const REGION_HEAD = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;           // the art resolution (320 × 192)
uniform int uScale;          // 0 region, 1 town
uniform float uSeed;
uniform int uTerrain;        // the state's terrain words: bit 0 moor, 1 hills, 2 river, 3 forest, 4 road
uniform float uTime;
uniform sampler2D uLut;
uniform vec4 uMark[${MAX_MARKS}];   // x, y (0..1), thing code (region-things.ts), flags (knowledge 0-1, way 4, crossing 8)
uniform vec4 uMarkB[${MAX_MARKS}];  // terrain bits, hot (0, 1 hover, 2 picked), 0, 0
uniform int uMarkCount;
uniform vec4 uRoute[${MAX_ROUTES}];  // from x, y, to x, y
uniform vec4 uRouteB[${MAX_ROUTES}]; // bend x, y, road, party
uniform int uRouteCount;
uniform vec2 uRiver[${MAX_RIVER}];   // the river's course (region: by the river places; town: across the town)
uniform int uRiverCount;
uniform float uCoast;         // ENGINE_2D_3C: town scale — the sea lies below this height (0..1) along the bottom; 0 none
uniform vec4 uParty;                 // x, y (0..1), shown, 0
uniform int uSketch;                 // ENGINE_2D_2 Part 3: 1 — the sketch: land classes flat, marks as things (3A), routes as lines
uniform int uTicks;                  // ENGINE_2D_3A: 1 — the sketch's magenta corner tick beside each thing
uniform int uTaps;                   // ENGINE_2D_3A: 5 — the thing and its four neighbours (its outline), see thingOrEdge
uniform int uLayer;                  // MERGE_PLAY_2 a6: 0 the whole map; 1 over a painting — only the party and the active place's ring (alpha elsewhere)
`;
const REGION_HELPERS = `// SHADER_DIET_1: an opaque zero (uTaps is 5), so a loop bounded by N + ROLL stays a loop for the compiler (see NOISE)
#define ROLL min(uTaps, 0)

const vec3 BRONZE = vec3(0.88, 0.68, 0.32);
${NOISE}
${SNAP}
${FIGURE}

float segDist(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float t = clamp(dot(pa, ba) / max(1e-6, dot(ba, ba)), 0.0, 1.0); return length(pa - ba * t); }
vec2 bezier(vec2 a, vec2 c, vec2 b, float t) { return mix(mix(a, c, t), mix(c, b, t), t); }
// Distance (in art pixels) to a route drawn as a gentle curve, and where along it (0..1).
vec2 routeDist(vec2 ap, vec4 r, vec2 bend) {
  vec2 a = r.xy * uRes, b = r.zw * uRes, c = bend * uRes;
  float best = 1e9, at = 0.0; vec2 prev = a;
  for (int i = 1; i <= 12; i++) {
    float t = float(i) / 12.0; vec2 q = bezier(a, c, b, t);
    float d = segDist(ap, prev, q);
    if (d < best) { best = d; at = t; }
    prev = q;
  }
  return vec2(best, at);
}

// A mark's icon in its 16 × 16 box (q from the top-left, y down): colour, or alpha 0.
vec4 icon(int kind, ivec2 q, bool town) {
  int x = q.x, y = q.y;
  if (x < 0 || y < 0 || x > 15 || y > 15) return vec4(0.0);
  vec3 stone = vec3(0.62, 0.60, 0.56), dark = vec3(0.10, 0.08, 0.07), wood = vec3(0.50, 0.33, 0.18), roof = vec3(0.66, 0.30, 0.20), wall = vec3(0.86, 0.80, 0.66);
  if (kind == 0) { // a mine: a mound with a dark mouth and a headframe
    if (y >= 9 && abs(float(x) - 7.5) < float(y - 6)) return (y >= 11 && x >= 6 && x <= 9) ? vec4(dark, 1.0) : vec4(mix(vec3(0.45, 0.40, 0.34), stone, float(15 - y) / 8.0), 1.0);
    if ((x == 5 || x == 10) && y >= 3 && y <= 9) return vec4(wood, 1.0);
    if (y == 3 && x >= 5 && x <= 10) return vec4(wood, 1.0);
    if (y >= 1 && y <= 2 && x >= 7 && x <= 8) return vec4(stone * 0.8, 1.0);
    return vec4(0.0);
  }
  if (kind == 1) { // a village: three cottages
    for (int i = 0; i < 3; i++) {
      int ox = i == 0 ? 1 : i == 1 ? 8 : 4, oy = i == 2 ? 8 : 4;
      int lx = x - ox, ly = y - oy;
      if (lx >= 0 && lx <= 6 && ly >= 0 && ly <= 6) {
        if (ly <= 2 && abs(lx - 3) <= ly + 1) return vec4(i == 1 ? vec3(0.36, 0.38, 0.44) : roof, 1.0);
        if (ly >= 3 && lx >= 1 && lx <= 5) return vec4((lx == 3 && ly >= 5) ? dark : wall, 1.0);
      }
    }
    return vec4(0.0);
  }
  if (kind == 2) { // a road: a waypost with an arm
    if (x >= 7 && x <= 8 && y >= 3 && y <= 15) return vec4(wood, 1.0);
    if (y >= 4 && y <= 6 && x >= 9 && x <= 13 && !(x == 13 && y != 5)) return vec4(wood * 1.3, 1.0);
    if (y >= 8 && y <= 9 && x >= 3 && x <= 6 && !(x == 3 && y == 8)) return vec4(wood * 1.3, 1.0);
    return vec4(0.0);
  }
  if (kind == 3) { // an inn: a tall house, a lit window, a hanging sign
    if (y >= 2 && y <= 6 && abs(x - 7) <= y - 1) return vec4(roof, 1.0);
    if (y >= 7 && y <= 15 && x >= 2 && x <= 12) return vec4((x >= 6 && x <= 8 && y >= 12) ? dark : (y == 9 && (x == 4 || x == 10)) ? vec3(1.0, 0.8, 0.4) : wall, 1.0);
    if (x == 13 && y >= 8 && y <= 9) return vec4(wood, 1.0);
    if (x >= 13 && x <= 15 && y >= 10 && y <= 12) return vec4(vec3(0.85, 0.65, 0.3), 1.0);
    return vec4(0.0);
  }
  if (kind == 4) { // a hall: a keep with battlements and a pennant
    if (y >= 5 && y <= 15 && x >= 3 && x <= 12) return vec4((y >= 11 && x >= 6 && x <= 9) ? dark : (y == 8 && (x == 5 || x == 10)) ? dark : stone, 1.0);
    if (y == 4 && x >= 3 && x <= 12 && (x % 2 == 1)) return vec4(stone, 1.0);
    if (x == 8 && y >= 0 && y <= 4) return vec4(wood, 1.0);
    if (y >= 0 && y <= 1 && x >= 9 && x <= 11) return vec4(vec3(0.75, 0.18, 0.16), 1.0);
    return vec4(0.0);
  }
  if (kind == 6 || !town) { // a town (ENGINE_2D_3A: its own kind; ENGINE_2D_1 drew every other place so): a walled town
    if ((x == 1 || x == 14) && y >= 5 && y <= 15) return vec4(stone, 1.0);
    if ((y == 15) && x >= 1 && x <= 14) return vec4(stone, 1.0);
    if (y >= 3 && y <= 4 && (x <= 2 || x >= 13)) return vec4(stone * 0.9, 1.0);
    if (y >= 8 && y <= 10 && x >= 3 && x <= 12 && abs(x - 7) <= y - 6) return vec4(roof, 1.0);
    if (y >= 11 && y <= 14 && x >= 3 && x <= 12) return vec4((x == 7 && y >= 12) ? dark : wall, 1.0);
    return vec4(0.0);
  }
  // another place in a town: a building with a door
  if (y >= 3 && y <= 7 && abs(x - 7) <= y - 2) return vec4(vec3(0.38, 0.42, 0.50), 1.0);
  if (y >= 8 && y <= 15 && x >= 2 && x <= 12) return vec4((x >= 6 && x <= 8 && y >= 11) ? dark : wall, 1.0);
  return vec4(0.0);
}

// ENGINE_2D_2 Part 3: in the sketch (uSketch) the land is each class one flat colour (grass, moor, hills, forest), as
// the map weighs them. SHADER_DIET_1: the map and the sketch share one weighing and one fbm (in a loop of six).
// SHADER_DIET_2: mn is the map's other noise (the water's), taken here in the land's octave loop — see below.
vec3 land(vec2 pq, vec2 ap, out vec4 mn) {
  bool sketch = uSketch == 1;
  float aspect = uRes.x / uRes.y;
  // the land's words near each mark weigh how it looks there; the state's words everywhere a little
  float moor = (uTerrain & 1) != 0 ? 0.3 : 0.0, hills = (uTerrain & 2) != 0 ? 0.25 : 0.0, forest = (uTerrain & 8) != 0 ? 0.3 : 0.0;
  if (uScale == 0) for (int i = 0; i < ${MAX_MARKS}; i++) {
    if (i >= uMarkCount) break;
    int t = int(uMarkB[i].x + 0.5);
    vec2 d = (pq - uMark[i].xy) * vec2(aspect, 1.0);
    float w = exp(-dot(d, d) / 0.045);
    if ((t & 1) != 0) moor = max(moor, w);
    if ((t & 2) != 0) hills = max(hills, w);
    if ((t & 8) != 0) forest = max(forest, w);
  }
  vec2 sp = pq * vec2(aspect, 1.0) * 4.0 + uSeed * 17.0;
  bool rise = hills > 0.05, trees = forest > 0.1;
  // the noise: 0 the grass, 1 the moor, 2 the height, 3 and 4 the height a pixel east and south (its light), 5 the trees;
  // SHADER_DIET_2: then the water's (mn: 6 the river's meander, 7 a coast town's shore, 8 the town's edge, 9 the fog),
  // the moor's tone and the town's grain — one noise in one octave loop: step i is field i / 3's octave i % 3 (fbm's
  // own sum, in its order); steps 30 and 31 the two single noises
  float fb[6] = float[6](0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
  mn = vec4(0.0);
  float tone = 0.0, grain = 0.0, fv = 0.0, fa = 0.0;
  vec2 fp = vec2(0.0);
  bool coast = uScale == 1 && uCoast > 0.0;
  for (int i = 0; i < 32 + ROLL; i++) {
    int j = i / 3, o = i - j * 3;
    if (j < 6 ? (j == 0 && sketch) || (j >= 2 && j <= 4 && !rise) || (j >= 3 && j <= 4 && sketch) || (j == 5 && !trees)
      : j < 10 ? (j == 6 && uRiverCount <= 1) || (j == 7 && !coast) || (j == 8 && uScale != 1)
      : sketch || (i == 31 && !((uTerrain & 2) != 0 && uScale == 1))) continue;
    if (o == 0 && j < 10) {
      fv = 0.0; fa = 0.5;
      fp = j == 0 ? sp : j == 1 ? sp * 1.7 + 3.0 : j == 2 ? sp * 1.3 + 9.0 : j == 5 ? sp * 3.0 + 5.0
        : j < 5 ? (pq + (j == 3 ? vec2(1.0 / uRes.x, 0.0) : vec2(0.0, 1.0 / uRes.y))) * vec2(aspect, 1.0) * 5.2 + uSeed * 17.0 * 1.3 + 9.0
        : j == 6 ? ap * 0.08 + uSeed * 5.0 : j == 7 ? vec2(ap.x * 0.04, uSeed * 7.0) : j == 8 ? ap * 0.03 + uSeed * 3.0 : pq * 6.0 + uTime * 0.02;
    }
    float v = noise(i == 30 ? ap * 0.35 : i == 31 ? ap * 0.2 : fp);
    if (i >= 30) { if (i == 30) tone = v; else grain = v; continue; }
    fv += fa * v; fp *= 2.03; fa *= 0.5;
    if (o == 2) { if (j < 6) fb[j] = fv; else mn[j - 6] = fv; }
  }
  if (sketch) {
    vec3 c = vec3(0.56, 0.64, 0.40);
    if (moor * 1.2 * smoothstep(0.3, 0.6, fb[1] + moor * 0.3) > 0.45) c = vec3(0.56, 0.44, 0.50);
    if (rise && fb[2] * hills > 0.22) c = vec3(0.68, 0.62, 0.50);
    if (trees && fb[5] > 0.62 - forest * 0.25) c = vec3(0.26, 0.42, 0.25);
    return c;
  }
  float n = fb[0];
  vec3 c = mix(vec3(0.42, 0.52, 0.27), vec3(0.52, 0.58, 0.32), n);
  c = mix(c, mix(vec3(0.46, 0.33, 0.42), vec3(0.40, 0.36, 0.26), tone), clamp(moor * 1.2, 0.0, 1.0) * smoothstep(0.3, 0.6, fb[1] + moor * 0.3));
  if (rise) { // relief: a height, lit from the north-west, with contour lines
    float h = fb[2] * hills;
    float hx = fb[3] * hills;
    float hy = fb[4] * hills;
    float shade = clamp(0.5 + ((h - hx) + (h - hy)) * 40.0, 0.0, 1.0);
    c = mix(c, vec3(0.56, 0.52, 0.42), hills * 0.55) * (0.7 + 0.6 * shade);
    if (fract(h * 9.0) < 0.12) c *= 0.82;
  }
  if (trees && fb[5] > 0.62 - forest * 0.25) { // trees, a few pixels each
    vec2 cell = floor(ap / 3.0); vec2 f = ap - cell * 3.0;
    if (hash(cell + uSeed) > 0.3) c = (f.x < 1.0 && f.y < 1.0) ? vec3(0.32, 0.48, 0.24) : vec3(0.14, 0.26, 0.14);
  }
  if ((uTerrain & 2) != 0 && uScale == 1) c *= 0.95 + 0.1 * grain;
  return c;
}

// ENGINE_2D_3A Part 2: a place as a thing (y down, from its centre, art pixels), flat colours; its fill, or alpha 0.
${thingBoxesGlsl()}
const vec3 T_ROOF = vec3(0.66, 0.32, 0.24), T_SLATE = vec3(0.42, 0.45, 0.52), T_WALL = vec3(0.86, 0.80, 0.66), T_DARK = vec3(0.12, 0.10, 0.08);
const vec3 T_TIMBER = vec3(0.52, 0.34, 0.18), T_STONE = vec3(0.64, 0.62, 0.58), T_HEAP = vec3(0.50, 0.48, 0.45), T_COPPER = vec3(0.36, 0.62, 0.52);
const vec3 T_WATER = vec3(0.30, 0.47, 0.64), T_EARTH = vec3(0.70, 0.60, 0.42), T_PAVE = vec3(0.76, 0.72, 0.64);
// A house seen from the front and a little above: its wall [x0, x0 + w) up from the base line yb by hw, its roof hr
// above it. 0 nothing, 1 roof, 2 wall, 3 door.
int house(vec2 d, float x0, float yb, float w, float hw, float hr) {
  float cx = x0 + w * 0.5;
  if (d.x >= x0 && d.x < x0 + w && d.y >= yb - hw && d.y < yb) return (abs(d.x - cx) < 1.0 && d.y >= yb - min(2.0, hw)) ? 3 : 2;
  float top = yb - hw - hr;
  if (d.y >= top && d.y < yb - hw && abs(d.x - cx) < (w * 0.5 + 1.0) * (d.y - top + 1.0) / hr) return 1;
  return 0;
}
vec4 houseColor(int h, vec3 roof) { return vec4(h == 1 ? roof : h == 2 ? T_WALL : T_DARK, 1.0); }
bool inEllipse(vec2 d, vec2 c, vec2 r) { vec2 q = (d - c) / r; return dot(q, q) < 1.0; }
// SHADER_DIET_1: the things' houses as data, front ones first — HOUSE: the wall's x0, base line, width and height;
// HOUSE_B: the roof's height and colour. A thing's houses are a run of them (houses() below); thing() tests its run
// once, in one loop, and each drawing reads the first house hit where it used to call house() itself.
const vec4 HOUSE[20] = vec4[20](
  vec4(3.0, 6.0, 5.0, 2.0), vec4(-5.0, 5.0, 5.0, 2.0), vec4(-8.0, -1.0, 5.0, 2.0), vec4(1.0, -2.0, 5.0, 2.0), // 1 a village
  vec4(-11.0, 7.0, 6.0, 2.0), vec4(-3.0, 7.0, 6.0, 2.0), vec4(5.0, 7.0, 6.0, 2.0),                          // 6 a town, three rows
  vec4(-10.0, 2.0, 6.0, 2.0), vec4(-2.0, 2.0, 6.0, 2.0), vec4(6.0, 2.0, 6.0, 2.0),
  vec4(-11.0, -3.0, 6.0, 2.0), vec4(-3.0, -3.0, 6.0, 2.0), vec4(5.0, -3.0, 6.0, 2.0),
  vec4(-11.0, 6.0, 13.0, 5.0), vec4(-6.0, 2.0, 12.0, 4.0), vec4(-9.0, 6.0, 10.0, 4.0),                     // 3 inn, 4 hall, 7 temple
  vec4(2.0, 1.0, 8.0, 4.0), vec4(-10.0, 1.0, 8.0, 3.0), vec4(-9.0, -2.0, 6.0, 2.0), vec4(-9.0, 6.0, 12.0, 5.0)); // 17 farm, 18, 21
const vec4 HOUSE_B[20] = vec4[20](
  vec4(2.0, T_ROOF), vec4(2.0, T_ROOF), vec4(2.0, T_SLATE), vec4(2.0, T_ROOF),
  vec4(2.0, T_ROOF), vec4(2.0, T_SLATE), vec4(2.0, T_ROOF), vec4(2.0, T_SLATE), vec4(2.0, T_ROOF), vec4(2.0, T_ROOF),
  vec4(2.0, T_ROOF), vec4(2.0, T_ROOF), vec4(2.0, T_SLATE),
  vec4(5.0, T_ROOF), vec4(3.0, T_SLATE), vec4(4.0, T_COPPER),
  vec4(3.0, T_ROOF), vec4(3.0, 0.80, 0.66, 0.36), vec4(2.0, T_SLATE), vec4(5.0, T_ROOF));
// A thing's run of houses: the first and how many.
ivec2 houses(int t) {
  return t == 1 ? ivec2(0, 4) : t == 6 ? ivec2(4, 9) : t == 3 ? ivec2(13, 1) : t == 4 ? ivec2(14, 1) : t == 7 ? ivec2(15, 1)
    : t == 17 ? ivec2(16, 2) : t == 18 ? ivec2(18, 1) : t == 21 ? ivec2(19, 1) : ivec2(0);
}
vec4 thing(int t, vec2 d) {
  ivec2 run = houses(t);
  int h = 0; vec3 roof = vec3(0.0);
  for (int n = 0; n < 9 + ROLL; n++) {
    if (n >= run.y || h > 0) continue;
    vec4 w = HOUSE[run.x + n], r = HOUSE_B[run.x + n];
    h = house(d, w.x, w.y, w.z, w.w, r.x);
    roof = r.yzw;
  }
  if (t == 0) { // a mine: a timber headframe with its wheel over a dark mouth, a grey spoil heap beside it
    if (d.y >= -6.0 && d.y < 7.0) {
      float k = (7.0 - d.y) / 13.0;
      if (abs(d.x - (-8.0 + 3.0 * k)) < 0.8 || abs(d.x - (-2.0 - 3.0 * k)) < 0.8) return vec4(T_TIMBER, 1.0);
      if ((abs(d.y - 1.0) < 0.6 || abs(d.y + 3.0) < 0.6) && d.x > -8.0 + 3.0 * k && d.x < -2.0 - 3.0 * k) return vec4(T_TIMBER, 1.0);
    }
    if (abs(length(d - vec2(-5.0, -7.0)) - 2.0) < 0.75) return vec4(T_DARK, 1.0);
    if (d.x >= -6.5 && d.x < -3.5 && d.y >= 4.0 && d.y < 7.0) return vec4(T_DARK, 1.0);
    if (d.y < 7.0 && inEllipse(d, vec2(4.0, 7.0), vec2(5.5, 7.5))) return vec4(T_HEAP, 1.0);
    return vec4(0.0);
  }
  if (t == 1) { // a village: four cottages, front ones first
    if (h > 0) return houseColor(h, roof);
    return vec4(0.0);
  }
  if (t == 6) { // a town: nine roofs in three rows, front row first
    if (h > 0) return houseColor(h, roof);
    return vec4(0.0);
  }
  if (t == 2) { // a waypoint: a signpost with two arms on a few stones
    if (inEllipse(d, vec2(0.0, 6.5), vec2(3.5, 1.5))) return vec4(T_STONE, 1.0);
    if (abs(d.x) < 1.0 && d.y >= -7.0 && d.y < 6.0) return vec4(T_TIMBER, 1.0);
    if (d.y >= -6.0 && d.y < -4.0 && d.x >= 1.0 && d.x < 6.0 + (abs(d.y + 5.0) < 0.6 ? 1.0 : 0.0)) return vec4(T_TIMBER * 1.25, 1.0);
    if (d.y >= -2.0 && d.y < 0.0 && d.x >= -6.0 - (abs(d.y + 1.0) < 0.6 ? 1.0 : 0.0) && d.x < -1.0) return vec4(T_TIMBER * 1.25, 1.0);
    return vec4(0.0);
  }
  if (t == 3) { // an inn: one large house under a big roof, a fenced yard beside it
    if (h == 2 && abs(d.y - 2.5) < 1.0 && (abs(d.x + 8.0) < 1.0 || abs(d.x + 1.0) < 1.0)) return vec4(1.0, 0.8, 0.4, 1.0);
    if (h > 0) return houseColor(h, T_ROOF);
    if (d.x >= 3.0 && d.x < 11.0 && d.y >= -1.0 && d.y < 6.0) {
      bool gap = d.x >= 6.0 && d.x < 8.0 && d.y >= 5.0;
      return vec4(!gap && (d.x < 4.0 || d.x >= 10.0 || d.y < 0.0 || d.y >= 5.0) ? T_TIMBER : T_EARTH, 1.0);
    }
    return vec4(0.0);
  }
  if (t == 4) { // a hall: a house inside a walled court, a gate in the front wall
    if (d.x < -10.0 || d.x >= 10.0 || d.y < -7.0 || d.y >= 8.0) return vec4(0.0);
    if (abs(d.x) < 2.0 && d.y >= 6.5) return vec4(T_DARK, 1.0);
    if (d.x < -8.5 || d.x >= 8.5 || d.y < -5.5 || d.y >= 6.5) return vec4(T_STONE, 1.0);
    if (h > 0) return houseColor(h, T_SLATE);
    return vec4(T_PAVE, 1.0);
  }
  if (t == 7) { // a temple: a nave and a tall tower with a pointed spire
    if (d.x >= 2.0 && d.x < 7.0 && d.y >= -3.0 && d.y < 6.0) return vec4((d.x >= 4.0 && d.x < 5.0 && (abs(d.y) < 1.0 || d.y >= 4.0)) ? T_DARK : T_WALL, 1.0);
    if (d.y >= -10.0 && d.y < -3.0 && abs(d.x - 4.5) < 3.5 * (d.y + 11.0) / 8.0) return vec4(T_COPPER, 1.0);
    if (h > 0) return houseColor(h, T_COPPER);
    return vec4(0.0);
  }
  if (t == 8) { // a bridge: a stone deck with its parapets over a stretch of river
    if (abs(d.x) < 3.0 && abs(d.y) < 7.0) return vec4(abs(d.x) >= 2.0 ? T_STONE * 0.78 : T_STONE, 1.0);
    if (abs(d.y) < 3.5 && abs(d.x) < 10.0) return vec4(T_WATER, 1.0);
    return vec4(0.0);
  }
  if (t == 9) { // a ford: shallow water with stepping stones across, a marker post on each bank
    if (abs(d.x + 9.0) < 0.8 && d.y >= -6.0 && d.y < -1.0) return vec4(T_TIMBER, 1.0);
    if (abs(d.x - 9.0) < 0.8 && d.y >= 1.0 && d.y < 6.0) return vec4(T_TIMBER, 1.0);
    for (int i = 0; i < 4 + ROLL; i++) if (inEllipse(d, vec2(-6.0 + float(i) * 4.0, i % 2 == 0 ? 0.6 : -0.6), vec2(1.5, 1.0))) return vec4(T_STONE, 1.0);
    if (abs(d.y) < 3.5 && abs(d.x) < 10.0) return vec4(T_WATER * 1.12, 1.0);
    return vec4(0.0);
  }
  if (t == 10) { // a market: three stalls under striped awnings on a paved patch
    for (int i = 0; i < 3 + ROLL; i++) {
      vec2 o = vec2(-10.0 + float(i) * 7.0, i == 1 ? -6.0 : -4.0);
      if (d.x >= o.x && d.x < o.x + 6.0 && d.y >= o.y && d.y < o.y + 2.0) return vec4(mod(floor(d.x), 2.0) < 1.0 ? vec3(0.78, 0.28, 0.22) : vec3(0.90, 0.86, 0.74), 1.0);
      if (d.x >= o.x + 0.5 && d.x < o.x + 5.5 && d.y >= o.y + 2.0 && d.y < o.y + 4.0) return vec4(T_TIMBER, 1.0);
    }
    if (inEllipse(d, vec2(0.0, 1.5), vec2(11.0, 4.5))) return vec4(T_PAVE, 1.0);
    return vec4(0.0);
  }
  if (t == 11) { // a gate: two stone towers, an arch between them, wall stubs either side
    bool towerL = d.x >= -9.0 && d.x < -4.0, towerR = d.x >= 4.0 && d.x < 9.0;
    if ((towerL || towerR) && d.y >= -8.0 && d.y < -7.0 && mod(floor(d.x), 2.0) < 1.0) return vec4(T_STONE, 1.0);
    if ((towerL || towerR) && d.y >= -7.0 && d.y < 6.0) return vec4(T_STONE * 1.05, 1.0);
    if (abs(d.x) < 4.0 && d.y >= -4.0 && d.y < 6.0) return vec4((abs(d.x) < 2.5 && (d.y > -1.0 || length(d - vec2(0.0, -1.0)) < 2.5)) ? T_DARK : T_STONE * 0.92, 1.0);
    if (abs(d.x) >= 9.0 && abs(d.x) < 12.0 && d.y >= 2.0 && d.y < 6.0) return vec4(T_STONE * 0.85, 1.0);
    return vec4(0.0);
  }
  if (t == 12) { // a tower: one tall stone tower under a pointed roof
    if (d.y >= -12.0 && d.y < -7.0 && abs(d.x) < 4.0 * (d.y + 13.0) / 6.0) return vec4(T_SLATE, 1.0);
    if (abs(d.x) < 3.0 && d.y >= -7.0 && d.y < 8.0) return vec4((abs(d.x) < 1.0 && ((d.y >= -5.0 && d.y < -3.0) || (d.y >= 0.0 && d.y < 2.0) || d.y >= 6.0)) ? T_DARK : T_STONE, 1.0);
    return vec4(0.0);
  }
  if (t == 13) { // a ruin: broken walls with uneven tops, fallen stones
    if (inEllipse(d, vec2(0.0, 5.5), vec2(2.4, 1.2)) || inEllipse(d, vec2(6.5, 6.0), vec2(1.4, 0.9))) return vec4(T_STONE * 0.8, 1.0);
    float col = floor(d.x), top = -5.0 + 4.0 * fract(sin(col * 12.9898) * 43758.5);
    bool alive = fract(sin(col * 7.13) * 91.37) > 0.25;
    if (d.x >= -9.0 && d.x < 9.0 && alive && d.y >= top && d.y < 1.0) return vec4(T_STONE * 0.9, 1.0);
    if (((d.x >= -9.0 && d.x < -2.0) || (d.x >= 2.0 && d.x < 9.0)) && d.y >= 3.0 + 1.5 * fract(sin(col * 3.7) * 17.3) && d.y < 6.0) return vec4(T_STONE, 1.0);
    if ((abs(d.x + 9.0) < 1.0 || abs(d.x - 8.0) < 1.0) && d.y >= 1.0 && d.y < 6.0) return vec4(T_STONE, 1.0);
    return vec4(0.0);
  }
  if (t == 14) { // a cave: a dark mouth in a grey rock mound
    if (d.y < 7.0 && inEllipse(d, vec2(0.0, 5.0), vec2(4.0, 4.5))) return vec4(T_DARK, 1.0);
    if (d.y < 7.0 && inEllipse(d, vec2(0.0, 7.0), vec2(10.5, 12.0))) return vec4(T_HEAP * (d.y < -1.0 ? 1.15 : 1.0), 1.0);
    return vec4(0.0);
  }
  if (t == 15) { // a wood: five trees, the front ones first
    vec3 leaf = vec3(0.20, 0.38, 0.20), lit = vec3(0.30, 0.50, 0.26);
    vec2 crowns[5] = vec2[5](vec2(-3.0, 3.0), vec2(3.0, 3.0), vec2(-6.0, -1.5), vec2(6.0, -1.5), vec2(0.0, -4.0));
    for (int i = 0; i < 5 + ROLL; i++) {
      vec2 c = crowns[i];
      if (abs(d.x - c.x) < 0.6 && d.y >= c.y + 2.0 && d.y < c.y + 4.5) return vec4(T_TIMBER, 1.0);
      if (length(d - c) < 3.2) return vec4(length(d - c - vec2(-1.0, -1.0)) < 1.4 ? lit : leaf, 1.0);
    }
    return vec4(0.0);
  }
  if (t == 16) { // a camp: two canvas tents and a campfire
    vec3 canvas = vec3(0.82, 0.76, 0.60);
    if (inEllipse(d, vec2(1.0, 5.5), vec2(1.2, 1.8)) && d.y < 6.0) return vec4(1.0, 0.62, 0.22, 1.0);
    if (inEllipse(d, vec2(1.0, 6.5), vec2(2.6, 1.0))) return vec4(T_STONE * 0.8, 1.0);
    if (d.y >= -5.0 && d.y < 3.0 && abs(d.x + 5.0) < 5.0 * (d.y + 6.0) / 9.0) return vec4(abs(d.x + 5.0) < 0.8 && d.y > 0.0 ? T_DARK : canvas, 1.0);
    if (d.y >= -3.0 && d.y < 4.0 && abs(d.x - 6.0) < 4.0 * (d.y + 4.0) / 8.0) return vec4(abs(d.x - 6.0) < 0.7 && d.y > 1.5 ? T_DARK : canvas * 0.92, 1.0);
    return vec4(0.0);
  }
  if (t == 17) { // a farm: a thatched farmhouse, a red barn, striped fields in front
    if (h > 0) return houseColor(h, roof);
    if (d.x >= -11.0 && d.x < 11.0 && d.y >= 2.0 && d.y < 7.0) return vec4(mod(floor(d.y), 2.0) < 1.0 ? vec3(0.58, 0.66, 0.32) : vec3(0.52, 0.42, 0.26), 1.0);
    return vec4(0.0);
  }
  if (t == 18) { // a harbour: a stone quay, a pier, a moored boat on the water, a house on the quay
    if (h > 0) return houseColor(h, T_SLATE);
    if (abs(d.x - 6.3) < 0.5 && d.y >= -2.0 && d.y < 3.0) return vec4(T_DARK, 1.0);
    if (inEllipse(d, vec2(6.0, 3.5), vec2(3.2, 1.3))) return vec4(T_TIMBER * 0.8, 1.0);
    if (abs(d.x) < 1.0 && d.y >= 0.0 && d.y < 6.0) return vec4(T_TIMBER, 1.0);
    if (d.x >= -11.0 && d.x < 11.0 && d.y >= -2.0 && d.y < 0.0) return vec4(T_STONE, 1.0);
    if (d.x >= -11.0 && d.x < 11.0 && d.y >= 0.0 && d.y < 7.0) return vec4(T_WATER, 1.0);
    return vec4(0.0);
  }
  if (t == 19) { // a cemetery: gravestones in rows inside a low fence
    if (d.x < -10.0 || d.x >= 10.0 || d.y < -6.0 || d.y >= 6.0) return vec4(0.0);
    for (int n = 0; n < 6 + ROLL; n++) { // two rows of three
      int r = n / 3, i = n - r * 3;
      vec2 o = vec2(-6.0 + float(i) * 5.0, r == 0 ? -3.5 : 1.5);
      if (d.x >= o.x && d.x < o.x + 2.0 && d.y >= o.y && d.y < o.y + 3.0 && !(d.y < o.y + 0.6 && (d.x < o.x + 0.5 || d.x >= o.x + 1.5))) return vec4(T_STONE * 1.1, 1.0);
    }
    if (d.x < -9.0 || d.x >= 9.0 || d.y < -5.0 || d.y >= 5.0) return vec4(T_TIMBER * 0.8, 1.0);
    return vec4(0.50, 0.58, 0.36, 1.0);
  }
  if (t == 20) { // a dungeon: a dark stairway going down inside a stone frame
    if (d.x < -6.0 || d.x >= 6.0 || d.y < -4.0 || d.y >= 6.0) return vec4(0.0);
    if (d.x >= -4.0 && d.x < 4.0 && d.y >= -2.0 && d.y < 5.0) return vec4(mod(floor(d.y), 2.0) < 1.0 ? T_DARK : vec3(0.24, 0.21, 0.19), 1.0);
    return vec4(T_STONE * 0.9, 1.0);
  }
  if (t == 21) { // MERGE_PLAY_2 a1: a house with a sign — a timber-framed house, a painted board hung from a bracket by its door
    if (d.y >= 1.0 && d.y < 2.0 && d.x >= 3.0 && d.x < 9.0) return vec4(T_DARK, 1.0);
    if (d.x >= 5.0 && d.x < 9.0 && d.y >= 2.0 && d.y < 6.0) return vec4((d.x < 5.5 || d.x >= 8.5 || d.y < 2.5 || d.y >= 5.5) ? T_DARK : vec3(0.86, 0.66, 0.30), 1.0);
    if (h == 2 && (abs(d.x + 6.5) < 0.5 || abs(d.x - 0.5) < 0.5)) return vec4(T_TIMBER, 1.0);
    if (h > 0) return houseColor(h, T_ROOF);
    return vec4(0.0);
  }
  // another place: a plain cairn of stones
  if (inEllipse(d, vec2(0.0, -5.2), vec2(1.5, 1.2))) return vec4(T_STONE * 1.05, 1.0);
  if (inEllipse(d, vec2(0.0, -2.4), vec2(2.7, 1.7))) return vec4(T_STONE * 0.95, 1.0);
  if (inEllipse(d, vec2(0.0, 1.0), vec2(3.8, 1.9))) return vec4(T_STONE, 1.0);
  if (inEllipse(d, vec2(0.0, 4.5), vec2(5.0, 2.2))) return vec4(T_STONE * 0.88, 1.0);
  return vec4(0.0);
}
// The thing at d, else its outline (alpha 0.5: a neighbour is the thing), else nothing — one loop bounded by a uniform
// (uTaps = 5), so the compiler keeps one copy of thing() per call site instead of five (software GL compiles it slowly).
// SHADER_DIET_1: 5 + ROLL — a literal 5 let the Direct3D compiler unroll it (five copies again).
const vec2 TAPS[5] = vec2[5](vec2(0.0), vec2(1.0, 0.0), vec2(-1.0, 0.0), vec2(0.0, 1.0), vec2(0.0, -1.0));
vec4 thingOrEdge(int t, vec2 d) {
  for (int k = 0; k < 5 + ROLL; k++) {
    if (k >= uTaps) break;
    vec4 g = thing(t, d + TAPS[k]);
    if (g.a > 0.0) return k == 0 ? g : vec4(0.0, 0.0, 0.0, 0.5);
  }
  return vec4(0.0);
}
// The live map draws a thing where no icon of ENGINE_2D_1 fits: a temple, a bridge, a place no kind knows (region scale).
bool thingIcon(int kind, bool town) { return kind >= 7 || (kind == 5 && !town); }

// MERGE_PLAY_2 a6: the party figure (with its bronze base) over c; a = alpha of what was drawn (0 none)
vec4 partyOver(vec2 ap) {
  if (uParty.z < 0.5) return vec4(0.0);
  vec2 o = floor(uParty.xy * uRes) - vec2(2.0, 15.0);
  vec2 a = ap - o;
  if (a.x < -1.0 || a.y < -1.0 || a.x > 16.0 || a.y > 16.0) return vec4(0.0);
  vec4 f = figureColor(ivec2(a), 0, true, false, 1, 0.3);
  if (f.a > 0.0) return vec4(f.rgb, 1.0);
  if (a.y >= 14.0 && a.y <= 15.0 && abs(a.x - 7.5) < 5.0) return vec4(BRONZE, 0.85);
  return vec4(0.0);
}

`;
const regionState = `${REGION_HEAD}${STATE_UNIFORMS}${STATE_WRITE}${STATE_READ}${REGION_HELPERS}`;
/** The things pass draws no figure: the helpers without the figure kit and the party. */
const PARTY_OVER = REGION_HELPERS.slice(REGION_HELPERS.indexOf("vec4 partyOver(vec2 ap) {"), REGION_HELPERS.indexOf("\n}\n", REGION_HELPERS.indexOf("vec4 partyOver(vec2 ap) {")) + 3);
const thingsState = `${REGION_HEAD}${STATE_UNIFORMS}${STATE_WRITE}${STATE_READ}${REGION_HELPERS.replace(FIGURE, "").replace(PARTY_OVER, "")}`;
/** The places' things in two families by code, a things pass each: no program carries thing() for every place. */
export const THING_FAMILIES: readonly (readonly number[])[] = [[0, 1, 2, 3, 4, 6, 7, 8, 9, 10], [11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21]];
const THING_AT = REGION_HELPERS.indexOf("vec4 thing(int t, vec2 d) {");
const THING_FN = REGION_HELPERS.slice(THING_AT, REGION_HELPERS.indexOf("\n}\n", THING_AT) + 3);
/** thing() with only these codes' drawings (every other code's block left out; the cairn, any other code's, kept). */
export function thingGlsl(codes: readonly number[] | null): string {
  if (!codes) return THING_FN;
  let skip = false;
  return THING_FN.split("\n").filter((line) => {
    const at = line.match(/^  if \(t == (\d+)\) \{/);
    if (at) skip = !codes.includes(Number(at[1]));
    if (!skip) return true;
    if (line === "  }") skip = false;
    return false;
  }).join("\n");
}
/** A things pass: its family's places drawn as things at this pixel — the first three, with their index; over the last
 * things pass's (uChain 1), the two lists merged in the places' order (the first three of both). */
function thingsPass(family: number): string {
  const has = (codes: readonly number[]) => codes.map((code) => `kind == ${code}`).join(" || ");
  const test = family < THING_FAMILIES.length - 1 ? `${has(THING_FAMILIES[family])}` : `!(${has(THING_FAMILIES.slice(0, -1).flat())})`;
  return `${thingsState.replace(THING_FN, thingGlsl(THING_FAMILIES[family]))}void main() {
  vec2 ap = floor(vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y));
  vec2 pq = (ap + 0.5) / uRes;
  float aspect = uRes.x / uRes.y;
  if (uLayer == 1) { writeState(vec3(0.0), 0u, vec3(0.0), 0u); return; }
  bool sketch = uSketch == 1;
  vec4 h[3] = vec4[3](vec4(0.0), vec4(0.0), vec4(0.0)); uvec4 idx = uvec4(0u); int n = 0;
  for (int i = 0; i < ${MAX_MARKS}; i++) {
    if (i >= uMarkCount) break;
    vec4 m = uMark[i];
    int kind = int(m.z + 0.5), flags = int(m.w + 0.5);
    if (!(sketch || thingIcon(kind, uScale == 1)) || !(${test})) continue;
    // as the marks pass places it: centred where the icon's box is (four pixels above the place's point; a crossing on it)
    vec2 dd = ap + 0.5 - m.xy * uRes;
    if (!sketch) dd += vec2(0.0, (flags & 8) != 0 ? 0.0 : 4.0);
    float box = sketch ? 16.0 : 14.0;
    if (abs(dd.x) > box || abs(dd.y) > box) continue;
    vec4 col = thingOrEdge(kind, dd);
    if (col.a > 0.0 && n < 3) { h[n] = col; idx[n] = uint(i + 1); n++; }
  }
  if (uChain == 1) { // the last things pass's list and this one's, each in the places' order: the first three of both
    vec4 g[3] = vec4[3](uintBitsToFloat(stateAt(uIn0)), uintBitsToFloat(stateAt(uIn1)), uintBitsToFloat(stateAt(uIn2))); uvec4 gi = stateAt(uIn3);
    vec4 out3[3] = vec4[3](vec4(0.0), vec4(0.0), vec4(0.0)); uvec4 oi = uvec4(0u); int x = 0, y = 0;
    for (int k = 0; k < 3; k++) {
      uint a = x < 3 ? gi[x] : 0u, b = y < 3 ? idx[y] : 0u;
      if (a != 0u && (b == 0u || a < b)) { out3[k] = g[x]; oi[k] = a; x++; }
      else if (b != 0u) { out3[k] = h[y]; oi[k] = b; y++; }
    }
    h = out3; idx = oi;
  }
  o0 = floatBitsToUint(h[0]); o1 = floatBitsToUint(h[1]); o2 = floatBitsToUint(h[2]); o3 = idx;
}
`;
}
export type RegionPass = PassSpec & { label: string; fragment: string };
/** The map's passes, in the order they are drawn (the region, the town and the sketch alike). */
export function regionPasses(): RegionPass[] {
  return [
    { id: "land", label: "the land, river, coast, town, routes and fog", kind: "state", keep: true, fragment: `${regionState}void main() {
  vec2 ap = floor(vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y));
  vec2 pq = (ap + 0.5) / uRes;
  float aspect = uRes.x / uRes.y;
  if (uLayer == 1) { writeState(vec3(0.0), 0u, vec3(0.0), 0u); return; }
  // SHADER_DIET_1: the map's other noise, once: the river's meander, a coast town's shore, the town's edge, the fog
  // (SHADER_DIET_2: taken in the land's octave loop)
  vec4 mn;
  vec3 c = land(pq, ap, mn);
  bool coast = uScale == 1 && uCoast > 0.0;
  // the river's distance (its course, meandering), once for the river and the town's streets
  float river = 1e9;
  if (uRiverCount > 1) {
    for (int i = 1; i < ${MAX_RIVER}; i++) { if (i >= uRiverCount) break; river = min(river, segDist(ap, uRiver[i - 1] * uRes, uRiver[i] * uRes)); }
    river += (mn.x - 0.5) * 6.0;
  }
  // ENGINE_2D_3C: a coast town's shore line (art pixels from the top), a little uneven
  float shore = uCoast * uRes.y + (mn.y - 0.5) * 8.0;

  // the river: a course by the river places (or across the town), meandering, lighter mid-stream
  if (uRiverCount > 1) {
    float d = river;
    float width = uScale == 1 ? 4.5 : 1.8;
    if (d < width) c = uSketch == 1 ? vec3(0.30, 0.47, 0.64) : mix(vec3(0.16, 0.32, 0.46), vec3(0.30, 0.50, 0.64), step(d, width * 0.4) * (0.6 + 0.4 * step(0.5, hash(ap + floor(uTime * 2.0)))));
    else if (d < width + 1.0 && uSketch == 0) c *= 0.72;
  }

  // ENGINE_2D_3C: a coast town — the sea along the bottom, a pale strip of shore above it
  if (coast) {
    if (ap.y > shore) c = uSketch == 1 ? vec3(0.30, 0.47, 0.64) : mix(vec3(0.13, 0.27, 0.40), vec3(0.24, 0.42, 0.56), step(0.82, hash(floor(ap / vec2(5.0, 2.0)) + floor(uTime * 1.5))));
    else if (ap.y > shore - 3.0) c = uSketch == 1 ? vec3(0.80, 0.74, 0.58) : mix(vec3(0.70, 0.64, 0.48), vec3(0.78, 0.72, 0.56), hash(ap));
  }

  // town scale: the square in the middle, streets out to each mark and each way out, houses on the lots between
  if (uScale == 1) {
    vec2 centre = vec2(0.5, 0.5) * uRes;
    float town = length((ap - centre) / vec2(1.0, 1.0)) / (uRes.y * 0.47) + (mn.z - 0.5) * 0.35;
    float street = 1e9;
    for (int i = 0; i < ${MAX_MARKS}; i++) {
      if (i >= uMarkCount) break;
      vec2 m = uMark[i].xy * uRes;
      street = min(street, segDist(ap, centre, m)); // ENGINE_2D_3A: straight, so places along one street share it
      // MERGE_PLAY_2 a1: a crossing (a bridge, a ford, a ferry): the street leads onto it and runs on over the far bank
      if ((int(uMark[i].w + 0.5) & 8) != 0 && length(m - centre) > 1.0) street = min(street, segDist(ap, m, m + normalize(m - centre) * 400.0));
      street = min(street, length(ap - m) - 7.0);
    }
    street = min(street, length(ap - centre) - 13.0);
    bool water = false;
    if (uRiverCount > 1) water = river < 5.5;
    if (uCoast > 0.0 && ap.y > shore - 3.0) water = true; // no street or house on the shore or the sea
    if (!water) {
      if (street < 2.0) { // cobbles
        c = mix(vec3(0.46, 0.43, 0.38), vec3(0.60, 0.57, 0.50), hash(floor(ap / 2.0) + uSeed));
        if (street > 1.0) c *= 0.8;
        if (uSketch == 1) c = vec3(0.72, 0.69, 0.62);
      } else if (town < 1.0) { // a lot: a house along a street, else a garden behind its hedge
        vec2 lot = floor(ap / vec2(7.0, 6.0)); vec2 f = ap - lot * vec2(7.0, 6.0);
        float h = hash(lot + uSeed * 3.0);
        float lotStreet = street + (hash(lot + 7.7) - 0.5) * 4.0;
        // ENGINE_2D_3A: houses fill the lots between the streets near the square, thinning to the streets' sides further out
        bool house = h > 0.22 && lotStreet > 2.5 && lotStreet < 12.0 + 6.0 * (1.0 - town) + 34.0 * max(0.0, 0.8 - town);
        if (uSketch == 1) c = house && f.x >= 1.0 && f.x <= 5.0 && f.y >= 1.0 && f.y <= 4.0 ? vec3(0.64, 0.40, 0.32) : house ? vec3(0.60, 0.56, 0.46) : vec3(0.46, 0.58, 0.34);
        else if (!house) { c = mix(c, vec3(0.36, 0.48, 0.24), 0.5); if ((f.x == 0.0 && h > 0.55) || (f.y == 0.0 && h < 0.3)) c *= 0.85; }
        else if (f.x >= 1.0 && f.x <= 5.0 && f.y >= 1.0 && f.y <= 4.0) {
          vec3 roof = h > 0.7 ? vec3(0.62, 0.30, 0.22) : h > 0.45 ? vec3(0.40, 0.42, 0.48) : vec3(0.70, 0.58, 0.32);
          c = roof * (f.y <= 1.0 ? 1.2 : f.y >= 4.0 ? 0.6 : 1.0);
          if (f.x == 1.0) c *= 0.85;
        } else if (f.y == 5.0 && f.x >= 1.0 && f.x <= 5.0) c *= 0.55; // its shadow
        else c = mix(c, vec3(0.40, 0.37, 0.28), 0.35);
      }
    }
  }

  // routes: a road (solid, edged) or a track (dashed); the party's road glints bronze
  for (int i = 0; i < ${MAX_ROUTES}; i++) {
    if (i >= uRouteCount) break;
    vec4 r = uRoute[i]; vec4 rb = uRouteB[i];
    vec2 da = routeDist(ap, r, rb.xy);
    bool road = rb.z > 0.5, party = rb.w > 0.5;
    float along = da.y * length((r.zw - r.xy) * uRes);
    if (uSketch == 1) { if (da.x < 1.5) c = vec3(0.74, 0.62, 0.42); continue; }
    if (road) {
      if (da.x < 1.6) c = vec3(0.66, 0.54, 0.36);
      else if (da.x < 2.4) c *= 0.6;
    } else if (da.x < 1.0 && mod(along, 6.0) < 3.5) c = vec3(0.58, 0.48, 0.32);
    if (party && da.x < 1.2 && mod(along - uTime * 12.0, 8.0) < 4.0) c = BRONZE * 1.1;
  }

  // fog over what nobody has seen: far from every place the party knows, and round the rumoured ones
  float near = uScale == 1 ? length((pq - 0.5) * vec2(aspect, 1.0)) : 1e9; // a town's own square is known
  for (int i = 0; i < ${MAX_MARKS}; i++) {
    if (i >= uMarkCount) break;
    int flags = int(uMark[i].w + 0.5);
    if ((flags & 3) == 2) continue;
    near = min(near, length((pq - uMark[i].xy) * vec2(aspect, 1.0)));
  }
  float reach = uScale == 1 ? 0.6 : 0.42;
  float fog = smoothstep(reach * 0.7, reach * 1.25, near + (mn.w - 0.5) * 0.12);
  for (int i = 0; i < ${MAX_MARKS}; i++) {
    if (i >= uMarkCount) break;
    if ((int(uMark[i].w + 0.5) & 3) != 2) continue;
    float d = length((pq - uMark[i].xy) * vec2(aspect, 1.0));
    fog = max(fog, (1.0 - smoothstep(0.03, 0.09, d)) * 0.55);
  }
  fog = floor(fog * 4.0 + 0.5) / 4.0;
  if (uSketch == 0) c = mix(c, vec3(0.80, 0.77, 0.68), fog * 0.85);

  writeState(c, 0u, vec3(0.0), 0u);
}
` },
    ...THING_FAMILIES.map((codes, family) => ({ id: `things-${family + 1}`, label: `the places' things ${codes.join(", ")}${family === THING_FAMILIES.length - 1 ? " and any other" : ""} (the first three on a pixel)`, kind: "state" as const, group: "things", fragment: thingsPass(family) })),
    { id: "marks", label: "the marks, the party, the palette", kind: "out", fragment: `${REGION_HEAD}${STATE_UNIFORMS}${STATE_READ}out vec4 outColor;
${REGION_HELPERS}void main() {
  vec2 ap = floor(vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y));
  vec2 pq = (ap + 0.5) / uRes;
  float aspect = uRes.x / uRes.y;
  // the party: one figure where the records put it (SHADER_DIET_1: read once, for the map and for the layer over a painting)
  vec4 party = partyOver(ap);
  if (uLayer == 1) { // MERGE_PLAY_2 a6: over a painting, the records it cannot carry — the hovered or picked place's ring, the party
    vec4 o = vec4(0.0);
    for (int i = 0; i < ${MAX_MARKS}; i++) {
      if (i >= uMarkCount) break;
      int hot = int(uMarkB[i].y + 0.5);
      if (hot == 0) continue;
      vec2 at = floor(uMark[i].xy * uRes) - vec2(0.0, 4.0);
      if (abs(length(ap - at) - 11.0) < 1.0) o = vec4(BRONZE * (hot == 2 ? 1.2 : 1.0), 1.0);
    }
    if (party.a > 0.0) o = party;
    outColor = o;
    return;
  }
  vec3 c = stateRgb(stateAt(uBase0)); // the land
  vec4 H0 = uintBitsToFloat(stateAt(uIn0)), H1 = uintBitsToFloat(stateAt(uIn1)), H2 = uintBitsToFloat(stateAt(uIn2)); uvec4 ix = stateAt(uIn3);
  // marks: an icon with an outline; only known — dimmer; rumoured — a ghost; the hovered one ringed. The sketch: each
  // mark a thing at its exact place, outlined (ENGINE_2D_3A; ENGINE_2D_2 drew plain glyphs), and with uTicks a 1-px
  // magenta tick two pixels outside the thing's box at its top-left; no party, no vignette, no palette snap.
  // SHADER_DIET_1: one loop for both, so thing() and icon() are each drawn from one place in the program.
  bool sketch = uSketch == 1;
  for (int i = 0; i < ${MAX_MARKS}; i++) {
    if (i >= uMarkCount) break;
    vec4 m = uMark[i];
    int kind = int(m.z + 0.5), flags = int(m.w + 0.5), hot = int(uMarkB[i].y + 0.5);
    int know = flags & 3; bool way = (flags & 4) != 0;
    vec2 o = floor(m.xy * uRes) - vec2(8.0, 12.0);
    ivec2 q = ivec2(ap - o);
    float d = length(ap - (o + vec2(8.0, 8.0)));
    if (!sketch && hot > 0 && abs(d - 11.0) < 1.0) c = BRONZE * (hot == 2 ? 1.2 : 1.0);
    if (!sketch && way && d < 10.0 && d > 8.5 && mod(atan(ap.y - o.y - 8.0, ap.x - o.x - 8.0) * 6.0, 2.0) < 1.0) c = vec3(0.85, 0.80, 0.66);
    vec4 col;
    if (sketch || thingIcon(kind, uScale == 1)) { // the live map: centred where the icon's box is (four pixels above the place's point; a crossing on it)
      vec2 dd = ap + 0.5 - m.xy * uRes;
      if (!sketch) dd += vec2(0.0, (flags & 8) != 0 ? 0.0 : 4.0);
      float box = sketch ? 16.0 : 14.0; // the sketch: the largest box (12) and its tick two pixels outside it
      if (abs(dd.x) > box || abs(dd.y) > box) continue;
      col = ix.x == uint(i + 1) ? H0 : ix.y == uint(i + 1) ? H1 : ix.z == uint(i + 1) ? H2 : vec4(0.0); // the things pass's drawing (none: clear)
      if (sketch) {
        if (col.a == 1.0) c = col.rgb;
        else if (col.a > 0.0) c = vec3(0.08, 0.07, 0.06);
        if (uTicks == 1) {
          vec2 p = ap - floor(uMark[i].xy * uRes), k = -THING_BOX[clamp(kind, 0, ${MAP_THING_COUNT - 1})] - 2.0;
          if ((p.x == k.x && p.y >= k.y && p.y <= k.y + 2.0) || (p.y == k.y && p.x >= k.x && p.x <= k.x + 2.0)) c = vec3(1.0, 0.0, 1.0);
        }
        continue;
      }
      if (col.a < 1.0) { if (col.a > 0.0) c = mix(c, vec3(0.06, 0.05, 0.04), know == 2 ? 0.35 : 1.0); continue; }
    } else {
      if (q.x < -1 || q.y < -1 || q.x > 16 || q.y > 16) continue;
      // the icon, else its outline: the icon and its four neighbours in one loop (5 + ROLL), one icon() in the program
      bool edge = false;
      col = vec4(0.0);
      for (int k = 0; k < 5 + ROLL; k++) {
        if (k > 0 && (col.a != 0.0 || edge)) continue;
        vec4 at = icon(kind, q + ivec2(TAPS[k]), uScale == 1);
        if (k == 0) col = at; else edge = at.a > 0.0;
      }
      if (col.a == 0.0) {
        if (edge) c = mix(c, vec3(0.06, 0.05, 0.04), know == 2 ? 0.35 : 1.0);
        continue;
      }
    }
    vec3 ic = col.rgb;
    if (know == 1) ic = mix(ic, vec3(dot(ic, vec3(0.3, 0.59, 0.11))), 0.45) * 0.9;
    if (know == 2) ic = mix(c, ic, 0.35);
    c = ic;
  }
  if (sketch) { outColor = vec4(c, 1.0); return; }

  // the party over the map
  if (party.a > 0.0) c = mix(c, party.rgb, party.a);
  c *= 1.0 - 0.25 * pow(length(pq - 0.5) * 1.3, 3.0);
  outColor = vec4(snapToPalette(uLut, c), 1.0);
}
` },
  ];
}
/** The map's GLSL, its passes' sources in the order they are drawn (for reading: the renderer links each pass). */
export const REGION_FRAGMENT = regionPasses().map((pass) => pass.fragment).join("\n");

/** MERGE_PLAY_2 a6: the map's last pass — the (b) render (uArt, the art framebuffer, pixel for pixel) with, once it has
 * loaded, the map's painting over it (uPaint, smooth, stretched to the map's frame), graded towards the campaign
 * reference and faded in by uFade; then the records the painting cannot carry (uOver: the party, the active ring). */
export const MAP_PAINT_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform vec4 uRect;
uniform sampler2D uArt;
uniform sampler2D uPaint;
uniform sampler2D uOver;
uniform float uFade;
${GRADE_GLSL}
out vec4 outColor;
void main() {
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 p = (px - uRect.xy) / uRect.zw;
  if (p.x < 0.0 || p.y < 0.0 || p.x >= 1.0 || p.y >= 1.0) {
    vec2 uv = px / uRes - 0.5;
    outColor = vec4(vec3(0.07, 0.063, 0.055) * (1.0 - dot(uv, uv) * 0.6), 1.0);
    return;
  }
  vec2 up = vec2(p.x, 1.0 - p.y); // the art framebuffers run bottom-up
  vec3 c = mix(texture(uArt, up).rgb, gradePainting(texture(uPaint, p).rgb), uFade);
  vec4 o = texture(uOver, up);
  outColor = vec4(mix(c, o.rgb, o.a), 1.0);
}
`;
