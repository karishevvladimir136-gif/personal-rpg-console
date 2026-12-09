// WORLD_1 Part 3: the engine's world scale — our WebGL2 renderer of the world sheet, beside the region's
// (region-renderer.ts, untouched). Three small passes on SHADER_DIET_2's plan (world-passes.ts), drawn at the world's
// art resolution into colour textures and scaled up pixel for pixel like the region; the same map palette, the same
// blit, the same link guard — one style with the region and the town. The canvas draws no lettering.
import type { PublicWorld } from "../world/sheet-public.ts";
import { BLIT_FRAGMENT, PASS_VERTEX } from "./glsl.ts";
import { startLink, type LinkState } from "./link-guard.ts";
import { MAP_THEMES, paletteLut, paletteOf } from "./themes.ts";
import { rectView, VIEW_ONE, type RectLayout, type View } from "./view.ts";
import { chainPlan, WORLD_PASSES, WORLD_STATE_UNIT } from "./world-passes.ts";
import { lensTints, MAX_WORLD_MARKS, WORLD_ART, worldBox, worldFields, worldMarks, type WorldLens, type WorldMark } from "./world-raster.ts";
import { WORLD_FRAGMENTS } from "./world-shader.ts";

export const worldRect = (widthCss: number, heightCss: number, dpr: number, view: View = VIEW_ONE): RectLayout => rectView(widthCss, heightCss, dpr, WORLD_ART.width / WORLD_ART.height, view);

export type WorldRenderer = {
  info: string;
  setWorld: (world: PublicWorld) => void;
  setLens: (lens: WorldLens) => void;
  setRect: (rect: RectLayout) => void;
  setPointer: (hover: string | null, picked: string | null) => void;
  /** Whether the party's region is boxed (the zoom takes the box away once the region itself grows out of it). */
  setBoxShown: (shown: boolean) => void;
  /** Draws one frame; the seed of the world drawn (null while the chain links). */
  frame: () => string | null;
  /** The chain: linking, linked, slow (show the fallback; it may still link) or failed (link-guard.ts). */
  status: () => LinkState;
  destroy: () => void;
};

const seedOf = (seed: string) => { let h = 2166136261; for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 9973) / 9.973; };
const KNOW: Record<WorldMark["knowledge"], number> = { visited: 0, known: 1, rumoured: 2 };

