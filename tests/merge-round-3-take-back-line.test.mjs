// MERGE_ROUND_3 decision 10 (docs/stages/MERGE_ROUND_3.md): after a take-back the DM's out-of-game answer is carried over
// as one line on the restored timeline («Taken back: the night march up the Pit Road» — the DM's own words), so the feed
// shows what was undone. Before (PLAY_4_FIXES_2's report): the feed ended at the turn before the undone one and the answer
// went with the undone timeline. Migration 202612120105. Disposable PGlite, synthetic turns, scripted models; no model is
// called.
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { randomUUID } from "node:crypto";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { runTurn } from "../src/lib/gameplay/turn-engine.ts";
import { loopFeedbackProvider } from "../src/lib/gameplay/dm-loop/feedback.ts";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";

const hook = registerHooks({ resolve(specifier, context, nextResolve) {
  return specifier === "server-only" ? { url: "data:text/javascript,export%20{}", shortCircuit: true } : nextResolve(specifier, context);
} });
const { rewindLastGameTurn } = await import("../src/lib/server/saves/rewind.ts");
hook.deregister();

const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };
const never = { plan: async () => { throw new Error("never"); }, narrate: async () => { throw new Error("never"); }, feedback: async () => { throw new Error("never"); } };
const CASTS = { p_owner_id: "uuid", p_campaign_id: "uuid", p_action: "text", p_payload: "jsonb", p_timeline: "jsonb" };
/** The service client's `rpc`, on the disposable database (named arguments, as supabase-js sends them). */
const clientOf = (c) => ({ rpc: async (name, args) => {
  const keys = Object.keys(args).filter((key) => args[key] !== undefined);
  try {
    const row = await c.f.one(`select public.${name}(${keys.map((key, i) => `${key}=>$${i + 1}::${CASTS[key]}`).join(",")}) result`,
      keys.map((key) => typeof args[key] === "object" && args[key] !== null ? JSON.stringify(args[key]) : args[key]));
    return { data: row.result, error: null };
  } catch (error) { return { data: null, error: { message: String(error?.message ?? error) } }; }
} });

/** The out-of-game question, answered by a scripted DM; the take-back goes through the app's own `rewindLastGameTurn`. */
async function askOutOfGame(c, text, answer) {
  const model = createScriptedDmModel([{ text: JSON.stringify({ narration: answer.narration, guidanceProposal: null, teachingCandidate: null,
    ...(answer.rewind ? { rewind: answer.rewind } : {}) }) }]);
  const { store } = await c.deps(createScriptedDmModel([]));
  const input = await c.input(text, "ooc");
  const rewinds = [];
  const result = await runTurn(input, { store, provider: loopFeedbackProvider(model, "medium", never),
    rewindTurn: async (asked, note) => {
      const done = await rewindLastGameTurn(c.owner, c.cid, (await store.readPlay(c.cid)).turns, note, clientOf(c), asked.operationId);
      rewinds.push(done);
      return done;
    } });
  return { input, result, rewinds, store };
}
const feed = async (c) => (await (await c.deps(createScriptedDmModel([]))).store.readPlay(c.cid)).turns.filter((turn) => turn.status === "committed");
const clock = async (c) => (await c.f.one("select world_minutes from rpg_private.runtime_state where campaign_id=$1", [c.cid])).world_minutes;

