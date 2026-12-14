import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { fixture, world } from "./phase35-storage-fixture.mjs";
import { frontsBetweenSessions } from "../src/lib/gameplay/dm-loop/content-layer.ts";

test("a digest publishes the recap, notes, folds and elapsed deadlines in one fenced transaction", async (t) => {
  const f = await fixture();
  try {
    const { cid, sid, scene } = await world(f);
    const call = async (action, payload = { sessionId: sid }, timeline = null, owner = f.owner) =>
      (await f.one("select public.rpg_session_digest($1,$2,$3,$4::jsonb,$5::jsonb) result",
        [owner, cid, action, JSON.stringify(payload), timeline && JSON.stringify(timeline)])).result;
    const projection = async () => ({
      session: await f.one("select recap,title,revision from public.rpg_sessions where id=$1", [sid]),
      state: await f.one("select revision,contents from rpg_private.dm_state where campaign_id=$1", [cid]),
      runtime: await f.one("select revision from rpg_private.runtime_state where campaign_id=$1", [cid]),
      receipts: await f.query("select action,request_id from rpg_private.dossier_receipts where campaign_id=$1 order by action", [cid]),
    });
    const draft = ({ basis, source }) => ({
      sessionId: sid, requestId: randomUUID(), basis, recap: "The river rose.", title: "The ford", notebook: "The bell rang.",
      plans: [{ key: "plan_ford", value: "Return at dusk." }],
      notes: { remove: [{ kind: "fact", key: "secret" }], set: [
        { kind: "fact", key: "fold_0", value: "The old crossing." },
        ...frontsBetweenSessions(source, sid).writes,
      ] },
    });

    await t.test("service-only access and a real save load during generation", async () => {
      await assert.rejects(call("source", undefined, null, f.other), /rpg_forbidden/);
      await f.db.exec("set role authenticated");
      try { await assert.rejects(call("source"), /permission denied/); } finally { await f.db.exec("reset role"); }
      const { saveId } = await f.saves(cid, "create", await f.command(cid, { kind: "manual", name: "Before the flood" }));
      const before = await call("source");
      await f.saves(cid, "load", await f.command(cid, { saveId, label: "Restored", recovery: false }));
      const loaded = await projection();
      await assert.rejects(call("commit", draft(before), before.source.timeline), /rpg_conflict/);
      assert.deepEqual(await projection(), loaded);
    });

    await f.one("update public.rpg_sessions set status='closed',revision=revision+1 where id=$1", [sid]);
    await f.one("update rpg_private.runtime_state set world_minutes=125,revision=revision+1 where campaign_id=$1", [cid]);
    const flood = { threat: "The river", doom: "The bridge collapses", portents: ["High water"], segments: 6, filled: 0,
      timed: { minutesPerSegment: 60, cursor: 0 } };
    await f.one("update rpg_private.dm_state set contents=jsonb_set(contents,'{fact,cl_front_flood}',to_jsonb($2::text)),revision=revision+1 where campaign_id=$1",
      [cid, JSON.stringify(flood)]);
    const timeline = await f.fence(cid);

    await t.test("a newer private note or an edit of the session text invalidates an in-flight draft", async () => {
      for (const write of [
        () => f.one("update rpg_private.dm_state set revision=revision+1 where campaign_id=$1", [cid]),
        () => f.one("update public.rpg_scenes set body='Edited by the owner',revision=revision+1 where id=$1", [scene]),
      ]) {
        const old = draft(await call("source"));
        await write();
        const before = await projection();
        await assert.rejects(call("commit", old, timeline), /rpg_conflict/);
        assert.deepEqual(await projection(), before);
      }
    });

    const packet = draft(await call("source"));
    await t.test("a failing second notes batch rolls back even the recap, counter, removals and receipts", async () => {
      const broken = structuredClone(packet);
      for (let i = 0; i < 80; i++) broken.notes.set.push({ kind: "fact", key: "piece_" + i, value: "detail" });
      broken.notes.set.push({ kind: "fact", key: "notebook", value: "disallowed" });
      const before = await projection();
      await assert.rejects(call("commit", broken, timeline), /rpg_validation/);
      assert.deepEqual(await projection(), before);
    });

    await t.test("a valid retry applies all changes once and a competing writer cannot replace it", async () => {
      await f.db.exec("set role service_role");
      try { assert.deepEqual(await call("commit", packet, timeline), { replayed: false }); }
      finally { await f.db.exec("reset role"); }
      const after = await projection();
      const facts = after.state.contents.fact;
      assert.equal(after.session.recap, packet.recap);
      assert.equal(facts.notebook, packet.notebook);
      assert.equal(facts.plan_ford, packet.plans[0].value);
      assert.equal(facts.secret, undefined);
      assert.equal(facts.fold_0, "The old crossing.");
      assert.equal(JSON.parse(facts.cl_front_flood).filled, 2);
      assert.equal(JSON.parse(facts.cl_front_flood).timed.cursor, 120);
      assert.deepEqual(await call("commit", packet, timeline), { replayed: true });
      assert.deepEqual(await call("source"), { alreadyCommitted: true });
      await assert.rejects(call("commit", { ...packet, requestId: randomUUID(), recap: "Another writer" }, timeline), /rpg_conflict/);
      assert.deepEqual(await projection(), after);
    });
  } finally { await f.db.close(); }
});
