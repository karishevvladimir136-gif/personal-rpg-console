// VOICE_EN_1 (docs/stages/VOICE_EN_1.md «The build»): the English voice layer and reminder (part 1), «want before
// the line» in English (part 2), the English examples with the register tag, the owner's picks and grates (part 3),
// English speech profiles (part 4), the English quotable-line check with the StoryScope tells (part 5), the English
// metrics (part 6) and the replay's --lang (part 7). Every passage and line in this file is a SYNTHETIC placeholder
// written for the test — never the owner's bank, never another author's text.
import test from "node:test";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { buildDmLoopContext, estimateTokens } from "../src/lib/gameplay/dm-loop/context.ts";
import { VOICE_LAYER_EN, VOICE_LAYER_RU, VOICE_REMINDER_EN, VOICE_REMINDER_RU, voiceLayer, voiceReminder } from "../src/lib/gameplay/dm-loop/voice.ts";
import { writerSystem } from "../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { dmTurnShape, writerTurnShape, WANT_BEFORE_THE_LINE_EN } from "../src/lib/gameplay/dm-loop/roles.ts";

const finish = (kind = "quiet") => ({ name: "finish_turn", arguments: { sceneKinds: [kind], spotlight: [], playerMoment: false, nextTension: "calm" } });

// --- Part 1: the English voice layer and the reminder ------------------------------------------------------------

test("§1 the English layer is native English prose of 400–600 tokens, the reminder at most 120, and both carry what the stage asks", () => {
  const tokens = estimateTokens(VOICE_LAYER_EN);
  assert.ok(tokens >= 400 && tokens <= 600, `layer ${tokens} tokens`);
  assert.ok(estimateTokens(VOICE_REMINDER_EN) <= 120, `reminder ${estimateTokens(VOICE_REMINDER_EN)} tokens`);
  // Prose, not a list, not a translation: no bullet lines, no Cyrillic, paragraphs of sentences.
  assert.doesNotMatch(VOICE_LAYER_EN, /^\s*[-*•\d]+[.)]?\s/m, "not a list");
  assert.doesNotMatch(VOICE_LAYER_EN + VOICE_REMINDER_EN, /\p{Script=Cyrillic}/u, "no Cyrillic");
  assert.ok(VOICE_LAYER_EN.split(/\n\s*\n/).length >= 6, "several paragraphs");
  for (const needle of [
    "People speak to get something from the person in front of them, not to be quoted", "what they want from the hero right now",
    "Speaking is not answering", "answer a question with a question", "shorter than feels safe", "don't name their feelings aloud",
    "contractions, fragments, tag questions, the interruption and the word left out", "never British and American in one sentence", "never phonetic spelling",
    "Prices, terms and risks go into the narration", "they don't explain the game",
    "Register belongs to the speaker", "An innkeeper, an old king and the narrator don't sound alike", "nobody else picks it up", "the narrator's voice stays plain",
    "names the grievance in their own words — who did what, and who answers for it — not an epigram", "not on a maxim",
    "would a living person say this aloud, to someone's face, in that second?", "at most once a scene",
    "dry and dark", "nobody explains it", "Understatement over wordplay", "no puns on sound", "no quip on what the other person just said",
    "Don't explain what a scene means", "Leave ends open: not every thread closes, not every scene resolves", "say she was afraid",
    "said unchanged in a suburb today, it isn't this world's line", "only be said on a stage, it isn't a person's"])
    assert.ok(VOICE_LAYER_EN.includes(needle), needle);
  for (const needle of ["want from the hero right now", "Don't answer every point in order", "Contractions and fragments", "one accent per mouth",
    "into the narration, not into lines", "A high register stays with its one speaker", "in that second?"])
    assert.ok(VOICE_REMINDER_EN.includes(needle), needle);
  // Each language gets its own; the Russian texts are unchanged.
  assert.equal(voiceLayer("English", null, "off"), VOICE_LAYER_EN);
  assert.equal(voiceLayer("Russian", null, "off"), VOICE_LAYER_RU);
  assert.equal(voiceReminder("English"), VOICE_REMINDER_EN);
  assert.equal(voiceReminder("Russian"), VOICE_REMINDER_RU);
  assert.equal(voiceLayer("English", null, "off", { layerOff: true }), "", "the replay's «off» leaves it out");
  assert.equal(voiceReminder("English", { layerOff: true }), "");
});

