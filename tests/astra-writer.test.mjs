// Synthetic records only. Exercise the real context builder, including the cached first block.
import test from "node:test";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { buildDmLoopContext } from "../src/lib/gameplay/dm-loop/context.ts";
import { parseDmOptionsPatch } from "../src/lib/gameplay/dm-loop/options.ts";
import { bookkeeperRoleText, dmTurnShape, writerTurnShape } from "../src/lib/gameplay/dm-loop/roles.ts";
import { dietBookkeeperTools, toolsetOf } from "../src/lib/gameplay/dm-loop/diet/tools.ts";
import { dietOf } from "../src/lib/gameplay/dm-loop/diet/flags.ts";
import { WRITER_TOOLS } from "../src/lib/gameplay/dm-loop/writer-guidance.ts";
import { CHECK_TURN_LINES_EN, GO_LINE_EN } from "../src/lib/gameplay/dm-loop/lean-layer.ts";
import { dialectLine } from "../src/lib/gameplay/dm-loop/narration-register.ts";

test("turn demonstrations wait for the player's result and leave even a small purchase open", () => {
  for (const language of ["English", "Russian"]) for (const render of [dmTurnShape, writerTurnShape]) {
    const text = render(language);
    const before = text.slice(0, text.indexOf("\n2."));
    assert.match(before, /ask_check\(actorRef/u);
    assert.doesNotMatch(before, /roll\(|<ledger>|finish_turn|inside the storeroom|Ты в кладовой/u);
    assert.doesNotMatch(text, /Рован|Rowan|money spend|hero paid|герой отдал/u);
    assert.match(text, /the price|цену/u);
    if (render === writerTurnShape) {
      assert.match(text, /Next turn the receipt confirms success|В следующем ходу квитанция подтверждает успех/u);
      assert.equal(text.match(/<ledger>/g).length, text.match(/<\/ledger>/g).length);
    }
  }
});

test("implicit and named P6 allow the first level on both pages and situational instructions follow actual schemas", async () => {
  const c = await loopCampaign({ language: "ru" });
  try {
    const source = (await c.f.one("select public.rpg_dossier($1,$2,'source','{}'::jsonb,null) r", [c.owner, c.cid])).r;
    const input = await c.input("Иду к штольне.");
    for (const instructions of ["ru", "en"]) for (const page of [{}, { dietPage: "P6" }, { dietPage: "P5" }]) {
      const dmOptions = { instructions, ...page };
      const built = buildDmLoopContext({ ...source, dmOptions }, input, { role: "writer" });
      const text = built.parts.howToDm;
      const names = built.diet.writerTools;
      const offered = toolsetOf(names).tools.map((t) => t.name);
      const line = text.split("\n").find((s) => /Your tools this turn|Твои инструменты на этом ходу/u.test(s));
      assert.ok(line);
      for (const name of WRITER_TOOLS) assert.equal(line.includes(name + " ("), offered.includes(name), name);
      assert.doesNotMatch(text, /You have two tools|У тебя два инструмента|There are no other tools|Других инструментов, кроме recall/u);
      const keeper = dietBookkeeperTools(source, dietOf(dmOptions), "Quiet.");
      const brief = bookkeeperRoleText(keeper ?? undefined);
      assert.doesNotMatch(brief, /^- (?:roll|ask_check):/mu);
      assert.equal(brief.includes("- dungeon:"), offered.includes("dungeon"));
      if (page.dietPage !== "P5") assert.ok(offered.includes("dungeon"), "can plan a level before one exists");
    }
  } finally { await c.f.db.close(); }
});

test("compact writer opt-in preserves fantasy, language and owner settings, and yields to specialist and simulation modes", async () => {
  assert.deepEqual(parseDmOptionsPatch({ dietWriter: "compact" }), { dietWriter: "compact" });
  assert.throws(() => parseDmOptionsPatch({ dietWriter: "unknown" }), /dietWriter/);
  const c = await loopCampaign({ language: "en" });
  try {
    const source = (await c.f.one("select public.rpg_dossier($1,$2,'source','{}'::jsonb,null) r", [c.owner, c.cid])).r;
    const input = await c.input("I ask the keeper about the rope.");
    const layer = (dmOptions, overrides = {}, role = "writer") =>
      buildDmLoopContext({ ...source, ...overrides, dmOptions }, input, { role }).system[0].text;
    const option = { dietWriter: "compact" };
    const trial = layer(option);
    assert.ok(trial.length < layer({}).length / 2);
    assert.match(trial, /Run a long campaign[\s\S]*At least once per full session[\s\S]*ask_check[\s\S]*<ledger>…<\/ledger>/u);
    assert.doesNotMatch(trial, /Shape of a turn/u);
    assert.match(layer(option, { snapshot: { ...source.snapshot, settings: { ...source.snapshot.settings, values: { ...source.snapshot.settings.values, language: "ru" } } } }), /Вслушайся в намерение игрока/u);
    for (const other of [{ company: true }, { dietPage: "P5" }, { dietLayer: "L2" }, { narration: "literary" }]) {
      assert.doesNotMatch(layer({ ...option, ...other }), /Run a long campaign/u);
    }
    assert.doesNotMatch(layer(option, { runtime: { ...source.runtime, encounters: [{ id: "fixture", title: "First encounter", status: "active" }] } }), /Run a long campaign/u);
    assert.equal(layer(option, {}, "dm"), layer({}, {}, "dm"));
    const pure = layer({ ...option, pureSimulation: true });
    assert.match(pure, /no plan and no secrets/u);
    assert.doesNotMatch(pure, /At least once per full session|Mystery and wonder|false trail/u);
    const literary = layer({ narration: "literary" });
    assert.ok(literary.includes(CHECK_TURN_LINES_EN) && literary.includes(GO_LINE_EN));
    const voice = { voiceSamples: "## quiet\nThe potter turned the bowl until the chipped rim faced her.\n---\n## talk · register: dialect\nThe glass is dry and the linen is folded.", voiceMode: "five" };
    assert.match(layer({}, voice), /The potter turned the bowl/u);
    assert.doesNotMatch(layer({}, voice), /the linen is folded/u);
    assert.doesNotMatch(layer({}, { ...voice, voiceMode: "off" }), /The potter turned the bowl/u);
    assert.doesNotMatch(layer({}, { ...voice, voiceLayerOff: true }), /The potter turned the bowl/u);
    const period = layer({ periodBritish: true }, voice);
    assert.ok(period.includes(dialectLine(true)) && period.includes("the linen is folded"));
  } finally { await c.f.db.close(); }
});
