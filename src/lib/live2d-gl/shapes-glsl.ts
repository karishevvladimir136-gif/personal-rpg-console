// ENGINE_2D_2 Part 1: what each `shape` word looks like in scene (b) — procedural
// parts in art pixels, no sprite file. Spliced into the scene shader's composed
// variant; needs `hash`, `noise`, `fbm`, `PX`, `ROLL`, `uTime`, `uMat`, `uLayout`,
// `uTower`. A shape is drawn in its prop's box (16 art pixels a cell); `q` is
// measured from the middle of the box's bottom edge (y up is negative).
// SHADER_DIET_1: the Direct3D 11 compiler inlines every call, so a shape no longer
// evaluates its material or its flame where it draws: it names the material (tM …,
// evaluated once by the caller after the outline taps) and reads its flame from
// tF0 / tF1 (flamesAt, evaluated once before the drawing). The look is unchanged.
// The shape codes are 1 + the word's index in FEATURE_SHAPES (contracts.ts):
//  1 tower  2 wheel  3 arch  4 door  5 gate  6 stairs  7 pit  8 fire  9 hearth 10 table 11 counter 12 barrel
// 13 crate 14 stone 15 post 16 well 17 bridge 18 ford 19 tree 20 wall 21 cart 22 rack 23 altar 24 bed
// A state (open, closed, lit, unlit, burning, broken) changes the drawing where the thing has one.
// SHADER_DIET_2: the shapes are drawn in families, a pass each (scene-shader.ts, scenePasses): no program carries the
// drawing of every shape. SHAPE_KIT is what every family's pass needs; flamesGlsl and drawShapeGlsl write flamesAt and
// drawShape for one family (the drawings' text is the one above, block for block; the flames' branches of the shapes
// the family does not draw are left out).

/** The shape families, by code: each family's things are drawn by a pass of their own. 3, 4 and 5 share one drawing.
 * A code no family names (none today) is drawn by the last family. */
export const SHAPE_FAMILIES: readonly (readonly number[])[] = [[2, 17, 23], [1, 6, 24], [9, 11, 12], [14, 15, 21], [10, 20, 22], [3, 4, 5, 7, 13, 19], [8, 16, 18]];

/** The constants, the material's names (tM …), the flames' kit and the small drawings every family's pass shares. */
export const SHAPE_KIT = `
const vec3 IRON = vec3(0.17, 0.17, 0.19);
const vec3 HOLE = vec3(0.035, 0.03, 0.03);
// A thing's pixel names its material: tM (< 0: none, the returned rgb is the colour), the coordinates tG and tL, the
// cell tCell, the factors tK (applied in order) and a last mix towards tX.rgb by tX.w (w < 0: none). The caller sets
// tM = -1, tCell and tX before the drawing and evaluates material() once after it.
int tM; vec2 tG, tL; ivec2 tCell; vec3 tK; vec4 tX;
vec4 matL(int m, vec2 g, vec2 l, float k) { tM = m; tG = g; tL = l; tK = vec3(k, 1.0, 1.0); return vec4(0.0, 0.0, 0.0, 1.0); }
vec4 mat(int m, vec2 g, float k) { return matL(m, g, fract(g), k); }
float segD(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }

// The flames a pixel may show: an upright flame of a shape (fire false: a candle, a brazier, a hearth; l.x 0..1 across,
// l.y 0 at its base .. 1 at its tip, none outside) or a prop's fire (fire true). One body for both; x < 0: none.
vec3 flameOf(vec2 l, float s, bool fire) {
  if (!fire && (l.x < 0.0 || l.x > 1.0 || l.y < 0.0 || l.y > 1.0)) return vec3(-1.0);
  float n = fbm(vec2(l.x * 4.0, fire ? l.y * 3.0 + uTime * 2.6 : l.y * 3.0 - uTime * 2.6));
  float shape = fire ? (1.0 - l.y) * 1.25 - abs(l.x - 0.5) * 1.8 + n * 0.55 - 0.45 : (1.0 - l.y) * 0.5 + 0.06 - abs(l.x - 0.5) + (n - 0.5) * 0.35;
  if (shape <= 0.0) return vec3(-1.0);
  float h = fire ? clamp(shape * 2.2, 0.0, 1.0) : clamp(shape * 4.0 * (1.0 - l.y * 0.5), 0.0, 1.0);
  return (h > (fire ? 0.66 : 0.6) ? vec3(1.0, 0.92, 0.5) : h > (fire ? 0.33 : 0.3) ? vec3(1.0, 0.56, 0.14) : vec3(0.8, 0.22, 0.06)) * s;
}
// where a flame of width w and height h standing at base puts q (as the shapes' flame reads it)
vec2 flameL(vec2 q, vec2 base, float w, float h) { return vec2((q.x - base.x) / w + 0.5, (base.y - q.y) / h); }
// the wheel chandelier's candle nearest q (five, 5 apart; a candle and its flame are at most 3 wide, so no other reaches q): x, its rim's y
vec2 wheelCandle(vec2 q, vec2 size) {
  float x = -10.0 + clamp(floor((q.x + 10.0) / 5.0 + 0.5), 0.0, 4.0) * 5.0;
  return vec2(x, -size.y * 0.45 - 3.5 * sqrt(max(0.0, 1.0 - x * x / 144.0)));
}
// The flames of one pixel of a thing, before it is drawn: tF0 and tF1 (x < 0: none), by flamesAt (flamesGlsl).
vec3 tF0, tF1;

// a barrel standing at x = cx (side view, hoops)
vec4 barrelAt(vec2 q, float cx, vec2 g) {
  vec2 p = q - vec2(cx, 0.0);
  float r = 5.0 - abs(p.y + 6.0) * 0.12;
  if (abs(p.x) < r && p.y > -12.0 && p.y < 0.0) {
    if (abs(p.y + 3.0) < 0.8 || abs(p.y + 9.0) < 0.8) { vec3 c = IRON * 1.3; if (p.y < -11.0) c *= 1.25; return vec4(c, 1.0); }
    vec4 m = mat(2, vec2(g.y, g.x), 0.7 + 0.5 * (1.0 - abs(p.x) / r));
    if (p.y < -11.0) tK.y = 1.25;
    return m;
  }
  return vec4(0.0);
}
// a lit or unlit lantern hanging at p (its box 7 × 6)
vec4 lanternAt(vec2 q, vec2 p, bool lit, float seed, out vec3 e) {
  e = vec3(0.0);
  vec2 d = q - p;
  if (abs(d.x) < 3.5 && d.y > -3.0 && d.y < 3.0) {
    bool glass = abs(d.x) < 2.0 && abs(d.y) < 2.0;
    if (glass && lit) { e = vec3(1.0, 0.85, 0.5) * (1.1 + 0.25 * sin(uTime * 9.0 + seed * 20.0)); return vec4(0.0, 0.0, 0.0, 1.0); }
    return vec4(glass ? vec3(0.12, 0.12, 0.14) : vec3(0.18, 0.16, 0.15), 1.0);
  }
  return vec4(0.0);
}
// a boulder of radius r at c; prop: drawProp's lone boulder (its radius wavers by a fixed 2 pixels)
vec4 boulderAt(vec2 q, vec2 c, float r, float seed, vec2 g, bool prop) {
  vec2 d = q - c;
  float n = noise(vec2(atan(d.y, d.x) * 2.0, seed * 9.0));
  float rr = prop ? r + (n - 0.5) * 2.0 : r + (n - 0.5) * r * 0.35;
  if (length(d * vec2(1.0, 1.2)) < rr) {
    float l = clamp(dot(normalize(vec3(d, rr)), normalize(vec3(-0.5, -0.6, 0.7))), 0.0, 1.0);
    return mat(1, g, 0.45 + 0.75 * floor(l * 4.0) / 4.0);
  }
  return vec4(0.0);
}

`;

