// ENGINE_2D_0 Part C: our WebGL2 battle-map renderer. No library, no engine, no
// sprites: one full-screen triangle, one fragment shader (battle-shader.ts), one
// small data texture with a texel per cell, the tokens as uniforms. It draws the
// battle-state JSON it is given and reports the key it drew; clicks are mapped to
// cells by the caller (layout.ts), which looks the intent up in the state.
import { sideRgb, type EngineBattleState, type EngineToken, type Material } from "../live2d/engine/battle-state.ts";
import type { SatVal } from "../live2d/engine/grade.ts";
import { measurePicture, setGradeUniforms } from "./grade-gl.ts";
import { areaCells, effectPhase, effectsBegun, moveAt, pendingEffects, scheduleEffects, TEMPLATE_SECONDS, type EffectCell, type EffectEnd, type EffectPhase, type EngineEffect } from "../live2d/engine/effects.ts";
import { battlePasses, MAX_AREAS, MAX_FX, MAX_TOKENS, TOKEN_ATLAS, VERTEX } from "./battle-shader.ts";
import { ELEMENT_CODE, KIND_CODE, PEAK_SECONDS } from "./effects-glsl.ts";
import { BLIT_FRAGMENT } from "./glsl.ts";
import type { GridLayout } from "./layout.ts";
import { weaponCode } from "./figures.ts";
import type { LinkState } from "./link-guard.ts";
import { bindStates, chainPlan, linkPasses, STATE_SAMPLERS, STATE_UNIT, stateInputs, stateTargets, uniformSetter, type UniformValue } from "./passes.ts";

const KIND = { ground: 0, wall: 1, cover: 2, difficult: 3, elevation: 4 } as const;
const MATERIAL: Record<Material, number> = { earth: 0, stone: 1, wood: 2, water: 3, snow: 4 };
const SIDE = { party: 0, foe: 1, other: 2 } as const;
const seed = (text: string) => { let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };

/** One texel per cell (see the shader): R kind | its material << 3, G light | seen << 2 | burning << 3 | lamp << 4, B reach, A ground material. */
/** ENGINE_2D_2 Part 4: where a theme's tile atlas is served (the fixture's library; a campaign's own would sit with its media). */
export const TILE_THEMES = ["mine", "village", "road", "inn", "hall", "ford", "lair", "winter"] as const;
export const tileAtlasUrl = (theme: string) => (TILE_THEMES as readonly string[]).includes(theme) ? `/preview/live2d/tiles/${theme}.png` : null;

/** EFFECTS_1: the cells of the area templates playing now (one slot each, bits 1–6 of B) and of the hovered template (bit 7). */
export type AreaMasks = { slots: EffectCell[][]; aim: EffectCell[] | null };
export function encodeCells(state: EngineBattleState, masks: AreaMasks | null = null): Uint8Array {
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
  const mark = (cells: readonly EffectCell[], bit: number) => { for (const [x, y] of cells) if (x >= 0 && y >= 0 && x < cols && y < rows) data[(y * cols + x) * 4 + 2] |= 1 << bit; };
  masks?.slots.slice(0, MAX_AREAS).forEach((cells, slot) => mark(cells, 1 + slot));
  if (masks?.aim) mark(masks.aim, 7);
  return data;
}

/** EFFECTS_1: the hover's range ring (centre cell and radius in cells) and area template (its cells), while aiming. */
export type BattleAim = { ring: { x: number; y: number; cells: number } | null; area: EffectCell[] | null };

/** EFFECTS_1 Part 2: what the effects playing now do to the drawing — the uniforms of the effects pass, the tokens moved
 * (a walk, a lunge), falling or ringed (a heal), the area templates' cells — computed from the queue's phases. Pure, so
 * a test reads the same answer the renderer draws. */
