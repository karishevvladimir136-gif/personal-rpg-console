// MERGE_PLAY_2 step 3 and amendment 10 (the DM worker): the player's notes from DM_LAYER_2's run (the hour, the change
// list without noise, journal lines with the fact, out of game only when the prose did not carry it, the difficulty
// ladder, the length reminder) and what TWO_HANDS_1 asked of the DM loop (places named as known, who is present, one
// hidden-layer prep in flight, a thing's state → a new sheet revision, the sheet writer's rough places and people, the
// region prep when a map needs it), plus the wizard's «Loading Worlds…» race. Synthetic records only; no network.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { foldChanges, hourWords, worldClock } from "../src/lib/ui/campaign-view.ts";
import { DIFFICULTY_LADDER, DIFFICULTY_RULE, DIFFICULTY_WORDS, LADDER_NUMBERS, LADDER_TEXT } from "../src/lib/gameplay/dm-loop/difficulty.ts";
import { DIFFICULTY_LADDER as EXECUTE_LADDER, questFact } from "../src/lib/gameplay/dm-loop/execute.ts";
import { BOOKKEEPER_ROLE, DM_ROLE, MAP_RECORDS, MAP_RECORDS_RU, MERGE_PLAY_2_RULES, MERGE_PLAY_2_RULES_RU, PLAYERS_RULES, PLAYERS_RULES_RU, WRITER_ROLE, dmRoleText, toolFieldSheet, writerRoleText } from "../src/lib/gameplay/dm-loop/roles.ts";
import { dmLoopTools } from "../src/lib/gameplay/dm-loop/tools.ts";
import { chip, newFact } from "../src/lib/gameplay/dm-loop/receipt-text.ts";
import { dropRestatedRollAside } from "../src/lib/gameplay/dm-loop/presentation.ts";
import { featureForThing, linkSheetPeople, placeThingChanges, sheetWithThings } from "../src/lib/gameplay/dm-loop/place-things.ts";
import { prepProcessState } from "../src/lib/gameplay/dm-loop/prep-slots.ts";
import { sheetLayout } from "../src/lib/live2d/engine/lifecycle.ts";
import { parseSceneSheet, parseSheetPlace } from "../src/lib/live2d/contracts.ts";
import { sheetRequest } from "../src/lib/live2d/scene.ts";
import { worldListView } from "../src/components/bootstrap/world-list.ts";
import { loopCampaign } from "./dm-loop-fixture.mjs";

const src = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const h = (day, hour, minute = 0) => (day - 1) * 1440 + hour * 60 + minute;
const roles = { DM_ROLE, WRITER_ROLE, "DM Russian": dmRoleText(true), "writer Russian": writerRoleText(true) };

// ---- 1. the hour ----------------------------------------------------------------------------------------------------

test("a1: the status line carries the hour, coarse — never minutes; «by the light» where the setting has no clocks", () => {
  assert.equal(worldClock(h(2, 7, 10), "en", [], { hour: true }), "Day 2 · morning, about 7");
  assert.equal(worldClock(h(2, 6, 40), "en", [], { hour: true }), "Day 2 · morning, about 7", "the nearest hour");
  assert.equal(worldClock(h(1, 19, 20), "en", [], { hour: true }), "Day 1 · evening, about 7");
  assert.equal(worldClock(h(1, 11, 45), "en", [], { hour: true }), "Day 1 · midday, about noon");
  assert.equal(worldClock(h(1, 23, 50), "en", [], { hour: true }), "Day 1 · night, about midnight");
  assert.equal(worldClock(h(2, 7), "en", [], { hour: "light" }), "Day 2 · morning, by the light, about 7");
  assert.equal(worldClock(h(2, 7), "ru", [], { hour: true }), "День 2 · утро, около 7");
  assert.equal(worldClock(h(1, 12, 10), "ru", [], { hour: true }), "День 1 · полдень, около полудня");
  assert.equal(hourWords(h(1, 15), "ru", true), "по свету — около 3");
  assert.equal(worldClock(h(2, 7), "en"), "Day 2 · morning", "without the option the older line stands (polish group 6)");
  assert.equal(worldClock(null, "en", [], { hour: true }), null);
  for (const text of [worldClock(h(3, 14, 37), "en", [], { hour: true }), worldClock(h(3, 14, 37), "ru", [], { hour: true })])
    assert.doesNotMatch(text, /\d:\d\d|37/, "no ticking clock: never the minutes");
  assert.match(src("src/components/registry/shell.tsx"), /worldClock\(minutes, lang, longRests \? longRests\.split\(","\)\.map\(Number\) : \[\], \{ hour: true \}\)/);
  assert.match(src("src/components/registry/party-screen.tsx"), /worldClock\(play\?\.worldMinutes, c\.language, play\?\.restRecords, \{ hour: true \}\)/);
  for (const [name, text] of Object.entries(roles))
    assert.match(text, name.endsWith("Russian") ? /по свету \(«по свету — около семи»\)\. Около часа, никогда минуты/ : /by the light \(«by the light, about seven»\)\. About the hour, never minutes/, name);
});

