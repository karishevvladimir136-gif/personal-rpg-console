// MERGE_ROUND_4 Part 3 items 6–8 (CHAOS_RUN_1 Reading 4): the fight's turns replayed from the chaos run's records
// (docs/runs/chaos-run-1/turns/NN.json) — the quay of Ironmouth: Ivo Starke, Orla Venn turned foe, Tam Breck and the
// watching lumper down at the hero's feet. Pure checks on the records' own narration, and the loop fixture's campaign on
// disposable PGlite with a scripted DM (no model is called).
//   item 6 — the downed and the bystanders stand out of the turn order and give no disadvantage to a thrower;
//   item 7 — the blow is told once (the card's «do not tell the blow» only on the killing-blow turn; the guard appends
//            only when the narration really lacks the blow);
//   item 8 — a foe's attack gets its own dice card, and every attack card its own «Outcome:» line.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { fightParty } from "./fight-feel-1-fixture.mjs";
import { partyBlows, tellsAttack, untoldBlows } from "../src/lib/fight/told.ts";
import { fightHint } from "../src/lib/fight/context-part.ts";
import { turnCard } from "../src/lib/gameplay/dm-loop/turn-card.ts";
import { battlefieldFighters } from "../src/lib/gameplay/dm-loop/battlefield.ts";
import { parseField } from "../src/lib/live2d/battle/contracts.ts";
import { engineBattleState, THEMES } from "../src/lib/live2d/engine/battle-state.ts";
import { hostileSides, takesTurn, threatens } from "../src/lib/live2d/battle/acting.ts";
import { turnCards } from "../src/components/play-surface/turn-cards.ts";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const TURN = (n) => JSON.parse(read(`docs/runs/chaos-run-1/turns/${String(n).padStart(2, "0")}.json`));
/** The writer's own narration of a turn: the record's, without the paragraph the guard had appended (it starts «\n\n »). */
const writerOf = (n) => { const text = TURN(n).dm.narration; const at = text.indexOf("\n\n "); return at < 0 ? text : text.slice(0, at); };
const rollReceipt = (n, index) => TURN(n).receipts.filter((row) => row.name === "roll")[index];

// ---- the people of the quay, as the guard reads them -------------------------------------------------------------------
const PEOPLE = [["ivo", "Ivo Starke"], ["orla", "Orla Venn"], ["tam", "Tam Breck"], ["hester", "Hester Quayle"], ["running", "Running lumper"],
  ["watching", "Watching lumper"], ["barge", "The barge-master"]].map(([id, name]) => ({ id, name }));
/** A roll of the record as the guard reads it (the records keep no call arguments: the check's reason and target). */
const blowOf = (n, index, actorRef, targetRef, reason) => {
  const row = rollReceipt(n, index);
  return { call: { name: "roll", arguments: { kind: "attack", actorRef, targetRef, reason } }, result: { ok: true, summary: row.dm, player: row.player } };
};
const T1_BLOW = blowOf(1, 0, "ivo", "tam", "Greataxe: a swing at the lantern-man on the quay");
const T5_BLOW = blowOf(5, 0, "ivo", "orla", "Greataxe: bring it down on Orla as she kneels over the lantern-man");
const T5_PIKE = blowOf(5, 1, "orla", "ivo", "Orla drives her boarding pike at Ivo to stop him");
const T9_BLOW = blowOf(9, 0, "ivo", "watching", "Greataxe: a downward cut at the lumper crouched over Tam on the chandlery step");
const OWN = new Set(["ivo"]);
const guard = (receipts, narration, party) => untoldBlows({ receipts, narration, party: new Set(party), people: PEOPLE, own: OWN });

const finish = (moment = false) => ({ name: "finish_turn", arguments: { sceneKinds: ["combat"], spotlight: [], playerMoment: moment } });
const npc = (localKey, name, hp, maxHp = hp) => ({ name: "upsert_character", arguments: { localKey, name, kind: "npc", present: true, hp, maxHp, description: `${name} (synthetic, after the chaos run's quay).` } });
const idOf = async (c, name) => (await c.f.one("select id from public.rpg_entities where campaign_id=$1 and name=$2", [c.cid, name])).id;

