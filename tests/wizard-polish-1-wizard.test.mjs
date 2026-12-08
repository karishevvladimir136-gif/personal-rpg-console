// WIZARD_POLISH_1 Part 1 (the wizard, $0): the title asked once, «←» on every step, Enter never submits a step, the
// three looks kept in the draft, the opening's hour read from its words (EN and RU) with the model pass only when no word
// names it. The whole wizard is also played headless: scripts/wizard-polish-1/wizard-check.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { enterSubmitsFrom, guardEnter } from "../src/lib/ui/enter-guard.ts";
import { readOpeningHour, startMinutesFromText, wizardAdventureTitle } from "../src/lib/adventures/wizard-text.ts";
import { hourFromWords, hourLine, openingHourRequest, parseOpeningHour } from "../src/lib/adventures/opening-hour.ts";
import { wizard1HeroDraft, wizard1OpeningDraft } from "../src/lib/ui/preview/wizard-polish-1-fixture.ts";

const source = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

test("item 3: Enter in a one-line field never submits (a checkbox and a number field included); a text box and a button are left alone", () => {
  for (const type of ["text", "number", "search", "email", "date", "checkbox", "radio", undefined])
    assert.equal(enterSubmitsFrom({ tagName: "INPUT", type }), true, String(type));
  for (const type of ["submit", "button", "image", "reset"]) assert.equal(enterSubmitsFrom({ tagName: "INPUT", type }), false, type);
  for (const tagName of ["TEXTAREA", "SELECT", "BUTTON", "DIV"]) assert.equal(enterSubmitsFrom({ tagName }), false, tagName);
  let prevented = 0;
  const press = (key, target, isComposing = false) => guardEnter({ key, target, nativeEvent: { isComposing }, preventDefault: () => { prevented += 1; } });
  press("Enter", { tagName: "INPUT", type: "text" });
  press("Enter", { tagName: "TEXTAREA" });
  press("Enter", { tagName: "BUTTON", type: "submit" });
  press("a", { tagName: "INPUT", type: "text" });
  press("Enter", { tagName: "INPUT", type: "text" }, true);
  assert.equal(prevented, 1, "only the plain Enter in the text field is stopped (an IME's Enter is the IME's)");
  // every form of the wizard carries the guard: the world's, the hero's words, the hero's sheet, the adventure, the opening
  assert.match(source("src/components/adventures/worlds.tsx"), /onKeyDown=\{guardEnter\}/);
  assert.equal(source("src/components/bootstrap/hero-step.tsx").match(/onKeyDown=\{guardEnter\}/g)?.length, 2);
  assert.match(source("src/components/bootstrap/wizard.tsx"), /<form className=\{w\.stack\} onKeyDown=\{guardEnter\}/);
  assert.match(source("src/components/bootstrap/opening.tsx"), /onKeyDown=\{guardEnter\}/);
});

test("item 1: the title is asked once — the first adventure carries the campaign's title", () => {
  assert.equal(wizardAdventureTitle("Coal and Fog", "en"), "Coal and Fog");
  assert.equal(wizardAdventureTitle("  ", "en"), "First adventure");
  assert.equal(wizardAdventureTitle("", "ru"), "Первое приключение");
  const wizard = source("src/components/bootstrap/wizard.tsx");
  assert.doesNotMatch(wizard, /Adventure title|Название приключения/, "the adventure step asks no title of its own");
  assert.match(source("src/components/bootstrap/hero-step.tsx"), /Campaign title/);
});

test("item 2: every step has «←» to the previous one; the hero and the world are shown read-only once the campaign exists", () => {
  const wizard = source("src/components/bootstrap/wizard.tsx");
  const hero = source("src/components/bootstrap/hero-step.tsx");
  assert.match(hero, /← World/, "hero (words) → world");
  assert.match(hero, /← Your words/, "hero (sheet) → the words, the sheet kept");
  assert.match(hero, /Back to the sheet →/);
  assert.match(wizard, /← Hero/, "adventure → hero");
  assert.match(wizard, /← Adventure/, "DM → adventure");
  assert.match(wizard, /← DM/, "first scene → DM");
  assert.match(wizard, /data-made-hero/);
  assert.match(wizard, /data-made-world/);
  // the approved sheet travels with the made hero (and in the tab's progress), so coming back shows it
  assert.match(hero, /title: hero\?\.input\.title \?\? title, review: final/);
});

