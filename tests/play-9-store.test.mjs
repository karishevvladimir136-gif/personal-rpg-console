import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openTable } from "../scripts/eval/play-9-store.mjs";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
import { pinDmLoopModel } from "../src/lib/production/dm-loop-pin.ts";
import { turnProfile, turnSelection } from "../src/lib/production/compact-astra.ts";

const example = {
  world: { title: "Winter passage", premise: "Follow the river upstream." },
  name: "Ира", description: "Лоцман", caps: [], limits: [], item: null, npc: "Ёж",
  adventure: "Переход", location: "Мост", situation: "Ветер крепчает.", narration: "У перил скрипит лёд.",
};
const call = (name, args) => ({ name, arguments: args });
const finish = call("finish_turn", { sceneKinds: ["exploration"], playerMoment: false, spotlight: [] });

test("a checkpoint reopens the committed location, private receipts, dice and pending Astra operation together", async t => {
  const dir = await mkdtemp(join(tmpdir(), "play9-"));
  let table;
  t.after(async () => {
    if (table) await table.close();
    await rm(dir, { recursive: true, force: true });
  });
  table = await openTable({ dir, example });
  assert.equal(table.resumed, false);
  assert.equal(table.progress, null);
  const { c } = table;
  const current = await c.settings.read();
  const pin = async claim => turnProfile(await pinDmLoopModel(c.profileRpc, {
    ownerId: c.owner, campaignId: c.cid, operationId: claim.lease.operationId, timeline: await c.f.fence(c.cid),
  }, async () => ({ policy: null, dmTurn: turnSelection(current, true) })), current, false);
  const first = await c.turn("Иду на отмель.", [{
    text: "На песке видны следы.",
    toolCalls: [call("upsert_place", { localKey: "sand", name: "Отмель", status: "known" }),
      call("move_party", { placeRef: "sand", minutes: 4 }),
      call("note_world", { kind: "fact", key: "secret", operation: "set", value: "Тайник" }), finish],
  }], { deps: { pin } });
  assert.equal(first.result.status, "committed");
  const oldRow = await c.row(first.input.operationId);
  assert.equal(oldRow.narration.trim(), "На песке видны следы.");
  assert.ok(oldRow.checkpoint.dmLoop.receipts.every(r => r.result.ok));
  await table.checkpoint({ n: 1 });
  const pending = await c.turn("Осматриваю песок.", [{ failBefore: "transport" }], { deps: { pin } });
  assert.equal(pending.result.status, "failed");
  const cursor = { n: 1, pending: pending.input };
  const oldPending = await c.row(cursor.pending.operationId);
  assert.equal(oldPending.checkpoint.dmLoop.pin.modelId, "gpt-6.3-astra");
  const before = await c.dump();
  c.random(1, 21);
  c.forceDice([17]);
  await table.checkpoint(cursor);
  const expected = [c.random(1, 21), c.random(1, 21)];
  await table.close();
  table = null;

  // A process that died before renaming an incomplete write cannot move the cursor.
  await writeFile(join(dir, "table-interrupted.tmp"), "incomplete");
  await assert.rejects(openTable({ dir, example: { ...example, name: "Борис" } }), /does not match/);
  table = await openTable({ dir, example });
  const recovered = table.c;
  assert.ok(table.resumed);
  assert.deepEqual(table.progress, cursor);
  assert.deepEqual(await recovered.dump(), before);
  assert.deepEqual(await recovered.row(first.input.operationId), oldRow);
  assert.deepEqual(await recovered.row(cursor.pending.operationId), oldPending);
  assert.deepEqual([recovered.random(1, 21), recovered.random(1, 21)], expected);
  const model = createScriptedDmModel([{ text: "След оборван.", toolCalls: [finish] }]);
  const retried = await recovered.retry({ input: table.progress.pending, model });
  assert.equal(retried.result.status, "committed");
  assert.equal(model.requests.length, 1);
  const row = await recovered.row(cursor.pending.operationId);
  assert.deepEqual(row.checkpoint.dmLoop.pin, oldPending.checkpoint.dmLoop.pin);
  assert.equal(row.narration.trim(), "След оборван.");
  const turns = (await recovered.dump()).turns.map(r => JSON.parse(r).id);
  assert.equal(turns.length, before.turns.length + 1);
  assert.deepEqual(turns.slice(-2), [first.input.operationId, cursor.pending.operationId]);
  const state = await recovered.state();
  assert.equal(state.runtime.world_minutes, 484);
  assert.equal(state.locations.find(l => l.id === state.publicState.current_location_id).name, "Отмель");
  await table.close();
  table = null;
  const file = join(dir, "table.p9");
  const corrupt = await readFile(file);
  corrupt[corrupt.length - 1] ^= 1;
  await writeFile(file, corrupt);
  await assert.rejects(openTable({ dir, example }), /checksum|corrupt/i);
});