test("§1 an English campaign carries the English layer in the cached layer 1 after the turn shape and the reminder at the end of the last block, for both roles", async () => {
  const c = await loopCampaign({ language: "en" });
  try {
    const first = await c.turn("I look at the water.", [{ text: "Water. ", toolCalls: [finish()] }]);
    const system = first.model.requests[0].system;
    const layer1 = system[0].text;
    assert.ok(layer1.includes(VOICE_LAYER_EN), "the English voice prose is in layer 1");
    assert.ok(layer1.indexOf("Shape of a turn") < layer1.indexOf(VOICE_LAYER_EN), "after the turn shape");
    assert.ok(layer1.indexOf(VOICE_LAYER_EN) < layer1.indexOf("Campaign language: English"), "before the language line");
    assert.equal(system[0].cache, true);
    assert.doesNotMatch(layer1, /Голос\. Люди говорят/, "never the Russian layer");
    const last = system.at(-1);
    assert.equal(last.cache, false);
    assert.ok(last.text.endsWith(VOICE_REMINDER_EN), "the reminder closes the last block");
    const source = (await c.row(first.input.operationId)).source;
    const writer = writerSystem(buildDmLoopContext(source, first.input, { role: "writer" }));
    assert.ok(writer[0].text.includes(VOICE_LAYER_EN), "the writer's layer 1 too");
    assert.ok(writer.at(-1).text.endsWith(VOICE_REMINDER_EN), "the writer's last block too");
    // The replay's «off» variant leaves both out (the prompt before the voice stages).
    const off = buildDmLoopContext({ ...source, voiceLayerOff: true }, first.input);
    assert.ok(!off.system[0].text.includes(VOICE_LAYER_EN));
    assert.ok(!off.system.at(-1).text.endsWith(VOICE_REMINDER_EN));
  } finally { await c.f.db.close(); }
});

// --- Part 2: want before the line (VOICE part 2 built it for both languages; verified here, not rewritten) -------

test("§2 «want before the line» heads the English turn shape of both roles and reaches an English campaign's layer 1 before the voice layer", async () => {
  assert.equal(WANT_BEFORE_THE_LINE_EN, "Before a person speaks, decide in your thinking what they want from the hero right now — the line serves that want (a step of thought, not a tool).");
  for (const shape of [dmTurnShape("English"), writerTurnShape("English")]) assert.equal(shape.split("\n")[1], WANT_BEFORE_THE_LINE_EN, "the first line after the heading");
  const c = await loopCampaign({ language: "en" });
  try {
    const first = await c.turn("I wait.", [{ text: "You wait. ", toolCalls: [finish()] }]);
    const layer1 = first.model.requests[0].system[0].text;
    assert.ok(layer1.includes(`Shape of a turn (examples; the arrows are tool calls inside the same reply):\n${WANT_BEFORE_THE_LINE_EN}`), "the single loop");
    assert.ok(layer1.indexOf(WANT_BEFORE_THE_LINE_EN) < layer1.indexOf(VOICE_LAYER_EN), "the want first, then the voice prose");
    const source = (await c.row(first.input.operationId)).source;
    const writer = writerSystem(buildDmLoopContext(source, first.input, { role: "writer" }))[0].text;
    assert.ok(writer.includes(`the block at the end is the ledger):\n${WANT_BEFORE_THE_LINE_EN}`), "the writer");
  } finally { await c.f.db.close(); }
});
