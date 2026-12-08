// SHADER_DIET_2: a picture drawn in passes. On Windows the browser's WebGL runs over Direct3D 11, whose shader compiler
// takes seconds per thousand tokens of a program (the owner's table, docs/runs/shader-diet-1/owner-d3d11.md): a view
// drawn by one big program waited for all of it, or never linked. Drawn in passes, each pass is its own small program
// (linked side by side, beside the page: link-guard.ts) and hands the next its per-pixel state in RGBA32UI textures —
// four a pass (four draw buffers), holding the floats' own bits (glsl.ts STATE_READ / STATE_WRITE), so the pixels are exactly those of the one
// program. RGBA32UI is colour-renderable in every WebGL2 (no extension), and read with texelFetch at the same pixel.
import { startLink, type LinkState } from "./link-guard.ts";

/** The programs of a chain, linked beside the page: the chain is linked when every pass is; failed when one is; slow
 * (the view shows its fallback) when one is still compiling past the give-up. */
export type PassLinks = {
  state: () => LinkState;
  /** The programs in the chain's order once every one is linked, else null. */
  programs: () => WebGLProgram[] | null;
  release: () => void;
};
export function linkPasses(gl: WebGL2RenderingContext, vertex: string, fragments: readonly string[]): PassLinks {
  const links = fragments.map((fragment) => startLink(gl, vertex, fragment));
  let made: WebGLProgram[] | null = null, failed = false;
  const state = (): LinkState => {
    if (made) return "linked";
    if (failed) return "failed";
    const results = links.map((row) => row.poll());
    if (results.some((row) => row.state === "failed")) { failed = true; return "failed"; }
    if (results.every((row) => row.state === "linked")) {
      made = results.map((row) => (row.state === "linked" ? row.program : null!));
      return "linked";
    }
    return results.some((row) => row.state === "slow") ? "slow" : "linking";
  };
  return { state, programs: () => (state() === "linked" ? made : null), release: () => { for (const row of links) row.release(); } };
}

