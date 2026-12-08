// EFFECTS_1 Part 2: the elements as formulas — one GLSL source shared by the battle map (drawn from above, in cells)
// and the room (drawn at eye level, in screen units scaled by depth), so a fireball is the same fireball in both views.
// No sprite, no file: every pixel of a flame, a frost, a bolt is computed from where it is, the time since the effect
// began and a seed. A burst is given in units of its own radius (|q| = 1 at its edge; y grows downward, so flames
// rise toward −y); its colour comes back premultiplied (rgb already × alpha). Needs NOISE (hash, noise, fbm).
import { EFFECT_ELEMENTS, EFFECT_KINDS, type EffectElement, type EffectKind } from "../live2d/engine/effects.ts";

/** The shader's number for an element and a kind: its place in the record's own lists. */
export const ELEMENT_CODE = Object.fromEntries(EFFECT_ELEMENTS.map((row, i) => [row, i])) as Record<EffectElement, number>;
export const KIND_CODE = Object.fromEntries(EFFECT_KINDS.map((row, i) => [row, i])) as Record<EffectKind, number>;
/** The moment a still (reduced motion) shows of each element's burst, in seconds: its fullest frame. */
export const PEAK_SECONDS: Record<EffectElement, number> = { fire: 0.3, cold: 0.6, lightning: 0.06, acid: 0.35, force: 0.25, radiant: 0.4, necrotic: 0.45, poison: 0.6, thunder: 0.15, steel: 0.08, none: 0.15 };
/** The colour each element lights its surroundings with (RGB 0..1) — also the shader's FX_LIGHT table. */
export const LIGHT_COLOR: Record<EffectElement, [number, number, number]> = {
  fire: [1, 0.58, 0.22], cold: [0.6, 0.8, 1], lightning: [0.75, 0.85, 1], acid: [0.6, 1, 0.3], force: [0.8, 0.75, 1], radiant: [1, 0.9, 0.6],
  necrotic: [0.5, 0.3, 0.6], poison: [0.7, 0.9, 0.3], thunder: [0.85, 0.9, 1], steel: [1, 0.95, 0.85], none: [1, 1, 1],
};
const vec3 = (rgb: [number, number, number]) => `vec3(${rgb.map((v) => v.toFixed(3)).join(", ")})`;

