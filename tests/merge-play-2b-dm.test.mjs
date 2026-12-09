// MERGE_PLAY_2B Part 3 (docs/stages/MERGE_PLAY_2B.md items 5, 6, 8, 9, 10; MERGE_PLAY_2 amendments 11, 12, 14, 15 and the
// continuations of 9 and 12): the DM's side on the loop's own fixture with a scripted DM — the choice the turn ends on
// (finish_turn choice → the public turn), a thing's revision with its rule (refused without one when it is magical), a
// disposition as a record line, the register and the companions' initiative in the frame, the rules beside the ladder.
import test from "node:test";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { DM_OPTION_DEFAULTS, parseDmOptions, parseDmOptionsPatch } from "../src/lib/gameplay/dm-loop/options.ts";
import { narrationRegister, companionInitiative } from "../src/lib/gameplay/dm-loop/narration-register.ts";
import { PLAYERS_RULES, PLAYERS_RULES_RU, MERGE_PLAY_2_RULES, MERGE_PLAY_2_RULES_RU, MERGE_PLAY_2B_RULES, MERGE_PLAY_2B_RULES_RU, MAP_RECORDS, MAP_RECORDS_RU } from "../src/lib/gameplay/dm-loop/roles.ts";
import { DIFFICULTY_RULE } from "../src/lib/gameplay/dm-loop/difficulty.ts";
import { dmLoopTools } from "../src/lib/gameplay/dm-loop/tools.ts";
import { equippedBonuses, itemMechanics, itemRuleOf, ruleLine, revisedFromOf } from "../src/lib/inventory/model.ts";
import { revisionUndoPlan, revisedItemOf } from "../src/lib/inventory/owner-moves.ts";
import { chip } from "../src/lib/gameplay/dm-loop/receipt-text.ts";
import { TEXTURE_NOT_THINGS, placePaintPrompt } from "../src/lib/live2d/engine/lifecycle.ts";
import { readFileSync } from "node:fs";
import { rejectedCallsMessage } from "../src/lib/gameplay/dm-loop/loop.ts";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const systemText = (request) => request.system.map((block) => block.text).join("\n");
const finish = (extra = {}) => ({ name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false, ...extra } });
const noCheck = async () => ({ untold: [], undeclared: [], costUsdMicros: 0, error: null });

test("item 8 (amendment 14): «Narration: plain · literary» is a DM option, plain by default; each register is a block of the frame", () => {
  assert.equal(DM_OPTION_DEFAULTS.narration, "plain");
  assert.equal(parseDmOptions({}).narration, "plain");
  assert.equal(parseDmOptions({ narration: "literary" }).narration, "literary");
  assert.equal(parseDmOptions({ narration: "purple" }).narration, "plain", "an unknown value reads as the default");
  assert.deepEqual(parseDmOptionsPatch({ narration: "literary" }), { narration: "literary" });
  assert.throws(() => parseDmOptionsPatch({ narration: "purple" }), /options\.narration/);
  const plain = narrationRegister("plain", false);
  for (const rule of [/One or two paragraphs/, /One physical detail per beat/, /Speech inline/, /No stacked metaphors; never a second adjective where one noun/,
    /offer two ways .* and ask/, /What do you do\?/]) assert.match(plain, rule);
  assert.match(narrationRegister("literary", false), /literary/);
  const ru = narrationRegister("plain", true);
  assert.match(ru, /Один-два абзаца/);
  assert.match(ru, /Правила голоса остаются в силе; длина — та же/, "the Russian register keeps VOICE's rules and the same length default");
  assert.equal(narrationRegister(undefined, false), plain, "an older campaign reads the default");
});

