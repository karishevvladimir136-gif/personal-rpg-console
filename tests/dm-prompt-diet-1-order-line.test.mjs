// DM_PROMPT_DIET_1 Part D′ fix 2 (MERGE_ROUND_3 «Needs the owner»: a clear order answered with a menu). The mine fight's
// first line («I go for the one with the crossbow before he can shoot — across the camp, sword out. Corwin, cover me.»)
// was answered with Dash / Action Surge / Close in, and the Foreman's turn 4 («I attack Vane again, shield first, and try
// to drive him away from the powder.») with four options — the action never played. The lean layer carries one line, in
// English and in Russian, twelve words or fewer: a clear stated action is played, never answered with a menu. Both lines
// through a scripted DM on the owner's split, English and Russian campaigns: the line is on the writer's page, and a turn
// that plays the order out to an outcome commits. No model is called.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { TURN_4_LINE } from "./dm-prompt-diet-1-fixture.mjs";
import { ORDER_LINE_EN, ORDER_LINE_RU, PLAYER_LINES_EN, PLAYER_LINES_RU, leanLayer } from "../src/lib/gameplay/dm-loop/lean-layer.ts";
import { estimateTokens } from "../src/lib/gameplay/dm-loop/tokens.ts";
import { runTwoPassTurn } from "../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";

const MINE_LINE = JSON.parse(readFileSync(new URL("../docs/runs/merge-round-3/live/fight.json", import.meta.url), "utf8")).player;
const finish = { name: "finish_turn", arguments: { sceneKinds: ["combat"], spotlight: [], playerMoment: false } };
const noCheck = async () => ({ untold: [], undeclared: [], costUsdMicros: 0, error: null });
const systemText = (request) => request.system.map((block) => block.text).join("\n");
const words = (text) => text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
// the order played to its outcome (no menu): the DM's text on a turn of each line, in each language
const PLAYED = {
  en: { [MINE_LINE]: "You run the camp's length, sword out, and reach the man with the crossbow as he lifts it. Your cut knocks the bow aside; the bolt goes into the ground.",
    [TURN_4_LINE]: "You go in behind the shield. It takes Vane in the chest and drives him back two steps, away from the kegs, his boots sliding on the wet rock." },
  ru: { [MINE_LINE]: "Ты бежишь через лагерь с мечом наголо и настигаешь арбалетчика, когда он поднимает оружие. Удар сбивает арбалет в сторону; болт уходит в землю.",
    [TURN_4_LINE]: "Ты идёшь вперёд за щитом. Он бьёт Вейна в грудь и отбрасывает на два шага, прочь от бочонков; сапоги скользят по мокрому камню." },
};

test("fix 2: the order line — English and Russian, twelve words or fewer, beside the player's lines (which keep the end)", () => {
  assert.equal(ORDER_LINE_EN, "Play a clear stated action now; never answer it with a menu.");
  assert.equal(ORDER_LINE_RU, "Ясно заявленное действие разыграй сразу; не отвечай на него меню.");
  assert.ok(words(ORDER_LINE_EN) <= 12 && words(ORDER_LINE_RU) <= 12, `${words(ORDER_LINE_EN)} / ${words(ORDER_LINE_RU)} words`);
  assert.ok(leanLayer("English", false).endsWith(`${ORDER_LINE_EN} ${PLAYER_LINES_EN}`));
  assert.ok(leanLayer("Russian", true).endsWith(`${ORDER_LINE_RU} ${PLAYER_LINES_RU}`));
  // the layer's growth, as the stage reports it (estimateTokens, with the joining space)
  assert.equal(estimateTokens(` ${ORDER_LINE_EN}`), 16);
  assert.equal(estimateTokens(` ${ORDER_LINE_RU}`), 26);
});

for (const language of ["en", "ru"]) {
  test(`fix 2 on the owner's split (${language === "en" ? "English" : "Russian"} campaign): the mine's first line and the Foreman's turn 4 — the line on the writer's page, the order played to an outcome`, async () => {
    const c = await loopCampaign({ language, instructions: null });
    try {
      for (const line of [MINE_LINE, TURN_4_LINE]) {
        const writer = createScriptedDmModel([{ text: `${PLAYED[language][line]}\n\n<ledger>\ntime — a few seconds\nscene — combat\n</ledger>` }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
        const bookkeeper = createScriptedDmModel([{ text: "", toolCalls: [finish] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
        const base = await c.deps(writer, { rollCheck: noCheck });
        const deps = { ...base, pin: async (claim) => ({ ...(await base.pin(claim)), providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high" }),
          bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: bookkeeper } };
        const input = await c.input(line);
        const result = await runTwoPassTurn(input, deps);
        assert.equal(result.status, "committed", JSON.stringify(c.errors));
        const page = systemText(writer.requests[0]);
        assert.ok(page.includes(language === "ru" ? ORDER_LINE_RU : ORDER_LINE_EN), "the order line is on the writer's page");
        assert.ok(!page.includes(language === "ru" ? ORDER_LINE_EN : ORDER_LINE_RU), "in the instructions' language only");
        assert.match(JSON.stringify(writer.requests[0].messages), new RegExp(line.slice(0, 30).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "u"), "the player's line reached the writer");
        const row = await c.row(input.operationId);
        assert.equal(row.narration, PLAYED[language][line], "the order is played to its outcome: no menu, no question");
      }
    } finally { await c.f.db.close(); }
  });
}

test("fix 2 on the single loop: the order line is in the DM's instructions (English and Russian)", async () => {
  for (const language of ["en", "ru"]) {
    const c = await loopCampaign({ language, instructions: null });
    try {
      const played = await c.turn(TURN_4_LINE, [{ text: PLAYED[language][TURN_4_LINE], toolCalls: [finish] }], { deps: { rollCheck: noCheck } });
      assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
      assert.ok(systemText(played.model.requests[0]).includes(language === "ru" ? ORDER_LINE_RU : ORDER_LINE_EN));
    } finally { await c.f.db.close(); }
  }
});