test("decision 10: a take-back leaves one line on the restored timeline — the DM's own words — and a second take-back keeps the first", { timeout: 240_000 }, async () => {
  const c = await loopCampaign({ language: "en" });
  const owner = process.env.RPG_OWNER_USER_ID;
  process.env.RPG_OWNER_USER_ID = c.owner;
  try {
    for (let n = 1; n <= 3; n++) {
      const played = await c.turn(`I watch the Office steps (${n}).`, [{ text: `Turn ${n}: the lamp, the steps. `, toolCalls: [
        { name: "advance_time", arguments: { minutes: 5, reason: "Talk on the wharf" } }, finish] }]);
      assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
    }
    const beforeMarch = await clock(c);
    const turnsBefore = (await feed(c)).map((turn) => turn.id);
    const march = await c.turn("We set out for Gallow Pit now — the whole road.", [{ text: "The Pit Road climbs through the night. ", toolCalls: [
      { name: "advance_time", arguments: { minutes: 259, reason: "The night march up the Pit Road" } }, finish] }]);
    assert.equal(march.result.status, "committed", JSON.stringify(c.errors));
    assert.equal(await clock(c), beforeMarch + 259);

    // The take-back, asked out of game; the DM's answer names what is undone.
    const asked = await askOutOfGame(c, "Hold on — can we rewind to her reaching the boat?", {
      narration: "Of course. We go back to the boat at dusk; the march never happened.", rewind: "the night march up the Pit Road" });
    assert.equal(asked.result.status, "committed", JSON.stringify(c.errors));
    assert.equal(asked.rewinds.length, 1, "the take-back ran once, after the answer");
    assert.equal(await clock(c), beforeMarch, "the clock is back");
    const restored = await feed(c);
    assert.deepEqual(restored.slice(0, -1).map((turn) => turn.id), turnsBefore, "the feed up to the line is the feed before the march");
    const line = restored.at(-1);
    // The one line: an out-of-game turn with the player's question and the DM's words — a new record, not the answer rewritten.
    assert.equal(line.mode, "ooc");
    assert.equal(line.input, "Hold on — can we rewind to her reaching the boat?");
    assert.equal(line.narration, "Taken back: the night march up the Pit Road");
    assert.notEqual(line.id, asked.input.operationId);
    assert.ok(!restored.some((turn) => turn.id === march.input.operationId || turn.id === asked.input.operationId));
    assert.equal(asked.rewinds[0].takenBackLine.line, "Taken back: the night march up the Pit Road");
    // The answer stays whole where it was written: the vault (the safety save's timeline) holds it word for word.
    const vaulted = await c.f.query("select payload->>'narration' narration from rpg_private.timeline_versions where campaign_id=$1 and table_name='rpg_private.turns' and row_key=$2",
      [c.cid, asked.input.operationId]);
    assert.ok(vaulted.some((row) => row.narration === "Of course. We go back to the boat at dusk; the march never happened."));
    // The line carries no cost of its own (the answer's usage is not counted twice).
    const stored = await c.f.one("select checkpoint,status,runtime_identity from rpg_private.turns where id=$1", [line.id]);
    assert.equal(stored.status, "committed");
    assert.deepEqual(stored.checkpoint.usage, []);
    assert.deepEqual(stored.checkpoint.takenBack, { answer: asked.input.operationId, undone: march.input.operationId, line: "Taken back: the night march up the Pit Road" });
    // A retry of the same take-back takes nothing back twice and writes no second line.
    const saves = await c.f.one("select public.rpg_saves($1,$2,'read','{}'::jsonb) result", [c.owner, c.cid]).then((row) => row.result);
    await assert.rejects(c.f.one("select public.rpg_rewind($1,$2,$3::jsonb) result", [c.owner, c.cid, JSON.stringify({ requestId: randomUUID(), campaignId: c.cid,
      timeline: saves.timeline, expectedRevision: saves.runtimeRevision, expectedSavesRevision: saves.revision, operationId: march.input.operationId,
      label: "Taken back", note: "the night march up the Pit Road", answerOperationId: line.id })]), /rpg_not_found|rpg_validation/);
    const lines = async () => (await feed(c)).filter((turn) => turn.mode === "ooc" && /^Taken back: /.test(turn.narration ?? ""));
    assert.equal((await lines()).length, 1);

    // The game goes on; a later turn is taken back too: both lines stand, in order, and the later turn is gone.
    const walk = await c.turn("I walk back to the Patient Ann.", [{ text: "The Ann sits low at her lines. ", toolCalls: [
      { name: "advance_time", arguments: { minutes: 20, reason: "The walk to the boat" } }, finish] }]);
    assert.equal(walk.result.status, "committed", JSON.stringify(c.errors));
    const again = await askOutOfGame(c, "Actually, take that walk back too.", { narration: "Done — you are still on the steps.", rewind: "the walk to the Patient Ann" });
    assert.equal(again.result.status, "committed", JSON.stringify(c.errors));
    const twice = await feed(c);
    assert.deepEqual((await lines()).map((turn) => turn.narration),
      ["Taken back: the night march up the Pit Road", "Taken back: the walk to the Patient Ann"]);
    assert.ok(!twice.some((turn) => turn.id === walk.input.operationId));
    assert.equal(await clock(c), beforeMarch);

    // Without the answer's id (an older caller) no new line is written, but the earlier lines are still carried.
    const third = await c.turn("I count the lamps.", [{ text: "Nine lamps. ", toolCalls: [finish] }]);
    const fresh = await c.f.one("select public.rpg_saves($1,$2,'read','{}'::jsonb) result", [c.owner, c.cid]).then((row) => row.result);
    const plain = await c.f.one("select public.rpg_rewind($1,$2,$3::jsonb) result", [c.owner, c.cid, JSON.stringify({ requestId: randomUUID(), campaignId: c.cid,
      timeline: fresh.timeline, expectedRevision: fresh.runtimeRevision, expectedSavesRevision: fresh.revision, operationId: third.input.operationId,
      label: "Taken back", note: "the lamps" })]).then((row) => row.result);
    assert.equal(plain.takenBackLine, undefined);
    assert.equal((await lines()).length, 2, "the earlier lines are carried through this take-back too; no new one");
  } finally {
    if (owner === undefined) delete process.env.RPG_OWNER_USER_ID; else process.env.RPG_OWNER_USER_ID = owner;
    await c.f.db.close();
  }
});

