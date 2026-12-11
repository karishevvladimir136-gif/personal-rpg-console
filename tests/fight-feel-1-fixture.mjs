// FIGHT_FEEL_1 Part 4 item 17: the scripted fights on the synthetic mine and the quay of Vell's Reach (the Greywater
// polygon's river port), on disposable PGlite with a scripted DM — DUNGEON_1's harness (tests/dm-loop-fixture.mjs) and
// the battle map. No model is called. Each fight returns its counts (rounds, party HP spent, fled / surrendered /
// looted, the telegraph answered, the objective met, the morale rolls) and every receipt's DM and player lines.
// Shared by tests/fight-feel-1-loop.test.mjs (the asserts) and scripts/fight/fight-feel-1-scripted.mjs (the counts).
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { parseFightState } from "../src/lib/fight/state.ts";

const finish = { name: "finish_turn", arguments: { sceneKinds: ["combat"], spotlight: [], playerMoment: false } };
const combat = (args) => ({ name: "combat", arguments: args });
const next = combat({ action: "next_turn" });
const hit = (actorRef, byRef, delta, reason = "a blow") => combat({ action: "hp", actorRef, delta: -delta, byRef, reason });
const attack = (actorRef, targetRef, attackBonus, damage, extra = {}) => combat({ action: "attack", actorRef, targetRef, attackBonus, damage, damageType: "piercing", ac: 14, reason: "an attack", ...extra });
const npc = (localKey, name, hp) => ({ name: "upsert_character", arguments: { localKey, name, kind: "npc", present: true, hp, maxHp: hp, description: `${name} (synthetic).` } });
const sheetLevel = (level) => `coalesce(character_sheet, '{}'::jsonb) || '{"level":${level}}'::jsonb`;

/** A level-3 hero (24 HP) and Tam, a level-3 companion (20 HP), on a fresh campaign — or on `options.campaign`, one
 * already attached to the DM loop (MERGE_ROUND_4's upgrade path lays the party on a database it upgraded). */
export async function fightParty(options = {}) {
  const c = options.campaign ?? await loopCampaign({ ...(options.language ? { language: options.language } : {}), ...(options.example ? { example: options.example } : {}) });
  await c.f.query(`update public.rpg_entities set hp = 24, max_hp = 24, character_sheet = ${sheetLevel(3)}, revision = revision + 1 where id = $1`, [c.hero]);
  const joined = await c.turn("Tam comes along.", [{ text: "Tam shoulders the pack.", toolCalls: [
    { name: "upsert_character", arguments: { localKey: "tam", name: "Tam", kind: "companion", party: true, present: true, description: "A dry, careful porter with a lantern.", hp: 20, maxHp: 20 } },
    { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } }] }]);
  if (joined.result.status !== "committed") throw new Error(`the party turn: ${joined.result.status}`);
  c.tam = (await c.f.one("select id from public.rpg_entities where campaign_id = $1 and name = 'Tam'", [c.cid])).id;
  await c.f.query(`update public.rpg_entities set character_sheet = ${sheetLevel(3)}, revision = revision + 1 where id = $1`, [c.tam]);
  if (options.dmOptions) {
    // through the settings screen's own save (parseDmOptionsPatch accepts the stage's two switches)
    const current = await c.settings.read();
    await c.settings.save({ expectedRevision: current.revision, runtime: current.runtime, dmTurn: current.dmTurn, options: { ...(current.options ?? {}), ...options.dmOptions } });
  }
  return c;
}

