// MERGE_ROUND_3 Part 2: the owner's decisions 7–11 (12-09 11:09, «поддерживаю везде»), each with its test. Synthetic only:
// the loop fixture's campaign on disposable PGlite with a scripted DM; no model is called.
import test from "node:test";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { DEFAULT_CAP, emptyRecord, parseRecord } from "../src/lib/leveling/record.ts";
import { levelUpLine } from "../src/lib/leveling/public.ts";
import { emptyLedger } from "../src/lib/loot/ledger.ts";
import { parseSeedAnswer } from "../src/lib/loot/seed.ts";
import { lootSavePayload, parseLootRead } from "../src/lib/loot/records.ts";
import { askAnswerLine } from "../src/lib/gameplay/asked-check.ts";
import { plainSearch, searchCheck, searchTarget } from "../src/lib/gameplay/dm-loop/search-first.ts";

const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };
const noCheck = async () => ({ untold: [], undeclared: [], costUsdMicros: 0, error: null });
const receiptsOf = async (c, played) => (await c.row(played.input.operationId)).checkpoint.dmLoop.receipts;
const lvRecord = async (c) => {
  const raw = (await c.f.one("select contents from rpg_private.dm_state where campaign_id=$1", [c.cid]))?.contents?.fact?.lv_state;
  return raw ? parseRecord(JSON.parse(raw)) : null;
};

// --- decision 7: leveling — the cap 20, the hit points rolled on the card with a 1 rerolled once ------------------------
test("decision 7: the cap is 20; the card's hit die — a 1 is rerolled once, the second roll stands", async () => {
  assert.equal(DEFAULT_CAP, 20);
  assert.equal(emptyRecord().cap, 20);
  const c = await loopCampaign();
  try {
    await c.f.query(`update public.rpg_settings set values = jsonb_set(values, '{rulesSystem,label}', '"D&D 5e"') where campaign_id=$1`, [c.cid]);
    const sheet = { schemaVersion: 2, mode: "structured_rpg", role: "Fighter", background: "", level: 1, tier: null,
      attributes: { strength: 16, dexterity: 12, constitution: 14, intelligence: 10, wisdom: 10, charisma: 8 }, skills: [], abilities: [], limitations: [] };
    await c.f.query("update public.rpg_entities set character_sheet = $2::jsonb, max_hp = 12, hp = 12 where id=$1", [c.hero, JSON.stringify(sheet)]);
    const level = (args) => ({ name: "level", arguments: args });
    const reach = await c.turn("I find the ledger.", [{ text: "The foreman's ledger, at last. ", toolCalls: [
      level({ action: "beat", key: "ledger", title: "The foreman's ledger", level: 2 }), level({ action: "reach", key: "ledger" }), finish] }]);
    assert.equal(reach.result.status, "committed", JSON.stringify(c.errors));
    assert.equal((await lvRecord(c)).cap, 20);
    c.forceDice([1, 6]);
    const take = await c.turn(levelUpLine(2, [], "en"), [{ text: "Something settles in your shoulders. ", toolCalls: [finish] }]);
    assert.equal(take.result.status, "committed", JSON.stringify(c.errors));
    const r = (await receiptsOf(c, take))[0];
    assert.equal(r.call.id, "level-up:2");
    assert.deepEqual([r.result.value.die, r.result.value.rerolled, r.result.value.gain], [6, 1, 8], "the 1 rerolled: 6 + Con 2");
    assert.match(r.result.summary, /hit points \+8 \(d10 rolled 6 \(a 1, rerolled\) \+ 2, now 20\)/);
    assert.match(r.result.player, /d10: 1 → 6/);
    assert.deepEqual((await lvRecord(c)).taken.map((row) => [row.die, row.rerolled ?? null]), [[6, 1]]);
    assert.equal(take.diceRolled, 2, "two dice: the 1 and its reroll, never more");
  } finally { await c.f.db.close(); }
});

