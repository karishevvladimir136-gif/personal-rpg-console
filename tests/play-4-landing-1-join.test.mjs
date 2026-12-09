// PLAY_4_LANDING_1 Part 1 item 3 (docs/stages/PLAY_4_LANDING_1.md): the join of WORLD_1 with TOWN_SEED_1 — the synthetic
// world's capital clicked → its travel intent → a scripted DM turn records it under the same name and moves the party
// there → the town seed runs (a Haiku stub) with what the world's map says of it → the capital is a seeded settlement →
// the Town tab draws its plan, and the world's zoom has its third level. Synthetic fixtures on disposable PGlite; no
// live calls.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { syntheticSheet } from "../src/lib/world/synthetic.ts";
import { publicWorld, worldLinks } from "../src/lib/world/sheet-public.ts";
import { withWorldPlaces, withWorldSettlement, worldSettlementNamed } from "../src/lib/world/town-join.ts";
import { parseTownSeed, townOf } from "../src/lib/gameplay/dm-loop/town-seed.ts";
import { placeIntent } from "../src/lib/live2d/intents.ts";
import { engineRegionState } from "../src/lib/live2d/engine/region-state.ts";
import { lotOf } from "../src/lib/live2d/engine/town-plan.ts";
import { live2dCrumbs } from "../src/lib/live2d/hierarchy.ts";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src");
const asTs = (file) => [file, `${file}.ts`, `${file}.tsx`, path.join(file, "index.ts")].find((row) => existsSync(row) && statSync(row).isFile());
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "server-only") return { url: "data:text/javascript,export {}", shortCircuit: true };
    if (specifier.startsWith("@/")) { const file = asTs(path.join(SRC, specifier.slice(2))); if (file) return next(pathToFileURL(file).href, context); }
    if (specifier.startsWith(".") && context.parentURL?.startsWith("file:") && !path.extname(specifier)) {
      const file = asTs(path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier));
      if (file) return next(pathToFileURL(file).href, context);
    }
    return next(specifier, context);
  },
});
const { mapViewOf } = await import("../src/components/play-surface/surface-states.ts");

const finish = () => ({ name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } });
const sheet = syntheticSheet("play-4-landing-1-join");
const world = publicWorld(sheet, []);
const capital = world.places.find((place) => place.kind === "capital" && place.knowledge === "known") ?? world.places.find((place) => place.kind === "capital");
const realm = world.realms.find((row) => row.id === capital.realmId);

/** What Haiku would write for a walled capital it is told is the place itself. */
const capitalSeed = (name) => ({
  settlement: { name, is: "current", line: `The walled seat of ${realm.name}.`, theme: "walled_city", size: "large",
    districts: [{ key: "c", name: "Castle Hill", side: "north" }, { key: "m", name: "The Cheap", side: "centre" }, { key: "g", name: "Gate Ward", side: "south" }] },
  places: [
    { name: "The Keep", line: "The crown's seat over the town.", district: "c", kind: "castle", near: "", basis: "landmark" },
    { name: "Cheapside", line: "The great market under the walls.", district: "m", kind: "market", near: "", basis: "landmark" },
    { name: "South Gate", line: "Where the high road enters.", district: "g", kind: "gate", near: "", basis: "landmark" },
    { name: "The Bell", line: "The carters' inn by the market.", district: "m", kind: "inn", near: "Cheapside", basis: "landmark" },
    { name: "The Minster", line: "Its spire is seen from the road.", district: "c", kind: "temple", near: "", basis: "landmark" },
    { name: "Gate Barracks", line: "The watch's house by the gate.", district: "g", kind: "barracks", near: "South Gate", basis: "landmark" },
  ],
});

test("PLAY_4_LANDING_1 join: the seed's request for a sheet settlement says what the map says — public words only", () => {
  assert.ok(capital, "the synthetic world has a capital");
  const request = { language: "en", world: "", story: "", current: { name: capital.name, description: "" }, parents: [], known: [], hero: "" };
  const joined = withWorldSettlement(request, world);
  assert.equal(joined.hinted, true);
  assert.match(joined.request.current.description, new RegExp(`the capital of ${realm.name}`));
  assert.match(joined.request.current.description, /the settlement is this place itself/);
  // a rumoured town's line stays with the DM; a site is no settlement; a stranger's name is left as it is
  const rumoured = world.places.find((place) => place.kind !== "site" && place.knowledge === "rumoured");
  if (rumoured) {
    const hidden = sheet.places.find((place) => place.id === rumoured.id).line;
    const line = withWorldSettlement({ ...request, current: { name: rumoured.name, description: "" } }, world).request.current.description;
    assert.ok(!hidden || !line.includes(hidden), "a rumoured place's line never reaches the request");
  }
  const site = world.places.find((place) => place.kind === "site");
  if (site) assert.equal(worldSettlementNamed(world, site.name), null);
  assert.deepEqual(withWorldSettlement({ ...request, current: { name: "Nowhere Ford", description: "x" } }, world), { request: { ...request, current: { name: "Nowhere Ford", description: "x" } }, hinted: false });
  assert.equal(withWorldSettlement(request, null).hinted, false, "no sheet: the request as before");
});

