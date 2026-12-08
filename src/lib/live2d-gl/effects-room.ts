// EFFECTS_1 Part 3: the same effect records drawn in the room — the scene at eye level (the painting of the place with
// our light over it), the people as figures at their points of the sheet, the effects between them in the room's
// perspective: a missile tweened from the caster's chest to the target's, smaller toward the back wall; a burst at the
// target; an area's template laid on the floor (the grid's own cells, projected) and its burst above it; the lunge, the
// glow, the fall on the figures. The painting is never repainted by an effect. The light of a burst is laid over the
// whole picture as a colour-dodge layer — what is lit brightens, what is dark stays dark — so a fireball lights the
// counter and the faces; the scene renderer itself (3C's) is not touched. Its own canvas, its own WebGL2 context, over
// the scene's; transparent where nothing is drawn.
import type { MarkGlyph } from "../live2d/engine/effects.ts";
import { areaCells, effectPhase, effectsBegun, moveAt, pendingEffects, scheduleEffects, TEMPLATE_SECONDS, type EffectCell, type EffectEnd, type EffectPhase, type EngineEffect } from "../live2d/engine/effects.ts";
import { EFFECTS_GLSL, ELEMENT_CODE, KIND_CODE, LIGHT_COLOR, PEAK_SECONDS } from "./effects-glsl.ts";
import { FIGURE2_GLSL } from "./figures-2x.ts";
import { weaponCode } from "./figures.ts";
import { figure2Rolled, NOISE, STATE_READ, STATE_UNIFORMS, STATE_WRITE } from "./glsl.ts";
import type { LinkState } from "./link-guard.ts";
import { bindStates, chainPlan, linkPasses, STATE_SAMPLERS, STATE_UNIT, stateInputs, stateTargets, uniformSetter, type PassSpec, type UniformValue } from "./passes.ts";

// --- the floor: the grid laid into the room --------------------------------------------------------------------------
/** How the battle grid lies on the room's floor: the grid's far edge at `back` and its near edge at `front` (fractions of
 * the picture's height), as wide as `backWidth` and `frontWidth` of the picture there, centred. A perspective of the
 * plainest kind — enough for one painting whose floor it was fitted to; a scene's true top-down projection is VIEWS_1's. */
export type FloorProjection = { cols: number; rows: number; feetPerCell: number; back: number; front: number; backWidth: number; frontWidth: number };
/** A point of the grid (cells, continuous; a cell's centre is x + 0.5) on the picture (0..1 of its width and height). */
export function roomPoint(p: FloorProjection, gx: number, gy: number): { x: number; y: number } {
  const d = gy / p.rows, w = p.backWidth + (p.frontWidth - p.backWidth) * d;
  return { x: 0.5 + (gx / p.cols - 0.5) * w, y: p.back + (p.front - p.back) * d };
}
/** The grid point under a point of the picture's floor (the inverse of roomPoint). */
export function floorPoint(p: FloorProjection, x: number, y: number): { gx: number; gy: number } {
  const d = (y - p.back) / (p.front - p.back), w = p.backWidth + (p.frontWidth - p.backWidth) * d;
  return { gx: ((x - 0.5) / w + 0.5) * p.cols, gy: d * p.rows };
}
/** How far toward the viewer a floor point is: 0 at the back of the grid, 1 at its front. */
export const depthOf = (p: FloorProjection, y: number) => Math.max(0, Math.min(1, (y - p.back) / (p.front - p.back)));
/** A standing figure's height, in picture heights: 0.11 at the back of the grid, 0.21 at its front. */
export const figureHeight = (p: FloorProjection, y: number) => 0.11 + 0.1 * depthOf(p, y);

// --- the people and the frame -----------------------------------------------------------------------------------------
/** A person in the room: their record (`ref`, as the effects name them), where they stand (the sheet's point, 0..1 of the
 * picture), their cell on the grid (for a walk), and what the battle's records say of them. */
export type RoomPerson = { ref: string | null; name: string; initials: string; side: "party" | "foe" | "other"; role: string | null; x: number; y: number; cell: EffectCell | null;
  hero: boolean; active: boolean; down: boolean; marks: MarkGlyph[];
  /** MERGE_PLAY_2B: the scene draws this person's figure itself (3C's figure at the sheet's point); the room layer draws
   * only the effects at that point and the rings — not the body. */
  sceneFigure?: boolean };
export type RoomFigure = { ref: string | null; x: number; y: number; h: number; side: number; weapon: number; seed: number; hero: boolean; active: boolean; down: boolean; fall: number; glow: number; glowElement: number; dx: number; dy: number;
  sceneFigure: boolean };
