// EFFECTS_1: one effect record, two views. Part 1 — the table from a resolved action to the records drawn
// (every kind, the SRD spells and attacks, the fallbacks), the bridge from a turn's committed records, the queue in the
// battle state and its timestamps, the timing and the reduced-motion path, the replay of the seven fixture fights.
// Synthetic records only; no browser, no network.
import test from "node:test";
import assert from "node:assert/strict";
import { defaultEconomy, parseField } from "../src/lib/live2d/battle/contracts.ts";
import { engineBattleState, THEMES, withEffects } from "../src/lib/live2d/engine/battle-state.ts";
import {
  areaCells, EFFECT_KINDS, EFFECT_QUEUE_MAX, effectPhase, effectsOf, effectsOfTurn, elementOf, FALLBACKS, markOf, marksOf, newLogLines, pushEffects,
  scheduleEffects, spellOf, SPELLS, turnActions, turnEffectQueue,
} from "../src/lib/live2d/engine/effects.ts";
import { extraRoundState, fightReplays } from "../src/components/live2d/engine/gl-battle-effects.ts";

const kinds = (records) => records.map((row) => `${row.kind}:${row.element}${row.mark ? `/${row.mark}` : ""}:${row.result ?? "-"}`);
const grid = { cols: 20, rows: 12, feetPerCell: 5 };

test("the table: every kind of action gives its records, in order, with delays", () => {
  // a melee blow that lands: the lunge, then the steel burst at the moment of contact
  const blow = effectsOf({ type: "attack", actor: "a", target: "b", weapon: "longsword", ranged: false, damageType: "slashing", hits: [{ hit: true, crit: false, damage: 8 }] });
  assert.deepEqual(kinds(blow), ["lunge:steel:hit", "burst:steel:hit"]);
  assert.deepEqual(blow.map((row) => row.delay), [0, 0.125]);
  assert.deepEqual(blow[0].from, { entity: "a" });
  assert.deepEqual(blow[0].to, { entity: "b" });
  // a shot that misses: the arrow flies, nothing bursts
  assert.deepEqual(kinds(effectsOf({ type: "attack", actor: "a", target: "b", weapon: "longbow", ranged: true, damageType: null, hits: [{ hit: false, crit: false, damage: 0 }] })), ["projectile:steel:miss"]);
  // a crit is strength 3; two attacks are two lunges one after the other
  const two = effectsOf({ type: "attack", actor: "a", target: "b", weapon: "scimitar", ranged: false, damageType: null, hits: [{ hit: true, crit: true, damage: 14 }, { hit: false, crit: false, damage: 0 }] });
  assert.deepEqual(kinds(two), ["lunge:steel:hit", "burst:steel:hit", "lunge:steel:miss"]);
  assert.equal(two[0].strength, 3);
  assert.ok(two[2].delay > two[0].delay);
  // a flaming weapon bursts in fire; a bite is a lunge with no steel
  assert.deepEqual(kinds(effectsOf({ type: "attack", actor: "a", target: "b", weapon: "flame tongue", ranged: false, damageType: "огонь", hits: [{ hit: true, crit: false, damage: 9 }] })), ["lunge:fire:hit", "burst:fire:hit"]);
  assert.deepEqual(kinds(effectsOf({ type: "attack", actor: "w", target: "b", weapon: "bite", ranged: false, damageType: "piercing", hits: [{ hit: true, crit: false, damage: 5 }] })), ["lunge:none:hit", "burst:steel:hit"]);
  // a heal glows; a fall; a walk; a condition with a mark (and one without)
  assert.deepEqual(kinds(effectsOf({ type: "heal", actor: "c", target: "b", amount: 7, spell: "лечение ран" })), ["glow:radiant:hit"]);
  assert.deepEqual(kinds(effectsOf({ type: "down", target: "b", dead: true })), ["fall:none:down"]);
  const walk = effectsOf({ type: "move", actor: "a", from: [1, 1], to: [4, 5] });
  assert.deepEqual(kinds(walk), ["move:none:-"]);
  assert.equal(walk[0].duration, 0.6, "five cells at 0.12 s a cell");
  assert.deepEqual(kinds(effectsOf({ type: "condition", target: "b", add: ["prone", "сбит с ног", "frightened"], remove: [] })), ["mark:none/prone:-"]);
  assert.equal(effectsOf({ type: "condition", target: "b", add: ["prone"], remove: [] })[0].duration, null, "a mark stays while its condition is on record");
  // all eight kinds are made by the table
  const all = new Set([...blow, ...two, ...walk, ...effectsOf({ type: "spell", actor: "m", spell: "fireball", at: [5, 5], targets: [] }),
    ...effectsOf({ type: "heal", actor: null, target: "b", amount: 3 }), ...effectsOf({ type: "down", target: "b", dead: false }),
    ...effectsOf({ type: "condition", target: "b", add: ["burning"], remove: [] }), ...effectsOf({ type: "attack", actor: "a", target: "b", weapon: "bow", ranged: true, damageType: null, hits: [{ hit: true, crit: false, damage: 3 }] })].map((row) => row.kind));
  assert.deepEqual([...all].sort(), [...EFFECT_KINDS].sort());
});

