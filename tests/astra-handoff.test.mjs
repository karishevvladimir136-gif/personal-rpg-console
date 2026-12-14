import test from "node:test";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { closingQuestionStream, splitClosingQuestion } from "../src/lib/gameplay/dm-loop/closing-question.ts";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
import { runTwoPassTurn } from "../src/lib/gameplay/dm-loop/two-pass/index.ts";

const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };
const textOf = (events) => events.filter((event) => event.type === "text").map((event) => event.text).join("");

test("only the final literal line is held, at any chunk boundary", () => {
  for (const body of ["What do you do?", "The bell rings.\n\nWhat do you do?", "Колокол звонит.\r\nЧто ты делаешь?   \n",
    "«Что ты делаешь?»", "— Что ты делаешь?", "Marta says, “What do you do?”", "She asks: What do you do?",
    "## What do you do?", "What do you do?\n------------", "What do you do? she asks.", "What do you do next?",
    "A bell.\nWhat do you do?\nMarta turns away.", "What do you do?\n\n## Morning", "What do you do?\n\nЧто ты делаешь?"]) {
    const question = splitClosingQuestion(body);
    for (let boundary = 0; boundary <= body.length; boundary++) {
      let text = "";
      const stream = closingQuestionStream((piece) => { text += piece; });
      stream.push(body.slice(0, boundary));
      stream.push(body.slice(boundary));
      stream.finish();
      assert.equal(text, question.text, JSON.stringify({ body, boundary }));
    }
  }
  let output = "";
  const held = closingQuestionStream((piece) => { output += piece; });
  held.push("The bell rings.\n\nW");
  assert.equal(output, "The bell rings.");
  held.push("hatever happens");
  assert.equal(output, "The bell rings.\n\nWhatever happens");
  held.push("\n\nWhat do you");
  // A failed provider stream does not finish. Its partial question stays private.
  assert.equal(output, "The bell rings.\n\nWhatever happens");
});

test("the closing line survives a transport retry, and text-only turns keep it exactly once", async () => {
  const c = await loopCampaign({ language: "en" });
  try {
    const played = await c.turn("I wait.", [
      { text: "The bell rings.\n\nWhat do you do?", toolCalls: [{ name: "note_world", arguments: { kind: "clock", key: "bell", operation: "advance", amount: 1 } }] },
      { failBefore: "transport" },
      { text: "Footsteps answer.", toolCalls: [finish] },
    ], { model: { chunk: 1 } });
    assert.equal(played.result.status, "failed");
    assert.equal(textOf(c.live), "The bell rings.");
    const retry = await c.retry(played, "retry");
    const expected = "The bell rings.\n\nFootsteps answer.\n\nWhat do you do?";
    assert.equal(retry.result.narration, expected);
    assert.equal(textOf(c.live), expected);
    assert.equal((await c.row(played.input.operationId)).narration, expected);

    const offset = c.live.length;
    const scene = "На мосту никого.\n\nЧто ты делаешь?";
    const writer = createScriptedDmModel([{ text: scene + "\n\n<ledger>PRIVATE</ledger>" }], { chunk: 1 });
    const result = await runTwoPassTurn(await c.input("I listen."), {
      ...await c.deps(writer), bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high",
        model: createScriptedDmModel([{ toolCalls: [finish] }]) },
    });
    assert.equal(result.narration, scene);
    assert.equal(textOf(c.live.slice(offset)), scene);
    assert.equal(writer.requests.length, 1);

    const next = c.live.length;
    const alone = await c.turn("I wait once more.", [{ text: "What do you do?", toolCalls: [finish] }], { model: { chunk: 2 } });
    assert.equal(alone.result.narration, "What do you do?");
    assert.equal(textOf(c.live.slice(next)), "What do you do?");
  } finally { await c.f.db.close(); }
});
