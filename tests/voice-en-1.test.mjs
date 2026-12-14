// VOICE_EN_1 (docs/stages/VOICE_EN_1.md «The build»): the English voice layer and reminder (part 1), «want before
// the line» in English (part 2), the English examples with the register tag, the owner's picks and grates (part 3),
// English speech profiles (part 4), the English quotable-line check with the StoryScope tells (part 5), the English
// metrics (part 6) and the replay's --lang (part 7). Every passage and line in this file is a SYNTHETIC placeholder
// written for the test — never the owner's bank, never another author's text.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { buildDmLoopContext, estimateTokens } from "../src/lib/gameplay/dm-loop/context.ts";
import { VOICE_EXAMPLES_HEAD, VOICE_EXAMPLES_HEAD_EN, VOICE_LAYER_EN, VOICE_LAYER_RU, VOICE_REMINDER_EN, VOICE_REMINDER_RU, isNegativeKind, parseVoicePassages,
  passageLanguage, pickFivePassages, voiceExamplesBlock, voiceLayer, voiceReminder } from "../src/lib/gameplay/dm-loop/voice.ts";
import { convertBank, insideRepo } from "../scripts/eval/lib/voice-bank.mjs";
import { contractionRate, isHighRegister, metaphorDensityEn, ngramOverlap, quoteRows, registerDrift, repeatedPhrasesPerCharacterEn, tennisShareEn, voiceMetrics, voiceMetricsTable }
  from "../scripts/eval/lib/voice-metrics.mjs";
import { checkQuotableLines, npcLines, parseQuotableFlags, quotableItems, quotableLine, quotableRequest, QUOTABLE_MODEL, QUOTABLE_TELLS } from "../src/lib/gameplay/dm-loop/quotable.ts";
import { writerSystem } from "../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { dmTurnShape, writerTurnShape, WANT_BEFORE_THE_LINE_EN } from "../src/lib/gameplay/dm-loop/roles.ts";

const finish = (kind = "quiet") => ({ name: "finish_turn", arguments: { sceneKinds: [kind], spotlight: [], playerMoment: false, nextTension: "calm" } });

// --- Part 1: the English voice layer and the reminder ------------------------------------------------------------

test("§1 the English layer is native English prose of 400–600 tokens, the reminder at most 120, and both carry what the stage asks", () => {
  const tokens = estimateTokens(VOICE_LAYER_EN);
  // FIX_PLAY_1 item 9: the owner's two standing rules (terse is not elliptical; plain is neutral English) took the
  // layer from 600 to about 680 tokens.
  assert.ok(tokens >= 400 && tokens <= 700, `layer ${tokens} tokens`);
  assert.ok(estimateTokens(VOICE_REMINDER_EN) <= 120, `reminder ${estimateTokens(VOICE_REMINDER_EN)} tokens`);
  // Prose, not a list, not a translation: no bullet lines, no Cyrillic, paragraphs of sentences.
  assert.doesNotMatch(VOICE_LAYER_EN, /^\s*[-*•\d]+[.)]?\s/m, "not a list");
  assert.doesNotMatch(VOICE_LAYER_EN + VOICE_REMINDER_EN, /\p{Script=Cyrillic}/u, "no Cyrillic");
  assert.ok(VOICE_LAYER_EN.split(/\n\s*\n/).length >= 6, "several paragraphs");
  for (const needle of [
    "People speak to get something from the person in front of them, not to be quoted", "what they want from the hero right now",
    "Speaking is not answering", "answer a question with a question", "Keep lines short", "don't name their feelings aloud",
    // FIX_PLAY_1 item 9: «shorter than feels safe» and «contractions, fragments … the word left out» were read as «speak in
    // fragments»; the standing rules replace them.
    "Terse is not elliptical: a short line is still a whole sentence", "Plain is neutral English", "no period idiom", "One accent per mouth", "never phonetic spelling",
    "Prices, terms and risks go into the narration", "they don't explain the game",
    "Register belongs to the speaker", "An innkeeper, an old king and the narrator don't sound alike", "nobody else picks it up", "the narrator's voice stays plain",
    "names the grievance in their own words — who did what, and who answers for it — not an epigram", "not on a maxim",
    "would a living person say this aloud, to someone's face, in that second?", "at most once a scene",
    "dry and dark", "nobody explains it", "Understatement over wordplay", "no puns on sound", "no quip on what the other person just said",
    "Don't explain what a scene means", "Leave ends open: not every thread closes, not every scene resolves", "say she was afraid",
    "a line is understood on the first read", "only be said on a stage, it isn't a person's"])
    assert.ok(VOICE_LAYER_EN.includes(needle), needle);
  for (const needle of ["want from the hero right now", "Don't answer every point in order", "Short lines, whole sentences: terse is not elliptical", "one accent per mouth",
    "into the narration, not into lines", "A high register stays with its one speaker", "in that second?"])
    assert.ok(VOICE_REMINDER_EN.includes(needle), needle);
  // Each language gets its own; the Russian texts are unchanged.
  assert.equal(voiceLayer("English", null, "off"), VOICE_LAYER_EN);
  assert.equal(voiceLayer("Russian", null, "off"), VOICE_LAYER_RU);
  assert.equal(voiceReminder("English"), VOICE_REMINDER_EN);
  assert.equal(voiceReminder("Russian"), VOICE_REMINDER_RU);
  assert.equal(voiceLayer("English", null, "off", { layerOff: true }), "", "the replay's «off» leaves it out");
  assert.equal(voiceReminder("English", { layerOff: true }), "");
});

