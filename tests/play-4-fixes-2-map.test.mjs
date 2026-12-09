// PLAY_4_FIXES_2 Part 1 item 5 (docs/stages/PLAY_4_FIXES_2.md): the map's people and the Place line, from PLAYTEST_MODEL_1's
// turns 5 and 11–16 (synthetic, the DM's lists word for word): Nell, Pell and the poleman in the story and off the map's
// list; the moored lighter tagged «moving»; the lighter and the Office window at 110 ft NW, then 100 ft N, then 110 ft NW
// again while nobody moved; the Place line one turn behind the walk to the Office steps.
import test from "node:test";
import assert from "node:assert/strict";
import { inSightOf, narrationMoves, parseInSight, settleInSight, sightLine } from "../src/lib/gameplay/things-in-sight.ts";
import { withThingsInSight } from "../src/lib/live2d-gl/sight-things.ts";

const PEOPLE = [{ id: "nell", name: "Nell Ashby", present: true, party: false }, { id: "pell", name: "Osric Pell", present: false, party: false },
  { id: "dunne", name: "Dunne Harrow", present: true, party: true }, { id: "poleman", name: "The poleman of the unlit lighter", present: true, party: false }];
const TURN_11 = [{ kind: "boat", name: "The unlit loaded lighter at the Office steps", bearing: { feet: 100, direction: "n" } },
  { kind: "light", name: "Lit Office window", bearing: { feet: 100, direction: "n" } }, { kind: "light", name: "Hesketts' lamp", bearing: { feet: 60, direction: "w" } }];
const TURN_10 = [{ kind: "boat", name: "Unlit lighter at the Office steps, stern board bare", bearing: { feet: 110, direction: "nw" } },
  { kind: "light", name: "The Office window, lit", bearing: { feet: 110, direction: "nw" } }, { kind: "light", name: "Hesketts' lamp", bearing: { feet: 70, direction: "w" } }];
const settle = (over) => settleInSight({ said: [], last: [], narration: "", people: PEOPLE, partyMoved: false, ...over });

test("item 5, turn 5: a person the DM names in the scene is in sight — Nell (present) beside the party; Pell (not here) and a name in speech are not", () => {
  const narration = `The boy stops coiling. "Nell," he says. "Nell Ashby." He jerks his chin at the lit boat behind him. "Pell always shuts at dark." Behind her, Dunne has not moved from the gunwale.`;
  const turn5 = [{ kind: "boat", name: "The Hesketts' lighter, green-painted stern, lamp lit", bearing: { feet: 10, direction: "w" } },
    { kind: "boat", name: "The Patient Ann, low and still at her mooring", bearing: { feet: 60, direction: "e" } }];
  const { things } = settle({ said: turn5, narration });
  assert.deepEqual(things.map(sightLine), ["The Hesketts' lighter, green-painted stern, lamp lit (boat, w 10 ft)", "The Patient Ann, low and still at her mooring (boat, e 60 ft)",
    "Dunne Harrow (person, in the scene, by the party)"]);
  // Nell is named only inside speech here («"Nell," he says»): «the boy» is the narration's word for him.
  const told = settle({ said: turn5, narration: `${narration} Nell goes back to coiling.` });
  assert.ok(told.things.some((thing) => thing.entityId === "nell" && "near" in thing.bearing));
  assert.ok(!told.things.some((thing) => thing.entityId === "pell"), "Pell, not present, named in speech, is not in sight");
  // Not marked present (a move cleared the scene), named in the story now: in sight; named in a memory: not.
  assert.ok(settle({ narration: "Pell comes out onto the top step with a lamp." }).things.some((thing) => thing.entityId === "pell"));
  assert.ok(!settle({ narration: "Pell had said the seniors come at the ninth hour." }).things.some((thing) => thing.entityId === "pell"));
  assert.equal(settleInSight({ said: undefined, last: [], narration: "Rain on the water.", people: PEOPLE, partyMoved: false }).things, null, "no list, nobody named: no list");
  // A descriptive record is named by its head: «the poleman».
  assert.ok(settle({ narration: "The poleman comes back down the steps." }).things.some((thing) => thing.entityId === "poleman"));
  // Stored and read back: the server's own marks survive; the DM's tool input never takes «near».
  const back = inSightOf(JSON.parse(JSON.stringify(told.things)));
  assert.equal(back.find((thing) => thing.entityId === "nell").bearing.near, true);
  assert.equal(parseInSight([{ name: "Someone", kind: "person", bearing: { near: true } }]).things.length, 0);
});