test("item 4: the three drawn looks are kept in the wizard's draft (and the tab), never redrawn on coming back", () => {
  const look = source("src/components/bootstrap/look-step.tsx");
  const wizard = source("src/components/bootstrap/wizard.tsx");
  assert.match(look, /export type LookDraft = \{ words: string; made: LookCandidates \| null; picked: string \| null; saved: boolean; palette: Swatch\[\] \| null \}/);
  assert.match(look, /useState<LookCandidates \| null>\(draft\?\.made \?\? null\)/);
  assert.match(wizard, /<LookOfWorld [^>]*draft=\{look\} onDraft=\{keepLook\}/);
  assert.match(wizard, /writeLookDraft\(created\.campaignId, value\)/);
});

test("item 5: the opening's hour from its words — the owner's evening is not «Morning 8:00»; EN and RU; the model only when no word names it", () => {
  // the owner's shape: a morning's tally (what the scene is about) in an evening scene (what the scene is)
  const owner = "The yard clerk has counted the morning's tally twice and it still comes up three crates short. Fog lifts off the canal as the lamps come on along the quay.";
  assert.deepEqual(readOpeningHour(owner), { minutes: 19 * 60, cue: "lamps come on" });
  assert.equal(startMinutesFromText("This morning the ledger came in. Now dusk settles on the yard.", "en"), 19 * 60);
  assert.equal(startMinutesFromText("Утренний счёт не сходится. Над каналом сгущаются сумерки, зажигают фонари.", "ru"), 19 * 60);
  assert.equal(startMinutesFromText("Вечерняя смена ушла. Рассвет над каналом серый.", "ru"), 6 * 60);
  for (const [text, minutes] of [["At noon the bell rings.", 12 * 60], ["The afternoon drags on.", 14 * 60], ["Night on the canal.", 23 * 60],
    ["Dawn on the canal.", 6 * 60], ["Evening, and the quay empties.", 19 * 60], ["Полдень, колокол бьёт.", 12 * 60], ["Ночь над каналом.", 23 * 60]])
    assert.equal(startMinutesFromText(text, "en"), minutes, text);
  assert.equal(startMinutesFromText("The clock over the yard says 19:40. The morning shift is long gone.", "en"), 19 * 60 + 40, "a clock wins");
  assert.equal(startMinutesFromText("Pale light comes through the shutters. The morning is yours.", "en"), 8 * 60, "a plain word outweighs the light (C-fable)");
  // the reading the hour line shows, and the model pass only when the words say nothing
  assert.deepEqual(hourFromWords(owner), { source: "words", minutes: 19 * 60, cue: "lamps come on" });
  assert.deepEqual(hourFromWords("A notice board offers paid work."), { source: "none", minutes: null, cue: null });
  assert.match(hourLine(hourFromWords(owner), 19 * 60, "en"), /^Evening · 19:00 — read from “lamps come on”$/);
  assert.match(hourLine(hourFromWords(owner), 23 * 60, "en"), /^Night · 23:00 — your choice$/);
  assert.match(hourLine({ source: "none", minutes: null, cue: null }, null, "ru"), /выбери/);
  assert.deepEqual(parseOpeningHour({ hour: 21, why: "the taverns are full" }), { source: "model", minutes: 21 * 60, cue: "the taverns are full" });
  for (const bad of [null, {}, { hour: 24 }, { hour: 7.5 }, { hour: "7" }, { hour: null }]) assert.equal(parseOpeningHour(bad).source, "none");
  const request = openingHourRequest("Grey streets, shutters opening.");
  assert.match(request.system, /one JSON object/);
  assert.ok(request.maxTokens <= 200);
  const server = source("src/lib/server/opening-hour.ts");
  assert.match(server, /if \(words\.source === "words"\) return \{ \.\.\.words, costUsdMicros: 0 \}/, "no call when a word names the hour");
  assert.match(source("src/components/bootstrap/opening.tsx"), /const askModel = persistPending && !previewDraft && !!draft && fromWords\.source === "none"/);
});

test("the synthetic wizard fixture reads through the real parsers (the headless walk's answers)", () => {
  const input = { requestId: "a1a1a1a1-0000-4000-8f00-000000000099", worldId: "a1a1a1a1-0000-4000-8f00-000000000001", worldVersion: 1,
    title: "Coal and Fog", name: "Edric Vane", description: "A wizard.", language: "en" };
  const draft = wizard1HeroDraft(input);
  assert.equal(draft.draftId, input.requestId);
  assert.equal(draft.proposal.schemaVersion, 3);
  const opening = wizard1OpeningDraft({ action: "start", input: { requestId: "a1a1a1a1-0000-4000-8f00-000000000098" } });
  assert.equal(startMinutesFromText(`${opening.proposal.narration}\n${opening.proposal.situation}`, "en"), 19 * 60);
});
