// APP_AUDIT_1b: in `next dev`, React StrictMode mounts, cleans up and re-mounts the
// runtime's load effect. The cleanup invalidates the first read; the re-mount must
// start a current read instead of joining the invalidated one, or the Game screen
// stays on "Loading saved turns…" and never shows the composer.
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import vm from "node:vm";
import ts from "typescript";

const root = resolve(import.meta.dirname, "..");

function loadRuntime() {
  const state = [];
  const effects = [];
  const reads = [];
  const timeline = { id: "t1", epoch: 1 };
  const react = {
    useState(initial) {
      const index = state.length;
      state.push(typeof initial === "function" ? initial() : initial);
      return [state[index], (value) => { state[index] = typeof value === "function" ? value(state[index]) : value; }];
    },
    useRef: (current) => ({ current }),
    useCallback: (fn) => fn,
    useEffect: (effect) => { effects.push(effect); },
  };
  const modules = {
    react,
    "./persistence-context": { useCampaignData: () => ({ campaignId: "c1", data: { timeline }, refresh: async () => {} }) },
    "@/lib/gameplay/client": {
      loadPlay: () => new Promise((done) => reads.push(() => done({ campaignId: "c1", timeline, turns: [] }))),
      gameplayErrorMessage: () => "error",
    },
    "@/lib/gameplay/client-state": { isUnresolved: () => false },
    "@/lib/saves/client-state": { sameTimeline: (a, b) => JSON.stringify(a) === JSON.stringify(b) },
    "@/lib/ui/backoff-poll": { createBackoffPoll: () => ({ stop() {}, kick() {} }) },
  };
  const source = ts.transpileModule(readFileSync(resolve(root, "src/components/gameplay-runtime.tsx"), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const loaded = { exports: {} };
  const noop = () => {};
  vm.runInNewContext(source, {
    module: loaded, exports: loaded.exports, require: (name) => modules[name] ?? assert.fail(`unexpected import ${name}`),
    window: { addEventListener: noop, removeEventListener: noop },
    document: { addEventListener: noop, removeEventListener: noop, visibilityState: "visible" },
  });
  // effects[0] syncs the timeline ref; effects[1] is the load effect with the cleanup under test.
  return { useGameplayRuntime: loaded.exports.useGameplayRuntime, state, effects, reads };
}

test("StrictMode mount → cleanup → re-mount still finishes loading the Game", async () => {
  const runtime = loadRuntime();
  runtime.useGameplayRuntime();
  const state = runtime.state; // [play, error, loading]
  assert.equal(state[2], true, "starts loading");
  runtime.effects[0]();
  const load = runtime.effects[1];
  const cleanup = load();
  assert.equal(typeof cleanup, "function");
  cleanup();
  load();
  for (const resolveRead of runtime.reads) resolveRead();
  await new Promise((done) => setImmediate(done));
  assert.equal(state[2], false, "loading must end after the re-mounted read");
  assert.deepEqual(state[0]?.turns, [], "the current read's snapshot is kept");
});

test("a caller during a current read still shares it (one read at a time)", async () => {
  const runtime = loadRuntime();
  const api = runtime.useGameplayRuntime();
  runtime.effects[0]();
  runtime.effects[1]();
  const joined = api.refresh(); // arrives while the mount's read is still current
  const { state, reads } = runtime;
  assert.equal(reads.length, 1, "no second /play read while the current one runs");
  for (const resolveRead of reads) resolveRead();
  assert.deepEqual((await joined)?.turns, []);
  assert.equal(state[2], false);
});