// --- decision 8: the find laid out before the DM writes -----------------------------------------------------------------
test("decision 8: the search words — a plain search and a search check are read; «I look around» is not a search", () => {
  for (const line of ["I search the reeds.", "We rummage through the crates", "I loot the bodies", "I go through his pockets", "Обыскиваю тело", "Я шарю под лавкой"]) assert.ok(plainSearch(line), line);
  for (const line of ["I look around.", "I talk to the guard", "Осматриваюсь"]) assert.ok(!plainSearch(line), line);
  assert.ok(searchCheck({ skill: "Investigation", reason: "Investigation: the loose stone" }));
  assert.ok(searchCheck({ skill: null, reason: "Perception: anything hidden in the reeds" }));
  assert.ok(!searchCheck({ skill: "Persuasion", reason: "Persuasion: the gate" }));
});

test("decision 8: what is searched — the body the line names, else the party's room; a filler word never names a body", () => {
  // MERGE_ROUND_3 Part 5's dry run: «With the two of them dead, I search the scavengers' camp» searched the crossbowman's
  // body (its label «a scavenger with a crossbow» shared the line's «with»); the camp is the room
  const thing = (key, where, slot = "trimmings") => ({ key, status: "seeded", slot, where: { levelId: "L1", placeId: null, node: null, foe: null, label: "", ...where } });
  const things = [thing("bolt", { foe: "scav-2", node: "gallery", label: "a scavenger with a crossbow (the timbered gallery)" }, "foe"),
    thing("hoard", { node: "gallery", label: "the timbered gallery" })];
  assert.deepEqual(searchTarget(things, "L1", null, "With the two of them dead, I search the scavengers' camp: the bedrolls, the crates.", "gallery"), { node: "gallery" });
  assert.deepEqual(searchTarget(things, "L1", null, "I search the crossbow man's body.", "gallery"), { foe: "scav-2" }, "a word of the body's own name still names it");
  assert.deepEqual(searchTarget(things, "L1", null, "I search the room.", null), {}, "not a dungeon level: the place");
  // on a dungeon level only the party's room: in a passage (no room) nothing is searched by the server; in the gallery, the gallery
  assert.equal(searchTarget(things, "L1", null, "I search the scavengers' camp.", null, true), null, "a level is never searched whole");
  assert.deepEqual(searchTarget(things, "L1", null, "I search the scavengers' camp.", "gallery", true), { node: "gallery" });
  assert.equal(searchTarget(things, "L1", null, "I search the crossbow man's body.", "store", true), null, "a body in another room is not the party's");
});

async function seededCampaign() {
  const c = await loopCampaign();
  const rpg = (action, payload = {}) => c.f.one("select public.rpg_loot($1,$2,$3,$4::jsonb) result", [c.owner, c.cid, action, JSON.stringify(payload)]).then((row) => row.result);
  const here = (await c.state()).publicState.current_location_id;
  const where = { levelId: null, node: null, foe: null, placeId: here, questRef: null, label: "here" };
  const slots = [{ key: "odd", slot: "odd", where, why: "odd", changing: false, scene: true, foe: null },
    { key: "hidden", slot: "hidden", where, why: "behind a loose stone", changing: true, scene: true, foe: null },
    { key: "trimmings", slot: "trimmings", where, why: "hoard", changing: false, scene: false, foe: null }];
  const things = parseSeedAnswer(JSON.stringify({ things: [
    { slot: "odd", key: "bone-flute", name: "Bone Flute", rarity: "uncommon", category: "misc", placeId: here, line: "A flute of a heron's bone.", change: { kind: "ability", text: "once a day, calms a beast that hears it" },
      fragments: ["A shepherd's.", "Played at a drowning."], scene: [{ what: "a drowned hat", line: "on the reeds" }, { what: "a shepherd's crook", line: "snapped" }] },
    { slot: "hidden", key: "undertow", name: "Undertow", rarity: "uncommon", category: "weapon", placeId: here, line: "A longsword the colour of river-water.", change: { kind: "bonus", text: "+1 to hit and damage", bonus: { to: "attack", value: 1 } },
      fragments: ["Lost in the flood year."], scene: [{ what: "a loose stone", line: "in the wall" }, { what: "silt", line: "dried on the blade" }] },
    { slot: "trimmings", key: "reed-purse", name: "Reed purse", rarity: "mundane", category: "misc", placeId: here, line: "A purse woven of reeds.", coins: { amount: 12, currency: "gp" } },
  ] }), slots, { partyLevel: 1, source: "seed", scope: `settlement:${here}` }).things;
  await rpg("save", lootSavePayload("loot-seed:test", { ledger: emptyLedger(), revision: null }, { ...emptyLedger(), things: things.map((row) => ({ ...row, scope: null })) }));
  const deps = { rollCheck: noCheck, loot: async () => parseLootRead(await rpg("read")),
    afterCommit: async (event) => { if (event.loot) await rpg("save", lootSavePayload(event.operationId, event.loot.before, event.loot.after)); } };
  const status = async () => Object.fromEntries(parseLootRead(await rpg("read")).ledger.things.map((row) => [row.key, row.status]));
  return { c, deps, status };
}