test("the table: SRD spells by their delivery — missiles, touch, on the target, areas at a point and from the caster, heals", () => {
  const spell = (name, targets, at = null) => effectsOf({ type: "spell", actor: "m", spell: name, at, targets });
  // magic missile: three darts that always land, each a small force burst
  const missile = spell("Magic Missile", [{ ref: "g", result: "hit", damage: 10 }]);
  assert.deepEqual(kinds(missile), ["projectile:force:hit", "burst:force:hit", "projectile:force:hit", "burst:force:hit", "projectile:force:hit", "burst:force:hit"]);
  assert.deepEqual(missile.filter((row) => row.kind === "projectile").map((row) => row.delay), [0, 0.1, 0.2]);
  assert.ok(missile.filter((row) => row.kind === "projectile").every((row) => row.duration === 0.3), "a projectile flies 0.3 s");
  // the Russian name finds the same row
  assert.equal(spellOf("магическая стрела").key, "magic-missile");
  assert.equal(spellOf("Огненный шар").key, "fireball");
  assert.equal(spellOf("огненный луч").key, "fire-bolt");
  assert.equal(spellOf("лечащее слово").key, "healing-word");
  assert.equal(spellOf("mass healing word").key, "mass-healing-word", "the more specific name first");
  assert.equal(spellOf("delayed blast fireball").key, "delayed-blast-fireball");
  assert.equal(spellOf("shield of faith"), null, "Shield of Faith is not Shield");
  assert.equal(spellOf("градус"), null);
  // fire bolt misses: the bolt flies past, no burst
  assert.deepEqual(kinds(spell("fire bolt", [{ ref: "g", result: "miss" }])), ["projectile:fire:miss"]);
  // fireball: a bead to the point, then the 20-ft circle (template, then the burst in it); the burning marks follow the record
  const fireball = spell("fireball", [{ ref: "g1", result: "hit", damage: 24 }, { ref: "g2", result: "half", damage: 12 }], [3, 1]);
  assert.deepEqual(kinds(fireball), ["projectile:fire:hit", "area:fire:hit"]);
  assert.deepEqual(fireball[1].area, { shape: "circle", feet: 20, origin: "point" });
  assert.deepEqual(fireball[1].to, { cell: [3, 1] });
  assert.equal(fireball[1].delay, 0.3, "the circle opens when the bead lands");
  assert.equal(fireball[1].strength, 3);
  // areas from the caster
  assert.deepEqual(spell("burning hands", [{ ref: "g", result: "hit" }])[0].area, { shape: "cone", feet: 15, origin: "self" });
  assert.deepEqual(spell("lightning bolt", [{ ref: "g", result: "half" }])[0].area, { shape: "line", feet: 100, origin: "self" });
  assert.deepEqual(spell("волна грома", [{ ref: "g", result: "save" }])[0].area, { shape: "square", feet: 15, origin: "self" });
  assert.deepEqual(spell("cone of cold", [{ ref: "g", result: "hit" }])[0].area, { shape: "cone", feet: 60, origin: "self" });
  // touch, on the target, a heal, a blessing
  assert.deepEqual(kinds(spell("shocking grasp", [{ ref: "g", result: "hit", damage: 7 }])), ["lunge:lightning:hit", "burst:lightning:hit"]);
  assert.deepEqual(kinds(spell("sacred flame", [{ ref: "g", result: "hit", damage: 6 }, { ref: "h", result: "save" }])), ["burst:radiant:hit"]);
  assert.deepEqual(kinds(spell("cure wounds", [{ ref: "b", result: "hit", damage: 8 }])), ["glow:radiant:hit"]);
  assert.deepEqual(kinds(spell("bless", [{ ref: "a", result: "hit" }, { ref: "b", result: "hit" }])), ["glow:radiant:hit", "glow:radiant:hit"]);
  // spells that leave a mark: a web grapples, a stinking cloud poisons — the mark only on those who failed
  assert.deepEqual(kinds(spell("web", [{ ref: "g", result: "hit" }, { ref: "h", result: "save" }], [4, 4])), ["area:none:hit", "mark:none/grappled:-"]);
  assert.deepEqual(kinds(spell("ray of sickness", [{ ref: "g", result: "hit", damage: 5 }])), ["projectile:poison:hit", "burst:poison:hit", "mark:none/poisoned:-"]);
  // chromatic orb takes the element the record names
  assert.deepEqual(kinds(spell("chromatic orb", [{ ref: "g", result: "hit" }]).slice(0, 1)), ["projectile:force:hit"]);
  assert.deepEqual(kinds(effectsOf({ type: "spell", actor: "m", spell: "chromatic orb", damageType: "cold", targets: [{ ref: "g", result: "hit" }] }).slice(0, 1)), ["projectile:cold:hit"]);
  // the table's size: SRD spells by delivery
  const by = (delivery) => SPELLS.filter((row) => row.delivery === delivery).length;
  assert.ok(SPELLS.length >= 60, `the table covers ${SPELLS.length} spells`);
  assert.ok(by("projectile") >= 12 && by("area-point") >= 15 && by("area-self") >= 6 && by("heal") >= 6);
  assert.equal(new Set(SPELLS.map((row) => row.key)).size, SPELLS.length);
});

