// LEVELING_1 on the real DM loop (scripted model, disposable PGlite): the `level` tool's award, beat, reach, offer and band;
// the budget check on `combat start` (reported; deadly beyond the factor refused alone; deliberate passes) and the fight's XP
// at `combat end`; the band locked on the first visit; the bar and the card on the public turn (never the plan); the card's
// line taken on the server as receipt 0 (the hit die rolled, the sheet written) and the DM's opening message; the DM's own
// sheet change of the hero's level refused. Synthetic only: the loop fixture's campaign switched to D&D 5e, its hero a
// level-1 Fighter.
import test from "node:test";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { levelUpLine } from "../src/lib/leveling/public.ts";
import { parseRecord } from "../src/lib/leveling/record.ts";

const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };
const level = (args) => ({ name: "level", arguments: args });

async function fifthEditionCampaign() {
  const c = await loopCampaign();
  await c.f.query(`update public.rpg_settings set values = jsonb_set(values, '{rulesSystem,label}', '"D&D 5e"') where campaign_id=$1`, [c.cid]);
  const sheet = { schemaVersion: 2, mode: "structured_rpg", role: "Fighter", background: "", level: 1, tier: null,
    attributes: { strength: 16, dexterity: 12, constitution: 14, intelligence: 10, wisdom: 10, charisma: 8 }, skills: [], abilities: [], limitations: [] };
  await c.f.query("update public.rpg_entities set character_sheet = $2::jsonb, max_hp = 12, hp = 12 where id=$1", [c.hero, JSON.stringify(sheet)]);
  return c;
}
const receiptsOf = async (c, played) => (await c.row(played.input.operationId)).checkpoint.dmLoop.receipts;
const publicTurn = async (c, played) => (await c.f.one("select rpg_private.runtime_public_turn(t) p from rpg_private.turns t where id=$1", [played.input.operationId])).p;
const recordOf = async (c) => {
  const row = await c.f.one("select contents from rpg_private.dm_state where campaign_id=$1", [c.cid]);
  const raw = row?.contents?.fact?.lv_state;
  return raw ? parseRecord(JSON.parse(raw)) : null;
};
const heroRow = (c) => c.f.one("select character_sheet, hp, max_hp from public.rpg_entities where id=$1", [c.hero]);