test("decision 8: a plain search — the server lays out the loose things before the DM's first word; the hidden one stays for a check", async () => {
  const { c, deps, status } = await seededCampaign();
  try {
    const played = await c.turn("I search the reeds.", [{ text: "Among the reeds: a Bone Flute of heron's bone, and a reed purse heavy with coin. Behind it, one stone of the wall sits loose.", toolCalls: [finish] }], { deps });
    assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
    const receipts = await receiptsOf(c, played);
    assert.equal(receipts[0].call.id, `loot-search-first:${played.input.operationId}`, "the server's search — receipt 0");
    assert.deepEqual(receipts[0].result.value.found.map((row) => row.key), ["bone-flute", "reed-purse"]);
    assert.equal(receipts[0].result.value.stays, 1, "the hidden sword waits for a passed check");
    const opening = played.model.requests[0].messages[0].text;
    assert.match(opening, /Found here \(the server searched before your first word; these things are marked found\): Bone Flute — A flute of a heron's bone\. \[first fragment: «A shepherd's\.»\]; Reed purse — A purse woven of reeds\. \(12 gp\)\./);
    assert.match(opening, /Tell what was found in your first paragraph, in the story/);
    assert.match(opening, /Something is hidden here \(1\): show the cue, then end the turn on ask_check/);
    assert.deepEqual(await status(), { "bone-flute": "found", undertow: "seeded", "reed-purse": "found" });
    // the told guard still checks the narration: a turn that tells none of it is refused once at finish_turn
    const again = await seededCampaign();
    try {
      const untold = await again.c.turn("I search the reeds.", [{ text: "You poke at the reeds. Mud, mostly.", toolCalls: [finish] },
        { text: "Then, under the mud: a Bone Flute and a reed purse.", toolCalls: [finish] }], { deps: again.deps });
      assert.equal(untold.result.status, "committed", JSON.stringify(again.c.errors));
      const rows = await receiptsOf(again.c, untold);
      assert.equal(rows.filter((row) => row.call.name === "finish_turn" && !row.result.ok).length, 1, "the untold finish refused once");
    } finally { await again.c.f.db.close(); }
    // an ordinary line is no search: no server call
    const talk = await c.turn("I talk to the ferryman.", [{ text: "He nods.", toolCalls: [finish] }], { deps });
    assert.ok(!(await receiptsOf(c, talk)).some((row) => row.call.id.startsWith("loot-search-first")));
  } finally { await c.f.db.close(); }
});

