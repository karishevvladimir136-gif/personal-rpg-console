// ENGINE_2D_0 Part C: the battle map as one fragment shader. Every pixel is
// computed: the cell under it (snapped to 16 art pixels per cell, so it reads as
// pixel art), that cell's material from the theme (earth, stone, wood, water,
// snow), the DM's feature drawn on it (wall, cover, difficult ground, ledge,
// fire, lamp), light and sight from our geometry, the hero's legal moves, then the
// tokens. No sprites, no textures but one small data texture of the cells.

export const MAX_TOKENS = 32;

export const VERTEX = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

export const FRAGMENT = `#version 300 es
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
out vec4 outColor;

const float PX = 16.0;
const vec3 BRONZE = vec3(0.86, 0.66, 0.32);

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 3; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }

// R: kind (bits 0-2) | its material (bits 3-5); G: light (0-2) | seen << 2 | burning << 3 | lamp << 4; B: reach; A: the ground's material.
ivec4 cellData(ivec2 c) {
  if (c.x < 0 || c.y < 0 || c.x >= uGrid.x || c.y >= uGrid.y) return ivec4(0, 6, 0, 0);
  return ivec4(texelFetch(uCells, c, 0) * 255.0 + 0.5);
}
int kindOf(ivec4 d) { return d.r & 7; }
int materialOf(ivec4 d) { return (d.r >> 3) & 7; }
float lightOf(ivec2 c) { return float(cellData(clamp(c, ivec2(0), uGrid - 1)).g & 3) / 2.0; }

vec3 material(int m, vec2 g, vec2 local, ivec2 cell) {
  vec2 ap = floor(g * PX);
  float n = fbm(g * 2.7);
  if (m == 0) {
    vec3 c = mix(vec3(0.27, 0.21, 0.14), vec3(0.38, 0.30, 0.19), n);
    c = mix(c, vec3(0.28, 0.36, 0.16), step(0.88, hash(ap)) * 0.75);
    c = mix(c, vec3(0.47, 0.43, 0.36), step(0.95, hash(ap + 7.1)) * 0.6);
    return c;
  }
  if (m == 1) {
    vec2 s = local * 2.0; float row = floor(s.y); s.x += mod(row + float(cell.y), 2.0) * 0.5;
    vec2 f = fract(s); vec2 id = floor(s) + vec2(cell) * 3.1;
    float edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
    vec3 c = mix(vec3(0.29, 0.29, 0.31), vec3(0.43, 0.42, 0.43), hash(id) * 0.7 + n * 0.3);
    c *= edge < 0.06 ? 0.6 : (edge < 0.12 ? 0.9 : 1.0);
    return c;
  }
  if (m == 2) {
    float plank = floor(local.y * 4.0);
    float shade = hash(vec2(plank, float(cell.y * 7 + cell.x)));
    float grain = sin(g.x * 10.0 + noise(vec2(g.x * 2.0, plank * 5.0)) * 5.0) * 0.5 + 0.5;
    vec3 c = mix(vec3(0.33, 0.21, 0.11), vec3(0.52, 0.34, 0.18), shade * 0.6 + grain * 0.3);
    c *= fract(local.y * 4.0) < 0.13 ? 0.58 : 1.0;
    return c;
  }
  if (m == 3) {
    float w = sin(g.x * 4.0 + g.y * 1.5 + uTime * 1.6 + fbm(g * 1.7 + uTime * 0.15) * 6.0) * 0.5 + 0.5;
    vec3 c = mix(vec3(0.08, 0.21, 0.30), vec3(0.16, 0.35, 0.46), floor(w * 4.0) / 4.0);
    c += step(0.93, w) * step(0.55, hash(ap + floor(uTime * 3.0))) * 0.2;
    return c;
  }
  vec3 c = mix(vec3(0.74, 0.78, 0.86), vec3(0.93, 0.95, 0.99), floor(n * 5.0) / 5.0);
  c += step(0.987, hash(ap + floor(uTime * 2.0))) * 0.2;
  return c;
}

vec3 feature(ivec4 d, vec3 ground, vec2 g, vec2 local, ivec2 cell) {
  int k = kindOf(d), m = materialOf(d);
  if (k == 1 && m == 2) { // a wall of wood: stacked logs, rounded by their shading
    float row = floor(local.y * 3.0), f = fract(local.y * 3.0);
    vec3 c = material(2, g, vec2(local.x, f), cell) * (0.55 + 0.5 * sin(f * 3.14159));
    if (f < 0.08) c *= 0.4;
    if (kindOf(cellData(cell - ivec2(0, 1))) != 1 && local.y < 0.1) c *= 1.35;
    return c;
  }
  if (k == 1) { // wall: bricks, raised, a lit top edge
    vec2 b = local * vec2(2.0, 4.0); float r = floor(b.y); b.x += mod(r, 2.0) * 0.5; vec2 f = fract(b);
    vec3 c = material(m, g, local, cell) * (0.62 + 0.28 * hash(floor(b) + vec2(cell) * 1.7));
    if (f.y < 0.16 || f.x < 0.07) c *= 0.42;
    if (kindOf(cellData(cell - ivec2(0, 1))) != 1 && local.y < 0.12) c *= 1.45;
    return c;
  }
  if (k == 2) { // cover: a crate of wood, or a boulder of stone, with its shadow
    vec2 q = local - 0.5;
    float shadow = length((q - vec2(0.06, 0.09)) * vec2(1.0, 1.4));
    vec3 base = ground * (shadow < 0.42 ? 0.55 : 1.0);
    if (m == 2) {
      if (abs(q.x) < 0.36 && abs(q.y) < 0.36) {
        vec3 c = material(2, g * vec2(1.0, 1.0), local, cell) * 1.05;
        if (abs(q.x) > 0.29 || abs(q.y) > 0.29 || abs(q.x - q.y) < 0.05) c *= 0.55;
        return c;
      }
      return base;
    }
    float r = 0.36 + (noise(vec2(atan(q.y, q.x) * 2.0, float(cell.x))) - 0.5) * 0.12;
    if (length(q) < r) {
      vec3 nrm = normalize(vec3(q, sqrt(max(0.0, r * r - dot(q, q)))));
      float lit = clamp(dot(nrm, normalize(vec3(-0.5, -0.6, 0.65))), 0.0, 1.0);
      return material(m, g, local, cell) * (0.45 + 0.75 * floor(lit * 4.0) / 4.0);
    }
    return base;
  }
  if (k == 3) { // difficult ground: the theme's material; stone reads as rubble
    if (m == 1) {
      vec2 s = local * 3.0; vec2 id = floor(s); vec2 f = fract(s) - 0.5;
      float r = 0.25 + hash(id + vec2(cell)) * 0.2;
      if (length(f + (vec2(hash(id + 3.3), hash(id + 5.5)) - 0.5) * 0.2) < r) return material(1, g, local, cell) * (0.7 + 0.5 * hash(id + vec2(cell) * 2.0));
      return ground * 0.7;
    }
    return material(m, g, local, cell);
  }
  if (k == 4) { // a ledge: lighter, bevelled where it ends
    vec3 c = material(m, g, local, cell) * 1.2;
    bool up = kindOf(cellData(cell - ivec2(0, 1))) != 4, left = kindOf(cellData(cell - ivec2(1, 0))) != 4;
    bool down = kindOf(cellData(cell + ivec2(0, 1))) != 4, right = kindOf(cellData(cell + ivec2(1, 0))) != 4;
    if ((up && local.y < 0.1) || (left && local.x < 0.1)) c *= 1.3;
    if ((down && local.y > 0.86) || (right && local.x > 0.9)) c *= 0.45;
    return c;
  }
  // plain ground: walls and cover above cast a short shadow
  int above = kindOf(cellData(cell - ivec2(0, 1)));
  if ((above == 1 || above == 4) && local.y < 0.28) return ground * 0.62;
  return ground;
}

vec3 fire(vec3 c, vec2 local) {
  float t = uTime * 2.6;
  float n = fbm(vec2(local.x * 4.0, local.y * 3.0 + t));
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

void main() {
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
  ivec4 d = cellData(cell);
  vec3 ground = material(d.a & 7, gq, local, cell);
  vec3 c = feature(d, ground, gq, local, cell);
  if (((d.g >> 3) & 1) == 1) c = fire(c, local);
  if (((d.g >> 4) & 1) == 1) c = lamp(c, local);

  // Light: the cells' levels blended between centres, in bands; fire flickers.
  vec2 lc = gq - 0.5; ivec2 c0 = ivec2(floor(lc)); vec2 t = fract(lc);
  float L = mix(mix(lightOf(c0), lightOf(c0 + ivec2(1, 0)), t.x), mix(lightOf(c0 + ivec2(0, 1)), lightOf(c0 + ivec2(1, 1)), t.x), t.y);
  L = floor(L * 6.0 + 0.5) / 6.0;
  bool glowing = ((d.g >> 3) & 1) == 1 || ((d.g >> 4) & 1) == 1;
  if (!glowing) c *= mix(vec3(0.13, 0.14, 0.22), vec3(1.0, 0.97, 0.9), L);
  // Sight: what the hero cannot see is greyed and veiled.
  if (((d.g >> 2) & 1) == 0) { float y = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(c, vec3(y), 0.65) * 0.55 + vec3(0.015, 0.015, 0.04); }
  // The grid, one art pixel wide.
  if (local.x < 1.0 / PX || local.y < 1.0 / PX) c *= 0.74;
  // The hero's legal moves.
  if ((d.b & 1) == 1) {
    bool strong = cell == uHover || cell == uPicked;
    float edge = min(min(local.x, 1.0 - local.x), min(local.y, 1.0 - local.y));
    c = mix(c, BRONZE, strong ? 0.42 : 0.11 + 0.04 * sin(uTime * 3.0));
    if (edge < 1.0 / PX) c = mix(c, BRONZE * 1.15, strong ? 0.95 : 0.3);
  }
  // Tokens: a shaded disc with an outline; party verdigris, foes rust; the hero's gold ring; whoever acts haloed.
  for (int i = 0; i < ${MAX_TOKENS}; i++) {
    if (i >= uTokCount) break;
    vec4 a = uTok[i]; vec4 b = uTokB[i];
    vec2 q = gq - (a.xy + 0.5);
    if (abs(q.x) > 0.6 || abs(q.y) > 0.62) continue;
    int side = int(a.z + 0.5), flags = int(a.w + 0.5);
    bool hero = (flags & 1) == 1, acting = (flags & 2) == 2, down = (flags & 4) == 4;
    float r = 0.37, dist = length(q);
    if (length((q - vec2(0.05, 0.08)) * vec2(1.0, 1.3)) < r) c *= 0.55;
    if (acting && dist > r && dist < r + 0.1) c = mix(c, vec3(1.0, 0.92, 0.7), 0.45 + 0.25 * sin(uTime * 4.0));
    if (dist < r) {
      vec3 col = side == 0 ? vec3(0.22, 0.52, 0.50) : (side == 1 ? vec3(0.66, 0.22, 0.16) : vec3(0.5, 0.5, 0.47));
      if (down) col = vec3(0.32, 0.31, 0.3);
      vec3 nrm = normalize(vec3(q, sqrt(max(0.0, r * r - dist * dist))));
      float lit = clamp(dot(nrm, normalize(vec3(-0.5, -0.6, 0.7))), 0.0, 1.0);
      col *= 0.55 + 0.6 * floor(lit * 3.0 + 0.5) / 3.0;
      if (hero && dist > r - 0.075) col = BRONZE * 1.1;
      if (dist > r - 1.2 / PX) col *= 0.35;
      if (down && (abs(q.x - q.y) < 0.05 || abs(q.x + q.y) < 0.05) && dist < r * 0.75) col = vec3(0.85, 0.18, 0.15);
      c = col * (0.6 + 0.4 * L);
    }
    if (b.y > 0.5 && side != 0 && abs(q.x) < 0.38 && q.y > r + 0.02 && q.y < r + 0.1) {
      c = (q.x + 0.38) / 0.76 < b.x ? vec3(0.82, 0.2, 0.14) : vec3(0.08, 0.06, 0.05);
    }
  }
  outColor = vec4(c, 1.0);
}
`;
