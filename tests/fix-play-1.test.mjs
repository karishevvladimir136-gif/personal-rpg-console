// FIX_PLAY_1 (docs/stages/FIX_PLAY_1.md on claude/handoff): the DM layer after the owner's first real game.
// Part 1 — the roll's outcome is told, or the turn is not accepted (the structural check, one retry, the interface line,
// the card's «Outcome:» line); Part 2 — a ruling applied, not offered; a beat that stops; out-of-game text out of the prose.
// All fixtures are synthetic: a 19th-century river port (Ironmouth Basin), a wizard with a rod, a terse canal warden as
// the companion, a yard clerk with a ledger. Nothing of the owner's campaign is reconstructed here.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { outcomeVerdicts, outcomeRetryMessage, outOfGameSpans, withoutOutOfGame, sentencesOf, subjectStems, untoldLine, cardTextOffsets }
  from "../src/lib/gameplay/dm-loop/roll-outcome.ts";
import { joinText } from "../src/lib/gameplay/dm-loop/loop.ts";
import { turnCards } from "../src/components/play-surface/turn-cards.ts";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const finish = (extra = {}) => ({ name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false, ...extra } });
const noCheck = async () => ({ untold: [], undeclared: [], costUsdMicros: 0, error: null });
const roll = (actorRef, reason, extra = {}) => ({ name: "roll", arguments: { formula: "1d20", reason, actorRef, visibility: "player", dc: 10, kind: "skill", ...extra } });

// ---- the three turns of the game, as synthetic fixtures (their shape, not their words) ----

// Turn 1's shape: the walk to the stack, the lantern low over the gap — then the Investigation card, and nothing after it.
const TURN_1 = "You take the lantern from the hook and walk down to the stack by the water. Bess keeps a step behind, where she can see the canal. You hold the lantern low and look along the gap between the crates.";
const TURN_1_CARD = { checkId: "c1", at: TURN_1.length, title: "Investigation: look along the gap and the knot" };
// Turn 9's shape: the Arcana card with nothing after it (a ruling then a roll).
const TURN_9 = "You close your eyes and reach for the weave of the yard.";
const TURN_9_CARD = { checkId: "c9", at: TURN_9.length, title: "Arcana: feel for magic in the yard's air" };
// Turn 2's shape: asked straight, the DM tells it all after the card — the gap, the marks, the knot.
const TURN_2_BEFORE = "You crouch by the gap.";
const TURN_2_AFTER = " Three crates are gone from the water-side row: three clean squares in the coal dust, and drag marks that run to the quay lip and none to the gate. A gunwale has scraped the stones there. The knot on the last crate is a bargeman's hitch, not a railwayman's; Bess names it in two words. What do you do?";

test("Part 1: the Investigation card with nothing after it is untold, and it is the turn's last element", () => {
  const [verdict] = outcomeVerdicts(TURN_1, [TURN_1_CARD], "en");
  assert.deepEqual(verdict, { checkId: "c1", told: false, last: true, sentence: null });
});

test("Part 1: the Arcana card with nothing after it is untold", () => {
  const [verdict] = outcomeVerdicts(TURN_9, [TURN_9_CARD], "en");
  assert.equal(verdict.told, false);
  assert.equal(verdict.last, true);
});

test("Part 1: turn 2's prose after the card is a told outcome; its first sentence is the card's «Outcome:» line", () => {
  const text = TURN_2_BEFORE + TURN_2_AFTER;
  const [verdict] = outcomeVerdicts(text, [{ ...TURN_1_CARD, checkId: "c2", at: TURN_2_BEFORE.length }], "en");
  assert.equal(verdict.told, true);
  assert.equal(verdict.last, false);
  assert.equal(verdict.sentence, "Three crates are gone from the water-side row: three clean squares in the coal dust, and drag marks that run to the quay lip and none to the gate.");
});

test("Part 1: a roll mid-prose and told — by its subject or by an outcome word — passes", () => {
  const before = "You set the pick in the padlock on the yard office door —";
  const after = " — and the lock gives with a dull click. Inside, the clerk's ledger lies open on the desk. What do you do?";
  const [bySubject] = outcomeVerdicts(before + after, [{ checkId: "l", at: before.length, title: "Thieves' tools: the padlock on the office door" }], "en");
  assert.equal(bySubject.told, true, "the padlock is named after the card");
  const [byOutcome] = outcomeVerdicts("You listen at the shutter. You hear two men arguing about the tide. What do you do?",
    [{ checkId: "p", at: "You listen at the shutter.".length, title: "Perception" }], "en");
  assert.equal(byOutcome.told, true, "«hear» is an outcome word; a bare skill name gives no subject of its own");
  assert.deepEqual(subjectStems("Perception"), [], "the check's name alone is not a subject");
});

