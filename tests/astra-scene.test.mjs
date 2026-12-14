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

test("Manual alignment survives a revisit in the tab, scoped to the actual painting and restored timeline", async () => {
  const { pinScope, storedPins, encodePins } = await import("../src/components/play-surface/illustrated-targets.ts");
  const key = pinScope("campaign", "line", 1, "mine", "painting");
  assert.notEqual(key, pinScope("campaign", "line", 2, "mine", "painting"));
  assert.notEqual(key, pinScope("campaign", "line", 1, "mine", "revision"));
  const raw = encodePins([{ key: "cart", x: .37, y: .8, url: "private" }, { key: "door", x: .4, y: .1, url: "other" }], "private");
  assert.doesNotMatch(raw, /private|door/);
  assert.deepEqual(storedPins(raw, "rehydrated"), [{key:"cart", x:.37, y:.8, url:"rehydrated"}]);
  assert.deepEqual(storedPins('["bad",null,{"x":-1,"y":3,"key":"cart"}]', "rehydrated"), []);
});

test("Return to the mine compares to the last witnessed visit only, without reading a future sighting", async () => {
  const { previousVisit, newObservations } = await import("../src/lib/ui/scene-memory.ts");
  const rows = ["secret", "now", "same", "away", "past", "older"].map(id => ({ id, inSight:[{name:id, kind:"light"}] }));
  const frames = rows.map(({id}) => ({id, place:id === "away" ? "Quay" : "Mine"})).reverse();
  assert.equal(previousVisit(rows, frames, "now"), rows[4]);
  assert.equal(previousVisit(rows, frames, "past"), null);
  assert.equal(previousVisit(rows, frames.filter((f) => f.id !== "away"), "now"), null);
  assert.deepEqual(newObservations(rows[1],rows[4]), ["now"]);
  assert.deepEqual(newObservations(rows[1], {id:"past"}), []);
  assert.deepEqual(newObservations(rows[1], {id:"past", inSight:[{name:"NOW", kind:"light"}]}), []);
});
