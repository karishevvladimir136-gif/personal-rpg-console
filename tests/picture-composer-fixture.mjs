// PICTURE_COMPOSER_1: the synthetic scene the composer's tests and its paid proof run on — a campaign made by the bootstrap
// fixture (World → hero «Rowan» → opening, tests/universal-bootstrap-fixture.mjs) in a disposable PGlite database with the
// app's migrations, then the stage's own invented records: the companion Tamsin Vale, the night clerk Ilsa Marrow, the
// Counting House office (a desk under a lamp), Lantern Quay (the water), the green ledger, and two told turns — one at the
// clerk's desk, one at the quay. Nothing here is the owner's: every name, place and line is invented for the check.
// The pictures context runs the real `rpg_pictures` SQL; pixels live in memory.
import { createHash, randomUUID } from "node:crypto";
import { setup } from "./universal-bootstrap-fixture.mjs";

export const LOOKS = {
  hero: "Rowan: a lean courier in his late twenties, short dark hair, a weathered face, a grey travelling coat with brass buttons over a green waistcoat, a leather satchel strap across the chest, scuffed boots, calm watchful eyes.",
  companion: "Tamsin Vale: a wiry canal pilot in her thirties, sun-browned skin, a copper braid, sharp grey eyes, an oilskin coat over a striped jersey, a boat hook slung on her back, rolled trousers and tall rubber boots.",
  clerk: "Ilsa Marrow: the night clerk of the Counting House, a thin woman in her fifties, grey hair pinned up in a tight knot, half-moon spectacles, ink-stained fingers, a black clerk's coat with a high collar and brass buttons.",
};
export const DESK_TURN = "You set the wet satchel on Ilsa Marrow's desk. She does not look up from the green ledger; her pen keeps moving down the column of the night's arrivals while the lamp hisses. «The barges stopped because the pilots stopped being paid,» she says at last, and turns the ledger so you can read the line.\n\nOutside, the rain keeps on at the window.";
export const QUAY_TURN = "Tamsin Vale walks out alone to the end of Lantern Quay and stops at the top of the slick stone steps. The water is black and still where the barges should be moored; she rests the boat hook on her shoulder and watches the far bank, where one lamp is burning.\n\nThe tide turns under the quay.";

/** The campaign, its records and the pictures context. `turns` maps each turn's id to its told text. */
export async function composerCampaign() {
  const f = await setup(undefined, "en", Infinity);
  await f.create();
  await f.startOpening();
  const cid = f.cid;
  let snapshot = await f.snapshot();
  const hero = snapshot.entities.find((row) => row.campaign_id === cid && row.kind === "player");
  const person = async (kind, name, details, hp) => (await f.mutation("entity.save", cid, { kind, name, details, hp, max_hp: hp, stats: {}, resources: {}, conditions: [], equipment_slots: [] })).id;
  const companion = await person("companion", "Tamsin Vale", "A wiry canal pilot in her thirties with a boat hook and an oilskin coat; the hero's companion.", 11);
  const clerk = await person("npc", "Ilsa Marrow", "The night clerk of the Counting House, thin and exact, who keeps the green ledger of arrivals.", 6);
  const place = async (name, description) => (await f.mutation("location.save", cid, { name, description, status: "visited" })).id;
  const office = await place("The Counting House office", "A narrow clerk's office with a heavy oak desk under a green-shaded lamp, shelves of ledgers to the ceiling and a rain-streaked window over the harbour.");
  const quay = await place("Lantern Quay", "A stone quay at dusk with slick steps down to black water, moored barges gone, a row of iron lamps along the edge.");
  const desk = (await f.mutation("storage.save", cid, { name: "The Counting House desk", kind: "merchant", entity_id: clerk })).id;
  const ledger = (await f.mutation("item.save", cid, { name: "Green ledger", category: "gear", quantity: 1, description: "A thick account book bound in green cloth with brass corners and a red ribbon marker.",
    mechanics: "", owner_entity_id: clerk, storage_id: desk, equipped_entity_id: null, equipped_slot: null })).id;
  const turnRow = async () => {
    const id = randomUUID();
    await f.one("insert into rpg_private.turns(id,campaign_id,owner_id,input,expected_revision,settings_revision,settings,guide_revision) values($1,$2,$3,'{}',1,1,'{}',1)", [id, cid, f.owner]);
    return id;
  };
  const deskTurn = await turnRow(), quayTurn = await turnRow();
  const turns = new Map([[deskTurn, DESK_TURN], [quayTurn, QUAY_TURN]]);
  // where the party stands: the office for the desk turn, the quay for the quay turn (the scene's place, as the records say)
  let currentPlace = office;
  const read = async () => {
    const records = await f.snapshot();
    return { ...records, publicState: { ...records.publicState, current_location_id: currentPlace } };
  };
  const objects = new Map();
  const events = [];
  const ctx = {
    campaignId: cid, ownerId: f.owner, client: null,
    rpc: async (action, payload = {}) => (await f.one("select public.rpg_pictures($1,$2,$3,$4::jsonb) result", [f.owner, cid, action, JSON.stringify(payload)])).result,
    storage: { put: async (key, bytes, contentType) => { objects.set(key, { bytes, contentType }); }, get: async (key) => objects.get(key) ?? null },
    sha256: (bytes) => createHash("sha256").update(bytes).digest("hex"),
    log: (event, data) => events.push({ event, ...data }),
  };
  const deps = {
    ctx, read,
    turn: async (operationId) => ({ text: turns.get(operationId) ?? "", finished: true, mode: "game" }),
    clock: async () => 1440 + 20 * 60,
  };
  /** A ready picture from bytes already at hand (a portrait drawn earlier, a synthetic test image). */
  const readyPicture = async (input, bytes, contentType = "image/jpeg", size = [640, 640]) => {
    const row = await ctx.rpc("picture.create", { id: randomUUID(), timeline: await f.fence(cid), tier: "fast", trigger: "autopilot", model: "fal-ai/flux-2/klein/9b",
      styleVersionId: null, shot: null, prompt: "A synthetic picture.", referenceIds: [], ...input });
    await ctx.rpc("picture.update", { id: row.id, status: "generating" });
    const storagePath = `${cid}/pictures/${row.id}.jpg`;
    objects.set(storagePath, { bytes, contentType });
    await ctx.rpc("picture.update", { id: row.id, status: "ready", output: { storagePath, contentType, width: size[0], height: size[1], bytes: bytes.byteLength, sha256: ctx.sha256(bytes) },
      costUsdMicros: 0, elapsedMs: 1 });
    return row.id;
  };
  snapshot = await read();
  return { f, cid, ids: { hero: hero.id, companion, clerk, office, quay, ledger, deskTurn, quayTurn }, ctx, deps, read, objects, events, readyPicture,
    setPlace: (id) => { currentPlace = id; }, snapshot };
}
