// PICTURE_COMPOSER_1 (docs/stages/PICTURE_COMPOSER_1.md on claude/handoff): a picture composed by hand from the scene's
// records — the panel's rows and defaults, the model and its price before the button, the aspects, the brief (requestFrame's
// records frame with the hand's choices on top), the frame it lands as, «Redraw» keeping the choices, and the charge the
// ledger records equal to the price shown. No model call, no network: fal is a fake fetcher; the SQL is the app's own.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import {
  aspectsFor, COMPOSER_ASPECTS, composedSizeOf, composerModels, composerPeopleIds, composerPriceUsdMicros, composerScene, composerSize, parseComposerChoice, priceLabel,
} from "../src/lib/visual-frame/composer.ts";
import { compileRecordsFrame } from "../src/lib/visual-frame/prompt-compiler.ts";
import { defaultPictureSettings, PICTURE_MODELS } from "../src/lib/visual-frame/pictures.ts";
import { DESK_TURN, QUAY_TURN } from "./picture-composer-fixture.mjs";

const src = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const KLEIN = "fal-ai/flux-2/klein/9b";
// --- Part 1: the panel's numbers -------------------------------------------------------------------------------------
test("Part 1: the aspects every model takes, the size each is drawn at, the price before the button", () => {
  assert.deepEqual([...COMPOSER_ASPECTS], ["square", "4:3", "3:4", "16:9", "9:16"]);
  for (const model of PICTURE_MODELS) assert.deepEqual([...aspectsFor(model.id)], [...COMPOSER_ASPECTS], `${model.id} takes the five aspects`);
  assert.deepEqual([...aspectsFor("no-such-model")], []);
  assert.deepEqual(COMPOSER_ASPECTS.map((aspect) => composerSize(KLEIN, aspect)), ["square_hd", "landscape_4_3", "portrait_4_3", "landscape_16_9", "portrait_16_9"]);
  assert.equal(composerSize("gpt-image-2.5-sunburst", "16:9"), "landscape_16_9_hd", "GPT Image draws wide at its near-megapixel size");
  assert.equal(composerSize("gpt-image-2.5-sunburst", "3:4"), "portrait_4_3");
  // klein 9B (MERGE_ROUND_2 decision 11: as fal bills it — the ledger's own rule): every aspect is under a megapixel, and
  // an edit bills each of its four references as a megapixel of input too: 5 MP at $0.011; without references, 1 MP at $0.006
  for (const aspect of COMPOSER_ASPECTS) assert.equal(composerPriceUsdMicros(KLEIN, aspect, 4), 55_000);
  for (const aspect of COMPOSER_ASPECTS) assert.equal(composerPriceUsdMicros(KLEIN, aspect, 0), 6_000);
  assert.equal(priceLabel(17_000, true), "$0.017");
  assert.equal(priceLabel(40_000, false), "≈ $0.04");
  // the frames' model (the default live tier: GPT Image 2.5 Sunburst, about $0.04) and the cheaper one beside it
  const offered = composerModels(defaultPictureSettings, "square", 0);
  assert.equal(offered.frames.id, "gpt-image-2.5-sunburst");
  assert.equal(offered.frames.priceUsdMicros, 40_000);
  assert.equal(offered.frames.exact, false, "GPT Image is settled to its usage afterwards: «about»");
  assert.deepEqual([offered.cheaper?.id, offered.cheaper?.priceUsdMicros, offered.cheaper?.exact], [KLEIN, 6_000, true]);
  assert.equal(composerModels({ ...defaultPictureSettings, models: { fast: KLEIN } }, "4:3", 0).cheaper, null, "nothing cheaper beside klein itself");
  assert.equal(composerModels({ ...defaultPictureSettings, quality: "quality", models: { quality: "fal-ai/flux-2-pro" } }, "4:3", 0).frames.id, "fal-ai/flux-2-pro", "the frames' model follows the live tier");
  assert.deepEqual(composerPeopleIds("h", ["c", "h"], ["n", "c"]), ["h", "c", "n"], "the hero, the companions present, the others present — once each");
  assert.equal(composedSizeOf({ composer: { choice: { aspect: "3:4" } } }, KLEIN), "portrait_4_3");
  assert.equal(composedSizeOf({ who: [] }, KLEIN), null, "every other picture keeps its composition's size");
});