test("decision 8: ask_check → Roll → outcome — the passed Investigation lays out the hidden thing before the DM writes, in the outcome turn's input", async () => {
  const { c, deps, status } = await seededCampaign();
  try {
    // the loose things are found on an ordinary search first; the hidden one needs the check
    await c.turn("I search the reeds.", [{ text: "A Bone Flute and a reed purse; one stone of the wall sits loose.", toolCalls: [finish] }], { deps });
    const asking = await c.turn("I pry at the loose stone.", [{ text: "The stone shifts under your fingers.", toolCalls: [
      { name: "ask_check", arguments: { reason: "Investigation: what lies behind the loose stone", actorRef: c.hero, difficulty: "normal" } }] }], { deps });
    assert.equal(asking.result.status, "committed", JSON.stringify([c.errors, (await receiptsOf(c, asking)).map((row) => [row.call.name, row.call.id, row.result.ok, row.result.reason ?? row.result.summary])]));
    const open = asking.result.askedCheck;
    const answer = await c.turn(askAnswerLine(open), [{ text: "Behind the stone, wrapped in silt-stiff cloth: Undertow, a longsword the colour of river-water.", toolCalls: [finish] }],
      { dice: [18], deps });
    assert.equal(answer.result.status, "committed", JSON.stringify(c.errors));
    const receipts = await receiptsOf(c, answer);
    assert.deepEqual(receipts.slice(0, 2).map((row) => row.call.id.split(":")[0]), ["ask-roll", "loot-search-first"], "the roll, then the search — before the DM");
    assert.equal(receipts[0].result.check.success, true);
    assert.deepEqual(receipts[1].result.value.found.map((row) => row.key), ["undertow"]);
    const opening = answer.model.requests[0].messages[0].text;
    assert.match(opening, /^The player rolled the check your last turn asked for/);
    assert.match(opening, /Found here \(the server searched before your first word; these things are marked found\): Undertow — A longsword the colour of river-water\./);
    assert.equal((await status()).undertow, "found");
  } finally { await c.f.db.close(); }
});

