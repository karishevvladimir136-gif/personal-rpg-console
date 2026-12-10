// DM_PROMPT_DIET_1 Part D′ fix 3 (MERGE_ROUND_3 «Needs the owner»: the Foreman — a Leader in a fight rated High, his DM
// gave no villain actions, and the server never treated him as a boss: nothing was telegraphed, no reaction pause). The
// leader of a High or deadly fight is now a boss by default — villain actions on rounds 1–3, a plan where none was given,
// the big move telegraphed a round ahead and answered through the reaction pause — unless the DM's row says boss: false.
// The Foreman's fixture (the live DM's own combat start) replayed on disposable PGlite with a scripted DM.
import test from "node:test";
import assert from "node:assert/strict";
import { fightNote, finish, foremanCampaign, foremanStart } from "./dm-prompt-diet-1-fixture.mjs";
import { foeBlock } from "../src/lib/fight/stat-block.ts";
import { FIGHT_HP_ROW } from "../src/lib/fight/tool-schema.ts";

const combat = (args) => ({ name: "combat", arguments: args });
const next = combat({ action: "next_turn" });
const turn = async (c, say, calls, dice = []) => {
  const played = await c.turn(say, [{ text: "The fight goes on in the old gallery.", toolCalls: [...calls, finish] }], { dice });
  assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
  return (await c.row(played.input.operationId)).checkpoint.dmLoop.receipts;
};

test("fix 3: the Foreman — the Leader of a High fight — is the boss by default and telegraphs by round 2", async () => {
  const c = await foremanCampaign();
  try {
    const start = await turn(c, "I go straight for Vane.", [foremanStart(c)]);
    const started = start.find((row) => row.call.name === "combat" && row.call.arguments.action === "start");
    assert.ok(started.result.ok, started.result.reason);
    assert.match(started.result.summary, /budget: 500 XP .*: high/u, "rated High, as on the live run");
    assert.match(started.result.summary, /Boss by default: Garrick Vane leads a high fight — villain actions on rounds 1–3/u);
    assert.match(started.result.summary, /Boss Garrick Vane: villain actions 1 \(position\): moves up to half its speed/u);
    let { state } = await fightNote(c);
    const vane = () => state.foes.find((foe) => foe.id === c.vane);
    assert.equal(state.defaultBoss, c.vane);
    assert.equal(vane().block.boss, true);
    assert.equal(vane().block.villainActions.length, 3);
    assert.equal(state.plan.length, 4, "the live DM's own plan stands (no default plan over it)");
    assert.equal(state.foes.filter((foe) => foe.block.boss).length, 1, "the pit hands stay pit hands");

    // round 1: the hero's turn ends — villain action 1; the others act; round 2 begins with the hero
    const r1 = await turn(c, "I keep on him — I won't let him get to the kegs.", [next, next, next, next, next]);
    assert.match(r1.map((row) => row.result.summary).join("\n"), /Villain action 1 \(position\) for Garrick Vane/u);
    // round 2: the hero's turn ends — villain action 2, and the default boss telegraphs its big move
    const r2 = await turn(c, "I attack Vane again, shield first.", [next]);
    const told = r2.map((row) => row.result.summary).join("\n");
    assert.match(told, /Villain action 2 \(escape\) for Garrick Vane/u);
    assert.match(told, /Telegraphed a round ahead \(the server's default for a boss\): Garrick Vane — «gathers itself for its big move/u);
    ({ state } = await fightNote(c));
    assert.deepEqual(vane().vaAnnounced, [1, 2]);
    assert.equal(vane().telegraph.round, 2, "telegraphed by round 2");
    assert.equal(vane().telegraph.landed, false);

    // the rest of round 2, then round 3: the big move lands on the hero, whose reaction is unspent — the pause first
    await turn(c, "I hold my ground.", [next, next, next, next]);
    const r3 = await turn(c, "I raise my shield.", [next, next, next, combat({ action: "attack", actorRef: "Garrick Vane", targetRef: c.hero, attackBonus: 5, damage: "3d6", damageType: "piercing", reason: "the big move" })]);
    const refused = r3.find((row) => row.call.arguments.action === "attack");
    assert.equal(refused.result.ok, false);
    assert.match(refused.result.reason, /\[fight\]telegraph:answer .*telegraphed move lands on .*reaction is unspent: offer the answer first/u);
  } finally { await c.f.db.close(); }
});

test("fix 3: the DM's call wins — boss: false on the leader's row leaves the fight with no boss", async () => {
  const c = await foremanCampaign();
  try {
    const start = await turn(c, "I go straight for Vane.", [foremanStart(c, { boss: false })]);
    const started = start.find((row) => row.call.name === "combat" && row.call.arguments.action === "start");
    assert.ok(started.result.ok, started.result.reason);
    assert.doesNotMatch(started.result.summary, /Boss by default/u);
    await turn(c, "I keep on him.", [next, next, next, next, next]);
    const r2 = await turn(c, "Again.", [next]);
    assert.doesNotMatch(r2.map((row) => row.result.summary).join("\n"), /Villain action|Telegraphed/u);
    const { state } = await fightNote(c);
    assert.equal(state.defaultBoss, null);
    assert.ok(state.foes.every((foe) => !foe.block.boss && !foe.telegraph));
  } finally { await c.f.db.close(); }
});

test("fix 3: with no plan and no fight kind given, the default boss brings the server's plan and makes it a boss fight", async () => {
  const c = await foremanCampaign();
  try {
    const call = foremanStart(c);
    delete call.arguments.plan;
    delete call.arguments.fightKind;
    const start = await turn(c, "I go straight for Vane.", [call]);
    const started = start.find((row) => row.call.name === "combat" && row.call.arguments.action === "start");
    assert.ok(started.result.ok, started.result.reason);
    assert.match(started.result.summary, /Boss by default: Garrick Vane leads a high fight — villain actions on rounds 1–3 \(the server's defaults above\), a plan \(the server's default\)/u);
    const { state } = await fightNote(c);
    assert.equal(state.kind, "boss");
    assert.deepEqual(state.plan.map((step) => step.text), ["hold its ground and let its band close in", "press the one who hurt it most", "spend its big move, or break off toward its way out"]);
  } finally { await c.f.db.close(); }
});

test("fix 3: the hp row's boss flag is in the combat tool's schema, and boss: false wins over villain actions", () => {
  assert.equal(FIGHT_HP_ROW.boss.type, "boolean");
  assert.equal(foeBlock({ name: "Vane", row: { villainActions: ["a", "b", "c"], boss: false } }).boss, false);
  assert.equal(foeBlock({ name: "Vane", row: { villainActions: ["a", "b", "c"] } }).boss, true);
  assert.equal(foeBlock({ name: "Vane", row: { boss: true } }).boss, true);
});
