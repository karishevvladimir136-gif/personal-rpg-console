// ENGINE_2D_0: the battle state the engine draws, and the intents it may send back — pure.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseCombatant, parseField } from "../src/lib/live2d/battle/contracts.ts";
import { moveCost } from "../src/lib/live2d/battle/geometry.ts";
import { acceptIntent, engineState, moveIntent, parseEngineMessage } from "../src/lib/live2d/engine/engine-state.ts";

const field = parseField({
  grid: { cols: 10, rows: 6, feetPerCell: 5 }, ambient: "dim", activeParticipantId: "p-hero",
  features: [
    { key: "wall", kind: "wall", label: "стена", cells: [[4, 0], [4, 1], [4, 2], [4, 3]] },
    { key: "mud", kind: "difficult", label: "грязь", cells: [[1, 3]] },
    { key: "rock", kind: "cover", label: "валун", cells: [[2, 1]], cover: "half" },
  ],
});
const fighter = (participantId, name, side, x, y, over = {}) => ({ participantId, entityId: null, name, turnOrder: 1, placement: { position: "nearby", x, y, z: 0 }, combatant: { ...parseCombatant({}, { side }), ...over } });
const hero = fighter("p-hero", "Ярвен Сокол", "party", 1, 1, { economy: { action: true, bonus: true, reaction: true, moveFeet: 10, moveMaxFeet: 30 } });
const foe = fighter("p-foe", "Хват", "foe", 2, 2, { hp: { current: 4, max: 9 } });
const far = fighter("p-far", "Косой", "foe", 8, 1, { conditions: ["dead"] });
const view = { field, fighters: [hero, foe, far], hero, active: hero };
const hpOf = (row) => row.combatant.hp;

test("engine state: tokens, reach, legal moves within the feet left, walls and taken cells excluded", () => {
  const state = engineState({ view, round: 2, seq: 7, language: "ru", hpOf });
  assert.equal(state.v, 1);
  assert.equal(state.seq, 7);
  assert.deepEqual(state.grid, { cols: 10, rows: 6, feetPerCell: 5 });
  assert.deepEqual(state.tokens.map((row) => [row.initials, row.side, row.hero, row.active, row.down]), [["ЯС", "party", true, true, false], ["Х", "foe", false, false, false], ["К", "foe", false, false, true]]);
  assert.deepEqual(state.reach, ["p-foe"], "only the live foe within 5 ft");
  assert.deepEqual(state.hero, { id: "p-hero", x: 1, y: 1, moveFeet: 10 });
  const cells = new Set(state.moves.map((row) => `${row.x},${row.y}`));
  assert.ok(!cells.has("1,1") && !cells.has("2,2"), "neither the hero's cell nor a taken one");
  assert.ok(!cells.has("4,1"), "a wall is never a move");
  for (const move of state.moves) {
    const cost = moveCost(field, { x: 1, y: 1 }, move);
    assert.equal(move.feet, cost.feet);
    assert.ok(cost.feet <= 10 && !cost.blocked);
  }
  assert.ok(!cells.has("1,3"), "difficult ground costs double: 5 + 10 > 10");
  assert.equal(state.moves.find((row) => row.x === 2 && row.y === 1)?.intent, "Подхожу к валун, 5 фт.");
  assert.equal(state.moves.find((row) => row.x === 0 && row.y === 0)?.intent, "Иду в клетку (0, 0), 5 фт.");
  assert.ok(state.shade.dim.length + state.shade.dark.length === 60, "dim ambient, no light: every cell is shaded");
  assert.ok(state.shade.blind.some(([x, y]) => x === 5 && y === 1), "behind the wall is out of sight");
});

test("engine state: no moves when it is not the hero's turn or the hero is down", () => {
  assert.equal(engineState({ view: { ...view, active: foe }, round: 1, seq: 1, language: "en", hpOf }).moves.length, 0);
  assert.equal(engineState({ view: { ...view, active: foe }, round: 1, seq: 1, language: "en", hpOf }).hero, null);
  const downed = { ...hero, combatant: { ...hero.combatant, conditions: ["dying"] } };
  assert.equal(engineState({ view: { ...view, fighters: [downed, foe], hero: downed, active: downed }, round: 1, seq: 1, language: "en", hpOf }).moves.length, 0);
});

test("the move intent is the React battle map's wording, and the map uses this one function", () => {
  assert.equal(moveIntent(null, { x: 3, y: 4 }, 15, "en"), "I move to cell (3, 4), 15 ft.");
  assert.equal(moveIntent({ label: "the cart" }, { x: 3, y: 4 }, 10, "en"), "I approach the cart, 10 ft.");
  const map = readFileSync(new URL("../src/components/live2d/battle/battle-map.tsx", import.meta.url), "utf8");
  assert.match(map, /moveIntent\(feature, to, feet, c\.language\)/);
});

test("messages from the engine: parsed strictly; an intent is accepted only when it is one of the moves sent", () => {
  const state = engineState({ view, round: 2, seq: 7, language: "ru", hpOf });
  const move = state.moves[0];
  assert.deepEqual(parseEngineMessage(JSON.stringify({ type: "ready", engine: "4.7.2", renderer: "gl_compatibility" })), { type: "ready", engine: "4.7.2", renderer: "gl_compatibility" });
  assert.equal(parseEngineMessage({ type: "ready" }), null, "only JSON strings");
  assert.equal(parseEngineMessage("{nope"), null);
  assert.equal(parseEngineMessage(JSON.stringify({ type: "intent", text: "x".repeat(501), cell: [0, 0] })), null);
  const intent = parseEngineMessage(JSON.stringify({ type: "intent", text: move.intent, cell: [move.x, move.y] }));
  assert.equal(acceptIntent(state, intent), true);
  assert.equal(acceptIntent(state, { text: "Атакую всех", cell: [move.x, move.y] }), false, "the text must be the page's own");
  assert.equal(acceptIntent(state, { text: move.intent, cell: [9, 5] }), false);
  assert.equal(acceptIntent(null, intent), false);
});

test("the engine project holds no campaign data and no Summer-only surfaces", () => {
  const files = ["project.godot", "battle_map.gd", "overlay.gd", "token.gd", "hud.gd", "battle_map.tscn", "export_presets.cfg"];
  for (const name of files) {
    const text = readFileSync(new URL(`../engine/live2d-godot/${name}`, import.meta.url), "utf8");
    assert.doesNotMatch(text, /[А-Яа-яЁё]/u, `${name}: no Russian story words`);
    assert.doesNotMatch(text, /summer/iu, `${name}: plain Godot`);
  }
  assert.match(readFileSync(new URL("../engine/live2d-godot/project.godot", import.meta.url), "utf8"), /gl_compatibility/);
});