test("decision 8 on the writer + bookkeeper split (the owner's setting): the writer's first request carries what the server's search laid out", async () => {
  const { runTwoPassTurn } = await import("../src/lib/gameplay/dm-loop/two-pass/index.ts");
  const { createScriptedDmModel } = await import("../src/lib/gameplay/dm-loop/scripted-model.ts");
  const { c, deps: extra, status } = await seededCampaign();
  try {
    const writer = createScriptedDmModel([{ text: "Among the reeds: a Bone Flute of heron's bone, and a reed purse heavy with coin.\n\n<ledger>\ntime — 10 minutes\nscene — exploration; tension next: calm\n</ledger>" }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
    const bookkeeper = createScriptedDmModel([{ text: "", toolCalls: [finish] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
    const base = await c.deps(writer);
    const deps = { ...base, ...extra, pin: async (claim) => ({ ...(await base.pin(claim)), providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high" }),
      bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: bookkeeper } };
    const input = await c.input("I search the reeds.");
    const result = await runTwoPassTurn(input, deps);
    const row = await c.row(input.operationId);
    assert.equal(result.status, "committed", JSON.stringify([c.errors, row.error ?? null, row.checkpoint?.dmLoop?.receipts?.map((r) => [r.call.id, r.result.ok, r.result.reason ?? r.result.summary]), row.checkpoint?.dmLoop?.diagnostics?.slice(-3)]));
    const receipts = (await c.row(input.operationId)).checkpoint.dmLoop.receipts;
    assert.equal(receipts[0].call.id, `loot-search-first:${input.operationId}`);
    assert.match(JSON.stringify(writer.requests[0]), /Found here \(the server searched before your first word/);
    assert.deepEqual(await status(), { "bone-flute": "found", undertow: "seeded", "reed-purse": "found" });
  } finally { await c.f.db.close(); }
});

// --- decision 9: the fight — the defaults as built, and «dead» written by the combat tool itself ------------------------
test("decision 9: Saves by default (Heroic by choice), the killing blow on, the deadly factor 1.5; goblins, kobolds, bandits and thieves want the purse; a DEX-led melee creature strikes from hiding", async () => {
  const { fightOptions } = await import("../src/lib/fight/options.ts");
  const { DEADLY_FACTOR } = await import("../src/lib/fight/band.ts");
  const { DEFAULT_DEADLY_FACTOR } = await import("../src/lib/leveling/record.ts");
  const { foeBlock } = await import("../src/lib/fight/stat-block.ts");
  const { contourOf, contourLine } = await import("../src/lib/fight/contour.ts");
  assert.deepEqual(fightOptions(null), { mode: "saves", killingBlow: true, partyInstantDeath: false });
  assert.deepEqual(fightOptions({ fightMode: "heroic" }), { mode: "heroic", killingBlow: true, partyInstantDeath: false });
  assert.deepEqual([DEADLY_FACTOR, DEFAULT_DEADLY_FACTOR], [1.5, 1.5]);
  for (const kind of ["goblin", "kobold", "bandit", "thief"]) assert.equal(contourOf(foeBlock({ name: `A ${kind}`, row: { kind, scores: [10, 14, 10, 10, 8, 8] } })).want, "purse", kind);
  const ghoul = foeBlock({ name: "Ghoul", row: { kind: "ghoul", scores: [13, 15, 10, 7, 10, 6] } });
  assert.match(contourLine(["Ghoul"], ghoul, contourOf(ghoul), "en"), /strikes from hiding/);
});

test("decision 9: a companion's third failed death save writes «dead» through the combat tool itself — its own receipt says dead, the record says dead", async () => {
  const { fightParty } = await import("./fight-feel-1-fixture.mjs");
  const c = await fightParty();
  try {
    const combat = (args) => ({ name: "combat", arguments: args });
    const fin = { name: "finish_turn", arguments: { sceneKinds: ["combat"], spotlight: [], playerMoment: false } };
    const start = await c.turn("A wolf!", [{ text: "It lunges.", toolCalls: [
      { name: "upsert_character", arguments: { localKey: "wolf", name: "Grey Wolf", kind: "npc", present: true, hp: 11, maxHp: 11, description: "A wolf (synthetic)." } },
      combat({ action: "start", summary: "The wolf", participantRefs: [c.hero, c.tam, "wolf"], hp: [{ actorRef: "wolf", current: 11, max: 11, ac: 13 }] }), fin] }]);
    assert.equal(start.result.status, "committed", JSON.stringify(c.errors));
    const down = await c.turn("Tam!", [{ text: "Tam falls; the wolf worries him.", toolCalls: [
      { name: "resource", arguments: { actorRef: c.tam, resource: "hp", set: 0, max: 20, reason: "the wolf's bite" } },
      combat({ action: "condition", actorRef: c.tam, deathSave: "fail" }), combat({ action: "condition", actorRef: c.tam, deathSave: "fail" }),
      combat({ action: "condition", actorRef: c.tam, deathSave: "fail" }), fin] }]);
    assert.equal(down.result.status, "committed", JSON.stringify(c.errors));
    const receipts = (await c.row(down.input.operationId)).checkpoint.dmLoop.receipts.filter((row) => row.call.name === "combat");
    assert.deepEqual(receipts.map((row) => row.result.value.conditions.includes("dead")), [false, false, true], "the third failure: dead, in the tool's own result");
    assert.ok(!receipts[2].result.value.conditions.includes("dying"));
    assert.match(receipts[2].result.player, /0✓\/3✗/);
    const row = await c.f.one(`select p.public_resources r from public.rpg_encounter_participants p join public.rpg_encounters e on e.id = p.encounter_id
      where e.campaign_id = $1 and p.entity_id = $2 and e.status = 'active'`, [c.cid, c.tam]);
    const stored = JSON.stringify(row.r);
    assert.match(stored, /"dead"/, "the record says dead");
    assert.doesNotMatch(stored, /"dying"/);
  } finally { await c.f.db.close(); }
});