test("Part 1: the hand's choice as the server takes it — record ids, one line, a known aspect and model", () => {
  const ok = { operationId: randomUUID(), people: [randomUUID()], placeId: randomUUID(), items: [], line: "  tense   standoff at the desk ", aspect: "4:3", model: KLEIN };
  assert.deepEqual(parseComposerChoice(ok), { ...ok, line: "tense standoff at the desk" });
  assert.equal(parseComposerChoice({ ...ok, line: "one\ntwo" }), null, "one line");
  assert.equal(parseComposerChoice({ ...ok, line: "x".repeat(201) }), null);
  assert.equal(parseComposerChoice({ ...ok, aspect: "2:1" }), null);
  assert.equal(parseComposerChoice({ ...ok, model: "dall-e" }), null);
  assert.equal(parseComposerChoice({ ...ok, extra: 1 }), null, "nothing but the choice");
  assert.equal(parseComposerChoice({ ...ok, people: ["Rowan"] }), null, "ids, never names");
  assert.equal(parseComposerChoice({ ...ok, people: [ok.people[0], ok.people[0]] }), null);
  assert.equal(parseComposerChoice({ ...ok, people: [], placeId: null, line: "" }), null, "something to draw");
  assert.ok(parseComposerChoice({ ...ok, people: [], placeId: null, line: "", items: [randomUUID()] }));
});

// --- Part 2: the brief -----------------------------------------------------------------------------------------------
test("Part 2: the scene's text — the last turn's moment, the line as the director's note, replaced only when the moment names someone left out", () => {
  const people = [{ id: "h", name: "Rowan" }, { id: "c", name: "Ilsa Marrow" }, { id: "t", name: "Tamsin Vale" }];
  const plain = composerScene({ narration: DESK_TURN, line: "", inFrame: people.slice(0, 2), people, heroId: "h" });
  assert.equal(plain.replaced, false);
  assert.equal(plain.note, null);
  assert.ok(plain.action.startsWith("You set the wet satchel on Ilsa Marrow's desk"), "the moment is the turn's first paragraph");
  assert.ok(!plain.action.includes("rain keeps on"), "the first paragraph only");
  const noted = composerScene({ narration: DESK_TURN, line: "tense", inFrame: people.slice(0, 2), people, heroId: "h" });
  assert.deepEqual([noted.action === plain.action, noted.note, noted.replaced], [true, "tense", false], "the line goes on top");
  const left = composerScene({ narration: DESK_TURN, line: "from the doorway, looking in", inFrame: [people[2]], people, heroId: "h" });
  assert.deepEqual([left.action, left.note, left.replaced, left.outside.sort()], ["from the doorway, looking in", null, true, ["c", "h"]], "the hero («you») and the clerk are out: the line replaces the moment");
  const quay = composerScene({ narration: QUAY_TURN, line: "watching", inFrame: [people[2]], people, heroId: "h" });
  assert.deepEqual([quay.note, quay.replaced], ["watching", false], "a moment of the companion alone keeps the companion's moment");
});

