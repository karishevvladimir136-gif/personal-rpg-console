// MERGE_ROUND_1 (docs/stages/MERGE_ROUND_1.md): the three round-1 branches merged into claude/play-3, the room patch of
// SHADER_DIET_1 applied, and the owner's decisions of 2026-12-08 (Part 2). Source-level and pure-model checks; no
// browser, no network, no key.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expandedSize, loadPrograms, nestedBreaks, BUDGET_TOKENS } from "../scripts/gl-check.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(path.join(ROOT, file), "utf8");

// ---- Part 1 -------------------------------------------------------------------------------------------------------

test("MERGE_ROUND_1 Part 1: both round-1 migrations are in the tree, in date order, after MERGE_PLAY_2B's", () => {
  const files = readdirSync(path.join(ROOT, "supabase/migrations")).filter((file) => file.endsWith(".sql")).sort();
  const at = (name) => files.indexOf(name);
  assert.ok(at("202612080901_merge_play_2b_choice.sql") >= 0);
  assert.ok(at("202612080911_views_1_opening_batch.sql") > at("202612080901_merge_play_2b_choice.sql"));
  assert.ok(at("202612090101_fix_play_1_card_lines.sql") > at("202612080911_views_1_opening_batch.sql"));
});

test("MERGE_ROUND_1 Part 1: the room patch is applied — the battle room is under the budget, with no nested break", async () => {
  const programs = Object.fromEntries((await loadPrograms(ROOT)).map((program) => [program.id, program]));
  // SHADER_DIET_2: the room is drawn in passes (effects-room.ts roomPasses); each pass is a program of its own
  for (const room of programs.room.passes ? programs.room.passes.map((pass) => pass.fragment) : [programs.room.fragment]) {
    // SHADER_DIET_1's report: 21.6k tokens as merged, 7.8k with docs/runs/shader-diet-1-room.patch (the same pixels)
    assert.ok(expandedSize(room).total < 9000, `room: ${expandedSize(room).total}`);
    assert.ok(expandedSize(room).total < BUDGET_TOKENS);
    assert.deepEqual(nestedBreaks(room), []);
    assert.ok(room.includes("#define ROLL min(uFigCount, 0)"), "the room declares its opaque zero");
    assert.ok(room.indexOf("#define ROLL") < room.indexOf("#ifndef ROLL"), "before NOISE");
  }
});

test("MERGE_ROUND_1 Part 1: FIX_PLAY_1's card lines reach the VIEWS_1 surface (the ribbon renders saved turns through the timeline)", () => {
  const ribbon = read("src/components/play-surface/ribbon.tsx");
  assert.match(ribbon, /<GameplayTurn turn=\{turn\}/, "the ribbon's saved turns are GameplayTurn");
  const timeline = read("src/components/registry/turn-timeline.tsx");
  assert.match(timeline, /turn\.cardLines/);
  assert.match(timeline, /turn\.outOfGame/);
  const cards = read("src/components/play-surface/turn-cards.ts");
  assert.match(cards, /turn\.cardLines/);
});

// ---- Part 2: the owner's decisions --------------------------------------------------------------------------------

const pictures = await import("../src/lib/visual-frame/pictures.ts");
const { shovSample } = await import("../src/lib/ui/preview/stage5-fixture.ts");
const { zoomStepIn, zoomStepOut, ZOOM_STEP, MAX_ZOOM } = await import("../src/lib/live2d-gl/view.ts");
const { chipAction, askAnswer } = await import("../src/components/play-surface/choice-model.ts");
const lifecycle = await import("../src/lib/live2d/engine/lifecycle.ts");
const { placeThingChanges, sheetWithThings } = await import("../src/lib/gameplay/dm-loop/place-things.ts");
const { parseSceneSheet } = await import("../src/lib/live2d/contracts.ts");
const { fallbackSheet, sheetRequest, sheetSourceOf, withRecordLasting } = await import("../src/lib/live2d/scene.ts");
const roles = await import("../src/lib/gameplay/dm-loop/roles.ts");
const { dmLoopTools } = await import("../src/lib/gameplay/dm-loop/tools.ts");

