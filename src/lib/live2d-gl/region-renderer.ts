// ENGINE_2D_1 Part 3: our WebGL2 renderer of the region map and of a settlement at
// town scale (region-shader.ts). It draws the region-state JSON it is given at the
// map's art resolution, scales it up, reports the key it drew, and says where each
// mark sits on screen so the caller can pick a click; the words come from the state.
import { routeBend, townCoastY, townRiverCourse, townWaterOf, type EngineRegionState, type Terrain } from "../live2d/engine/region-state.ts";
import type { SatVal } from "../live2d/engine/grade.ts";
import { MAP_PAINT_FRAGMENT, MAX_MARKS, MAX_RIVER, MAX_ROUTES, regionPasses } from "./region-shader.ts";
import { BLIT_FRAGMENT, PASS_VERTEX as SCENE_VERTEX } from "./glsl.ts";
import { MAP_THEMES, paletteLut, paletteOf } from "./themes.ts";
import { markThing } from "./region-things.ts";
import { rectView, VIEW_ONE, type RectLayout, type View } from "./view.ts";
import { measurePicture, setGradeUniforms } from "./grade-gl.ts";
import type { LinkState } from "./link-guard.ts";
import { bindStates, chainPlan, linkPasses, STATE_SAMPLERS, STATE_UNIT, stateInputs, stateTargets, uniformSetter, type UniformValue } from "./passes.ts";
import { lotOf, pathPoint, planPath, type TownPlan } from "../live2d/engine/town-plan.ts";
import { flipRows, rasterTownPlan, type PlanRasterMark } from "../live2d/engine/town-plan-raster.ts";

export { routeBend };
/** MERGE_PLAY_2 a6: how long a map's painting takes to fade in over the (b) render (reduced motion: at once). */
export const MAP_FADE_MS = 1000;

export const MAP_ART = { width: 320, height: 192 } as const;
const TERRAIN_BIT: Record<Terrain, number> = { moor: 1, hills: 2, river: 4, forest: 8, road: 16, coast: 32 };
const KNOW = { visited: 0, known: 1, rumoured: 2 } as const;
const bits = (terrain: readonly Terrain[]) => terrain.reduce((sum, row) => sum | TERRAIN_BIT[row], 0);
const seedOf = (text: string) => { let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };

/** Where the party figure stands: beside its mark, at the square of the town, or along its route. */
export function partyPoint(state: EngineRegionState): { x: number; y: number } | null {
  if (state.plan) { const at = planPartyPoint(state, state.plan); if (at) return at; }
  const mark = (id: string) => state.marks.find((row) => row.locationId === id) ?? null;
  const route = state.party.route;
  if (route) {
    const a = route.from === state.anchorId && state.scale === "town" ? { x: 0.5, y: 0.5 } : mark(route.from), b = mark(route.to);
    if (!a || !b) return null;
    const c = routeBend(a, b), t = route.progress;
    const lerp = (p: number, q: number, r: number) => (1 - t) * (1 - t) * p + 2 * (1 - t) * t * q + t * t * r;
    return { x: lerp(a.x, c.x, b.x), y: lerp(a.y, c.y, b.y) };
  }
  if (!state.party.at) return null;
  if (state.scale === "town" && state.party.at === state.anchorId) return { x: 0.5, y: 0.52 };
  const at = mark(state.party.at);
  return at ? { x: at.x + 10 / MAP_ART.width, y: at.y + 3 / MAP_ART.height } : null;
}
/** TOWN_SEED_1 Part 2: on a seeded settlement's plan the party stands on its stop's lot (the settlement itself: its
 * square) and walks the plan's streets between them (the walk's legs run from the square, walk.ts `townTravel`). Null when
 * the plan does not hold the place (a way out at the town's edge): the ordinary point then. */
function planPartyPoint(state: EngineRegionState, plan: TownPlan): { x: number; y: number } | null {
  const stop = (id: string) => (id === state.anchorId ? null : id);
  const known = (id: string) => id === state.anchorId || !!lotOf(plan, id);
  const route = state.party.route;
  if (route) {
    if (!known(route.from) || !known(route.to)) return null;
    const path = planPath(plan, stop(route.from), stop(route.to));
    return path ? pathPoint(plan, path, route.progress) : null;
  }
  if (!state.party.at) return null;
  if (state.party.at === state.anchorId) return { x: (plan.square.x + 0.5) / plan.cols, y: (plan.square.y + 0.5) / plan.rows };
  return lotOf(plan, state.party.at)?.at ?? null;
}
/** TOWN_SEED_1 Part 2: the plan's stops as the raster draws them (a ring on hover and on the picked one; a rumour dimmer). */
export function planMarks(state: EngineRegionState, hover: string | null, picked: string | null): PlanRasterMark[] {
  return state.marks.map((row) => ({ x: row.x, y: row.y, ring: row.locationId === picked ? 2 : row.locationId === hover ? 1 : 0, dim: row.knowledge === "rumoured" }));
}

