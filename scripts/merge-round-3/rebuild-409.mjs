// MERGE_ROUND_3 decision 11 (docs/stages/MERGE_ROUND_3.md): the out-of-game question's HTTP 409 on PLAYTEST_MODEL_1's
// campaign, rebuilt. That sandbox is gone with its container, so the case is made again the same way, at $0:
//   1. the campaign through the wizard's own routes over HTTP (scripts/playtest-model-1/campaign.mjs) on the sandbox app
//      (scripts/sandbox-start.mjs --fake: its own Supabase in Docker, the stand-in DM, no key in the app);
//   2. the first game turn over HTTP on the stand-in (the app's own first-turn path);
//   3. turns 2–39 laid by the scripted DM from the playtest's transcript (the player's lines word for word, the DM's
//      narration cut short; the clock, the farm, the journal lead, the rolls, the two companion turns), in process, on the
//      same sandbox database (the test harness's loop, `attachLoop`, over `pg`);
//   4. the rewind: turn 19's night march taken back through the saves (the out-of-game answer's «rewind», rpg_rewind);
//   5. the out-of-game question over HTTP, as the playtest sent it after turn 39 (the table's word) — the 409's moment;
//   6. one dungeon level entered (the mine's first level, laid by the scripted DM), then the question again (the
//      playtest's own probe came after its dungeon level).
// Every HTTP step is the app's own route; every database row is the sandbox's. Nothing is paid; no key is read.
//   node scripts/merge-round-3/rebuild-409.mjs --pg <path to the pg module> --transcript <dir of turns/NN.json> [--out <dir>]
// The sandbox's database URL is the local Supabase default for its port (postgres on 127.0.0.1:44322).
import { registerHooks, createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createCampaign } from "../playtest-model-1/campaign.mjs";
import { call } from "../playtest-model-1/http.mjs";
import { attachLoop } from "../../tests/dm-loop-fixture.mjs";
import { runTurn } from "../../src/lib/gameplay/turn-engine.ts";
import { loopFeedbackProvider } from "../../src/lib/gameplay/dm-loop/feedback.ts";
import { createScriptedDmModel } from "../../src/lib/gameplay/dm-loop/scripted-model.ts";
import { LEVEL1_PLAN, LEVEL1_ADIT } from "../../src/lib/live2d/dungeon/mine-fixture.ts";
import { parseDungeonRecords, baseOf, savePayload } from "../../src/lib/live2d/dungeon/records.ts";

const hook = registerHooks({ resolve(specifier, context, nextResolve) {
  return specifier === "server-only" ? { url: "data:text/javascript,export%20{}", shortCircuit: true } : nextResolve(specifier, context);
} });
const { rewindLastGameTurn } = await import("../../src/lib/server/saves/rewind.ts");
hook.deregister();

const arg = (name, fallback = null) => { const at = process.argv.indexOf(`--${name}`); return at > 0 ? process.argv[at + 1] : fallback; };
const out = path.resolve(arg("out", "docs/runs/merge-round-3/rebuild-409"));
const transcript = arg("transcript");
const pgModule = arg("pg");
if (!transcript || !pgModule) throw new Error("--pg <path to the pg module> and --transcript <dir> are required");
mkdirSync(out, { recursive: true });
const { Pool } = createRequire(import.meta.url)(pgModule);
const log = (line) => { console.log(line); steps.push({ at: new Date().toISOString(), line }); };
const steps = [];

// 1. The campaign, through the wizard's routes.
const made = await createCampaign({ log, allowStandIn: true });
const cid = made.cid;