/** Each shape's drawing (drawShape's branch for it), by code; 3 holds the arch, the door and the gate. */
const SHAPE_BLOCKS: Record<number, string> = {
  1: `
  if (shape == 1) { // tower
    if (uTower == 0) { // a timber headframe: raking legs, braces, a sheave wheel at the head
      float top = -size.y + 12.0;
      vec2 wc = vec2(0.0, top - 2.0);
      float wd = length(q - wc);
      if (wd < 7.5) { // the sheave wheel: a rim, four spokes, a hub — solid, so its outline reads as a wheel
        float ang = atan(q.y - wc.y, q.x - wc.x);
        bool spoke = abs(sin(ang * 2.0 + 0.785)) * wd < 1.1 || wd < 1.8;
        return vec4(wd > 5.8 ? IRON * 2.2 : spoke ? IRON * 1.9 : vec3(0.08, 0.075, 0.07), 1.0);
      }
      if (abs(q.x - 1.5) < 0.6 && q.y > wc.y && q.y < -2.0) return vec4(0.12, 0.11, 0.1, 1.0); // the rope down the shaft
      float t = clamp(q.y / top, 0.0, 1.0);
      float lx = mix(hw - 3.0, 5.0, t);
      bool leg = (abs(q.x + lx) < 1.5 || abs(q.x - lx) < 1.5) && q.y < 0.0 && q.y > top;
      bool deck = abs(q.x) < 9.0 && q.y > top - 1.0 && q.y < top + 2.0;
      bool beam = false, brace = false;
      for (int k = 0; k < 3 + ROLL; k++) {
        float y0 = -6.0 - float(k) * (-top - 6.0) / 3.0, y1 = y0 - (-top - 6.0) / 3.0;
        float x0 = mix(hw - 3.0, 5.0, clamp(y0 / top, 0.0, 1.0)), x1 = mix(hw - 3.0, 5.0, clamp(y1 / top, 0.0, 1.0));
        if (abs(q.y - y0) < 1.0 && abs(q.x) < x0) beam = true;
        if (!(broken && hash(vec2(float(k), seed)) > 0.5) && (segD(q, vec2(-x0, y0), vec2(x1, y1)) < 0.9 || segD(q, vec2(x0, y0), vec2(-x1, y1)) < 0.9)) brace = true;
      }
      if (leg || deck || beam || brace) {
        vec4 m = mat(2, vec2(g.y * 3.0, g.x), deck ? 1.15 : leg ? 0.95 : 0.8);
        if (q.x > 0.0) tK.y = 0.8;
        return m;
      }
      return vec4(0.0);
    }
    // a stone tower: a tapering shaft, a slit window, battlements
    float w = mix(12.0, 10.0, clamp(-q.y / size.y, 0.0, 1.0));
    if (abs(q.x) < w && q.y < 0.0 && q.y > -size.y + 8.0) {
      if (abs(q.x) < 1.5 && q.y > -size.y * 0.66 && q.y < -size.y * 0.5) { if (lit) { e = vec3(1.0, 0.75, 0.4); return vec4(0.0, 0.0, 0.0, 1.0); } return vec4(HOLE, 1.0); }
      if (broken && q.y < -size.y + 18.0 && h3 > 0.55) return vec4(0.0);
      return mat(wallM == 2 ? 1 : wallM, g * vec2(1.0, 1.4), q.x > w * 0.35 ? 0.7 : 1.0);
    }
    if (abs(q.x) < 13.0 && q.y <= -size.y + 8.0 && q.y > -size.y + 1.0 && (q.y > -size.y + 5.0 || mod(floor((q.x + 13.0) / 4.0), 2.0) == 0.0)) {
      if (broken && h3 > 0.5) return vec4(0.0);
      return mat(1, g, 1.1);
    }
    return vec4(0.0);
  }`,
  2: `
  if (shape == 2) { // wheel: hanging from the ceiling inside (a wheel chandelier), else on a frame (a winch, a mill wheel)
    if (inside) {
      vec2 c0 = vec2(0.0, -size.y * 0.45);
      if (abs(q.x) < 0.7 && q.y < c0.y - 3.0) return vec4(IRON, 1.0); // the chain
      vec2 d = (q - c0) / vec2(12.0, 3.5);
      float r = length(d);
      if (abs(r - 1.0) < 0.28) return mat(2, g, 0.9);
      vec2 cn = wheelCandle(q, size); // five candles on the rim; only the nearest reaches q
      if (abs(q.x - cn.x) < 0.8 && q.y < cn.y && q.y > cn.y - 3.0) return vec4(0.92, 0.88, 0.78, 1.0);
      if (lit && tF0.x >= 0.0) { e = tF0; return vec4(0.0, 0.0, 0.0, 1.0); }
      return vec4(0.0);
    }
    vec2 c0 = vec2(0.0, -size.y * 0.52);
    float d = length(q - c0), R = min(hw, size.y * 0.5) - 3.0;
    if (segD(q, vec2(-hw + 3.0, 0.0), c0) < 1.3 || segD(q, vec2(hw - 3.0, 0.0), c0) < 1.3) return mat(2, g, 0.7);
    if (abs(d - R) < 1.6) return mat(2, g, 1.05);
    float ang = atan(q.y - c0.y, q.x - c0.x) + (broken ? 0.0 : uTime * 0.2);
    if (d < R && (abs(sin(ang * 3.0)) * d < 1.0 || d < 2.0)) return mat(2, g, 0.85);
    return vec4(0.0);
  }`,
  3: `
  if (shape == 3 || shape == 4 || shape == 5) { // an arch, a door or a gate standing on the floor: a piece of wall with its way through
    bool gate = shape == 5;
    float ow = gate ? hw * 0.62 : hw * 0.36, oh = size.y * 0.66;
    if (!(abs(q.x) < hw - 1.0 && q.y < 0.0 && q.y > -size.y * 0.86)) return vec4(0.0);
    bool hole = abs(q.x) < ow && q.y > -oh && (shape != 3 || q.y > -oh + ow || length(vec2(q.x, q.y + oh - ow)) < ow);
    if (!hole) return mat(wallM, g, 0.85);
    if (gate) { // a portcullis: raised when open
      float drop = open ? oh * 0.28 : oh;
      if (q.y < -oh + drop && (mod(q.x + ow, 4.0) < 1.2 || mod(q.y, 5.0) < 1.2)) return vec4(IRON * 1.5, 1.0);
      return vec4(HOLE, 1.0);
    }
    if (open) { if (q.x < -ow + 3.0) return mat(2, g, 0.7); return vec4(HOLE, 1.0); }
    if (shape == 3 && !closed) return vec4(HOLE, 1.0);
    if (broken && h3 > 0.6) return vec4(HOLE, 1.0);
    if (abs(q.y + oh * 0.3) < 0.9 || abs(q.y + oh * 0.75) < 0.9) return vec4(IRON * 1.3, 1.0);
    return mat(2, vec2(g.y, g.x), mod(q.x, 4.0) < 1.0 ? 0.6 : 1.0);
  }`,
  6: `
  if (shape == 6) { // stairs rising to the right, a rail along them
    float w = size.x - 4.0, steps = 6.0;
    float x = q.x + w * 0.5;
    if (x < 0.0 || x > w) return vec4(0.0);
    float k = min(floor(x / (w / steps)), steps - 1.0);
    float rise = (size.y - 6.0) / steps;
    float h = (k + 1.0) * rise;
    if (segD(q, vec2(-w * 0.5, -rise - 6.0), vec2(w * 0.5, -size.y + 1.0)) < 0.8) return mat(2, g, 0.6);
    if (q.y > -h && q.y < 0.0) {
      if (broken && k > 2.0 && hash(vec2(k, seed)) > 0.5) return vec4(0.0);
      return mat(cover, g, q.y < -h + 2.0 ? 1.3 : 0.62 + 0.05 * k);
    }
    return vec4(0.0);
  }`,
  7: `
  if (shape == 7) { // a pit: a dark hole with a rim of stones
    vec2 d = (q - vec2(0.0, -size.y * 0.5)) / vec2(hw - 2.0, size.y * 0.38);
    float r = length(d);
    if (r < 0.78) { if (lit || burning) { e = vec3(1.0, 0.5, 0.2) * (0.3 + 0.2 * sin(uTime * 4.0)) * (1.0 - r); } return vec4(HOLE * (0.6 + r), 1.0); }
    if (r < 1.0) return mat(1, g, d.y < 0.0 ? 0.7 : 1.05);
    return vec4(0.0);
  }`,
  8: `
  if (shape == 8) { // fire: a brazier on a stone floor, else a campfire in a ring of stones
    bool brazier = inside || uLayout == 1 || uMat[0] == 1;
    if (brazier) {
      if (q.y > -size.y * 0.42 && q.y < -size.y * 0.3 && abs(q.x) < 6.0 - (q.y + size.y * 0.42) * 0.3) {
        vec3 c = IRON * 1.4; if (lit && q.y < -size.y * 0.4) { e = vec3(1.0, 0.45, 0.12) * (0.6 + 0.3 * hash(floor(a) + floor(uTime * 6.0))); c = vec3(0.0); }
        return vec4(c, 1.0);
      }
      if (q.y >= -size.y * 0.3 && q.y < 0.0 && (segD(q, vec2(-2.0, -size.y * 0.3), vec2(-5.0, 0.0)) < 0.8 || segD(q, vec2(2.0, -size.y * 0.3), vec2(5.0, 0.0)) < 0.8)) return vec4(IRON, 1.0);
      if (lit && tF0.x >= 0.0) { e = tF0; return vec4(0.0, 0.0, 0.0, 1.0); }
      return vec4(0.0);
    }
    vec2 d = (q - vec2(0.0, -3.0)) / vec2(6.5, 2.8);
    if (abs(length(d) - 1.0) < 0.3) return mat(1, g, 0.9);
    if (length(d) < 0.8) {
      if (lit) { e = vec3(1.0, 0.45, 0.12) * 0.7; return vec4(0.0, 0.0, 0.0, 1.0); }
      return vec4(unlit || !lit ? vec3(0.32, 0.31, 0.3) * (0.8 + 0.3 * hash(floor(a))) : vec3(0.0), 1.0);
    }
    if (lit && tF0.x >= 0.0) { e = tF0; return vec4(0.0, 0.0, 0.0, 1.0); }
    return vec4(0.0);
  }`,
  9: `
  if (shape == 9) { // a hearth: a chimney breast with an arched fire opening and a mantel
    if (!(abs(q.x) < hw - 1.0 && q.y < 0.0)) return vec4(0.0);
    float ow = hw * 0.55, oh = size.y * 0.42;
    bool hole = abs(q.x) < ow && q.y > -oh && (q.y > -oh + ow * 0.6 || length(vec2(q.x / ow, (q.y + oh - ow * 0.6) / (ow * 0.6))) < 1.0);
    if (hole) {
      if (lit || burning) { vec3 f = burning ? tF1 : tF0; if (f.x >= 0.0) { e = f; return vec4(0.0, 0.0, 0.0, 1.0); } e = vec3(0.5, 0.18, 0.05) * (1.0 + q.y / oh); }
      if (q.y > -3.0 && abs(q.x) < ow * 0.8) return mat(2, g, 0.45); // logs
      return vec4(HOLE, 1.0);
    }
    if (abs(q.y + oh + 3.0) < 1.5 && abs(q.x) < hw - 1.0) return mat(2, g, 0.9); // the mantel
    if (broken && q.y < -size.y * 0.7 && h3 > 0.5) return vec4(0.0);
    return mat(1, g * vec2(1.0, 1.3), q.y < -size.y * 0.55 ? 0.8 : 1.0);
  }`,
  10: `
  if (shape == 10) { // a table with a candle (lit or not) and a mug
    float tw = hw - 2.0, ty = -10.0;
    if (abs(q.x) < tw && q.y > ty - 2.0 && q.y < ty + 1.0) return mat(2, g, q.y < ty ? 1.25 : 0.8);
    if (q.y >= ty + 1.0 && q.y < 0.0 && (abs(q.x + tw - 2.0) < 1.0 || abs(q.x - tw + 2.0) < 1.0) && !(broken && q.x > 0.0)) return mat(2, g, 0.6);
    if (lit || unlit) {
      if (abs(q.x + 2.0) < 1.0 && q.y < ty - 2.0 && q.y > ty - 6.0) return vec4(0.92, 0.88, 0.78, 1.0);
      if (lit && tF0.x >= 0.0) { e = tF0; return vec4(0.0, 0.0, 0.0, 1.0); }
    }
    if (seed > 0.3 && q.x > 2.0 && q.x < 5.0 && q.y < ty - 2.0 && q.y > ty - 5.0) return vec4(vec3(0.5, 0.4, 0.3), 1.0);
    return vec4(0.0);
  }`,
  11: `
  if (shape == 11) { // a counter inside (a bar); a market stall under a striped awning outside
    float tw = hw - 1.0;
    if (inside) {
      if (abs(q.x) < tw + 1.0 && q.y > -16.0 && q.y < -13.0) return mat(2, g, 1.3);
      if (abs(q.x) < tw && q.y >= -13.0 && q.y < 0.0) { vec4 m = mat(2, vec2(g.y, g.x), 0.75); if (mod(q.x + tw, 8.0) < 1.0) tK.y = 0.6; return m; }
      for (int k = 0; k < 3 + ROLL; k++) { float x = -tw + 5.0 + float(k) * tw * 0.7; if (abs(q.x - x) < 1.5 && q.y < -16.0 && q.y > -20.0) return vec4(vec3(0.42, 0.33, 0.24) * (1.0 + float(k) * 0.1), 1.0); }
      return vec4(0.0);
    }
    float top = -size.y + 2.0;
    if ((abs(q.x + tw) < 1.0 || abs(q.x - tw) < 1.0) && q.y < 0.0 && q.y > top) return mat(2, g, 0.7);
    if (abs(q.x) < tw + 2.0 - (q.y - top) * 0.15 && q.y >= top && q.y < top + 8.0) {
      if (broken && h3 > 0.55) return vec4(0.0);
      bool stripe = mod(floor((q.x + tw) / 4.0), 2.0) == 0.0;
      vec3 cloth = seed > 0.5 ? vec3(0.62, 0.22, 0.18) : vec3(0.24, 0.40, 0.30);
      return vec4((stripe ? cloth : vec3(0.82, 0.78, 0.66)) * (q.y > top + 6.0 ? 0.7 : 1.0), 1.0);
    }
    if (abs(q.x) < tw && q.y > -12.0 && q.y < -9.0) return mat(2, g, 1.1);
    if (abs(q.x) < tw && q.y >= -9.0 && q.y < 0.0) return mat(2, g, 0.55);
    if (abs(q.x) < tw - 2.0 && q.y > -15.0 && q.y <= -12.0 && hash(vec2(floor(q.x / 3.0), seed)) > 0.25) {
      float h = hash(vec2(floor(q.x / 3.0), seed + 1.0));
      return vec4(h > 0.66 ? vec3(0.55, 0.62, 0.30) : h > 0.33 ? vec3(0.72, 0.55, 0.28) : vec3(0.45, 0.42, 0.40), 1.0);
    }
    return vec4(0.0);
  }`,
  12: `
  if (shape == 12) { // barrels: one in a cell, two side by side and one behind in a larger one (the first that covers q)
    vec4 b = vec4(0.0);
    for (int k = 0; k < 3 + ROLL; k++) {
      if (b.a > 0.0 || (k > 0 && size.x <= 20.0)) continue;
      b = barrelAt(k == 2 ? q + vec2(0.0, 8.0) : q, size.x > 20.0 ? (k == 0 ? -6.0 : k == 1 ? 6.0 : 0.0) : 0.0, g);
    }
    if (broken && b.a > 0.0 && h3 > 0.65) return vec4(0.0);
    return b;
  }`,
  13: `
  if (shape == 13) { // a crate or an iron-bound chest; a larger one is two stacked
    for (int k = 0; k < 2 + ROLL; k++) {
      if (k == 1 && size.x < 20.0) break;
      vec2 p = k == 0 ? q - vec2(size.x > 20.0 ? -5.0 : 0.0, 0.0) : q - vec2(6.0, -9.0);
      if (abs(p.x) < 6.0 && p.y > -10.0 && p.y < 0.0) {
        if (broken && h3 > 0.6) return vec4(0.0);
        if (open && p.y < -5.0 && abs(p.x) < 4.0) return vec4(HOLE, 1.0);
        if (abs(p.y + 6.5) < 0.7) return vec4(IRON, 1.0);
        if (abs(p.x) > 4.8 || p.y > -1.2 || p.y < -8.8) return vec4(IRON * 1.4, 1.0);
        return mat(2, g, 1.05);
      }
      if (k == 0 && open && abs(p.x) < 6.0 && p.y >= -13.0 && p.y < -10.0) return mat(2, g, 0.8);
    }
    return vec4(0.0);
  }`,
  14: `
  if (shape == 14) { // stones: two boulders; a larger one is a heap of rock (and one boulder beside it)
    if (size.x > 20.0) {
      float r = length((q - vec2(0.0, 0.0)) / vec2(hw - 2.0, size.y - 3.0));
      if (r < 1.0 && q.y < 0.0) {
        float l = clamp(-q.y / size.y + (q.x < 0.0 ? 0.15 : -0.1), 0.0, 1.0);
        vec2 s = floor(g * PX / 3.0);
        vec3 c = mix(vec3(0.24, 0.23, 0.22), vec3(0.50, 0.48, 0.45), hash(s) * 0.5 + l * 0.6);
        if (hash(s + 1.3) > 0.85) c *= 0.6;
        return vec4(c, 1.0);
      }
    }
    for (int k = 0; k < 2 + ROLL; k++) {
      if (k == 1 && size.x > 20.0) continue;
      vec4 b = boulderAt(q, size.x > 20.0 ? vec2(hw - 4.0, -3.0) : k == 0 ? vec2(-2.0, -5.0) : vec2(4.0, -3.0), size.x > 20.0 ? 3.0 : k == 0 ? 5.0 : 3.2, seed + float(k), g, false);
      if (b.a > 0.0) return b;
    }
    return vec4(0.0);
  }`,
  15: `
  if (shape == 15) { // a post: a lantern or a torch when lit or unlit, a signpost alone, a row of stakes when large
    if (size.x > 20.0) {
      for (int k = 0; k < 4 + ROLL; k++) {
        float x = -hw + 6.0 + float(k) * (size.x - 12.0) / 3.0;
        float h = 12.0 + hash(vec2(float(k), seed)) * 8.0;
        float lean = (hash(vec2(seed, float(k))) - 0.5) * 0.3;
        if (abs(q.x - x - lean * q.y) < 1.0 && q.y < 0.0 && q.y > -h) return mat(2, vec2(g.y, g.x), 0.7);
      }
      return vec4(0.0);
    }
    float top = -size.y + 6.0;
    if (abs(q.x) < 1.0 && q.y < 0.0 && q.y > top) return mat(2, vec2(g.y, g.x), 0.75);
    if (lit || unlit) return lanternAt(q, vec2(0.0, top - 2.0), lit, seed, e);
    if (q.y > top + 2.0 && q.y < top + 6.0 && q.x > 0.0 && q.x < 7.0 - abs(q.y - top - 4.0) * (q.x > 5.0 ? 1.0 : 0.0) && !(broken && q.x > 3.0)) return mat(2, g, 1.1);
    return vec4(0.0);
  }`,
  16: `
  if (shape == 16) { // a well: a round stone wall, two posts, a shingle roof, a winch
    float rx = hw - 4.0;
    vec2 rim = (q - vec2(0.0, -12.0)) / vec2(rx, 3.0);
    if (length(rim) < 0.72) return vec4(vec3(0.05, 0.09, 0.12), 1.0);
    if (length(rim) < 1.0) return mat(1, g, 1.15);
    if (abs(q.x) < rx && q.y >= -12.0 && q.y < -1.0 + 0.0 * (1.0 - (q.x * q.x) / (rx * rx))) return mat(1, g * vec2(1.5, 2.0), q.x > rx * 0.4 ? 0.7 : 0.95);
    if ((abs(q.x + rx + 1.0) < 1.0 || abs(q.x - rx - 1.0) < 1.0) && q.y < -10.0 && q.y > -size.y + 6.0) return mat(2, g, 0.7);
    if (abs(q.y + 20.0) < 0.8 && abs(q.x) < rx) return mat(2, g, 0.6);
    if (abs(q.x - 2.0) < 0.5 && q.y > -20.0 && q.y < -14.0) return vec4(0.2, 0.18, 0.16, 1.0);
    float rt = -size.y + 1.0;
    if (q.y >= rt && q.y < rt + 6.0 && abs(q.x) < rx + 4.0 - (rt + 6.0 - q.y) * 1.2) {
      if (broken && h3 > 0.5) return vec4(0.0);
      return mat(2, g * vec2(2.0, 1.0), mod(q.y, 2.0) < 1.0 ? 0.75 : 0.95);
    }
    return vec4(0.0);
  }`,
  17: `
  if (shape == 17) { // a bridge: a plank deck on piles with a rail; broken, only the (charred) piles stand
    float dw = hw - 1.0;
    for (int k = 0; k < 4 + ROLL; k++) {
      float x = -dw + 3.0 + float(k) * (2.0 * dw - 6.0) / 3.0;
      float h = broken ? 7.0 + hash(vec2(float(k), seed)) * 9.0 : 12.0;
      if (abs(q.x - x) < 1.6 && q.y < 0.0 && q.y > -h) return mat(2, vec2(g.y, g.x), broken ? 0.32 : 0.7);
    }
    if (broken) return vec4(0.0);
    if (abs(q.x) < dw && q.y > -15.0 && q.y < -11.0) return mat(2, vec2(g.y * 4.0, g.x), q.y < -13.5 ? 1.2 : 0.85);
    if (abs(q.x) < dw && abs(q.y + 21.0) < 0.8) return mat(2, g, 0.8);
    if (abs(q.y + 18.0) < 3.0 && mod(q.x + dw, 10.0) < 1.2 && abs(q.x) < dw) return mat(2, g, 0.7);
    return vec4(0.0);
  }`,
  18: `
  if (shape == 18) { // a ford: flat stones across the water (the stream is the floor's), stakes marking the shallows
    for (int k = 0; k < 6 + ROLL; k++) {
      float x = -hw + 6.0 + float(k) * (size.x - 12.0) / 5.0;
      float y = -size.y * 0.45 + sin(float(k) * 1.7 + seed * 6.0) * 2.5;
      vec2 d = (q - vec2(x, y)) / vec2(4.2, 2.3);
      if (length(d) < 1.0) {
        float wet = 0.5 + 0.5 * sin(uTime * 2.0 + float(k) + q.x * 0.6);
        vec4 m = mat(1, g, d.y < -0.2 ? 1.15 : 0.8);
        tX = vec4(0.30, 0.42, 0.50, step(0.75, wet) * 0.4);
        return m;
      }
    }
    for (int k = 0; k < 2 + ROLL; k++) {
      float x = k == 0 ? -hw + 2.0 : hw - 2.0;
      if (abs(q.x - x) < 1.0 && q.y < -size.y * 0.3 && q.y > -size.y * 0.3 - 13.0) return mat(2, vec2(g.y, g.x), 0.65);
    }
    return vec4(0.0);
  }`,
  19: `
  if (shape == 19) { // a tree: a trunk and a crown (bare when broken)
    if (abs(q.x) < 2.0 - q.y * 0.02 && q.y < 0.0 && q.y > -size.y * 0.55) return mat(2, vec2(g.y, g.x), 0.55);
    vec2 c0 = vec2(0.0, -size.y * 0.62);
    if (broken) {
      if (segD(q, vec2(0.0, -size.y * 0.5), vec2(-8.0, -size.y + 4.0)) < 1.0 || segD(q, vec2(0.0, -size.y * 0.45), vec2(9.0, -size.y + 8.0)) < 1.0) return mat(2, g, 0.5);
      return vec4(0.0);
    }
    float n = fbm(g * 3.0 + seed * 7.0);
    float r = length((q - c0) / vec2(hw - 2.0, size.y * 0.36)) - (n - 0.5) * 0.5;
    if (r < 1.0) {
      vec3 c = mix(vec3(0.12, 0.22, 0.10), vec3(0.30, 0.44, 0.18), floor((1.0 - r + (q.x < 0.0 ? 0.2 : -0.1) + n * 0.4) * 3.0) / 3.0);
      if (burning) c = mix(c, vec3(0.3, 0.12, 0.04), 0.6);
      return vec4(c, 1.0);
    }
    return vec4(0.0);
  }`,
  20: `
  if (shape == 20) { // a wall: a long one is a fence (wood) or a dry-stone wall; a short one the stub of a small building
    if (size.x > 36.0 || cover == 1) {
      if (cover == 2) {
        bool post = mod(q.x + hw, 10.0) < 2.0 && q.y < 0.0 && q.y > -16.0 && abs(q.x) < hw - 1.0;
        bool rail = (abs(q.y + 12.0) < 1.0 || abs(q.y + 6.0) < 1.0) && abs(q.x) < hw - 1.0;
        if (broken && rail && hash(vec2(floor((q.x + hw) / 10.0), q.y < -9.0 ? 1.0 : 2.0) + seed) > 0.45) rail = false;
        if (post || rail) return mat(2, vec2(g.y, g.x), post ? 0.65 : 0.85);
        return vec4(0.0);
      }
      float top = -12.0 + (broken ? -6.0 * step(0.5, hash(vec2(floor(q.x / 6.0), seed))) + 6.0 : 0.0);
      if (abs(q.x) < hw - 1.0 && q.y < 0.0 && q.y > top) return mat(1, g * vec2(1.2, 1.6), q.y < top + 2.0 ? 1.15 : 0.9);
      return vec4(0.0);
    }
    // a stub: two walls and a lintel; broken: jagged, the roof fallen in
    float top = -size.y + 6.0;
    bool body = abs(q.x) < hw - 2.0 && q.y < 0.0 && q.y > top;
    bool door = abs(q.x + 3.0) < 3.0 && q.y > -12.0;
    if (broken && q.y < top + 10.0 + 6.0 * hash(vec2(floor(q.x / 4.0), seed))) body = false;
    if (body && door) return vec4(HOLE, 1.0);
    if (body) return mat(wallM, g, q.x > hw * 0.5 ? 0.7 : 0.95);
    if (!broken && q.y <= top && q.y > top - 5.0 && abs(q.x) < hw - (top - q.y) * 1.5) return mat(2, g * vec2(2.0, 1.0), 0.8);
    if (broken && q.y > -4.0 && q.y < 0.0 && abs(q.x) < hw && h2 > 0.6) return mat(2, g, 0.5);
    return vec4(0.0);
  }`,
  21: `
  if (shape == 21) { // a cart, side on: a box on its one big wheel, the shafts out to the right
    vec2 wc = vec2(-3.0, -6.0);
    float d = length(q - wc);
    if (d < 6.0) {
      float ang = atan(q.y - wc.y, q.x - wc.x);
      bool part = d > 4.6 || d < 1.4 || abs(sin(ang * 3.0)) * d < 0.8;
      if (part) return mat(2, g, d > 4.6 ? 0.5 : 0.65);
      if (q.y > -6.0) return vec4(0.0);
    }
    bool body = q.x > -hw + 2.0 && q.x < hw - 6.0 && q.y > -16.0 && q.y < -6.0;
    if (broken && q.y < -11.0 && q.x > 0.0) body = false;
    if (body) { vec4 m = mat(2, g, q.y < -14.5 ? 1.2 : 0.85); if (mod(q.y, 4.0) < 0.8) tK.y = 0.7; return m; }
    if (segD(q, vec2(hw - 6.0, -9.0), vec2(hw - 1.0, -4.0)) < 0.8) return mat(2, g, 0.7);
    return vec4(0.0);
  }`,
  22: `
  if (shape == 22) { // a rack of spears
    if ((abs(q.x + hw + 3.0) < 1.0 || abs(q.x - hw + 3.0) < 1.0) && q.y < 0.0 && q.y > -16.0) return mat(2, g, 0.7);
    if ((abs(q.y + 14.0) < 0.8 || abs(q.y + 4.0) < 0.8) && abs(q.x) < hw - 2.0) return mat(2, g, 0.85);
    for (int k = 0; k < 4 + ROLL; k++) {
      float x = -hw + 4.5 + float(k) * (size.x - 9.0) / 3.0;
      if (broken && hash(vec2(float(k), seed)) > 0.5) continue;
      if (abs(q.x - x) < 0.6 && q.y < -1.0 && q.y > -size.y + 5.0) return mat(2, vec2(g.y, g.x), 0.9);
      if (abs(q.x - x) < 1.2 - (-size.y + 5.0 - q.y) * 0.3 && q.y <= -size.y + 5.0 && q.y > -size.y + 1.0) return vec4(0.78, 0.80, 0.84, 1.0);
    }
    return vec4(0.0);
  }`,
  23: `
  if (shape == 23) { // an altar: a stone block, a cloth, two candles
    if (abs(q.x) < hw - 4.0 && q.y < 0.0 && q.y > -14.0) {
      if (broken && h3 > 0.6) return vec4(0.0);
      if (abs(q.x) < hw * 0.35 && q.y < -6.0) return vec4(vec3(0.55, 0.16, 0.20) * (q.y < -12.0 ? 1.2 : 1.0), 1.0);
      return mat(1, g, q.y < -12.0 ? 1.25 : 0.85);
    }
    for (int k = 0; k < 2 + ROLL; k++) {
      float x = k == 0 ? -hw + 7.0 : hw - 7.0;
      if (abs(q.x - x) < 0.9 && q.y <= -14.0 && q.y > -19.0) return vec4(0.92, 0.88, 0.78, 1.0);
      vec3 f = k == 0 ? tF0 : tF1;
      if (lit && f.x >= 0.0) { e = f; return vec4(0.0, 0.0, 0.0, 1.0); }
    }
    return vec4(0.0);
  }`,
  24: `
  if (shape == 24) { // a bed: a frame, a blanket, a pillow
    float bw = hw - 1.0;
    if (abs(q.x) < bw && q.y > -9.0 && q.y < -2.0) {
      if (q.x < -bw + 6.0 && q.y < -5.0) return vec4(0.86, 0.84, 0.78, 1.0);
      if (broken && h3 > 0.65) return vec4(0.0);
      if (q.x > -bw + 6.0 && q.y < -4.0) return vec4(vec3(0.48, 0.24, 0.20) * (0.85 + 0.15 * hash(floor(a / 2.0))), 1.0);
      return mat(2, g, 0.8);
    }
    if (q.y >= -2.0 && q.y < 0.0 && (abs(q.x + bw - 1.0) < 1.0 || abs(q.x - bw + 1.0) < 1.0)) return mat(2, g, 0.6);
    return vec4(0.0);
  }`,
};

