import test from "node:test";
import assert from "node:assert/strict";
import { WebMusicPlayer } from "../src/lib/audio/web-player.ts";

// Only Web Audio is fake. Play, cache coalescing, fades, channel state and
// notifications all run through the same code as the campaign player.
async function soundDesk(t) {
  const waiting = new Map();
  const started = [], changes = [], fetched = [];
  const previous = globalThis.window;
  t.after(() => {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  });
  class AudioContext {
    state = "running";
    currentTime = 0;
    destination = {};
    createGain() {
      return {
        gain: { value: 1, setValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} },
        connect: (node) => node, disconnect() {},
      };
    }
    createBufferSource() {
      return { connect: (node) => node, start() { started.push(this.buffer.id); }, stop() {} };
    }
    decodeAudioData(bytes) {
      const id = new TextDecoder().decode(bytes);
      const job = Promise.withResolvers();
      waiting.set(id, job);
      return job.promise;
    }
  }
  globalThis.window = { AudioContext, setTimeout: () => 1, clearTimeout() {} };
  const player = new WebMusicPlayer(async (id) => {
    fetched.push(id);
    return new TextEncoder().encode(id).buffer;
  });
  player.subscribe((channel, id) => changes.push([channel, id]));
  assert.equal(await player.unlock(), true);
  const decode = async (id, error) => {
    await new Promise((resolve) => setImmediate(resolve));
    const job = waiting.get(id);
    assert.ok(job, `expected a pending decode of ${id}`);
    waiting.delete(id);
    if (error) job.reject(error);
    else job.resolve({ id, length: 100, sampleRate: 10, numberOfChannels: 1, getChannelData: () => new Float32Array(100).fill(.2) });
  };
  return { player, decode, started, changes, fetched };
}

test("a slower former mood cannot crossfade over the new mood", async (t) => {
  const { player, decode, started, changes } = await soundDesk(t);
  const old = player.play("forest");
  const fresh = player.play("chase");
  await decode("chase");
  assert.equal(await fresh, true);
  await decode("forest");
  assert.equal(await old, false);
  assert.deepEqual(started, ["chase"]);
  assert.deepEqual(changes, [["music", "chase"]]);
  assert.equal(player.current(), "chase");
});

test("stop cancels the very first load even when there is no active layer yet", async (t) => {
  const { player, decode, started, changes } = await soundDesk(t);
  const first = player.play("rain", "weather");
  player.stop("weather");
  await decode("rain");
  assert.equal(await first, false);
  assert.deepEqual(started, []);
  assert.deepEqual(changes, []);
  // Even a cache hit crosses an async boundary.
  const retry = player.play("rain", "weather");
  player.stopAll();
  assert.equal(await retry, false);
  assert.deepEqual(started, []);
  assert.equal(await player.play("rain", "weather"), true);
});

test("a shared decode and prefetch have independent channel lifetimes", async (t) => {
  const { player, decode, started, fetched, changes } = await soundDesk(t);
  const prefetch = player.warm("wind");
  const place = player.play("wind", "place");
  const weather = player.play("wind", "weather");
  player.stop("place");
  await decode("wind");
  await prefetch;
  assert.deepEqual(await Promise.all([place, weather]), [false, true]);
  assert.deepEqual(fetched, ["wind"]);
  assert.deepEqual(started, ["wind"]);
  assert.deepEqual(changes, [["weather", "wind"]]);
  assert.equal(player.current("place"), null);
});

test("returning to a live track cancels the pending switch without restarting it", async (t) => {
  const { player, decode, started, changes } = await soundDesk(t);
  const first = player.play("inn");
  await decode("inn");
  assert.equal(await first, true);
  const other = player.play("street");
  assert.equal(await player.play("inn"), true);
  await decode("street");
  assert.equal(await other, false);
  assert.deepEqual(started, ["inn"]);
  assert.deepEqual(changes, [["music", "inn"]]);
});

test("only the last of A, B, A wins even when both A requests share one buffer", async (t) => {
  const { player, decode, fetched, started } = await soundDesk(t);
  const plays = [player.play("a"), player.play("b"), player.play("a")];
  await decode("b");
  await decode("a");
  assert.deepEqual(await Promise.all(plays), [false, false, true]);
  assert.deepEqual(fetched, ["a", "b"]);
  assert.deepEqual(started, ["a"]);
});

test("a stale decode error is harmless and a current failure can be retried", async (t) => {
  const { player, decode, started } = await soundDesk(t);
  const old = player.play("a");
  const current = player.play("b");
  await decode("a", new Error("late failure"));
  assert.equal(await old, false);
  const rejection = assert.rejects(current, /bad buffer/);
  await decode("b", new Error("bad buffer"));
  await rejection;
  assert.equal(player.current(), null);
  const retry = player.play("b");
  await decode("b");
  assert.equal(await retry, true);
  assert.deepEqual(started, ["b"]);
});

test("leaving a campaign stops active layers and invalidates pending changes on every channel", async (t) => {
  const { player, decode, started, changes } = await soundDesk(t);
  const active = player.play("inn", "place");
  await decode("inn");
  await active;
  const changesInFlight = [player.play("score"), player.play("shore", "place"), player.play("rain", "weather")];
  player.stopAll(.1);
  for (const id of ["rain", "shore", "score"]) await decode(id);
  assert.deepEqual(await Promise.all(changesInFlight), [false, false, false]);
  assert.deepEqual(started, ["inn"]);
  assert.deepEqual(changes, [["place", "inn"], ["place", null]]);
});