export type FxFrame = {
  fx: { kind: number; element: number; from: [number, number]; to: [number, number]; t: number; duration: number; strength: number; slot: number; progress: number; seed: number; centre: [number, number]; reach: number; missed: boolean }[];
  tokens: Map<string, { x: number; y: number; fall: number; glow: number; glowElement: number }>;
  slots: EffectCell[][];
  /** mark glyphs whose effect has not reached its moment yet, as `tokenId:glyph` (the page holds them back) */
  waitingMarks: string[];
  /** tokens walking now (or about to): the page holds back their names until they arrive */
  walking: string[];
};
const seedOf = (text: string) => { let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
export function fxFrame(state: EngineBattleState, phases: readonly { effect: EngineEffect; phase: EffectPhase }[]): FxFrame {
  const tokenOf = (ref: string) => state.tokens.find((row) => row.entityId === ref || row.id === ref) ?? null;
  const at = new Map(state.tokens.map((row) => [row.id, { x: row.x, y: row.y, fall: -1, glow: -1, glowElement: 0 }]));
  const waitingMarks: string[] = [], walking: string[] = [];
  // the walks first: a token walking (or about to) is where its walk has it, not where the record already has it
  for (const { effect, phase } of phases) {
    if (effect.kind !== "move" || !("cell" in effect.to) || !effect.from || !("cell" in effect.from)) continue;
    const token = state.tokens.find((row) => row.x === (effect.to as { cell: EffectCell }).cell[0] && row.y === (effect.to as { cell: EffectCell }).cell[1]);
    if (!token) continue;
    // MERGE_PLAY_2B: through TWO_HANDS_1's walk — along the path when the record has one, else the straight tween
    const k = phase.state === "waiting" ? 0 : phase.progress, [wx, wy] = moveAt(effect, k);
    at.get(token.id)!.x = wx; at.get(token.id)!.y = wy;
    if (k < 1) walking.push(token.id);
  }
  const posOf = (end: EffectEnd | null): { cell: [number, number]; token: EngineToken | null } | null => {
    if (!end) return null;
    if ("cell" in end) return { cell: [end.cell[0] + 0.5, end.cell[1] + 0.5], token: null };
    const token = tokenOf(end.entity);
    if (!token) return null;
    const p = at.get(token.id)!;
    return { cell: [p.x + 0.5, p.y + 0.5 - (token.down ? 0 : 0.3)], token };
  };
  const fx: FxFrame["fx"] = [];
  const slots: EffectCell[][] = [];
  for (const { effect, phase } of phases) {
    const to = posOf(effect.to), from = posOf(effect.from) ?? to;
    if (!to || !from) continue;
    if (effect.kind === "mark") { if (phase.state === "waiting" && to.token && effect.mark) waitingMarks.push(`${to.token.id}:${effect.mark}`); continue; }
    if (effect.kind === "fall") { if (to.token) at.get(to.token.id)!.fall = phase.state === "waiting" ? 0 : phase.still || phase.progress >= 1 ? -1 : phase.progress; continue; }
    if (phase.state !== "playing") continue;
    if (effect.kind === "move") continue;
    if (effect.kind === "lunge") {
      if (!from.token || phase.still) continue;
      const dx = to.cell[0] - from.cell[0], dy = to.cell[1] - from.cell[1], len = Math.hypot(dx, dy) || 1, push = Math.sin(Math.PI * phase.progress) / 3;
      const p = at.get(from.token.id)!; p.x += (dx / len) * push; p.y += (dy / len) * push;
      continue;
    }
    if (effect.kind === "glow") {
      if (to.token) { const p = at.get(to.token.id)!; p.glow = phase.still ? 0.5 : phase.progress; p.glowElement = ELEMENT_CODE[effect.element]; }
      continue;
    }
    if (effect.kind === "projectile" && phase.still) continue; // reduced motion: it has arrived
    if (fx.length >= MAX_FX) continue;
    const peak = PEAK_SECONDS[effect.element];
    const t = phase.still ? (effect.kind === "area" ? TEMPLATE_SECONDS + peak : peak) : phase.t;
    let slot = -1, centre: [number, number] = to.cell, reach = 0;
    if (effect.kind === "area" && effect.area && slots.length < MAX_AREAS) {
      const origin: EffectCell = [Math.floor(from.cell[0]), Math.floor(from.cell[1] + 0.3)], target: EffectCell = [Math.floor(to.cell[0]), Math.floor(to.cell[1] + (to.token && !to.token.down ? 0.3 : 0))];
      const cells = areaCells(effect.area, effect.area.origin === "self" ? origin : null, target, state.grid);
      if (cells.length) {
        slot = slots.length; slots.push(cells);
        centre = [cells.reduce((sum, [x]) => sum + x + 0.5, 0) / cells.length, cells.reduce((sum, [, y]) => sum + y + 0.5, 0) / cells.length];
        reach = Math.max(...cells.map(([x, y]) => Math.hypot(x + 0.5 - centre[0], y + 0.5 - centre[1])));
      }
    }
    fx.push({ kind: KIND_CODE[effect.kind], element: ELEMENT_CODE[effect.element], from: from.cell, to: to.cell, t, duration: effect.duration ?? 1, strength: effect.strength, slot,
      progress: phase.still ? 1 : phase.progress, seed: seedOf(effect.id), centre, reach, missed: effect.result === "miss" });
  }
  return { fx, tokens: at, slots, waitingMarks, walking };
}

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader did not compile");
  return shader;
}

