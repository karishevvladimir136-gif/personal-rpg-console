import test from "node:test";
import assert from "node:assert/strict";
import { approachScale, partyFocus } from "../src/components/live2d/world/party-focus.ts";
import { partyPoint } from "../src/lib/live2d-gl/region-renderer.ts";

const region = {
  scale: "region", party: { at: "harbor", route: null },
  marks: [{ locationId: "harbor", party: true, x: .52, y: .43, knowledge: "visited" }],
};
const town = {
  scale: "town", anchorId: "harbor", party: { at: "inn", route: null },
  marks: [{ locationId: "inn", party: true, x: .31, y: .22, knowledge: "visited" }],
};

test("the place grows from the same public marker on both scales, including the town square", () => {
  const focus = partyFocus(region, town);
  assert.equal(focus.level, "town");
  assert.deepEqual(focus.point, partyPoint(town));
  assert.equal(focus.mark, "inn");
  assert.ok(focus.canEnter);
  const square = { ...town, party: { at: town.anchorId, route: null } };
  assert.deepEqual(partyFocus(region, square).point, partyPoint(square));
  assert.deepEqual(partyFocus(region, null).point, partyPoint(region));
  assert.equal(partyFocus(null, town), null);
});
test("no entering a rumour, an absent marker or a party on the road", () => {
  assert.equal(partyFocus({ ...region, marks: [] }, null), null);
  assert.equal(partyFocus({ ...region, marks: [{ ...region.marks[0], knowledge: "rumoured" }] }, null), null);
  const onRoad = { ...town, party: { at: null, route: { from: "harbor", to: "inn", progress: .4 } } };
  assert.equal(partyFocus(region, onRoad).canEnter, false);
});
test("zooming respects reduced motion and takes the same time at 30 and 120 Hz", () => {
  assert.equal(approachScale(0, 2, 16, true), 2);
  const at = (hz) => Array.from({ length: hz / 2 }).reduce((z) => approachScale(z, 2, 1000 / hz, false), 0);
  assert.ok(Math.abs(at(30) - at(120)) < .000001);
  assert.ok(at(60) > 1.98 && at(60) < 2);
});
