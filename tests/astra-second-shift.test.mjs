import test from "node:test";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { secondShift, shiftRequested } from "../src/lib/adventures/second-shift.ts";
import { shiftPrep } from "../src/lib/gameplay/dm-loop/second-shift-prep.ts";
import { buildPrepRequest } from "../src/lib/gameplay/dm-loop/hidden-layer.ts";
import { buildDmLoopContext } from "../src/lib/gameplay/dm-loop/context.ts";

test("Second shift requires both owner fields and preserves appended companions and wishes", () => {
  const ru = secondShift.ru;
  assert.match(ru.premise, /пропавших при давнем/);
  assert.ok(shiftRequested(ru.premise.replace("пропавших при давнем", "погибших при давнем"), ru.wishes));
  for (const { premise, wishes } of Object.values(secondShift)) {
    assert.equal(shiftRequested(premise + "\n\nGoing with the hero: Rose", wishes + "\nStormy weather."), true);
    assert.match(premise, /brass memorial|латунная табличка/);
    const prior = premise.replace(/(?:A brass memorial|Под лампами латунная табличка)[^.]+\. /u, "");
    assert.notEqual(prior, premise);
    assert.equal(shiftRequested(prior, wishes), true);
    assert.equal(shiftRequested("Another campaign", wishes), false);
    assert.equal(shiftRequested(premise, "Something else"), false);
    assert.equal(shiftPrep({ adventureContext: { premise }, dmOptions: { pureSimulation: true } }, wishes), "");
    assert.doesNotMatch(premise + wishes, /twenty-three|двадцать три|foreman.s father|отец десятника/i);
  }
});

test("The hidden rescue arrives in the first prep only, outside the player-facing wizard and initial writer instructions", async () => {
  const c = await loopCampaign();
  try {
    const base = (await c.f.one("select public.rpg_dossier($1,$2,'source','{}'::jsonb,null) r", [c.owner, c.cid])).r;
    const input = await c.input("I examine the unlit lamps.");
    for (const { premise, wishes } of Object.values(secondShift)) {
      const source = { ...base, adventureContext: { title:"Gallery", premise }, dmSecrets: { campaign:"", world:"", wishes } };
      const prep = JSON.stringify(buildPrepRequest(source, "medium"));
      assert.match(prep, /Twenty-three more miners/);
      assert.match(prep, /any one suffice/);
      assert.match(prep, /a few names before the reveal/);
      assert.match(prep, /named roll call get individual replies/);
      assert.match(prep, /Respect a refusal/);
      assert.doesNotMatch(JSON.stringify(buildPrepRequest(source, "medium", true)), /Twenty-three more miners/);
      const writer = buildDmLoopContext(source, input, { role:"writer" });
      assert.doesNotMatch(JSON.stringify(writer.system), /Twenty-three more miners|forty years ago/);
    }
  } finally { await c.f.db.close(); }
});