/** A pass's outputs: four RGBA32UI textures on one framebuffer (draw buffers 0–3). */
export type StatePair = { textures: WebGLTexture[]; framebuffer: WebGLFramebuffer };
export const STATE_TEXTURES = 4;
/** `count` sets at one size, (re)allocated by `resize` (bound on `unit` while it does). */
export function stateTargets(gl: WebGL2RenderingContext, count: number, unit: number) {
  const pairs: StatePair[] = Array.from({ length: count }, () => ({ textures: Array.from({ length: STATE_TEXTURES }, () => gl.createTexture()!), framebuffer: gl.createFramebuffer()! }));
  let size: [number, number] = [0, 0];
  return {
    pairs,
    resize: (w: number, h: number) => {
      if (size[0] === w && size[1] === h) return;
      size = [w, h];
      gl.activeTexture(gl.TEXTURE0 + unit);
      for (const pair of pairs) {
        for (const texture of pair.textures) {
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32UI, w, h, 0, gl.RGBA_INTEGER, gl.UNSIGNED_INT, null);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, pair.framebuffer);
        pair.textures.forEach((texture, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, texture, 0));
        gl.drawBuffers(pair.textures.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
      }
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    destroy: () => {
      for (const pair of pairs) { gl.deleteFramebuffer(pair.framebuffer); for (const texture of pair.textures) gl.deleteTexture(texture); }
    },
  };
}

/** Binds a pass's state inputs on the units from `first` on (null: nothing, so no texture a pass draws into is bound
 * where it reads). */
export function bindStates(gl: WebGL2RenderingContext, first: number, textures: readonly (WebGLTexture | null)[]): void {
  textures.forEach((texture, i) => { gl.activeTexture(gl.TEXTURE0 + first + i); gl.bindTexture(gl.TEXTURE_2D, texture); });
}

/** The uniforms of a view, set by name on whichever of its programs draws: a pass sets those it has (a name a program
 * does not use has no location: skipped). Locations are cached per program. */
export type UniformValue = { kind: "1i" | "1f" | "2i" | "2f" | "3f" | "4f" | "1iv" | "1fv" | "2fv" | "3fv" | "4fv"; value: number | readonly number[] | Float32Array | Int32Array };
export function uniformSetter(gl: WebGL2RenderingContext) {
  const cache = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  const at = (program: WebGLProgram, name: string) => {
    let row = cache.get(program);
    if (!row) { row = new Map(); cache.set(program, row); }
    if (!row.has(name)) row.set(name, gl.getUniformLocation(program, name));
    return row.get(name)!;
  };
  return (program: WebGLProgram, values: ReadonlyMap<string, UniformValue> | Iterable<[string, UniformValue]>) => {
    for (const [name, { kind, value }] of values) {
      const loc = at(program, name);
      if (!loc) continue;
      const v = value as number & number[];
      if (kind === "1i") gl.uniform1i(loc, v);
      else if (kind === "1f") gl.uniform1f(loc, v);
      else if (kind === "2i") gl.uniform2i(loc, v[0], v[1]);
      else if (kind === "2f") gl.uniform2f(loc, v[0], v[1]);
      else if (kind === "3f") gl.uniform3f(loc, v[0], v[1], v[2]);
      else if (kind === "4f") gl.uniform4f(loc, v[0], v[1], v[2], v[3]);
      else if (kind === "1iv") gl.uniform1iv(loc, value as Int32Array | number[]);
      else if (kind === "1fv") gl.uniform1fv(loc, value as Float32Array | number[]);
      else if (kind === "2fv") gl.uniform2fv(loc, value as Float32Array | number[]);
      else if (kind === "3fv") gl.uniform3fv(loc, value as Float32Array | number[]);
      else gl.uniform4fv(loc, value as Float32Array | number[]);
    }
  };
}

/** The units the passes' state is read on: the chain's last set (uIn0–uIn3), then the kept base's (uBase0–uBase3) —
 * units 8–15, above every unit a view's own textures use (16 units in every WebGL2). */
export const STATE_UNIT = 8;
export const STATE_SAMPLERS: [string, UniformValue][] = ["uIn0", "uIn1", "uIn2", "uIn3", "uBase0", "uBase1", "uBase2", "uBase3"].map((name, i) => [name, { kind: "1i", value: STATE_UNIT + i }]);
/** The textures a pass reads: the last pass's set on uIn, the kept base's on uBase (null where it has none). */
export const stateInputs = (input: StatePair | null, base: StatePair | null): (WebGLTexture | null)[] =>
  [0, 1, 2, 3].map((i) => input?.textures[i] ?? null).concat([0, 1, 2, 3].map((i) => base?.textures[i] ?? null));

/** A pass as a chain is drawn: "state" (state textures) or "out" (the picture); `group`: passes that add to one running
 * state (the things); `keep`: its state is the base later passes read (uBase). */
export type PassSpec = { id: string; kind: "state" | "out"; group?: string; keep?: boolean };
/** How one pass of a chain is drawn: the state set it writes (null: the picture), the set it reads as uIn (null: none),
 * the kept set it reads as uBase (null: none), and uChain (1 when its uIn was written by a pass of its own group: it adds
 * to it; 0: it starts afresh). */
export type PassStep = { target: number | null; input: number | null; base: number | null; chain: 0 | 1 };
/** The chain's plan, the same for the renderers and gl-check: the `keep` pass writes set 0 (the base); every other state
 * pass reads the last pass's set as uIn and writes set 1 or 2, whichever it does not read; once the base is drawn every
 * later pass reads it as uBase; the "out" pass draws the picture. Three sets, whatever the chain's length. */
export function chainPlan(passes: readonly PassSpec[]): PassStep[] {
  let last: number | null = null, lastGroup: string | undefined, kept = false;
  return passes.map((pass) => {
    const target = pass.kind === "out" ? null : pass.keep ? 0 : last === 1 ? 2 : 1;
    const step: PassStep = { target, input: last, base: kept ? 0 : null, chain: pass.group && pass.group === lastGroup ? 1 : 0 };
    if (target !== null) last = target;
    if (pass.keep) kept = true;
    lastGroup = pass.group;
    return step;
  });
}
