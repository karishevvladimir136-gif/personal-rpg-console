// MERGE_PLAY_2 a4.1: the grade — one look for two painters. Every painting layer (the scene's (a), the region/town
// painting, the battle painting) is pulled towards the campaign style reference's mean saturation and value by a strength
// (0–1, default 0.6). Pure and deterministic: the renderer measures the painting's own mean once when its texture loads
// (`meanSatVal` over a small downsampled read) and the shader applies `gradeRgb`'s math (GRADE_GLSL in
// src/lib/live2d-gl/grade-gl.ts is the same curve). The sketch, the (b) layers, the hotspots and the figures are never graded.
//
// The curve, per channel (S and V of HSV; hue untouched), from the picture's mean P to the target T = P + strength·(R − P):
//   T ≤ P (pull down): x · T/P — the mean lands exactly on T, black and grey stay where they are;
//   T > P (pull up):   the odds of x multiplied by g = odds(T) / odds(P) (capped at 4): x' = g·x / (1 + (g − 1)·x) —
//                      0 stays 0 (no black is lifted into fog, no grey is given a hue), 1 stays 1 (nothing clips), P goes
//                      to T; the mean of a spread picture lands a little under T (the curve bends).
import { engineHash } from "./battle-state.ts";

/** The campaign style reference's mean HSV saturation and value (0–1) and the pull strength (0–1, default 0.6). */
export type EngineGrade = { saturation: number; value: number; strength: number };
export type SatVal = { saturation: number; value: number };
export const DEFAULT_GRADE_STRENGTH = 0.6;
/** The most the odds of a channel are multiplied by when the picture is pulled up (see the curve above). */
export const MAX_GAIN = 4;

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : Number.isFinite(x) ? x : 0);

/** HSV of an RGB colour (each 0–1): h in [0, 1), s and v in [0, 1]. */
export function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
    if (h < 0) h += 1;
  }
  return { h, s: max > 0 ? d / max : 0, v: max };
}

/** RGB (each 0–1) of an HSV colour. */
export function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const k = (n: number) => (n + h * 6) % 6;
  const f = (n: number) => v - v * s * Math.max(0, Math.min(k(n), 4 - k(n), 1));
  return [f(5), f(3), f(1)];
}

/** The mean HSV saturation and value of an RGBA picture (bytes 0–255, row-major); fully transparent pixels are skipped. */
export function meanSatVal(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number): SatVal {
  let s = 0, v = 0, n = 0;
  const count = Math.min(width * height, Math.floor(rgba.length / 4));
  for (let i = 0; i < count; i++) {
    const o = i * 4;
    if (rgba[o + 3] === 0) continue;
    const r = rgba[o] / 255, g = rgba[o + 1] / 255, b = rgba[o + 2] / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    s += max > 0 ? (max - min) / max : 0;
    v += max;
    n++;
  }
  return n ? { saturation: s / n, value: v / n } : { saturation: 0, value: 0 };
}

/** The means the grade pulls a picture to: T = P + strength·(R − P), per channel. */
export function gradeTargets(pictureMean: SatVal, grade: EngineGrade): SatVal {
  const k = clamp01(grade.strength);
  return {
    saturation: clamp01(pictureMean.saturation + k * (clamp01(grade.saturation) - pictureMean.saturation)),
    value: clamp01(pictureMean.value + k * (clamp01(grade.value) - pictureMean.value)),
  };
}

/** One channel through the curve (see the file's head). */
export function toneCurve(x: number, from: number, to: number): number {
  if (Math.abs(to - from) < 1e-6) return x;
  if (to < from) return from > 0 ? x * (to / from) : x;
  const odds = (v: number) => v / Math.max(1e-6, 1 - v);
  const g = Math.min(MAX_GAIN, odds(to) / Math.max(1e-6, odds(from)));
  return (g * x) / (1 + (g - 1) * x);
}

/** A colour (RGB 0–1) of a picture whose mean is `pictureMean`, graded towards the reference — the shader's math. */
export function gradeRgb(rgb: readonly [number, number, number], pictureMean: SatVal, grade: EngineGrade | null | undefined): [number, number, number] {
  if (!grade) return [rgb[0], rgb[1], rgb[2]];
  const target = gradeTargets(pictureMean, grade);
  const { h, s, v } = rgbToHsv(rgb[0], rgb[1], rgb[2]);
  return hsvToRgb(h, toneCurve(s, pictureMean.saturation, target.saturation), toneCurve(v, pictureMean.value, target.value));
}

/** A whole RGBA picture graded (bytes in, bytes out; alpha kept) — for tests and offline checks. */
export function gradePixels(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number, grade: EngineGrade | null | undefined): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba.length);
  const mean = meanSatVal(rgba, width, height);
  for (let o = 0; o + 3 < rgba.length; o += 4) {
    const [r, g, b] = gradeRgb([rgba[o] / 255, rgba[o + 1] / 255, rgba[o + 2] / 255], mean, grade);
    out[o] = Math.round(r * 255); out[o + 1] = Math.round(g * 255); out[o + 2] = Math.round(b * 255); out[o + 3] = rgba[o + 3];
  }
  return out;
}

/** A grade is drawn only when it is a real pull: finite numbers, a strength above zero. */
export const gradeActive = (grade: EngineGrade | null | undefined): grade is EngineGrade =>
  !!grade && [grade.saturation, grade.value, grade.strength].every(Number.isFinite) && grade.strength > 0;

/** Any engine state (scene, region/town, battle) with its grade attached; the key changes with it (the renderer echoes
 * the key it drew). `null` or an inactive grade removes it. */
export function withGrade<T extends { key: string; grade?: EngineGrade | null }>(state: T, grade: EngineGrade | null | undefined): T {
  const next = gradeActive(grade) ? { saturation: clamp01(grade.saturation), value: clamp01(grade.value), strength: clamp01(grade.strength) } : null;
  const { key: _old, grade: _was, ...rest } = state;
  void _old; void _was;
  const body = next ? { ...rest, grade: next } : rest;
  return { ...body, key: engineHash(JSON.stringify(body)) } as unknown as T;
}