test("§1 an English campaign carries the English layer in the cached layer 1 after the turn shape and the reminder at the end of the last block, for both roles", async () => {
  const c = await loopCampaign({ language: "en", legacyVoiceLayer: true });
  try {
    const first = await c.turn("I look at the water.", [{ text: "Water. ", toolCalls: [finish()] }]);
    const system = first.model.requests[0].system;
    const layer1 = system[0].text;
    assert.ok(layer1.includes(VOICE_LAYER_EN), "the English voice prose is in layer 1");
    assert.ok(layer1.indexOf("Shape of a turn") < layer1.indexOf(VOICE_LAYER_EN), "after the turn shape");
    assert.ok(layer1.indexOf(VOICE_LAYER_EN) < layer1.indexOf("Campaign language: English"), "before the language line");
    assert.equal(system[0].cache, true);
    assert.doesNotMatch(layer1, /Голос\. Люди говорят/, "never the Russian layer");
    const last = system.at(-1);
    assert.equal(last.cache, false);
    assert.ok(last.text.endsWith(VOICE_REMINDER_EN), "the reminder closes the last block");
    const source = (await c.row(first.input.operationId)).source;
    // DM_PROMPT_DIET_1: the reminder closes the writer's last block on the page as it was (P0, asked here); the default
    // page closes it with the facts table (tests/dm-prompt-diet-1-diet.test.mjs)
    const writer = writerSystem(buildDmLoopContext({ ...source, dmOptions: { ...(source.dmOptions ?? {}), dietPage: "P0", dietLayer: "L0" } }, first.input, { role: "writer" }));
    assert.ok(writer[0].text.includes(VOICE_LAYER_EN), "the writer's layer 1 too");
    assert.ok(writer.at(-1).text.endsWith(VOICE_REMINDER_EN), "the writer's last block too");
    // The replay's «off» variant leaves both out (the prompt before the voice stages).
    const off = buildDmLoopContext({ ...source, voiceLayerOff: true }, first.input);
    assert.ok(!off.system[0].text.includes(VOICE_LAYER_EN));
    assert.ok(!off.system.at(-1).text.endsWith(VOICE_REMINDER_EN));
  } finally { await c.f.db.close(); }
});

// --- Part 2: want before the line (VOICE part 2 built it for both languages; verified here, not rewritten) -------

test("§2 «want before the line» heads the English turn shape of both roles and reaches an English campaign's layer 1 before the voice layer", async () => {
  assert.equal(WANT_BEFORE_THE_LINE_EN, "Before a person speaks, decide in your thinking what they want from the hero right now — the line serves that want (a step of thought, not a tool).");
  for (const shape of [dmTurnShape("English"), writerTurnShape("English")]) assert.equal(shape.split("\n")[1], WANT_BEFORE_THE_LINE_EN, "the first line after the heading");
  const c = await loopCampaign({ language: "en", legacyVoiceLayer: true });
  try {
    const first = await c.turn("I wait.", [{ text: "You wait. ", toolCalls: [finish()] }]);
    const layer1 = first.model.requests[0].system[0].text;
    assert.ok(layer1.includes(`Shape of a turn (examples; the arrows are tool calls inside the same reply):\n${WANT_BEFORE_THE_LINE_EN}`), "the single loop");
    assert.ok(layer1.indexOf(WANT_BEFORE_THE_LINE_EN) < layer1.indexOf(VOICE_LAYER_EN), "the want first, then the voice prose");
    const source = (await c.row(first.input.operationId)).source;
    const writer = writerSystem(buildDmLoopContext(source, first.input, { role: "writer" }))[0].text;
    assert.ok(writer.includes(`the block at the end is the ledger):\n${WANT_BEFORE_THE_LINE_EN}`), "the writer");
  } finally { await c.f.db.close(); }
});

// --- Part 3: English examples — the register tag, the five with at most one «high», the owner's picks and grates ---
// SYNTHETIC passages, written for this test only (not the owner's bank, not any author's text).
const en = (kind, n, register) => `## ${kind}${register ? ` · register: ${register}` : ""}\nSynthetic passage ${n} (${kind}), written for the test.\n\n"A line," somebody says.\n"An answer."\n${"One more synthetic sentence to give the passage some weight. ".repeat(5)}`;
const EN_BANK = [en("bargaining", 1, "spoken"), en("argument", 2, "high"), en("quiet", 3, "neutral"), en("bargaining", 4, "high"), en("funny", 5),
  en("owner's pick", 6, "spoken"), en("argument", 7, "high"), en("owner's grate", 8, "high"), en("fight", 9, "high"), en("quiet", 10, "spoken")].join("\n---\n");
const quotedEn = (text) => [...text.matchAll(/Synthetic passage (\d+)/g)].map((m) => Number(m[1]));

test("§3 the passage head takes an optional register tag beside the kind; an unknown register is ignored; untagged passages carry none", () => {
  const rows = parseVoicePassages(EN_BANK);
  assert.equal(rows.length, 10);
  assert.deepEqual(rows.map((row) => row.kind), ["bargaining", "argument", "quiet", "bargaining", "funny", "owner's pick", "argument", "owner's grate", "fight", "quiet"]);
  assert.deepEqual(rows.map((row) => row.register ?? null), ["spoken", "high", "neutral", "high", null, "spoken", "high", "high", "high", "spoken"]);
  assert.ok(rows[0].text.startsWith("Synthetic passage 1"), "the head line is stripped");
  assert.deepEqual(parseVoicePassages("## quiet | register: HIGH\nA."), [{ kind: "quiet", text: "A.", register: "high" }], "a | separator, any case");
  assert.deepEqual(parseVoicePassages("## quiet · register: grand\nA."), [{ kind: "quiet", text: "A." }], "an unknown register is ignored");
  assert.deepEqual(parseVoicePassages("## торг\nА.\n---\nB"), [{ kind: "торг", text: "А." }, { kind: null, text: "B" }], "the Russian format is unchanged");
  assert.ok(isNegativeKind("owner's grate") && isNegativeKind("Owner’s grate") && isNegativeKind("grate"));
  assert.ok(!isNegativeKind("owner's pick") && !isNegativeKind("quiet") && !isNegativeKind(null));
  assert.equal(passageLanguage("Synthetic passage."), "English");
  assert.equal(passageLanguage("Синтетический отрывок with a word."), "Russian");
});

