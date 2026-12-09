// LEVELING_1 Part 4 item 7 ($0): the proof on the synthetic port and mine, through the real DM loop on disposable PGlite
// with a scripted DM (no model is called; never the owner's database). The port is the coast fixture's harbour town
// (Gullhaven, band 1–3: a range, locked on the first visit); the mine is DUNGEON_1's three nested levels (bands 2 / 3 / 5);
// the walk is DUNGEON_1's twenty player lines with its two fights (the scavengers on level 1, the lurker in the black stope
// on level 2 — the level's climax, the beat for level 2), a port scuffle before it, and an epilogue back at the port (the
// mine's quest closed: the beat for level 3). The dungeon's own calls (the grid, the fog) are left out: leveling reads the
// places, the fights and the turns, not the grid. Each turn records the level calls' receipts, the progress, LOOT_1's
// owed level (lootOwedLevel, the seam) and the DM's leveling block as the scripted request carried it.
//   node scripts/leveling/leveling-1-proof.mjs --out docs/runs/leveling-1
import { mkdirSync, writeFileSync } from "node:fs";
import { loopCampaign } from "../../tests/dm-loop-fixture.mjs";
import { MINE_WALK } from "../../src/lib/live2d/dungeon/mine-walk.ts";
import { lootOwedLevel, readLevelProgress } from "../../src/lib/leveling/progress.ts";
import { levelUpLine } from "../../src/lib/leveling/public.ts";
import { parseRecord } from "../../src/lib/leveling/record.ts";

const args = process.argv.slice(2);
const out = args.includes("--out") ? args[args.indexOf("--out") + 1] : "docs/runs/leveling-1";
mkdirSync(out, { recursive: true });

const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };
const level = (a) => ({ name: "level", arguments: a });
const move = (placeRef, minutes = 20) => ({ name: "move_party", arguments: { placeRef, minutes } });
const start = (summary, hp, extra = {}) => ({ name: "combat", arguments: { action: "start", participantRefs: hp.map((row) => row.actorRef), summary, hp, ...extra } });
const end = (outcome, summary) => ({ name: "combat", arguments: { action: "end", outcome, summary } });
const npc = (localKey, name, description) => ({ name: "upsert_character", arguments: { localKey, name, kind: "npc", description, present: true } });
const PORT = "Gullhaven", L1 = "the Upper Drift", L2 = "the Deep Workings", L3 = "the Old Gallery";

const c = await loopCampaign();
const sheet = { schemaVersion: 2, mode: "structured_rpg", role: "Fighter", background: "", level: 1, tier: null,
  attributes: { strength: 16, dexterity: 12, constitution: 14, intelligence: 10, wisdom: 12, charisma: 8 }, skills: [], abilities: [], limitations: [] };
await c.f.query(`update public.rpg_settings set values = jsonb_set(values, '{rulesSystem,label}', '"D&D 5e"') where campaign_id=$1`, [c.cid]);
await c.f.query("update public.rpg_entities set character_sheet = $2::jsonb, max_hp = 12, hp = 12 where id=$1", [c.hero, JSON.stringify(sheet)]);
const heroName = (await c.f.one("select name from public.rpg_entities where id=$1", [c.hero])).name;

