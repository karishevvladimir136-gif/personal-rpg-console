// A successful tool response alone does not mean the player saw the find.
// Both modes use the same public text, save and reload assertions.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { turnRecords } from "../src/lib/gameplay/dm-loop/turn-records.ts";
import { publicFinds } from "../src/lib/loot/told.ts";
import { parseSeedAnswer } from "../src/lib/loot/seed.ts";
import { emptyLedger } from "../src/lib/loot/ledger.ts";
import { lootSavePayload, parseLootRead } from "../src/lib/loot/records.ts";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
import { runTwoPassTurn } from "../src/lib/gameplay/dm-loop/two-pass/index.ts";

const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };
const search = { name: "loot", arguments: { action: "search" } };
const line = "Among them, a Bone Flute of heron's bone. A shepherd's.\n\nWhat do you do?";
const pause = "You pause.\n\nWhat do you do?";
const ledger = "<ledger>search: reeds. PRIVATE_PLAN.</ledger>";

for (const mode of ["single", "split", "split fallback", "bookkeeper find"]) {
  test(`${mode}: the Bone Flute and its first fragment reach stream, commit and restored view once`, async () => {
    const c = await loopCampaign({ language: "en" });
    try {
      const here = (await c.state()).publicState.current_location_id;
      const rpc = async (action, payload = {}) => (await c.f.one("select public.rpg_loot($1,$2,$3,$4::jsonb) result",
        [c.owner, c.cid, action, JSON.stringify(payload)])).result;
      const slots = [{ key: "odd", slot: "odd", where: { levelId: null, node: null, foe: null, placeId: here, questRef: null, label: "here" },
        why: "odd", changing: false, scene: true, foe: null }];
      const [thing] = parseSeedAnswer(JSON.stringify({ things: [{ slot: "odd", key: "bone-flute", name: "Bone Flute", rarity: "uncommon",
        category: "misc", placeId: here, line: "A flute of a heron's bone.", change: { kind: "ability", text: "once a day, calms a beast that hears it" },
        fragments: ["A shepherd's.", "Played at a drowning."], scene: [{ what: "a drowned hat", line: "on the reeds" }, { what: "a crook", line: "snapped" }] }] }),
      slots, { partyLevel: 1, source: "seed", scope: `settlement:${here}` }).things;
      const hidden = { ...thing, slot: "hidden", key: "another-item", name: "Unseen Note", fragments: ["Secret message."] };
      await rpc("save", lootSavePayload(randomUUID(), { ledger: emptyLedger(), revision: null },
        { ...emptyLedger(), things: [thing, hidden].map((row) => ({ ...row, scope: null })) }));
      const loot = async () => parseLootRead(await rpc("read"));
      const text = "I wade into the reeds.";
      let result;
      if (mode === "single") {
        const played = await c.turn(text, [{ toolCalls: [search] }, { text: pause, toolCalls: [finish] },
          { text: line, toolCalls: [finish] }], { deps: { loot } });
        result = played.result;
        assert.equal(played.model.requests.length, 3);
      } else {
        const late = mode === "bookkeeper find";
        const writer = createScriptedDmModel(late ? [{ text: pause + ledger }] : [
          { toolCalls: [search] }, { text: pause + ledger }, { text: mode === "split" ? line : "The wind drops." },
        ]);
        const model = createScriptedDmModel([{ toolCalls: late ? [search, finish] : [finish] }]);
        const deps = { ...await c.deps(writer, { loot }), bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model } };
        result = await runTwoPassTurn(await c.input(text), deps);
        assert.equal(writer.requests.length, late ? 1 : 3);
      }
      assert.equal(result.status, "committed", JSON.stringify(c.errors));
      const visible = (value) => {
        assert.match(value, /You pause/);
        assert.equal(value.match(/What do you do\?/g)?.length, 1, value);
        assert.ok(value.endsWith("What do you do?"), value);
        assert.equal(value.match(/Bone Flute/g)?.length, 1, value);
        assert.equal(value.match(/A shepherd's\./g)?.length, 1, value);
        assert.doesNotMatch(value, /drowning|Unseen Note|Secret message|PRIVATE_PLAN|ledger/i);
      };
      visible(c.live.filter((event) => event.type === "text").map((event) => event.text).join(""));
      visible(result.narration);
      assert.equal((await c.row(result.id)).narration, result.narration);
      const saveId = (await c.f.saves(c.cid, "create", await c.f.command(c.cid, { kind: "manual", name: "Found flute" }))).saveId;
      await c.f.saves(c.cid, "load", await c.f.command(c.cid, { saveId, label: "Found flute", recovery: false }));
      const { store } = await c.deps(createScriptedDmModel([]));
      const restored = (await store.readPlay(c.cid)).turns.find((turn) => turn.id === result.id);
      assert.equal(restored.narration, result.narration);
      visible(restored.narration);
      assert.deepEqual((await loot()).ledger.things.map(({ status, told }) => [status, told]), [["found", 1], ["seeded", 0]]);
    } finally { await c.f.db.close(); }
  });
}

test("a name alone cannot consume a missing fragment when the turn has no space left", () => {
  const flute = { key: "bone-flute", slot: "odd", status: "seeded", name: "Bone Flute", line: "White bone.",
    fragments: ["A shepherd's.", "Played at a drowning."], told: 0, where: { placeId: "pier" } };
  const found = { key: flute.key, name: flute.name, line: flute.line, fragment: flute.fragments[0] };
  const receipts = [{ call: { name: "loot" }, result: { ok: true, value: { action: "search", found: [found],
    ops: [{ key: flute.key, set: { status: "found", told: 1 } }] } } }];
  const source = { snapshot: { publicState: { current_location_id: "pier" }, locations: [], entities: [] },
    loot: { ledger: { ...emptyLedger(), things: [flute] }, revision: 1 } };
  assert.equal(publicFinds(receipts, flute.name, 12000).extra.trim(), flute.fragments[0]);
  for (const narration of [flute.name, "You pause."]) {
    const { extra, deferred } = publicFinds(receipts, narration, narration.length);
    assert.equal(extra, "");
    const [after] = turnRecords(source, source, "turn", receipts, narration, deferred).loot.after.things;
    assert.equal(after.told, 0);
    assert.equal(after.status, narration === flute.name ? "found" : "seeded");
  }
});