/** Plays the fight's turns and gathers what the stage counts. */
async function play(c, name, turns) {
  const log = [];
  for (const [index, t] of turns.entries()) {
    const played = await c.turn(t.say, [{ text: t.text ?? "The fight goes on.", toolCalls: [...t.calls, ...(t.noFinish ? [] : [finish])] }], { dice: t.dice ?? [] });
    if (played.result.status !== "committed") throw new Error(`${name} turn ${index + 1}: ${played.result.status} ${JSON.stringify(c.errors)}`);
    const receipts = (await c.row(played.input.operationId)).checkpoint.dmLoop.receipts;
    // the screenshots' records (scripts/fight/fight-feel-1-records.mjs): the public rows after each turn
    if (c.onTurn) await c.onTurn({ fight: name, turn: index + 1, say: t.say, text: t.text ?? "The fight goes on.", operationId: played.input.operationId });
    const decoded = (played.model.requests[0]?.messages ?? []).map((m) => typeof m.content === "string" ? m.content : JSON.stringify(m.content)).join("\n") + "\n" + JSON.stringify(played.model.requests[0]?.system ?? "");
    const text = decoded.replace(/\\n/g, "\n");
    const at = text.indexOf("The fight (DM-only");
    const block = at < 0 ? null : text.slice(at, text.indexOf("\n\n", at) < 0 ? undefined : text.indexOf("\n\n", at));
    const followUp = /(The last turn ended on «How do you want to do this\?»[^\n"]*|[A-Z][^\n".]* died last turn[^\n"]*|The party fell last turn[^\n"]*)/u.exec(text)?.[0] ?? null;
    // MERGE_ROUND_3 Part 4: the «this turn» card (the fight's targets now, the killing-blow ask, the follow-up)
    const cardAt = text.lastIndexOf("This turn:\n");
    const card = cardAt < 0 ? null : text.slice(cardAt, text.indexOf('"', cardAt) < 0 ? undefined : text.indexOf('"', cardAt));
    log.push({ turn: index + 1, say: t.say, operationId: played.input.operationId, context: { block, followUp, card }, receipts: receipts.map((row) => ({ name: row.call.name, action: row.call.arguments.action ?? null,
      ok: row.result.ok, dm: row.result.ok ? row.result.summary : row.result.reason, player: row.result.ok ? row.result.player ?? null : null, value: row.result.ok ? row.result.value : null })) });
  }
  return log;
}

export async function fightOf(c) {
  const encounters = await c.f.query("select id, status, outcome, round from public.rpg_encounters where campaign_id = $1 order by (status = 'active') desc, id", [c.cid]);
  const encounter = encounters[0]; // one fight per scenario
  const dm = (await c.f.one("select contents from rpg_private.dm_state where campaign_id = $1", [c.cid]))?.contents ?? {};
  return { encounter, state: parseFightState(dm.npc?.[`fight_${encounter.id}`]) };
}

export function countsOf(name, place, encounter, state, log) {
  const lines = log.flatMap((t) => t.receipts);
  const morale = state.foes.flatMap((foe) => foe.morale.map((m) => ({ foe: foe.name, event: m.event, roll: m.roll, total: m.total, dc: m.dc, broke: m.broke, response: m.response })));
  const telegraphs = state.foes.filter((foe) => foe.telegraph).map((foe) => ({ foe: foe.name, text: foe.telegraph.text, landed: foe.telegraph.landed, asked: foe.telegraph.asked, answered: foe.telegraph.answered }));
  return {
    fight: name, place, rounds: encounter.round, outcome: encounter.outcome, endedBy: state.end?.by ?? null,
    partyHpSpent: state.partyHp,
    fled: state.foes.filter((foe) => foe.morale.some((m) => m.response === "flee" || m.response === "withdraw" || m.response === "hide")).map((foe) => foe.name),
    surrendered: state.foes.filter((foe) => foe.morale.some((m) => m.response === "surrender")).map((foe) => foe.name),
    // MERGE_ROUND_4 item 2: what the party took off a body counts too («Tam Breck's body → Brass Watch whistle, …»)
    looted: [...state.foes.filter((foe) => foe.looted.length).map((foe) => `${foe.name} → ${foe.looted.join(", ")}`),
      ...state.foes.filter((foe) => foe.robbed?.length).map((foe) => `${foe.name}'s body → ${foe.robbed.join(", ")}`)],
    telegraphs, telegraphAnswered: telegraphs.some((t) => t.answered),
    objective: state.objective ? `${state.objective.text}: ${state.objective.status}` : null,
    moraleRolls: morale.length, morale,
    plan: state.plan.map((s) => `${s.status}${s.reason ? ` (${s.reason})` : ""}: ${s.text}`),
    villainActions: state.foes.filter((foe) => foe.block.boss).map((foe) => ({ boss: foe.name, announced: foe.vaAnnounced, used: foe.vaUsed })),
    killingBlowAsked: state.asks, deaths: state.deaths, wipe: state.wipe,
    reinforcements: state.reinforcements.map((g) => ({ arrived: g.arrived, due: g.due })), clocks: state.clocks.map((k) => ({ label: k.label, left: k.left, done: k.done, laid: k.grow?.laid ?? 0 })),
    refusals: lines.filter((row) => !row.ok).map((row) => `${row.name} ${row.action ?? ""}: ${row.dm}`),
  };
}