/** `sketch`: the sheet as the painter is given it (no fog, no frame, unsnapped); `preserve`: keep the buffer for read-back. */
export function createWorldRenderer(canvas: HTMLCanvasElement, options: { sketch?: boolean; preserve?: boolean } = {}): WorldRenderer | null {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: !!options.preserve });
  if (!gl) return null;
  // the chain's programs link beside the page; the small blit links at once
  const links = WORLD_FRAGMENTS.map((fragment) => startLink(gl, PASS_VERTEX, fragment));
  const blit = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, PASS_VERTEX], [gl.FRAGMENT_SHADER, BLIT_FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader did not compile");
    gl.attachShader(blit, shader);
  }
  gl.bindAttribLocation(blit, 0, "aPos");
  gl.linkProgram(blit);
  if (!gl.getProgramParameter(blit, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(blit) ?? "program did not link");
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const makeTexture = (unit: number, width: number, height: number, data: Uint8Array | null, smooth = false) => {
    const made = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, made);
    const filter = smooth ? gl.LINEAR : gl.NEAREST;
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    return made;
  };
  // units: 0 cells, 1 smooth, 2 lines, 3 the palette, 4 the art; 8 the last pass's state, 12 the kept base
  const UNIT = { cells: 0, smooth: 1, lines: 2, lut: 3, art: 4 } as const;
  const cellsTex = makeTexture(UNIT.cells, 1, 1, new Uint8Array(4)), smoothTex = makeTexture(UNIT.smooth, 1, 1, new Uint8Array(4), true), linesTex = makeTexture(UNIT.lines, 1, 1, new Uint8Array(4), true);
  const lutTex = makeTexture(UNIT.lut, 1024, 32, paletteLut(paletteOf(MAP_THEMES.region)));
  const target = (unit: number) => {
    const texture = makeTexture(unit, WORLD_ART.width, WORLD_ART.height, null), framebuffer = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { texture, framebuffer };
  };
  // the plan's three state sets (the world's chain uses two of them) and the art the last pass draws
  const sets = [target(5), target(6), target(7)], art = target(UNIT.art);
  const plan = chainPlan(WORLD_PASSES);

  let programs: WebGLProgram[] | null = null, failed = false;
  const locations = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  const at = (program: WebGLProgram, name: string) => {
    let row = locations.get(program);
    if (!row) { row = new Map(); locations.set(program, row); }
    if (!row.has(name)) row.set(name, gl.getUniformLocation(program, name));
    return row.get(name) ?? null;
  };
  const status = (): LinkState => {
    if (programs) return "linked";
    if (failed) return "failed";
    const results = links.map((row) => row.poll());
    if (results.some((row) => row.state === "failed")) { failed = true; return "failed"; }
    if (results.every((row) => row.state === "linked")) {
      programs = results.map((row) => (row.state === "linked" ? row.program : null!));
      for (const program of programs) {
        gl.useProgram(program);
        gl.uniform1i(at(program, "uZero"), 0);
        gl.uniform2f(at(program, "uRes"), WORLD_ART.width, WORLD_ART.height);
        gl.uniform1i(at(program, "uCells"), UNIT.cells); gl.uniform1i(at(program, "uSmooth"), UNIT.smooth); gl.uniform1i(at(program, "uLines"), UNIT.lines); gl.uniform1i(at(program, "uLut"), UNIT.lut);
        gl.uniform1i(at(program, "uIn0"), WORLD_STATE_UNIT.input); gl.uniform1i(at(program, "uBase0"), WORLD_STATE_UNIT.base);
        gl.uniform1i(at(program, "uSketch"), options.sketch ? 1 : 0);
      }
      return "linked";
    }
    return results.some((row) => row.state === "slow") ? "slow" : "linking";
  };
  const blitLoc = { res: gl.getUniformLocation(blit, "uRes"), rect: gl.getUniformLocation(blit, "uRect"), art: gl.getUniformLocation(blit, "uArt") };
  gl.useProgram(blit); gl.uniform1i(blitLoc.art, UNIT.art);

  let world: PublicWorld | null = null, marks: WorldMark[] = [], rect: RectLayout | null = null, lens: WorldLens = "land";
  let dirty = true, hover: string | null = null, picked: string | null = null, boxed = true;
  const upload = (made: WebGLProgram[]) => {
    if (!world) return;
    const fields = worldFields(world);
    const put = (unit: number, texture: WebGLTexture, width: number, height: number, data: Uint8Array) => {
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    };
    put(UNIT.cells, cellsTex, fields.cols, fields.rows, fields.cells);
    put(UNIT.smooth, smoothTex, fields.cols, fields.rows, fields.smooth);
    put(UNIT.lines, linesTex, WORLD_ART.width, WORLD_ART.height, fields.lines);
    const tint = lensTints(world, lens), box = worldBox(world);
    for (const program of made) {
      gl.useProgram(program);
      gl.uniform2f(at(program, "uGrid"), fields.cols, fields.rows);
      gl.uniform1f(at(program, "uSeed"), seedOf(world.seed));
      gl.uniform3fv(at(program, "uTint"), tint.tints); gl.uniform1f(at(program, "uTintAmount"), tint.amount);
      gl.uniform4f(at(program, "uBox"), box.x * WORLD_ART.width, box.y * WORLD_ART.height, boxed ? box.w * WORLD_ART.width : 0, box.h * WORLD_ART.height);
    }
    dirty = false;
  };

  return {
    info: `webgl2 · ${String(gl.getParameter(gl.VERSION))}`,
    setWorld: (next) => { world = next; marks = worldMarks(next); dirty = true; picked = null; },
    setLens: (next) => { if (next !== lens) { lens = next; dirty = true; } },
    setRect: (next) => { rect = next; if (canvas.width !== next.width) canvas.width = next.width; if (canvas.height !== next.height) canvas.height = next.height; },
    setPointer: (h, p) => { hover = h; picked = p; },
    setBoxShown: (shown) => { if (shown !== boxed) { boxed = shown; dirty = true; } },
    frame: () => {
      if (status() !== "linked" || !programs || !world || !rect) return null;
      if (dirty) upload(programs);
      // the lowest rank first, so a capital is drawn over a town beside it
      const mark = new Float32Array(MAX_WORLD_MARKS * 4);
      [...marks].reverse().forEach((row, i) => mark.set([row.x * WORLD_ART.width, row.y * WORLD_ART.height, row.rank, KNOW[row.knowledge] | (row.key === hover ? 4 : 0) | (row.key === picked ? 8 : 0)], i * 4));
      gl.viewport(0, 0, WORLD_ART.width, WORLD_ART.height);
      plan.forEach((step, i) => {
        const program = programs![i];
        gl.useProgram(program);
        // a pass never reads the set it draws into: its inputs are bound, every other state unit is cleared
        gl.activeTexture(gl.TEXTURE0 + WORLD_STATE_UNIT.input); gl.bindTexture(gl.TEXTURE_2D, step.input === null ? null : sets[step.input].texture);
        gl.activeTexture(gl.TEXTURE0 + WORLD_STATE_UNIT.base); gl.bindTexture(gl.TEXTURE_2D, step.base === null ? null : sets[step.base].texture);
        gl.bindFramebuffer(gl.FRAMEBUFFER, step.target === null ? art.framebuffer : sets[step.target].framebuffer);
        if (step.target === null) { gl.uniform4fv(at(program, "uMark"), mark); gl.uniform1i(at(program, "uMarkCount"), marks.length); }
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(blit);
      gl.activeTexture(gl.TEXTURE0 + UNIT.art); gl.bindTexture(gl.TEXTURE_2D, art.texture);
      gl.viewport(0, 0, rect.width, rect.height);
      gl.uniform2f(blitLoc.res, rect.width, rect.height);
      gl.uniform4f(blitLoc.rect, rect.x, rect.y, rect.w, rect.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return world.seed;
    },
    status,
    destroy: () => {
      for (const texture of [cellsTex, smoothTex, linesTex, lutTex, art.texture, ...sets.map((row) => row.texture)]) gl.deleteTexture(texture);
      for (const framebuffer of [art.framebuffer, ...sets.map((row) => row.framebuffer)]) gl.deleteFramebuffer(framebuffer);
      gl.deleteBuffer(buffer); gl.deleteProgram(blit);
      for (const link of links) link.release();
    },
  };
}
