// ENGINE_2D_1 Part 3 (+ Amendment 1): the region map and a settlement's map at town
// scale, one fragment shader drawn at the map's art resolution (320 × 192) and then
// scaled up pixel for pixel (scene-shader's BLIT_FRAGMENT). Records: the marks (an
// icon per place kind, dimmed when only known, ghosted under fog when rumoured), the
// prep's routes (a road or a track), the party figure. Invention, seeded by the
// anchor's id and unlabelled: the land between (moor, hills, forest, a river from the
// where/look words), fog over what nobody has seen; at town scale the houses, the
// square and the streets that join the marks to it. Snapped to the scale's palette.
import { FIGURE, NOISE, SNAP } from "./glsl.ts";

export const MAX_MARKS = 16, MAX_ROUTES = 8, MAX_RIVER = 8;

export const REGION_FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;           // the art resolution (320 × 192)
uniform int uScale;          // 0 region, 1 town
uniform float uSeed;
uniform int uTerrain;        // the state's terrain words: bit 0 moor, 1 hills, 2 river, 3 forest, 4 road
uniform float uTime;
uniform sampler2D uLut;
uniform vec4 uMark[${MAX_MARKS}];   // x, y (0..1), kind (0 mine, 1 village, 2 road, 3 inn, 4 hall, 5 other), flags
uniform vec4 uMarkB[${MAX_MARKS}];  // terrain bits, hot (0, 1 hover, 2 picked), 0, 0
uniform int uMarkCount;
uniform vec4 uRoute[${MAX_ROUTES}];  // from x, y, to x, y
uniform vec4 uRouteB[${MAX_ROUTES}]; // bend x, y, road, party
uniform int uRouteCount;
uniform vec2 uRiver[${MAX_RIVER}];   // the river's course (region: by the river places; town: across the town)
uniform int uRiverCount;
uniform vec4 uParty;                 // x, y (0..1), shown, 0
uniform int uSketch;                 // ENGINE_2D_2 Part 3: 1 — the sketch: land classes flat, marks as plain glyphs, routes as lines
out vec4 outColor;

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
  if (!town) { // another place: a walled town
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

vec3 land(vec2 pq, vec2 ap) {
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
  float n = fbm(sp);
  vec3 c = mix(vec3(0.42, 0.52, 0.27), vec3(0.52, 0.58, 0.32), n);
  c = mix(c, mix(vec3(0.46, 0.33, 0.42), vec3(0.40, 0.36, 0.26), noise(ap * 0.35)), clamp(moor * 1.2, 0.0, 1.0) * smoothstep(0.3, 0.6, fbm(sp * 1.7 + 3.0) + moor * 0.3));
  if (hills > 0.05) { // relief: a height, lit from the north-west, with contour lines
    float h = fbm(sp * 1.3 + 9.0) * hills;
    float hx = fbm((pq + vec2(1.0 / uRes.x, 0.0)) * vec2(aspect, 1.0) * 5.2 + uSeed * 17.0 * 1.3 + 9.0) * hills;
    float hy = fbm((pq + vec2(0.0, 1.0 / uRes.y)) * vec2(aspect, 1.0) * 5.2 + uSeed * 17.0 * 1.3 + 9.0) * hills;
    float shade = clamp(0.5 + ((h - hx) + (h - hy)) * 40.0, 0.0, 1.0);
    c = mix(c, vec3(0.56, 0.52, 0.42), hills * 0.55) * (0.7 + 0.6 * shade);
    if (fract(h * 9.0) < 0.12) c *= 0.82;
  }
  if (forest > 0.1 && fbm(sp * 3.0 + 5.0) > 0.62 - forest * 0.25) { // trees, a few pixels each
    vec2 cell = floor(ap / 3.0); vec2 f = ap - cell * 3.0;
    if (hash(cell + uSeed) > 0.3) c = (f.x < 1.0 && f.y < 1.0) ? vec3(0.32, 0.48, 0.24) : vec3(0.14, 0.26, 0.14);
  }
  if ((uTerrain & 2) != 0 && uScale == 1) c *= 0.95 + 0.1 * noise(ap * 0.2);
  return c;
}

// ENGINE_2D_2 Part 3: the sketch's land — each class one flat colour (grass, moor, hills, forest), as land() weighs them.
vec3 landSketch(vec2 pq, vec2 ap) {
  float aspect = uRes.x / uRes.y;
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
  vec3 c = vec3(0.56, 0.64, 0.40);
  if (moor * 1.2 * smoothstep(0.3, 0.6, fbm(sp * 1.7 + 3.0) + moor * 0.3) > 0.45) c = vec3(0.56, 0.44, 0.50);
  if (hills > 0.05 && fbm(sp * 1.3 + 9.0) * hills > 0.22) c = vec3(0.68, 0.62, 0.50);
  if (forest > 0.1 && fbm(sp * 3.0 + 5.0) > 0.62 - forest * 0.25) c = vec3(0.26, 0.42, 0.25);
  return c;
}
// A mark as a plain glyph (y down, from its centre, art pixels): a mound (mine), a square (village), a diamond (road),
// a house (inn), a tower (hall), a disc (another place). Its fill, or alpha 0.
vec4 glyph(int kind, vec2 d) {
  bool in_ = false;
  if (kind == 0) in_ = d.y < 5.0 && d.y > -5.0 && abs(d.x) < (d.y + 5.0) * 0.75;
  else if (kind == 1) in_ = max(abs(d.x), abs(d.y)) < 5.0;
  else if (kind == 2) in_ = abs(d.x) + abs(d.y) < 6.0;
  else if (kind == 3) in_ = (abs(d.x) < 5.0 && d.y > -1.0 && d.y < 5.0) || (d.y <= -1.0 && d.y > -6.0 && abs(d.x) < 6.0 + d.y + 1.0);
  else if (kind == 4) in_ = abs(d.x) < 3.5 && abs(d.y) < 6.0;
  else in_ = length(d) < 5.5;
  if (!in_) return vec4(0.0);
  vec3 c = kind == 0 ? vec3(0.36, 0.31, 0.28) : kind == 1 ? vec3(0.82, 0.56, 0.36) : kind == 2 ? vec3(0.88, 0.78, 0.48) : kind == 3 ? vec3(0.76, 0.34, 0.26) : kind == 4 ? vec3(0.56, 0.60, 0.68) : vec3(0.88, 0.85, 0.78);
  return vec4(c, 1.0);
}

void main() {
  vec2 ap = floor(vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y));
  vec2 pq = (ap + 0.5) / uRes;
  float aspect = uRes.x / uRes.y;
  vec3 c = uSketch == 1 ? landSketch(pq, ap) : land(pq, ap);

  // the river: a course by the river places (or across the town), meandering, lighter mid-stream
  if (uRiverCount > 1) {
    float d = 1e9;
    for (int i = 1; i < ${MAX_RIVER}; i++) { if (i >= uRiverCount) break; d = min(d, segDist(ap, uRiver[i - 1] * uRes, uRiver[i] * uRes)); }
    d += (fbm(ap * 0.08 + uSeed * 5.0) - 0.5) * 6.0;
    float width = uScale == 1 ? 4.5 : 1.8;
    if (d < width) c = uSketch == 1 ? vec3(0.30, 0.47, 0.64) : mix(vec3(0.16, 0.32, 0.46), vec3(0.30, 0.50, 0.64), step(d, width * 0.4) * (0.6 + 0.4 * step(0.5, hash(ap + floor(uTime * 2.0)))));
    else if (d < width + 1.0 && uSketch == 0) c *= 0.72;
  }

  // town scale: the square in the middle, streets out to each mark and each way out, houses on the lots between
  if (uScale == 1) {
    vec2 centre = vec2(0.5, 0.5) * uRes;
    float town = length((ap - centre) / vec2(1.0, 1.0)) / (uRes.y * 0.47) + (fbm(ap * 0.03 + uSeed * 3.0) - 0.5) * 0.35;
    float street = 1e9;
    for (int i = 0; i < ${MAX_MARKS}; i++) {
      if (i >= uMarkCount) break;
      vec2 m = uMark[i].xy * uRes;
      vec2 bend = mix(centre, m, 0.5) + vec2(sin(uSeed * 31.0 + float(i)) * 8.0, cos(uSeed * 17.0 + float(i)) * 6.0);
      street = min(street, min(segDist(ap, centre, bend), segDist(ap, bend, m)));
      street = min(street, length(ap - m) - 7.0);
    }
    street = min(street, length(ap - centre) - 13.0);
    bool water = false;
    if (uRiverCount > 1) { float d = 1e9; for (int i = 1; i < ${MAX_RIVER}; i++) { if (i >= uRiverCount) break; d = min(d, segDist(ap, uRiver[i - 1] * uRes, uRiver[i] * uRes)); } d += (fbm(ap * 0.08 + uSeed * 5.0) - 0.5) * 6.0; water = d < 5.5; }
    if (!water) {
      if (street < 2.0) { // cobbles
        c = mix(vec3(0.46, 0.43, 0.38), vec3(0.60, 0.57, 0.50), hash(floor(ap / 2.0) + uSeed));
        if (street > 1.0) c *= 0.8;
        if (uSketch == 1) c = vec3(0.72, 0.69, 0.62);
      } else if (town < 1.0) { // a lot: a house along a street, else a garden behind its hedge
        vec2 lot = floor(ap / vec2(7.0, 6.0)); vec2 f = ap - lot * vec2(7.0, 6.0);
        float h = hash(lot + uSeed * 3.0);
        float lotStreet = street + (hash(lot + 7.7) - 0.5) * 4.0;
        bool house = h > 0.22 && lotStreet > 2.5 && lotStreet < 12.0 + 6.0 * (1.0 - town);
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
  float fog = smoothstep(reach * 0.7, reach * 1.25, near + (fbm(pq * 6.0 + uTime * 0.02) - 0.5) * 0.12);
  for (int i = 0; i < ${MAX_MARKS}; i++) {
    if (i >= uMarkCount) break;
    if ((int(uMark[i].w + 0.5) & 3) != 2) continue;
    float d = length((pq - uMark[i].xy) * vec2(aspect, 1.0));
    fog = max(fog, (1.0 - smoothstep(0.03, 0.09, d)) * 0.55);
  }
  fog = floor(fog * 4.0 + 0.5) / 4.0;
  if (uSketch == 0) c = mix(c, vec3(0.80, 0.77, 0.68), fog * 0.85);

  // the sketch: each mark a plain glyph at its exact place, outlined; no party, no vignette, no palette snap
  if (uSketch == 1) {
    for (int i = 0; i < ${MAX_MARKS}; i++) {
      if (i >= uMarkCount) break;
      vec2 d = ap + 0.5 - uMark[i].xy * uRes;
      int kind = int(uMark[i].z + 0.5);
      vec4 g = glyph(kind, d);
      if (g.a > 0.0) c = g.rgb;
      else if (glyph(kind, d + vec2(1.0, 0.0)).a > 0.0 || glyph(kind, d - vec2(1.0, 0.0)).a > 0.0 || glyph(kind, d + vec2(0.0, 1.0)).a > 0.0 || glyph(kind, d - vec2(0.0, 1.0)).a > 0.0) c = vec3(0.08, 0.07, 0.06);
    }
    outColor = vec4(c, 1.0);
    return;
  }

  // marks: an icon with an outline; only known — dimmer; rumoured — a ghost; the hovered one ringed
  for (int i = 0; i < ${MAX_MARKS}; i++) {
    if (i >= uMarkCount) break;
    vec4 m = uMark[i];
    int kind = int(m.z + 0.5), flags = int(m.w + 0.5), hot = int(uMarkB[i].y + 0.5);
    int know = flags & 3; bool way = (flags & 4) != 0;
    vec2 o = floor(m.xy * uRes) - vec2(8.0, 12.0);
    ivec2 q = ivec2(ap - o);
    float d = length(ap - (o + vec2(8.0, 8.0)));
    if (hot > 0 && abs(d - 11.0) < 1.0) c = BRONZE * (hot == 2 ? 1.2 : 1.0);
    if (way && d < 10.0 && d > 8.5 && mod(atan(ap.y - o.y - 8.0, ap.x - o.x - 8.0) * 6.0, 2.0) < 1.0) c = vec3(0.85, 0.80, 0.66);
    if (q.x < -1 || q.y < -1 || q.x > 16 || q.y > 16) continue;
    vec4 col = icon(kind, q, uScale == 1);
    if (col.a == 0.0) {
      bool edge = icon(kind, q + ivec2(1, 0), uScale == 1).a > 0.0 || icon(kind, q - ivec2(1, 0), uScale == 1).a > 0.0 ||
                  icon(kind, q + ivec2(0, 1), uScale == 1).a > 0.0 || icon(kind, q - ivec2(0, 1), uScale == 1).a > 0.0;
      if (edge) c = mix(c, vec3(0.06, 0.05, 0.04), know == 2 ? 0.35 : 1.0);
      continue;
    }
    vec3 ic = col.rgb;
    if (know == 1) ic = mix(ic, vec3(dot(ic, vec3(0.3, 0.59, 0.11))), 0.45) * 0.9;
    if (know == 2) ic = mix(c, ic, 0.35);
    c = ic;
  }

  // the party: one figure where the records put it
  if (uParty.z > 0.5) {
    vec2 o = floor(uParty.xy * uRes) - vec2(2.0, 15.0);
    vec2 a = ap - o;
    if (a.x >= -1.0 && a.y >= -1.0 && a.x <= 16.0 && a.y <= 16.0) {
      if (a.y >= 14.0 && a.y <= 15.0 && abs(a.x - 7.5) < 5.0) c = mix(c, BRONZE, 0.85);
      vec4 f = figureColor(ivec2(a), 0, true, false, 1, 0.3);
      if (f.a > 0.0) c = f.rgb;
    }
  }
  c *= 1.0 - 0.25 * pow(length(pq - 0.5) * 1.3, 3.0);
  outColor = vec4(snapToPalette(uLut, c), 1.0);
}
`;
