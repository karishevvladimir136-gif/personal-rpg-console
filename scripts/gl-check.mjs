#!/usr/bin/env node
// SHADER_DIET_1 Part 1 — gl-check: link every GL program the engine has, in a real Chromium, and report per program
// its fragment source size, the expanded-size proxy (what a compiler that inlines every call has to chew), the link
// time, the first frame's time, and a pixel readback of fixed synthetic frames (a hash and three sampled pixels)
// against the stored look. Synthetic inputs only; no app, no server, no network, no key.
//
//   node scripts/gl-check.mjs [--backend swiftshader|d3d11|vulkan|gl] [--compare <git-ref>] [--ref <git-ref>]
//                             [--channel msedge|chrome] [--executable <path>] [--headed] [--timeout <seconds>]
//                             [--only <id,id>] [--json <file>] [--png <folder>] [--proxy-only] [--print-expect]
//
//   --backend   the ANGLE backend asked of Chromium (--use-angle=…). The script reads the backend that actually ran
//               (chrome://gpu and the WebGL renderer string) and refuses to report one it did not get — on Windows a
//               failed --use-angle=gl falls back to software Direct3D 11 (WARP), which is not the GPU.
//   --compare   also run the programs as they are at <git-ref> (e.g. origin/claude/play-2b-hotfix) and print before and
//               after side by side; the readback hashes must match (same backend, same frames).
//   --ref       run only the programs at <git-ref> instead of the working tree.
//   --timeout   per program, in seconds (default 120): a link still running then is reported as "> N s" and its browser
//               closed (a program still compiling cannot be deleted without waiting for it).
//   --proxy-only  print the proxy table only (no browser).
//   --png       write every frame as a PNG (and each pass's state), and per program a contact sheet: before | after |
//               the diff mask per frame, then each pass; the count of pixels with a channel off by more than 8/255 is
//               printed and listed in <folder>/sheets.md (SHADER_DIET_2 Part 3).
//
// The owner's run (the stage is closed by it): on the Windows machine with the RTX 5070, in the repository folder,
//   node scripts/gl-check.mjs --backend d3d11 --channel msedge --compare origin/claude/play-3 --png C:\Dev\rpg-exports\gl-png
// The budget: every program and every pass links in under 2 s on Direct3D 11.
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chainPlan, STATE_SAMPLERS, STATE_TEXTURES, STATE_UNIT } from "../src/lib/live2d-gl/passes.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// ---- the proxy: the expanded source size -----------------------------------------------------------------------------
// Direct3D 11 (ANGLE → HLSL → the FXC compiler) inlines every function call and unrolls short loops before it
// optimises, and its time grows with the code. The proxy counts the GLSL tokens of main() after every call is inlined
// and every loop of at most UNROLL_LIMIT constant iterations is unrolled; a loop with a longer or a non-constant bound
// counts once. The limit 6 ordered the hotfix's programs best (a limit of 4 cannot tell the 16 × 6 props loop from one
// call, a limit of 8 makes the battle bigger than a program that took twice as long). The container cannot measure
// Direct3D 11: the proxy is the budget's stand-in here; the owner's table is the proof.
export const UNROLL_LIMIT = 6;
// SHADER_DIET_2: calibrated on the owner's D3D11 table (docs/runs/shader-diet-1/owner-d3d11.md: RTX 5070 Laptop,
// Edge, 2026-12-08; the hotfix f528635e and SHADER_DIET_1 4de588d6, each program's proxy as this file counts it).
/** The fit: the battle's, the region's and the town's link times (seconds), before and after SHADER_DIET_1. */
export const CALIBRATION = [
  { name: "the battle (hotfix)", tokens: 60428, seconds: 20.93 },
  { name: "the battle (SHADER_DIET_1)", tokens: 12987, seconds: 3.54 },
  { name: "the region (hotfix)", tokens: 125483, seconds: 26.44 },
  { name: "the region (SHADER_DIET_1)", tokens: 12676, seconds: 3.88 },
  { name: "the town (hotfix)", tokens: 125483, seconds: 25.77 },
  { name: "the town (SHADER_DIET_1)", tokens: 12676, seconds: 3.98 },
];
/** The table's other rows, not fit points. Below the fit's range the small programs took 4–11× less than the fit says
 * (its estimate there is an upper bound); the scene never linked (a lower bound); the room and the scene hold a loop
 * over a table nesting a loop around more than a 2 s program (tableNests) — «not modelled». */
export const CALIBRATION_CHECKS = [
  { name: "the painted scene (hotfix)", tokens: 2953, seconds: 0.1, kind: "below the fit" },
  { name: "the painted scene (SHADER_DIET_1)", tokens: 2327, seconds: 0.2, kind: "below the fit" },
  { name: "the map's painting pass", tokens: 720, seconds: 0.04, kind: "below the fit" },
  { name: "the blit", tokens: 151, seconds: 0.04, kind: "below the fit" },
  { name: "the battle room (hotfix)", tokens: 45334, seconds: 19.79, kind: "not modelled" },
  { name: "the battle room (SHADER_DIET_1)", tokens: 21615, seconds: 13.44, kind: "not modelled" },
  { name: "the composed scene (SHADER_DIET_1)", tokens: 28873, seconds: 120, kind: "not modelled", bound: true },
  { name: "the composed scene (hotfix)", tokens: 1931062, seconds: 120, kind: "lower bound", bound: true },
];
/** seconds ≈ exp(a) · tokens^k, least squares in log–log over CALIBRATION; `from` its smallest program. */
export const FIT = (() => {
  const xs = CALIBRATION.map((row) => Math.log(row.tokens)), ys = CALIBRATION.map((row) => Math.log(row.seconds));
  const mx = xs.reduce((s, v) => s + v, 0) / xs.length, my = ys.reduce((s, v) => s + v, 0) / ys.length;
  const k = xs.reduce((s, v, i) => s + (v - mx) * (ys[i] - my), 0) / xs.reduce((s, v) => s + (v - mx) ** 2, 0);
  return { k, a: my - k * mx, from: Math.min(...CALIBRATION.map((row) => row.tokens)) };
})();
export const proxySeconds = (tokens) => Math.exp(FIT.a) * tokens ** FIT.k;
/** The budget: 2 s on D3D11 by the fit (within 1.5× of every fit point). */
export const BUDGET_SECONDS = 2;
export const BUDGET_TOKENS = Math.round(Math.exp((Math.log(BUDGET_SECONDS) - FIT.a) / FIT.k));

/** Comments out, #if / #ifdef / #else / #endif resolved against the source's own #defines (and `defines`). */
export function preprocess(source, defines = {}) {
  const text = source.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/[^\n]*/g, "");
  const out = [], stack = [], env = { ...defines };
  const active = () => stack.every((row) => row.active);
  const evaluate = (expression) => {
    const e = expression.trim(), negated = e.startsWith("!"), name = (negated ? e.slice(1) : e).trim();
    const value = /^\d+$/.test(name) ? Number(name) : Number(env[name] ?? 0);
    return negated ? !value : !!value;
  };
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*#\s*(\w+)\s*(.*)$/);
    if (!m) { if (active()) out.push(line); continue; }
    const [, directive, rest] = m;
    if (directive === "if") { const v = evaluate(rest); stack.push({ active: v, taken: v }); }
    else if (directive === "ifdef" || directive === "ifndef") { const v = (rest.trim() in env) === (directive === "ifdef"); stack.push({ active: v, taken: v }); }
    else if (directive === "elif") { const top = stack.at(-1); const v = !top.taken && evaluate(rest); top.active = v; top.taken ||= v; }
    else if (directive === "else") { const top = stack.at(-1); top.active = !top.taken; top.taken = true; }
    else if (directive === "endif") stack.pop();
    else if (directive === "define" && active()) { const d = rest.match(/^(\w+)\s*(.*)$/); if (d) env[d[1]] = d[2].trim() || "1"; }
  }
  return out.join("\n");
}
export const tokenize = (text) => text.match(/[A-Za-z_]\w*|\d+\.\d*(?:[eE][-+]?\d+)?|\.\d+(?:[eE][-+]?\d+)?|\d+(?:[eE][-+]?\d+)?[uU]?|<<=|>>=|&&|\|\||\+\+|--|[-+*/%<>=!&|^]=|<<|>>|\S/g) ?? [];
const closing = (tokens, i, open, close) => {
  for (let j = i, depth = 0; j < tokens.length; j++) {
    if (tokens[j] === open) depth++;
    else if (tokens[j] === close && --depth === 0) return j;
  }
  throw new Error(`unbalanced ${open}`);
};
const statementEnd = (tokens, i) => {
  if (tokens[i] === "{") return closing(tokens, i, "{", "}");
  if (tokens[i] === "for" || tokens[i] === "while") return statementEnd(tokens, closing(tokens, i + 1, "(", ")") + 1);
  if (tokens[i] === "if") {
    let end = statementEnd(tokens, closing(tokens, i + 1, "(", ")") + 1);
    if (tokens[end + 1] === "else") end = statementEnd(tokens, end + 2);
    return end;
  }
  for (let j = i, depth = 0; j < tokens.length; j++) {
    if ("({[".includes(tokens[j])) depth++;
    else if (")}]".includes(tokens[j])) depth--;
    else if (tokens[j] === ";" && depth === 0) return j;
  }
  throw new Error("a statement without its end");
};
/** A for loop's constant trip count from its header (`int i = A; i < B;`), or null when the bound is not a literal. */
const tripCount = (header) => {
  const m = header.join(" ").match(/^(?:int\s+)?(\w+)\s*=\s*(-?\d+)\s*;\s*(\w+)\s*(<=|<)\s*(-?\d+)\s*;/);
  return m && m[1] === m[3] ? Math.max(0, Number(m[5]) - Number(m[2]) + (m[4] === "<=" ? 1 : 0)) : null;
};
/** The source's tokens, its functions and the counted size of any span of it (calls inlined, short loops unrolled). */
function expand(source, { defines = {}, limit = UNROLL_LIMIT } = {}) {
  const tokens = tokenize(preprocess(source, defines));
  const functions = new Map();
  let outside = 0;
  for (let i = 0, depth = 0; i < tokens.length; i++) {
    if (depth === 0 && /^[A-Za-z_]\w*$/.test(tokens[i]) && tokens[i + 1] === "(" && /^[A-Za-z_]\w*$/.test(tokens[i - 1] ?? "")) {
      const close = closing(tokens, i + 1, "(", ")");
      if (tokens[close + 1] === "{") {
        const end = closing(tokens, close + 1, "{", "}");
        const rows = functions.get(tokens[i]) ?? [];
        rows.push({ start: close + 1, end });
        functions.set(tokens[i], rows);
        i = end;
        continue;
      }
    }
    if (tokens[i] === "{") depth++;
    else if (tokens[i] === "}") depth--;
    outside++;
  }
  const memo = new Map();
  const span = (from, to) => {
    let cost = 0;
    for (let i = from; i <= to; i++) {
      if (tokens[i] === "for") {
        const close = closing(tokens, i + 1, "(", ")"), end = statementEnd(tokens, close + 1);
        const n = tripCount(tokens.slice(i + 2, close));
        cost += close - i + 1 + (n !== null && n <= limit ? n : 1) * span(close + 1, end);
        i = end;
        continue;
      }
      cost++;
      if (tokens[i + 1] === "(" && functions.has(tokens[i]) && tokens[i - 1] !== ".") cost += costOf(tokens[i]);
    }
    return cost;
  };
  const costOf = (name) => {
    if (!memo.has(name)) memo.set(name, Math.max(...functions.get(name).map((row) => span(row.start, row.end))));
    return memo.get(name);
  };
  if (!functions.has("main")) throw new Error("no main()");
  return { tokens, functions, outside, span, costOf };
}
/** The proxy of a fragment source: main() with every call inlined and short constant loops unrolled, in tokens; and
 * the same per function (one inlined copy of it). `limit` the longest loop counted as unrolled. */
