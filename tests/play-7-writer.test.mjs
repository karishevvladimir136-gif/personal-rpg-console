// One disposable save per language. Inspect the exact scripted writer requests, not a reconstructed prompt.
// The story below is a fixture. No prose quality, token bill or provider latency is inferred from it.
import test from "node:test";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { nameLookup } from "../src/lib/gameplay/dm-loop/diet/presence.ts";
import { defaultDmStyle } from "../src/lib/campaign-settings.ts";
import { secondShift } from "../src/lib/adventures/second-shift.ts";
import { buildDmLoopContext, estimateTokens } from "../src/lib/gameplay/dm-loop/context.ts";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
import { runTwoPassTurn } from "../src/lib/gameplay/dm-loop/two-pass/runtime.ts";

const finish = { name: "finish_turn", arguments: { sceneKinds: ["mystery"], spotlight: [], playerMoment: false } };
const person = (name, meaning, localKey) => [
  { name: "upsert_character", arguments: { localKey, name, kind: "npc", present: true } },
  { name: "note_character", arguments: { actorRef: localKey, episodes: [{ via: "heard", meaning }] } },
];
const samples = {
  en: "A thumbprint on the glass. The wet sleeve left another.",
  ru: "Стекло запотело. Десятник протёр его рукавом, и стали видны буквы.",
};
// A roll belongs on its card. The foreman's price and the time left still belong in the story.
const quantities = {
  en: {
    full: /Here “numbers” means dice and modifiers\. Keep actual counts, prices, distances and deadlines/u,
    compact: /Keep game math on the cards\. Preserve prices, quantities and deadlines/u,
  },
  ru: {
    full: /Расчёты оставляй на карточке, а цены, сроки и расстояния сохраняй в речи/u,
    compact: /Числа из расчётов остаются на карточках\. Сохраняй названные в разговоре суммы, меры и сроки/u,
  },
};
const pin = "The maker's sign reads exactly\nAvoid: North Road";
const ownWords = "Avoid: North Road";
const measurement = (request) => {
  const role = request.system[0].text;
  const rest = request.system.slice(1).map((block) => block.text).join("\n");
  return { roleChars: role.length, roleTokens: estimateTokens(role), systemTokens: estimateTokens(role + "\n" + rest),
    otherBlocks: estimateTokens(rest), toolsBytes: Buffer.byteLength(JSON.stringify(request.toolset.anthropic)) };
};
test("Play 7 / retrieval respects short names, common Russian endings and word boundaries", () => {
  const mentions = nameLookup("Joanna tells Carolin about Ivo. Я спрашиваю Иво о Марте и Борисе.");
  for (const name of ["Joanna", "Ivo", "Иво", "Марта", "Борис"]) assert.ok(mentions(name), name);
  for (const name of ["Anna", "Carol", "Мартын"]) assert.ok(!mentions(name), name);
});

