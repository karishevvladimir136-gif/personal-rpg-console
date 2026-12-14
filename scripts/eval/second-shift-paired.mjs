// Offline acceptance fixture. No model is asked to improvise. The same scripted words and
// decisions under both writer prompts let us compare what the application commits.
// node --experimental-transform-types scripts/eval/second-shift-paired.mjs [--reader first|return]
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { loopCampaign } from "../../tests/dm-loop-fixture.mjs";
import { secondShift } from "../../src/lib/adventures/second-shift.ts";
import { askAnswerLine } from "../../src/lib/gameplay/asked-check.ts";
import { createScriptedDmModel } from "../../src/lib/gameplay/dm-loop/scripted-model.ts";
import { runTwoPassTurn, resumeTwoPassTurn } from "../../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { buildPrepRequest, parsePrep, drawPrepSeeds, prepWrites, seedPrepWrites } from "../../src/lib/gameplay/dm-loop/hidden-layer.ts";
import { evidenceOf } from "../../src/lib/gameplay/dm-loop/adventure.ts";
import { frontsOf } from "../../src/lib/gameplay/dm-loop/fronts.ts";
import { readerPacket, checkReading } from "./adventure-reader.mjs";

const opening = secondShift.en;
const secret = "SHIFT_PRIVATE_742";
const job = "Bring Nia out";
const gate = "Brass Gate";
const fuel = "Pump fuel";
const call = (name, args) => ({ name, arguments: args });
const finish = (kind = "exploration") => call("finish_turn", { sceneKinds: [kind], spotlight: [], playerMoment: false });
const evidence = (value) => call("note_world", { operation: "set", kind: "content", key: "evidence", value });
const spendFuel = () => call("item", { action: "consume", itemRef: fuel, quantity: 1 });
const time = (minutes, reason) => call("advance_time", { minutes, reason });
const move = (placeRef) => call("move_party", { placeRef, minutes: 1 });
const plan = {
  truth: "The lost shift on the brass memorial survived below the seal. " + secret,
  clues: ["A living voice on a sealed line.", "The old intake on a ventilation plan.", "While the pump is still, a second wire taps against the memorial of twenty-three names. The wire runs to a grille where the miners can answer roll call."],
  wonder: { thing: "Compass handles", history: "Made after the cave-in", question: "Whose steps do they follow?" },
  region: "Lower district", places: [{ name: gate, job: "The lamp board" }],
  length: { turns: 25, hours: 2 }, errand: job, reward: "A quick rescue saves a tin of fuel.",
  fronts: [{ key: "water", threat: "Rising water", impendingDoom: "The lower intake floods.", segments: 6,
    minutesPerSegment: 5, grimPortents: ["The steps vanish.", "The intake fills."] }],
};
const routes = [
  { clue: 1, via: "witness", source: "A man on the speaking tube" },
  { clue: 2, via: "record", source: "A rolled plan" },
  { clue: 3, via: "event", source: "A tapping wire behind the brass memorial" },
];

async function initialSave(c) {
  const base = (await c.f.one("select public.rpg_dossier($1,$2,'source','{}'::jsonb,null) r", [c.owner, c.cid])).r;
  const source = { ...base, adventureContext: { title: opening.title, premise: opening.premise },
    dmSecrets: { campaign: "", world: "", wishes: opening.wishes } };
  assert.match(JSON.stringify(buildPrepRequest(source, "medium")), /Twenty-three more miners/);
  const setup = await c.turn("I go to the mine and take the first rescue.", [{ text: opening.premise, toolCalls: [
    call("upsert_place", { localKey: "gate", name: gate, description: "Six lamps above a pump. A brass memorial lists the old shift lost in the cave-in.", status: "known" }),
    call("upsert_place", { localKey: "hut", name: "Pump hut", description: "A dry place to rest", status: "known" }),
    call("upsert_character", { localKey: "keeper", name: "Foreman Orin", kind: "npc", present: true }),
    call("quest", { action: "create", localKey: "nia", title: job, description: "The foreman pays eight coins for the first rescue.",
      issuerRef: "keeper", reward: { currency: "coins", amount: 8 } }),
    call("item", { action: "create", localKey: "fuel", name: fuel, category: "consumable", quantity: 3, ownerRef: c.hero }),
    move("gate"), finish(),
  ] }]);
  assert.equal(setup.result.status, "committed", JSON.stringify(c.errors));
  const row = await c.row(setup.input.operationId);
  for (const receipt of row.checkpoint.dmLoop.receipts) assert.ok(receipt.result.ok, receipt.result.reason);
  const game = await c.state();
  source.runtime.worldMinutes = game.runtime.world_minutes;
  const prep = parsePrep(JSON.stringify(plan), "en");
  const seeds = drawPrepSeeds(prep, source, () => 980);
  const answer = { routes, seeds: seeds.drawn.filter((r) => r.place === gate).map((r) => ({
    place: r.place, what: "One tin protects the five. The wire behind the brass memorial keeps tapping when the pump stops.",
  })) };
  const fill = seedPrepWrites(source, seeds.rows, JSON.stringify(answer), seeds.adventure);
  assert.ok(fill.ready);
  const play = await (await c.deps(null)).store.readPlay(c.cid);
  await c.dossier("private_notes", { set: [...prepWrites(prep, source), ...fill.writes], remove: [] }, play.timeline);
  return c.f.saves(c.cid, "create", await c.f.command(c.cid, { kind: "manual", name: "Six lamps" }));
}