export function expandedSize(source, options = {}) {
  const { tokens, functions, outside, costOf } = expand(source, options);
  const perFunction = Object.fromEntries([...functions.keys()].map((name) => [name, costOf(name)]));
  return { tokens: tokens.length, total: outside + costOf("main"), functions: perFunction };
}

/** SHADER_DIET_2: what the proxy cannot model — a loop over a table (a constant bound longer than UNROLL_LIMIT: the
 * proxy counts its body once, FXC may unroll it) that nests another loop around more than a 2 s program (BUDGET_TOKENS,
 * calls inlined). Its time then turns on what FXC unrolls, up to the table's length times the nest: on the owner's
 * table such programs took 1.7× to over 15× what their size says (the room: 16 figures × 8 effects; the scene: 16 props
 * × 6 taps). Each as { outer, inner, tokens }: the table loop's header, the nested loop's, the nested body's size. */
export function tableNests(source, { threshold = BUDGET_TOKENS, limit = UNROLL_LIMIT } = {}) {
  const { tokens, functions, span } = expand(source, { limit });
  const loopAt = (i) => {
    const close = closing(tokens, i + 1, "(", ")");
    return { close, end: statementEnd(tokens, close + 1), trips: tokens[i] === "for" ? tripCount(tokens.slice(i + 2, close)) : null };
  };
  const isLoop = (i) => (tokens[i] === "for" || tokens[i] === "while") && tokens[i + 1] === "(";
  const isCall = (i) => tokens[i + 1] === "(" && functions.has(tokens[i]) && tokens[i - 1] !== "." && !TYPES.has(tokens[i - 1]);
  // the heaviest loop the compiler keeps (not unrolled) inside a span, through calls: a loop's size holds all inside it
  const memo = new Map();
  const heaviest = (from, to) => {
    let best = null;
    for (let i = from; i <= to; i++) {
      if (isLoop(i)) {
        const { close, end, trips } = loopAt(i);
        if (!(trips !== null && trips <= limit)) {
          const size = span(close + 1, end);
          if (!best || size > best.tokens) best = { tokens: size, header: tokens.slice(i, close + 1).join(" ") };
        } else {
          const inside = heaviest(close + 1, end);
          if (inside && (!best || inside.tokens > best.tokens)) best = inside;
        }
        i = end;
        continue;
      }
      if (isCall(i)) {
        if (!memo.has(tokens[i])) { memo.set(tokens[i], null); const rows = functions.get(tokens[i]); memo.set(tokens[i], rows.map((row) => heaviest(row.start, row.end)).reduce((a, b) => (!a || (b && b.tokens > a.tokens) ? b : a), null)); }
        const inside = memo.get(tokens[i]);
        if (inside && (!best || inside.tokens > best.tokens)) best = inside;
      }
    }
    return best;
  };
  // every table loop in the functions main reaches
  const reached = new Set(["main"]), queue = ["main"], found = [];
  while (queue.length) {
    for (const row of functions.get(queue.shift())) {
      for (let i = row.start; i <= row.end; i++) {
        if (isCall(i) && !reached.has(tokens[i])) { reached.add(tokens[i]); queue.push(tokens[i]); }
        if (!isLoop(i)) continue;
        const { close, end, trips } = loopAt(i);
        if (trips === null || trips <= limit) continue;
        const inner = heaviest(close + 1, end);
        if (inner && inner.tokens >= threshold) found.push({ outer: tokens.slice(i, close + 1).join(" "), inner: inner.header, tokens: inner.tokens });
      }
    }
  }
  return found;
}
/** The proxy's estimate of a fragment on D3D11: its size, and seconds by the fit — or why it gives none («not
 * modelled»: a heavy table nest, or a break in a nested loop, where ANGLE asks FXC for its slowest optimisation). Below
 * the fit's smallest program the seconds are an upper bound (`below`): the table's small programs took 4–11× less. */
export function proxyEstimate(source) {
  const tokens = expandedSize(source).total;
  const nests = tableNests(source), breaks = nestedBreaks(source);
  const notModelled = nests.length ? `a loop over a table nests ${(nests[0].tokens / 1000).toFixed(1)}k tokens` : breaks.length ? "a break in a nested loop" : null;
  return { tokens, d3d11: notModelled ? null : proxySeconds(tokens), below: tokens < FIT.from, notModelled };
}

/** Every `break` inside a loop that is itself inside another loop of the same function: ANGLE compiles such a shader
 * for Direct3D 11 at the slowest optimisation level. The text round each, for the message. */
export function nestedBreaks(source) {
  const tokens = tokenize(preprocess(source));
  const loops = [];
  for (let i = 0; i < tokens.length; i++) {
    if ((tokens[i] === "for" || tokens[i] === "while") && tokens[i + 1] === "(") loops.push([i, statementEnd(tokens, closing(tokens, i + 1, "(", ")") + 1)]);
  }
  const found = [];
  tokens.forEach((token, i) => {
    if (token === "break" && loops.filter(([from, to]) => from < i && i <= to).length >= 2) found.push(tokens.slice(Math.max(0, i - 12), i + 2).join(" "));
  });
  return found;
}
const TYPES = new Set(["void", "bool", "int", "uint", "float", "vec2", "vec3", "vec4", "ivec2", "ivec3", "ivec4", "uvec2", "uvec3", "uvec4", "bvec2", "bvec3", "bvec4", "mat2", "mat3", "mat4"]);
/** How many places in the program call `name` (its definition aside): each is one more inlined copy on Direct3D 11. */
export function callSites(source, name) {
  const tokens = tokenize(preprocess(source));
  return tokens.filter((token, i) => token === name && tokens[i + 1] === "(" && !TYPES.has(tokens[i - 1]) && tokens[i - 1] !== ".").length;
}

// ---- the programs and their frames -----------------------------------------------------------------------------------
// A frame: the canvas size, the uniforms (as the renderers set them), the textures (synthetic, made in the page by a
// seeded formula, or given as bytes), and where to sample three pixels (from the top-left). Every program gets frames
// that reach as much of its code as the uniforms allow (every shape, state, layout, element, scale); the table shows
// the first frame's samples and one hash over all frames.