/** `depth`: the floor point (its y on the picture) the effect stands at — it is drawn in front of the people behind it
 * and behind the people in front of it. */
export type RoomFx = { kind: number; element: number; from: [number, number]; to: [number, number]; sizeFrom: number; sizeTo: number; radius: number; t: number; duration: number; strength: number; slot: number; progress: number; seed: number; missed: boolean; depth: number };
export type RoomLight = { x: number; y: number; radius: number; color: [number, number, number]; amount: number };
export type RoomFrame = { figures: RoomFigure[]; fx: RoomFx[]; slots: EffectCell[][]; lights: RoomLight[]; waitingMarks: string[]; /** people walking now, by ref */ walking: string[] };
export const ROOM_MAX_FIGURES = 16, ROOM_MAX_FX = 8, ROOM_MAX_AREAS = 6;
const seedOf = (text: string) => { let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
const SIDE = { party: 0, foe: 1, other: 2 } as const;

/** How much light a burst throws at t of D (the GLSL fxLight, for the light layer drawn by the page). */
export function lightAmount(element: keyof typeof ELEMENT_CODE, t: number, D: number, s: number): number {
  const u = Math.max(0, Math.min(1, t / Math.max(D, 0.01))), k = 0.7 + 0.15 * s, sin = Math.sin(Math.PI * u);
  switch (element) {
    case "fire": return k * (t < 0.15 ? 1.25 : 1.25 * Math.exp(-(t - 0.15) * 1.6)) * (1 - smooth(D * 0.75, D, t)) * (0.9 + 0.1 * Math.sin(t * 37));
    case "lightning": return 1.35 * (1 - u);
    case "radiant": return 0.8 * sin;
    case "force": return 0.4 * (1 - u);
    case "cold": return 0.28 * smooth(0, 0.15, t) * (1 - u);
    case "acid": return 0.22 * (1 - u);
    case "necrotic": return -0.4 * sin;
    case "poison": return 0.12 * (1 - u);
    case "thunder": return 0.35 * (1 - u);
    case "steel": return 0.3 * (1 - u);
    default: return 0;
  }
}
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** What the effects playing now do in the room: the figures (walked, lunging, falling, ringed), the effects with their
 * points and sizes on the picture, the area cells laid on the floor, the lights. Pure: a test reads what is drawn. */
export function roomFrame(people: readonly RoomPerson[], phases: readonly { effect: EngineEffect; phase: EffectPhase }[], proj: FloorProjection, aspect: number): RoomFrame {
  const figures: RoomFigure[] = people.map((row) => ({ ref: row.ref, x: row.x, y: row.y, h: figureHeight(proj, row.y), side: SIDE[row.side], weapon: weaponCode(row.role), seed: seedOf(row.name),
    hero: row.hero, active: row.active, down: row.down, fall: -1, glow: -1, glowElement: 0, dx: 0, dy: 0, sceneFigure: !!row.sceneFigure }));
  const byRef = (ref: string) => { const i = people.findIndex((row) => row.ref === ref); return i < 0 ? null : figures[i]; };
  const waitingMarks: string[] = [], walking: string[] = [];
  const cellPoint = (cell: EffectCell) => roomPoint(proj, cell[0] + 0.5, cell[1] + 0.5);
  // the walks: a person walking (or about to) is where the walk has them
  for (const { effect, phase } of phases) {
    if (effect.kind !== "move" || !effect.from || !("cell" in effect.from) || !("cell" in effect.to)) continue;
    const to = effect.to.cell;
    const i = people.findIndex((row) => row.cell && row.cell[0] === to[0] && row.cell[1] === to[1]);
    if (i < 0) continue;
    // MERGE_PLAY_2B: through TWO_HANDS_1's walk (the path's cells laid on the floor); the last stretch ends at the
    // person's own point, wherever the sheet stands them
    const k = phase.state === "waiting" ? 0 : phase.progress, e = k * k * (3 - 2 * k), [wx, wy] = moveAt(effect, k), end = cellPoint(to);
    const p = roomPoint(proj, wx + 0.5, wy + 0.5);
    figures[i].x = p.x + (people[i].x - end.x) * e; figures[i].y = p.y + (people[i].y - end.y) * e; figures[i].h = figureHeight(proj, figures[i].y);
    if (k < 1 && people[i].ref) walking.push(people[i].ref!);
  }
  // a person's chest, or a cell's floor point (with the height a figure would have there)
  const pointOf = (end: EffectEnd | null): { x: number; y: number; feet: number; h: number; figure: RoomFigure | null; cell: EffectCell | null } | null => {
    if (!end) return null;
    if ("cell" in end) { const p = cellPoint(end.cell); return { ...p, feet: p.y, h: figureHeight(proj, p.y), figure: null, cell: end.cell }; }
    const figure = byRef(end.entity);
    if (!figure) return null;
    const person = people[figures.indexOf(figure)];
    return { x: figure.x, y: figure.y - (figure.down ? 0.08 : 0.55) * figure.h, feet: figure.y, h: figure.h, figure, cell: person.cell };
  };
  const fx: RoomFx[] = [], slots: EffectCell[][] = [], lights: RoomLight[] = [];
  for (const { effect, phase } of phases) {
    const to = pointOf(effect.to), from = pointOf(effect.from) ?? to;
    if (!to || !from) continue;
    if (effect.kind === "mark") { if (phase.state === "waiting" && to.figure?.ref && effect.mark) waitingMarks.push(`${to.figure.ref}:${effect.mark}`); continue; }
    if (effect.kind === "fall") { if (to.figure) to.figure.fall = phase.state === "waiting" ? 0 : phase.still || phase.progress >= 1 ? -1 : phase.progress; continue; }
    if (phase.state !== "playing" || effect.kind === "move") continue;
    if (effect.kind === "lunge") {
      if (!from.figure || phase.still) continue;
      const dx = (to.x - from.x) * aspect, dy = to.y - from.y, len = Math.hypot(dx, dy) || 1, push = Math.sin(Math.PI * phase.progress) * 0.35 * from.figure.h;
      from.figure.dx += (dx / len) * push / aspect; from.figure.dy += (dy / len) * push;
      continue;
    }
    if (effect.kind === "glow") { if (to.figure) { to.figure.glow = phase.still ? 0.5 : phase.progress; to.figure.glowElement = ELEMENT_CODE[effect.element]; } continue; }
    if (effect.kind === "projectile" && phase.still) continue;
    if (fx.length >= ROOM_MAX_FX) continue;
    const t = phase.still ? (effect.kind === "area" ? TEMPLATE_SECONDS + PEAK_SECONDS[effect.element] : PEAK_SECONDS[effect.element]) : phase.t;
    let slot = -1, centre: [number, number] = [to.x, to.y - (to.figure ? 0 : 0.35 * to.h)], radius = (0.34 + 0.1 * effect.strength) * to.h, depth = to.feet + 0.001;
    if (effect.kind === "area" && effect.area && slots.length < ROOM_MAX_AREAS) {
      const target = to.cell ?? null, origin = from.cell ?? null;
      const cells = target ? areaCells(effect.area, effect.area.origin === "self" ? origin : null, target, { cols: proj.cols, rows: proj.rows, feetPerCell: proj.feetPerCell }) : [];
      if (cells.length) {
        slot = slots.length; slots.push(cells);
        const cx = cells.reduce((sum, [x]) => sum + x + 0.5, 0) / cells.length, cy = cells.reduce((sum, [, y]) => sum + y + 0.5, 0) / cells.length;
        const reach = Math.max(...cells.map(([x, y]) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy))) + 0.5;
        const floor = roomPoint(proj, cx, cy), w = proj.backWidth + (proj.frontWidth - proj.backWidth) * (cy / proj.rows);
        radius = (reach * w / proj.cols) * aspect;
        centre = [floor.x, floor.y - radius * 0.2];
        // it engulfs the people inside it (up to a cell in front of its middle), not those standing before it
        depth = roomPoint(proj, cx, cy + 1.2).y;
      }
    }
    const kind = KIND_CODE[effect.kind], element = ELEMENT_CODE[effect.element];
    const progress = phase.still ? 1 : phase.progress;
    if (effect.kind === "projectile") depth = from.feet + (to.feet - from.feet) * progress + 0.001;
    fx.push({ kind, element, from: [from.x, from.y], to: effect.kind === "projectile" ? [to.x, to.y] : centre, sizeFrom: from.h, sizeTo: to.h, radius, t, duration: effect.duration ?? 1,
      strength: effect.strength, slot, progress, seed: seedOf(effect.id), missed: effect.result === "miss", depth });
    // the light it throws, for the layer over the picture
    const amount = effect.kind === "projectile" ? (effect.element === "steel" || effect.element === "none" ? 0 : 0.45)
      : lightAmount(effect.element, effect.kind === "area" ? Math.max(0, t - TEMPLATE_SECONDS * 0.5) : t, (effect.duration ?? 1) - (effect.kind === "area" ? TEMPLATE_SECONDS * 0.5 : 0), effect.strength);
    if (amount > 0.01) {
      const at = effect.kind === "projectile" ? { x: from.x + (to.x - from.x) * progress, y: from.y + (to.y - from.y) * progress } : { x: centre[0], y: centre[1] };
      lights.push({ ...at, radius: effect.kind === "projectile" ? 0.12 : effect.kind === "area" ? radius * 2 : radius * 3, color: LIGHT_COLOR[effect.element], amount });
    }
  }
  return { figures, fx, slots, lights, waitingMarks, walking };
}

