// MERGE_ROUND_4 Part 3: the fixes from CHAOS_RUN_1, each replayed on its record's shape — disposable PGlite, a scripted
// DM (tests/dm-loop-fixture.mjs), no model. Items 6, 7, 8 are in tests/merge-round-4-fight-turns.test.mjs, item 9 in
// tests/merge-round-4-session-end.test.mjs. Part 2 item 8 (massive damage wins over the killing blow) is with item 10.
//   item 1 (T1–T4): the fight the hero's roll opened gives its XP at combat end;
//   item 2 (T4, T10): bodies are loot slots — the hand robbery (Tam's whistle and purse) and the lumper's 2 cp in «looted»,
//     a loot search on a body lays out what it carries, the DM page calls a person's storage a body;
//   item 3: morale rolls roll — Orla's fight (half her HP crossed), the ossuary (the round moves, reinforcements come);
//   item 4: the clock runs 6 s a round (seven rounds → 19:00:42), the fight block tells the scale, advance_time is asked once;
//   item 5 (T5): the companion who turned — the mark, the relation, out of the party, among the foes; the DM's relation wins;
//   item 10 + Part 2 item 8: Tam asked and recorded; the lumper dead outright, never asked.
import test from "node:test";
import assert from "node:assert/strict";
import { codexOf, partyOf } from "../src/lib/ui/campaign-view.ts";
import { factsTable } from "../src/lib/gameplay/dm-loop/diet/facts.ts";
import { countsOf } from "./fight-feel-1-fixture.mjs";
import { chaosParty, combat, finish, fightOne, ivoSwings, next, tamBreck, tamRow } from "./merge-round-4-fixture.mjs";

test("item 1, T1–T4: the fight the hero's roll opened is rated at start and gives its XP at the end — 10 for Tam Breck (CR 0), 5 each, the bar 905", async () => {
  const c = await chaosParty();
  try {
    const { t1 } = await fightOne(c);
    const start = t1.ok.find((row) => row.call.name === "combat" && row.call.arguments.action === "start");
    assert.ok(start, JSON.stringify(t1.refused.map((row) => row.result.reason)));
    assert.equal(start.result.value.budget.opened, true, "the opened fight is rated (before: skipped)");
    assert.equal(start.result.value.budget.xp, 10);
    const end = await c.play("He is down. We are done here.", [combat({ action: "end", outcome: "victory", summary: "The lantern-man is down." })]);
    const closed = end.ok.find((row) => row.call.name === "combat" && row.call.arguments.action === "end");
    // the party is two (Ivo and Orla) — LEVELING_1 shares the fight's XP per character (the stage wrote 910; see the report)
    assert.match(closed.result.summary, /XP: 10 for the fight, 5 each \(2 in the party\); the bar 905\/2700\./);
  } finally { await c.f.db.close(); }
});