const b64 = (bytes) => Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString("base64");
const flat = (rows, width = 4) => rows.flatMap((row) => { const r = [...row]; while (r.length < width) r.push(0); return r; });
const SCENE_BACK = { inside: 3, court: 4, yard: 4, street: 4, open: 4 };
const LAYOUT = { inside: 0, court: 1, yard: 2, street: 3, open: 4 };
/** The cells of a composed place, as composeScene (scene-compose.ts) lays them: R kind, G band, B bit 0 a road. */
function sceneCells(layout, cols = 20, rows = 12, roads = []) {
  const cells = new Uint8Array(cols * rows * 4), back = SCENE_BACK[layout], walled = layout === "inside" || layout === "court";
  const set = (x, y, kind, band) => { const i = (y * cols + x) * 4; cells[i] = kind; cells[i + 1] = Math.max(0, band); };
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (layout === "inside") set(x, y, y < back ? 1 : 0, y);
    else if (layout === "court") set(x, y, y === 0 ? 3 : y < back ? 1 : 0, y - 1);
    else if (layout === "yard") set(x, y, y === 0 ? 3 : y < back ? 5 : 0, y - 1);
    else if (layout === "street") set(x, y, y === 0 ? 3 : y === 1 ? 6 : y < back ? 7 : 0, y - 2);
    else set(x, y, y < back - 1 ? 3 : y === back - 1 ? 4 : 0, y);
    if (walled && (x === 0 || x === cols - 1) && y >= (layout === "court" ? 1 : 0)) set(x, y, 2, y);
  }
  for (const [x, y] of roads) cells[(y * cols + x) * 4 + 2] |= 1;
  return cells;
}
/** A composed frame of scene (b): props [type, x, y, w, h, state, shape, seed, hot], figures [x, y, side, hot, weapon, seed]. */
function sceneFrame({ layout, tod, weather, mat, tower = 0, sketch = 0, overlay = 0, props, figures = [], lights = [], ambient = [0, 0, 0], stream = [0, 0, 0, 0], roads = [], lut, samples, time = 1.25 }) {
  const cols = 20, rows = 12, w = cols * 16, h = rows * 16;
  return {
    size: [w, h], samples,
    textures: [
      { unit: 1, uniform: "uCells", width: cols, height: rows, bytes: b64(sceneCells(layout, cols, rows, roads)) },
      { unit: 2, uniform: "uLut", width: 1024, height: 32, bytes: lut },
      { unit: 0, uniform: "uPicture", width: 4, height: 4, gen: 1 },
      { unit: 3, uniform: "uOver", width: 4, height: 4, gen: 2 },
    ],
    uniforms: [
      ["uRes", "2f", [w, h]], ["uRect", "4f", [0, 0, w, h]], ["uGrid", "2i", [cols, rows]], ["uVariant", "1i", 1], ["uTime", "1f", time],
      ["uTod", "1i", tod], ["uWeather", "1i", weather], ["uLayout", "1i", LAYOUT[layout]], ["uBackRows", "1i", SCENE_BACK[layout]],
      ["uMat", "1iv", mat], ["uAmbient", "3f", ambient], ["uTower", "1i", tower], ["uStream", "4f", stream], ["uSketch", "1i", sketch],
      ["uOverlay", "1i", overlay], ["uOverOn", "1i", 0],
      ["uProp", "4fv", flat(props.map((p) => [p[1], p[2], p[3], p[4]]))], ["uPropB", "4fv", flat(props.map((p) => [p[0], p[5], p[7], p[8] ?? 0]))],
      ["uPropC", "4fv", flat(props.map((p) => [p[6]]))], ["uPropCount", "1i", props.length],
      ["uFig", "4fv", flat(figures.map((f) => [f[0], f[1], f[2], f[3]]))], ["uFigB", "4fv", flat(figures.map((f) => [f[4], f[5]]))], ["uFigCount", "1i", figures.length],
      ["uLight", "4fv", flat(lights.map((l) => l.slice(0, 4)))], ["uLightC", "4fv", flat(lights.map((l) => l.slice(4, 8)))], ["uLightCount", "1i", lights.length],
      ["uHotCount", "1i", 0], ["uGradeOn", "1i", 0],
    ],
  };
}
// type, x, y, w, h, state, shape, seed, hot — types: 0 back opening, 1 left, 2 right, 3 front, 4 object, 5 feature, 6 waymark;
// states: 1 open, 2 closed, 3 lit, 4 unlit, 5 burning, 6 broken; shapes: 1 + FEATURE_SHAPES index (shapes-glsl.ts).
const INN_PROPS = [
  [0, 2, 1, 2, 2, 1, 4, 0.21, 1], [0, 15, 1, 2, 2, 6, 5, 0.66], [5, 1, 2, 2, 2, 0, 6, 0.4], [5, 5, 1, 2, 3, 3, 9, 0.83, 2],
  [5, 9, 0, 2, 2, 3, 2, 0.12], [4, 17, 2, 1, 2, 6, 22, 0.55], [1, 0, 5, 1, 2, 2, 0, 0.3], [5, 11, 3, 3, 2, 0, 11, 0.47],
  [4, 8, 4, 1, 2, 3, 10, 0.71, 1], [4, 3, 7, 1, 1, 0, 12, 0.33], [5, 13, 7, 2, 2, 1, 13, 0.9], [2, 19, 7, 1, 2, 1, 0, 0.5],
  [5, 6, 8, 2, 2, 3, 23, 0.18], [4, 11, 9, 1, 1, 3, 0, 0.62], [5, 15, 9, 2, 1, 6, 24, 0.77], [3, 9, 11, 2, 1, 6, 0, 0.44],
];
const YARD_PROPS = [
  [0, 8, 2, 2, 2, 2, 0, 0.25], [5, 2, 1, 2, 4, 0, 1, 0.61], [5, 12, 3, 2, 2, 0, 3, 0.38], [5, 15, 3, 3, 2, 2, 5, 0.52],
  [5, 17, 2, 2, 3, 5, 19, 0.14, 2], [5, 5, 3, 2, 2, 6, 2, 0.81], [4, 14, 5, 1, 2, 3, 15, 0.29], [5, 8, 5, 3, 2, 0, 14, 0.73],
  [5, 4, 6, 2, 2, 3, 8, 0.45, 1], [4, 12, 7, 1, 1, 0, 14, 0.91], [4, 1, 8, 2, 1, 3, 7, 0.36], [5, 7, 8, 2, 2, 0, 16, 0.58],
  [5, 10, 8, 2, 2, 6, 21, 0.67], [5, 16, 8, 3, 2, 6, 15, 0.19], [5, 1, 9, 2, 2, 6, 20, 0.88], [5, 13, 9, 2, 2, 5, 12, 0.07],
];
const STREET_PROPS = [
  [5, 3, 5, 4, 2, 0, 18, 0.31], [5, 2, 2, 2, 2, 2, 4, 0.57], [5, 17, 0, 2, 4, 3, 1, 0.24], [5, 5, 2, 2, 3, 6, 6, 0.84],
  [5, 0, 2, 2, 3, 5, 9, 0.49], [5, 8, 3, 3, 2, 0, 11, 0.69, 1], [5, 12, 3, 2, 2, 6, 13, 0.11], [4, 15, 4, 1, 1, 2, 13, 0.6],
  [5, 16, 5, 3, 2, 6, 20, 0.42], [5, 9, 6, 4, 2, 0, 17, 0.78], [6, 0, 9, 1, 2, 0, 0, 0.26], [5, 14, 8, 3, 2, 6, 17, 0.93],
  [4, 7, 8, 1, 2, 4, 10, 0.35], [5, 11, 9, 2, 2, 0, 2, 0.15], [5, 4, 9, 2, 2, 3, 0, 0.64, 2], [4, 18, 11, 1, 1, 1, 0, 0.2],
];
const MOOR_PROPS = [
  [6, 9, 4, 2, 1, 0, 0, 0.5], [6, 0, 7, 1, 2, 0, 0, 0.27], [4, 5, 8, 1, 1, 6, 0, 0.32], [5, 13, 5, 2, 2, 5, 0, 0.74],
  [5, 15, 1, 2, 4, 3, 1, 0.43], [5, 2, 4, 2, 3, 0, 19, 0.81], [5, 7, 5, 3, 2, 0, 14, 0.16], [5, 10, 6, 2, 2, 3, 8, 0.59],
  [5, 3, 8, 2, 2, 0, 16, 0.37], [4, 17, 6, 1, 2, 3, 15, 0.68], [4, 8, 9, 2, 1, 3, 7, 0.23], [5, 11, 8, 2, 2, 3, 23, 0.95],
  [5, 14, 9, 2, 1, 0, 24, 0.12], [5, 16, 9, 2, 2, 6, 21, 0.54], [4, 6, 10, 1, 2, 0, 22, 0.86], [5, 18, 10, 2, 2, 1, 5, 0.41],
];
const COURT_PROPS = [
  [0, 9, 2, 2, 2, 1, 5, 0.34], [1, 0, 6, 1, 2, 1, 0, 0.71], [2, 19, 8, 1, 2, 6, 0, 0.18], [3, 5, 11, 2, 1, 2, 0, 0.63],
  [5, 2, 4, 2, 2, 3, 8, 0.29, 2], [5, 13, 3, 2, 4, 6, 1, 0.47], [5, 6, 5, 2, 2, 2, 3, 0.82], [4, 11, 6, 1, 1, 0, 0, 0.58],
  [5, 15, 7, 2, 2, 4, 9, 0.66], [5, 8, 8, 2, 2, 6, 12, 0.13],
];
const FIGURES = [[4, 6, 0, 2, 1, 0.31], [7, 7, 0, 0, 3, 0.62], [10, 5, 1, 1, 6, 0.17], [12, 8, 1, 0, 2, 0.88], [14, 6, 2, 0, 0, 0.45], [9, 10, 1, 0, 4, 0.73], [16, 10, 0, 0, 5, 0.09]];

/** The region map's frames: marks [x, y, thing/icon code, flags, terrain bits, hot]. */
function regionFrame({ scale, sketch = 0, ticks = 0, layer = 0, coast = 0, marks, routes = [], river = [], party, lut, samples, terrain = 31, seed = 0.37 }) {
  return {
    size: [320, 192], samples,
    textures: [{ unit: 2, uniform: "uLut", width: 1024, height: 32, bytes: lut }],
    uniforms: [
      ["uRes", "2f", [320, 192]], ["uScale", "1i", scale], ["uSeed", "1f", seed], ["uTerrain", "1i", terrain], ["uTime", "1f", 0.9],
      ["uMark", "4fv", flat(marks.map((m) => m.slice(0, 4)))], ["uMarkB", "4fv", flat(marks.map((m) => [m[4], m[5]]))], ["uMarkCount", "1i", marks.length],
      ["uRoute", "4fv", flat(routes.map((r) => r.slice(0, 4)))], ["uRouteB", "4fv", flat(routes.map((r) => r.slice(4, 8)))], ["uRouteCount", "1i", routes.length],
      ["uRiver", "2fv", river.flat()], ["uRiverCount", "1i", river.length], ["uCoast", "1f", coast], ["uParty", "4f", party ?? [0, 0, 0, 0]],
      ["uSketch", "1i", sketch], ["uTicks", "1i", ticks], ["uTaps", "1i", 5], ["uLayer", "1i", layer],
    ],
  };
}
const REGION_MARKS = [
  [0.14, 0.22, 0, 0, 1, 0], [0.3, 0.4, 1, 0, 2, 1], [0.5, 0.18, 2, 4, 0, 0], [0.62, 0.52, 3, 0, 8, 2], [0.8, 0.3, 4, 1, 0, 0],
  [0.22, 0.7, 6, 0, 1, 0], [0.42, 0.78, 7, 2, 0, 0], [0.58, 0.82, 8, 8, 4, 0], [0.74, 0.7, 13, 1, 2, 0], [0.88, 0.62, 14, 0, 2, 0],
  [0.9, 0.12, 15, 0, 8, 0], [0.05, 0.5, 5, 0, 0, 0], [0.36, 0.08, 20, 2, 0, 0], [0.68, 0.12, 16, 0, 1, 0],
];
const TOWN_MARKS = [
  [0.5, 0.5, 6, 0, 0, 0], [0.3, 0.3, 3, 0, 0, 2], [0.7, 0.28, 4, 1, 0, 0], [0.24, 0.66, 10, 0, 0, 1], [0.76, 0.6, 21, 0, 0, 0],
  [0.12, 0.42, 11, 4, 0, 0], [0.9, 0.46, 8, 8, 0, 0], [0.58, 0.16, 7, 0, 0, 0], [0.42, 0.72, 12, 2, 0, 0], [0.62, 0.7, 18, 0, 0, 0],
  [0.16, 0.18, 19, 0, 0, 0], [0.86, 0.2, 9, 8, 0, 0], [0.38, 0.4, 17, 0, 0, 0],
];
const REGION_ROUTES = [[0.14, 0.22, 0.3, 0.4, 0.2, 0.34, 1, 1], [0.3, 0.4, 0.62, 0.52, 0.46, 0.38, 1, 0], [0.62, 0.52, 0.8, 0.3, 0.74, 0.44, 0, 0], [0.3, 0.4, 0.22, 0.7, 0.24, 0.55, 0, 1]];

