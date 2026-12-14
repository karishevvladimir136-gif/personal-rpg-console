// MERGE_ROUND_2 Part 2: the owner's decisions of 12-08 13:00 and 14:4x, each pinned ($0; synthetic records on PGlite).
// The painter (decisions 11–12) is pinned in merge-round-2-painter.test.mjs, the dungeon in saves (13) in
// merge-round-2-dungeon-saves.test.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { loopCampaign } from "./dm-loop-fixture.mjs";

const finish = (extra = {}) => ({ name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false, ...extra } });

// ---- decision 1: the language — the lean layer (e) is layer 1's text; speech is out of the Character Model ----------

test("decision 1: the lean layer (e) stands in layer 1 in place of the register and voice blocks, EN byte for byte as measured, and RU", async () => {
  const { LEAN_LAYER_EN, LEAN_LAYER_RU, leanLayer } = await import("../src/lib/gameplay/dm-loop/lean-layer.ts");
  assert.equal(LEAN_LAYER_EN, readFileSync(new URL("../scripts/eval/fixtures/merge-round-1-variant-e.txt", import.meta.url), "utf8").trim(),
    "the English text is MERGE_ROUND_1's variant (e), word for word");
  assert.ok(LEAN_LAYER_EN.split(/\s+/u).length >= 50 && LEAN_LAYER_EN.split(/\s+/u).length <= 65, "about sixty words");
  assert.match(LEAN_LAYER_RU, /^Пиши простым, ясным русским языком/u);
  assert.match(LEAN_LAYER_RU, /«Слышишь\?»[\s\S]*Расчёты оставляй на карточке, а цены, сроки и расстояния сохраняй в речи\.$/u);
  // CHECK_TURN_1 Part 1 item 4: the measured words first, then the check-turn lines
  assert.ok(leanLayer("English", false).startsWith(`${LEAN_LAYER_EN} `));
  assert.ok(leanLayer("Russian", true).startsWith(`${LEAN_LAYER_RU} `));
  assert.match(leanLayer("Russian", false), /^Write in plain, clear Russian that anyone can follow/, "a Russian campaign on English instructions");
});

test("decision 1: the built prompt — layer 1 carries the lean layer and no register, voice, reminder, profiles or dialect line; the Character Model carries no speech", async () => {
  const { LEAN_LAYER_EN } = await import("../src/lib/gameplay/dm-loop/lean-layer.ts");
  const { narrationRegister, dialectLine } = await import("../src/lib/gameplay/dm-loop/narration-register.ts");
  const c = await loopCampaign({});
  try {
    const met = await c.turn("Bess comes with me.", [{ text: "Bess falls in beside you.", toolCalls: [
      { name: "upsert_character", arguments: { localKey: "bess", name: "Bess Coldwater", kind: "companion", party: true, present: true, description: "The canal warden." } },
      { name: "note_character", arguments: { actorRef: "bess", identity: { values: ["the lock keeps time"], wants: ["the coal found"], boundaries: [], loyalties: [], signatures: ["taps the lock beam"], observableVoice: "Few words." },
        current: { goal: "find the coal", stress: "settled" }, episodes: [{ meaning: "The hero asked her along.", cue: "the lock" }],
        speech: { register: "canal warden; clipped", sentenceLength: "short", tics: [], neverSays: [], address: [] } } }, finish()] }]);
    assert.equal(met.result.status, "committed", JSON.stringify(c.errors));
    const next = await c.turn("I look at the water.", [{ text: "Black water lies under the fog. Bess watches it with you.", toolCalls: [finish()] }]);
    const { buildDmLoopContext } = await import("../src/lib/gameplay/dm-loop/context.ts");
    const source = (await c.row(next.input.operationId)).source;
    const layer1 = (src) => buildDmLoopContext(src, next.input).system[0].text;
    const all = (src) => buildDmLoopContext(src, next.input).system.map((block) => block.text).join("\n\n");
    // the default: the lean layer, nothing of the older blocks
    assert.ok(layer1(source).includes(LEAN_LAYER_EN), "the lean layer is in layer 1");
    assert.doesNotMatch(all(source), /Narration register: plain|Voice\. People speak|Speech profiles of the people|Before a line: what does|Short lines, whole sentences: terse/);
    assert.ok(!all(source).includes(dialectLine(false)), "no dialect line");
    // the Character Model: Bess is modelled (her speech written by note_character) and her model carries no speech
    const models = all(source).slice(all(source).indexOf("Character Models"));
    assert.match(models, /Bess Coldwater \([^)]*in the scene\) — model:/, "Bess has a model in the scene");
    assert.doesNotMatch(models, /"speech"|canal warden; clipped|sentenceLength/u, "speech is out of the Character Model");
    // the rules around it stay (the threshold, the ruling, the roll, the records)
    assert.match(layer1(source), /Roll first, then tell what the roll found/);
    assert.match(layer1(source), /Feet through the known, a stop at the threshold/);
    // the owner's «literary» switch still turns the register
    const literary = layer1({ ...source, dmOptions: { ...(source.dmOptions ?? {}), narration: "literary" } });
    assert.ok(literary.includes(narrationRegister("literary", false)) && !literary.includes(LEAN_LAYER_EN), "literary: the literary register in its place");
    // the measurement's way back: the older layer with speech in the models
    const legacy = { ...source, promptVariant: { legacyVoiceLayer: true } };
    assert.match(layer1(legacy), /Narration register: plain/);
    assert.ok(!layer1(legacy).includes(LEAN_LAYER_EN));
    assert.match(all(legacy).slice(all(legacy).indexOf("Character Models")), /canal warden; clipped/u, "the older layer: speech in the model");
    // (e) as measured in MERGE_ROUND_1 (speech still in the models) stays reproducible for the table
    const e = all({ ...source, promptVariant: { registerAndVoice: LEAN_LAYER_EN, characterSpeechOff: false } });
    assert.ok(e.includes(LEAN_LAYER_EN) && /canal warden; clipped/u.test(e.slice(e.indexOf("Character Models"))));
  } finally { await c.f.db.close(); }
});