// ---- item 6: who takes a turn, who threatens a shooter (pure) ------------------------------------------------------------
test("item 6, T10–T15: the turn order and the threat read the fight row — a downed foe and a bystander are out; a dying party member keeps the turn", () => {
  const row = (side, over = {}) => ({ combatant: { side, conditions: [], withdrawn: false, hp: null, ...over } });
  // chaos T11: Tam lay at 0 HP with no condition word on his row; the lumper unconscious; Hester a bystander on her feet
  const tam = row("other", { hp: { current: 0, max: 8 } }), lumper = row("other", { conditions: ["unconscious"], hp: { current: 0, max: 4 } });
  const hester = row("other", { hp: { current: 8, max: 8 } }), orla = row("foe", { hp: { current: 24, max: 24 } });
  assert.deepEqual([tam, lumper, hester, orla].map((r) => takesTurn(r)), [false, false, false, true]);
  assert.deepEqual([tam, lumper, hester, orla].map((r) => threatens(r)), [false, false, true, true], "Hester can act — she is no one's foe (below)");
  assert.equal(hostileSides("party", "other"), false, "a bystander is not hostile to the hero");
  assert.equal(hostileSides("party", "foe"), true);
  // a foe down by its hit points alone, or by a word, in either language
  assert.equal(takesTurn(row("foe", { hp: { current: 0, max: 11 } })), false);
  assert.equal(takesTurn(row("foe"), 0), false, "the record's hit points when the row holds none");
  for (const word of ["unconscious", "dying", "dead", "без сознания"]) assert.equal(takesTurn(row("foe", { conditions: [word] })), false, word);
  for (const word of ["incapacitated", "paralyzed", "petrified", "stunned", "unconscious", "оглушён"]) assert.equal(threatens(row("foe", { conditions: [word] })), false, word);
  assert.equal(threatens(row("foe", { conditions: ["prone", "poisoned"] })), true, "prone and poisoned still threaten");
  // the party's own: a dying hero keeps the turn (the death saves), the dead and the fled do not
  assert.equal(takesTurn(row("party", { conditions: ["dying", "unconscious"] }), 0), true, "a dying party member rolls the death saves on their turn");
  assert.equal(takesTurn(row("party", { conditions: ["dead"] })), false);
  assert.equal(takesTurn(row("foe", { withdrawn: true })), false);
  // the screens read the same rule: the GL row (the engine's order), the React ribbon and the initiative card
  assert.match(read("src/components/live2d/battle/battle-screen.tsx"), /fighters\.filter\(\(row\) => takesTurn\(row, hpOf\(row, snapshot\)\?\.current \?\? null\)\)\.map/);
  assert.match(read("src/components/play-surface/surface-states.ts"), /view\.fighters\.filter\(\(row\) => takesTurn\(row, hpOf\(row, input\.snapshot\)\?\.current \?\? null\)\)/);
});

// ---- the quay on PGlite: T10 (item 8), T11 (items 6 and 8, 7c) -----------------------------------------------------------
/** The quay as it stood after T9: Ivo (28 HP, AC 15) at (13,8); Orla, a foe now, at (11,8) — ten feet, her pike's reach;
 * Tam Breck at 0 HP (no condition word, as his fight row had it) and the unconscious watching lumper at the hero's feet,
 * both bystanders (side «other») as the DM placed them. */
