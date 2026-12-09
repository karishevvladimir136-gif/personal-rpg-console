// TOWN_SEED_1 Part 3: the painting over the plan — the prompt (the theme and the town's places only, never their names or
// their own things), the request (the plan's render as the structure image), the server's painter through fal's queue (a
// stand-in fetcher; no network), the drift check on pictures moved by hand, and the app's key: the plan the server
// rebuilds from the records is the one the Town tab drew. MERGE_ROUND_2 decision 11: the app's painter is Seedream 5.5
// edit (the plan's render first, the style picture second) under the drift check; Z-Image Turbo stays the stage script's.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { townSeedSnapshot } from "../src/lib/ui/preview/town-seed-1-snapshot.ts";
import { TOWN_SEED_TOWNS } from "../src/lib/ui/preview/town-seed-1-towns.ts";
import { townPlanOf } from "../src/lib/live2d/engine/town-plan-records.ts";
import { rasterTownPlan } from "../src/lib/live2d/engine/town-plan-raster.ts";
import { PLAN_PAINTER, ZIMAGE_PLAN_PAINTER, zImagePlanBody, planPaintPrompt, planPaintSeed, whereOnPlan } from "../src/lib/live2d/engine/town-plan-paint.ts";
import { falRequestBody } from "../src/lib/visual-frame/fal-image.ts";
import { paintTownPlan, planStructure } from "../src/lib/server/media/plan-painter.ts";
import { engineRegionState } from "../src/lib/live2d/engine/region-state.ts";
import { mapKey } from "../src/lib/live2d/engine/lifecycle.ts";
import { decodePng } from "../scripts/town-seed-1/png.mjs";
import { planDrift } from "../scripts/town-seed-1/drift.mjs";

const planOf = (key) => { const { snapshot, settlementId } = townSeedSnapshot(key); return townPlanOf(snapshot, settlementId); };

test("TOWN_SEED_1 Part 3: the painter's prompt names the theme and the town's places by kind and spot — never a name, never a place's own things", () => {
  const theme = { village: /a small village/, market: /a market town/, port: /a river port/, industrial: /an industrial town/ };
  for (const town of TOWN_SEED_TOWNS) {
    const plan = planOf(town.key);
    const prompt = planPaintPrompt({ plan });
    assert.match(prompt, theme[town.key], `${town.key}: the theme`);
    assert.match(prompt, /straight above/);
    assert.match(prompt, /Keep every street/);
    assert.match(prompt, /No people, no text, no letters, no labels/);
    assert.ok(prompt.length <= 3900);
    for (const place of [town.current, ...town.places]) {
      assert.ok(!prompt.includes(place.name), `${town.key}: «${place.name}» is not named (a name comes back as painted letters)`);
      // a place's own words (its sheet's things) never reach the map painter
      assert.ok(!prompt.includes(place.line.replace(/\.$/, "")), `${town.key}: «${place.line}» stays out`);
    }
    assert.ok(!prompt.includes(town.name), `${town.key}: the settlement's name stays out`);
    // every place but a road is in the list, once, where the plan has it
    const list = prompt.split("\n").find((line) => line.startsWith("The town's places"));
    assert.equal(list.split(";").length, plan.lots.filter((lot) => lot.kind !== "road").length, `${town.key}: one entry a lot`);
  }
  const port = planPaintPrompt({ plan: planOf("port") });
  assert.match(port, /a lighthouse on its rock at the bottom right/);
  assert.match(port, /the canal basin on the left|the canal basin in the middle/);
  assert.ok(!/crane|crew board|weighbridge|stalls|beam/i.test(port), "no yard cranes, no market stalls, no lighthouse beam");
  assert.equal(whereOnPlan({ x: 0.5, y: 0.5 }), "in the middle");
  assert.equal(whereOnPlan({ x: 0.1, y: 0.9 }), "at the bottom left");
  // the campaign's style and palette words ride along
  assert.match(planPaintPrompt({ plan: planOf("village"), styleWords: "ink and wash", palette: "Palette: ochre, slate." }), /ink and wash[\s\S]*Palette: ochre, slate\./);
});

