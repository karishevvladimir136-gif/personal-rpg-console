// Upgrade a real pre-Second-shift save. Both strategies run both declared intentions.
// The provider decisions and prose are scripted. This checks tool availability, execution
// and public state across the fork, not a live model's interpretation of the sentence.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { setup } from "./universal-bootstrap-fixture.mjs";
import { attachLoop } from "./dm-loop-fixture.mjs";
import { chaosParty } from "./merge-round-4-fixture.mjs";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
import { runTwoPassTurn } from "../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { playerCharacterIds } from "../src/lib/gameplay/dm-loop/company.ts";
import { LEVEL1_PLAN, LEVEL1_ADIT } from "../src/lib/live2d/dungeon/mine-fixture.ts";
import { parseDungeonRecords, baseOf } from "../src/lib/live2d/dungeon/records.ts";
import { dungeonLevelsView } from "../src/lib/live2d/dungeon/view.ts";
import { projectAtlas } from "../src/lib/map/atlas-view.ts";

const call = (name, args) => ({ name, arguments: args });
const finish = call("finish_turn", { sceneKinds: ["exploration"], spotlight: [], playerMoment: false });
const place = (localKey, name, description, status, parentRef) =>
  call("upsert_place", { localKey, name, description, status, ...(parentRef ? { parentRef } : {}) });
const move = (placeRef, minutes) => call("move_party", { placeRef, minutes });
const floor = "Upper Drift";
const crate = "Sealed indigo crate", watch = "Stand the quay watch";
const privateMarker = "PRIVATE_QUAY_TIDE_MARK";

async function accepted(c, played) {
  assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
  const stored = await c.row(played.input.operationId);
  assert.equal(stored.narration, played.result.narration);
  const { receipts } = stored.checkpoint.dmLoop;
  assert.deepEqual(receipts.filter((r) => !r.result.ok).map((r) => [r.call.name, r.result.reason]), []);
  return receipts;
}

async function setUpQuay(c) {
  const here = (await c.state()).publicState.current_location_id;
  const start = await c.turn("We take the quay watch together.", [{
    text: "The sealed indigo crate is still on the quay. The path up to the mine is clear.",
    toolCalls: [
      place("pier", "East Quay", "A bell, a cargo scale and a clear road to the mine.", "visited", here),
      move("pier", 5),
      place("mine", "Hill Mine", "An open entrance eight minutes up the clear road.", "known", "pier"),
      call("quest", { action: "create", title: watch, description: "Keep the cargo sealed until the next bell." }),
      call("item", { action: "create", localKey: "crate", name: crate, ownerRef: "here", category: "misc",
        description: "The seal is unbroken.", quantity: 1 }),
      call("note_world", { kind: "fact", key: "tide_mark", operation: "set", value: privateMarker }),
      finish,
    ],
  }]);
  await accepted(c, start);
  const state = await c.state();
  const quay = state.locations.find((row) => row.name === "East Quay").id;
  const mine = state.locations.find((row) => row.name === "Hill Mine").id;
  return { quay, mine };
}

function script(mine, descend) {
  const tools = [move(mine, 8)];
  if (descend) tools.push(
    place("drift", floor, "First floor inside Hill Mine.", "visited", mine),
    place("deep", "Lower Workings", "Far below the upper level.", "rumored", "drift"),
    call("dungeon", { ...LEVEL1_PLAN, name: floor, levelRef: "drift", exits: [
      { ...LEVEL1_PLAN.exits[0], toRef: mine }, { ...LEVEL1_PLAN.exits[1], toRef: "deep" },
    ] }),
    call("dungeon", { ...LEVEL1_ADIT, levelRef: "drift" }),
    move("drift", 3),
    call("dungeon", { action: "enter", cell: [4, 15] }),
  );
  tools.push(finish);
  return {
    input: descend ? "I go to the mine and descend." : "I go to the mine.",
    text: descend ? "On the first floor, a frayed rope hangs from the winch." : "The clear road ends at the mine entrance. Steps lead down.",
    tools,
  };
}