test("Part 1: a turn with two rolls — the first told, the second untold", () => {
  const first = "You read the stencil on the crate.";
  const between = " Under the coal dust the stencil says Ohp Basin, chalked over an older mark. You turn to the clerk and press him about the night shift.";
  const text = first + between;
  const verdicts = outcomeVerdicts(text, [
    { checkId: "r1", at: first.length, title: "History: read the stencil" },
    { checkId: "r2", at: text.length, title: "Intimidation: press the clerk about the night shift" },
  ], "en");
  assert.equal(verdicts[0].told, true);
  assert.equal(verdicts[1].told, false);
  assert.equal(verdicts[1].last, true);
});

test("Part 1: a prompt alone after the card is not a told outcome; an out-of-game note is not prose", () => {
  const text = "You study the rod's gauge. What do you do?";
  assert.equal(outcomeVerdicts(text, [{ checkId: "g", at: "You study the rod's gauge.".length, title: "Arcana: the rod's charge" }], "en")[0].told, false);
  const note = "You study the rod's gauge. *(Out of game: you can roll again if you like.)*";
  const [verdict] = outcomeVerdicts(note, [{ checkId: "g", at: "You study the rod's gauge.".length, title: "Arcana: the rod's charge" }], "en");
  assert.equal(verdict.told, false);
  assert.equal(verdict.last, true, "the note is not prose: the card is the last element");
});

test("Part 1: Russian — the subject by its stem, an outcome word", () => {
  const text = "Ты подносишь фонарь к щели. В щели видны свежие царапины от лебёдки.";
  const [verdict] = outcomeVerdicts(text, [{ checkId: "ru", at: "Ты подносишь фонарь к щели.".length, title: "Анализ: осмотреть щель между ящиками" }], "ru");
  assert.equal(verdict.told, true);
  assert.equal(outcomeVerdicts("Ты закрываешь глаза.", [{ checkId: "x", at: 20, title: "Магия: почувствовать чары" }], "ru")[0].told, false);
});

test("Part 1: an evasion told by its motion is a told outcome (EN and RU); a bare movement is not", () => {
  const card = (title, at) => [{ checkId: "e", at, title }];
  const ru = "Весло свистит над шлемом. Рэй уходит под удар.";
  assert.equal(outcomeVerdicts(ru, card("увернуться от весла", "Весло свистит над шлемом.".length), "ru")[0].told, true);
  const en = "The oar whistles over the helmet. Rowan ducks under the swing.";
  assert.equal(outcomeVerdicts(en, card("Dexterity save: the oar", "The oar whistles over the helmet.".length), "en")[0].told, true);
  assert.equal(outcomeVerdicts("The cutlass flashes. It goes wide by a hand.", card("Attack: the cutlass", "The cutlass flashes.".length), "en")[0].told, true);
  assert.equal(outcomeVerdicts("The oar swings. Rowan steps to the rail.", card("Dexterity save: the oar", "The oar swings.".length), "en")[0].told, false);
});