test("the table's fallbacks: an unknown spell bursts in its element at the target, or glows if it heals", () => {
  assert.ok(FALLBACKS.length < 12, "under a dozen fallbacks");
  const unknown = (over) => effectsOf({ type: "spell", actor: "m", spell: "Kessra's Coal Rain", targets: [{ ref: "g", result: "hit", damage: 9 }], ...over });
  assert.deepEqual(kinds(unknown({ damageType: "fire" })), ["burst:fire:hit"]);
  assert.deepEqual(kinds(unknown({ damageType: "некротический" })), ["burst:necrotic:hit"]);
  assert.deepEqual(kinds(unknown({ heals: true })), ["glow:radiant:hit"]);
  assert.deepEqual(kinds(unknown({})), ["burst:force:hit"]);
  assert.deepEqual(kinds(unknown({ damageType: "cold", targets: [{ ref: "g", result: "save" }] })), [], "a save that takes nothing draws nothing");
  assert.deepEqual(kinds(unknown({ damageType: "acid", targets: [], at: [2, 2] })), ["burst:acid:hit"]);
  assert.deepEqual(effectsOf({ type: "spell", actor: "m", spell: "nothing known", targets: [], at: [2, 2] })[0].to, { cell: [2, 2] });
  // elements and marks by their words
  assert.equal(elementOf("рубящий"), "steel");
  assert.equal(elementOf("psychic"), "none");
  assert.equal(elementOf("молния"), "lightning");
  assert.equal(elementOf(""), null);
  assert.equal(markOf("в огне"), "burning");
  assert.equal(markOf("ослеплён"), "blinded");
  assert.equal(markOf("restrained"), "grappled", "restrained draws as grappled");
  assert.equal(markOf("frightened"), null);
  assert.deepEqual(marksOf(["poisoned", "prone", "dead"]), ["prone", "poisoned"]);
});