// --- the fights --------------------------------------------------------------------------------------------------------
const GOBLIN = [8, 14, 10, 10, 8, 8];

/** 1. The goblin-contour band in the mine's gallery: the ambush loop, the flee at 1–2 HP, the surrender when caught,
 * the loot-not-pursue (a pillar between the scavenger and the hero), three identical foes reported. */
export async function goblinBand(c) {
  const row = (ref, extra = {}) => ({ actorRef: ref, current: 7, max: 7, ac: 13, kind: "scavenger", scores: GOBLIN, traits: ["Nimble Escape"], cr: "1/4", ...extra });
  return play(c, "goblin band", [
    { say: "We push into the gallery.", text: "Three scavengers by a brazier, crossbows half-raised.", calls: [
      npc("s1", "Scavenger 1", 7), npc("s2", "Scavenger 2", 7), npc("s3", "Scavenger 3", 7),
      combat({ action: "start", summary: "The scavengers' camp", grid: { cols: 14, rows: 10 }, rules: true, ambient: "dim", fightKind: "road",
        placements: [{ actorRef: c.hero, x: 2, y: 5, initiative: 15 }, { actorRef: "Scavenger 1", x: 10, y: 5, initiative: 14 }, { actorRef: "Scavenger 2", x: 12, y: 2, initiative: 12 },
          { actorRef: c.tam, x: 9, y: 5, initiative: 9 }, { actorRef: "Scavenger 3", x: 4, y: 8, initiative: 6 }],
        hp: [row("Scavenger 1"), row("Scavenger 2"), row("Scavenger 3")], plan: ["shoot from the dark", "fall back behind the carts", "take the porter's pack"] }),
      combat({ action: "feature", op: "add", key: "pillar", kind: "wall", label: "a rock pillar", cells: [[6, 3], [6, 4], [6, 5], [6, 6], [6, 7]] })] },
    // round 1: the hero cuts Scavenger 3 to 2 HP (a heavy blow → morale → flees); Scavenger 1 and 2 hit Tam
    { say: "I cut the one at my flank.", calls: [hit("Scavenger 3", c.hero, 5, "the hero's sword"), next, attack("Scavenger 1", c.tam, 4, "1d6+2"), next,
      attack("Scavenger 2", c.tam, 4, "1d6+2", { ranged: true }), next], dice: [3, 15, 6, 14, 6] },
    // Tam grabs Scavenger 1; Scavenger 3, broken, runs
    { say: "Tam grabs the nearest.", calls: [combat({ action: "condition", actorRef: "Scavenger 1", add: ["grappled"] }), next,
      combat({ action: "condition", actorRef: "Scavenger 3", add: ["fled"] }), next] },
    // round 2: the hero hits the grappled one (heavy → caught → surrenders; half the band out → Scavenger 2 rolls and
    // holds); Scavenger 2 drops Tam — the hero is behind the pillar, out of its sight: it loots instead of pursuing
    { say: "I strike the one Tam holds.", calls: [hit("Scavenger 1", c.hero, 4, "the hero's sword"), next, next,
      attack("Scavenger 2", c.tam, 4, "1d6+2", { ranged: true })], dice: [2, 17, 16, 5] },
    // round 3: the hero rounds the pillar and ends it (the last foe by the hero's hand: the killing blow is asked)
    { say: "I come round the pillar.", calls: [next, next, next, hit("Scavenger 2", c.hero, 7, "the hero's sword")] },
    { say: "I bring the pommel down on its skull.", calls: [combat({ action: "end", outcome: "victory", summary: "The camp is taken." })] },
  ]);
}