// ---- 2. the change list without noise -------------------------------------------------------------------------------

test("a2: the turn's change list is netted per thing — a thing got and given up the same turn leaves it, a repeat is counted", () => {
  const rows = (...summaries) => summaries.map((summary, index) => ({ name: "item", ok: true, summary, index }));
  assert.deepEqual(foldChanges(rows("Gained: Dagger", "Gained: Dagger", "Lost: Dagger ×2 — wedged in the door")).map((row) => row.summary), [],
    "«+ Dagger; + Dagger; − Dagger ×2» is no change");
  assert.deepEqual(foldChanges(rows("Получено: Кинжал", "Отдано: Кинжал → Марта", "−2 bits")).map((row) => row.summary), ["−2 bits"]);
  assert.deepEqual(foldChanges(rows("Gained: Arrow", "Gained: Arrow", "Time passes: 10 minutes")).map((row) => row.summary), ["Gained: Arrow (×2)", "Time passes: 10 minutes"]);
  assert.deepEqual(foldChanges(rows("Gained: Rope", "Used: Torch, 2 left")).map((row) => row.summary), ["Gained: Rope", "Used: Torch, 2 left"], "unrelated lines stay in order");
  assert.match(src("src/components/registry/turn-aftermath.tsx"), /const changes = foldChanges\(orderChanges\(liveChanges\(view\)\)\.filter\(\(change\) => change\.name !== "roll"\)\);/);
  assert.equal(chip.itemHere("en", "Redrawn delivery receipt", 1), "Here: Redrawn delivery receipt", "a pile here is not «In the camp»");
  assert.equal(chip.itemCount("en", "Corin", true, "Dagger", 1, 2), "Dagger: 1 → 2");
});