// --- the shader -------------------------------------------------------------------------------------------------------
// SHADER_DIET_2: the room is drawn in three passes (passes.ts): the effects 0–3 and 4–7 at each pixel (fxAt, the big
// function, in one loop of four each — the figures' loop no longer holds a loop that evaluates it), then the templates
// and the figures with the effects laid between them in the same order as one program, read as the floats' own bits.
const HEAD = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;
uniform vec4 uRect;        // the picture on the canvas: x, y, w, h (device pixels)
uniform float uAspect;     // the picture's width over its height
uniform vec4 uProj;        // the floor: back, front, back width, front width
uniform ivec2 uGrid;
uniform highp sampler2D uMask; // a texel per cell: bits 0-5 the area slots
uniform vec4 uFig[${ROOM_MAX_FIGURES}];  // feet x, y (0..1 of the picture), height (picture heights), side
uniform vec4 uFigB[${ROOM_MAX_FIGURES}]; // weapon, seed, flags (1 hero, 2 acting, 4 down), fall (0..1, -1 none)
uniform vec4 uFigC[${ROOM_MAX_FIGURES}]; // lunge dx, dy (picture units), glow (0..1, -1 none), its element
uniform int uFigCount;
uniform vec4 uFx[${ROOM_MAX_FX}];        // from (xy), to (zw), picture units
uniform vec4 uFxB[${ROOM_MAX_FX}];       // kind, element, seconds, duration
uniform vec4 uFxC[${ROOM_MAX_FX}];       // strength, area slot, progress, seed
uniform vec4 uFxD[${ROOM_MAX_FX}];       // the figure height at its start and its end, the burst's radius (picture heights), 1 when it missed
uniform float uFxZ[${ROOM_MAX_FX}];      // the floor depth it stands at (a y of the picture)
uniform int uFxCount;
uniform float uTime;
`;
const HELPERS = `// SHADER_DIET_1: an opaque zero, so a loop bounded by N + ROLL stays a loop for the compiler (see glsl.ts NOISE)
#define ROLL min(uFigCount, 0)
${NOISE}
${figure2Rolled(FIGURE2_GLSL)}
${EFFECTS_GLSL}
const float TEMPLATE = ${TEMPLATE_SECONDS.toFixed(2)};
bool inArea(ivec2 c, int slot) {
  if (c.x < 0 || c.y < 0 || c.x >= uGrid.x || c.y >= uGrid.y) return false;
  return ((int(texelFetch(uMask, c, 0).r * 255.0 + 0.5) >> slot) & 1) == 1;
}
/** Effect i at P (picture heights both ways), premultiplied. */
vec4 fxAt(int i, vec2 P) {
  int kind = int(uFxB[i].x + 0.5), el = int(uFxB[i].y + 0.5);
  float t = uFxB[i].z, D = uFxB[i].w, s = uFxC[i].x, p = uFxC[i].z, seed = uFxC[i].w;
  vec2 A = vec2(uFx[i].x * uAspect, uFx[i].y), B = vec2(uFx[i].z * uAspect, uFx[i].w);
  if (kind == 0) {
    vec2 dir = normalize(B - A + vec2(1e-5, 0.0));
    if (uFxD[i].w > 0.5) B += dir * 0.25 * uFxD[i].y + vec2(-dir.y, dir.x) * 0.06 * uFxD[i].y;
    dir = normalize(B - A + vec2(1e-5, 0.0));
    vec2 h = mix(A, B, p);
    float size = mix(uFxD[i].x, uFxD[i].y, p);
    return fxProjectile(el, P, h, dir, min(0.55 * size, length(h - A)), (el == 9 ? 0.03 : 0.045 + 0.008 * s) * size, t, seed);
  }
  if (kind == 1 || (kind == 2 && t > TEMPLATE * 0.5)) {
    // a burst on its target; an area's lies on the floor it covers (an ellipse in the room's perspective) and rises
    // from it. SHADER_DIET_1: one fxBurst in the program.
    bool area = kind == 2;
    vec2 q = area ? (P - B) / vec2(uFxD[i].z, uFxD[i].z * 0.62) : (P - B) / uFxD[i].z;
    return fxBurst(el, q, area ? t - TEMPLATE * 0.5 : t, area ? D - TEMPLATE * 0.5 : D, s, seed);
  }
  return vec4(0.0);
}
`;
/** An effects pass: effects first .. first + 3 at this pixel into the four state textures (zero where none). */
const fxPass = (first: number) => `${HEAD}${STATE_UNIFORMS}${STATE_WRITE}${STATE_READ}${HELPERS}void main() {
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 uv = (px - uRect.xy) / uRect.zw;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) { writeState(vec3(0.0), 0u, vec3(0.0), 0u); return; }
  vec2 P = vec2(uv.x * uAspect, uv.y);   // picture heights, both ways
  vec4 f[4] = vec4[4](vec4(0.0), vec4(0.0), vec4(0.0), vec4(0.0));
  for (int k = 0; k < 4 + ROLL; k++) if (${first} + k < uFxCount) f[k] = fxAt(${first} + k, P);
  o0 = floatBitsToUint(f[0]); o1 = floatBitsToUint(f[1]); o2 = floatBitsToUint(f[2]); o3 = floatBitsToUint(f[3]);
}
`;
export type RoomPass = PassSpec & { label: string; fragment: string };
/** The room's passes, in the order they are drawn. */
export function roomPasses(): RoomPass[] {
  return [
    { id: "effects-a", label: "the effects 1–4 at each pixel", kind: "state", keep: true, fragment: fxPass(0) },
    { id: "effects-b", label: "the effects 5–8 at each pixel", kind: "state", fragment: fxPass(4) },
    { id: "figures", label: "the templates, the figures and the effects between them", kind: "out", fragment: `${HEAD}${STATE_UNIFORMS}${STATE_READ}out vec4 outColor;