for (const language of ["ru", "en"]) test("Play 7 / " + language + " / full and compact writer on the same restored mine visit", { timeout: 180000 }, async (t) => {
  const ru = language === "ru";
  const premise = secondShift[language];
  const c = await loopCampaign({ language, instructions: null, example: {
    world: { title: premise.title, premise: ru ? "Рудник в горах. Старинные чары здесь ещё действуют." : "A mountain mine where old enchantments still hold." },
    name: ru ? "Рен" : "Wren", description: ru ? "Я черчу карты старых выработок." : "I draw maps of abandoned workings.",
    caps: [], limits: [], item: null, adventure: premise.premise, location: ru ? "Ворота шахты" : "Mine gate",
    npc: ru ? "Седой десятник" : "Grey-haired foreman",
    situation: ru ? "Шесть ламп висят у ворот, десятник заводит насос." : "Six lamps hang by the gate as the foreman starts the pump.",
    narration: ru ? "Десятник крутит рукоять насоса. «Плачу за каждого, кого выведешь». На доске шесть ламп." : "The foreman turns the pump handle. “I pay for every miner you bring out.” Six lamps hang on the board.",
  } });
  const witness = ru ? "Марта" : "Marta";
  const bystander = ru ? "Иво" : "Ivo";
  const request = (ru ? "Проверяю, ведёт ли провод за доску. Надпись на нём" : "I check if the cable goes behind the board. Its inscription") + "\n" + ownWords;
  const narration = ru ? "Провод уходит за доску. Под рейкой виден второй ряд ламп." : "The cable runs behind the board. Through the gap you see another row of lamps.";
  const hint = ru ? "Обещание вернуть медную лампу." : "A promise to bring back the brass lamp.";
  const seen = ru ? "Гудок у ворот." : "The horn at the gate.";
  const secret = ru ? "За доской второй ряд ламп. Отец десятника в убежище." : "Behind the board is a second row of lamps. The foreman's father is in the refuge.";
  try {
    const settings = (await c.f.saves(c.cid, "campaign")).settings;
    await c.f.mutation("settings.save", c.cid, { ...settings.values, dmStyle: { ...defaultDmStyle, tone: "warm" } }, settings.revision);
    const first = await c.turn(ru ? "Обещаю Марте вернуть лампу." : "I promise Marta I will bring it back.",
      [{ text: ru ? "Марта кивает. У ворот гудок. Приходит Иво." : "Marta nods. A horn sounds at the gate. Ivo arrives.",
        toolCalls: [...person(witness, hint, "marta"), ...person(bystander, seen, "ivo"), finish] }]);
    assert.equal(first.result.status, "committed", JSON.stringify(c.errors));
    const save = await c.f.saves(c.cid, "create", await c.f.command(c.cid, { kind: "manual", name: "Lamps" }));
    async function play(variant) {
      const writer = createScriptedDmModel([{ text: narration + "\n<ledger>time: one minute</ledger>" }],
        { providerId: "anthropic", modelId: "claude-fable-5-1" });
      const keeper = createScriptedDmModel([{ toolCalls: [finish] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
      const base = await c.deps(writer);
      const input = await c.input(request);
      let actual;
      const turn = await runTwoPassTurn(input, {
        ...base, pin: async (claim) => ({ ...(await base.pin(claim)), providerId: "anthropic", modelId: "claude-fable-5-1", effort: "high" }),
        bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: keeper },
        // Only the preparatory note and owner preferences are simulated. The adventure comes from the save.
        store: { ...base.store, claim: async (...args) => {
          const claim = await base.store.claim(...args);
          actual = claim.source;
          assert.equal(actual.adventureContext.premise, premise.premise);
          actual.snapshot.campaign.pinned_facts = [{ id: "marker", text: pin }];
          actual.snapshot.campaign.player_likes = ru ? "Не отвечай за меня." : "Let me speak for myself.";
          actual.privateState.fact = { ...actual.privateState.fact, hidden_layer: secret };
          actual.dmOptions = { ...actual.dmOptions, instructions: language, dietWriter: variant };
          actual.voiceMode = "five";
          actual.voiceSamples = "## quiet\n" + samples[language] + "\n---\n## quiet\n" + samples[ru ? "en" : "ru"];
          return claim;
        } },
      });
      assert.equal(turn.status, "committed", JSON.stringify(c.errors));
      assert.equal(turn.narration, narration);
      assert.equal(turn.checks.length, 0);
      assert.equal(writer.requests.length, 1);
      assert.equal(keeper.requests.length, 1);
      const body = writer.requests[0];
      t.diagnostic(language + " " + variant + " " + JSON.stringify(measurement(body)));
      const role = body.system[0].text;
      const world = body.system.slice(1).map((b) => b.text).join("\n");
      assert.match(role, ru ? /Если путь свободен, «иду к шахте»/u : /On a clear route, ‘I go to the mine’/);
      assert.match(role, ru ? /Одного решающего наблюдения/u : /single decisive observation/);
      assert.match(role, ru ? /Покажи доступную деталь сразу.*Надписи цитируй точно/u : /Show the visible detail now.*Quote inscriptions exactly/);
      assert.match(role, ru ? /recall \(только если .*нет в досье/u : /recall \(only for .*missing from the dossier/);
      assert.doesNotMatch(role, /Show what is at the threshold and ask|Покажи, что у порога, и спроси/u);
      assert.ok(role.includes(samples[language]) && !role.includes(samples[ru ? "en" : "ru"]));
      assert.match(role, /privateHandoff/);
      assert.match(role, /- tone: warm/);
      assert.match(role, quantities[language][variant]);
      assert.ok(body.toolset.anthropic.find((tool) => tool.name === "ask_check").input_schema.properties.privateHandoff);
      assert.equal(role.includes(ru ? "Вслушайся в намерение" : "Run a long campaign"), variant === "compact");
      for (const expected of [actual.snapshot.campaign.player_likes, premise.premise, secret, pin, "Later actions and corrections supersede it."]) assert.ok(world.includes(expected), expected);
      assert.equal(body.messages[0].text, "Player: " + request);
      const modelLine = (name) => world.split("\n").find((line) => line.startsWith("- " + name + " ") && line.includes("model:"));
      assert.ok(modelLine(witness)?.includes(hint));
      assert.ok(modelLine(bystander)?.includes(seen) && !modelLine(bystander).includes(hint));
      const single = buildDmLoopContext(actual, input);
      if (ru) assert.ok(single.parts.now.includes("Текущее состояние (до этого хода"));
      assert.equal(single.user, "Player: " + request);
      assert.ok(single.system.some((block) => block.text.includes(pin)));
      assert.match(single.system[0].text, quantities[language].full, "the compact option only changes the split writer");
      assert.match(single.system[0].text, ru ? /Если путь свободен, «иду к шахте»/u : /On a clear route, ‘I go to the mine’/);
      assert.doesNotMatch(single.system[0].text, /privateHandoff/u);
      // Retrieving an absent witness by name is not an arrival. The writer still needs their own past.
      const otherRoom = structuredClone(actual);
      const marta = otherRoom.snapshot.entities.find((person) => person.name === witness).id;
      const config = otherRoom.runtime.configuration;
      config.presentEntityIds = config.presentEntityIds.filter((id) => id !== marta);
      const mentioned = { ...input, input: ru ? "Кто обещал Марте вернуть медную лампу?" : "What did Marta hear about the brass lamp?" };
      const model = JSON.parse(otherRoom.privateState.npc["character_" + marta]);
      const event = model.episodes[0];
      const past = Array.from({ length: 38 }, (_, i) => ({
        meaning: i + " " + "An old cart stopped at the post. ".repeat(16), cue: null, evidence: event.evidence,
      }));
      past.splice(14, 0, event);
      model.episodes = past;
      otherRoom.privateState.npc["character_" + marta] = JSON.stringify(model);
      const absent = buildDmLoopContext(otherRoom, mentioned, { role: "writer" }).system.map((block) => block.text).join("\n");
      const card = absent.split("\n").find((line) => line.startsWith("- " + witness + " ") && line.includes("model:"));
      assert.ok(buildDmLoopContext(otherRoom, mentioned).memoryQuery.includes(witness));
      assert.ok(card && card.includes("absent") && !card.includes("in the scene"), "a mention does not make a witness present");
      assert.ok(card.includes(hint) && card.includes("heard"), "keep the relevant middle episode and how it was learned");
      return body;
    }
    const full = await play("full");
    await c.f.saves(c.cid, "load", await c.f.command(c.cid, { saveId: save.saveId, label: "Same visit", recovery: false }));
    const compact = await play("compact");
    assert.equal(JSON.stringify(compact.system.slice(1)) === JSON.stringify(full.system.slice(1)), true, "all non-role blocks identical");
    assert.deepEqual(compact.messages, full.messages);
    assert.deepEqual(compact.toolset.anthropic, full.toolset.anthropic);
    assert.ok(measurement(compact).roleTokens < measurement(full).roleTokens / 2);
  } finally { await c.f.db.close(); }
});