test("§3 «five» takes at most one high passage, stays diverse by kind and stable per seed; the owner's grates are never examples", () => {
  const rows = parseVoicePassages(EN_BANK).filter((row) => !isNegativeKind(row.kind));
  for (const seed of ["a", "b", "c", "d", "e", "f", "g", "h"]) {
    const five = pickFivePassages(rows, seed);
    assert.equal(five.length, 5, seed);
    assert.ok(five.filter((row) => row.register === "high").length <= 1, `${seed}: at most one high`);
    assert.ok(new Set(five.map((row) => row.kind)).size >= 4, `${seed}: diverse by kind`);
    assert.deepEqual(five, pickFivePassages(rows, seed), `${seed}: stable`);
  }
  const highs = [1, 2, 3].map((n) => ({ kind: "argument", text: `h${n}`, register: "high" }));
  assert.equal(pickFivePassages(highs, "x").length, 1, "a bank of fewer than five, all high: one");
  assert.equal(pickFivePassages([...highs, { kind: "quiet", text: "q" }], "x").filter((row) => row.register === "high").length, 1);
  for (const mode of ["five", "all"]) {
    const block = voiceExamplesBlock(EN_BANK, mode, { seed: "s", language: "English" });
    assert.ok(!quotedEn(block.text).includes(8), `${mode}: the grate is never quoted`);
    assert.equal(block.negatives, 1);
    assert.equal(block.total, 10);
  }
  assert.equal(voiceExamplesBlock(EN_BANK, "all", { language: "English" }).passages, 9, "all: every passage but the grate");
});