test("TOWN_SEED_1 Part 3: the request — the plan's own render as the structure image; Seedream's body (decision 11) and the stage script's Z-Image body at the strength its check set", () => {
  const plan = planOf("port");
  const structure = planStructure(plan);
  assert.deepEqual([structure.width, structure.height], [1280, 768], "80 × 48 tiles at 16 px");
  const picture = decodePng(structure.png);
  const raster = rasterTownPlan(plan, { px: PLAN_PAINTER.px, style: "map" });
  assert.deepEqual([picture.width, picture.height], [raster.width, raster.height]);
  assert.ok(Buffer.from(picture.data).equals(Buffer.from(raster.data)), "the PNG holds the render pixel for pixel");
  // MERGE_ROUND_2 decision 11: Seedream 5.5 edit — the plan's render as image 1, the style picture as image 2, the plan's own size, PNG, no seed
  assert.deepEqual([PLAN_PAINTER.model, PLAN_PAINTER.endpoint, PLAN_PAINTER.px], ["bytedance/seedream/v5.5/text-to-image", "bytedance/seedream/v5.5/edit", 16]);
  const style = { bytes: new Uint8Array([0xff, 0xd8, 0xff, 1]), contentType: "image/jpeg" };
  const seedream = falRequestBody({ model: PLAN_PAINTER.model, prompt: "p", size: "landscape_16_9", format: "png", imageSize: { width: 1280, height: 768 },
    references: [{ bytes: structure.png, contentType: "image/png" }, style] });
  assert.deepEqual(Object.keys(seedream).sort(), ["enable_safety_checker", "image_size", "image_urls", "num_images", "output_format", "prompt"]);
  assert.deepEqual(seedream.image_size, { width: 1280, height: 768 });
  assert.equal(seedream.output_format, "png");
  assert.equal(seedream.image_urls.length, 2);
  assert.ok(Buffer.from(seedream.image_urls[0].split(",")[1], "base64").equals(Buffer.from(structure.png)), "image 1 is the plan's render");
  assert.ok(seedream.image_urls[1].startsWith("data:image/jpeg;base64,"), "image 2 is the style picture");
  // the stage script's painter (TOWN_SEED_1 as measured): Z-Image Turbo at the strength its check set, a fixed seed
  const body = zImagePlanBody({ prompt: "p", imageUrl: "data:image/png;base64,AA==", width: 1280, height: 768, seed: planPaintSeed("key") });
  assert.equal(ZIMAGE_PLAN_PAINTER.strength, 0.5, "0.55 moved a stop more than two squares; the strength went up (lower on this painter)");
  assert.deepEqual(body, { prompt: "p", image_url: "data:image/png;base64,AA==", strength: 0.5, num_inference_steps: 8, output_format: "png", seed: planPaintSeed("key"),
    enable_safety_checker: true, image_size: { width: 1280, height: 768 } });
  assert.equal(planPaintSeed("key"), planPaintSeed("key"));
  assert.ok(planPaintSeed("key") >= 0 && planPaintSeed("key") < 1_000_000);
  assert.notEqual(planPaintSeed("a"), planPaintSeed("b"));
});

test("TOWN_SEED_1 Part 3 (MERGE_ROUND_2 decision 11): the server's painter — one submit to Seedream 5.5 edit, the status and result at the queue root, the picture from fal's media host, its drift measured", async () => {
  const plan = planOf("village");
  const png = planStructure(plan).png;
  const calls = [];
  const reply = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json" } });
  const fetcher = async (url, init = {}) => {
    calls.push({ url, method: init.method ?? "GET", auth: init.headers?.Authorization ?? null, body: init.body ? JSON.parse(init.body) : null });
    if (url === "https://queue.fal.run/bytedance/seedream/v5.5/edit") return reply({ request_id: "req-12345678" });
    if (url === "https://queue.fal.run/bytedance/seedream/requests/req-12345678/status?logs=0") return reply({ status: "COMPLETED" });
    if (url === "https://queue.fal.run/bytedance/seedream/requests/req-12345678") return reply({ images: [{ url: "https://v3.fal.media/files/out.png", width: 1280, height: 768 }] });
    if (url === "https://v3.fal.media/files/out.png") return new Response(png, { status: 200 });
    return reply({ detail: "unexpected" }, 404);
  };
  const made = await paintTownPlan("test-key", { plan }, { fetcher, sleep: async () => {} });
  assert.deepEqual(calls.map((row) => `${row.method} ${row.url}`), [
    "POST https://queue.fal.run/bytedance/seedream/v5.5/edit",
    "GET https://queue.fal.run/bytedance/seedream/requests/req-12345678/status?logs=0",
    "GET https://queue.fal.run/bytedance/seedream/requests/req-12345678",
    "GET https://v3.fal.media/files/out.png",
  ], "one submit, never a second; the media download last");
  assert.equal(calls[3].auth, null, "the key never goes to the media host");
  const sent = calls[0].body;
  assert.equal(sent.strength, undefined, "Seedream takes no strength");
  assert.equal(sent.seed, undefined, "Seedream takes no seed");
  assert.deepEqual(sent.image_size, { width: 1280, height: 768 });
  assert.equal(sent.output_format, "png");
  assert.equal(sent.image_urls.length, 1, "no style picture: the plan alone");
  assert.ok(Buffer.from(sent.image_urls[0].split(",")[1], "base64").equals(Buffer.from(png)), "the structure image is the plan's render");
  assert.equal(sent.prompt, planPaintPrompt({ plan, styleImage: false }));
  assert.equal(made.contentType, "image/png");
  assert.deepEqual([made.width, made.height, made.model, made.endpoint, made.priceUsdMicros], [1280, 768, "bytedance/seedream/v5.5/text-to-image", "bytedance/seedream/v5.5/edit", 42_000],
    "$0.03 the picture + $0.012 the plan as fal bills it");
  assert.equal(made.drift.pass, true, "the plan painted back as itself keeps every stop");
  assert.equal(made.drift.moved, 0);
  // the style picture: image 2, named so in the prompt, billed as a reference
  calls.length = 0;
  const style = { bytes: new Uint8Array([0xff, 0xd8, 0xff, 2]), contentType: "image/jpeg" };
  const styled = await paintTownPlan("test-key", { plan, style }, { fetcher, sleep: async () => {} });
  assert.deepEqual(calls[0].body.image_urls.map((url) => url.slice(0, 15)), ["data:image/png;", "data:image/jpeg"], "the plan first, the style picture second");
  assert.match(calls[0].body.prompt, /^Paint over the first image\./);
  assert.match(calls[0].body.prompt, /in the style of the second image/);
  assert.equal(styled.priceUsdMicros, 54_000);
  await assert.rejects(paintTownPlan("", { plan }, { fetcher }), (error) => error.code === "not_configured");
  // a picture from anywhere but fal's media host is refused
  const elsewhere = async (url, init) => (url.endsWith("req-12345678") ? reply({ images: [{ url: "https://example.com/out.png" }] }) : fetcher(url, init));
  await assert.rejects(paintTownPlan("test-key", { plan }, { fetcher: elsewhere, sleep: async () => {} }), (error) => error.code === "failed");
});