test("decision 1: a Russian campaign on Russian instructions reads the Russian lean layer", async () => {
  const { LEAN_LAYER_RU } = await import("../src/lib/gameplay/dm-loop/lean-layer.ts");
  const ru = await loopCampaign({ language: "ru", instructions: "ru" });
  try {
    const played = await ru.turn("Смотрю на воду.", [{ text: "Чёрная вода лежит под туманом.", toolCalls: [finish()] }]);
    const { buildDmLoopContext } = await import("../src/lib/gameplay/dm-loop/context.ts");
    const layer1 = buildDmLoopContext((await ru.row(played.input.operationId)).source, played.input).system[0].text;
    assert.ok(layer1.includes(LEAN_LAYER_RU), "the Russian lean layer");
    assert.doesNotMatch(layer1, /Регистр рассказа|Speech: neutral English/u);
  } finally { await ru.f.db.close(); }
});

// ---- decision 14: a place lights «named» on a unique short name (TOWN_SEED_1's (b) + (c)) ----------------------------

test("decision 14: the proof's three lines name «Gull Rock Lighthouse» — the full name, «Gull Rock» without the kind word, «the Rock» as the town's one Rock", async () => {
  const { narrationNamesPlace } = await import("../src/lib/gameplay/dm-loop/town-seed.ts");
  // TOWN_SEED_1's proof town: the settlement, the party's yard and the eight seeded places (docs/runs/town-seed-1/proof)
  const town = ["Ironmouth", "Number Four Yard", "Coal Exchange", "Gull Rock Lighthouse", "Ironmouth Lock", "Ironmouth Market Square",
    "Ironmouth Railway Viaduct", "Ironmouth Road", "St Cuthbert's Church", "The Anchor Inn"];
  const others = (name) => town.filter((row) => row !== name);
  const lines = [
    "Beyond the lock gates the river runs toward the estuary; the railway viaduct crosses the skyline upstream, and far out at the mouth the Gull Rock lighthouse is beginning to show its light.",
    "Out past the lock gates the tide is on the turn, and far down the estuary the lamp on Gull Rock flickers into life.",
    "The Rock's lit, so the tide's coming in.",
  ];
  for (const line of lines) {
    assert.equal(narrationNamesPlace(line, "Gull Rock Lighthouse", others("Gull Rock Lighthouse")), true, line);
    // nothing else of the town lights from these lines: «lock gates», «railway viaduct», «Ironmouth» are not unique names
    for (const name of town.slice(2).filter((row) => row !== "Gull Rock Lighthouse"))
      assert.equal(narrationNamesPlace(line, name, others(name)), false, `${name} ← ${line}`);
  }
  // (b) without (c): the words left after the kind word must be said as a name, so a common word lights nothing
  assert.equal(narrationNamesPlace("Coal barges wait in the basin; the coal dust is everywhere.", "Coal Exchange", others("Coal Exchange")), false);
  assert.equal(narrationNamesPlace("The clerk runs off toward the Exchange.", "Coal Exchange", others("Coal Exchange")), true, "a unique capitalised short form");
  // (c) only when unique: a second Rock in the town and «the Rock» names neither
  const rocks = [...town, "Rock Street"];
  assert.equal(narrationNamesPlace(lines[2], "Gull Rock Lighthouse", rocks.filter((row) => row !== "Gull Rock Lighthouse")), false);
  assert.equal(narrationNamesPlace(lines[2], "Rock Street", rocks.filter((row) => row !== "Rock Street")), false);
  // a word that starts a sentence is not taken for a name
  assert.equal(narrationNamesPlace("Rock and rain, all the way down.", "Gull Rock Lighthouse", others("Gull Rock Lighthouse")), false);
  // the strict rule still holds as before
  assert.equal(narrationNamesPlace("You walk past the lighthouse.", "The Lighthouse"), true);
  assert.equal(narrationNamesPlace("The rain comes on the wind.", "The Iron Bridge"), false);
  assert.equal(narrationNamesPlace("За мостом начинается Угольный рынок.", "Угольный рынок"), true);
  assert.equal(narrationNamesPlace("Баржи ждут у Угольного.", "Угольный рынок", ["Железный мост"]), true, "RU: the kind word dropped, said as a name");
});