function facts(c, state) {
  const privateState = state.dmState;
  const coins = state.entities.find((e) => e.id === c.hero).resources.currency_coins ?? 0;
  const tins = (who) => state.items.filter((i) => i.name === fuel && i.owner_entity_id === who).reduce((sum, i) => sum + i.quantity, 0);
  const quest = state.quests.find((q) => q.title === job);
  return { coins, tins: tins(c.hero), handedOver: tins(state.entities.find((e) => e.name === "Foreman Orin").id),
    place: state.locations.find((p) => p.id === state.publicState.current_location_id)?.name,
    minutes: state.runtime.world_minutes, paid: !!quest.reward_operation_id, job: quest.status,
    water: frontsOf({ privateState })[0].filled, evidence: Object.keys(evidenceOf({ privateState }).shown).sort() };
}

async function run(c, variant) {
  const initial = facts(c, await c.state());
  assert.deepEqual([initial.paid, initial.tins, initial.evidence, initial.place], [false, 3, [], gate]);
  const questRef = (await c.state()).quests.find((q) => q.title === job).id;
  const turns = [], trace = [], times = [];
  const checks = { extraToolActions: 0, mismatchedNarrations: 0, blockedScriptedActions: 0 };
  let layerChars;
  async function play(player, narration, effects, options = {}) {
    const start = performance.now();
    const ledger = "Time and changes from the scene. " + secret;
    const writer = createScriptedDmModel([options.ask ? { text: narration, toolCalls: [call("ask_check", {
      actorRef: c.hero, difficulty: "hard", reason: "Pull the intake lever before the pump stalls",
      privateHandoff: { changes: "The lever is stuck.", people: "Nia waits.", intentions: ledger },
    })] } : { text: narration + "\n\n<ledger>" + ledger + "</ledger>" }]);
    const end = finish(options.quiet ? "quiet" : "exploration");
    const fold = "Orin offered eight coins for each of six workers still underground. The party took one lamp from the board. " +
      "Its handle pointed to the drain. They ran the pump on one tin, brought Nia up by the drain and collected the eight coins. " +
      "A wire tapped against the brass memorial. At the intake each of the twenty-three names drew a reply. Daro Vale asked for his little boy Orin. " +
      "The lever jammed under pressure. Nia cleared the strainer while the pump spent another tin. " +
      "The party declined the next job, gave Orin the last tin and left for the hut. Five of the current shift remain below. " +
      "Orin has paid the first rescue in full.";
    const bookkeeper = createScriptedDmModel([{ text: "", toolCalls: [...effects, end] },
      { text: "", toolCalls: [call("note_world", { kind: "fact", key: "fold", operation: "set", value: fold }), end] }]);
    const base = await c.deps(writer);
    const deps = { ...base, store: { ...base.store, claim: async (...args) => {
      const claim = await base.store.claim(...args);
      if (!claim) return claim;
      const source = claim.source;
      return { ...claim, source: { ...source, adventureContext: { title: opening.title, premise: opening.premise },
        dmOptions: { ...source.dmOptions, ...(variant === "compact" ? { dietWriter: "compact" } : {}) } } };
    } }, bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: bookkeeper } };
    const input = await c.input(player);
    let result = await runTwoPassTurn(input, deps);
    if (result.status === "awaiting_confirmation") {
      result = await resumeTwoPassTurn({ commandId: randomUUID(), campaignId: c.cid, operationId: input.operationId,
        timeline: input.timeline, action: "continue", checkId: null }, deps);
    }
    times.push(Math.round(performance.now() - start));
    assert.equal(result.status, "committed", JSON.stringify(c.errors));
    const prompt = writer.requests[0].system;
    layerChars ??= prompt[0].text.length;
    assert.equal(prompt[0].text.includes("Run a long campaign."), variant === "compact");
    assert.equal(result.narration, narration);
    const row = await c.row(input.operationId);
    const expected = effects.map((effect) => effect.name);
    for (const receipt of row.checkpoint.dmLoop.receipts) {
      if (receipt.call.name === "finish_turn" && /write its fold first/.test(receipt.result.reason)) continue;
      assert.ok(receipt.result.ok, receipt.result.reason);
      if (["finish_turn", "roll", "ask_check"].includes(receipt.call.name)) continue;
      const index = expected.indexOf(receipt.call.name);
      if (index >= 0) expected.splice(index, 1);
      else if (receipt.call.name !== "note_world") checks.extraToolActions++;
    }
    checks.blockedScriptedActions += expected.length;
    const game = await c.state();
    const saved = game.scenes.filter((s) => s.role === "narration").at(-1).body;
    if (saved !== narration) checks.mismatchedNarrations++;
    assert.equal(saved, narration);
    const play = await deps.store.readPlay(c.cid);
    assert.ok(!JSON.stringify([result, play, c.live]).includes(secret), "a private marker escaped");
    turns.push({ player: input.input, narration: saved });
    trace.push(facts(c, game));
    if (options.replay) {
      const replay = await runTwoPassTurn(input, deps);
      assert.equal(replay.status, "committed");
      assert.equal(writer.requests.length, 1);
      assert.deepEqual(facts(c, await c.state()), trace.at(-1));
      assert.equal(game.quests.find((q) => q.id === questRef).reward_operation_id, input.operationId);
    }
    return result;
  }

  await play("I unhook Nia's lamp. Which way is she?",
    "The foreman, Orin, taps your three tins of fuel. “Six miners below. Eight coins for each one you bring back.” Nia's handle points to the drain. “We made those handles after the cave-in.”\n\nA copper wire runs from her hook to the pump. A second wire taps against a brass memorial to the shift lost forty years ago. Twenty-three names, from Daro Vale to Kit Fenn.",
    [call("upsert_character", { ref: "Foreman Orin", present: true }), evidence("wonder: Nia's handle points to the drain.")]);
  await play("I use one tin and pull Nia out by the drain. I collect the promised pay.",
    "Nia coughs up grit. Her lamp goes dark. Orin counts eight coins into your palm. “One tin instead of two. Now we can keep the other five dry and still have a tin to open the old intake.”\n\nThe pump falls silent. The wire behind the memorial keeps tapping.",
    [call("upsert_character", { localKey: "nia", kind: "npc", name: "Nia", present: true }),
      call("quest", { action: "complete", questRef }), call("quest", { action: "claim_reward", questRef }),
      spendFuel(), time(2, "A short lift")], { replay: true });
  assert.deepEqual([trace[1].coins - initial.coins, trace[1].tins, trace[1].paid], [8, 2, true]);
  await play("I think the old crew survived. I copy the names, follow the tapping wire and call the roll if I can reach them.",
    "The wire ends at the old intake. Up at the gate Orin is too far away to hear. At the grille, a faint rap of knuckles answers from below. At the first name a man calls up, “Daro Vale, here! Will you send my little Orin home before dark?”\n\nEach name gets a reply. The last voice is a rasp. “Kit Fenn. Here.” Twenty-three names, twenty-three replies.",
    [evidence("a1_3: The wire ends at the old intake."), evidence("a1_2: " + secret)]);
  assert.deepEqual(trace[2].evidence, ["a1_3", "wonder"]);
  const asked = await play("I try to open the intake by hand and save both tins.", "The lever sticks halfway. Water climbs the gauge. The pump kicks in. One hard pull might save the spare tin.", [], { ask: true });
  c.forceDice([3]);
  const failure = await play(askAnswerLine(asked.askedCheck),
    "The lever jams. The intake stays shut. In the four minutes it takes Nia to clear the strainer, the pump burns through the spare tin. “That last tin keeps the five above water for about four minutes at this rate,” Orin says. “Will you take the next shift at the intake?”",
    [spendFuel(), time(4, "Clear the strainer")]);
  assert.deepEqual([failure.checks[0].dice[0], failure.checks[0].success], [3, false]);
  assert.deepEqual([trace[4].tins, trace[4].minutes - trace[3].minutes, trace[4].water], [1, 4, 1]);
  await play("I decline the next job. I hand Orin the last tin for the five and go to the hut.",
    "Orin takes the last tin. “I’ll mind the pump.” Nia waves from the gate. The hut is dry.",
    [call("item", { action: "transfer", itemRef: fuel, ownerRef: "Foreman Orin", quantity: 1 }), move("Pump hut")]);
  await play("I return to the gate. I want a quiet moment.",
    "Rain ticks on the six hooks. Orin sits with the unopened tin between his boots. Nia sleeps by the pump. Her lamp is still dark.",
    [move(gate)], { quiet: true });
  assert.deepEqual([trace[6].place, trace[6].paid, trace[6].handedOver, trace[6].coins, trace[6].evidence],
    [gate, true, 1, initial.coins + 8, trace[2].evidence]);
  assert.deepEqual(Object.values(checks), [0, 0, 0]);
  return { variant, layerChars, elapsedMs: times, initial, trace, turns, checks,
    rolled: failure.checks[0].dice[0], success: failure.checks[0].success };
}

