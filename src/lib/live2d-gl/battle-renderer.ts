// ENGINE_2D_0 Part C: our WebGL2 battle-map renderer. No library, no engine, no
// sprites: one full-screen triangle, one fragment shader (battle-shader.ts), one
// small data texture with a texel per cell, the tokens as uniforms. It draws the
// battle-state JSON it is given and reports the key it drew; clicks are mapped to
// cells by the caller (layout.ts), which looks the intent up in the state.
import type { EngineBattleState, Material } from "../live2d/engine/battle-state.ts";
import { FRAGMENT, MAX_TOKENS, VERTEX } from "./battle-shader.ts";
import type { GridLayout } from "./layout.ts";
import { weaponCode } from "./figures.ts";

const KIND = { ground: 0, wall: 1, cover: 2, difficult: 3, elevation: 4 } as const;
const MATERIAL: Record<Material, number> = { earth: 0, stone: 1, wood: 2, water: 3, snow: 4 };
const SIDE = { party: 0, foe: 1, other: 2 } as const;
const seed = (text: string) => { let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };

/** One texel per cell (see the shader): R kind | its material << 3, G light | seen << 2 | burning << 3 | lamp << 4, B reach, A ground material. */
export function encodeCells(state: EngineBattleState): Uint8Array {
  const { cols, rows } = state.grid;
  const data = new Uint8Array(cols * rows * 4);
  const ground = MATERIAL[state.theme.ground];
  for (let i = 0; i < cols * rows; i++) {
    data[i * 4] = KIND.ground | (ground << 3);
    data[i * 4 + 1] = (state.light[i] ?? 2) | ((state.seen[i] ?? 1) << 2);
    data[i * 4 + 3] = ground;
  }
  const rank = { ground: 0, difficult: 1, elevation: 2, cover: 3, wall: 4 } as const;
  for (const feature of state.features) {
    for (const [x, y] of feature.cells) {
      if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
      const i = (y * cols + x) * 4;
      if (feature.kind === "burning") { data[i + 1] |= 1 << 3; continue; }
      if (feature.kind === "light") { data[i + 1] |= 1 << 4; continue; }
      const kind = feature.kind;
      const current = (Object.keys(KIND) as (keyof typeof KIND)[]).find((key) => KIND[key] === (data[i] & 7)) ?? "ground";
      if (rank[kind] < rank[current]) continue;
      data[i] = KIND[kind] | (MATERIAL[state.theme[kind]] << 3);
    }
  }
  for (const move of state.reach) if (move.x >= 0 && move.y >= 0 && move.x < cols && move.y < rows) data[(move.y * cols + move.x) * 4 + 2] |= 1;
  return data;
}

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader did not compile");
  return shader;
}

export type BattleRenderer = {
  info: string;
  setState: (state: EngineBattleState) => void;
  setLayout: (layout: GridLayout) => void;
  setPointer: (hover: { x: number; y: number } | null, picked: { x: number; y: number } | null) => void;
  /** Draws one frame; returns the key of the state now on screen. */
  frame: (seconds: number) => string | null;
  destroy: () => void;
};

export function createBattleRenderer(canvas: HTMLCanvasElement): BattleRenderer | null {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: false });
  if (!gl) return null;
  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "program did not link");
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const u = (name: string) => gl.getUniformLocation(program, name);
  const loc = { res: u("uRes"), origin: u("uOrigin"), cell: u("uCell"), grid: u("uGrid"), time: u("uTime"), hover: u("uHover"), picked: u("uPicked"), cells: u("uCells"), tok: u("uTok"), tokB: u("uTokB"), tokCount: u("uTokCount") };
  gl.uniform1i(loc.cells, 0);

  let state: EngineBattleState | null = null;
  let layout: GridLayout | null = null;
  let dirty = true;
  const tok = new Float32Array(MAX_TOKENS * 4), tokB = new Float32Array(MAX_TOKENS * 4);
  let hover: [number, number] = [-1, -1], picked: [number, number] = [-1, -1];

  const upload = () => {
    if (!state) return;
    const { cols, rows } = state.grid;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, encodeCells(state));
    tok.fill(0); tokB.fill(0);
    const tokens = state.tokens.slice(0, MAX_TOKENS);
    tokens.forEach((row, i) => {
      tok.set([row.x, row.y, SIDE[row.side], (row.hero ? 1 : 0) | (row.active ? 2 : 0) | (row.down ? 4 : 0)], i * 4);
      tokB.set([row.hp ? Math.max(0, Math.min(1, row.hp.current / row.hp.max)) : 0, row.hp ? 1 : 0, weaponCode(row.role), seed(row.id)], i * 4);
    });
    gl.uniform4fv(loc.tok, tok);
    gl.uniform4fv(loc.tokB, tokB);
    gl.uniform1i(loc.tokCount, tokens.length);
    gl.uniform2i(loc.grid, cols, rows);
    dirty = false;
  };

  return {
    info: `webgl2 · ${String(gl.getParameter(gl.VERSION))}`,
    setState: (next) => { state = next; picked = [-1, -1]; dirty = true; },
    setLayout: (next) => { layout = next; canvas.width = next.width; canvas.height = next.height; },
    setPointer: (h, p) => { hover = h ? [h.x, h.y] : [-1, -1]; picked = p ? [p.x, p.y] : [-1, -1]; },
    frame: (seconds) => {
      if (!state || !layout) return null;
      if (dirty) upload();
      gl.viewport(0, 0, layout.width, layout.height);
      gl.uniform2f(loc.res, layout.width, layout.height);
      gl.uniform2f(loc.origin, layout.ox, layout.oy);
      gl.uniform1f(loc.cell, layout.cell);
      gl.uniform1f(loc.time, seconds);
      gl.uniform2i(loc.hover, hover[0], hover[1]);
      gl.uniform2i(loc.picked, picked[0], picked[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return state.key;
    },
    destroy: () => { gl.deleteTexture(texture); gl.deleteBuffer(buffer); gl.deleteProgram(program); },
  };
}