test("item 2, T4: the robbery by hand is the body's loot — whistle, purse and 6 cp in the fight's «looted» and the ledger; a loot search lays out the rest of the body", async () => {
  const c = await chaosParty();
  try {
    await fightOne(c);
    const whistle = await c.f.one("select id from public.rpg_items where campaign_id = $1 and name = 'Brass Watch whistle'", [c.cid]);
    const t4 = await c.play("I tear his whistle and purse off him.", [
      { name: "item", arguments: { action: "transfer", itemRef: whistle.id, ownerRef: c.hero } },
      { name: "item", arguments: { action: "create", name: "Thin leather purse", category: "accessory", ownerRef: c.hero, description: "A thin leather purse torn off Tam Breck's belt." } },
      { name: "money", arguments: { action: "grant", currency: "cp", amount: 6, toRef: c.hero, reason: "Six copper in the purse Ivo tore off the unconscious lantern-man Tam Breck's belt" } },
      { name: "loot", arguments: { action: "search", foe: "Tam Breck" } },
      combat({ action: "end", outcome: "victory", summary: "The lantern-man is down." })], { text: "Ivo tears the Brass Watch whistle and a thin leather purse off him; on the body: a Cudgel and a Watch coat." });
    assert.deepEqual(t4.refused.map((row) => row.result.reason), []);
    const lootOps = t4.ok.filter((row) => Array.isArray(row.result.value.lootOps));
    assert.deepEqual(lootOps.map((row) => row.call.name), ["item", "item", "money"], "each robbery carries its ledger record");
    assert.match(lootOps[0].result.summary, /off Tam Breck's body/);
    const search = t4.ok.find((row) => row.call.name === "loot");
    assert.match(search.result.value.said, /^On the body: (?=.*Cudgel)(?=.*Watch coat)(?!.*Brass Watch whistle \()/, "the body's own things, the whistle already taken");
    assert.match(search.result.value.said, /Taken from it before: Brass Watch whistle, Thin leather purse, 6 cp\./);
    assert.doesNotMatch(search.result.value.said, /nothing seeded/);
    const state = await c.fightOf("Tam Breck");
    assert.deepEqual(state.foes.find((foe) => foe.name === "Tam Breck").robbed, ["Brass Watch whistle", "Thin leather purse", "6 cp"]);
    assert.deepEqual(countsOf("fight 1", "the quay", { round: 2 }, state, []).looted, ["Tam Breck's body → Brass Watch whistle, Thin leather purse, 6 cp"], "the report's «looted»");
    const ledger = (await c.lootRead()).ledger;
    const body = ledger.things.filter((row) => row.where.label === "Tam Breck");
    assert.deepEqual(body.filter((row) => row.status === "taken").map((row) => row.name).sort(), ["6 cp", "Brass Watch whistle", "Thin leather purse"]);
    assert.deepEqual(body.filter((row) => row.status === "found").map((row) => row.name).sort(), ["Cudgel", "Watch coat"]);
    assert.ok(body.every((row) => row.rarity === "mundane"), "a body's things never count against the loot budget");
  } finally { await c.f.db.close(); }
});

test("item 2, T10: the lumper's 2 cp — a loot search on his body lays out the coins, loot take moves them from his purse, «looted» holds them; the DM page calls his storage a body", async () => {
  const c = await chaosParty();
  try {
    await c.play("A lumper by the sacks.", [
      { name: "upsert_character", arguments: { localKey: "lumper", name: "Watching lumper", kind: "npc", present: true, hp: 4, maxHp: 4, description: "A quay lumper (synthetic).",
        gear: [{ name: "Sack hook", kind: "tool" }] } },
      { name: "money", arguments: { action: "grant", currency: "cp", amount: 2, toRef: "Watching lumper", reason: "his shift's coppers so far" } },
      combat({ action: "start", summary: "The chandlery step", participantRefs: ["Watching lumper"], hp: [{ actorRef: "Watching lumper", current: 4, max: 4, ac: 10, cr: "0" }] })], { finish: { sceneKinds: ["exploration"] } });
    // 1d12 = 5 → 8 slashing on 4 HP: dead outright (item 10's other half)
    await c.play("I bring the greataxe down on the lumper.", [ivoSwings(c, "Watching lumper", 10)], { dice: [17, 5] });
    const lumper = await c.named("Watching lumper");
    const t10 = await c.play("I search him.", [{ name: "loot", arguments: { action: "search", foe: "Watching lumper" } }], { text: "On the body: two coppers and a Sack hook." });
    const said = t10.ok.find((row) => row.call.name === "loot").result.value.said;
    assert.match(said, /On the body: .*Sack hook.*2 cp|On the body: .*2 cp.*Sack hook/);
    const coins = (await c.lootRead()).ledger.things.find((row) => row.where.label === "Watching lumper" && row.coins);
    const take = await c.play("I take his coppers.", [{ name: "loot", arguments: { action: "take", thing: coins.key } }, combat({ action: "end", outcome: "victory", summary: "Done." })], { text: "Ivo takes the two coppers." });
    assert.deepEqual(take.refused.map((row) => row.result.reason), []);
    const taken = take.ok.find((row) => row.call.name === "loot");
    assert.equal(taken.result.value.fromBody, lumper.id);
    assert.equal((await c.entity(lumper.id)).resources.currency_cp ?? 0, 0, "the coins left his purse (a transfer, not a grant)");
    assert.deepEqual((await c.fightOf("Watching lumper")).foes.find((foe) => foe.name === "Watching lumper").robbed, ["2 cp"]);
    // the DM page: a person's own storage is «person»/«body», never «merchant»
    const page = await c.turn("Look around.", [{ text: "Quiet.", toolCalls: [finish({ sceneKinds: ["exploration"] })] }], { deps: c.lootDeps });
    const text = JSON.stringify(page.model.requests[0]).replace(/\\n/g, "\n");
    assert.match(text, /Watching lumper's things\\",\\"kind\\":\\"body\\"/, "his storage reads «body», not «merchant»");
  } finally { await c.f.db.close(); }
});

test("item 3, Orla's fight: crossing to half her hit points is a morale event — she rolls at 12 of 24 though no blow was heavy", async () => {
  const c = await chaosParty();
  try {
    await c.play("Orla comes at me.", [{ name: "upsert_character", arguments: { ref: c.orla, party: false, relation: { group: "foe", note: "She turned on him." } } },
      combat({ action: "start", summary: "The quay", participantRefs: [c.orla], hp: [{ actorRef: c.orla, current: 24, max: 24, ac: 15, cr: "1" }] })]);
    // blows of 6, 6 (24 → 12): never half her HP in one turn, but she crosses half
    const one = await c.play("I cut at her.", [combat({ action: "hp", actorRef: c.orla, delta: -6, byRef: c.hero, reason: "the greataxe" })]);
    assert.equal((await c.fightOf("Orla Venn")).foes.find((foe) => foe.name === "Orla Venn").morale.length, 0, "18 of 24: no event yet");
    const two = await c.play("Again.", [next, next, combat({ action: "hp", actorRef: c.orla, delta: -6, byRef: c.hero, reason: "the greataxe" })], { dice: [10] });
    const orla = (await c.fightOf("Orla Venn")).foes.find((foe) => foe.name === "Orla Venn");
    assert.deepEqual(orla.morale.map((m) => m.event), ["bloodied"], JSON.stringify([one.receipts.map((r) => r.result.summary ?? r.result.reason), two.receipts.map((r) => r.result.summary ?? r.result.reason)]));
    assert.match(two.ok.find((row) => row.call.name === "combat" && row.call.arguments.action === "hp").result.summary, /Orla Venn.*(morale|Morale)/s);
  } finally { await c.f.db.close(); }
});

test("item 3, the ossuary: the hero attacks again on a new turn while the round never moved — the server moves the round itself, the reinforcements due in round 2 come", async () => {
  const c = await chaosParty();
  try {
    const ghoul = (key, name) => ({ name: "upsert_character", arguments: { localKey: key, name, kind: "npc", present: true, hp: 22, maxHp: 22, description: `${name} (synthetic).` } });
    await c.play("The ossuary.", [ghoul("g1", "Ghoul 1"), ghoul("g2", "Ghoul 2"), ghoul("g3", "Ghoul 3"),
      combat({ action: "start", summary: "The ossuary", grid: { cols: 10, rows: 8 }, rules: true, deliberate: true, participantRefs: ["Ghoul 1", "Ghoul 2"],
        placements: [{ actorRef: c.hero, x: 3, y: 3, initiative: 18 }, { actorRef: c.orla, x: 3, y: 4, initiative: 6 }, { actorRef: "Ghoul 1", x: 4, y: 3, initiative: 15 }, { actorRef: "Ghoul 2", x: 4, y: 4, initiative: 13 }],
        hp: [{ actorRef: "Ghoul 1", current: 22, max: 22, ac: 12, cr: "1" }, { actorRef: "Ghoul 2", current: 22, max: 22, ac: 12, cr: "1" }],
        reinforcements: [{ refs: ["Ghoul 3"], inRounds: 1, cells: [[9, 4]] }] }),
      ivoSwings(c, "Ghoul 1", 12)], { dice: [4] });
    // the next turn: the DM attacks again without a next_turn (CHAOS_RUN_1's ossuary): the round moves on the server
    const t2 = await c.play("Again!", [ivoSwings(c, "Ghoul 1", 12)], { dice: [4] });
    assert.deepEqual(t2.refused, []);
    const swing = t2.ok.find((row) => row.call.name === "roll");
    assert.equal(swing.result.value.roundMoved, 2);
    assert.match(swing.result.summary, /Round 2: the server moved the round on \(the hero acted in round 1 on an earlier turn and no combat next_turn followed\)/);
    assert.match(swing.result.summary, /Reinforcements arrive: Ghoul 3/);
    assert.doesNotMatch(swing.result.summary, /Ghoul 1 acts:/, "the turns that passed are not prompted again");
    const encounter = await c.f.one("select round from public.rpg_encounters where campaign_id = $1 and status = 'active'", [c.cid]);
    assert.equal(encounter.round, 2);
    const state = await c.fightOf("Ghoul 1");
    assert.deepEqual(state.reinforcements.map((g) => g.arrived), [true], "the group due in round 2 came");
    assert.equal(state.clock.seconds, 6, "and the fight's clock moved with the round");
    // a second attack in the same turn is the same round (Action Surge): nothing moves
    const t3 = await c.play("Action Surge!", [next, next, next, next, next, ivoSwings(c, "Ghoul 1", 12), ivoSwings(c, "Ghoul 1", 12)], { dice: [4, 4] });
    assert.deepEqual(t3.refused, []);
    assert.equal(t3.ok.filter((row) => row.call.name === "roll").filter((row) => row.result.value.roundMoved).length, 0, "the DM ran the round itself: nothing to move");
    assert.equal((await c.f.one("select round from public.rpg_encounters where campaign_id = $1 and status = 'active'", [c.cid])).round, 3);
  } finally { await c.f.db.close(); }
});

test("item 3, the guard's edge (live2d-fights' ford ambush): the hero's opening blow, then the DM's next_turn — the hero's next attack is not a round passed", async () => {
  const c = await chaosParty();
  try {
    await c.play("The ossuary.", [{ name: "upsert_character", arguments: { localKey: "g1", name: "Ghoul 1", kind: "npc", present: true, hp: 22, maxHp: 22, description: "Ghoul 1 (synthetic)." } },
      combat({ action: "start", summary: "The ossuary", grid: { cols: 10, rows: 8 }, rules: true, participantRefs: ["Ghoul 1"],
        placements: [{ actorRef: c.hero, x: 3, y: 3, initiative: 18 }, { actorRef: c.orla, x: 3, y: 4, initiative: 6 }, { actorRef: "Ghoul 1", x: 4, y: 3, initiative: 15 }],
        hp: [{ actorRef: "Ghoul 1", current: 22, max: 22, ac: 12, cr: "1" }] }),
      ivoSwings(c, "Ghoul 1", 12)], { dice: [4] });
    // the DM ran the order on (Ghoul 1, Orla, the hero again) and the hero swings: the DM moved the round — nothing to move
    const t2 = await c.play("Again!", [next, next, next, ivoSwings(c, "Ghoul 1", 12)], { dice: [4] });
    assert.deepEqual(t2.refused, []);
    const swing = t2.ok.find((row) => row.call.name === "roll");
    assert.equal(swing.result.value.roundMoved, undefined, swing.result.summary);
    assert.doesNotMatch(swing.result.summary, /the server moved the round on/);
    // and one next_turn after the hero's act is enough, whatever round it lands in (the ambush's round 1 at the top)
    const t3 = await c.play("Once more!", [next, ivoSwings(c, "Ghoul 1", 12)], { dice: [4] });
    assert.equal(t3.ok.find((row) => row.call.name === "roll").result.value.roundMoved, undefined);
  } finally { await c.f.db.close(); }
});
test("item 4: a round is 6 seconds — seven rounds from 19:00 → 19:00:42 in the fight block and the facts table; advance_time in a fight is asked once", async () => {
  const c = await chaosParty();
  try {
    // the quay at 19:00 of the day the campaign stands on
    await c.f.query("update rpg_private.runtime_state set world_minutes = (world_minutes / 1440) * 1440 + 19 * 60 where campaign_id = $1", [c.cid]);
    await c.play("Orla comes at me.", [{ name: "upsert_character", arguments: { ref: c.orla, party: false, relation: { group: "foe", note: "She turned on him." } } },
      combat({ action: "start", summary: "The quay", participantRefs: [c.orla], hp: [{ actorRef: c.orla, current: 24, max: 24, ac: 15, cr: "1" }] })]);
    // two fighters: two next_turn calls a round; seven rounds
    const t2 = await c.play("We circle.", [...Array.from({ length: 14 }, () => next), { name: "advance_time", arguments: { minutes: 1, reason: "a few seconds" } }]);
    assert.match(t2.refused[0]?.result.reason ?? "", /A fight is on: its time runs by rounds — 6 seconds a round/);
    const encounter = await c.f.one("select round from public.rpg_encounters where campaign_id = $1 and status = 'active'", [c.cid]);
    assert.equal(encounter.round, 8, "seven rounds passed");
    const state = await c.fightOf("Orla Venn");
    assert.equal(state.clock.seconds, 42);
    const page = await c.turn("Hold.", [{ text: "Steel rings.", toolCalls: [finish()] }], { deps: c.lootDeps });
    const text = JSON.stringify(page.model.requests[0]).replace(/\\n/g, "\n");
    assert.match(text, /- Time: round 8, 19:00:42 — a round is 6 seconds/);
    // the facts table (P6, the split writer's page) reads the same clock
    const source = (await c.f.one("select rpg_private.runtime_source($1,$2,'game') s", [c.cid, c.owner])).s;
    assert.match(factsTable(source, false), /- Now: day \d+, 19:00:42/);
  } finally { await c.f.db.close(); }
});

test("item 5, T5: the hero's attack on Orla turns her — the mark, relation foe, out of the party, among the fight's foes; the Codex and the party card follow; the DM's own relation call wins", async () => {
  const c = await chaosParty();
  try {
    await c.play("Tam Breck.", [tamBreck, ivoSwings(c, "Tam Breck", 11), combat({ action: "start", summary: "The lantern-man", participantRefs: ["Tam Breck"], hp: [tamRow] })], { dice: [13, 8] });
    // T5: Ivo swings at Orla (13 vs AC 15: a miss); the DM's own upsert takes her out of the party with its relation note
    const t5 = await c.play("I swing at Orla.", [next, next, next, ivoSwings(c, c.orla, 15),
      { name: "upsert_character", arguments: { ref: c.orla, party: false, present: true, attitude: "Hostile.", relation: { group: "foe", note: "Ivo swung his greataxe at her while she was saving the lantern-man." } } }],
      { dice: [8], text: "The axe whistles past Orla's shoulder." });
    const roll = t5.ok.find((row) => row.call.name === "roll");
    assert.match(roll.result.summary, /Orla Venn has turned: out of the party, relation foe, on the foes' side of the fight/);
    const orla = await c.entity(c.orla);
    assert.deepEqual(orla.public_profile.turned?.from, "companion");
    assert.equal(orla.public_profile.relation.group, "foe");
    assert.equal(orla.public_profile.relation.note, "Ivo swung his greataxe at her while she was saving the lantern-man.", "the DM's own relation call wins");
    const view = await c.state();
    assert.ok(!view.runtime.configuration.controlledEntityIds.includes(c.orla), "out of the party");
    const data = { entities: await c.f.query("select * from public.rpg_entities where campaign_id = $1", [c.cid]) };
    assert.ok(!partyOf(data).some((row) => row.entity.id === c.orla), "the party card moves her out");
    const groups = codexOf(data, "", "en");
    assert.ok(groups.find((g) => g.id === "turned")?.entries.some((row) => row.id === c.orla), "the Codex: «Turned against the hero»");
    assert.ok(!groups.find((g) => g.id === "allies")?.entries.some((row) => row.id === c.orla));
    const state = (await c.fights()).find((s) => s.foes.some((foe) => foe.id === c.orla));
    assert.ok(state, "the fight counts her among its foes");
  } finally { await c.f.db.close(); }
});

test("item 5: the DM takes a companion out of the party as a foe (no attack) — the server marks her turned; a DM relation other than foe stays", async () => {
  const c = await chaosParty();
  try {
    const t = await c.play("Orla walks off.", [{ name: "upsert_character", arguments: { ref: c.orla, party: false, relation: { group: "foe", note: "She left him on the quay." } } }], { finish: { sceneKinds: ["conversation"] } });
    assert.match(JSON.stringify(t.ok[0].result.value.turned), /has turned/);
    assert.equal((await c.entity(c.orla)).public_profile.turned.from, "companion");
    const c2 = await chaosParty();
    try {
      await c2.play("Orla walks off.", [{ name: "upsert_character", arguments: { ref: c2.orla, party: false, relation: { group: "murky", note: "Gone her own way." } } }], { finish: { sceneKinds: ["conversation"] } });
      assert.equal((await c2.entity(c2.orla)).public_profile.turned, undefined, "out of the party but not a foe: not turned");
    } finally { await c2.f.db.close(); }
  } finally { await c.f.db.close(); }
});

test("item 10 + Part 2 item 8: Tam Breck (11 on 8 HP) is asked and recorded; the lumper (8 on 4 HP) is dead outright — told, never asked, the player's moment refused", async () => {
  const c = await chaosParty();
  try {
    const { t3 } = await fightOne(c);
    const blow = t3.ok.find((row) => row.call.name === "roll");
    assert.equal(blow.result.value.killingBlow, "Tam Breck");
    assert.equal(blow.result.value.deadOutright, undefined);
    assert.deepEqual((await c.fightOf("Tam Breck")).asks, ["Tam Breck"], "the ask and the record are one");
    // the lumper, a bystander placed in the fight, cut by the hero: 8 on 4 HP, 4 left over ≥ his maximum 4
    await c.play("He is down.", [{ name: "upsert_character", arguments: { localKey: "lumper", name: "Watching lumper", kind: "npc", present: true, hp: 4, maxHp: 4, description: "A quay lumper (synthetic)." } },
      combat({ action: "place", placements: [{ actorRef: "Watching lumper", x: 6, y: 4, side: "other" }] })], { finish: { sceneKinds: ["combat"] } });
    const cut = await c.play("I bring the greataxe down on the lumper.", [next, next, next, next, ivoSwings(c, "Watching lumper", 10)], { dice: [17, 5], finish: { playerMoment: true } });
    const roll = cut.ok.find((row) => row.call.name === "roll");
    assert.equal(roll.result.value.deadOutright, "Watching lumper", JSON.stringify(cut.receipts.map((r) => r.result.summary ?? r.result.reason)));
    assert.equal(roll.result.value.killingBlow, undefined, "massive damage wins: no ask");
    assert.equal(roll.result.value.playerMoment, undefined, "and no player's moment from the roll");
    assert.match(roll.result.summary, /Watching lumper is dead outright \(massive damage: 8 on 4 HP, 4 left over ≥ its maximum 4\) — tell it; no choice to offer\./);
    const finished = cut.ok.find((row) => row.call.name === "finish_turn");
    assert.match(finished.result.value.playerMomentRefused ?? "", /died outright of massive damage/);
    const state = await c.fightOf("Tam Breck");
    assert.deepEqual(state.asks, ["Tam Breck"], "the lumper never asked");
    assert.equal(state.foes.find((foe) => foe.name === "Watching lumper")?.outright, true);
    const lumper = await c.f.one("select p.public_resources from public.rpg_encounter_participants p join public.rpg_entities e on e.id = p.entity_id where e.name = 'Watching lumper'");
    assert.match(JSON.stringify(lumper.public_resources), /"dead"/);
  } finally { await c.f.db.close(); }
});