const source = async () => (await c.f.one("select rpg_private.runtime_source($1,$2,'game') s", [c.cid, c.owner])).s;
const record = async () => {
  const raw = (await c.f.one("select contents from rpg_private.dm_state where campaign_id=$1", [c.cid]))?.contents?.fact?.lv_state;
  return raw ? parseRecord(JSON.parse(raw)) : null;
};
const placeName = async () => {
  const row = await c.f.one("select l.name from public.rpg_public_state s left join public.rpg_locations l on l.id = s.current_location_id where s.campaign_id=$1", [c.cid]);
  return row?.name ?? null;
};
const BLOCK = /The level \(yours[^\n"]*|The card for level[^\n"]*|Beats ahead[^\n"]*|No beats planned[^\n"]*|Band here:[^\n"]*|No band at[^\n"]*|Beyond it:[^\n"]*/g;
const turns = [];

async function play(label, player, calls, options = {}) {
  if (options.dice) c.forceDice(options.dice);
  const played = await c.turn(player, [{ text: options.text ?? "The scene moves on. ", toolCalls: [...calls, finish] }]);
  if (played.result.status !== "committed") throw new Error(`${label}: ${played.result.status} ${JSON.stringify(c.errors.slice(-2))}`);
  const row = await c.row(played.input.operationId);
  const receipts = row.checkpoint.dmLoop.receipts.filter((r) => ["level", "combat"].includes(r.call.name)).map((r) => ({
    call: r.call.name === "level" ? `level ${r.call.arguments.action}` : `combat ${r.call.arguments.action}${r.call.arguments.deliberate ? " (deliberate)" : ""}`,
    id: r.call.id.startsWith("level-up:") ? r.call.id : undefined,
    ok: r.result.ok, said: r.result.ok ? r.result.summary : `REFUSED: ${r.result.reason}`, player: r.result.ok ? r.result.player ?? null : null,
    ...(r.result.ok && r.result.value?.budget ? { budget: r.result.value.budget } : {}),
  }));
  const s = await source();
  const progress = readLevelProgress(s);
  const pub = (await c.f.one("select rpg_private.runtime_public_turn(t) p from rpg_private.turns t where id=$1", [played.input.operationId])).p.leveling ?? null;
  const context = [...new Set((JSON.stringify(played.model.requests[0] ?? {}).replace(/\\n/g, "\n").match(BLOCK) ?? []))];
  const hero = await c.f.one("select character_sheet, hp, max_hp from public.rpg_entities where id=$1", [c.hero]);
  const entry = { turn: label, player, place: await placeName(), receipts, context,
    progress: { level: progress.level, earned: progress.earned, xp: progress.xp, next: progress.next, mode: progress.mode, turnsAtLevel: progress.turnsAtLevel },
    lootOwedLevel: lootOwedLevel(s), card: pub?.card ?? null, sheet: { level: hero.character_sheet.level, maxHp: hero.max_hp } };
  turns.push(entry);
  console.log(`${String(label).padEnd(4)} L${entry.progress.level}/${entry.progress.earned} xp ${entry.progress.xp}/${entry.progress.next ?? "—"} owed ${entry.lootOwedLevel} ${entry.place ?? ""} ${receipts.map((r) => `[${r.call}${r.ok ? "" : " ✗"}${r.budget ? ` ${r.budget.rating}` : ""}]`).join(" ")}`);
  return entry;
}

// Turn 0 (the plan, at the port): the places and their bands, the beats, the companion, the quest; the party at the port.
await play("0", "We sign on at Gullhaven to look into the Greywater Mine.", [
  { name: "upsert_place", arguments: { localKey: "port", name: PORT, description: "A harbour town on the Saltreach coast.", status: "visited" } },
  { name: "upsert_place", arguments: { localKey: "quay", name: "the Quay", description: "Gullhaven's quay.", status: "visited", parentRef: "port" } },
  { name: "upsert_place", arguments: { localKey: "mine", name: "Greywater Mine", description: "An old mine inland.", status: "rumored" } },
  { name: "upsert_place", arguments: { localKey: "mine1", name: L1, description: "The mine's first level.", status: "rumored", parentRef: "mine" } },
  { name: "upsert_place", arguments: { localKey: "mine2", name: L2, description: "Below the winze.", status: "rumored", parentRef: "mine1" } },
  { name: "upsert_place", arguments: { localKey: "mine3", name: L3, description: "The oldest workings.", status: "rumored", parentRef: "mine2" } },
  { name: "upsert_character", arguments: { localKey: "corwin", name: "Corwin Hale", kind: "companion", description: "A ranger who knows the moor.", present: true } },
  { name: "quest", arguments: { action: "create", localKey: "clear", title: "Clear the Greywater Mine", description: "Find what took the miners and end it.", kind: "quest" } },
  level({ action: "band", placeRef: "port", min: 1, max: 3, word: "a harbour town; trouble here is small" }),
  level({ action: "band", placeRef: "mine1", min: 2, word: "the upper drift: scavengers" }),
  level({ action: "band", placeRef: "mine2", min: 3, word: "the deep workings: a mine for a bigger crew" }),
  level({ action: "band", placeRef: "mine3", min: 5, word: "the old gallery: what the miners woke" }),
  level({ action: "beat", key: "black-stope", title: "The black stope (level 2's climax)", level: 2, placeRef: "mine2" }),
  level({ action: "beat", key: "clear-mine", title: "The mine cleared (the contract closed)", level: 3, questRef: "clear" }),
  move("quay", 5),
], { text: "Gullhaven smells of tar and fish. " });
await play("0b", "A tough on the quay tries for my purse.", [
  npc("t1", "Quay Tough", "A docker with a cosh."), npc("t2", "Quay Tough's Mate", "His friend."),
  start("The quay", [{ actorRef: "t1", current: 11, max: 11, ac: 11, cr: "1/8" }, { actorRef: "t2", current: 11, max: 11, ac: 11, cr: "1/8" }]),
  end("victory", "They run off down the quay."),
]);

// DUNGEON_1's twenty-turn walk.
const extra = {
  1: [move(L1, 120)],
  4: [level({ action: "award", xp: 20, reason: "The store's lock, picked" })],
  7: [npc("s1", "Scavenger", "By the brazier."), npc("s2", "Scavenger Lookout", "On the gallery's edge."),
    start("The scavengers' camp", [{ actorRef: "s1", current: 16, max: 16, ac: 12, cr: "1/2" }, { actorRef: "s2", current: 26, max: 26, ac: 13, cr: "1" }])],
  8: [end("victory", "The scavengers are down.")],
  11: [move(L2, 15)],
  12: [npc("matron", "The Pale Matron", "What the rumours in Gullhaven warned of."),
    start("The Pale Matron in the low passage", [{ actorRef: "matron", current: 110, max: 110, ac: 15, cr: "5" }]),
    start("The Pale Matron in the low passage", [{ actorRef: "matron", current: 110, max: 110, ac: 15, cr: "5" }], { deliberate: true }),
    end("escape", "They flee back along the passage.")],
  13: [npc("lurker", "Pale Lurker", "A pale thing in the black stope."),
    start("The black stope", [{ actorRef: "lurker", current: 22, max: 22, ac: 13, cr: "3", homebrew: true, attack: 5, dpr: 8 }])],
  14: [end("victory", "The lurker falls into the dark."), level({ action: "reach", key: "black-stope" }),
    level({ action: "offer", features: ["Action Surge (one use per rest)", "Tactical Mind"] })],
  15: [move(L3, 10)],
  16: [level({ action: "award", xp: 40, reason: "The miners' last message, read" })],
  17: [move(L2, 10)],
  19: [move(L1, 15)],
};
for (const [index, step] of MINE_WALK.entries()) {
  const n = index + 1;
  await play(String(n), step.player, extra[n] ?? []);
  // The player chooses the moment: after the old gallery (a quiet beat), «Level up» is pressed.
  if (n === 16) await play("16b", levelUpLine(2, [], "en"), [], { text: "In the gallery's quiet, something settles in your arms. ", dice: [8] });
}
// Epilogue: back at the port, the contract closed (the beat for level 3); the card; the port again, easy now.
await play("21", "Back to Gullhaven to collect.", [move(PORT, 240), { name: "quest", arguments: { action: "complete", questRef: "Clear the Greywater Mine" } },
  level({ action: "offer", features: ["Fighter subclass"], choices: [{ label: "Subclass", options: ["Champion", "Battle Master", "Eldritch Knight"] }] })]);
await play("22", levelUpLine(3, [{ label: "Subclass", option: "Battle Master" }], "en"), [], { text: "At the inn you sleep, and wake sure-handed. ", dice: [6] });
await play("23", "We walk the quay again.", [move("the Quay", 5),
  npc("t3", "Quay Tough's Cousin", "Looking for trouble."),
  start("The quay again", [{ actorRef: "t3", current: 11, max: 11, ac: 11, cr: "1/8" }]), end("victory", "One look and he backs off.")]);

const rec = await record();
const counts = {
  turns: turns.length,
  levelCalls: turns.flatMap((t) => t.receipts).filter((r) => r.call.startsWith("level")).length,
  refused: turns.flatMap((t) => t.receipts).filter((r) => !r.ok).map((r) => `${r.call}: ${r.said}`),
  fights: turns.flatMap((t) => t.receipts).filter((r) => r.budget).map((r) => ({ rating: r.budget.rating, xp: r.budget.xp, band: r.budget.bandLevel, deliberate: !!r.budget.deliberate, strays: r.budget.strays ?? [] })),
  levelsTaken: rec.taken.map((row) => ({ level: row.level, turn: row.turn, die: `d${row.sides}=${row.die}`, gain: row.gain, picks: row.picks })),
  bands: rec.bands,
  owedPath: turns.map((t) => [t.turn, t.lootOwedLevel]),
  finalSheet: turns.at(-1).sheet,
};
writeFileSync(`${out}/proof.json`, JSON.stringify({ hero: heroName, counts, turns }, null, 1));
console.log(JSON.stringify(counts, null, 1));
await c.f.db.close();
