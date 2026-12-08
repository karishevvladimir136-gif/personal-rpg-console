// ENGINE_2D_1 Part 2: our WebGL2 scene renderer, two variants (scene-shader.ts). It
// draws the scene-state JSON it is given — over the painting (a) or composed from
// the contract (b) — and reports the key it drew; it also says where each hotspot
// sits on screen so the caller can pick a click. It never writes an intent: the
// words come from the state. SHADER_DIET_2: (b) is drawn in passes (scenePasses,
// chained here: passes.ts) at its art resolution, then scaled up by the blit.
import type { EngineSceneState } from "../live2d/engine/scene-state.ts";
import type { Material } from "../live2d/engine/battle-state.ts";
import { composeScene, hexRgb, LAYOUT_CODE, overlayScene, pictureLights, type ComposedLight, type ComposedScene } from "./scene-compose.ts";
import { BLIT_FRAGMENT, MAX_FIGURES, MAX_HOTSPOTS, MAX_LIGHTS, MAX_PROPS, SCENE_FRAGMENT, SCENE_VERTEX, scenePasses } from "./scene-shader.ts";
import { paletteLut, paletteOf, themeOf, type PlaceTheme } from "./themes.ts";
import { gridRect, gridView, rectView, VIEW_ONE, type RectLayout, type View } from "./view.ts";
import { measurePicture, setGradeUniforms } from "./grade-gl.ts";
import type { SatVal } from "../live2d/engine/grade.ts";
import { startLink, type GuardedLink, type LinkState } from "./link-guard.ts";
import { bindStates, chainPlan, linkPasses, STATE_SAMPLERS, STATE_UNIT, stateInputs, stateTargets, uniformSetter, type PassLinks, type UniformValue } from "./passes.ts";

export type SceneVariant = "a" | "b";
const MATERIAL: Record<Material, number> = { earth: 0, stone: 1, wood: 2, water: 3, snow: 4 };
const TOD = { dawn: 0, day: 1, dusk: 2, night: 3 } as const;
const WEATHER = { clear: 0, overcast: 1, rain: 2, snow: 3, fog: 4 } as const;
const HOT_KIND = { exit: 1, person: 2 } as Record<string, number>;

/** Where a clickable thing is on screen (CSS pixels from the canvas's top-left): its hotspot key and a box to hit. */
export type ScenePick = { key: string; left: number; top: number; width: number; height: number };

/** The scene for one state and variant: what is composed (b), the lights, the theme; ENGINE_2D_3C: `overlay` — over a
 * painting, the (b) layer of the things the ruler did not find on it (placedBy "sheet"), drawn on top. */
export function sceneModel(state: EngineSceneState, variant: SceneVariant): { theme: PlaceTheme; composed: ComposedScene | null; lights: ComposedLight[]; overlay: ComposedScene | null } {
  const theme = themeOf(state.placeKind);
  if (variant === "a" && state.picture) return { theme, composed: null, lights: pictureLights(state, theme), overlay: overlayScene(state, theme) };
  const composed = composeScene(state, theme);
  return { theme, composed, lights: composed.lights, overlay: null };
}

/** Where the place sits: the painting fitted (a), or the composed grid with whole-pixel cells (b). */
export function sceneRect(state: EngineSceneState, variant: SceneVariant, composed: ComposedScene | null, widthCss: number, heightCss: number, dpr: number, view: View = VIEW_ONE): RectLayout {
  if (composed) return gridRect(gridView(widthCss, heightCss, dpr, composed.cols, composed.rows, view));
  const picture = state.picture;
  return rectView(widthCss, heightCss, dpr, picture ? picture.width / picture.height : 16 / 9, view);
}

