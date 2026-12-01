// ENGINE_2D_0: the battle-state JSON every renderer draws, the page ⇄ renderer
// bridge, and our WebGL2 renderer's cell encoding — pure, no browser.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { defaultEconomy, parseCombatant, parseField } from "../src/lib/live2d/battle/contracts.ts";
import { engineBattleState, legalMoves, moveIntent, THEMES } from "../src/lib/live2d/engine/battle-state.ts";
import { acceptIntent, ENGINE_CHANNEL, parseEngineMessage, stateMessage } from "../src/lib/live2d/engine/bridge.ts";
import { encodeCells } from "../src/lib/live2d-gl/battle-renderer.ts";
import { cellAtPoint, gridLayout } from "../src/lib/live2d-gl/layout.ts";

const field = parseField({
  grid: { cols: 10, rows: 6, feetPerCell: 5 }, ambient: "dark", activeParticipantId: "p-hero",
  features: [
    { key: "cart", kind: "cover", label: "телега", cells: [[5, 2]], cover: "three-quarters" },
    { key: "fire", kind: "burning", label: "огонь", cells: [[5, 2]], radiusFeet: 10, dimRadiusFeet: 20 },
    { key: "wall", kind: "wall", label: "стена", cells: [[3, 0], [3, 1], [3, 2], [3, 3]] },
    { key: "mud", kind: "difficult", label: "грязь", cells: [[1, 4], [2, 4]] },
  ],
});
const fighter = (participantId, name, side, x, y, extra = {}) => ({
  participantId, entityId: null, name, turnOrder: 1, placement: { position: "nearby", x, y, z: 0 },
  combatant: parseCombatant({ side, economy: { ...defaultEconomy(), moveFeet: 15 }, ...extra }, { side }),
});
const hero = fighter("p-hero", "Ярвен Тихий", "party", 1, 2);
const foe = fighter("p-foe", "Хват", "foe", 6, 2, { hp: { current: 5, max: 10 } });
const fighters = [hero, foe];
const state = (over = {}) => engineBattleState({ title: "Засада", round: 2, field, fighters, heroId: "p-hero", activeId: "p-hero", hp: (row) => row.combatant.hp, language: "ru", theme: THEMES.lair, ...over });

test("battle state: grid, light and sight per cell, tokens with initials, a key that changes with what is drawn", () => {
  const s = state();
  assert.equal(s.kind, "battle-map");
  assert.equal(s.light.length, 60);
  assert.equal(s.seen.length, 60);
  assert.equal(s.light[2 * 10 + 5], 2, "the fire's own cell is bright");
  assert.equal(s.light[5 * 10 + 9], 1, "20 ft from the fire: dim");
  assert.equal(s.light[5 * 10 + 0], 0, "25 ft from the fire: dark");
  assert.equal(s.seen[2 * 10 + 4], 0, "behind the wall the hero sees nothing");
  assert.deepEqual(s.tokens.map((row) => [row.initials, row.hero, row.active, row.side]), [["ЯТ", true, true, "party"], ["ХВ", false, false, "foe"]]);
  assert.equal(s.heroToAct, true);
  assert.notEqual(state({ round: 3 }).key, s.key);
  assert.equal(state().key, s.key, "the same records give the same key");
});

test("legal moves: only on the hero's turn, within the feet left, never through a wall or onto a token; the words are the React map's", () => {
  const reach = legalMoves(field, hero, "p-hero", fighters, "ru", false);
  const at = (x, y) => reach.find((row) => row.x === x && row.y === y);
  assert.ok(at(2, 2), "one step east");
  assert.equal(at(4, 2), undefined, "the wall blocks the straight line east");
  assert.equal(at(1, 2), undefined, "not the hero's own cell");
  assert.ok(reach.every((row) => row.feet > 0 && row.feet <= 15));
  assert.equal(at(1, 4)?.intent, moveIntent(field, { x: 1, y: 2 }, { x: 1, y: 4 }, "ru"));
  assert.equal(at(1, 4)?.intent, "Подхожу к грязь, 15 фт.", "difficult ground doubles the second step");
  assert.equal(at(0, 0)?.intent, "Иду в клетку (0, 0), 10 фт.");
  assert.equal(moveIntent(field, { x: 1, y: 2 }, { x: 0, y: 0 }, "en"), "I move to cell (0, 0), 10 ft.");
  assert.deepEqual(legalMoves(field, hero, "p-foe", fighters, "ru", false), [], "not the hero's turn");
  assert.deepEqual(legalMoves(field, hero, "p-hero", fighters, "ru", true), [], "the hero is down");
});

