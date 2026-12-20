import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { COMPACT_HISTORY, compactHistory } from "../src/lib/gameplay/dm-loop/compact-history.ts";
import { estimateTokens } from "../src/lib/gameplay/dm-loop/tokens.ts";

const campaign = "fixture";
const row = (role, body) => ({ campaign_id: campaign, session_id: "home", role, body });
const pair = n => [row("player", "I try door " + n + "."), row("narration", "Row " + n + " — " + "No one answers. ".repeat(30))];
const old = [row("player", "I weigh the copper locket."), row("narration", "It does NOT belong to the courier.")];
const query = "Inspect the copper locket.";
const history = () => [...structuredClone(old), ...Array.from({ length: 200 }, (_, i) => pair(i + 1)).flat()];
const count = blocks => blocks.reduce((n, s) => n + estimateTokens(s) + 2, 0);

test("Compact budgets bound whole public exchanges and old evidence stays attributed", () => {
  assert.equal(compactHistory(old, campaign, query, false, "compact"), null);
  const rows = history();
  const before = structuredClone(rows);
  for (const [preset, budget] of Object.entries(COMPACT_HISTORY)) {
    const { blocks, quote, dropped } = compactHistory(rows, campaign, query, false, preset);
    assert.ok(dropped.length > 0);
    assert.ok(count([...blocks, quote]) <= budget);
    assert.match(blocks[0], /\n\[player\] /);
    assert.equal(blocks.length % 2, 0);
    assert.match(blocks.at(-1), /Row 200 /);
    assert.match(quote, /copper locket.*NOT belong/);
    assert.doesNotMatch(blocks.join("\n"), /copper locket/);
    assert.deepEqual(compactHistory(rows, campaign, "", false, preset).blocks, blocks);
  }
  assert.deepEqual(rows, before);
});

test("No distant quotes for speech, unrelated cues, foreign rows, notes or a cross-session pair", () => {
  const rows = history();
  const excerpt = (words = query) => compactHistory(rows, campaign, words, false, "standard").quote;
  for (const words of ["I ask the courier about the copper locket.", "Ivo, where is the copper locket?",
    "«Откуда copper locket?»", "I try a door.", ""]) assert.equal(excerpt(words), "");
  rows[0] = { ...old[0], role: "note" };
  assert.equal(excerpt(), "");
  rows[0] = { ...old[0], session_id: "away" };
  assert.equal(excerpt(), "");
  rows[0].session_id = "home";
  rows[0].campaign_id = rows[1].campaign_id = "other";
  assert.equal(excerpt(), "");
});

test("Prefer the newest matching evidence, retain the latest intact even after a very long answer", () => {
  const rows = history();
  rows.splice(2, 0, ...[1, 2, 3].flatMap(i =>
    [row("player", "I inspect the copper locket."), row("narration", "Changed account " + i)]));
  const take = () => compactHistory(rows, campaign, query, false, "compact");
  assert.match(take().quote, /Changed account 2[\s\S]*Changed account 3/);
  assert.doesNotMatch(take().quote, /Changed account 1|courier/);
  rows.at(-1).body = "мост ".repeat(2100) + "не обрушился.";
  const page = take();
  assert.equal(page.blocks.length, 2);
  assert.match(page.blocks.at(-1), /не обрушился\.$/);
  assert.equal(page.quote, "");
  assert.ok(page.dropped.some(line => line.includes("intact")));
});

test("A changed search cue leaves the cached wire prefix alone and the full and split paths unchanged", async () => {
  const { runtimeFixture } = await import("./phase2-runtime-fixtures.mjs");
  const { buildDmLoopContext } = await import("../src/lib/gameplay/dm-loop/context.ts");
  const hook = registerHooks({ resolve(specifier, context, next) {
    return specifier === "server-only" ? { url: "data:text/javascript,export%20{}", shortCircuit: true } : next(specifier, context);
  } });
  const { promptLayers } = await import("../src/lib/server/dm/model/prompt-layers.ts").finally(() => hook.deregister());
  const { source, input, sessionId } = runtimeFixture();
  source.snapshot.scenes = history().map((r, i) => ({ ...r, id: "row" + i, sequence: i, session_id: sessionId, campaign_id: input.campaignId }));
  input.input = query;
  const compact = () => buildDmLoopContext(source, input, { compactSingle: true });
  const a = compact(), full = buildDmLoopContext(source, input);
  assert.ok(a.totalBytes < full.totalBytes / 2);
  assert.ok(a.layers.some(l => l.layer === 6 && l.dropped.length));
  assert.equal(a.memoryQuery, full.memoryQuery);
  assert.equal(a.user, full.user);
  assert.equal(a.parts.living, full.parts.living);
  assert.equal(a.totalBytes, [...a.system.map(b => b.text), a.user].reduce((n, s) => n + Buffer.byteLength(s), 0));
  assert.ok(a.system.some(b => b.story && !b.cache && b.text.includes("NOT belong")));
  const left = promptLayers(a.system);
  input.input = "I rest.";
  const right = promptLayers(compact().system);
  assert.deepEqual(left.stable, right.stable);
  assert.match(left.volatile, /NOT belong/);
  assert.doesNotMatch(right.volatile, /NOT belong/);
  assert.deepEqual(buildDmLoopContext(source, input, { role: "writer", compactSingle: true }),
    buildDmLoopContext(source, input, { role: "writer" }));
  assert.equal(buildDmLoopContext(source, input).parts.history.length, source.snapshot.scenes.length);
});

test("Transcript expiry does not move an episode or promise to a different speaker", async () => {
  const { runtimeFixture } = await import("./phase2-runtime-fixtures.mjs");
  const { buildDmLoopContext } = await import("../src/lib/gameplay/dm-loop/context.ts");
  const { source, input, sessionId } = runtimeFixture();
  source.snapshot.scenes = history().map((r, i) => ({ ...r, id: "row" + i, sequence: i, session_id: sessionId, campaign_id: input.campaignId }));
  const models = {};
  for (const name of ["Ника", "Иво"]) {
    const id = crypto.randomUUID();
    source.snapshot.entities.push({ ...source.snapshot.entities[0], id, name, kind: "npc" });
    source.runtime.configuration.presentEntityIds.push(id);
    models["character_" + id] = JSON.stringify({
      schemaVersion: 1, actorId: id, basisOperationId: null,
      identity: { values: [], wants: [], boundaries: [], loyalties: [], signatures: [], observableVoice: "Dry." },
      current: { goal: null, stress: "settled", preoccupation: null, obligation: name === "Ника" ? "Keep the story private." : null },
      relationships: [], beliefs: [], episodes: name !== "Ника" ? [] : [{
        meaning: "Лида отлила её из папиной пряжки.", cue: "медная вишня", via: "heard",
        evidence: { id: crypto.randomUUID(), kind: "scene", part: 0, version: "1", visibility: "public" },
      }],
    });
  }
  source.privateState.npc = models;
  const story = name => buildDmLoopContext(source, { ...input, input: name + ", что ты помнишь о медной вишне?" },
    { compactSingle: true }).system.map(b => b.text).join("\n");
  assert.match(story("Ника"), /папиной пряжки/);
  assert.match(story("Ника"), /Keep the story private/);
  assert.doesNotMatch(story("Иво"), /папиной пряжки|Keep the story private/);
});
