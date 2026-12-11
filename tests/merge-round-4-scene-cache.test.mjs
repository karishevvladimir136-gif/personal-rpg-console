// MERGE_ROUND_4 Part 2 item 3: the scene tier read from the cache. On P6 the writer's scene tier is the scene as it opened
// (a baseline of fingerprints, one private fact); what a turn rewrites — the party's wounds and things, the open journal,
// the people the bookkeeper changed or who came in, the tic counts — is in the turn tier. Disposable PGlite, scripted models.
import test from "node:test";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
import { runTwoPassTurn } from "../src/lib/gameplay/dm-loop/two-pass/runtime.ts";
import { SCENE_BASE_KEY } from "../src/lib/gameplay/dm-loop/diet/scene-base.ts";

const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };
const noCheck = async () => ({ untold: [], undeclared: [], costUsdMicros: 0, error: null });
async function split(c, text, writerText, calls = []) {
  const writer = createScriptedDmModel([{ text: `${writerText}\n\n<ledger>\ntime: 5 minutes\n</ledger>` }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
  const bookkeeper = createScriptedDmModel([{ text: "", toolCalls: [...calls, finish] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
  const base = await c.deps(writer, { rollCheck: noCheck });
  const deps = { ...base, pin: async (claim) => ({ ...(await base.pin(claim)), providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high" }),
    bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: bookkeeper } };
  const result = await runTwoPassTurn(await c.input(text), deps);
  assert.equal(result.status, "committed", JSON.stringify(c.errors));
  const system = writer.requests[0].system;
  return { scene: system.at(-2).text, turn: system.at(-1).text, ttl: system.at(-2).ttl };
}
const baseOf = async (c) => {
  const rows = await c.f.db.query("select contents from rpg_private.dm_state where campaign_id=$1", [c.cid]);
  return rows.rows[0]?.contents?.fact?.[SCENE_BASE_KEY] ?? null;
};

test("the scene tier holds byte for byte while the bookkeeper writes; a changed person leaves it once, a person named comes in the turn tier", { timeout: 300_000 }, async () => {
  const c = await loopCampaign({ language: "en" });
  try {
    const met = await c.turn("I look around the toll-house.", [{ text: "Hedda Marsh keeps the toll-house; she mentions Osbert Lyle, the carter. ", toolCalls: [
      { name: "upsert_character", arguments: { localKey: "hedda", name: "Hedda Marsh", kind: "npc", present: true, description: "The toll-keeper's widow; she keeps the green ledger now." } },
      { name: "upsert_character", arguments: { localKey: "osbert", name: "Osbert Lyle", kind: "npc", present: false, description: "A carter on the salt road who pays in coppers and argues every wheel." } },
      finish] }]);
    assert.equal(met.result.status, "committed", JSON.stringify(c.errors));
    const people = (await c.state()).entities;
    const hedda = people.find((row) => row.name === "Hedda Marsh").id;

    // Turn A opens the scene: the page is built on the scene as it stands, and the baseline is stored at the turn's end.
    assert.equal(await baseOf(c), null);
    const a = await split(c, "I ask Hedda about the ledger.", "Hedda opens the green ledger.", [
      { name: "item", arguments: { action: "create", name: "Copied page", category: "misc", description: "A page copied from the green ledger.", ownerRef: c.hero } },
      { name: "quest", arguments: { action: "create", localKey: "wheels", kind: "thread", title: "The false wheel counts", description: "Three carters wrote false counts." } }]);
    assert.equal(a.ttl, "5m");
    const stored = await baseOf(c);
    assert.ok(stored && stored.length <= 6000, "the baseline is one private fact within the value's bound");
    assert.match(a.scene, /Hedda Marsh/, "the person in the scene is on the scene tier");
    assert.ok(!/The party now \(hit points/.test(a.scene) && /The party now \(hit points/.test(a.turn), "the party's wounds and things are the turn tier's");

    // Turn B: the bookkeeper wrote a thing and a thread in A and writes more now — the scene tier is A's, byte for byte.
    const b = await split(c, "I count the wheels in the ledger.", "The counts do not add up.", [
      { name: "quest", arguments: { action: "create", localKey: "miller", kind: "thread", title: "The miller's boy", description: "He carried the copies." } }]);
    assert.equal(b.scene, a.scene, "the scene tier holds while the bookkeeper writes the journal and the party's things");
    assert.match(b.turn, /Copied page/, "the new thing is on the turn tier");
    assert.match(b.turn, /The false wheel counts/, "the open journal is on the turn tier");
    assert.equal(await baseOf(c), stored, "the baseline is written once a scene");

    // Turn C: the player's line names Osbert (named this session) — his live view joins the turn tier; the scene tier holds.
    const cTurn = await split(c, "Does Osbert Lyle know about this?", "Hedda shrugs.");
    assert.equal(cTurn.scene, a.scene, "a person named by the player's line does not rewrite the scene tier");
    assert.match(cTurn.turn, /People changed or come in since the scene opened[\s\S]*Osbert Lyle/, "his live view is on the turn tier");

    // Turn D: the bookkeeper changes Hedda's record — from E on she is the turn tier's; the scene tier is rewritten once.
    const d = await split(c, "I thank Hedda.", "Hedda nods.", [
      { name: "upsert_character", arguments: { ref: hedda, description: "The toll-keeper's widow; she keeps the green ledger and now trusts the party." } }]);
    assert.equal(d.scene, a.scene);
    const e = await split(c, "I wait by the door.", "Rain on the roof.");
    assert.notEqual(e.scene, a.scene, "the changed person leaves the scene tier");
    assert.ok(!e.scene.includes("now trusts the party") && e.turn.includes("now trusts the party"), "her new record is on the turn tier");
    const f = await split(c, "I keep waiting.", "The rain eases.");
    assert.equal(f.scene, e.scene, "and the scene tier holds again");
  } finally { await c.f.db.close(); }
});
