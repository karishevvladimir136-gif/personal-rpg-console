import { test } from "node:test";
import assert from "node:assert/strict";
import { insertSceneWord, distinctSceneNames } from "../src/lib/ui/scene-action.ts";
import { memoryScope, rememberFrame, visibleFrames } from "../src/lib/ui/scene-memory.ts";

test("A scene noun is inserted at the cursor without losing the other half of the action", () => {
  assert.deepEqual(insertSceneWord("Накрываю плащом.", 9, 9, "лампу", 90), { text: "Накрываю лампу плащом.", caret: 15 });
  assert.equal(insertSceneWord("I see it.", 6, 8, "the lamp", 60).text, "I see the lamp.");
  assert.equal(insertSceneWord("Hold", 4, 4, "the wheel", 8), null);
  assert.equal(insertSceneWord("Wait", 5, 6, "cart", 50), null);
});

test("A shared label cannot silently select one of two people", () => {
  const target = { key: "s", name: "Inn" };
  assert.deepEqual(distinctSceneNames([target, { key: "a", name: "Pat" }, { key: "b", name: "pat" }, { key: "a", name: "Pat" }, target]), [target]);
});

test("A branch can only replay a frame for an available public turn, never a later painting", () => {
  const frame = { id: "first", picture: "dry", title: "Mill", place: "mill", party: [{ x:.4, y:.2, initials:"F" }] };
  const first = rememberFrame([], frame);
  assert.equal(rememberFrame(first, { ...frame, picture:"flood" }), first);
  assert.notEqual(memoryScope("c","one",1), memoryScope("c","two",1));
  assert.notEqual(memoryScope("c","one",1), memoryScope("c","one",2));
  const stored = JSON.stringify(rememberFrame(first,{...frame, id:"second", picture:"flood"}));
  assert.deepEqual(visibleFrames(stored, new Set(["first"])), [frame]);
  assert.deepEqual(visibleFrames("{bad",new Set(["first"])),[]);
  assert.deepEqual(visibleFrames(JSON.stringify([{...frame,party:[{x:null}]}]),new Set(["first"])),[]);
  assert.equal(rememberFrame(first, { ...frame, id:"second" }, 1).length,1);
});