export const EFFECTS_GLSL = `
const float FX_PI = 3.14159265;
// SHADER_DIET_1: the colours as a table (a chain of ifs was a copy of every colour at each call site on Direct3D 11)
const vec3 FX_LIGHT[${EFFECT_ELEMENTS.length}] = vec3[${EFFECT_ELEMENTS.length}](${EFFECT_ELEMENTS.map((row) => vec3(LIGHT_COLOR[row])).join(", ")});
vec3 fxLightColor(int el) { return el >= 0 && el < ${EFFECT_ELEMENTS.length} ? FX_LIGHT[el] : vec3(1.0); }
float fxPeak(int el) {
${EFFECT_ELEMENTS.map((row, i) => `  if (el == ${i}) return ${PEAK_SECONDS[row].toFixed(3)};`).join("\n")}
  return 0.2;
}
/** Over: a premultiplied colour b laid over a. */
vec4 fxOver(vec4 a, vec4 b) { return vec4(b.rgb + a.rgb * (1.0 - b.a), b.a + a.a * (1.0 - b.a)); }
/** The pixel-art ramp of heat: deep red, orange, yellow-white. */
vec3 fxHeat(float h) { return h > 0.66 ? vec3(1.0, 0.92, 0.55) : h > 0.33 ? vec3(1.0, 0.55, 0.12) : vec3(0.82, 0.2, 0.05); }

/** A burst of an element at q (in its radius), t seconds after it began, lasting D; s strength 1..3; premultiplied. */
vec4 fxBurst(int el, vec2 q, float t, float D, float s, float seed) {
  float r = length(q), a = atan(q.y, q.x);
  if (r > 1.6) return vec4(0.0);
  float u = clamp(t / max(D, 0.01), 0.0, 1.0);
  // SHADER_DIET_1: the burst's noise, once (the Direct3D 11 compiler inlines every call): fire's flame and its smoke,
  // the frost, the acid's rim, the wisps, the cloud — fbm's three octaves for each of two fields (2 + ROLL, see glsl.ts
  // NOISE). SHADER_DIET_2: and lightning's two octaves of jag — one noise in one octave loop: step i is field i / 3's
  // octave i % 3 (fbm's own sum, in its order), or for lightning (no field) its jag's octave i
  float n1 = 0.0, n2 = 0.0, jag = 0.0, kj = floor(t * 40.0), fa = 0.0, fv = 0.0;
  vec2 fp = vec2(0.0);
  bool field = el == 0 || el == 1 || el == 3 || el == 6 || el == 7;
  for (int i = 0; i < 6 + ROLL; i++) {
    int j = i / 3, o = i - j * 3;
    if (field ? j == 1 && el != 0 : el != 2 || i > 1) continue;
    if (o == 0) {
      fv = 0.0; fa = 0.5;
      fp = el == 0 ? (j == 0 ? q * 2.6 + vec2(seed * 7.0, t * 2.4) : q * 1.9 + vec2(seed * 3.0, t * 0.9)) : el == 1 ? q * 5.0 + seed * 9.0
        : el == 3 ? vec2(a * 2.0, seed) : el == 6 ? vec2(a * 1.6 + r * 3.0 - t * 2.0, r * 2.5 - t * 1.2) + seed : q * 2.2 + vec2(seed * 4.0, -t * 0.4);
    }
    float v = noise(field ? fp : i == 0 ? vec2(q.y * 2.5, seed * 13.0 + kj) : vec2(q.y * 7.0, seed * 5.0 + kj));
    if (!field) { jag += (v - 0.5) * (i == 0 ? 0.9 : 0.3); continue; }
    fv += fa * v; fp *= 2.03; fa *= 0.5;
    if (o == 2) { if (j == 0) n1 = fv; else n2 = fv; }
  }
  // cold's sparkle (two hashes) and acid's bubbles (three): one hash in a loop of three, the same cells
  vec2 hc = floor(el == 1 ? q * 9.0 : q * 4.0 + vec2(0.0, t * 1.5));
  vec3 hb = vec3(0.0);
  for (int j = 0; j < 3 + ROLL; j++) {
    if ((el != 1 && el != 3) || (el == 1 && j == 2)) continue;
    hb[j] = hash(j == 0 ? hc + seed : j == 1 ? hc : hc + 3.7);
  }
  if (el == 0) { // fire: a ball that opens fast, ragged flames that rise and die down, smoke that lingers and drifts up
    float grow = smoothstep(0.0, 0.18, t), energy = 1.0 - smoothstep(0.25, D * 0.72, t);
    float n = n1;
    float heat = clamp((mix(0.3, 1.0, grow) - r + (n - 0.5) * 0.75 - max(0.0, -q.y) * 0.15) * 2.6, 0.0, 1.0) * energy;
    vec4 flame = vec4(fxHeat(heat + 0.2 * (1.0 - grow)), 1.0) * smoothstep(0.02, 0.1, heat);
    float sm = smoothstep(0.35, 0.9, t) * (1.0 - smoothstep(D * 0.55, D, t));
    vec2 sq = q + vec2(0.0, t * 0.3);
    float smoke = sm * smoothstep(0.42, 0.7, n2) * (1.0 - smoothstep(0.55, 1.25, length(sq)));
    return fxOver(vec4(vec3(0.15, 0.14, 0.13) * smoke * 0.8, smoke * 0.8), flame);
  }
  if (el == 1) { // cold: frost crystals in six spikes, pale and sparkling, lingering, then gone
    float env = smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(D * 0.55, D, t));
    float spikes = pow(abs(cos(a * 3.0 + seed * 6.283)), 10.0);
    float crystal = (1.0 - smoothstep(0.25, 1.0, r)) + spikes * (1.0 - smoothstep(0.3, 1.1, r)) * 0.9;
    float frost = n1;
    float cov = smoothstep(0.35, 0.55, crystal * (0.55 + 0.7 * frost)) * env;
    vec3 col = mix(vec3(0.5, 0.74, 0.95), vec3(0.94, 0.98, 1.0), clamp(spikes + (1.0 - r) * 0.5, 0.0, 1.0));
    if (hb.x > 0.95 && sin(t * 14.0 + hb.y * 30.0) > 0.4) col = vec3(1.0);
    return vec4(col, 1.0) * cov * 0.9;
  }
  if (el == 2) { // lightning: a jagged bolt from above to the target, and a white flash — a fifth of a second
    float env = 1.0 - u;
    float bolt = 0.0;
    if (q.y < 0.1 && q.y > -4.0) {
      float x = jag; // two octaves of jag, in the burst's octave loop above
      x *= smoothstep(0.1, -0.4, q.y);
      float d = abs(q.x - x);
      bolt = smoothstep(0.08, 0.02, d) + exp(-d * 9.0) * 0.5;
    }
    float flash = (1.0 - smoothstep(0.0, 1.0, r)) * 0.85;
    float cov = clamp(max(bolt, flash), 0.0, 1.0) * env;
    return vec4(mix(vec3(0.7, 0.8, 1.0), vec3(1.0), bolt), 1.0) * cov;
  }
  if (el == 3) { // acid: a green splash, bubbling and popping, eating away
    float env = smoothstep(0.0, 0.1, t) * (1.0 - smoothstep(D * 0.5, D, t));
    float edge = 0.75 + (n1 - 0.5) * 0.5;
    float pool = 1.0 - smoothstep(edge - 0.08, edge, r);
    vec2 bq = q * 4.0 + vec2(0.0, t * 1.5); vec2 id = floor(bq); vec2 f = fract(bq) - 0.5;
    float br = hb.x * 0.35 * (0.5 + 0.5 * sin(t * 6.0 + hb.y * 20.0));
    float bubble = (1.0 - smoothstep(br - 0.06, br, length(f))) * step(0.5, hb.z) * pool;
    vec3 col = mix(vec3(0.22, 0.48, 0.06), vec3(0.62, 0.95, 0.2), bubble + 0.3 * (1.0 - r));
    return vec4(col, 1.0) * max(pool * 0.8, bubble) * env;
  }
  if (el == 4) { // force: a pale ring that opens and fades
    float R = 0.15 + 0.9 * sqrt(u);
    float ring = 1.0 - smoothstep(0.03, 0.14, abs(r - R));
    float fill = (1.0 - smoothstep(0.0, R, r)) * 0.25;
    return vec4(vec3(0.84, 0.8, 1.0), 1.0) * clamp(ring + fill, 0.0, 1.0) * (1.0 - u);
  }
  if (el == 5) { // radiant: a gold core and turning rays
    float env = sin(FX_PI * u);
    float rays = pow(abs(cos(a * 4.0 + t * 1.5 + seed)), 14.0) * (1.0 - smoothstep(0.2, 1.2, r));
    float core = 1.0 - smoothstep(0.1, 0.6, r);
    vec3 col = mix(vec3(1.0, 0.82, 0.38), vec3(1.0, 0.98, 0.85), core);
    return vec4(col, 1.0) * clamp(core + rays, 0.0, 1.0) * env;
  }
  if (el == 6) { // necrotic: dark violet wisps that wind inward
    float env = sin(FX_PI * u);
    float wisps = smoothstep(0.5, 0.78, n1);
    float inside = 1.0 - smoothstep(mix(1.0, 0.45, u), mix(1.1, 0.55, u), r);
    vec3 col = mix(vec3(0.08, 0.02, 0.1), vec3(0.45, 0.14, 0.55), wisps);
    return vec4(col, 1.0) * clamp(wisps * 0.9 + (1.0 - smoothstep(0.0, 0.5, r)) * 0.5, 0.0, 1.0) * inside * env;
  }
  if (el == 7) { // poison: a sickly cloud, slow to clear
    float env = smoothstep(0.0, 0.3, t) * (1.0 - smoothstep(D * 0.5, D, t));
    float puff = smoothstep(0.38, 0.62, n1) * (1.0 - smoothstep(0.6, 1.15, r));
    return vec4(mix(vec3(0.38, 0.55, 0.12), vec3(0.72, 0.85, 0.3), puff), 1.0) * puff * 0.7 * env;
  }
  if (el == 8) { // thunder: two pale shock rings, gone in half a second
    float R = 1.15 * u, ring = (1.0 - smoothstep(0.02, 0.1, abs(r - R))) + (1.0 - smoothstep(0.02, 0.08, abs(r - R + 0.32))) * 0.6;
    return vec4(vec3(0.9, 0.93, 1.0), 1.0) * clamp(ring, 0.0, 1.0) * (1.0 - u) * 0.9;
  }
  if (el == 9) { // steel: a slash of light across the target, and sparks
    float ang = seed * 6.283;
    vec2 dir = vec2(cos(ang), sin(ang));
    float len = 0.75 * smoothstep(0.0, 0.08, t);
    float along = dot(q, dir), across = abs(q.x * dir.y - q.y * dir.x);
    float slash = (1.0 - smoothstep(0.03, 0.09, across)) * (1.0 - smoothstep(len - 0.1, len, abs(along)));
    float sparks = 0.0;
    for (int i = 0; i < 4 + ROLL; i++) {
      float sa = ang + 1.3 + float(i) * 1.7 + hash(vec2(seed, float(i))) * 0.8;
      vec2 sp = vec2(cos(sa), sin(sa)) * (0.15 + u * 0.9);
      sparks += 1.0 - smoothstep(0.03, 0.07, length(q - sp));
    }
    return vec4(vec3(1.0, 0.96, 0.82), 1.0) * clamp(slash + sparks, 0.0, 1.0) * (1.0 - u);
  }
  // none: a pale puff
  float R = 0.3 + 0.6 * u;
  return vec4(vec3(0.85, 0.82, 0.76), 1.0) * (1.0 - smoothstep(0.04, 0.16, abs(r - R))) * (1.0 - u) * 0.7;
}

/** How much light a burst throws (0..~1.3; necrotic darkens, below 0), t seconds in, of D. */
float fxLight(int el, float t, float D, float s) {
  float u = clamp(t / max(D, 0.01), 0.0, 1.0), k = 0.7 + 0.15 * s;
  if (el == 0) return k * (t < 0.15 ? 1.25 : 1.25 * exp(-(t - 0.15) * 1.6)) * (1.0 - smoothstep(D * 0.75, D, t)) * (0.9 + 0.1 * sin(t * 37.0));
  if (el == 2) return 1.35 * (1.0 - u);
  if (el == 5) return 0.8 * sin(FX_PI * u);
  if (el == 4) return 0.4 * (1.0 - u);
  if (el == 1) return 0.28 * smoothstep(0.0, 0.15, t) * (1.0 - u);
  if (el == 3) return 0.22 * (1.0 - u);
  if (el == 6) return -0.4 * sin(FX_PI * u);
  if (el == 7) return 0.12 * (1.0 - u);
  if (el == 8) return 0.35 * (1.0 - u);
  if (el == 9) return 0.3 * (1.0 - u);
  return 0.0;
}

// a missile's mote, by element (fire … poison; the rest pale)
const vec3 FX_MOTE[8] = vec3[8](vec3(1.0, 0.6, 0.18), vec3(0.7, 0.88, 1.0), vec3(0.85, 0.9, 1.0), vec3(0.55, 0.95, 0.25),
  vec3(0.82, 0.74, 1.0), vec3(1.0, 0.9, 0.55), vec3(0.45, 0.15, 0.55), vec3(0.62, 0.82, 0.25));
/** A missile in flight: its head at h, flying along dir (unit), with a trail behind it of length trail; size its head's
 * radius; p, h in the same units. Steel is an arrow (a shaft, a bright tip); the rest are lit motes with a trail. */
vec4 fxProjectile(int el, vec2 p, vec2 h, vec2 dir, float trail, float size, float t, float seed) {
  vec2 d = p - h;
  float behind = -dot(d, dir), across = abs(d.x * dir.y - d.y * dir.x);
  if (el == 9) {
    float shaft = (1.0 - step(size * 0.22, across)) * step(-size * 0.4, behind) * (1.0 - step(size * 5.0, behind));
    float tip = 1.0 - smoothstep(size * 0.35, size * 0.6, length(d));
    float fletch = (1.0 - step(size * 0.55, across)) * step(size * 4.0, behind) * (1.0 - step(size * 5.0, behind));
    float streak = (1.0 - smoothstep(0.0, size * 0.25, across)) * step(size * 5.0, behind) * (1.0 - smoothstep(size * 5.0, trail, behind)) * 0.35;
    vec4 o = vec4(vec3(0.95, 0.92, 0.8), 1.0) * streak;
    o = fxOver(o, vec4(vec3(0.38, 0.25, 0.13), 1.0) * shaft);
    o = fxOver(o, vec4(vec3(0.82, 0.8, 0.76), 1.0) * fletch);
    return fxOver(o, vec4(vec3(1.0, 0.97, 0.85), 1.0) * tip);
  }
  vec3 col = el >= 0 && el < 8 ? FX_MOTE[el] : vec3(0.9, 0.9, 0.9);
  float r = length(d) / size;
  float core = 1.0 - smoothstep(0.35, 0.75, r);
  float halo = exp(-r * 1.7) * 0.75;
  float tail = 0.0;
  if (behind > 0.0 && behind < trail) {
    float k = 1.0 - behind / trail, w = size * (0.25 + 0.6 * k);
    // fire's trail wavers by an fbm, lightning's by one noise: the same octave loop for both (one noise in the program)
    float v = 0.0, a = el == 0 ? 0.5 : 1.0;
    vec2 np = el == 0 ? vec2(behind * 6.0 - t * 8.0, seed) : vec2(behind * 9.0, seed + floor(t * 30.0));
    for (int i = 0; i < 3 + ROLL; i++) { if (el != 0 && (el != 2 || i > 0)) continue; v += a * noise(np); np *= 2.03; a *= 0.5; }
    float jag = el == 0 ? (v - 0.5) * size * 0.8 : el == 2 ? (v - 0.5) * size * 1.4 : 0.0;
    tail = (1.0 - smoothstep(w * 0.4, w, abs(d.x * dir.y - d.y * dir.x + jag))) * k * 0.85;
  }
  vec4 o = vec4(col, 1.0) * clamp(max(tail, halo), 0.0, 1.0);
  return fxOver(o, vec4(mix(col, vec3(1.0), 0.6), 1.0) * core);
}

/** A ring pulse round a figure (a heal, a blessing): r its distance from the figure's centre in the ring's own units
 * (1 = the ring at rest), p 0..1 through the pulse. */
vec4 fxRing(int el, float r, float p) {
  float R = 0.85 + 0.55 * p;
  float ring = 1.0 - smoothstep(0.04, 0.16, abs(r - R));
  float inner = (1.0 - smoothstep(0.0, R, r)) * 0.18;
  vec3 col = el == 5 ? vec3(1.0, 0.9, 0.5) : el == 4 ? vec3(0.8, 0.78, 1.0) : mix(fxLightColor(el), vec3(1.0), 0.3);
  return vec4(col, 1.0) * clamp(ring + inner, 0.0, 1.0) * sin(FX_PI * clamp(p, 0.0, 1.0));
}
`;
