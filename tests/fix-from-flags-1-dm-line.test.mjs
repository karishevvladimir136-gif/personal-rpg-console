// FIX_FROM_FLAGS_1 Part 5 (flag 3): one line in the DM layer, L0 and L1 — the player who says where the hero goes is taken
// there, the cost said in the story, never an out-of-game question or bracket (the only out-of-game line is the rules');
// the eval's language lines gain «out-of-game bracket», counted with no model. $0 (the eval turn itself needs a key).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { GO_LINE_EN, GO_LINE_RU, PLAYER_LINES_EN, PLAYER_LINES_RU, leanLayer } from "../src/lib/gameplay/dm-loop/lean-layer.ts";
import { DIET_LINES_EN, DIET_LINES_RU } from "../src/lib/gameplay/dm-loop/diet/layer.ts";
import { outOfGameBrackets } from "../src/lib/gameplay/dm-loop/out-of-game-brackets.ts";

const src = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

test("L0 (the default): the go line, in English and Russian, in place of «ask in one line» before a long move", () => {
  for (const words of [/Take the hero where the player says, and no further;/, /tell the cost in the story — what is left behind, who notices —/, /never as a question out of game or a bracket;/, /out of game, say only the rules: «that needs a check»\./])
    assert.match(GO_LINE_EN, words);
  assert.match(GO_LINE_RU, /Веди героя туда, куда сказал игрок, и не дальше;[\s\S]*никогда вопросом вне игры или в скобках;[\s\S]*«здесь нужна проверка»/);
  assert.ok(leanLayer("English", false).endsWith(PLAYER_LINES_EN) && PLAYER_LINES_EN.startsWith(GO_LINE_EN));
  assert.ok(leanLayer("Russian", true).endsWith(PLAYER_LINES_RU) && PLAYER_LINES_RU.startsWith(GO_LINE_RU));
  assert.doesNotMatch(leanLayer("English", false), /ask in one line/, "the old ask is gone from L0");
  // the bare words «out-of-game question» mark the out-of-game page for the scripted DMs of the table harnesses
  // (scripts/game-player-1/scripted.mjs): the layer, on every page, must not carry them
  assert.doesNotMatch(leanLayer("English", false), /out-of-game question/);
});

test("L1 (selectable): the same line short — twelve words or fewer — in place of «Ask first before a long move»", () => {
  assert.ok(DIET_LINES_EN.includes("Go where the player says; cost goes in the story, never brackets."));
  assert.ok(DIET_LINES_RU.includes("Куда игрок сказал — туда; цена — в истории, без скобок."));
  assert.ok(!DIET_LINES_EN.some((line) => /Ask first before a long move/.test(line)));
  for (const line of [...DIET_LINES_EN, ...DIET_LINES_RU]) assert.ok(line.split(/\s+/).filter(Boolean).length <= 12, line);
});

test("the eval's language line «out-of-game bracket»: the owner's flag 3 turn counts 1; the rules' own line and story brackets 0", () => {
  const flag3 = "Captain Varley steps into the gateway. (Out of game: leaving for the pit now means walking off the watch long before the six o'clock whistle, and the long crate stays on the quay. Do you still mean to go?)";
  assert.equal(outOfGameBrackets(flag3).length, 1);
  assert.equal(outOfGameBrackets("(Вне игры: ты точно уходишь?)").length, 1);
  assert.equal(outOfGameBrackets("(OOC: want to skip ahead?)").length, 1);
  assert.equal(outOfGameBrackets("(Would you rather wait for the whistle?)").length, 1, "a bracketed question put to the player");
  assert.equal(outOfGameBrackets("(That needs a check.)").length, 0, "the rules' own line");
  assert.equal(outOfGameBrackets("You climb down (the ladder is wet) and the bell rings (twice?) far above.").length, 0, "story brackets");
  const score = src("scripts/diet/score.mjs");
  assert.match(score, /const brackets = outOfGameBrackets\(r\.narration\);/);
  const dm = src("scripts/eval/dm.mjs");
  assert.match(dm, /\["out-of-game bracket \(target 0\)", "outOfGameBrackets"\]/);
  assert.match(dm, /outOfGameBrackets: scores\.reduce\(\(s, r\) => s \+ \(r\.outOfGameBrackets\?\.length \?\? 0\), 0\),/);
});
