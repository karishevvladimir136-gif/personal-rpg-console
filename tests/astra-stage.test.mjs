import test from "node:test";
import assert from "node:assert/strict";
import { pinFromClick, stageTargets, targetAt } from "../src/components/play-surface/illustrated-targets.ts";
import { rectView, placeToCss } from "../src/lib/live2d-gl/view.ts";
import { pinnedPois } from "../src/lib/live2d/pins.ts";

const picture = { url: "/test-art/a", width: 1376, height: 768 };
const cart = { key: "cart", label: "Ore cart", note: "Beneath the lamp", kind: "object", source: "sheet", x: .73, y: .4, approximate: false };
const state = { picture, hotspots: [cart], features: [{ key: "cart", state: "lit" }, { key: "hidden", state: "burning" }] };
const target = (overrides = {}) => stageTargets({ state, tokens: [], ...overrides })[0];

test("visible public objects are listed but a sketch coordinate is no licence to pin a perspective painting", () => {
  const rows = stageTargets({ state, tokens: [] });
  assert.deepEqual(rows.map((r) => r.key), ["cart"]);
  assert.equal(rows[0].source, "unlocated");
  assert.equal(rows[0].point, null);
  assert.equal(rows[0].lit, false);
  assert.equal(target({ exactKeys: ["cart"] }).source, "pin");
  assert.equal(target({ pinsChecked: true, state: { ...state, picture: null } }).point, null);
});

test("the painting uses verified points without moving the cart on the tactical plan", () => {
  const found = [{ key: "cart", x: .65, y: .74, confidence: .93 }];
  const pinned = pinnedPois([cart], { pictureId: "a", found });
  const row = target({ state: { ...state, hotspots: pinned.pois }, pinsChecked: true });
  assert.equal(row.lit, true);
  assert.deepEqual(row.point, { x: .65, y: .74 });
  assert.equal(cart.x, .73);
  const missed = pinnedPois([cart], { pictureId: "a", found: [{ ...found[0], confidence: .25 }] });
  assert.equal(target({ state: { ...state, hotspots: missed.pois }, pinsChecked: true }).point, null);
});

test("an in-session correction survives a pan and zoom but never changes another illustration", () => {
  for (const width of [390, 960, 1640]) {
    const frame = rectView(width, 570, 2, picture.width / picture.height, { zoom: 1.5, panX: 15, panY: 4 });
    const point = placeToCss(frame, .65, .74);
    const pin = pinFromClick(frame, point.left, point.top, picture.url, cart.key);
    const row = target({ local: [pin] });
    assert.equal(row.source, "local");
    assert.ok(Math.abs(row.point.x - .65) < 1e-6 && Math.abs(row.point.y - .74) < 1e-6);
    const changed = target({ state: { ...state, picture: { ...picture, url: "/test-art/b" } }, local: [pin] });
    assert.equal(changed.point, null);
  }
  assert.equal(pinFromClick(rectView(390, 570, 1, 16 / 9), 30, 3, picture.url, "cart"), null);
});

test("an actor and a hotspot share one target, an unseen source of sound never becomes a figure", () => {
  const person = { ...cart, kind: "person", key: "port", label: "Mira" };
  const actor = { name: "Mira", entityId: "person-1", hotspot: "port", point: { x: .3, y: .5 }, cutout: "/a.png" };
  const rows = stageTargets({
    state: { ...state, hotspots: [person] }, tokens: [actor, { ...actor, entityId: "person-2", hotspot: null, name: "Nell" }],
    things: [{ key: "noise", kind: "sound", name: "Two knocks", x: 1, y: 3, heard: "ne" }],
  });
  assert.deepEqual(rows.map((row) => row.key), ["port", "person-2", "noise"]);
  assert.equal(rows[0].token.cutout, "/a.png");
  assert.equal(rows[2].heard, "ne");
  assert.equal(rows[2].token, null);
  assert.equal(rows[2].point, null);
});

test("both hover and click can reach either of two overlapping targets", () => {
  const regions = [{ key: "door", left: 10, top: 5, width: 90, height: 48 }, { key: "light", left: 55, top: 6, width: 30, height: 45 }];
  assert.equal(targetAt(regions, 4, 15, null), null);
  assert.equal(targetAt(regions, 13, 23, null), "door");
  assert.equal(targetAt(regions, 70, 28, null), "light");
  assert.equal(targetAt(regions, 70, 28, "light"), "door");
  assert.equal(targetAt(regions, 70, 28, "door"), "light");
});