test("Part 1: the retry's note carries the reason and the card, in the campaign's instructions language", () => {
  const en = outcomeRetryMessage("en", ["Investigation: look along the gap: 15 vs DC 10 — success"], "dm");
  assert.match(en, /^The roll's outcome is not told — continue after the card: what the success or failure came to, in the same register\./);
  assert.match(en, /Investigation: look along the gap: 15 vs DC 10 — success/);
  assert.match(en, /Then call finish_turn again\./);
  // Part 3 (the real DM): «without repeating what is already told» let a DM that told the finding before the card answer
  // with finish_turn alone; the note now says the story ends on the card and allows «nothing more turns up».
  assert.match(en, /Your story now ends on the card, and the player reads nothing after it\. Write the sentences that follow the card, as text/);
  assert.match(en, /If it adds nothing to what you told before the card, say so in one plain sentence/);
  assert.doesNotMatch(en + outcomeRetryMessage("ru", ["x"], "dm"), /without repeating|не повторяя/);
  assert.match(outcomeRetryMessage("en", ["x"], "writer"), /No new ledger is needed\./);
  assert.match(outcomeRetryMessage("ru", ["x"], "dm"), /^Исход броска не рассказан — продолжи после карточки/);
  assert.equal(untoldLine(false), "The DM did not say what came of this roll");
});

test("Part 1: the card offsets are the loop's own joining of the assistant messages", () => {
  const transcript = [{ role: "user", text: "go" }, { role: "assistant", text: "You look.", toolCalls: [{ id: "a" }] }, { role: "tool_results" },
    { role: "assistant", text: "You find a hook.", toolCalls: [{ id: "b" }] }];
  const offsets = cardTextOffsets(transcript, new Map([["a", 0], ["b", 1]]), joinText);
  assert.equal(offsets.get(0), "You look.".length);
  assert.equal(offsets.get(1), joinText("You look.", "You find a hook.").length);
  assert.deepEqual(sentencesOf("One. Two words. Three more words"), ["Two words.", "Three more words"], "a sentence has two words or more");
});

// ---- the loop: the retry path with a stand-in DM, and the interface line ----

test("Part 1 (loop): a card left last gets one retry; the stand-in's told outcome lands after the card and on the card", async () => {
  const c = await loopCampaign();
  try {
    const played = await c.turn("I look along the gap with the lantern.", [
      { text: "You hold the lantern low and look along the gap.", toolCalls: [roll(c.hero, "Investigation: look along the gap")] },
      // the bookkeeping and finish_turn with no outcome: the server refuses finish_turn with the reason (Part 4: the real DM
      // answered a note after its finish_turn with finish_turn alone; a refused call it fixes)
      { text: "", toolCalls: [finish()] },
      // the retry's answer
      { text: "In the gap you find three scraped squares where crates stood, and drag marks to the quay lip.", toolCalls: [finish()] },
    ], { dice: [15], deps: { rollCheck: noCheck } });
    assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
    const row = await c.row(played.input.operationId);
    const kinds = row.checkpoint.dmLoop.diagnostics.map((d) => d.kind);
    assert.ok(kinds.includes("outcome_retry"), kinds.join(","));
    assert.equal(row.checkpoint.dmLoop.diagnostics.find((d) => d.kind === "outcome_retry").refused, true, "the retry went back as finish_turn refused");
    assert.ok(!kinds.includes("outcome_untold") && !kinds.includes("outcome_asked"), kinds.join(","));
    const refused = row.checkpoint.dmLoop.receipts.filter((r) => r.call.name === "finish_turn");
    assert.deepEqual(refused.map((r) => r.result.ok), [false, true], "the first finish_turn refused, the second accepted");
    assert.match(refused[0].result.reason, /^The roll's outcome is not told — continue after the card: what the success or failure came to, in the same register\.$/);
    assert.match(refused[0].result.hint, /The story ends on the card \(1\) Rowan rolls 1d20: 15 vs 10 — success\) and the player reads nothing after it/);
    const outputs = played.model.requests.at(-1).messages.filter((m) => m.role === "tool_results").flatMap((m) => m.results.map((r) => r.output));
    assert.ok(outputs.some((text) => /"ok":false,"reason":"The roll's outcome is not told/.test(text)), "the reason goes to the DM as the call's result");
    assert.match(row.narration, /look along the gap\.[\s\S]*three scraped squares/, "the retry's prose comes after the card");
    const id = played.result.checks[0].id;
    assert.match(played.result.cardLines.outcome[id], /^In the gap you find three scraped squares/, "the card's «Outcome:» line, from the public turn");
    assert.equal(played.result.cardLines.untold, undefined);
  } finally { await c.f.db.close(); }
});

test("Part 1 (loop): the retry also ends on the card — accepted with the interface line under it, never a silent pass", async () => {
  const c = await loopCampaign();
  try {
    const played = await c.turn("I feel for magic in the air.", [
      { text: "You close your eyes and reach for the weave of the yard.", toolCalls: [roll(c.hero, "Arcana: feel for magic in the yard's air")] },
      { text: "", toolCalls: [finish()] },
      // finish_turn refused; the answer still does not tell it — accepted, and the loop's own ask gets nothing more
      { text: "The clerk looks up from his ledger. What do you do?", toolCalls: [finish()] },
    ], { dice: [20], deps: { rollCheck: noCheck } });
    assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
    const row = await c.row(played.input.operationId);
    const kinds = row.checkpoint.dmLoop.diagnostics.map((d) => d.kind);
    assert.ok(kinds.includes("outcome_retry") && kinds.includes("outcome_untold"), kinds.join(","));
    assert.equal(kinds.filter((k) => k === "outcome_retry").length, 1, "one retry only");
    const id = played.result.checks[0].id;
    assert.deepEqual(played.result.cardLines.untold, [id]);
    // the surface's card carries it too
    const cards = turnCards(played.result, { heroId: c.hero });
    assert.equal(cards.find((card) => card.kind === "roll").untold, true);
  } finally { await c.f.db.close(); }
});

test("Part 1 (loop): the Haiku check is a second opinion — its «untold» alone sends nothing back", async () => {
  const c = await loopCampaign();
  try {
    let asked = 0;
    const rollCheck = async () => { asked++; return { untold: [1], undeclared: [], costUsdMicros: 100, error: null }; };
    const played = await c.turn("I read the stencil.", [
      { text: "You wipe the coal dust off the crate.", toolCalls: [roll(c.hero, "History: read the stencil")] },
      { text: "The stencil reads O.H.P., chalked over an older mark.", toolCalls: [finish()] },
    ], { dice: [14], deps: { rollCheck } });
    assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
    const row = await c.row(played.input.operationId);
    const checked = row.checkpoint.dmLoop.diagnostics.find((d) => d.kind === "rolls_checked");
    assert.equal(asked, 1);
    assert.equal(checked.untold, 1);
    assert.equal(checked.disagreed, 1, "recorded where it disagrees with the structure");
    assert.ok(!row.checkpoint.dmLoop.diagnostics.some((d) => d.kind === "outcome_retry"));
    assert.equal(played.model.requests.length, 2, "no continuation was asked");
  } finally { await c.f.db.close(); }
});

// ---- Part 2 item 6: out-of-game text is never prose ----

test("Part 2 item 6: an out-of-game note is found with its brackets and italics, nested brackets kept", () => {
  const text = "The constable stops at the lamp. *(Out of game: Detect Magic is not in your book (you checked it at dawn), so this is an Arcana check.)* What do you do?";
  const spans = outOfGameSpans(text);
  assert.equal(spans.length, 1);
  assert.equal(spans[0].note, "Detect Magic is not in your book (you checked it at dawn), so this is an Arcana check.");
  const out = withoutOutOfGame(text);
  assert.equal(out.text, "The constable stops at the lamp. What do you do?");
  assert.deepEqual(out.notes, ["Detect Magic is not in your book (you checked it at dawn), so this is an Arcana check."]);
  assert.equal(out.shift(text.indexOf("What")), out.text.indexOf("What"), "a place after the note moves with it");
  assert.equal(withoutOutOfGame("(Вне игры: бросок за тобой.)").notes[0], "бросок за тобой.");
  assert.deepEqual(outOfGameSpans("He said (quietly) nothing."), [], "ordinary brackets are prose");
});

test("Part 2 item 6 (loop): the note leaves the narration for the public turn's interface line", async () => {
  const c = await loopCampaign();
  try {
    const played = await c.turn("I ask Bess what she saw.", [
      { text: "Bess keeps her eyes on the water. «A boat. No lamp.»\n\n*(Out of game: you walk up to the clerk next turn.)*", toolCalls: [finish()] },
    ], { deps: { rollCheck: noCheck } });
    assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
    assert.equal(played.result.narration, "Bess keeps her eyes on the water. «A boat. No lamp.»");
    assert.deepEqual(played.result.outOfGame, ["you walk up to the clerk next turn."]);
  } finally { await c.f.db.close(); }
});

test("the migration is additive: the public turn wrapped once more for the cards' lines and the notes", () => {
  const sql = read("supabase/migrations/202612090101_fix_play_1_card_lines.sql");
  assert.match(sql, /rename to runtime_public_turn_before_card_lines/);
  assert.match(sql, /'cardLines',t\.checkpoint#>'\{dmLoop,meta,cardLines\}'/);
  assert.match(sql, /'outOfGame',t\.checkpoint#>'\{dmLoop,meta,outOfGame\}'/);
  assert.doesNotMatch(sql, /\bdelete\b|\bdrop\b|\btruncate\b|alter table/i);
});

test("the screen: the card's «Outcome:» line, the ruling, the interface line under an untold card, the out-of-game line", () => {
  const timeline = read("src/components/registry/turn-timeline.tsx");
  assert.match(timeline, /data-testid="roll-untold"/);
  assert.match(timeline, /data-testid="out-of-game"/);
  assert.match(timeline, /c\("Вне игры", "Out of game"\)/);
  const dice = read("src/components/gameplay-dice.tsx");
  // FIX_FROM_FLAGS_1 Part 3 (flag 10): the outcome sentence stays in the turn's prose and leaves the card's face (the record
  // keeps it for ROLL_CHECK_1's refusal); the ruling folds under «how it was ruled», closed
  assert.doesNotMatch(dice, /data-testid="card-outcome"/);
  assert.match(dice, /<details className="moment-how" data-testid="card-ruling">/);
  const surface = read("src/components/play-surface/surface-cards.tsx");
  assert.match(surface, /The DM did not say what came of this roll/);
});

// ---- Part 2: a ruling applied, not offered; the threshold in time; where out-of-game notes go ----

test("Part 2 item 4 (amendment 15-cont): the ruling is applied — rolled in the same turn, its three lines on the card; a question only for a resource, as a chip", async () => {
  const { MERGE_PLAY_2B_RULES, MERGE_PLAY_2B_RULES_RU } = await import("../src/lib/gameplay/dm-loop/roles.ts");
  for (const rule of [/The ruling is applied, not offered: the player's message was the action, so roll the check in the same turn/,
    /the check, the cost, the ceiling — go on the card \(roll ruling\), not into the prose/,
    /Ask first only when the cost is a resource — a spell slot, a daily use, an item, hit points — and then only as finish_turn choice with ask/,
    /no paragraph of out-of-game text/, /«Void this roll» is the player's way back/]) assert.match(MERGE_PLAY_2B_RULES, rule);
  assert.doesNotMatch(MERGE_PLAY_2B_RULES, /offer the ruling and ask; roll only when the player takes it/, "the offer is gone");
  assert.match(MERGE_PLAY_2B_RULES_RU, /Решение применяют, а не предлагают/);
  assert.doesNotMatch(MERGE_PLAY_2B_RULES_RU, /бросок — только когда игрок его принял/);
  const { dmLoopTools } = await import("../src/lib/gameplay/dm-loop/tools.ts");
  const rollTool = dmLoopTools.find((tool) => tool.name === "roll");
  assert.deepEqual(Object.keys(rollTool.parameters.properties.ruling.properties).sort(), ["ceiling", "check", "cost"]);
  const finishTool = dmLoopTools.find((tool) => tool.name === "finish_turn");
  assert.ok(finishTool.parameters.properties.choice.properties.ask, "finish_turn choice carries ask");
});

test("Part 2 item 4 (loop): the ruling's three lines reach the card; a resource question reaches the chip as yes / no", async () => {
  const c = await loopCampaign();
  try {
    const ruling = { check: "Arcana, normal: Detect Magic is not in the book", cost: "your full attention until the constable reaches the lamp", ceiling: "where, not what" };
    const played = await c.turn("I use my magic senses to feel for magic.", [
      { text: "You let the yard go quiet in your head and reach for the weave.", toolCalls: [roll(c.hero, "Arcana: feel for magic in the yard", { ruling })] },
      { text: "You sense it under the third crate from the quay: a cold knot of a ward, faint and old.", toolCalls: [finish()] },
    ], { dice: [16], deps: { rollCheck: noCheck } });
    assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
    const id = played.result.checks[0].id;
    assert.deepEqual(played.result.cardLines.ruling[id], ruling);
    assert.match(played.result.cardLines.outcome[id], /^You sense it under the third crate/);
    const cards = turnCards(played.result, { heroId: c.hero });
    assert.deepEqual(cards.find((card) => card.kind === "roll").ruling, ruling);
    const asked = await c.turn("I throw a fireball at the boat.", [
      { text: "The rod hums against your palm; the boat is a black shape two hundred feet up the reach.",
        toolCalls: [finish({ choice: { ask: "Spend the rod's daily fireball on the boat?", options: ["Yes", "No"] } })] },
    ], { deps: { rollCheck: noCheck } });
    assert.equal(asked.result.status, "committed", JSON.stringify(c.errors));
    assert.deepEqual(asked.result.choice, { options: ["Yes", "No"], ask: "Spend the rod's daily fireball on the boat?" });
    assert.equal(asked.result.checks.length, 0, "no roll before the yes");
    const { choiceOf, askAnswer } = await import("../src/components/play-surface/choice-model.ts");
    assert.equal(choiceOf(asked.result.choice).ask, "Spend the rod's daily fireball on the boat?");
    assert.equal(askAnswer("Spend the rod's daily fireball on the boat?", "Yes"), "Yes: spend the rod's daily fireball on the boat.");
  } finally { await c.f.db.close(); }
});

test("Part 2 item 5 (amendment 16): the threshold in time — a beat ends when something to act on appears; «I wait» is not leave to live out minutes", async () => {
  const { MERGE_PLAY_2B_RULES, MERGE_PLAY_2B_RULES_RU } = await import("../src/lib/gameplay/dm-loop/roles.ts");
  assert.match(MERGE_PLAY_2B_RULES, /The same holds in time: a beat ends the moment something the hero could act on comes into the hero's perception — a person, a boat, a sound with a direction, a light — and the turn ends there with the question; «I wait», «I watch», «I stay» are not leave to live out minutes\. Pass time only until the first such thing, and say how much passed\./);
  assert.match(MERGE_PLAY_2B_RULES_RU, /То же во времени: шаг кончается в тот миг/);
});

test("Part 2 item 6: the layer-1 prompt says where an out-of-game note goes", async () => {
  const { PLAYERS_RULES, PLAYERS_RULES_RU } = await import("../src/lib/gameplay/dm-loop/roles.ts");
  assert.match(PLAYERS_RULES, /Out-of-game notes are one line, on a line of their own after the story, written «\(Out of game: …\)»: the table moves them out of the story into a note under it/);
  assert.match(PLAYERS_RULES_RU, /Заметка вне игры — одна строка, отдельной строкой после истории, в виде «\(Вне игры: …\)»/);
  const c = await loopCampaign();
  try {
    const played = await c.turn("I look around.", [{ text: "Coal dust and fog.", toolCalls: [finish()] }], { deps: { rollCheck: noCheck } });
    assert.match(played.model.requests[0].system[0].text, /Out-of-game notes are one line, on a line of their own after the story/, "it is in layer 1");
  } finally { await c.f.db.close(); }
});

// ---- Part 3 item 9: the register axis ----------------------------------------------------------------------------

test("Part 3 item 9: terse is not elliptical, plain is neutral English — in the voice layer, the reminder, the profiles' head and the frame", async () => {
  const { VOICE_LAYER_EN, VOICE_REMINDER_EN } = await import("../src/lib/gameplay/dm-loop/voice.ts");
  const { dialectLine } = await import("../src/lib/gameplay/dm-loop/narration-register.ts");
  assert.match(VOICE_LAYER_EN, /Terse is not elliptical: a short line is still a whole sentence with its subject and verb, understood on the first read/);
  assert.match(VOICE_LAYER_EN, /Plain is neutral English: contractions \(don't, it's\), but no dialect ones \(«I'll not», «half seven»\), no period idiom/);
  assert.match(VOICE_LAYER_EN, /no saying a dictionary does not hold \(«it's my name on the next line»\)/);
  assert.doesNotMatch(VOICE_LAYER_EN, /shorter than feels safe|contractions, fragments|in order and in whole sentences|suburb today/, "the lines read as «speak in fragments» are gone");
  assert.match(VOICE_REMINDER_EN, /Short lines, whole sentences: terse is not elliptical\. Neutral English, no dialect or period idiom/);
  assert.doesNotMatch(VOICE_REMINDER_EN, /Contractions and fragments/);
  assert.match(dialectLine(false), /^Speech: neutral English \(the owner's «period British» switch is off\)\. Every line is a whole sentence/);
  assert.match(dialectLine(undefined), /neutral English/, "absent is off");
  assert.match(dialectLine(true), /^Speech: period British \(the owner's switch\)\. A speaker may carry a few period marks/);
  // the frame: an English campaign reads the dialect line after the register; the switch turns it; the profiles' head
  const c = await loopCampaign({ legacyVoiceLayer: true });
  try {
    const met = await c.turn("Bess comes with me.", [{ text: "Bess falls in beside you.", toolCalls: [
      { name: "upsert_character", arguments: { localKey: "bess", name: "Bess Coldwater", kind: "companion", party: true, present: true, description: "The canal warden." } },
      { name: "note_character", arguments: { actorRef: "bess", speech: { register: "canal warden; terse", sentenceLength: "short", tics: [], neverSays: [], address: [] } } }, finish()] }]);
    assert.equal(met.result.status, "committed", JSON.stringify(c.errors));
    const next = await c.turn("I look at the water.", [{ text: "Black water under the fog. Bess watches it with you.", toolCalls: [finish()] }]);
    const { buildDmLoopContext } = await import("../src/lib/gameplay/dm-loop/context.ts");
    const source = (await c.row(next.input.operationId)).source;
    const layer1 = (src) => buildDmLoopContext(src, next.input).system[0].text;
    const all = (src) => buildDmLoopContext(src, next.input).system.map((block) => block.text).join("\n\n");
    assert.ok(layer1(source).includes(dialectLine(false)), "off by default");
    assert.ok(layer1(source).indexOf("Narration register: plain") < layer1(source).indexOf(dialectLine(false)), "beside the register");
    assert.ok(layer1({ ...source, dmOptions: { ...(source.dmOptions ?? {}), periodBritish: true } }).includes(dialectLine(true)), "the switch on");
    assert.match(all(source), /Speech profiles of the people in the scene \([^)]*«sentences short» means short whole sentences, never fragments\):\n- Bess Coldwater: canal warden; terse; sentences short/);
    // the measurement's variants (never stored): (b) no profiles; (c) no detail line; (f) the instruction in place
    assert.doesNotMatch(all({ ...source, voiceLayerOff: true, promptVariant: { speechProfilesOff: true } }), /Speech profiles of the people|Voice\. People speak|Before a line: what does/);
    assert.doesNotMatch(layer1({ ...source, promptVariant: { detailRuleOff: true } }), /One physical detail per beat/);
    assert.match(layer1(source), /One physical detail per beat/);
    const f = all({ ...source, promptVariant: { registerAndVoice: "Write like a ship's log." } });
    assert.ok(f.includes("Write like a ship's log."));
    assert.doesNotMatch(f, /Narration register: plain|Voice\. People speak|Speech profiles of the people|Before a line: what does|Speech: neutral English/);
  } finally { await c.f.db.close(); }
  // a Russian campaign has no English dialect line
  const ru = await loopCampaign({ language: "ru" });
  try {
    const played = await ru.turn("Смотрю.", [{ text: "Туман над водой.", toolCalls: [finish()] }]);
    const { buildDmLoopContext } = await import("../src/lib/gameplay/dm-loop/context.ts");
    assert.doesNotMatch(buildDmLoopContext((await ru.row(played.input.operationId)).source, played.input).system[0].text, /Speech: neutral English|period British/);
  } finally { await ru.f.db.close(); }
});

test("Part 3 item 9: «period British» is a separate switch, off by default; a dialect voice sample travels only with it on", async () => {
  const { parseDmOptions, parseDmOptionsPatch } = await import("../src/lib/gameplay/dm-loop/options.ts");
  const { voiceExamplesBlock, dialectMarks, isDialectPassage, parseVoicePassages } = await import("../src/lib/gameplay/dm-loop/voice.ts");
  assert.equal("periodBritish" in parseDmOptions({}), false, "absent unless set: the owner's options read as before");
  assert.equal(parseDmOptions({ periodBritish: true }).periodBritish, true);
  assert.deepEqual(parseDmOptionsPatch({ periodBritish: false }), { periodBritish: false });
  assert.throws(() => parseDmOptionsPatch({ periodBritish: "yes" }), /options\.periodBritish is not allowed/);
  // synthetic samples (nothing of the owner's bank): one neutral, one carrying dialect marks, one tagged dialect
  const samples = [
    "## quiet\nThe lock-keeper wiped his hands and said nothing for a while. \"The boat went through at nine,\" he said at last. \"I wrote it down.\"",
    "## argument\n\"I'll not have it, guv'nor,\" she said. \"Half seven, and not a minute past, or you're out on the towpath.\"",
    "## bargaining · register: dialect\n\"Two shillings, and that's me being kind to you,\" said the carter.",
  ].join("\n---\n");
  const rows = parseVoicePassages(samples);
  assert.deepEqual(rows.map((row) => isDialectPassage(row)), [false, true, true]);
  assert.ok(dialectMarks(rows[1].text) >= 2);
  const off = voiceExamplesBlock(samples, "all", { language: "English" });
  assert.equal(off.passages, 1);
  assert.equal(off.dialect, 2, "counted, never silent");
  assert.ok(off.text.includes("The lock-keeper") && !off.text.includes("guv'nor") && !off.text.includes("carter"));
  const on = voiceExamplesBlock(samples, "all", { language: "English", periodBritish: true });
  assert.equal(on.passages, 3);
  assert.equal(on.dialect, 0);
  assert.match(on.text, /<example kind="bargaining" register="dialect">/);
  // the settings screen offers it next to «Narration»
  const screen = read("src/components/registry/settings-screen.tsx");
  assert.match(screen, /title=\{c\("Британская речь эпохи", "Period British"\)\}[\s\S]*?checked=\{!!current\?\.options\.periodBritish\}[\s\S]*?saveDepth\(\{ options: \{ periodBritish: value \} \}\)/);
});

test("Part 1 (found on the real DM): a player-visible roll's result says the story goes on after the card; an NPC's private one does not", async () => {
  const { rollToolOutput, ROLL_STORY_NOTE } = await import("../src/lib/gameplay/dm-loop/standing-roll.ts");
  const c = await loopCampaign({});
  try {
    c.forceDice([12, 12]);
    const played = await c.turn("I look.", [
      { text: "You look along the gap.", toolCalls: [roll(c.hero, "Investigation: the gap"), roll(c.npc, "The clerk's Perception: the fog", { visibility: "private" })] },
      { text: " Three crates are gone, and nothing moves in the fog.", toolCalls: [finish()] }]);
    assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
    const row = await c.row(played.input.operationId);
    const [shown, hidden] = row.checkpoint.dmLoop.receipts.filter((r) => r.call.name === "roll");
    assert.equal(JSON.parse(rollToolOutput(shown, row.checkpoint.checks)).story, ROLL_STORY_NOTE);
    assert.equal(JSON.parse(rollToolOutput(hidden, row.checkpoint.checks)).story, undefined);
    assert.match(ROLL_STORY_NOTE, /story goes on after it: tell what came of it as text, then the bookkeeping/);
  } finally { await c.f.db.close(); }
});

test("Part 4: the stand-in DM can leave a roll untold on the real loop — refused once, then the interface line under the card", async () => {
  const { createFakeDmModel } = await import("../src/lib/server/dm/model/fake.ts");
  const fake = createFakeDmModel({ providerId: "anthropic", modelId: "claude-opus-5-5" });
  const c = await loopCampaign({});
  try {
    const played = await c.turn(`I look around the yard. [stand-in: untold roll by ${c.hero}]`, [], { dice: [12], deps: { model: () => fake, rollCheck: noCheck } });
    assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
    const row = await c.row(played.input.operationId);
    const receipts = row.checkpoint.dmLoop.receipts;
    assert.deepEqual(receipts.filter((r) => r.call.name === "finish_turn").map((r) => r.result.ok).slice(0, 2), [false, true], "the first finish_turn is refused");
    assert.match(receipts.find((r) => r.call.name === "finish_turn" && !r.result.ok).result.reason, /The roll's outcome is not told/);
    const kinds = row.checkpoint.dmLoop.diagnostics.map((d) => d.kind);
    assert.equal(kinds.filter((k) => k === "outcome_retry").length, 1, kinds.join(","));
    assert.ok(kinds.includes("outcome_untold"), kinds.join(","));
    const id = played.result.checks[0].id;
    assert.deepEqual(played.result.cardLines.untold, [id]);
    assert.equal(turnCards(played.result, { heroId: c.hero }).find((card) => card.kind === "roll").untold, true);
    assert.match(played.result.narration, /look the place over/);
    // Without the marker the stand-in plays as before: one finish_turn, no roll.
    const plain = await c.turn("I wait.", [], { deps: { model: () => fake, rollCheck: noCheck } });
    assert.equal(plain.result.status, "committed");
    assert.equal(plain.result.checks.length, 0);
    assert.match(plain.result.narration, /You said: «(Player: )?I wait\.»/);
  } finally { await c.f.db.close(); }
});