test("§3 an English campaign's examples: the English head, tags by kind and register, nothing in another language; the Russian block is unchanged", () => {
  const mixed = `${EN_BANK}\n---\n## торг\nСинтетический русский отрывок для проверки.`;
  const five = voiceExamplesBlock(mixed, "five", { seed: "session-a", language: "English" });
  assert.ok(five.text.startsWith(VOICE_EXAMPLES_HEAD_EN));
  assert.equal(five.otherLanguage, 1, "the Russian passage is left out and counted");
  assert.doesNotMatch(five.text, /\p{Script=Cyrillic}/u);
  assert.match(five.text, /<example kind="[a-z' ]+"( register="(spoken|neutral|high)")?>\nSynthetic passage/);
  assert.doesNotMatch(five.text, /^## /m, "no head line reaches the prompt");
  assert.ok((five.text.match(/<example [^>]*register="high"/g) ?? []).length <= 1);
  assert.match(VOICE_EXAMPLES_HEAD_EN, /never their plots or names/);
  assert.match(VOICE_EXAMPLES_HEAD_EN, /never becomes the narrator's or anyone else's/);
  // The voice layer of an English campaign: the prose, then the examples.
  const layer = voiceLayer("English", mixed, "five", { seed: "session-a" });
  assert.ok(layer.startsWith(VOICE_LAYER_EN) && layer.includes(VOICE_EXAMPLES_HEAD_EN));
  // A Russian campaign keeps the plain tags and its own head; an English passage does not reach it.
  const ru = voiceExamplesBlock(mixed, "all", { language: "Russian" });
  assert.ok(ru.text.startsWith(VOICE_EXAMPLES_HEAD));
  assert.equal(ru.passages, 1);
  assert.match(ru.text, /<example>\nСинтетический русский отрывок/);
  assert.equal(ru.otherLanguage, 9);
  // Without a language (the old callers) nothing is filtered by language.
  assert.equal(voiceExamplesBlock(mixed, "all").passages, 10);
});

test("§3 in play: an English campaign's «five» quotes English passages only, at most one high, never the grate, the same five all session; the left-out passages are reported", async () => {
  const c = await loopCampaign({ language: "en", legacyVoiceLayer: true });
  try {
    const call = async (action, payload) => (await c.f.one("select public.rpg_dossier($1,$2,$3,$4::jsonb,null) result", [c.owner, c.cid, action, JSON.stringify(payload)])).result;
    // The account default is a Russian bank (as it may be for the owner); the campaign has none of its own yet.
    await call("voice_save", { requestId: randomUUID(), scope: "account", samples: "## торг\nСинтетический отрывок по-русски.\n---\n## тишина\nЕщё один синтетический отрывок." });
    let s = await c.settings.read();
    await c.settings.save({ expectedRevision: s.revision, runtime: s.runtime, dmTurn: s.dmTurn, voiceMode: "five" });
    const layer1Of = (played) => played.model.requests[0].system[0].text;
    const ruOnly = await c.turn("I look around.", [{ text: "The quay. ", toolCalls: [finish()] }]);
    assert.doesNotMatch(layer1Of(ruOnly), /Синтетический/, "a Russian account default never reaches an English campaign");
    assert.ok(!layer1Of(ruOnly).includes(VOICE_EXAMPLES_HEAD_EN), "no examples, no head");
    const ruContext = buildDmLoopContext((await c.row(ruOnly.input.operationId)).source, ruOnly.input);
    assert.ok(ruContext.layers[0].dropped.includes("voice examples: 2 passage(s) not in the campaign's language"));
    await call("voice_save", { requestId: randomUUID(), scope: "campaign", samples: EN_BANK });
    const five1 = await c.turn("I listen.", [{ text: "Surf. ", toolCalls: [finish()] }]);
    const five2 = await c.turn("I wait.", [{ text: "You wait. ", toolCalls: [finish()] }]);
    const quoted = quotedEn(layer1Of(five1));
    assert.equal(quoted.length, 5);
    assert.ok(!quoted.includes(8), "never the grate");
    assert.ok((layer1Of(five1).match(/<example [^>]*register="high"/g) ?? []).length <= 1, "at most one high");
    assert.deepEqual(quoted, quotedEn(layer1Of(five2)), "the same five on the next turn (the cache holds)");
    assert.ok(layer1Of(five1).indexOf(VOICE_LAYER_EN) < layer1Of(five1).indexOf(VOICE_EXAMPLES_HEAD_EN));
    // Privacy: the logged observations and the public state carry no passage.
    assert.ok(!JSON.stringify(c.observations.filter((o) => o.type !== "live")).includes("Synthetic passage"));
    assert.doesNotMatch(JSON.stringify(await c.f.saves(c.cid, "campaign")), /Synthetic passage/);
  } finally { await c.f.db.close(); }
});

test("§3 the settings screen's «Voice samples» copy names the register tag and the owner's grates for an English campaign; the Russian copy is unchanged", async () => {
  const screen = await readFile(new URL("../src/components/registry/settings-screen.tsx", import.meta.url), "utf8");
  assert.match(screen, /data\.settings\.values\.language === "ru"\s*\n?\s*\? c\("Отрывки прозы, которую ты любишь/);
  assert.ok(screen.includes("«## kind · register: spoken | neutral | high»"));
  assert.ok(screen.includes("«owner's grate» marks passages you disliked: the DM never sees them"));
  assert.ok(screen.includes("«Five» takes at most one such passage"));
  assert.ok(screen.includes('"## bargaining · register: spoken\\nA passage…\\n---\\n## quiet\\nAnother passage…"'));
});

// The owner's project-file shape, SYNTHETIC: a title, entries «## N. kind» with a source line, the file's own separators.
const PROJECT_FILE = `# Synthetic bank for the test

## 1. bargaining · register: spoken
Source: a synthetic placeholder, not a book
"Two coins," she says. A synthetic line.

A second paragraph of the same synthetic passage.

---

## 2. argument
Source: another placeholder
"You did this." A synthetic grievance.

## 3. owner's pick · register: neutral
Source: a turn the owner liked (synthetic here)
A synthetic passage the owner marked as good.

## 4. owner's grate · register: high
Source: a turn that grated (synthetic here)
A synthetic passage the owner marked as bad.

## 5. quiet · register: grand
Source: placeholder
A synthetic quiet passage.
`;

test("§3 the bank conversion: numbers and source lines dropped, `## kind · register` kept, `---` between, the grates split off; the app's parser reads it back", () => {
  const result = convertBank(PROJECT_FILE);
  assert.equal(result.counts.entries, 5);
  assert.equal(result.counts.passages, 4);
  assert.equal(result.counts.negatives, 1);
  assert.equal(result.counts.sourceLinesDropped, 5);
  assert.equal(result.counts.reparsed, 4);
  assert.deepEqual(result.counts.unknownRegisters, ["grand"]);
  assert.deepEqual(result.counts.kinds, { argument: 1, bargaining: 1, "owner's pick": 1, quiet: 1 });
  assert.doesNotMatch(result.bank, /Source:|^## \d/m, "no source line, no number");
  assert.doesNotMatch(result.bank, /marked as bad/, "the grate is not in the bank");
  assert.match(result.negatives, /^## owner's grate · register: high\nA synthetic passage the owner marked as bad\.$/);
  const rows = parseVoicePassages(result.bank);
  assert.deepEqual(rows.map((row) => [row.kind, row.register ?? null]), [["bargaining", "spoken"], ["argument", null], ["owner's pick", "neutral"], ["quiet", null]]);
  assert.ok(rows[0].text.includes("\n\nA second paragraph"), "a multi-paragraph passage stays one");
  assert.equal(convertBank("## 1. quiet\nA text with no source line.", { sourceLine: false }).counts.passages, 1);
  assert.ok(insideRepo(fileURLToPath(new URL("..", import.meta.url)), "docs/x.md"));
  assert.ok(!insideRepo(fileURLToPath(new URL("..", import.meta.url)), join(tmpdir(), "x.md")));
});

test("§3 the conversion script reads and writes outside the repository only and prints counts, never a passage", async () => {
  const run = promisify(execFile);
  const root = fileURLToPath(new URL("..", import.meta.url));
  const dir = await mkdtemp(join(tmpdir(), "voice-en-bank-"));
  try {
    await writeFile(join(dir, "bank-src.md"), PROJECT_FILE, "utf8");
    const script = join(root, "scripts", "eval", "voice-bank-convert.mjs");
    const { stdout } = await run(process.execPath, ["--experimental-transform-types", "--no-warnings", script, "--in", join(dir, "bank-src.md"), "--out", join(dir, "bank.md"), "--grates-out", join(dir, "grates.md")], { cwd: root });
    assert.match(stdout, /bank passages 4 \(re-parsed 4\); negatives \(owner's grates\) 1/);
    assert.doesNotMatch(stdout, /Two coins|synthetic grievance|marked as/, "no passage text in the output");
    assert.equal(parseVoicePassages(await readFile(join(dir, "bank.md"), "utf8")).length, 4);
    assert.match(await readFile(join(dir, "grates.md"), "utf8"), /owner's grate/);
    await assert.rejects(run(process.execPath, ["--experimental-transform-types", "--no-warnings", script, "--in", join(dir, "bank-src.md"), "--out", join(root, "docs", "bank.md")], { cwd: root }),
      /must point outside the repository/);
    await assert.rejects(run(process.execPath, ["--experimental-transform-types", "--no-warnings", script, "--in", join(root, "README.md"), "--check"], { cwd: root }), /must point outside the repository/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

// --- Part 4: speech profiles in English ----------------------------------------------------------------------------

const time = (minutes = 5) => ({ name: "advance_time", arguments: { minutes, reason: "talk" } });

test("§4 an English campaign: a named person who spoke in quotes without a profile is asked for (habit set, comic stance, address); once drafted, the profiles travel next to the English reminder", async () => {
  const c = await loopCampaign({ language: "en", legacyVoiceLayer: true });
  try {
    const first = await c.turn("I walk up to Wenna.", [{ text: "Wenna wipes her hands on her apron.\n“What do you want?” ", toolCalls: [
      { name: "upsert_character", arguments: { localKey: "wenna", name: "Wenna", kind: "npc", present: true, important: true } }, time(), finish("conversation")] }]);
    assert.equal(first.result.status, "committed", JSON.stringify(c.errors));
    assert.doesNotMatch(first.model.requests[0].system.at(-1).text, /without a speech profile/, "nothing to ask before anyone spoke");
    const second = await c.turn("I ask about the boat.", [{ text: "“Boat's not for sale.” ", toolCalls: [
      { name: "note_character", arguments: { actorRef: "Wenna", identity: { values: ["her own boat"], wants: ["to put to sea"], boundaries: [], loyalties: [], signatures: [], observableVoice: "Short." },
        current: { goal: "sell the catch", stress: "settled" },
        speech: { register: "Plain dockside; dry, jokes about drowning; calls the hero «love».", sentenceLength: "short", tics: [{ phrase: "spits over the side", frequency: "sometimes" }],
          neverSays: ["speeches"], address: [{ actorRef: c.hero, form: "ты" }] } } },
      time(), finish("conversation")] }]);
    assert.equal(second.result.status, "committed", JSON.stringify(c.errors));
    const askedNow = second.model.requests[0].system.at(-1).text;
    assert.match(askedNow, /Wenna spoke in the last turn without a speech profile: draft it this turn — note_character speech: register in a line with their comic stance/, "the English ask");
    assert.match(askedNow, /a habit set as tics with a frequency \(one ending or gesture, three or four images from their own trade\)/);
    assert.match(askedNow, /ты for familiar — a first name, «mate»; вы for formal — a title, «sir»/);
    assert.ok(askedNow.indexOf("spoke in the last turn") < askedNow.indexOf(VOICE_REMINDER_EN), "next to the reminder, before it");
    const writer = buildDmLoopContext((await c.row(second.input.operationId)).source, second.input, { role: "writer" });
    assert.match(writer.parts.now, /in the ledger's people line say how they speak \(register, sentence length, a habit set .* their comic stance/);
    const third = await c.turn("I say nothing.", [{ text: "“Suit yourself.” ", toolCalls: [time(), finish("conversation")] }]);
    const now = third.model.requests[0].system.at(-1).text;
    assert.match(now, /Speech profiles of the people in the scene[\s\S]*- Wenna: Plain dockside; dry, jokes about drowning; calls the hero «love»\.; sentences short; tics: «spits over the side» \(sometimes\); never says: speeches; address: [^\n]+ — familiar/);
    assert.doesNotMatch(now, /without a speech profile/);
    assert.ok(now.indexOf("Speech profiles of the people") < now.indexOf(VOICE_REMINDER_EN), "the profiles stand right before the reminder");
    assert.ok(now.endsWith(VOICE_REMINDER_EN));
  } finally { await c.f.db.close(); }
});

test("§4 straight quotes count as dialogue in an English campaign; a Russian campaign's detection is unchanged", async () => {
  const c = await loopCampaign({ language: "en", legacyVoiceLayer: true });
  try {
    await c.turn("I greet Osric.", [{ text: "Osric looks up. \"Shut the door.\" ", toolCalls: [
      { name: "upsert_character", arguments: { localKey: "osric", name: "Osric", kind: "npc", present: true, important: true } }, time(), finish("conversation")] }]);
    const next = await c.turn("I shut it.", [{ text: "The latch drops. ", toolCalls: [time(), finish("quiet")] }]);
    assert.match(next.model.requests[0].system.at(-1).text, /Osric spoke in the last turn without a speech profile/);
  } finally { await c.f.db.close(); }
});

// --- Part 5: the quotable-line check in English, with the three StoryScope tells ----------------------------------
// A SYNTHETIC narration written for the test.
const NARRATION_EN = [
  "Wenna wipes her hands on her apron.",
  "“What do you want?” she says, not looking up. “Coin, or trouble?”",
  "\"No.\"",
  "Osric's chest tightens as he hears it. \"You stole our sky. I will take a piece of it back,\" he says.",
  "“You'll answer for what you did to my clan,” Osric says.",
  "In the end they both knew that some debts are paid in more than coin, and the harbour was quiet again.",
].join("\n");

test("§5 the English check reads the people's lines (curly and straight quotes, attribution split off, fragments out), the body-for-feeling sentences and the closing", () => {
  assert.deepEqual(npcLines(NARRATION_EN, "en"), ["What do you want?", "Coin, or trouble?", "You stole our sky. I will take a piece of it back", "You'll answer for what you did to my clan"]);
  assert.deepEqual(npcLines(NARRATION_EN), [], "the Russian reading (the default) is unchanged: no dash lines, no «…» here");
  const items = quotableItems(NARRATION_EN, "en");
  assert.deepEqual(items.filter((item) => item.kind === "line").map((item) => item.text), npcLines(NARRATION_EN, "en"));
  assert.deepEqual(items.filter((item) => item.kind === "narration").map((item) => item.text), ["Osric's chest tightens as he hears it."]);
  assert.deepEqual(items.filter((item) => item.kind === "closing").map((item) => item.text), ["In the end they both knew that some debts are paid in more than coin, and the harbour was quiet again."]);
  assert.deepEqual(quotableItems("— Чего тебе? — говорит она.\nТихо.", "ru"), [{ kind: "line", text: "Чего тебе?" }], "a Russian check reads the lines only");
  const request = quotableRequest(items, "en");
  for (const tell of QUOTABLE_TELLS) assert.ok(request.system.includes(tell), tell);
  assert.match(request.system, /states what the scene means/);
  assert.match(request.system, /ends tied up/);
  assert.match(request.system, /a bodily sensation .* standing in for a feeling a person would simply name/);
  assert.match(request.user, /^1\. \[line\] What do you want\?$/m);
  assert.match(request.user, /^5\. \[narration\] Osric's chest tightens/m);
  assert.match(request.user, /^6\. \[closing\] In the end/m);
  assert.equal(quotableRequest(["Чего тебе?"], "ru").user, "1. Чего тебе?", "the Russian request is unchanged");
  // The answer: a known tell is kept, an unknown one dropped, the rest as before.
  const flags = parseQuotableFlags('{"flags":[{"n":3,"tell":"epigram","why":"symmetric epigram"},{"n":6,"tell":"neat_ending","why":"ties the scene up with a lesson"},{"n":5,"tell":"vibes","why":"body for fear"}]}', items);
  assert.deepEqual(flags, [{ line: "You stole our sky. I will take a piece of it back", why: "symmetric epigram", tell: "epigram" },
    { line: items[5].text, why: "ties the scene up with a lesson", tell: "neat_ending" }, { line: "Osric's chest tightens as he hears it.", why: "body for fear" }]);
});

test("§5 the English call: a turn with no dialogue still has its closing read; flags carry their tell; the tail is one line whose advice follows the tells", async () => {
  const calls = [];
  const fetcher = async (url, init) => {
    calls.push(JSON.parse(init.body));
    return { ok: true, status: 200, json: async () => ({ content: [{ type: "text", text: '{"flags":[{"n":1,"tell":"meaning","why":"states the lesson"}]}' }], usage: { input_tokens: 500, output_tokens: 20 } }) };
  };
  const quiet = await checkQuotableLines("key", "The tide comes in. They learned that the sea forgives nothing.", "en", { fetcher });
  assert.equal(quiet.lines, 1);
  assert.deepEqual(quiet.flags, [{ line: "The tide comes in. They learned that the sea forgives nothing.", why: "states the lesson", tell: "meaning" }]);
  assert.equal(quiet.costUsdMicros, 60);
  assert.equal(calls[0].model, QUOTABLE_MODEL);
  assert.match(calls[0].messages[0].content, /^1\. \[closing\] /);
  assert.deepEqual(await checkQuotableLines("key", "Wind.", "en", { fetcher }), { flags: [], lines: 0, usage: null, costUsdMicros: 0, elapsedMs: 0, error: null }, "too short: nothing read, no call");
  const stored = { operationId: "op-1", flags: [{ line: "Some debts are paid in more than coin.", why: "states the meaning", tell: "meaning" },
    { line: "And the harbour was quiet again.", why: "a neat close", tell: "neat_ending" }] };
  const line = quotableLine(stored, "op-1", "en");
  assert.equal(line, "The quotable-line check of the last turn: «Some debts are paid in more than coin.» — states the meaning; «And the harbour was quiet again.» — a neat close. Don't explain what a scene means; leave the end open. Nothing else is wrong.");
  assert.equal(line.split("\n").length, 1, "one line");
  assert.match(quotableLine({ operationId: "op-1", flags: [{ line: "We take back the sky.", why: "slogan" }] }, "op-1", "en"), /That sounds like a quote for the reader/, "a flag without a tell is a quotable line");
  assert.match(quotableLine({ operationId: "op-1", flags: [{ line: "Her chest tightened.", why: "body for fear", tell: "body_for_feeling" }] }, "op-1", "en"), /Where a person would name a feeling, name it\./);
  assert.equal(quotableLine(stored, "op-2", "en"), "", "an older turn's flags do not travel");
});

test("§5 in play: an English turn's flags with their tells are stored per turn and the next turn's tail carries the one line", async () => {
  const c = await loopCampaign({ language: "en", legacyVoiceLayer: true });
  try {
    const one = await c.turn("I come closer.", [{ text: "“You stole our sky,” says Osric. ", toolCalls: [
      { name: "upsert_character", arguments: { localKey: "osric", name: "Osric", kind: "npc", present: true } }, time(), finish("conversation")] }]);
    assert.equal(one.result.status, "committed", JSON.stringify(c.errors));
    const call = async (action, payload) => (await c.f.one("select public.rpg_dossier($1,$2,$3,$4::jsonb,null) result", [c.owner, c.cid, action, JSON.stringify(payload)])).result;
    const flags = [{ line: "You stole our sky", why: "a slogan instead of the grievance", tell: "slogan" }];
    const saved = await call("voice_flags_save", { requestId: randomUUID(), operationId: one.input.operationId, flags, lines: 2, model: QUOTABLE_MODEL, usage: { inputTokens: 400, outputTokens: 30 }, costUsdMicros: 55 });
    assert.deepEqual(saved.flags, flags, "the tell is stored with the flag (no migration: the row keeps the flag object)");
    const two = await c.turn("I wait.", [{ text: "Osric waits. ", toolCalls: [time(), finish("conversation")] }]);
    // MERGE_ROUND_3 Part 4: the line is on the «this turn» card at the end of «now», no longer in the tail
    assert.match(two.model.requests[0].system.at(-1).text, /This turn:\n1\. Quotable check of the last turn: «You stole our sky» — a slogan instead of the grievance\. That sounds like a quote for the reader/);
    assert.doesNotMatch(two.model.requests[0].system.at(-2).text, /[Qq]uotable/, "once: not in the tail too");
    const three = await c.turn("I go.", [{ text: "You go. ", toolCalls: [time(), finish("quiet")] }]);
    assert.doesNotMatch(three.model.requests[0].system.map((block) => block.text).join("\n"), /Quotable check/, "only for the last committed turn");
  } finally { await c.f.db.close(); }
});

// --- Part 6: the English metrics -----------------------------------------------------------------------------------
// SYNTHETIC narrations written for the test.
const TENNIS = ["“Two coins,” Wenna says.", "“One,” Osric said.", "“Two.”", "Osric counts the coins onto the board, slowly, one by one, like a man burying something.", "“Don't you dare,” Wenna says. “You can't.”"].join("\n");
const HIGH = ["“Thou art late, and the hour is nigh,” says the King.", "“Shut it,” says Wenna. “It's late.”", "“Hath the tide turned?” says the King.", "“Aye,” says Osric. “It has.”"].join("\n");

test("§6 the English counts: contractions, metaphor markers, the English quotes and beats, tennis, repeated phrases per character, register drift, n-gram overlap", () => {
  assert.equal(contractionRate(["I don't know.", "It's late, isn't it?", "We'll see."]), (4 / 9) * 100, "don't, it's, isn't, we'll over nine words");
  assert.equal(contractionRate(["I do not know."]), 0);
  assert.equal(contractionRate([]), null);
  assert.ok(metaphorDensityEn("She moved like a ghost, as if the floor might break.") > 0);
  assert.equal(metaphorDensityEn("I like bread."), 0, "«like» as a verb is not a simile marker");
  assert.deepEqual(quoteRows("“Two coins,” Wenna says, not looking up.")[0], { speech: "Two coins,", beat: "Wenna says, not looking up" });
  // Tennis: «“One,” Osric said.» answers «“Two coins,” Wenna says.» with bare attributions; «“Two.”» answers it bare too.
  assert.equal(tennisShareEn(TENNIS), 2 / 3);
  assert.equal(tennisShareEn("“One.”"), null);
  const phrases = repeatedPhrasesPerCharacterEn([`“Not a copper less,” Wenna says.\n“Fine.”`, `“Not a copper less, I said,” says Wenna.`], ["Wenna", "Osric"]);
  assert.deepEqual(phrases[0], { who: "Wenna", phrase: "not a copper", times: 2 });
  assert.ok(isHighRegister("Thou art late") && isHighRegister("Hath the tide turned?") && !isHighRegister("Shut it."));
  const drift = registerDrift([HIGH], ["King", "Wenna", "Osric"]);
  assert.equal(drift.share, 2 / 5, "thou art, hath — two of the five spoken lines (the one-word «Aye» is left out as a fragment)");
  assert.deepEqual(drift.byCharacter, [{ who: "King", high: 2, lines: 2 }, { who: "Osric", high: 1, lines: 1 }]);
  assert.equal(ngramOverlap("one two three four five six", "zero one two three four five"), 1 / 2, "one of the two 5-grams is copied");
  assert.equal(ngramOverlap("one two", "one two"), null, "too short");
  assert.equal(ngramOverlap("one two three four five", null), null, "no reference");
});

test("§6 the English set over turns: flags by tell, the over-used and LAMP markers, the table with every column; the Russian set is unchanged", () => {
  const turns = [
    { narration: `${TENNIS}\nThe silence stretched. A testament to the calm before the storm. As you know, the ethereal light was impossibly, achingly bright.`,
      flags: [{ line: "x", why: "y", tell: "meaning" }, { line: "z", why: "w", tell: "neat_ending" }] },
    { narration: HIGH, flags: [{ line: "q", why: "r", tell: "body_for_feeling" }, { line: "s", why: "t" }] },
    { narration: "Short.\nA longer paragraph of six words here." },
  ];
  const m = voiceMetrics(turns, ["Wenna", "Osric", "King"], { lang: "en", reference: "the ethereal light was impossibly achingly bright" });
  assert.equal(m.lang, "en");
  assert.equal(m.turns, 3);
  assert.equal(m.quotableFlags, 4);
  assert.equal(m.quotableChecked, 2);
  assert.equal(m.themeStatedFlags, 1);
  assert.equal(m.neatEndingFlags, 1);
  assert.equal(m.bodyForFeelingFlags, 1);
  assert.ok(m.overusedPerThousand > 0, "silence stretched, testament to");
  for (const key of ["cliche", "exposition", "purple"]) assert.ok(m.lamp[key] > 0, key);
  assert.equal(m.lamp.awkward, 0);
  assert.ok(m.lyAdverbsPer100 > 0);
  assert.ok(m.highRegisterShare > 0);
  assert.ok(m.ngramOverlap > 0, "the copied stretch is found");
  assert.ok(m.contractionRate > 0 && m.speechLines > 0);
  const table = voiceMetricsTable([{ variant: "five · A", metrics: m }, { variant: "reference · the bank (3 passages)", metrics: m, hidePhrases: true }], { lang: "en" });
  for (const column of ["Contractions /100 speech words", "Theme-stated flags", "Neat-ending flags", "Body-for-feeling flags", "Tennis", "Over-used phrases /1000", "LAMP: cliché · exposition · purple · awkward /1000",
    "High-register lines (drift)", "High register by character", "Repeated phrases per character", "5-gram overlap with the examples"]) assert.ok(table.includes(column), column);
  assert.equal(table.split("\n").length, 4);
  assert.match(table.split("\n")[3], /\| \(not shown\) \|/, "a reference row never prints phrases");
  // The Russian set keeps its columns (the voice stage's table).
  assert.match(voiceMetricsTable([{ variant: "ru", metrics: voiceMetrics([{ narration: "— Ну и что? — говорит Фрол." }], ["Фрол"]) }]), /Particles \/100 speech words/);
});

test("§6 the metrics script: --lang en over synthetic samples, the examples overlap and the reference rows from files outside the repo, phrases of the bank never printed", async () => {
  const run = promisify(execFile);
  const root = fileURLToPath(new URL("..", import.meta.url));
  const dir = await mkdtemp(join(tmpdir(), "voice-en-metrics-"));
  try {
    const sample = (voice, narration) => ({ language: "en", variant: { id: "A", voice }, turns: [{ narration, quotable: { flags: [{ line: "x", why: "y", tell: "neat_ending" }] } }] });
    await writeFile(join(dir, "s1.json"), JSON.stringify(sample("layer", TENNIS)), "utf8");
    await writeFile(join(dir, "s2.json"), JSON.stringify(sample("all", HIGH)), "utf8");
    await writeFile(join(dir, "bank.md"), `## argument · register: high\n${HIGH}\n---\n## owner's grate\nA synthetic grate passage that repeats itself, repeats itself, repeats itself.`, "utf8");
    const script = join(root, "scripts", "eval", "voice-metrics.mjs");
    const { stdout } = await run(process.execPath, ["--experimental-transform-types", "--no-warnings", script, dir, "--examples-file", join(dir, "bank.md"), "--reference", join(dir, "bank.md")], { cwd: root });
    assert.match(stdout, /\| Variant \| Turns \| Words \| Speech lines \| Contractions/);
    assert.match(stdout, /\| all · A \|/);
    assert.match(stdout, /\| layer · A \|/);
    assert.match(stdout, /\| reference · the bank \(1 passages\) \|/);
    assert.match(stdout, /\| reference · the owner's grates \(1 passages\) \|/);
    assert.match(stdout.split("\n").find((line) => line.startsWith("| all · A")), /\| 100% \|$/, "the «all» row copied the whole bank passage");
    assert.doesNotMatch(stdout.split("\n").filter((line) => line.startsWith("| reference")).join("\n"), /«/, "no phrase of the bank or the grates");
    await assert.rejects(run(process.execPath, ["--experimental-transform-types", "--no-warnings", script, dir, "--examples-file", join(root, "README.md")], { cwd: root }), /must point outside the repository/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

// --- Part 7: the replay's --lang, the English synthetic campaign and its examples ---------------------------------

test("§7 the English synthetic campaign builds, its examples file is written outside the repo only, and the replay counts it by language and refuses a turn of the other language", async () => {
  const run = promisify(execFile);
  const root = fileURLToPath(new URL("..", import.meta.url));
  const dir = await mkdtemp(join(tmpdir(), "voice-en-replay-"));
  const out = `scripts/eval/out/voice-en-1-test-${randomUUID().slice(0, 8)}.json`;
  try {
    const synthetic = join(root, "scripts", "eval", "real-replay", "synthetic.mjs");
    const built = await run(process.execPath, ["--experimental-transform-types", "--no-warnings", synthetic, "--lang", "en", "--out", out, "--examples-out", join(dir, "examples.md")], { cwd: root });
    assert.match(built.stdout, /synthetic English examples \(7 passages, written by the session\)/);
    assert.match(built.stdout, /3 synthetic snapshot\(s\) written/);
    const snapshots = JSON.parse(await readFile(join(root, out), "utf8")).snapshots;
    assert.equal(snapshots[1].payload.source.snapshot.settings.values.language, "en");
    assert.equal(snapshots[1].payload.input.input, "I go up to Bess. I tell her I remember the debt and I'll pay it, but first I need work. What's the talk on the quay?");
    await assert.rejects(run(process.execPath, ["--experimental-transform-types", "--no-warnings", synthetic, "--lang", "en", "--examples-out", join(root, "docs", "x.md")], { cwd: root }), /must point outside the repository/);
    // The examples file, counted for an English campaign: six the DM may see, the grate apart, one high passage.
    const { readExamplesFile, voiceVariant } = await import("../scripts/eval/real-replay/lib/voice.mjs");
    const examples = await readExamplesFile(join(dir, "examples.md"), "en");
    assert.deepEqual({ passages: examples.passages, grates: examples.grates, otherLanguage: examples.otherLanguage, high: examples.high }, { passages: 6, grates: 1, otherLanguage: 0, high: 1 });
    await writeFile(join(dir, "ru.md"), "## торг\nСинтетический отрывок.", "utf8");
    await assert.rejects(readExamplesFile(join(dir, "ru.md"), "en"), /no passage the DM can be shown in English/);
    assert.equal((await readExamplesFile(join(dir, "ru.md"))).passages, 1, "without a language nothing is filtered (the voice stage's behaviour)");
    // The «five» variant on the English turn: the English layer, five examples, at most one high, never the grate.
    const payload = snapshots[1].payload;
    const five = voiceVariant(payload, "five", examples);
    const context = buildDmLoopContext(five.source, five.input);
    const layer1 = context.system[0].text;
    assert.ok(layer1.includes(VOICE_LAYER_EN) && layer1.includes(VOICE_EXAMPLES_HEAD_EN));
    assert.equal((layer1.match(/<example /g) ?? []).length, 5);
    assert.ok((layer1.match(/<example [^>]*register="high"/g) ?? []).length <= 1);
    assert.doesNotMatch(layer1, /creditors|must never reach the prompt/, "the grate never reaches the prompt");
    assert.ok(context.system.at(-1).text.endsWith(VOICE_REMINDER_EN));
    const off = voiceVariant(payload, "off", null);
    assert.ok(!buildDmLoopContext(off.source, off.input).system[0].text.includes(VOICE_LAYER_EN), "off: the prompt before the voice stages");
    // The replay refuses an English turn under --lang ru before it writes anything.
    const replay = join(root, "scripts", "eval", "real-replay", "replay.mjs");
    await assert.rejects(run(process.execPath, ["--experimental-transform-types", "--no-warnings", replay, "--snapshots", out, "--turns", "2", "--variants", "A", "--voice", "layer", "--lang", "ru", "--dry"], { cwd: root }),
      /--lang ru: turn 2's campaign is English; nothing was played/);
    const ledger = await import("../scripts/eval/real-replay/lib/ledger.mjs");
    assert.equal(ledger.ledgerSpec("voiceen1").capUsd, 8, "the stage's own ledger, $8");
  } finally { await rm(dir, { recursive: true, force: true }); await rm(join(root, out), { force: true }); }
});