test("item 4: a new campaign starts on «on request»; an earlier save is never overwritten", () => {
  assert.equal(pictures.NEW_CAMPAIGN_FRAMES, "off", "«on request» is the stored «off»");
  assert.equal(pictures.defaultPictureSettings.frames, "off");
  const fresh = { ...pictures.defaultPictureSettings, frames: "every", revision: 0 };
  // FIX_FROM_FLAGS_1 Part 4 (flag 4): and the autopilot on — the wizard's default, for a campaign made anywhere
  assert.deepEqual(pictures.newCampaignPictureSettings(fresh), { ...fresh, frames: "off", autopilot: { ...fresh.autopilot, enabled: true }, expectedRevision: 0 }, "the unsaved defaults (the database's «every») become «on request»");
  assert.equal(pictures.newCampaignPictureSettings({ ...fresh, revision: 1 }), null, "a campaign whose settings were saved keeps them");
  assert.equal(pictures.newCampaignPictureSettings({ ...fresh, frames: "off", autopilot: { ...fresh.autopilot, enabled: true } }), null, "nothing to change");
  // both ways a campaign is born save it once, right after the creation; a failure never fails the creation
  const store = read("src/lib/server/media/pictures-store.ts");
  const start = store.slice(store.indexOf("export async function startNewCampaignPictures"), store.indexOf("/** A style version"));
  assert.match(start, /newCampaignPictureSettings\(\(await boardOf\(ctx\)\)\.settings, source\)/);
  assert.match(start, /if \(next\) await savePictureSettings\(campaignId, next\)/);
  assert.match(start, /catch \(error\)/);
  assert.match(read("src/lib/server/repository.ts"), /if \(input\.operation === "campaign\.create"\)\s*await startNewCampaignPictures\(/);
  assert.match(read("src/app/api/campaign-bootstrap/route.ts"), /if \(command\.action === "creation\.commit"[^)]*\)[^;]*\n\s*await startNewCampaignPictures\(result\.campaignId\);/, "a campaign created from a world");
});