// The sandbox database, as the harness reads one (`one`, `query`, `runtime`, `memory`, `fence`).
const pool = new Pool({ host: "127.0.0.1", port: 44322, user: "postgres", password: "postgres", database: "postgres", max: 2 });
const query = async (sql, params = []) => (await pool.query(sql, params)).rows;
const one = async (sql, params = []) => (await query(sql, params))[0];
const owner = (await one("select user_id from rpg_private.owner_registry limit 1")).user_id;
const saves = async (action, payload = {}) => (await one("select public.rpg_saves($1,$2,$3,$4::jsonb) result", [owner, cid, action, JSON.stringify(payload)])).result;
const fence = async () => saves("fence");
const f = {
  db: { close: () => pool.end() }, owner, cid, query, one, fence: async () => fence(),
  runtime: async (campaignId, action, payload = {}, bound) => (await one("select public.rpg_runtime($1,$2,$3,$4::jsonb,$5::jsonb) result",
    [owner, campaignId, action, JSON.stringify(payload), JSON.stringify(bound ?? await fence())])).result,
  memory: async (campaignId, action, payload = {}, bound) => (await one("select public.rpg_memory($1,$2,$3,$4::jsonb,$5::jsonb) result",
    [owner, campaignId, action, JSON.stringify(payload), JSON.stringify(bound ?? await fence())])).result,
};

/** One HTTP turn on the app's own route, followed to its end (the stand-in answers; a paused die is continued). */
async function httpTurn(line, mode) {
  const play = await call(`/api/campaigns/${cid}/play`);
  const operationId = randomUUID();
  const body = { timeline: play.timeline, operationId, campaignId: cid, expectedRevision: play.revision, mode, input: line, companionId: null, listenerIds: [], mechanic: null };
  const post = async (payload) => { const answer = await call(`/api/campaigns/${cid}/turns`, payload, { timeoutMs: 300_000, allow: [409, 500, 502, 503, 504] });
    return { ...answer, status: typeof answer.status === "number" ? answer.status : 200, turnStatus: typeof answer.status === "string" ? answer.status : null }; };
  let reply = await post(body);
  const first = reply.status === 200 ? null : JSON.stringify(reply).slice(0, 400);
  // A first game turn can meet the revision moving under it (the world sheet, the DM's prep): read the play again, once.
  if (reply.status === 409 && mode === "game" && !(await one("select 1 from rpg_private.turns where id=$1", [operationId]))) {
    await new Promise((done) => setTimeout(done, 5000));
    const again = await call(`/api/campaigns/${cid}/play`);
    reply = await post({ ...body, timeline: again.timeline, expectedRevision: again.revision });
  }
  let turn = reply.status === 200 ? { ...reply, status: reply.turnStatus } : null;
  for (let guard = 0; guard < 30 && (!turn || ["pending", "generating"].includes(turn.status)); guard++) {
    await new Promise((done) => setTimeout(done, 2000));
    turn = (await call(`/api/campaigns/${cid}/play`)).turns.find((t) => t.id === operationId) ?? null;
    if (reply.status !== 200 && guard >= 2) break;
  }
  const stored = await one("select status,failure,retryable,lease_until is not null leased,source is not null sourced from rpg_private.turns where id=$1", [operationId]);
  return { operationId, http: reply.status, firstBody: first, body: reply.status === 200 ? null : JSON.stringify(reply).slice(0, 400), turn: turn ? { status: turn.status, narration: (turn.narration ?? "").slice(0, 200) } : null, stored };
}

// 2. The first game turn over HTTP, on the stand-in.
const lines = readdirSync(transcript).filter((name) => /^\d+\.json$/.test(name)).sort().map((name) => JSON.parse(readFileSync(path.join(transcript, name), "utf8")));
const first = await httpTurn(lines[0].sent, "game");
log(`turn 1 over HTTP: ${first.http} ${first.turn?.status}`);

