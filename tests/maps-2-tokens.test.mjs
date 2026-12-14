// MAPS_2 Part 2 (docs/stages/MAPS_2.md «TOKENS»): faces on the discs everywhere — the portraits of the people present
// drawn first, a token picture per foe kind (cached by kind, at the cheap model), the town walker gone where the discs
// stand, the disc sizes (32 px on the Town tab, 40 px on the place from above, the fight's as it is). Synthetic records
// only; the picture SQL on PGlite; no paid call.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const src = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src");
const asTs = (file) => [file, `${file}.ts`, `${file}.tsx`, path.join(file, "index.ts")].find((row) => existsSync(row) && statSync(row).isFile());
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "server-only") return { url: "data:text/javascript,export {}", shortCircuit: true };
    if (/^next\/[a-z-]+$/.test(specifier)) return next(`${specifier}.js`, context);
    if (specifier.startsWith("@/")) { const file = asTs(path.join(SRC, specifier.slice(2))); if (file) return next(pathToFileURL(file).href, context); }
    if (specifier.startsWith(".") && context.parentURL?.startsWith("file:") && !path.extname(specifier)) {
      const file = asTs(path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier));
      if (file) return next(pathToFileURL(file).href, context);
    }
    return next(specifier, context);
  },
});
const { foeKindOf, foeTokenOf, kindTokenPlan, kindTokens, normalKind, recordLine } = await import("../src/lib/visual-frame/foe-kinds.ts");
const { openingSet, parsePictureBoard, planAutopilot, presentPortraits, COMPOSITIONS } = await import("../src/lib/visual-frame/pictures.ts");
const { COMPOSITION_SIZE, falSubjectPrompt } = await import("../src/lib/visual-frame/fal-image.ts");
const { parseCombatant, combatantJson } = await import("../src/lib/live2d/battle/contracts.ts");
const { fightTokensOf, battleStateOf } = await import("../src/components/play-surface/surface-states.ts");
const { battlePreview } = await import("../src/lib/ui/preview/live2d-battle-fixture.ts");
const { setup } = await import("./universal-bootstrap-fixture.mjs");

const pic = (over) => ({ id: crypto.randomUUID(), kind: "anchor", subjectKind: "entity", subjectId: crypto.randomUUID(), composition: "token", timeline: { timelineId: crypto.randomUUID(), epoch: 1 }, version: 1,
  status: "ready", hidden: false, model: "fal-ai/flux-2/klein/9b", tier: "fast", trigger: "autopilot", styleVersionId: "s1", width: 1024, height: 1024, costUsdMicros: 22_000, elapsedMs: 1, error: null,
  createdAt: "2026-12-08T10:00:00.000Z", readyAt: "2026-12-08T10:00:05.000Z", caption: "constable", review: null, ...over });

test("Part 2: a foe's kind — the stat block's name on record, else the public name without its count; the kind's record line; one token per kind, never twice", () => {
  assert.equal(foeKindOf({ kind: "Dock Hand", name: "Harl" }), "dock hand");
  assert.equal(foeKindOf({ kind: null, name: "Wolf 2" }), "wolf");
  assert.equal(foeKindOf({ kind: "", name: "Wolf #3" }), "wolf");
  assert.equal(foeKindOf({ name: "Bandit B" }), "bandit");
  assert.equal(foeKindOf({ name: "Хват" }), "хват", "a named foe with no kind on record is its own kind");
  assert.equal(normalKind("  A   very long kind name that goes on and on past the forty-character room "), "a very long kind name that goes on and o");
  assert.equal(recordLine("A town constable in a dented helm. He hates the night shift."), "A town constable in a dented helm.");
  const foes = [
    { entityId: "e1", name: "Constable Harl", kind: "constable", details: "" },
    { entityId: "e2", name: "Constable Bree", kind: "constable", details: "Of the watch, with a lantern on a pole. Young." },
    { entityId: "e3", name: "Dock hand 2", kind: null, details: "A broad dock hand." },
    { entityId: "e4", name: "Grey wolf", kind: "wolf", details: "A lean wolf." },
  ];
  const plan = kindTokenPlan({ foes, board: { pictures: [] }, styleId: "s1" });
  assert.deepEqual(plan, [{ kind: "constable", entityId: "e2", line: "Of the watch, with a lantern on a pole." }, { kind: "dock hand", entityId: "e3", line: "A broad dock hand." }, { kind: "wolf", entityId: "e4", line: "A lean wolf." }]);
  // ready, in work, or tried in this style: not again; a failure in an older style may be tried in the new one
  const board = { pictures: [pic({ caption: "constable" }), pic({ caption: "Dock Hand", status: "generating" }), pic({ caption: "wolf", status: "failed", styleVersionId: "old" })] };
  assert.deepEqual(kindTokenPlan({ foes, board, styleId: "s1" }).map((row) => row.kind), ["wolf"]);
  assert.deepEqual(kindTokenPlan({ foes, board: { pictures: [...board.pictures, pic({ caption: "wolf", status: "failed", styleVersionId: "s1" })] }, styleId: "s1" }), []);
  // the cache by kind: the newest ready token of each kind; a portrait of the foe's own wins over the kind's
  const older = pic({ caption: "constable", createdAt: "2026-12-07T10:00:00.000Z" }), newer = pic({ caption: "constable" });
  const tokens = kindTokens({ pictures: [older, newer, pic({ caption: "wolf", status: "queued" }), pic({ composition: "portrait", caption: null })] });
  assert.deepEqual([...tokens.keys()], ["constable"]);
  assert.equal(tokens.get("constable").id, newer.id);
  assert.equal(foeTokenOf({ portrait: null, kind: "constable", tokens }).by, "kind");
  const own = pic({ composition: "portrait", caption: null });
  assert.equal(foeTokenOf({ portrait: own, kind: "constable", tokens }).picture.id, own.id);
  assert.equal(foeTokenOf({ portrait: null, kind: "wolf", tokens }), null);
});

