// MERGE_PLAY_2 a4.1: the grade on the GPU — the tone step of every painting layer (scene (a), the region/town painting,
// the battle painting). The same curve as gradeRgb (src/lib/live2d/engine/grade.ts): the renderer measures the painting's
// own mean once when its texture loads (a 64-pixel downsampled read), works out the targets on the CPU, and the shader
// pulls each painting pixel by the curve. uGrade = (picture S, picture V, target S, target V); uGradeOn 0 = untouched.
import { gradeActive, gradeTargets, MAX_SAT_GAIN, meanSatVal, type EngineGrade, type SatVal } from "../live2d/engine/grade.ts";

export const GRADE_GLSL = `
uniform vec4 uGrade;   // MERGE_PLAY_2 a4.1: the painting's mean S, V and the targets S, V
uniform int uGradeOn;  // 1: grade the painting; 0: as painted
vec3 gradeRgb2Hsv(vec3 c) {
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), d = mx - mn, h = 0.0;
  if (d > 0.0) {
    if (mx == c.r) h = mod((c.g - c.b) / d, 6.0);
    else if (mx == c.g) h = (c.b - c.r) / d + 2.0;
    else h = (c.r - c.g) / d + 4.0;
    h /= 6.0;
  }
  return vec3(h, mx > 0.0 ? d / mx : 0.0, mx);
}
vec3 gradeHsv2Rgb(vec3 c) {
  vec3 k = mod(vec3(5.0, 3.0, 1.0) + c.x * 6.0, 6.0);
  return c.z - c.z * c.y * max(vec3(0.0), min(min(k, 4.0 - k), vec3(1.0)));
}
float gradeTone(float x, float from, float to, bool lift) {
  if (abs(to - from) < 1e-6) return x;
  if (to < from) return from > 0.0 ? x * (to / from) : x;
  if (lift) return from < 1.0 ? 1.0 - (1.0 - x) * ((1.0 - to) / (1.0 - from)) : x;
  return min(1.0, x * min(${MAX_SAT_GAIN.toFixed(1)}, to / max(from, 1e-6)));
}
vec3 gradePainting(vec3 c) {
  if (uGradeOn == 0) return c;
  vec3 h = gradeRgb2Hsv(clamp(c, 0.0, 1.0));
  return gradeHsv2Rgb(vec3(h.x, gradeTone(h.y, uGrade.x, uGrade.z, false), gradeTone(h.z, uGrade.y, uGrade.w, true)));
}
`;

/** The painting's own mean, read once from a small copy of it (64 px on its long side). null when it cannot be read
 * (no 2D canvas, or a picture from another origin that taints the canvas): the painting is then drawn as painted. */
export function measurePicture(image: HTMLImageElement): SatVal | null {
  try {
    const w0 = image.naturalWidth || image.width, h0 = image.naturalHeight || image.height;
    if (!w0 || !h0 || typeof document === "undefined") return null;
    const k = 64 / Math.max(w0, h0), w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(image, 0, 0, w, h);
    return meanSatVal(context.getImageData(0, 0, w, h).data, w, h);
  } catch {
    return null;
  }
}

/** Sets uGrade / uGradeOn for one painting (the program must be in use). No measure or no active grade: untouched. */
export function setGradeUniforms(gl: WebGL2RenderingContext, loc: { grade: WebGLUniformLocation | null; gradeOn: WebGLUniformLocation | null }, pictureMean: SatVal | null, grade: EngineGrade | null | undefined) {
  if (!pictureMean || !gradeActive(grade)) { gl.uniform1i(loc.gradeOn, 0); return; }
  const target = gradeTargets(pictureMean, grade);
  gl.uniform4f(loc.grade, pictureMean.saturation, pictureMean.value, target.saturation, target.value);
  gl.uniform1i(loc.gradeOn, 1);
}