test("item 6 (amendment 12): companion initiative at the middle setting — a reason, at most once a turn, never deciding for the hero", () => {
  const normal = companionInitiative("normal", false);
  assert.match(normal, /a thing found, a threat, a choice/);
  assert.match(normal, /at most once a turn, never deciding for the hero/);
  assert.match(companionInitiative(undefined, false), /middle setting/, "absent is the middle");
  assert.match(companionInitiative("normal", true), /не больше раза за ход/);
  assert.match(read("src/components/dm-style-controls.tsx"), /label: "Companion initiative"/);
  assert.match(read("src/lib/campaign-settings.ts"), /companionAgency: "normal"/, "on by default at the middle setting");
});

test("items 5 and 9 (amendments 11, 15) and the crit continuation: the rules close the players' rules, beside the difficulty ladder", () => {
  for (const rule of [/ask that one question and resolve nothing: no roll, no slot or resource spent, no turn of the fight advanced/,
    /The hero arrives at the top of the stairs, not at the desk/, /a door, a descent, a new place with people in it, the first sight of a person who matters/,
    /never answered «the rules don't allow it»/, /The letter of a rule is the ceiling of its effect \(Mage Hand cannot attack or deal damage\)/,
    /spellcasting ability against the target's Dexterity save, hard if the target is watching/, /disadvantage on its next attack, or blinded until the end of its next turn/,
    /Name the cost before the roll \(«it will take your action and the hand's turn»\)/, /critical failure costs something on record/,
    /«Joren: wary → hostile»/, /Prose alone is not a consequence|prose alone is not a consequence/]) assert.match(MERGE_PLAY_2B_RULES, rule);
  // They sit just before MERGE_PLAY_2's block (the difficulty ladder first in it, the length reminder still last).
  assert.ok(PLAYERS_RULES.endsWith(`${MERGE_PLAY_2B_RULES}\n${MERGE_PLAY_2_RULES}`), "beside the ladder, before the closing block");
  assert.ok(MERGE_PLAY_2_RULES.includes(DIFFICULTY_RULE.en), "the ladder is in the next block");
  assert.ok(PLAYERS_RULES_RU.endsWith(`${MERGE_PLAY_2B_RULES_RU}\n${MERGE_PLAY_2_RULES_RU}`), "the Russian twin");
  for (const rule of [/задай этот один вопрос и ничего не разрешай/, /Герой приходит на верх лестницы, а не к столу/, /«правила этого не позволяют»/, /Цену назови до броска/])
    assert.match(MERGE_PLAY_2B_RULES_RU, rule);
  // the continuations of amendment 12: a revision carries its rule; a failed write is never handed to the player
  assert.match(MAP_RECORDS, /a magical change without a rule is refused/);
  assert.match(MAP_RECORDS, /never ask the player to update a record by hand \(«update it in the UI»\)/);
  assert.match(MAP_RECORDS, /«not recorded yet»/);
  assert.match(MAP_RECORDS_RU, /никогда не проси игрока поправить запись вручную/);
});

test("the tools: item takes a rule; finish_turn takes the player's choice (options, a split)", () => {
  const item = dmLoopTools.find((tool) => tool.name === "item");
  assert.deepEqual(Object.keys(item.parameters.properties.rule.properties), ["bonus", "damage", "damageType", "property"]);
  const finishTool = dmLoopTools.find((tool) => tool.name === "finish_turn");
  // FIX_PLAY_1 Amendment 15-cont: the yes/no chip before a roll whose cost is a resource.
  assert.deepEqual(Object.keys(finishTool.parameters.properties.choice.properties), ["options", "split", "ask"]);
  assert.equal(itemRuleOf({ bonus: 1, damage: "1d4", damageType: "fire" }) !== null, true);
  assert.equal(ruleLine({ bonus: 1, damage: "1d4", damageType: "fire" }), "+1, +1d4 fire");
  assert.equal(ruleLine({ bonus: 1, damage: "1d4", damageType: "огонь" }, "ru"), "+1, +1к4 огонь");
  assert.equal(itemRuleOf({ bonus: 0 }), null, "an empty rule is none");
  assert.equal(chip.disposition("en", "Rhylla", null, "murky"), "Rhylla: none → wary");
  assert.equal(chip.disposition("en", "Joren", "murky", "foe"), "Joren: wary → hostile");
  assert.equal(chip.itemRevised("en", "Karlach", "Greataxe", "Hellblood greataxe", "+1, +1d4 fire"), "Changed: Karlach's Greataxe → Hellblood greataxe · +1, +1d4 fire");
});

test("item 7 (amendment 13): both painters' prompts fill the floor and walls with texture, not things", () => {
  assert.match(TEXTURE_NOT_THINGS, /fill the floor and walls with texture, not things — rubble, straw, soot, chains, stains, moss, cracked flags — nothing that a hand could pick up or hide behind/i);
  assert.match(TEXTURE_NOT_THINGS, /no object the sheet does not name/);
  const prompt = placePaintPrompt({ placeName: "The inn", sheet: { summary: "A taproom.", features: [], light: "lamps", timeOfDay: "night", weather: "clear", never: [] }, positions: {}, styleWords: "oil", hasStyleImage: false });
  assert.ok(prompt.includes(TEXTURE_NOT_THINGS), "the scene painter");
  assert.match(read("src/lib/live2d/server/battle.ts"), /TEXTURE_NOT_THINGS,/, "the battle painter");
});

test("the record: a check's success tempers a companion's axe — the revision carries its rule, the changes card names it, the next attack takes the +1", async () => {
  const c = await loopCampaign();
  try {
    const companion = await c.f.mutation("entity.save", c.cid, { kind: "companion", name: "Karlach", details: "A tiefling barbarian.", hp: 40, max_hp: 40,
      stats: { attack: 6 }, resources: {}, conditions: [], equipment_slots: (await c.f.one("select equipment_slots from public.rpg_entities where id=$1", [c.hero])).equipment_slots });
    const config = (await c.f.one("select configuration from rpg_private.runtime_state where campaign_id=$1", [c.cid]))?.configuration
      ?? { profile: "console-basic-v1", controlledEntityIds: [c.hero], presentEntityIds: [c.hero], nearbyStorageIds: [], safeLocationIds: [], itemRules: [] };
    await c.f.one("update rpg_private.runtime_state set configuration=$2::jsonb, revision=revision+1 where campaign_id=$1 returning revision", [c.cid,
      JSON.stringify({ ...config, controlledEntityIds: [...config.controlledEntityIds, companion.id], presentEntityIds: [...new Set([...config.presentEntityIds, companion.id])] })]);
    const given = await c.turn("Karlach shows me her axe.", [{ text: "She sets the greataxe on the table.", toolCalls: [
      { name: "item", arguments: { action: "create", name: "Greataxe", category: "weapon", ownerRef: companion.id, properties: "1d12 slashing, heavy, two-handed", hands: 2 } }, finish()] }],
    { deps: { rollCheck: noCheck } });
    assert.equal(given.result.status, "committed", JSON.stringify(c.errors));
    const axe = (await c.state()).items.find((row) => row.name === "Greataxe");
    // A «+1» with no rule is refused by the record: the DM is told why and asks.
    const refused = await c.turn("I temper her axe with the fluid.", [{ text: "The fluid hisses along the edge. ", toolCalls: [
      { name: "item", arguments: { action: "modify", itemRef: axe.id, name: "Hellblood greataxe +1", reason: "tempered with hellblood" } }] },
    { text: "It takes.", toolCalls: [
      { name: "item", arguments: { action: "modify", itemRef: axe.id, name: "Hellblood greataxe", rarity: "magic", rule: { bonus: 1, damage: "1d4", damageType: "fire", property: "magical" }, reason: "tempered with hellblood" } }, finish()] }],
    { deps: { rollCheck: noCheck } });
    assert.equal(refused.result.status, "committed", JSON.stringify(c.errors));
    const receipts = (await c.row(refused.input.operationId)).checkpoint.dmLoop.receipts.filter((row) => row.call.name === "item");
    assert.equal(receipts[0].result.ok, false);
    assert.match(receipts[0].result.reason, /A magical change to Greataxe needs its rule on the record/);
    assert.match(receipts[0].result.hint, /ask the player/);
    assert.equal(receipts[1].result.ok, true);
    const row = await c.f.one("select name,rarity,detail from public.rpg_items where id=$1", [axe.id]);
    assert.equal(row.name, "Hellblood greataxe");
    assert.deepEqual(itemMechanics(row).rule, { bonus: 1, damage: "1d4", damageType: "fire", property: "magical" }, "the revision on the holder's record");
    assert.equal(revisedFromOf(row).name, "Greataxe", "what it replaced, for the owner's undo");
    const shown = await c.f.runtime(c.cid, "get", { operationId: refused.input.operationId });
    const line = shown.changes.find((change) => change.tool === "item")?.summary;
    assert.equal(line, "Changed: Karlach's Greataxe → Hellblood greataxe · +1, +1d4 fire, magical", "the changes card names the mechanical change");
    // the next attack line that names the axe takes its +1 (outside the fiction's cap, with the thing as its source)
    const worn = await c.f.query("select * from public.rpg_items where campaign_id=$1", [c.cid]);
    const equip = await c.turn("Karlach takes up her axe.", [{ text: "She lifts it.", toolCalls: [{ name: "item", arguments: { action: "equip", itemRef: axe.id } }, finish()] }], { deps: { rollCheck: noCheck } });
    assert.equal(equip.result.status, "committed", JSON.stringify(c.errors));
    const items = await c.f.query("select * from public.rpg_items where campaign_id=$1", [c.cid]);
    assert.deepEqual(equippedBonuses(items, companion.id, "Hellblood greataxe attack"), [{ source: "Hellblood greataxe +1", value: 1 }]);
    assert.deepEqual(equippedBonuses(items, companion.id, "Persuasion"), [], "only a roll that names the weapon");
    assert.ok(worn.length > 0);
    // The owner's undo from the changes card: the thing as the revision found it.
    const current = items.find((item) => item.id === axe.id);
    assert.equal(revisedItemOf(items, line)?.id, axe.id);
    const plan = revisionUndoPlan(current, { language: "en", at: 600, newId: () => "x" });
    assert.equal(plan.ok, true);
    assert.equal(plan.steps[0].payload.name, "Greataxe");
    assert.equal(plan.steps[0].payload.rarity, null);
    assert.equal(plan.steps[0].payload.detail.rule, undefined);
    assert.equal(plan.steps[0].payload.detail.history.at(-1).event, "owner_undo");
    await c.f.mutation("item.save", c.cid, plan.steps[0].payload, current.revision);
    const undone = await c.f.one("select name,rarity,detail from public.rpg_items where id=$1", [axe.id]);
    assert.equal(undone.name, "Greataxe", "the owner's correction route takes it");
    assert.equal(itemMechanics(undone).rule, null);
    assert.equal(undone.rarity, null);
    assert.equal(revisionUndoPlan({ ...current, detail: {} }, { language: "en", at: 0, newId: () => "x" }).ok, false, "nothing to take back");
  } finally { await c.f.db.close(); }
});

test("the record: a disposition is a record line; the turn's choice reaches the public turn (amendment 11)", async () => {
  const c = await loopCampaign({ legacyVoiceLayer: true });
  try {
    const played = await c.turn("I cast magic missile at level 3.", [{ text: "Five darts of light gather at your fingers. Where do they go — the cultist by the door, the one at the altar, or both?", toolCalls: [
      { name: "upsert_character", arguments: { ref: c.npc, relation: { group: "murky", note: "watches the hero's hands" } } },
      finish({ choice: { options: ["the cultist by the door", "the cultist at the altar", "the cultist by the door"], split: 5 } })] }],
    { deps: { rollCheck: noCheck } });
    assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
    const shown = await c.f.runtime(c.cid, "get", { operationId: played.input.operationId });
    assert.deepEqual(shown.choice, { options: ["the cultist by the door", "the cultist at the altar"], split: 5 }, "distinct options and the split");
    assert.equal(shown.checks.length, 0, "a question, no roll");
    const npc = (await c.state()).entities.find((row) => row.id === c.npc);
    assert.ok(shown.changes.some((change) => change.summary === `${npc.name}: none → wary`), JSON.stringify(shown.changes));
    const plain = await c.turn("I look around.", [{ text: "Quiet.", toolCalls: [finish({ choice: { options: ["only one"] } })] }], { deps: { rollCheck: noCheck } });
    const quiet = await c.f.runtime(c.cid, "get", { operationId: plain.input.operationId });
    assert.equal(quiet.choice, undefined, "a single option is no choice");
    // the frame: the register (plain by default) and the companions' initiative
    const prompt = systemText(played.model.requests[0]);
    assert.match(prompt, /Narration register: plain/);
    const current = await c.settings.read();
    await c.settings.save({ expectedRevision: current.revision, runtime: current.runtime, dmTurn: current.dmTurn, options: { narration: "literary" } });
    const literary = await c.turn("I wait.", [{ text: "Time.", toolCalls: [finish()] }], { deps: { rollCheck: noCheck } });
    assert.match(systemText(literary.model.requests[0]), /Narration register: literary/);
  } finally { await c.f.db.close(); }
});

test("found on the fixture turns: a roll's untold outcome asked in the same round as a refused call — the retry note no longer forbids the text", async () => {
  assert.match(rejectedCallsMessage([{ name: "note_world", reason: "x" }]), /no more narration text/, "the plain retry is unchanged");
  assert.doesNotMatch(rejectedCallsMessage([{ name: "note_world", reason: "x" }], { outcomePending: true }), /no more narration text/);
  assert.match(rejectedCallsMessage([{ name: "note_world", reason: "x" }], { outcomePending: true }), /tell the outcome of the roll as text, as asked above/);
  const c = await loopCampaign();
  try {
    const played = await c.turn("I try to talk Joren into opening his cellar.", [
      { text: "Joren's rag slows on the bar.", toolCalls: [
        { name: "roll", arguments: { formula: "1d20", reason: "Persuasion: open the cellar", actorRef: c.hero, visibility: "player", dc: 13, kind: "skill" } }] },
      // after the die: the records and a bare finish, one of them refused (an unknown content mark)
      { toolCalls: [{ name: "note_world", arguments: { kind: "content", key: "no-such-mark", operation: "set", value: "x" } }, finish()] },
      { text: "He shakes his head. «Not tonight, and not for you.»", toolCalls: [finish()] },
    ], { dice: [1], deps: { rollCheck: noCheck } });
    assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
    const row = await c.row(played.input.operationId);
    const notes = played.model.requests[2].messages.filter((m) => m.role === "user").map((m) => m.text);
    // FIX_PLAY_1: the outcome is asked by the refused finish_turn of the same round (its result goes back as an error).
    const refused = played.model.requests[2].messages.flatMap((m) => m.role === "tool_results" ? m.results : [])
      .filter((r) => r.isError && /The roll's outcome is not told/.test(r.output));
    assert.equal(refused.length, 1, "the outcome is asked");
    const retry = notes.find((text) => /The server rejected/.test(text));
    assert.ok(retry, "the refused call goes back");
    assert.doesNotMatch(retry, /no more narration text/, "the retry does not overrule the ask");
    assert.match(row.narration, /Not tonight/, "the outcome reaches the story");
  } finally { await c.f.db.close(); }
});

test("the migration is additive: the public turn wrapped once more, nothing else", () => {
  const sql = read("supabase/migrations/202612080901_merge_play_2b_choice.sql");
  assert.match(sql, /rename to runtime_public_turn_before_choice/);
  assert.match(sql, /'choice',t\.checkpoint#>'\{dmLoop,meta,choice\}'/);
  assert.doesNotMatch(sql, /\bdelete\b|\bdrop\b|\btruncate\b|alter table/i);
});