test("decision 10: a Russian campaign's line, and the player's own line when the DM gave no words; only an out-of-game answer carries one", { timeout: 240_000 }, async () => {
  const c = await loopCampaign({ language: "ru" });
  try {
    for (let n = 1; n <= 2; n++) {
      const played = await c.turn(`Смотрю на ступени (${n}).`, [{ text: `Ход ${n}. `, toolCalls: [finish] }]);
      assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
    }
    const march = await c.turn("Идём к Яме прямо сейчас.", [{ text: "Дорога уходит в ночь. ", toolCalls: [finish] }]);
    const asked = await askOutOfGame(c, "Подожди, верни назад.", { narration: "Хорошо, возвращаемся." });
    assert.equal(asked.result.status, "committed", JSON.stringify(c.errors));
    const read = async () => c.f.one("select public.rpg_saves($1,$2,'read','{}'::jsonb) result", [c.owner, c.cid]).then((row) => row.result);
    const payload = (saves, extra) => JSON.stringify({ requestId: randomUUID(), campaignId: c.cid, timeline: saves.timeline,
      expectedRevision: saves.runtimeRevision, expectedSavesRevision: saves.revision, operationId: march.input.operationId, label: "Taken back", note: "", ...extra });
    // A game turn is not an out-of-game answer: refused, nothing taken back.
    await assert.rejects(c.f.one("select public.rpg_rewind($1,$2,$3::jsonb) result", [c.owner, c.cid, payload(await read(), { answerOperationId: march.input.operationId })]), /rpg_validation/);
    assert.ok((await feed(c)).some((turn) => turn.id === march.input.operationId));
    const done = await c.f.one("select public.rpg_rewind($1,$2,$3::jsonb) result", [c.owner, c.cid, payload(await read(), { answerOperationId: asked.input.operationId })]).then((row) => row.result);
    assert.equal(done.takenBackLine.line, "Отменено: «Идём к Яме прямо сейчас.»");
    const last = (await feed(c)).at(-1);
    assert.equal(last.narration, "Отменено: «Идём к Яме прямо сейчас.»");
    assert.equal(last.input, "Подожди, верни назад.");
  } finally { await c.f.db.close(); }
});