test("a2, a3, a8, a10 on a played turn: other people's exchanges make no line, a held thing is never «Gained», set-aside and empty changes are silent, the journal line says the fact, the people in focus are present, a thing's state rides to the sheet", async () => {
  const c = await loopCampaign();
  try {
    const place = (await c.state()).publicState.current_location_id;
    // Turn 1: the hero's dagger, two strangers, a lead.
    const first = await c.turn("I look around the yard.", [
      { text: "Lusk counts eels into Marta's basket; Corin's dagger is at his belt.", toolCalls: [
        { name: "item", arguments: { action: "create", localKey: "dagger", name: "Dagger", category: "weapon", quantity: 1, ownerRef: c.hero } },
        { name: "upsert_character", arguments: { localKey: "lusk", name: "Lusk", kind: "npc", description: "A tallyman.", present: false } },
        { name: "upsert_character", arguments: { localKey: "marta", name: "Marta", kind: "npc", description: "A fishwife.", present: false } },
        { name: "item", arguments: { action: "create", localKey: "eel", name: "Live eel", category: "consumable", quantity: 2, ownerRef: "lusk" } },
        { name: "item", arguments: { action: "transfer", itemRef: "eel", quantity: 1, ownerRef: "marta" } },
        { name: "quest", arguments: { action: "create", localKey: "anwen", kind: "thread", title: "Anwen on the list", description: "Anwen is on the Saltreach list." } },
        { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: ["lusk"], playerMoment: false } },
      ] },
    ]);
    assert.equal(first.result.status, "committed", JSON.stringify(c.errors));
    const one = (await c.row(first.input.operationId)).checkpoint.dmLoop.receipts;
    const line = (index) => one[index].result.player ?? null;
    assert.equal(line(0), "Gained: Dagger");
    assert.equal(line(3), null, "«Lusk now has: Live eel» is not the hero's change");
    assert.equal(line(4), null, "«Lusk → Marta: Live eel» is not the hero's change");
    const lusk = one[1].result.value.id, marta = one[2].result.value.id;
    let present = (await c.state()).runtime.configuration.presentEntityIds;
    assert.ok(!present.includes(lusk), "a person this turn marked away (present false) stays away, focus or not");
    assert.equal(one.at(-1).result.value.markedPresent, undefined);

    // Turn 2: the same dagger again, a split, a modify with nothing to read and one with a reason, the lead's new fact,
    // a broken barrel in the yard; Lusk in focus.
    const events = [];
    const dagger = one[0].result.value.id, thread = one[5].result.value.id;
    const second = await c.turn("I wedge the door with my dagger.", [
      { text: "The barrel splits under the cart; the new moon is six nights off.", toolCalls: [
        { name: "item", arguments: { action: "create", name: "Dagger", category: "weapon", quantity: 1, ownerRef: c.hero } },
        { name: "item", arguments: { action: "split", itemRef: dagger, quantity: 1, localKey: "wedge" } },
        { name: "item", arguments: { action: "modify", itemRef: "wedge", description: "A plain dagger." } },
        { name: "item", arguments: { action: "modify", itemRef: "wedge", description: "Point-first under the door.", reason: "a wedge for the night" } },
        { name: "quest", arguments: { action: "update", questRef: thread, description: "Anwen is on the Saltreach list. The new moon is six nights off, five at worst." } },
        { name: "upsert_place", arguments: { ref: place, things: [{ name: "the barrel by the cart", state: "broken" }] } },
        { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [lusk], playerMoment: false } },
      ] },
    ], { deps: { afterCommit: async (event) => { events.push(event); } } });
    assert.equal(second.result.status, "committed", JSON.stringify(c.errors));
    const two = (await c.row(second.input.operationId)).checkpoint.dmLoop.receipts;
    assert.ok(two.every((row) => row.result.ok), JSON.stringify(two.filter((row) => !row.result.ok).map((row) => row.result)));
    assert.equal(two[0].result.player, "Dagger: 1 → 2", "a thing the hero already held is never «Gained»");
    assert.match(two[0].result.summary, /already had 1 × Dagger/, "the DM is told it may be the same thing");
    assert.equal(two[1].result.player, null, "setting aside is bookkeeping");
    assert.equal(two[2].result.player, null, "«Changed: Dagger» with nothing the player can read is silent");
    assert.equal(two[3].result.player, "Changed: Dagger (a wedge for the night)");
    assert.equal(two[4].result.player, "Journal: “Anwen on the list” — The new moon is six nights off, five at worst.");
    assert.deepEqual(two[5].result.value.things, [{ name: "the barrel by the cart", state: "broken" }]);
    assert.deepEqual(events.at(-1)?.thingChanges, [{ locationId: place, things: [{ name: "the barrel by the cart", state: "broken" }] }],
      "after the commit the place's sheet is asked for a new revision (live2d/server/thing-schedule.ts)");
    present = (await c.state()).runtime.configuration.presentEntityIds;
    assert.ok(present.includes(lusk), "the person in focus is on the spot: present, so the map can offer «talk»");
    assert.ok(!present.includes(marta), "a person not in focus stays where the records put her");
    assert.deepEqual(two.at(-1).result.value.markedPresent, ["Lusk"]);
  } finally { await c.f.db.close(); }
});

// ---- 3. journal lines ------------------------------------------------------------------------------------------------