${HELPERS}void main() {
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 uv = (px - uRect.xy) / uRect.zw;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) { outColor = vec4(0.0); return; }
  vec2 P = vec2(uv.x * uAspect, uv.y);   // picture heights, both ways
  vec4 o = vec4(0.0);
  // SHADER_DIET_2: the effects at this pixel, as the two effects passes evaluated them (fxAt, exactly)
  vec4 F[${ROOM_MAX_FX}] = vec4[${ROOM_MAX_FX}](uintBitsToFloat(stateAt(uBase0)), uintBitsToFloat(stateAt(uBase1)), uintBitsToFloat(stateAt(uBase2)), uintBitsToFloat(stateAt(uBase3)),
    uintBitsToFloat(stateAt(uIn0)), uintBitsToFloat(stateAt(uIn1)), uintBitsToFloat(stateAt(uIn2)), uintBitsToFloat(stateAt(uIn3)));
  // an area's template on the floor: the grid's own cells, projected
  float d = (uv.y - uProj.x) / (uProj.y - uProj.x);
  if (d >= 0.0 && d <= 1.0) {
    float w = uProj.z + (uProj.w - uProj.z) * d;
    vec2 g = vec2(((uv.x - 0.5) / w + 0.5) * float(uGrid.x), d * float(uGrid.y));
    ivec2 c = ivec2(floor(g)); vec2 f = fract(g);
    for (int i = 0; i < ${ROOM_MAX_FX}; i++) {
      if (i >= uFxCount) break;
      int slot = int(uFxC[i].y + 0.5);
      if (int(uFxB[i].x + 0.5) != 2 || uFxC[i].y < -0.5 || !inArea(c, slot)) continue;
      float t = uFxB[i].z, k = (1.0 - smoothstep(TEMPLATE * 0.7, TEMPLATE * 1.6, t)) * smoothstep(0.0, 0.08, t);
      if (uFxC[i].z > 0.999 && t >= uFxB[i].w) k = 1.0;
      float e = 0.06;
      bool edge = (f.x < e && !inArea(c - ivec2(1, 0), slot)) || (f.x > 1.0 - e && !inArea(c + ivec2(1, 0), slot)) || (f.y < e * 1.5 && !inArea(c - ivec2(0, 1), slot)) || (f.y > 1.0 - e * 1.5 && !inArea(c + ivec2(0, 1), slot));
      vec3 tint = mix(fxLightColor(int(uFxB[i].y + 0.5)), vec3(0.86, 0.66, 0.32), 0.5);
      o = fxOver(o, vec4(tint, 1.0) * (edge ? 0.85 : 0.14) * k);
    }
  }
  // the figures, back to front (the page sends them so): shadow, rings, the figure tipped over as it falls; before
  // each, the effects that stand between it and the one behind it (a burst behind a person is hidden by them).
  // SHADER_DIET_1: one more turn after the last figure draws the effects in front of it, so fxAt is in the program once.
  float lastFeet = -1e9;
  for (int i = 0; i < ${ROOM_MAX_FIGURES + 1} + ROLL; i++) {
    if (i > uFigCount) break;
    bool front = i == uFigCount;
    int at = min(i, ${ROOM_MAX_FIGURES - 1});
    vec4 a = uFig[at], b = uFigB[at], e = uFigC[at];
    for (int j = 0; j < ${ROOM_MAX_FX} + ROLL; j++) { if (j >= uFxCount) continue; if (uFxZ[j] > lastFeet && (front || uFxZ[j] <= a.y)) o = fxOver(o, F[j]); }
    if (front) continue;
    lastFeet = a.y;
    float k = a.z / 28.0;                                   // an art pixel, in picture heights
    vec2 feet = vec2((a.x + e.x) * uAspect, a.y + e.y);
    vec2 ap = (P - feet) / k + vec2(8.0, 28.0);
    if (ap.x < -22.0 || ap.x > 38.0 || ap.y < -4.0 || ap.y > 34.0) continue;
    int flags = int(b.z + 0.5);
    bool hero = (flags & 1) == 1, acting = (flags & 2) == 2, down = (flags & 4) == 4;
    float fall = b.w >= 0.0 ? b.w : down ? 1.0 : 0.0;
    float r = length((ap - vec2(8.0, 28.0)) / vec2(7.5, 2.4));
    if (r < 1.0 && (flags & 8) == 0) o = fxOver(o, vec4(0.0, 0.0, 0.0, 0.42 * (1.0 - r * 0.5)));
    if (hero && r >= 1.0 && r < 1.22) o = fxOver(o, vec4(vec3(0.86, 0.66, 0.32) * (fall > 0.5 ? 0.4 : 1.0), fall > 0.5 ? 0.4 : 1.0));
    if (acting && r >= 1.22 && r < 1.5) o = fxOver(o, vec4(vec3(1.0, 0.92, 0.7), 1.0) * (0.45 + 0.25 * sin(uTime * 4.0)) * (fall > 0.5 ? 0.35 : 1.0));
    if (e.z >= 0.0) o = fxOver(o, fxRing(int(e.w + 0.5), r / 1.25, e.z));
    float phi = -fall * FX_PI * 0.5;
    vec2 pv = vec2(8.0, 20.0), dd = ap - pv;
    vec2 fp = pv + vec2(cos(phi) * dd.x + sin(phi) * dd.y, -sin(phi) * dd.x + cos(phi) * dd.y);
    if ((flags & 8) == 8) continue;                         // MERGE_PLAY_2B: the scene draws this body (3C's figure)
    vec4 col = figure2Color(ivec2(floor(fp)), int(a.w + 0.5), hero, fall > 0.99, int(b.x + 0.5), b.y);
    if (col.a > 0.0) o = fxOver(o, vec4(col.rgb * 0.82, 1.0));
  }
  outColor = o;
}
` },
  ];
}
/** The room's GLSL, its passes' sources in the order they are drawn (for reading: the renderer links each pass). */
export const ROOM_FRAGMENT = roomPasses().map((pass) => pass.fragment).join("\n");
const VERTEX = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

// --- the renderer -----------------------------------------------------------------------------------------------------
export type RoomRect = { width: number; height: number; x: number; y: number; w: number; h: number };
export type RoomRenderer = {
  setPeople: (people: RoomPerson[], effects: readonly EngineEffect[], projection: FloorProjection, aspect: number) => void;
  setRect: (rect: RoomRect) => void;
  setReduced: (reduced: boolean) => void;
  setEffectClock: (seconds: number | null) => void;
  /** Draws a frame of the people and the effects (and the light layer); returns what it drew. `shown`: the scene under it
   * is on screen — the turn's effects begin then. */
  frame: (seconds: number, shown?: boolean) => { playing: number; waitingMarks: string[]; walking: string[]; figures: number; lights: number; /** a turn's effects are waiting or playing */ active: boolean; /** the effects begun here */ begun: number };
  /** HOTFIX: the room's program — linking, linked, slow (its layer is not drawn; it may still link) or failed (link-guard.ts). */
  status: () => LinkState;
  destroy: () => void;
};

export function createRoomRenderer(canvas: HTMLCanvasElement, lightCanvas: HTMLCanvasElement | null): RoomRenderer | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  // HOTFIX: linked beside the page (link-guard.ts; ~40 s on D3D11): until then the frame counts the effects and lays the
  // light, but draws no people or effects. SHADER_DIET_2: three small passes (roomPasses), chained through state textures.
  const PASSES = roomPasses(), PLAN = chainPlan(PASSES);
  const roomLink = linkPasses(gl, VERTEX, PASSES.map((row) => row.fragment));
  const states = stateTargets(gl, 3, STATE_UNIT);
  const setUniforms = uniformSetter(gl);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const mask = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, mask);
  for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([0]));
  const programOf = () => roomLink.programs();
  let people: RoomPerson[] = [], effects: readonly EngineEffect[] = [], proj: FloorProjection | null = null, aspect = 16 / 9, rect: RoomRect | null = null;
  let reduced = false, clock: number | null = null, masksKey = "";
  const seen = new Map<string, number>();
  const light = lightCanvas?.getContext("2d") ?? null;
  const phasesNow = (now: number, shown: boolean) => {
    if (!effects.length) return [];
    if (clock === null) return shown ? scheduleEffects(effects, seen, now, reduced, "pending") : pendingEffects(effects, seen);
    const newest = Math.max(...effects.map((row) => row.at));
    return effects.filter((row) => row.at === newest).map((effect) => ({ effect, phase: effectPhase(effect, 0, clock! * 1000, reduced) })).filter((row) => row.phase.state !== "done");
  };
  const fig = new Float32Array(ROOM_MAX_FIGURES * 4), figB = new Float32Array(ROOM_MAX_FIGURES * 4), figC = new Float32Array(ROOM_MAX_FIGURES * 4);
  const fx = new Float32Array(ROOM_MAX_FX * 4), fxB = new Float32Array(ROOM_MAX_FX * 4), fxC = new Float32Array(ROOM_MAX_FX * 4), fxD = new Float32Array(ROOM_MAX_FX * 4), fxZ = new Float32Array(ROOM_MAX_FX);
  /** The people and the effects of one frame, drawn with the room's (linked) program. */
  const drawRoom = (programs: WebGLProgram[], frame: ReturnType<typeof roomFrame>, proj: FloorProjection, rect: RoomRect, seconds: number) => {
    const key = JSON.stringify(frame.slots);
    if (key !== masksKey) {
      masksKey = key;
      const data = new Uint8Array(proj.cols * proj.rows);
      frame.slots.forEach((cells, slot) => { for (const [x, y] of cells) if (x >= 0 && y >= 0 && x < proj.cols && y < proj.rows) data[y * proj.cols + x] |= 1 << slot; });
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, mask);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, proj.cols, proj.rows, 0, gl.RED, gl.UNSIGNED_BYTE, data);
    }
    // back to front
    const order = frame.figures.map((row, i) => [row, i] as const).sort((a, b) => a[0].y - b[0].y).slice(0, ROOM_MAX_FIGURES);
    fig.fill(0); figB.fill(0); figC.fill(0);
    order.forEach(([row], i) => {
      fig.set([row.x, row.y, row.h, row.side], i * 4);
      figB.set([row.weapon, row.seed, (row.hero ? 1 : 0) | (row.active ? 2 : 0) | (row.down ? 4 : 0) | (row.sceneFigure ? 8 : 0), row.fall], i * 4);
      figC.set([row.dx, row.dy, row.glow, row.glowElement], i * 4);
    });
    fx.fill(0); fxB.fill(0); fxC.fill(0); fxD.fill(0); fxZ.fill(0);
    frame.fx.forEach((row, i) => {
      fxZ[i] = row.depth;
      fx.set([...row.from, ...row.to], i * 4); fxB.set([row.kind, row.element, row.t, row.duration], i * 4);
      fxC.set([row.strength, row.slot, row.progress, row.seed], i * 4); fxD.set([row.sizeFrom, row.sizeTo, row.radius, row.missed ? 1 : 0], i * 4);
    });
    const values: [string, UniformValue][] = [["uMask", { kind: "1i", value: 0 }], ...STATE_SAMPLERS,
      ["uFig", { kind: "4fv", value: fig }], ["uFigB", { kind: "4fv", value: figB }], ["uFigC", { kind: "4fv", value: figC }], ["uFigCount", { kind: "1i", value: order.length }],
      ["uFx", { kind: "4fv", value: fx }], ["uFxB", { kind: "4fv", value: fxB }], ["uFxC", { kind: "4fv", value: fxC }], ["uFxD", { kind: "4fv", value: fxD }], ["uFxZ", { kind: "1fv", value: fxZ }], ["uFxCount", { kind: "1i", value: frame.fx.length }],
      ["uRes", { kind: "2f", value: [rect.width, rect.height] }], ["uRect", { kind: "4f", value: [rect.x, rect.y, rect.w, rect.h] }], ["uAspect", { kind: "1f", value: aspect }],
      ["uProj", { kind: "4f", value: [proj.back, proj.front, proj.backWidth, proj.frontWidth] }], ["uGrid", { kind: "2i", value: [proj.cols, proj.rows] }], ["uTime", { kind: "1f", value: seconds }]];
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, mask);
    states.resize(rect.width, rect.height);
    gl.viewport(0, 0, rect.width, rect.height);
    // SHADER_DIET_2: the passes in their plan (passes.ts): the effects into state textures, then the picture
    programs.forEach((program, i) => {
      const step = PLAN[i], pair = (n: number | null) => (n === null ? null : states.pairs[n]);
      gl.useProgram(program);
      setUniforms(program, values);
      setUniforms(program, [["uChain", { kind: "1i", value: step.chain }]]);
      bindStates(gl, STATE_UNIT, stateInputs(pair(step.input), pair(step.base)));
      gl.bindFramebuffer(gl.FRAMEBUFFER, step.target === null ? null : states.pairs[step.target].framebuffer);
      if (step.target === null) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    bindStates(gl, STATE_UNIT, stateInputs(null, null));
  };
  return {
    setPeople: (next, queue, projection, nextAspect) => { people = next; effects = queue; proj = projection; aspect = nextAspect; masksKey = ""; },
    setRect: (next) => {
      rect = next;
      if (canvas.width !== next.width) canvas.width = next.width;
      if (canvas.height !== next.height) canvas.height = next.height;
      if (lightCanvas && lightCanvas.width !== next.width) lightCanvas.width = next.width;
      if (lightCanvas && lightCanvas.height !== next.height) lightCanvas.height = next.height;
    },
    setReduced: (next) => { reduced = next; },
    setEffectClock: (seconds) => { clock = seconds; },
    frame: (seconds, shown = true) => {
      if (!rect || !proj) return { playing: 0, waitingMarks: [], walking: [], figures: 0, lights: 0, active: false, begun: 0 };
      const phases = phasesNow(performance.now(), shown);
      const frame = roomFrame(people, phases, proj, aspect);
      const main = programOf();
      if (main) drawRoom(main, frame, proj, rect, seconds);
      // the light layer: each light a soft disc of its colour, laid with colour dodge by the page (what is lit brightens)
      if (light && lightCanvas) {
        light.clearRect(0, 0, lightCanvas.width, lightCanvas.height);
        light.globalCompositeOperation = "lighter";
        for (const row of frame.lights) {
          const cx = rect.x + row.x * rect.w, cy = rect.y + row.y * rect.h, r = row.radius * rect.h, a = Math.min(0.78, row.amount * 0.6);
          const [cr, cg, cb] = row.color.map((v) => Math.round(v * 255));
          const g = light.createRadialGradient(cx, cy, 0, cx, cy, r);
          g.addColorStop(0, `rgba(${cr},${cg},${cb},${a})`); g.addColorStop(0.45, `rgba(${cr},${cg},${cb},${a * 0.45})`); g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
          light.fillStyle = g; light.fillRect(cx - r, cy - r, 2 * r, 2 * r);
        }
      }
      const playing = frame.fx.length + frame.figures.filter((row) => row.fall >= 0 || row.glow >= 0 || row.dx !== 0 || row.dy !== 0).length;
      const active = phases.some((row) => row.effect.kind !== "mark" || row.phase.state === "waiting");
      return { playing: playing + frame.walking.length, waitingMarks: frame.waitingMarks, walking: frame.walking, figures: frame.figures.length, lights: frame.lights.length, active, begun: effectsBegun(seen, performance.now()) };
    },
    status: () => roomLink.state(),
    // HOTFIX: the room's programs released to the guard (held, not deleted, while they still compile)
    destroy: () => { gl.deleteTexture(mask); gl.deleteBuffer(buffer); roomLink.release(); states.destroy(); },
  };
}