/** The clickable things on screen: (a) a ring round each hotspot; (b) the prop or figure that stands for it. */
export function scenePicks(state: EngineSceneState, composed: ComposedScene | null, rect: RectLayout): ScenePick[] {
  const css = (x: number, y: number, w: number, h: number): Omit<ScenePick, "key"> => ({ left: (rect.x + x * rect.w) / rect.dpr, top: (rect.y + y * rect.h) / rect.dpr, width: (w * rect.w) / rect.dpr, height: (h * rect.h) / rect.dpr });
  if (!composed) {
    const r = Math.max(22, (0.04 * rect.h) / rect.dpr);
    return state.hotspots.map((row) => { const at = css(row.x, row.y, 0, 0); return { key: row.key, left: at.left - r, top: at.top - r, width: 2 * r, height: 2 * r }; });
  }
  const { cols, rows } = composed;
  return [
    ...composed.props.filter((row) => row.hotspot).map((row) => ({ key: row.hotspot!, ...css(row.x / cols, row.y / rows, row.w / cols, row.h / rows) })),
    ...composed.figures.filter((row) => row.hotspot).map((row) => ({ key: row.hotspot!, ...css(row.x / cols, row.y / rows, 1 / cols, 1 / rows) })),
  ];
}

export { pickAt } from "./view.ts";

/** ENGINE_2D_2 Part 3: where each thing of the place is drawn — the centre of its box, 0..1 of the place — known by
 * construction, so a painting made over the sketch needs no locator: its hotspots go here. */
export function sketchPositions(composed: ComposedScene): Record<string, { x: number; y: number }> {
  const out: Record<string, { x: number; y: number }> = {};
  const at = (x: number, y: number) => ({ x: Math.round((x / composed.cols) * 1e4) / 1e4, y: Math.round((y / composed.rows) * 1e4) / 1e4 });
  for (const row of composed.props) out[row.key] = at(row.x + row.w / 2, row.y + row.h / 2);
  // a person's hotspot: where the composition stands them (the sketch draws no figure; the painted scene shows a token there)
  for (const row of composed.figures) if (row.hotspot) out[row.hotspot] = at(row.x + 0.5, row.y + 0.5);
  return out;
}

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader did not compile");
  return shader;
}
function texture(gl: WebGL2RenderingContext, unit: number, filter: number): WebGLTexture {
  const made = gl.createTexture()!;
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, made);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([18, 16, 14, 255]));
  return made;
}

/** The texture units: the picture, the cells, the palette, the art (a's uOver); SHADER_DIET_2: the passes' state from
 * STATE_UNIT on (passes.ts). */
const UNIT = { picture: 0, cells: 1, lut: 2, art: 3 } as const;
const SAMPLERS: [string, UniformValue][] = [["uPicture", { kind: "1i", value: UNIT.picture }], ["uCells", { kind: "1i", value: UNIT.cells }], ["uLut", { kind: "1i", value: UNIT.lut }],
  ["uOver", { kind: "1i", value: UNIT.art }], ...STATE_SAMPLERS];

export type SceneRenderer = {
  info: string;
  setScene: (state: EngineSceneState, variant: SceneVariant) => void;
  setRect: (rect: RectLayout) => void;
  /** The hotspot under the pointer (or focused by the keyboard, or held by a finger) and the one clicked last, by key. */
  setPointer: (hover: string | null, picked: string | null) => void;
  /** MERGE_PLAY_2 a5: every hotspot's ring at rest (true), or only the active one's (false, the default: the page draws a
   * small dot at rest). */
  setShowAll: (all: boolean) => void;
  /** Draws one frame; returns the key of the state now on screen (null while its picture is still loading, or while
   * its program links). */
  frame: (seconds: number) => string | null;
  /** HOTFIX: the program of the scene set (its variant; (b): every one of its passes) — linking, linked, slow (past the
   * give-up: show the fallback; it may still link) or failed (link-guard.ts). */
  status: () => LinkState;
  destroy: () => void;
};

/** ENGINE_2D_2 Part 3: `sketch` — the flat sketch an image model paints over (flat colours, no light, weather or figures);
 * `preserve` — keep the drawing buffer so the canvas can be read back (the sketch export). */
