// PLAY_4_FIXES_2 Part 1 item 2 (docs/stages/PLAY_4_FIXES_2.md): a rewind goes through the saves. PLAYTEST_MODEL_1: turn 19
// marched the party up the Pit Road through the night (4 h 19 min, Thorley's farm, a journal entry); on turn 20 the player
// asked out of game to take it back. The story was taken back, but the clock stayed at «day 2, 00:31», the long rest was
// counted from it, the journal kept the road and the farm scene came back word for word at noon.
// Now: every committed dm-loop game turn leaves a rewind point (202612120101); `rpg_rewind` loads the one of the turn
// before the undone one through rpg_saves' own load; the clock, the journal, the log and the places are as turn 19 found
// them, and the DM is told in one line what was undone — until a game turn commits after it. Disposable PGlite,
// synthetic turns, scripted models; no model is called.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { rewoundLine } from "../src/lib/gameplay/dm-loop/context.ts";
import { parseRewind, REWIND_INSTRUCTION } from "../src/lib/gameplay/dm-loop/feedback.ts";

const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };
const visible = (dump) => { const { dmState: _d, turns, ...rest } = dump; void _d; return { ...rest, turns }; };

test("item 2: rewind on a synthetic turn 20 — the clock, the journal, the log and the places as turn 19 found them; the DM told once", { timeout: 240_000 }, async () => {
  const c = await loopCampaign({ language: "en" });
  try {
    // Turns 1–18: the wharf at dusk, a few minutes each; turn 4 opens a lead the march will touch.
    for (let n = 1; n <= 18; n++) {
      const calls = [{ name: "advance_time", arguments: { minutes: 5, reason: "Talk on the wharf" } },
        ...(n === 4 ? [{ name: "quest", arguments: { action: "create", localKey: "contract", kind: "lead", title: "Tobin's Ore Contract", description: "Who signed it, and where he was sent." } }] : []),
        finish];
      const played = await c.turn(`I watch the Office steps (${n}).`, [{ text: `Turn ${n}: the lamp, the steps, the lighter. `, toolCalls: calls }]);
      assert.equal(played.result.status, "committed", `turn ${n}: ${JSON.stringify(c.errors)}`);
    }
    const asTurn19FoundIt = visible(await c.dump());
    // Turn 19: the night march — a new place, four hours and nineteen minutes, a journal update.
    const march = await c.turn("We set out for Gallow Pit now — the whole road — and go into the mine.", [{ text: "The Pit Road climbs out of the valley through the night. At Thorley's farm a tall woman watches you pass. ", toolCalls: [
      { name: "upsert_place", arguments: { localKey: "farm", name: "Thorley's farm", description: "A wool farm on the Pit Road.", status: "visited" } },
      { name: "advance_time", arguments: { minutes: 259, reason: "The night march up the Pit Road" } },
      { name: "quest", arguments: { action: "update", questRef: "Tobin's Ore Contract", description: "On the Pit Road at night, past Thorley's farm." } },
      finish] }]);
    assert.equal(march.result.status, "committed", JSON.stringify(c.errors));
    const afterMarch = await c.dump();
    assert.notDeepEqual(visible(afterMarch).runtime, asTurn19FoundIt.runtime, "the march moved the clock");
    assert.ok(afterMarch.locations.some((row) => row.includes("Thorley's farm")));

    // Turn 20: «Hold on, I didn't mean for us to set off for the pit» — the take-back.
    const saves = await c.f.one("select public.rpg_saves($1,$2,'read','{}'::jsonb) result", [c.owner, c.cid]).then((row) => row.result);
    assert.ok(!saves.saves.some((row) => row.kind === "rewind"), "rewind points never show among the player's saves");
    const rewound = await c.f.one("select public.rpg_rewind($1,$2,$3::jsonb) result", [c.owner, c.cid, JSON.stringify({ requestId: randomUUID(), campaignId: c.cid,
      timeline: saves.timeline, expectedRevision: saves.runtimeRevision, expectedSavesRevision: saves.revision, operationId: march.input.operationId,
      label: "Taken back", note: "the night march up the Pit Road" })]).then((row) => row.result);
    assert.equal(rewound.rewound.undone, march.input.operationId);
    const restored = await c.dump();
    // The clock, the journal, the log (scenes and turns) and the places: as turn 19 found them.
    assert.deepEqual(visible(restored).runtime, asTurn19FoundIt.runtime, "the clock");
    assert.deepEqual(restored.quests, asTurn19FoundIt.quests, "the journal");
    assert.deepEqual(restored.scenes, asTurn19FoundIt.scenes, "the log");
    assert.deepEqual(restored.turns, asTurn19FoundIt.turns, "the turns");
    assert.deepEqual(restored.locations, asTurn19FoundIt.locations, "the places");
    assert.deepEqual(visible(restored), asTurn19FoundIt, "every public record");
    // A safety save of the present is kept (the march can still be found), and the player's list shows it.
    const after = await c.f.one("select public.rpg_saves($1,$2,'read','{}'::jsonb) result", [c.owner, c.cid]).then((row) => row.result);
    assert.ok(after.saves.some((row) => row.kind === "safety"));
    assert.equal(after.timelines.find((row) => row.active).label, "Taken back");

    // The DM is told in one line on the next turn, and only then.
    const next = await c.turn("I go back to the Patient Ann.", [{ text: "The Ann sits low at her lines. ", toolCalls: [finish] }]);
    assert.equal(next.result.status, "committed", JSON.stringify(c.errors));
    const told = JSON.stringify(next.model.requests[0]);
    assert.match(told, /undoneByARewind/);
    assert.match(told, /The player took back the turn «We set out for Gallow Pit now/);
    assert.match(told, /the night march up the Pit Road/);
    assert.match(told, /tell it fresh, in new words/);
    const later = await c.turn("I sleep.", [{ text: "Night. ", toolCalls: [finish] }]);
    assert.doesNotMatch(JSON.stringify(later.model.requests[0]), /undoneByARewind|the night march up the Pit Road/, "once a game turn commits after the rewind, the line is gone");

    // Nothing before the first turn to go back to; an ooc turn is never «the turn» taken back.
    const fresh = await c.f.one("select public.rpg_saves($1,$2,'read','{}'::jsonb) result", [c.owner, c.cid]).then((row) => row.result);
    const firstTurn = (await c.f.query("select id from rpg_private.turns where campaign_id=$1 and status='committed' and input->>'mode'='game' order by sequence limit 1", [c.cid]))[0].id;
    await assert.rejects(c.f.one("select public.rpg_rewind($1,$2,$3::jsonb) result", [c.owner, c.cid, JSON.stringify({ requestId: randomUUID(), campaignId: c.cid,
      timeline: fresh.timeline, expectedRevision: fresh.runtimeRevision, expectedSavesRevision: fresh.revision, operationId: firstTurn, label: "Taken back" })]), /rpg_validation/);
  } finally { await c.f.db.close(); }
});

test("item 2: the out-of-game answer's take-back field and the DM's one line (pure)", () => {
  assert.equal(parseRewind("  the night march   up the Pit Road "), "the night march up the Pit Road");
  assert.equal(parseRewind(""), null);
  assert.equal(parseRewind(42), null);
  assert.match(REWIND_INSTRUCTION, /"rewind"/);
  const runtime = (lastId) => ({ turns: [{ id: "t18", status: "committed", mode: "game" }, { id: lastId, status: "committed", mode: "ooc" }] });
  const fact = { rewound: JSON.stringify({ undone: "t19", after: "t18", note: "The player took back the turn «We set out»." }) };
  assert.deepEqual(rewoundLine({ privateState: { fact }, runtime: runtime("q") }), { undoneByARewind: "The player took back the turn «We set out»." });
  assert.deepEqual(rewoundLine({ privateState: { fact }, runtime: { turns: [...runtime("q").turns, { id: "t21", status: "committed", mode: "game" }] } }), {});
  assert.deepEqual(rewoundLine({ privateState: {}, runtime: runtime("q") }), {});
});