/** 2. A brute + sniper pair on the quay (two roles): the brute charges and stays, the sniper keeps its distance. */
export async function bruteAndSniper(c) {
  return play(c, "brute + sniper", [
    { say: "We cross the quay.", text: "A dockside bruiser steps out; a crossbow on the warehouse roof.", calls: [
      npc("brute", "Dock Bruiser", 30), npc("sniper", "Roof Crossbowman", 11),
      combat({ action: "start", summary: "The quay", grid: { cols: 16, rows: 10 }, rules: true, fightKind: "road",
        placements: [{ actorRef: c.hero, x: 3, y: 5, initiative: 13 }, { actorRef: "Dock Bruiser", x: 4, y: 5, initiative: 11 }, { actorRef: "Roof Crossbowman", x: 14, y: 1, z: 15, initiative: 16 }, { actorRef: c.tam, x: 2, y: 6, initiative: 8 }],
        hp: [{ actorRef: "Dock Bruiser", current: 30, max: 30, ac: 12, kind: "bruiser", scores: [17, 10, 15, 7, 9, 8], traits: ["Aggressive"], cr: "1" },
          { actorRef: "Roof Crossbowman", current: 11, max: 11, ac: 13, kind: "crossbowman", scores: [10, 16, 10, 11, 13, 9], traits: [], cr: "1/2" }] })] },
    // round 1: the crossbow on the roof shoots first; the hero cuts the bruiser; the bruiser swings back
    { say: "Hold!", calls: [attack("Roof Crossbowman", c.tam, 5, "1d8+3", { ranged: true }), next, hit("Dock Bruiser", c.hero, 9), next,
      attack("Dock Bruiser", c.hero, 5, "2d6+3"), next], dice: [15, 4, 14, 4, 3] },
    // round 2: the hero's heavy blow (half its HP in one turn): the brute, instinct and reckless, rolls
    { say: "I keep at the bruiser.", calls: [next, attack("Roof Crossbowman", c.tam, 5, "1d8+3", { ranged: true }), next, hit("Dock Bruiser", c.hero, 15), next,
      attack("Dock Bruiser", c.hero, 5, "2d6+3"), next], dice: [9, 4, 12, 16, 2, 3] },
    // round 3: the bruiser falls; half the band is down — the crossbowman rolls, breaks and slips away over the roofs
    { say: "Again.", calls: [next, next, hit("Dock Bruiser", c.hero, 6),
      combat({ action: "end", outcome: "victory", summary: "The bruiser is down; the crossbowman gone over the roofs." })], dice: [4] },
  ]);
}

/** 3. The boss in the old gallery: villain actions (position, escape, explode), a plan in the private notes followed or
 * changed with a reason, HP above its CR row, the telegraph marked and answered through the reaction pause, the killing
 * blow asked. */
