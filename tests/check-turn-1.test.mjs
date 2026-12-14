// CHECK_TURN_1 Part 1 (docs/stages/CHECK_TURN_1.md on claude/handoff): the turn ends on the check; the player rolls; the
// outcome is the next turn. The DM's `ask_check` ends its turn on a check of the hero's; the card's Roll button sends the
// next game turn, whose server rolls the check through the real `roll` (receipt 0, fair dice, never twice) and opens the
// DM's conversation with the result; any other line withdraws it. Synthetic fixtures only: the loop campaign of
// tests/dm-loop-fixture.mjs (Rowan), a guard at a gate, a porter named Tam.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { askAnswerLine, askBefore, askResultLine, askStateOf, isAskAnswer, askedCheckOf } from "../src/lib/gameplay/asked-check.ts";
import { askTail, mergeMeta, tailNarrates } from "../src/lib/gameplay/dm-loop/check-turn.ts";
import { rollTextOffsets } from "../src/lib/gameplay/dm-loop/loop.ts";
import { CHECK_TURN_LINES_EN, CHECK_TURN_LINES_RU, LEAN_LAYER_EN, LEAN_LAYER_RU, ORDER_LINE_EN, ORDER_LINE_RU, PLAYER_LINES_EN, PLAYER_LINES_RU, leanLayer } from "../src/lib/gameplay/dm-loop/lean-layer.ts";
import { dmLoopTools } from "../src/lib/gameplay/dm-loop/tools.ts";
import { runTwoPassTurn, resumeTwoPassTurn } from "../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { randomUUID } from "node:crypto";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
import { FIGHT_LINES_EN, FIGHT_LINES_RU } from "../src/lib/fight/layer.ts";

const finish = (extra = {}) => ({ name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false, ...extra } });
const noCheck = async () => ({ untold: [], undeclared: [], costUsdMicros: 0, error: null });
const ask = (actorRef, extra = {}) => ({ name: "ask_check", arguments: { reason: "Persuasion: talk the guard into opening the gate", actorRef, difficulty: "hard", ...extra } });
const GUARD = "You step up to the gate. The guard holds his halberd across it and waits for you to speak.";

async function askingTurn(c, extra = {}) {
  const played = await c.turn("I try to talk the guard into letting me through.", [{ text: GUARD, toolCalls: [ask(c.hero, extra)] }], { deps: { rollCheck: noCheck } });
  assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
  return played;
}

// ---- the rules both sides read (asked-check.ts) ----

const AT = (minutes) => new Date(Date.UTC(2026, 11, 9, 12, minutes)).toISOString();
const ASK = { id: "a1", actorId: "h", actorName: "Rowan", kind: "skill", reason: "Persuasion: the gate", skill: "Persuasion", difficulty: "hard", dc: null,
  modifier: 3, addends: [{ source: "Persuasion", value: 3, kind: "sheet" }], advantage: "normal", advantageReason: null, roll: { formula: "1d20" } };
const turn = (id, minutes, extra = {}) => ({ id, mode: "game", status: "committed", input: "a line", created_at: AT(minutes), canRetry: false, ...extra });

test("the answer line is the die and the reason; only it answers", () => {
  assert.equal(askAnswerLine(ASK), "🎲 Persuasion: the gate");
  assert.ok(isAskAnswer(" 🎲  Persuasion:  the gate ", ASK));
  assert.ok(!isAskAnswer("I say nothing after all", ASK));
});

test("the result line the DM reads: the check, the total against the difficulty in words, the verdict, a natural 20 or 1", () => {
  assert.equal(askResultLine(ASK, { total: 23, success: true, natural: "crit" }, "en"), "Persuasion 23 against hard: success; natural 20");
  assert.equal(askResultLine({ ...ASK, skill: null, reason: "Убеждение: ворота" }, { total: 4, success: false, natural: "fumble" }, "ru"), "Убеждение 4 против трудно: провал; натуральная 1");
  assert.equal(askResultLine({ ...ASK, difficulty: null, dc: 15 }, { total: 15, success: true }, "en"), "Persuasion 15 against 15: success", "the number only when the DM gave one");
});

