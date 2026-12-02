// TWO_HANDS_1: the play surface's pure parts — a click is a sentence (intent-sentence), the place lifecycle with
// look-ahead (lifecycle), the walk's path and arrival rule (walk), the repaint rule. Synthetic records only; no browser,
// no network.
import test from "node:test";
import assert from "node:assert/strict";
import { intentSentence, onlyVerb, thingOfIntent, verbsFor, VERB_WORDS, VERBS } from "../src/lib/live2d/engine/intent-sentence.ts";
import { acceptIntent } from "../src/lib/live2d/engine/bridge.ts";
import { engineSceneState, placeRoleOf } from "../src/lib/live2d/engine/scene-state.ts";
import { engineRegionState } from "../src/lib/live2d/engine/region-state.ts";
import { COAST_IDS, coastPlacements, coastPois, coastPrep, coastRegionMap, coastSheet, coastSnapshot } from "../src/lib/ui/preview/coast-fixture.ts";

// ---- Part 1: click = sentence ----

test("each kind of thing offers only the verbs that fit it, in the row's order", () => {
  assert.deepEqual(verbsFor({ kind: "person", label: "the hostess" }), ["look", "talk", "go"]);
  assert.deepEqual(verbsFor({ kind: "object", label: "the lantern" }), ["look", "take", "use"]);
  assert.deepEqual(verbsFor({ kind: "feature", label: "the hearth", shape: "hearth" }), ["look", "use"]);
  assert.deepEqual(verbsFor({ kind: "feature", label: "the cellar stairs", shape: "stairs" }), ["look", "use", "go"]);
  assert.deepEqual(verbsFor({ kind: "exit", label: "the back gate" }), ["look", "go"]);
  assert.deepEqual(verbsFor({ kind: "mark", label: "the Cairn" }), ["go"]);
  for (const kind of ["person", "object", "feature", "exit", "lead", "mark", "way"]) {
    const verbs = verbsFor({ kind, label: "x" });
    assert.deepEqual(verbs, VERBS.filter((verb) => verbs.includes(verb)), `${kind}: the row keeps look · take · use · talk · go`);
  }
  assert.equal(onlyVerb({ kind: "mark", label: "the Cairn" }), "go");
  assert.equal(onlyVerb({ kind: "object", label: "the lantern" }), null);
  assert.deepEqual(Object.keys(VERB_WORDS.ru), Object.keys(VERB_WORDS.en));
});

test("thing + verb → the sentence in the campaign's language; talk waits for the player's words", () => {
  const hostess = { kind: "person", label: "the hostess", intent: "I approach the hostess." };
  assert.deepEqual(intentSentence(hostess, "talk", "en"), { text: "I talk to the hostess: ", half: true });
  assert.deepEqual(intentSentence(hostess, "go", "en"), { text: "I approach the hostess.", half: false }, "go keeps the hotspot's own legal words");
  assert.deepEqual(intentSentence({ kind: "object", label: "the lantern" }, "take", "en"), { text: "I take the lantern.", half: false });
  assert.deepEqual(intentSentence({ kind: "object", label: "the lantern." }, "use", "en"), { text: "I use the lantern.", half: false }, "no doubled full stop");
  assert.deepEqual(intentSentence({ kind: "mark", label: "the Cairn", intent: "We go to the Cairn." }, "go", "en"), { text: "We go to the Cairn.", half: false });
  assert.equal(intentSentence({ kind: "mark", label: "the Cairn" }, "go", "en").text, "We go to the Cairn.");
  assert.equal(intentSentence({ kind: "object", label: "the chest", intent: "I examine the chest." }, "look", "en").text, "I examine the chest.");
  assert.equal(intentSentence({ kind: "person", label: "the hostess", intent: "I approach the hostess." }, "look", "en").text, "I look at the hostess.");
  // Russian: no declined name (the label stays as written)
  assert.deepEqual(intentSentence({ kind: "person", label: "хозяйка" }, "talk", "ru"), { text: "Хозяйка, — говорю я. — ", half: true });
  assert.equal(intentSentence({ kind: "object", label: "фонарь" }, "take", "ru").text, "Беру: фонарь.");
  assert.equal(intentSentence({ kind: "object", label: "фонарь" }, "use", "ru").text, "Использую: фонарь.");
  assert.equal(intentSentence({ kind: "person", label: "хозяйка" }, "look", "ru").text, "Осматриваю: хозяйка.");
  assert.equal(intentSentence({ kind: "mark", label: "Курган" }, "go", "ru").text, "Идём в Курган.");
  assert.equal(intentSentence({ kind: "feature", label: "лестница" }, "go", "ru").text, "Иду: лестница.");
});

test("a click on the surface finds its thing only through the state's own legal intents (the bridge's rule)", () => {
  const snapshot = coastSnapshot("en");
  const board = { regionMaps: [coastRegionMap("en")] };
  const scene = engineSceneState({ snapshot, locationId: COAST_IDS.gullhaven, sheet: coastSheet("gullhaven", "en"), pois: coastPois("gullhaven", "en"),
    role: placeRoleOf(board, COAST_IDS.gullhaven), language: "en" });
  const stall = scene.hotspots.find((row) => row.key === "fish-stall");
  assert.equal(acceptIntent(scene, { key: scene.key, text: stall.intent }), stall.intent);
  const thing = thingOfIntent(scene, stall.intent);
  assert.deepEqual(thing, { kind: "object", label: "Fish stall", shape: "counter", intent: "I examine Fish stall." });
  assert.equal(intentSentence(thing, "take", "en").text, "I take Fish stall.");
  const gate = scene.hotspots.find((row) => row.key === "sea-gate");
  assert.equal(thingOfIntent(scene, gate.intent).kind, "exit");
  assert.equal(thingOfIntent(scene, "I examine something invented."), null);
  const region = engineRegionState({ snapshot, placements: coastPlacements(), prep: coastPrep("en"), scale: "region", anchorId: COAST_IDS.anchor, language: "en" });
  const mark = region.marks.find((row) => row.locationId === COAST_IDS.hollow);
  const markThing = thingOfIntent(region, mark.intent);
  assert.equal(markThing.kind, "mark");
  assert.equal(intentSentence(markThing, onlyVerb(markThing), "en").text, "We go to Brine Hollow.");
});