test("plan, fight, award, reach, offer; the card pressed takes the level on the server; the DM cannot set it through the sheet", async () => {
  const c = await fifthEditionCampaign();
  try {
    const here = (await c.state()).publicState.current_location_id;
    assert.ok(here, "the opening has a place");

    // Turn 1: the DM-only plan — a beat for level 2, the place's band (a range: it locks on this first visit), a small award.
    const one = await c.turn("I look around.", [{ text: "The square is quiet. ", toolCalls: [
      level({ action: "beat", key: "square-secret", title: "The square's secret", level: 2 }),
      level({ action: "band", placeRef: here, min: 1, max: 3, word: "a town for beginners" }),
      level({ action: "award", xp: 20, reason: "Read the square's mood" }),
      level({ action: "award", xp: 20, reason: "And again" }),
      finish,
    ] }]);
    assert.equal(one.result.status, "committed", JSON.stringify(c.errors));
    const r1 = await receiptsOf(c, one);
    assert.ok(r1[0].result.ok && r1[1].result.ok && r1[2].result.ok, JSON.stringify(r1.map((row) => row.result.reason ?? row.result.summary)));
    assert.match(r1[0].result.summary, /grants level 2 \(the pace has level 2 around turn 30/);
    assert.equal(r1[3].result.ok, false, "the second award passes the turn's cap (25 at level 1)");
    assert.match(r1[3].result.reason, /capped at 25 XP a turn/);
    let record = await recordOf(c);
    assert.equal(record.xp, 20);
    assert.equal(record.bands[here].locked, 1, "the range locked on the first visit, at the party's level then");
    let view = (await publicTurn(c, one)).leveling;
    assert.deepEqual({ level: view.level, earned: view.earned, xp: view.xp, next: view.next, card: view.card }, { level: 1, earned: 1, xp: 20, next: 300, card: null });
    assert.doesNotMatch(JSON.stringify(await publicTurn(c, one)), /square-secret|The square's secret|a town for beginners/, "the plan is the DM's");

    // Turn 2: a fight too deadly for the band is refused alone; the DM lays it within budget; the end gives its XP.
    const two = await c.turn("I draw my sword.", [{ text: "Figures step from the alley. ", toolCalls: [
      { name: "upsert_character", arguments: { localKey: "ogre", name: "Alley Ogre", kind: "npc", description: "Huge.", present: true } },
      { name: "combat", arguments: { action: "start", participantRefs: ["ogre"], summary: "The alley", hp: [{ actorRef: "ogre", current: 59, max: 59, ac: 11, cr: "2" }] } },
      { name: "upsert_character", arguments: { localKey: "thug", name: "Alley Thug", kind: "npc", description: "A thug.", present: true } },
      { name: "combat", arguments: { action: "start", participantRefs: ["thug"], summary: "The alley", hp: [{ actorRef: "thug", current: 11, max: 11, ac: 12, cr: "1/2", homebrew: true, attack: 9, dpr: 6 }] } },
      { name: "combat", arguments: { action: "end", outcome: "victory", summary: "The thug ran." } },
      finish,
    ] }]);
    assert.equal(two.result.status, "committed", JSON.stringify(c.errors));
    const r2 = await receiptsOf(c, two);
    assert.equal(r2[1].result.ok, false, "deadly beyond ×1.5 the band's High: refused alone");
    assert.match(r2[1].result.reason, /deadly beyond the band/);
    assert.ok(r2[3].result.ok, JSON.stringify(r2[3].result));
    assert.equal(r2[3].result.value.budget.rating, "high", "a CR 1/2 thug (100 XP) against one level-1 hero: exactly the High");
    assert.match(r2[3].result.summary, /Homebrew strays from its CR/);
    assert.ok(r2[4].result.ok);
    assert.match(r2[4].result.summary, /XP: 100 for the fight, 100 each/);
    record = await recordOf(c);
    assert.equal(record.xp, 120);

    // Turn 3: the same deadly fight, deliberate (the story wants it): it passes; the party escapes — no XP.
    const three = await c.turn("I go back for the ogre.", [{ text: "The ogre waits. ", toolCalls: [
      { name: "combat", arguments: { action: "start", participantRefs: ["Alley Ogre"], summary: "The ogre", deliberate: true, hp: [{ actorRef: "Alley Ogre", current: 59, max: 59, ac: 11, cr: "2" }] } },
      { name: "combat", arguments: { action: "end", outcome: "escape", summary: "Ran." } },
      finish,
    ] }]);
    const r3 = await receiptsOf(c, three);
    assert.ok(r3[0].result.ok, JSON.stringify(r3[0].result));
    assert.match(r3[0].result.summary, /deadly \(×4\.5 the High\), deliberate/);
    assert.match(r3[1].result.summary, /No XP: the party escaped/);
    assert.equal((await recordOf(c)).xp, 120);

    // Turn 4: the beat reached — level 2 earned, the card waits; the DM offers its features and a choice; the DM cannot set the level itself.
    const four = await c.turn("I find what the square hid.", [{ text: "Under the fountain: a door. ", toolCalls: [
      level({ action: "reach", key: "square-secret" }),
      level({ action: "offer", features: ["Action Surge (one use)"], choices: [{ label: "Fighting Style", options: ["Defense", "Dueling"] }] }),
      { name: "upsert_character", arguments: { ref: c.hero, sheet: { level: 2 }, reason: "levelled" } },
      finish,
    ] }]);
    assert.equal(four.result.status, "committed", JSON.stringify(c.errors));
    const r4 = await receiptsOf(c, four);
    assert.ok(r4[0].result.ok && r4[1].result.ok, JSON.stringify(r4.map((row) => row.result.reason ?? row.result.summary)));
    assert.match(r4[0].result.summary, /Level 2 is earned: the player's «Level up» card waits/);
    assert.equal(r4[2].result.ok, false);
    assert.match(r4[2].result.reason, /comes through the player's «Level up» card/);
    view = (await publicTurn(c, four)).leveling;
    assert.deepEqual(view.card, { level: 2, hitDie: 10, con: 2, features: ["Action Surge (one use)"], choices: [{ label: "Fighting Style", options: ["Defense", "Dueling"] }] });
    assert.equal(view.xp, 300);
    assert.equal((await heroRow(c)).character_sheet.level, 1, "the sheet waits for the player");

    // Turn 5: an ordinary turn — the card keeps waiting.
    const five = await c.turn("I rest a moment.", [{ text: "You sit by the fountain. ", toolCalls: [finish] }]);
    assert.ok((await publicTurn(c, five)).leveling.card, "the card waits like the Roll button");
    // MERGE_ROUND_3 Part 4: the «this turn» card carries the waiting level-up (tier 3) while the player has not pressed it
    const cardOf = (played) => { const text = JSON.stringify(played.model.requests[0].system).replace(/\\n/g, "\n"); const at = text.lastIndexOf("This turn:\n"); return at < 0 ? "" : text.slice(at); };
    assert.match(cardOf(five), /Level up: \S+ has earned level 2 — the player's «Level up» card waits; its features are given/);

    // Turn 6: the player presses «Level up»: the server takes it first (receipt 0, the d10 rolled), the DM narrates.
    c.forceDice([7]);
    const six = await c.turn(levelUpLine(2, [{ label: "Fighting Style", option: "Defense" }], "en"), [{ text: "Something settles in your shoulders. ", toolCalls: [finish] }]);
    assert.equal(six.result.status, "committed", JSON.stringify(c.errors));
    const r6 = await receiptsOf(c, six);
    assert.equal(r6[0].call.id, "level-up:2");
    assert.ok(r6[0].result.ok, JSON.stringify(r6[0].result));
    assert.deepEqual({ die: r6[0].result.value.die, gain: r6[0].result.value.gain, maxHp: r6[0].result.value.maxHp }, { die: 7, gain: 9, maxHp: 21 });
    assert.equal(r6[0].result.player, "Rowan: level 2 · hit points +9 (d10: 7 + 2 Con) — 21".replace("Rowan", r6[0].result.player.split(":")[0]));
    const opening = six.model.requests[0].messages.find((message) => message.role === "user");
    assert.match(JSON.stringify(opening), /The player pressed «Level up» on their card/);
    // … and on the turn the player pressed it, the level is taken before the DM's first word: no «waits» line on the card
    assert.doesNotMatch(cardOf(six), /Level up: .* card waits/);
    const hero = await heroRow(c);
    assert.equal(hero.character_sheet.level, 2);
    assert.equal(hero.max_hp, 21);
    assert.ok(hero.character_sheet.abilities.includes("Lv 2 — Action Surge (one use)"));
    assert.ok(hero.character_sheet.abilities.includes("Lv 2 — Fighting Style: Defense"));
    view = (await publicTurn(c, six)).leveling;
    assert.equal(view.level, 2);
    assert.equal(view.card, null);
    record = await recordOf(c);
    assert.equal(record.taken.length, 1);
    assert.equal(record.offer, null);

    // The same line again: nothing waits — refused, the DM is told to say nothing of a level-up.
    const seven = await c.turn(levelUpLine(2, [], "en"), [{ text: "You stand. ", toolCalls: [finish] }]);
    const r7 = await receiptsOf(c, seven);
    assert.equal(r7[0].result.ok, false);
    assert.match(JSON.stringify(seven.model.requests[0].messages), /the level could not be taken/);
    assert.equal((await heroRow(c)).character_sheet.level, 2);
  } finally { await c.f.db.close(); }
});
