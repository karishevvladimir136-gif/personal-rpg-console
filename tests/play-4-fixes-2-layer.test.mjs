// PLAY_4_FIXES_2 item 9, from the player's case (PLAYTEST_MODEL_1): turn 19 — «We set out for Gallow Pit now — the whole
// road — and go into the mine.» — was played as a four-hour night march that broke Wenna's promise to Pell («first at the
// counter at the morning bell»), with nothing asked; from turn 4 the narration slid from «you» to «Wenna» and stayed.
// The lean layer now carries two lines, in English and Russian: a move that costs more than a scene's time or breaks what
// the hero said or promised is asked in one line before it is made (an empty or garbled turn is asked, not waited on),
// and the hero is «you» throughout. They reach the DM on the single loop and on the writer of the split. Disposable
// PGlite, scripted models; no model is called (the live proof is docs/runs/play-4-fixes-2/live/t3.json).
import test from "node:test";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { CHECK_TURN_LINES_EN, LEAN_LAYER_EN, LEAN_LAYER_RU, ORDER_LINE_EN, PLAYER_LINES_EN, GO_LINE_EN, GO_LINE_RU, PLAYER_LINES_RU, leanLayer } from "../src/lib/gameplay/dm-loop/lean-layer.ts";
import { FIGHT_LINES_EN } from "../src/lib/fight/layer.ts";
import { runTwoPassTurn } from "../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";

const TURN_19 = "We set out for Gallow Pit now — the whole road — and go into the mine.";
const finish = { name: "finish_turn", arguments: { sceneKinds: ["conversation"], spotlight: [], playerMoment: false } };
const noCheck = async () => ({ untold: [], undeclared: [], costUsdMicros: 0, error: null });
const systemText = (request) => request.system.map((block) => block.text).join("\n");
const words = (text) => text.split(/\s+/).filter(Boolean).length;

test("item 9: the two lines close the lean layer, in English and in Russian, a few words each", () => {
  // FIX_FROM_FLAGS_1 Part 5 (flag 3): the first line is now the go line — the player who says where the hero goes is taken
  // there (and no further), the cost in the story, never an out-of-game question or bracket (it replaced «ask in one line»)
  assert.ok(PLAYER_LINES_EN.startsWith(GO_LINE_EN) && GO_LINE_EN.startsWith("Take the hero where the player says, and no further;"));
  assert.match(PLAYER_LINES_EN, /An empty or garbled turn: ask, do not wait\./u);
  assert.match(PLAYER_LINES_EN, /Speak to the hero as «you», in the second person, throughout\./u);
  assert.ok(PLAYER_LINES_RU.startsWith(GO_LINE_RU) && GO_LINE_RU.startsWith("Веди героя туда, куда сказал игрок, и не дальше;"));
  assert.match(PLAYER_LINES_RU, /К герою — на «ты», во втором лице, всё время\./u);
  assert.ok(words(PLAYER_LINES_EN) <= 66 && words(PLAYER_LINES_RU) <= 56, "a few lines, not a block (the go line is the longest)");
  // MERGE_ROUND_3: FIGHT_FEEL_1's fight lines sit between the check-turn lines and these two, which keep the end.
  // DM_PROMPT_DIET_1 D′ fix 2 (pinned again on purpose): the order line stands just before these two.
  // The measured voice stays intact. Clarify the distinction between game math and facts before checks.
  const quantities = "Here “numbers” means dice and modifiers. Keep actual counts, prices, distances and deadlines in the story.";
  assert.equal(leanLayer("English", false), `${LEAN_LAYER_EN} ${quantities} ${CHECK_TURN_LINES_EN} ${FIGHT_LINES_EN} ${ORDER_LINE_EN} ${PLAYER_LINES_EN}`);
  assert.ok(leanLayer("Russian", true).startsWith(LEAN_LAYER_RU) && leanLayer("Russian", true).endsWith(PLAYER_LINES_RU));
});

test("item 9: turn 19's line reaches a DM that has the two lines — the single loop, English and Russian", async () => {
  for (const language of ["en", "ru"]) {
    const c = await loopCampaign({ language, instructions: null });
    try {
      const played = await c.turn(TURN_19, [{ text: language === "ru" ? "Всю дорогу, этой ночью — а как же утренний колокол у Пелла? " : "The whole road, tonight — and Pell's counter at the morning bell? ", toolCalls: [finish] }],
        { deps: { rollCheck: noCheck } });
      assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
      const system = systemText(played.model.requests[0]);
      assert.ok(system.includes(language === "ru" ? PLAYER_LINES_RU : PLAYER_LINES_EN), `${language}: the two lines are in the DM's instructions`);
    } finally { await c.f.db.close(); }
  }
});

test("item 9: on the owner's split the writer has the two lines (the playtest ran on it)", async () => {
  const c = await loopCampaign({ language: "en" });
  try {
    const writer = createScriptedDmModel([{ text: "The whole road, tonight — and Pell's counter at the morning bell?\n\n<ledger>\ntime: 1 minute\n</ledger>" }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
    const bookkeeper = createScriptedDmModel([{ text: "", toolCalls: [finish] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
    const base = await c.deps(writer, { rollCheck: noCheck });
    const deps = { ...base, pin: async (claim) => ({ ...(await base.pin(claim)), providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high" }),
      bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: bookkeeper } };
    const result = await runTwoPassTurn(await c.input(TURN_19), deps);
    assert.equal(result.status, "committed", JSON.stringify(c.errors));
    // MERGE_ROUND_4 Part 2 item 1: the default layer is L0 again — the lean layer's long form on the writer's page.
    assert.ok(systemText(writer.requests[0]).includes(PLAYER_LINES_EN), "L0 (the default): the lean layer's two lines");
    // DM_PROMPT_DIET_1: L1 (selectable) carries the two lines short, a line each (twelve words or fewer).
    const current = await c.settings.read();
    await c.settings.save({ expectedRevision: current.revision, runtime: current.runtime, dmTurn: current.dmTurn, depth: current.depth, split: current.split,
      limits: current.limits, options: { ...(current.options ?? {}), dietLayer: "L1" } });
    const writerL1 = createScriptedDmModel([{ text: "The whole road, then.\n\n<ledger>\ntime: 1 minute\n</ledger>" }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
    const bookkeeperL1 = createScriptedDmModel([{ text: "", toolCalls: [finish] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
    const baseL1 = await c.deps(writerL1, { rollCheck: noCheck });
    const again = await runTwoPassTurn(await c.input(TURN_19), { ...baseL1, pin: async (claim) => ({ ...(await baseL1.pin(claim)), providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high" }),
      bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: bookkeeperL1 } });
    assert.equal(again.status, "committed", JSON.stringify(c.errors));
    const page = systemText(writerL1.requests[0]);
    for (const line of ["Go where the player says; cost goes in the story, never brackets.", "An empty or garbled turn: ask, do not wait.", "Speak to the hero as «you», throughout."])
      assert.ok(page.includes(line), `L1: the writer's instructions carry «${line}»`);
  } finally { await c.f.db.close(); }
});