/** The battle map: cells R kind | material << 3, G light | seen << 2 | burning << 3 | lamp << 4, B reach | area slots << 1 | hovered template << 7, A the ground's material. */
function battleCells(cols, rows) {
  const out = new Uint8Array(cols * rows * 4);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const i = (y * cols + x) * 4;
    let kind = 0, material = 0, light = (x + y) % 3, seen = x < 10 ? 1 : 0, burning = 0, lamp = 0, reach = 0, area = 0, hover = 0;
    if (y === 0) { kind = 1; material = x < 6 ? 1 : 2; }
    else if ((x === 3 && y === 3) || (x === 8 && y === 5)) { kind = 2; material = 2; }
    else if ((x === 5 && y === 2) || (x === 9 && y === 6)) { kind = 2; material = 1; }
    else if (y === 7 && x < 4) { kind = 3; material = 3; }
    else if (y === 6 && x >= 1 && x <= 3) { kind = 3; material = 1; }
    else if (x >= 10 && y >= 2 && y <= 3) { kind = 4; material = 1; }
    if (x === 6 && y === 4) burning = 1;
    if (x === 2 && y === 2) lamp = 1;
    if (Math.abs(x - 4) + Math.abs(y - 4) <= 3) reach = 1;
    if (Math.abs(x - 7) <= 1 && Math.abs(y - 3) <= 1) area |= 1;
    if (Math.abs(x - 2) <= 1 && Math.abs(y - 5) <= 1) area |= 2;
    if (x >= 8 && x <= 9 && y >= 6 && y <= 7) hover = 1;
    out[i] = kind | (material << 3); out[i + 1] = light | (seen << 2) | (burning << 3) | (lamp << 4); out[i + 2] = reach | (area << 1) | (hover << 7); out[i + 3] = (x * 7 + y) % 5 === 0 ? 1 : x > 8 ? 4 : 0;
  }
  return out;
}
/** tokens [x, y, side, flags, hp, showHp, weapon, seed, fall, ring, element]; fx [from x, y, to x, y, kind, element, t, D, strength, slot, progress, seed, cx, cy, reach, missed]. */
function battleFrame({ tokens, fx, paint = 0, tiles = 0, gridAll = 0, grade = 0, samples, time = 0.8 }) {
  const cols = 12, rows = 8, cell = 24;
  return {
    size: [cols * cell, rows * cell], samples,
    textures: [
      { unit: 0, uniform: "uCells", width: cols, height: rows, bytes: b64(battleCells(cols, rows)) },
      { unit: 1, uniform: "uTiles", width: 256, height: 384, gen: 3 },
      { unit: 2, uniform: "uPaint", width: 192, height: 128, gen: 4, linear: true },
      { unit: 4, uniform: "uTokens", width: 256, height: 128, gen: 5, linear: true },
    ],
    uniforms: [
      ["uRes", "2f", [cols * cell, rows * cell]], ["uOrigin", "2f", [0, 0]], ["uCell", "1f", cell], ["uGrid", "2i", [cols, rows]], ["uTime", "1f", time],
      ["uHover", "2i", [4, 5]], ["uPicked", "2i", [3, 4]], ["uTileOn", "1i", tiles], ["uPaintOn", "1i", paint], ["uGridAll", "1i", gridAll],
      ["uTok", "4fv", flat(tokens.map((t) => t.slice(0, 4)))], ["uTokB", "4fv", flat(tokens.map((t) => t.slice(4, 8)))], ["uTokC", "4fv", flat(tokens.map((t) => [t[8], t[9], t[10], 0]))],
      ["uTokCount", "1i", tokens.length],
      ["uFx", "4fv", flat(fx.map((f) => f.slice(0, 4)))], ["uFxB", "4fv", flat(fx.map((f) => f.slice(4, 8)))], ["uFxC", "4fv", flat(fx.map((f) => f.slice(8, 12)))],
      ["uFxD", "4fv", flat(fx.map((f) => f.slice(12, 16)))], ["uFxCount", "1i", fx.length], ["uAim", "4f", [6.5, 4.5, 3, 1]],
      ["uSideParty", "3f", [0.2, 0.55, 0.52]], ["uSideFoe", "3f", [0.7, 0.22, 0.16]], ["uGrade", "4f", [0.5, 0.55, 0.3, 0.45]], ["uGradeOn", "1i", grade],
    ],
  };
}
const BATTLE_TOKENS_1 = [
  [3, 4, 0, 3, 1, 0, 1, 0.3, -1, -1, 0], [5, 5, 0, 0, 0.6, 0, 3, 0.7, -1, 0.4, 5], [7, 3, 1, 0, 0.5, 1, 6, 0.2, -1, -1, 0], [8, 4, 1, 0, 0.3, 1, 2, 0.9, 0.5, -1, 0],
  [9, 2, 1, 4, 0, 1, 5, 0.4, -1, -1, 0], [2, 6, 2, 0, 1, 0, 4, 0.6, -1, -1, 0], [10, 6, 0, 4, 0, 0, 0, 0.1, -1, 0.7, 4], [6, 6, 1, 2, 0.8, 1, 1, 0.5, -1, -1, 0],
];
const BATTLE_TOKENS_2 = [
  [3, 4, 0, 1 | 8, 1, 0, 1, 0.3, -1, -1, 0], [5, 5, 0, 8, 0.6, 0, 3, 0.7, -1, 0.6, 1], [7, 3, 1, 8, 0.5, 1, 6, 0.2, 0.3, -1, 0], [9, 2, 1, 4 | 8, 0, 1, 5, 0.4, -1, -1, 0],
  [2, 6, 2, 8, 1, 0, 4, 0.6, -1, -1, 0], [8, 6, 1, 2, 0.4, 1, 2, 0.8, -1, 0.3, 6],
];
const BATTLE_FX_1 = [
  [3.5, 4.2, 7.5, 3.2, 0, 0, 0.3, 1, 2, -1, 0.5, 0.31, 0, 0, 0, 0], [3.5, 4.2, 8.5, 4.2, 0, 9, 0.2, 0.6, 1, -1, 0.7, 0.62, 0, 0, 0, 1],
  [0, 0, 5.5, 5.5, 1, 1, 0.5, 1.2, 2, -1, 1, 0.17, 0, 0, 0, 0], [0, 0, 9.5, 2.5, 1, 2, 0.05, 0.2, 3, -1, 1, 0.88, 0, 0, 0, 0],
  [0, 0, 7.5, 3.5, 2, 0, 0.9, 1.8, 2, 0, 1, 0.45, 7.5, 3.5, 1.5, 0], [0, 0, 2.5, 6.5, 1, 6, 0.4, 1, 1, -1, 1, 0.73, 0, 0, 0, 0],
];
const BATTLE_FX_2 = [
  [0, 0, 4.5, 5.5, 1, 3, 0.35, 1, 2, -1, 1, 0.21, 0, 0, 0, 0], [0, 0, 6.5, 6.5, 1, 4, 0.25, 0.8, 1, -1, 1, 0.52, 0, 0, 0, 0],
  [0, 0, 8.5, 3.5, 1, 5, 0.4, 1, 3, -1, 1, 0.83, 0, 0, 0, 0], [0, 0, 2.5, 5.5, 2, 7, 1.1, 2, 2, 1, 1, 0.37, 2.5, 5.5, 1.5, 0],
  [0, 0, 10.5, 5.5, 1, 8, 0.15, 0.5, 2, -1, 1, 0.64, 0, 0, 0, 0], [2.5, 6.2, 9.5, 2.2, 0, 2, 0.1, 0.4, 2, -1, 0.3, 0.19, 0, 0, 0, 0],
  [0, 0, 5.5, 2.5, 1, 10, 0.2, 0.6, 1, -1, 1, 0.48, 0, 0, 0, 0], [0, 0, 3.5, 4.5, 1, 9, 0.08, 0.4, 1, -1, 1, 0.91, 0, 0, 0, 0],
];
/** The battle room: figures [feet x, y, height, side, weapon, seed, flags, fall, lunge dx, dy, glow, element]; fx as the battle's, from/to in picture units, plus the start and end heights, radius, missed, depth. */
function roomFrame({ figures, fx, samples, time = 0.7 }) {
  const w = 320, h = 192, cols = 10, rows = 6;
  const mask = new Uint8Array(cols * rows);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) mask[y * cols + x] = (Math.abs(x - 6) <= 1 && Math.abs(y - 3) <= 1 ? 1 : 0) | (x <= 2 && y >= 3 ? 2 : 0);
  return {
    size: [w, h], samples,
    textures: [{ unit: 0, uniform: "uMask", width: cols, height: rows, bytes: b64(mask), format: "R8" }],
    uniforms: [
      ["uRes", "2f", [w, h]], ["uRect", "4f", [0, 0, w, h]], ["uAspect", "1f", w / h], ["uProj", "4f", [0.42, 0.97, 0.55, 0.98]], ["uGrid", "2i", [cols, rows]],
      ["uFig", "4fv", flat(figures.map((f) => f.slice(0, 4)))], ["uFigB", "4fv", flat(figures.map((f) => f.slice(4, 8)))], ["uFigC", "4fv", flat(figures.map((f) => f.slice(8, 12)))],
      ["uFigCount", "1i", figures.length],
      ["uFx", "4fv", flat(fx.map((f) => f.slice(0, 4)))], ["uFxB", "4fv", flat(fx.map((f) => f.slice(4, 8)))], ["uFxC", "4fv", flat(fx.map((f) => f.slice(8, 12)))],
      ["uFxD", "4fv", flat(fx.map((f) => f.slice(12, 16)))], ["uFxZ", "1fv", fx.map((f) => f[16])], ["uFxCount", "1i", fx.length], ["uTime", "1f", time],
      ["uSideParty", "3f", [0.2, 0.55, 0.52]], ["uSideFoe", "3f", [0.7, 0.22, 0.16]],
    ],
  };
}
const ROOM_FIGURES_1 = [
  [0.3, 0.55, 0.3, 1, 6, 0.2, 0, -1, 0, 0, -1, 0], [0.7, 0.6, 0.32, 1, 2, 0.8, 4, -1, 0, 0, -1, 0], [0.5, 0.7, 0.4, 2, 0, 0.5, 0, 0.5, 0, 0, -1, 0],
  [0.22, 0.82, 0.48, 0, 3, 0.4, 2, -1, 0.02, -0.01, 0.4, 5], [0.62, 0.9, 0.55, 0, 1, 0.1, 1, -1, 0, 0, -1, 0], [0.84, 0.95, 0.58, 0, 4, 0.7, 8, -1, 0, 0, -1, 0],
];
const ROOM_FX_1 = [
  [0.62, 0.7, 0.3, 0.45, 0, 0, 0.3, 1, 2, -1, 0.5, 0.31, 0.55, 0.32, 0, 0, 0.6], [0.22, 0.6, 0.7, 0.45, 0, 9, 0.2, 0.6, 1, -1, 0.6, 0.62, 0.48, 0.32, 0, 1, 0.82],
  [0, 0, 0.5, 0.5, 1, 1, 0.5, 1.2, 2, -1, 1, 0.17, 0.4, 0.4, 0.12, 0, 0.7], [0, 0, 0.7, 0.52, 2, 0, 0.9, 1.8, 2, 0, 1, 0.45, 0.32, 0.32, 0.16, 0, 0.75],
  [0, 0, 0.3, 0.42, 1, 2, 0.05, 0.2, 3, -1, 1, 0.88, 0.3, 0.3, 0.1, 0, 0.55], [0, 0, 0.85, 0.75, 1, 6, 0.4, 1, 1, -1, 1, 0.73, 0.58, 0.58, 0.12, 0, 0.95],
];
const ROOM_FX_2 = [
  [0, 0, 0.3, 0.45, 1, 3, 0.35, 1, 2, -1, 1, 0.21, 0.3, 0.3, 0.12, 0, 0.55], [0, 0, 0.5, 0.6, 1, 4, 0.25, 0.8, 1, -1, 1, 0.52, 0.4, 0.4, 0.12, 0, 0.7],
  [0, 0, 0.72, 0.55, 1, 5, 0.4, 1, 3, -1, 1, 0.83, 0.32, 0.32, 0.12, 0, 0.8], [0, 0, 0.18, 0.8, 2, 7, 1.1, 2, 2, 1, 1, 0.37, 0.45, 0.45, 0.14, 0, 0.85],
  [0, 0, 0.85, 0.7, 1, 8, 0.15, 0.5, 2, -1, 1, 0.64, 0.55, 0.55, 0.12, 0, 0.9], [0.84, 0.75, 0.2, 0.5, 0, 2, 0.1, 0.4, 2, -1, 0.4, 0.19, 0.58, 0.34, 0, 0, 0.6],
  [0, 0, 0.45, 0.62, 1, 10, 0.2, 0.6, 1, -1, 1, 0.48, 0.42, 0.42, 0.1, 0, 0.72], [0, 0, 0.6, 0.88, 1, 9, 0.08, 0.4, 1, -1, 1, 0.91, 0.55, 0.55, 0.1, 0, 0.92],
];