test("a3: a journal update names its new fact — the new sentences, a step done, a new title; «updated» only when nothing reads", () => {
  assert.equal(newFact("Anwen is on the list.", "Anwen is on the list. Hale had a green-wax letter a day early."), "Hale had a green-wax letter a day early.");
  assert.equal(newFact("Same text.", "Same text."), "");
  const quest = { title: "The valve", description: "Find the valve.", detail: { steps: [{ text: "Reach the pump house", done: false }] } };
  assert.equal(questFact("en", quest, { detail: { steps: [{ text: "Reach the pump house", done: true }, { text: "Open the valve", done: false }] } }), "done: Reach the pump house; next: Open the valve");
  assert.equal(questFact("ru", quest, { title: "Клапан" }), "теперь «Клапан»");
  assert.equal(chip.questUpdated("ru", "thread", "Анвен", "до новолуния шесть ночей"), "Журнал: «Анвен» — до новолуния шесть ночей");
  assert.equal(chip.questUpdated("en", "thread", "Anwen"), "Journal: “Anwen” updated");
  for (const text of [DM_ROLE, BOOKKEEPER_ROLE]) assert.match(text, /A journal update \(quest update\) writes the new fact into its description/);
  assert.match(dmRoleText(true), /Обновление журнала \(quest update\) вписывает в description новый факт/);
});

// ---- 4. out of game only when the prose did not carry it --------------------------------------------------------------