test("item 5: a person on record the DM lists in sight stays, bound to the record, at the DM's bearing — and keeps it while nobody moves", () => {
  const listed = parseInSight([{ name: "Nell Ashby", kind: "person", bearing: "w 60" }, { name: "Osric Pell", kind: "object", bearing: "n 10" }],
    new Set(["nell ashby", "osric pell"]), { people: new Map([["nell ashby", "nell"], ["osric pell", "pell"]]) });
  assert.deepEqual(listed.things, [{ name: "Nell Ashby", kind: "person", bearing: { direction: "w", feet: 60 }, entityId: "nell" }]);
  assert.match(listed.dropped[0].reason, /a record listed in sight is a person/);
  // The next turn names him again with no list entry: his last bearing.
  const next = settle({ last: listed.things, narration: "Nell watches the steps." });
  assert.deepEqual(next.things.find((thing) => thing.entityId === "nell").bearing, { direction: "w", feet: 60 });
});

test("item 5, turns 11–13: `moving` only for what the story says goes; a moored lighter that «shifts on the current» does not", () => {
  const turn13 = "The boat shifts on the current, and the board turns a little further into shadow. The poleman comes back down the steps for the next sack.";
  const said = [{ kind: "boat", name: "Unlit lighter at the Office steps, stern uncovered", moving: true, bearing: { feet: 110, direction: "nw" } },
    { kind: "person", name: "The poleman climbing the Office steps with a sack", moving: true, bearing: { feet: 100, direction: "nw" } }];
  const { things, notes } = settle({ said, narration: turn13 });
  assert.equal(things[0].moving, undefined, "the moored lighter is not moving");
  assert.equal(things[1].moving, true, "a person's going is the DM's word");
  assert.match(notes[0], /not moving — the story does not say it goes/);
  assert.ok(narrationMoves("At dawn the lighter casts off and poles away downriver.", { name: "The black lighter «Ellen Fenn»", kind: "boat" }));
  assert.ok(narrationMoves("A cart comes up the road from the pit.", { name: "Ore cart", kind: "cart" }));
  assert.ok(!narrationMoves("The mist lies on the water.", { name: "Mist over the river", kind: "object" }));
  assert.ok(!narrationMoves(`"The lighter moves at dawn," Nell says.`, { name: "The lighter", kind: "boat" }), "speech is not the story");
});

test("item 5, turns 10–12: the bearing of a thing that did not move does not change — unless the party moved", () => {
  // Turn 11 gave 100 ft N where turn 10 had 110 ft NW (and the lamp 60 W for 70 W); nobody moved: the last bearings stay.
  const kept = settle({ said: TURN_11, last: TURN_10 });
  assert.deepEqual(kept.things.map(sightLine), ["The unlit loaded lighter at the Office steps (boat, nw 110 ft)", "Lit Office window (light, nw 110 ft)", "Hesketts' lamp (light, w 70 ft)"]);
  assert.match(kept.notes.join(" | "), /kept at nw 110 ft — nothing moved \(you gave n 100 ft\)/);
  // move_party (turn 15, to the Office Steps): the DM's bearings are the new place's.
  assert.deepEqual(settle({ said: TURN_11, last: TURN_10, partyMoved: true }).things.map((thing) => thing.bearing), TURN_11.map((thing) => thing.bearing));
  // The hero walked within the place: every unmoved thing shifted alike (here 40 ft east) — taken as said.
  const walkedBefore = [{ kind: "boat", name: "Lighter", bearing: { feet: 100, direction: "w" } }, { kind: "light", name: "Lamp", bearing: { feet: 60, direction: "w" } }];
  const walkedNow = [{ kind: "boat", name: "Lighter", bearing: { feet: 140, direction: "w" } }, { kind: "light", name: "Lamp", bearing: { feet: 100, direction: "w" } }];
  assert.deepEqual(settle({ said: walkedNow, last: walkedBefore }).things.map((thing) => thing.bearing.feet), [140, 100]);
  // A thing the DM marks moving (and the story moves) takes its new bearing.
  const going = settle({ said: [{ ...TURN_11[0], moving: true }], last: TURN_10, narration: "The lighter poles away from the steps." });
  assert.deepEqual(going.things[0].bearing, { direction: "n", feet: 100 });
  // In a fight the grid rules.
  assert.deepEqual(settle({ said: TURN_11, last: TURN_10, fight: true }).things[0].bearing, { direction: "n", feet: 100 });
});