/** The engine's programs at a source tree (the working tree, or a git ref exported to a temporary folder). */
export async function loadPrograms(srcRoot) {
  const at = (file) => pathToFileURL(path.join(srcRoot, "src/lib/live2d-gl", file)).href;
  const scene = await import(at("scene-shader.ts"));
  const battle = await import(at("battle-shader.ts"));
  const region = await import(at("region-shader.ts"));
  const room = await import(at("effects-room.ts"));
  const glsl = await import(at("glsl.ts"));
  const themes = await import(at("themes.ts"));
  const lutOf = (theme) => b64(themes.paletteLut(themes.paletteOf(theme)));
  // SHADER_DIET_2: a view drawn in passes is a pipeline: { passes: [{ id, label, fragment, kind, group }] } (passes.ts
  // chainPlan says how they are chained); a tree before it has one program per view
  const chain = (list) => list.map(({ id, label, fragment, kind, group, keep }) => ({ id, label, fragment, kind, group: group ?? null, keep: keep ?? false }));
  const sceneProgram = scene.scenePasses ? { passes: chain(scene.scenePasses()) } : { fragment: scene.sceneFragment(true) };
  const paintingFragment = scene.scenePasses ? scene.SCENE_FRAGMENT : scene.sceneFragment(false);
  const regionProgram = region.regionPasses ? { passes: chain(region.regionPasses()) } : { fragment: region.REGION_FRAGMENT };
  const lut = { inn: lutOf(themes.themeOf("inn")), mine: lutOf(themes.themeOf("mine")), region: lutOf(themes.MAP_THEMES.region), town: lutOf(themes.MAP_THEMES.town) };
  const lights = [[0.3, 0.25, 0.3, 0.2, 1, 0.78, 0.44, 1], [0.45, 0.42, 0.25, 0.85, 1, 0.48, 0.16, 1.35], [0.75, 0.6, 0.22, 0.2, 1, 0.78, 0.44, 1]];
  const composedFrames = [
    sceneFrame({ layout: "inside", tod: 3, weather: 0, mat: [2, 2, 1, 1, 1], ambient: [1, 0.78, 0.44], props: INN_PROPS, figures: FIGURES, lights, lut: lut.inn, samples: [[40, 60], [152, 120], [250, 170]] }),
    sceneFrame({ layout: "yard", tod: 1, weather: 2, mat: [0, 1, 0, 1, 1], tower: 0, props: YARD_PROPS, figures: FIGURES.slice(0, 5), lights: lights.slice(1), lut: lut.mine, samples: [[20, 8], [100, 100], [300, 150]] }),
    sceneFrame({ layout: "street", tod: 2, weather: 3, mat: [1, 2, 0, 2, 1], tower: 1, props: STREET_PROPS, figures: FIGURES.slice(2), lights, ambient: [1, 0.7, 0.4], stream: [5 + 2 * 0.55, 0.8, 1, 0], lut: lut.inn, samples: [[10, 4], [96, 100], [200, 160]] }),
    sceneFrame({ layout: "court", tod: 1, weather: 0, mat: [1, 2, 1, 1, 1], overlay: 1, props: COURT_PROPS, lut: lut.inn, samples: [[160, 40], [70, 90], [250, 150]] }),
  ];
  const sketchFrame = sceneFrame({ layout: "open", tod: 1, weather: 4, mat: [0, 1, 0, 1, 1], tower: 1, sketch: 1, props: MOOR_PROPS, figures: FIGURES, lut: lut.mine,
    roads: [...Array(20).keys()].flatMap((x) => [[x, 8]]).concat([[9, 4], [10, 4], [9, 5], [10, 5], [9, 6], [10, 6], [9, 7], [10, 7]]), samples: [[30, 20], [120, 100], [260, 150]] });
  const paintingFrames = [0, 1].map((k) => ({
    size: [320, 180], samples: [[40, 40], [160, 90], [290, 160]],
    textures: [{ unit: 0, uniform: "uPicture", width: 256, height: 144, gen: 6, linear: true }, { unit: 3, uniform: "uOver", width: 320, height: 180, gen: 7 }],
    uniforms: [
      ["uRes", "2f", [320, 180]], ["uRect", "4f", [0, 0, 320, 180]], ["uVariant", "1i", 0], ["uTime", "1f", 1.25 + k], ["uTod", "1i", k ? 3 : 2], ["uWeather", "1i", k ? 4 : 2],
      ["uLayout", "1i", 3], ["uLight", "4fv", flat(lights.map((l) => l.slice(0, 4)))], ["uLightC", "4fv", flat(lights.map((l) => l.slice(4, 8)))], ["uLightCount", "1i", 3],
      ["uHot", "4fv", flat([[0.2, 0.3, 0, 1], [0.5, 0.5, 1, 2], [0.7, 0.4, 2, 1], [0.8, 0.8, 0, 0]])], ["uHotCount", "1i", 4], ["uOverOn", "1i", k ? 0 : 1],
      ["uGrade", "4f", [0.5, 0.6, 0.3, 0.45]], ["uGradeOn", "1i", k ? 0 : 1], ["uPropCount", "1i", 0], ["uFigCount", "1i", 0],
    ],
  }));
  const regionFrames = [
    regionFrame({ scale: 0, marks: REGION_MARKS, routes: REGION_ROUTES, river: [[0.0, 0.6], [0.3, 0.55], [0.55, 0.86], [0.8, 0.9], [1, 0.8]], party: [0.31, 0.41, 1, 0], lut: lut.region, samples: [[20, 20], [100, 80], [250, 150]] }),
    regionFrame({ scale: 0, sketch: 1, ticks: 1, marks: REGION_MARKS, routes: REGION_ROUTES, river: [[0.0, 0.6], [0.3, 0.55], [0.55, 0.86]], lut: lut.region, samples: [[20, 20], [100, 80], [250, 150]] }),
    regionFrame({ scale: 0, layer: 1, marks: REGION_MARKS, party: [0.31, 0.41, 1, 0], lut: lut.region, samples: [[99, 77], [100, 80], [250, 150]] }),
  ];
  const townFrames = [
    regionFrame({ scale: 1, coast: 0.86, terrain: 2, marks: TOWN_MARKS, river: [[0.0, 0.3], [0.4, 0.42], [1, 0.38]], party: [0.5, 0.52, 1, 0], lut: lut.town, samples: [[20, 20], [160, 96], [300, 180]] }),
    regionFrame({ scale: 1, sketch: 1, ticks: 1, coast: 0.86, terrain: 2, marks: TOWN_MARKS, river: [[0.0, 0.3], [0.4, 0.42], [1, 0.38]], lut: lut.town, samples: [[20, 20], [160, 96], [300, 180]] }),
  ];
  const battleFrames = [
    battleFrame({ tokens: BATTLE_TOKENS_1, fx: BATTLE_FX_1, samples: [[30, 100], [140, 60], [270, 170]] }),
    battleFrame({ tokens: BATTLE_TOKENS_2, fx: BATTLE_FX_2, paint: 1, tiles: 1, gridAll: 1, grade: 1, samples: [[30, 100], [140, 60], [270, 170]], time: 1.6 }),
    battleFrame({ tokens: BATTLE_TOKENS_1.slice(0, 5), fx: [], tiles: 1, samples: [[30, 100], [140, 60], [270, 170]], time: 2.2 }),
  ];
  const roomFrames = [
    roomFrame({ figures: ROOM_FIGURES_1, fx: ROOM_FX_1, samples: [[96, 100], [160, 130], [220, 160]] }),
    roomFrame({ figures: ROOM_FIGURES_1.slice(1, 5), fx: ROOM_FX_2, samples: [[96, 100], [160, 130], [220, 160]], time: 1.3 }),
  ];
  const artFrame = (extra) => ({
    size: [320, 192], samples: [[8, 8], [160, 96], [300, 180]],
    textures: [{ unit: 3, uniform: "uArt", width: 320, height: 192, gen: 8 }, { unit: 4, uniform: "uPaint", width: 256, height: 160, gen: 6, linear: true }, { unit: 5, uniform: "uOver", width: 320, height: 192, gen: 7 }],
    uniforms: [["uRes", "2f", [320, 192]], ["uRect", "4f", [12, 6, 296, 178]], ["uFade", "1f", 0.6], ["uGrade", "4f", [0.5, 0.6, 0.3, 0.45]], ["uGradeOn", "1i", 1], ...extra],
  });
  return [
    { id: "scene", label: "the composed scene (b)", vertex: glsl.PASS_VERTEX, ...sceneProgram, frames: composedFrames },
    { id: "sketch", label: "the sketch (b, flat)", vertex: glsl.PASS_VERTEX, ...sceneProgram, frames: [sketchFrame], note: "the composed program(s), uSketch 1" },
    { id: "battle", label: "the battle top-down", vertex: battle.VERTEX, ...(battle.battlePasses ? { passes: chain(battle.battlePasses()) } : { fragment: battle.FRAGMENT }), frames: battleFrames },
    { id: "room", label: "the battle room", vertex: glsl.PASS_VERTEX, ...(room.roomPasses ? { passes: chain(room.roomPasses()) } : { fragment: room.ROOM_FRAGMENT }), frames: roomFrames },
    { id: "region", label: "the region", vertex: glsl.PASS_VERTEX, ...regionProgram, frames: regionFrames },
    { id: "town", label: "the town", vertex: glsl.PASS_VERTEX, ...regionProgram, frames: townFrames, note: "the region program, uScale 1" },
    { id: "painting", label: "the painted scene (a)", vertex: glsl.PASS_VERTEX, fragment: paintingFragment, frames: paintingFrames },
    { id: "map-paint", label: "the map's painting pass", vertex: glsl.PASS_VERTEX, fragment: region.MAP_PAINT_FRAGMENT, frames: [artFrame([])] },
    { id: "blit", label: "the blit", vertex: glsl.PASS_VERTEX, fragment: glsl.BLIT_FRAGMENT, frames: [artFrame([])] },
  ];
}

// ---- the page --------------------------------------------------------------------------------------------------------
/** Runs in the page: link the program beside the page (KHR_parallel_shader_compile, asking only COMPLETION_STATUS until
 * it is done), then draw each frame and read it back. Returns the times, the renderer and the readback. SHADER_DIET_2: a
 * pipeline's passes are linked one after another, each timed on its own (each is a program the budget applies to; a pass
 * still compiling at `timeoutMs` stops the run there), then every frame is drawn through the chain as the renderers draw
 * it (`plan`: passes.ts chainPlan; the state in RGBA32UI pairs from `stateUnit` on) and the last pass's picture is read. */