test("Part 2: the token picture — its own composition, square, at the cheap tier; the prompt is the kind and its record line in the campaign's style, one typical member, no name", () => {
  assert.ok(COMPOSITIONS.includes("token"));
  assert.equal(COMPOSITION_SIZE.token, "square_hd");
  const prompt = falSubjectPrompt({ composition: "token", name: "constable", description: "A town constable in a dented kettle helm.", style: "Hand-painted, muted slate and rust." });
  assert.match(prompt, /^Head-and-shoulders portrait for a round game token: one typical member of the kind named below, exactly what its description says it is — a person is an ordinary human person with a human face, an animal is that animal;/);
  assert.doesNotMatch(prompt, /an animal: its head/);
  assert.match(prompt, /Subject: constable\./);
  assert.match(prompt, /Description: A town constable in a dented kettle helm\./);
  assert.match(prompt, /Art style: Hand-painted, muted slate and rust\./);
  assert.match(prompt, /No text, letters/);
  const service = src("src/lib/server/media/pictures-service.ts");
  assert.match(service, /tier: "fast", trigger: "autopilot", model, styleVersionId: style\?\.id \?\? null, shot: null, prompt, referenceIds, caption: row\.kind,/);
  // MERGE_ROUND_2 decision 11: the kinds' tokens are cut out by Nano Banana 3 (in place of the fast tier's model)
  assert.match(service, /const model = TOKEN_CUTTER_MODEL;/);
  assert.match(service, /if \(!autopilot\.enabled \|\| autopilot\.provider !== "fal"\) return \{ status: "off" as const/);
  assert.match(src("src/app/api/visual-frame/route.ts"), /case "pictures\.kinds": return queueKindTokens\(campaignId, schedule\);/);
  const migration = src("supabase/migrations/202612090200_maps_2_kind_tokens.sql");
  assert.match(migration, /'spell','token'\)\);/);
  assert.match(migration, /pictures_token_subject check \(composition <> 'token' or \(subject_kind = 'entity' and kind = 'anchor' and caption is not null\)\)/);
});

test("Part 2: the stat block's name rides on the fight's record — the combat tool takes it with the stat block row, the combatant keeps it", () => {
  const tools = src("src/lib/gameplay/dm-loop/tools.ts");
  assert.match(tools, /kind: opt\(str\("The stat block's name as the hero would name what they see \(constable, dock hand, wolf\); public\.", 40\)\) \}\), description: "start: stat blocks of enemies and animals\." \}\),/);
  const back = parseCombatant(combatantJson(parseCombatant({ side: "foe", kind: "  dock   hand " })));
  assert.equal(back.kind, "dock hand");
  assert.equal(parseCombatant({ side: "foe" }).kind, undefined);
});