test("Part 2: without a note every records frame is exactly as before; with one it follows the scene", () => {
  const input = { modelId: KLEIN, shot: { who: ["Rowan"], action: "the hero reads the ledger", where: "a clerk's office", angle: "medium shot", mood: "" }, style: "Ink and wash.",
    people: [{ name: "Rowan", entity: { id: "h", kind: "player", conditions: [] }, appearance: "a lean courier" }], items: [], references: [{ id: "p", role: "face", entityId: "h" }], maxReferences: 4 };
  const before = compileRecordsFrame(input);
  assert.deepEqual(compileRecordsFrame({ ...input, note: null }), before);
  assert.doesNotMatch(before.prompt, /Director's note/);
  const noted = compileRecordsFrame({ ...input, note: "tense" });
  assert.match(noted.prompt, /^A cinematic story illustration of one moment: the hero reads the ledger\. Director's note — the shot follows it: tense\. /);
  assert.equal(noted.prompt.replace(" Director's note — the shot follows it: tense.", ""), before.prompt, "nothing else moves: the identity locks unchanged");
});

// --- Parts 1–3 over the real SQL (a child process: the server modules need Node's type transform) ----------------------
test("Parts 1–3: the panel's rows, the composed frame, its brief and size, the charge equal to the price shown, «Redraw» keeping the choices", { timeout: 300_000 }, () => {
  const out = execFileSync(process.execPath, ["--experimental-transform-types", "--no-warnings", "tests/picture-composer-integration.mjs"], {
    cwd: new URL("..", import.meta.url), encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 280_000 });
  assert.match(out, /picture-composer integration: ok/);
});

test("Part 2: the server wiring — the action, no automatic check, the aspect in the job, «Redraw» through the composer", () => {
  assert.match(src("src/app/api/visual-frame/route.ts"), /case "pictures\.compose": return composeFrame\(campaignId, input, schedule\);/);
  assert.match(src("src/lib/ui/pictures-client.ts"), /\| "pictures\.compose"/);
  const service = src("src/lib/server/media/pictures-service.ts");
  assert.match(service, /picture\.kind === "frame" && picture\.trigger !== "manual"\) \{\s*const redrawId = await reviewFrame/);
  const frame = service.slice(service.indexOf("async function requestFrameUnlogged"), service.indexOf("const existing = framesOfTurn(board, operationId);"));
  assert.ok(frame.indexOf("composedRedrawWith(") < frame.indexOf("const frames = board.settings.frames;"), "a composed frame's redraw is the composer's");
  assert.match(src("src/lib/visual-frame/picture-job.ts"), /const size = composedSizeOf\(shot, model\) \?\? pictureSizeFor\(model, composition\);/);
  // the composer calls no model: no Anthropic key, no shot or brief model in its path
  const compose = service.slice(service.indexOf("export async function composeFrameWith"), service.indexOf("const composeDeps"));
  assert.doesNotMatch(compose, /anthropicApiKey|buildShot|buildBrief|directFrame/);
});

test("Part 1: the panel on the game screen — the Classic turn tools, the Story toolbar, the picture panel; its rows, style, model, aspect, line, the priced button", () => {
  const panel = src("src/components/registry/picture-composer.tsx");
  for (const id of ["compose-open", "picture-composer", "compose-row", "compose-style", "compose-model", "compose-aspect", "compose-line", "compose-hint", "compose-draw", "compose-budget"])
    assert.match(panel, new RegExp(`data-testid="${id}"`), `the panel has ${id}`);
  // the rows from the records, the defaults and the budget of the model chosen; the style card always on, never uploaded here
  assert.match(panel, /composerRows\(\{ snapshot: data, board, peopleIds, heroId, narration, model: pickedId \}\)/);
  assert.match(panel, /<input type="checkbox" checked disabled aria-label=\{c\("Стиль кампании — всегда", "The campaign's style — always"\)\} \/>/);
  assert.doesNotMatch(panel, /type="file"/, "no upload in the panel");
  // the frames' model and a cheaper one beside it, priced before the button; the button carries the live price
  assert.match(panel, /\[offer\.frames, \.\.\.\(offer\.cheaper \? \[offer\.cheaper\] : \[\]\)\]\.map/);
  assert.match(panel, /data-testid="compose-draw" data-price-micros=\{model\.priceUsdMicros\}/);
  assert.match(panel, /`Draw · \$\{priceLabel\(model\.priceUsdMicros, model\.exact\)\}`/);
  assert.match(panel, /COMPOSER_ASPECTS\.map/);
  assert.match(panel, /maxLength=\{COMPOSER_LINE_MAX\}/);
  // the hand's choice goes as pictures.compose for the current turn; a toggled row's anchor is the reference
  assert.match(panel, /pictures\.send\("pictures\.compose", choice\)/);
  assert.match(panel, /const choice = \{ operationId: turnId, people: peopleOn\.map\(\(row\) => row\.id\), placeId: rows\.place && isOn\(rows\.place\) \? rows\.place\.id : null,/);
  // the three openers
  assert.match(src("src/components/registry/game-screen.tsx"), /<PictureComposer data=\{data\} play=\{play\} live=\{live\} where="tools" \/>/);
  assert.match(src("src/components/registry/live-frames.tsx"), /<PictureComposer data=\{data\} play=\{play\} live=\{live\} where="panel" \/>/);
  const surface = src("src/components/play-surface/play-surface.tsx");
  assert.match(surface, /<PictureComposer data=\{data\} play=\{play\} live=\{liveView\} where="story" className=\{s\.toolChip\} onQueued=/);
  assert.match(surface, /<StoryTools [^>]*composer=\{theatre \? undefined : storyComposer\}/);
  assert.match(surface, /\{\(toolsFit \|\| tableTools\) && storyComposer\}/, "The illustrated view mounts a single composer, behind Table tools on phones");
  assert.match(src("src/components/play-surface/story-rail.tsx"), /\{composer\}\n {4}<\/span>/);
  // Story: the picture opens over the story as the scene does
  assert.match(surface, /\{story && composed && <ComposedOverlay composed=\{composed\} onClose=\{\(\) => setComposed\(null\)\} \/>\}/);
  assert.match(surface, /className=\{s\.sceneOverlay\} role="dialog" aria-modal="true" aria-label=\{c\("Составленный кадр", "The composed picture"\)\} data-testid="story-composed"/);
});