test("item 4: the frames setting applies in every layout; the button draws one frame everywhere and never saves a setting", () => {
  const surface = read("src/components/play-surface/play-surface.tsx");
  assert.match(surface, /useLiveFrameTrigger\(liveView, play, pictures\);/, "the surface draws per turn by the setting, as Classic does");
  assert.match(surface, /<DrawFrameButton turnId=\{frameTurnId\}/, "the button on the surface");
  assert.match(surface, /<FramesSwitch \/>/, "the setting beside it");
  assert.match(surface, /inputTools=\{<>\s*\{theatre && <>[\s\S]*?aria-expanded=\{tableTools\}[\s\S]*?setTableTools\(!tableTools\)/, "Theatre exposes the table tools");
  assert.match(surface, /\{\(!theatre \|\| tableTools\) && <>\s*\{story && <StoryTools[^\n]*\n\s*<span [^\n]*<DrawFrameButton [^\n]*<FramesSwitch \/>/, "frame controls are in every surface layout, including Story and Theatre's table tools");
  assert.doesNotMatch(read("src/components/play-surface/ribbon.tsx"), /frame=\{false\}/, "the ribbon's turns show their frames");
  assert.doesNotMatch(read("src/components/play-surface/surface-box.tsx"), /turnFrames=\{false\}/, "the live turn shows its frame");
  const classic = read("src/components/registry/game-screen.tsx");
  assert.match(classic, /<DrawFrameButton turnId=\{frameTurnId\} disabled=\{!!preview\} \/>/, "Classic: the same button");
  assert.match(classic, /<FramesSwitch \/>/);
  const switcher = read("src/components/registry/frames-switch.tsx");
  const button = switcher.slice(switcher.indexOf("export function DrawFrameButton"), switcher.indexOf("/** Item 10: asks the server for the opening batch"));
  assert.match(button, /data-testid="draw-frame"/);
  assert.match(button, /pictures\.send\("pictures\.frame", \{ operationId: id, trigger: "redraw" \}\)/, "one frame, a redraw — the server draws it with frames «on request» too");
  assert.doesNotMatch(button, /pictures\.settings|frames:|autopilot\.save/, "the button never saves a setting");
  const trigger = read("src/components/registry/live-frames.tsx");
  assert.match(trigger.slice(trigger.indexOf("export function useLiveFrameTrigger")), /if \(settings === "off"\) return;/, "«on request» draws nothing on its own");
});

const sample = shovSample.snapshot();
const batchBoard = (count = 0, cap = 60) => pictures.parsePictureBoard({ campaignId: sample.campaign.id, worldId: null,
  settings: { frames: "off", quality: "fast", dailyCap: cap, autopilot: { enabled: true, items: true, portraits: true, figures: true, places: true, holdings: true, autoAccept: true, provider: "fal", openingBatch: true }, models: {}, revision: 1 },
  today: { count, costUsdMicros: 0 }, styles: [], pictures: [], profiles: [] });

test("item 5: the opening batch stays on; its line shows the count and the cost before it runs", () => {
  assert.equal(pictures.defaultPictureAutopilot.openingBatch, true, "on by default");
  const board = batchBoard(3);
  const batch = pictures.openingBatchPlan(sample, board);
  assert.ok(batch.plan.length >= 3, `the starting set: ${batch.plan.length}`);
  const estimate = pictures.openingBatchEstimate(batch, board);
  const model = pictures.modelForTier("quality", board.settings);
  assert.equal(estimate.count, batch.plan.length);
  assert.equal(estimate.model, model, "the model the batch draws with (the quality tier, as queueAnchor)");
  assert.equal(estimate.modelLabel, pictures.pictureModel(model).label);
  const floor = batch.plan.reduce((sum, row) => sum + pictures.pictureCostUsdMicros("quality", row.composition, model, 0), 0);
  assert.ok(estimate.usdMicros >= floor && estimate.usdMicros > 0, `${estimate.usdMicros} µ$ (no references: ${floor})`);
  const usd = `$${(estimate.usdMicros / 1e6).toFixed(2)}`;
  assert.equal(pictures.openingBatchWords(estimate, false),
    `Drawing the starting set: ${estimate.count} pictures ≈ ${usd} at ${estimate.modelLabel}, ${3 + estimate.count} of the daily cap of 60`);
  assert.match(pictures.openingBatchWords(estimate, true), new RegExp(`^Рисую стартовый набор: ${estimate.count} картин(ок|ки|ка) ≈ \\${usd} на `));
  assert.match(pictures.openingBatchWords({ ...estimate, count: 1 }, false), /: 1 picture ≈/);
  // the line: the estimate is set before the request that starts the batch
  const hook = read("src/components/registry/frames-switch.tsx");
  const body = hook.slice(hook.indexOf("export function useOpeningBatch"), hook.indexOf("/** The panel line of the batch"));
  const estimateIndex = body.indexOf("setEstimate(quote.estimate)");
  assert.ok(estimateIndex !== -1 && estimateIndex < body.indexOf('send("pictures.opening"'), "the count and the cost first");
  assert.match(hook, /batch\.estimate \? openingBatchWords\(batch\.estimate, ru\)/);
});

test("item 6: Town «fit» shows the whole map with its bands; the filled view is a zoom step above it, never the minimum", () => {
  const cover = 1.62;
  assert.equal(zoomStepOut(cover, cover), 1, "«−» from the filled view: the whole map");
  assert.equal(zoomStepIn(1, cover), cover, "«+» from the whole map: the filled view");
  assert.equal(zoomStepOut(cover * ZOOM_STEP, cover), cover, "back down through the filled view");
  assert.equal(zoomStepOut(cover * 1.2, cover), cover);
  assert.ok(Math.abs(zoomStepIn(cover, cover) - cover * ZOOM_STEP) < 1e-9);
  assert.equal(zoomStepIn(MAX_ZOOM * cover, cover, MAX_ZOOM * cover), MAX_ZOOM * cover);
  // without a stop (the battle grid, the scene): plain steps, as before
  assert.equal(zoomStepIn(1), ZOOM_STEP);
  assert.equal(zoomStepOut(ZOOM_STEP), 1);
  const region = read("src/components/live2d/engine/gl-region.tsx");
  assert.match(region, /usePanZoom\(wrap, fit, state\.anchorId, \{ start: cover, max: MAX_ZOOM \* cover \}\)/, "the map opens filled");
  assert.match(region, /regionRect\(size\.w, size\.h, size\.dpr, panZoom\.view\)/, "zoom 1 is the whole map (no cover factor under it)");
  assert.doesNotMatch(region, /zoom: panZoom\.view\.zoom \* cover/);
  const controls = read("src/components/live2d/engine/zoom-controls.tsx");
  assert.match(controls, /onClick=\{panZoom\.stepOut\}/);
  assert.match(controls, /onClick=\{panZoom\.stepIn\}/);
  assert.match(controls, /data-testid="zoom-fit"[^>]*disabled=\{zoom <= 1\.001\} onClick=\{panZoom\.reset\}/, "«fit» is zoom 1");
  assert.match(read("src/components/live2d/engine/use-pan-zoom.ts"), /reset: \(\) => apply\(VIEW_ONE\)/);
});

test("item 7: Story drops the shell's header — the breadcrumb heads the rail, the model and save controls sit in the input card", () => {
  const shell = read("src/components/registry/shell.tsx");
  assert.match(shell, /const iconNav = surfaceLayout === "story" && active\?\.id === "game";/);
  assert.match(shell, /\{!iconNav && \(\s*<header className=\{s\.header\}>/, "no header above the story column");
  assert.match(shell, /export function CampaignCrumbs/);
  const surface = read("src/components/play-surface/play-surface.tsx");
  const rail = surface.slice(surface.indexOf('data-testid="story-rail"'));
  assert.ok(rail.indexOf('data-testid="story-rail-top"') < rail.indexOf("className={s.railHead}"), "the rail's top");
  assert.match(rail, /<CampaignCrumbs data=\{data\} gameHref=\{href\("game"\)\} \/>/);
  assert.match(rail, /<MusicControl campaignId=\{campaignId\} compact \/>/, "the header's music control goes with it");
  const tools = read("src/components/play-surface/story-rail.tsx");
  assert.match(tools, /data-testid="story-model"/, "the model chip (there already)");
  assert.match(tools, /data-testid="story-save"[^>]*aria-label=\{c\("Сохранить игру", "Save game"\)\}/, "the save control");
  assert.match(surface, /savesHref=\{href\("saves"\)\}/);
});

test("item 8: the yes / no chip of a resource question sends at once — one click, no text in the box", () => {
  const ask = { options: ["Yes", "No"], ask: "Spend the rod's daily fireball on the boat?" };
  assert.deepEqual(chipAction(ask, "Yes"), { kind: "send", text: askAnswer(ask.ask, "Yes") });
  assert.equal(chipAction(ask, "Yes").text, "Yes: spend the rod's daily fireball on the boat.");
  assert.deepEqual(chipAction({ options: ["the door", "the window"] }, "the door"), { kind: "write", text: "the door" }, "any other choice is written for the player");
  assert.deepEqual(chipAction({ options: ["a", "b"], split: 3 }, "a"), { kind: "add", option: "a" }, "a split counts");
  const chips = read("src/components/play-surface/choice-chips.tsx");
  assert.match(chips, /else if \(action\.kind === "send"\) onSend\(action\.text\);/);
});

test("items 9, 11, 12: the three layer-1 lines (EN and RU) reach the DM and the writer", () => {
  const en = {
    time: "Time and exposure are not resources: a resource is a thing that counts down on the sheet — a slot, a charge, coin, hit points; a minute of attention or being seen is a cost that is named, never asked.",
    roll: "Roll first, then tell what the roll found. When a check is called for, the card comes before the findings, and the prose after it tells what the roll came to.",
    threshold: "What appears does not act further until the hero answers",
  };
  const ru = { time: "Время и то, что тебя видят, — не ресурсы", roll: "Сначала бросок, потом то, что он нашёл.", threshold: "То, что появилось, не действует дальше, пока герой не ответил" };
  for (const [name, text] of Object.entries(en)) {
    assert.ok(roles.dmRoleText(false).includes(text), `the DM (EN): ${name}`);
    assert.ok(roles.writerRoleText(false).includes(text), `the writer (EN): ${name}`);
  }
  for (const [name, text] of Object.entries(ru)) {
    assert.ok(roles.dmRoleText(true).includes(text), `the DM (RU): ${name}`);
    assert.ok(roles.writerRoleText(true).includes(text), `the writer (RU): ${name}`);
  }
  // item 9 sits in the ruling rule; item 12 in the threshold rule; item 11 is one line of its own
  const ruling = roles.dmRoleText(false).split("\n").find((line) => line.includes(en.time));
  assert.match(ruling, /ruling|Ruling|check/);
  assert.equal(roles.dmRoleText(false).split("\n").filter((line) => line.includes("Roll first, then tell what the roll found")).length, 1);
});

const sheet = (lasting) => parseSceneSheet({ summary: "A narrow quay.", light: "lanterns", timeOfDay: "night", weather: "rain", never: [], crowded: false, people: [],
  features: [{ key: "crates", label: "Crates", kind: "object", description: "Stacked crates.", brief: "stacked crates", mustShow: true, targetLocationId: null, shape: "crate", state: null },
    { key: "door", label: "Door", kind: "entrance", description: "The warehouse door.", brief: "a door", mustShow: true, targetLocationId: null, shape: "door", state: "closed" }],
  ...(lasting ? { lasting } : {}) });

test("item 10: the repaint rule's third trigger — a lasting change written to the place's record repaints it; the hour band and the weather stay; a turn alone never", () => {
  const before = sheet(null), after = sheet(["the crates by the door are gone", "a scorch on the stones"]);
  assert.deepEqual(after.lasting, ["the crates by the door are gone", "a scorch on the stones"], "the sheet keeps the record's lines");
  const diff = lifecycle.sheetDiff(before, after);
  assert.deepEqual(diff.record, { added: ["the crates by the door are gone", "a scorch on the stones"], removed: [] });
  assert.deepEqual(lifecycle.placeChanged(diff), { changed: true, what: ["record"] });
  assert.deepEqual(lifecycle.repaintPolicy(diff), { action: "full", changed: ["record"] }, "a full repaint");
  assert.deepEqual(lifecycle.repaintPolicy(lifecycle.sheetDiff(after, sheet(["A scorch on the stones", "the crates by the door are gone"]))), { action: "none", layers: [] }, "the same lines: nothing");
  // the two triggers that were there stay
  assert.equal(lifecycle.repaintPolicy({ timeOfDay: { from: "day", to: "night" } }).action, "full");
  assert.equal(lifecycle.repaintPolicy({ weather: { from: "clear", to: "rain" } }).action, "full");
  // a turn alone — people moving, the light's words, a request in words — never repaints
  assert.equal(lifecycle.repaintPolicy({ figures: [{ name: "Ardal", change: "moved" }], light: { from: "a", to: "b" }, request: "draw a new picture" }).action, "none");
  // a thing's state stays a patch round it
  assert.equal(lifecycle.repaintPolicy({ features: [{ key: "door", change: "state", from: "closed", to: "broken" }] }).action, "patch");
  // the painter reads the lines
  const prompt = lifecycle.placePaintPrompt({ placeName: "The quay", sheet: after, positions: { crates: { x: 0.2, y: 0.5 } }, styleWords: "ink", hasStyleImage: false });
  assert.match(prompt, /The place as it is now \(paint these\): the crates by the door are gone; a scorch on the stones\./);
  // after the commit: the turn's lines reach the sheet as a new revision (sheetWithThings), with no thing state needed
  const receipts = [{ call: { name: "upsert_place" }, result: { ok: true, value: { id: "p1", lasting: ["a scorch on the stones"] } } }];
  assert.deepEqual(placeThingChanges(receipts), [{ locationId: "p1", things: [], lasting: ["a scorch on the stones"] }]);
  assert.deepEqual(sheetWithThings(before, [], ["a scorch on the stones"]).lasting, ["a scorch on the stones"]);
  assert.equal(sheetWithThings(after, [], ["A scorch on the stones"]), null, "a line the sheet holds: no new revision");
  // a sheet written later from the records carries the record's lines (the model's or the fallback)
  const source = { place: { id: "p1", name: "The quay", description: "A quay." }, exits: [], present: [], passages: [], timeOfDay: null, language: "en", lasting: ["a scorch on the stones"] };
  assert.deepEqual(fallbackSheet(source).lasting, ["a scorch on the stones"]);
  assert.deepEqual(withRecordLasting({ ...before, lasting: ["made up"] }, source).lasting, ["a scorch on the stones"], "the record is the authority");
  assert.match(sheetRequest(source).user, /Lasting changes on record \(the place shows them now\): a scorch on the stones\./);
  const snap = shovSample.snapshot();
  const place = snap.locations[0];
  const withDetail = { ...snap, locations: snap.locations.map((row) => (row.id === place.id ? { ...row, detail: { ...(row.detail ?? {}), lasting: ["the door broken"] } } : row)) };
  assert.deepEqual(sheetSourceOf(withDetail, place.id).lasting, ["the door broken"]);
  // the tool
  const tool = dmLoopTools.find((row) => row.name === "upsert_place");
  assert.ok(tool.parameters.properties.lasting, "upsert_place lasting");
  assert.ok(roles.MAP_RECORDS.includes("upsert_place lasting"));
  assert.ok(roles.MAP_RECORDS_RU.includes("upsert_place lasting"));
});

test("item 10: a DM turn's upsert_place lasting goes on the place's record and reaches the sheet after the commit", async () => {
  const { loopCampaign } = await import("./dm-loop-fixture.mjs");
  const c = await loopCampaign();
  try {
    const place = (await c.state()).publicState.current_location_id;
    const events = [];
    const turn = await c.turn("I kick the crates into the water.", [
      { text: "The crates go over the edge one by one; the lantern you dropped leaves a scorch on the stones.", toolCalls: [
        { name: "upsert_place", arguments: { ref: place, lasting: ["the crates by the door are gone", "a scorch on the stones"] } },
        { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } },
      ] },
    ], { deps: { afterCommit: async (event) => { events.push(event); } } });
    assert.equal(turn.result.status, "committed", JSON.stringify(c.errors));
    const receipts = (await c.row(turn.input.operationId)).checkpoint.dmLoop.receipts;
    assert.ok(receipts[0].result.ok, JSON.stringify(receipts[0].result));
    assert.deepEqual(receipts[0].result.value.lasting, ["the crates by the door are gone", "a scorch on the stones"]);
    const record = await c.f.one("select detail from public.rpg_locations where id=$1", [place]);
    assert.deepEqual(record.detail.lasting, ["the crates by the door are gone", "a scorch on the stones"], "written to the place's record");
    assert.deepEqual(events.at(-1)?.thingChanges, [{ locationId: place, things: [], lasting: ["the crates by the door are gone", "a scorch on the stones"] }],
      "after the commit the place's sheet is asked for a new revision");
    // the same line again is no new change
    const again = await c.turn("I look at the scorch.", [
      { text: "The scorch is still there.", toolCalls: [
        { name: "upsert_place", arguments: { ref: place, lasting: ["A scorch on the stones"] } },
        { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } },
      ] },
    ], { deps: { afterCommit: async (event) => { events.push(event); } } });
    assert.equal(again.result.status, "committed", JSON.stringify(c.errors));
    assert.equal((await c.row(again.input.operationId)).checkpoint.dmLoop.receipts[0].result.value.lasting, undefined);
    assert.deepEqual((await c.f.one("select detail from public.rpg_locations where id=$1", [place])).detail.lasting.length, 2);
  } finally { await c.f.db.close(); }
});