// ---- decision 16: the viaduct kind takes the rail crossing's lot (TOWN_SEED_1's small fix) ----------------------------

test("decision 16: a viaduct stands on the rail's crossing over the river — as its own kind, or as the «bridge» the proof's seed called it", async () => {
  const { planTown, planJoined, tileAt, TILE } = await import("../src/lib/live2d/engine/town-plan.ts");
  const { kindFromName, PLACE_KINDS } = await import("../src/lib/gameplay/dm-loop/town-detail.ts");
  assert.ok(PLACE_KINDS.includes("viaduct"), "the seed may name the kind");
  assert.equal(kindFromName("Ironmouth Railway Viaduct"), "viaduct");
  assert.equal(kindFromName("Железнодорожный виадук"), "viaduct");
  assert.equal(kindFromName("The Iron Bridge"), "bridge");
  const middle = (lot) => ({ x: lot.rect.x + Math.floor((lot.rect.w - 1) / 2), y: lot.rect.y + Math.floor((lot.rect.h - 1) / 2) });
  for (const kind of ["bridge", "viaduct"]) {
    // the proof town (TOWN_SEED_1 Part 4): the seed called «Ironmouth Railway Viaduct» a bridge
    const plan = planTown({ seed: `viaduct-${kind}`, theme: "river_port", size: "medium",
      districts: [{ key: "q", name: "The Quays", side: "riverside" }, { key: "y", name: "Yard Row", side: "west" }, { key: "m", name: "Market Ward", side: "centre" }, { key: "h", name: "Chapel Hill", side: "uphill" }],
      places: [{ id: "yard", name: "Number Four Yard", kind: "yard", district: "y", near: null }, { id: "ex", name: "Coal Exchange", kind: "market", district: "m", near: null },
        { id: "rock", name: "Gull Rock Lighthouse", kind: "lighthouse", district: "q", near: null }, { id: "via", name: "Ironmouth Railway Viaduct", kind, district: "h", near: null },
        { id: "br", name: "The Iron Bridge", kind: "bridge", district: "m", near: null }, { id: "inn", name: "The Anchor Inn", kind: "inn", district: "m", near: null },
        { id: "road", name: "Ironmouth Road", kind: "road", district: "h", near: null }] });
    const lot = (id) => plan.lots.find((row) => row.placeId === id);
    const at = middle(lot("via"));
    assert.equal(tileAt(plan, at.x, at.y), TILE.viaduct, `${kind}: the viaduct's stop is on the viaduct, not at a road's end`);
    const bridge = middle(lot("br"));
    assert.equal(tileAt(plan, bridge.x, bridge.y), TILE.bridge, `${kind}: the road bridge keeps the bridge`);
    assert.deepEqual(planJoined(plan), { ok: true, cut: [] }, `${kind}: every door still reaches the square`);
  }
});