test("area templates on the grid: circle, cone, line and square cover the cells their centres fall in", () => {
  const circle = areaCells({ shape: "circle", feet: 20, origin: "point" }, [0, 0], [10, 6], grid);
  assert.equal(circle.length, 49, "a 20-ft circle: the cells whose centres are within 4 cells");
  assert.ok(circle.some(([x, y]) => x === 10 && y === 6) && circle.some(([x, y]) => x === 14 && y === 6) && !circle.some(([x, y]) => x === 13 && y === 9));
  const cone = areaCells({ shape: "cone", feet: 15, origin: "self" }, [5, 5], [8, 5], grid);
  assert.deepEqual(cone.map(([x, y]) => `${x},${y}`).sort(), ["6,5", "7,4", "7,5", "7,6", "8,4", "8,5", "8,6"].sort(), "a 15-ft cone: as wide as it is far, not the caster's cell");
  const line = areaCells({ shape: "line", feet: 100, origin: "self" }, [2, 3], [10, 3], grid);
  assert.deepEqual(line.map(([x]) => x), Array.from({ length: 17 }, (_, i) => i + 3), "a 100-ft line to the grid's edge, 5 ft wide");
  assert.ok(line.every(([, y]) => y === 3));
  assert.equal(areaCells({ shape: "square", feet: 20, origin: "point" }, null, [6, 6], grid).length, 16);
  const cube = areaCells({ shape: "square", feet: 15, origin: "self" }, [4, 4], [5, 4], grid);
  assert.deepEqual(cube.map(([x, y]) => `${x},${y}`).sort(), ["5,3", "5,4", "5,5", "6,3", "6,4", "6,5", "7,3", "7,4", "7,5"].sort(), "thunderwave's cube: one face at the caster");
});

test("the queue in the battle state: stamped with the commit time, oldest first, short, and part of the state's key", () => {
  const records = effectsOf({ type: "spell", actor: "m", spell: "magic missile", targets: [{ ref: "g", result: "hit" }] });
  const one = pushEffects([], records, 1_000);
  assert.equal(one.length, 6);
  assert.ok(one.every((row) => row.at === 1_000));
  assert.equal(new Set(one.map((row) => row.id)).size, 6, "ids are unique");
  const two = pushEffects(one, effectsOf({ type: "down", target: "g", dead: true }), 2_000);
  assert.deepEqual(two.map((row) => row.at), [1_000, 1_000, 1_000, 1_000, 1_000, 1_000, 2_000]);
  // a batch stamped before the newest is put in its place; the same stamp twice still gives unique ids
  const late = pushEffects(two, effectsOf({ type: "heal", actor: null, target: "b", amount: 2 }), 1_500);
  assert.deepEqual(late.map((row) => row.at), [1_000, 1_000, 1_000, 1_000, 1_000, 1_000, 1_500, 2_000]);
  const again = pushEffects(one, records, 1_000);
  assert.equal(new Set(again.map((row) => row.id)).size, 12);
  // the queue keeps the newest EFFECT_QUEUE_MAX
  let long = [];
  for (let i = 0; i < 10; i++) long = pushEffects(long, records, 10_000 + i);
  assert.equal(long.length, EFFECT_QUEUE_MAX);
  assert.equal(long[0].at, 10_006);
  assert.equal(long.at(-1).at, 10_009);
  // the state carries it, its key changes with it, and the queue changes nothing else drawn
  const combatant = (side, over = {}) => ({ initiative: null, active: false, side, economy: defaultEconomy(), conditions: [], deathSaves: null, hp: null, known: [], intent: null, defending: false, withdrawn: false, ac: null, resist: [], immune: [], vulnerable: [], ...over });
  const fighters = [{ participantId: "p1", entityId: "e1", name: "Ardal", turnOrder: 2, placement: { position: "nearby", x: 2, y: 2, z: 0 }, combatant: combatant("party") },
    { participantId: "p2", entityId: null, name: "Wolf", turnOrder: 1, placement: { position: "far", x: 5, y: 2, z: 0 }, combatant: combatant("foe", { hp: { current: 4, max: 11 }, conditions: ["prone", "poisoned"] }) }];
  const field = parseField({ grid: { cols: 8, rows: 5, feetPerCell: 5 }, activeParticipantId: "p1" });
  const build = (effects) => engineBattleState({ title: "T", round: 1, field, fighters, heroId: "p1", activeId: "p1", hp: (row) => row.combatant.hp, language: "en", theme: THEMES.ford, effects });
  const plain = build(undefined), queued = build(two);
  assert.equal(plain.effects, undefined);
  assert.equal(queued.effects.length, 7);
  assert.notEqual(plain.key, queued.key);
  assert.deepEqual([queued.tokens, queued.reach, queued.light, queued.seen], [plain.tokens, plain.reach, plain.light, plain.seen]);
  assert.equal(withEffects(plain, two).key, queued.key, "attaching the queue later is the same state");
  assert.deepEqual(withEffects(queued, []), plain);
  // the tokens carry the person's record and the marks on record; the order is the turn order
  assert.equal(plain.tokens[0].entityId, "e1");
  assert.equal(plain.tokens[1].entityId, undefined);
  assert.deepEqual(plain.tokens[1].marks, ["prone", "poisoned"]);
  assert.equal(plain.tokens[0].marks, undefined);
  assert.deepEqual(plain.order, ["p2", "p1"]);
});