const blockOf = (code: number) => (code === 4 || code === 5 ? 3 : code);

/** drawShape for the shapes `codes` (every code when null): the shapes' drawings in their order; any other shape draws
 * nothing, as before for an unknown code. h2, h3: the caller's, once. */
export function drawShapeGlsl(codes: readonly number[] | null): string {
  const keys = Object.keys(SHAPE_BLOCKS).map(Number).filter((code) => !codes || codes.some((row) => blockOf(row) === code));
  return `// h2, h3: h2 and h3, which many shapes read (the caller's, once)
vec4 drawShape(int shape, int state, float seed, vec2 a, vec2 size, vec2 g, float h2, float h3, out vec3 e) {
  e = vec3(0.0);
  bool lit = state == 3, unlit = state == 4, burning = state == 5, broken = state == 6, open = state == 1, closed = state == 2;
  vec2 q = a - vec2(size.x * 0.5, size.y);
  float hw = size.x * 0.5;
  int cover = uMat[1], wallM = uMat[3];
  bool inside = uLayout == 0;
  if (burning && tF0.x >= 0.0 && h2 > 0.25) { e = tF0; return vec4(0.0, 0.0, 0.0, 1.0); }

${keys.map((code) => SHAPE_BLOCKS[code].slice(1)).join("\n")}
  return vec4(0.0);
}
`;
}