// 3. Turns 2–39, laid by the scripted DM on the same database.
const c = await attachLoop(f);
const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };
const companion = (await query("select id,name from public.rpg_entities where campaign_id=$1 and kind='companion' order by name", [cid]))[0] ?? null;
const said = (n) => (lines[n - 1]?.dm?.narration ?? "").replace(/\s+/g, " ").slice(0, 700);
const results = [];
let marchId = null;
for (let n = 2; n <= 39; n++) {
  const line = lines[n - 1].sent.replace(/^🎲\s*/, "");
  const calls = [];
  if (n === 4) calls.push({ name: "quest", arguments: { action: "create", localKey: "contract", kind: "lead", title: "Tobin's Ore Contract", description: "Who signed it, and where he was sent." } });
  if (n === 19) calls.push({ name: "upsert_place", arguments: { localKey: "farm", name: "Thorley's farm", description: "A wool farm on the Pit Road.", status: "visited" } },
    { name: "advance_time", arguments: { minutes: 259, reason: "The night march up the Pit Road" } });
  else calls.push({ name: "advance_time", arguments: { minutes: n === 25 ? 420 : 6, reason: n === 25 ? "The night on the boat" : "The scene goes on" } });
  if ([13, 15, 17].includes(n)) calls.unshift({ name: "roll", arguments: { formula: "1d20+4", reason: line.slice(0, 80), actorRef: c.hero, visibility: "player", dc: 13, kind: "skill" } });
  const mode = [11, 37].includes(n) && companion ? "companion" : "game";
  const rolled = [13, 15, 17].includes(n);
  const rounds = rolled
    ? [{ text: `${said(n) || "The wharf goes on."} `, toolCalls: [calls[0]] }, { text: "The roll decides it, and the scene goes on. ", toolCalls: [...calls.slice(1), finish] }, { text: "", toolCalls: [finish] }]
    : [{ text: `${said(n) || "The wharf goes on."} `, toolCalls: [...calls, finish] }, { text: "", toolCalls: [finish] }];
  let played;
  try { played = await c.turn(line, rounds, mode === "companion" ? { mode, companionId: companion.id } : {}); }
  catch (error) { played = { result: { status: `threw ${error.code ?? error.message}` }, input: {} }; }
  results.push({ n, mode, status: played.result.status });
  if (played.result.status !== "committed") log(`turn ${n} (${mode}): ${played.result.status} ${JSON.stringify(c.errors.slice(-2))}`);
  if (n === 19) marchId = played.input.operationId;

  // 4. The rewind: after turn 19's march, the take-back through the saves (the out-of-game answer's «rewind»).
  if (n === 19) {
    const ownerEnv = process.env.RPG_OWNER_USER_ID;
    process.env.RPG_OWNER_USER_ID = owner;
    const clientOf = { rpc: async (name, a) => {
      const CASTS = { p_owner_id: "uuid", p_campaign_id: "uuid", p_action: "text", p_payload: "jsonb", p_timeline: "jsonb" };
      const keys = Object.keys(a).filter((key) => a[key] !== undefined);
      try {
        const row = await one(`select public.${name}(${keys.map((key, i) => `${key}=>$${i + 1}::${CASTS[key]}`).join(",")}) result`,
          keys.map((key) => typeof a[key] === "object" && a[key] !== null ? JSON.stringify(a[key]) : a[key]));
        return { data: row.result, error: null };
      } catch (error) { return { data: null, error: { message: String(error?.message ?? error) } }; }
    } };
    const model = createScriptedDmModel([{ text: JSON.stringify({ narration: "Of course — the march never happened; you are on the Ann at dusk.", guidanceProposal: null, teachingCandidate: null, rewind: "the night march up the Pit Road" }) }]);
    const { store } = await c.deps(createScriptedDmModel([]));
    const asked = await c.input(lines[19].sent, "ooc");
    const never = { plan: async () => { throw new Error("never"); }, narrate: async () => { throw new Error("never"); }, feedback: async () => { throw new Error("never"); } };
    const rewinds = [];
    let answered;
    try {
      answered = await runTurn(asked, { store, provider: loopFeedbackProvider(model, "medium", never),
        rewindTurn: async (input, note) => { const done = await rewindLastGameTurn(owner, cid, (await store.readPlay(cid)).turns, note, clientOf, input.operationId); rewinds.push(done?.takenBackLine?.line ?? null); return done; } });
    } catch (error) {
      // The playtest's case: the out-of-game claim refused «conflict» before any model call; the turn stays pending.
      answered = { status: `threw ${error.code ?? error.message} (${error.name})` };
      await call(`/api/campaigns/${cid}/turns/${asked.operationId}/resume`, { timeline: asked.timeline, commandId: randomUUID(), campaignId: cid, operationId: asked.operationId, action: "cancel", checkId: null }, { allow: [400, 404, 409, 500] }).catch(() => null);
    }
    if (ownerEnv === undefined) delete process.env.RPG_OWNER_USER_ID; else process.env.RPG_OWNER_USER_ID = ownerEnv;
    const epoch = (await fence()).epoch;
    log(`turn 20, the take-back (in process): ${answered.status}; rewound: ${JSON.stringify(rewinds)}; the march gone: ${!(await query("select 1 from rpg_private.turns where id=$1", [marchId])).length}; epoch ${epoch}`);
    results.push({ n: 20, mode: "ooc", status: answered.status, rewinds, epoch });
    n = 20;
  }
}
log(`turns 2–39 laid: ${results.filter((r) => r.status === "committed").length} committed of ${results.length}`);

