// One disposable campaign, scripted DM. Exercise the actual turn store, dungeon projection,
// journal selectors and character models together. Frames represent unpainted public visits.
import test from "node:test";
import assert from "node:assert/strict";
import { chaosParty } from "./merge-round-4-fixture.mjs";
import { LEVEL1_PLAN, LEVEL1_ADIT } from "../src/lib/live2d/dungeon/mine-fixture.ts";
import { baseOf, parseDungeonRecords } from "../src/lib/live2d/dungeon/records.ts";
import { dungeonLevelsView } from "../src/lib/live2d/dungeon/view.ts";
import { journalTurns, newObservations, previousVisit, rememberFrame } from "../src/lib/ui/scene-memory.ts";

const call = (name, args) => ({ name, arguments: args });
const move = (placeRef) => call("move_party", { placeRef, minutes: 3 });
const enter = call("dungeon", { action: "enter", cell: [4, 15] });
const torch = "Waxed torch";
const light = (carriedBy) => ({ name: torch, carriedBy, kind: "light", bearing: "n 5" });
const warden = { name: "Marta", kind: "person", bearing: "ne 10" };
const newSign = { name: "Blue ribbon", kind: "object", bearing: "e 10" };
const privateMeaning = "Orla took the torch. I should ask her about the midnight oath.";
const witness = (actorRef, meaning = privateMeaning) =>
  call("note_character", { actorRef, episodes: [{ via: "seen", meaning }] });
const passTorch = (from, to) => [
  call("item", { action: "transfer", itemRef: torch, ownerRef: to, quantity: 1 }),
  call("dungeon", { action: "light", actorRef: from, lit: false }),
  call("dungeon", { action: "light", actorRef: to, kind: "torch", lit: true }),
];