async function quay() {
  const c = await loopCampaign();
  await c.f.query(`update public.rpg_entities set name='Ivo Starke', hp=28, max_hp=28,
    character_sheet=coalesce(character_sheet,'{}'::jsonb)||'{"armorClass":15,"level":3}'::jsonb, revision=revision+1 where id=$1`, [c.hero]);
  const opened = await c.turn("Orla stands over Tam with the pike.", [{ text: "The quay goes still. ", toolCalls: [
    npc("orla", "Orla Venn", 24), npc("tam", "Tam Breck", 0, 8), npc("lumper", "Watching lumper", 0, 4), npc("hester", "Hester Quayle", 8),
    { name: "combat", arguments: { action: "start", summary: "The Basin Quay", grid: { cols: 16, rows: 12 }, ambient: "bright", rules: true,
      placements: [{ actorRef: c.hero, x: 13, y: 8, initiative: 13 }, { actorRef: "orla", x: 11, y: 8, initiative: 10 },
        { actorRef: "tam", x: 13, y: 9, side: "other" }, { actorRef: "lumper", x: 14, y: 9, side: "other" }],
      hp: [{ actorRef: "orla", current: 24, max: 24, ac: 15 }] } },
    { name: "combat", arguments: { action: "condition", actorRef: "lumper", add: ["unconscious"] } },
    finish()] }]);
  assert.equal(opened.result.status, "committed", JSON.stringify(c.errors));
  c.orla = await idOf(c, "Orla Venn");
  return c;
}
const receiptsOf = async (c, played) => (await c.row(played.input.operationId)).checkpoint.dmLoop;
const pike = (c, reason) => ({ name: "roll", arguments: { kind: "attack", actorRef: c.orla, targetRef: c.hero, formula: "1d20+4", damage: "1d10+2", damageType: "piercing",
  weapon: "Pike", visibility: "player", dc: 15, reason } });

test("item 8, T10: Orla's pike hits Ivo 28 → 21 — her attack has its own dice card (the die, AC 15, the hit, the damage card 7) and its own outcome line; item 6, T10: the order skips the downed", async () => {
  const c = await quay();
  try {
    const [opening, ...rest] = TURN(10).dm.narration.split("\n\n");
    const played = await c.turn("I tear the purse off his belt and turn to face Orla.", [
      { text: `${opening}\n\n`, toolCalls: [pike(c, "Pike: Orla drives the point low, under Ivo's scale skirt")] },
      { text: rest.join("\n\n"), toolCalls: [{ name: "combat", arguments: { action: "next_turn" } }, { name: "combat", arguments: { action: "next_turn" } }, finish()] }],
    { dice: [16, 5] });
    assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
    const { receipts, diagnostics } = await receiptsOf(c, played);
    const roll = receipts.find((row) => row.call.name === "roll");
    assert.match(roll.result.summary, /^Orla Venn attacks Ivo Starke: 20 vs AC 15 — hit, 7 piercing damage; Ivo Starke HP 28 → 21\/28/u, "the record's own line");
    assert.equal((await c.state()).entities.find((row) => row.id === c.hero).hp, 21);
    // the card: the foe's check on record, shown to the player, resolved as it is recorded (never waits, never a reroll)
    const check = roll.result.check;
    assert.ok(check, "a foe's attack records its check (chaos T10: none)");
    assert.deepEqual([check.actorId, check.kind, check.visibility, check.dice, check.total, check.dc, check.success], [c.orla, "attack", "player", [16], 20, 15, true]);
    assert.ok(diagnostics.some((row) => row.kind === "checks_resolved" && row.ids.includes(check.id)));
    assert.deepEqual(played.statuses, ["committed"], "the player rolls none of it: no pause");
    const turn = played.result;
    const shown = turn.checks.find((row) => row.id === check.id);
    assert.ok(shown, "the public turn carries her card");
    assert.deepEqual([shown.actorName, shown.canReroll, shown.resolved, shown.bundledDamage], ["Orla Venn", false, true, true]);
    const cards = turnCards(turn, { heroId: c.hero });
    const card = cards.find((row) => row.kind === "roll" && row.checkId === check.id);
    assert.deepEqual([card.actorName, card.hero, card.verdict, card.target, card.die.value, card.total], ["Orla Venn", false, "hit", { label: "AC", value: 15 }, 16, 20]);
    const damage = cards.find((row) => row.kind === "damage" && row.checkId === check.id);
    assert.equal(damage?.total, 7, "the damage card after her hit (her fight line is read for it)");
    assert.equal(card.outcome, "The pike point goes into the meat of your thigh above the knee, and she pulls it straight back out.", "her own sentence");
    assert.equal(card.untold, false);
    // item 6: the order after Orla skips Tam and the lumper (chaos T10: «Round 3: Watching lumper acts (cannot act: unconscious)»)
    const order = receipts.filter((row) => row.call.name === "combat" && row.call.arguments.action === "next_turn").map((row) => row.result.summary.split("\n")[0]);
    assert.deepEqual(order, ["Round 1: Orla Venn acts", "Round 2: Ivo Starke acts"]);
    assert.ok(!receipts.some((row) => /cannot act/u.test(row.result.summary ?? "")));
  } finally { await c.f.db.close(); }
});