test("Part 2: the combat start keeps the stat block's kind on the participant (a scripted DM turn on PGlite)", async () => {
  const { loopCampaign } = await import("./dm-loop-fixture.mjs");
  const c = await loopCampaign();
  try {
    const opened = await c.turn("I draw on them.", [{ text: "Two of the watch step out. ", toolCalls: [
      { name: "upsert_character", arguments: { localKey: "harl", name: "Constable Harl", kind: "npc", present: true, description: "A town constable in a dented kettle helm.", hp: 11, maxHp: 11 } },
      { name: "upsert_character", arguments: { localKey: "dock2", name: "Dock hand 2", kind: "npc", present: true, hp: 9, maxHp: 9 } },
      { name: "combat", arguments: { action: "start", summary: "The quay", grid: { cols: 10, rows: 8 },
        placements: [{ actorRef: c.hero, x: 2, y: 2, initiative: 15 }, { actorRef: "harl", x: 4, y: 2, initiative: 12 }, { actorRef: "dock2", x: 5, y: 3, initiative: 8 }],
        hp: [{ actorRef: "harl", current: 11, max: 11, ac: 13, kind: "Constable" }, { actorRef: "dock2", current: 9, max: 9 }] } },
      { name: "finish_turn", arguments: { sceneKinds: ["combat"], spotlight: [], playerMoment: false } }] }]);
    assert.equal(opened.result.status, "committed", JSON.stringify(c.errors));
    const found = await c.f.query("select public_name, public_resources from public.rpg_encounter_participants where campaign_id=$1 order by turn_order", [c.cid]);
    const rows = found.rows ?? found;
    const byName = new Map(rows.map((row) => [row.public_name, parseCombatant(row.public_resources)]));
    assert.equal(byName.get("Constable Harl").kind, "Constable");
    assert.equal(byName.get("Dock hand 2").kind, undefined);
    assert.equal(foeKindOf({ kind: byName.get("Constable Harl").kind, name: "Constable Harl" }), "constable");
    assert.equal(foeKindOf({ kind: byName.get("Dock hand 2").kind, name: "Dock hand 2" }), "dock hand");
  } finally { await c.f.db.close(); }
});

test("Part 2: the portraits of the people present come first — the hero, the companions, then the others the play names (people only); the opening batch puts the others right after the party", async () => {
  const f = await setup(undefined, "en", Infinity);
  try {
    await f.create();
    await f.startOpening();
    const person = async (kind, name) => (await f.mutation("entity.save", f.cid, { kind, name, details: `${name}.`, hp: 5, max_hp: 5, stats: {}, resources: {}, conditions: [], equipment_slots: [] })).id;
    const companion = await person("companion", "Tamsin Vale");
    const clerk = await person("npc", "Edda Marsh");
    const snapshot = await f.snapshot();
    const hero = snapshot.entities.find((row) => row.campaign_id === f.cid && row.kind === "player").id;
    const order = presentPortraits(snapshot, { portraits: true }, [clerk, companion, hero, clerk]).map((row) => row.subject.id);
    assert.deepEqual(order, [hero, companion, clerk]);
    assert.deepEqual(presentPortraits(snapshot, { portraits: false }, [clerk]), []);
    const board = parsePictureBoard(await f.one("select public.rpg_pictures($1,$2,'read','{}'::jsonb) result", [f.owner, f.cid]).then((row) => row.result));
    const on = { ...board, settings: { ...board.settings, autopilot: { ...board.settings.autopilot, enabled: true, provider: "fal", portraits: true, figures: true, items: true, places: true } } };
    // without anyone present the clerk (an npc) is not in the autopilot's set at all; present, the people present come first
    const heroName = snapshot.entities.find((e) => e.id === hero).name;
    assert.ok(!planAutopilot(snapshot, on, 20).some((row) => row.name === "Edda Marsh"));
    assert.deepEqual(planAutopilot(snapshot, on, 3, [clerk, companion, hero]).map((row) => `${row.reason}:${row.name}`), [`portrait:${heroName}`, "portrait:Tamsin Vale", "portrait:Edda Marsh"]);
    assert.deepEqual(planAutopilot(snapshot, on, 2, [clerk]).map((row) => row.name)[0], "Edda Marsh");
    const opening = openingSet(snapshot, on.settings.autopilot, [clerk]).map((row) => `${row.reason}:${row.name}`);
    assert.ok(opening.indexOf("portrait:Edda Marsh") > opening.indexOf("figure:Tamsin Vale"), opening.join(", "));
    assert.ok(opening.indexOf("portrait:Edda Marsh") < opening.findIndex((row) => row.startsWith("item:") || row.startsWith("place:") || row.startsWith("spell:")) || !opening.some((row) => /^(item|place|spell):/.test(row)), opening.join(", "));
    // the service reads who is present without side effects, for the step and for the opening batch
    const service = src("src/lib/server/media/pictures-service.ts");
    assert.match(service, /return autopilotStepWith\(\{ ctx, read: \(\) => readCampaign\(campaignId\), present: \(\) => presentIdsOf\(campaignId\) \}, schedule\);/);
    assert.match(service, /return openingBatchWith\(\{ ctx, read: \(\) => readCampaign\(campaignId\), present: \(\) => presentIdsOf\(campaignId\) \}, schedule, options\);/);
    assert.match(service, /from "\.\.\/play-queries"/);
    assert.match(src("src/lib/server/play-queries.ts"), /export async function readPresence\(campaignId: string\)[^]*?const play = await readPlaySnapshot\(campaignId\);/);
  } finally { await f.db.close(); }
});