/** flamesAt for one pass: `own` — the props' own drawing (drawn false: fire on an object or a feature); else the
 * shapes `codes` (every code when null): a burning thing's flame and the lit shapes' own (a hearth, a wheel's candles, a
 * brazier or a campfire, a table's candle, an altar's two). The flames of one pixel of a thing, before it is drawn: tF0
 * and tF1 (x < 0: none). At most two can matter — a burning thing's flame and a burning hearth's own fire; a lit
 * altar's two candles — so a loop of two, which the compiler keeps as one body. The branches, and their order, are
 * SHADER_DIET_1's; a family's pass has only those its things can take. */
export function flamesGlsl(own: boolean, codes: readonly number[] | null = null): string {
  const has = (code: number) => !codes || codes.includes(code);
  const lit = [
    has(9) ? "if (shape == 9 && (lit || burning)) { float ow = hw * 0.55, oh = size.y * 0.42; l = flameL(q, vec2(0.0, -1.0), ow * 1.4, oh * 0.85); s = 1.1; }" : "",
    has(2) ? "if (lit && shape == 2 && uLayout == 0) { vec2 c = wheelCandle(q, size); l = flameL(q, vec2(c.x, c.y - 3.0), 3.0, 5.0); s = 1.0; }" : "",
    has(8) ? `if (lit && shape == 8) {
        bool brazier = uLayout == 0 || uLayout == 1 || uMat[0] == 1;
        l = brazier ? flameL(q, vec2(0.0, -size.y * 0.42), 10.0, size.y * 0.5) : flameL(q, vec2(0.0, -3.0), 9.0, size.y * 0.7); s = 1.0;
      }` : "",
    has(10) ? "if (lit && shape == 10) { l = flameL(q, vec2(-2.0, -10.0 - 6.0), 3.0, 5.0); s = 1.0; }" : "",
    has(23) ? "if (lit && shape == 23) { l = flameL(q, vec2(-hw + 7.0, -19.0), 3.0, 5.0); s = 1.0; }" : "",
  ].filter(Boolean);
  const branches = own ? `    if (j == 0 && type == 4 && burning) { l = vec2(a.x / 16.0, a.y / 16.0 + 0.15); s = 1.2; fire = true; }
    else if (j == 0 && type != 0 && type != 1 && type != 2 && type != 3 && type != 4 && type != 6) {
      if (lit) { l = vec2((q.x / (size.x * 0.4)) + 0.5, (q.y + size.y) / (size.y * 0.5)); s = 1.0; fire = true; }
      if (burning) { l = vec2(q.x / (size.x * 0.9) + 0.5, (q.y + size.y) / size.y); s = 1.3; fire = true; }
    }` : [
    "    if (burning && j == 0) { l = flameL(q, vec2(0.0, 0.0), size.x * 0.9, size.y * 0.8); s = 1.3; }",
    lit.length ? `    else if ((burning && j == 1) || (!burning && j == 0)) { // the thing's own flame (a hearth's when it burns too)
      ${lit.join("\n      else ")}
    }` : "",
    has(23) ? "    else if (lit && shape == 23) { l = flameL(q, vec2(hw - 7.0, -19.0), 3.0, 5.0); s = 1.0; } // the altar's second candle" : "",
  ].filter(Boolean).join("\n");
  return `void flamesAt(int type, int shape, int state, vec2 a, vec2 size) {
  bool lit = state == 3, burning = state == 5;
  vec2 q = a - vec2(size.x * 0.5, size.y);
  float hw = size.x * 0.5;
  tF0 = vec3(-1.0); tF1 = vec3(-1.0);
  for (int j = 0; j < 2 + ROLL; j++) {
    vec2 l = vec2(0.0); float s = -1.0; bool fire = false;
${branches}
    if (s < 0.0) continue;
    vec3 f = flameOf(l, s, fire);
    if (j == 0) tF0 = f; else tF1 = f;
  }
}
`;
}
