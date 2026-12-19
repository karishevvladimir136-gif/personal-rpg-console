// Independent English exercise. Play the same station as a mystery (full DM)
// and a salvage expedition (compact DM). Calls, statements and elapsed game
// time are scripted. Both readers inspect each actual save without dialogue.
import assert from "node:assert/strict";
import { loopCampaign } from "../../tests/dm-loop-fixture.mjs";
import { buildDmLoopContext } from "../../src/lib/gameplay/dm-loop/context.ts";
import { personalMatch } from "../../src/lib/gameplay/dm-loop/speaker-view.ts";
import { parsePlan } from "../../src/lib/gameplay/dm-loop/plans.ts";

const call = (name, args) => ({ name, arguments: args });
const finish = call("finish_turn", { sceneKinds: ["exploration"], playerMoment: false, spotlight: [] });
const present = (ref, yes) => call("upsert_character", { ref, present: yes });
const move = placeRef => call("move_party", { placeRef, minutes: 3 });
const watch = minutes => call("advance_time", { minutes, reason: "Survey" });
const tags = ["azimuth", "range", "phase", "orbit", "mass"];
const output = [];
for (const compactSingle of [false, true]) {
  const mission = compactSingle ? "Find salvage from a missing ice tug." : "Investigate the false log entry at the beacon.";
  const clue = compactSingle ? "It came from the last ice tug" : "I found it under the false log";
  const sign = compactSingle ? "Green foil blankets line the airlock." : "Two paper seals cover the log drawer.";
  const total = process.argv.includes("--quick") ? 16 : 100;
  const example = { world: { title: "Western Belt", premise: "A way station in orbit around a blue moon." },
    name: "Lea", description: "I fly small craft.", caps: [], limits: [], item: null, npc: "Nell", adventure: mission,
    location: "Dock Seven", situation: "The watch changes.", narration: "An empty cradle turns below the bay." };
  const c = await loopCampaign({ example, startMinutes: 60 });
  const { f, cid } = c;
  try {
    const first = (await c.deps(null)).pin;
    const pin = async claim => ({ ...await first(claim), ...(compactSingle && { compactSingle: true }) });
    let n = 0;
    const play = async (input, text, ...calls) => {
      const start = c.live.length;
      const step = await c.turn(input, [{ text, toolCalls: [...calls, finish] }], { deps: { pin } });
      const row = await c.row(step.input.operationId);
      const loop = row.checkpoint.dmLoop;
      assert.equal(step.result.status, "committed", JSON.stringify([n, c.errors, step.result.failure]));
      assert.equal(!!loop.pin.compactSingle, compactSingle);
      assert.deepEqual(loop.receipts.filter(r => !r.result.ok), []);
      assert.equal(row.narration.trim(), text);
      assert.equal(c.live.slice(start).filter(e => e.type === "text").map(e => e.text).join("").trim(), text);
      if (++n % 25 === 0) console.error(compactSingle ? "Compact" : "Full", n);
      return loop.receipts;
    };
    const home = (await c.state()).publicState.current_location_id;
    await play("I take the brass token.", "A number is pressed into the brass.", present("Nell", true),
      call("upsert_character", { name: "Lake", kind: "npc", localKey: "lake", present: false }),
      call("item", { action: "create", name: "brass token", category: "misc", ownerRef: c.hero }),
      call("upsert_place", { localKey: "orbit", name: "High Orbit", status: "rumored" }));
    await play("I give Nell my brass token. “" + clue + ".”", "Nell tucks it into her cuff.",
      call("item", { action: "transfer", itemRef: "brass token", ownerRef: "Nell" }));
    await play("I ask Nell to mind the watch.", "“I'll keep an eye on it.”", call("note_character", {
      actorRef: "Nell", current: { obligation: "Watch the beacon" },
      beliefs: [{ text: "The brass token may be a decoy.", via: "inferred", confidence: "tentative" }],
      relationships: [{ actorRef: c.hero, trust: "guarded", affection: "open", respect: "high" }],
    }), call("note_world", { kind: "fact", key: "plan_watch", operation: "set", actorRef: "Nell", value: "Finish night shift",
      dueInMinutes: 13, consequence: "Nell finishes the shift", returnSign: sign }));
    await play("I leave for high orbit.", "The chamber falls away.", present("Nell", false), move("High Orbit"));
    for (let i = 5; i < total; i++) {
      const tag = tags[i % tags.length];
      if (i % 10 === 0) {
        await play("I note reading " + i + " without buying the data.", "A red warning blinks over the readout.", watch(1));
      } else {
        await play("I watch for 2 minutes at marker " + i + ".", "The " + tag + " is steady at marker " + i + ".", watch(2));
      }
    }
    const arrival = await play("I return to Dock Seven.", "A lock cycles open.", move(home), present("Nell", true), present("Lake", true));
    assert.deepEqual(arrival[0].result.value.localTraces, [{ key: "plan_watch", sign }]);
    const { saveId } = await f.saves(cid, "create", await f.command(cid, { kind: "manual", name: "Return" }));
    await f.saves(cid, "load", await f.command(cid, { saveId, label: "Restored", recovery: false }));
    const s = await c.state();
    assert.equal(n, total);
    assert.equal(s.runtime.world_minutes, 66 + (total - 5) * 2 - Math.floor((total - 1) / 10));
    assert.equal(parsePlan("plan_watch", s.dmState.fact.plan_watch).status, "done");
    assert.deepEqual(s.items.filter(i => i.name === "brass token").map(i => i.owner_entity_id), [c.npc]);
    const card = JSON.parse(s.dmState.npc["character_" + c.npc]);
    assert.equal(card.current.obligation, "Watch the beacon");
    assert.equal(card.relationships[0].trust, "guarded");
    const match = personalMatch(card, "brass token");
    assert.equal(match.episode.via, "heard");
    assert.equal(match.belief.confidence, "tentative");
    assert.ok(match.episode.meaning.includes(clue));
    const source = (await f.one("select public.rpg_dossier($1,$2,'source','{}'::jsonb,null) r", [c.owner, cid])).r;
    for (const reader of [true, false]) for (const who of ["Nell", "Lake"]) {
      const input = await c.input(who + ", what do you know about the brass token?");
      const system = buildDmLoopContext(source, input, { compactSingle: reader }).system;
      const stripped = system.filter(b => !b.story).map(b => b.text).join(" ");
      assert.equal(stripped.includes(clue), who === "Nell");
      assert.ok(stripped.includes(sign));
      if (who === "Lake") assert.ok(!stripped.includes("may be a decoy"));
    }
    output.push({ mission, compactSingle, decisions: n, minute: s.runtime.world_minutes, returnSign: sign,
      noDialogue: { full: "witness only", compact: "witness only" } });
  } finally { await f.db.close(); }
}
console.log(JSON.stringify({ mode: "scripted", output }, null, 2));