async function inPage({ vertex, fragment, passes, plan, stateUnit, stateTextures, stateSamplers, frames, nonce, keep, timeoutMs }) {
  const canvas = document.createElement("canvas");
  document.body.append(canvas);
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true, depth: false, stencil: false });
  if (!gl) return { error: "no webgl2" };
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const debug = gl.getExtension("WEBGL_debug_shaders");
  const tag = `\n// gl-check ${nonce}\n`; // a fresh source each run: no shader or program cache can answer
  const shader = (type, source) => { const s = gl.createShader(type); gl.shaderSource(s, source.replace(/^(#version[^\n]*\n)/, `$1${tag}`)); gl.compileShader(s); return s; };
  const list = passes ?? [{ id: null, fragment, kind: "out" }];
  const progress = (window.__glcheck = { passes: [] });
  const linked = [];
  let linkMs = 0, translated = 0;
  for (const pass of list) {
    const t0 = performance.now();
    const vs = shader(gl.VERTEX_SHADER, vertex), fs = shader(gl.FRAGMENT_SHADER, pass.fragment);
    const program = gl.createProgram();
    gl.attachShader(program, vs); gl.attachShader(program, fs);
    gl.bindAttribLocation(program, 0, "aPos");
    gl.linkProgram(program);
    progress.passes.push({ id: pass.id, linkMs: null, linking: true });
    const row = progress.passes.at(-1);
    if (parallel) while (!gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
      if (performance.now() - t0 > timeoutMs) { row.timedOut = true; return { renderer, timedOut: true, linkMs: null, passes: progress.passes }; }
      await new Promise((resolve) => setTimeout(resolve, 2));
    }
    const ok = gl.getProgramParameter(program, gl.LINK_STATUS);
    row.linkMs = performance.now() - t0; row.linking = false;
    linkMs += row.linkMs;
    if (!ok) return { renderer, linkMs, passes: progress.passes, error: `${pass.id ? `${pass.id}: ` : ""}${(gl.getShaderInfoLog(fs) || gl.getShaderInfoLog(vs) || gl.getProgramInfoLog(program) || "link failed").trim().slice(0, 2000)}` };
    row.translated = debug ? (debug.getTranslatedShaderSource(fs) || "").length : null;
    translated += row.translated ?? 0;
    linked.push(program);
  }
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const bytesOf = (row) => {
    if (row.bytes) return Uint8Array.from(atob(row.bytes), (ch) => ch.charCodeAt(0));
    const out = new Uint8Array(row.width * row.height * 4);
    for (let y = 0; y < row.height; y++) for (let x = 0; x < row.width; x++) {
      const i = (y * row.width + x) * 4, u = x / row.width, v = y / row.height, g = row.gen;
      const wave = Math.sin(u * 9.1 + g) * 0.5 + 0.5, cells = ((x >> 3) + (y >> 3) + g) % 3;
      out[i] = Math.round(255 * (0.25 + 0.5 * u * wave));
      out[i + 1] = Math.round(255 * (0.2 + 0.45 * v + 0.1 * cells));
      out[i + 2] = Math.round(255 * (0.3 + 0.35 * (1 - u) * (1 - v)));
      out[i + 3] = g === 7 ? (cells === 0 && x % 5 < 3 ? 255 : 0) : g === 5 ? (Math.hypot((x % 32) - 16, (y % 32) - 16) < 12 ? 255 : 0) : 255;
      if (g === 5) for (let c = 0; c < 3; c++) out[i + c] = Math.round(out[i + c] * out[i + 3] / 255); // premultiplied, as the token atlas is
    }
    return out;
  };
  const hash = (h, bytes) => { for (let i = 0; i < bytes.length; i++) { h ^= bytes[i]; h = Math.imul(h, 16777619) >>> 0; } return h; };
  let h = 2166136261, firstFrameMs = null, samples = null;
  const kept = [], keptPasses = {};
  // --png: a state pass's first state texture read back (RGBA32UI, the float bits of its colour) as 8-bit RGBA, bottom-up
  const toBase64 = (bytes) => { let text = ""; for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(text); };
  const readState = (w, hgt) => {
    const words = new Uint32Array(w * hgt * 4);
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    gl.readPixels(0, 0, w, hgt, gl.RGBA_INTEGER, gl.UNSIGNED_INT, words);
    const floats = new Float32Array(words.buffer), bytes = new Uint8Array(w * hgt * 4);
    for (let i = 0; i < bytes.length; i += 4) {
      for (let c = 0; c < 3; c++) { const v = floats[i + c]; bytes[i + c] = v > 0 ? Math.round(Math.min(v, 1) * 255) : 0; }
      bytes[i + 3] = 255;
    }
    return toBase64(bytes);
  };
  let readMs = 0;
  const textures = [];
  // the chain's state: three sets of RGBA32UI textures (passes.ts stateTargets), each set on one framebuffer
  const pairs = passes ? [0, 1, 2].map(() => ({ textures: Array.from({ length: stateTextures }, () => gl.createTexture()), framebuffer: gl.createFramebuffer() })) : [];
  const sizeStates = (w, hgt) => {
    gl.activeTexture(gl.TEXTURE0 + stateUnit);
    for (const pair of pairs) {
      for (const t of pair.textures) {
        gl.bindTexture(gl.TEXTURE_2D, t);
        for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32UI, w, hgt, 0, gl.RGBA_INTEGER, gl.UNSIGNED_INT, null);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, pair.framebuffer);
      pair.textures.forEach((t, k) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + k, gl.TEXTURE_2D, t, 0));
      gl.drawBuffers(pair.textures.map((_, k) => gl.COLOR_ATTACHMENT0 + k));
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  const bindStates = (list) => list.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + stateUnit + i); gl.bindTexture(gl.TEXTURE_2D, t); });
  for (const [index, frame] of frames.entries()) {
    const [w, hgt] = frame.size;
    canvas.width = w; canvas.height = hgt;
    gl.viewport(0, 0, w, hgt);
    if (passes) sizeStates(w, hgt);
    for (const row of frame.textures) {
      const t = gl.createTexture(); textures.push(t);
      gl.activeTexture(gl.TEXTURE0 + row.unit); gl.bindTexture(gl.TEXTURE_2D, t);
      const filter = row.linear ? gl.LINEAR : gl.NEAREST;
      for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
      if (row.format === "R8") gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, row.width, row.height, 0, gl.RED, gl.UNSIGNED_BYTE, bytesOf(row));
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, row.width, row.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytesOf(row));
    }
    const f0 = performance.now();
    for (const [i, program] of linked.entries()) {
      gl.useProgram(program);
      for (const row of frame.textures) gl.uniform1i(gl.getUniformLocation(program, row.uniform), row.unit);
      for (const [name, type, value] of frame.uniforms) {
        const at = gl.getUniformLocation(program, name);
        if (!at) continue; // a uniform the program does not use has no location (as in the renderers)
        const v = Array.isArray(value) ? value : [value];
        if (type.endsWith("v")) { if (v.length) gl[`uniform${type}`](at, type.startsWith("1i") ? new Int32Array(v) : new Float32Array(v)); }
        else gl[`uniform${type}`](at, ...v);
      }
      const step = passes ? plan[i] : { target: null, input: null, base: null, chain: 0 };
      if (passes) {
        for (const [name, unit] of stateSamplers) gl.uniform1i(gl.getUniformLocation(program, name), unit);
        gl.uniform1i(gl.getUniformLocation(program, "uChain"), step.chain);
        // passes.ts stateInputs: the last set's textures on uIn0.., the kept base's on uBase0..
        const input = step.input === null ? null : pairs[step.input], base = step.base === null ? null : pairs[step.base];
        bindStates([...Array.from({ length: stateTextures }, (_, k) => input?.textures[k] ?? null), ...Array.from({ length: stateTextures }, (_, k) => base?.textures[k] ?? null)]);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, step.target === null ? null : pairs[step.target].framebuffer);
      if (step.target === null) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (keep && passes && step.target !== null) {
        const r0 = performance.now();
        (keptPasses[passes[i].id] ??= []).push({ w, h: hgt, rgba: readState(w, hgt) });
        readMs += performance.now() - r0;
      }
    }
    if (passes) bindStates([null, null, null, null]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const pixels = new Uint8Array(w * hgt * 4);
    gl.readPixels(0, 0, w, hgt, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    if (index === 0) {
      firstFrameMs = performance.now() - f0 - readMs; // the passes' --png readbacks are not the frame's time
      samples = frame.samples.map(([x, y]) => { const i = ((hgt - 1 - y) * w + x) * 4; return [x, y, ...pixels.slice(i, i + 4)]; });
    }
    h = hash(h, pixels);
    if (keep) kept.push({ w, h: hgt, rgba: toBase64(pixels) });
  }
  for (const t of textures) gl.deleteTexture(t);
  for (const pair of pairs) { gl.deleteFramebuffer(pair.framebuffer); for (const t of pair.textures) gl.deleteTexture(t); }
  return { renderer, linkMs, firstFrameMs, parallel: !!parallel, translated: debug ? translated : null, hash: h.toString(16).padStart(8, "0"), samples, ...(passes ? { passes: progress.passes } : {}), ...(keep ? { kept, keptPasses } : {}) };
}

// ---- the browser -----------------------------------------------------------------------------------------------------
const BACKENDS = {
  swiftshader: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  d3d11: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"],
  vulkan: ["--use-angle=vulkan", "--enable-features=Vulkan", "--enable-gpu", "--ignore-gpu-blocklist"],
  gl: ["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"],
};
/** What actually ran, from the renderer string (ANGLE names its backend there). WARP is Direct3D 11 in software. */
export function backendOf(renderer) {
  const r = String(renderer);
  if (/SwiftShader/i.test(r)) return "swiftshader";
  if (/Microsoft Basic Render Driver|WARP/i.test(r)) return "warp";
  if (/Direct3D11|D3D11/i.test(r)) return "d3d11";
  if (/Direct3D9|D3D9/i.test(r)) return "d3d9";
  if (/Vulkan/i.test(r)) return "vulkan";
  if (/Metal/i.test(r)) return "metal";
  if (/OpenGL/i.test(r)) return "gl";
  return "unknown";
}
const COMMON_FLAGS = ["--disable-gpu-program-cache", "--disable-gpu-shader-disk-cache", "--enable-privileged-webgl-extensions", "--disable-gpu-watchdog", "--no-first-run"];

function playwright() {
  const require = createRequire(import.meta.url);
  for (const id of [process.env.PLAYWRIGHT_MODULE, "playwright", "playwright-core"].filter(Boolean)) {
    try { return require(id); } catch { /* the next one */ }
  }
  throw new Error("Playwright is not installed: npm install -g playwright (or set PLAYWRIGHT_MODULE to its folder)");
}
async function launch(options) {
  const { chromium } = playwright();
  return chromium.launch({
    headless: !options.headed, args: [...BACKENDS[options.backend], ...COMMON_FLAGS],
    // a full Chromium (Playwright's "chromium" channel is the new headless) unless another browser is named: the old
    // headless shell serves no chrome://gpu
    ...(options.executable ? { executablePath: options.executable } : { channel: options.channel ?? "chromium" }),
  });
}
/** chrome://gpu's own words for the active backend: its GL_RENDERER and Display type lines (shadow roots included). The
 * page is served by a full Chromium (new headless or headed); the old headless shell refuses it — then the WebGL
 * renderer string alone decides. */
async function gpuPage(browser) {
  const page = await browser.newPage();
  try {
    await page.goto("chrome://gpu", { timeout: 20_000 });
    await page.waitForTimeout(1500);
    const text = await page.evaluate(() => {
      const walk = (node) => [node.textContent ?? "", ...[...node.querySelectorAll("*")].filter((n) => n.shadowRoot).map((n) => walk(n.shadowRoot))].join("\n");
      return walk(document);
    });
    const renderer = text.match(/GL_RENDERER\s*:\s*(.*?)\s*GL_VERSION/)?.[1] ?? null;
    const display = text.match(/Display type\s*:\s*(ANGLE_(?:D3D11on12|D3D11|D3D9|OPENGLES|OPENGL|VULKAN|SWIFTSHADER|METAL))/)?.[1] ?? null;
    return { renderer, display };
  } catch (error) {
    return { error: String(error).split("\n")[0].slice(0, 200) };
  } finally {
    await page.close();
  }
}
const DISPLAY_BACKEND = { ANGLE_D3D11: "d3d11", ANGLE_D3D11on12: "d3d11on12", ANGLE_D3D9: "d3d9", ANGLE_OPENGL: "gl", ANGLE_OPENGLES: "gl", ANGLE_VULKAN: "vulkan", ANGLE_SWIFTSHADER: "swiftshader", ANGLE_METAL: "metal" };