export async function bossInGallery(c) {
  return play(c, "boss", [
    { say: "We step into the old gallery.", text: "The Foreman waits on the ore heap, a lamp hissing at his belt.", calls: [
      npc("boss", "The Foreman", 100), npc("hand", "Pit Hand", 9),
      combat({ action: "start", summary: "The old gallery", grid: { cols: 16, rows: 12 }, rules: true, fightKind: "boss", objective: { text: "Stop the Foreman lighting the fuse" },
        placements: [{ actorRef: c.hero, x: 3, y: 6, initiative: 14 }, { actorRef: "The Foreman", x: 11, y: 6, initiative: 12 }, { actorRef: "Pit Hand", x: 9, y: 4, initiative: 10 }, { actorRef: c.tam, x: 2, y: 7, initiative: 7 }],
        hp: [{ actorRef: "The Foreman", current: 100, max: 100, ac: 15, kind: "foreman", scores: [16, 12, 16, 13, 14, 12], traits: ["Multiattack", "Leader"], cr: "2",
          villainActions: ["Pit hands, to me! (the hand moves to him)", "Kicks the lamp: the gallery goes dim, he slips away", "Fires the black powder: 3d6 in a 15-ft cone"] },
          { actorRef: "Pit Hand", current: 9, max: 9, ac: 11, kind: "pit hand", scores: [13, 10, 12, 8, 9, 8], cr: "1/8" }],
        plan: ["hold the ore heap", "drive them under the timbers", "fire the powder and leave"] })] },
    // round 1: the hero closes; at the end of the hero's turn villain action 1 falls due; the Foreman telegraphs the keg
    // and tries to throw it the same round — refused once (it lands next round); the Pit Hand swings
    { say: "I close on him.", calls: [combat({ action: "move", actorRef: c.hero, x: 9, y: 6 }), next, combat({ action: "plan", villainAction: 1, step: 1, stepStatus: "followed" }),
      combat({ action: "telegraph", actorRef: "The Foreman", text: "the Foreman thumbs the fuse of a powder keg" }), attack("The Foreman", c.hero, 5, "3d6"), next,
      attack("Pit Hand", c.hero, 3, "1d6+1"), next, next], dice: [13, 4] },
    // round 2: the hero cuts him; villain action 2 at the end of the hero's turn; the keg lands on the Foreman's turn —
    // the hero's reaction is unspent, so the server asks for the answer first: the reaction pause, and the turn ends
    { say: "I cut at him.", calls: [hit("The Foreman", c.hero, 30, "the hero's sword"), next, combat({ action: "plan", villainAction: 2 }),
      attack("The Foreman", c.hero, 5, "3d6"), combat({ action: "reaction", targetRef: c.hero, trigger: "the powder keg rolls at your feet, fuse spitting", options: ["kick the keg back", "dive behind the timbers"] })] },
    // the player answers: the reaction resolves, the keg lands — kicked back, it bursts short (the DM's ruling: half)
    { say: "I kick the keg back at him!", calls: [combat({ action: "reaction", resolved: true }), attack("The Foreman", c.hero, 5, "2d6"),
      combat({ action: "plan", step: 2, stepStatus: "changed", reason: "the hero kicked the keg back: he cannot drive them under the timbers now" }),
      next, attack("Pit Hand", c.hero, 3, "1d6+1"), next, next], dice: [14, 3, 2, 6, 2] },
    // round 3: the hero hits hard; villain action 3 (explode) at the end of the hero's turn
    { say: "Again.", calls: [hit("The Foreman", c.hero, 40, "the hero's sword"), next, combat({ action: "plan", villainAction: 3, step: 3, stepStatus: "followed" }),
      attack("The Foreman", c.hero, 5, "3d6"), next, next, next], dice: [12, 3, 3, 3] },
    // round 4: the hero brings him down — the killing blow is asked; the Pit Hand rolls on the leader's fall
    { say: "I finish him.", calls: [hit("The Foreman", c.hero, 30, "the hero's sword")], dice: [2] },
    { say: "I drive the blade through the lamp and into him.", calls: [combat({ action: "plan", objectiveStatus: "met" }),
      combat({ action: "end", outcome: "victory", summary: "The Foreman falls on his own powder." })] },
  ]);
}