/** The river the land invents: past the places whose words name water (region), or across the town (town); none else.
 * It is land, unlabelled and unclickable; it never marks a place. */
export function riverCourse(state: EngineRegionState): { x: number; y: number }[] {
  if (state.scale === "town") {
    // ENGINE_2D_3C: a coast town's water is the sea along the bottom (coastLine); it takes the river's place
    if (townWaterOf(state.terrain) !== "river") return [];
    return townRiverCourse(state.seed); // the town layout keeps the places off it, and lays a crossing on it (region-state)
  }
  const wet = state.marks.filter((row) => row.terrain.includes("river")).sort((a, b) => a.x - b.x);
  if (!wet.length) return [];
  const by = wet.map((row) => ({ x: row.x, y: row.y + 0.07 }));
  const first = by[0], last = by[by.length - 1];
  const prev = by.length > 1 ? by[by.length - 2] : { x: last.x - 0.2, y: last.y + 0.1 };
  const dx = last.x - prev.x, dy = last.y - prev.y, k = Math.hypot(dx, dy) || 1;
  return [{ x: -0.02, y: first.y + 0.12 }, ...by, { x: last.x + (dx / k) * 0.4, y: last.y + (dy / k) * 0.4 }].slice(0, MAX_RIVER);
}

/** ENGINE_2D_3C: at town scale, the height (0..1) below which a coast town's sea lies; 0 — no sea. */
export const coastLine = (state: EngineRegionState) => (state.scale === "town" && townWaterOf(state.terrain) === "coast" ? townCoastY(state.seed) : 0);

/** A mark's box on screen (CSS pixels from the canvas's top-left). */
export type MapPick = { key: string; left: number; top: number; width: number; height: number };
export function regionPicks(state: EngineRegionState, rect: RectLayout): MapPick[] {
  const scale = rect.w / MAP_ART.width / rect.dpr;
  const half = Math.max(16, 11 * scale);
  return state.marks.map((row) => {
    // a thing of the shader stands above its point; a stop on the plan is a dot at its lot's centre (TOWN_SEED_1)
    const cx = (rect.x + row.x * rect.w) / rect.dpr, cy = (rect.y + row.y * rect.h) / rect.dpr - (state.plan ? 0 : 4 * scale);
    return { key: row.locationId, left: cx - half, top: cy - half, width: 2 * half, height: 2 * half };
  });
}
export const regionRect = (widthCss: number, heightCss: number, dpr: number, view: View = VIEW_ONE): RectLayout => rectView(widthCss, heightCss, dpr, MAP_ART.width / MAP_ART.height, view);

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader did not compile");
  return shader;
}

export type RegionRenderer = {
  info: string;
  setState: (state: EngineRegionState) => void;
  /** MERGE_PLAY_2 a6: what the map shows now — the (b) render, or its painting (once loaded; faded in over the (b)). */
  look: () => "map" | "painting";
  /** MERGE_PLAY_2 a6: reduced motion — the painting is cut in, not faded. */
  setReducedMotion: (reduced: boolean) => void;
  setRect: (rect: RectLayout) => void;
  setPointer: (hover: string | null, picked: string | null) => void;
  /** MAPS_2 Part 2 item 6: whether the party's walker figure is drawn (not when the page draws the party's discs). */
  setFigure: (shown: boolean) => void;
  /** Draws one frame; the key drawn (null while the map's program links). */
  frame: (seconds: number) => string | null;
  /** HOTFIX: the map's program — linking, linked, slow (show the fallback; it may still link) or failed (link-guard.ts). */
  status: () => LinkState;
  destroy: () => void;
};

/** ENGINE_2D_2 Part 3: `sketch` — the flat map an image model paints over; `preserve` — keep the buffer for read-back.
 * ENGINE_2D_3A: `ticks` — in the sketch, each thing's magenta corner tick (the read-back finds the things by it). */