test("bridge: messages parse strictly; the page takes only a legal move of the state on screen, word for word", () => {
  const s = state();
  const envelope = JSON.parse(stateMessage(s));
  assert.equal(envelope.channel, ENGINE_CHANNEL);
  assert.equal(envelope.state.key, s.key);
  assert.deepEqual(parseEngineMessage(JSON.stringify({ channel: ENGINE_CHANNEL, type: "ready", renderer: "godot-4.7.2" })), { channel: ENGINE_CHANNEL, type: "ready", renderer: "godot-4.7.2" });
  assert.equal(parseEngineMessage(JSON.stringify({ channel: "other", type: "ready", renderer: "x" })), null);
  assert.equal(parseEngineMessage("not json"), null);
  assert.equal(parseEngineMessage(JSON.stringify({ channel: ENGINE_CHANNEL, type: "drawn", key: "k", tokens: -1, reach: 0 })), null);
  const legal = s.reach[0];
  assert.equal(acceptIntent(s, { key: s.key, text: legal.intent }), legal.intent);
  assert.equal(acceptIntent(s, { key: s.key, text: "Я атакую Хвата и убиваю его." }), null, "a renderer cannot invent an action");
  assert.equal(acceptIntent(s, { key: "stale", text: legal.intent }), null, "an intent from an older state is dropped");
});

test("WebGL2 renderer: one texel per cell carries kind, materials, light, sight, fire and reach; clicks map to cells like the Godot scene", () => {
  const s = state();
  const data = encodeCells(s);
  const texel = (x, y) => Array.from(data.slice((y * 10 + x) * 4, (y * 10 + x) * 4 + 4));
  assert.equal(data.length, 10 * 6 * 4);
  assert.equal(texel(3, 0)[0] & 7, 1, "wall");
  assert.equal(texel(5, 2)[0] & 7, 2, "cover under the fire");
  assert.equal((texel(5, 2)[0] >> 3) & 7, 2, "the lair's cover is wood");
  assert.equal((texel(5, 2)[1] >> 3) & 1, 1, "burning");
  assert.equal(texel(1, 4)[0] & 7, 3, "difficult ground");
  assert.equal(texel(0, 0)[3], 1, "the lair's ground is stone");
  assert.equal(texel(0, 0)[2] & 1, 1, "a legal move is lit");
  assert.equal(texel(9, 5)[2] & 1, 0);
  const layout = gridLayout(1000, 600, 2, 10, 6);
  assert.equal(layout.cell, 200);
  assert.deepEqual(cellAtPoint(layout, 50, 50), { x: 0, y: 0 });
  assert.deepEqual(cellAtPoint(layout, 999, 599), { x: 9, y: 5 });
});

test("engine project: scenes and glue only — no campaign words, no store assets", () => {
  const files = ["project.godot", "battle.tscn", "battle.gd", "export_presets.cfg"].map((name) => readFileSync(new URL(`../engine/live2d-godot/${name}`, import.meta.url), "utf8")).join("\n");
  for (const word of ["Ярвен", "Тобин", "Хват", "брод", "Beregost", "campaign_id", "OPENAI", "FAL_KEY", "SUMMER"]) assert.equal(files.includes(word), false, word);
  assert.match(files, /rendering_method="gl_compatibility"/);
  assert.match(files, /variant\/thread_support=false/);
});