/** 4. A morale break on the leader's fall (the road): the sergeant falls to the hero; the rest roll. */
export async function leaderFalls(c) {
  return play(c, "leader falls", [
    { say: "The toll-men bar the road.", calls: [npc("sarge", "Toll Sergeant", 16), npc("t1", "Toll-man 1", 11), npc("t2", "Toll-man 2", 11),
      combat({ action: "start", summary: "The toll", grid: { cols: 12, rows: 8 }, rules: true, fightKind: "road",
        placements: [{ actorRef: c.hero, x: 3, y: 4, initiative: 16 }, { actorRef: "Toll Sergeant", x: 4, y: 4, initiative: 12 }, { actorRef: "Toll-man 1", x: 4, y: 3, initiative: 10 }, { actorRef: "Toll-man 2", x: 3, y: 6, initiative: 8 }, { actorRef: c.tam, x: 2, y: 5, initiative: 5 }],
        hp: [{ actorRef: "Toll Sergeant", current: 16, max: 16, ac: 15, kind: "sergeant", scores: [14, 12, 12, 10, 11, 12], traits: ["Leader"], cr: "1/2" },
          { actorRef: "Toll-man 1", current: 11, max: 11, ac: 12, kind: "toll-man", scores: [11, 12, 12, 10, 10, 10], cr: "1/8" },
          { actorRef: "Toll-man 2", current: 11, max: 11, ac: 12, kind: "toll-man", scores: [11, 12, 12, 10, 10, 10], cr: "1/8" }] })] },
    // round 1: the hero cuts the sergeant; the sergeant and the toll-men strike back
    { say: "I go for the sergeant.", calls: [hit("Toll Sergeant", c.hero, 7), next, attack("Toll Sergeant", c.hero, 4, "1d8+2"), next,
      attack("Toll-man 1", c.hero, 3, "1d6+1"), next, attack("Toll-man 2", c.tam, 3, "1d6+1"), next, combat({ action: "condition", actorRef: "Toll-man 2", add: ["grappled"] }), next],
      dice: [11, 5, 13, 3, 12, 4] },
    // round 2: the sergeant falls to the hero: the leader down — every toll-man rolls
    { say: "Again, at the sergeant.", calls: [hit("Toll Sergeant", c.hero, 9)], dice: [4, 15] },
    // the hero shouts for them to yield: the DM's event, a morale check for the one Tam holds — caught, it surrenders
    { say: "Yield, or you are next!", calls: [combat({ action: "plan", moraleRefs: ["Toll-man 2"] }), next, next, next, next, next,
      combat({ action: "end", outcome: "surrender", summary: "The toll-men throw down their staves." })], dice: [6] },
  ]);
}

/** 5. Hold the door three rounds: the objective held, the fight ends on it. */
export async function holdTheDoor(c) {
  return play(c, "hold the door", [
    { say: "We bar the winch-house door.", calls: [npc("m1", "Mine Rat 1", 9), npc("m2", "Mine Rat 2", 9),
      combat({ action: "start", summary: "The winch-house door", grid: { cols: 10, rows: 8 }, rules: true, fightKind: "set-piece", objective: { text: "Hold the door until the cage comes up", rounds: 3 },
        placements: [{ actorRef: c.hero, x: 4, y: 3, initiative: 14 }, { actorRef: c.tam, x: 4, y: 4, initiative: 11 }, { actorRef: "Mine Rat 1", x: 5, y: 3, initiative: 9 }, { actorRef: "Mine Rat 2", x: 5, y: 4, initiative: 6 }],
        hp: [{ actorRef: "Mine Rat 1", current: 9, max: 9, ac: 12, kind: "mine rat", scores: [12, 13, 12, 6, 9, 5], cr: "1/8" },
          { actorRef: "Mine Rat 2", current: 9, max: 9, ac: 12, kind: "mine rat", scores: [12, 13, 12, 6, 9, 5], cr: "1/8" }] })] },
    { say: "Hold.", calls: [next, next, attack("Mine Rat 1", c.hero, 3, "1d6+1"), next, attack("Mine Rat 2", c.tam, 3, "1d6+1"), next], dice: [14, 4, 13, 3] },
    { say: "Hold!", calls: [next, next, attack("Mine Rat 1", c.hero, 3, "1d6+1"), next, next], dice: [15, 5] },
    { say: "The cage!", calls: [next, next, next, next, combat({ action: "plan", objectiveStatus: "met" }), combat({ action: "end", outcome: "objective-completion", summary: "The cage comes up; the door holds." })], dice: [3, 16] },
  ]);
}