async function runProgram(program, options, nonce) {
  const browser = await launch(options);
  try {
    const page = await browser.newPage();
    await page.setContent("<!doctype html><title>gl-check</title><body></body>");
    const plan = program.passes ? chainPlan(program.passes) : null;
    const work = page.evaluate(inPage, { vertex: program.vertex, fragment: program.fragment ?? null, passes: program.passes ?? null, plan, stateUnit: STATE_UNIT, stateTextures: STATE_TEXTURES, stateSamplers: STATE_SAMPLERS.map(([name, { value }]) => [name, value]), frames: program.frames,
      nonce, keep: !!options.png, timeoutMs: options.timeout * 1000 });
    // the page stops a pass still compiling at the timeout itself; this is the backstop (a page that stopped answering)
    const timer = new Promise((resolve) => setTimeout(() => resolve({ timedOut: true }), (options.timeout * (program.passes?.length ?? 1) + 30) * 1000));
    let result = await Promise.race([work, timer]);
    work.catch(() => {});
    if (result.timedOut && !result.passes && program.passes) {
      const seen = await Promise.race([page.evaluate(() => window.__glcheck ?? null).catch(() => null), new Promise((resolve) => setTimeout(() => resolve(null), 5000))]);
      if (seen) result = { ...result, passes: seen.passes };
    }
    return result;
  } catch (error) {
    return { error: String(error).slice(0, 500) };
  } finally {
    await browser.close().catch(() => {});
  }
}

/** The source tree at a git ref, exported to a temporary folder (only src/, as the shader modules import within it). */
function exportRef(ref) {
  const folder = mkdtempSync(path.join(tmpdir(), "gl-check-"));
  const archive = execFileSync("git", ["archive", "--format=tar", ref, "src/lib"], { cwd: ROOT, maxBuffer: 1 << 28 });
  execFileSync("tar", ["-x", "-C", folder], { input: archive });
  return folder;
}

/** A PNG of a frame read back bottom-up (for --png: to look at the fixtures, and at what differs); `topDown` for an
 * image already in reading order (the contact sheets). */
function writePng(file, w, h, rgba, { topDown = false } = {}) {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (bytes) => { let c = 0xffffffff; for (const b of bytes) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const out = Buffer.alloc(12 + data.length); out.writeUInt32BE(data.length, 0); out.write(type, 4, "ascii"); data.copy(out, 8); out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length); return out; };
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { const row = topDown ? y : h - 1 - y; raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, row * w * 4, (row + 1) * w * 4); }
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 6;
  writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
}

// ---- the contact sheets (--png) ----------------------------------------------------------------------------------------
// SHADER_DIET_2 Part 3: per program, one sheet — a row per frame: before | after | the diff mask (red: a channel off by
// more than DIFF_LIMIT/255, amber: off by 1..DIFF_LIMIT, the after dimmed where equal); then a row per pass of the
// chain: its first state texture per frame (before | after | mask where both runs have that pass, else the run's own).
// A thin bar over each cell says what it is: blue before, green after, red the mask, grey a pass. Images bottom-up (as
// read back); the sheet top-down.
export const DIFF_LIMIT = 8;
const BAR = { before: [70, 130, 220], after: [70, 180, 100], mask: [220, 70, 60], pass: [150, 150, 150] };
/** The diff of two same-size RGBA images (bottom-up): its mask (bottom-up), the pixels with a channel off by more than
 * DIFF_LIMIT, the pixels that differ at all, and the largest difference. Null when the sizes differ. */
export function diffImages(a, b) {
  if (!a || !b || a.w !== b.w || a.h !== b.h) return null;
  const mask = Buffer.alloc(a.w * a.h * 4);
  let over = 0, changed = 0, max = 0;
  for (let i = 0; i < mask.length; i += 4) {
    let d = 0;
    for (let c = 0; c < 4; c++) d = Math.max(d, Math.abs(a.rgba[i + c] - b.rgba[i + c]));
    max = Math.max(max, d);
    if (d > 0) changed++;
    if (d > DIFF_LIMIT) { over++; mask.set([255, 40, 40, 255], i); }
    else if (d > 0) mask.set([255, 190, 60, 255], i);
    else mask.set([b.rgba[i] >> 2, b.rgba[i + 1] >> 2, b.rgba[i + 2] >> 2, 255], i);
  }
  return { w: a.w, h: a.h, rgba: mask, over, changed, max, pixels: a.w * a.h };
}
/** Rows of cells ({ w, h, rgba bottom-up, bar } or null for an empty slot) laid out top-down on a dark ground. */
export function contactSheet(rows, { gap = 4, bar = 3 } = {}) {
  const widths = rows.map((row) => row.reduce((sum, cell) => sum + (cell?.w ?? 0) + gap, gap));
  const heights = rows.map((row) => Math.max(0, ...row.map((cell) => cell?.h ?? 0)) + bar + gap);
  const w = Math.max(1, ...widths), h = Math.max(1, heights.reduce((sum, v) => sum + v, gap));
  const out = Buffer.alloc(w * h * 4);
  for (let i = 0; i < out.length; i += 4) out.set([24, 24, 28, 255], i);
  let y0 = gap;
  rows.forEach((row, r) => {
    let x0 = gap;
    for (const cell of row) {
      if (!cell) continue;
      for (let y = 0; y < bar; y++) for (let x = 0; x < cell.w; x++) out.set([...(BAR[cell.bar] ?? BAR.pass), 255], ((y0 + y) * w + x0 + x) * 4);
      for (let y = 0; y < cell.h; y++) cell.rgba.copy(out, ((y0 + bar + y) * w + x0) * 4, (cell.h - 1 - y) * cell.w * 4, (cell.h - y) * cell.w * 4);
      x0 += cell.w + gap;
    }
    y0 += heights[r];
  });
  return { w, h, rgba: out };
}
const image = (frame) => (frame ? { w: frame.w, h: frame.h, rgba: Buffer.isBuffer(frame.rgba) ? frame.rgba : Buffer.from(frame.rgba, "base64") } : null);
/** One program's sheet and its counts, from the runs' kept pictures ({ frames, passes } per run; `before` may be null). */
export function programSheet(before, after) {
  const rows = [], counts = { frames: null, passes: {} };
  const pair = (a, b) => {
    const d = diffImages(a, b);
    return { cells: a ? [{ ...a, bar: "before" }, b && { ...b, bar: "after" }, d && { ...d, bar: "mask" }] : [b && { ...b, bar: "after" }], diff: d };
  };
  const frames = Math.max(before?.frames?.length ?? 0, after?.frames?.length ?? 0);
  let total = null;
  for (let i = 0; i < frames; i++) {
    const { cells, diff } = pair(image(before?.frames?.[i]), image(after?.frames?.[i]));
    rows.push(cells);
    if (diff) total = { over: (total?.over ?? 0) + diff.over, changed: (total?.changed ?? 0) + diff.changed, pixels: (total?.pixels ?? 0) + diff.pixels, max: Math.max(total?.max ?? 0, diff.max) };
  }
  counts.frames = total;
  const ids = [...new Set([...Object.keys(after?.passes ?? {}), ...Object.keys(before?.passes ?? {})])];
  for (const id of ids) {
    const a = before?.passes?.[id] ?? [], b = after?.passes?.[id] ?? [];
    const row = [];
    let sum = null;
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const left = image(a[i]), right = image(b[i]), d = diffImages(left, right);
      if (left && right) { row.push({ ...left, bar: "before" }, { ...right, bar: "pass" }, d && { ...d, bar: "mask" }); }
      else row.push({ ...(left ?? right), bar: "pass" });
      if (d) sum = { over: (sum?.over ?? 0) + d.over, changed: (sum?.changed ?? 0) + d.changed, pixels: (sum?.pixels ?? 0) + d.pixels, max: Math.max(sum?.max ?? 0, d.max) };
    }
    rows.push(row);
    counts.passes[id] = sum;
  }
  return { sheet: contactSheet(rows), counts };
}

// ---- the stored look -------------------------------------------------------------------------------------------------
// The readback before the diet (claude/play-2b-hotfix f528635e, SwiftShader in the cloud container): the hash over every
// frame of the program and the first frame's three samples [x, y, r, g, b, a]. On another backend the hash differs (the
// noise rounds differently on another GPU): there the samples are compared within SAMPLE_TOLERANCE and the before/after
// hashes of the same run (--compare) carry the proof.
export const EXPECT = {
  "scene": { hash: "7d312edf", samples: [[40, 60, 28, 6, 6, 255], [152, 120, 26, 15, 8, 255], [250, 170, 57, 37, 20, 255]] },
  "sketch": { hash: "5d5fa1d6", samples: [[30, 20, 189, 204, 224, 255], [120, 100, 148, 148, 143, 255], [260, 150, 133, 115, 107, 255]] },
  "battle": { hash: "d692d4e3", samples: [[30, 100, 80, 61, 36, 255], [140, 60, 71, 52, 29, 255], [270, 170, 67, 67, 76, 255]] },
  "room": { hash: "9a5eec59", samples: [[96, 100, 13, 10, 10, 255], [160, 130, 0, 0, 0, 75], [220, 160, 0, 0, 0, 0]] },
  "region": { hash: "86678260", samples: [[20, 20, 104, 84, 55, 255], [100, 80, 123, 148, 88, 255], [250, 150, 95, 91, 80, 255]] },
  "town": { hash: "043cb02f", samples: [[20, 20, 79, 97, 57, 255], [160, 96, 196, 190, 178, 255], [300, 180, 49, 70, 87, 255]] },
  "painting": { hash: "bea5e412", samples: [[40, 40, 60, 58, 52, 255], [160, 90, 123, 116, 81, 255], [290, 160, 94, 47, 47, 255]] },
  "map-paint": { hash: "c9d7634c", samples: [[8, 8, 13, 12, 10, 255], [160, 96, 85, 114, 95, 255], [300, 180, 117, 53, 79, 255]] },
  "blit": { hash: "c3c5d29f", samples: [[8, 8, 13, 12, 10, 255], [160, 96, 95, 107, 99, 255], [300, 180, 70, 78, 79, 255]] },
};
export const SAMPLE_TOLERANCE = 2;

function readbackVerdict(id, result, backend) {
  const want = EXPECT[id];
  if (!want || !result.hash) return "—";
  if (backend === "swiftshader") {
    if (want.hash === result.hash) return "= stored";
    const close = result.samples.every((s, i) => s.slice(2).every((v, c) => Math.abs(v - want.samples[i][2 + c]) <= SAMPLE_TOLERANCE));
    return close ? `≠ stored; samples within ${SAMPLE_TOLERANCE}/255` : "≠ stored";
  }
  const close = result.samples.every((s, i) => s.slice(2).every((v, c) => Math.abs(v - want.samples[i][2 + c]) <= 8));
  return close ? "samples ≈ stored (8/255)" : "samples ≠ stored";
}