// ---- decision 7: names in prose link by any word of the name — the face chip's matcher ------------------------------

test("decision 7: a person's name links by any word that tells them apart («Ilsa» → «Landlady Ilsa», «Doyle» → «Sergeant Doyle», «Кожевника» → «Марта Кожевник»), the face chip's rule", async () => {
  const { linkNames, personNamePattern } = await import("../src/lib/ui/link-names.ts");
  const { speakerOf } = await import("../src/components/play-surface/ribbon-model.ts");
  const people = [{ kind: "entity", id: "ilsa", name: "Landlady Ilsa" }, { kind: "entity", id: "doyle", name: "Sergeant Doyle" },
    { kind: "entity", id: "marta", name: "Марта Кожевник" }];
  const things = [...people, { kind: "location", id: "bell", name: "The Drowned Bell" }];
  const links = (text) => linkNames(text, things).filter((row) => row.link).map((row) => [row.text, row.link.id]);
  // the three cases of WIZARD_POLISH_1's report (its «Needs the owner» 6 and the face chip's rule, Part 3)
  assert.deepEqual(links("Ilsa slides a cup across the bar."), [["Ilsa", "ilsa"]], "«Ilsa» alone links «Landlady Ilsa»");
  assert.deepEqual(links("Doyle taps the crate with his boot."), [["Doyle", "doyle"]], "the word past the title");
  assert.deepEqual(links("Ты показываешь печать Кожевника."), [["Кожевника", "marta"]], "a surname, declined");
  // the whole name still links whole; the first mention is the one linked
  assert.deepEqual(links("Landlady Ilsa nods. Later Ilsa laughs."), [["Landlady Ilsa", "ilsa"]]);
  // the same matcher as the face chip: the chip finds the same person by the same word
  for (const [line, id] of [["Ilsa slides a cup across. «Barges are late.»", "ilsa"], ["Doyle taps the crate. «Not a railwayman's knot.»", "doyle"],
    ["— Не сходится, — говорит Кожевник.", "marta"]]) {
    assert.equal(speakerOf(line, "", people)?.id, id, line);
    assert.ok(personNamePattern(people.find((row) => row.id === id).name).test(line), line);
  }
  // a place still links by its own first words, not by any word («the bell» is not the inn)
  assert.deepEqual(links("A bell rings somewhere."), []);
  assert.deepEqual(links("The Drowned Bell is quiet."), [["Drowned Bell", "bell"]]);
  // a word two people's names share links neither by that word alone
  const venns = [{ kind: "entity", id: "a", name: "Ilsa Venn" }, { kind: "entity", id: "b", name: "Joren Venn" }];
  assert.deepEqual(linkNames("Venn waits by the door.", venns).filter((row) => row.link), []);
  assert.deepEqual(linkNames("Joren waits by the door.", venns).filter((row) => row.link).map((row) => row.link.id), ["b"]);
});

// ---- decision 3: a sound with a direction is on the list and the map, drawn as heard --------------------------------