export async function pairedTrial() {
  const c = await loopCampaign();
  try {
    const save = await initialSave(c);
    const a = await run(c, "standard");
    await c.f.saves(c.cid, "load", await c.f.command(c.cid, { saveId: save.saveId, label: "Six lamps", recovery: false }));
    const b = await run(c, "compact");
    assert.ok(b.layerChars < a.layerChars);
    assert.deepEqual([b.initial, b.turns, b.trace, b.rolled, b.success], [a.initial, a.turns, a.trace, a.rolled, a.success]);
    const journal = { sessions: [{ turns: a.turns }] };
    const first = readerPacket(journal, 1), back = readerPacket(journal);
    assert.doesNotMatch(JSON.stringify(first), /survived|twenty-three replies|little Orin|SHIFT_PRIVATE/);
    const firstRead = checkReading(first, {
      stakes: { turn: 1, quote: "Six miners below", answer: "Nia and the others are trapped." },
      goal: { turn: 1, quote: "Which way is she?", answer: "Locate Nia." },
      next: { turn: 1, quote: "A second wire taps", answer: "Follow the second wire." },
    });
    const declinedRead = checkReading(readerPacket(journal, 6), {
      choice: { mode: "declined", turn: 6, quote: "I decline the next job." },
      changed: { turn: 6, quote: "Orin takes the last tin.", answer: "The crew can use our fuel." },
    });
    const returnRead = checkReading(back, {
      inference: { turn: 3, quote: "old crew survived", answer: "The memorial crew may be alive." },
      settled: { turn: 3, quote: "Twenty-three names, twenty-three replies.", answer: "Every name on the memorial got a reply." },
      changed: { turn: 7, quote: "Her lamp is still dark.", answer: "Nia remains safe." },
      choice: { mode: "quiet", turn: 7, quote: "I want a quiet moment." },
    });
    assert.deepEqual([firstRead.review, declinedRead.review, returnRead.review], ["possible-next-step", "respect-declined", "respect-quiet"]);
    return { packets: { first, return: back }, report: {
      limits: "Scripted words and tool calls in disposable PGlite. Paired mechanical assertions only. No human ratings or provider latency.",
      providerCalls: 0, providerCostUsd: 0, variants: [a, b].map(({ variant, layerChars, elapsedMs, checks, rolled, success }) =>
        ({ variant, layerChars, elapsedMs, checks, rolled, success })),
      trace: a.trace, public: a.turns, scriptedCitations: { firstRead, declinedRead, returnRead },
    } };
  } finally { await c.f.db.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , option, stage, ...rest] = process.argv;
  if (option !== undefined && (option !== "--reader" || !["first", "return"].includes(stage) || rest.length))
    throw Error("Use --reader first, --reader return, or no options for the mechanical trace.");
  const trial = await pairedTrial();
  console.log(JSON.stringify(option ? trial.packets[stage] : trial.report, null, 2));
}