// ---- the table -------------------------------------------------------------------------------------------------------
const seconds = (ms) => (ms === null || ms === undefined ? "—" : `${(ms / 1000).toFixed(ms < 10_000 ? 2 : 1)} s`);
export function proxyRow(program) {
  if (program.passes) {
    const passes = program.passes.map((pass) => ({ id: pass.id, label: pass.label, bytes: pass.fragment.length, ...proxyEstimate(pass.fragment) }));
    // the chain's row: its largest pass (a pass not modelled makes the chain not modelled)
    const top = passes.find((row) => row.notModelled) ?? passes.reduce((a, b) => (b.tokens > a.tokens ? b : a));
    return { bytes: passes.reduce((sum, row) => sum + row.bytes, 0), tokens: top.tokens, d3d11: top.d3d11, below: top.below, notModelled: top.notModelled, proxyPasses: passes };
  }
  return { bytes: program.fragment.length, ...proxyEstimate(program.fragment) };
}
/** The proxy's column: the size, then «~s» by the fit, «≤ s» below its range, or «not modelled». */
export function proxyText(row) {
  const size = `${(row.tokens / 1000).toFixed(1)}k tok`;
  if (row.notModelled) return `${size} (not modelled)`;
  const sec = row.d3d11 < 10 ? row.d3d11.toFixed(1) : Math.round(row.d3d11);
  return `${size} (${row.below ? "≤" : "~"}${sec} s)`;
}
function printTable(rows, title) {
  console.log(`\n${title}`);
  const head = ["program", "source", "proxy (D3D11 est.)", "link", "first frame", "readback", "samples (x,y → rgba)"];
  const est = proxyText;
  // SHADER_DIET_2: a pipeline's row is the whole chain (its link: the passes' sum; its proxy: its largest pass), then a
  // row per pass — the programs the budget applies to
  const body = rows.flatMap((row) => [[
    row.label + (row.proxyPasses ? ` (${row.proxyPasses.length} passes)` : ""), `${(row.bytes / 1024).toFixed(1)} KB`, (row.proxyPasses ? "max " : "") + est(row),
    row.timedOut ? `> ${row.timeout} s` : row.error ? `error` : (row.proxyPasses && row.linkMs != null ? "Σ " : "") + seconds(row.linkMs), seconds(row.firstFrameMs),
    row.hash ? `${row.hash} ${row.verdict}` : row.error ? row.error.split("\n")[0].slice(0, 60) : "—",
    row.samples ? row.samples.map((s) => `${s[0]},${s[1]}→${s.slice(2).join(".")}`).join(" ") : "—",
  ], ...(row.proxyPasses ?? []).map((pass) => {
    const ran = row.passes?.find((p) => p.id === pass.id);
    return [`  · ${pass.id}`, `${(pass.bytes / 1024).toFixed(1)} KB`, est(pass), ran?.timedOut ? `> ${row.timeout} s` : ran ? seconds(ran.linkMs) : "—", "", "", ""];
  })]);
  const widths = head.map((h, i) => Math.max(h.length, ...body.map((r) => String(r[i]).length)));
  const line = (cells) => `| ${cells.map((c, i) => String(c).padEnd(widths[i])).join(" | ")} |`;
  console.log(line(head)); console.log(`|${widths.map((w) => "-".repeat(w + 2)).join("|")}|`);
  for (const row of body) console.log(line(row));
}

function parseArgs(argv) {
  const options = { backend: "swiftshader", timeout: 120, headed: false, channel: null, executable: null, ref: null, compare: null, only: null, json: null, png: null, proxyOnly: false, printExpect: false };
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i], value = () => argv[++i];
    if (key === "--backend") options.backend = value();
    else if (key === "--timeout") options.timeout = Number(value());
    else if (key === "--headed") options.headed = true;
    else if (key === "--channel") options.channel = value();
    else if (key === "--executable") options.executable = value();
    else if (key === "--ref") options.ref = value();
    else if (key === "--compare") options.compare = value();
    else if (key === "--only") options.only = value().split(",");
    else if (key === "--json") options.json = value();
    else if (key === "--png") options.png = value();
    else if (key === "--proxy-only") options.proxyOnly = true;
    else if (key === "--print-expect") options.printExpect = true;
    else throw new Error(`unknown argument ${key}`);
  }
  if (!BACKENDS[options.backend]) throw new Error(`--backend is one of ${Object.keys(BACKENDS).join(", ")}`);
  return options;
}

async function measure(srcRoot, options, label, pictures = null) {
  const programs = (await loadPrograms(srcRoot)).filter((row) => !options.only || options.only.includes(row.id));
  const rows = [];
  for (const program of programs) {
    const base = { id: program.id, label: program.label, note: program.note ?? null, ...proxyRow(program) };
    if (options.proxyOnly) { rows.push(base); continue; }
    process.stderr.write(`${label}: ${program.id} … `);
    const result = await runProgram(program, options, `${label}-${program.id}-${Date.now()}`);
    if (result.renderer && backendOf(result.renderer) !== options.backend) {
      throw new Error(`asked for ${options.backend}, got ${backendOf(result.renderer)} («${result.renderer}») — not reported. On Windows try --channel msedge, or --headed.`);
    }
    process.stderr.write(`${result.timedOut ? `> ${options.timeout} s` : result.error ? "error" : seconds(result.linkMs)}\n`);
    if (result.kept) {
      mkdirSync(options.png, { recursive: true });
      result.kept.forEach((frame, i) => writePng(path.join(options.png, `${label}-${program.id}-${i}.png`), frame.w, frame.h, Buffer.from(frame.rgba, "base64")));
      for (const [pass, list] of Object.entries(result.keptPasses ?? {})) list.forEach((frame, i) => writePng(path.join(options.png, `${label}-${program.id}-${pass}-${i}.png`), frame.w, frame.h, Buffer.from(frame.rgba, "base64")));
      pictures?.set(program.id, { frames: result.kept, passes: result.keptPasses ?? {} });
      delete result.kept;
      delete result.keptPasses;
    }
    rows.push({ ...base, ...result, timeout: options.timeout, verdict: readbackVerdict(program.id, result, options.backend) });
  }
  return rows;
}

/** --png: a contact sheet per program (programSheet), the counts printed and listed in sheets.md beside them. */
function writeSheets(options, labels, pictures, rows) {
  const [before, after] = pictures.length === 2 ? pictures : [null, pictures[0]];
  const pct = (c) => (c ? `${c.over} of ${c.pixels} over ${DIFF_LIMIT}/255 (${((100 * c.over) / c.pixels).toFixed(2)} %; ${c.changed} differ at all, max ${c.max})` : "—");
  const lines = [`# gl-check contact sheets · ${options.backend} · ${new Date().toISOString()}`, "",
    `${labels.join(" → ")}. Each sheet: a row per frame — ${before ? "before | after | the diff mask (red: a channel off by more than " + DIFF_LIMIT + "/255, amber: 1–" + DIFF_LIMIT + ", the after dimmed where equal)" : "the picture"}; then a row per pass (its first state texture per frame; before | after | mask where both runs have the pass). Bars: blue before, green after, red the mask, grey a pass.`, "",
    "| program | sheet | frames: pixels over 8/255 | passes |", "|---|---|---|---|"];
  const counts = {};
  console.log(`\n--png ${options.png}: contact sheets (pixels with a channel off by more than ${DIFF_LIMIT}/255)`);
  for (const row of rows) {
    const b = before?.get(row.id) ?? null, a = after.get(row.id) ?? null;
    if (!a && !b) { lines.push(`| ${row.id} | — | — (no picture: ${row.timedOut ? `> ${row.timeout} s` : row.error ? "error" : "—"}) | |`); continue; }
    const { sheet, counts: c } = programSheet(b, a);
    const file = `sheet-${row.id}.png`;
    writePng(path.join(options.png, file), sheet.w, sheet.h, sheet.rgba, { topDown: true });
    const missing = before && !b ? " (before: no picture)" : "";
    const both = Object.values(c.passes).some(Boolean);
    const passes = both ? Object.entries(c.passes).map(([id, n]) => `${id} ${n ? n.over : "(one run)"}`).join(", ") : Object.keys(c.passes).length ? `${Object.keys(c.passes).join(", ")} (one run only: shown, not compared)` : "";
    lines.push(`| ${row.id} | ${file} | ${pct(c.frames)}${missing} | ${passes || "—"} |`);
    console.log(`  ${row.id.padEnd(10)} ${pct(c.frames)}${missing}${passes ? ` · passes: ${passes}` : ""}`);
    counts[row.id] = c;
  }
  writeFileSync(path.join(options.png, "sheets.md"), `${lines.join("\n")}\n`);
  return counts;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  console.log(`gl-check · proxy: loops ≤ ${UNROLL_LIMIT} unrolled, seconds ≈ e^${FIT.a.toFixed(2)} · tokens^${FIT.k.toFixed(3)} (the owner's D3D11 table; ≤ below ${(FIT.from / 1000).toFixed(1)}k); 2 s ≈ ${(BUDGET_TOKENS / 1000).toFixed(1)}k tokens`);
  const out = { at: new Date().toISOString(), backend: options.backend, options, runs: {} };
  if (!options.proxyOnly) {
    const browser = await launch(options);
    const gpu = await gpuPage(browser);
    await browser.close();
    const ran = gpu.renderer ? backendOf(gpu.renderer) : null;
    console.log(`backend asked: ${options.backend} · chrome://gpu: ${gpu.display ?? "—"} · ${gpu.renderer ?? gpu.error ?? "—"}`);
    if ((ran && ran !== options.backend) || (gpu.display && DISPLAY_BACKEND[gpu.display] !== options.backend)) {
      console.error(`chrome://gpu reports ${ran ?? DISPLAY_BACKEND[gpu.display]}, not ${options.backend}: nothing is reported for a backend that did not run. On Windows try --channel msedge, or --headed.`);
      process.exit(2);
    }
    out.gpu = gpu;
  }
  const runs = [];
  if (options.compare) runs.push([`before (${options.compare})`, options.compare]);
  runs.push([options.ref ? `at ${options.ref}` : "after (working tree)", options.ref]);
  const pictures = runs.map(() => new Map());
  for (const [n, [label, ref]] of runs.entries()) {
    const folder = ref ? exportRef(ref) : ROOT;
    try {
      const rows = await measure(folder, options, label.split(" ")[0], options.png ? pictures[n] : null);
      out.runs[label] = rows;
      printTable(rows, `${label} · ${options.backend}${rows[0]?.renderer ? ` · ${rows[0].renderer}` : ""}`);
    } finally {
      if (ref) rmSync(folder, { recursive: true, force: true });
    }
  }
  if (options.compare) {
    const [before, after] = Object.values(out.runs);
    console.log("\nbefore → after: readback");
    for (const row of after) {
      const old = before.find((b) => b.id === row.id);
      const same = old?.hash && row.hash ? (old.hash === row.hash ? "same pixels" : "pixels differ") : "—";
      console.log(`  ${row.id.padEnd(10)} ${same}`);
    }
  }
  if (options.png) out.png = writeSheets(options, runs.map(([label]) => label), pictures, Object.values(out.runs).at(-1) ?? []);
  if (options.printExpect) {
    const rows = Object.values(out.runs).at(0);
    console.log(JSON.stringify(Object.fromEntries(rows.filter((r) => r.hash).map((r) => [r.id, { hash: r.hash, samples: r.samples }]))));
  }
  if (options.json) writeFileSync(options.json, JSON.stringify(out, null, 1));
  const failed = Object.values(out.runs).flat().some((row) => row.error);
  process.exit(failed ? 1 : 0);
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main().catch((error) => { console.error(error.message ?? error); process.exit(1); });
}
