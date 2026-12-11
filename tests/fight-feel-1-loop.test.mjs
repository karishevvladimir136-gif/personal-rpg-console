// FIGHT_FEEL_1 Parts 2–4 end to end, on disposable PGlite with a scripted DM (tests/fight-feel-1-fixture.mjs): the eight
// scripted fights on the synthetic mine and quay, the once-only refusals, the modes and the killing-blow switch, the rest
// interrupted by the band's roll. No model is called.
import test from "node:test";
import assert from "node:assert/strict";
import { FIGHTS, fightParty, runFight } from "./fight-feel-1-fixture.mjs";
import { LEVEL1_PLAN, LEVEL1_ADIT } from "../src/lib/live2d/dungeon/mine-fixture.ts";
import { parseDungeonRecords, baseOf, savePayload } from "../src/lib/live2d/dungeon/records.ts";

const fight = (name) => FIGHTS.find((row) => row.name === name);
const lines = (log, turn) => log[turn - 1].receipts.map((row) => `${row.ok ? "" : "REFUSED "}${row.dm}`).join("\n");
const players = (log, turn) => log[turn - 1].receipts.map((row) => row.player ?? "").join(" · ");

test("goblin band: the contour line, three identical foes reported, the flee at 2 HP, the surrender when caught, the loot", async () => {
  const { log, counts } = await runFight(fight("goblin band"));
  const start = lines(log, 1);
  assert.match(start, /Scavenger ×3 \[sniper \/ ambusher · a plan and a backup · goes when badly hurt\]/, "one line for three identical foes");
  assert.match(start, /Want: wants the purse — takes it and goes/);
  assert.match(start, /3 identical foes \(all artillery\)/, "the roles report");
  assert.match(start, /budget: 150 XP against 2 characters \(levels 3, 3\) — Low 300 \/ Moderate 450 \/ High 800: low; the default for a road is moderate/);
  assert.match(lines(log, 2), /Morale, Scavenger 3 \(a heavy blow, half its HP in one turn\): WIS 3 → 2 vs DC 10 — breaks for a turn: flees/);
  assert.match(players(log, 2), /Scavenger 3 breaks and runs/, "the player sees the break, not the numbers");
  assert.doesNotMatch(players(log, 2), /DC|WIS/);
  assert.match(lines(log, 4), /Scavenger 1 \(a heavy blow, half its HP in one turn\): WIS 2 → 1 vs DC 10 — breaks for a turn: surrenders and grovels/);
  assert.match(lines(log, 4), /Morale, Scavenger 2 \(half the band has fallen\)/, "the surrender takes half the band out: the rest roll at once");
  assert.match(lines(log, 4), /Scavenger 2: Tam is down and no one else is in sight — it loots the body instead of pursuing/);
  assert.match(lines(log, 5), /Scavenger 2 falls by the hero's hand\. The killing blow is the player's/, "the last foe by the hero's hand");
  assert.deepEqual([counts.rounds, counts.fled, counts.surrendered, counts.looted, counts.moraleRolls], [3, ["Scavenger 3"], ["Scavenger 1"], ["Scavenger 2 → Tam"], 3]);
  assert.equal(counts.endedBy, "last-foe");
  assert.ok(log[1].context.block.includes("Scavenger 1 [sniper / ambusher"), "the DM's tail carries the foes' lines each turn");
  assert.match(log[1].context.card, /Targets now \(the server's default\): Scavenger 1 → the nearest — Tam \(5 ft\)/, "with the live target, on the «this turn» card (MERGE_ROUND_3 Part 4)");
  assert.doesNotMatch(log[1].context.block, /the nearest — Tam/, "the block keeps the contour's own rule, not the live target");
});

test("brute + sniper: two roles, no identical report; the brute holds a heavy blow, the sniper breaks when half the band falls", async () => {
  const { log, counts } = await runFight(fight("brute + sniper"));
  const start = lines(log, 1);
  assert.match(start, /Dock Bruiser \[brute · instinct, no plan · goes when badly hurt\]: wants melee: charges the front and stays in it; Aggressive: dashes in/);
  assert.match(start, /Roof Crossbowman \[sniper \/ ambusher · a plan and a backup · picks with care, goes when the fight turns\]: keeps 40 ft/, "a crossbowman's bow is named by its kind");
  assert.doesNotMatch(start, /identical foes/);
  assert.match(lines(log, 3), /Morale, Dock Bruiser \(a heavy blow, half its HP in one turn\): WIS 12 → 11 vs DC 10 — holds/);
  assert.match(lines(log, 4), /Morale, Roof Crossbowman \(half the band has fallen\): WIS 4 → 5 vs DC 10 — breaks for a turn: hides, to ambush later/);
  assert.equal(counts.endedBy, "foes-broke");
  assert.ok(counts.rounds >= 3 && counts.rounds <= 6);
});

test("boss: the HP row, the villain actions at the end of the hero's turns, the plan followed and changed with a reason, the telegraph's pause and answer, the killing blow", async () => {
  const { log, counts } = await runFight(fight("boss"));
  assert.match(lines(log, 1), /Boss The Foreman: villain actions 1 \(position\): .*2 \(escape\): .*3 \(explode\): .*HP 100 — above the CR 2 row \(86\)/);
  assert.match(lines(log, 1), /budget: 475 XP .*: high; the default for a boss is high/);
  assert.match(lines(log, 2), /Villain action 1 \(position\) for The Foreman: .* at the end of Rowan's turn, outside the action economy/);
  assert.match(lines(log, 2), /The fight's plan, next step: «hold the ore heap»/);
  assert.match(lines(log, 2), /Telegraphed a round ahead: The Foreman/);
  assert.match(lines(log, 2), /REFUSED \[fight\]telegraph:round .* the move lands next round/, "the same round: refused once");
  assert.match(players(log, 2), /The Foreman: the Foreman thumbs the fuse of a powder keg/, "the player sees the telegraph");
  assert.match(lines(log, 3), /REFUSED \[fight\]telegraph:answer .*offer the answer first — combat reaction/);
  assert.match(lines(log, 3), /Reaction pending for Rowan/);
  assert.match(lines(log, 4), /This is the telegraphed move/);
  assert.match(lines(log, 4), /Plan step 2: changed — the hero kicked the keg back/);
  assert.match(lines(log, 5), /Villain action 3 \(explode\)/);
  assert.match(lines(log, 6), /The Foreman falls by the hero's hand\. The killing blow is the player's: end the turn on «How do you want to do this\?»/);
  assert.match(lines(log, 6), /Morale, Pit Hand \(the leader is down\)/);
  // MERGE_ROUND_4 item 7 (CHAOS_RUN_1: the pre-emptive ask stood on every fight turn and the writer left ordinary blows
  // untold): the card no longer carries it at the turn's start — on the killing-blow turn the ask comes with the blow's own
  // result (the fight hook's line above, on the roll or the combat call that dropped the foe, before that blow is narrated)
  assert.doesNotMatch(log[5].context.card, /do not tell the blow|if the hero's blow drops/, "no pre-emptive «do not tell the blow» on the card");
  assert.doesNotMatch(log[5].context.block, /The killing blow is the player's/, "once: not in the fight block too");
  assert.match(log[6].context.followUp, /The last turn ended on «How do you want to do this\?» for The Foreman: the player's line is the killing blow — tell it as they said it, first/);
  assert.deepEqual(counts.telegraphs.map((t) => [t.landed, t.asked, t.answered]), [[true, true, true]]);
  assert.deepEqual(counts.villainActions, [{ boss: "The Foreman", announced: [1, 2, 3], used: [1, 2, 3] }]);
  assert.deepEqual(counts.plan.map((row) => row.split(":")[0]), ["followed", "changed (the hero kicked the keg back", "followed"]);
  assert.equal(counts.endedBy, "objective");
  assert.deepEqual(counts.killingBlowAsked, ["The Foreman"]);
});

test("leader falls: every toll-man rolls on the sergeant's fall; the DM's own event makes the held one surrender", async () => {
  const { log, counts } = await runFight(fight("leader falls"));
  assert.match(lines(log, 3), /Morale, Toll-man 1 \(the leader is down\): WIS 4 vs DC 10 — breaks for a turn: withdraws/);
  assert.match(lines(log, 3), /Morale, Toll-man 2 \(the leader is down\): WIS 15 vs DC 10 — holds/);
  assert.match(lines(log, 4), /Morale, Toll-man 2 \(the DM's event\): WIS 6 vs DC 10 — breaks for a turn: surrenders/);
  assert.deepEqual([counts.fled, counts.surrendered, counts.endedBy], [["Toll-man 1"], ["Toll-man 2"], "foes-broke"]);
});

test("hold the door: three rounds held, the objective met, the fight ends on it", async () => {
  const { log, counts } = await runFight(fight("hold the door"));
  assert.match(lines(log, 4), /The objective «Hold the door until the cage comes up»: 3 rounds held — the fight may end on the objective/);
  assert.match(lines(log, 4), /Morale, Mine Rat 1 \(its aim is lost\)/);
  assert.match(lines(log, 4), /The fight ended — on the objective/);
  assert.equal(counts.objective, "Hold the door until the cage comes up: met");
  assert.equal(counts.endedBy, "objective");
});

test("the water rises: the clock ticks each round and lays its cells as difficult ground; at zero it lands", async () => {
  const { log, counts } = await runFight(fight("the water rises"));
  assert.match(lines(log, 2), /The clock «the river rises»: 2 rounds left; 4 cells on the field/);
  assert.match(lines(log, 3), /The clock «the river rises»: 1 round left; 8 cells on the field/);
  assert.match(lines(log, 4), /The clock «the river rises» runs out: the low quay is under water/);
  assert.deepEqual(counts.clocks, [{ label: "the river rises", left: 0, done: true, laid: 12 }]);
});

test("reinforcements: a guard's broken morale is the call; the second group arrives two rounds later on the plan's cells; the fight goes on", async () => {
  const { log, counts } = await runFight(fight("reinforcements"));
  assert.match(lines(log, 1), /Reinforcements: 2 — on a call, 2 rounds after/);
  assert.match(lines(log, 2), /breaks for a turn: calls for help \(the alarm: the second group is on its way\)/);
  assert.match(lines(log, 3), /Reinforcements arrive: Dock Watchman 3, Dock Watchman 4 — on the plan's cells, at the end of the order; the fight goes on/);
  assert.match(lines(log, 4), /Dock Watchman 3 attacks Rowan/, "the newcomers fight in the same encounter");
  assert.deepEqual(counts.reinforcements, [{ arrived: true, due: 3 }]);
});

test("the party falls: a death ends the turn as a scene, a wipe in Saves mode offers the rollback after and stops nothing", async () => {
  const { log, counts } = await runFight(fight("the party falls"));
  assert.match(lines(log, 2), /Tam is dead\. The turn ends on it — tell it as a scene/);
  assert.match(log[2].context.followUp, /Tam died last turn: this turn is the party's/);
  assert.match(lines(log, 3), /The party has fallen — no one stands\. Tell it as a scene — the circumstances decide .*; the death saves go on\. Saves mode: after the scene, never before, offer the rollback/);
  assert.match(players(log, 3), /You may load the save from before this fight, or a few turns back/);
  assert.match(log[3].context.followUp, /The party fell last turn\. Saves mode: now, outside the fiction, offer the rollback/);
  assert.deepEqual(counts.deaths, ["Tam"]);
  assert.equal(counts.wipe.mode, "saves");
});

test("three failed death saves: the public record says dead, not dying", async () => {
  const c = await fightParty();
  try {
    await fight("the party falls").run(c);
    const tam = await c.f.one("select p.public_resources from public.rpg_encounter_participants p where p.campaign_id = $1 and p.entity_id = $2", [c.cid, c.tam]);
    assert.ok(tam.public_resources.conditions.includes("dead"), JSON.stringify(tam.public_resources.conditions));
    assert.ok(!tam.public_resources.conditions.includes("dying"));
  } finally { await c.f.db.close(); }
});

test("Heroic mode: no rollback offer; the killing-blow switch off: no ask", async () => {
  const heroic = await runFight(fight("the party falls"), { dmOptions: { fightMode: "heroic" } });
  assert.match(lines(heroic.log, 3), /Heroic mode: dead is dead/);
  assert.doesNotMatch(players(heroic.log, 3), /load the save/);
  assert.match(heroic.log[3].context.followUp, /Heroic mode: dead is dead/);
  const off = await runFight(fight("boss"), { dmOptions: { killingBlow: false } });
  assert.doesNotMatch(lines(off.log, 6), /killing blow/);
  assert.deepEqual(off.counts.killingBlowAsked, []);
});

test("the pause is once-only: after a killing-blow ask the next blow is refused once, the second goes through", async () => {
  const c = await fightParty();
  try {
    const finish = { name: "finish_turn", arguments: { sceneKinds: ["combat"], spotlight: [], playerMoment: false } };
    const opened = await c.turn("A lone brigand captain.", [{ text: "He draws.", toolCalls: [
      { name: "upsert_character", arguments: { localKey: "cap", name: "Brigand Captain", kind: "npc", present: true, hp: 20, maxHp: 20 } },
      { name: "combat", arguments: { action: "start", summary: "The ford", grid: { cols: 8, rows: 6 }, rules: true, placements: [{ actorRef: c.hero, x: 2, y: 2, initiative: 15 }, { actorRef: "cap", x: 3, y: 2, initiative: 10 }, { actorRef: c.tam, x: 1, y: 2, initiative: 5 }],
        hp: [{ actorRef: "cap", current: 20, max: 20, ac: 14, scores: [14, 12, 12, 11, 10, 12], cr: "1", traits: ["Leader"] }] } }, finish] }]);
    assert.equal(opened.result.status, "committed", JSON.stringify(c.errors));
    const played = await c.turn("I cut him down.", [{ text: "He staggers.", toolCalls: [
      { name: "combat", arguments: { action: "hp", actorRef: "Brigand Captain", delta: -20, byRef: c.hero, reason: "the hero's sword" } },
      { name: "combat", arguments: { action: "next_turn" } }, { name: "combat", arguments: { action: "next_turn" } }, finish] }]);
    const receipts = (await c.row(played.input.operationId)).checkpoint.dmLoop.receipts;
    assert.match(receipts[0].result.summary, /The killing blow is the player's/);
    assert.equal(receipts[1].result.ok, false);
    assert.match(receipts[1].result.reason, /^\[fight\]pause:killing-blow The turn ends here: the killing blow on Brigand Captain is the player's/);
    assert.equal(receipts[2].result.ok, true, "the DM insisted: the second goes through");
  } finally { await c.f.db.close(); }
});

test("a deadly fight beyond the factor is refused once with the way to keep it (deliberate); a safe long rest rolls the band's chance on a dungeon level, and the DM's «safe» stands elsewhere", async () => {
  const c = await fightParty();
  try {
    const finish = { name: "finish_turn", arguments: { sceneKinds: ["combat"], spotlight: [], playerMoment: false } };
    const start = (extra) => ({ name: "combat", arguments: { action: "start", summary: "The troll's bridge", grid: { cols: 8, rows: 6 }, rules: true, ...extra,
      placements: [{ actorRef: c.hero, x: 2, y: 2, initiative: 15 }, { actorRef: "Bridge Troll", x: 4, y: 2, initiative: 10 }],
      hp: [{ actorRef: "Bridge Troll", current: 84, max: 84, ac: 15, scores: [18, 13, 20, 7, 9, 7], cr: "5" }] } });
    const played = await c.turn("We cross the bridge.", [{ text: "A troll.", toolCalls: [
      { name: "upsert_character", arguments: { localKey: "troll", name: "Bridge Troll", kind: "npc", present: true, hp: 84, maxHp: 84 } }, start({}), start({ deliberate: true }), finish] }]);
    const receipts = (await c.row(played.input.operationId)).checkpoint.dmLoop.receipts;
    assert.equal(receipts[1].result.ok, false);
    assert.match(receipts[1].result.reason, /This fight is deadly beyond the factor: 1800 XP against the band's High 800 × 1\.5/);
    assert.equal(receipts[2].result.ok, true, "deliberate: the DM keeps it");
    assert.match(receipts[2].result.summary, /budget: 1800 XP .*: above high/);
    await c.turn("We end it.", [{ text: "Done.", toolCalls: [{ name: "combat", arguments: { action: "end", outcome: "escape", summary: "They run." } }, finish] }]);
    // the rest in the wild: the DM's «safe» stands — no roll until LEVELING_1's band names the place's chance
    const camp = await c.turn("We camp.", [{ text: "Night.", toolCalls: [{ name: "rest", arguments: { kind: "long", safe: true } }, finish] }], { dice: [1] });
    const wild = (await c.row(camp.input.operationId)).checkpoint.dmLoop.receipts[0];
    assert.equal(wild.result.ok, true, JSON.stringify(wild.result));
    assert.doesNotMatch(wild.result.summary, /d6 =/, "no danger roll outside a dungeon level");
    assert.equal(wild.result.value.safe, true);
    // on a dungeon level: d6 at or under 2 — the fixture's die is pinned
    const rpg = (action, payload = {}) => c.f.one("select public.rpg_dungeon($1,$2,$3,$4::jsonb) result", [c.owner, c.cid, action, JSON.stringify(payload)]).then((row) => row.result);
    const deps = { dungeon: async () => baseOf(parseDungeonRecords(await rpg("read"))),
      afterCommit: async (event) => { if (event.dungeon) await rpg("turn.save", savePayload(event.operationId, event.dungeon.before, event.dungeon.after)); } };
    const surface = (await c.state()).publicState.current_location_id;
    const plan = { ...LEVEL1_PLAN, levelRef: "mine1", exits: [{ ...LEVEL1_PLAN.exits[0], toRef: surface }, { ...LEVEL1_PLAN.exits[1], toRef: "mine2" }] };
    const down = await c.turn("We climb down.", [{ text: "The adit.", toolCalls: [
      { name: "upsert_place", arguments: { localKey: "mine1", name: "The Upper Drift", description: "The mine's first level.", status: "visited", parentRef: surface } },
      { name: "upsert_place", arguments: { localKey: "mine2", name: "The Lower Workings", description: "Below the winze.", status: "rumored", parentRef: "mine1" } },
      { name: "dungeon", arguments: plan }, { name: "dungeon", arguments: { ...LEVEL1_ADIT, levelRef: "mine1" } },
      { name: "move_party", arguments: { placeRef: "mine1", minutes: 10 } }, { name: "dungeon", arguments: { action: "enter", cell: [4, 15] } }, finish] }], { deps });
    assert.equal(down.result.status, "committed", JSON.stringify(c.errors));
    const rest = await c.turn("We rest in the drift.", [{ text: "Night.", toolCalls: [{ name: "rest", arguments: { kind: "long", safe: true } }, finish] }], { dice: [1], deps });
    const r = (await c.row(rest.input.operationId)).checkpoint.dmLoop.receipts[0];
    assert.equal(r.result.ok, true, JSON.stringify(r.result));
    assert.match(r.result.summary, /The rest is interrupted: d6 = 1 \(≤ 2, the place's danger\)/);
    assert.equal(r.result.value.safe, false, "an interrupted rest recovers nothing");
    const quiet = await c.turn("We rest again.", [{ text: "Night.", toolCalls: [{ name: "rest", arguments: { kind: "long", safe: true } }, finish] }], { dice: [5], deps });
    assert.match((await c.row(quiet.input.operationId)).checkpoint.dmLoop.receipts[0].result.summary, /d6 = 5 \(> 2\) — the night passes quietly/);
  } finally { await c.f.db.close(); }
});
