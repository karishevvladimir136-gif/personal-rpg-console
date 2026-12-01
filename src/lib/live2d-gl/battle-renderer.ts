// ENGINE_2D_0 Part C: our WebGL2 battle-map renderer. No library, no engine, no
// sprites: one full-screen triangle, one fragment shader (battle-shader.ts), one
// small data texture with a texel per cell, the tokens as uniforms. It draws the
// battle-state JSON it is given and reports the key it drew; clicks are mapped to
// cells by the caller (layout.ts), which looks the intent up in the state.
import type { EngineBattleState, Material } from "../live2d/engine/battle-state.ts";
import { FRAGMENT, MAX_TOKENS, VERTEX } from "./battle-shader.ts";
import { BLIT_FRAGMENT } from "./glsl.ts";
import type { GridLayout } from "./layout.ts";
import { weaponCode } from "./figures.ts";

const KIND = { ground: 0, wall: 1, cover: 2, difficult: 3, elevation: 4 } as const;
const MATERIAL: Record<Material, number> = { earth: 0, stone: 1, wood: 2, water: 3, snow: 4 };
const SIDE = { party: 0, foe: 1, other: 2 } as const;
const seed = (text: string) => { let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };

/** One texel per cell (see the shader): R kind | its material << 3, G light | seen << 2 | burning << 3 | lamp << 4, B reach, A ground material. */
/** ENGINE_2D_2 Part 4: where a theme's tile atlas is served (the fixture's library; a campaign's own would sit with its media). */
export const TILE_THEMES = ["mine", "village", "road", "inn", "hall", "ford", "lair", "winter"] as const;
export const tileAtlasUrl = (theme: string) => (TILE_THEMES as readonly string[]).includes(theme) ? `/preview/live2d/tiles/${theme}.png` : null;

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
  const link = (fragment: string) => {
    const made = gl.createProgram()!;
    gl.attachShader(made, compile(gl, gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(made, compile(gl, gl.FRAGMENT_SHADER, fragment));
    gl.bindAttribLocation(made, 0, "aPos");
    gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made) ?? "program did not link");
    return made;
  };
  // ENGINE_2D_1 Part 5: the map is drawn at its art resolution (16 pixels a cell — the shader already snaps every pixel
  // to them) into a texture, then scaled up to the cells on screen; a zoom or a pan only moves that rectangle.
  const program = link(FRAGMENT), blit = link(BLIT_FRAGMENT);
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const u = (name: string) => gl.getUniformLocation(program, name);
  const loc = { res: u("uRes"), origin: u("uOrigin"), cell: u("uCell"), grid: u("uGrid"), time: u("uTime"), hover: u("uHover"), picked: u("uPicked"), cells: u("uCells"), tok: u("uTok"), tokB: u("uTokB"), tokCount: u("uTokCount"),
    tiles: u("uTiles"), tileOn: u("uTileOn") };
  gl.uniform1i(loc.cells, 0);
  // ENGINE_2D_2 Part 4: the theme's tile atlas on unit 1, loaded when the state names one; until then the formula draws.
  gl.uniform1i(loc.tiles, 1);
  const tilesTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, tilesTex);
  for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  let tilesUrl: string | null = null, tilesReady = false, tilesLoading: HTMLImageElement | null = null;
  const loadTiles = (url: string | null) => {
    if (url === tilesUrl) return;
    tilesUrl = url; tilesReady = false;
    if (tilesLoading) tilesLoading.onload = null;
    if (!url) return;
    const image = new Image();
    tilesLoading = image;
    image.onload = () => {
      if (tilesLoading !== image) return;
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, tilesTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.activeTexture(gl.TEXTURE0);
      tilesReady = true;
    };
    image.src = url;
  };
  const artTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D, artTex);
  for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
  const framebuffer = gl.createFramebuffer();
  let artSize: [number, number] = [0, 0];
  const blitLoc = { res: gl.getUniformLocation(blit, "uRes"), rect: gl.getUniformLocation(blit, "uRect"), art: gl.getUniformLocation(blit, "uArt") };
  gl.useProgram(blit); gl.uniform1i(blitLoc.art, 3); gl.useProgram(program);
  gl.activeTexture(gl.TEXTURE0);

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
    if (artSize[0] !== cols * 16 || artSize[1] !== rows * 16) {
      artSize = [cols * 16, rows * 16];
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, artTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, artSize[0], artSize[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, artTex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.activeTexture(gl.TEXTURE0);
    }
    dirty = false;
  };

  return {
    info: `webgl2 · ${String(gl.getParameter(gl.VERSION))}`,
    setState: (next) => { state = next; picked = [-1, -1]; dirty = true; loadTiles(next.tiles ? tileAtlasUrl(next.tiles) : null); },
    setLayout: (next) => { layout = next; if (canvas.width !== next.width) canvas.width = next.width; if (canvas.height !== next.height) canvas.height = next.height; },
    setPointer: (h, p) => { hover = h ? [h.x, h.y] : [-1, -1]; picked = p ? [p.x, p.y] : [-1, -1]; },
    frame: (seconds) => {
      if (!state || !layout) return null;
      gl.useProgram(program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      if (dirty) upload();
      const [w, h] = artSize;
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.viewport(0, 0, w, h);
      gl.uniform2f(loc.res, w, h);
      gl.uniform2f(loc.origin, 0, 0);
      gl.uniform1f(loc.cell, 16);
      gl.uniform1f(loc.time, seconds);
      gl.uniform2i(loc.hover, hover[0], hover[1]);
      gl.uniform2i(loc.picked, picked[0], picked[1]);
      gl.uniform1i(loc.tileOn, tilesReady ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(blit);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, artTex);
      gl.viewport(0, 0, layout.width, layout.height);
      gl.uniform2f(blitLoc.res, layout.width, layout.height);
      gl.uniform4f(blitLoc.rect, layout.ox, layout.oy, layout.cols * layout.cell, layout.rows * layout.cell);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // a state that names a tile library is on screen once its atlas is (until then the formula is drawn, unacknowledged)
      return state.tiles && !tilesReady ? null : state.key;
    },
    destroy: () => { if (tilesLoading) tilesLoading.onload = null; gl.deleteTexture(tilesTex); gl.deleteTexture(texture); gl.deleteTexture(artTex); gl.deleteFramebuffer(framebuffer); gl.deleteBuffer(buffer); gl.deleteProgram(program); gl.deleteProgram(blit); },
  };
}