test("item 5: the map from above draws a person beside the party, never twice where their disc already stands", () => {
  const place = { key: "p", state: { grid: { cols: 12, rows: 12 }, theme: { difficult: null }, features: [] },
    tokens: [{ ref: "hero", entityId: "hero", name: "Wenna", initials: "W", side: "party", hero: true, x: 6, y: 10, point: { x: 0, y: 0 }, hotspot: null, portrait: null, placedBy: "free" },
      { ref: "dunne", entityId: "dunne", name: "Dunne", initials: "D", side: "party", hero: false, x: 7, y: 10, point: { x: 0, y: 0 }, hotspot: null, portrait: null, placedBy: "free" }] };
  const drawn = withThingsInSight(place, [{ name: "Nell Ashby", kind: "person", bearing: { near: true }, entityId: "nell" }, { name: "Dunne Harrow", kind: "person", bearing: { near: true }, entityId: "dunne" }]);
  assert.equal(drawn.things.length, 1);
  assert.equal(drawn.things[0].name, "Nell Ashby");
  assert.ok(Math.max(Math.abs(drawn.things[0].x - 6), Math.abs(drawn.things[0].y - 10)) <= 1, "beside the hero");
});

test("item 5 in the DM loop: the Place line follows move_party; a person named in the scene joins the turn's list; a record listed is marked present", async () => {
  const { loopCampaign } = await import("./dm-loop-fixture.mjs");
  const c = await loopCampaign({ language: "en" });
  try {
    const FINISH = (inSight) => ({ name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false, ...(inSight ? { inSight } : {}) } });
    const first = await c.turn("I look along the wharf.", [{ text: "Nell coils a rope by the bollard. The lighter lies still. ", toolCalls: [
      { name: "upsert_character", arguments: { name: "Nell Ashby", kind: "npc", present: true } },
      { name: "upsert_character", arguments: { name: "Osric Pell", kind: "npc" } },
      { name: "upsert_place", arguments: { name: "Berth Eleven", description: "The main wharf's eleventh berth.", status: "visited", localKey: "berth" } },
      { name: "move_party", arguments: { placeRef: "berth", minutes: 1 } },
      FINISH([{ name: "The unlit lighter", kind: "boat", bearing: "nw 110", moving: false }, { name: "Osric Pell", kind: "person", bearing: "n 100", moving: false }])] }]);
    assert.equal(first.result.status, "committed", JSON.stringify(c.errors));
    let row = await c.row(first.input.operationId);
    const listed = row.checkpoint.dmLoop.meta.inSight;
    assert.deepEqual(listed.map((thing) => thing.name), ["The unlit lighter", "Osric Pell", "Nell Ashby"]);
    assert.deepEqual(listed[2].bearing, { near: true });
    let state = await c.state();
    const pell = state.entities.find((r) => r.name === "Osric Pell");
    assert.ok(state.runtime.configuration.presentEntityIds.includes(pell.id), "a record listed in sight is present");
    // Turn 15: the walk to the Office steps — move_party moves the Place line with the party.
    const walk = await c.turn("I keep low along the edge to the Office steps.", [{ text: "Wenna reaches the steps. The lighter is close below. ", toolCalls: [
      { name: "upsert_place", arguments: { name: "The Office Steps", description: "Stone steps up to the Staithe Office.", status: "visited", localKey: "steps" } },
      { name: "move_party", arguments: { placeRef: "steps", minutes: 3 } },
      FINISH([{ name: "The unlit lighter", kind: "boat", bearing: "w 5", moving: false }])] }]);
    assert.equal(walk.result.status, "committed", JSON.stringify(c.errors));
    state = await c.state();
    const steps = state.locations.find((place) => place.name === "The Office Steps");
    assert.equal(state.publicState.current_location_id, steps.id, "the Place line reads the Office Steps");
    row = await c.row(walk.input.operationId);
    assert.deepEqual(row.checkpoint.dmLoop.meta.inSight[0].bearing, { direction: "w", feet: 5 }, "a move: the new place's bearing stands");
    // Nobody moves: the DM's jittered bearing goes back to the last one.
    const still = await c.turn("I wait.", [{ text: "Nothing stirs below the steps. ", toolCalls: [FINISH([{ name: "The unlit lighter", kind: "boat", bearing: "sw 10", moving: false }])] }]);
    row = await c.row(still.input.operationId);
    assert.deepEqual(row.checkpoint.dmLoop.meta.inSight[0].bearing, { direction: "w", feet: 5 });
  } finally { await c.f.db.close(); }
});