test("Part 2: the kinds' batch and the autopilot over the real picture SQL (the app's service on PGlite, the drawing stood in) — present first; one `token` per kind, captioned with the kind, at the fast tier with the style reference; asked again: nothing new", () => {
  const out = execFileSync(process.execPath, ["--experimental-transform-types", "--no-warnings", "scripts/maps-2/tokens-check.mjs", "--fake"], { encoding: "utf8", cwd: path.resolve(SRC, ".."), env: { ...process.env, FAL_KEY: "" }, timeout: 240_000 });
  const result = JSON.parse(out.trim().split("\n").at(-1));
  assert.deepEqual(result.steps, [{ status: "queued", queued: [`portrait:${result.steps[0].queued[0].split(":")[1]}`, "portrait:Tamsin Vale"] }], "the hero's and the companion's portraits first (two a step)");
  assert.deepEqual(result.kinds, { status: "queued", kinds: ["constable", "dock hand", "cutthroat", "wolf"] });
  assert.equal(result.again, "idle");
  assert.equal(result.ran, 6, "drawn one after another after the answer: two portraits, four tokens");
  assert.deepEqual(result.tokens.map((row) => [row.caption, row.subject, row.tier, row.model, row.status, row.style, row.references]), [
    ["constable", "Constable Harl", "fast", "google/nano-banana-3", "queued", true, 1], ["dock hand", "Dock hand 2", "fast", "google/nano-banana-3", "queued", true, 1],
    ["cutthroat", "Silt", "fast", "google/nano-banana-3", "queued", true, 1], ["wolf", "Grey wolf", "fast", "google/nano-banana-3", "queued", true, 1]], "MERGE_ROUND_2 decision 11: the token cutter, Nano Banana 3");
  assert.match(result.tokens[0].prompt, /Subject: constable\.\nDescription: A town constable in a dented kettle helm and a long blue-grey coat, a cudgel at his belt\.\nArt style: /);
  assert.match(result.tokens[0].prompt, /References: the first reference image sets the art style\.$/);
  assert.match(result.refusedWithoutCaption ?? "", /check|constraint|violat/i, "the table refuses a token without its kind");
});