test("Play 7 · back at the gate keeps the torch, the witness and the two visits distinct after load", async () => {
  const c = await chaosParty({ dmOptions: { company: true } });
  const { f, cid } = c;
  try {
    const surface = (await c.state()).publicState.current_location_id;
    const dungeon = async () => baseOf(parseDungeonRecords((await f.one(
      "select public.rpg_dungeon($1,$2,'read','{}'::jsonb) result", [c.owner, cid])).result));
    const read = async () => {
      const snapshot = await f.saves(cid, "campaign");
      const play = await f.runtime(cid, "play");
      const place = snapshot.publicState.current_location_id;
      const maps = dungeonLevelsView(await dungeon(), place, "en");
      assert.doesNotMatch(JSON.stringify({ snapshot, play, maps }), /midnight oath/);
      const items = snapshot.items.filter((row) => row.name === torch);
      assert.equal(items.length, 1);
      assert.equal(items[0].quantity, 1);
      return { place, maps, owner: items[0].owner_entity_id, story: journalTurns(play.turns) };
    };
    let frames = [];
    const run = async (input, text, inSight, ...tools) => {
      const finish = call("finish_turn", { sceneKinds: ["exploration"], playerMoment: false, spotlight: [], inSight: inSight.map((s) => ({ ...s, moving: false })) });
      const turn = await c.turn(input, [{ text, toolCalls: [...tools, finish] }], { deps: { dungeon }, autoContinue: false });
      const { receipts } = (await c.row(turn.input.operationId)).checkpoint.dmLoop;
      const refused = receipts.filter((r) => !r.result.ok);
      assert.equal(turn.result.status, "committed", JSON.stringify([c.errors, refused.map((r) => r.result.reason)]));
      if (tools.some((t) => t.name === "note_character" && t.arguments.actorRef === "Nia")) {
        assert.deepEqual(refused.map((r) => r.call.arguments.actorRef), ["Nia"]);
        assert.match(refused[0].result.reason, /not present/);
      } else assert.deepEqual(refused.map((r) => r.result.reason), []);
      const view = await read();
      const latest = view.story[0];
      assert.equal(latest.narration, text);
      frames = rememberFrame(frames, { id: latest.id, place: view.place, picture: null, title: "", party: [] });
      return view;
    };
    const assertCarrier = ({ maps, owner, story }, id) => {
      const { party, lamps, people } = maps.here;
      const bearer = party.find((p) => p.ref === id);
      assert.equal(owner, id);
      assert.deepEqual(party.filter((p) => p.light).map((p) => [p.ref, p.light]), [[id, "torch"]]);
      assert.deepEqual(lamps.filter((l) => l.carried).map((l) => [l.x, l.y]), [[bearer.x, bearer.y]]);
      assert.equal(story[0].inSight.find((s) => s.kind === "light").carriedBy, bearer.name);
      assert.deepEqual(people.map((p) => p.name), ["Marta"]);
    };
    const first = await run("I take my torch below.", "Marta waits by the gate. Ivo Starke holds the waxed torch.",
      [light("Ivo Starke"), warden],
      call("upsert_place", { localKey: "mine", name: "Upper Drift", status: "visited", parentRef: surface }),
      call("upsert_place", { localKey: "deep", name: "Deep Workings", status: "rumored", parentRef: "mine" }),
      call("dungeon", { ...LEVEL1_PLAN, levelRef: "mine", exits: [
        { ...LEVEL1_PLAN.exits[0], toRef: surface }, { ...LEVEL1_PLAN.exits[1], toRef: "deep" },
      ] }),
      call("dungeon", { ...LEVEL1_ADIT, levelRef: "mine", contents: [
        ...LEVEL1_ADIT.contents,
        { key: "keeper", name: "Marta", kind: "person", cell: [6, 13], placed: true },
        { key: "ribbon", name: newSign.name, kind: "thing", cell: [6, 15], placed: false },
      ] }),
      move("mine"), enter,
      call("upsert_character", { localKey: "marta", kind: "npc", name: "Marta", present: true }),
      call("upsert_character", { localKey: "nia", kind: "npc", name: "Nia", present: false }),
      call("item", { action: "create", localKey: "flame", name: torch, ownerRef: c.hero, quantity: 1, category: "misc" }));
    assertCarrier(first, c.hero);
    const handed = await run("I give Orla the torch.", "Marta watches Orla Venn take the waxed torch from Ivo Starke.",
      [light("Orla Venn"), warden],
      ...passTorch(c.hero, c.orla),
      witness("Marta"), witness("Nia"));
    assertCarrier(handed, c.orla);
    const past = handed.story[0];
    const marta = (await c.named("Marta")).id, nia = (await c.named("Nia")).id;
    assert.equal(past.inSight.find((s) => s.name === "Marta").entityId, marta);
    assert.ok(!past.inSight.some((s) => s.name === "Nia"));
    assert.ok(!handed.maps.here.things.some((s) => s.name === newSign.name));
    const episodes = async (id) => JSON.parse((await c.state()).dmState.npc["character_" + id] ?? "{}").episodes ?? [];
    const memory = await episodes(marta);
    assert.deepEqual(memory.map((e) => [e.via, e.meaning, e.evidence.id]), [["seen", privateMeaning, past.narrationSceneId]]);
    assert.deepEqual(await episodes(nia), []);

    const away = await run("We step outside.", "Daylight spills across the path.", [], move(surface));
    assert.equal(away.place, surface);
    assert.equal(away.maps.here, null);
    const remembered = away.maps.levels.find((row) => row.locationId === first.place).view;
    assert.equal(remembered.fog, handed.maps.here.fog.replaceAll("2", "1"));
    assert.deepEqual([remembered.party, remembered.people, remembered.lamps], [[], [], []]);
    const back = await run("We return to the gate.", "Marta points to a blue ribbon in the light of Orla Venn's torch.",
      [light("Orla Venn"), warden, newSign], move(first.place), enter,
      call("upsert_character", { ref: marta, present: true }),
      call("dungeon", { action: "place", content: "ribbon", placed: true }));
    assertCarrier(back, c.orla);
    assert.ok(back.maps.here.things.some((s) => s.name === newSign.name && s.seen));
    const then = previousVisit(back.story, frames, back.story[0].id);
    assert.deepEqual(then, past);
    assert.deepEqual(newObservations(back.story[0], then), [newSign.name]);
    assert.doesNotMatch(JSON.stringify(then), /ribbon/i);

    const { saveId } = await f.saves(cid, "create", await f.command(cid, { kind: "manual", name: "Gate" }));
    // Change both the physical record and the private witness account on the abandoned branch.
    const reversed = await run("I take my torch back.", "Marta watches Ivo Starke take back the waxed torch.",
      [light("Ivo Starke"), warden], ...passTorch(c.orla, c.hero), witness("Marta", "Ivo has the torch again."));
    assertCarrier(reversed, c.hero);
    assert.equal((await episodes(marta)).length, 2);
    await run("We leave once more.", "The gate vanishes behind you.", [], move(surface));
    await f.saves(cid, "load", await f.command(cid, { saveId, label: "At the gate", recovery: false }));
    const restored = await read();
    assertCarrier(restored, c.orla);
    assert.deepEqual(restored.maps, back.maps);
    assert.deepEqual(restored.story.slice(0, 4).map((t) => [t.narration, t.inSight]),
      back.story.slice(0, 4).map((t) => [t.narration, t.inSight]));
    assert.deepEqual(await episodes(marta), memory);
    assert.equal(memory[0].evidence.id, restored.story[2].narrationSceneId);
    assert.deepEqual(await episodes(nia), []);
  } finally { await f.db.close(); }
});