// 5. The out-of-game question over HTTP, as the playtest sent it after turn 39.
const WORD = "Out of game, from the table: we have about ten turns left tonight. We'd like tonight's session to get to Gallow Pit and down into the mine's flooded level, and if trouble is waiting there, to fight it out. Please move the story that way; Wenna's player has the same word.";
const asked1 = await httpTurn(WORD, "ooc");
log(`the out-of-game question after turn 39 (HTTP): ${asked1.http} · turn ${asked1.turn?.status ?? "none"} · stored ${JSON.stringify(asked1.stored)}`);

// 6. One dungeon level entered, then the question again.
const rpgDungeon = async (action, payload = {}) => (await one("select public.rpg_dungeon($1,$2,$3,$4::jsonb) result", [owner, cid, action, JSON.stringify(payload)])).result;
const deps = {
  dungeon: async () => baseOf(parseDungeonRecords(await rpgDungeon("read"))),
  afterCommit: async (event) => { if (event.dungeon) await rpgDungeon("turn.save", savePayload(event.operationId, event.dungeon.before, event.dungeon.after)); },
};
const surface = (await one("select current_location_id from public.rpg_public_state where campaign_id=$1", [cid])).current_location_id;
const plan = { ...LEVEL1_PLAN, levelRef: "mine1", exits: [{ ...LEVEL1_PLAN.exits[0], toRef: surface }, { ...LEVEL1_PLAN.exits[1], toRef: "mine2" }] };
const down = await c.turn(lines[46].sent, [{ text: `${said(47)} `, toolCalls: [
  { name: "upsert_place", arguments: { localKey: "mine1", name: "The drowned level", description: "Waist-deep water below the engine shaft.", status: "visited", parentRef: surface } },
  { name: "upsert_place", arguments: { localKey: "mine2", name: "The lower workings", description: "Below the winze.", status: "rumored", parentRef: "mine1" } },
  { name: "dungeon", arguments: plan }, { name: "dungeon", arguments: { ...LEVEL1_ADIT, levelRef: "mine1" } },
  { name: "move_party", arguments: { placeRef: "mine1", minutes: 10 } }, { name: "dungeon", arguments: { action: "enter", cell: [4, 15] } }, finish] }], { deps });
const levels = parseDungeonRecords(await rpgDungeon("read")).levels.length;
log(`the dungeon level (scripted): ${down.result.status}; levels on record: ${levels}`);
const asked2 = await httpTurn("Out of game: a probe question after the dungeon level — is the map current?", "ooc");
log(`the out-of-game question after the dungeon level (HTTP): ${asked2.http} · turn ${asked2.turn?.status ?? "none"} · stored ${JSON.stringify(asked2.stored)}`);

const state = { committed: (await one("select count(*)::int n from rpg_private.turns where campaign_id=$1 and status='committed'", [cid])).n,
  fence: await fence(), timelines: (await one("select count(*)::int n from rpg_private.timelines where campaign_id=$1", [cid])).n };
writeFileSync(path.join(out, "rebuild-409.json"), JSON.stringify({ at: new Date().toISOString(), cid, campaign: made.steps, first, results, asked1, dungeon: { status: down.result.status, levels }, asked2, state, steps }, null, 1) + "\n");
log(`written: ${path.join(out, "rebuild-409.json")}`);
await pool.end();