/** 6. A clock fight on the quay of Vell's Reach: the river rises over the planks, cell by cell, three rounds. */
export async function waterRises(c) {
  const flood = [[0, 7], [1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7], [7, 7], [0, 6], [1, 6], [2, 6], [3, 6]];
  return play(c, "the water rises", [
    { say: "We fight on the low quay.", calls: [npc("w1", "Wrecker 1", 11), npc("w2", "Wrecker 2", 11),
      combat({ action: "start", summary: "The low quay at flood", grid: { cols: 10, rows: 8 }, rules: true, fightKind: "set-piece",
        placements: [{ actorRef: c.hero, x: 3, y: 5, initiative: 12 }, { actorRef: c.tam, x: 2, y: 4, initiative: 10 }, { actorRef: "Wrecker 1", x: 4, y: 5, initiative: 9 }, { actorRef: "Wrecker 2", x: 7, y: 3, initiative: 8 }],
        hp: [{ actorRef: "Wrecker 1", current: 11, max: 11, ac: 12, kind: "wrecker", scores: [13, 12, 12, 10, 10, 9], cr: "1/8" },
          { actorRef: "Wrecker 2", current: 11, max: 11, ac: 12, kind: "wrecker", scores: [13, 12, 12, 10, 10, 9], cr: "1/8" }],
        clocks: [{ label: "the river rises", rounds: 3, lands: "the low quay is under water: anyone on it is swept to the piles", kind: "difficult", cells: flood }] })] },
    { say: "Fight on.", calls: [next, next, attack("Wrecker 1", c.hero, 3, "1d6+1"), next, next], dice: [13, 3] },
    { say: "Up the steps!", calls: [next, hit("Wrecker 1", c.hero, 11), next, next, next, next] },
    { say: "Hold the steps.", calls: [next, next, next, next, hit("Wrecker 2", c.hero, 6), combat({ action: "end", outcome: "escape", summary: "The quay goes under; the wreckers swim for it." })], dice: [12] },
  ]);
}

/** 7. Reinforcements on a call: the dock watch's whistle brings the second group two rounds later, the fight goes on. */
export async function reinforcements(c) {
  return play(c, "reinforcements", [
    { say: "We slip into the bonded warehouse.", calls: [npc("d1", "Dock Watchman 1", 11), npc("d2", "Dock Watchman 2", 11), npc("d3", "Dock Watchman 3", 11), npc("d4", "Dock Watchman 4", 11),
      combat({ action: "start", summary: "The bonded warehouse", grid: { cols: 14, rows: 10 }, rules: true, fightKind: "set-piece", participantRefs: ["Dock Watchman 1", "Dock Watchman 2"],
        placements: [{ actorRef: c.hero, x: 3, y: 5, initiative: 15 }, { actorRef: c.tam, x: 2, y: 6, initiative: 9 }, { actorRef: "Dock Watchman 1", x: 7, y: 5, initiative: 12 }, { actorRef: "Dock Watchman 2", x: 9, y: 3, initiative: 7 }],
        hp: [{ actorRef: "Dock Watchman 1", current: 11, max: 11, ac: 14, kind: "watchman", scores: [13, 12, 12, 10, 11, 10], cr: "1/8", want: "guard" },
          { actorRef: "Dock Watchman 2", current: 11, max: 11, ac: 14, kind: "watchman", scores: [13, 12, 12, 10, 11, 10], cr: "1/8", want: "guard" }],
        reinforcements: [{ refs: ["Dock Watchman 3", "Dock Watchman 4"], cells: [[13, 4], [13, 6]] }] })] },
    { say: "I hit the first watchman hard.", calls: [hit("Dock Watchman 1", c.hero, 7), next, next, next], dice: [2] },
    { say: "Quiet him!", calls: [next, next, next, next, hit("Dock Watchman 1", c.hero, 4), next, next, next] },
    { say: "More of them.", calls: [next, next, attack("Dock Watchman 3", c.hero, 3, "1d6+1", { ranged: true }), next, attack("Dock Watchman 4", c.tam, 3, "1d6+1", { ranged: true }), next, next,
      combat({ action: "end", outcome: "escape", summary: "The party goes out through the river door." })], dice: [15, 5, 16, 4] },
  ]);
}