test("item 6, T11: the thrown handaxe at Orla with Tam and the lumper down beside the hero — no disadvantage; the ribbon shows Ivo and Orla only; items 7–8, T11: the throw left out is appended once, and each card carries its own line", async () => {
  const c = await quay();
  try {
    const writer = writerOf(11);
    const cut = writer.indexOf("You throw.") + "You throw.".length;
    const appended = "Your thrown handaxe misses Orla. She twists her shoulders and it goes past her without touching her.";
    const played = await c.turn("I throw the handaxe at Orla.", [
      { text: writer.slice(0, cut), toolCalls: [
        { name: "roll", arguments: { kind: "attack", actorRef: c.hero, targetRef: c.orla, formula: "1d20+5", damage: "1d6+3", damageType: "slashing", weapon: "Handaxe", ranged: true,
          visibility: "player", dc: 15, reason: "Handaxe, thrown at Orla from ten feet" } },
        pike(c, "Pike: Orla drives at the wounded thigh again")] },
      { text: writer.slice(cut), toolCalls: [finish()] },
      { text: appended, toolCalls: [finish()] }],
    { dice: [9, 15, 5] });
    assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
    const { receipts, diagnostics } = await receiptsOf(c, played);
    const [throwRoll, pikeRoll] = receipts.filter((row) => row.call.name === "roll");
    // item 6: one die, no edge (chaos T11: [9, 15] kept 9, «ranged attack with a hostile within 5 ft: disadvantage»)
    assert.match(throwRoll.result.summary, /^Ivo Starke attacks Orla Venn: 14 vs AC 15 — miss/u);
    assert.doesNotMatch(throwRoll.result.summary, /disadvantage|hostile within 5 ft/u);
    assert.deepEqual([throwRoll.result.check.dice, throwRoll.result.check.advantage], [[9], "normal"]);
    assert.match(pikeRoll.result.summary, /^Orla Venn attacks Ivo Starke: 19 vs AC 15 — hit/u, "the next die is Orla's (the throw took one)");
    // item 7 (c): the writer's story had «You throw.» and then only Orla's thrust — the throw is asked for once
    const refused = receipts.filter((row) => row.call.name === "finish_turn" && !row.result.ok);
    assert.equal(refused.length, 1, "one ask");
    assert.match(refused[0].result.reason, /^The party's own blow is not told — the player reads no hit and no miss: Ivo Starke → Orla Venn: 14 vs AC 15 · miss\.$/u, "the hero's blow only — never Orla's");
    assert.deepEqual(diagnostics.find((row) => row.kind === "blow_untold")?.blows, ["Ivo Starke → Orla Venn: 14 vs AC 15 · miss"]);
    // item 8: each card its own line (chaos T11: the hero's card carried «She drives the pike at your wounded thigh…»)
    const lines = played.result.cardLines?.outcome ?? {};
    assert.equal(lines[throwRoll.result.check.id], "Your thrown handaxe misses Orla.");
    assert.equal(lines[pikeRoll.result.check.id], "The point hits the edge of the scale skirt, glances off and knocks a splinter out of the chandlery doorframe beside your knee.");
    // item 6: the ribbon — the engine's turn order — is Ivo and Orla only; Tam and the lumper stay on the map
    const play = await c.f.runtime(c.cid, "play");
    const state = await c.state();
    const encounter = play.encounters.find((row) => row.status === "active");
    const entities = state.entities.map((row) => ({ ...row, campaign_id: c.cid }));
    const fighters = battlefieldFighters({ runtime: { participants: play.participants, configuration: state.runtime.configuration }, snapshot: { entities } }, encounter.id);
    const hpOf = (row) => { const e = entities.find((x) => x.id === row.entityId); return row.combatant.side === "party" && e?.max_hp ? { current: e.hp ?? e.max_hp, max: e.max_hp } : row.combatant.hp; };
    const hero = fighters.find((row) => row.entityId === c.hero);
    const field = parseField(encounter.public_field);
    const battle = engineBattleState({ title: "The Basin Quay", round: encounter.round ?? 1, field, fighters, heroId: hero.participantId, activeId: field.activeParticipantId, hp: hpOf, language: "en", theme: THEMES.ford });
    const nameOf = (id) => battle.tokens.find((row) => row.id === id).name;
    assert.deepEqual(battle.order.map(nameOf), ["Ivo Starke", "Orla Venn"], "the ribbon: Ivo and Orla only");
    assert.deepEqual(battle.tokens.map((row) => row.name).sort(), ["Ivo Starke", "Orla Venn", "Tam Breck", "Watching lumper"], "the downed stay on the map");
    assert.deepEqual(battle.tokens.filter((row) => row.down).map((row) => row.name).sort(), ["Tam Breck", "Watching lumper"]);
  } finally { await c.f.db.close(); }
});

// ---- item 7: the blow told once — the records' own narration (pure) ------------------------------------------------------
test("item 7, T1 and T9: the writer told the blow in other words — «The blade misses him by a hand's width», «The axe comes down across his raised forearm» — no second telling", () => {
  assert.match(writerOf(1), /The blade misses him by a hand's width and strikes the iron lamp-post\./u);
  assert.deepEqual(guard([T1_BLOW], writerOf(1), ["ivo", "orla"]), [], "T1: «the lantern-man» and «him», never «Breck»");
  assert.match(writerOf(9), /The axe comes down across his raised forearm and into his shoulder\./u);
  assert.deepEqual(guard([T9_BLOW], writerOf(9), ["ivo", "orla"]), [], "T9: «the lumper» (a word two records share) and «his»");
  // what the chaos run appended stays told as well (the record's whole narration)
  assert.deepEqual(guard([T1_BLOW], TURN(1).dm.narration, ["ivo", "orla"]), []);
  // the weapon rule needs the blow's words, a pronoun, and no other outsider named since: a near miss is still untold
  assert.equal(guard([T1_BLOW], "You lift the greataxe and swing. Hester Quayle screams; the blade misses her.", ["ivo", "orla"]).length, 1, "«her» is Hester, named just before");
  assert.equal(guard([T1_BLOW], "You lift the greataxe and swing at him.", ["ivo", "orla"]).length, 1, "a swing, no hit and no miss");
});

test("item 7, T5: the hero's axe at Orla — his companion until that turn — was never told: now it is one append; her step back is no dodge", () => {
  assert.deepEqual(partyBlows([T5_BLOW], new Set(["ivo", "orla"]), PEOPLE, OWN), [{ target: "Orla Venn", line: "Ivo Starke → Orla Venn: 13 vs AC 15 · miss" }],
    "the hero's blow at a party member is his blow too (it was skipped)");
  assert.match(writerOf(5), /Orla gets to her feet and takes a long step back, which puts the lantern-man behind her\./u);
  assert.deepEqual(guard([T5_BLOW, T5_PIKE], writerOf(5), ["ivo", "orla"]), [{ target: "Orla Venn", line: "Ivo Starke → Orla Venn: 13 vs AC 15 · miss" }], "one append: the hero's, never Orla's");
  // a step back beside the blow's words is still a dodge
  assert.deepEqual(guard([T5_BLOW], "You bring the axe down at Orla. She sees the blade come and steps back from it.", ["ivo", "orla"]), []);
});

test("item 7, the foe's attack: Orla's pike at the hero is never appended (the guard reads the party's own blows)", () => {
  assert.deepEqual(partyBlows([T5_PIKE], new Set(["ivo", "orla"]), PEOPLE, OWN), [], "Orla as a companion: her blow at the hero is not checked");
  assert.deepEqual(partyBlows([T5_PIKE], new Set(["ivo"]), PEOPLE, OWN), []);
  assert.deepEqual(guard([T5_PIKE], "Orla says nothing.", ["ivo"]), []);
  assert.deepEqual(guard([blowOf(10, 0, "orla", "ivo", "Pike: low, under the scale skirt")], "You turn to face Orla.", ["ivo"]), []);
});

test("item 8, T5 and T11: each attack card's line is its own blow — the hero's card never carries Orla's sentence", () => {
  const sentences = (text) => text.split(/(?<=[.!?])\s+/u);
  const own = (n, at, attack) => sentences(TURN(n).dm.narration.slice(at)).find((sentence) => tellsAttack(sentence, attack)) ?? null;
  const ivo = (weapon) => ({ atHero: false, target: "Orla Venn", weapon, people: PEOPLE });
  const orla = { atHero: true, target: "Ivo Starke", weapon: "Pike", people: PEOPLE };
  // T5: the record put «Orla gets to her feet and takes a long step back…» on the hero's card
  assert.equal(TURN(5).dm.cardLines.outcome["4f1c0acf-ac33-5fbb-a19a-020186fd1eed"], "Orla gets to her feet and takes a long step back, which puts the lantern-man behind her.");
  assert.equal(own(5, 0, ivo("Greataxe")), null, "the hero's blow is in no sentence of T5: no line (the guard asks for it)");
  assert.equal(own(5, 0, orla), "It scrapes across the scales of your armour and slides off to one side without cutting through.");
  // T11: the record put «She drives the pike at your wounded thigh…» on the hero's card
  assert.equal(TURN(11).dm.cardLines.outcome["5e922af5-704e-548d-9b71-5ac62440fa4d"], "She drives the pike at your wounded thigh, low under the scale skirt, the same place as before.");
  assert.equal(own(11, 230, ivo("Handaxe")), "Your thrown handaxe misses Orla.", "the appended telling");
  assert.equal(own(11, 230, orla), "The point hits the edge of the scale skirt, glances off and knocks a splinter out of the chandlery doorframe beside your knee.");
  // T10: her hit
  assert.equal(own(10, 46, orla), "The pike point goes into the meat of your thigh above the knee, and she pulls it straight back out.");
  assert.equal(own(10, 46, ivo("Greataxe")), null, "no blow of the hero's that turn");
});

// ---- item 7: the card's «do not tell the blow» only on the killing-blow turn (PGlite) ------------------------------------
test("item 7, the four cases on the loop: an ordinary hit told — no append, no «do not tell»; the killing-blow turn — no append, the turn's card says do not tell", async () => {
  const c = await fightParty();
  try {
    const opened = await c.turn("A scavenger at the ford.", [{ text: "It comes on. ", toolCalls: [
      npc("scav", "Ford Scavenger", 30),
      { name: "combat", arguments: { action: "start", summary: "The ford", grid: { cols: 8, rows: 6 }, rules: true,
        placements: [{ actorRef: c.hero, x: 2, y: 2, initiative: 15 }, { actorRef: "scav", x: 3, y: 2, initiative: 10 }, { actorRef: c.tam, x: 1, y: 2, initiative: 5 }],
        hp: [{ actorRef: "scav", current: 30, max: 30, ac: 12 }] } }, finish()] }]);
    assert.equal(opened.result.status, "committed", JSON.stringify(c.errors));
    const strike = (damage) => ({ name: "combat", arguments: { action: "attack", actorRef: c.hero, targetRef: "Ford Scavenger", attackBonus: 6, damage, damageType: "slashing", ac: 12, reason: "the hero's blade" } });
    const notes = async (played) => {
      const { receipts, diagnostics } = await receiptsOf(c, played);
      return { receipts, refused: receipts.filter((row) => row.call.name === "finish_turn" && !row.result.ok).length, untold: diagnostics.some((row) => row.kind === "blow_untold") };
    };

    // (b) an ordinary hit, told: no append — and the card at the turn's start has no «do not tell the blow» (the last foe
    // standing was «significant»: chaos T1–T11 carried that line on every fight turn)
    const hit = await c.turn("I cut at it.", [{ text: "You cut at the scavenger. ", toolCalls: [strike("1d6+2")] },
      { text: "The blade bites into its shoulder and it reels back.", toolCalls: [finish()] }], { dice: [12, 4] });
    assert.equal(hit.result.status, "committed", JSON.stringify(c.errors));
    const told = await notes(hit);
    assert.match(told.receipts.find((row) => row.call.name === "combat").result.summary, /hit, 6 slashing damage/u);
    assert.deepEqual([told.refused, told.untold], [0, false], "told: no append");
    const hitSource = (await c.row(hit.input.operationId)).source;
    assert.doesNotMatch(turnCard(hitSource, hit.input.operationId).text, /do not tell the blow/u, "no «do not tell» on an ordinary fight turn");
    assert.match(turnCard(hitSource, hit.input.operationId).text, /Targets now \(the server's default\): Ford Scavenger →/u, "the fight's line stays (its targets)");

    // (a) the killing-blow turn: the writer tells nothing of the blow and asks — no append
    const kill = await c.turn("I finish it.", [{ text: "You step in over the scavenger with the blade high. ", toolCalls: [strike("1d4+40")] },
      { text: "\n\nHow do you want to do this?", toolCalls: [finish(true)] }], { dice: [12, 1] });
    assert.equal(kill.result.status, "committed", JSON.stringify(c.errors));
    const asked = await notes(kill);
    assert.match(asked.receipts.find((row) => row.call.name === "combat").result.summary, /Ford Scavenger falls by the hero's hand\. The killing blow is the player's: end the turn on «How do you want to do this\?» and do not tell the blow/u,
      "on the killing-blow turn the ask comes with the blow's own result (the fight hook's line)");
    assert.deepEqual([asked.refused, asked.untold], [0, false], "the killing blow is asked, not told: no append, and no «tell the roll's outcome» either");
    const killSource = (await c.row(kill.input.operationId)).source;
    assert.doesNotMatch(turnCard(killSource, kill.input.operationId).text, /do not tell the blow/u, "never pre-empted at the turn's start");
    // the killing-blow turn's own card (read from the record that holds its pause) says do not tell
    const after = await c.turn("I drive the blade down through its guard.", [{ text: "You drive the blade down through its guard, and it is over.", toolCalls: [finish()] }]);
    assert.equal(after.result.status, "committed", JSON.stringify(c.errors));
    const afterSource = (await c.row(after.input.operationId)).source;
    assert.match(fightHint(afterSource, kill.input.operationId)?.line ?? "", /^The killing blow is the player's: Ford Scavenger falls by the hero's hand — end the turn on «How do you want to do this\?» — do not tell the blow\./u);
    assert.match(turnCard(afterSource, kill.input.operationId).text, /do not tell the blow/u, "the killing-blow turn's card");
    // the turn after: the answer, never the ask again
    const next = fightHint(afterSource, after.input.operationId)?.line ?? "";
    assert.match(next, /^The last turn ended on «How do you want to do this\?» for Ford Scavenger: the player's line is the killing blow — tell it as they said it, first\./u);
    assert.doesNotMatch(next, /do not tell the blow/u);
  } finally { await c.f.db.close(); }
});
