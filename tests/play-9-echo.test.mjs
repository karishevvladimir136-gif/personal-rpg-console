import assert from "node:assert/strict";
import test from "node:test";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { presentable } from "../src/lib/gameplay/dm-loop/presentation.ts";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
import { runTwoPassTurn } from "../src/lib/gameplay/dm-loop/two-pass/index.ts";

const direction = "Уточнение для сцены: доступ, согласие или принадлежность ещё не подтверждены. Не повторяй отклонённое действие без нового основания. Сыграй положение как есть, до выбора игрока.";
const prose = "На ступеньках звенит медная монета.";
const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };
const visible = events => events.filter(e => e.type === "text").map(e => e.text).join("").trim();

test("Only the exact scene direction on its own line is withheld across arbitrary deltas", async () => {
  const read = async pieces => {
    const usage = { type: "usage", usage: {} };
    async function* stream() {
      for (const text of pieces) {
        yield { type: "text_delta", text };
        yield usage;
      }
    }
    const events = await Array.fromAsync(presentable(stream()));
    assert.equal(events.filter(e => e === usage).length, pieces.length);
    return events.filter(e => e.type === "text_delta").map(e => e.text).join("");
  };
  for (let i = 0; i <= direction.length; i++) {
    assert.equal(await read([direction.slice(0, i), direction.slice(i), "\n\n", prose]), prose);
  }
  assert.equal(await read([...("Пауза.\n\n " + direction + "\r\n\r\n" + prose)]), "Пауза.\n\n" + prose);
  assert.equal(await read([direction]), "");
  for (const keep of ["Уточнение для сцены: кто у окна?", direction.slice(0, -1), "«" + direction + "»",
    direction + " — читает писарь.", "Она читает " + direction, "  Ярмарка.\n\n— Здравствуй."]) {
    assert.equal(await read([...keep]), keep);
  }
});

test("A failed prefix stays private and retry commits only the visible prose", async () => {
  const c = await loopCampaign();
  try {
    const first = await c.turn("I listen.", [
      { text: direction.slice(0, 100), failAfterText: true },
      { text: direction + "\n\n" + prose, toolCalls: [finish] },
    ], { model: { chunk: 1 } });
    assert.equal(first.result.status, "failed");
    assert.equal(visible(c.live), "");
    const { result } = await c.retry(first);
    assert.equal(result.status, "committed", JSON.stringify(c.errors));
    assert.equal(visible(c.live), prose);
    assert.equal(result.narration, prose);
    assert.equal((await c.row(first.input.operationId)).narration, prose);
    assert.equal((await c.state()).scenes.at(-1).body, prose);
  } finally { await c.f.db.close(); }
});

test("Writer and bookkeeper preserve the story and its private ledger boundary", async () => {
  const c = await loopCampaign();
  try {
    const writer = createScriptedDmModel([{ text: direction + "\n\n" + prose + "\n<ledger>Scene: exploration</ledger>" }],
      { providerId: "anthropic", modelId: "claude-fable-5-1", chunk: 5 });
    const bookkeeper = createScriptedDmModel([{ toolCalls: [finish] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
    const base = await c.deps(writer);
    const result = await runTwoPassTurn(await c.input("I listen."), { ...base,
      pin: async claim => ({ ...(await base.pin(claim)), providerId: "anthropic", modelId: "claude-fable-5-1", effort: "high" }),
      bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: bookkeeper } });
    assert.equal(result.status, "committed", JSON.stringify(c.errors));
    assert.equal(result.narration, prose);
    assert.equal(visible(c.live), prose);
    assert.equal((await c.state()).scenes.at(-1).body, prose);
  } finally { await c.f.db.close(); }
});