test("PLAY_4_LANDING_1 join: a «not a settlement» answer for a sheet capital is a miss (asked again), and «new» under its own name is the place", async () => {
  const request = { language: "en", world: "", story: "", current: { name: capital.name, description: "" }, parents: [], known: [], hero: "" };
  const answer = (seed) => async () => ({ seed, costUsdMicros: 1, inputTokens: 1, outputTokens: 1, error: null });
  const refused = await withWorldPlaces(answer({ settlement: null, current: null, places: [] }), async () => world)(request);
  assert.equal(refused.seed, null);
  assert.equal(refused.error, "world_settlement_not_read");
  const fresh = capitalSeed(capital.name);
  const renamed = await withWorldPlaces(answer({ ...fresh, settlement: { ...fresh.settlement, is: "new" } }), async () => world)(request);
  assert.equal(renamed.seed.settlement.is, "current");
  const failedRead = await withWorldPlaces(answer({ settlement: null, current: null, places: [] }), async () => { throw new Error("down"); })(request);
  assert.equal(failedRead.seed.settlement, null, "a failed read of the world seeds as before");
});

test("PLAY_4_LANDING_1 join: the world's capital clicked → the intent → a scripted DM turn moves the party there → the seed runs → the Town tab draws the plan", async () => {
  const c = await loopCampaign();
  try {
    // the click: the world level writes the mark's travel intent into the game's input (world-zoom.tsx)
    const intent = placeIntent(capital.name, "en");
    assert.equal(intent, `We go to ${capital.name}.`);
    const calls = [];
    const haiku = async (request) => {
      calls.push(request);
      const parsed = parseTownSeed(JSON.stringify(capitalSeed(request.current.name)), request.known);
      return { seed: parsed.seed, costUsdMicros: 1200, inputTokens: 3000, outputTokens: 800, error: null };
    };
    const townSeed = withWorldPlaces(haiku, async () => world);
    const played = await c.turn(intent, [{ text: `Four days on the high road bring you under the walls of ${capital.name}. `, toolCalls: [
      // as the world digest asks: the place on the world map is recorded under the same name
      { name: "upsert_place", arguments: { localKey: "capital", name: capital.name, description: `The capital of ${realm.name}.` } },
      { name: "move_party", arguments: { placeRef: "capital", minutes: 4 * 24 * 60 } },
      finish(),
    ] }], { deps: { townSeed } });
    assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
    // TOWN_SEED_1 sends the request for the place the turn starts at with the turn (the opening's square, unseeded here);
    // the party moved, so the capital's own request follows, bounded, before the commit
    assert.equal(calls.length, 2, JSON.stringify(calls.map((row) => row.current.name)));
    assert.equal(calls[1].current.name, capital.name);
    assert.match(calls[1].current.description, /the settlement is this place itself/, "the request carries the world map's words");
    assert.doesNotMatch(calls[0].current.description, /world's map/, "a place that is no sheet settlement is asked as before");

    const snapshot = await c.f.snapshot();
    const record = snapshot.locations.find((row) => row.name === capital.name);
    assert.equal(snapshot.publicState.current_location_id, record.id, "the party stands in the capital");
    assert.equal(record.status, "visited");
    const town = townOf(record);
    assert.equal(town.theme, "walled_city", "the capital is a seeded settlement record");
    assert.equal(town.districts.length, 3);
    const seeded = snapshot.locations.filter((row) => row.detail?.parentId === record.id);
    assert.equal(seeded.length, 6, "its heard-of places lie in it");
    assert.ok(seeded.every((row) => row.status === "rumored"));

    // the Town tab opens the capital and draws its plan: every stop on its lot
    const view = mapViewOf({ tree: snapshot, placements: [] });
    assert.deepEqual(view, { kind: "map", scale: "town", anchorId: record.id });
    const state = engineRegionState({ snapshot, placements: [], prep: null, scale: "town", anchorId: record.id, language: "en" });
    assert.ok(state.plan, "the Town tab's state carries the plan");
    for (const row of seeded) assert.ok(lotOf(state.plan, row.id), `${row.name} has its lot`);

    // the world: the mark is the record now (visited), and the zoom's third level is the capital (world-level.tsx)
    const linked = publicWorld(sheet, worldLinks(snapshot.locations, sheet)).places.find((place) => place.id === capital.id);
    assert.equal(linked.locationId, record.id);
    assert.equal(linked.knowledge, "visited");
    const third = live2dCrumbs(snapshot, [], record.id).filter((row) => row.level === "town" || row.level === "district").at(-1);
    assert.equal(third?.anchorId, record.id);

    // the next turn in the capital asks nothing more
    const again = await c.turn("I look around.", [{ text: "Bells ring over the Cheap. ", toolCalls: [finish()] }], { deps: { townSeed } });
    assert.equal(again.result.status, "committed");
    assert.equal(calls.length, 2, "a seeded settlement is never asked about again");
  } finally { await c.f.db.close(); }
});
