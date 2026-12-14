// No model, browser or external database. All checks run in one disposable PGlite instance.
import test from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./phase35-storage-fixture.mjs";
import { syntheticSheet } from "../src/lib/world/synthetic.ts";
import { worldPublication } from "../src/lib/world/server/publication.ts";

test("World publication moves the digest, private atlas and sheet together", async (t) => {
  const f = await fixture();
  try {
    const cid = await f.campaign("The ford");
    const timeline = await f.fence(cid);
    const call = async (action, payload = {}, user = f.owner) =>
      (await f.one("select public.rpg_world_sheet($1,$2,$3,$4::jsonb) result", [user, cid, action, JSON.stringify(payload)])).result;
    const begin = () => call("begin", { trigger: "owner", staleSeconds: 900 });
    const publish = (version, name) => worldPublication(version, { ...syntheticSheet(name), name }, { model: "stand-in" }, timeline);
    const doc = async () => f.one("select id,title,body,status,revision,current_version_id from public.rpg_documents where campaign_id=$1 and id=$2", [cid, (await call("read")).documentId]);
    const state = async () => (await f.one("select contents->'fact' facts from rpg_private.dm_state where campaign_id=$1", [cid]))?.facts;
    const projections = async () => ({
      doc: await doc(),
      facts: await state(),
      active: (await call("read")).sheetVersion,
      versions: await f.query("select id from public.rpg_document_versions where campaign_id=$1 order by id", [cid]),
      canon: (await f.one("select canon_generation from rpg_private.timeline_campaigns where campaign_id=$1", [cid])).canon_generation,
    });
    const reject = async (version) => call("fail", { version, job: { error: "publication_failed" } });

    await t.test("Only the service can publish, and there is no sheet-only path", async () => {
      const { version } = await begin();
      const draft = publish(version, "The Old Empire");
      await assert.rejects(call("publish", draft, f.other), /rpg_forbidden/);
      await assert.rejects(call("save", { version, sheet: draft.sheet, job: {}, documentId: null }), /rpg_validation/);
      await assert.rejects(call("publish", { ...draft, pages: draft.pages.slice(1) }), /rpg_validation/);
      assert.equal((await call("read")).sheetVersion, 0);
      // Exercise the same caller as the background job, without a browser JWT.
      await f.db.exec("select set_config('request.jwt.claim.sub','',false); set role service_role");
      try {
        const result = await call("publish", draft);
        assert.equal(result.status, "ready");
        assert.equal(result.sheetVersion, version);
        assert.equal(result.sheet.name, draft.sheet.name);
        assert.equal((await f.one("select current_setting('request.jwt.claim.sub') sub")).sub, "");
      } finally {
        await f.db.exec("reset role");
        await f.one("select set_config('request.jwt.claim.sub',$1,false)", [f.owner]);
      }
      assert.equal((await doc()).body, draft.canon.body);
      for (const page of draft.pages) assert.equal((await state())[page.key], page.value);
    });

    await t.test("An exception writing a page rolls back the canon document, version and generation", async () => {
      const { version } = await begin();
      const before = await projections();
      const draft = publish(version, "New Lands");
      assert.notEqual(draft.canon.body, before.doc.body);
      await f.db.exec(`
        create function public.reject_page() returns trigger language plpgsql as $$
        begin raise exception 'synthetic_page_failed'; end $$;
        create trigger reject_page before insert or update on rpg_private.dm_state
         for each row execute function public.reject_page();
      `);
      try {
        await assert.rejects(call("publish", draft), /synthetic_page_failed/);
      } finally { await f.db.exec("drop trigger reject_page on rpg_private.dm_state"); }
      const failed = await reject(version);
      assert.deepEqual([failed.status, failed.job.error], ["failed", "publication_failed"]);
      assert.deepEqual(await projections(), before);
    });

    await t.test("A late superseded worker cannot publish or fail a newer generation", async () => {
      const stale = await begin();
      await f.one("update rpg_private.world_sheets set started_at=now()-interval '20 minutes' where campaign_id=$1 and version=$2", [cid, stale.version]);
      const winner = await begin();
      const draft = publish(winner.version, "The Branches");
      await f.one("update rpg_private.dm_state set contents=jsonb_set(contents,'{fact}',(contents->'fact') || '{\"world_realm_obsolete\":\"old\",\"world_other\":\"keep\",\"notebook\":\"unchanged\"}'::jsonb) where campaign_id=$1", [cid]);
      await call("publish", draft);
      const current = await projections();
      assert.equal(current.doc.body, draft.canon.body);
      assert.equal(current.active, winner.version);
      assert.equal(current.facts.world_realm_obsolete, undefined);
      assert.equal(current.facts.world_other, "keep");
      assert.equal(current.facts.notebook, "unchanged");
      await assert.rejects(call("publish", publish(stale.version, "Too Late")), /rpg_conflict/);
      await assert.rejects(reject(stale.version), /rpg_conflict/);
      assert.deepEqual(await projections(), current);
    });

    await t.test("A timeline change and a concurrent owner edit both invalidate a build", async () => {
      const { version } = await begin();
      const draft = publish(version, "Against the Wind");
      await assert.rejects(call("publish", { ...draft, timeline: { ...timeline, epoch: timeline.epoch + 1 } }), /rpg_conflict/);
      const current = await doc();
      await f.mutation("document.save", cid, { id: current.id, title: current.title, body: "An owner's correction", status: "canon" }, current.revision, "campaign");
      const before = await projections();
      await assert.rejects(call("publish", draft), /rpg_conflict/);
      await reject(version);
      assert.deepEqual(await projections(), before);
    });

    await t.test("An archived digest stays archived across an explicit rebuild", async () => {
      const current = await doc();
      await f.mutation("document.save", cid, { id: current.id, title: current.title, body: current.body, status: "archived" }, current.revision, "campaign");
      const archived = await doc();
      const { version } = await begin();
      const draft = publish(version, "Archived");
      assert.equal((await call("publish", draft)).sheetVersion, version);
      assert.deepEqual(await doc(), archived);
      for (const page of draft.pages) assert.equal((await state())[page.key], page.value);
    });
  } finally { await f.db.close(); }
});