test("Play 7 · the quay save branches at the entrance and preserves a two-player company", async (t) => {
  const f = await setup(undefined, "en", 122);
  try {
    await f.create();
    await f.startOpening();
    const c = await chaosParty({ campaign: await attachLoop(f), dmOptions: { company: true } });
    const { quay, mine } = await setUpQuay(c);
    const map = async (action = "read", payload = {}) => (await f.one(
      "select public.rpg_map_layout($1,$2,$3,$4::jsonb,$5::jsonb) result",
      [f.owner, f.cid, action, JSON.stringify(payload), JSON.stringify(await f.fence(f.cid))])).result;
    await map("save", { requestId: randomUUID(), locationId: quay, expectedRevision: null,
      level: "world", parentLocationId: null, x: 0.21, y: 0.62 });
    const dungeon = async () => baseOf(parseDungeonRecords((await f.one(
      "select public.rpg_dungeon($1,$2,'read','{}'::jsonb) result", [f.owner, f.cid])).result));
    const view = async () => {
      const snapshot = await f.saves(c.cid, "campaign");
      const play = await f.runtime(c.cid, "play");
      const here = snapshot.publicState.current_location_id;
      const atlas = projectAtlas(snapshot, (await map()).placements);
      const pins = atlas.placements.map(({ location_id, level, parent_location_id, x, y }) =>
        ({ id: location_id, level, parent: parent_location_id, x, y })).sort((a, b) => a.id.localeCompare(b.id));
      const levels = dungeonLevelsView(await dungeon(), here, "en");
      const party = playerCharacterIds(snapshot.entities, play.configuration.controlledEntityIds);
      const goods = snapshot.items.filter((row) => row.name === crate);
      const job = snapshot.quests.find((row) => row.title === watch);
      assert.equal(goods.length, 1);
      const pile = snapshot.storages.find((row) => row.id === goods[0].storage_id);
      assert.deepEqual([goods[0].owner_entity_id, goods[0].quantity, pile.kind, pile.detail.locationId], [null, 1, "place", quay]);
      assert.deepEqual([...party].sort(), [c.hero, c.orla].sort());
      assert.ok(party.every((id) => play.configuration.presentEntityIds.includes(id)));
      assert.equal(job.status, "open");
      assert.doesNotMatch(JSON.stringify({ snapshot, levels, play }), new RegExp(privateMarker));
      return {
        here, clock: play.worldMinutes, path: atlas.currentPath, pins, levels,
        cargo: { id: goods[0].id, name: goods[0].name, description: goods[0].description, storage: pile.id },
        watch: { id: job.id, title: job.title, description: job.description, status: job.status },
        heroes: snapshot.entities.filter((row) => party.includes(row.id))
          .map(({ id, name, hp, max_hp, resources }) => ({ id, name, hp, max_hp, resources })).sort((a, b) => a.id.localeCompare(b.id)),
      };
    };
    const anchor = await view();
    assert.equal(anchor.here, quay);
    assert.equal(anchor.path.worldId, quay);
    assert.equal(anchor.levels.levels.length, 0);
    await f.saves(c.cid, "policy", await f.command(c.cid, { policy: { autosave: "turn", retention: 15, loadMode: "unrestricted" } }));
    const { saveId } = await f.saves(c.cid, "create", await f.command(c.cid, { kind: "manual", name: "Before the bell" }));
    const restore = async (id) => f.saves(c.cid, "load", await f.command(c.cid, { saveId: id, label: "Quay trial", recovery: false }));
    assert.equal(f.files[121], "202612120106_merge_round_3_claim_fence.sql");
    for (const file of f.files.slice(122)) await f.db.exec(await readFile(new URL(file, f.folder), "utf8"));

    // Reconnect after upgrade so all new turns use the current receipt protocol.
    const game = await attachLoop(f);
    for (const split of [false, true]) for (const descend of [false, true]) {
      const { input, text, tools } = script(mine, descend);
      await t.test((split ? "split" : "single") + " · " + input, async () => {
        await restore(saveId);
        assert.deepEqual(await view(), anchor);
        assert.equal((await c.settings.read()).options.company, true);
        const deps = { dungeon, loot: c.lootRead };
        const writer = createScriptedDmModel([{ text: text + "<ledger>Record the agreed travel.</ledger>" }]);
        const fold = call("note_world", { kind: "fact", key: "fold", operation: "set",
          value: "Ivo Starke and Orla Venn left East Quay while their watch was still unfinished. The sealed indigo crate remains there beside the cargo scale. The path up to the Hill Mine was clear and no one stopped them. They still owe the dockmaster the rest of the watch and a report on the cargo seal. " +
            (descend ? "They took the open steps down into the Upper Drift." : "They stopped at the open entrance to the mine.") });
        const keeper = createScriptedDmModel([{ toolCalls: [...tools.slice(0, -1), fold, finish] }]);
        const request = await game.input(input);
        const from = game.live.length;
        const played = split ? { input: request, result: await runTwoPassTurn(request, {
          ...await game.deps(writer, deps), bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: keeper },
        }) } : await game.turn(input, [{ text, toolCalls: tools }], { deps, input: request, autoContinue: false });
        const receipts = await accepted(game, played);
        const actor = split ? keeper : played.model;
        const listed = actor.requests[0].toolset.tools.map((tool) => tool.name);
        assert.ok(listed.includes("move_party") && listed.includes("dungeon"), JSON.stringify(listed));
        assert.equal(actor.requests.length, 1);
        if (split) assert.equal(writer.requests.length, 1);
        const guidance = JSON.stringify((split ? writer : actor).requests[0].system);
        assert.ok(guidance.includes("On a clear route"), "the writer sees the distinction between going there and descending");
        assert.equal(played.result.narration, text);
        assert.equal(game.live.slice(from).filter((event) => event.type === "text").map((event) => event.text).join("").trim(), text);
        assert.deepEqual(receipts.filter((r) => r.call.name === "dungeon").map((r) => r.call.arguments.action), descend ? ["plan", "room", "enter"] : []);
        assert.deepEqual(receipts.filter((r) => r.call.name === "move_party").map((r) => r.call.arguments.minutes), descend ? [8, 3] : [8]);
        const after = await view();
        assert.equal(after.clock, anchor.clock + (descend ? 11 : 8));
        for (const key of ["heroes", "cargo", "watch"]) assert.deepEqual(after[key], anchor[key]);
        assert.equal(after.path.worldId, quay);
        assert.equal(after.path.regionId, mine);
        assert.equal(after.path.localId, descend ? after.here : null);
        if (descend) {
          const level = after.levels.here;
          assert.equal(level.locationId, after.here);
          assert.equal(level.depth, 1);
          assert.equal(level.title, floor);
          assert.deepEqual(level.party.map((row) => row.ref).sort(), [c.hero, c.orla].sort());
          assert.ok(level.party.every((row) => row.hero), "both controlled company members are heroes on the map");
          assert.ok(level.counts.known > 0 && level.counts.known < level.fog.length);
          assert.doesNotMatch(JSON.stringify(level), /crawl-hatch|store-door|sump-door/);
        } else {
          assert.equal(after.here, mine);
          assert.deepEqual(after.levels, { here: null, levels: [] });
          assert.ok(!(await c.state()).locations.some((row) => row.name === floor));
        }
        const auto = await f.one("select id from rpg_private.save_points where campaign_id=$1 and trigger_key=$2", [c.cid, "turn:" + request.operationId]);
        assert.ok(auto?.id);
        await restore(saveId);
        assert.deepEqual(await view(), anchor);
        await restore(auto.id);
        assert.deepEqual(await view(), after);
        assert.equal((await game.row(request.operationId)).narration, text);
        const restored = await f.saves(c.cid, "campaign");
        assert.equal(restored.scenes.filter((row) => row.role === "narration" && row.body === text).length, 1);
        assert.equal(JSON.parse((await c.state()).dmState.fact.tide_mark).v, privateMarker);
        t.diagnostic("clock " + anchor.clock + " to " + after.clock + ", " + after.pins.length + " pins, " +
          (after.levels.here?.counts.known ?? 0) + " known dungeon cells");
      });
    }
  } finally { await f.db.close(); }
});