test("the window: open after the asking turn; the Roll line answers it, any other game line withdraws it; a council line leaves it open", () => {
  const asking = turn("t1", 1, { askedCheck: ASK });
  assert.deepEqual(askStateOf([asking], "t1"), { state: "open", by: null });
  assert.equal(askBefore([asking], { operationId: "t2", mode: "game", input: askAnswerLine(ASK) }).answered, true);
  assert.equal(askBefore([asking], { operationId: "t2", mode: "game", input: "I say nothing after all" }).answered, false);
  assert.equal(askBefore([asking], { operationId: "t2", mode: "companion", input: askAnswerLine(ASK) }), null, "a council line neither answers nor withdraws");
  const council = turn("c1", 2, { mode: "companion" });
  assert.deepEqual(askStateOf([asking, council], "t1"), { state: "open", by: null });
  assert.equal(askBefore([asking, council], { operationId: "t2", mode: "game", input: askAnswerLine(ASK) }).askingTurnId, "t1");
  const answer = turn("t2", 3, { input: askAnswerLine(ASK) });
  assert.equal(askStateOf([asking, council, answer], "t1").state, "answered");
  const withdrawn = turn("t2", 3, { input: "I say nothing" });
  assert.equal(askStateOf([asking, withdrawn], "t1").state, "withdrawn");
  assert.equal(askBefore([asking, withdrawn], { operationId: "t3", mode: "game", input: askAnswerLine(ASK) }), null, "a closed window answers nothing");
  // a cancelled line does not close it; a council line may ask one of its own
  assert.equal(askStateOf([asking, turn("t2", 3, { status: "cancelled" })], "t1").state, "open");
  const councilAsk = turn("c2", 4, { mode: "companion", askedCheck: { ...ASK, id: "a2", reason: "Insight: read Tam" } });
  assert.equal(askBefore([councilAsk], { operationId: "t4", mode: "game", input: "🎲 Insight: read Tam" }).askingTurnId, "c2");
  assert.equal(askStateOf([asking, councilAsk], "t1").state, "withdrawn", "a later ask closes an earlier one");
  assert.equal(askedCheckOf({ ...ASK }).reason, ASK.reason);
  assert.equal(askedCheckOf({ reason: "x" }), null);
});

test("the text after an ask: a short line is only left out, narration that goes on is refused; the meta keeps the ask over a choice", () => {
  assert.deepEqual(askTail("You wait. Roll it.", 9), { kept: "You wait.", tail: " Roll it." });
  assert.ok(!tailNarrates(" Roll it."));
  assert.ok(tailNarrates(" The guard listens, frowns, then nods and lifts the halberd; the gate swings open and you walk through."));
  const base = { sceneKinds: ["social"], spotlight: ["g"], playerMoment: true, playerMomentReason: "x", choice: { options: ["a", "b"] } };
  const merged = mergeMeta(base, { sceneKinds: [], spotlight: ["h"], playerMoment: false, playerMomentReason: null, askedCheck: ASK });
  assert.equal(merged.askedCheck, ASK);
  assert.equal(merged.choice, null);
  assert.equal(merged.playerMoment, true);
  assert.deepEqual(merged.spotlight, ["g", "h"]);
  assert.equal(mergeMeta(merged, { sceneKinds: ["social"], spotlight: [], playerMoment: false, playerMomentReason: null }).askedCheck, ASK, "a later finish_turn keeps it");
});

test("the answer's card stands before the text: its offset is 0", () => {
  const receipts = [{ position: 0, call: { id: "ask-roll:a1", name: "roll", arguments: {} }, result: { ok: true, value: {}, summary: "", check: null } }];
  assert.deepEqual(rollTextOffsets([{ role: "user", text: "x" }, { role: "assistant", text: "The guard nods.", toolCalls: [] }], receipts), { 0: 0 });
});