/** What the ground is drawn with right now: the field's painting, the theme's tiles, or the formula. */
export type BattleLook = "painting" | "tiles" | "formula";
/** The picture's resolution in pixels a cell: the formula and the tiles keep their 16-pixel art cell drawn 2 × 2 (so the
 * thin lines and the figures have half-art-pixels to work with); a painting is drawn at its own 64. */
export const ART_PX = 32, PAINT_PX = 64;
/** ENGINE_2D_3B Part 3: a machine that takes longer than this over one frame (software drawing) gets the picture at half
 * the resolution from then on — 32 px a cell under a painting, the 16-pixel art cell otherwise — and, after any frame
 * slower than SLOW_REST_MS, a rest of three times that frame (4 s at most) before the next, so the page keeps
 * answering. A change of state, view, pointer or grid is always drawn at once. */
export const SLOW_FRAME_MS = 400, SLOW_REST_MS = 100;

export type BattleRenderer = {
  info: string;
  setState: (state: EngineBattleState) => void;
  /** ENGINE_2D_3B: the whole grid, faint (true), or lines only round the hero's legal moves (false, the default). */
  setGrid: (all: boolean) => void;
  /** What the ground of the frame last drawn was made of. */
  look: () => BattleLook;
  /** How many tokens of the frame last drawn were drawn with their picture (the rest: the procedural figure). */
  pictured: () => number;
  /** The picture's resolution in pixels a cell, as last drawn (halved on a machine that draws slowly). */
  px: () => number;
  setLayout: (layout: GridLayout) => void;
  setPointer: (hover: { x: number; y: number } | null, picked: { x: number; y: number } | null) => void;
  /** EFFECTS_1: the range ring and the area template while the pointer aims (null: none). */
  setAim: (aim: BattleAim | null) => void;
  /** EFFECTS_1: reduced motion — every effect drawn as its final frame. */
  setReduced: (reduced: boolean) => void;
  /** EFFECTS_1: the effects' clock held at this many seconds into the newest turn (screenshots, the owner's scrub); null: live. */
  setEffectClock: (seconds: number | null) => void;
  /** EFFECTS_1: how many effects the frame last drawn was drawing, and the marks still waiting for their moment. */
  effects: () => { playing: number; waitingMarks: string[]; walking: string[]; /** the effects begun on this screen */ begun: number };
  /** Draws one frame — unless the frame before it is still being drawn (ENGINE_2D_3B: a machine that draws slowly is
   * never sent frames faster than it finishes them, so the page keeps answering) — and returns the key of the state
   * whose frame has finished: the state on screen. */
  frame: (seconds: number) => string | null;
  /** HOTFIX: the field's program — linking, linked, slow (show the fallback; it may still link) or failed (link-guard.ts). */
  status: () => LinkState;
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
  // ENGINE_2D_1 Part 5: the map is drawn at its art resolution (the shader snaps the materials to 16 art pixels a cell)
  // into a texture, then scaled up to the cells on screen; a zoom or a pan only moves that rectangle.
  // HOTFIX: the field's own program links beside the page (link-guard.ts; ~35 s on D3D11); the small blit one at once.
  // SHADER_DIET_2: the field is four small passes (battlePasses), each linked beside the page and chained through state
  // textures (passes.ts) — the ground, the light and the marks, the tokens, the effects into the art texture.
  const PASSES = battlePasses(), PLAN = chainPlan(PASSES);
  const fieldLink = linkPasses(gl, VERTEX, PASSES.map((row) => row.fragment)), blit = link(BLIT_FRAGMENT);
  const states = stateTargets(gl, 3, STATE_UNIT);
  const setUniforms = uniformSetter(gl);
  /** The field's uniforms by name, set on each pass's program as it draws (a pass skips those it does not use). */
  const values = new Map<string, UniformValue>(STATE_SAMPLERS);
  const put = (name: string, kind: UniformValue["kind"], value: UniformValue["value"]) => values.set(name, { kind, value });
  // the cells on unit 0; ENGINE_2D_2 Part 4: the theme's tile atlas on unit 1; ENGINE_2D_3B: the painting on 2, the token pictures on 4
  put("uCells", "1i", 0); put("uTiles", "1i", 1); put("uPaint", "1i", 2); put("uTokens", "1i", 4);
  const gradeLocs = new Map<WebGLProgram, { grade: WebGLUniformLocation | null; gradeOn: WebGLUniformLocation | null }>();
  const gradeLoc = (made: WebGLProgram) => {
    if (!gradeLocs.has(made)) gradeLocs.set(made, { grade: gl.getUniformLocation(made, "uGrade"), gradeOn: gl.getUniformLocation(made, "uGradeOn") });
    return gradeLocs.get(made)!;
  };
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
  /** The field's programs once every pass has linked; null until. */
  const programOf = () => fieldLink.programs();
  // ENGINE_2D_2 Part 4: the theme's tile atlas on unit 1, loaded when the state names one; until then the formula draws.
  const tilesTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, tilesTex);
  for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  // A picture the state names (the tile atlas, the painting) loads beside the drawing: until it is in, and if it never
  // comes, the layer below is drawn — the map is never held up by a picture.
  // MERGE_PLAY_2 a4.1: `measure` — read the picture's own mean saturation and value once it loads (the painting's grade).
  const pictureLayer = (unit: number, texture: WebGLTexture | null, measure = false) => {
    const layer = { url: null as string | null, ready: false, failed: false, loading: null as HTMLImageElement | null, mean: null as SatVal | null,
      load: (url: string | null) => {
        if (url === layer.url) return;
        layer.url = url; layer.ready = false; layer.failed = false; layer.mean = null;
        if (layer.loading) { layer.loading.onload = null; layer.loading.onerror = null; }
        if (!url) return;
        const image = new Image();
        layer.loading = image;
        image.onload = () => {
          if (layer.loading !== image) return;
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
          gl.activeTexture(gl.TEXTURE0);
          if (measure) layer.mean = measurePicture(image);
          layer.ready = true; urgent = true;
        };
        image.onerror = () => { if (layer.loading === image) { layer.failed = true; urgent = true; } };
        image.src = url;
      },
      /** nothing to wait for: no picture named, or it is in, or it failed */
      settled: () => !layer.url || layer.ready || layer.failed,
      drop: () => { if (layer.loading) { layer.loading.onload = null; layer.loading.onerror = null; } } };
    return layer;
  };
  const tiles = pictureLayer(1, tilesTex);
  // ENGINE_2D_3B Part 1: the field's painting on unit 2, smooth; it replaces the ground and the drawn features once loaded.
  const paintTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D, paintTex);
  for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  const painting = pictureLayer(2, paintTex, true);
  // ENGINE_2D_3B Part 2: the token pictures on unit 4 — each loaded once by its url, then drawn into one atlas, a slot
  // per token of the state. A token whose picture has not come (or never does) keeps its procedural figure.
  const tokensTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE4);
  gl.bindTexture(gl.TEXTURE_2D, tokensTex);
  for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
  const portraits = new Map<string, { image: HTMLImageElement; state: "loading" | "ready" | "failed" }>();
  let alive = true;
  const portraitOf = (url: string) => {
    let row = portraits.get(url);
    if (!row) {
      const image = new Image();
      const made: { image: HTMLImageElement; state: "loading" | "ready" | "failed" } = { image, state: "loading" };
      row = made;
      portraits.set(url, made);
      image.onload = () => { made.state = "ready"; if (alive) dirty = true; };
      image.onerror = () => { made.state = "failed"; if (alive) dirty = true; };
      image.src = url;
    }
    return row;
  };
  let pictured = 0;
  /** The tokens as they are drawn: back to front (by row, then column), 32 at most. */
  const drawOrder = (next: EngineBattleState) => [...next.tokens].sort((a, b) => a.y - b.y || a.x - b.x).slice(0, MAX_TOKENS);
  const uploadAtlas = (tokens: EngineBattleState["tokens"]) => {
    const { cols, rows, slot } = TOKEN_ATLAS;
    const ready = tokens.map((row) => (row.portrait && portraitOf(row.portrait.url).state === "ready" ? portraitOf(row.portrait.url).image : null));
    const discs = tokens.map((row) => row.portrait?.shape === "disc");
    pictured = ready.filter(Boolean).length;
    if (!pictured) return ready;
    const atlas = document.createElement("canvas");
    atlas.width = cols * slot; atlas.height = rows * slot;
    const context = atlas.getContext("2d");
    if (!context) { pictured = 0; return ready.map(() => null); }
    ready.forEach((image, i) => {
      if (!image) return;
      const x = (i % cols) * slot, y = Math.floor(i / cols) * slot;
      if (!discs[i]) { context.drawImage(image, x, y, slot, slot); return; }
      // MAPS_2 Part 2: a portrait (or a kind's token) cut to a disc a little inside the slot — the face in the middle
      context.save();
      context.beginPath();
      context.arc(x + slot / 2, y + slot / 2, slot * 0.4, 0, Math.PI * 2);
      context.clip();
      const side = Math.min(image.naturalWidth || slot, image.naturalHeight || slot);
      context.drawImage(image, ((image.naturalWidth || slot) - side) / 2, ((image.naturalHeight || slot) - side) / 2, side, side, x + slot * 0.1, y + slot * 0.1, slot * 0.8, slot * 0.8);
      context.restore();
    });
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, tokensTex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    return ready;
  };
  const artTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D, artTex);
  for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
  const framebuffer = gl.createFramebuffer();
  let artSize: [number, number] = [0, 0];
  const blitLoc = { res: gl.getUniformLocation(blit, "uRes"), rect: gl.getUniformLocation(blit, "uRect"), art: gl.getUniformLocation(blit, "uArt") };
  gl.useProgram(blit); gl.uniform1i(blitLoc.art, 3);
  gl.activeTexture(gl.TEXTURE0);

  let state: EngineBattleState | null = null;
  let layout: GridLayout | null = null;
  let dirty = true, gridAll = false, drawn: BattleLook = "formula";
  // the frame in flight: a fence after its last command, the key it will show; `shown` — the key of the last frame that finished
  let fence: WebGLSync | null = null, issued: string | null = null, shown: string | null = null;
  let slow = false, issuedAt = 0, restUntil = 0, urgent = true, drawnPx = ART_PX;
  const tok = new Float32Array(MAX_TOKENS * 4), tokB = new Float32Array(MAX_TOKENS * 4), tokC = new Float32Array(MAX_TOKENS * 4);
  const fxA = new Float32Array(MAX_FX * 4), fxB = new Float32Array(MAX_FX * 4), fxC = new Float32Array(MAX_FX * 4), fxD = new Float32Array(MAX_FX * 4);
  // EFFECTS_1: when each effect id began on this screen; reduced motion; a held clock; the aim; the masks last uploaded
  const seen = new Map<string, number>();
  let reduced = false, clock: number | null = null, aim: BattleAim | null = null, masksKey = "", lastFx: FxFrame = { fx: [], tokens: new Map(), slots: [], waitingMarks: [], walking: [] };
  const phasesNow = (now: number) => {
    if (!state?.effects?.length) return [];
    // a turn's effects begin when its state is on screen (the frame acknowledged), not when its first frame is sent
    if (clock === null) return shown === state.key ? scheduleEffects(state.effects, seen, now, reduced, "pending") : pendingEffects(state.effects, seen);
    const newest = Math.max(...state.effects.map((row) => row.at));
    return state.effects.filter((row) => row.at === newest).map((effect) => ({ effect, phase: effectPhase(effect, 0, clock! * 1000, reduced) })).filter((row) => row.phase.state !== "done");
  };
  let hover: [number, number] = [-1, -1], picked: [number, number] = [-1, -1];

  let pictureFlags: boolean[] = [];
  const uploadCells = () => {
    if (!state) return;
    const { cols, rows } = state.grid;
    // while aiming, the legal moves step back: the ring and the template are what the pointer is choosing with
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, encodeCells(aim ? { ...state, reach: [] } : state, { slots: lastFx.slots, aim: aim?.area ?? null }));
  };
  /** The tokens' uniforms: where each stands this frame (a walk, a lunge), whether it is falling or ringed. */
  const uploadTokens = (frameFx: FxFrame) => {
    if (!state) return;
    tok.fill(0); tokB.fill(0); tokC.fill(0);
    const tokens = drawOrder(state);
    tokens.forEach((row, i) => {
      const moved = frameFx.tokens.get(row.id);
      tok.set([moved?.x ?? row.x, moved?.y ?? row.y, SIDE[row.side], (row.hero ? 1 : 0) | (row.active ? 2 : 0) | (row.down ? 4 : 0) | (pictureFlags[i] ? 8 : 0)], i * 4);
      tokB.set([row.hp ? Math.max(0, Math.min(1, row.hp.current / row.hp.max)) : 0, row.hp ? 1 : 0, weaponCode(row.role), seed(row.id)], i * 4);
      tokC.set([moved?.fall ?? -1, moved?.glow ?? -1, moved?.glowElement ?? 0, 0], i * 4);
    });
    put("uTok", "4fv", tok); put("uTokB", "4fv", tokB); put("uTokC", "4fv", tokC); put("uTokCount", "1i", tokens.length);
  };
  const uploadFx = (frameFx: FxFrame) => {
    fxA.fill(0); fxB.fill(0); fxC.fill(0); fxD.fill(0);
    frameFx.fx.forEach((row, i) => {
      fxA.set([...row.from, ...row.to], i * 4);
      fxB.set([row.kind, row.element, row.t, row.duration], i * 4);
      fxC.set([row.strength, row.slot, row.progress, row.seed], i * 4);
      fxD.set([...row.centre, row.reach, row.missed ? 1 : 0], i * 4);
    });
    put("uFx", "4fv", fxA); put("uFxB", "4fv", fxB); put("uFxC", "4fv", fxC); put("uFxD", "4fv", fxD); put("uFxCount", "1i", frameFx.fx.length);
    const ring = aim?.ring;
    put("uAim", "4f", [ring ? ring.x + 0.5 : 0, ring ? ring.y + 0.5 : 0, ring?.cells ?? 0, ring ? 1 : 0]);
  };
  const upload = () => {
    if (!state) return;
    const { cols, rows } = state.grid;
    pictureFlags = uploadAtlas(drawOrder(state)).map(Boolean);
    uploadCells();
    put("uGrid", "2i", [cols, rows]);
    put("uSideParty", "3fv", sideRgb(state.sideColors, "party"));
    put("uSideFoe", "3fv", sideRgb(state.sideColors, "foe"));
    dirty = false;
  };
  /** The picture the map is drawn into: the grid at `px` pixels a cell, scaled to the canvas pixel for pixel (the art
   * cell) or smoothly (a painting). */
  const sizeArt = (px: number, smooth: boolean) => {
    if (!state) return;
    const w = state.grid.cols * px, h = state.grid.rows * px;
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, artTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, smooth ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, smooth ? gl.LINEAR : gl.NEAREST);
    gl.activeTexture(gl.TEXTURE0);
    if (artSize[0] === w && artSize[1] === h) return;
    artSize = [w, h];
    gl.activeTexture(gl.TEXTURE3);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, artTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0);
  };

  return {
    info: `webgl2 · ${String(gl.getParameter(gl.VERSION))}`,
    setState: (next) => {
      state = next; picked = [-1, -1]; dirty = true; urgent = true;
      tiles.load(next.tiles ? tileAtlasUrl(next.tiles) : null); painting.load(next.battlePainting?.url ?? null);
      for (const row of drawOrder(next)) if (row.portrait) portraitOf(row.portrait.url);
    },
    pictured: () => pictured,
    setGrid: (all) => { gridAll = all; urgent = true; },
    px: () => drawnPx,
    look: () => drawn,
    setLayout: (next) => { layout = next; urgent = true; if (canvas.width !== next.width) canvas.width = next.width; if (canvas.height !== next.height) canvas.height = next.height; },
    setPointer: (h, p) => { hover = h ? [h.x, h.y] : [-1, -1]; picked = p ? [p.x, p.y] : [-1, -1]; urgent = true; },
    setAim: (next) => { aim = next; urgent = true; },
    setReduced: (next) => { reduced = next; urgent = true; },
    setEffectClock: (seconds) => { clock = seconds; urgent = true; },
    effects: () => ({ playing: lastFx.fx.length + lastFx.walking.length + [...lastFx.tokens.values()].filter((row) => row.fall >= 0 || row.glow >= 0).length, waitingMarks: lastFx.waitingMarks, walking: lastFx.walking, begun: effectsBegun(seen, performance.now()) }),
    frame: (seconds) => {
      const programs = programOf();
      if (!state || !layout || !programs) return null;
      const now = performance.now();
      if (fence) {
        if (gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) return shown;
        gl.deleteSync(fence); fence = null; shown = issued;
        const took = now - issuedAt;
        if (took > SLOW_FRAME_MS && !slow) { slow = true; urgent = true; }
        restUntil = took > SLOW_REST_MS ? now + Math.min(4000, took * 3) : 0;
      }
      if (dirty) urgent = true;
      if (now < restUntil && !urgent) return shown;
      urgent = false;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      if (dirty) upload();
      // EFFECTS_1: the effects at this moment — their uniforms, the tokens they move, the area cells they cover
      const phases = phasesNow(now);
      const frameFx = fxFrame(state, phases);
      const key = JSON.stringify([frameFx.slots, aim?.area ?? null, !!aim]);
      lastFx = frameFx;
      if (key !== masksKey) { masksKey = key; uploadCells(); }
      uploadTokens(frameFx);
      uploadFx(frameFx);
      // while anything moves, the next frame is drawn as soon as this one has finished
      if (phases.some((row) => row.effect.kind !== "mark" || row.phase.state === "waiting")) urgent = true;
      // a painting and the token pictures are smooth pictures: with either, the map is drawn at 64 px a cell and scaled smoothly
      const smooth = painting.ready || pictured > 0;
      const px = (smooth ? PAINT_PX : ART_PX) / (slow ? 2 : 1);
      drawnPx = px;
      sizeArt(px, smooth);
      const [w, h] = artSize;
      gl.viewport(0, 0, w, h);
      put("uRes", "2f", [w, h]); put("uOrigin", "2f", [0, 0]); put("uCell", "1f", px); put("uTime", "1f", seconds);
      put("uHover", "2i", hover); put("uPicked", "2i", picked);
      put("uTileOn", "1i", tiles.ready ? 1 : 0); put("uPaintOn", "1i", painting.ready ? 1 : 0); put("uGridAll", "1i", gridAll ? 1 : 0);
      // SHADER_DIET_2: the passes in their plan (passes.ts), the last into the art texture
      states.resize(w, h);
      programs.forEach((program, i) => {
        const step = PLAN[i], pair = (n: number | null) => (n === null ? null : states.pairs[n]);
        gl.useProgram(program);
        setUniforms(program, values);
        setUniforms(program, [["uChain", { kind: "1i", value: step.chain }]]);
        setGradeUniforms(gl, gradeLoc(program), painting.mean, state!.grade);
        bindStates(gl, STATE_UNIT, stateInputs(pair(step.input), pair(step.base)));
        gl.bindFramebuffer(gl.FRAMEBUFFER, step.target === null ? framebuffer : states.pairs[step.target].framebuffer);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      });
      bindStates(gl, STATE_UNIT, stateInputs(null, null));
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(blit);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, artTex);
      gl.viewport(0, 0, layout.width, layout.height);
      gl.uniform2f(blitLoc.res, layout.width, layout.height);
      gl.uniform4f(blitLoc.rect, layout.ox, layout.oy, layout.cols * layout.cell, layout.rows * layout.cell);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      drawn = painting.ready ? "painting" : tiles.ready ? "tiles" : "formula";
      // a state that names a painting or a tile library is on screen once that picture is in — or has failed, and the
      // layer below stands in for good (until then the interim look is drawn, unacknowledged)
      const waiting = drawOrder(state).some((row) => row.portrait && portraitOf(row.portrait.url).state === "loading");
      issued = painting.settled() && tiles.settled() && !waiting ? state.key : null;
      fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      issuedAt = performance.now();
      return shown;
    },
    status: () => fieldLink.state(),
    // HOTFIX: the field's program released to the guard (held, not deleted, while it still compiles)
    destroy: () => { alive = false; if (fence) gl.deleteSync(fence); tiles.drop(); painting.drop(); gl.deleteTexture(tokensTex); gl.deleteTexture(paintTex); gl.deleteTexture(tilesTex); gl.deleteTexture(texture); gl.deleteTexture(artTex); gl.deleteFramebuffer(framebuffer); gl.deleteBuffer(buffer); fieldLink.release(); states.destroy(); gl.deleteProgram(blit); },
  };
}