test("timing: a sequence plays in order, ends, and with reduced motion every effect is its final frame", () => {
  const dart = { delay: 0.2, duration: 0.3 };
  assert.deepEqual(effectPhase(dart, 1_000, 1_100), { state: "waiting", progress: 0, t: -0.1, still: false });
  const mid = effectPhase(dart, 1_000, 1_350);
  assert.equal(mid.state, "playing");
  assert.ok(Math.abs(mid.progress - 0.5) < 1e-9);
  assert.equal(effectPhase(dart, 1_000, 1_600).state, "done");
  // reduced motion: no tween — held at its end for its duration, then gone
  const still = effectPhase(dart, 1_000, 1_250, true);
  assert.deepEqual([still.state, still.progress, still.t, still.still], ["playing", 1, 0.3, true]);
  assert.equal(effectPhase(dart, 1_000, 1_600, true).state, "done");
  // a mark plays on while it is in the queue
  assert.equal(effectPhase({ delay: 0, duration: null }, 0, 3_600_000).state, "playing");
  // the schedule: a batch first seen starts together; a later batch starts when it is seen; gone ids are forgotten
  const queue = pushEffects([], effectsOf({ type: "attack", actor: "a", target: "b", weapon: "sword", ranged: false, damageType: null, hits: [{ hit: true, crit: false, damage: 5 }] }), 50);
  const seen = new Map();
  assert.deepEqual(scheduleEffects(queue, seen, 10_000).map((row) => row.effect.kind), ["lunge"]);
  assert.deepEqual(scheduleEffects(queue, seen, 10_130).map((row) => row.effect.kind), ["lunge", "burst"]);
  assert.deepEqual(scheduleEffects(queue, seen, 11_000), []);
  const next = pushEffects(queue, effectsOf({ type: "down", target: "b", dead: false }), 90);
  assert.deepEqual(scheduleEffects(next, seen, 20_000).map((row) => row.effect.kind), ["fall"], "only the new turn plays");
  assert.equal(seen.get(next.at(-1).id), 20_000);
  scheduleEffects(next.slice(-1), seen, 20_100);
  assert.equal(seen.size, 1);
  // reduced motion through the schedule: the burst is held still
  const held = scheduleEffects(queue, new Map(), 0, true);
  assert.ok(held.every((row) => row.phase.still && row.phase.progress === 1));
});

test("the bridge: a turn's committed records read back as resolved actions; reading changes no record", () => {
  const turns = fightReplays("ru");
  const ford = turns.find((row) => row.id === "ford-3");
  const frozen = JSON.stringify([ford.before.field, ford.before.fighters, ford.after.field, ford.after.fighters]);
  turnActions(ford.before, ford.after);
  assert.equal(JSON.stringify([ford.before.field, ford.before.fighters, ford.after.field, ford.after.fighters]), frozen);
  // only the commit's new log lines are read (the log keeps its last 40)
  const line = (n) => ({ round: 1, actor: "A", what: `w${n}`, result: "miss", ref: null });
  assert.deepEqual(newLogLines([line(1), line(2)], [line(1), line(2), line(3)]).map((row) => row.what), ["w3"]);
  assert.deepEqual(newLogLines([line(1), line(2), line(3)], [line(2), line(3), line(4)]).map((row) => row.what), ["w4"]);
  assert.deepEqual(newLogLines([], [line(1)]).map((row) => row.what), ["w1"]);
  // the actions of the ford's round 3: four walks, an axe crit on the hero, an arrow that misses him, his fall
  assert.deepEqual(ford.actions.map((row) => row.type), ["move", "move", "move", "move", "attack", "attack", "down"]);
  const axe = ford.actions[4];
  assert.deepEqual([axe.weapon, axe.ranged, axe.hits[0]], ["удар топором", false, { hit: true, crit: true, damage: 14 }]);
  assert.deepEqual([ford.actions[5].weapon, ford.actions[5].ranged, ford.actions[5].hits[0].hit], ["стрела", true, false]);
  // turnEffectQueue is the same bridge in one call
  const queue = turnEffectQueue([], ford.before, ford.after, 5_000);
  assert.deepEqual(kinds(queue), kinds(effectsOfTurn(ford.actions)));
});