test("the tool: beside roll, last before finish_turn; the layer's lines in both languages after the measured words", () => {
  const names = dmLoopTools.map((tool) => tool.name);
  assert.equal(names.length, 22, "with WORLD_1's world_page on play-4, LOOT_1's loot and LEVELING_1's level (both strict on neither provider: outside the 20 strict)");
  assert.equal(names.indexOf("ask_check"), names.indexOf("finish_turn") - 1);
  assert.match(dmLoopTools.find((tool) => tool.name === "roll").description, /The hero's own uncertain attempt is ask_check's/);
  // FIGHT_FEEL_1 Part 3 item 16: the fight's lines follow the check-turn lines (src/lib/fight/layer.ts); PLAY_4_FIXES_2
  // item 9's two lines close the layer (MERGE_ROUND_3); DM_PROMPT_DIET_1 D′ fix 2's order line stands just before them
  // (pinned again on purpose).
  // The measured voice stays intact. Clarify the distinction between game math and facts before checks.
  const quantities = "Here “numbers” means dice and modifiers. Keep actual counts, prices, distances and deadlines in the story.";
  assert.equal(leanLayer("English", false), `${LEAN_LAYER_EN} ${quantities} ${CHECK_TURN_LINES_EN} ${FIGHT_LINES_EN} ${ORDER_LINE_EN} ${PLAYER_LINES_EN}`);
  assert.equal(leanLayer("Russian", true), `${LEAN_LAYER_RU} ${CHECK_TURN_LINES_RU} ${FIGHT_LINES_RU} ${ORDER_LINE_RU} ${PLAYER_LINES_RU}`);
  assert.match(CHECK_TURN_LINES_EN, /^When the outcome is uncertain and failure would matter, ask for the check and stop/);
  assert.match(CHECK_TURN_LINES_EN, /What is in view, say in things: material, size, mark; what needs a roll, say after the roll\. No intensifiers, no dressed tails: a fact stands by itself\.$/);
  assert.match(CHECK_TURN_LINES_RU, /^Когда исход неясен и неудача что-то значит, попроси проверку и остановись/);
  // PLAYTEST_MODEL_1 Part 0 (i), (ii): the knot is out of the examples; the outcome half is one or two paragraphs.
  assert.doesNotMatch(CHECK_TURN_LINES_EN, /knot/);
  assert.doesNotMatch(CHECK_TURN_LINES_RU, /узел/);
  assert.match(CHECK_TURN_LINES_EN, /A lie to a guard, a climb in the rain, reading a stranger's face: checks\./);
  assert.match(CHECK_TURN_LINES_EN, /the outcome half is one or two paragraphs/);
  assert.match(CHECK_TURN_LINES_RU, /половина с исходом — один-два абзаца/);
});

test("the projection's migration comes after MERGE_ROUND_2's", () => {
  const files = readdirSync(new URL("../supabase/migrations/", import.meta.url)).filter((name) => name.endsWith(".sql")).sort();
  // LEVELING_1's projection (202612120103, the level bar and card) wraps this one and sorts after it.
  assert.ok(files.includes("202612110101_check_turn_1_ask.sql"), "CHECK_TURN_1's migration is in the list (later stages add theirs after it)");
  assert.ok(files.indexOf("202612110101_check_turn_1_ask.sql") > files.indexOf("202612100401_merge_round_2_dungeon_saves.sql"));
  const sql = readFileSync(new URL("../supabase/migrations/202612110101_check_turn_1_ask.sql", import.meta.url), "utf8");
  assert.match(sql, /rename to runtime_public_turn_before_ask/);
  assert.doesNotMatch(sql, /drop |delete |update rpg_private\.turns/i, "additive only");
});

// ---- the loop: ask → Roll → outcome ----

test("ask_check ends the turn: no roll, no finish_turn, the open check on the public turn; the Roll line rolls it on the server and the DM reads the result", async () => {
  const c = await loopCampaign();
  try {
    const asking = await askingTurn(c);
    assert.equal(asking.model.requests.length, 1, "the turn ends on the call — no request after it");
    assert.equal(asking.diceRolled, 0, "nothing is rolled yet");
    assert.deepEqual(asking.result.checks, []);
    assert.equal(asking.result.narration, GUARD);
    const open = asking.result.askedCheck;
    assert.equal(open.actorId, c.hero);
    assert.equal(open.reason, "Persuasion: talk the guard into opening the gate");
    assert.equal(open.difficulty, "hard");
    assert.equal(open.dc, null, "the words, not a number");
    assert.equal(asking.result.choice ?? null, null);
    const row = await c.row(asking.input.operationId);
    assert.deepEqual(row.checkpoint.dmLoop.receipts.map((r) => [r.call.name, r.result.ok]), [["ask_check", true]]);
    assert.ok(!c.live.some((event) => event.type === "tool" && event.name === "ask_check"), "no chip beside the card");
    // the card's state, read from the public turns as the screen reads them
    const play = await (await c.deps(createScriptedDmModel([]))).store.readPlay(c.cid);
    const turns = play.turns ?? play.runtime?.turns ?? [];
    if (turns.length) assert.equal(askStateOf(turns, asking.input.operationId)?.state, "open");

    const answer = await c.turn(askAnswerLine(open), [
      { text: "The guard looks at you for a while, then lifts the halberd and swings the gate open. \"Patrols change at the bell,\" he says. What do you do?", toolCalls: [finish()] },
    ], { dice: [17], deps: { rollCheck: noCheck } });
    assert.equal(answer.result.status, "committed", JSON.stringify(c.errors));
    const answerRow = await c.row(answer.input.operationId);
    const receipts = answerRow.checkpoint.dmLoop.receipts;
    assert.equal(receipts[0].call.name, "roll");
    assert.equal(receipts[0].call.id, `ask-roll:${open.id}`, "the server's roll, named by the ask — receipt 0");
    assert.equal(receipts[0].position, 0);
    assert.equal(answer.result.checks.length, 1);
    const check = answer.result.checks[0];
    assert.equal(check.dice[0], 17);
    assert.equal(check.reason, open.reason);
    assert.equal(check.actorId, c.hero);
    const opening = answer.model.requests[0].messages[0];
    assert.equal(opening.role, "user");
    assert.match(opening.text, new RegExp(`^The player rolled the check your last turn asked for; the card shows it: Persuasion ${check.total} against hard: ${check.success ? "success" : "failure"}\\.`));
    assert.doesNotMatch(opening.text, /🎲/, "the Roll button's line is not the DM's input");
    assert.equal(answerRow.checkpoint.dmLoop.meta.textAt["0"], 0, "the card stands before the outcome");
    const kinds = answerRow.checkpoint.dmLoop.diagnostics.map((d) => d.kind);
    assert.ok(kinds.includes("ask_answered"), kinds.join(","));
    assert.ok(!kinds.includes("outcome_retry") && !kinds.includes("outcome_untold"), "the outcome is told after the card");
    assert.ok(c.live.some((event) => event.type === "tool" && event.name === "roll" && event.check?.id === check.id), "the live screen gets the card");
    // a pause for the dice (a reroll allowed) resumed without rolling it again
    assert.equal(answer.diceRolled, 1, "one die for the answer, never two");
  } finally { await c.f.db.close(); }
});

test("typing instead withdraws the check: the DM hears so before the line, nothing is rolled, the next Roll line is an ordinary line", async () => {
  const c = await loopCampaign();
  try {
    const asking = await askingTurn(c);
    const instead = await c.turn("I say nothing after all and step back.", [
      { text: "You step back from the gate. The guard watches you go.", toolCalls: [finish()] },
    ], { deps: { rollCheck: noCheck } });
    assert.equal(instead.result.status, "committed", JSON.stringify(c.errors));
    assert.equal(instead.diceRolled, 0);
    assert.deepEqual(instead.result.checks, []);
    const opening = instead.model.requests[0].messages[0].text;
    assert.match(opening, /^\(The check your last turn asked for — «Persuasion: talk the guard into opening the gate» — was not rolled: the player wrote this instead\. It is withdrawn; take the line as the new turn\.\)\n\nPlayer: I say nothing after all and step back\.$/);
    const kinds = (await c.row(instead.input.operationId)).checkpoint.dmLoop.diagnostics.map((d) => d.kind);
    assert.ok(kinds.includes("ask_withdrawn"));
    const late = await c.turn(askAnswerLine(asking.result.askedCheck), [{ text: "Nothing happens.", toolCalls: [finish()] }], { deps: { rollCheck: noCheck } });
    assert.equal(late.diceRolled, 0, "a closed window rolls nothing");
    assert.match(late.model.requests[0].messages[0].text, /^Player: 🎲/);
  } finally { await c.f.db.close(); }
});

test("a reply that goes on narrating after ask_check is refused with the reason; the text after it is never kept or shown", async () => {
  const c = await loopCampaign();
  try {
    const tail = " The guard listens, frowns, then nods and lifts the halberd; the gate swings open and you walk through into the yard.";
    const played = await c.turn("I try to talk the guard into letting me through.", [
      { parts: [{ text: GUARD }, { toolCall: ask(c.hero) }, { text: tail }] },
      { text: "", toolCalls: [ask(c.hero)] },
    ], { deps: { rollCheck: noCheck } });
    assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
    const row = await c.row(played.input.operationId);
    const asks = row.checkpoint.dmLoop.receipts.filter((r) => r.call.name === "ask_check");
    assert.deepEqual(asks.map((r) => r.result.ok), [false, true]);
    assert.match(asks[0].result.reason, /^ask_check is the turn's last word, but the reply went on after it \(\d+ characters\): that tells the outcome before the roll/);
    assert.equal(played.result.narration, GUARD);
    assert.doesNotMatch(c.live.filter((e) => e.type === "text").map((e) => e.text).join(""), /swings open/);
    assert.ok(played.result.askedCheck);
    const narrated = row.checkpoint.dmLoop.diagnostics.filter((d) => d.kind === "ask_narrated");
    assert.deepEqual(narrated.map((d) => d.refused), [true]);
  } finally { await c.f.db.close(); }
});

test("one open check a turn; an NPC's roll is roll's; a shown roll untold first; no difficulty, no check", async () => {
  const c = await loopCampaign();
  try {
    const played = await c.turn("I try to talk the guard into letting me through.", [
      { text: GUARD, toolCalls: [ask(c.npc ?? "dm", { reason: "Insight: the guard reads Rowan" }), ask(c.hero, { difficulty: undefined }), ask(c.hero), ask(c.hero, { reason: "Deception: a second try" })] },
    ], { deps: { rollCheck: noCheck } });
    assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
    const receipts = (await c.row(played.input.operationId)).checkpoint.dmLoop.receipts;
    assert.deepEqual(receipts.map((r) => r.result.ok), [false, false, true, false]);
    assert.match(receipts[0].result.reason, /is not a character the player plays|could not|not found|no /i);
    assert.match(receipts[1].result.reason, /A check needs its difficulty/);
    assert.match(receipts[3].result.reason, /This turn already ends on a check: one open check a turn\./);
    assert.equal(played.result.askedCheck.reason, "Persuasion: talk the guard into opening the gate");

    // a roll the player saw, in the same message, without its outcome: the ask waits for it
    const rolled = await c.turn("I climb the wall instead.", [
      { text: "You find a handhold in the wet stone.", toolCalls: [
        { name: "roll", arguments: { formula: "1d20", reason: "Athletics: climb the wet wall", actorRef: c.hero, visibility: "player", dc: 12, kind: "skill" } },
        ask(c.hero, { reason: "Stealth: drop into the yard unseen" })] },
      { text: "You haul yourself up onto the coping.", toolCalls: [ask(c.hero, { reason: "Stealth: drop into the yard unseen" })] },
    ], { dice: [15], deps: { rollCheck: noCheck } });
    assert.equal(rolled.result.status, "committed", JSON.stringify(c.errors));
    const second = (await c.row(rolled.input.operationId)).checkpoint.dmLoop.receipts.filter((r) => r.call.name === "ask_check");
    assert.deepEqual(second.map((r) => r.result.ok), [false, true]);
    assert.match(second[0].result.reason, /A roll the player saw this turn has no outcome told yet/);
  } finally { await c.f.db.close(); }
});

// PLAYTEST_MODEL_1 Part 0 (iii): the Ask card follows the campaign's setting on DCs, as the roll lines do.
test("a DC the DM gave is on the card only where the setting shows DCs; hidden, the card names the nearest rung", async () => {
  const c = await loopCampaign();
  try {
    const shown = await askingTurn(c, { difficulty: undefined, dc: 15 });
    assert.equal(shown.result.askedCheck.dc, 15, "the setting shows DCs (the default): the number is on the card");
    assert.equal(shown.result.askedCheck.difficulty, null);
    await c.f.db.query("update public.rpg_settings set values = jsonb_set(values, '{showDc}', 'false'::jsonb) where campaign_id=$1", [c.cid]);
    const hidden = await askingTurn(c, { difficulty: undefined, dc: 15, reason: "Deception: a second story for the guard" });
    assert.equal(hidden.result.askedCheck.dc, null, "hidden DCs: no number on the card");
    assert.equal(hidden.result.askedCheck.difficulty, "very_hard", "15 is nearest the very_hard rung (16)");
    // PLAY_4_FIXES_2 item 7: the hidden number is out of the public turn; a private fact keeps it for the answer
    assert.equal(hidden.result.askedCheck.roll.dc, undefined, "the public roll carries no number");
    const receipt = (await c.row(hidden.input.operationId)).checkpoint.dmLoop.receipts.find((r) => r.call.name === "ask_check" && r.result.ok);
    assert.equal(receipt.result.value.dc, 15, "the DM's own tool result keeps its number");
  } finally { await c.f.db.close(); }
});

test("undo returns to the open check: a save after the asking turn, loaded after the answer, has the check open again", async () => {
  const c = await loopCampaign();
  try {
    const asking = await askingTurn(c);
    const save = await c.f.saves(c.cid, "create", await c.f.command(c.cid, { kind: "manual", name: "Before the roll" }));
    const answer = await c.turn(askAnswerLine(asking.result.askedCheck), [{ text: "The gate swings open.", toolCalls: [finish()] }], { dice: [12], deps: { rollCheck: noCheck } });
    assert.equal(answer.result.status, "committed", JSON.stringify(c.errors));
    await c.f.saves(c.cid, "load", await c.f.command(c.cid, { saveId: save.saveId, label: "Undo the roll", recovery: false }));
    const turns = await c.f.query("select id,status from rpg_private.turns where campaign_id=$1 order by sequence", [c.cid]);
    assert.ok(turns.some((row) => row.id === asking.input.operationId), "the asking turn is in the loaded timeline");
    assert.ok(!turns.some((row) => row.id === answer.input.operationId), "the answer is not");
    const projected = await c.f.one("select rpg_private.runtime_public_turn(t) p from rpg_private.turns t where id=$1", [asking.input.operationId]);
    assert.equal(projected.p.askedCheck.reason, asking.result.askedCheck.reason, "the save carried the open check");
    // and the Roll line answers it again on the loaded timeline
    const again = await c.turn(askAnswerLine(asking.result.askedCheck), [{ text: "The guard shakes his head.", toolCalls: [finish()] }], { dice: [3], deps: { rollCheck: noCheck } });
    assert.equal(again.result.status, "committed", JSON.stringify(c.errors));
    assert.equal(again.result.checks[0].dice[0], 3);
  } finally { await c.f.db.close(); }
});

test("a council line may end on the hero's check; the Roll line (a game turn) answers it", async () => {
  const c = await loopCampaign();
  try {
    const join = await c.turn("I hire Tam to come along.", [{ text: "Tam shoulders his pack.", toolCalls: [
      { name: "upsert_character", arguments: { localKey: "tam", name: "Tam", kind: "companion", party: true, present: true, description: "A dry, careful porter." } }, finish()] }]);
    assert.equal(join.result.status, "committed", JSON.stringify(c.errors));
    const tam = (await c.state()).entities.find((row) => row.name === "Tam");
    const council = await c.turn("Tam, are you hiding something about the gate?", [
      { text: "— Me? — Tam says, and looks at the gate, not at you.", toolCalls: [ask(c.hero, { reason: "Insight: is Tam hiding something", difficulty: "normal" })] }],
    { mode: "companion", companionId: tam.id, deps: { rollCheck: noCheck } });
    assert.equal(council.result.status, "committed", JSON.stringify(c.errors));
    assert.match(council.model.requests[0].system.at(-1).text, /end on ask_check for it instead of finish_turn/);
    assert.equal(council.result.askedCheck.reason, "Insight: is Tam hiding something");
    const answer = await c.turn(askAnswerLine(council.result.askedCheck), [{ text: "Tam's jaw tightens when the gate is named. He knows the guard.", toolCalls: [finish()] }],
      { dice: [14], deps: { rollCheck: noCheck } });
    assert.equal(answer.result.status, "committed", JSON.stringify(c.errors));
    assert.match(answer.model.requests[0].messages[0].text, /^The player rolled the check your last turn asked for; the card shows it: Insight \d+ against normal/);
  } finally { await c.f.db.close(); }
});

test("the writer and the bookkeeper: the writer ends its story on ask_check (its ledger kept), the bookkeeper still records; the answer opens the writer's conversation", async () => {
  const c = await loopCampaign();
  try {
    const LEDGER = "<ledger>\ntime: 2 minutes\n</ledger>";
    const split = async (text, writerRounds, bookkeeperRounds, dice = []) => {
      const writer = createScriptedDmModel(writerRounds, { providerId: "anthropic", modelId: "claude-fable-5-1" });
      const bookkeeper = createScriptedDmModel(bookkeeperRounds, { providerId: "anthropic", modelId: "claude-opus-5-5" });
      const base = await c.deps(writer, { rollCheck: noCheck });
      const deps = { ...base, pin: async (claim) => ({ ...(await base.pin(claim)), providerId: "anthropic", modelId: "claude-fable-5-1", effort: "high" }),
        bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: bookkeeper } };
      const input = await c.input(text);
      c.forceDice(dice);
      let result = await runTwoPassTurn(input, deps);
      for (let n = 0; result.status === "awaiting_confirmation" && n < 4; n++)
        result = await resumeTwoPassTurn({ commandId: randomUUID(), campaignId: c.cid, operationId: input.operationId, timeline: input.timeline, action: "continue", checkId: null }, deps);
      return { input, result, writer, bookkeeper };
    };
    const tail = " The guard listens, frowns, then nods and lifts the halberd; the gate swings open and you walk through into the yard.";
    const asked = await split("I try to talk the guard into letting me through.",
      [{ parts: [{ text: GUARD }, { toolCall: ask(c.hero) }, { text: `${tail}\n\n${LEDGER}` }] }, { text: "", toolCalls: [ask(c.hero)] }],
      [{ text: "", toolCalls: [{ name: "advance_time", arguments: { minutes: 2, reason: "a word at the gate" } }, finish()] }]);
    assert.equal(asked.result.status, "committed", JSON.stringify(c.errors));
    assert.equal(asked.result.narration, GUARD, "the text after the ask is not kept");
    assert.doesNotMatch(c.live.filter((e) => e.type === "text").map((e) => e.text).join(""), /swings open|ledger/);
    assert.ok(asked.result.askedCheck);
    const loop = (await c.row(asked.input.operationId)).checkpoint.dmLoop;
    assert.deepEqual(loop.receipts.map((r) => [r.call.name, r.result.ok]), [["ask_check", false], ["ask_check", true], ["advance_time", true], ["finish_turn", true]]);
    assert.ok(!asked.bookkeeper.requests[0].toolset.tools.some((tool) => tool.name === "ask_check"), "the bookkeeper never asks");
    assert.match(asked.bookkeeper.requests[0].messages.at(-1).text ?? "", /time: 2 minutes/, "the ledger reached the bookkeeper");
    const answered = await split(askAnswerLine(asked.result.askedCheck), [{ text: `The guard lifts the halberd and waves you through.\n\n${LEDGER}` }],
      [{ text: "", toolCalls: [finish()] }], [18]);
    assert.equal(answered.result.status, "committed", JSON.stringify(c.errors));
    assert.match(answered.writer.requests[0].messages[0].text, /^The player rolled the check your last turn asked for/);
    assert.equal(answered.result.checks[0].dice[0], 18);
  } finally { await c.f.db.close(); }
});
