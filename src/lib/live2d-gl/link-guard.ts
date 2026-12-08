// HOTFIX (MERGE_PLAY_2B): a shader program linked without ever holding up the page.
//
// On Windows, Edge and Chrome draw WebGL through ANGLE over Direct3D 11, whose HLSL compiler runs inside the link. On an
// RTX 5070 laptop it took ~25-47 s over the battle, region and battle-room shaders and did not finish in 25 minutes over
// the composed scene shader (scene (b)); a LINK_STATUS read waits for all of it on the page's thread, so the page froze. With
// KHR_parallel_shader_compile the compile runs beside the page: COMPLETION_STATUS_KHR is asked (it never waits) until the
// link is done, and nothing that would wait on it (LINK_STATUS, an info log, a uniform's location, useProgram) is called
// before. After LINK_GIVE_UP_MS the link is "slow": the caller shows its fallback frame (a one-shot sketch gives up), and
// may go on asking — a program that links late is still used. A program still compiling is never deleted and its
// context never lost: on D3D11 either one waits for the whole compile (measured: the next call blocked for over 100 s).
// One given up is held here until its compile ends, and meanwhile the same shader is not linked again (that would only
// queue a second long compile behind the first). Without the extension the link is what it always was: synchronous.

/** How long a link may compile before its view shows the fallback frame instead. */
export const LINK_GIVE_UP_MS = 10_000;
/** How often an unfinished link is asked again: before the give-up, and once it is slow; the held ones' sweep. */
const ASK_MS = 100, ASK_SLOW_MS = 1000, SWEEP_MS = 5000;

export type LinkState = "linking" | "linked" | "slow" | "failed";
export type LinkResult = { state: "linking" | "slow" } | { state: "linked"; program: WebGLProgram } | { state: "failed"; reason: string };
export type GuardedLink = {
  /** Where the link stands now; never waits on the compile. */
  poll: () => LinkResult;
  /** The caller is done with the program: deleted now if its compile has ended, else held until it has. */
  release: () => void;
};

/** The calls the guard makes: a WebGL2 context (or the tests' fake one). */
export type LinkGl = Pick<WebGL2RenderingContext, "createShader" | "shaderSource" | "compileShader" | "getShaderInfoLog" | "createProgram" | "attachShader"
  | "bindAttribLocation" | "linkProgram" | "getProgramParameter" | "getProgramInfoLog" | "deleteProgram" | "isContextLost" | "VERTEX_SHADER" | "FRAGMENT_SHADER" | "LINK_STATUS"> & {
  getExtension(name: "KHR_parallel_shader_compile"): { readonly COMPLETION_STATUS_KHR: number } | null;
};

type Held = { gl: LinkGl; program: WebGLProgram; fragment: string; done: number };
/** The shaders (by fragment source) a link of which is slow or held: still compiling, and not to be linked again yet. */
const compiling = new Map<string, number>();
const held: Held[] = [];
let sweeper: ReturnType<typeof setInterval> | null = null;
const count = (fragment: string, by: number) => {
  const next = (compiling.get(fragment) ?? 0) + by;
  if (next > 0) compiling.set(fragment, next); else compiling.delete(fragment);
};

/** One pass over the held programs: each whose compile has ended (or whose context is gone) is read, deleted and let go. */
export function sweepHeld(): void {
  for (let i = held.length - 1; i >= 0; i--) {
    const row = held[i];
    const lost = row.gl.isContextLost();
    if (!lost && !row.gl.getProgramParameter(row.program, row.done)) continue;
    // ended: reading its status resolves the link (no wait now), so deleting it waits for nothing
    if (!lost) { row.gl.getProgramParameter(row.program, row.gl.LINK_STATUS); row.gl.deleteProgram(row.program); }
    held.splice(i, 1);
    count(row.fragment, -1);
  }
  if (!held.length && sweeper !== null) { clearInterval(sweeper); sweeper = null; }
}
/** How many programs are held, still compiling (for the tests and the walk-through). */
export const heldLinks = () => held.length;