test("a4: a closing aside that restates a told roll is dropped; any other aside stays; the rule is in every role", () => {
  const story = "Hale turns the lamp down. Whatever was in her face is gone before Corin can read it.";
  assert.equal(dropRestatedRollAside(`${story}\n (Out of game: the natural 1 was in the paragraph about the lamp. Here it is said plainly.)`), story);
  assert.equal(dropRestatedRollAside(`${story}\n\n(Вне игры: провал на единице был в абзаце про лампу; сказано прямо.)`), story);
  const reroll = `${story}\n\n(Out of game: the check failed; you have one reroll left if you want it.)`;
  assert.equal(dropRestatedRollAside(reroll), reroll, "an offer is not a restatement");
  const middle = `(Out of game: the natural 1, said plainly.)\n\n${story}`;
  assert.equal(dropRestatedRollAside(middle), middle, "only the closing aside: the chips' places in the text stay true");
  assert.equal(dropRestatedRollAside("(Out of game: the failure, said plainly.)"), "(Out of game: the failure, said plainly.)", "never the whole narration");
  assert.match(src("src/lib/gameplay/dm-loop/loop.ts"), /let narration = dropRestatedRollAside\(stripToolMarkup\(loop\.text\)\.trim\(\)\);/);
  assert.match(src("src/lib/gameplay/dm-loop/two-pass/runtime.ts"), /let narration = dropRestatedRollAside\(loop\.text\.trim\(\)\);/);
  for (const [name, text] of Object.entries(roles))
    assert.match(text, name.endsWith("Russian") ? /Исход броска рассказан один раз, в истории, и никогда ещё раз в скобках[\s\S]*не поправляй того, чего игрок не говорил/
      : /A roll's outcome is told once, in the story, never again in brackets[\s\S]*never correct what the player did not say/, name);
});

// ---- 5. the difficulty ladder ---------------------------------------------------------------------------------------

test("a5: the difficulty words and numbers are one table, read by the server, the roll tool and every role; a person against it is hard at least", () => {
  assert.equal(EXECUTE_LADDER, DIFFICULTY_LADDER, "the server's roll reads the same table");
  assert.deepEqual(DIFFICULTY_WORDS, Object.keys(DIFFICULTY_LADDER));
  assert.equal(LADDER_TEXT, Object.entries(DIFFICULTY_LADDER).map(([word, dc]) => `${word} ${dc}`).join(", "));
  assert.equal(LADDER_TEXT, "easy 8, normal 10, hard 13, very_hard 16, nearly_impossible 19");
  assert.equal(LADDER_NUMBERS, "8 / 10 / 13 / 16 / 19");
  const roll = dmLoopTools.find((tool) => tool.name === "roll");
  assert.ok(roll.description.includes(`Difficulty: ${LADDER_TEXT}`));
  assert.deepEqual(roll.parameters.properties.difficulty.enum, DIFFICULTY_WORDS);
  assert.ok(roll.parameters.properties.difficulty.description.includes(LADDER_NUMBERS));
  assert.match(DIFFICULTY_RULE.en, /very easy — no roll at all; easy 8, normal 10, hard 13, very_hard 16, nearly_impossible 19\. A check with a person who can notice or answer the attempt — the man under the floor[\s\S]*is hard at least/);
  assert.match(DIFFICULTY_RULE.ru, /очень легко — без броска вовсе; easy 8, normal 10, hard 13, very_hard 16, nearly_impossible 19\. Проверка, которую может заметить или встретить человек[\s\S]*не ниже hard/);
  for (const [name, text] of Object.entries(roles)) {
    assert.ok(text.includes(LADDER_TEXT), `${name}: the ladder from the table`);
    assert.ok(text.includes(name.endsWith("Russian") ? DIFFICULTY_RULE.ru : DIFFICULTY_RULE.en), `${name}: the rule`);
  }
});

// ---- 6. the length reminder ------------------------------------------------------------------------------------------

test("a6: the length reminder closes the players' rules of both roles in both languages", () => {
  assert.ok(PLAYERS_RULES.endsWith(MERGE_PLAY_2_RULES) && PLAYERS_RULES_RU.endsWith(MERGE_PLAY_2_RULES_RU));
  for (const [name, text] of Object.entries(roles))
    assert.match(text, name.endsWith("Russian") ? /К новому\. Не пересказывай заново то, что герой только что сделал или сказал/ : /Get to what is new\. Do not re-describe what the hero just did or said/, name);
  assert.doesNotMatch(MERGE_PLAY_2_RULES, /soften the|go easy|hurry the player|shorten the player's day/i, "the keep-list's guard still holds");
});

// ---- 7, 8, 10: what the map reads from the records --------------------------------------------------------------------

test("a7, a8, a10: the single DM and the bookkeeper record named places as known, who is on the spot, a thing's state; the writer's ledger names them", () => {
  for (const text of [DM_ROLE, BOOKKEEPER_ROLE]) assert.ok(text.includes(MAP_RECORDS));
  assert.ok(dmRoleText(true).includes(MAP_RECORDS_RU));
  assert.match(MAP_RECORDS, /A place the scene names that the hero could walk to[\s\S]*upsert_place \(status known; rumored only for a place merely heard of\)[\s\S]*not only when the party arrives/);
  assert.match(MAP_RECORDS, /marked present \(upsert_character present true; present false when they leave\)/);
  assert.match(MAP_RECORDS, /upsert_place things \[\{name, state\}\]/);
  assert.match(WRITER_ROLE, /places — entered, seen or learned of \(every place the scene names that the hero could go to\), with where they are; a thing of a place that changed/);
  assert.match(WRITER_ROLE, /people — met or changed this turn: [^;]*; who is on the spot with the hero now, and who left;/);
  assert.match(writerRoleText(true), /места — куда вошли, что увидели или о чём узнали \(каждое место, которое назвала сцена и куда герой мог бы пойти\)/);
  assert.match(writerRoleText(true), /кто сейчас здесь, рядом с героем, и кто ушёл;/);
  assert.match(toolFieldSheet(), /- upsert_place: [^\n]*things/);
  const place = dmLoopTools.find((tool) => tool.name === "upsert_place");
  assert.deepEqual(place.parameters.properties.things.items.properties.state.enum, ["open", "closed", "lit", "unlit", "burning", "broken"]);
});

test("a10: a thing in words finds its feature; the sheet's new revision carries the state; the owner's state and an unknown thing stay", () => {
  const sheet = { summary: "A yard.", light: "", timeOfDay: null, weather: null, never: [], people: [], features: [
    { key: "barrel-cart", label: "Бочка у телеги", kind: "object", description: "", mustShow: false, targetLocationId: null },
    { key: "gate", label: "Ворота", kind: "exit", description: "", mustShow: true, targetLocationId: null, state: "open" },
    { key: "hay-cart", label: "Telega with hay", kind: "feature", description: "", mustShow: false, targetLocationId: null },
  ] };
  assert.equal(featureForThing(sheet.features, "бочку у телеги")?.key, "barrel-cart", "a Russian ending still matches by its stem");
  const next = sheetWithThings(sheet, [{ name: "бочка", state: "broken" }, { name: "ворота", state: "closed" }, { name: "колодец", state: "broken" }]);
  assert.deepEqual(next.features.map((row) => [row.key, row.state ?? null]), [["barrel-cart", "broken"], ["gate", "closed"], ["hay-cart", null]]);
  assert.equal(sheetWithThings(sheet, [{ name: "ворота", state: "open" }]), null, "no change, no revision");
  assert.equal(sheetWithThings({ ...sheet, ownerSet: { state: ["gate"] } }, [{ name: "ворота", state: "closed" }]), null, "the owner's state is the higher authority");
  const receipts = [
    { call: { name: "upsert_place" }, result: { ok: true, value: { id: "p1", things: [{ name: "barrel", state: "burning" }] } } },
    { call: { name: "upsert_place" }, result: { ok: true, value: { id: "p1", things: [{ name: "Barrel", state: "broken" }] } } },
    { call: { name: "upsert_place" }, result: { ok: false, reason: "x" } },
    { call: { name: "upsert_place" }, result: { ok: true, value: { id: "p2" } } },
  ];
  assert.deepEqual(placeThingChanges(receipts), [{ locationId: "p1", things: [{ name: "Barrel", state: "broken" }] }], "the later call on a thing wins");
  const schedule = src("src/lib/server/gameplay-service.ts");
  assert.match(schedule, /if \(thingChanges\?\.length\) scheduleThingStates\(campaignId, thingChanges\);/);
  assert.match(src("src/lib/live2d/server/scenes.ts"), /saveScene\(ctx, \{ locationId: change\.locationId, sheet: next, source: "model", expectedRevision: scene\.revision \}\)/,
    "a model revision: the store keeps the painting and sets `draft`, which the lifecycle reads as `changed`");
});

// ---- 9. one hidden-layer prep in flight -------------------------------------------------------------------------------

test("a9: the prep's slot and memory are one per server process, whatever copy of the module a route bundle loaded", async () => {
  const copy = await import("../src/lib/gameplay/dm-loop/prep-slots.ts?route=place");
  const other = await import("../src/lib/gameplay/dm-loop/prep-slots.ts?route=play");
  assert.notEqual(copy, other, "two module copies, as two route bundles have");
  assert.equal(copy.prepProcessState(), other.prepProcessState());
  assert.equal(copy.prepProcessState(), prepProcessState());
  let release;
  const job = copy.prepProcessState().running.take("campaign-a", () => new Promise((resolve) => { release = resolve; }));
  assert.equal(other.prepProcessState().running.has("campaign-a"), true, "the second read sees the first prep running");
  release();
  await job;
  assert.equal(other.prepProcessState().running.has("campaign-a"), false);
  const prep = src("src/lib/server/hidden-layer-prep.ts");
  assert.match(prep, /const \{ running, failedAt, known, waited, arcRunning \} = prepProcessState\(\);/);
  assert.doesNotMatch(prep, /const running = createPrepSlots\(\)|const arcRunning = new Set/);
});

// ---- 11. the sheet writer's rough places and people -------------------------------------------------------------------

test("a11: the sheet writer gives each thing a rough place and an explicit people list; the first layout uses the place; a named person present is tied to the record", () => {
  const request = sheetRequest({ place: { id: "p", name: "The yard", description: "" }, exits: [], present: [], passages: [], timeOfDay: null, language: "en" });
  assert.match(request.system, /"place":"<left\|middle\|right>, <back\|middle\|front>"/);
  assert.match(request.system, /place: where each thing stands in the picture, roughly — across \(left, middle or right\), then depth \(back, middle or front\)/);
  assert.match(request.system, /"people": \[\] when no named person is here — never leave the list out/);
  assert.deepEqual(parseSheetPlace("left, back"), { across: "left", depth: "back" });
  assert.deepEqual(parseSheetPlace({ across: "right", depth: "front" }), { across: "right", depth: "front" });
  assert.equal(parseSheetPlace("upstairs"), null);
  const feature = (key, kind, place) => ({ key, label: key, kind, description: "", mustShow: false, targetLocationId: null, ...(place ? { place } : {}) });
  const parsed = parseSceneSheet({ summary: "s", light: "", never: [], people: [], features: [feature("well", "feature", "middle, front"), feature("door", "exit")] });
  assert.deepEqual(parsed.features[0].place, { across: "middle", depth: "front" });
  assert.equal("place" in parsed.features[1], false, "an older sheet reads as before");
  const layout = sheetLayout({ people: [], features: [
    feature("well", "feature", { across: "left", depth: "front" }), feature("cart", "feature", { across: "left", depth: "front" }),
    feature("gate", "exit", { across: "right", depth: "middle" }), feature("door", "entrance"), feature("crate", "object"),
  ] });
  assert.deepEqual(layout.well, { x: 0.12, y: 0.8 });
  assert.deepEqual(layout.cart, { x: 0.24, y: 0.8 }, "two things in one rough place stand side by side");
  assert.deepEqual(layout.gate, { x: 0.96, y: 0.55 }, "a way out on its edge");
  assert.deepEqual(layout.door, { x: 0.5, y: 0.3 }, "an unplaced way takes the first edge, as before");
  assert.deepEqual(layout.crate, { x: 0.5, y: 0.62 });
  const linked = linkSheetPeople({ people: [{ name: "Hobb Fenner", entityId: null, at: "door" }, { name: "Hobb", entityId: null, at: null }, { name: "A stranger", entityId: null, at: null }] },
    [{ id: "e1", name: "Hobb Fenner", kind: "npc" }, { id: "e2", name: "Mira", kind: "npc" }]);
  assert.deepEqual(linked.sheet.people.map((row) => row.entityId), ["e1", "e1", null]);
  assert.equal(linked.unlinked, 1, "a name with no record stays unlinked: the sheet writer never makes a person");
  assert.match(src("src/lib/live2d/server/vision.ts"), /linkSheetPeople\(finishSheet\(sheet, source\.language\), source\.present\)\.sheet/);
});

// ---- 12. the region prep when a map first needs it --------------------------------------------------------------------

test("a12: «region.prep» writes the region's prep alone (no picture), once per set of missing places, one in flight per region", () => {
  const service = src("src/lib/live2d/server/service.ts");
  assert.match(service, /case "region\.prep": return ensureRegionPrep\(campaignId, input, schedule\);/);
  assert.match(src("src/lib/live2d/client.ts"), /\| "region\.prep";/);
  const region = src("src/lib/live2d/server/region.ts");
  const ensure = region.slice(region.indexOf("export async function ensureRegionPrep"), region.indexOf("/** The paid chain of one region map"));
  assert.match(ensure, /if \(!missing\.length \|\| inFlight\.asked\.get\(key\) === wanted\) return \{ status: "existing", anchorId \};/);
  // MERGE_PLAY_2 (the full suite): «a draw in progress» is the helper's one rule (tests/live2d-region-redraw.test.mjs)
  assert.match(ensure, /if \(inFlight\.running\.has\(key\) \|\| \(existing && regionDrawDecision\(existing, existing\.signature, true\) === "drawing"\)\) return \{ status: "running", anchorId \};/);
  assert.match(ensure, /await prepareRegion\(ctx, snapshot, tree, \{ anchorId, placeIds, existing, names, regionName \}\)/);
  assert.doesNotMatch(ensure, /drawRegionOnce|createPictureRow|runPictureJob/, "no picture is painted here");
});

// ---- 13. the wizard's «Loading Worlds…» ---------------------------------------------------------------------------------

test("a13: a world list given after the picker mounted is used, and the read cancelled for it never holds «Loading Worlds…»", () => {
  const list = { worlds: [{ id: "w" }], packs: [] };
  assert.deepEqual(worldListView(null, list, true), { catalog: list, loading: false }, "the race: own read cancelled, the library's list arrived late");
  assert.deepEqual(worldListView(null, null, true), { catalog: null, loading: true }, "nothing yet: still loading");
  const own = { worlds: [{ id: "x" }], packs: [] };
  assert.deepEqual(worldListView(own, list, false), { catalog: own, loading: false }, "the picker's own (fresher) list wins");
  assert.deepEqual(worldListView(own, null, true), { catalog: own, loading: true }, "a refresh of its own list shows the wait");
  const picker = src("src/components/adventures/worlds.tsx");
  assert.match(picker, /const given = useMemo\(\(\) => \(initial \? parseWorldCatalog\(initial\) : null\), \[initial\]\);/);
  assert.match(picker, /const \{ catalog, loading: waiting \} = worldListView\(ownCatalog, given, loading\);/);
  assert.match(picker, /\{waiting && <p role="status">\{c\.loadingWorlds\}<\/p>\}/);
  assert.match(picker, /onBusy\(waiting \|\| creatingBusy\);/, "the wizard's «Next» is not held by a cancelled read");
});