test("a replay of the seven fixture fights emits the expected records (both languages)", () => {
  const expected = {
    "ford-2": ["move:none:-", "move:none:-", "lunge:steel:hit", "burst:steel:hit", "lunge:steel:miss"],
    "ford-3": ["move:none:-", "move:none:-", "move:none:-", "move:none:-", "lunge:steel:hit", "burst:steel:hit", "projectile:steel:miss", "fall:none:down"],
    "ford-4": ["move:none:-", "move:none:-", "projectile:steel:hit", "burst:steel:hit", "projectile:steel:hit", "burst:steel:hit", "fall:none:down"],
    "lair-2": ["move:none:-", "projectile:fire:miss", "projectile:steel:hit", "burst:steel:hit"],
    "lair-3": ["move:none:-", "move:none:-", "projectile:steel:hit", "burst:steel:hit"],
    "winter-2": ["move:none:-", "lunge:steel:hit", "burst:steel:hit", "projectile:steel:miss", "burst:radiant:hit", "lunge:none:miss", "fall:none:down"],
    "mine-2": ["move:none:-", "projectile:steel:hit", "burst:steel:hit", "projectile:radiant:hit", "burst:radiant:hit", "lunge:steel:hit", "burst:steel:hit", "fall:none:down", "fall:none:down"],
    "village-2": ["move:none:-", "lunge:steel:miss", "projectile:steel:hit", "burst:steel:hit", "glow:radiant:hit", "mark:none/prone:-"],
    "inn-2": ["move:none:-", "projectile:poison:hit", "burst:poison:hit", "mark:none/poisoned:-", "lunge:steel:hit", "burst:steel:hit", "mark:none/grappled:-"],
    "hall-2": ["move:none:-", "lunge:none:hit", "burst:steel:hit", "area:thunder:hit", "projectile:steel:hit", "burst:steel:hit", "fall:none:down"],
  };
  for (const language of ["ru", "en"]) {
    const turns = fightReplays(language);
    assert.deepEqual(turns.map((row) => row.id), Object.keys(expected));
    assert.equal(new Set(turns.map((row) => row.fight)).size, 7, "seven fights");
    for (const turn of turns) {
      const newest = Math.max(...turn.effects.map((row) => row.at));
      const mine = turn.effects.filter((row) => row.at === newest);
      assert.deepEqual(kinds(mine), expected[turn.id], `${language} ${turn.id}`);
      // delays never go back within a person's own sequence, and every end resolves to a fighter or a cell on the grid
      for (const row of mine) for (const end of [row.from, row.to].filter(Boolean)) {
        if ("cell" in end) assert.ok(end.cell[0] >= 0 && end.cell[1] >= 0);
        else assert.ok(turn.after.fighters.some((f) => (f.entityId ?? f.participantId) === end.entity), `${turn.id}: ${end.entity}`);
      }
    }
    // all eight kinds are drawn across the seven fights
    const all = new Set(turns.flatMap((row) => row.effects.map((effect) => effect.kind)));
    assert.deepEqual([...all].sort(), [...EFFECT_KINDS].sort(), language);
  }
  // the hall's shatter lands on the construct's cell, the queue builds the state the preview draws
  const hall = fightReplays("en").find((row) => row.id === "hall-2");
  const area = hall.effects.find((row) => row.kind === "area");
  assert.deepEqual([area.to, area.area], [{ cell: [12, 7] }, { shape: "circle", feet: 10, origin: "point" }]);
  const { state, effects } = extraRoundState("hall", "en", false, 7_000);
  assert.equal(state.effects.length, effects.length);
  assert.equal(state.round, 2);
  assert.ok(state.tokens.find((row) => row.name === "Construct 2").down);
  assert.deepEqual(extraRoundState("village", "en", false, 7_000).state.tokens.find((row) => row.name === "Bandit 2").marks, ["prone"]);
});