/** 8. A fight the party loses: the wipe, Saves mode's rollback offer after the scene, a death told as a scene. */
export async function partyFalls(c) {
  return play(c, "the party falls", [
    { say: "We stand against the ghoul pack.", calls: [npc("g1", "Ghoul 1", 22), npc("g2", "Ghoul 2", 22),
      combat({ action: "start", summary: "The ossuary", grid: { cols: 10, rows: 8 }, rules: true, fightKind: "set-piece", deliberate: true,
        placements: [{ actorRef: c.hero, x: 3, y: 3, initiative: 8 }, { actorRef: c.tam, x: 3, y: 4, initiative: 6 }, { actorRef: "Ghoul 1", x: 4, y: 3, initiative: 15 }, { actorRef: "Ghoul 2", x: 4, y: 4, initiative: 13 }],
        hp: [{ actorRef: "Ghoul 1", current: 22, max: 22, ac: 12, kind: "ghoul", scores: [13, 15, 10, 7, 10, 6], cr: "1" },
          { actorRef: "Ghoul 2", current: 22, max: 22, ac: 12, kind: "ghoul", scores: [13, 15, 10, 7, 10, 6], cr: "1" }] })] },
    // round 1: the ghouls drop Tam and savage the fallen (an auto-crit on the unconscious: two failed death saves);
    // Tam's own turn: the third failed save — Tam dies; the turn ends on the death, told as a scene
    { say: "Hold them!", calls: [attack("Ghoul 1", c.tam, 8, "4d6+6"), next, attack("Ghoul 2", c.tam, 8, "2d6+3"),
      combat({ action: "condition", actorRef: c.tam, deathSave: "fail" }), combat({ action: "condition", actorRef: c.tam, deathSave: "fail" }), next, hit("Ghoul 1", c.hero, 8), next,
      combat({ action: "condition", actorRef: c.tam, deathSave: "fail" })], dice: [17, 6, 6, 6, 6, 18, 2, 2] },
    // the next turn is the party's — then round 2: the ghouls bring the hero down: the party has fallen (Saves mode)
    { say: "Tam! No — I stand over him.", calls: [next, attack("Ghoul 1", c.hero, 8, "4d6+6")], dice: [16, 6, 6, 6, 6] },
    // the turn after the wipe: the DM tells what the circumstances give, then offers the rollback outside the fiction
    { say: "...", calls: [] },
  ]);
}

export const FIGHTS = [
  { name: "goblin band", place: "the mine, the scavengers' gallery", run: goblinBand },
  { name: "brute + sniper", place: "the quay of Vell's Reach", run: bruteAndSniper },
  { name: "boss", place: "the mine, the old gallery", run: bossInGallery },
  { name: "leader falls", place: "the moor road's toll", run: leaderFalls },
  { name: "hold the door", place: "the mine, the winch-house", run: holdTheDoor },
  { name: "the water rises", place: "the low quay of Vell's Reach", run: waterRises },
  { name: "reinforcements", place: "the bonded warehouse on the quay", run: reinforcements },
  { name: "the party falls", place: "the ossuary below the mine", run: partyFalls },
];

/** One fight on a fresh party: its log, its fight state and its counts. */
export async function runFight(fight, options = {}) {
  const c = await fightParty(options);
  try {
    const log = await fight.run(c);
    const { encounter, state } = await fightOf(c);
    return { log, state, encounter, counts: countsOf(fight.name, fight.place, encounter, state, log) };
  } finally { await c.f.db.close(); }
}