test("TOWN_SEED_1 Part 3: the drift check — the plan itself keeps every stop; a picture moved more than two squares moves them", () => {
  const shift = (same, tx, ty) => {
    const out = { width: same.width, height: same.height, data: new Uint8ClampedArray(same.data.length) };
    for (let y = 0; y < same.height; y++) for (let x = 0; x < same.width; x++) {
      const sx = x - tx * 16, sy = y - ty * 16, o = (y * same.width + x) * 4;
      out.data[o + 3] = 255;
      if (sx < 0 || sy < 0 || sx >= same.width || sy >= same.height) { out.data.set([184, 173, 122], o); continue; }
      out.data.set(same.data.subarray((sy * same.width + sx) * 4, (sy * same.width + sx) * 4 + 3), o);
    }
    return out;
  };
  for (const key of ["market", "port"]) {
    const plan = planOf(key);
    const same = rasterTownPlan(plan, { px: 16, style: "map" });
    const kept = planDrift(plan, same);
    assert.equal(kept.pass, true, `${key}: the plan against itself passes`);
    assert.ok(kept.lots.every((lot) => lot.verdict === "kept"));
    // the plan against itself: every water tile found, and (PLAY_4_LANDING_1 Part 3: water read by hue) no dark roof
    // reads as water any more — 1.0, where the nearer-mean score gave 0.85–0.88
    assert.equal(kept.water.kept, 1, `${key}: the water is where the plan has it`);
    assert.equal(kept.water.iou, 1);
    const moved = planDrift(plan, shift(same, 10, 3));
    assert.equal(moved.pass, false, `${key}: moved ten tiles across, three down — a fail`);
    assert.ok(moved.lots.filter((lot) => lot.verdict === "moved").length >= Math.ceil(plan.lots.length * 0.75), `${key}: most stops read as moved`);
    assert.ok(moved.water.kept < 0.8, `${key}: the water moved too (${moved.water.kept})`);
  }
});

test("TOWN_SEED_1 Part 3: the app paints a seeded town over the plan the Town tab drew — the server's plan from the records has the client's key", () => {
  for (const town of TOWN_SEED_TOWNS) {
    const { snapshot, settlementId } = townSeedSnapshot(town.key);
    const state = engineRegionState({ snapshot, placements: [], prep: null, scale: "town", anchorId: settlementId, language: "en" });
    const key = mapKey(state);
    const server = [null, "river", "coast"].map((water) => townPlanOf(snapshot, settlementId, water))
      .find((plan) => mapKey({ scale: "town", anchorId: settlementId, seed: "", terrain: [], marks: [], routes: [], plan }) === key);
    assert.ok(server, `${town.key}: the server finds the plan the client drew`);
    assert.deepEqual(server.lots.map((lot) => [lot.name, lot.at]), state.plan.lots.map((lot) => [lot.name, lot.at]));
  }
  const source = readFileSync("src/lib/server/media/paint-place.ts", "utf8");
  assert.match(source, /planOfKey\(snapshot, ref\.anchorId, key, water\)/, "the plan is rebuilt from the records, never taken from the client");
  assert.match(source, /plan \? paintPlanMap\(/, "a seeded town is painted over its plan");
  assert.match(source, /if \(ref\.scale !== "town" \|\| overPlan\(base\)\) return done;/, "a town painted over its plan has no detail pass");
  assert.match(source, /isRecord\(row\.shot\.twoHands\.plan\)/, "decision 11: a plan painting is known by its shot (Seedream paints sketches too)");
  assert.match(source, /if \(!result\.drift\?\.pass\) throw new Error\(result\.drift \? driftReason\(result\.drift\)/, "decision 11: the drift check gates the painting");
  assert.match(source, /process\.env\.FAL_KEY \? townPlanOf/, "without the fal key the town keeps the painters it had");
});