test("Part 2: the fight's discs — the hero's and companions' portraits and a foe's kind token, cut to a disc in the fight's atlas; a kind with none is asked for once", () => {
  const preview = battlePreview("ford", 1);
  const { snapshot, play } = preview;
  const party = new Set(snapshot.entities.filter((row) => row.kind === "player" || row.kind === "companion").map((row) => row.id));
  const fighters = play.participants.filter((row) => row.entity_id);
  const partyFighter = fighters.find((row) => party.has(row.entity_id));
  const foeFighters = fighters.filter((row) => !party.has(row.entity_id));
  assert.ok(partyFighter && foeFighters.length >= 2);
  // the first foe is a «bandit» on record; the rest have no kind (each its own name)
  play.participants = play.participants.map((row) => (row.id === foeFighters[0].id ? { ...row, public_resources: { ...row.public_resources, kind: "bandit" } } : row));
  const portraits = new Map([[partyFighter.entity_id, { id: "p1", url: "/p1.jpg" }]]);
  const out = fightTokensOf({ play, snapshot, portraitOf: (id) => portraits.get(id) ?? null, kindTokenOf: (kind) => (kind === "bandit" ? { id: "t1", url: "/t1.jpg" } : null) });
  assert.deepEqual(out.tokens[partyFighter.entity_id], { url: "/p1.jpg", key: "p1", shape: "disc" });
  assert.deepEqual(out.tokens[foeFighters[0].entity_id], { url: "/t1.jpg", key: "t1", shape: "disc" });
  assert.equal(out.byKind[foeFighters[0].entity_id], "bandit");
  assert.ok(out.missingKinds.length >= 1 && !out.missingKinds.includes("bandit"));
  const state = battleStateOf({ play, snapshot, board: preview.board, language: "en", tokens: out.tokens });
  const pictured = state.tokens.filter((row) => row.portrait);
  assert.ok(pictured.some((row) => row.portrait.key === "p1") && pictured.some((row) => row.portrait.key === "t1"));
  // the renderer cuts a disc-shaped picture to a circle; the screen asks for the missing kinds once
  const renderer = src("src/lib/live2d-gl/battle-renderer.ts");
  assert.match(renderer, /const discs = tokens\.map\(\(row\) => row\.portrait\?\.shape === "disc"\);/);
  assert.match(renderer, /context\.arc\(x \+ slot \/ 2, y \+ slot \/ 2, slot \* 0\.4, 0, Math\.PI \* 2\);\n\s+context\.clip\(\);/);
  const surface = src("src/components/play-surface/play-surface.tsx");
  assert.match(surface, /const fightTokens = useMemo\(\(\) => \(fighting \? fightTokensOf\(\{ play, snapshot: data, portraitOf: portraitPictureOf, kindTokenOf \}\) : null\)/);
  assert.match(surface, /useKindTokenAsk\(pictures, fightTokens\?\.missingKinds \?\? \[\]\);/);
  assert.match(surface, /battleStateOf\(\{ \.\.\.grade, play, snapshot: data, board, language, tokens: fightTokens\?\.tokens \?\? null \}\)/);
  const ask = src("src/components/play-surface/use-kind-tokens.ts");
  assert.match(ask, /if \(!allowed \|\| !key \|\| !send \|\| asked\.current\.has\(key\)\) return;\n\s+asked\.current\.add\(key\);\n\s+void send\("pictures\.kinds", \{\}\)/);
});

test("Part 2: the sizes and the walker — 40 px discs on the place from above (the rail's copy follows its cells), 32 px on the Town tab with the companions beside the hero, the walker not drawn under them", async () => {
  assert.match(src("src/components/live2d/engine/gl-place-map.tsx"), /discPx=\{placeDiscPx\(compact\)\}/);
  const { placeDiscPx, PLACE_DISC_PX } = await import("../src/lib/live2d-gl/place-top-down.ts");
  assert.equal(PLACE_DISC_PX, 40);
  assert.equal(placeDiscPx(false)(12), 40);
  assert.equal(placeDiscPx(true)(12), 22);
  assert.equal(Math.round(placeDiscPx(true)(30)), 33);
  assert.equal(placeDiscPx(true)(60), 40);
  assert.match(src("src/components/live2d/engine/gl-battle-map.tsx"), /size = discPx \? Math\.round\(discPx\(at\.size\)\) : Math\.max\(14, Math\.round\(at\.size \* 0\.84\)\)/);
  assert.match(src("src/components/play-surface/play-surface.tsx"), /<GlPlaceMap place=\{topDown\} sceneKey=\{scene\.state\.key\} compact=\{story && !theatre\}/);
  const region = src("src/components/live2d/engine/gl-region.tsx");
  assert.match(region, /export const REGION_DISC_PX = 32;/);
  assert.match(region, /useEffect\(\(\) => \{ renderer\.current\?\.setFigure\(!discsShown\); \}, \[discsShown\]\);/);
  assert.match(region, /data-testid="region-companion"/);
  assert.match(region, /borderColor: HERO_RING/);
  const renderer = src("src/lib/live2d-gl/region-renderer.ts");
  // MERGE_ROUND_2: SHADER_DIET_2's passes set each uniform through `put` — the same line, the setter's new form
  assert.match(renderer, /put\("uParty", "4f", \[party\?\.x \?\? 0, party\?\.y \?\? 0, party && figure \? 1 : 0, 0\]\);/);
  assert.match(renderer, /setFigure: \(shown\) => \{ if \(shown !== figure\) \{ figure = shown; dirty = true; \} \},/);
  assert.match(src("src/components/play-surface/play-surface.tsx"), /<GlRegion state=\{region\} fill hero=\{heroDisc\} companions=\{companionDiscs\} sideColor=\{sides\?\.party \?\? null\}/);
});