test("decision 3: «kind: sound» in the DM's schema and layer 1; on the place from above a sound is heard — its arc turned the way it comes from, no body, «heard» on hover", async () => {
  const { parseInSight, sightLine, SIGHT_KINDS } = await import("../src/lib/gameplay/things-in-sight.ts");
  const { withThingsInSight, compassToward, COMPASS_DEGREES } = await import("../src/lib/live2d-gl/sight-things.ts");
  assert.ok(SIGHT_KINDS.includes("sound"));
  const { things, dropped } = parseInSight([{ name: "a bell tolling", kind: "sound", bearing: "ne 300" }, { name: "a cart", kind: "cart", bearing: "e 10" },
    { name: "a shout from below", kind: "sound", bearing: "cell 3,1" }]);
  assert.deepEqual(dropped, []);
  assert.equal(sightLine(things[0]), "a bell tolling (sound, ne 300 ft)");
  // the DM's schema and layer 1, EN and RU
  const { dmLoopTools } = await import("../src/lib/gameplay/dm-loop/tools.ts");
  const finishTool = dmLoopTools.find((row) => row.name === "finish_turn");
  const field = finishTool.inputSchema?.properties?.inSight ?? finishTool.parameters?.properties?.inSight ?? finishTool.input_schema?.properties?.inSight;
  assert.ok(field.items.properties.kind.enum.includes("sound"));
  assert.match(field.description, /kind «sound»/u);
  const { THINGS_IN_SIGHT } = await import("../src/lib/gameplay/dm-loop/roles.ts");
  const { THINGS_IN_SIGHT_RU } = await import("../src/lib/gameplay/dm-loop/roles-ru.ts");
  assert.match(THINGS_IN_SIGHT, /a sound heard from a direction \(kind sound: drawn as heard, not seen\)/u);
  assert.match(THINGS_IN_SIGHT_RU, /звук, услышанный с какой-то стороны \(kind sound/u);
  // the place from above: the hero at (5, 8) of a 12 × 10 grid
  const place = { key: "p", state: { grid: { cols: 12, rows: 10 }, theme: { difficult: "rubble" }, features: [] }, tokens: [{ x: 5, y: 8, hero: true, side: "party" }] };
  const shown = withThingsInSight(place, things).things;
  const [bell, cart, shout] = shown;
  assert.equal(bell.heard, "ne", "a sound keeps the way it comes from");
  assert.deepEqual(bell.beyond, { direction: "ne", feet: 300 }, "past the grid it stands on the edge, with the distance, as a seen thing does");
  assert.equal(cart.heard, null, "a seen thing is not heard");
  assert.equal(shout.heard, compassToward({ x: 5, y: 8 }, { x: 3, y: 1 }), "a sound on a cell: the way from the hero to it");
  assert.equal(compassToward({ x: 5, y: 8 }, { x: 5, y: 1 }), "n");
  assert.equal(compassToward({ x: 5, y: 8 }, { x: 9, y: 8 }), "e");
  assert.equal(compassToward({ x: 5, y: 8 }, { x: 1, y: 9 }), "w");
  assert.deepEqual([COMPASS_DEGREES.e, COMPASS_DEGREES.s, COMPASS_DEGREES.n, COMPASS_DEGREES.ne], [0, 90, 270, 315]);
  // the mark: a sound glyph (open arcs, no body), turned; no box or fill; the hover says «heard»
  const glyph = readFileSync(new URL("../src/components/live2d/engine/sight-glyph.tsx", import.meta.url), "utf8");
  assert.match(glyph, /case "sound": return <svg \{\.\.\.common\} style=\{\{ transform: `rotate\(\$\{turn\}deg\)` \}\}/u);
  const sound = glyph.split('case "sound":')[1].split("case ")[0];
  assert.doesNotMatch(sound, /fillOpacity/u, "no filled body: only a point and three open arcs");
  const css = readFileSync(new URL("../src/components/live2d/engine/gl-battle-map.module.css", import.meta.url), "utf8");
  assert.match(css, /\.sight\[data-kind="sound"\] \{ border: none; background: none; box-shadow: none;/u);
  const map = readFileSync(new URL("../src/components/live2d/engine/gl-battle-map.tsx", import.meta.url), "utf8");
  assert.match(map, /turn=\{row\.heard \? COMPASS_DEGREES\[row\.heard\] : 0\}/u);
  assert.match(map, /sight\.heard \? `\$\{sight\.name\} · \$\{state\.language === "ru" \? "слышно" : "heard"\}`/u);
});