export function createRegionRenderer(canvas: HTMLCanvasElement, options: { sketch?: boolean; preserve?: boolean; ticks?: boolean } = {}): RegionRenderer | null {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: !!options.preserve });
  if (!gl) return null;
  const link = (fragment: string) => {
    const made = gl.createProgram()!;
    gl.attachShader(made, compile(gl, gl.VERTEX_SHADER, SCENE_VERTEX));
    gl.attachShader(made, compile(gl, gl.FRAGMENT_SHADER, fragment));
    gl.bindAttribLocation(made, 0, "aPos");
    gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made) ?? "program did not link");
    return made;
  };
  // HOTFIX: the map's own program links beside the page (link-guard.ts; ~40 s on D3D11); the small blit and paint ones at once.
  // SHADER_DIET_2: the map is four small passes (regionPasses), each linked beside the page and chained through state
  // textures (passes.ts) — the land, the places' things (two families), the marks and the party into the art texture.
  const PASSES = regionPasses(), PLAN = chainPlan(PASSES);
  const regionLink = linkPasses(gl, SCENE_VERTEX, PASSES.map((row) => row.fragment)), blit = link(BLIT_FRAGMENT);
  const states = stateTargets(gl, 3, STATE_UNIT);
  const setUniforms = uniformSetter(gl);
  /** The map's uniforms by name, set on each pass's program as it draws (a pass skips those it does not use). */
  const values = new Map<string, UniformValue>(STATE_SAMPLERS);
  const put = (name: string, kind: UniformValue["kind"], value: UniformValue["value"]) => values.set(name, { kind, value });
  put("uLut", "1i", 2); put("uSketch", "1i", options.sketch ? 1 : 0); put("uTicks", "1i", options.ticks ? 1 : 0); put("uTaps", "1i", 5); put("uLayer", "1i", 0);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const makeTexture = (unit: number, width: number, height: number, data: Uint8Array | null) => {
    const made = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, made);
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    return made;
  };
  const luts = { region: paletteLut(paletteOf(MAP_THEMES.region)), town: paletteLut(paletteOf(MAP_THEMES.town)) };
  const lutTex = makeTexture(2, 1024, 32, luts.region), artTex = makeTexture(3, MAP_ART.width, MAP_ART.height, null);
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, artTex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  /** The map's programs once every pass has linked; null until. */
  const programOf = () => regionLink.programs();
  /** The passes into `target` (the art framebuffer, or the records' layer over a painting: the last pass alone, uLayer 1). */
  const drawPasses = (programs: WebGLProgram[], target: WebGLFramebuffer | null, layer: 0 | 1) => {
    states.resize(MAP_ART.width, MAP_ART.height);
    gl.viewport(0, 0, MAP_ART.width, MAP_ART.height);
    put("uLayer", "1i", layer);
    programs.forEach((program, i) => {
      if (layer === 1 && i < programs.length - 1) return;
      const step = PLAN[i], pair = (n: number | null) => (n === null ? null : states.pairs[n]);
      gl.useProgram(program);
      setUniforms(program, values);
      setUniforms(program, [["uChain", { kind: "1i", value: step.chain }]]);
      bindStates(gl, STATE_UNIT, layer === 1 ? stateInputs(null, null) : stateInputs(pair(step.input), pair(step.base)));
      gl.bindFramebuffer(gl.FRAMEBUFFER, step.target === null ? target : states.pairs[step.target].framebuffer);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    bindStates(gl, STATE_UNIT, stateInputs(null, null));
    put("uLayer", "1i", 0);
  };
  const blitLoc = { res: gl.getUniformLocation(blit, "uRes"), rect: gl.getUniformLocation(blit, "uRect"), art: gl.getUniformLocation(blit, "uArt") };
  gl.useProgram(blit); gl.uniform1i(blitLoc.art, 3);
  // MERGE_PLAY_2 a6: the map's painting (unit 4, smooth) and the layer of records drawn over it (unit 5, art resolution);
  // the last pass mixes them over the (b) render. Never in the sketch: the painter's sketch stays flat and colour-coded.
  const paint = !options.sketch ? link(MAP_PAINT_FRAGMENT) : null;
  const paintLoc = paint ? { res: gl.getUniformLocation(paint, "uRes"), rect: gl.getUniformLocation(paint, "uRect"), art: gl.getUniformLocation(paint, "uArt"), paint: gl.getUniformLocation(paint, "uPaint"),
    over: gl.getUniformLocation(paint, "uOver"), fade: gl.getUniformLocation(paint, "uFade"), grade: gl.getUniformLocation(paint, "uGrade"), gradeOn: gl.getUniformLocation(paint, "uGradeOn") } : null;
  const paintTex = paint ? makeTexture(4, 1, 1, new Uint8Array([0, 0, 0, 255])) : null;
  if (paintTex) { gl.activeTexture(gl.TEXTURE4); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); }
  const overTex = paint ? makeTexture(5, MAP_ART.width, MAP_ART.height, null) : null;
  const overBuffer = paint ? gl.createFramebuffer() : null;
  if (overBuffer && overTex) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, overBuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, overTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  if (paint && paintLoc) { gl.useProgram(paint); gl.uniform1i(paintLoc.art, 3); gl.uniform1i(paintLoc.paint, 4); gl.uniform1i(paintLoc.over, 5); }
  const painting = { url: null as string | null, ready: false, loading: null as HTMLImageElement | null, mean: null as SatVal | null, at: 0 };
  let reduced = false;
  const loadPainting = (url: string | null) => {
    if (!paint || url === painting.url) return;
    if (painting.loading) { painting.loading.onload = null; painting.loading.onerror = null; }
    Object.assign(painting, { url, ready: false, loading: null, mean: null, at: 0 });
    if (!url) return;
    const image = new Image();
    painting.loading = image;
    image.decoding = "async";
    image.onload = () => {
      if (painting.loading !== image) return;
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, paintTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
      painting.mean = measurePicture(image);
      painting.ready = true; painting.at = performance.now();
    };
    // a painting that does not come leaves the (b) render, and says nothing
    image.onerror = () => { if (painting.loading === image) painting.loading = null; };
    image.src = url;
  };

  let state: EngineRegionState | null = null, rect: RectLayout | null = null, dirty = true, figure = true;
  let hover: string | null = null, picked: string | null = null;
  // TOWN_SEED_1 Part 2: what the plan's raster last drew (the state, the pointer), so a still map is drawn once
  let planDrawn = "";
  const uploadRaster = (unit: number, texture: WebGLTexture, pixels: Uint8Array) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MAP_ART.width, MAP_ART.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  };
  /** The plan at the map's art resolution (4 pixels a tile), its stops and the walker; over a painting, the stops and the
   * walker on their own layer. The sketch for the painter: the plan alone, flat, no stops (the painter is never shown a mark). */
  const framePlan = (now: EngineRegionState, plan: TownPlan, at: RectLayout): string => {
    const drawn = `${now.key}|${hover}|${picked}|${figure}`;
    if (drawn !== planDrawn) {
      planDrawn = drawn;
      const stops = options.sketch ? [] : planMarks(now, hover, picked), party = options.sketch || !figure ? null : partyPoint(now); // MERGE_ROUND_2: no walker where discs stand (MAPS_2)
      uploadRaster(3, artTex, flipRows(rasterTownPlan(plan, { px: 4, style: options.sketch ? "sketch" : "map", marks: stops, party })));
      if (overTex) uploadRaster(5, overTex, flipRows(rasterTownPlan(plan, { px: 4, marks: stops, party, overlayOnly: true })));
    }
    if (paint && paintLoc && painting.ready) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(paint);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, artTex);
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, paintTex);
      gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, overTex);
      gl.viewport(0, 0, at.width, at.height);
      gl.uniform2f(paintLoc.res, at.width, at.height);
      gl.uniform4f(paintLoc.rect, at.x, at.y, at.w, at.h);
      gl.uniform1f(paintLoc.fade, reduced ? 1 : Math.min(1, (performance.now() - painting.at) / MAP_FADE_MS));
      setGradeUniforms(gl, paintLoc, painting.mean, now.grade);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return now.key;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(blit);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, artTex);
    gl.viewport(0, 0, at.width, at.height);
    gl.uniform2f(blitLoc.res, at.width, at.height);
    gl.uniform4f(blitLoc.rect, at.x, at.y, at.w, at.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return now.key;
  };
  const upload = () => {
    if (!state) return;
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, lutTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1024, 32, 0, gl.RGBA, gl.UNSIGNED_BYTE, state.scale === "town" ? luts.town : luts.region);
    put("uScale", "1i", state.scale === "town" ? 1 : 0);
    put("uSeed", "1f", seedOf(state.seed));
    put("uTerrain", "1i", bits(state.terrain));
    const routes = state.routes.slice(0, MAX_ROUTES), route = new Float32Array(MAX_ROUTES * 4), routeB = new Float32Array(MAX_ROUTES * 4);
    const at = (id: string) => (state!.scale === "town" && id === state!.anchorId ? { x: 0.5, y: 0.5 } : state!.marks.find((row) => row.locationId === id) ?? { x: 0.5, y: 0.5 });
    routes.forEach((row, i) => { const a = at(row.from), b = at(row.to), c = routeBend(a, b); route.set([a.x, a.y, b.x, b.y], i * 4); routeB.set([c.x, c.y, row.road ? 1 : 0, row.party ? 1 : 0], i * 4); });
    put("uRoute", "4fv", route); put("uRouteB", "4fv", routeB); put("uRouteCount", "1i", routes.length);
    const river = riverCourse(state), riverData = new Float32Array(MAX_RIVER * 2);
    river.forEach((row, i) => riverData.set([row.x, row.y], i * 2));
    put("uRiver", "2fv", riverData); put("uRiverCount", "1i", river.length);
    put("uCoast", "1f", coastLine(state));
    const party = partyPoint(state);
    put("uParty", "4f", [party?.x ?? 0, party?.y ?? 0, party && figure ? 1 : 0, 0]);
    dirty = false;
  };
  const marks = () => {
    if (!state) return;
    const mark = new Float32Array(MAX_MARKS * 4), markB = new Float32Array(MAX_MARKS * 4);
    state.marks.slice(0, MAX_MARKS).forEach((row, i) => {
      mark.set([row.x, row.y, markThing(row).code, KNOW[row.knowledge] | (row.way ? 4 : 0) | (row.crossing ? 8 : 0)], i * 4);
      markB.set([bits(row.terrain), row.locationId === picked ? 2 : row.locationId === hover ? 1 : 0, 0, 0], i * 4);
    });
    put("uMark", "4fv", mark); put("uMarkB", "4fv", markB); put("uMarkCount", "1i", Math.min(MAX_MARKS, state.marks.length));
  };

  return {
    info: `webgl2 · ${String(gl.getParameter(gl.VERSION))}`,
    setState: (next) => { state = next; dirty = true; picked = null; loadPainting(next.painting?.url ?? null); },
    look: () => (painting.ready ? "painting" : "map"),
    setReducedMotion: (next) => { reduced = next; },
    setRect: (next) => { rect = next; if (canvas.width !== next.width) canvas.width = next.width; if (canvas.height !== next.height) canvas.height = next.height; },
    setPointer: (h, p) => { hover = h; picked = p; },
    setFigure: (shown) => { if (shown !== figure) { figure = shown; dirty = true; } },
    frame: (seconds) => {
      // TOWN_SEED_1 Part 2: a seeded settlement is its plan's picture — no map program needed
      if (state?.plan && rect) return framePlan(state, state.plan, rect);
      const programs = programOf();
      if (!state || !rect || !programs) return null;
      if (dirty) upload();
      marks();
      put("uTime", "1f", seconds);
      put("uRes", "2f", [MAP_ART.width, MAP_ART.height]);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, lutTex);
      drawPasses(programs, framebuffer, 0);
      if (paint && paintLoc && painting.ready && overBuffer) {
        // MERGE_PLAY_2 a6: the records over the painting, then the last pass: (b), the painting faded in and graded, the records
        drawPasses(programs, overBuffer, 1);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.useProgram(paint);
        gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, artTex);
        gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, paintTex);
        gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, overTex);
        gl.viewport(0, 0, rect.width, rect.height);
        gl.uniform2f(paintLoc.res, rect.width, rect.height);
        gl.uniform4f(paintLoc.rect, rect.x, rect.y, rect.w, rect.h);
        gl.uniform1f(paintLoc.fade, reduced ? 1 : Math.min(1, (performance.now() - painting.at) / MAP_FADE_MS));
        setGradeUniforms(gl, paintLoc, painting.mean, state.grade);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        return state.key;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(blit);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, artTex);
      gl.viewport(0, 0, rect.width, rect.height);
      gl.uniform2f(blitLoc.res, rect.width, rect.height);
      gl.uniform4f(blitLoc.rect, rect.x, rect.y, rect.w, rect.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return state.key;
    },
    status: () => (state?.plan ? "linked" : regionLink.state()),
    destroy: () => {
      if (painting.loading) { painting.loading.onload = null; painting.loading.onerror = null; }
      // HOTFIX: the map's program released to the guard (held, not deleted, while it still compiles)
      gl.deleteTexture(lutTex); gl.deleteTexture(artTex); gl.deleteFramebuffer(framebuffer); gl.deleteBuffer(buffer); regionLink.release(); states.destroy(); gl.deleteProgram(blit);
      if (paint) { gl.deleteProgram(paint); gl.deleteTexture(paintTex); gl.deleteTexture(overTex); gl.deleteFramebuffer(overBuffer); }
    },
  };
}
