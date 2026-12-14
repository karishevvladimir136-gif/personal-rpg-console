// Synthetic regressions for the writer's compact page and the records seen by the bookkeeper.
import test from "node:test";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { buildDmLoopContext } from "../src/lib/gameplay/dm-loop/context.ts";
import { privateNotes, recallNotes } from "../src/lib/gameplay/dm-loop/private-notes.ts";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
import { bookkeeperSystem, runTwoPassTurn } from "../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { publicSource } from "../src/lib/gameplay/turn-engine.ts";
import { stableGameplayId } from "../src/lib/gameplay/dice.ts";

const pins = Array.from({ length: 12 }, (_, i) => ({ id: "pin-" + i, text: "FLAG_" + String(i).padStart(2, "0") + " " + "я".repeat(267) }));
const input = { mode: "game", input: "Look around", operationId: "op", campaignId: "c" };
const textOf = (blocks) => blocks.map((b) => b.text).join("\n");
function pages(source) {
  const ctx = buildDmLoopContext(source, input, { role: "writer" });
  return { writer: textOf(ctx.system), keeper: textOf(bookkeeperSystem(ctx, "English")), drops: ctx.layers.flatMap((layer) => layer.dropped) };
}
function sample() {
  return {
    snapshot: {
      publicState: { current_session_id: "s" }, campaign: { id: "c", title: "Salt", language: "en" },
      settings: { values: { language: "en", difficulty: {}, rulesSystem: "dnd-5e" } },
      documents: [], sessions: [], scenes: [], locations: [], quests: [], storages: [],
      entities: [{ id: "p1", name: "Wren", kind: "player", campaign_id: "c", hp: 12, max_hp: 16,
        details: "", resources: {}, equipment_slots: [], conditions: [], stats: {} }],
      items: [{ id: "i", name: "Mark", category: "thing", quantity: 1, owner_entity_id: "p1", description: "",
        mechanics: "", detail: { history: [{ event: "owner_move", at: 5, note: "UNIQUE_MOVE" }] } }],
    },
    runtime: {
      turns: [{ id: "t", status: "committed", mode: "game", inSight: [
        { kind: "light", name: "Dayberry", bearing: { direction: "e", feet: 40 } },
      ] }],
      configuration: { controlledEntityIds: ["p1"], presentEntityIds: ["p1"] },
      worldMinutes: 555, encounters: [], restRecords: [], participants: [],
    },
    privateState: { fact: { rewound: JSON.stringify({ after: "t", note: "UNIQUE_REWIND" }) } },
  };
}

test("both provider requests receive every accepted Cyrillic pin, including the last character", async () => {
  const c = await loopCampaign();
  try {
    const writer = createScriptedDmModel([{ text: "A gull cries. <ledger>Nothing changed.</ledger>" }],
      { providerId: "anthropic", modelId: "claude-fable-5-1" });
    const keeper = createScriptedDmModel([{ toolCalls: [{ name: "finish_turn", arguments: { sceneKinds: ["conversation"], spotlight: [], playerMoment: false } }] }],
      { providerId: "anthropic", modelId: "claude-opus-5-5" });
    const base = await c.deps(writer);
    const result = await runTwoPassTurn(await c.input("Look at the sea."), {
      ...base,
      pin: async (claim) => ({ ...(await base.pin(claim)), providerId: "anthropic", modelId: "claude-fable-5-1", effort: "high" }),
      bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: keeper },
      store: { ...base.store, claim: async (...args) => {
        const claim = await base.store.claim(...args);
        claim.source.snapshot.campaign.pinned_facts = pins;
        return claim;
      } },
    });
    assert.equal(result.status, "committed", JSON.stringify(c.errors));
    for (const provider of [writer, keeper]) {
      const sent = textOf(provider.requests[0].system);
      for (const pin of pins) assert.ok(sent.includes(pin.text), pin.id);
    }
  } finally { await c.f.db.close(); }
});

test("the writer reports omitted entries from the actual page, even when they belonged to a cached block", () => {
  const source = sample();
  source.snapshot.campaign.pinned_facts = [...pins, { id: "invalid-over-limit", text: "x".repeat(25000) }];
  const { writer, keeper, drops } = pages(source);
  for (const pin of pins) assert.ok(writer.includes(pin.text) && keeper.includes(pin.text));
  assert.ok(drops.includes("invalid-over-limit"));
});

test("the retrieved name from a long scene survives a short window, even when the fold omitted it", () => {
  const source = sample();
  const text = "My boat is called MISTROW.";
  source.snapshot.scenes = [{ id: "0", session_id: "s", role: "player", body: text },
    ...Array.from({ length: 24 }, (_, i) => ({ id: String(i + 1), session_id: "s", role: "dm", body: "I waited. ".repeat(250) }))];
  const row = { authority: "history", attribution: null, unresolved: false, text };
  source.memory = { historical: [row], privateHistorical: [] };
  for (const dietHistory of [true, false]) {
    source.dmOptions = { dietHistory };
    const { writer, keeper, drops } = pages(source);
    for (const page of [writer, keeper]) assert.equal(page.split("MISTROW").length, 2);
    assert.ok(drops.some((d) => d.includes("verbatim window")));
  }
  source.dmOptions = { dietHistory: true };
  source.snapshot.scenes[1].id = stableGameplayId("earlier", "scene:narration");
  source.privateState.fact.scene_fold_0001 = JSON.stringify({ n: 1, after: "earlier", session: "s", at: 12, text: "The crew waited." });
  const folded = pages(source);
  assert.match(folded.writer, /The crew waited\./);
  for (const page of [folded.writer, folded.keeper]) assert.equal(page.split("MISTROW").length, 2);
  source.snapshot.scenes = source.snapshot.scenes.slice(0, 2);
  const short = pages(source);
  assert.equal(short.writer.split("MISTROW").length, 2, "do not duplicate a verbatim row");
  assert.equal(short.keeper.split("MISTROW").length, 2, "the keeper has no verbatim rows to deduplicate");
});

test("one-turn rewind note, bearings and owner corrections reach both pages without a raw or recallable marker", () => {
  const source = sample();
  source.memory = { historical: [], privateHistorical: [{ authority: "history", attribution: null, unresolved: false,
    text: JSON.stringify({ key: "rewound", value: source.privateState.fact.rewound }) }] };
  const first = pages(source);
  for (const page of [first.writer, first.keeper]) {
    assert.match(page, /undoneByARewind/);
    assert.equal(page.split("UNIQUE_REWIND").length, 2);
    assert.match(page, /Dayberry.*40/);
    assert.match(page, /UNIQUE_MOVE/);
  }
  assert.deepEqual(recallNotes(privateNotes(source.privateState), "UNIQUE_REWIND"), []);
  source.runtime.turns.push({ id: "new", status: "committed", mode: "game" });
  const later = pages(source);
  for (const page of [later.writer, later.keeper]) assert.doesNotMatch(page, /UNIQUE_REWIND|undoneByARewind|Dayberry/);
});

test("the turn engine exposes only public table fields for feedback and out-of-game calls", () => {
  const source = { ...sample(), dmSecrets: { campaign: "C_PRIVATE", world: "W_PRIVATE" }, worldTakeover: { actors: ["PRIVATE"] },
    futureField: "FUTURE_PRIVATE", memory: { privateHistorical: ["PRIVATE"] } };
  for (const mode of ["ooc", "feedback"]) {
    const projected = publicSource(source, { ...input, mode });
    assert.doesNotMatch(JSON.stringify(projected), /PRIVATE|UNIQUE_REWIND/);
    assert.equal(projected.snapshot.campaign.title, "Salt");
  }
});
