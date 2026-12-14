// CHECK_TURN_1 Part 2 (and Part 1's card): the die as an object — the pure parts (a d100 as two d10s, the tumble's faces
// and timing, «20 + 3 = 23»), the open check the screen holds, and the wiring the screen needs (source-level: the card
// components are TSX, which these tests do not render; the screenshots in docs/runs/check-turn-1/ show them drawn).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { expandDice, sumText, tumbleFace, TUMBLE_MS, TUMBLE_STEP_MS } from "../src/components/dice/die-model.ts";
import { askAnswerLine, openAskOf } from "../src/lib/gameplay/asked-check.ts";
import { DEMO_ROLL_DURATION_MS } from "../src/lib/dice-preview.ts";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// FIX_FROM_FLAGS_1 Part 3 (flag 9): the tumble is 1.5–2 s now (CHECK_TURN_1's 600–900 ms read as a twitch)
test("the tumble lasts 1.5–2 s, and the Story card's playback takes the same time", () => {
  assert.ok(TUMBLE_MS >= 1500 && TUMBLE_MS <= 2000, `TUMBLE_MS ${TUMBLE_MS}`);
  assert.equal(DEMO_ROLL_DURATION_MS, TUMBLE_MS);
  assert.ok(TUMBLE_STEP_MS > 0 && TUMBLE_STEP_MS < TUMBLE_MS / 5);
  assert.match(read("src/components/dice/die-roll.module.css"), /animation: tumble 1700ms/);
});

test("a d100 is two d10s — tens and units; every other die is itself", () => {
  assert.deepEqual(expandDice([{ sides: 100, value: 42 }]).map((die) => [die.sides, die.label]), [[100, "40"], [10, "2"]]);
  assert.deepEqual(expandDice([{ sides: 100, value: 7 }]).map((die) => die.label), ["00", "7"]);
  assert.deepEqual(expandDice([{ sides: 100, value: 100 }]).map((die) => die.label), ["00", "0"]);
  assert.deepEqual(expandDice([{ sides: 100, value: null }]).map((die) => die.label), ["?", "?"]);
  for (const sides of [4, 6, 8, 10, 12, 20]) assert.deepEqual(expandDice([{ sides, value: sides }]), [{ sides, value: sides, label: String(sides) }]);
  assert.deepEqual(expandDice([{ sides: 6, value: 4 }, { sides: 6, value: 2 }]).map((die) => die.label), ["4", "2"]);
});

test("a tumbling die shows faces inside its own sides, from a fixed sequence (no random source, never the record)", () => {
  for (const sides of [4, 6, 8, 10, 12, 20, 100]) {
    const max = sides === 100 ? 10 : sides;
    for (let step = 0; step < 40; step++) {
      const face = tumbleFace(sides, step, step % 3);
      assert.ok(face >= 1 && face <= max, `d${sides} step ${step}: ${face}`);
      assert.equal(face, tumbleFace(sides, step, step % 3), "the same step shows the same face");
    }
  }
  assert.notEqual(tumbleFace(20, 0, 0), tumbleFace(20, 0, 1), "dice thrown together do not show the same face");
  assert.doesNotMatch(read("src/components/dice/die-model.ts"), /Math\.random|crypto/u);
  assert.doesNotMatch(read("src/components/dice/die-roll.tsx"), /Math\.random|crypto/u);
});

test("the sum line: «20 + 3 = 23», several dice, a negative modifier, nothing to add", () => {
  assert.equal(sumText([20], 3, 23), "20 + 3 = 23");
  assert.equal(sumText([4, 2, 6], 2, 14), "4 + 2 + 6 + 2 = 14");
  assert.equal(sumText([2], -1, 1), "2 − 1 = 1");
  assert.equal(sumText([7], 0, 7), "7 = 7");
});

const turn = (id, over) => ({ id, mode: "game", status: "committed", input: "x", created_at: `2026-12-09T10:0${id.length}:00Z`, canRetry: false, ...over });
const ask = { id: "a1", actorId: "h", actorName: "Hero", kind: "skill", reason: "Insight: read Bess", skill: "Insight", difficulty: "normal", dc: null,
  modifier: 2, addends: [], advantage: "normal", advantageReason: null, roll: {} };

test("the screen holds the asked check open until a game turn closes it; the Roll's own turn keeps the dice turning", () => {
  const asking = { ...turn("t1", {}), askedCheck: ask, created_at: "2026-12-09T10:01:00Z" };
  assert.deepEqual(openAskOf([asking]), { ask, askingTurnId: "t1", state: "open" });
  // a council line leaves it open
  assert.equal(openAskOf([asking, turn("t2", { mode: "companion", created_at: "2026-12-09T10:02:00Z" })])?.state, "open");
  // the Roll's line on its way: rolling; told: gone
  const answer = (status) => turn("t3", { input: askAnswerLine(ask), status, created_at: "2026-12-09T10:03:00Z" });
  assert.equal(openAskOf([asking, answer("generating")])?.state, "rolling");
  assert.equal(openAskOf([asking, answer("awaiting_confirmation")])?.state, "rolling");
  assert.equal(openAskOf([asking, answer("committed")]), null);
  // another line withdraws it — gone at once, even while that turn runs
  assert.equal(openAskOf([asking, turn("t3", { input: "I leave", status: "generating", created_at: "2026-12-09T10:03:00Z" })]), null);
  // a cancelled answer does not close it
  assert.equal(openAskOf([asking, answer("cancelled")])?.state, "open");
  // no ask: nothing
  assert.equal(openAskOf([turn("t1", {})]), null);
});

test("the wiring: the Ask card in the ribbon sends the answer line; the cards take the campaign's palette; the Story keeps the asked line", () => {
  const surface = read("src/components/play-surface/play-surface.tsx");
  assert.match(surface, /openAskOf\(turns\)/);
  assert.match(surface, /<AskCard [^>]*onRoll=\{rollHere\}/);
  assert.match(surface, /return editor\.current\.roll\(openAsk\.ask\.id, line\)/);
  assert.doesNotMatch(surface, /<AskCard [^>]*onRoll=\{sendSentence\}/, "the answer must bypass the draft");
  // (LEVELING_1 puts the Level up card after the Ask card)
  assert.match(surface, /lead=\{<>\{initiativeCard\}\{askCard\}(\{levelCard\})?\{turnChoice\.chips\}<\/>\}/);
  assert.match(surface, /"--card-accent": accent/);
  const card = read("src/components/dice/ask-card.tsx");
  assert.match(card, /onRoll\(askAnswerLine\(ask\)\)/);
  assert.match(card, /<DifficultyBlock difficulty=\{ask\.difficulty\} dc=\{ask\.dc\} \/>/);
  const timeline = read("src/components/registry/turn-timeline.tsx");
  assert.match(timeline, /data-testid="asked-line"/);
  assert.match(timeline, /autoRoll=\{answered\}/);
  // one die component for checks, saves, attacks and damage — the Story card and the cards at the picture
  for (const path of ["src/components/gameplay-dice.tsx", "src/components/play-surface/surface-cards.tsx"]) assert.match(read(path), /<DieRoll /);
  // reduced motion: the settled die at once
  assert.match(read("src/components/dice/die-roll.tsx"), /prefers-reduced-motion: reduce/);
  assert.match(read("src/components/dice/die-roll.module.css"), /@media \(prefers-reduced-motion: reduce\)/);
  // the dice page is behind the preview switch
  assert.match(read("src/app/preview/dice/page.tsx"), /if \(!enginePreviewEnabled\(\)\) notFound\(\)/);
});