export type SceneRendererOptions = { sketch?: boolean; preserve?: boolean };
export function createSceneRenderer(canvas: HTMLCanvasElement, options: SceneRendererOptions = {}): SceneRenderer | null {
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
  const blit = link(BLIT_FRAGMENT);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const pictureTex = texture(gl, UNIT.picture, gl.LINEAR), cellsTex = texture(gl, UNIT.cells, gl.NEAREST), lutTex = texture(gl, UNIT.lut, gl.NEAREST), artTex = texture(gl, UNIT.art, gl.NEAREST);
  // (b) is drawn at its art resolution into artTex (its last pass), then scaled up by the blit pass; its passes hand each
  // other the pixel's state in three pairs of state textures: the base's, and two the things passes take turns in.
  const framebuffer = gl.createFramebuffer();
  const states = stateTargets(gl, 3, STATE_UNIT);
  let artSize: [number, number] = [0, 0];
  const blitLoc = { res: gl.getUniformLocation(blit, "uRes"), rect: gl.getUniformLocation(blit, "uRect"), art: gl.getUniformLocation(blit, "uArt") };
  gl.useProgram(blit); gl.uniform1i(blitLoc.art, UNIT.art);
  const setUniforms = uniformSetter(gl);
  // (a) one program, (b) its passes — each linked when first needed (a uniform a program does not use has no location: a
  // no-op). HOTFIX: linked beside the page (link-guard.ts): null until the link is done — nothing is drawn with it meanwhile.
  const PASSES = scenePasses(), PLAN = chainPlan(PASSES);
  let painting: { link: GuardedLink; made: { program: WebGLProgram; grade: WebGLUniformLocation | null; gradeOn: WebGLUniformLocation | null } | null } | null = null;
  let chain: PassLinks | null = null;
  const paintingOf = () => {
    painting ??= { link: startLink(gl, SCENE_VERTEX, SCENE_FRAGMENT), made: null };
    if (!painting.made) {
      const result = painting.link.poll();
      if (result.state !== "linked") return null;
      painting.made = { program: result.program, grade: gl.getUniformLocation(result.program, "uGrade"), gradeOn: gl.getUniformLocation(result.program, "uGradeOn") };
    }
    return painting.made;
  };
  const chainOf = () => (chain ??= linkPasses(gl, SCENE_VERTEX, PASSES.map((row) => row.fragment)));
  const linkOf = (composed: boolean) => (composed ? chainOf().state() : (painting ??= { link: startLink(gl, SCENE_VERTEX, SCENE_FRAGMENT), made: null }).link.poll().state);

  let state: EngineSceneState | null = null;
  let variant: SceneVariant = "a";
  let model: ReturnType<typeof sceneModel> | null = null;
  let rect: RectLayout | null = null;
  let dirty = true;
  let pictureUrl: string | null = null, pictureReady = false, loading: HTMLImageElement | null = null;
  let hover: string | null = null, picked: string | null = null, showAll = false;
  // MERGE_PLAY_2 a4.1: the painting's own mean saturation and value, measured once when it loads (null: not graded)
  let pictureMean: SatVal | null = null;
  const lutCache = new Map<PlaceTheme, Uint8Array>();
  // the scene's uniforms by name, set on whichever program draws (upload: when the scene changes; the pointer's and the
  // clock's every frame)
  const values = new Map<string, UniformValue>(SAMPLERS);
  const put = (name: string, kind: UniformValue["kind"], value: UniformValue["value"]) => values.set(name, { kind, value });

  const loadPicture = (url: string | null) => {
    if (url === pictureUrl) return;
    pictureUrl = url; pictureReady = !url; pictureMean = null;
    if (loading) loading.onload = null;
    if (!url) return;
    const image = new Image();
    loading = image;
    image.decoding = "async";
    image.onload = () => {
      if (loading !== image) return;
      gl.activeTexture(gl.TEXTURE0 + UNIT.picture);
      gl.bindTexture(gl.TEXTURE_2D, pictureTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
      pictureMean = measurePicture(image);
      pictureReady = true;
    };
    image.src = url;
  };

  /** The art framebuffer and the passes' state at a composition's resolution (16 px a cell). */
  const artOf = (composed: ComposedScene) => {
    const w = composed.cols * 16, h = composed.rows * 16;
    states.resize(w, h);
    if (artSize[0] === w && artSize[1] === h) return;
    artSize = [w, h];
    gl.activeTexture(gl.TEXTURE0 + UNIT.art);
    gl.bindTexture(gl.TEXTURE_2D, artTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, artTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  /** SHADER_DIET_2: (b) through its passes into the art framebuffer (passes.ts chainPlan): the base, kept; the things,
   * each pass over the last, in turns between two state sets; the figures over the base and the things; the light into
   * the art. */
  const drawPasses = (programs: WebGLProgram[], set: ReadonlyMap<string, UniformValue>) => {
    const [w, h] = artSize;
    gl.viewport(0, 0, w, h);
    programs.forEach((program, i) => {
      const step = PLAN[i], pair = (n: number | null) => (n === null ? null : states.pairs[n]);
      gl.useProgram(program);
      setUniforms(program, set);
      setUniforms(program, [["uChain", { kind: "1i", value: step.chain }]]);
      bindStates(gl, STATE_UNIT, stateInputs(pair(step.input), pair(step.base)));
      gl.bindFramebuffer(gl.FRAMEBUFFER, step.target === null ? framebuffer : states.pairs[step.target].framebuffer);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    bindStates(gl, STATE_UNIT, stateInputs(null, null));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  /** The material codes of a theme, as the shaders read them. */
  const mats = (theme: PlaceTheme) => new Int32Array([theme.ground, theme.cover, theme.difficult, theme.wall, theme.elevation].map((row) => MATERIAL[row]));
  /** ENGINE_2D_3C: (a) over a painting — the things the ruler did not find, drawn by the (b) passes alone into the art
   * framebuffer (clear elsewhere); the (a) pass then reads it as uOver. HOTFIX: false — the (b) passes are not linked
   * (yet, or ever on this device): the painting is drawn without that layer. */
  const drawOverlay = (overlay: ComposedScene, theme: PlaceTheme): boolean => {
    const programs = chainOf().programs();
    if (!programs) return false;
    const o = new Map<string, UniformValue>(values);
    const set = (name: string, kind: UniformValue["kind"], value: UniformValue["value"]) => o.set(name, { kind, value });
    set("uVariant", "1i", 1); set("uOverlay", "1i", 1); set("uSketch", "1i", 0);
    set("uTime", "1f", 0); // as before: the layer is still (its program's clock was never set)
    set("uTod", "1i", 1); set("uWeather", "1i", 0); set("uLayout", "1i", LAYOUT_CODE[theme.layout]);
    set("uMat", "1iv", mats(theme));
    set("uTower", "1i", theme.tower === "headframe" ? 0 : 1);
    set("uStream", "4f", [0, 0, 0, 0]);
    set("uAmbient", "3fv", [0, 0, 0]);
    gl.activeTexture(gl.TEXTURE0 + UNIT.cells);
    gl.bindTexture(gl.TEXTURE_2D, cellsTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, overlay.cols, overlay.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, overlay.cells);
    set("uGrid", "2i", [overlay.cols, overlay.rows]);
    set("uBackRows", "1i", overlay.backRows);
    set("uLightCount", "1i", 0); set("uFigCount", "1i", 0); set("uHotCount", "1i", 0);
    const prop = new Float32Array(MAX_PROPS * 4), propB = new Float32Array(MAX_PROPS * 4), propC = new Float32Array(MAX_PROPS * 4);
    overlay.props.slice(0, MAX_PROPS).forEach((row, i) => { prop.set([row.x, row.y, row.w, row.h], i * 4); propB.set([row.type, row.state, row.seed, 0], i * 4); propC.set([row.shape, 0, 0, 0], i * 4); });
    set("uProp", "4fv", prop); set("uPropB", "4fv", propB); set("uPropC", "4fv", propC); set("uPropCount", "1i", Math.min(MAX_PROPS, overlay.props.length));
    artOf(overlay);
    const [w, h] = artSize;
    set("uRes", "2f", [w, h]);
    set("uRect", "4f", [0, 0, w, h]);
    drawPasses(programs, o);
    gl.activeTexture(gl.TEXTURE0 + UNIT.art);
    gl.bindTexture(gl.TEXTURE_2D, artTex);
    return true;
  };
  const upload = () => {
    if (!state || !model) return;
    const { theme, composed, lights } = model;
    put("uVariant", "1i", composed ? 1 : 0);
    put("uTod", "1i", state.timeOfDay ? TOD[state.timeOfDay] : 1);
    put("uWeather", "1i", state.weather ? WEATHER[state.weather] : 0);
    put("uLayout", "1i", LAYOUT_CODE[theme.layout]);
    put("uMat", "1iv", mats(theme));
    put("uTower", "1i", theme.tower === "headframe" ? 0 : 1);
    put("uSketch", "1i", options.sketch ? 1 : 0);
    put("uStream", "4f", [composed?.stream?.row ?? 0, composed?.stream?.half ?? 0, composed?.stream ? 1 : 0, 0]);
    const ambient = theme.lights.find((row) => row.use === "ambient");
    put("uAmbient", "3fv", ambient ? hexRgb(ambient.color) : [0, 0, 0]);
    let lut = lutCache.get(theme);
    if (!lut) { lut = paletteLut(paletteOf(theme)); lutCache.set(theme, lut); }
    gl.activeTexture(gl.TEXTURE0 + UNIT.lut);
    gl.bindTexture(gl.TEXTURE_2D, lutTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1024, 32, 0, gl.RGBA, gl.UNSIGNED_BYTE, lut);
    put("uOverlay", "1i", 0);
    if (composed) {
      gl.activeTexture(gl.TEXTURE0 + UNIT.cells);
      gl.bindTexture(gl.TEXTURE_2D, cellsTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, composed.cols, composed.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, composed.cells);
      put("uGrid", "2i", [composed.cols, composed.rows]);
      put("uBackRows", "1i", composed.backRows);
      artOf(composed);
    }
    const light = new Float32Array(MAX_LIGHTS * 4), lightC = new Float32Array(MAX_LIGHTS * 4);
    lights.slice(0, MAX_LIGHTS).forEach((row, i) => { light.set([row.x, row.y, row.radius, row.flicker], i * 4); lightC.set([...row.color, row.strength], i * 4); });
    put("uLight", "4fv", light); put("uLightC", "4fv", lightC); put("uLightCount", "1i", Math.min(MAX_LIGHTS, lights.length));
    dirty = false;
  };
  const pointerUniforms = () => {
    if (!state || !model) return;
    // MERGE_PLAY_2 a5: 0 quiet (a dot drawn by the page), 1 its ring shown (every hotspot shown), 2 active
    const hotOf = (key: string | null) => (!key ? 0 : key === hover || key === picked ? 2 : showAll ? 1 : 0);
    const composed = model.composed;
    if (composed) {
      const prop = new Float32Array(MAX_PROPS * 4), propB = new Float32Array(MAX_PROPS * 4), propC = new Float32Array(MAX_PROPS * 4);
      composed.props.slice(0, MAX_PROPS).forEach((row, i) => { prop.set([row.x, row.y, row.w, row.h], i * 4); propB.set([row.type, row.state, row.seed, hotOf(row.hotspot)], i * 4); propC.set([row.shape, 0, 0, 0], i * 4); });
      put("uProp", "4fv", prop); put("uPropB", "4fv", propB); put("uPropC", "4fv", propC); put("uPropCount", "1i", Math.min(MAX_PROPS, composed.props.length));
      const fig = new Float32Array(MAX_FIGURES * 4), figB = new Float32Array(MAX_FIGURES * 4);
      composed.figures.slice(0, MAX_FIGURES).forEach((row, i) => { fig.set([row.x, row.y, row.side, hotOf(row.hotspot)], i * 4); figB.set([row.weapon, row.seed, 0, 0], i * 4); });
      put("uFig", "4fv", fig); put("uFigB", "4fv", figB); put("uFigCount", "1i", Math.min(MAX_FIGURES, composed.figures.length));
      put("uHotCount", "1i", 0);
    } else {
      const hot = new Float32Array(MAX_HOTSPOTS * 4);
      state.hotspots.slice(0, MAX_HOTSPOTS).forEach((row, i) => hot.set([row.x, row.y, HOT_KIND[row.kind] ?? 0, hotOf(row.key)], i * 4));
      put("uHot", "4fv", hot); put("uHotCount", "1i", Math.min(MAX_HOTSPOTS, state.hotspots.length));
      put("uPropCount", "1i", 0); put("uFigCount", "1i", 0);
    }
  };

  return {
    info: `webgl2 · ${String(gl.getParameter(gl.VERSION))}`,
    setScene: (next, nextVariant) => {
      state = next; variant = nextVariant; model = sceneModel(next, variant); dirty = true; picked = null;
      linkOf(!!model.composed); // HOTFIX: its link starts now; the first frame after it is done draws (the frame below)
      loadPicture(model.composed ? null : next.picture?.url ?? null);
    },
    setRect: (next) => { rect = next; if (canvas.width !== next.width) canvas.width = next.width; if (canvas.height !== next.height) canvas.height = next.height; },
    setPointer: (h, p) => { hover = h; picked = p; },
    setShowAll: (all) => { showAll = all; },
    frame: (seconds) => {
      if (!state || !rect || !model) return null;
      const composed = !!model.composed;
      const programs = composed ? chainOf().programs() : null;
      const made = composed ? null : paintingOf();
      if (composed ? !programs : !made) return null;
      if (dirty) upload();
      pointerUniforms();
      put("uTime", "1f", seconds);
      if (programs) {
        const [w, h] = artSize;
        put("uRes", "2f", [w, h]);
        put("uRect", "4f", [0, 0, w, h]);
        drawPasses(programs, values);
        gl.useProgram(blit);
        gl.activeTexture(gl.TEXTURE0 + UNIT.art);
        gl.bindTexture(gl.TEXTURE_2D, artTex);
        gl.viewport(0, 0, rect.width, rect.height);
        gl.uniform2f(blitLoc.res, rect.width, rect.height);
        gl.uniform4f(blitLoc.rect, rect.x, rect.y, rect.w, rect.h);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        return state.key;
      }
      const over = model.overlay ? drawOverlay(model.overlay, model.theme) : false;
      const painted = made!;
      gl.useProgram(painted.program);
      put("uOverOn", "1i", over ? 1 : 0);
      put("uRes", "2f", [rect.width, rect.height]);
      put("uRect", "4f", [rect.x, rect.y, rect.w, rect.h]);
      setUniforms(painted.program, values);
      setGradeUniforms(gl, { grade: painted.grade, gradeOn: painted.gradeOn }, pictureMean, state.grade);
      gl.viewport(0, 0, rect.width, rect.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return pictureReady ? state.key : null;
    },
    status: () => (model ? linkOf(!!model.composed) : "linking"),
    destroy: () => {
      if (loading) loading.onload = null;
      [pictureTex, cellsTex, lutTex, artTex].forEach((row) => gl.deleteTexture(row));
      states.destroy();
      // HOTFIX: a program still compiling is held by the guard, never deleted here (that would wait for its compile)
      gl.deleteFramebuffer(framebuffer); gl.deleteBuffer(buffer); painting?.link.release(); chain?.release(); gl.deleteProgram(blit);
    },
  };
}