/** Starts linking `vertex` + `fragment` (attribute 0 bound to aPos); `poll` says where it stands. */
export function startLink(gl: LinkGl, vertex: string, fragment: string, clock: () => number = () => performance.now()): GuardedLink {
  const ext = gl.getExtension("KHR_parallel_shader_compile");
  let program: WebGLProgram | null = null, shaders: (WebGLShader | null)[] = [];
  let result: LinkResult = { state: "linking" };
  // the give-up counts from here (a link waiting behind another's compile included); `counted`: this one holds the shader
  const since = clock();
  let asked = -Infinity, counted = false, released = false;
  const fail = (reason: string) => { result = { state: "failed", reason }; if (counted) { count(fragment, -1); counted = false; } };
  const shader = (type: number, source: string) => {
    const made = gl.createShader(type);
    if (made) { gl.shaderSource(made, source); gl.compileShader(made); }
    return made;
  };
  const begin = (): WebGLProgram | null => {
    shaders = [shader(gl.VERTEX_SHADER, vertex), shader(gl.FRAGMENT_SHADER, fragment)];
    const made = gl.createProgram();
    if (!made || shaders.some((row) => !row)) { fail("WebGL could not make the program"); return null; }
    for (const row of shaders) gl.attachShader(made, row!);
    gl.bindAttribLocation(made, 0, "aPos");
    // a compile error shows as a failed link (asking the compile status first would wait for the compile)
    gl.linkProgram(made);
    return made;
  };
  /** The compile has ended: its status is read (no wait now). */
  const settle = (made: WebGLProgram) => {
    if (gl.getProgramParameter(made, gl.LINK_STATUS)) {
      result = { state: "linked", program: made };
      if (counted) { count(fragment, -1); counted = false; }
    } else fail(gl.getProgramInfoLog(made) || shaders.map((row) => (row ? gl.getShaderInfoLog(row) : "")).filter(Boolean).join("\n") || "the program did not link");
  };
  // a link of the same shader still compiling (slow, or let go unfinished): this one waits behind it, linking nothing yet
  if (!(ext && compiling.has(fragment))) {
    program = begin();
    if (!ext && program) settle(program); // no extension: today's synchronous link
  }
  const giveUp = (now: number) => {
    if (result.state !== "linking" || now - since < LINK_GIVE_UP_MS) return;
    result = { state: "slow" };
    if (program) { counted = true; count(fragment, 1); }
  };
  return {
    poll: () => {
      if (result.state === "linked" || result.state === "failed" || released || !ext) return result;
      const now = clock();
      if (now - asked < (result.state === "slow" ? ASK_SLOW_MS : ASK_MS)) return result;
      asked = now;
      if (gl.isContextLost()) { fail("the WebGL context was lost"); return result; }
      if (!program) {
        // waiting behind the other's compile: begun once that one has ended (the browser may have kept its result)
        if (compiling.has(fragment)) { giveUp(now); return result; }
        program = begin();
        if (!program) return result;
        if (result.state === "slow") { counted = true; count(fragment, 1); }
      }
      if (gl.getProgramParameter(program, ext.COMPLETION_STATUS_KHR)) settle(program);
      else giveUp(now);
      return result;
    },
    release: () => {
      if (released) return;
      released = true;
      if (!program) return;
      if (!ext || result.state === "linked" || result.state === "failed") { gl.deleteProgram(program); return; }
      // still compiling, as far as anyone has asked: held, never deleted, until the sweep finds its compile ended
      if (!counted) count(fragment, 1);
      counted = false;
      held.push({ gl, program, fragment, done: ext.COMPLETION_STATUS_KHR });
      sweeper ??= setInterval(sweepHeld, SWEEP_MS);
    },
  };
}

/** For a one-shot drawing (a sketch): waits, a check every 50 ms (never blocking), until its program is linked (true),
 * or is slow or failed (false). Bounded by the give-up. */
export async function whenLinked(state: () => LinkState, pause: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms))): Promise<boolean> {
  for (;;) {
    const now = state();
    if (now === "linked") return true;
    if (now !== "linking") return false;
    await pause(50);
  }
}

/** The fallback frame's words: the view's picture cannot be drawn on this device (yet); the game goes on without it. */
export const linkFallbackNote = (ru: boolean) => (ru
  ? "Эту картинку видеокарта ещё готовит или не может нарисовать на этом устройстве. Игра продолжается: ход, текст и кнопки работают как обычно."
  : "This device's graphics driver is still preparing this picture, or cannot draw it. The game goes on: turns, text and buttons work as usual.");
